import { route, ok, parse } from "@/lib/server/api";
import { getProductsByIds, listProducts } from "@/lib/server/catalog";
import { productQuerySchema, searchParamsToObject, toProductQuery } from "@/lib/server/product-query";
import { z } from "zod";

export const GET = route(async (request) => {
  const url = new URL(request.url);
  const input = parse(productQuerySchema, searchParamsToObject(url.searchParams));
  if (input.ids) {
    const ids = parse(z.array(z.string().uuid()).max(50), input.ids.split(",").filter(Boolean));
    return ok({ items: await getProductsByIds(ids) });
  }
  const lang = url.searchParams.get("lang") === "ar" ? "ar" : "en";
  return ok(await listProducts(toProductQuery(input, lang)));
});
