// The landmarks of Parque das Nações in Lisbon: Gare do Oriente, MEO Arena, Torre Vasco da Gama with its hotel, the Oceanário, the canopy of the Pavilhão de Portugal, and the towers São Gabriel and São Rafael.
//   node site/scripts/art/parque-das-nacoes.mjs
// It draws them all and puts them on the map in examples/parque-das-nacoes/map. Where each shape comes from, and what is estimated, is in SOURCES.md there.
// Everything is in meters, as [east, north, up] from a model's own spot. Heights count from the street.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { gon, kit, rect, roll } from "./temple-kit.mjs";

const FOLDER = "examples/parque-das-nacoes/map", SOURCE = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/parque-das-nacoes.mjs", outlines = JSON.parse(readFileSync(new URL("./parque-das-nacoes.json", import.meta.url), "utf8"));
const { PI, abs, cos, floor, hypot, max, min, round, sin, sqrt } = Math, TAU = 2 * PI, mix = (a, b, t) => a + (b - a) * t;
const WHITE = "metal #e9ebe9", CONCRETE = "concrete #cfcbc2", GLASS = "glass #4d6878", PALE = "paint #c3dedb";

/** An outline's corners, counterclockwise from above. */
const turned = (ring) => (ring.reduce((t, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return t + x * b - a * y; }, 0) > 0 ? ring : [...ring].reverse());
/** A flat sheet of any outline, `thick` meters deep under `z`, which may be a function of the spot. */
function sheet(k, m, outline, z, thick, side = m) {
  const ring = turned(outline), up = typeof z === "function" ? z : () => z;
  for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), [])) {
    const p = (i, low = 0) => [...ring[i], up(...ring[i]) - low];
    k.tri(m, p(a), p(b), p(c)); k.tri(side, p(c, thick), p(b, thick), p(a, thick));
  }
  ring.forEach(([x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; k.quad(side, [x, y, up(x, y) - thick], [a, b, up(a, b) - thick], [a, b, up(a, b)], [x, y, up(x, y)]); });
}

/** Gare do Oriente: 4 by 15 steel trees of 17 m over the platforms, the bus canopies west of them and the glass fan over the east door. */
function station(k) {
  const corners = [[-49.8, -122.3], [19.4, -125.5], [36.9, 126.9], [-32.3, 131.5]], spot = (u, v) => [0, 1].map((i) => mix(mix(corners[0][i], corners[1][i], u), mix(corners[3][i], corners[2][i], u), v));
  const PLATFORM = 9.2, LOW = 28, EDGE = 30.8, HIGH = 32.3, [W, L] = [4, 15];
  for (let i = 0; i < W; i++) for (let j = 0; j < L; j++) {
    const at = (a, b, z) => [...spot((i + a) / W, (j + b) / L), z], c = at(0.5, 0.5, LOW), rim = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]].map(([a, b]) => at(a, b, a % 1 || b % 1 ? EDGE : HIGH));
    rim.forEach((p, n) => {
      const q = rim[(n + 1) % 8]; k.tri(PALE, c, p, q);
      const lift = ([x, y, z]) => [x, y, z + 0.12]; k.bar(WHITE, lift(c), lift(p), n % 2 ? 0.22 : 0.4); k.bar(WHITE, lift(p), lift(q), 0.3);
      // A branch from the column to the middle of each rib.
      const from = [mix(c[0], p[0], 0.05), mix(c[1], p[1], 0.05), 17.5]; k.bar(WHITE, from, [mix(c[0], p[0], 0.62), mix(c[1], p[1], 0.62), mix(LOW, p[2], 0.62) - 0.1], 0.26);
      for (const t of [0.33, 0.66]) { const a = [0, 1, 2].map((x) => mix(c[x], p[x], t)), b = [0, 1, 2].map((x) => mix(c[x], q[x], t)); a[2] += 0.1; b[2] += 0.1; k.bar(WHITE, a, b, 0.1); }
    });
    k.lathe(WHITE, c[0], c[1], [[0.75, PLATFORM], [0.5, 13], [0.5, 17.5], [0.3, LOW]], 8, { cap: false });
  }
  // The hall under the tracks.
  const hall = [[-46, -56], [25, -60], [33, 60], [-38, 64]];
  k.prism(CONCRETE, hall, -1, 7.2);
  for (const [a, b] of [[hall[1], hall[2]], [hall[3], hall[0]]]) { const w = k.wall(CONCRETE, a, b, -1, 7.2); for (let u = 6; u < w.long - 5; u += 9) w.block(GLASS, u - 3.3, u + 3.3, 0.2, 5.6, 0.12); }
  // The canopy over the bus stops: a spine and a leaf over each row.
  sheet(k, PALE, outlines.buses, 8.5, 0.3, WHITE);
  const spines = [-60, -82, -105, -128, -151, -173, -195, -217];
  for (const x of spines) for (const y of [-34, -22, 0, 22, 44]) if (within([x, y], outlines.buses)) k.lathe(WHITE, x, y, [[0.35, -0.5], [0.22, 8.3]], 8, { cap: false });
  // The fan over the east door, highest beside the tracks and lower toward its tip.
  const fan = (u, v) => { const x = mix(33, 78, u), wide = 15.2 * sqrt(max(0, 1 - u * u)), a = v * PI; return [x, -1.3 - u * 0.4 + wide * cos(a), mix(5.2, 6, u) + (mix(9.5, 1.2, u)) * sin(a)]; }, N = 9, M = 14;
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const [a, b, c, d] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => fan(min(0.995, u / N), v / M)); k.quad(PALE, a, b, c, d); k.bar(WHITE, a, d, 0.22); if (j) k.bar(WHITE, a, b, 0.22); }
  for (const [u, v] of [[0, 0], [0, 1], [0.45, 0], [0.45, 1]]) { const p = fan(u, v); k.bar(WHITE, [p[0], p[1], -0.5], p, 0.5); }
}
const within = ([x, y], r) => { let t = false; r.forEach(([ax, ay], i) => { const [bx, by] = r[(i + 1) % r.length]; if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) t = !t; }); return t; };

/** MEO Arena: a shell of zinc on an egg-shaped plan over a white wall set back from its rim. */
function arena(k) {
  const ring = turned(outlines.arena), c = [-6, -3.4], to = (s) => ring.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]), ZINC = "metal #b3b8bf", SEAM = "metal #989ea6", RIM = 7.5;
  // How high the roof is over the street, from its edge (1) to its middle (0), in the laser scan.
  const CURVE = [[0, 32.9], [0.1, 32.8], [0.25, 32], [0.38, 31], [0.51, 29.2], [0.57, 28], [0.64, 26.6], [0.705, 25.1], [0.77, 23.5], [0.836, 21.5], [0.9, 19.3], [0.967, 17], [0.985, 14.5], [1, 9]];
  const up = (s) => { const i = max(1, CURVE.findIndex(([t]) => t >= min(1, s))), [[a, h], [b, g]] = [CURVE[i - 1], CURVE[i]]; return mix(h, g, max(0, min(1, (s - a) / (b - a)))); }, steps = [1, 0.985, 0.967, 0.94, 0.9, 0.84, 0.76, 0.67, 0.56, 0.44, 0.3, 0.15];
  k.skin(ZINC, [[to(0.93), RIM - 0.9], [to(0.985), RIM - 0.6], ...steps.map((s) => [to(s), up(s)])]);
  for (const s of [0.9, 0.76, 0.56]) k.skin(SEAM, [[to(s + 0.004), up(s) + 0.02], [to(s), up(s) + 0.16], [to(s - 0.008), up(s - 0.008) + 0.02]], { cap: false });
  for (let i = 0; i < ring.length; i += 4) for (let j = 1; j + 1 < 8; j++) { const [a, b] = [steps[j], steps[j + 1]], p = (s) => [...to(s)[i], up(s) + 0.03]; k.bar(SEAM, p(a), p(b), 0.16, 0.1); }
  k.skin("stone #e8e4db", [[to(0.95), -1], [to(0.93), 2.6]], { cap: false }); k.skin(GLASS, [[to(0.925), 2.6], [to(0.925), RIM - 0.9]], { cap: false });
  // The skylights along the top, each rounded.
  for (let i = 0; i < 8; i++) {
    const x0 = -33.5 + i * 9.9, half = 15.6 + 1.9 * sin(((i + 0.5) / 8) * PI), A = 8;
    for (let j = 0; j < A; j++) { const line = (t, y) => { const x = x0 + 9.5 * t, s = Math.hypot((x - c[0]) / 84, (y - c[1]) / 61); return [x, y, up(min(0.98, s)) + 0.35 + 1.5 * sin(t * PI)]; }; for (let q = 0; q < 6; q++) { const [y0, y1] = [mix(-half - 1.5, half - 1.5, q / 6), mix(-half - 1.5, half - 1.5, (q + 1) / 6)]; k.quad("metal #a3a9b0", line(j / A, y0), line((j + 1) / A, y0), line((j + 1) / A, y1), line(j / A, y1)); } }
  }
}

/** Torre Vasco da Gama: two concrete shafts, the steel sail on the side of the land, the round platform and the mast. The hotel stands on its river side. */
function tower(k) {
  const STEEL = "metal #e4e7e8", SHAFT = "concrete #d5d3cd", cy = -6.1;
  for (const y of [-9.2, -3]) { k.prism(SHAFT, rect(13.3, y, 5.2, 3, 0), -2, 126); }
  for (let z = 8; z < 110; z += 8.5) k.box(SHAFT, 13.3, cy, 4.4, 4, z, z + 1.1);
  // The sail: OpenStreetMap gives how far it stands out at seven heights.
  const line = [[9, -4], [-4, 9], [-14.6, 24], [-19.2, 40], [-20.4, 58], [-18.8, 75], [-14.6, 91], [-7.8, 108], [4.1, 125]], x = (z) => { const i = max(0, line.findIndex(([, h]) => h >= z) - 1), [[a, h0], [b, h1]] = [line[i], line[i + 1]]; return mix(a, b, (z - h0) / (h1 - h0)); };
  const levels = Array.from({ length: 30 }, (_, i) => -1 + i * 4.3), half = (z) => 5.9 - 2.4 * max(0, (z - 60) / 65);
  for (const q of [-1, 1]) levels.slice(0, -1).forEach((z, i) => {
    const n = levels[i + 1], p = [x(z), cy + q * half(z), z], r = [x(n), cy + q * half(n), n]; k.bar(STEEL, p, r, 0.75);
    if (i % 2 === 0) { k.bar(STEEL, p, [11, cy + q * 3, z + 0.5], 0.32); k.bar(STEEL, p, [11, cy + q * 3, z + 8.6], 0.26); }
  });
  levels.forEach((z, i) => { const h = half(z); k.bar(STEEL, [x(z), cy - h, z], [x(z), cy + h, z], 0.36); if (levels[i + 1]) { const n = levels[i + 1], g = half(n); k.bar(STEEL, [x(z), cy - h, z], [x(n), cy + g, n], 0.2); k.bar(STEEL, [x(z), cy + h, z], [x(n), cy - g, n], 0.2); } });
  // The platform, its glass and its roof.
  k.lathe(STEEL, 13.1, -5.8, [[3.4, 103], [8, 109], [11, 110.5], [11, 111.4]], 40, { cap: false }); k.lathe("glass #3f5664", 13.1, -5.8, [[10.5, 111.4], [10.9, 114.6]], 40, { cap: false }); k.lathe(STEEL, 13.1, -5.8, [[11.1, 114.6], [11.1, 115.3], [8.6, 116.4]], 40); k.lathe("glass #3f5664", 13.1, -5.8, [[8.3, 116.2], [8.3, 119]], 32, { cap: false }); k.lathe(STEEL, 13.1, -5.8, [[8.8, 119], [8.6, 119.8], [4, 122.6]], 32);
  k.lathe(STEEL, 13.3, cy, [[1.1, 125], [0.8, 133], [0.35, 138], [0.12, 145]], 10);
  // The hotel: a hull of white floors with glass between them, and the two curved walls that rise over its roof.
  const hull = turned(outlines.hotel), F = 20, TOP = 71.6, step = TOP / F, wall = k.inset(hull, 0.35);
  k.prism("glass #587586", wall, -2, TOP, { cap: false }); for (let i = 1; i <= F; i++) k.prism("paint #eef0ef", hull, i * step - 1.15, i * step - 0.05, { base: true }); sheet(k, "concrete #b9b8b3", hull, TOP + 0.05, 0.2);
  const rim = hull.map((p, i) => [p, hull[(i + 1) % hull.length]]).filter(([a, b]) => abs((a[1] + b[1]) / 2 + 7) > 4); for (const [a, b] of rim) { const z = (p) => TOP + 1 + 2.6 * max(0, (p[0] - 17) / 35); for (const o of [0, 1]) { const [s, e] = o ? [b, a] : [a, b]; k.quad("paint #eef0ef", [...s, TOP], [...e, TOP], [...e, z(e)], [...s, z(s)]); } }
  // The low bow over the river, the foyer, and the piles.
  const bow = turned(outlines.bow); k.prism("glass #587586", k.inset(bow, 0.6), 1, 11, { base: true }); sheet(k, "paint #e7e9e8", bow, 12, 0.7); k.prism("concrete #c4c2bb", bow, -0.2, 1); sheet(k, PALE, outlines.foyer, 6, 0.4, STEEL);
  for (const [px, py] of [[24, -16], [24, 3], [36, -18], [36, 4], [48, -14], [48, 0], [60, -8], [56, -16], [56, 1]]) k.lathe(CONCRETE, px, py, [[0.8, -9], [0.8, 0]], 10);
}

/** The canopy of the Pavilhão de Portugal: 20 cm of concrete that hangs on steel ropes between two walls of stone. */
function canopy(k) {
  const STONE = "ashlar #e2dccf", THIN = "concrete #dad7cf", [a, b, c, d] = (() => { const r = turned(outlines.pala), s = [...r].sort((p, q) => p[1] - q[1]), low = s.slice(0, 2).sort((p, q) => p[0] - q[0]), high = s.slice(-2).sort((p, q) => p[0] - q[0]); return [low[0], low[1], high[1], high[0]]; })();
  const N = 24, W = 6, at = (u, t) => [mix(mix(a[0], b[0], u), mix(d[0], c[0], u), t), mix(mix(a[1], b[1], u), mix(d[1], c[1], u), t), 9.9 + 2.4 * (2 * t - 1) ** 2], low = ([x, y, z]) => [x, y, z - 0.2];
  for (let i = 0; i < W; i++) for (let j = 0; j < N; j++) { const q = [at(i / W, j / N), at((i + 1) / W, j / N), at((i + 1) / W, (j + 1) / N), at(i / W, (j + 1) / N)]; k.quad(THIN, ...q); k.quad(THIN, ...q.map(low).reverse()); }
  for (let j = 0; j < N; j++) for (const u of [0, 1]) { const [p, q] = u ? [at(1, j / N), at(1, (j + 1) / N)] : [at(0, (j + 1) / N), at(0, j / N)]; k.quad(THIN, low(p), low(q), q, p); }
  // Nine walls at each end carry it, under a deep slab.
  const end = (p, q, out, deep) => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / long, (q[1] - p[1]) / long], n = [-t[1] * out, t[0] * out], s = (u, v) => [p[0] + t[0] * u + n[0] * v, p[1] + t[1] * u + n[1] * v];
    const box = (u0, u1, v0, v1, z0, z1) => k.prism(STONE, turned([s(u0, v0), s(u1, v0), s(u1, v1), s(u0, v1)]), z0, z1, { base: z0 > 0 });
    for (let i = 0; i < 9; i++) { const u = mix(0.7, long - 0.7, i / 8); box(u - 0.7, u + 0.7, 0.4, deep, -1, 12.8); } box(0, long, 0.4, deep, 12.8, 14.8);
  };
  end(a, b, -1, 11); end(d, c, 1, 3.6);
}

/** Oceanário de Lisboa: four blocks of rough stone over the water, one for each ocean, each under a fan of glass that hangs from white masts around a round middle. */
function aquarium(k) {
  const STONE = "ashlar #aaa69b", DARK = "concrete #77756e", ORANGE = "paint #cf8f45", PANE = "paint #cfdcdc", [cx, cy] = [-1.5, 2.1], HALF = 38, IN = 8, WATER = -0.3;
  k.prism(DARK, rect(cx, cy, 68, 68), WATER - 3, 1.2); k.prism(STONE, gon(cx, cy, 17, 24), 1.2, 19);
  // The round glass roof in the middle.
  const dome = [[16.5, 19], [15, 20.6], [10, 22.6], [5, 23.5], [0.01, 23.8]]; k.lathe(PANE, cx, cy, dome, 32, { cap: false });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; for (let j = 0; j + 1 < dome.length; j++) { const p = ([r, z]) => [cx + r * cos(a), cy + r * sin(a), z + 0.08]; k.bar(WHITE, p(dome[j]), p(dome[j + 1]), 0.2); } }
  for (const [qx, qy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const at = (x, y, z) => [cx + qx * x, cy + qy * y, z], face = (ring) => turned(ring.map(([x, y]) => at(x, y, 0).slice(0, 2)));
    // The block: its corners cut, wider over a narrow foot, with a dark band under the roof.
    const foot = face([[10, 10], [30, 10], [33, 13], [33, 27], [27, 33], [13, 33], [10, 30]]), body = face([[9, 9], [31, 9], [35, 13], [35, 28], [28, 35], [13, 35], [9, 31]]);
    k.prism(DARK, foot, 1.2, 4); k.prism(STONE, body, 4, 15.2, { base: true }); k.prism("glass #4a5a62", k.inset(body, 0.7), 15.2, 18, { cap: false });
    // The fan: rays from the middle of the building out to the square rim.
    const up = (x, y) => 21 - 3.4 * ((x + y - 2 * IN) / (2 * (HALF - IN))) ** 1.2, edge = (t) => (t < 0.5 ? [HALF, mix(IN, HALF, t * 2)] : [mix(HALF, IN, t * 2 - 1), HALF]), N = 12, R = 6, from = (t) => { const a = t * (PI / 2); return [max(IN, 17 * cos(a)), max(IN, 17 * sin(a))]; };
    const spot = (i, j) => { const [a, b] = [from(i / N), edge(i / N)], [x, y] = [mix(a[0], b[0], j / R), mix(a[1], b[1], j / R)]; return at(x, y, up(x, y)); };
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const q = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i + 1, j)]; k.quad(PANE, ...(qx * qy > 0 ? q : q.reverse())); }
    const lift = ([x, y, z]) => [x, y, z + 0.1];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) { if (j < R) k.bar(WHITE, lift(spot(i, j)), lift(spot(i, j + 1)), 0.24); if (i < N) k.bar(WHITE, lift(spot(i, j)), lift(spot(i + 1, j)), j === R ? 0.5 : 0.18, j === R ? 0.7 : 0.18); }
    // Four masts for each fan, with ropes to its rim.
    for (const [x, y, t] of [[21, 7, 0.1], [19, 12, 0.35], [12, 19, 0.65], [7, 21, 0.9]]) { k.lathe(WHITE, ...at(x, y, 0).slice(0, 2), [[0.32, 15], [0.3, 30], [0.08, 34]], 8); for (const d of [-0.1, 0.1]) { const [a, b] = edge(t + d); k.bar(WHITE, at(x, y, 31.5), at(a * 0.97, b * 0.97, up(a, b) + 0.1), 0.09); } }
  }
  // Stairs and lifts between the blocks.
  for (const [x, y, w, d] of [[30, 0, 10, 9], [-30, 0, 10, 9], [0, 30, 9, 10], [0, -30, 9, 10]]) { k.box(ORANGE, cx + x * 0.93, cy + y * 0.93, w * 0.5, d * 0.5, 1.2, 15); for (let z = 1.4; z < 15; z += 3.3) { k.box(WHITE, cx + x, cy + y, w, d, z, z + 0.25); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar(WHITE, [cx + x + (i * w) / 2, cy + y + (j * d) / 2, z], [cx + x + (i * w) / 2, cy + y + (j * d) / 2, z + 3.3], 0.16); } }
}

/** One of the two towers built like ships: white floors, a stepped prow in the west and a curved horn over the east. */
function ship(k) {
  const hull = turned(outlines.gabriel), low = min(...hull.map((p) => p[0])), L = max(...hull.map((p) => p[0])) - low, cy = hull.reduce((t, p) => t + p[1], 0) / hull.length, SKIN = "paint #f0efea", DARK = "glass #4c7478", F = 24, step = 81 / F;
  const cut = (ring, x0) => { const out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = p[0] >= x0, b = q[0] >= x0; if (a) out.push(p); if (a !== b) { const t = (x0 - p[0]) / (q[0] - p[0]); out.push([x0, mix(p[1], q[1], t)]); } }); return out; };
  // The upper floors step back behind the prow.
  for (let i = 0; i < F; i++) { const back = [0, 5, 12][max(0, i - 21)], r = back ? cut(hull, low + back) : hull; k.prism(DARK, k.inset(r, 0.5), i ? i * step : -1, (i + 1) * step, { cap: false }); k.prism(SKIN, r, (i + 1) * step - 1.25, (i + 1) * step, { base: true }); }
  // The horn on the east end, in the laser scan: [height, its west edge, its east edge, half its width].
  const H = 20, horn = [[81, 55, 64.4, 9], [86, 54.6, 62.4, 6.4], [92, 53.4, 59.8, 4.2], [98, 52, 56.4, 2.6], [104, 50.8, 53.2, 1.3], [110, 49.7, 50, 0.1]];
  k.skin(SKIN, horn.map(([z, w, e, wide]) => [Array.from({ length: H }, (_, i) => { const t = (i / H) * TAU; return [low + (w + e) / 2 + ((e - w) / 2) * cos(t), cy + wide * sin(t)]; }), z]));
  k.box("concrete #c9c6be", low + L * 0.45, cy, L * 0.4, 6, 81, 82.4);
}

/** Vodafone Portugal's head office. Spots in it are [u, v]: meters east and north from its south-west corner, along its own walls. Heights are above the sea, as in the laser scan. */
function vodafone(k) {
  const n = hypot(11, 174), V = [11 / n, 174 / n], U = [V[1], -V[0]], FOOT = -2, at = (u, v) => [0, 1].map((i) => (u - 100) * U[i] + (v - 44) * V[i]), up = (z) => z + 1.1;
  const box = (m, u0, u1, v0, v1, z0, z1, o = {}) => k.prism(m, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], up(z0), up(z1), { base: true, ...o });
  // Few colors, because the light version from far away keeps only about 16.
  const PALE = "concrete #d3d0c7", WALL = "concrete #d6cfbf", RIM = "paint #e3e4df", ROOF = "concrete #b5aa98", DARK = "glass #4c5f66", GREEN = "glass #4c7478", FRAME = "metal #a9afb1", SILVER = ["metal #c3c8ca", "metal #a9afb1", "metal #d3d7d8", "metal #a9afb1"], RED = "paint #d5141b", STEP = 4.05;
  const strip = (w, m, z0, z1) => k.quad(m, w.p(0, z0), w.p(w.long, z0), w.p(w.long, z1), w.p(0, z1));
  let seed = 1; const chance = () => roll(seed++);
  // A wall with a strip of windows on each floor, and three rows of aluminum shingles over it, each tilted its own way.
  const shingled = (a, b, low, floors) => {
    const w = k.wall(DARK, at(...a), at(...b), up(low), up(low + floors * STEP)), many = round(w.long / 1.8), wide = w.long / many;
    for (let f = 0; f < floors; f++) {
      const z = up(low + f * STEP); strip(w, DARK, z, z + 1.35); strip(w, SILVER[1], z + 1.35, z + STEP); w.block(FRAME, 0, w.long, z, z + 0.12, 0.12);
      for (let i = 0; i <= many; i++) w.block(FRAME, max(0, i * wide - 0.05), min(w.long, i * wide + 0.05), z, z + 1.4, 0.08);
      // Behind some windows a blind is down.
      for (let i = 0; i < many; i++) if (chance() < 0.3) w.block("paint #a9afb1", i * wide + 0.1, (i + 1) * wide - 0.1, z + 0.5, z + 1.4, 0.03);
      for (let r = 0; r < 3; r++) for (let i = 0; i < many; i++) {
        const m = SILVER[floor(chance() * 4)], z0 = z + 1.32 + r * 0.9, z1 = z0 + 0.98, o = 0.14 + chance() ** 2 * 0.42, u0 = i * wide + 0.02, u1 = u0 + wide - 0.04, A = w.p(u0, z0, o), B = w.p(u1, z0, o), C = w.p(u1, z1, 0.06), D = w.p(u0, z1, 0.06), E = w.p(u0, z0, 0), F = w.p(u1, z0, 0);
        k.quad(m, A, B, C, D); k.tri(m, E, A, D); k.tri(m, B, F, C); k.quad(m, E, F, B, A);
      }
    }
  };
  // The sides toward the garden and the courtyard: bands of glass between pale ones.
  const banded = (a, b, low, floors) => {
    const w = k.wall(GREEN, at(...a), at(...b), up(low), up(low + floors * STEP)), many = max(1, round(w.long / 3));
    for (let f = 0; f < floors; f++) { const z = up(low + f * STEP); strip(w, GREEN, z, z + 2.5); strip(w, PALE, z + 2.5, z + STEP); w.block(PALE, 0, w.long, z + 2.5, z + STEP, 0.3); for (let i = 1; i < many; i++) w.block(FRAME, (i * w.long) / many - 0.05, (i * w.long) / many + 0.05, z, z + 2.5, 0.07); }
  };
  // A flat roof with a low rim, two rows of solar panels and three skylights. `out` is its outer side.
  const roof = (u0, u1, v0, v1, z, rim, panels, south) => {
    box(ROOF, u0, u1, v0, v1, z - 0.4, z, { base: false });
    for (const [a, b, c, d] of [[u0, u1, v0, v0 + 0.5], [u0, u1, v1 - 0.5, v1], [u0, u0 + 0.5, v0, v1], [u1 - 0.5, u1, v0, v1]]) box(RIM, a, b, c, d, z - 0.4, rim);
    const from = (d) => (south ? v0 + d : v1 - d);
    for (const d of [5.5, 12]) solar(panels[0], panels[1], from(d), z);
    for (const t of [0.14, 0.5, 0.86]) { const u = panels[0] + (panels[1] - panels[0]) * t; box(FRAME, u - 3.6, u + 3.6, from(17) - 1.4, from(17) + 1.4, z, z + 0.7); box(DARK, u - 2, u + 2, from(17) - 0.7, from(17) + 0.7, z + 0.7, z + 0.85); }
  };
  const solar = (u0, u1, v, z, deep = 1.35) => {
    const many = round((u1 - u0) / 2), wide = (u1 - u0) / many, p = (u, w, h) => [...at(u, w), up(z + h)];
    for (let i = 0; i < many; i++) { const a = u0 + i * wide + 0.05, b = a + wide - 0.1, s = v - deep, t = v + deep; k.quad("glass #27406b", p(a, s, 0.25), p(b, s, 0.25), p(b, t, 0.75), p(a, t, 0.75)); k.quad(FRAME, p(b, t, 0), p(a, t, 0), p(a, t, 0.75), p(b, t, 0.75)); }
  };
  const TALL = 9.1, TOP = 45.55, LOW = TALL + 3 * STEP;
  // The two tall blocks and the two low wings. Their outer sides have shingles, the others bands of glass.
  for (const [v0, v1, south] of [[0, 20, true], [68.5, 88.5, false]]) {
    const outer = south ? v0 : v1, inner = south ? v1 : v0, line = (u0, u1, v, flip) => (flip ? [[u1, v], [u0, v]] : [[u0, v], [u1, v]]);
    shingled(...line(0, 53.6, outer, !south), TALL, 9); shingled(...line(53.6, 128.5, outer, !south), TALL, 3);
    banded(...line(5, 53.6, inner, south), TALL, 9); banded(...line(53.6, 128.5, inner, south), TALL, 3);
    banded([53.6, v0], [53.6, v1], LOW, 6);
    // The ends of the wings: shingles, and a corner of green glass toward the garden.
    if (south) { shingled([128.5, 0], [128.5, 15], TALL, 3); banded([128.5, 15], [128.5, 20], TALL, 3); } else { banded([128.5, 68.5], [128.5, 73.5], TALL, 3); shingled([128.5, 73.5], [128.5, 88.5], TALL, 3); }
    roof(0, 53.6, v0, v1, 45.2, 45.75, [5, 48], south); roof(53.6, 128.5, v0, v1, 21.2, 21.75, [78, 121], south);
    // Under them the street floor stands back, behind pillars.
    const b0 = south ? 1.8 : v0, b1 = south ? v1 : v1 - 1.8; box(DARK, 0.5, 127, b0, b1, FOOT, TALL); box(PALE, 0, 128.5, v0, v1, TALL - 0.5, TALL);
    for (let u = 7; u < 128; u += 8.1) box(PALE, u - 0.35, u + 0.35, south ? 0.3 : v1 - 1, south ? 1 : v1 - 0.3, FOOT, TALL - 0.5);
  }
  // The blank wall on the west, in large pale slabs, and the narrow block behind it.
  box(WALL, -0.25, 0.3, -0.3, 88.8, FOOT, 45.8, { base: false }); box(ROOF, 0.3, 5, 20, 68.5, 40.4, 40.9); banded([5, 20], [5, 68.5], TALL, 8);
  { const w = k.wall(WALL, at(-0.26, 88.8), at(-0.26, -0.3), up(44), up(45.8)); w.done(); for (let z = TALL; z < 45; z += STEP / 2) w.block(ROOF, 0, w.long, up(z), up(z) + 0.05, 0.02); for (let u = 4.4; u < w.long; u += 4.45) w.block(ROOF, u, u + 0.05, up(TALL), up(45.8), 0.02); }
  // The block that joins the two over the garden, open underneath.
  box(DARK, 43, 60, 20, 68.5, 31, 33.6); box(PALE, 42.8, 60.2, 20, 68.5, 30.7, 31); box(ROOF, 43, 60, 7.3, 80.9, 40.6, 41.1);
  for (const [v0, v1] of [[7.3, 20], [68.5, 80.9]]) { box(PALE, 53.6, 59.9, v0, v1, LOW, 41.1); banded([60, v0], [60, v1], LOW, 3); }
  for (const [a, b] of [[[60, 7.3], [60, 80.9]], [[43, 68.5], [43, 20]]]) {
    const w = k.wall("paint #e3e4df", at(...a), at(...b), up(33.6), up(41.6)), many = round(w.long / 4); w.done(); box("paint #e3e4df", min(a[0], a[0] - 0.4), a[0], min(a[1], b[1]), max(a[1], b[1]), 41.1, 41.6);
    for (const z of [33.6, 37.5, 41.4]) w.block(SILVER[0], 0, w.long, up(z), up(z) + 0.2, 0.1);
    for (let i = 0; i < many; i++) { const u = ((i + 0.5) * w.long) / many; for (const z of [34.9, 38.8]) { w.block(SILVER[0], u - 0.65, u + 0.65, up(z), up(z) + 1.3, 0.07); w.block(DARK, u - 0.45, u + 0.45, up(z) + 0.2, up(z) + 1.1, 0.1); } w.block(SILVER[0], (i * w.long) / many, (i * w.long) / many + 0.06, up(33.8), up(41.4), 0.05); }
  }
  for (const v of [26, 34.5, 43, 51.5, 60]) solar(46, 56.5, v, 41.1);
  // The courtyard on the west, with its glazed walkways.
  box(RIM, 5, 43, 20, 68.5, FOOT, 7.5, { base: false }); box(GREEN, 11, 17, 20, 68.5, 7.5, 9.6); for (let v = 21; v < 68; v += 1.6) box(RIM, 10.9, 17.1, v, v + 0.16, 7.5, 9.7); box(PALE, 5, 43, 49, 54, 7.5, 9.9);
  // The terrace over the street, on pillars.
  const PAVE = "stone #d6cfbf", slab = (u0, u1, v0, v1, m = PAVE) => box(m, u0, u1, v0, v1, 8.2, TALL);
  slab(43, 88, 20, 68.5); slab(105.5, 133.5, 20, 68.5); slab(128.5, 133.5, 3.4, 20); slab(128.5, 133.5, 68.5, 84.6); slab(88, 105.5, 20, 21); slab(88, 105.5, 66.9, 68.5); slab(88, 105.5, 45.6, 49.4, PALE);
  box(DARK, 43, 88, 20, 68.5, FOOT, 8.2); for (const [v0, v1] of [[20, 40.5], [47.5, 68.5]]) box(DARK, 105.5, 128, v0, v1, FOOT, 8.2); box(DARK, 105.5, 116, 40.5, 47.5, FOOT, 8.2);
  for (let v = 5; v < 84; v += 8.7) if (abs(v - 44) > 4) box(PALE, 131.6, 132.5, v - 0.45, v + 0.45, FOOT, 8.2);
  const rail = (a, b) => { const A = at(...a), B = at(...b), many = round(hypot(B[0] - A[0], B[1] - A[1]) / 2.5), q = (t, z) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, up(TALL) + z]; for (const z of [0.55, 1.05]) k.bar(FRAME, q(0, z), q(1, z), 0.05, 0.05); for (let i = 0; i <= many; i++) k.bar(FRAME, q(i / many, 0), q(i / many, 1.05), 0.05, 0.05); };
  rail([133.3, 3.6], [133.3, 84.4]); for (const [v0, v1] of [[21, 45.6], [49.4, 66.9]]) { rail([88, v0], [88, v1]); rail([105.5, v0], [105.5, v1]); } for (const v of [45.7, 49.3]) rail([88, v], [105.5, v]);
  // The sunken garden and its hedges.
  box("concrete #d6cfbf", 88, 105.5, 20, 68.5, FOOT, 0.6, { base: false });
  for (const [v, d] of [[24, 2.2], [30.5, 4.4], [37.5, 2.6], [54, 3], [61, 5.4]]) for (let u = 90; u < 103.5; u += 1.5) { const h = 1.5 + chance() * 1.1; box(chance() < 0.5 ? "planting #4f6b3a" : "planting #647d45", u, u + 1.62, v - d / 2 - chance() * 0.3, v + d / 2 + chance() * 0.3, 0.5, 0.6 + h, { base: false }); }
  // The round garden: beds between paths, cut off by the block that joins the two sides.
  const round2 = (r, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = -2.34 + (i / n) * 4.68; return [max(60.8, 70 + r * cos(a)), 35 + r * sin(a)]; }), disc = (m, r, z0, z1) => k.prism(m, turned(round2(r).map(([u, v]) => at(u, v))), up(z0), up(z1));
  disc("stone #b5aa98", 13, TALL, TALL + 0.12);
  for (let u = 61.2; u < 83; u += 2.7) for (let v = 22.6; v < 48; v += 2.7) { const c = [u + 1.25, v + 1.25], r = hypot(c[0] - 70, c[1] - 35); if (r > 11.4 || (r < 6.5 && chance() < 0.3)) continue; const h = 0.4 + chance() * 1.3, s = 1.15 + chance() * 0.25; box(chance() < 0.55 ? "planting #4f6b3a" : "planting #647d45", c[0] - s, c[0] + s, c[1] - s, c[1] + s, TALL + 0.1, TALL + h, { base: false }); }
  // Young palms in the pale paving.
  for (const [u, v] of [[63.5, 62], [63, 55], [68.5, 59], [69, 51.5], [74.5, 63.5], [75, 57], [75.5, 51], [80, 61], [81, 54.5], [84, 58], [84.5, 50], [80.5, 47.5]]) {
    const [x, y] = at(u, v), z = up(TALL), h = 2 + chance() * 0.8; k.bar("wood #8a6552", [x, y, z], [x, y, z + h], 0.18, 0.18);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + chance() * 0.4, r = 1.1 + chance() * 0.4, c = cos(a), s = sin(a), m = [x + c * r * 0.55, y + s * r * 0.55, z + h + 0.5], e = [x + c * r, y + s * r, z + h + 0.05], o = [-s * 0.16, c * 0.16]; for (const g of [1, -1]) { const L = [m[0] + o[0] * g, m[1] + o[1] * g, m[2]], R = [m[0] - o[0] * g, m[1] - o[1] * g, m[2]]; k.tri("planting #647d45", [x, y, z + h], L, R); k.tri("planting #647d45", L, e, R); } }
  }
  // The wooden hexagons on the terrace. A 1 is only an outline.
  for (const [u, v, ring] of HEXES) { const six = (r) => gon(u, v, r, 6, 0).map(([a, b]) => at(a, b)); if (!ring) { k.prism("paint #8a6552", six(2.45), up(TALL), up(TALL) + 0.14); continue; } const o = six(2.45), i = six(1.75), z = up(TALL) + 0.14; o.forEach((p, j) => { const q = (j + 1) % 6; k.quad("paint #8a6552", [...p, z], [...o[q], z], [...i[q], z], [...i[j], z]); }); }
  // The red gate to the street. The company's sign is left out, here and on the west wall, because it is a trademark.
  for (const [v0, v1] of [[40, 40.7], [47.9, 48.6]]) box(RED, 133.2, 136, v0, v1, FOOT, 8.9); box(RED, 133.2, 136, 40, 48.6, 7.9, 8.9);
}
const HEXES = [[124.1, 67.7, 0], [124.3, 63.6, 1], [120.8, 60.1, 0], [124.5, 59.3, 0], [118.9, 55.5, 0], [123.1, 55.3, 1], [121.3, 50.1, 1], [124.8, 53.8, 0], [119.6, 45.3, 1], [124.0, 45.6, 1], [126.0, 40.8, 0], [124.2, 37.4, 0], [126.7, 34.7, 0], [119.2, 32.7, 1], [125.2, 32.5, 1], [122.0, 25.8, 0], [126.0, 25.2, 0]];
const MODELS = [
  { draw: station, id: "gare-do-oriente", name: "Gare do Oriente", building: "w1437052582", at: [38.7678, -9.099], replaces: "w39735033,w759763392,w884552859,w1318924211,w1433747980,w1433747981,w1433747982,w1433747983", flags: ["--open", "--carries"], notes: "The 17 m grid is published, and the plan is from the aerial photo and OpenStreetMap. The roof is 28 m over the street at its lowest points and 32.3 m at its highest in the laser scan. The branches of the steel trees and the glass fan are estimated from photos." },
  { draw: arena, id: "meo-arena", name: "MEO Arena", building: "w821784762", at: [38.7685, -9.094], replaces: "w821784760", flags: [], notes: "The outline is OpenStreetMap's, and the seams and skylights are from the aerial photo. The curve of the roof, up to 32.9 m, is from the laser scan. The wall under its rim is estimated." },
  { draw: tower, id: "torre-vasco-da-gama", name: "Torre Vasco da Gama", building: "w1387098203", at: [38.7748, -9.0915], replaces: "w709779005,w709779008,w1388115274", flags: [], notes: "The 145 m, the platform and how far the sail stands out are from OpenStreetMap. The hotel's roof, 71.6 m, is from the laser scan. The trusses of the sail and the hotel's floors are simplified." },
  { draw: canopy, id: "pala-do-pavilhao-de-portugal", name: "Canopy of the Pavilhão de Portugal", building: "w39735031", at: [38.766, -9.0952], replaces: "w440548709", flags: ["--open"], notes: "The plan is OpenStreetMap's. The 20 cm of concrete and the nine columns at each end are published. How the canopy sags, from 12.3 m to 9.9 m, and the 14.8 m of the walls are from the laser scan." },
  { draw: aquarium, id: "oceanario-de-lisboa", name: "Oceanário de Lisboa", building: "w1016189633", at: [38.7635, -9.0937], replaces: "r3084517,w230062385,w1069604938,w1069604939,w1069604940,w1069604941", flags: [], notes: "The plan is from the aerial photo and OpenStreetMap, and the shape and colors from a photo. The heights, 24 m to the middle of the roof and 34 m to the tips of the masts, are estimated from that photo, because the laser scan that we used leaves the building out." },
  { draw: ship, id: "torre-sao-gabriel", name: "Torre São Gabriel", building: "w1015870543", spot: [116.6, -76], at: [38.7678, -9.099], flags: [], notes: "The outline is OpenStreetMap's, and the roof at 81 m, the steps of the prow and the horn of 110 m are from the laser scan. The floors are simplified." },
  { draw: ship, id: "torre-sao-rafael", name: "Torre São Rafael", building: "w240817325", spot: [33.5 + 0, 73.1], at: [38.7677, -9.0972], flags: [], notes: "The same shape as Torre São Gabriel beside it, which was built to the same plan." },
  { draw: vodafone, id: "vodafone", name: "Vodafone Portugal", building: "r3257104", at: [38.766107, -9.096553], flags: [], notes: "The heights of the roofs, the terrace and the sunken garden are from DGT's 2024 laser scan. The tilt of each shingle, the plants, the height of the open side under the joining block and the panels' sizes are estimated from open photos. The courtyard on the west is drawn 3 m too high, because the map's ground is coarser." },
];
const only = process.argv.slice(2), dir = mkdtempSync(join(tmpdir(), "nacoes-"));
try {
  for (const m of MODELS) {
    if (only.length && !only.includes(m.id)) continue;
    const k = kit(), file = join(dir, `${m.id}.glb`), [e, n] = m.spot ?? [0, 0], at = [m.at[0] + n / 111320, m.at[1] + e / (111320 * cos((m.at[0] * PI) / 180))];
    m.draw(k); k.save(file);
    execFileSync(process.execPath, ["packages/opencities/bin/opencities.mjs", "landmark", FOLDER, file, "--building", m.building, "--name", m.name, "--by", process.env.BY ?? "ee02217", "--source", SOURCE, "--license", "MIT", `--at=${at.map((v) => v.toFixed(6)).join(",")}`, ...(m.replaces ? ["--replaces", m.replaces] : []), ...m.flags, "--credit", "3D drawings of Parque das Nações, from OpenStreetMap, the national laser scan and openly licensed photos", "--notes", m.notes], { stdio: "inherit" });
  }
} finally { rmSync(dir, { recursive: true }); }
void gon; void TAU;
