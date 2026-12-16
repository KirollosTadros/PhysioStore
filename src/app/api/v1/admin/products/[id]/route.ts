import { ok, parse, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { getAdminProduct, mergeProductPatch, productInputSchema, saveProduct } from "@/lib/server/admin-products";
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError("VALIDATION_ERROR", { _: "Body must be JSON" });
  }
  const existing = await getAdminProduct(ctx, id);
  const input = parse(productInputSchema, mergeProductPatch(existing, body));
  return ok(await saveProduct(ctx, id, input));
});
