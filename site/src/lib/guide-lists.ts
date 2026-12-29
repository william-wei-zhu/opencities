import { GUIDES, type Guide, readList } from "./local-guides.ts";

/** A copy somewhere else, for trying things out. */
const FROM = process.env.GUIDES_URL ?? `https://raw.githubusercontent.com/${GUIDES}/main`;
const HEAVIEST = 200_000;

/** The guides of one place, from their own repository, or null when it doesn't answer. `id` must be a place on the map. */
export async function listOf(id: string): Promise<Guide[] | null> {
  const r = await fetch(`${FROM}/cities/${id}.json`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  // A city without guides has no list.
  if (r.status === 404) return [];
  const text = r.ok ? await r.text() : null;
  return text === null || text.length > HEAVIEST ? null : readList(JSON.parse(text));
}
