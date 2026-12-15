import { route, ok } from "@/lib/server/api";
import { getGovernorates } from "@/lib/server/catalog";

export const GET = route(async () => ok(await getGovernorates()));
