import { contributors } from "@/lib/contributors";
import { database } from "@/lib/database";
import { lovesOf } from "@/lib/hearts";
import { LOVE } from "@/lib/love";

/** The hearts and this week's visitors of everything one person built, for their page under Contributors. One answer serves everybody for an hour, because it reads many places. */
export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ user: string }> }) {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!LOVE) return no(404);
  const user = (await params).user.toLowerCase();
  try {
    const person = (await contributors()).find((c) => c.user.toLowerCase() === user);
    if (!person) return no(404);
    const base = await database();
    if (!base) return no(503);
    // The places they put on the map come first, then those where they built something.
    const ids = [...person.places].sort((a, b) => Number(Boolean(b.did.added)) - Number(Boolean(a.did.added))).map((p) => p.place.id);
    return Response.json(await lovesOf(base, ids), { headers: { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (e) { console.error("Someone's hearts:", e instanceof Error ? e.message : ""); return no(503); }
}
