import { route, ok, parse, uuid } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { acceptQuote } from "@/lib/server/orders";

// POST only: the quote email links to the website, never to this endpoint,
// because email scanners open links automatically (section 5).
export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  return ok(await acceptQuote(ctx, parse(uuid, (await params).id)));
});
