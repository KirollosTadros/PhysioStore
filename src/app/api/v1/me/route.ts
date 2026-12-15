import { ok, parseJson, route } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { deleteMe, deleteMeSchema, getMe, updateMe, updateMeSchema } from "@/lib/server/account";

export const GET = route(async (request) => {
  const ctx = await requireUser(request);
  return ok(await getMe(ctx), { headers: { "Cache-Control": "no-store" } });
});

export const PATCH = route(async (request) => {
  const ctx = await requireUser(request);
  const input = await parseJson(request, updateMeSchema);
  return ok(await updateMe(ctx, input));
});

/** Body: { "confirm": true } */
export const DELETE = route(async (request) => {
  const ctx = await requireUser(request);
  await parseJson(request, deleteMeSchema);
  await deleteMe(ctx);
  return ok({ deleted: true });
});
