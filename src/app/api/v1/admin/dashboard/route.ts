import { ok, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { getDashboard } from "@/lib/server/admin-orders";

export const GET = route(async (request) => ok(await getDashboard(await requireStaff(request))));
