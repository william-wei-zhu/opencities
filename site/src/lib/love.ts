import { REPORTS } from "./report.ts";

/** Hearts and this week's visitors of a place. The page, the server and the contributors' page read them in the same way. See docs/hearts.md. */
export type Love = { hearts: number; /** How many browsers explored it in the last seven days. */ week: number };
/** What a page sends: a heart, a heart taken back, or that somebody explored a place. */
export type Sent = { what: "heart" | "back"; place: string; /** Made in the browser for this one heart, so only that browser can take it back. It says nothing about any other. */ id: string } | { what: "visit"; place: string };
/** Hearts are there wherever the site has a database. next.config.ts decides it. */
export const LOVE = REPORTS;
/** Below these a number would only look lonely, so the map leaves it out. */
export const FROM = { hearts: 3, week: 10 };
export const shownOf = ({ hearts, week }: Love) => ({ hearts: hearts >= FROM.hearts ? hearts : 0, week: week >= FROM.week ? week : 0 });

/** What its builder sees of a place. */
export type Loved = Love & { place: string };
/** At how many hearts whoever put a place on the map gets a note on GitHub. Few and far apart, so each one stays a nice surprise. */
export const MILESTONES = [100, 1000, 10_000];
/** The biggest milestone that a total has passed, or 0. */
export const reachedBy = (hearts: number) => MILESTONES.findLast((n) => hearts >= n) ?? 0;

/** Reads what anyone may have sent, or gives null. */
export function parse(sent: unknown, places: { has(id: string): boolean }): Sent | null {
  const { what, place, id } = (sent && typeof sent === "object" ? sent : {}) as Record<string, unknown>;
  if (typeof place !== "string" || !places.has(place)) return null;
  if (what === "visit") return { what, place };
  return (what === "heart" || what === "back") && typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? { what, place, id } : null;
}

type Kept = Pick<Storage, "getItem" | "setItem">;
const GIVEN = "opencities-hearts", SEEN = "opencities-explored";
const read = (store: () => Kept, key: string): Record<string, unknown> => { try { const x: unknown = JSON.parse(store().getItem(key) ?? ""); return x && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {}; } catch { return {}; } };
/** The id of the heart that this browser gave a place, if it did. */
export const givenTo = (store: () => Kept, place: string) => { const id = read(store, GIVEN)[place]; return typeof id === "string" ? id : null; };
/** Remembers a heart, or forgets it without an `id`. It says whether the browser kept it. */
export function remember(store: () => Kept, place: string, id: string | null) {
  const all = read(store, GIVEN);
  if (id) all[place] = id; else delete all[place];
  try { store().setItem(GIVEN, JSON.stringify(all)); return true; } catch { return false; /* storage is blocked */ }
}
/** Whether this is the browser's first time in this place today. It says yes once a day, and never when it can't remember. */
export function firstToday(store: () => Kept, place: string, now = Date.now()) {
  const day = Math.floor(now / 864e5), was = read(store, SEEN), places = was.day === day && Array.isArray(was.places) ? was.places as unknown[] : [];
  if (places.includes(place)) return false;
  try { store().setItem(SEEN, JSON.stringify({ day, places: [...places, place] })); return true; } catch { return false; /* storage is blocked */ }
}
