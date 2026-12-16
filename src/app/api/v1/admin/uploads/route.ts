import { ok, parseJson, route } from "@/lib/server/api";
import { requireStaff } from "@/lib/server/auth";
import { createImageUpload, uploadSchema } from "@/lib/server/admin-products";
import { rateLimit } from "@/lib/server/rate-limit";

/** Body: { contentType: "image/jpeg" | "image/png" | "image/webp", size: bytes } */
export const POST = route(async (request) => {
  const ctx = await requireStaff(request, "admin");
  rateLimit(`upload:${ctx.user.id}`, 60, 60_000);
  const input = await parseJson(request, uploadSchema);
  return ok(await createImageUpload(input), 201);
});
