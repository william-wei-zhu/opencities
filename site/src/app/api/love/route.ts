import { database } from "@/lib/database";
import { receive } from "@/lib/hearts";
import { LOVE } from "@/lib/love";
import { allPlaces } from "@/lib/places";

/** Someone gives a place a heart, takes it back, or explores it. What a page shows of them comes from `[country]/[place]`. See docs/hearts.md. */
export async function POST(request: Request) {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!LOVE) return no(503);
  try { return no(await receive(request, await database(), async () => new Set((await allPlaces()).map((p) => p.id)))); } catch (e) { console.error("A heart:", e instanceof Error ? e.message : ""); return no(503); }
}
