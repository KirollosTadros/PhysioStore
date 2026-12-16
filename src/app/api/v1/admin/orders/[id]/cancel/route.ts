import { ok, parseJson, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { staffCancelSchema, staffCancelOrder } from "@/lib/server/admin-orders";
import { ApiError } from "@/lib/server/errors";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request);
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  const body = await parseJson(request, staffCancelSchema);
  return ok(await staffCancelOrder(ctx, id, body.reason), 200);
});
