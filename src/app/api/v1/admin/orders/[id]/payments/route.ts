import { ok, parseJson, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { paymentSchema, recordCashPayment } from "@/lib/server/admin-orders";
import { ApiError } from "@/lib/server/errors";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request);
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  const body = await parseJson(request, paymentSchema);
  return ok(await recordCashPayment(ctx, id, body.amount), 201);
});
