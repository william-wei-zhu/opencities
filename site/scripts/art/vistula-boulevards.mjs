// The Vistula Boulevards in Warsaw, the pavilions on them and the six vessels that stay moored there all year, drawn in code and put on the map.
// Everything stands on the line of the bank in vistula-line.mjs: `s` meters along it from the Citadel, `t` meters toward the water. Heights are in meters above the sea until they are saved.
// Run with: node site/scripts/art/vistula-boulevards.mjs [names], after vistula-ground.mjs. Names are model ids, "buildings", "floors" and "trees".
import { readFileSync, writeFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { lightShape, packNear, sheetOf, soup } from "../../../packages/opencities/src/builder/detail.mjs";
import { surfaceOf } from "../../../packages/opencities/src/builder/glb.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { footing, groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import { shape } from "./tools.mjs";
import { BEHIND, crest, D, foot, footHeight, inner, LONG, onBank, promenade, quayEdge, SHORE, shoreAt, spot, stepsAt, WALLS, wallAt } from "./vistula-line.mjs";

const { max, min, abs, round, hypot, floor, ceil, cos, sin, PI } = Math;
const folder = new URL("../../../places/pl/warsaw/", import.meta.url).pathname, json = (f) => JSON.parse(readFileSync(`${folder}${f}`, "utf8")), place = json("place.json"), hills = json("scene.json").hills;
const [LAT, LON] = place.center, KY = 111320, KX = KY * cos((LAT * PI) / 180), smooth = groundFrom(hills), lay = groundOf(hills);
const ground = ([x, y]) => lay(x, -y) + hills.low, degrees = ([x, y], n = 1e7) => [round((LAT + y / KY) * n) / n, round((LON + x / KX) * n) / n], cm = (v) => round(v * 100) / 100;
const pairs = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1]]);
let seed = 7;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PAVING = "stone #c9c4b8", DARKER = "stone #8d8c88", CONCRETE = "concrete #b3afa5", WORN = "concrete #a29d92", STONE = "stone blocks #938b7e", RAIL = "metal #4a5054", RUST = "metal #8a4b2c", WOOD = "paint #a9825a", LAWN = "plain #587a37", BED = "plain #8a8f55", ROCK = "stone #8f897c", REED = "plain #77784c", SAND = "plain #d3bd88", SHEET = "metal #8f7a4d", WHITE = "paint #eceae3";

// ---------------------------------------------------------------- shapes along the bank
function bank(s0, s1) {
  const k = shape(), p = (s, t, y) => { const [x, n] = spot(s, t); return [x, y, -n]; };
  const m = {
    k, p,
    /** Cuts a stretch into pieces short enough to follow the bend. */
    cuts(a, b, step = 8) { a = max(a, s0); b = min(b, s1); if (b - a < 0.05) return []; const n = max(1, ceil((b - a) / step)); return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); },
    /** Surfaces between lines that run along the bank, from the land to the water. `at(s)` gives [t, height] for every line, and `names` what lies between them. */
    loft(a, b, names, at, step = 8) {
      const c = m.cuts(a, b, step);
      for (const [u, v] of c) { const f = at(u), g = at(v); names.forEach((name, i) => { if (name) k.quad(name, p(u, ...f[i]), p(v, ...g[i]), p(v, ...g[i + 1]), p(u, ...f[i + 1])); }); }
      return c;
    },
    /** Closes the end of a loft down to a height. `last` is the southern end. */
    end(name, line, y, s, last) { for (let i = 0; i + 1 < line.length; i++) { const [[t, a], [u, b]] = [line[i], line[i + 1]]; if (u - t < 0.01) continue; const q = [p(s, t, y), p(s, u, y), p(s, u, b), p(s, t, a)]; k.quad(name, ...(last ? q : q.reverse())); } },
    /** A block: along, across and up. */
    block(name, a, b, t0, t1, y0, y1, top = name) {
      const r = [[a, t0], [b, t0], [b, t1], [a, t1]];
      r.forEach((c, i) => { const d = r[(i + 1) % 4]; k.quad(name, p(...c, y0), p(...d, y0), p(...d, y1), p(...c, y1)); });
      k.quad(top, ...r.map((c) => p(...c, y1)));
      if (y0 > 80 && y1 - y0 < 0.5) k.quad(name, ...r.map((c) => p(...c, y0)).reverse());
    },
    bar(name, a, b, w, h) { k.bar(name, p(...a), p(...b), w, h); },
    post(name, s, t, y0, y1, r0, r1 = r0, n = 6) { const [x, e] = spot(s, t), ring = (r, y) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y, -e - r * sin((i / n) * 2 * PI)]); k.skin(name, [ring(r0, y0), ring(r1, y1)]); },
    /** A flat shape over the promenade, from [s, t] corners, cut every few meters so it follows the ground. */
    lay(name, ring, lift, high = (s, t) => max(promenade(s, t), t < inner(s) + 0.3 ? ground(spot(s, t)) : 0)) {
      for (const t of ShapeUtils.triangulateShape(ring.map((q) => new Vector2(...q)), [])) {
        let list = [t.map((i) => ring[i])];
        for (const j of [0, 1]) list = list.flatMap((poly) => { const v = poly.map((q) => q[j]), wide = j ? 4 : 8, out = []; for (let c = floor(min(...v) / wide); c < max(...v) / wide; c++) { const q = clip(clip(poly, j, c * wide, 1), j, (c + 1) * wide, -1); if (q.length > 2) out.push(q); } return out; });
        for (const q of list) { const area = q.reduce((n, a, i) => { const b = q[(i + 1) % q.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0); if (abs(area) < 0.02) continue; const r = area < 0 ? [...q].reverse() : q, at = r.map(([s, u]) => p(s, u, high(s, u) + lift)); for (let i = 1; i + 1 < at.length; i++) k.tri(name, at[0], at[i], at[i + 1]); }
      }
    },
    /** A railing along the bank: posts, a handrail and thin rails under it. */
    rail(a, b, t, y, high = 1.1) {
      for (const [u, v] of m.cuts(a, b, 6)) { for (const h of [high, high * 0.66, high * 0.33]) m.bar(RAIL, [u, t(u), y(u) + h], [v, t(v), y(v) + h], h === high ? 0.08 : 0.035); for (let i = 0; i < 3; i++) { const s = u + ((v - u) * i) / 3; m.bar(RAIL, [s, t(s), y(s)], [s, t(s), y(s) + high], 0.06); } }
    },
  };
  return m;
}
function clip(poly, j, edge, way) { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], u = (a[j] - edge) * way, v = (b[j] - edge) * way; if (u >= 0) out.push(a); if (u * v < 0) out.push(a.map((e, n) => e + ((b[n] - e) * u) / (u - v))); }); return out; }

// ---------------------------------------------------------------- what stands where, measured on the aerial photo of 2025
/** Squares with dark bands: from, to. */
const SQUARES = [[806, 859], [1048, 1086], [1310, 1352], [1513, 1550], [1683, 1745], [1830, 1875], [2222, 2310], [2640, 2710]];
/** Tall rust-colored masts on the squares, where the laser scan sees thin points more than 7 m high. */
const MASTS = [[2172, -22.3], [2184, -22], [2196, -22], [2220.3, -22.5]];
/** Shade sails over the seats by the sand. */
const SAILS = [2017, 2035, 2047, 2065, 2080];
/** Gangways: where, from the bank to the vessel, and the height at both ends. Null means the height of the promenade. */
const GANGWAYS = [[382, -9, 7.6, 79.2, 78.3, 1.6], [1114.5, -8.7, 4.2, null, 81.2, 1.7], [1126, -1.5, 3.2, 79, 78, 1.7], [1270.5, -8.7, 4, null, 81.2, 1.7], [1281.5, -2.5, 2.4, 79, 78, 1.7], [2213.3, -12.8, 3.4, null, 81.2, 1.7], [2225.5, -2, 3.2, 78.3, 78, 1.7], [2731.2, -9.6, 4.5, null, 81.2, 1.7], [2744, 0, 4.4, 78, 78, 1.7], [2948.7, -7, 5, 80, 78.6, 1.4]];
const NAMES = "Vistula Boulevards, ", RISE = 0.45;

function stretch(from, to) {
  const m = bank(from, to), { k } = m, lift = 0.02;
  // The paving, and a low wall where the bank behind it is higher.
  m.loft(from, to, [PAVING, PAVING], (s) => { const a = inner(s), c = crest(s); return [a, (a + c) / 2, c].map((t) => [t, promenade(s, t)]); }, 4);
  m.loft(from, to, [WORN, LAWN, WORN, WORN], (s) => { const t = inner(s), low = promenade(s, t), out = t - BEHIND - 1; let far = 0; for (const d of [-4, 0, 4]) for (const e of [-1.5, 0, 1]) far = max(far, ground(spot(s + d, out + e))); far += 0.04; const y = max(low + 0.02, min(low + 2.2, far - 0.3)); return [[out, far - 1.5], [out, far], [t - 0.4, y], [t, y], [t, low]]; }, 4);
  // Slabs: a joint across every 8 m, and a paler curb along the edge.
  for (const [s] of m.cuts(ceil(from / 8) * 8, to)) m.lay(DARKER, [[s, inner(s)], [s + 0.12, inner(s)], [s + 0.12, crest(s)], [s, crest(s)]], lift);
  m.loft(from, to, [CONCRETE], (s) => { const c = crest(s); return [[c - 0.55, promenade(s, c - 0.55) + 0.04], [c, promenade(s, c) + 0.04]]; });
  for (const [a, b] of SQUARES) for (let s = a, i = 0; s < b; i++) { const wide = [3.2, 1.6, 2.4, 1.2, 4][i % 5]; if (s >= from && s + wide <= to) { const v = s + wide; m.lay(DARKER, [[s, inner(s) + 0.3], [v, inner(v) + 0.3], [v, crest(v) - 0.6], [s, crest(s) - 0.6]], lift * 1.6); } s += wide + [2.2, 3.4, 1.8, 4.2][i % 4]; }

  // Upright walls with a ledge or a lower quay in front, and a railing on top.
  for (const [a, b, low] of WALLS) {
    const u = max(a, from), v = min(b, to); if (v <= u) continue;
    const top = (s) => promenade(s, crest(s)) + 0.04, stepped = stepsAt((u + v) / 2);
    m.loft(u, v, [low > 78.5 || u < 1505 ? STONE : CONCRETE], (s) => { const c = crest(s); return [[c, top(s)], [c, low - 0.4]]; });
    if (!stepped && u < 1866) {
      m.loft(u, v, [WORN, CONCRETE, SHEET], (s) => { const e = max(crest(s) + 0.6, quayEdge(s)); return [[crest(s), low], [e - 0.5, low], [e, low + 0.05], [e, 75.8]]; }, 4);
      for (const [q, last] of [[u, false], [v, true]]) m.end(CONCRETE, [[crest(q), low], [max(crest(q) + 0.6, quayEdge(q)), low]], 75.8, q, last);
      // Mooring bollards.
      if (u < 1500) for (const [s] of m.cuts(ceil(u / 24) * 24, v, 24)) m.post("metal #2f3234", s, quayEdge(s) - 0.7, low, low + 0.45, 0.16, 0.2, 6);
    }
    if (a === 1978) m.loft(u, v, [ROCK, ROCK, ROCK], (s) => { const c = crest(s); return [0, 0.35, 0.7, 1].map((f, i) => { const t = c + (SHORE - c) * f; return [t, low + (76.5 - low) * f + (i % 3 ? sin(s * 1.7 + i * 2) * 0.12 : 0)]; }); }, 2);
    m.rail(u, v, (s) => crest(s) - 0.25, top);
  }
  // Big steps of stone to sit on, or a paved slope in the north, both down to the rocks at the water.
  for (const [a, b] of [[2, 762], [1880, 1978], [2158, 2236], [2236, 2306], [2306, 2640], [2640, 2790], [2790, 3352], [3394, 4134]]) {
    const u = max(a, from), v = min(b, to); if (v <= u) continue;
    const wall = wallAt((u + v) / 2), top = (s) => (wall ? wall[2] : promenade(s, crest(s))), n = a === 2 ? 0 : max(3, round((top((u + v) / 2) - footHeight((u + v) / 2)) / RISE));
    const line = (s) => { const c = crest(s), e = foot(s), y = top(s), z = footHeight(s); if (!n) return [[c, y], [e, z], [e + 0.01, z - 1.2]]; const out = [[c, y]]; for (let i = 1; i <= n; i++) { const h = y + ((z - y) * i) / n, w = (e - c) / n; out.push([c + w * (i - 1) + 0.001, h], [c + w * i, h]); } out.push([e + 0.001, z - 1.4]); return out; };
    m.loft(u, v, n ? Array.from({ length: n * 2 + 1 }, (_, i) => (i % 2 ? PAVING : WORN)) : [WORN, CONCRETE], line, n ? 8 : 6);
    for (const [q, last] of [[u, false], [v, true]]) if (q === a || q === b) m.end(CONCRETE, line(q), 76, q, last);
    // Rocks, and in the north and south the grass and reeds that grew over them.
    const wild = a === 2 || a >= 2790, rough = (s, i) => (sin(s * 1.7 + i * 2.1) + sin(s * 0.63 + i)) * 0.09;
    m.loft(u, v, [ROCK, wild ? REED : ROCK, wild ? REED : ROCK, ROCK], (s) => { const e = foot(s); return [0, 0.3, 0.6, 0.85, 1].map((f, i) => { const t = e + (SHORE - e) * f + (i === 4 ? sin(s * 0.9) * 0.35 : 0); return [t, shoreAt(s, t) + (i && i < 4 ? rough(s, i) : 0)]; }); }, 2);
    for (let i = 0; i < (v - u) * (wild ? 0.9 : 0.35); i++) { const s = u + (v - u) * chance(), e = foot(s), t = e + (SHORE - e) * (0.15 + chance() * 0.8), y = shoreAt(s, t), w = 0.3 + chance() * 0.5; if (wild && chance() < 0.75) m.post(chance() < 0.5 ? "plain #75804a" : "plain #92895a", s, t, y - 0.1, y + 0.5 + chance() * 0.9, w, w * 0.4, 5); else m.post("stone #97928a", s, t, y - 0.2, y + 0.3, w, w * 0.6, 5); }
    // Narrow stairs between them, for walking. Some have a handrail.
    const flights = D.flights.filter((s) => s > u + 2 && s < v - 2 && s >= a && s <= b).filter((s, i, list) => !i || s - list[i - 1] > 5);
    for (const s of flights) {
      const w = 1.3, c = crest(s), e = foot(s), y = top(s), z = footHeight(s), q = max(4, round((y - z) / 0.16)), run = (e - c) / q;
      for (let i = 0; i < q; i++) { const h = y - ((y - z) * i) / q + 0.03, t = c + run * i; k.quad(PAVING, m.p(s - w, t, h), m.p(s + w, t, h), m.p(s + w, t + run, h), m.p(s - w, t + run, h)); k.quad(CONCRETE, m.p(s - w, t + run, h), m.p(s + w, t + run, h), m.p(s + w, t + run, h - (y - z) / q), m.p(s - w, t + run, h - (y - z) / q)); }
      for (const side of [-w, w]) { const at = (j) => [s + side, c + ((e - c) * j) / q, y - ((y - z) * j) / q]; k.quad(CONCRETE, ...((r) => (side > 0 ? r : r.reverse()))([[...at(0)], [...at(q)]].flatMap(([a, t, h], i) => (i ? [m.p(a, t, h + 0.05), m.p(a, t, h - 0.55)].reverse() : [m.p(a, t, h + 0.05), m.p(a, t, h - 0.55)].reverse())).map((_, i, l) => [l[0], l[2], l[3], l[1]][i]))); }
      m.bar(RAIL, [s + w, c, y + 0.95], [s + w, e, z + 0.95], 0.06); for (const j of [0, 0.5, 1]) { const t = c + (e - c) * j, h = y + (z - y) * j; m.bar(RAIL, [s + w, t, h], [s + w, t, h + 0.95], 0.05); }
    }
  }

  // Lawns, beds and sand.
  const inside = (r) => { const s = r.map((q) => q[0]); return (min(...s) + max(...s)) / 2 >= from && (min(...s) + max(...s)) / 2 < to; };
  for (const { ring, bed } of D.green) {
    const r = pairs(ring); if (!inside(r)) continue;
    m.lay(bed ? BED : LAWN, r, 0.06);
    if (!bed) continue;
    const box = [0, 1].map((j) => [min(...r.map((q) => q[j])), max(...r.map((q) => q[j]))]), size = abs(ShapeUtils.area(r.map((q) => new Vector2(...q))));
    for (let i = 0, n = min(70, size * 0.35); i < n; i++) { const [s, t] = box.map(([a, b]) => a + (b - a) * chance()); if (!within([s, t], r)) continue; const y = max(promenade(s, t), t < inner(s) + 0.3 ? ground(spot(s, t)) : 0), w = 0.3 + chance() * 0.45; m.post(["plain #6d7f3f", "plain #a59a5c", "plain #57703a", "plain #8c7a45"][floor(chance() * 4)], s, t, y, y + 0.45 + chance() * 0.6, w, w * 0.45, 5); }
  }
  for (const { ring } of D.sand) { const r = pairs(ring); if (inside(r)) m.lay(SAND, r, 0.08); }
  if (from < 2050 && to > 2085) {
    m.lay(WOOD, [[2050, -14], [2068, -14], [2068, -4.8], [2050, -4.8]], 0.12);
    for (const s of SAILS) { const t = -28, y = promenade(s, t), c = [[-3.2, -3, 2.7], [3.2, -3, 3.9], [3.2, 3, 2.7], [-3.2, 3, 3.9]].map(([a, b, h]) => m.p(s + a, t + b, y + h)); k.quad(WHITE, ...c); k.quad(WHITE, ...[...c].reverse()); for (const [a, b, h] of [[-3.2, -3, 2.7], [3.2, -3, 3.9], [3.2, 3, 2.7], [-3.2, 3, 3.9]]) m.post(RUST, s + a, t + b, y, y + h + 0.1, 0.07); }
  }
  // Shelters of upright boards with a slatted roof.
  for (const { ring } of D.roofs) {
    const r = pairs(ring); if (!inside(r)) continue;
    const [a, b] = [min(...r.map((q) => q[0])), max(...r.map((q) => q[0]))], [t0, t1] = [min(...r.map((q) => q[1])), max(...r.map((q) => q[1]))], y = promenade((a + b) / 2, (t0 + t1) / 2), n = round((b - a) / 0.6);
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; m.bar("paint #dedacf", [s, t0, y + 3.7], [s, t1, y + 3.7], 0.08, 0.22); m.bar("paint #9c6038", [s, t0 + 0.1, y], [s, t0 + 0.1, y + 3.6], 0.09, 0.2); }
    for (const t of [t0 + 0.1, t1 - 0.1]) m.bar("paint #9c6038", [a, t, y + 3.5], [b, t, y + 3.5], 0.14, 0.2);
    for (let i = 0; i <= 4; i++) m.post("paint #9c6038", a + ((b - a) * i) / 4, t1 - 0.1, y, y + 3.5, 0.1, 0.1, 4);
    m.block(WOOD, a + 1, b - 1, t0 + 0.4, t0 + 0.9, y + 0.3, y + 0.46);
  }
  // Lamps stand where they are mapped, as tall as the laser scan saw them.
  for (const [s, t] of pairs(D.lamps)) if (s >= from && s < to && !MASTS.some((q) => hypot(q[0] - s, q[1] - t) < 3)) { const y = promenade(s, t); m.post(RAIL, s, t, y, y + 5.2, 0.08, 0.06); m.bar(RAIL, [s, t, y + 5.2], [s, t + 1, y + 5.25], 0.08); m.block("lamp #fff0cf", s - 0.12, s + 0.12, t + 0.3, t + 1.05, y + 5.12, y + 5.2); }
  for (const [s, t] of MASTS) if (s >= from && s < to) { const y = promenade(s, t); m.post(RUST, s, t, y, y + 7.7, 0.14, 0.11, 8); m.bar(RUST, [s, t, y + 7.6], [s + 0.2, t + 2.4, y + 8.1], 0.1); for (const d of [0.9, 1.6, 2.3]) m.block("lamp #fff0cf", s - 0.12, s + 0.35, t + d - 0.12, t + d + 0.12, y + 7.6 + d * 0.2 - 0.15, y + 7.6 + d * 0.2 - 0.06); }
  for (const [s, t] of pairs(D.benches)) if (s >= from && s < to) { const y = promenade(s, t); m.block(CONCRETE, s - 0.95, s + 0.95, t - 0.24, t + 0.24, y, y + 0.38); m.block(WOOD, s - 0.95, s + 0.95, t - 0.27, t + 0.27, y + 0.38, y + 0.46); }
  // The lookout by the water, in panels the color of rust, with its stairs.
  if (from < 1053 && to > 1078) {
    const y = promenade(1065, -9.5);
    m.block(RUST, 1054, 1077, -11.2, -8.3, y + 4.35, y + 4.6, WOOD);
    for (const s of [1057, 1063.5, 1074]) m.block(RUST, s, s + 0.6, -10.9, -8.6, y, y + 4.35);
    for (let i = 0; i < 25; i++) m.block(RAIL, 1064.5 + i * 0.36, 1064.9 + i * 0.36, -10.8, -9.4, y + 0.1 + i * 0.17, y + 0.17 + i * 0.17);
    for (const t of [-11.1, -8.4]) m.rail(1054, 1077, () => t, () => y + 4.6);
  }
  for (const id of Object.keys(HOUSES)) for (const q of partsOf(id)) if (thin(q) && q.ring[0][0] >= from && q.ring[0][0] < to) { const r = ShapeUtils.isClockWise(q.ring.map((c) => new Vector2(...c))) ? [...q.ring].reverse() : q.ring; k.skin(`paint ${q.wall}`, [q.y0, q.y1].map((y) => r.map((c) => m.p(...c, y)))); }
  // Gangways hang between the bank and the vessels.
  for (const [s, t0, t1, a, b, w] of GANGWAYS) {
    if (s < from || s >= to) continue;
    const y0 = (a ?? promenade(s, crest(s))) + 0.06, y1 = b, c = (t) => y0 + ((y1 - y0) * (t - t0)) / (t1 - t0);
    for (const [u, v] of [[1, 0], [-1, 1]]) { const q = [[s - w / 2, t0], [s + w / 2, t0], [s + w / 2, t1], [s - w / 2, t1]].map(([e, t]) => m.p(e, t, c(t) - v * 0.18)); k.quad("metal #8b9094", ...(u > 0 ? q : q.reverse())); }
    for (const e of [-w / 2, w / 2]) { for (const h of [-0.09, 0.55, 1.1]) m.bar("metal #7b8185", [s + e, t0, y0 + h], [s + e, t1, y1 + h], h < 0 ? 0.18 : 0.07); const n = max(2, round((t1 - t0) / 1.6)); for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; m.bar("metal #7b8185", [s + e, t, c(t)], [s + e, t, c(t) + 1.1], 0.06); } }
  }
  return m;
}
const within = ([x, y], r) => { let odd = false; r.forEach(([a, b], i) => { const [c, d] = r[(i + 1) % r.length]; if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) odd = !odd; }); return odd; };

/** Triangles as the packer wants them, in meters from the model's own spot. */
function loose(k, [x0, y0], base) {
  const out = soup();
  for (const [name, list] of k.sets) {
    const [, words, hex] = name.match(/^(.*) #(\w+)$/), kind = surfaceOf({ name: words }), color = parseInt(hex, 16);
    for (let i = 0; i < list.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((j) => list.slice(i + j, i + j + 3)), u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n);
      if (!(l > 1e-5)) continue;
      for (const q of [a, b, c]) { out.position.push(q[0] - x0, q[1] - base, q[2] + y0); out.normal.push(...n.map((v) => v / l)); out.uv.push(0, 0); out.color.push(color); }
      out.kind.push(kind); out.under.push(kind); out.picture.push(0); out.flat.push(0);
    }
  }
  return out;
}

// ---------------------------------------------------------------- pavilions and vessels, as sections of their buildings
const GROUND = "https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMT/GRID1/WCS/DigitalTerrainModelFormatTIFF", SCAN = "https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMPT/GRID1/WCS/DigitalSurfaceModel", PHOTO = "https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/HighResolution", commons = (f) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replaceAll(" ", "_"))}`;
const SEEN = { pavilion: ["Bulwary wiślane w Warszawie 2026b.jpg", "Pedestrian and bicycle footbridge over the Vistula River, Warsaw (5).jpg"], barge: ["Bulwar wiślany im. Jana Karskiego w Warszawie.jpg", "Bulwary wiślane widziane z mostu Świętokrzyskiego 2021.jpg"] };
const WATER = 76.8, HULL = "#33383b", DECK = "#a88c6c", GLASS = "#39444a", FRAME = "#2e3335";

/** Boxes on the line of the bank: [from, to, t from, t to, low, high, color, roof color]. `low` null stands on the ground. */
function boxes() {
  const list = [], b = { list, add(a, c, t0, t1, y0, y1, wall, roof = wall) { list.push({ ring: [[a, t0], [c, t0], [c, t1], [a, t1]], y0, y1, wall, roof }); },
    ring(corners, y0, y1, wall, roof = wall) { list.push({ ring: corners, y0, y1, wall, roof }); },
    /** A railing around a deck, from thin bars. `gap` leaves an opening for a gangway. */
    rail(a, c, t0, t1, y, high, color, gap) {
      const side = (u, v, t) => { for (const h of [high, high * 0.5]) b.add(u, v, t - 0.04, t + 0.04, y + h - 0.06, y + h, color); const n = max(1, round((v - u) / 2.4)); for (let i = 0; i <= n; i++) { const s = u + ((v - u - 0.15) * i) / n; b.add(s, s + 0.07, t - 0.04, t + 0.04, y, y + high, color); } };
      for (const t of [t0, t1]) if (gap && t === t0) { side(a, gap - 1, t); side(gap + 1, c, t); } else side(a, c, t);
      for (const s of [a, c]) for (const h of [high, high * 0.5]) b.add(s - 0.04, s + 0.04, t0, t1, y + h - 0.06, y + h, color);
    } };
  return b;
}
/** One of the city's four equal pontoons: a wooden deck, a hall with a roof terrace, and stairs up at the northern end. */
function pontoon(a, t0, gap) {
  const b = boxes(), c = a + 40.2, t1 = t0 + 11, w = WATER, h = a + 3, e = c - 0.9, l = t0 + 2, u = t1 - 0.9;
  b.add(a, c, t0, t1, null, w + 0.95, HULL, DECK);
  b.add(h, e, l, u, w + 0.95, w + 4.1, "#7a4c38", "#6d6a64");
  for (const t of [l - 0.05, u - 0.05]) for (let s = h + 4.6; s < e - 2; s += 2.6) b.add(s, s + 2.1, t, t + 0.1, w + 1.5, w + 3.6, GLASS);
  b.add(h + 3.6, e + 0.3, l - 0.25, u + 0.25, w + 4.1, w + 4.4, FRAME, DECK);
  b.add(h - 0.2, h + 3.6, l - 0.25, l + 0.15, w + 4.1, w + 5.2, FRAME); b.add(h - 0.2, h + 0.1, l + 0.15, u, w + 4.1, w + 5.2, FRAME); b.add(h - 0.2, h + 3.6, u - 0.05, u + 0.25, w + 4.1, w + 5.2, FRAME);
  for (let i = 0; i < 9; i++) b.add(h + 0.4 + i * 0.34, h + 0.74 + i * 0.34, l + 0.6, l + 2, w + 4.1, w + 4.12 + i * 0.03, "#54585a");
  b.rail(h + 3.6, e + 0.2, l - 0.15, u + 0.15, w + 4.4, 1.05, FRAME, gap);
  b.rail(a + 0.1, c - 0.1, t0 + 0.1, t1 - 0.1, w + 0.95, 1, "#5a5f62", gap + 11.5);
  b.add(e - 10, e - 8.4, (l + u) / 2 + 0.8, (l + u) / 2 + 2.3, w + 4.4, w + 5.5, "#8a9a98");
  for (const [s, t] of [[a + 0.6, t0 + 0.4], [a + 0.6, t1 - 0.8], [c - 1, t0 + 0.4], [c - 1, t1 - 0.8]]) b.add(s, s + 0.4, t, t + 0.4, w + 0.95, w + 3.3, FRAME);
  return b.list;
}
/** Kaskada: a long hull with pointed ends, and one hall under a glazed roof. */
function kaskada() {
  const b = boxes(), w = WATER, hull = [[2919, 5], [2958, 5.2], [2963.5, 6.8], [2967.4, 11.2], [2963, 14], [2956, 14.9], [2921, 14.6], [2915.5, 13], [2912.3, 10.2], [2914.5, 7]];
  b.ring(hull, null, w + 1.5, "#2c3a4a", DECK);
  b.add(2918, 2960.8, 4.9, 13.2, w + 1.5, w + 3.6, "#e4e6e4", "#b9c4cc");
  for (const t of [4.84, 13.1]) for (let s = 2919; s < 2959; s += 2.2) b.add(s, s + 1.8, t, t + 0.16, w + 1.9, w + 3.3, GLASS);
  b.list.push({ ring: [[2917.6, 4.6], [2961.2, 4.6], [2961.2, 13.6], [2917.6, 13.6]], y0: w + 3.6, y1: w + 4.5, wall: "#c9d2d8", roof: "#b9c4cc", shape: "gable", high: 0.8 });
  b.add(2962, 2963.6, 8.6, 11, w + 1.5, w + 2.3, "#5d7a42");
  return b.list;
}
/** River Cafe: three pontoons side by side, each with a low gray roof. */
function riverCafe() {
  const b = boxes(), w = WATER, WALL = "#cfd2d0", ROOF = "#77818a";
  const hall = (a, c, t0, t1, tilt, pad = 0.7) => { const at = (s, t) => [s, t + (s - a) * tilt]; b.ring([at(a, t0), at(c, t0), at(c, t1), at(a, t1)], null, w + 0.8, HULL, DECK); const q = (e, y0, y1, wall, roof, more = {}) => b.list.push({ ring: [at(a + e, t0 + e), at(c - e, t0 + e), at(c - e, t1 - e), at(a + e, t1 - e)], y0, y1, wall, roof, ...more }); q(pad, w + 0.8, w + 3.1, WALL, ROOF); for (let s = a + 1.4; s < c - 3; s += 2.6) for (const t of [t0 + pad - 0.06, t1 - pad - 0.1]) b.ring([at(s, t), at(s + 2.1, t), at(s + 2.1, t + 0.16), at(s, t + 0.16)], w + 1.4, w + 2.8, GLASS); q(0.2, w + 3.1, w + 3.9, WALL, ROOF, { shape: "gable", high: 0.7 }); };
  hall(351, 369.5, 11.3, 17, -0.04); hall(385.5, 419.5, 15.8, 24, -0.06);
  b.ring([[370.2, 8], [401, 5.8], [405, 7], [405, 13.6], [370.6, 15.4]], null, w + 0.8, HULL, DECK);
  for (const [a, c, t0, t1] of [[371.8, 380.6, 8.4, 14], [388.4, 400.4, 7.4, 13.4]]) { b.add(a + 0.5, c - 0.5, t0 + 0.4, t1 - 0.4, w + 0.8, w + 3.1, WALL, ROOF); for (let s = a + 1; s < c - 2.4; s += 2.5) for (const t of [t0 + 0.34, t1 - 0.5]) b.add(s, s + 2, t, t + 0.16, w + 1.4, w + 2.8, GLASS); b.list.push({ ring: [[a, t0], [c, t0], [c, t1], [a, t1]], y0: w + 3.1, y1: w + 3.8, wall: WALL, roof: ROOF, shape: "gable", high: 0.6 }); }
  return b.list;
}
/** A pavilion on the boulevard: glass behind slats of rust-colored wood, a terrace on the roof, and slatted frames at its ends. */
function pavilion(a, c, t0, t1, slope, ends) {
  const b = boxes(), y = promenade((a + c) / 2, max((t0 + t1) / 2, inner((a + c) / 2) + 3)), at = (s, t) => t + slope * (s - a), q = (u, v, p, r, y0, y1, wall, roof = wall) => b.ring([[u, at(u, p)], [v, at(v, p)], [v, at(v, r)], [u, at(u, r)]], y0, y1, wall, roof);
  const u = a + (ends[0] ? 7.5 : 0), v = c - (ends[1] ? 7.5 : 0), DARK = "#3b3f41", FIN = "#9a5b36";
  q(a - 0.4, c + 0.4, t0, t1 + 0.4, null, y + 0.45, "#a9a7a1", "#8d8c88");
  q(u, v, t0 + 0.4, t1 - 0.5, y + 0.45, y + 3.6, GLASS, DARK);
  q(u - 0.1, v + 0.1, t0 + 0.1, t1 - 0.1, y + 3.6, y + 3.9, DARK, "#77766f");
  for (let s = u + 0.4; s < v - 0.2; s += 1.55) q(s, s + 0.2, t1 - 0.45, t1 - 0.1, y + 0.45, y + 3.6, FIN);
  for (const s of [u - 0.05, v - 0.25]) for (let t = t0 + 0.8; t < t1 - 0.6; t += 1.3) q(s, s + 0.3, t, t + 0.18, y + 0.45, y + 3.6, FIN);
  for (const t of [t0 + 0.15, t1 - 0.2]) { q(u, v, t, t + 0.06, y + 4.85, y + 4.92, DARK); q(u, v, t, t + 0.04, y + 4.35, y + 4.4, DARK); for (let s = u; s < v; s += 2.6) q(s, s + 0.07, t, t + 0.06, y + 3.9, y + 4.9, DARK); }
  for (const s of [u, v - 0.06]) q(s, s + 0.06, t0 + 0.15, t1 - 0.15, y + 4.85, y + 4.92, DARK);
  for (const [w, x] of [ends[0] && [a, u], ends[1] && [v, c]].filter(Boolean)) {
    for (const s of [w + 0.1, (w + x) / 2, x - 0.3]) for (const t of [t0 + 0.4, t1 - 0.4]) q(s, s + 0.2, t, t + 0.2, y + 0.45, y + 3.5, FIN);
    for (const t of [t0 + 0.4, t1 - 0.4]) q(w, x, t, t + 0.2, y + 3.5, y + 3.7, FIN);
    for (let s = w + 0.2; s < x - 0.1; s += 0.62) q(s, s + 0.1, t0 + 0.2, t1 - 0.1, y + 3.7, y + 3.85, "#dcd8cd");
  }
  return b.list;
}
/** A dark kiosk under a flat roof. The laser scan doesn't show it, so its height is the usual one. */
function kiosk(q) {
  const b = boxes(), [a, c] = [q[0][0], q.at(-1)[0]], mid = q.reduce((n, p) => n.map((v, j) => v + p[j] / q.length), [0, 0]), r = [...q].sort((x, y) => Math.atan2(x[1] - mid[1], x[0] - mid[0]) - Math.atan2(y[1] - mid[1], y[0] - mid[0])), y = promenade((a + c) / 2, mid[1]);
  b.ring(r, null, y + 2.8, "#44484a", "#5b5e5e"); b.ring(r.map((p) => p.map((v, j) => mid[j] + (v - mid[j]) * 1.12)), y + 2.8, y + 3, "#2f3335", "#6a6c6a");
  return b.list;
}
const PAVILION = "Outline from OpenStreetMap, heights from the survey office's laser scan, slatted ends from its aerial photo of 2025. The spacing of the slats and the railing is estimated from photos.", PONTOON = "One of the city's four equal pontoons. The deck, the hall, the stairwell and the gangways are measured on the survey office's aerial photo of 2025. The scan caught the roof terrace of only one, Marina Warszawa, 4.4 m above the water, and all four use it. Colors and windows are estimated from photos. Boats moored alongside are left out.";
const HOUSES = {
  w869749051: { name: "Barka Warszawska", make: () => pontoon(1104.6, 2.9, 1114.5), notes: PONTOON, tall: 5.4 }, w869740577: { name: "Wieczór nad Wisłą", make: () => pontoon(1261, 2.1, 1270.5), notes: PONTOON, tall: 5.4 },
  w867800021: { name: "Marina Warszawa", make: () => pontoon(2204.2, 2.8, 2213.3), notes: PONTOON, tall: 5.4 }, w865418148: { name: "Dworzec Wodny", make: () => pontoon(2722.6, 3.7, 2731.2), notes: PONTOON, tall: 5.4 },
  w229170140: { name: "Kaskada", make: kaskada, notes: "Hull and roof measured on the survey office's aerial photo of 2025. The laser scan leaves vessels out, so the height is estimated.", guess: true }, w603141940: { name: "River Cafe", make: riverCafe, notes: "Three pontoons measured on the survey office's aerial photo of 2025. The laser scan leaves vessels out, so the height is estimated.", guess: true },
  ...Object.fromEntries([1, 2, 5, 6].map((n) => [`w60314535${n}`, { make: "kiosk" }])),
  w519761662: { make: "11" }, w519761661: { make: "00" }, w519761660: { make: "11" }, w519761657: { make: "10" }, w519761659: { make: "00" }, w519761658: { make: "10" }, w519761663: { make: "11" }, w584907557: { make: "10" },
};
const plans = outlinesOf(json("scene.json"));
function partsOf(id) {
  const { make } = HOUSES[id];
  if (typeof make !== "string") return make();
  const q = plans.get(id).flat().map(([x, y]) => onBank([x / 2, y / 2])).sort((a, b) => a[0] - b[0]);
  if (make === "kiosk") return kiosk(q);
  const [low, high] = [q.slice(0, 2), q.slice(2)].map((l) => l.sort((x, y) => x[1] - y[1]));
  return pavilion(low[0][0], high[0][0], low[0][1], low[1][1], (high[0][1] - low[0][1]) / (high[0][0] - low[0][0]), [...make].map(Number));
}
/** Posts and slats are too thin for sections, so they come with the detail of the bank beside them. */
const thin = ({ ring }) => abs(ShapeUtils.area(ring.map((q) => new Vector2(...q)))) < 0.085;
function buildings() {
  let total = 0;
  for (const [id, o] of Object.entries(HOUSES)) {
    const list = partsOf(id).filter((q) => !thin(q));
    const under = list.filter((q) => q.y0 === null).flatMap((q) => q.ring.map(([s, t]) => new Vector2(...spot(s, t)))), { foot, rise } = footing(lay, under), zero = foot + rise + hills.low;
    const sections = list.map(({ ring, y0, y1, wall, roof, shape, high }) => ({ outline: ring.map(([s, t]) => degrees(spot(s, t))), ...(y0 !== null && { base: cm(max(0.02, y0 - zero)) }), top: cm(max(0.1, y1 - zero)), ...(shape && { roof: shape, roofHeight: high, ridge: "long" }), windows: "none", wall, roofColor: roof }));
    const pav = typeof o.make === "string", tall = max(...sections.map((s) => s.top));
    const head = { id, name: o.name ?? `Vistula Boulevards ${o.make === "kiosk" ? "kiosk" : "pavilion"}`, by: "pablo-mano", facts: o.guess || o.make === "kiosk" ? {} : { height: { value: round(tall * 10) / 10, source: SCAN, checked: "2026-12-25" } }, shapeSources: [`https://www.openstreetmap.org/way/${id.slice(1)}`, ...(o.guess || o.make === "kiosk" ? [] : [SCAN]), PHOTO, ...(pav ? SEEN.pavilion : o.guess ? [] : SEEN.barge).map(commons)], notes: o.make === "kiosk" ? "A small dark kiosk. Outline from OpenStreetMap, color from the survey office's aerial photo of 2025. The height is estimated." : o.notes ?? PAVILION };
    writeFileSync(`${folder}buildings/${id}.json`, `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "sections": [\n${sections.map((s) => `    ${JSON.stringify(s)}`).join(",\n")}\n  ]\n}\n`);
    total += sections.length;
    console.log(`${o.name ?? id}: ${sections.length} sections, zero at ${zero.toFixed(2)} m, top ${(tall + zero).toFixed(1)} m`);
  }
  console.log(`${Object.keys(HOUSES).length} buildings, ${total} sections`);
}

// ---------------------------------------------------------------- on the map
const SELF = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/vistula-boulevards.mjs";
const NOTES = "Lawns, beds, lamps, benches, stairs and shelters stand where OpenStreetMap maps them in December 2026. The edge of the bank, the walls and the steps follow GUGiK's 1 m ground heights and aerial photo of 2025. The size of the slabs, the bands on the squares, the number of steps, the railings and the plants are simplified. Colors are estimated from openly licensed photos on Wikimedia Commons.";
const STRETCHES = {
  "vistula-boulevards-old-town": { from: 2, to: 812, building: "w330496963", name: `${NAMES}Old Town` },
  "vistula-boulevards-karski": { from: 812, to: 1690, building: "w330496963", name: `${NAMES}Jan Karski` },
  "vistula-boulevards-patton": { from: 1690, to: 2600, building: "w503100788", name: `${NAMES}General Patton` },
  "vistula-boulevards-grzymala-siedlecki": { from: 2600, to: 3394, building: "w538393345", name: `${NAMES}Bohdan Grzymała-Siedlecki` },
  "vistula-boulevards-flotylla": { from: 3394, to: 4134, building: "w1069063279", name: `${NAMES}Vistula Flotilla` },
};
const chosen = process.argv.slice(2), wanted = (n) => !chosen.length || chosen.includes(n);
if (wanted("buildings")) buildings();
for (const [id, o] of Object.entries(STRETCHES)) {
  if (!wanted(id)) continue;
  const mid = (o.from + o.to) / 2, at = degrees(spot(mid, crest(mid) - 0.3), 1e6), here = [(at[1] - LON) * KX, (at[0] - LAT) * KY], base = round(10 * smooth([here[0] * 2, here[1] * 2])) / 10 + hills.low;
  const { k } = stretch(o.from, o.to), s = loose(k, here, base);
  // From far away a stretch is only a post in the railing, because a light shape blocks the way and catches taps as one solid block.
  const post = bank(o.from, o.to); post.post(RAIL, mid, crest(mid) - 0.3, promenade(mid, crest(mid)), promenade(mid, crest(mid)) + 1.1, 0.1, 0.1, 4);
  const { corners, faces } = await lightShape(loose(post.k, here, base));
  const made = { id, name: o.name, building: o.building, by: "pablo-mano", at, source: SELF, license: "ODbL-1.0", near: true, partly: true, replaces: [], notes: NOTES, corners, faces }, scene = json("scene.json"), outlines = outlinesOf(scene);
  if (!outlines.has(o.building)) outlines.set(o.building, []);
  const bad = checkModel(made, `${id}.json`, { center: place.center, reach: scene.reach, outlines });
  if (bad.length) throw new Error(bad.join("\n"));
  const { full, small, faces: count, smallFaces } = await packNear(s, await sheetOf([]));
  writeFileSync(`${folder}near/${id}.bin`, full); writeFileSync(`${folder}near/${id}-small.bin`, small);
  saveModel(folder, made); writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, made, place.center)));
  const facts = json("facts.json"); facts[o.building] = { ...facts[o.building], name: facts[o.building]?.name ?? o.name };
  writeFileSync(`${folder}facts.json`, `{\n${Object.entries(facts).map(([a, b]) => `${JSON.stringify(a)}:${JSON.stringify(b)}`).join(",\n")}\n}\n`);
  // How much of the paving the ground would poke through.
  let through = 0, looked = 0; const where = {};
  for (let a = o.from + 4; a < o.to - 4; a += 3) for (let t = inner(a) + 1.5; t < crest(a) - 0.5; t += 2) { looked++; if (ground(spot(a, t)) > promenade(a, t) - 0.01) { through++; const w = `${floor(a / 50) * 50}`; where[w] = (where[w] ?? 0) + 1; } }
  if (process.env.SHOW) console.log(JSON.stringify(where));
  console.log(`${o.name}: ${s.kind.length} triangles drawn, ${count} kept, ${round(full.length / 1024)} KB, on a phone ${smallFaces} and ${round(small.length / 1024)} KB. Ground above the paving at ${through} of ${looked} spots`);
}
// The map's ground lies a little under the paving, and slopes away under it beside a wall, so people walk on floors of their own.
if (wanted("floors")) {
  const { deckColors, ...scene } = json("scene.json"), floors = [], NARROW = 3.4, NEXT = 4.6;
  const run = (a, b, t, y) => { const n = ceil((b - a) / 12); floors.push([NARROW, ...Array.from({ length: n + 1 }, (_, i) => { const s = a + ((b - a) * i) / n, [x, u] = spot(s, t(s)); return [round(x * 2), round(u * 2), round((y(s) - hills.low) * 20) / 10]; }).flat()]); };
  for (let from = 2; from < LONG - 2; from += 96) {
    const to = min(LONG - 2, from + 96), wide = max(...[from, (from + to) / 2, to].map((s) => crest(s) - inner(s))), n = max(1, ceil(wide / NEXT));
    for (let i = 0; i < n; i++) { const t = (s) => { const c = crest(s) - 2.5, a = min(c, inner(s) + 2.2); return n > 1 ? c + ((a - c) * i) / (n - 1) : (crest(s) + inner(s)) / 2; }; run(from, to, t, (s) => promenade(s, t(s))); }
  }
  for (const [a, b, low] of WALLS) if (b <= 1505) run(a, b, (s) => crest(s) + 2.6, () => low);
  writeFileSync(`${folder}scene.json`, JSON.stringify({ ...scene, ...(deckColors && { deckColors }), floors }));
  console.log(`${floors.length} floors to walk on, ${round(JSON.stringify(floors).length / 1024)} KB`);
}
// The trees that are mapped along the bank, as tall as the laser scan says, in place of the ones the map put there by chance.
if (wanted("trees")) {
  const file = `${folder}trees.bin`, b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), kept = [];
  for (let i = 0; i < list.length; i += 3) { const q = onBank([list[i] / 2, list[i + 1] / 2]); if (!q || q[0] < 0 || q[0] > LONG || q[1] < inner(q[0]) - 1 || q[1] > crest(q[0]) + 1) kept.push(list[i], list[i + 1], list[i + 2]); }
  const real = [], has = new Set(); for (let i = 0; i < kept.length; i += 3) has.add(`${floor(kept[i] / 6)},${floor(kept[i + 1] / 6)}`);
  for (let i = 0; i < D.trees.length; i += 1) { const [x, y, h] = D.trees[i], q = [x, y].map((v) => round(v * 2)); if (has.has(q.map((v) => floor(v / 6)).join())) continue; real.push(...q, round(h * 10)); }
  writeFileSync(file, Buffer.from(Int16Array.from([...real, ...kept]).buffer));
  console.log(`Trees: ${real.length / 3} along the bank, ${kept.length / 3} elsewhere, ${list.length / 3 - kept.length / 3} taken away`);
}
