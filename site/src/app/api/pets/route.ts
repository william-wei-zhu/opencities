import { github } from "@/lib/github";
import { petsKnown } from "@/lib/contributors";
import { readPets } from "@/lib/pets";

// Everybody's pets, by city. They live in GitHub issues, so adding or moving one needs no new version of the site.
export const dynamic = "force-static", revalidate = 900;
// Only the finished list is kept, as for claims.
const ask = <T,>(path: string) => github<T>(path, { cache: "no-store" });

export async function GET() {
  try {
    return Response.json(await readPets(ask, await petsKnown()));
  } catch (e) {
    // While building, go on without them. Later, failing keeps the last good list.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw e;
    console.warn("Built without the pets:", e);
    return Response.json({});
  }
}
