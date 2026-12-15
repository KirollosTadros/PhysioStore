import { route, ok } from "@/lib/server/api";
import { getBodyParts } from "@/lib/server/catalog";

export const GET = route(async () => ok(await getBodyParts()));
