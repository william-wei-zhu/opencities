import { KINDS, type Pet } from "opencities/pets";
import { type Listed, REPO } from "./brand.ts";
import { pathOf } from "./language.ts";
import type { Works } from "./pull.ts";

/** How many pets a city has room for, and the word that takes one home. */
export const MOST = 10, NONE = "none";
/** What GitHub says about an issue with the label "pet". */
export type PetIssue = { number: number; body: string | null; state: string; state_reason?: string | null; pull_request?: unknown; user: { login: string; type: string } | null };
/** Who added which place, as in credits.json. */
export type Added = { user: string; places: Record<string, { added?: number }> }[];
/** What somebody built in one city: whether they added the city itself, and their buildings, the most detailed first. */
export type Built = { id: string; start: boolean; buildings: { id: string; name: string }[] };
type Known = { places: Pick<Listed, "id" | "kind">[]; works: Works; added: Added };

/** What somebody built in the cities here, and can have a pet beside. Somebody else's work that they only brought here doesn't count. */
export function builtBy(user: string, { places, works, added }: Known): Built[] {
  const who = user.toLowerCase(), cities = new Set(places.filter((p) => p.kind === "city").map((p) => p.id)), found = new Map<string, Built & { sizes: Map<string, { name: string; size: number }> }>();
  const at = (id: string) => { if (!found.has(id)) found.set(id, { id, start: false, buildings: [], sizes: new Map() }); return found.get(id)!; };
  for (const c of added) if (c.user.toLowerCase() === who) for (const [id, did] of Object.entries(c.places)) if (did.added && cities.has(id)) at(id).start = true;
  for (const [path, w] of Object.entries(works)) {
    const [, id, kind] = path.match(/^([^/]+\/[^/]+)\/([^/]+)\//) ?? [];
    if (w.by?.toLowerCase() !== who || w.imported || w.calm || !cities.has(id) || (kind !== "buildings" && kind !== "models") || !/^[wr]\d+$/.test(w.id)) continue;
    // A building's facts and its 3D model are one building.
    const { sizes } = at(id), old = sizes.get(w.id);
    if (!old || w.size > old.size) sizes.set(w.id, { name: w.name, size: w.size });
  }
  return [...found.values()].map(({ sizes, ...b }) => ({ ...b, buildings: [...sizes].sort((a, b) => b[1].size - a[1].size).map(([id, { name }]) => ({ id, name })) })).sort((a, b) => Number(b.start) - Number(a.start) || b.buildings.length - a.buildings.length);
}

/** What somebody chose with the form in .github/ISSUE_TEMPLATE/pet.yml: a pet, or null to take it home, and the last part of the city's address. */
export function choiceIn(body: string | null): { kind: string | null; place: string; on: string } | null {
  const said = (title: string) => body?.replaceAll("\r", "").split(`### ${title}\n`)[1]?.split("\n### ")[0].trim().toLowerCase() ?? "";
  const kind = said("Pet"), place = said("City"), on = said("Beside");
  if (!/^[a-z0-9-]{1,80}$/.test(place)) return null;
  if (kind === NONE) return { kind: null, place, on: "" };
  return (KINDS as readonly string[]).includes(kind) && /^(start|[wr]\d{1,15})$/.test(on) ? { kind, place, on } : null;
}

/** Everybody's pets now, by city. The issues are the only list: the newest choice of each person counts, and nobody has to look at it first. */
export function petsFrom(issues: PetIssue[], known: Known): Record<string, Pet[]> {
  const ids = new Map(known.places.filter((p) => p.kind === "city").map((p) => [pathOf(p.id).slice(1), p.id])), cities = new Map<string, Map<string, Pet>>(), built = new Map<string, Built[]>();
  for (const { body, user, state, state_reason, pull_request } of [...issues].sort((a, b) => a.number - b.number)) {
    const choice = choiceIn(body), id = choice && ids.get(choice.place);
    if (!choice || !id || pull_request || user?.type !== "User") continue;
    const who = user.login.toLowerCase(), pets = cities.get(id) ?? new Map<string, Pet>();
    cities.set(id, pets);
    // A maintainer takes a pet away by closing its issue as "not planned", or as a duplicate.
    if (!choice.kind || (state === "closed" && state_reason && state_reason !== "completed")) { pets.delete(who); continue; }
    if (!built.has(who)) built.set(who, builtBy(who, known));
    // Only beside what they built themselves, and only who added the city can have one where people come in.
    const own = built.get(who)!.find((b) => b.id === id);
    if (!own || !(choice.on === "start" ? own.start : own.buildings.some((b) => b.id === choice.on))) continue;
    if (!pets.has(who) && pets.size >= MOST) continue;
    if (choice.on === "start" && [...pets].some(([other, p]) => other !== who && p.on === "start")) continue;
    // A Map keeps the place of whoever was there first.
    pets.set(who, { by: user.login, kind: choice.kind, on: choice.on });
  }
  return Object.fromEntries([...cities].filter(([, pets]) => pets.size).map(([id, pets]) => [id, [...pets.values()]]));
}

/** Reads every choice from GitHub, a hundred at a time. */
export async function readPets(ask: <T>(path: string) => Promise<T>, known: Known): Promise<Record<string, Pet[]>> {
  const all = new Map<number, PetIssue>();
  for (let page = 1; ; page++) {
    // Half a list would take pets away, so then the last good one stays.
    if (page > 200) throw new Error("There are too many pets to read");
    const some = await ask<PetIssue[]>(`issues?labels=pet&state=all&sort=created&direction=asc&per_page=100&page=${page}`);
    for (const i of some) all.set(i.number, i);
    if (some.length < 100) break;
  }
  return petsFrom([...all.values()], known);
}

/** GitHub's form with everything filled in, so there is only its button left to press. */
export const formFor = ({ kind, place, on, name }: { /** Null takes the pet home. */ kind: string | null; place: string; on: string; name: string }) => `${REPO}/issues/new?${new URLSearchParams({ template: "pet.yml", title: kind ? `Pet: a ${kind} in ${name}` : `Pet: none in ${name}`, pet: kind ?? NONE, place: pathOf(place).slice(1), beside: kind ? on : "start" })}`;
