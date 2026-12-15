import { route, ok } from "@/lib/server/api";
import { getSuggestions } from "@/lib/server/catalog";

export const GET = route(async (request) => {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  return ok(await getSuggestions(q));
});
