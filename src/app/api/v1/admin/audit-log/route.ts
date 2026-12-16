import { ok, parse, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { auditListSchema, listAudit } from "@/lib/server/admin-ops";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await listAudit(ctx, parse(auditListSchema, Object.fromEntries(new URL(request.url).searchParams))), { headers: { "Cache-Control": "no-store" } });
});
