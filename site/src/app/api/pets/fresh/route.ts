import { revalidatePath } from "next/cache";
import type { Pet } from "opencities/pets";
import { github } from "@/lib/github";
import { petsKnown } from "@/lib/contributors";
import { type PetIssue, readPets } from "@/lib/pets";

const ask = <T,>(path: string) => github<T>(path, { cache: "no-store" });
/** A new choice counts as just made for this long. Older ones are in the list already. */
const JUST = 15 * 60_000;
/** The last list read here, so several questions in a row cost GitHub one reading. */
let last: { newest: number; at: number; pets: Promise<Record<string, Pet[]>> } | null = null;
/** Nobody can use up what GitHub lets the site ask: this many questions in a minute, and after that the list comes within 15 minutes as usual. */
const MOST = 30;
let minute = 0, asked = 0;

// Somebody comes back from GitHub's form. If they just sent one, everybody's list is read again now instead of within 15 minutes. Otherwise it costs GitHub one small question.
export async function POST(request: Request) {
  const user = (await request.text()).slice(0, 50), quiet = { headers: { "Cache-Control": "no-store" } };
  if (!/^[a-z\d][a-z\d-]{0,38}$/i.test(user)) return new Response("Not found", { status: 404 });
  const now = Date.now();
  if (now - minute > 60_000) { minute = now; asked = 0; }
  if (++asked > MOST) return Response.json(null, quiet);
  try {
    const [mine] = await ask<(PetIssue & { created_at: string })[]>(`issues?labels=pet&creator=${user}&state=all&sort=created&direction=desc&per_page=1`);
    if (!mine || now - Date.parse(mine.created_at) > JUST) return Response.json(null, quiet);
    if (!last || last.newest < mine.number || now - last.at > 60_000) {
      const pets = petsKnown().then((known) => readPets(ask, known)), mark = { newest: mine.number, at: now, pets };
      last = mark;
      pets.then(() => {}, () => { if (last === mark) last = null; });
      await pets;
      revalidatePath("/api/pets");
    }
    return Response.json(await last.pets, quiet);
  } catch (e) { console.warn("/api/pets/fresh:", e); return Response.json(null, { ...quiet, status: 502 }); }
}
