import { route, ok } from "@/lib/server/api";
import { assertCron, runEmailJob } from "@/lib/server/jobs";

// Called every minute by the scheduler (or `npm run jobs:emails`).
export const POST = route(async (request) => {
  assertCron(request);
  return ok(await runEmailJob());
});
