import { ok, parse, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { adminListSchema, listAdminProducts, productInputSchema, saveProduct } from "@/lib/server/admin-products";
import { searchParamsToObject } from "@/lib/server/product-query";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  const input = parse(adminListSchema, searchParamsToObject(new URL(request.url).searchParams));
  return ok(await listAdminProducts(ctx, input), { headers: { "Cache-Control": "no-store" } });
});

export const POST = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  const input = await parseJson(request, productInputSchema);
  return ok(await saveProduct(ctx, null, input), 201);
});
