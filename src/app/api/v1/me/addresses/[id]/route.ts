import { ok, parse, parseJson, route, uuid } from "@/lib/server/api";
import { requireUser } from "@/lib/server/auth";
import { addressPatchSchema, deleteAddress, updateAddress } from "@/lib/server/account";
import { ApiError } from "@/lib/server/errors";

async function addressId(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  return parse(uuid, id);
}

export const PATCH = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  const id = await addressId(params);
  const input = await parseJson(request, addressPatchSchema);
  return ok(await updateAddress(ctx, id, input));
});

export const DELETE = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireUser(request);
  const id = await addressId(params);
  await deleteAddress(ctx, id);
  return ok({ deleted: true });
});
