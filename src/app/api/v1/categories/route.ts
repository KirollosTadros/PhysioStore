import { route, ok } from "@/lib/server/api";
import { getCategoryTree } from "@/lib/server/catalog";

export const GET = route(async () => ok(await getCategoryTree()));
