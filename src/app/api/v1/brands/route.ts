import { route, ok } from "@/lib/server/api";
import { getBrands } from "@/lib/server/catalog";

export const GET = route(async () => ok((await getBrands()).map(({ id, slug, nameEn }) => ({ id, slug, name: nameEn }))));
