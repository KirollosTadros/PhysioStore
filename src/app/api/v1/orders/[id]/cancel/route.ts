import { z } from "zod";
import { route, ok, parse, uuid } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { cancelOrder } from "@/lib/server/orders";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  const id = parse(uuid, (await params).id);
  const body = await request.json().catch(() => ({}));
  const { reason } = parse(z.object({ reason: z.string().max(500).optional() }), body);
  return ok(await cancelOrder(ctx, id, reason));
});
