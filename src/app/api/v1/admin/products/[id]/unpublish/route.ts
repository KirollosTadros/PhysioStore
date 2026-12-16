import { ok, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { setProductStatus } from "@/lib/server/admin-products";
import { ApiError } from "@/lib/server/errors";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  return ok(await setProductStatus(ctx, id, "unpublish"));
});
