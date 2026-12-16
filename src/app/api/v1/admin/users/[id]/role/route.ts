import { ok, parseJson, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { roleSchema, setUserRole } from "@/lib/server/admin-ops";
import { ApiError } from "@/lib/server/errors";

export const POST = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  const { role } = await parseJson(request, roleSchema);
  return ok(await setUserRole(ctx, id, role));
});
