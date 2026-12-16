import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { createProvider, listProviders, providerSchema } from "@/lib/server/admin-ops";

// Staff may read providers (to quote); only admins change them.
export const GET = route(async (request) => ok(await listProviders(await requireStaff(request)), { headers: { "Cache-Control": "no-store" } }));

export const POST = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  return ok(await createProvider(ctx, await parseJson(request, providerSchema)), 201);
});
