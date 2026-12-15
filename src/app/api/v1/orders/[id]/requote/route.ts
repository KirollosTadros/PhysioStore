import { route, ok, parse, uuid } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { requestRequote } from "@/lib/server/orders";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  return ok(await requestRequote(ctx, parse(uuid, (await params).id)));
});
