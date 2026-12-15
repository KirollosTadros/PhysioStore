import { route, ok } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { getOwnOrder } from "@/lib/server/orders";

export const GET = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  const { id } = await params;
  return ok(await getOwnOrder(ctx, id));
});
