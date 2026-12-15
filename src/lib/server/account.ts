import "server-only";
import { z } from "zod";
import { normalizeEgyptianMobile } from "@/lib/phone";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AuthContext } from "./auth";
import { ApiError, fromDbError } from "./errors";

export const MAX_ADDRESSES = 10;

export interface Address {
  id: string;
  recipientName: string | null;
  governorateId: number;
  city: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
  isDefault: boolean;
}

const ADDRESS_SELECT =
  "id, recipientName:recipient_name, governorateId:governorate_id, city, street, building, floor, apartment, landmark, isDefault:is_default";

export interface Me {
  id: string;
  email: string | null;
  emailVerified: boolean;
  fullName: string | null;
  phone: string | null;
  language: "ar" | "en";
  role: AuthContext["profile"]["role"];
  /** ACC-2: what is still needed before the first order. */
  missing: ("fullName" | "phone" | "emailVerified" | "address")[];
  profileComplete: boolean;
}

export async function getMe(ctx: AuthContext): Promise<Me> {
  const { count, error } = await ctx.supabase
    .from("addresses")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.user.id);
  if (error) throw fromDbError(error);
  const missing: Me["missing"] = [];
  if (!ctx.profile.fullName?.trim()) missing.push("fullName");
  if (!ctx.profile.phone) missing.push("phone");
  if (!ctx.user.email_confirmed_at) missing.push("emailVerified");
  if (!count) missing.push("address");
  return {
    id: ctx.user.id,
    email: ctx.user.email ?? null,
    emailVerified: Boolean(ctx.user.email_confirmed_at),
    fullName: ctx.profile.fullName,
    phone: ctx.profile.phone,
    language: ctx.profile.language,
    role: ctx.profile.role,
    missing,
    profileComplete: missing.length === 0,
  };
}

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const phoneSchema = z.string().transform((v, ctx) => {
  const n = normalizeEgyptianMobile(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "invalid_phone" });
    return z.NEVER;
  }
  return n;
});

export const updateMeSchema = z
  .object({
    fullName: text(120).optional(),
    phone: phoneSchema.optional(),
    language: z.enum(["ar", "en"]).optional(),
  })
  .strict();

export async function updateMe(ctx: AuthContext, input: z.infer<typeof updateMeSchema>): Promise<Me> {
  const patch: Record<string, string> = {};
  if (input.fullName !== undefined) patch.full_name = input.fullName;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.language !== undefined) patch.language = input.language;
  if (Object.keys(patch).length) {
    const { error } = await ctx.supabase.from("profiles").update(patch).eq("id", ctx.user.id);
    if (error) throw fromDbError(error);
    ctx.profile = {
      ...ctx.profile,
      fullName: input.fullName ?? ctx.profile.fullName,
      phone: input.phone ?? ctx.profile.phone,
      language: input.language ?? ctx.profile.language,
    };
  }
  return getMe(ctx);
}

export const deleteMeSchema = z.object({ confirm: z.literal(true) }).strict();

/** ACC-7. Orders keep their snapshots; open requests are closed first. */
export async function deleteMe(ctx: AuthContext): Promise<void> {
  const admin = createSupabaseAdminClient();
  const prep = await admin.rpc("prepare_account_deletion", { p_user_id: ctx.user.id });
  if (prep.error) throw fromDbError(prep.error);
  const { error } = await admin.auth.admin.deleteUser(ctx.user.id);
  if (error) {
    console.error("deleteUser failed", error.message);
    throw new ApiError("INTERNAL");
  }
}

export const addressSchema = z
  .object({
    recipientName: optionalText(120),
    governorateId: z.coerce.number().int().positive(),
    city: text(120),
    street: text(200),
    building: text(60),
    floor: optionalText(30),
    apartment: optionalText(30),
    landmark: optionalText(200),
    isDefault: z.boolean().optional(),
  })
  .strict();
export const addressPatchSchema = addressSchema.partial().strict();

type AddressInput = z.infer<typeof addressPatchSchema>;

function toRow(input: AddressInput) {
  const map: Record<keyof AddressInput, string> = {
    recipientName: "recipient_name",
    governorateId: "governorate_id",
    city: "city",
    street: "street",
    building: "building",
    floor: "floor",
    apartment: "apartment",
    landmark: "landmark",
    isDefault: "is_default",
  };
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) if (v !== undefined) row[map[k as keyof AddressInput]] = v;
  return row;
}

export async function listAddresses(ctx: AuthContext): Promise<Address[]> {
  const { data, error } = await ctx.supabase
    .from("addresses")
    .select(ADDRESS_SELECT)
    .eq("user_id", ctx.user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw fromDbError(error);
  return (data ?? []) as unknown as Address[];
}

export async function createAddress(ctx: AuthContext, input: z.infer<typeof addressSchema>): Promise<Address> {
  const existing = await listAddresses(ctx);
  if (existing.length >= MAX_ADDRESSES) throw new ApiError("VALIDATION_ERROR", { _: "too_many_addresses" });
  const { data, error } = await ctx.supabase
    .from("addresses")
    .insert({ ...toRow(input), user_id: ctx.user.id })
    .select(ADDRESS_SELECT)
    .single();
  if (error) throw error.code === "23503" ? new ApiError("VALIDATION_ERROR", { governorateId: "invalid" }) : fromDbError(error);
  return data as unknown as Address;
}

export async function updateAddress(ctx: AuthContext, id: string, input: AddressInput): Promise<Address> {
  const row = toRow(input);
  if (!Object.keys(row).length) throw new ApiError("VALIDATION_ERROR", { _: "empty" });
  const { data, error } = await ctx.supabase
    .from("addresses")
    .update(row)
    .eq("id", id)
    .eq("user_id", ctx.user.id)
    .select(ADDRESS_SELECT)
    .maybeSingle();
  if (error) throw error.code === "23503" ? new ApiError("VALIDATION_ERROR", { governorateId: "invalid" }) : fromDbError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  return data as unknown as Address;
}

export async function deleteAddress(ctx: AuthContext, id: string): Promise<void> {
  const { data, error } = await ctx.supabase.from("addresses").delete().eq("id", id).eq("user_id", ctx.user.id).select("id");
  if (error) throw fromDbError(error);
  if (!data?.length) throw new ApiError("NOT_FOUND");
}
