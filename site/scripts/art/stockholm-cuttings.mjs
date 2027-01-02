// The cuttings and banks that Stockholm's railways and main roads run in, from Lantmäteriet's open 1 m heights. The map's usual grid has a height every 32 m, which fills a cutting halfway and leaves no wall for a tunnel to go into.
// Run with: node site/scripts/art/stockholm-cuttings.mjs, after stockholm-soder-ground.mjs. It changes only `hills` in scene.json, and squares that are finer already stay as they are.
// Afterwards run npm run roads, npm run trains, stockholm-bridges.mjs --rails, stockholm-mouths.mjs and stockholm-stations.mjs, in that order.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { readStreets } from "../../../packages/opencities/src/builder/streets.mjs";
import { stationGround } from "../../../packages/opencities/src/builder/cities/se-stockholm.mjs";
import { ENDS } from "./stockholm-stations-kit.mjs";

const { abs, ceil, floor, hypot, round, sqrt } = Math, folder = fileURLToPath(new URL("../../../places/se/stockholm/", import.meta.url)), json = (f) => JSON.parse(readFileSync(folder + f, "utf8"));
/** Meters that flat ground may miss the real one by, on average and at a single spot: at tunnel mouths, and beside tracks, main roads and other streets. Each square costs time when the city opens: 14,000 of them froze it for a third of a second. `MAIN` is how wide a main road is. More than `FAR` meters from the center, only `OUTER` times larger misses count. Ground that would lie `BURIED` meters over a track's bed always does. */
const MOUTH = [0.5, 2], RAIL = [1, 3], ROAD = [1.2, 4], STREET = [3, 6], MAIN = 11, FAR = 3200, OUTER = 1.8, BURIED = 0.75;
/** Essingeleden, from Gröndal to Karlberg, runs along slopes and into a tunnel all the way, so it keeps every square it needs, as [west, south, east, north]. */
const MOTORWAY = [-4400, -2600, -3000, 1500], FINE = [0.7, 2.4], inMotorway = (x, y) => x > MOTORWAY[0] && x < MOTORWAY[2] && y > MOTORWAY[1] && y < MOTORWAY[3];
const scene = json("scene.json"), rails = json("rails.json"), { center } = json("place.json"), { from } = project(center), { half, across, low, fine } = scene.hills, cell = (2 * half) / (across - 1), N = fine.across;
const spot = (x, y) => { const p = from([x * 2, y * 2]); return [p.lat, p.lon]; }, survey = await stationGround([...spot(-half - 40, -half - 40), ...spot(half + 40, half + 40)], console.log);

/** The heights inside every finer square there is, by its place in the grid. */
const kept = new Map(); { let square = 0, sum = 0, s = 0; for (const step of fine.squares) kept.set((square += step), Array.from({ length: N * N }, () => (sum += fine.steps[s++]))); }
let sum = 0; const up = scene.hills.steps.map((v) => (sum += v));
const asked = new Map(), ask = (x, y, most) => { if (abs(x) >= half || abs(y) >= half) return; const k = floor((half - y) / cell) * across + floor((x + half) / cell); if (!(asked.get(k)?.[0] <= most[0])) asked.set(k, most); };
/** Asks for the squares along a line, as wide as its bed and the slopes beside it, and past its ends, where a tunnel can begin. */
const along = (l, wide, most, past) => l.slice(1).forEach((b, i) => {
  const a = l[i], d = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], s0 = i ? 0 : -past, s1 = i + 2 === l.length ? d + past : d, n = ceil((s1 - s0) / 6);
  for (let k = 0; k <= n; k++) for (const v of [-1, -0.5, 0, 0.5, 1]) { const s = s0 + ((s1 - s0) * k) / n; ask(a[0] + u[0] * s - u[1] * v * wide, a[1] + u[1] * s + u[0] * v * wide, most); }
});
for (const [, ...f] of rails.tracks) { let p = [0, 0, 0]; const l = []; for (let i = 0; i < f.length; i += 3) l.push((p = p.map((v, j) => v + f[i + j] / 10))); along(l, 14, RAIL, 36); }
for (const [wide, ...f] of scene.roads) if (wide >= 6) along(Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2] / 2, f[i * 2 + 1] / 2]), wide / 2 + (wide >= MAIN ? 6 : 1), wide >= MAIN ? (inMotorway(f[0] / 2, f[1] / 2) ? FINE : ROAD) : STREET, 6);

for (const [x, y] of [...ENDS.map((e) => e.at), ...JSON.parse(readFileSync(new URL("./stockholm-road-tunnels.json", import.meta.url), "utf8")).mouths.map((m) => [m[1], m[2]])]) for (const i of [-32, 0, 32]) for (const j of [-32, 0, 32]) ask(x + i, y + j, MOUTH);

/** The beds of tracks and streets on the ground, as short pieces with the survey's height in their middle. Where the map begins a tunnel a little late, its last meters already lie under the hill, so they keep the height before it. */
const BEDS = new Map(), CELL = 24, real = (x, y) => { const v = survey(...spot(x, y)); return v === null || v === undefined ? null : v - low; };
/** Takes pits and walls out of a street's heights. The survey leaves bridges and lids out, so a street over a covered railway fell down to the tracks. No street climbs more than `HILLY`. */
const HILLY = 0.18, tame = (P, z) => {
  const far = [0]; P.slice(1).forEach((q, i) => far.push(far[i] + hypot(q[0] - P[i][0], q[1] - P[i][1])));
  const sweep = (v, way, sign) => { const out = [...v]; let was = null; for (let k = 0; k < v.length; k++) { const i = way > 0 ? k : v.length - 1 - k; if (out[i] === null) { was = null; continue; } if (was !== null) { const lim = out[was] - sign * HILLY * abs(far[i] - far[was]); if ((lim - out[i]) * sign > 0) out[i] = lim; } was = i; } return out; };
  const both = (v, sign, pick) => { const a = sweep(v, 1, sign), b = sweep(v, -1, sign); return a.map((q, i) => (q === null ? null : pick(q, b[i]))); };
  const full = both(z, 1, Math.min), flat = both(full, -1, Math.max), high = sweep(sweep(flat, 1, 1), -1, 1), low = sweep(sweep(flat, 1, -1), -1, -1);
  z.forEach((v, i) => { if (v !== null) z[i] = (high[i] + low[i]) / 2; });
};
/** The streets that the map calls bridges, without their last meters. The ground under those stays as the survey has it, so a street isn't laid across the railway that its bridge crosses. */
const SPANS = new Map(), { p: flat, found } = await readStreets(folder, json("place.json")); for (const w of found) if (w.tags.bridge && w.tags.bridge !== "no") {
  const l = w.geometry.filter(Boolean).map((q) => flat.to(q).map((v) => v / 2)); l.slice(1).forEach((b, i) => { const a = l[i], d = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; for (let s = 2; s < d - 1; s += 3) { const x = a[0] + u[0] * s, y = a[1] + u[1] * s, k = `${floor(x / CELL)},${floor(y / CELL)}`; SPANS.has(k) ? SPANS.get(k).push([x, y, u]) : SPANS.set(k, [[x, y, u]]); } });
}
const bridged = ([x, y], u) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [a, b, w] of SPANS.get(`${floor(x / CELL) + i},${floor(y / CELL) + j}`) ?? []) if (hypot(a - x, b - y) < 5 && abs(u[0] * w[0] + u[1] * w[1]) > 0.85) return true; return false; };
const bed = (l, half, rail, ends = [true, true]) => {
  const P = []; l.slice(1).forEach((b, i) => { const a = l[i], n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1; for (let k = i ? 1 : 0; k <= n; k++) P.push(a.map((v, j) => v + ((b[j] - v) * k) / n)); });
  // Tracks bring their own height. A roof or a lid over them, or a hill beside them, is higher in the survey, but the ground can't be.
  const z = P.map(([x, y, up]) => { const v = real(x, y); return v !== null && up !== undefined ? Math.min(v, up - 0.35) : v; }), end = (at) => { const near = Array.from({ length: Math.min(5, z.length - 1) }, (_, k) => z[at(k + 1)]).filter((v) => v !== null); for (let k = 0; k < Math.min(4, z.length); k++) { const least = Math.min(...near.slice(k)); if (near.slice(k).length && z[at(k)] !== null && z[at(k)] > least + 1.2) z[at(k)] = least; } return Math.min(...near); };
  const first = ends[0] ? end((k) => k) : NaN, last = ends[1] ? end((k) => z.length - 1 - k) : NaN;
  // A road that goes into a tunnel stays level until the wall behind its end.
  const on = (a, b, k) => [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k], wall = (a, b, v) => { const k = 5 / (hypot(a[0] - b[0], a[1] - b[1]) || 1), h = real(...on(a, b, k * 1.4)); return h !== null && Number.isFinite(v) && h > v + 2.5 ? on(a, b, k) : null; };
  if (P.length > 1) { const a = wall(P[0], P[1], first), b = wall(P.at(-1), P.at(-2), last); if (a) { P.unshift(a); z.unshift(first); } if (b) { P.push(b); z.push(last); } }
  // One height can hit a train, a car or a wall in the scan, so the middle one of three counts.
  const m = z.map((v, i) => { const o = [z[i - 1], v, z[i + 1]].filter((q) => q !== null && q !== undefined).sort((a, b) => a - b); return v === null || !o.length ? null : o[o.length >> 1]; });
  if (!rail) { tame(P, m); P.forEach((q, i) => { const a = P[i - 1] ?? q, b = P[i + 1] ?? q, d = hypot(b[0] - a[0], b[1] - a[1]) || 1; if (bridged(q, [(b[0] - a[0]) / d, (b[1] - a[1]) / d])) m[i] = null; }); }
  P.slice(1).forEach((q, i) => { const p = P[i]; if (m[i] === null || m[i + 1] === null) return; const s = [p, q, m[i], m[i + 1], half, rail]; for (let x = floor((Math.min(p[0], q[0]) - 9) / CELL); x <= floor((Math.max(p[0], q[0]) + 9) / CELL); x++) for (let y = floor((Math.min(p[1], q[1]) - 9) / CELL); y <= floor((Math.max(p[1], q[1]) + 9) / CELL); y++) { const k = `${x},${y}`; BEDS.has(k) ? BEDS.get(k).push(s) : BEDS.set(k, [s]); } });
};
/** The height of the ground at a spot: level across a track or a street, and the survey's own elsewhere. */
let onRails = false;
const level = (x, y) => {
  onRails = false;
  const v = real(x, y); if (v === null) return null; let best = null;
  for (const [p, q, a, b, half, rail] of BEDS.get(`${floor(x / CELL)},${floor(y / CELL)}`) ?? []) { const l = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 || 1, t = ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / l; if (t < -0.15 || t > 1.15) continue; const far = hypot(x - p[0] - (q[0] - p[0]) * t, y - p[1] - (q[1] - p[1]) * t) - half, z = a + (b - a) * t; if (far > (z < v ? (rail ? 2.6 : 0.8) : 0.4)) continue; const rank = far + (rail ? -3 : 0); if (!best || rank < best[0]) best = [rank, z, rail]; }
  onRails = Boolean(best?.[2]);
  return best && (best[2] || abs(best[1] - v) < (best[0] <= 0 ? 14 : 4)) ? best[1] : v;
};
// The first time, the tracks still lie on the usual ground and can run open where the real ground covers them. So only the survey counts then.
if (!process.argv.includes("--first")) for (const [k, ...f] of rails.tracks) if (k < 2 || k === 7) { let p = [0, 0, 0]; const l = []; for (let i = 0; i < f.length; i += 3) l.push((p = p.map((v, j) => v + f[i + j] / 10))); bed(l, 2, true); }
/** The map cuts a street at every corner. Pieces that go on nearly straight become one line again, so a pit under a short piece is seen for what it is. */
const lines = scene.roads.filter(([wide]) => wide >= 5).map(([wide, ...f]) => ({ wide, l: Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2] / 2, f[i * 2 + 1] / 2]) })).sort((a, b) => b.wide - a.wide), meet = new Map(), key = (p) => p.join();
for (const o of lines) for (const e of [0, 1]) { const k = key(o.l.at(-e)); if (!meet.has(k)) meet.set(k, []); meet.get(k).push([o, e]); }
const raised = new Set(scene.decks.flatMap(([, ...f]) => [[f[0], f[1]], [f.at(-3), f.at(-2)]]).flatMap(([x, y]) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${round(x / 16) + i},${round(y / 16) + j}`))));
const lone = (p) => meet.get(key(p)).length < 2 && !raised.has(`${round(p[0] / 8)},${round(p[1] / 8)}`), out = (l, e) => { const [a, b] = e ? [l.at(-1), l.at(-2)] : [l[0], l[1]], d = hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / d, (a[1] - b[1]) / d]; }, used = new Set();
for (const o of lines) {
  if (used.has(o)) continue; used.add(o); let l = o.l;
  for (const way of [0, 1]) for (;;) { const e = way ? l.at(-1) : l[0], u = out(l, way); let best = null; for (const [q, f] of meet.get(key(e))) { if (used.has(q)) continue; const w = out(q.l, f), straight = -(u[0] * w[0] + u[1] * w[1]) - abs(q.wide - o.wide) * 0.02; if (straight > 0.75 && (!best || straight > best[0])) best = [straight, q, f]; } if (!best) break; const [, q, f] = best, more = f ? [...q.l].reverse() : q.l; used.add(q); l = way ? [...l, ...more.slice(1)] : [...[...more].reverse(), ...l.slice(1)]; }
  bed(l, o.wide / 2, false, [lone(l[0]), lone(l.at(-1))]);
}

let added = 0;
for (const [k, most] of asked) {
  const c = k % across, r = floor(k / across); if (kept.has(k) || c + 1 >= across || r + 1 >= across) continue;
  const [a, b, d, g] = [k, k + 1, k + across, k + across + 1].map((q) => up[q]), own = []; let miss = 0, dry = 0, worst = 0, buried = false;
  // Where the survey has water, the map's own height stays.
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, flat = u + v <= 1 ? a + (b - a) * u + (d - a) * v : g + (d - g) * (1 - u) + (b - g) * (1 - v), h = level((c + u) * cell - half, half - (r + v) * cell); if (h !== null && onRails && flat / 10 > h + BURIED) buried = true; const z = h === null ? flat : (dry++, h * 10); own.push(round(z)); miss += ((z - flat) / 10) ** 2; worst = Math.max(worst, abs(z - flat) / 10); }
  const less = most !== MOUTH && most !== FINE && hypot(c * cell - half, half - r * cell) > FAR ? OUTER : 1; if (dry && (buried || sqrt(miss / (N * N)) > most[0] * less || worst > most[1] * less)) { kept.set(k, own); added++; }
}
// The corners belong to the usual grid. With their old heights they stood up like small pyramids between the tracks.
for (const [k, own] of kept) { up[k] = own[0]; for (const q of [k + 1, k + across, k + across + 1]) if (!kept.has(q)) { const h = level((q % across) * cell - half, half - floor(q / across) * cell); if (h !== null) up[q] = round(h * 10); } }
let last = 0; scene.hills.steps = up.map((v) => { const n = v - last; last = v; return n; });
const squares = [], steps = []; let square = 0, before = 0;
for (const [k, own] of [...kept].sort((a, b) => a[0] - b[0])) { squares.push(k - square); square = k; for (const v of own) { steps.push(v - before); before = v; } }
scene.hills = { ...scene.hills, fine: { across: N, squares, steps } }; writeFileSync(`${folder}scene.json`, JSON.stringify(scene));
console.log(`${added} finer squares more, ${kept.size} in all, ${round(JSON.stringify(scene.hills.fine).length / 1024)} KB.`);
