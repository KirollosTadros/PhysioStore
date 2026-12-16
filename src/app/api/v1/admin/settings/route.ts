import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { getSettings, settingsSchema, updateSettings } from "@/lib/server/admin-ops";

export const GET = route(async (request) => ok(await getSettings(await requireStaff(request, "admin")), { headers: { "Cache-Control": "no-store" } }));

export const PATCH = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await updateSettings(ctx, await parseJson(request, settingsSchema)));
});
