// The grounds of the Las Vegas Nevada Temple: lawns, garden plaza and fountain, walks, flower beds, fence, drive and the parking lot.
// Where the lawns, walks, plaza, drive and rows of cars lie was read from the public-domain NAIP aerial photo, and the slope is the map's own.
// What the photo can't show is typical, not recorded: the fountain, flowers, benches, lamps, the fence's shape and which spaces are taken.
//   node site/scripts/art/las-vegas-temple-grounds.mjs OUT.glb
// With BY=your-github-username it also writes lights.json, for the garden after dark.
import { readFileSync, writeFileSync } from "node:fs";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import { glb, shape } from "./tools.mjs";

const [out] = process.argv.slice(2), { PI, cos, sin, hypot, abs, ceil, floor, max, min, atan2 } = Math;
if (!out) throw new Error("Say where to save it: node site/scripts/art/las-vegas-temple-grounds.mjs OUT.glb");
const PLACE = new URL("../../../places/us/sunrise-manor/", import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, PLACE), "utf8"));
const { hills } = json("scene.json"), { center } = json("place.json"), AT = [36.174609, -115.019989], wide = 111320 * cos((center[0] * PI) / 180);
const [EAST, NORTH] = [(AT[1] - center[1]) * wide, (AT[0] - center[0]) * 111320], up = groundOf(hills), zero = up(EAST, -NORTH);
/** The ground's height at a spot, in meters above the ground at the temple's middle. Spots are meters east and north of it. */
const ground = (x, y) => up(EAST + x, -(NORTH + y)) - zero;
// Everything flat lies just above the land, so nobody sinks into it.
const LIFT = 0.03, s = shape(), on = (x, y, h = 0) => [x, ground(x, y) + h + LIFT, -y], lamps = [];
const roll = (k) => { const v = sin(k * 12.9898) * 43758.5453; return v - floor(v); };

const LAWN = ["dull #6d8447", "dull #778e4e"], WALK = "stone #d8cfbf", CURB = "stone #c9c2b4", TAN = "dull #cbb491", SOIL = "dull #7c5b42", ROCK = "dull #b08e6c", ASPHALT = "dull #85817b", LINE = "paint #e9e9e4", WHITE = "stone #efeae0", TRIM = "stone #f6f2ea", WATER = "glass #4f97b3", FOAM = "lamp #eef6fa", LAMP = "lamp #ffe2a8", IRON = "metal #3a3d40", WOOD = "paint #7a5236", HEDGE = "dull #4c6b38", BUSH = "dull #66804a", BRONZE = "metal #8a6a3c";
const BLOOM = ["paint #d8404f", "paint #f0b429", "paint #f5f0ea", "paint #a55fc0", "paint #e8739a"];

// ---- Things that lie on the ground ----

const inside = ([x, y], r) => { let t = false; r.forEach(([ax, ay], i) => { const [bx, by] = r[(i + 1) % r.length]; if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) t = !t; }); return t; };
/** Points along a smooth line through some spots, about every `step` meters. */
function smooth(list, step = 1.5, closed = false) {
  const at = (i) => (closed ? list[(i + list.length) % list.length] : list[max(0, min(list.length - 1, i))]), points = [];
  for (let i = 0; i < list.length - (closed ? 0 : 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = max(1, ceil(hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) { const t = j / k; points.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  }
  if (!closed) points.push(list.at(-1));
  return points;
}
const sides = (p, i, closed) => { const n = p.length, a = closed ? p[(i - 1 + n) % n] : p[max(0, i - 1)], b = closed ? p[(i + 1) % n] : p[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
/** A flat band along a line, with a curb on each side when it has one. */
function band(m, points, width, h, { curb, closed = false, across = max(1, ceil(width / 2.5)) } = {}) {
  const edge = (i, v) => { const n = sides(points, i, closed); return [points[i][0] + n[0] * v, points[i][1] + n[1] * v]; }, count = points.length - (closed ? 0 : 1);
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % points.length;
    for (let k = 0; k < across; k++) { const [v, w] = [k, k + 1].map((q) => width * (0.5 - q / across)); s.quad(m, on(...edge(i, w), h), on(...edge(j, w), h), on(...edge(j, v), h), on(...edge(i, v), h)); }
    if (curb) for (const q of [-1, 1]) { const [v, w] = [q * width * 0.5 - 0.14, q * width * 0.5 + 0.14], z = h + 0.09; s.quad(curb, on(...edge(i, v), z), on(...edge(j, v), z), on(...edge(j, w), z), on(...edge(i, w), z)); for (const [e, f] of [[v, 1], [w, -1]]) { const a = [on(...edge(i, e), h - 0.1), on(...edge(j, e), h - 0.1), on(...edge(j, e), z), on(...edge(i, e), z)]; s.quad(curb, ...(f > 0 ? a : [...a].reverse())); } }
  }
}
/** A disc or a ring on the ground. */
function ring(m, x, y, from, to, h, parts = 40) { for (let i = 0; i < parts; i++) { const [a, b] = [i, i + 1].map((k) => (k / parts) * 2 * PI), p = (r, q) => on(x + r * cos(q), y + r * sin(q), h); if (from <= 0) s.tri(m, p(0, 0), p(to, a), p(to, b)); else s.quad(m, p(from, a), p(to, a), p(to, b), p(from, b)); } }
/** Fills an outline cell by cell. `m` may choose a material for each cell, or none. */
function fill(m, outline, h, cell = 1.25) {
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  for (let x = floor(min(...xs) / cell) * cell; x < max(...xs); x += cell) for (let y = floor(min(...ys) / cell) * cell; y < max(...ys); y += cell) {
    if (!inside([x + cell / 2, y + cell / 2], outline)) continue;
    const c = typeof m === "function" ? m(x + cell / 2, y + cell / 2) : m;
    if (c) s.quad(c, on(x, y, h), on(x + cell, y, h), on(x + cell, y + cell, h), on(x, y + cell, h));
  }
}

// ---- Things that stand on it ----

const pole = (m, x, y, r, low, high, parts = 8, top = r) => s.skin(m, [[r, low], [top, high]].map(([q, h]) => Array.from({ length: parts }, (_, i) => { const a = (i / parts) * 2 * PI, g = ground(x, y); return [x + q * cos(a), g + h, -(y + q * sin(a))]; })));
const block = (m, x, y, turn, long, deep, low, high) => { const c = cos(turn), d = sin(turn), g = ground(x, y); s.skin(m, [low, high].map((h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (c * i * long - d * j * deep) / 2, g + h, -(y + (d * i * long + c * j * deep) / 2)])), { base: low > 0.05 }); };
const mound = (m, x, y, r, high, parts = 7) => s.skin(m, [[1, -0.1], [1.05, high * 0.45], [0.72, high * 0.85], [0.2, high]].map(([q, h]) => Array.from({ length: parts }, (_, i) => { const a = (i / parts) * 2 * PI + x; return [x + r * q * cos(a), ground(x, y) + h, -(y + r * q * sin(a))]; })));
function lamp(x, y) { lamps.push([x, y, 3.4]); pole(IRON, x, y, 0.13, 0, 0.5, 8, 0.09); pole(IRON, x, y, 0.055, 0.4, 3.1, 6); const g = ground(x, y); s.skin(LAMP, [[0.08, 3.1], [0.2, 3.25], [0.23, 3.45], [0.14, 3.62], [0.03, 3.68]].map(([r, h]) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI; return [x + r * cos(a), g + h, -(y + r * sin(a))]; }))); }
function bench(x, y, turn) { const f = (u, v) => [x + u * cos(turn) - v * sin(turn), y + u * sin(turn) + v * cos(turn)]; for (const u of [-0.7, 0.7]) block(TRIM, ...f(u, 0), turn, 0.14, 0.5, 0, 0.42); for (const v of [-0.17, 0, 0.17]) block(WOOD, ...f(0, v), turn, 1.8, 0.14, 0.42, 0.48); for (const h of [0.62, 0.8]) block(WOOD, ...f(0, 0.27), turn, 1.8, 0.05, h, h + 0.13); }
/** Flowers in a bed: low mounds in bands of color. */
const flowers = (x, y, k, r = 0.34) => mound(BLOOM[k % BLOOM.length], x, y, r, 0.38 + 0.16 * roll(x * 3 + y), 6);
/** A tree clipped to a cone. */
const cone = (x, y, tall) => { pole("paint #7b5f48", x, y, 0.1, 0, 0.5, 6); const g = ground(x, y); s.skin(HEDGE, [[0.62, 0.35], [0.66, 0.7], [0.36, tall * 0.62], [0.04, tall]].map(([r, h]) => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * PI; return [x + r * cos(a), g + h, -(y + r * sin(a))]; }))); };
function palm(x, y, tall, luck) {
  const g = ground(x, y), disc = (r, h, dx = 0) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI; return [x + dx + r * cos(a), g + h, -(y + r * sin(a))]; }), lean = luck * 0.5;
  s.skin("paint #8a705a", [disc(0.34, 0), disc(0.25, tall * 0.4, lean * 0.4), disc(0.2, tall, lean)]); s.skin("paint #a08a5c", [disc(0.42, tall - 1.4, lean), disc(0.72, tall - 0.5, lean), disc(0.25, tall + 0.1, lean)]);
  for (let k = 0; k < 20; k++) { const a = k * 2.4 + luck * 6, lift = 1.0 - (k / 20) * 1.7, c = [cos(a), sin(a)], L = 1.95, p = (t, w, sag) => [x + lean + c[0] * t - c[1] * w, g + tall + t * lift * 0.8 - sag, -(y + c[1] * t + c[0] * w)]; for (const w of [0.55, -0.55]) { const t = [p(0.2, 0, 0), p(L * 0.6, w, 0.08), p(L, 0, 0.5)]; s.tri("paint #5d8440", ...t); s.tri("paint #5d8440", ...[...t].reverse()); } }
}

// ---- The plan, as the photo shows it ----

const DRIVE = smooth([[-60, -66], [-61.5, -52], [-66, -35], [-70.5, -15], [-72, 2], [-70, 20], [-64.5, 36], [-55, 51], [-44, 64], [-31, 78], [-16, 93], [2, 111], [20, 128], [32, 141]]);
const SOUTH = smooth([[-28.5, -20.5], [-23, -28], [-19.5, -37], [-14, -44], [-5, -47.3], [4, -47], [11, -43.5], [15.5, -36.5], [20, -30], [27, -26], [36, -24.5]]), NORTHWALK = smooth([[-30, 23], [-22, 30], [-15, 38], [-8, 45], [0, 48], [7, 45.5], [14, 37], [23, 28], [34, 18.5]]);
const PLAZA = [-37, 1.5], off = (p, list, d) => list.every((q) => hypot(p[0] - q[0], p[1] - q[1]) > d);
const west = [[-56.5, -59], [-57.6, -50], [-62, -34], [-66.4, -14.5], [-67.8, 2], [-66, 19], [-60.7, 34], [-52, 46], [-47, 40], [-41, 33], [-31, 26], [-29, 22], [-20.4, 21], [-20.4, -21], [-29.5, -21.5], [-25, -28.5], [-21.2, -37.5], [-15, -45.5], [-14, -59]];
const south = [[-14, -59], [-15, -45.5], [-5, -49], [4.5, -48.7], [12.2, -44.8], [17, -37], [21, -31.2], [27.5, -27.5], [37, -26], [41.5, -19], [44, -9], [44, -3.2], [64.6, -3.2], [64.6, -59]], north = [[43, 3.2], [64.6, 3.2], [64.6, 21], [44, 21], [37.5, 17], [41, 11]], verge = [[67.6, -59], [73, -59], [73, 21], [67.6, 21]];
/** Mown in stripes, and kept clear of beds and trees' feet. */
const mown = (x, y) => LAWN[floor((x + y) / 4.5) & 1];
const patios = [[49, 12.5, 6.2], [49, -13, 6]];
fill((x, y) => (hypot(x - PLAZA[0], y - PLAZA[1]) < 13 || (abs(y - PLAZA[1]) < 1.6 && x < PLAZA[0]) ? null : mown(x, y)), west, 0.09);
fill((x, y) => (patios.some(([a, b, r]) => hypot(x - a, y - b) < r - 0.7) || (y > -57.6 && y < -53.6 && abs(x - 2) < 15.5) ? null : mown(x, y)), south, 0.09);
fill((x, y) => (patios.some(([a, b, r]) => hypot(x - a, y - b) < r - 0.7) ? null : mown(x, y)), north, 0.09); fill((x, y) => (abs(y) < 2.8 ? null : mown(x, y)), verge, 0.09);
// Desert planting in tan gravel close to the walls and west of the drive.
for (const bed of [[[-20.4, 21], [-29, 22], [-22, 29], [-15.5, 36.5], [-9, 43], [0, 46.4], [7.5, 43], [14, 34.8], [20, 28.5], [17, 24], [12.6, 28], [0, 41], [-12.6, 28], [-17.2, 23.5]], [[-17.2, -23], [-12.6, -28], [0, -41], [12.6, -28], [17, -24], [24, -19], [35, -23.4], [27, -24.8], [19.2, -28.8], [14.4, -35.6], [10, -42.4], [3.8, -45.7], [-4.8, -46], [-13, -42.8], [-18.2, -36.3], [-21.7, -27.2], [-27, -20.5], [-20.4, -21]]]) fill(TAN, bed, 0.07);
const garden = smooth([[-100, -58], [-82, -59], [-65.5, -57], [-67, -47], [-71, -33], [-75.4, -15], [-77, 2], [-75, 21], [-69.4, 38], [-60.5, 53], [-52, 63], [-61, 74], [-78, 82], [-95, 70], [-101, 40], [-102, 0], [-101, -35]], 2, true);
fill(ROCK, garden, 0.05, 1.25); band("stone #b9a184", garden, 1.6, 0.1, { closed: true, across: 1 });

band(ASPHALT, DRIVE, 8, 0.12, { curb: CURB });
band(WALK, SOUTH, 2.3, 0.15, { curb: TRIM }); band(WALK, NORTHWALK, 2.5, 0.15, { curb: TRIM });
band(WALK, smooth([[40, 0], [57, 0], [75, 0]]), 5, 0.16, { curb: TRIM }); band(WALK, smooth([[66, -58], [66, -20], [66, 0], [66, 21]]), 2, 0.15, { curb: CURB });
band(WALK, smooth([[PLAZA[0] - 14, PLAZA[1]], [-60, 2], [-67.6, 2]]), 2.6, 0.14, { curb: TRIM }); band(WALK, smooth([[-24, 1], [-19, 1]]), 5, 0.14);
for (const [x, y] of patios) band(WALK, smooth([[x, y - Math.sign(y) * 5.6], [x, Math.sign(y) * 2.4]]), 2.4, 0.15);
// The seams of the slabs in the entrance walk.
for (let x = 42; x < 74; x += 2.5) band(CURB, [[x, -2.4], [x, 2.4]], 0.07, 0.175); band(CURB, smooth([[40, 0], [75, 0]]), 0.07, 0.175);

// ---- The garden plaza on the west, with its fountain ----

{
  const [x, y] = PLAZA, g = ground(x, y);
  ring(WALK, x, y, 5.2, 14, 0.15, 56); ring(CURB, x, y, 13.7, 14.1, 0.24, 56); for (const r of [7.9, 11]) ring("stone #bba98c", x, y, r, r + 0.35, 0.165, 56);
  for (let k = 0; k < 16; k++) { const a = ((k + 0.5) / 16) * 2 * PI, p = (r) => [x + r * cos(a), y + r * sin(a)]; band("stone #bba98c", [p(5.4), p(8), p(11), p(13.6)], 0.22, 0.166); }
  const round = (r, h, n = 36) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [x + r * cos(a), g + h, -(y + r * sin(a))]; });
  // Three basins of white stone, one above the other, and the water between them.
  s.skin(TRIM, [round(5.2, -0.3), round(5.2, 0.62), round(5.35, 0.66), round(5.35, 0.8), round(4.7, 0.8), round(4.7, 0.3)], { cap: false }); s.skin(WATER, [round(4.75, 0.5), round(4.7, 0.58)]);
  s.skin(TRIM, [round(0.9, 0.3), round(0.55, 0.7), round(0.42, 1.5), round(1.9, 1.95), round(2.1, 2.0), round(2.1, 2.14), round(1.85, 2.14), round(1.6, 2.02)], { cap: false }); s.skin(WATER, [round(1.7, 2.04), round(1.68, 2.09)]);
  s.skin(TRIM, [round(0.4, 2.0), round(0.24, 2.4), round(0.2, 2.95), round(0.85, 3.2), round(0.95, 3.22), round(0.95, 3.32), round(0.8, 3.32), round(0.7, 3.24)], { cap: false }); s.skin(WATER, [round(0.75, 3.26), round(0.72, 3.3)]);
  const jet = (a, r0, r1, low, high, end) => { const p = (t) => { const r = r0 + (r1 - r0) * t; return [x + r * cos(a), g + low + (high - low) * 4 * t * (1 - t) + (end - low) * t, -(y + r * sin(a))]; }; for (let i = 0; i < 7; i++) s.bar(FOAM, p(i / 7), p((i + 1) / 7), 0.07 - i * 0.004); };
  for (let k = 0; k < 12; k++) { jet((k / 12) * 2 * PI, 4.4, 2.4, 0.6, 1.9, 0.62); jet(((k + 0.5) / 12) * 2 * PI, 0.9, 1.75, 3.3, 3.4, 2.12); }
  s.skin(FOAM, [round(0.11, 3.2, 8), round(0.07, 4.3, 8), round(0.015, 5.0, 8)]);
  // Four beds around it, with gaps to walk through, and a bench beside each gap.
  for (let k = 0; k < 4; k++) for (let q = 0; q < 3; q++) for (let i = 0; i < 15; i++) { const a = (k * PI) / 2 + 0.24 + (i / 14) * (PI / 2 - 0.48), r = 9.0 + q * 0.62; if (!i && !q) for (let j = 0; j < 14; j++) { const [b, c] = [j, j + 1].map((v) => (k * PI) / 2 + 0.2 + (v / 14) * (PI / 2 - 0.4)), p = (R, z) => on(x + R * cos(z), y + R * sin(z), 0.2); s.quad(SOIL, p(8.6, b), p(10.7, b), p(10.7, c), p(8.6, c)); } flowers(x + r * cos(a), y + r * sin(a), k + q); }
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI; bench(x + 12.6 * cos(a), y + 12.6 * sin(a), a - PI / 2); if (k % 2) lamp(x + 13.1 * cos(a + 0.2), y + 13.1 * sin(a + 0.2)); }
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * 2 * PI + 0.13; if (abs(sin(a)) > 0.25) cone(x + 15.2 * cos(a), y + 15.2 * sin(a), 2.8); }
}

// ---- The entrance on the east ----

for (const [k, [x, y, r]] of patios.entries()) {
  ring(WALK, x, y, 0, r, 0.15, 32); ring(TRIM, x, y, r - 0.25, r + 0.1, 0.24, 32); ring(SOIL, x, y, 0, 1.75, 0.22, 20); ring(TRIM, x, y, 1.7, 2.0, 0.5, 20); pole(TRIM, x, y, 2.0, 0, 0.5, 20);
  for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.36 * Math.sqrt(i); const g = ground(x + q * cos(a), y + q * sin(a)); s.skin(BLOOM[(i % 3) + k], [[0.3, 0.5], [0.32, 0.72], [0.12, 0.92]].map(([w, h]) => Array.from({ length: 6 }, (_, j) => { const b = (j / 6) * 2 * PI; return [x + q * cos(a) + w * cos(b), g + h, -(y + q * sin(a) + w * sin(b))]; }))); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * PI + PI / 4; bench(x + (r - 1.1) * cos(a), y + (r - 1.1) * sin(a), a - PI / 2); } lamp(x + 2.6, y + 2.6);
}
for (let i = 0; i < 8; i++) for (const q of [-1, 1]) { const x = 43.5 + i * 3.9; if (abs(x - 49) < 1.8 || abs(x - 66) < 1.6) continue; if (i % 2) lamp(x, q * 3.4); else cone(x, q * 3.7, 2.5); for (let j = 0; j < 5; j++) flowers(x + 0.8 + j * 0.5, q * 3.5, i + (j % 2)); }
// Two white pillars where the walk meets the street, and low walls beside them.
for (const q of [-1, 1]) { block(TRIM, 73.6, q * 3.6, 0, 1.1, 1.1, -0.3, 2.5); block(WHITE, 73.6, q * 3.6, 0, 1.35, 1.35, 2.5, 2.75); mound(LAMP, 73.6, q * 3.6, 0.3, 0.02); const g = ground(73.6, q * 3.6); s.skin(LAMP, [[0.16, 2.75], [0.3, 2.95], [0.3, 3.2], [0.1, 3.42]].map(([r, h]) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI; return [73.6 + r * cos(a), g + h, -(q * 3.6 + r * sin(a))]; }))); block(WHITE, 73.6, q * 9, PI / 2, 9.6, 0.4, -0.3, 0.9); }

// ---- The name wall on the south, behind its flowers ----

for (let i = 0; i < 14; i++) { const x = -11 + i * 2, y = -56 - 0.028 * (x - 2) ** 2 * 0.25; block(TRIM, x, y, 0, 2.02, 0.55, -0.4, i > 3 && i < 10 ? 1.9 : 1.15); block(WHITE, x, y, 0, 2.05, 0.75, i > 3 && i < 10 ? 1.9 : 1.15, i > 3 && i < 10 ? 2.05 : 1.3); }
block(BRONZE, 2, -56.36, 0, 9.2, 0.08, 0.75, 1.5); for (const [w, h] of [[7.6, 1.27], [6.2, 1.02]]) block("gold #e2bd62", 2, -56.42, 0, w, 0.05, h, h + 0.09);
fill(SOIL, [[-13, -59], [17, -59], [17, -56.8], [-13, -56.8]], 0.12, 0.8); for (let i = 0; i < 46; i++) for (let j = 0; j < 3; j++) flowers(-12.4 + i * 0.63, -57.5 - j * 0.6, j === 2 ? 2 : floor(i / 6) + j);

// ---- Beds, palms and hedges around the walls, and along the walks ----

const along = (points, every, from = 0) => { const list = []; let left = from; for (let i = 0; i + 1 < points.length; i++) { const [a, b] = [points[i], points[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]); while (left < l) { list.push([a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l, sides(points, i)]); left += every; } left -= l; } return list; };
for (const [walk, side] of [[SOUTH, 1], [NORTHWALK, -1]]) {
  for (const [i, [x, y, n]] of along(walk, 0.62, 1).entries()) { flowers(x + n[0] * side * 1.75, y + n[1] * side * 1.75, floor(i / 9)); if (i % 2) flowers(x + n[0] * side * 2.35, y + n[1] * side * 2.35, floor(i / 9) + 2, 0.4); }
  for (const [i, [x, y, n]] of along(walk, 9, 4).entries()) { lamp(x - n[0] * side * 1.75, y - n[1] * side * 1.75); if (i % 2) bench(x - n[0] * side * 2.1 + 1.4, y - n[1] * side * 2.1, atan2(n[0], -n[1]) + (side > 0 ? 0 : PI)); }
}
for (const q of [-1, 1]) for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const t = i / 5, x = e * (3.2 + t * 8.4), y = q * (42.6 - t * 10.4); mound(i % 2 ? BUSH : HEDGE, x + e * 1.2, y + q * 0.6, 0.9 + 0.3 * roll(i + q), 1.1, 8); }
for (let y = -19; y <= 19; y += 1.15) if (abs(y - 1) > 9) { mound(HEDGE, -19.6, y, 0.72, 1.15, 7); if (floor(y) % 2) flowers(-20.9, y, floor(abs(y) / 5)); }
for (const [x, y] of [[-24, 9.5], [-24, -7.5], [-26.5, 12.5], [-26.5, -10.5], [40.5, 4.8], [40.5, -4.8], [43, 20], [43, -20.5], [58, 6.5], [58, -6.5], [71, 6.5], [71, -6.5], [-9, -51.5], [13, -51.5], [-14, -54], [18, -54], [-51, -8], [-51, 11], [22, -34], [-27, -36]]) palm(x, y, 7.6 + 4 * roll(x + y * 3), roll(x * 7 + y) * 2 - 1);
// Agaves and boulders in the gravel west of the drive.
for (let i = 0; i < 70; i++) { const x = -99 + 33 * roll(i * 3.1), y = -54 + 120 * roll(i * 5.7), d = DRIVE.reduce((m, p) => min(m, hypot(p[0] - x, p[1] - y)), 1e9); if (d < 6 || !inside([x, y], [[-100, -58], [-64, -58], [-76, 2], [-60, 53], [-60, 78], [-96, 70], [-101, 40]])) continue; if (i % 3) mound(i % 2 ? "paint #7d9a78" : "paint #8fa06a", x, y, 0.55 + 0.4 * roll(i), 0.8, 6); else mound("stone #a58d74", x, y, 0.5 + 0.5 * roll(i * 2), 0.5, 6); }

// ---- The white fence along the lawns ----

for (const line of [[[-56, -60.6], [73, -60.6]], [[74.6, -59.5], [74.6, -14.5]], [[74.6, 14.5], [74.6, 21.5]], smooth([[-56, -60.6], [-56.9, -50], [-61.3, -34], [-65.6, -14.5], [-67, -1.5]], 2.4)]) {
  const points = line.length === 2 ? smooth(line, 2.4) : line;
  for (let i = 0; i + 1 < points.length; i++) { const [a, b] = [points[i], points[i + 1]]; for (const h of [0.35, 1.25]) s.bar(TRIM, on(...a, h), on(...b, h), 0.06, 0.08); for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; s.bar(TRIM, on(x, y, 0.1), on(x, y, 1.42), 0.035); } if (i % 3 === 0) { block(WHITE, ...a, 0, 0.46, 0.46, -0.3, 1.62); block(TRIM, ...a, 0, 0.62, 0.62, 1.62, 1.74); } }
}

// ---- The parking lot on the north ----

const LOT = [[-91, 109], [-54, 67], [-47, 73], [-33, 82], [-25, 80], [38, 27], [69, 26], [71, 30], [71, 147], [-60, 147]];
fill((x, y) => (DRIVE.some((p) => hypot(p[0] - x, p[1] - y) < 4.2) ? null : ASPHALT), LOT, 0.1, 1.25);
band(CURB, LOT.concat([LOT[0]]).flatMap((a, i, l) => { const b = l[i + 1]; if (!b) return [a]; const k = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 2.5); return Array.from({ length: k }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); }), 1.7, 0.16, { across: 1 });
const PAINT = ["#e9e9e6", "#dcdcd8", "#c4c8cb", "#8d9297", "#3b3e43", "#23262b", "#8f2226", "#1f3f74", "#b9ad95", "#5d6b58"];
function car(x, y, turn, k) {
  const c = cos(turn), d = sin(turn), g = ground(x, y) + 0.1, big = roll(k * 1.7) > 0.62, L = 2.25 + 0.2 * roll(k), W = 0.9, body = `paint ${PAINT[floor(roll(k * 3.3) ** 1.3 * PAINT.length)]}`, at = (u, v, h) => [x + c * u - d * v, g + h, -(y + d * u + c * v)], loop = (u0, u1, w, h) => [at(u0, -w, h), at(u1, -w, h), at(u1, w, h), at(u0, w, h)];
  s.skin(body, [loop(-L, L, W, 0.3), loop(-L, L, W, 0.72), loop(-L * 0.97, L * 0.95, W * 0.95, big ? 1.05 : 0.95)]);
  s.skin("glass #2e3a44", [loop(big ? -L * 0.92 : -L * 0.7, L * 0.42, W * 0.9, big ? 1.05 : 0.95), loop(big ? -L * 0.86 : -L * 0.42, L * 0.16, W * 0.76, big ? 1.62 : 1.38)], { cap: false }); s.quad(body, ...loop(big ? -L * 0.86 : -L * 0.42, L * 0.16, W * 0.76, big ? 1.63 : 1.39));
  for (const u of [-L * 0.62, L * 0.62]) for (const v of [-W, W]) { const w = (h, r) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI; return at(u + r * cos(a), v + Math.sign(v) * h, 0.32 + r * sin(a)); }), o = w(0.03, 0.33); for (let i = 1; i < 7; i++) if (v < 0) s.tri("paint #1b1c1e", o[0], o[i], o[i + 1]); else s.tri("paint #1b1c1e", o[0], o[i + 1], o[i]); }
}
let count = 0;
/** A planted strip with spaces on one or both sides, as the photo shows them. */
function row(a, b, which = [-1, 1], strip = 2.2) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1], u[0]], p = (t, v) => [a[0] + u[0] * t + n[0] * v, a[1] + u[1] * t + n[1] * v], turn = atan2(n[1], n[0]);
  if (strip) { band(ROCK, smooth([a, b], 2.5), strip, 0.2, { curb: CURB, across: 1 }); for (let t = 1.5; t < l - 1; t += 2.6) mound(roll(t + a[0]) > 0.5 ? BUSH : "paint #7d8f55", ...p(t, 0.3 * sin(t)), 0.5 + 0.3 * roll(t * 3 + a[1]), 0.75, 6); }
  for (const q of which) for (let t = 0; t + 2.7 <= l + 0.1; t += 2.7) {
    const from = strip / 2 + 0.2; band(LINE, [p(t, q * from), p(t, q * (from + 2.6)), p(t, q * (from + 5.2))], 0.11, 0.125, { across: 1 });
    if (roll(count * 2.3 + a[0]) < 0.76) car(...p(t + 1.35, q * (from + 2.7)), turn + (roll(count * 5.1) > 0.3 ? 0 : PI), count); count++;
  }
}
for (const [a, b, which, strip] of [[[-21, 76], [-2, 59], [1, -1]], [[-11, 90], [34, 45]], [[2, 97.5], [43, 58]], [[9, 109], [45, 74]], [[17, 118], [38, 98]], [[27, 127], [40, 114]], [[-78, 100], [-53, 73], [1], 0], [[-62, 104], [-41, 82]], [[-64, 122], [-30, 88]], [[-47, 129], [-15, 98]], [[-28, 138], [-2, 112]], [[-8, 144], [8, 128]], [[62, 142], [62, 46], [1, -1], 0.6]]) row(a, b, which, strip);
for (const [x, y] of [[12, 74], [30, 84], [-20, 106], [-50, 104], [-8, 128], [30, 122], [53, 60], [53, 100], [53, 136], [-52, 130]]) { pole(IRON, x, y, 0.16, 0, 8, 8, 0.09); for (const q of [-1, 1]) { block(IRON, x + q * 0.7, y, 0, 1.4, 0.1, 7.9, 8); block(LAMP, x + q * 1.35, y, 0, 0.8, 0.36, 7.78, 7.9); lamps.push([x + q * 1.35, y, 7.8]); } }

if (process.env.BY) {
  const n = (v, k = 1e6) => Math.round(v * k) / k, spot = ([x, y]) => [n(AT[0] + y / 111320), n(AT[1] + x / wide)], ring2 = (x, y, r, k = 20) => Array.from({ length: k }, (_, i) => spot([x + r * cos((i / k) * 2 * PI), y + r * sin((i / k) * 2 * PI)]));
  // Low walls of light, a step high, whose glow spreads over the lawns and walks around them.
  const foot = [[-17.2, -22.6], [-12.6, -27], [0, -41], [12.6, -27], [24, -16], [30, -12], [38.5, -11], [38.5, 12], [30, 13], [24, 18], [12.6, 27.5], [0, 41], [-12.6, 27.5], [-17.2, 23]].map(spot), glow = (outline, color, strength) => ({ outline, top: 0.8, color, strength });
  writeFileSync(new URL("lights.json", PLACE), JSON.stringify({ by: process.env.BY, sources: ["https://commons.wikimedia.org/wiki/Category:Las_Vegas_Nevada_Temple"], notes: "The temple is floodlit at night. Where the garden's lamps stand and how its fountain plays is typical, not recorded.",
    washes: [glow(foot, "#ffe0ae", 0.62), glow(ring2(...PLAZA, 5.4), "#9fd8ff", 0.42), ...patios.map(([x, y]) => glow(ring2(x, y, 2), "#ffd49a", 0.28)), glow(ring2(2, -56.6, 3, 12), "#ffe2b8", 0.4)],
    bulbs: [{ at: lamps.map(([x, y, h]) => [...spot([x, y]), n(h, 10)]), colors: ["#ffd792"], size: 7 }],
    jets: [...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI; return { at: spot([PLAZA[0] + 3.4 * cos(a), PLAZA[1] + 3.4 * sin(a)]), high: 2.6 }; }), { at: spot(PLAZA), high: 6.5 }] }));
}
writeFileSync(out, glb(s));
let many = 0; for (const p of s.sets.values()) many += p.length / 9;
console.log(`${out}: ${many.toLocaleString("en")} triangles, ${count} spaces.`);
