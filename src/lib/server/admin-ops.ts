import "server-only";
import { z } from "zod";
import type { AuthContext, Role } from "./auth";
import { ApiError, fromDbError } from "./errors";

/* ------------------------------------------------------------- providers */

export interface AdminProvider {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  notes: string | null;
  productCount: number;
}

export async function listProviders(ctx: AuthContext): Promise<AdminProvider[]> {
  const { data, error } = await ctx.supabase
    .from("providers")
    .select("id, name, contact_name, phone, notes, products:product_providers(count)")
    .order("name");
  if (error) throw fromDbError(error);
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    contactName: p.contact_name,
    phone: p.phone,
    notes: p.notes,
    productCount: (p.products as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

const opt = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v === undefined ? undefined : v ? v : null));
const providerFields = { name: z.string().trim().min(1).max(120), contactName: opt(120), phone: opt(40), notes: opt(1000) };
export const providerSchema = z.object(providerFields).strict();
export const providerPatchSchema = z.object(providerFields).partial().strict();

function providerRow(i: z.infer<typeof providerPatchSchema>) {
  const r: Record<string, unknown> = {};
  if (i.name !== undefined) r.name = i.name;
  if (i.contactName !== undefined) r.contact_name = i.contactName;
  if (i.phone !== undefined) r.phone = i.phone;
  if (i.notes !== undefined) r.notes = i.notes;
  return r;
}

function writeError(error: { code?: string; message?: string }, uniqueField: string) {
  if (error.code === "23505") return new ApiError("VALIDATION_ERROR", { [uniqueField]: "taken" });
  // RLS refuses the write: not an admin (or no two-factor).
  if (error.code === "42501") return new ApiError("FORBIDDEN");
  return fromDbError(error);
}

export async function createProvider(ctx: AuthContext, input: z.infer<typeof providerSchema>) {
  const { data, error } = await ctx.supabase.from("providers").insert(providerRow(input)).select("id").single();
  if (error) throw writeError(error, "name");
  return { id: data.id as string };
}

export async function updateProvider(ctx: AuthContext, id: string, input: z.infer<typeof providerPatchSchema>) {
  const { data, error } = await ctx.supabase.from("providers").update(providerRow(input)).eq("id", id).select("id");
  if (error) throw writeError(error, "name");
  // RLS hides rows it will not update: no row back means not allowed or not found.
  if (!data?.length) throw new ApiError(ctx.profile.role === "admin" ? "NOT_FOUND" : "FORBIDDEN");
  return { id };
}

/* --------------------------------------------------------- delivery fees */

export interface AdminGovernorate {
  id: number;
  nameAr: string;
  nameEn: string;
  deliveryFee: number;
  isActive: boolean;
}

export async function listGovernoratesAdmin(ctx: AuthContext): Promise<AdminGovernorate[]> {
  const { data, error } = await ctx.supabase.from("governorates").select("id, name_ar, name_en, delivery_fee, is_active").order("sort_order").order("name_en");
  if (error) throw fromDbError(error);
  return (data ?? []).map((g) => ({ id: g.id, nameAr: g.name_ar, nameEn: g.name_en, deliveryFee: g.delivery_fee, isActive: g.is_active }));
}

export const governoratePatchSchema = z
  .object({ deliveryFee: z.number().int().min(0).max(1_000_000).optional(), isActive: z.boolean().optional() })
  .strict()
  .refine((v) => v.deliveryFee !== undefined || v.isActive !== undefined, { message: "empty" });

export async function updateGovernorate(ctx: AuthContext, id: number, input: z.infer<typeof governoratePatchSchema>) {
  const row: Record<string, unknown> = {};
  if (input.deliveryFee !== undefined) row.delivery_fee = input.deliveryFee;
  if (input.isActive !== undefined) row.is_active = input.isActive;
  const { data, error } = await ctx.supabase.from("governorates").update(row).eq("id", id).select("id");
  if (error) {
    if (error.code === "23514") throw new ApiError("VALIDATION_ERROR", { deliveryFee: "range" });
    throw writeError(error, "id");
  }
  if (!data?.length) throw new ApiError(ctx.profile.role === "admin" ? "NOT_FOUND" : "FORBIDDEN");
  return { id };
}

/* ----------------------------------------------------------------- users */

export const ROLES = ["customer", "staff", "admin"] as const;

export const userListSchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(ROLES).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export interface AdminUser {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  role: Role;
  language: "ar" | "en";
  createdAt: string;
  lastSignInAt: string | null;
  orderCount: number;
  hasMfa: boolean;
}

const USERS_PAGE = 50;

export async function listUsers(ctx: AuthContext, input: z.infer<typeof userListSchema>) {
  const page = input.page ?? 1;
  const { data, error } = await ctx.supabase.rpc("admin_users", {
    p_search: input.q || null,
    p_role: input.role ?? null,
    p_limit: USERS_PAGE,
    p_offset: (page - 1) * USERS_PAGE,
  });
  if (error) throw fromDbError(error);
  const rows = (data ?? []) as Record<string, unknown>[];
  return {
    items: rows.map(
      (r): AdminUser => ({
        id: r.id as string,
        email: (r.email as string) ?? null,
        fullName: (r.full_name as string) ?? null,
        phone: (r.phone as string) ?? null,
        role: r.role as Role,
        language: r.language as "ar" | "en",
        createdAt: r.created_at as string,
        lastSignInAt: (r.last_sign_in_at as string) ?? null,
        orderCount: Number(r.order_count),
        hasMfa: Boolean(r.has_mfa),
      }),
    ),
    total: rows.length ? Number(rows[0].total_count) : 0,
    page,
    pageSize: USERS_PAGE,
  };
}

export const roleSchema = z.object({ role: z.enum(ROLES) }).strict();

export async function setUserRole(ctx: AuthContext, userId: string, role: Role) {
  const { error } = await ctx.supabase.rpc("set_user_role", { p_user_id: userId, p_role: role });
  if (error) throw fromDbError(error);
  return { id: userId, role };
}

/* -------------------------------------------------------------- settings */

export interface StoreSettings {
  quoteDefaultHours: number;
  responseTimeHours: number;
  staffEmail: string;
  whatsappNumber: string;
  staffMfaRequired: boolean;
}

const SETTING_KEYS: Record<keyof StoreSettings, string> = {
  quoteDefaultHours: "quote_default_hours",
  responseTimeHours: "response_time_hours",
  staffEmail: "staff_email",
  whatsappNumber: "whatsapp_number",
  staffMfaRequired: "staff_mfa_required",
};

export async function getSettings(ctx: AuthContext): Promise<StoreSettings> {
  const { data, error } = await ctx.supabase.from("settings").select("key, value");
  if (error) throw fromDbError(error);
  const map = new Map((data ?? []).map((r) => [r.key as string, r.value]));
  return {
    quoteDefaultHours: Number(map.get("quote_default_hours") ?? 48),
    responseTimeHours: Number(map.get("response_time_hours") ?? 24),
    staffEmail: String(map.get("staff_email") ?? ""),
    whatsappNumber: String(map.get("whatsapp_number") ?? ""),
    staffMfaRequired: map.get("staff_mfa_required") !== false,
  };
}

export const settingsSchema = z
  .object({
    quoteDefaultHours: z.number().int().min(1).max(336).optional(),
    responseTimeHours: z.number().int().min(1).max(336).optional(),
    staffEmail: z.string().trim().email().max(200).optional(),
    whatsappNumber: z.string().trim().regex(/^20\d{9,11}$/, "whatsapp").optional(),
    staffMfaRequired: z.boolean().optional(),
  })
  .strict();

export async function updateSettings(ctx: AuthContext, input: z.infer<typeof settingsSchema>) {
  if (ctx.profile.role !== "admin") throw new ApiError("FORBIDDEN");
  const rows = (Object.keys(input) as (keyof StoreSettings)[])
    .filter((k) => input[k] !== undefined)
    .map((k) => ({ key: SETTING_KEYS[k], value: input[k] }));
  if (rows.length) {
    const { data, error } = await ctx.supabase.from("settings").upsert(rows, { onConflict: "key" }).select("key");
    if (error) {
      if (error.code === "42501") throw new ApiError("FORBIDDEN");
      throw fromDbError(error);
    }
    if ((data ?? []).length !== rows.length) throw new ApiError("FORBIDDEN");
  }
  return getSettings(ctx);
}

/* ------------------------------------------------------------- audit log */

export const auditListSchema = z.object({
  entity: z.string().trim().max(40).regex(/^[a-z_]+$/).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export interface AuditEntry {
  id: number;
  actor: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
}

const AUDIT_PAGE = 50;

export async function listAudit(ctx: AuthContext, input: z.infer<typeof auditListSchema>) {
  if (ctx.profile.role !== "admin") throw new ApiError("FORBIDDEN");
  const page = input.page ?? 1;
  let q = ctx.supabase
    .from("audit_log")
    .select("id, actor_id, action, entity, entity_id, before, after, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * AUDIT_PAGE, page * AUDIT_PAGE - 1);
  if (input.entity) q = q.eq("entity", input.entity);
  const { data, error, count } = await q;
  if (error) throw fromDbError(error);
  const ids = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await ctx.supabase.from("profiles").select("id, full_name").in("id", ids);
    for (const p of ps ?? []) names.set(p.id, p.full_name ?? "—");
  }
  return {
    items: (data ?? []).map(
      (r): AuditEntry => ({
        id: r.id,
        actor: r.actor_id ? names.get(r.actor_id) ?? "—" : null,
        action: r.action,
        entity: r.entity,
        entityId: r.entity_id,
        before: r.before,
        after: r.after,
        createdAt: r.created_at,
      }),
    ),
    total: count ?? 0,
    page,
    pageSize: AUDIT_PAGE,
  };
}

export async function auditEntities(ctx: AuthContext): Promise<string[]> {
  const { data } = await ctx.supabase.from("audit_log").select("entity").limit(1000);
  return [...new Set((data ?? []).map((r) => r.entity as string))].sort();
}
