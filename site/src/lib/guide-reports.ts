import type { Store } from "./firestore.ts";
import { type Base, code, DAY, HOUR, limitsOf } from "./limits.ts";
import { type Guide, WHY, type Why } from "./local-guides.ts";

/**
 * What visitors reported about guides, in the list `guide-reports`. Nobody types anything: a report is a guide, a reason from a list, and what the guide said, which comes from the guide's own list and never from the sender.
 * As for the reports about buildings, nothing says who sent one.
 */
export const LIMITS = { hour: 10, day: 30, all: 500 };
const HEAVIEST = 500;
export type GuideReport = { id: string; place: string; guide: string; why: Why };

/** Reads a report that anyone may have sent, or gives null. */
export function parse(sent: unknown): GuideReport | null {
  const { id, place, guide, why } = (sent && typeof sent === "object" ? sent : {}) as Record<string, unknown>;
  if (typeof id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || typeof place !== "string" || !/^[a-z]{2}\/[a-z0-9-]+$/.test(place)) return null;
  if (typeof guide !== "string" || !/^[a-z\d-]{1,39}$/i.test(guide) || !WHY.includes(why as Why)) return null;
  return { id, place, guide, why: why as Why };
}

/** Takes a report from our own page, and gives the number to answer with. `guides` finds the guides of a place, or null for a place that isn't on the map. */
export async function receive(request: Request, base: Base | null, guides: (place: string) => Promise<Guide[] | null>): Promise<202 | 400 | 403 | 404 | 409 | 429 | 503> {
  if (!base) return 503;
  // Only our own pages may send one, so another site can't do it in a visitor's name.
  if (request.headers.get("Sec-Fetch-Site") !== "same-origin" || Number(request.headers.get("Content-Length") ?? 0) > HEAVIEST) return 403;
  const text = await request.text().catch(() => "");
  if (text.length > HEAVIEST) return 403;
  let report: GuideReport | null = null;
  try { report = parse(JSON.parse(text)); } catch { /* It isn't one of ours. */ }
  if (!report) return 400;
  const from = request.headers.get("x-real-ip") ?? "", { store } = base, now = base.now(), day = Math.floor(now / DAY), limits = limitsOf(base), path = `guide-reports/${report.id}`, counted: string[] = [];
  if (await store.get(path)) return 202;
  const about = (await guides(report.place))?.find((g) => g.id === report.guide);
  if (!about) return 404;
  // One connection counts once a day for each guide, so nobody can make it look like many.
  const own = `limits/${code(base.secret, `guide ${from} ${about.id} ${day}`)}`;
  if (await store.get(own)) return 409;
  // It counts before it is kept, so many at once can't get past a limit.
  for (const [what, most] of [[`guide ${from} ${Math.floor(now / HOUR)}`, LIMITS.hour], [`guide ${from} day ${day}`, LIMITS.day], [`guides ${day}`, LIMITS.all]] as const) {
    if (!(await limits.room(what, most))) { if (counted.length) await limits.back(...counted); return 429; }
    counted.push(what);
    if (!(await limits.take(what, most))) { await limits.back(...counted); return 429; }
  }
  if (await store.commit([{ add: path, data: { place: report.place, guide: about.id, why: report.why, said: about.says, at: now } }, { add: own, data: { at: now } }])) return 202;
  await limits.back(...counted);
  return (await store.get(path)) ? 202 : 409;
}

/** A store that forgets everything when the site stops, for trying guides out on one's own computer. */
export function memory(): Store {
  const docs = new Map<string, Record<string, string | number>>();
  return {
    async get(path) { return docs.get(path) ?? null; },
    async find(list, field, is, value, limit, newest) {
      const all = [...docs].filter(([k, d]) => k.startsWith(`${list}/`) && (is === "EQUAL" ? d[field] === value : is === "LESS_THAN" ? d[field] < value : d[field] > value)).map(([k, data]) => ({ id: k.split("/")[1], data }));
      return (newest ? all.sort((a, b) => Number(b.data[field]) - Number(a.data[field])) : all).slice(0, limit);
    },
    async size(list) { return [...docs.keys()].filter((k) => k.startsWith(`${list}/`)).length; },
    async commit(writes) {
      if (writes.some((w) => ("add" in w && docs.has(w.add)) || ("drop" in w && !docs.has(w.drop)))) return null;
      return writes.flatMap((w) => { if ("add" in w) docs.set(w.add, w.data); else if ("set" in w) docs.set(w.set, { ...docs.get(w.set), ...w.data }); else if ("drop" in w) docs.delete(w.drop); else { const n = Number(docs.get(w.count)?.n ?? 0) + w.by; docs.set(w.count, { ...docs.get(w.count), ...w.data, n }); return [n]; } return []; });
    },
  };
}
