import { route, ok } from "@/lib/server/api";
import { assertCron, runQuoteExpiryJob } from "@/lib/server/jobs";

// Called every 10 minutes: expires quotes and sends one reminder each.
export const POST = route(async (request) => {
  assertCron(request);
  return ok(await runQuoteExpiryJob());
});
