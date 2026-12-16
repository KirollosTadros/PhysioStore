import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AuthContext } from "./auth";
import { ApiError, fromDbError } from "./errors";

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface AdminProductRow {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  modelNumber: string | null;
  sku: string | null;
  status: ProductStatus;
  availability: "available" | "on_request" | "unavailable";
  priceMin: number | null;
  priceMax: number | null;
  updatedAt: string;
  brand: string | null;
  image: string | null;
}

export const adminListSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

const PAGE_SIZE = 25;

/** Admin product list. Reads through RLS as the signed-in admin (staff policy allows all statuses). */
export async function listAdminProducts(ctx: AuthContext, input: z.infer<typeof adminListSchema>) {
  const page = input.page ?? 1;
  let query = ctx.supabase
    .from("products")
    .select(
      "id, slug, name_ar, name_en, model_number, sku, status, availability, price_min, price_max, updated_at, brand:brands(name), images:product_images(path, sort_order)",
      { count: "exact" },
    )
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (input.status) query = query.eq("status", input.status);
  if (input.q) {
    // Same normalisation as the store search (Arabic variants, case), on the stored search text.
    const { data: norm } = await ctx.supabase.rpc("normalize_search", { input: input.q });
    const term = String(norm ?? input.q).replace(/[%_,()]/g, " ").trim();
    if (term) query = query.or(`search_text.ilike.%${term}%,slug.ilike.%${term}%`);
  }
  const { data, error, count } = await query;
  if (error) throw fromDbError(error);
  type Row = {
    id: string; slug: string; name_ar: string; name_en: string; model_number: string | null; sku: string | null;
    status: ProductStatus; availability: AdminProductRow["availability"]; price_min: number | null; price_max: number | null;
    updated_at: string; brand: { name: string } | null; images: { path: string; sort_order: number }[];
  };
  const items: AdminProductRow[] = ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    slug: r.slug,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    modelNumber: r.model_number,
    sku: r.sku,
    status: r.status,
    availability: r.availability,
    priceMin: r.price_min,
    priceMax: r.price_max,
    updatedAt: r.updated_at,
    brand: r.brand?.name ?? null,
    image: [...(r.images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.path ?? null,
  }));
  const total = count ?? 0;
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export interface ProductSpecInput {
  labelAr: string;
  labelEn: string;
  valueAr: string;
  valueEn: string;
}

export interface AdminProduct {
  id: string;
  slug: string;
  status: ProductStatus;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  sku: string | null;
  modelNumber: string | null;
  brandId: string | null;
  priceMin: number | null;
  priceMax: number | null;
  warrantyMonths: number | null;
  availability: AdminProductRow["availability"];
  isFeatured: boolean;
  specs: ProductSpecInput[];
  categoryIds: string[];
  bodyPartIds: string[];
  images: { path: string; altAr: string | null; altEn: string | null }[];
  providers: { providerId: string; lastCost: number | null; isPreferred: boolean }[];
  missing: string[];
  updatedAt: string;
}

export async function getAdminProduct(ctx: AuthContext, id: string): Promise<AdminProduct> {
  if (!z.string().uuid().safeParse(id).success) throw new ApiError("NOT_FOUND");
  const { data, error } = await ctx.supabase
    .from("products")
    .select(
      `id, slug, status, name_ar, name_en, short_ar, short_en, description_ar, description_en, sku, model_number, brand_id,
       price_min, price_max, warranty_months, availability, is_featured, specs, updated_at,
       categories:product_categories(category_id), parts:product_body_parts(body_part_id),
       images:product_images(path, alt_ar, alt_en, sort_order),
       providers:product_providers(provider_id, last_cost, is_preferred)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("NOT_FOUND");
  const { data: missing } = await ctx.supabase.rpc("admin_product_missing", { p_id: id });
  const r = data as unknown as {
    id: string; slug: string; status: ProductStatus; name_ar: string; name_en: string; short_ar: string; short_en: string;
    description_ar: string; description_en: string; sku: string | null; model_number: string | null; brand_id: string | null;
    price_min: number | null; price_max: number | null; warranty_months: number | null; availability: AdminProductRow["availability"];
    is_featured: boolean; specs: ProductSpecInput[]; updated_at: string;
    categories: { category_id: string }[]; parts: { body_part_id: string }[];
    images: { path: string; alt_ar: string | null; alt_en: string | null; sort_order: number }[];
    providers: { provider_id: string; last_cost: number | null; is_preferred: boolean }[];
  };
  return {
    id: r.id,
    slug: r.slug,
    status: r.status,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    shortAr: r.short_ar,
    shortEn: r.short_en,
    descriptionAr: r.description_ar,
    descriptionEn: r.description_en,
    sku: r.sku,
    modelNumber: r.model_number,
    brandId: r.brand_id,
    priceMin: r.price_min,
    priceMax: r.price_max,
    warrantyMonths: r.warranty_months,
    availability: r.availability,
    isFeatured: r.is_featured,
    specs: Array.isArray(r.specs) ? r.specs : [],
    categoryIds: r.categories.map((c) => c.category_id),
    bodyPartIds: r.parts.map((b) => b.body_part_id),
    images: [...r.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ path: i.path, altAr: i.alt_ar, altEn: i.alt_en })),
    providers: r.providers.map((p) => ({ providerId: p.provider_id, lastCost: p.last_cost, isPreferred: p.is_preferred })),
    missing: (missing as string[] | null) ?? [],
    updatedAt: r.updated_at,
  };
}

export interface EditorOptions {
  categories: { id: string; nameAr: string; nameEn: string; children: { id: string; nameAr: string; nameEn: string }[] }[];
  brands: { id: string; name: string }[];
  bodyParts: { id: string; nameAr: string; nameEn: string }[];
  providers: { id: string; name: string }[];
}

export async function getEditorOptions(ctx: AuthContext): Promise<EditorOptions> {
  const [cats, brands, parts, providers] = await Promise.all([
    ctx.supabase.from("categories").select("id, parent_id, name_ar, name_en, sort_order").order("sort_order"),
    ctx.supabase.from("brands").select("id, name").order("name"),
    ctx.supabase.from("body_parts").select("id, name_ar, name_en, sort_order").order("sort_order"),
    ctx.supabase.from("providers").select("id, name").order("name"),
  ]);
  for (const r of [cats, brands, parts, providers]) if (r.error) throw fromDbError(r.error);
  const all = cats.data ?? [];
  return {
    categories: all
      .filter((c) => !c.parent_id)
      .map((c) => ({
        id: c.id,
        nameAr: c.name_ar,
        nameEn: c.name_en,
        children: all.filter((s) => s.parent_id === c.id).map((s) => ({ id: s.id, nameAr: s.name_ar, nameEn: s.name_en })),
      })),
    brands: brands.data ?? [],
    bodyParts: (parts.data ?? []).map((b) => ({ id: b.id, nameAr: b.name_ar, nameEn: b.name_en })),
    providers: providers.data ?? [],
  };
}

const txt = (max: number) => z.string().max(max).default("");
const piasters = z.number().int().positive().max(1_000_000_000).nullable().default(null);

export const productInputSchema = z
  .object({
    nameAr: txt(200),
    nameEn: txt(200),
    shortAr: txt(300),
    shortEn: txt(300),
    descriptionAr: txt(8000),
    descriptionEn: txt(8000),
    slug: z.string().trim().max(90).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug").or(z.literal("")).optional(),
    sku: z.string().trim().max(60).nullable().optional(),
    modelNumber: z.string().trim().max(80).nullable().optional(),
    brandId: z.string().uuid().nullable().optional(),
    priceMin: piasters,
    priceMax: piasters,
    warrantyMonths: z.number().int().min(0).max(240).nullable().default(null),
    availability: z.enum(["available", "on_request", "unavailable"]).default("available"),
    isFeatured: z.boolean().default(false),
    specs: z
      .array(z.object({ labelAr: txt(80), labelEn: txt(80), valueAr: txt(200), valueEn: txt(200) }))
      .max(40)
      .default([]),
    categoryIds: z.array(z.string().uuid()).max(10).default([]),
    bodyPartIds: z.array(z.string().uuid()).max(10).default([]),
    images: z
      .array(z.object({ path: z.string().max(300), altAr: z.string().max(200).nullable().optional(), altEn: z.string().max(200).nullable().optional() }))
      .max(8, "tooMany")
      .default([]),
    providers: z
      .array(z.object({ providerId: z.string().uuid(), lastCost: z.number().int().min(0).max(1_000_000_000).nullable().optional(), isPreferred: z.boolean().optional() }))
      .max(10)
      .default([]),
    status: z.enum(["draft", "published"]).optional(),
  })
  .strict()
  .refine((v) => v.priceMin == null || v.priceMax == null || v.priceMax >= v.priceMin, { path: ["priceMax"], message: "priceOrder" });

export type ProductInput = z.infer<typeof productInputSchema>;

/**
 * PATCH semantics: keys the client sent replace the stored values; everything else is kept.
 * (admin_save_product writes a whole product, so the merge happens here.)
 */
export function mergeProductPatch(existing: AdminProduct, body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;
  const current = {
    nameAr: existing.nameAr, nameEn: existing.nameEn, shortAr: existing.shortAr, shortEn: existing.shortEn,
    descriptionAr: existing.descriptionAr, descriptionEn: existing.descriptionEn, slug: existing.slug,
    sku: existing.sku, modelNumber: existing.modelNumber, brandId: existing.brandId,
    priceMin: existing.priceMin, priceMax: existing.priceMax, warrantyMonths: existing.warrantyMonths,
    availability: existing.availability, isFeatured: existing.isFeatured, specs: existing.specs,
    categoryIds: existing.categoryIds, bodyPartIds: existing.bodyPartIds, images: existing.images,
    providers: existing.providers.map((p) => ({ providerId: p.providerId, lastCost: p.lastCost, isPreferred: p.isPreferred })),
  };
  return { ...current, ...(body as Record<string, unknown>) };
}

/** Column names from PRODUCT_INCOMPLETE / VALIDATION_ERROR details → editor field names. */
const FIELD_OF: Record<string, string> = {
  name_ar: "nameAr", name_en: "nameEn", short_ar: "shortAr", short_en: "shortEn",
  description_ar: "descriptionAr", description_en: "descriptionEn", price_min: "priceMin", price_max: "priceMax",
  warranty_months: "warrantyMonths", images: "images", categories: "categoryIds", slug: "slug", sku: "sku", specs: "specs",
};

function mapFieldErrors(err: ApiError): ApiError {
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(err.fields)) fields[FIELD_OF[k] ?? k] = v;
  return new ApiError(err.code, fields);
}

export async function saveProduct(ctx: AuthContext, id: string | null, input: ProductInput) {
  const specs = input.specs.filter((s) => s.labelAr || s.labelEn || s.valueAr || s.valueEn);
  const { data, error } = await ctx.supabase.rpc("admin_save_product", { p_id: id, p: { ...input, specs } });
  if (error) throw mapFieldErrors(fromDbError(error));
  return data as { id: string; slug: string; status: ProductStatus };
}

export async function setProductStatus(ctx: AuthContext, id: string, action: "publish" | "unpublish" | "archive" | "restore") {
  const { data, error } = await ctx.supabase.rpc("admin_set_product_status", { p_id: id, p_action: action });
  if (error) throw mapFieldErrors(fromDbError(error));
  return data as { id: string; status: ProductStatus };
}

export async function duplicateProduct(ctx: AuthContext, id: string) {
  const { data, error } = await ctx.supabase.rpc("admin_duplicate_product", { p_id: id });
  if (error) throw fromDbError(error);
  return data as { id: string; slug: string; status: ProductStatus };
}

const UPLOAD_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const uploadSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  size: z.number().int().positive().max(5 * 1024 * 1024, "tooLarge"),
});

/**
 * POST /admin/uploads: a signed upload URL for one product image. The caller is
 * already checked as an admin with two-factor; the secret key only signs the URL.
 * The bucket itself also limits type and size.
 */
export async function createImageUpload(input: z.infer<typeof uploadSchema>) {
  const now = new Date();
  const path = `products/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${UPLOAD_TYPES[input.contentType]}`;
  const { data, error } = await createSupabaseAdminClient().storage.from("product-images").createSignedUploadUrl(path);
  if (error || !data) {
    console.error("createSignedUploadUrl failed", error?.message);
    throw new ApiError("INTERNAL");
  }
  return { path, uploadUrl: data.signedUrl, token: data.token };
}
