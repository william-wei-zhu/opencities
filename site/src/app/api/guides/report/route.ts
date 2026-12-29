import { database } from "@/lib/database";
import { listOf } from "@/lib/guide-lists";
import { memory, receive } from "@/lib/guide-reports";
import type { Base } from "@/lib/limits";
import { GUIDES } from "@/lib/local-guides";
import { allPlaces } from "@/lib/places";

/** Only where the guides come from a copy on one's own computer, and never on a real site. */
const trial: Base | null = process.env.GUIDES_URL ? { store: memory(), secret: "trial", now: Date.now } : null;

/** Someone reports a guide, with one tap on a reason. */
export async function POST(request: Request) {
  const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!GUIDES) return no(404);
  try {
    const status = await receive(request, (await database()) ?? trial, async (place) => ((await allPlaces()).some((p) => p.id === place) ? listOf(place) : null));
    if (trial && status === 202) console.log("Trial: reports kept", (await trial.store.find("guide-reports", "at", "GREATER_THAN", 0, 20)).map((r) => r.data));
    return no(status);
  } catch (e) { console.error("A report about a guide:", e instanceof Error ? e.message : ""); return no(503); }
}
