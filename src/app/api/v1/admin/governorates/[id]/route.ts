import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { governoratePatchSchema, updateGovernorate } from "@/lib/server/admin-ops";
import { ApiError } from "@/lib/server/errors";

export const PATCH = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError("NOT_FOUND");
  return ok(await updateGovernorate(ctx, id, await parseJson(request, governoratePatchSchema)));
});
