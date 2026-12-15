import "server-only";
import { cache } from "react";
import { createSupabasePublicClient } from "@/lib/supabase/server";
import type { Category, Governorate, NamedRef, ProductCardData, ProductDetail, Spec } from "@/lib/types";

export const SORTS = ["newest", "price_asc", "price_desc", "name", "relevance"] as const;
export type Sort = (typeof SORTS)[number];

export interface ProductQuery {
  q?: string | null;
  category?: string | null;
  bodyPart?: string | null;
  brand?: string | null;
  minPrice?: number | null; // piasters
  maxPrice?: number | null; // piasters
  sort?: Sort | null;
  page?: number;
  pageSize?: number;
  locale?: "ar" | "en";
}

export interface ProductPage {
  items: ProductCardData[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export async function listProducts(query: ProductQuery): Promise<ProductPage> {
  const supabase = createSupabasePublicClient();
  const pageSize = Math.min(Math.max(query.pageSize ?? 24, 1), 48);
  const page = Math.max(query.page ?? 1, 1);
  let sort: string = query.sort ?? (query.q ? "relevance" : "newest");
  if (sort === "name") sort = query.locale === "en" ? "name_en" : "name_ar";
  const { data, error } = await supabase.rpc("catalog_products", {
    p_q: query.q || null,
    p_category: query.category || null,
    p_body_part: query.bodyPart || null,
    p_brand: query.brand || null,
    p_min: query.minPrice ?? null,
    p_max: query.maxPrice ?? null,
    p_sort: sort,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) throw new Error(`catalog_products failed: ${error.message}`);
  const result = data as { total: number; items: ProductCardData[] };
  return {
    items: result.items,
    total: result.total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(result.total / pageSize)),
  };
}

export const getCategoryTree = cache(async (): Promise<Category[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, parent_id, slug, name_ar, name_en, description_ar, description_en, image_path, sort_order")
    .order("sort_order");
  if (error) throw new Error(error.message);
  const parentOf = new Map<string, string | null>();
  const all: Category[] = (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    nameAr: c.name_ar,
    nameEn: c.name_en,
    descriptionAr: c.description_ar,
    descriptionEn: c.description_en,
    imagePath: c.image_path,
    sortOrder: c.sort_order,
    children: [],
  }));
  for (const c of data ?? []) parentOf.set(c.id, c.parent_id);
  const top = all.filter((c) => !parentOf.get(c.id));
  for (const c of all) {
    const parent = parentOf.get(c.id);
    if (parent) top.find((t) => t.id === parent)?.children.push(c);
  }
  return top;
});

export const getCategoryCounts = cache(async (): Promise<Record<string, number>> => {
  const tree = await getCategoryTree();
  const counts: Record<string, number> = {};
  await Promise.all(
    tree.map(async (c) => {
      const r = await listProducts({ category: c.slug, pageSize: 1 });
      counts[c.slug] = r.total;
    }),
  );
  return counts;
});

export const getBodyParts = cache(async (): Promise<NamedRef[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("body_parts").select("id, slug, name_ar, name_en").order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []).map((b) => ({ id: b.id, slug: b.slug, nameAr: b.name_ar, nameEn: b.name_en }));
});

export const getBrands = cache(async (): Promise<NamedRef[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("brands").select("id, slug, name").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((b) => ({ id: b.id, slug: b.slug, nameAr: b.name, nameEn: b.name }));
});

export const getGovernorates = cache(async (): Promise<Governorate[]> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("governorates")
    .select("id, slug, name_ar, name_en, delivery_fee")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []).map((g) => ({ id: g.id, slug: g.slug, nameAr: g.name_ar, nameEn: g.name_en, deliveryFee: g.delivery_fee }));
});

const PRODUCT_DETAIL_SELECT = `id, slug, sku, model_number, name_ar, name_en, short_ar, short_en, description_ar, description_en,
  price_min, price_max, warranty_months, specs, availability,
  brand:brands(name, slug),
  images:product_images(id, path, alt_ar, alt_en, sort_order),
  categories:product_categories(category:categories(id, slug, name_ar, name_en, parent:categories(slug))),
  body_parts:product_body_parts(body_part:body_parts(slug, name_ar, name_en, sort_order))`;

// Supabase's generated row type for the nested select above.
type DetailRow = {
  id: string; slug: string; sku: string | null; model_number: string | null;
  name_ar: string; name_en: string; short_ar: string; short_en: string;
  description_ar: string; description_en: string; price_min: number; price_max: number;
  warranty_months: number | null; specs: Spec[]; availability: ProductDetail["availability"];
  brand: { name: string; slug: string } | null;
  images: { id: string; path: string; alt_ar: string | null; alt_en: string | null; sort_order: number }[];
  categories: { category: { id: string; slug: string; name_ar: string; name_en: string; parent: { slug: string } | null } | null }[];
  body_parts: { body_part: { slug: string; name_ar: string; name_en: string; sort_order: number } | null }[];
};

export function mapProductDetail(row: DetailRow): ProductDetail {
  const images = [...row.images].sort((a, b) => a.sort_order - b.sort_order);
  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    modelNumber: row.model_number,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    shortAr: row.short_ar,
    shortEn: row.short_en,
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    priceMin: row.price_min,
    priceMax: row.price_max,
    warrantyMonths: row.warranty_months,
    specs: Array.isArray(row.specs) ? row.specs : [],
    availability: row.availability,
    brand: row.brand,
    image: images[0] ? { path: images[0].path, altAr: images[0].alt_ar, altEn: images[0].alt_en } : null,
    images: images.map((i) => ({ id: i.id, path: i.path, altAr: i.alt_ar, altEn: i.alt_en })),
    categories: row.categories
      .map((c) => c.category)
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map((c) => ({ id: c.id, slug: c.slug, nameAr: c.name_ar, nameEn: c.name_en, parentSlug: c.parent?.slug ?? null })),
    bodyParts: row.body_parts
      .map((b) => b.body_part)
      .filter((b): b is NonNullable<typeof b> => !!b)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((b) => ({ slug: b.slug, nameAr: b.name_ar, nameEn: b.name_en })),
  };
}

export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapProductDetail(data as unknown as DetailRow) : null;
});

export async function getProductsByIds(ids: string[]): Promise<ProductCardData[]> {
  if (ids.length === 0) return [];
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .in("id", ids.slice(0, 50))
    .eq("status", "published");
  if (error) throw new Error(error.message);
  return (data as unknown as DetailRow[]).map((r) => toCard(mapProductDetail(r)));
}

export async function getSimilarProducts(product: ProductDetail, limit = 4): Promise<ProductCardData[]> {
  const category = product.categories[0];
  if (!category) return [];
  const primary = await listProducts({ category: category.slug, pageSize: limit + 1 });
  let items = primary.items.filter((p) => p.id !== product.id);
  if (items.length < limit && category.parentSlug) {
    const parent = await listProducts({ category: category.parentSlug, pageSize: limit + 4 });
    for (const p of parent.items) if (p.id !== product.id && !items.some((i) => i.id === p.id)) items.push(p);
  }
  if (items.length < limit) {
    const more = await listProducts({ pageSize: limit + 4 });
    for (const p of more.items) if (p.id !== product.id && !items.some((i) => i.id === p.id)) items.push(p);
  }
  items = items.slice(0, limit);
  return items;
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCardData[]> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("id")
    .eq("status", "published")
    .eq("is_featured", true)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((r) => r.id);
  const items = await getProductsByIds(ids);
  return ids.map((id) => items.find((i) => i.id === id)).filter((x): x is ProductCardData => !!x);
}

export async function getSuggestions(q: string, limit = 6) {
  if (q.trim().length < 2) return [];
  const r = await listProducts({ q, pageSize: limit, sort: "relevance" });
  return r.items.map((p) => ({ slug: p.slug, nameAr: p.nameAr, nameEn: p.nameEn, brand: p.brand?.name ?? null, image: p.image?.path ?? null, priceMin: p.priceMin, priceMax: p.priceMax }));
}

function toCard(p: ProductDetail): ProductCardData {
  const { id, slug, nameAr, nameEn, shortAr, shortEn, priceMin, priceMax, availability, warrantyMonths, brand, image } = p;
  return { id, slug, nameAr, nameEn, shortAr, shortEn, priceMin, priceMax, availability, warrantyMonths, brand, image };
}
