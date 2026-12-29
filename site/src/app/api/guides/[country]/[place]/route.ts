import { allPlaces } from "@/lib/places";
import { listOf } from "@/lib/guide-lists";
import { GUIDES } from "@/lib/local-guides";

/** The guides of one place, from their own repository on GitHub. One answer serves everybody for five minutes, so a change shows without building the site again, and visitors never contact GitHub. */
export const dynamic = "force-dynamic";
const none = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: { params: Promise<{ country: string; place: string }> }) {
  if (!GUIDES) return none(404);
  // One address, so extra words can't get around the kept copy.
  if (new URL(request.url).search) return none(400);
  const { country, place } = await params, id = `${country}/${place}`;
  if (!(await allPlaces()).some((p) => p.id === id)) return none(404);
  try {
    const list = await listOf(id);
    return list ? Response.json(list, { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600" } }) : none(503);
  } catch (e) { console.error("The guides of a place:", e instanceof Error ? e.message : ""); return none(503); }
}
