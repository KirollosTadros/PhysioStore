import { ok, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { searchSubstitutes } from "@/lib/server/admin-orders";

export const GET = route(async (request) => {
  const ctx = await requireStaff(request);
  return ok(await searchSubstitutes(ctx, (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100)));
});
