import "server-only";
import { z } from "zod";
import { SORTS, type ProductQuery } from "./catalog";

const egp = z.coerce.number().min(0).max(100_000_000).optional();

/** Query string for GET /products and the listing pages. Prices are in EGP (whole pounds). */
export const productQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(80).optional(),
  bodyPart: z.string().max(80).optional(),
  brand: z.string().max(80).optional(),
  minPrice: egp,
  maxPrice: egp,
  sort: z.enum(SORTS).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  pageSize: z.coerce.number().int().min(1).max(48).optional(),
  ids: z.string().max(2000).optional(),
});

export type ProductQueryInput = z.infer<typeof productQuerySchema>;

export function toProductQuery(input: ProductQueryInput, locale: "ar" | "en" = "en"): ProductQuery {
  return {
    q: input.q || null,
    category: input.category || null,
    bodyPart: input.bodyPart || null,
    brand: input.brand || null,
    minPrice: input.minPrice != null ? Math.round(input.minPrice * 100) : null,
    maxPrice: input.maxPrice != null ? Math.round(input.maxPrice * 100) : null,
    sort: input.sort ?? null,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 24,
    locale,
  };
}

export function searchParamsToObject(sp: URLSearchParams | Record<string, string | string[] | undefined>) {
  const out: Record<string, string> = {};
  if (sp instanceof URLSearchParams) {
    sp.forEach((v, k) => {
      if (v !== "") out[k] = v;
    });
  } else {
    for (const [k, v] of Object.entries(sp)) {
      const s = Array.isArray(v) ? v[0] : v;
      if (s != null && s !== "") out[k] = s;
    }
  }
  return out;
}
