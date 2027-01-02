import { addersOf } from "@/lib/contributors";
import { database } from "@/lib/database";
import { milestonesIn, receive } from "@/lib/hearts";
import { pathOf } from "@/lib/language";
import { LOVE, reachedBy } from "@/lib/love";
import { allPlaces } from "@/lib/places";

/** Someone gives a place a heart, takes it back, or explores it. What a page shows of them comes from `[country]/[place]`. See docs/hearts.md. */
export async function POST(request: Request) {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!LOVE) return no(503);
  try { return no(await receive(request, await database(), async () => new Set((await allPlaces()).map((p) => p.id)))); } catch (e) { console.error("A heart:", e instanceof Error ? e.message : ""); return no(503); }
}

/** The places that reached a milestone, with the pull request that added each. `scripts/milestones.mjs` reads it once a day and tells their builders. */
export async function GET() {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!LOVE) return no(404);
  try {
    const base = await database();
    if (!base) return no(503);
    const [found, adders, places] = await Promise.all([milestonesIn(base), addersOf(), allPlaces()]), names = new Map(places.map((p) => [p.id, p.name]));
    const all = found.flatMap(({ place, hearts }) => { const by = adders.get(place), name = names.get(place); return by && name ? [{ name, path: pathOf(place), hearts, reached: reachedBy(hearts), ...by }] : []; });
    return Response.json(all, { headers: { "Cache-Control": "public, max-age=0, s-maxage=3600" } });
  } catch (e) { console.error("The milestones:", e instanceof Error ? e.message : ""); return no(503); }
}
