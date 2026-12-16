import { ok, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { getStaffOrder } from "@/lib/server/admin-orders";

export const GET = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request);
  return ok(await getStaffOrder(ctx, (await params).id));
});
