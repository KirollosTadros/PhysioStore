import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { getAdminProduct, productInputSchema, saveProduct } from "@/lib/server/admin-products";
import { ApiError } from "@/lib/server/errors";
import { uuid } from "@/lib/server/api";

export const GET = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const { id } = await params;
  return ok(await getAdminProduct(ctx, id), { headers: { "Cache-Control": "no-store" } });
});

export const PATCH = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  const input = await parseJson(request, productInputSchema);
  return ok(await saveProduct(ctx, id, input));
});
