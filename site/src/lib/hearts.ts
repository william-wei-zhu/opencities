import type { Store } from "./firestore.ts";
import { type Base, DAY, HOUR, limitsOf } from "./limits.ts";
import { type Love, type Loved, MILESTONES, parse, type Sent, shownOf } from "./love.ts";

/**
 * Hearts and visits, which tell people that others enjoy what they built. In the database:
 * `loves` has one document for each heart, under the id that the browser made for it, `hearts` has the total of each place, and `visits` has how many browsers explored a place on one day.
 * Nothing says who gave a heart or who visited. See docs/hearts.md.
 */
export const WEEK = 7;
/** How many hearts one connection may give or take back in an hour, and give one place in a day, and how often it counts as a visitor of one place in a day. Homes, schools and offices share a connection. */
export const LIMITS = { hour: 60, place: 10, visits: 20 };
const HEAVIEST = 500;
/** A document's name can't have a slash. */
const keyOf = (place: string) => place.replace("/", "~"), dayOf = (now: number) => Math.floor(now / DAY);

async function keep(base: Base, sent: Sent, from: string): Promise<"kept" | "often"> {
  const { store } = base, now = base.now(), day = dayOf(now), limits = limitsOf(base), { place } = sent;
  if (sent.what === "visit") {
    // One that is over the limit isn't counted, and nobody has to know.
    if (await limits.take(`visit ${from} ${place} ${day}`, LIMITS.visits)) await store.commit([{ count: `visits/${keyOf(place)}~${day}`, by: 1, data: { place, day } }]);
    return "kept";
  }
  const path = `loves/${sent.id}`, total = (by: number) => ({ count: `hearts/${keyOf(place)}`, by, data: { place } });
  if (!(await limits.take(`heart ${from} ${Math.floor(now / HOUR)}`, LIMITS.hour))) return "often";
  // The heart and the total change together or not at all, so one that is sent twice counts once.
  if (sent.what === "back") { if ((await store.get(path))?.place === place) await store.commit([{ drop: path }, total(-1)]); return "kept"; }
  if (await store.get(path)) return "kept";
  if (!(await limits.take(`heart ${from} ${place} ${day}`, LIMITS.place))) return "often";
  await store.commit([{ add: path, data: { place, at: now } }, total(1)]);
  return "kept";
}

/** Takes a heart or a visit from our own page, and gives the number to answer with. `places` lists the ids of every place on the map. */
export async function receive(request: Request, base: Base | null, places: () => Promise<{ has(id: string): boolean }>): Promise<202 | 400 | 403 | 429 | 503> {
  if (!base) return 503;
  // Only our own pages may send one, so another site can't do it in a visitor's name.
  if (request.headers.get("Sec-Fetch-Site") !== "same-origin" || Number(request.headers.get("Content-Length") ?? 0) > HEAVIEST) return 403;
  const text = await request.text().catch(() => "");
  if (text.length > HEAVIEST) return 403;
  let sent: unknown = null;
  try { sent = JSON.parse(text); } catch { /* It is refused below. */ }
  const read = parse(sent, await places());
  return read ? ({ kept: 202, often: 429 } as const)[await keep(base, read, request.headers.get("x-real-ip") ?? "")] : 400;
}

/** The hearts of a place, and how many explored it in the last seven days, today included. */
export async function loveOf({ store, now }: Pick<Base, "store" | "now">, place: string): Promise<Love> {
  const first = dayOf(now()) - WEEK + 1, [total, days] = await Promise.all([store.get(`hearts/${keyOf(place)}`), store.find("visits", "place", "EQUAL", place, 40)]);
  return { hearts: Math.max(0, Number(total?.n ?? 0)), week: days.reduce((n, { data }) => n + (Number(data.day) >= first ? Number(data.n ?? 0) : 0), 0) };
}

/** What people think of someone's places, in the order given. One without a number that the map would show is left out, so nobody is told that nobody came. `most` keeps one page from reading the whole database. */
export async function lovesOf(base: Pick<Base, "store" | "now">, places: string[], most = 40): Promise<Loved[]> {
  const all = await Promise.all(places.slice(0, most).map(async (place) => ({ place, ...shownOf(await loveOf(base, place)) })));
  return all.filter((l) => l.hearts || l.week);
}
/** The places that passed the first milestone, the most loved first. */
export const milestonesIn = async ({ store }: Pick<Base, "store">) => (await store.find("hearts", "n", "GREATER_THAN", MILESTONES[0] - 1, 500, true)).map(({ data }) => ({ place: String(data.place), hearts: Number(data.n) }));

/** Deletes the visits of days that no longer count, many at once because every place has one for each day. */
export async function clean({ store, now }: { store: Pick<Store, "find" | "commit">; now: () => number }, most = 2000) {
  const old = await store.find("visits", "day", "LESS_THAN", dayOf(now()) - WEEK + 1, most);
  let gone = 0;
  for (let at = 0; at < old.length; at += 200) { const some = old.slice(at, at + 200); if (await store.commit(some.map(({ id }) => ({ drop: `visits/${id}` })))) gone += some.length; }
  return gone;
}
