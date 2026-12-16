import { ok, parse, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { listStaffOrders, staffOrderListSchema } from "@/lib/server/admin-orders";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request);
  const sp = Object.fromEntries(new URL(request.url).searchParams);
  return ok(await listStaffOrders(ctx, parse(staffOrderListSchema, sp)));
});
