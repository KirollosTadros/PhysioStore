import { route, ok } from "@/lib/server/api";
import { getProductBySlug } from "@/lib/server/catalog";
import { ApiError } from "@/lib/server/errors";

export const GET = route<{ slug: string }>(async (_request, { params }) => {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) throw new ApiError("NOT_FOUND");
  return ok(product);
});
