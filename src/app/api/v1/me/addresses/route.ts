import { ok, parseJson, route } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { addressSchema, createAddress, listAddresses } from "@/lib/server/account";

export const GET = route(async (request) => {
  const ctx = await requireUser(request);
  return ok(await listAddresses(ctx), { headers: { "Cache-Control": "no-store" } });
});

export const POST = route(async (request) => {
  const ctx = await requireUser(request);
  const input = await parseJson(request, addressSchema);
  return ok(await createAddress(ctx, input), 201);
});
