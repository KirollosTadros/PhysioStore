import { ok, parseJson, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { noteSchema, addOrderNote } from "@/lib/server/admin-orders";
import { ApiError } from "@/lib/server/errors";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request);
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  const body = await parseJson(request, noteSchema);
  return ok(await addOrderNote(ctx, id, body.note), 201);
});
