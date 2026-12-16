import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { createCategory, listAdminCategories, categorySchema } from "@/lib/server/admin-taxonomy";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await listAdminCategories(ctx), { headers: { "Cache-Control": "no-store" } });
});

export const POST = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await createCategory(ctx, await parseJson(request, categorySchema)), 201);
});
