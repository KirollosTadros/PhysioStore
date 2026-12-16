import { ok, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { listGovernoratesAdmin } from "@/lib/server/admin-ops";

export const GET = route(async (request) => ok(await listGovernoratesAdmin(await requireStaff(request, "admin")), { headers: { "Cache-Control": "no-store" } }));
