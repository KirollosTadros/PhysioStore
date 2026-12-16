import "server-only";
import { z } from "zod";
import type { AuthContext } from "./auth";
import { ApiError, fromDbError } from "./errors";

const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export interface AdminCategory {
  id: string;
  parentId: string | null;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export async function listAdminCategories(ctx: AuthContext): Promise<AdminCategory[]> {
  const { data, error } = await ctx.supabase
    .from("categories")
    .select("id, parent_id, slug, name_ar, name_en, description_ar, description_en, sort_order, is_active, products:product_categories(count)")
    .order("sort_order")
    .order("name_en");
  if (error) throw fromDbError(error);
  return (data ?? []).map((c) => ({
    id: c.id,
    parentId: c.parent_id,
    slug: c.slug,
    nameAr: c.name_ar,
    nameEn: c.name_en,
    descriptionAr: c.description_ar,
    descriptionEn: c.description_en,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    productCount: (c.products as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

const optText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v === undefined ? undefined : v ? v : null));

// No .default() here: the PATCH schema is derived from it, and defaults would
// overwrite fields the client did not send (zod keeps defaults in .partial()).
const categoryFields = {
  nameAr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(80).regex(slugRe, "slug").or(z.literal("")).optional(),
  parentId: z.string().uuid().nullable().optional(),
  descriptionAr: optText(600),
  descriptionEn: optText(600),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
};
export const categorySchema = z.object(categoryFields).strict();
export const categoryPatchSchema = z.object(categoryFields).partial().strict();

function categoryRow(input: z.infer<typeof categoryPatchSchema>) {
  const row: Record<string, unknown> = {};
  if (input.nameAr !== undefined) row.name_ar = input.nameAr;
  if (input.nameEn !== undefined) row.name_en = input.nameEn;
  if (input.slug) row.slug = input.slug;
  if (input.parentId !== undefined) row.parent_id = input.parentId;
  if (input.descriptionAr !== undefined) row.description_ar = input.descriptionAr;
  if (input.descriptionEn !== undefined) row.description_en = input.descriptionEn;
  if (input.sortOrder !== undefined) row.sort_order = input.sortOrder;
  if (input.isActive !== undefined) row.is_active = input.isActive;
  return row;
}

function taxonomyError(error: { code?: string; message?: string }) {
  if (error.code === "23505") return new ApiError("VALIDATION_ERROR", { slug: "taken" });
  if (error.code === "23514" && /level|parent|subcategor/i.test(error.message ?? "")) return new ApiError("VALIDATION_ERROR", { parentId: "twoLevels" });
  if (error.code === "23503") return new ApiError("VALIDATION_ERROR", { parentId: "invalid" });
  return fromDbError(error);
}

export async function createCategory(ctx: AuthContext, input: z.infer<typeof categorySchema>) {
  const row = categoryRow(input);
  row.slug = input.slug || slugify(input.nameEn) || `category-${Date.now()}`;
  row.sort_order ??= 0;
  const { data, error } = await ctx.supabase.from("categories").insert(row).select("id, slug").single();
  if (error) throw taxonomyError(error);
  return data;
}

export async function updateCategory(ctx: AuthContext, id: string, input: z.infer<typeof categoryPatchSchema>) {
  const row = categoryRow(input);
  if (!Object.keys(row).length) throw new ApiError("VALIDATION_ERROR", { _: "empty" });
  const { data, error } = await ctx.supabase.from("categories").update(row).eq("id", id).select("id, slug").maybeSingle();
  if (error) throw taxonomyError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  return data;
}

export interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  productCount: number;
}

export async function listAdminBrands(ctx: AuthContext): Promise<AdminBrand[]> {
  const { data, error } = await ctx.supabase.from("brands").select("id, name, slug, products(count)").order("name");
  if (error) throw fromDbError(error);
  return (data ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    slug: b.slug,
    productCount: (b.products as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}

export const brandSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    slug: z.string().trim().max(80).regex(slugRe, "slug").or(z.literal("")).optional(),
  })
  .strict();
export const brandPatchSchema = brandSchema.partial().strict();

export async function createBrand(ctx: AuthContext, input: z.infer<typeof brandSchema>) {
  const slug = input.slug || slugify(input.name) || `brand-${Date.now()}`;
  const { data, error } = await ctx.supabase.from("brands").insert({ name: input.name, slug }).select("id, slug").single();
  if (error) throw taxonomyError(error);
  return data;
}

export async function updateBrand(ctx: AuthContext, id: string, input: z.infer<typeof brandPatchSchema>) {
  const row: Record<string, unknown> = {};
  if (input.name !== undefined) row.name = input.name;
  if (input.slug) row.slug = input.slug;
  if (!Object.keys(row).length) throw new ApiError("VALIDATION_ERROR", { _: "empty" });
  const { data, error } = await ctx.supabase.from("brands").update(row).eq("id", id).select("id, slug").maybeSingle();
  if (error) throw taxonomyError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  return data;
}
