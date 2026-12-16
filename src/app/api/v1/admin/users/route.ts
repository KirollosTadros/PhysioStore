import { ok, parse, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { listUsers, userListSchema } from "@/lib/server/admin-ops";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await listUsers(ctx, parse(userListSchema, Object.fromEntries(new URL(request.url).searchParams))), { headers: { "Cache-Control": "no-store" } });
});
