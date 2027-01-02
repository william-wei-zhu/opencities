// Sights around Jiufen: the stepped lane of the old town with its lanterns, and the remains of the shrine above Jinguashi. Photos are listed in SOURCES.md.
// Run it again after places/tw/jiufen is built again, because the steps rest on the map's ground: node --experimental-strip-types site/scripts/art/jiufen.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PAVING, SHOPS, STEPS, sunk, TERRACE } from "../../../packages/opencities/src/builder/cities/tw-jiufen.mjs";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { back, FALLS, FLOORS, HALL, LOW, near, TANKS, TOP, WALLS } from "../../../packages/opencities/src/builder/jinguashi.mjs";
import { unpack } from "../../../packages/opencities/src/engine/garden-kinds.mjs";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import { noise } from "./crags.mjs";
import { along, glb, rect, round, shape } from "./tools.mjs";

const folder = "places/tw/jiufen", KY = 111320, { sin, cos, PI, hypot, floor, max, min, abs, ceil } = Math;
const read = (f) => JSON.parse(readFileSync(join(folder, f), "utf8")), { hills } = read("scene.json"), { center } = read("place.json"), KX = KY * cos((center[0] * PI) / 180);
const drawn = groundOf(hills), bare = (x, y) => drawn(x, -y) + (hills.low ?? 0);
/** Meters east and north of the map's center, and back. */
const onMap = ([lat, lon]) => [(lon - center[1]) * KX, (lat - center[0]) * KY], offMap = ([x, y]) => [center[0] + y / KY, center[1] + x / KX];
/** The ground as it would be without the hollow under the paving. */
const land = (x, y) => bare(x, y) + sunk(...offMap([x, y]));
const out = mkdtempSync(join(tmpdir(), "jiufen-")), common = { by: "rajivjc", terrainFit: true, source: "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/jiufen.mjs", license: "MIT" };
const add = async (id, s, o, simple) => { const [file, plain] = [id, `${id}-simple`].map((n) => join(out, `${n}.glb`)); writeFileSync(file, glb(s)); if (simple) writeFileSync(plain, glb(simple)); await addLandmark(folder, file, { ...common, id, ...o, ...(simple && { plain }) }, console.log); };
const wanted = process.argv.slice(2), doing = (id) => !wanted.length || wanted.includes(id);
const chance = (n) => { const v = sin(n * 12.9898 + 4.1) * 43758.5453; return v - floor(v); };

/** Moves everything drawn so far to a spot and turns it clockwise, in degrees. */
const put = (d, part, [x, y, z], turn = 0) => { const a = (turn * PI) / 180, c = cos(a), s = sin(a); for (const [m, p] of part.sets) { const q = []; for (let i = 0; i < p.length; i += 3) q.push(p[i] * c - p[i + 2] * s + x, p[i + 1] + y, p[i] * s + p[i + 2] * c + z); if (!d.sets.has(m)) d.sets.set(m, []); const to = d.sets.get(m); for (const v of q) to.push(v); } };
/** A round post from rings of [height, radius]. */
const lathe = (d, m, rings, x = 0, z = 0, n = 12, o) => d.skin(m, rings.map(([y, r]) => round(r, y, n, x, z)), o);

/* ---------------------------------------------------------------- the shrine */
const GRANITE = "stone #a39a88", PALE = "stone #b9b2a3", DARK = "stone #7d776c", SLAB = ["concrete #b3aa98", "concrete #a89f8d", "concrete #bdb4a3"], RAIL = "concrete #b5b1a8";
/** One of the ten posts that carried the roof of the hall. */
function post(d, x, z, tall, n) {
  lathe(d, GRANITE, [[0, 0.33], [0.12, 0.33], [0.16, 0.26], [tall - 0.62, 0.21], [tall - 0.6, 0.25], [tall - 0.5, 0.25], [tall - 0.48, 0.2]], x, z, n, { cap: false });
  lathe(d, GRANITE, [[tall - 0.48, 0.21], [tall - 0.42, 0.27], [tall - 0.02, 0.27], [tall, 0.25]], x, z, n);
}
/** A stone lantern: stepped foot, a waisted leg, the box for the light and a roof with a ball on it. */
function lantern(d, x, z, k = 1, simple = false) {
  const sq = (y, w) => rect(x, z, w * k, w * k, y * k), skin = (m, l, o) => d.skin(m, l.map(([y, w]) => sq(y, w)), o);
  skin(PALE, [[0, 1.3], [0.22, 1.3]]); skin(PALE, [[0.22, 1.02], [0.42, 1.02]]);
  skin(PALE, [[0.42, 0.92], [0.55, 0.78], [0.8, 0.52], [1.05, 0.42], [1.25, 0.42], [1.42, 0.52]], { cap: false });
  skin(PALE, [[1.42, 0.52], [1.52, 0.78], [1.68, 0.78]], { base: true });
  if (simple) skin(DARK, [[1.68, 0.5], [2.08, 0.5]]); else for (const i of [-1, 1]) for (const j of [-1, 1]) d.box(DARK, x + i * 0.2 * k, z + j * 0.2 * k, 0.1 * k, 0.1 * k, 1.68 * k, 2.08 * k);
  skin(PALE, [[2.08, 0.95], [2.18, 1.12], [2.3, 0.62], [2.42, 0.24]], { base: true });
  if (!simple) lathe(d, PALE, [[2.42 * k, 0.08 * k], [2.5 * k, 0.14 * k], [2.6 * k, 0.12 * k], [2.68 * k, 0.02 * k]], x, z, 8);
}
/** Drawn along the terrace: x is the way to the valley's side, and -z the way from the gate to the altar. */
function shrine(simple = false) {
  const d = shape(), N = simple ? 7 : 16;
  // The gate, of round concrete beams.
  const G = 4.7, W = 2.35;
  for (const x of [-W, W]) lathe(d, GRANITE, [[-0.6, 0.24], [G, 0.19]], x, 0, N);
  const log = (y, half, r) => { const n = simple ? 6 : 12, ring = (x) => Array.from({ length: n }, (_, i) => [x, y + r * sin((i / n) * 2 * PI), r * cos((i / n) * 2 * PI)]); d.skin(GRANITE, [ring(-half), ring(half)], { base: true }); };
  log(G + 0.16, W + 0.95, 0.21); d.box(GRANITE, 0, 0, 2 * W + 0.1, 0.16, G - 0.95, G - 0.68);
  // The path and the cracked paving of the hall. The shade of each slab is made up.
  const slab = (x0, x1, z0, z1, y, step) => { if (simple) return d.box(SLAB[0], (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, abs(z1 - z0), -0.7, y); for (let x = x0; x < x1 - 0.01; x += step) for (let z = z0; z > z1 + 0.01; z -= step) { const a = min(step, x1 - x), b = min(step, z - z1), t = chance(x * 7.3 + z * 3.1); d.box(SLAB[floor(t * 3)], x + a / 2, z - b / 2, a - 0.04, b - 0.04, -0.7, y - 0.03 * chance(x * 3.7 + z * 9.2)); } };
  for (const [i, [from, to, half]] of PAVING.entries()) slab(-half, half, -from, -to, i ? 0.1 : 0.07, i ? 1.975 : 1.8);
  for (const x of [-2.55, 2.55]) { d.box(GRANITE, x, -12.6, 1.1, 1.1, -0.7, 0.03); lantern(d, x, -12.6, 1, simple); }
  // Four posts across, at three depths. The two in the middle stand open.
  for (const [i, z] of [-16, -18.35, -20.7].entries()) for (const x of i === 1 ? [-3.6, 3.6] : [-3.6, -1.45, 1.45, 3.6]) post(d, x, z, i === 2 && abs(x) < 2 ? 4.5 : 4.2, N);
  // The altar on its walled base, with a flight of steps between curved cheeks.
  const Z = -25.9, END = -36.4, H = 1.0;
  if (simple) d.box("ashlar #6f6b64", 0, (Z + END) / 2, 6.9, Z - END, -0.6, H);
  else { d.box("ashlar #6f6b64", 0, (Z + END) / 2, 6.8, Z - END - 0.1, -0.6, H - 0.14); d.box(PALE, 0, (Z + END) / 2, 7, Z - END, H - 0.14, H); }
  const flight = (from, z0, half, rise, n, tread) => { for (let i = 0; i < n; i++) d.box(i % 2 ? PALE : GRANITE, 0, z0 - ((i + n) * tread) / 2, 2 * half, (n - i) * tread, from + (i ? i * rise : -0.4), from + (i + 1) * rise); };
  flight(0, Z + 1.6, 1.35, H / 5, 5, 0.32);
  for (const x of [-1.52, 1.52]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, y = (t) => 0.22 + (H + 0.12) * t ** 0.75, z = (t) => Z + 1.95 - 1.95 * t, L = x - 0.13, R = x + 0.13; d.quad(PALE, [L, y(a), z(a)], [R, y(a), z(a)], [R, y(b), z(b)], [L, y(b), z(b)]); d.quad(PALE, [R, y(a), z(a)], [R, -0.3, z(a)], [R, -0.3, z(b)], [R, y(b), z(b)]); d.quad(PALE, [L, -0.3, z(a)], [L, y(a), z(a)], [L, y(b), z(b)], [L, -0.3, z(b)]); if (!i) d.quad(PALE, [L, -0.3, z(a)], [R, -0.3, z(a)], [R, y(a), z(a)], [L, y(a), z(a)]); }
  flight(H, Z - 2.1, 1.1, 0.19, 5, 0.3);
  const TOP = H + 0.95; d.box("ashlar #7a756c", 0, -31.9, 3.6, 4.8, H - 0.05, TOP);
  for (const [x, z, w, l] of [[-1.72, -31.9, 0.2, 4.8], [1.72, -31.9, 0.2, 4.8], [0, -34.2, 3.24, 0.2]]) { d.box(GRANITE, x, z, w, l, TOP, TOP + 0.55); d.box(PALE, x, z, w + 0.14, l + 0.14, TOP + 0.55, TOP + 0.68); }
  // Square posts of the lost fence.
  for (const [x, z, h] of [[-3.15, Z - 0.35, 0.95], [-2.1, Z - 0.35, 0.8], [2.1, Z - 0.35, 0.75], [3.15, Z - 0.35, 0.95], [-3.15, -30, 0.95], [3.15, -30, 0.95], [-3.15, END + 0.4, 0.95], [3.15, END + 0.4, 0.95], [-1.25, Z - 2.3, 1.3], [1.25, Z - 2.3, 1.3]]) { d.box(DARK, x, z, 0.3, 0.3, H - 0.05, H + h); if (!simple) d.skin(DARK, [rect(x, z, 0.3, 0.3, H + h), rect(x, z, 0.16, 0.16, H + h + 0.08)]); }
  // The rail on the valley's side stands on the retaining wall that the map has.
  const side = (z) => TERRACE.valley(-z) - 0.45, step = simple ? 9 : 1.8;
  for (let z = 1.5; z > -34; z -= step) { const a = [side(z), 0, z], b = [side(z - step), 0, z - step]; d.box(RAIL, a[0], a[2], 0.18, 0.18, -0.3, 0.95); for (const y of [0.5, 0.86]) rod(d, RAIL, [a[0], y, a[2]], [b[0], y, b[2]], 0.1); }
  for (let z = 2.5, k = simple ? 6 : 2; z > -36; z -= k) { const X = (q) => TERRACE.valley(-q), a = X(z), b = X(z - k), w = "ashlar #77756c"; d.quad(w, [a + (simple ? 0 : 0.9), -4.8, z], [b + (simple ? 0 : 0.9), -4.8, z - k], [b, 0.02, z - k], [a, 0.02, z]); d.quad(PALE, [a, 0.02, z], [b, 0.02, z - k], [b - 0.4, 0.02, z - k], [a - 0.4, 0.02, z]); }
  return d;
}
/** A model stands on the ground at its spot, which is the hollow here. */
const raised = (part) => { const d = shape(); put(d, part, [0, sunk(...TERRACE.gate), 0]); return d.turn(-TERRACE.facing); };
if (doing("gold-shrine")) await add("gold-shrine", raised(shrine()), {
  building: "w284349157", name: "Gold Shrine", land: true, at: TERRACE.gate, gates: [{ width: 4, height: 3.6, ends: [-1.6, 1.6].map((t) => { const [x, y] = onMap(TERRACE.gate), f = (TERRACE.facing * PI) / 180; return offMap([x + t * sin(f), y + t * cos(f)]); }) }],
  notes: "Drawn in code after openly licensed photos listed in SOURCES.md. The gate, the path, the retaining wall and the outline of the shrine are OpenStreetMap's. Sizes such as the 4.2 m posts are measured from people in the photos and good to about 0.4 m. The even height of the terrace is an estimate, and which stone is paler is made up.",
}, raised(shrine(true)));

/* ------------------------------------------------------- the two old lanes */
const { buildings, roads, water = [] } = read("scene.json"), pairs = (l) => Array.from({ length: l.length >> 1 }, (_, i) => [l[2 * i] / 2, l[2 * i + 1] / 2]);
const inside = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** A lane as a line with lengths. `side` is meters to the right of its middle. The direction is evened out over a few meters. */
function laneOf(line) {
  const flat = line.map(onMap), run = [0]; for (let i = 1; i < flat.length; i++) run.push(run[i - 1] + hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]));
  const long = run.at(-1), mid = (s) => { s = max(0, min(long, s)); let i = 0; while (i + 2 < run.length && s > run[i + 1]) i++; const t = (s - run[i]) / (run[i + 1] - run[i]); return [0, 1].map((k) => flat[i][k] + (flat[i + 1][k] - flat[i][k]) * t); };
  const way = (s, r = 3) => { const a = mid(s - r), b = mid(s + r), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const beside = ([x, y]) => { let best = { off: Infinity }; for (let i = 0; i + 1 < flat.length; i++) { const [[a, b], [c, d]] = [flat[i], flat[i + 1]], l = run[i + 1] - run[i], t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l ** 2)), off = hypot(x - a - t * (c - a), y - b - t * (d - b)); if (off < best.off) best = { off, s: run[i] + t * l, side: (c - a) * (y - b) - (d - b) * (x - a) < 0 ? 1 : -1 }; } return best; };
  return { long, mid, way, beside, spot: (s, side = 0) => { const u = way(s), p = mid(s); return [p[0] + u[1] * side, p[1] - u[0] * side]; } };
}
const LANES = [{ ...laneOf(STEPS), half: 1.45 }, { ...laneOf(SHOPS), half: 1.6 }];
const RED = "neon #d63a26", CORD = "paint #2b2826", IRON = "metal #24272a", GOLD = "paint #c79a45", STONE = ["stone #87847d", "stone #7c7a74", "stone #918d84"];
/** Things around one spot of the map: what is drawn there gets meters east, up and south of it. */
const around = (spot) => { const [ox, oy] = spot, base = bare(ox, oy); return { spot, base, up: ([x, y]) => land(x, y) - base, at: ([x, y], h) => [x - ox, h, oy - y] }; };
/** A solid with four corners below and four above, each going around the same way. Its faces turn outward by themselves. */
function block(d, m, low, high, skip = "") {
  const c = [...low, ...high].reduce((t, p) => t.map((v, k) => v + p[k] / 8), [0, 0, 0]), face = (q) => { const e = [0, 1, 2].map((k) => q[1][k] - q[0][k]), f = [0, 1, 2].map((k) => q[3][k] - q[0][k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], w = [0, 1, 2].reduce((t, k) => t + n[k] * ((q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4 - c[k]), 0); d.quad(m, ...(w > 0 ? q : [q[0], q[3], q[2], q[1]])); };
  for (let i = 0; i < 4; i++) face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]]);
  if (!skip.includes("t")) face(high); if (!skip.includes("b")) face(low);
}
/** A straight bar with a square section. */
function rod(d, m, a, b, w) {
  const u = [0, 1, 2].map((k) => b[k] - a[k]), flat = hypot(u[0], u[2]), l = hypot(flat, u[1]), s = flat < 0.05 * l ? [1, 0, 0] : [-u[2] / flat, 0, u[0] / flat], v = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]].map((t) => t / l), end = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((k) => p[k] + ((i * s[k] + j * v[k]) * w) / 2));
  block(d, m, end(a), end(b));
}
/** A paper lantern on its cord. */
function paper(d, [x, y, z], r = 0.24) { lathe(d, RED, [[y - r * 0.86, r * 0.42], [y - r * 0.35, r * 0.95], [y + r * 0.35, r * 0.95], [y + r * 0.86, r * 0.42]], x, z, 7, { base: true }); d.box(GOLD, x, z, r * 0.7, r * 0.7, y - r * 0.98, y - r * 0.84); }

/** Where OpenStreetMap has a tea house. The house nearest to each gets a timber front. */
const TEA = [[25.108155, 121.843534], [25.108667, 121.843767], [25.108243, 121.84355], [25.108425, 121.843373], [25.107876, 121.843161]].map(onMap);
/** The tea house with three rows of lanterns, east of the steps. The map has only a point for it, so its outline is an estimate: meters along the lane, uphill to downhill, and away from it. */
const TEAHOUSE = (() => { const u = [-0.331, 0.9436], o = [0.9436, 0.331], c = [12, -0.7]; return { spot: ([t, k]) => [c[0] + u[0] * t + o[0] * k, c[1] + u[1] * t + o[1] * k], ring: [[-9.3, 0], [0, 0], [10.2, 4.1], [7.6, 10.6], [-9.3, 6.6]], deck: [[10.4, 4.2], [16.6, 6.2], [14.6, 12.4], [7.9, 10.6]] }; })();
/** Houses along both lanes. No open map has their outlines, but the city's list of house numbers says where each one is, and photos show how the street looks.
 * So each stands at its own number and faces the lane. Its width comes from the distance to its neighbors, and its depth, floors and colors are typical ones. */
function frontages() {
  // The best known tea house is drawn below, and a terrace belongs to it.
  const own = [TEAHOUSE.ring, TEAHOUSE.deck].map((r) => r.map(TEAHOUSE.spot));
  const doors = JSON.parse(readFileSync(new URL("../../../packages/opencities/src/builder/cities/data/jiufen-doors.json", import.meta.url), "utf8")).map(onMap), sides = new Map();
  for (const p of doors) { const near = LANES.map((l, lane) => ({ lane, ...l.beside(p) })).sort((a, b) => a.off - b.off)[0]; if (near.off > 13 || near.s < 1 || near.s > LANES[near.lane].long - 1) continue; const k = `${near.lane}${near.side}`; sides.set(k, [...(sides.get(k) ?? []), near]); }
  const wet = water.map((l) => pairs(l)), taken = buildings.map(([, , ...r]) => pairs(r)).filter((r) => r.length > 2 && hypot(r[0][0] - 40, r[0][1]) < 500).concat(own), drives = roads.map(([w, ...l]) => [w, pairs(l)]).filter(([, l]) => l.some(([x, y]) => hypot(x - 40, y) < 400)), out = [];
  const onDrive = ([x, y]) => drives.some(([w, l]) => l.some(([a, b], i) => { if (!i) return false; const [c, e] = l[i - 1], t = max(0, min(1, ((x - c) * (a - c) + (y - e) * (b - e)) / ((a - c) ** 2 + (b - e) ** 2 || 1))); return hypot(x - c - t * (a - c), y - e - t * (b - e)) < w / 2 + 0.5; }));
  // No house stands on the map's own stairs and paths between the houses. The lanes themselves are measured above.
  const ways = [...read("stairs.json").flights.map(([id, , l, wide]) => [id, l, typeof wide === "number" ? wide : 2.2]), ...read("footpaths.json").paths.map(([id, , l, wide]) => [id, l, wide ?? 1.5])].filter(([id]) => !/^w(217815406|1420860589|72525047|467866399)\b/.test(id)).map(([, l, wide]) => [min(wide, 3), unpack(l).map(onMap)]).filter(([, l]) => l.some(([x, y]) => hypot(x - 40, y) < 400)).map(([wide, l]) => ({ wide, ...laneOf(l.map(offMap)) }));
  const onWay = (q) => ways.some((l) => l.beside(q).off < l.wide / 2 + 0.15);
  for (const list of sides.values()) {
    list.sort((a, b) => a.s - b.s);
    // Doors closer than a narrow house belong to the same one.
    const homes = []; for (const h of list) if (homes.length && h.s - homes.at(-1).s < 2.8) homes.at(-1).s = (homes.at(-1).s + h.s) / 2; else homes.push({ ...h });
    homes.forEach((h, i) => {
      const L = LANES[h.lane], n = Math.round(h.s * 7 + h.lane * 1000 + h.side * 3), from = max(h.s - 3.4, i ? (homes[i - 1].s + h.s) / 2 : -9), to = min(h.s + 3.4, i + 1 < homes.length ? (homes[i + 1].s + h.s) / 2 : 1e9), wide = to - from - 0.06, c = (from + to) / 2, u = L.way(c, 2.5), o = [u[1] * h.side, -u[0] * h.side];
      // A house that would stand on a neighbor is less deep or farther back, and one that would only stand on a path is narrower.
      let path = false;
      const F = L.half + 0.35, D = 6.4 + 2.2 * chance(n), all = wide;
      for (const [front, deep, wide, off] of [[F, D, all, 0], [F, 5, all, 0], [max(F, h.off - 2), 5, all, 0], ...[0.8, 0.6].flatMap((k) => [-1, 1].map((e) => [F, 5, all * k, (e * all * (1 - k)) / 2])).filter(([, , w]) => w >= 2.6)]) {
        if (wide < all && !path) break;
        const mid = L.mid(c + off), p = (t, k) => [mid[0] + u[0] * t + o[0] * (front + k), mid[1] + u[1] * t + o[1] * (front + k)], ring = [p(-wide / 2, 0), p(wide / 2, 0), p(wide / 2, deep), p(-wide / 2, deep)];
        const tests = [0.02, 0.27, 0.5, 0.73, 0.98].flatMap((a) => [0.02, 0.27, 0.5, 0.73, 0.98].map((b) => p((a - 0.5) * wide, b * deep)));
        if (tests.some((q) => taken.some((r) => inside(q, r)) || onDrive(q) || wet.some((r) => inside(q, r)) || LANES.some((l) => l.beside(q).off < l.half + 0.1)) || taken.some((r) => r.some((q) => inside(q, ring)))) continue;
        if (tests.some(onWay)) { path = true; continue; }
        taken.push(ring); out.push({ ...h, n, wide, deep, p, ring, s: c + off }); break;
      }
    });
  }
  for (const t of TEA) { const [near] = out.map((h) => [hypot(...h.ring.reduce(([x, y], q) => [x + q[0] / 4, y + q[1] / 4], [-t[0], -t[1]])), h]).sort((a, b) => a[0] - b[0]); if (near?.[0] < 14) near[1].tea = true; }
  return out;
}
const PLASTER = ["paint #8b8a85", "paint #a19d94", "paint #c3a497", "paint #cfc6b2", "paint #77777a", "paint #b8b3a6"], WOOD = "paint #43332a", BEAM = "paint #2c211b", TAR = ["slate #45474a", "slate #505255", "slate #3b3d40"], DECK = "concrete #76766f", PANE = "glass #57564f", OPEN = "lamp #e0b070", CLOTH = ["paint #4d6b57", "paint #8c4038", "paint #56697d", "paint #a08c62"];
/** One house. `tea` ones have dark timber fronts with rows of lanterns under each floor's eaves, as the tea houses on the steps do. */
function house(d, A, h, simple) {
  const { p, wide: W, deep: D, n } = h, tea = h.tea, F = 2.9, back = max(...h.ring.map((q) => A.up(q))) - A.up(p(0, -0.4)), typical = tea ? 3 : chance(n + 1) < 0.22 ? 1 : chance(n + 2) < 0.72 ? 2 : 3, /* A house dug into the hill is well taller than the ground behind it. */ floors = max(typical, ceil((back + 1.6) / F)), a = -W / 2, b = W / 2;
  // The door stands on the lane, and the walls go down to the ground behind it.
  const heights = h.ring.map((q) => A.up(q)), y0 = A.up(p(0, -0.4)) + 0.12, foot = min(...heights, y0) - 0.6, top = y0 + floors * F, wall = tea ? WOOD : PLASTER[floor(chance(n + 3) * PLASTER.length)];
  const box = (m, t0, t1, k0, k1, h0, h1, skip) => { const r = [p(t0, k0), p(t1, k0), p(t1, k1), p(t0, k1)]; block(d, m, r.map((q) => A.at(q, h0)), r.map((q) => A.at(q, h1)), skip); };
  box(wall, a, b, 0, D, foot, top, "b");
  const gable = !tea && chance(n + 4) < 0.45, tar = TAR[floor(chance(n + 6) * 3)];
  if (gable) { const e = 0.35, r = 1.15, q = (t, k, y) => A.at(p(t, k), y), l = (k, y) => [q(a - 0.1, k, y), q(b + 0.1, k, y)]; const [f0, f1] = l(-e, top - 0.05), [m0, m1] = l(D / 2, top + r), [g0, g1] = l(D + e, top - 0.05); for (const quad of [[f0, f1, m1, m0], [m0, m1, g1, g0]]) { const [s0, s1, s2] = quad, ny = (s1[2] - s0[2]) * (s2[0] - s0[0]) - (s1[0] - s0[0]) * (s2[2] - s0[2]); d.quad(tar, ...(ny > 0 ? quad : [quad[0], quad[3], quad[2], quad[1]])); } block(d, wall, [q(a, 0, top - 0.1), q(b, 0, top - 0.1), q(b, D, top - 0.1), q(a, D, top - 0.1)], [q(a, D / 2 - 0.02, top + r - 0.1), q(b, D / 2 - 0.02, top + r - 0.1), q(b, D / 2 + 0.02, top + r - 0.1), q(a, D / 2 + 0.02, top + r - 0.1)], "tb"); }
  else if (simple) box(DECK, a, b, 0, D, top, top + 0.5, "b");
  else { box(DECK, a + 0.1, b - 0.1, 0.1, D - 0.1, top, top + 0.06, "b"); for (const r of [[a, b, 0, 0.14], [a, b, D - 0.14, D], [a, a + 0.14, 0.14, D - 0.14], [b - 0.14, b, 0.14, D - 0.14]]) box(wall, ...r, top - 0.02, top + 0.7, "b"); if (chance(n + 7) < 0.4) { const [x, , z] = A.at(p(a + 1, D - 1.2), 0); lathe(d, "steel #b9bcbd", [[top + 0.5, 0.42], [top + 1.7, 0.42], [top + 1.9, 0.1]], x, z, 10); } }
  // Plain windows on the back, which looks over the valley or up the hill.
  const behind = max(A.up(p(0, D + 0.3)), y0 - 0.5); for (let k = 0; k < floors; k++) { const y = y0 + k * F + 0.9; if (y > behind + 0.4) for (const t of W > 4 ? [a + W * 0.28, a + W * 0.72] : [0]) box(PANE, t - 0.55, t + 0.55, D, D + 0.05, y, y + 1.15, "b"); }
  if (simple) return;
  // The open front of a shop, lit after dark, under an awning without any writing.
  box(tea ? BEAM : "paint #55504a", a + 0.25, b - 0.25, -0.03, 0, y0, y0 + 2.45, "b"); box(OPEN, a + 0.4, b - 0.4, -0.06, 0, y0 + 0.02, y0 + 2.3, "b");
  for (let t = a + 0.4 + W / 4; t < b - 0.6; t += W / 4) box(BEAM, t - 0.05, t + 0.05, -0.1, 0, y0, y0 + 2.3, "b");
  { const q = (t, k, y) => A.at(p(t, k), y), m = tea ? tar : CLOTH[floor(chance(n + 8) * 4)], r = [q(a + 0.1, 0, y0 + 2.75), q(b - 0.1, 0, y0 + 2.75), q(b - 0.1, -0.75, y0 + 2.45), q(a + 0.1, -0.75, y0 + 2.45)]; block(d, m, r.map(([x, y, z]) => [x, y - 0.05, z]), r); }
  for (let k = 1; k < floors; k++) {
    const y = y0 + k * F;
    if (tea) {
      box(OPEN, a + 0.3, b - 0.3, -0.04, 0, y + 0.95, y + 2.35, "b"); box(BEAM, a, b, -0.12, 0, y + 0.02, y + 0.92);
      for (let t = a + 0.3; t <= b - 0.25; t += 0.62) box(BEAM, t - 0.035, t + 0.035, -0.09, 0, y + 0.92, y + 2.35, "b"); box(BEAM, a + 0.3, b - 0.3, -0.09, 0, y + 1.75, y + 1.82, "b");
      const q = (t, o, z) => A.at(p(t, o), z), r = [q(a - 0.1, 0, y + 2.85), q(b + 0.1, 0, y + 2.85), q(b + 0.1, -0.7, y + 2.55), q(a - 0.1, -0.7, y + 2.55)]; block(d, tar, r.map(([x, z, w]) => [x, z - 0.06, w]), r);
      const many = floor(W / 0.95); for (let i = 0; i < many; i++) paper(d, q(a + ((i + 0.5) * W) / many, -0.52, y + 2.27), 0.2);
    } else {
      const many = W > 4.4 ? 2 : 1, w = min(1.5, W / many - 0.8); for (let i = 0; i < many; i++) { const t = a + ((i + 0.5) * W) / many; box("paint #d5d2c8", t - w / 2 - 0.08, t + w / 2 + 0.08, -0.05, 0, y + 0.82, y + 2.2, "b"); box(PANE, t - w / 2, t + w / 2, -0.07, 0, y + 0.9, y + 2.12, "b"); box("paint #d5d2c8", t - 0.03, t + 0.03, -0.09, 0, y + 0.9, y + 2.12, "b"); }
      if (chance(n + 9 + k) < 0.4) { box(DECK, a + 0.2, b - 0.2, -0.75, 0, y - 0.12, y); for (let t = a + 0.25; t <= b - 0.2; t += 0.45) box(IRON, t - 0.02, t + 0.02, -0.74, -0.7, y, y + 0.95, "b"); box(IRON, a + 0.2, b - 0.2, -0.76, -0.68, y + 0.93, y + 0.98); }
    }
  }
}
const homes = frontages(); console.log(`${homes.length} houses at their numbers along the two lanes.`);

/** Each step rises about 16 cm and is as deep as the slope asks for. Where streets cross, the lane is nearly level. */
function steps(simple = false) {
  const d = shape(), L = LANES[0], LONG = L.long, HALF = L.half, A = around(L.mid(LONG / 2)), up = (s) => A.up(L.mid(s)), at = (s, side, y) => A.at(L.spot(s, side), y), LIFT = 0.12;
  const list = []; { let s = 0.5, y = up(0.5) + LIFT; while (s < LONG - 0.5) { let t = s + 0.28; while (t < LONG - 0.5 && up(t) + LIFT < y + 0.16) t += 0.04; list.push([s, min(t, LONG - 0.5), y]); y = max(y, up(t) + LIFT); s = t; } }
  if (simple) for (let s = 0.5, tread = (q) => list.findLast(([from]) => from <= q + 0.01)[2], evened = (q) => [-0.6, -0.3, 0, 0.3, 0.6].reduce((t, k) => t + tread(max(0.5, min(LONG - 0.5, q + k))) / 5, 0); s < LONG - 0.6; s += 1) { const e = min(LONG - 0.5, s + 1), a = evened(s), b = evened(e); d.quad(STONE[0], at(s, -HALF, a), at(s, HALF, a), at(e, HALF, b), at(e, -HALF, b)); }
  else for (const [i, [s, t, y]] of list.entries()) {
    const m = STONE[floor(chance(i) * 3)], last = i ? list[i - 1][2] : y - 0.3;
    d.quad(m, at(s, -HALF, y), at(s, HALF, y), at(t, HALF, y), at(t, -HALF, y));
    if (y > last + 0.01) d.quad(STONE[1], at(s, -HALF, last - 0.02), at(s, HALF, last - 0.02), at(s, HALF, y), at(s, -HALF, y));
    for (const k of [-1, 1]) { const e = [at(s, k * HALF, y - 0.9), at(t, k * HALF, y - 0.9), at(t, k * HALF, y), at(s, k * HALF, y)]; d.quad(STONE[1], ...(k > 0 ? e : e.reverse())); }
  }
  // Lamp posts on alternate sides, with strings of lanterns from one to the next. Where each one stands is made up.
  const posts = []; for (let s = 6, k = 0; s < LONG - 4; s += 9.5, k++) posts.push([s, (k % 2 ? 1 : -1) * (HALF + 0.12)]);
  const TALL = 4.1, top = ([s, side]) => at(s, side, up(s) + TALL);
  for (const [s, side] of posts) {
    const [x, , z] = at(s, side, 0), g = up(s);
    if (simple) { d.box(IRON, x, z, 0.12, 0.12, g - 0.4, g + TALL + 0.5); continue; }
    lathe(d, IRON, [[g - 0.4, 0.09], [g + 0.5, 0.09], [g + 0.55, 0.05], [g + TALL, 0.04]], x, z, 6);
    d.skin("lamp #ffdf9e", [rect(x, z, 0.16, 0.16, g + TALL + 0.03), rect(x, z, 0.28, 0.28, g + TALL + 0.4)]);
    d.skin(IRON, [rect(x, z, 0.36, 0.36, g + TALL + 0.4), rect(x, z, 0.05, 0.05, g + TALL + 0.6)], { base: true });
  }
  if (!simple) for (let i = 0; i + 1 < posts.length; i++) {
    const a = top(posts[i]), b = top(posts[i + 1]), hang = (t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t - (k === 1 ? 1.6 * t * (1 - t) + 0.1 : 0)), N = 7;
    for (let k = 0; k < N; k++) { rod(d, CORD, hang(k / N), hang((k + 1) / N), 0.02); if (k) { const p = hang(k / N); paper(d, [p[0], p[1] - 0.27, p[2]]); } }
  }
  // Where people walk, as a strip along the middle in half meters. The viewer makes it 0.8 m wider on each side. The site leaves out the map's own stairs there, because the steps are drawn already.
  const walk = []; for (let s = 0.5; ; s = min(LONG - 0.5, s + 1)) { const t = [-0.6, -0.3, 0, 0.3, 0.6].map((k) => list.findLast(([from]) => from <= max(0.5, min(LONG - 0.5, s + k)) + 0.01)[2]), [x, y] = L.mid(s); walk.push(...[x * 2, y * 2, (A.base + t.reduce((a, b) => a + b) / 5) * 2].map((v) => Math.round(v * 100) / 100)); if (s >= LONG - 0.5) break; }
  return [d, A, [2, ...walk]];
}
if (doing("jiufen-old-street")) {
  const [full, A] = steps();
  await add("jiufen-old-street", full, {
    building: "n4786064121", name: "Jiufen Old Street", land: true, hollow: true, at: offMap(A.spot),
    replaces: ["w1420860589", "w1039615777"],
    notes: "The stepped lane Shuqi Road, on OpenStreetMap's line (w217815406). The lane's width, the number of steps, the lamp posts and where each lantern hangs are estimates after the photos listed in SOURCES.md.",
  }, steps(true)[0]);
  const scene = read("scene.json"); scene.floors = [steps(true)[2]]; writeFileSync(join(folder, "scene.json"), JSON.stringify(scene));
}
/** The houses are models of their own, so that they can be left out without touching the lane. Jishan Street comes in two halves. */
const half = LANES[1].long / 2;
for (const [id, name, building, L, mid, mine] of [
  ["shuqi-road-houses", "Shuqi Road", "w217815406", LANES[0], LANES[0].long / 2, (h) => !h.lane],
  ["jishan-street-east", "Jishan Street", "w72525047", LANES[1], half / 2, (h) => h.lane && h.s < half],
  ["jishan-street-west", "Jishan Street, western part", "w467866399", LANES[1], half * 1.5, (h) => h.lane && h.s >= half],
]) {
  if (!doing(id)) continue;
  const A = around(L.mid(mid)), draw = (simple) => { const d = shape(); for (const h of homes) if (mine(h)) house(d, A, h, simple); return d; };
  await add(id, draw(false), { building, name, hollow: true, at: offMap(A.spot), notes: "No open map has the outlines of these houses, so each stands at its own number in New Taipei's list of house numbers. Their sizes, floors and colors are estimates after the photos listed in SOURCES.md. Timber fronts stand where OpenStreetMap has a tea house. No shop's name is shown." }, draw(true));
}

/** The tea house: dark boards, amber windows, tiled eaves over each floor with lanterns under them, hanging plants, and an open terrace toward the sea. No sign is drawn. */
function teahouse(simple = false) {
  const d = shape(), { spot, ring, deck } = TEAHOUSE, A = around(spot([0, 4])), F = 3.05, y0 = A.up(spot([-4, -0.8])) + 0.1, foot = min(...[...ring, ...deck].map((q) => A.up(spot(q)))) - 1, at = (q, y) => A.at(spot(q), y), top = y0 + 3 * F;
  const BOARD = ["paint #262c28", "paint #2d342f", "paint #222724"], GREEN = "paint #1f4034", AMBER = "paint #b98430", TILE = "slate #4a4a48", LIT = "lamp #e6c68c", LEAF = ["grass #55702f", "grass #46612a", "grass #6a8238"], REDS = "paint #a32a20", PALEPOST = "paint #d6d3c9";
  const prism = (m, r, a, b) => { const c = r.reduce((t, q) => [t[0] + q[0] / r.length, t[1] + q[1] / r.length], [0, 0]); r.forEach((p, i) => { const q = r[(i + 1) % r.length]; block(d, m, [at(p, a), at(q, a), at([(q[0] + c[0]) / 2, (q[1] + c[1]) / 2], a), at([(p[0] + c[0]) / 2, (p[1] + c[1]) / 2], a)], [at(p, b), at(q, b), at([(q[0] + c[0]) / 2, (q[1] + c[1]) / 2], b), at([(p[0] + c[0]) / 2, (p[1] + c[1]) / 2], b)], "b"); }); for (let i = 1; i + 1 < r.length; i++) d.tri(m, at(r[0], b), at(r[i + 1], b), at(r[i], b)); };
  prism(BOARD[0], ring, foot, top); prism("concrete #6d6860", deck, foot, y0 - 1.32);
  // A low roof with its ridge halfway back.
  const front = [[-9.7, -0.9], [0.1, -0.9], [10.8, 3.4]], back = [[-9.7, 7.1], [-1.2, 9.1], [7.9, 11.2]], mid = front.map((p, i) => [0, 1].map((k) => (p[k] + back[i][k]) / 2));
  for (let i = 0; i < 2; i++) for (const e of [front, back]) block(d, TILE, [at(e[i], top + 0.05), at(e[i + 1], top + 0.05), at(mid[i + 1], top + 1.45), at(mid[i], top + 1.45)], [at(e[i], top + 0.2), at(e[i + 1], top + 0.2), at(mid[i + 1], top + 1.65), at(mid[i], top + 1.65)]);
  for (const i of [0, 2]) { const g = [at(front[i], top), at(mid[i], top + 1.5), at(back[i], top)]; d.tri(BOARD[1], ...(i ? g : g.reverse())); }
  // The terrace: two decks with rails, under a light roof.
  const inner = (r, f) => { const c = r.reduce((t, q) => [t[0] + q[0] / 4, t[1] + q[1] / 4], [0, 0]); return r.map((q) => [0, 1].map((k) => c[k] + (q[k] - c[k]) * f)); };
  for (const y of [y0 - 1.2, y0 + F - 0.4]) { const r = inner(deck, 1.05); block(d, BOARD[1], r.map((q) => at(q, y - 0.15)), r.map((q) => at(q, y))); }
  { const r = inner(deck, 1.12); block(d, TILE, r.map((q, i) => at(q, y0 + 2 * F + (i % 3 ? -0.35 : 0.35))), r.map((q, i) => at(q, y0 + 2 * F + (i % 3 ? -0.25 : 0.45)))); }
  for (const q of inner(deck, 0.96)) rod(d, BOARD[2], at(q, y0 - 1.2), at(q, y0 + 2 * F), 0.16);
  if (simple) return [d, A];
  for (const y of [y0 - 1.2, y0 + F - 0.4]) for (let i = 0; i < 3; i++) { const [p, q] = [inner(deck, 1.02)[i], inner(deck, 1.02)[i + 1]], n = Math.round(hypot(q[0] - p[0], q[1] - p[1]) / 0.35), w = (t) => [0, 1].map((k) => p[k] + (q[k] - p[k]) * t); rod(d, BOARD[2], at(p, y + 1), at(q, y + 1), 0.07); for (let k = 0; k <= n; k++) rod(d, BOARD[2], at(w(k / n), y), at(w(k / n), y + 1), 0.04); for (let k = 1; k < 7; k++) { paper(d, at(w(k / 7), y + 2.35), 0.17); rod(d, CORD, at(w(k / 7), y + 2.48), at(w(k / 7), y < y0 ? y0 + F - 0.52 : y0 + 2 * F + [0.35, -0.35, -0.35, 0.35][i] * (1 - k / 7) + [0.35, -0.35, -0.35, 0.35][i + 1] * (k / 7) + 0.03), 0.02); } }
  // The two fronts, seen from the steps: the near one along the lane, the other turned away from it.
  for (const [f, [p, q]] of [[ring[0], ring[1]], [ring[1], ring[2]]].entries()) {
    const l = hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], out = [e[1], -e[0]], X = (s, o) => [p[0] + e[0] * s + out[0] * o, p[1] + e[1] * s + out[1] * o];
    const box = (m, s0, s1, o0, o1, a, b, lean = 0) => block(d, m, [X(s0, o0), X(s1, o0), X(s1, o1 + lean), X(s0, o1 + lean)].map((c) => at(c, a)), [X(s0, o0), X(s1, o0), X(s1, o1), X(s0, o1)].map((c) => at(c, b)));
    const low = min(A.up(spot(X(0, 0.5))), A.up(spot(X(l, 0.5)))) - 0.2;
    box(GREEN, 0, l, 0, 0.05, low, y0 + F - 0.3); for (let y = low + 0.3; y < y0 + F - 0.4; y += 0.32) box("paint #18332a", 0, l, 0.05, 0.075, y, y + 0.05);
    for (let k = 1; k < 3; k++) {
      const y = y0 + k * F, n = f ? 4 : 2, w = (l - 0.5) / n;
      for (let h = 0; h < 9; h++) box(BOARD[(h + k) % 3], 0, l, 0, 0.05 + 0.02 * (h % 2), y + h * 0.33 - 0.05, y + h * 0.33 + 0.28);
      for (let i = 0; i < n; i++) {
        const a = 0.35 + i * w, b = a + w - 0.35, many = Math.round((b - a) / 0.62); box(AMBER, a, b, 0.05, 0.12, y + 0.85, y + 2.35); box(LIT, a + 0.09, b - 0.09, 0.12, 0.13, y + 0.94, y + 2.26);
        for (let j = 0; j <= many; j++) { const s = a + ((b - a) * j) / many; box(AMBER, s - 0.045, s + 0.045, 0.12, 0.18, y + 0.85, y + 2.35); if (j < many) { const m = s + (b - a) / many / 2; box("paint #8d8672", m - 0.015, m + 0.015, 0.13, 0.15, y + 0.94, y + 2.26); for (const h of [1.25, 1.75]) box("paint #8d8672", s, s + (b - a) / many, 0.13, 0.15, y + h, y + h + 0.03); } }
        box(AMBER, a - 0.05, b + 0.05, 0.05, 0.24, y + 0.78, y + 0.86);
        // Plants hang from brackets under each window.
        const pots = f ? 1 : 2; for (let j = 0; j < pots; j++) { const s = a + ((j + 0.5) * (b - a)) / pots, m = LEAF[(i + j + k) % 3]; box(BOARD[2], s - 0.45, s + 0.45, 0.05, 0.42, y + 0.5, y + 0.6); box(m, s - 0.42, s + 0.42, 0.12, 0.46, y + 0.42, y + 0.72); box(m, s - 0.3, s + 0.3, 0.26, 0.5, y + 0.08, y + 0.45); }
      }
    }
    // Tiled eaves over the ground floor and the first floor, and lanterns under all three.
    for (let k = 1; k < 4; k++) {
      const y = y0 + k * F - 0.2; if (k < 3) { block(d, TILE, [X(-0.1, 0), X(l + 0.1, 0), X(l + 0.25, 1), X(-0.25, 1)].map((c, i) => at(c, y - (i > 1 ? 0.42 : 0.02))), [X(-0.1, 0), X(l + 0.1, 0), X(l + 0.25, 1), X(-0.25, 1)].map((c, i) => at(c, y + (i > 1 ? -0.34 : 0.08)))); for (let s = 0; s <= l; s += 0.3) rod(d, "slate #5a5a57", at(X(s, 0.02), y + 0.11), at(X(s, 1.02), y - 0.32), 0.1); if (f && k === 2) for (let s = 0; s < l; s += 0.45) box(LEAF[floor(chance(s * 7) * 3)], s, s + 0.55, 0.75, 1.15, y - 0.55 - chance(s * 3) * 0.3, y - 0.2 + chance(s * 5) * 0.15); }
      const n = Math.round(l / 1.15); for (let i = 0; i < n; i++) { const c = at(X(((i + 0.5) * l) / n, 0.82), y - 0.85); paper(d, c, 0.23); rod(d, CORD, [c[0], c[1] + 0.2, c[2]], [c[0], c[1] + 0.48, c[2]], 0.02); }
    }
    if (f) for (const [s, m] of [[1.4, "g"], [4.2, "r"], [6.4, "g"], [8.8, "r"]]) { const g = A.up(spot(X(s, 0.6))); box(m === "r" ? REDS : "dull #15211c", s - 0.5, s + 0.5, 0.05, 0.1, g + 0.2, g + 2.1); }
    else { for (const s of [0.3, 6.6, l - 0.2]) box(PALEPOST, s - 0.2, s + 0.2, 0, 0.32, low, y0 + 2.5); box("lamp #d9b98a", 2.5, 6, 0.05, 0.1, y0 + 0.5, y0 + 2.3); for (const s of [1.4, 7.7]) box(REDS, s - 0.45, s + 0.45, 0.05, 0.12, y0 + 0.5, y0 + 1.9); box(BOARD[2], 2.4, 6.1, 0.05, 0.2, y0 + 0.35, y0 + 0.5); }
  }
  return [d, A];
}
if (doing("shuqi-road-tea-house")) {
  const [full, A] = teahouse();
  await add("shuqi-road-tea-house", full, {
    building: "n2071356259", name: "Tea house on Shuqi Road", hollow: true, at: offMap(A.spot),
    notes: "Drawn after the openly licensed photos listed in SOURCES.md. OpenStreetMap has a point for it and no open map has its outline, so its size and the angle between its two fronts are estimates. Signs and names are left out.",
  }, teahouse(true)[0]);
}

/* ---------------------------------------------------- Houtong, the cat village */
/** A soft tube through points [x, y, z, radius], as for a cat's back or tail. */
function limb(d, m, pts, n = 7) {
  const ring = pts.map(([x, y, z, r], i) => { const p = pts[max(0, i - 1)], q = pts[min(pts.length - 1, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, u = [0, 1, 2].map((k) => (q[k] - p[k]) / l), k = pts.every((t) => t[2] === pts[0][2]) ? [0, 0, 1] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], v = c(k, u), w = hypot(...v), a = v.map((t) => t / w), b = c(a, u); return Array.from({ length: n }, (_, j) => { const f = (-j / n) * 2 * PI; return [0, 1, 2].map((t) => [x, y, z][t] + r * (cos(f) * a[t] + sin(f) * b[t])); }); });
  d.skin(m, ring, { base: true });
}
const COATS = [["paint #b9763a", "paint #e9e2d4", "paint #2b2725"], ["paint #262422", "paint #262422", "paint #262422"], ["paint #857661", "paint #e6dfd1", "paint #4d4336"], ["paint #e8e2d6", "paint #e8e2d6", "paint #33302d"], ["paint #c08447", "paint #ddb98a", "paint #a56a32"]];
/** A cat of no one in particular, looking along x: it sits, lies with its paws tucked in, or stands. */
function cat(pose, coat) {
  const d = shape(), [back, front, spot] = COATS[coat];
  const head = (x, y) => { limb(d, back, [[x - 0.07, y, 0, 0.03], [x - 0.045, y, 0, 0.062], [x, y, 0, 0.074], [x + 0.045, y - 0.005, 0, 0.058], [x + 0.06, y - 0.012, 0, 0.04]], 9); limb(d, front, [[x + 0.045, y - 0.022, 0, 0.036], [x + 0.078, y - 0.026, 0, 0.022]], 7); for (const k of [-1, 1]) { d.skin(spot, [rect(x - 0.012, k * 0.045, 0.026, 0.042, y + 0.045), rect(x - 0.012, k * 0.052, 0.004, 0.006, y + 0.098)]); d.box(coat === 1 ? "paint #c2a13c" : "paint #2a2b22", x + 0.06, k * 0.027, 0.012, 0.014, y + 0.008, y + 0.022); } };
  if (pose === "sit") {
    limb(d, back, [[-0.13, 0.05, 0, 0.05], [-0.1, 0.09, 0, 0.1], [-0.05, 0.17, 0, 0.1], [0.01, 0.26, 0, 0.075], [0.04, 0.33, 0, 0.045]], 9); limb(d, front, [[0.045, 0.14, 0, 0.05], [0.07, 0.22, 0, 0.055], [0.065, 0.3, 0, 0.035]], 7);
    for (const k of [-1, 1]) { limb(d, front, [[0.07, 0.2, k * 0.035, 0.028], [0.085, 0.03, k * 0.035, 0.02], [0.115, 0.018, k * 0.035, 0.02]], 6); limb(d, back, [[-0.09, 0.08, k * 0.07, 0.06], [0.0, 0.045, k * 0.085, 0.042], [0.05, 0.02, k * 0.085, 0.02]], 6); }
    limb(d, spot, [[-0.16, 0.03, 0, 0.022], [-0.17, 0.025, 0.09, 0.022], [-0.08, 0.025, 0.15, 0.02], [0.03, 0.025, 0.14, 0.014]], 6); head(0.065, 0.375);
  } else if (pose === "lie") {
    limb(d, back, [[-0.2, 0.06, 0, 0.05], [-0.15, 0.085, 0, 0.09], [-0.03, 0.095, 0, 0.1], [0.08, 0.09, 0, 0.085], [0.14, 0.1, 0, 0.05]], 9); limb(d, spot, [[-0.1, 0.13, 0.01, 0.03], [-0.03, 0.135, 0.01, 0.068], [0.04, 0.12, 0.01, 0.03]], 7);
    limb(d, spot, [[-0.2, 0.03, 0, 0.022], [-0.2, 0.025, 0.09, 0.022], [-0.08, 0.025, 0.13, 0.018]], 6); for (const k of [-1, 1]) limb(d, front, [[0.08, 0.03, k * 0.04, 0.026], [0.17, 0.02, k * 0.03, 0.02]], 6); head(0.18, 0.145);
  } else {
    limb(d, back, [[-0.19, 0.23, 0, 0.04], [-0.15, 0.235, 0, 0.075], [0, 0.225, 0, 0.078], [0.12, 0.245, 0, 0.07], [0.18, 0.29, 0, 0.045]], 9); limb(d, spot, [[-0.1, 0.27, 0, 0.03], [-0.04, 0.268, 0, 0.055], [0.03, 0.262, 0, 0.03]], 7);
    for (const [x, m] of [[-0.14, back], [0.12, front]]) for (const k of [-1, 1]) limb(d, m, [[x, 0.21, k * 0.04, 0.036], [x - 0.01, 0.1, k * 0.04, 0.02], [x, 0.015, k * 0.04, 0.017], [x + 0.03, 0.012, k * 0.04, 0.017]], 6);
    limb(d, spot, [[-0.19, 0.25, 0, 0.022], [-0.27, 0.33, 0, 0.02], [-0.28, 0.45, 0, 0.018], [-0.24, 0.52, 0, 0.012]], 6); head(0.215, 0.35);
  }
  return d;
}
/** A shelter for cats, as they stand in a row in the village: a board box on bricks, with a pitched roof and a cloth for a door. */
function shelter() {
  const d = shape(), W = 0.62, L = 0.7, wood = "paint #3b2c24", lath = "paint #4a3a30";
  for (const x of [-1, 1]) for (const z of [-1, 1]) d.box("brick #9a5540", x * 0.24, z * 0.26, 0.12, 0.2, 0, 0.12);
  d.box(wood, 0, 0, W, L, 0.12, 0.66);
  for (const z of [-L / 2, L / 2]) { const k = z > 0 ? 1 : -1, t = [[-W / 2, 0.66, z], [W / 2, 0.66, z], [0, 0.95, z], [0, 0.95, z]]; d.quad(wood, ...(k > 0 ? t : t.reverse())); }
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4, b = (i + 1) / 4 + 0.03, at = (t, up) => [k * t * (W / 2 + 0.1), 0.98 - t * 0.38 + up], [x0, y0] = at(a, 0.02), [x1, y1] = at(b, 0); const q = [[x0, y0, -L / 2 - 0.08], [x0, y0, L / 2 + 0.08], [x1, y1, L / 2 + 0.08], [x1, y1, -L / 2 - 0.08]]; block(d, i % 2 ? lath : wood, q.map(([x, y, z]) => [x, y - 0.03, z]), q); }
  d.box("paint #8f9297", 0, L / 2 + 0.012, 0.36, 0.02, 0.14, 0.6); for (const x of [-0.12, 0, 0.12]) d.box("paint #54585f", x, L / 2 + 0.026, 0.03, 0.01, 0.14, 0.6);
  return d;
}
const CROSS = [[25.086894, 121.827338], [25.087128, 121.826937], [25.087201, 121.826834]].map(onMap), CORRIDOR = [[25.087112, 121.826712], [25.087069, 121.826641], [25.087076, 121.82659], [25.086947, 121.826438]];
if (doing("houtong-cat-village")) {
  // Two gates side by side, because one may be at most 30 m wide.
  const [CA, CB] = CROSS, wide = hypot(CB[0] - CA[0], CB[1] - CA[1]), to = [(CB[0] - CA[0]) / wide, (CB[1] - CA[1]) / wide], half = (wide - 3) / 2, GATES = [0.25, 0.75].map((t) => { const end = (k) => offMap([CA[0] + to[0] * (2 + (wide - 4) * t) + to[1] * k, CA[1] + to[1] * (2 + (wide - 4) * t) - to[0] * k]); return { width: half, height: 2.2, ends: [end(2.9), end(-2.9)] }; });
  const A = around(onMap([25.087128, 121.826937])), draw = (simple) => {
    const d = shape(), [p0, p1, p2] = CROSS, l = hypot(p1[0] - p0[0], p1[1] - p0[1]), u = [(p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l], o = [u[1], -u[0]], P = (s, side) => [p0[0] + u[0] * s + o[0] * side, p0[1] + u[1] * s + o[1] * side], H = 1.5;
    // The footbridge over the tracks: high enough for the wires over the trains.
    const rail = min(...[0.2, 0.35, 0.5, 0.65, 0.8].map((t) => A.up(P(l * t, 0)))), Y = rail + 7.2, box = (m, s0, s1, a, b, y0, y1, skip) => { const r = [P(s0, a), P(s1, a), P(s1, b), P(s0, b)]; block(d, m, r.map((q) => A.at(q, y0)), r.map((q) => A.at(q, y1)), skip); };
    box("concrete #a9a79f", 0, l, -H, H, Y - 0.5, Y); /* People walk on the simple shape, so it has no roof that would block them. */ if (!simple) box("metal #8f9ba0", -0.4, l + 0.4, -H - 0.3, H + 0.3, Y + 2.75, Y + 2.9);
    for (const k of [-1, 1]) { const a = k * H - 0.05, b = k * H + 0.05; if (simple) { /* Thick and as high as the roof, because people climb over anything lower up here. */ box("metal #7c898e", 0, l, min(k * (H - 0.05), k * (H + 0.7)), max(k * (H - 0.05), k * (H + 0.7)), Y, Y + 2.7); continue; } box("metal #5b6a70", 0, l, a, b, Y + 1.08, Y + 1.16); box("metal #5b6a70", 0, l, a, b, Y + 0.12, Y + 0.18); for (let s = 0.2; s < l; s += 0.32) box("metal #5b6a70", s, s + 0.03, k * H - 0.02, k * H + 0.02, Y + 0.15, Y + 1.1, "tb"); }
    // No open photo shows how the bridge goes on inside the station, so its end there is closed up to the roof with plain panels, and no one gets from it onto the station's roof.
    const TOP = simple ? 4.2 : 2.76; box("metal #a3aaa8", simple ? -0.3 : 0.88, 1, -H - 0.05, H + 0.05, Y, Y + TOP); /* Thick on the shape people walk against, so no one slips through. */ for (const k of [-1, 1]) box("metal #a3aaa8", -0.3, 3.2, simple ? min(k * H, k * (H + 0.7)) : k * H - 0.06, simple ? max(k * H, k * (H + 0.7)) : k * H + 0.06, Y, Y + TOP);
    if (!simple) { for (let a = -H + 0.5; a < H - 0.1; a += 0.5) box("metal #868f8e", 1, 1.02, a - 0.02, a + 0.02, Y, Y + 2.7); for (const k of [-1, 1]) for (let s = 0.1; s < 3.1; s += 0.5) box("metal #868f8e", s - 0.02, s + 0.02, k * H - 0.08, k * H + 0.08, Y, Y + 2.7); }
    if (!simple) for (let s = 0.1; s < l; s += 3) for (const k of [-1, 1]) box("metal #5b6a70", s, s + 0.12, k * H - 0.06, k * H + 0.06, Y, Y + 2.78, "tb");
    for (const s of [0.6, l - 1]) for (const k of [-1, 1]) box("concrete #9d9b93", s, s + 0.7, k * 0.9 - 0.3, k * 0.9 + 0.3, A.up(P(s, 0)) - 0.6, Y - 0.45, "t");
    // Steps down to the village.
    const w = hypot(p2[0] - p1[0], p2[1] - p1[1]), v = [(p2[0] - p1[0]) / w, (p2[1] - p1[1]) / w], z = [v[1], -v[0]], Q = (s, side) => [p1[0] + v[0] * s + z[0] * side, p1[1] + v[1] * s + z[1] * side], foot = A.up(Q(w, 0)) + 0.05, n = max(1, ceil(abs(Y - foot) / 0.165)), run = max(w, n * 0.27) / n;
    for (let i = 0; i < n; i++) { const y = Y - ((i + 1) * (Y - foot)) / n, r = [Q(i * run, -H), Q((i + 1) * run, -H), Q((i + 1) * run, H), Q(i * run, H)]; if (simple) continue; block(d, i % 2 ? "concrete #a9a79f" : "concrete #9f9d95", r.map((q) => A.at(q, min(y - 0.4, A.up(q) - 0.1))), r.map((q) => A.at(q, y))); }
    if (simple) { const r = [Q(0, -H), Q(n * run, -H), Q(n * run, H), Q(0, H)], y = [Y, foot, foot, Y]; block(d, "concrete #a49f97", r.map((q, i) => A.at(q, min(y[i] - 0.4, A.up(q) - 0.1))), r.map((q, i) => A.at(q, y[i]))); return d; }
    for (const k of [-1, 1]) rod(d, "metal #5b6a70", A.at(Q(n * run, k * H), foot + 1.05), A.at(Q(0, k * H), Y + 1.05), 0.06);
    // Cats and their shelters along the lane, on the side away from the houses.
    const lane = laneOf(CORRIDOR); if (process.env.SAY) console.log(Y, rail, foot, [0, 2, 4, 6, 9, 12, 16, 20].map((s) => A.at(lane.spot(s), A.up(lane.spot(s))).map((v) => v.toFixed(1)).join()).join(" | "));
    const stand = (part, s, side, turn, lift = 0) => { const q = lane.spot(s, side), g = A.up(q); put(d, part, A.at(q, g + 0.06 + lift), turn); };
    for (const [i, s] of [2.2, 3.15, 4.1].entries()) stand(shelter(), s, 1.4, 150 + i * 3);
    for (const [s, side, pose, coat, turn] of [[1.2, 0.5, "sit", 0, 40], [5.2, 1.3, "lie", 2, 200], [6.6, -0.7, "stand", 1, 120], [8.4, 0.4, "sit", 4, 300], [11.5, 0.8, "lie", 3, 20], [15.5, -0.4, "stand", 0, 250], [16.1, 0.2, "sit", 2, 80]]) stand(cat(pose, coat), s, side, turn);
    // One watches the trains from the bridge.
    put(d, cat("sit", 4), A.at(P(l * 0.55, 0.9), Y + 0.01), 130); put(d, cat("lie", 3), A.at(P(l * 0.8, -0.7), Y), 30);
    return d;
  };
  await add("houtong-cat-village", draw(false), {
    building: "n10279583679", replaces: ["w1086951473", "w1086951474"], name: "Houtong Cat Village", hollow: true, at: offMap(A.spot),
    // The platforms and tracks go on under the bridge, between its posts. The heights count from the village, so these end well below the deck, which keeps its railings.
    gates: GATES,
    notes: "The footbridge over the tracks on OpenStreetMap's line (w196959320), as a plain shape, because no open photo shows it. Its height is an estimate that leaves room for the trains. How it goes on inside the station is not known from any open photo, so that end is closed, and the stairs from the platforms up to it are left out. The row of shelters and the kinds of cats follow the photos listed in SOURCES.md. Where each cat sits is made up.",
  }, draw(true));
}

/* ------------------------------------------------------ the Thirteen Levels */
/** A drawing in one of the frames of jinguashi.mjs: meters along a front and away from it, and heights above the sea. */
function site(d, F, A) {
  const spot = (u, v) => onMap(back(F.from([u, v]))), at = (u, v, z) => A.at(spot(u, v), z - A.base), g = (u, v) => land(...spot(u, v));
  const box = (m, u0, u1, v0, v1, z0, z1, skip, lean = 0) => block(d, m, [at(u0, v0, z0), at(u1, v0, z0), at(u1, v1 + lean, z0), at(u0, v1 + lean, z0)], [at(u0, v0, z1), at(u1, v0, z1), at(u1, v1, z1), at(u0, v1, z1)], skip);
  /** A round-headed shape on a wall that looks north, `out` in front of `v`. */
  const arch = (m, u, w, v, z0, h, n = 6) => { const r = w / 2, p = [[u + r, z0], [u + r, z0 + h - r], ...Array.from({ length: n - 1 }, (_, i) => { const a = ((i + 1) / n) * PI; return [u + r * cos(a), z0 + h - r + r * sin(a)]; }), [u - r, z0 + h - r], [u - r, z0]]; for (let i = 1; i + 1 < p.length; i++) d.tri(m, ...[p[0], p[i + 1], p[i]].map(([a, z]) => at(a, v, z))); };
  /** One bay of a wall with a round-headed hole through it. */
  const bay = (m, u0, u1, v0, v1, z0, z1, w, h, sill = 0, n = 6) => {
    const u = (u0 + u1) / 2, r = w / 2, s = z0 + sill, top = s + h - r, arc = Array.from({ length: n + 1 }, (_, i) => { const a = PI - (i / n) * PI; return [u + r * cos(a), top + r * sin(a)]; });
    if (sill) box(m, u0, u1, v0, v1, z0, s); box(m, u0, u - r, v0, v1, s, z1, "b"); box(m, u + r, u1, v0, v1, s, z1, "b");
    for (let i = 0; i < n; i++) { const [[a, y], [b, z]] = [arc[i], arc[i + 1]]; block(d, m, [at(a, v0, y), at(b, v0, z), at(b, v1, z), at(a, v1, y)], [at(a, v0, z1), at(b, v0, z1), at(b, v1, z1), at(a, v1, z1)]); }
  };
  const bush = (u, v, z, size, m) => { const ring = (f, y, k = 6) => Array.from({ length: k }, (_, i) => { const a = (i * 2 * PI) / k + size, q = size * f * (0.8 + 0.4 * chance(i * 3.1 + size * 90)), [x, h, w] = at(u, v, z + y); return [x + q * cos(a), h, w - q * sin(a)]; }); const low = ring(0.7, -size * 0.4), floor = min(...[-1, 1].flatMap((i) => [-1, 1].map((j) => at(u + i * size * 0.7, v + j * size * 0.7, g(u + i * size * 0.7, v + j * size * 0.7) - 0.15)[1]))); d.skin(m, [low.map(([x, h, w]) => [x, min(h, floor), w]), ring(1, size * 0.25), ring(0.5, size * 0.75)]); };
  return { spot, at, g, box, arch, bay, bush };
}
const WORN = ["concrete #6b6255", "concrete #5d554a", "concrete #756b5c", "concrete #514a41", "concrete #675a4a"], RUST = ["concrete #7d5a3b", "concrete #6d4c34", "concrete #8a6a48"], GAP = "dull #1c1a17", TURF = ["grass #6b7f42", "grass #5f7639", "grass #77864a", "grass #566e36"], WHITE = ["concrete #aaa597", "concrete #999384", "concrete #b3aea0", "concrete #877f70"];
const one = (list, n) => list[floor(chance(n) * list.length)];

/** The ruined mill: the top hall with its two rows of arches, the smaller hall behind it, the terraces and the tanks. */
function mill(simple = false) {
  const d = shape(), A = around(onMap(back(TOP.from([46, 30])))), { at, g, box, arch, bay, bush, spot } = site(d, TOP, A), L = TOP.long, N = 17, W = L / N, { foot, top } = HALL, DEEP = -7;
  if (simple) { box(WORN[0], 0, L, DEEP, 0, foot - 1.5, top, "b"); /* Where the hill is as high as the back wall, this keeps people from running, or sailing off the slope, onto the hall, which has no roof. */ box(WORN[0], 0, L, DEEP, DEEP + 1.5, top, top + 7.5, "b"); for (const u of [0, L - 1.5]) box(WORN[0], u, u + 1.5, DEEP, 0, top, top + 7.5, "b"); for (let i = 0; i < N; i++) { arch(GAP, (i + 0.5) * W, 1.7, 0.06, 103.6, 2.6, 3); arch(GAP, (i + 0.5) * W, 2.5, 0.06, 110.8, 3.8, 3); } }
  else {
    // The plinth, a closed lower floor with small arches, and an open upper floor that the sky shines into.
    box(RUST[1], -0.4, L + 0.4, DEEP, 0.5, foot - 1.5, 103.2, "b"); box(WORN[1], 0, L, DEEP, -0.9, 103.2, 109.9);
    for (let i = 0; i < N; i++) {
      const a = i * W, b = a + W, m = one(WORN, i * 1.7), u = a + W / 2;
      bay(m, a, b, -0.9, 0, 103.2, 109.9, 1.7, 2.5, 0.35); arch(GAP, u, 1.7, -0.86, 103.5, 2.55);
      if (chance(i + 40) < 0.75) box(GAP, u - 0.35, u + 0.35, 0, 0.04, 108, 108.8, "b");
      bay(one(WORN, i * 2.3 + 5), a, b, -0.7, 0, 109.9, 116.9, 2.5, 3.9, 0.9, 8);
      box(WORN[3], a - 0.32, a + 0.32, 0, 0.3, 103.2, top + 0.5, "b"); box(WORN[2], a, b, -0.75, 0.12, 116.9, 117.5); box(m, a, b, -0.6, 0, 117.5, top + (chance(i + 9) < 0.2 ? -0.35 : 0), "b");
      box(WORN[3], a - 0.2, a + 0.2, DEEP + 0.5, -0.7, 116.3, 116.9);
      if (chance(i + 77) < 0.4) box(one(RUST, i), a + 0.5, b - 0.6, 0, 0.03, 106.6, 107.7, "b");
    }
    box(WORN[3], L - 0.32, L, 0, 0.3, 103.2, top + 0.5, "b"); box(WORN[2], 0, L, 0, 0.22, 109.6, 110);
    box(one(RUST, 3), 0, L, DEEP, DEEP + 0.5, 109.9, top); box(WORN[0], L - 0.6, L, DEEP, -0.7, 109.9, top); box(WORN[0], 0, 0.6, DEEP, -0.7, 109.9, top);
    // Three open floors with balustrades at the western end.
    const Z = [foot, 105.2, 110, 114.4, top]; for (let k = 1; k < Z.length; k++) box(WORN[2], -2.6, 0, -10.6, 0, Z[k] - 0.45, Z[k]);
    box("paint #a8794a", -0.12, 0, DEEP, 0, foot, top - 0.4, "b"); box(WORN[1], -0.3, 3, -10.6, DEEP, foot - 1.5, top, "b");
    for (const v of [-0.35, -3.75, -7.15, -10.3]) box(WORN[0], -2.6, -2, v - 0.35, v + 0.35, foot - 1.5, top, "tb");
    for (const k of [1, 2, 3]) { box(WORN[2], -2.6, -2.4, -10.3, -0.35, Z[k] + 0.8, Z[k] + 0.95); for (let v = -10; v < -0.5; v += 0.5) box(WORN[2], -2.55, -2.45, v, v + 0.16, Z[k], Z[k] + 0.8, "tb"); }
  }
  // The hill's own heights leave a trench behind the back wall, where people would sink out of sight. A bank of turf fills it.
  const bank = Array.from({ length: 23 }, (_, i) => { const u = 3 + ((L - 3) * i) / 22, z = min(116.2, g(u, -9.6) + 0.08); return [[-10.4, min(z, g(u, -10.4) - 0.1)], [-9.6, z], [DEEP + 0.05, z]].map(([v, h]) => at(u, v, h)).concat([at(u, DEEP + 0.05, foot)]); });
  for (let i = 0; i + 1 < bank.length; i++) for (const k of [0, 1]) d.quad(TURF[i % 4], bank[i][k], bank[i + 1][k], bank[i + 1][k + 1], bank[i][k + 1]);
  { const e = bank.at(-1); d.quad(TURF[0], e[0], [e[0][0], e[3][1], e[0][2]], e[3], e[2]); }
  // The hall behind it has lost its roof. The beams still cross it.
  const ring = [[209.3, 5.5], [237, 2.1], [233.1, -30.6], [198.3, -26.4], [200.6, -7.1], [207.7, -8]].map(TOP.to), roof = max(...ring.map((q) => g(...q))) + 6.5;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [e[1], -e[0]], many = max(1, Math.round(l / 4.2)), P = (s, o) => [p[0] + e[0] * s + n[0] * o, p[1] + e[1] * s + n[1] * o];
    const slab = (m, s0, s1, o0, o1, z0, z1) => { const r = [P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1)]; block(d, m, r.map((c) => at(...c, z0 ?? min(...r.map((k) => g(...k))) - 1)), r.map((c) => at(...c, z1)), "b"); };
    slab(one(WORN, i + 20), 0, l, 0, 0.5, undefined, roof - 0.4);
    if (!simple) { slab(WORN[2], -0.15, l + 0.15, -0.2, 0.55, roof - 0.7, roof); for (let k = 0; k <= many; k++) slab(WORN[3], (k * l) / many - 0.3, (k * l) / many + 0.3, -0.28, 0, undefined, roof + 0.25); }
  });
  if (!simple) { const [a, b, c, e] = [ring[4], ring[1], ring[2], ring[3]]; for (let k = 1; k < 9; k++) { const t = k / 9, p = [0, 1].map((i) => a[i] + (e[i] - a[i]) * t), q = [0, 1].map((i) => b[i] + (c[i] - b[i]) * (0.25 + 0.75 * t)); rod(d, WORN[1], at(...p, roof - 0.6), at(...q, roof - 0.6), 0.45); } for (let k = 1; k < 7; k++) { const t = k / 7; rod(d, WORN[1], at(...[0, 1].map((i) => a[i] + (b[i] - a[i]) * t), roof - 0.75), at(...[0, 1].map((i) => e[i] + (c[i] - e[i]) * t), roof - 0.75), 0.35); } }
  // Terrace walls in pieces, some broken lower, with turf up to the edge.
  for (const [k, w] of WALLS.entries()) {
    const step = 5.4, lean = w.lean ?? 0; let i = 0;
    for (let u = w.from; u < w.to - 1; u += step, i++) {
      const b = min(w.to, u + step), n = k * 31 + i, drop = chance(n) < 0.12 ? 0.5 + chance(n + 3) : 0, z = w.top + 0.2 - drop, m = chance(n + 8) < 0.16 ? one(RUST, n) : one(WORN, n + 11);
      box(m, u, b, w.v - 3.6, w.v, w.foot - 1, z, "tb", lean); { const q = [at(u, w.v - 3.6, z), at(b, w.v - 3.6, z), at(b, w.v - 0.35, z + 0.01), at(u, w.v - 0.35, z + 0.01)]; d.quad(one(TURF, n), ...q); d.quad(WORN[2], at(u, w.v - 0.35, z), at(b, w.v - 0.35, z), at(b, w.v, z), at(u, w.v, z)); }
      if (simple) continue;
      if ([1, 3].includes(k) || (k === 12 && u > 72)) { if (chance(n + 14) < 0.6 && !lean || k === 12) arch(GAP, u + 2.7, 1.9, w.v + (k === 12 ? 2.6 : 0.04), w.foot + (k === 12 ? 5 : 0.1), 2.5); }
      if ([0, 5].includes(k)) box(WORN[3], u - 0.35, u + 0.35, w.v - 0.2, w.v + 0.7, w.foot - 0.5, z - 0.5, "b");
      if ([6, 7, 9].includes(k) && u > 8 && u < 62) { box(GAP, u + 0.5, b - 0.5, w.v, w.v + 0.05, w.foot + 0.3, w.foot + 2.9, "b"); box(WORN[2], u - 0.25, u + 0.25, w.v, w.v + 0.35, w.foot - 0.5, z - 0.3, "b"); }
      if (lean) box(WORN[3], u - 0.12, u + 0.12, w.v - 0.05, w.v + 0.12, w.foot - 0.5, z - 0.1, "b", lean);
      else if (chance(n + 21) < 0.3) box(one(RUST, n + 2), u + 1 + chance(n) * 2, u + 1.7 + chance(n) * 3, w.v, w.v + 0.03, w.foot + 0.2, z - 0.4, "b");
      for (let j = 0; j < 4; j++) if (chance(n * 3 + j + 0.5) < 0.6) { const x = u + chance(n + j * 7) * 5, next = WALLS[k + 1]?.v ?? w.v + 12, v = w.v + lean + 1.2 + chance(n + j * 5 + 2) * max(1, next - w.v - lean - 6); bush(x, v, g(x, v), 0.6 + chance(n + j + 31) ** 2 * 1.9, one(TURF, n + j)); }
    }
  }
  // The round tanks at the foot. Two are full of rain.
  for (const [i, [x, y, r, rim]] of TANKS.entries()) { const [ex, , ez] = A.at(onMap(back([x, y])), 0), n = 32, z = rim - A.base, c = (q, h) => round(q, h, n, ex, ez); d.skin(WORN[i], [c(r + 0.45, z - 7), c(r + 0.45, z)], { cap: false }); d.skin(WORN[2], [c(r + 0.45, z), c(r, z)], { cap: false }); { const o = c(r, z), p = c(r, z - 1.75); o.forEach((q, k) => { const t = (k + 1) % n; d.quad(WORN[1], o[t], q, p[k], p[t]); }); } if (i < 2) { d.skin("glass #26352f", [c(r, z - 1.05)]); if (!simple) lathe(d, WORN[2], [[z - 1.7, 1.2], [z - 0.6, 1.2]], ex, ez, 10); } }
  return [d, A];
}
if (doing("thirteen-levels")) {
  const [full, A] = mill();
  await add("thirteen-levels", full, {
    building: "w968457224", replaces: ["w968457225"], name: "Thirteen Levels", hollow: true, at: offMap(A.spot),
    notes: "The remains of the copper and gold mill, drawn after the openly licensed photos listed in SOURCES.md. The outlines of both upper halls are OpenStreetMap's. Where the terraces and tanks lie was read from an aerial photo with the camera fitted to the map, good to about 5 m. The number of terrace walls drawn, their heights, the hall's height of 18 m, which walls are broken and where bushes grow are estimates.",
  }, mill(true)[0]);
}

/** The long lower hall without its roof, and the ruins on the slope above it. */
function lowerHall(simple = false) {
  const d = shape(), A = around(onMap(back(LOW.from([62, -22])))), low = site(d, LOW, A), top = site(d, TOP, A), L = 126, [f, m, r, h] = FLOORS, B = (...a) => low.box(a[0], a[1], a[2], -a[4], -a[3], ...a.slice(5)), N = 28, W = L / N;
  for (let i = 0; i < N; i++) {
    const a = i * W, b = a + W, n = i * 1.9;
    B(one(WHITE, n), a, b, 0, 3.6, f.foot - 2.5, f.top + 0.1, "b"); B(one(WHITE, n + 1), a, b, 0, 0.5, f.top, f.top + 1.1, "b");
    B(one(WHITE, n + 2), a, b, m.v, m.v + 3.6, m.foot - 0.4, m.top + 0.1, "b"); B(one(WHITE, n + 3), a, b, m.v, m.v + 0.5, m.top, m.top + 1.2, "b");
    B(chance(n + 4) < 0.6 ? one(RUST, n) : one(WORN, n), max(a, 2), b, r.v, r.v + 3.6, r.foot - (a < 26 ? 9 : 0.4), r.top + 0.1, "b"); B(one(WORN, n + 6), max(a, 2), b, r.v, r.v + 0.5, r.top, r.top + 1, "b");
    if (a > 17) B(one(WORN, n + 7), a, b, h.v, h.v + 3.6, h.foot - 5, h.top + 0.3, "b");
    if (simple) continue;
    // Two rows of windows in the front, small square ones high in the wall at the back.
    for (const z of [27.6, 30.9]) for (const k of [0.27, 0.73]) { const u = a + W * k; B("paint #d8d5ca", u - 0.75, u + 0.75, -0.05, 0, z - 0.1, z + 2.1, "b"); B(GAP, u - 0.62, u + 0.62, -0.08, 0, z, z + 2, "b"); B("paint #d8d5ca", u - 0.62, u + 0.62, -0.1, 0, z + 1.05, z + 1.15, "b"); }
    B(WHITE[3], a - 0.2, a + 0.2, -0.14, 0, f.foot - 2, f.top + 1.1, "b"); B(WHITE[3], a - 0.25, a + 0.25, m.v - 0.25, m.v, m.foot, m.top + 1.2, "b"); if (i) B(WORN[3], a - 0.3, a + 0.3, r.v - 0.6, r.v, r.foot, r.top + 1, "b");
    if (chance(n + 12) < 0.8) { B("paint #cfccc1", a + W / 2 - 0.55, a + W / 2 + 0.55, r.v - 0.04, r.v, r.top - 1.3, r.top - 0.2, "b"); B(GAP, a + W / 2 - 0.42, a + W / 2 + 0.42, r.v - 0.07, r.v, r.top - 1.2, r.top - 0.3, "b"); }
    if (chance(n + 14) < 0.5) B(one(RUST, n + 5), a + 0.8, a + 1.6 + chance(n) * 1.4, r.v - 0.03, r.v, r.foot, r.top - 1.6, "b");
  }
  // The western end is closed by white walls that step up with the floors.
  B(WHITE[2], -0.5, 0.2, 0, m.v, f.foot - 2, f.top + 3.4, "b"); B(WHITE[0], -0.5, 0.2, m.v, r.v, f.foot, m.top + 3.4, "b"); B(WHITE[1], L - 0.4, L + 0.4, 0, m.v, f.foot - 2.5, f.top + 1.1, "b"); B(WHITE[3], L - 0.4, L + 0.4, m.v, r.v, f.foot - 1, m.top + 1.2, "b"); B(WORN[1], L - 0.4, L + 0.4, r.v, h.v, m.foot, r.top + 1, "b");
  // The flat-roofed concrete building beside the western end, on the map's outline.
  { const ring = [[-12.9, -74.9], [-0.3, -79.5], [14.7, -39.8], [2.1, -35.2]], roof = 48.4, foot = min(...ring.map((q) => low.g(...q))) - 2, inner = (k) => ring.map(([u, v]) => [0.9 + (u - 0.9) * k, -57.35 + (v + 57.35) * k]), up = (l, z) => l.map((q) => low.at(...q, z));
    block(d, WORN[2], up(ring, foot), up(ring, roof), "b");
    if (!simple) { block(d, WORN[1], up(inner(1.015), roof - 0.35), up(inner(1.015), roof + 0.05));
      for (let k = 0; k < 9; k++) { const t = (s) => { const w = (k + s) / 9; return [-12.9 + 15 * w, -74.9 + 39.7 * w]; }, out = ([u, v], o) => [u - 0.935 * o, v + 0.354 * o], side = (m, s0, s1, o, z0, z1) => block(d, m, up([out(t(s0), o), t(s0), t(s1), out(t(s1), o)], z0), up([out(t(s0), o), t(s0), t(s1), out(t(s1), o)], z1), "b"); side(GAP, 0.2, 0.8, 0.05, roof - 2.6, roof - 1); side(WORN[3], -0.04, 0.04, 0.2, foot, roof - 0.35); } } }
  // Concrete shells on the slope: a tall one with a wing, one with open floors, and what is left of others.
  const T = top.box, G = (u0, u1, v0, v1) => min(top.g(u0, v0), top.g(u1, v0), top.g(u0, v1), top.g(u1, v1)) - 1, shell = (m, u0, u1, v0, v1, z) => T(m, u0, u1, v0, v1, G(u0, u1, v0, v1), z, "b"), hole = (u0, u1, v, z0, z1) => { if (!simple) T(GAP, u0, u1, v, v + 0.05, z0, z1, "b"); };
  shell(WORN[1], -91, -79, 62, 70, 88); shell(WORN[0], -90.5, -79, 44, 62, 85); shell(WORN[2], -79, -45, 48, 56, 82.4);
  if (!simple) { for (let u = -78; u < -47; u += 4) { T(WORN[3], u - 0.3, u + 0.3, 56, 56.3, G(-79, -45, 48, 57), 82.8, "b"); hole(u + 0.9, u + 3.1, 56, 78.6, 81); } for (const v of [46, 50, 54, 58]) { T(GAP, -90.56, -90.5, v, v + 2.4, 80.6, 82.8, "b"); T(GAP, -79, -78.94, v, v + 2.4, 82.9, 84.2, "b"); } T(WORN[3], -91.2, -78.8, 61.8, 70.2, 87.7, 88.3); T(GAP, -86.4, -83.6, 70, 70.05, 71, 74, "b"); }
  const hz = top.g(-101, 115); shell(WORN[1], -111.7, -91.7, 104, 115, hz + 9.6); shell(WORN[2], -113, -90, 115, 120, hz + 2.6);
  for (let i = 0; i < 6; i++) { const u = -111 + i * 3.3; hole(u, u + 2.2, 115, hz + 6.6, hz + 8.8); hole(u, u + 2.2, 115, hz + 3.4, hz + 5.4); hole(-112 + i * 3.7, -109.6 + i * 3.7, 120, hz - 1.4, hz + 1.8); } T(WORN[3], -112.1, -91.3, 103.6, 115.4, hz + 9.5, hz + 10);
  for (const [u, v, w, l, t] of [[-126, 106, 9, 6, 4], [-139, 122, 11, 7, 4.5], [-121, 74, 7, 5, 3], [-133, 92, 12, 3, 3.5], [-104, 90, 6, 8, 5]]) { const z = max(top.g(u, v) + t, ...[-1, 1].flatMap((i) => [-1, 1].map((j) => top.g(u + (i * w) / 2, v + (j * l) / 2) + 0.6))); shell(one(WORN, u), u - w / 2, u + w / 2, v - l / 2, v + l / 2, z); for (let k = -1; k < 2; k++) hole(u + (k * w) / 3 - 0.8, u + (k * w) / 3 + 0.8, v + l / 2, z - 2.6, z - 0.6); }
  { const [x, , z] = top.at(-119, 88.8, 0), y = top.g(-119, 88.8) - A.base, n = simple ? 10 : 28, /* Its floor lies over the highest ground inside. */ bottom = max(...Array.from({ length: 24 }, (_, i) => top.g(-119 + 5.6 * cos((i * PI) / 12), 88.8 + 5.6 * sin((i * PI) / 12)))) - A.base - y + 0.25, rim = max(2.6, bottom + 1.4), c = (q, t) => round(q, y + t, n, x, z), o = c(5.6, rim), p = c(5.6, bottom); d.skin(WORN[2], [c(6, -3.5), c(6, rim)], { cap: false }); d.skin(WORN[0], [c(6, rim), o], { cap: false }); o.forEach((q, k) => { const t = (k + 1) % n; d.quad(WORN[3], o[t], q, p[k], p[t]); }); d.skin("concrete #4f4b45", [p]); }
  return [d, A];
}
if (doing("smelter-lower-hall")) {
  const [full, A] = lowerHall();
  await add("smelter-lower-hall", full, {
    building: "w230921003", replaces: ["w619149017"], name: "Thirteen Levels, lower hall", hollow: true, at: offMap(A.spot),
    notes: "The roofless lower hall and the flat-roofed building beside it on OpenStreetMap's outlines, and the concrete shells on the slope above it, after the openly licensed photos listed in SOURCES.md. Heights, floor levels, the number of windows and the smaller ruins are estimates. Positions of the shells were read from an aerial photo, good to about 5 m.",
  }, lowerHall(true)[0]);
}

/* ------------------------------------------------------ the Golden Waterfall */
/** Water over the rock, from its highest spot down: half its width in meters, then meters across from the west and up from the foot. */
const WATER = [
  [1.5, [4.8, 72], [4, 66], [3.6, 60], [3.2, 55]], [1.3, [11, 74], [14, 65], [17.5, 61], [21, 57], [23, 53]], [0.8, [17.5, 78], [17.6, 70], [20.4, 62]], [1.6, [26, 62], [27.5, 58], [28, 53]],
  [1.7, [15, 54], [20.5, 47], [19.5, 37], [20, 32]], [1.9, [5, 41], [9, 36.5], [13, 31]], [1.1, [13, 31], [14.4, 27], [11, 21], [9, 16.5]], [1.7, [20, 32], [21.5, 26], [27, 18]], [1.8, [30, 38], [30.5, 33], [37, 30], [37.5, 23], [33.5, 16.5], [32.5, 9.5], [34, 3], [36, -2]],
  [2.4, [12.5, 17.5], [15, 12.5], [18, 8], [20, 2]], [1.2, [7, 16], [8.5, 11], [12, 5]], [2.1, [23, 16], [23.4, 11.5], [23, 4]], [2.3, [28, 16.5], [28.4, 11.5], [28, 5]],
];
function waterfall(simple = false) {
  const d = shape(), A = around(onMap(back(FALLS.from([20, -42])))), spot = (u, s) => onMap(back(FALLS.from([u, -s]))), step = simple ? 1.9 : 1.15, U = [-1, 41], S = [-4, 82], nu = Math.round((U[1] - U[0]) / step), ns = Math.round((S[1] - S[0]) / step);
  const /* How far inside the bare rock a spot is, from 0 at its ragged edge to 1. */ west = [[-7, 14], [2, 2], [12, 0], [36, -1], [60, 0], [72, 4], [82, 13]], east = [[-7, 39], [2, 37], [20, 40], [36, 39], [48, 33], [62, 34], [72, 29], [82, 21]], edge = (u, s) => max(0, min(1, (min(u - along(west, s), along(east, s) - u) + 1.5 - 4.5 * noise(s * 0.22, u < 20 ? 7 : 9)) / 3.5, (min(s - S[0], S[1] - s)) / 4)), up = (u, s) => { const g = max(A.up(spot(u, s)), A.up(spot(u, s + 0.9))), k = edge(u, s); return g - 0.7 * (1 - k) + k * (0.35 + 1.15 * noise(u * 0.42, s * 0.42, 3) + 0.45 * noise(u * 1.1, s * 1.1, 5)); }, p = (u, s, h = 0) => A.at(spot(u, s), up(u, s) + h);
  const ROCK = ["cliff #7f4a31", "cliff #8a5236", "cliff #94593a", "cliff #9d623e"], DEEP = ["cliff #553329", "cliff #60392c", "cliff #6c4030", "cliff #774834"], FLAT = ["cliff #966238", "cliff #a06c3f", "cliff #aa7747", "cliff #b38350"], MOSS = ["grass #465f2c", "grass #3b5426", "grass #527034"];
  const drawn = (i, j) => i >= 0 && j >= 0 && i < nu && j < ns && [i, i + 1].some((a) => [j, j + 1].some((b) => edge(U[0] + ((U[1] - U[0]) * a) / nu, S[0] + ((S[1] - S[0]) * b) / ns) > 0));
  for (let i = 0; i < nu; i++) for (let j = 0; j < ns; j++) {
    const [u0, u1] = [i, i + 1].map((k) => U[0] + ((U[1] - U[0]) * k) / nu), [s0, s1] = [j, j + 1].map((k) => S[0] + ((S[1] - S[0]) * k) / ns), q = [p(u0, s0), p(u1, s0), p(u1, s1), p(u0, s1)], steep = (q[3][1] + q[2][1] - q[0][1] - q[1][1]) / 2 / (s1 - s0), n = i * 7.3 + j * 3.7, u = (u0 + u1) / 2, s = (s0 + s1) / 2;
    const green = noise(u * 0.16, s * 0.13, 9) > (edge(u, s) < 0.6 ? 0.42 : 0.74), m = simple ? (steep > 1 ? DEEP[2] : ROCK[0]) : green ? one(MOSS, n) : (steep > 1.2 ? DEEP : steep < 0.4 ? FLAT : ROCK)[min(3, floor(4 * min(0.99, noise(u * 0.3, s * 0.3, 2) * 0.85 + chance(n) * 0.15)))];
    if (!drawn(i, j)) continue;
    d.tri(m, q[0], q[2], q[1]); d.tri(m, q[0], q[3], q[2]);
    // Where the rock ends, its rim goes on down into the ground.
    if (!simple) for (const [a, b, [iu, js]] of [[0, 1, [0, -1]], [1, 2, [1, 0]], [2, 3, [0, 1]], [3, 0, [-1, 0]]]) if (!drawn(i + iu, j + js)) { const at = [[u0, s0], [u1, s0], [u1, s1], [u0, s1]], low = (k) => [q[k][0], min(q[k][1], A.at(spot(...at[k]), A.up(spot(...at[k])))[1]) - 0.5, q[k][2]]; d.quad(m, q[a], q[b], low(b), low(a)); }
  }
  // From far away each stream is one plain band, a little above the coarser rock.
  if (simple) {
    for (const [half, ...path] of WATER) {
      const l = path.map(([u, s]) => [u, s]), pts = l.slice(0, -1).flatMap((a, i) => { const b = l[i + 1], n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 1.6); return Array.from({ length: n }, (_, k) => [0, 1].map((c) => a[c] + ((b[c] - a[c]) * k) / n)); }).concat([l.at(-1)]);
      const row = pts.map(([u, s]) => { const y = max(...[-1, 0, 1].flatMap((k) => [-1, 0, 1].map((e) => up(u + k * half * 0.6, s + e * 0.8)))) + 0.1; return [-1, 1].map((k) => A.at(spot(u + k * half * 0.6, s), y)); });
      for (let i = 0; i + 1 < row.length; i++) d.quad("dull #dfe6e7", row[i][0], row[i][1], row[i + 1][1], row[i + 1][0]);
    }
    return [d, A];
  }
  // White water that lies on the rock, in strands with ragged edges. It is as high as the highest rock right around it, so no corner of the rock sticks through.
  const face = (u, s) => { const x = max(0, min(nu - 1e-6, ((u - U[0]) * nu) / (U[1] - U[0]))), y = max(0, min(ns - 1e-6, ((s - S[0]) * ns) / (S[1] - S[0]))), i = floor(x), j = floor(y), a = x - i, b = y - j, h = (k, l) => up(U[0] + ((U[1] - U[0]) * (i + k)) / nu, S[0] + ((S[1] - S[0]) * (j + l)) / ns); return a > b ? h(0, 0) + (h(1, 0) - h(0, 0)) * a + (h(1, 1) - h(1, 0)) * b : h(0, 0) + (h(0, 1) - h(0, 0)) * b + (h(1, 1) - h(0, 1)) * a; };
  const wet = (u, s) => A.at(spot(u, s), max(...[[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.4, 0.4], [-0.4, 0.4]].map(([a, b]) => face(u + a, s + b))) + 0.14);
  for (const [w, [half, ...path]] of WATER.entries()) {
    const pts = []; for (let i = 0; i + 1 < path.length; i++) { const [a, b] = [path[i], path[i + 1]], n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.8); for (let k = 0; k < n; k++) pts.push([0, 1].map((c) => a[c] + ((b[c] - a[c]) * k) / n)); } pts.push(path.at(-1));
    for (let line = 0; line < 3; line++) { const off = (line - 1) * half * 0.66, side = (i) => { const a = pts[max(0, i - 2)], b = pts[min(pts.length - 1, i + 2)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, row = pts.map((q, i) => { const o = side(i), c = off + (noise(i * 0.25, w * 3 + line) - 0.5) * half * 0.8, t = half * (0.16 + 0.26 * noise(i * 0.4, w * 5 + line, 4)); return [-1, 1].map((k) => wet(q[0] + o[0] * (c + k * t), q[1] + o[1] * (c + k * t))); });
      for (let i = 0; i + 1 < row.length; i++) { const f = [row[i][0], row[i][1], row[i + 1][1], row[i + 1][0]], ny = (f[1][2] - f[0][2]) * (f[2][0] - f[0][0]) - (f[1][0] - f[0][0]) * (f[2][2] - f[0][2]); d.quad(i % 3 ? "dull #e8eeef" : "dull #d5dfe0", ...(ny > 0 ? f : [f[0], f[3], f[2], f[1]])); } }
  }
  // Green islands between the streams.
  const { bush } = site(d, FALLS, A); for (const [u, s, r, n] of [[18, 22, 4.5, 26], [27, 27, 3, 12], [8, 66, 3.5, 12], [10, 28, 3, 10], [33, 45, 4, 14], [15, 7, 1.2, 4], [1, 34, 3, 12], [38, 60, 3, 12], [36, 12, 1.5, 5]]) for (let k = 0; k < n; k++) { const a = chance(u + k) * 2 * PI, q = r * chance(s + k * 1.3) ** 0.5, x = u + q * cos(a), y = s + q * sin(a); bush(x, -y, A.base + up(x, y) + 0.1, 0.55 + chance(k + u * 3) * 0.75, one(MOSS, k + u)); }
  for (let s = -3; s < 81; s += 1.1) for (const [k, line] of [west, east].entries()) { const n = s * 3.1 + k * 50, x = along(line, s) + (k ? 1 : -1) * (chance(n) * 3.4 - 0.6 - 3 * (noise(s * 0.22, k ? 9 : 7) - 0.3)), lie = [-1, 1].flatMap((a) => [A.up(spot(x + a, s)), A.up(spot(x, s + a))]); if (max(...lie) - min(...lie) < 2.6) bush(x, -s, A.base + A.up(spot(x, s)) + 0.2, 0.7 + chance(n + 9) * 1.1, one(MOSS, n + 4)); }
  return [d, A];
}
if (doing("golden-waterfall")) {
  const [full, A] = waterfall();
  await add("golden-waterfall", full, {
    building: "w295376008", name: "Golden Waterfall", land: true, at: offMap(A.spot),
    notes: "Drawn after the openly licensed photos listed in SOURCES.md, one of them from straight above, which shows where each stream runs. Its place on the slope is OpenStreetMap's. The three steps, about 6, 7 and 9 m high, and the shape of the rock are estimates that keep to the ministry's ground, about 40 m from top to foot.",
  }, waterfall(true)[0]);
}
/* ------------------------------------------------------------------ trees */
// The canopy map is from before some of these places were cleared and its trees are up to a few meters off, so none may stand on the lanes, in the houses, on the terrace of the shrine or in the footbridge.
{
  const bytes = readFileSync(join(folder, "trees.bin")), rings = [...homes, ...[TEAHOUSE.ring, TEAHOUSE.deck].map((r) => ({ ring: r.map(TEAHOUSE.spot).slice(0, 4) }))].map((h) => ({ ring: h.ring, mid: h.ring.reduce(([x, y], q) => [x + q[0] / 4, y + q[1] / 4], [0, 0]) })), kept = [], bridge = laneOf([[25.086894, 121.827338], [25.087128, 121.826937], [25.087201, 121.826834], [25.087112, 121.826712], [25.087069, 121.826641], [25.087076, 121.82659]]);
  const [gx, gy] = onMap(TERRACE.gate), f = (TERRACE.facing * PI) / 180, on = ([x, y]) => { const e = x - gx, n = y - gy, along = e * sin(f) + n * cos(f), side = e * cos(f) - n * sin(f); return abs(along - 17) < 22 && abs(side) < 6.5; };
  // Grass and bushes cover the smelter's terraces, and the falls are bare rock.
  const works = (q) => { const [lat, lon] = offMap(q), n = near(lat, lon), [u, v] = TOP.to(n), [a, b] = LOW.to(n), [c, d] = FALLS.to(n); return (u > -12 && u < 96 && v > -11 && v < 62) || (u > -46 && u < 102 && v >= 62 && v < 175) || (a > -3 && a < 129 && b > -56 && b < 3) || (u > -115 && u < -44 && v > 42 && v < 122) || TANKS.some(([x, y, r]) => hypot(n[0] - x, n[1] - y) < r + 1.5) || (c > 1 && c < 39 && d < 7 && d > -86); };
  for (let i = 0; i < bytes.length; i += 6) {
    const q = [bytes.readInt16LE(i) / 2, bytes.readInt16LE(i + 2) / 2], close = hypot(q[0] - 20, q[1]) < 420;
    if (close && (LANES.some((l) => l.beside(q).off < l.half + 1.4) || rings.some(({ ring, mid }) => hypot(q[0] - mid[0], q[1] - mid[1]) < 12 && inside([0, 1].map((k) => mid[k] + (q[k] - mid[k]) * 0.75), ring))) || on(q) || works(q) || hypot(q[0] + 1660, q[1] + 2380) < 150 && bridge.beside(q).off < 3) continue;
    kept.push(bytes.subarray(i, i + 6));
  }
  if (kept.length * 6 < bytes.length) { writeFileSync(join(folder, "trees.bin"), Buffer.concat(kept)); console.log(`${bytes.length / 6 - kept.length} trees taken off the lanes, the houses, the terrace, the footbridge, the smelter and the falls.`); }
}
