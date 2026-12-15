import { route, ok, parseJson, parse } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/errors";
import { createOrder, createOrderSchema, idempotencyKeySchema, listOwnOrders } from "@/lib/server/orders";
import { rateLimit } from "@/lib/server/rate-limit";

export const GET = route(async (request) => {
  const ctx = await requireUser(request);
  return ok(await listOwnOrders(ctx));
});

export const POST = route(async (request) => {
  const ctx = await requireUser(request);
  rateLimit(`orders:${ctx.user.id}`, 10, 60_000);
  const key = request.headers.get("idempotency-key");
  if (!key) throw new ApiError("VALIDATION_ERROR", { "Idempotency-Key": "required" });
  const idempotencyKey = parse(idempotencyKeySchema, key);
  const input = await parseJson(request, createOrderSchema);
  const { order, created } = await createOrder(ctx, input, idempotencyKey);
  return ok(order, created ? 201 : 200);
});
