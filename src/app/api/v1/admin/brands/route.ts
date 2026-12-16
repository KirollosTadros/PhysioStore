import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { createBrand, listAdminBrands, brandSchema } from "@/lib/server/admin-taxonomy";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await listAdminBrands(ctx), { headers: { "Cache-Control": "no-store" } });
});

export const POST = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await createBrand(ctx, await parseJson(request, brandSchema)), 201);
});
