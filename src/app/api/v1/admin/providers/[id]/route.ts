import { ok, parseJson, route, uuid } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { providerPatchSchema, updateProvider } from "@/lib/server/admin-ops";
import { ApiError } from "@/lib/server/errors";

export const PATCH = route<{ id: string }>(async (request, { params }) => {
  const ctx = await requireStaff(request, "admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) throw new ApiError("NOT_FOUND");
  return ok(await updateProvider(ctx, id, await parseJson(request, providerPatchSchema)));
});
