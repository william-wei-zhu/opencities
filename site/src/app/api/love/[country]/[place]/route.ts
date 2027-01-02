import { database } from "@/lib/database";
import { loveOf } from "@/lib/hearts";
import { LOVE } from "@/lib/love";
import { allPlaces } from "@/lib/places";

/** The hearts and this week's visitors of one place. One answer serves everybody for five minutes. */
export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ country: string; place: string }> }) {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!LOVE) return no(404);
  const { country, place } = await params, id = `${country}/${place}`;
  try {
    if (!(await allPlaces()).some((p) => p.id === id)) return no(404);
    const base = await database();
    return base ? Response.json(await loveOf(base, id), { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600" } }) : no(503);
  } catch (e) { console.error("The hearts:", e instanceof Error ? e.message : ""); return no(503); }
}
