import { publicEnv } from "@/lib/env";

/** Product images are either bundled samples ("/samples/x.svg") or storage paths. */
export function imageUrl(path: string | null | undefined): string {
  if (!path) return "/placeholder-product.svg";
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/product-images/${path}`;
}
