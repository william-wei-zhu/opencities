// Landmarks of Rayong, drawn in code: Phra Chedi Klang Nam on its island in the river, the old ordination hall of Wat Pa Pradu, and the ordination halls of Wat Lum Mahachai Chumphon and Wat Khot Thimtharam.
// The height of the chedi is published (see `notes`). Where everything stands comes from OpenStreetMap and Overture outlines, and the rest is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/rayong.mjs places/th/rayong GITHUB_USERNAME [chedi|pradu|lum|khot]
// To look at the shapes only: node site/scripts/art/rayong.mjs --test FOLDER
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { along, glb, rect, round, shape } from "./tools.mjs";

const { PI, cos, sin, round: whole } = Math;

/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Adds one shape to another. */
const add = (g, s) => { for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); } };
/** Draws one side toward the south and repeats it on the others: 1 is east, 2 north and 3 west. */
const sides = (g, draw, which = [0, 1, 2, 3]) => { for (const k of which) { const s = shape(); draw(s, k); add(g, s.turn(k * 90)); } };
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.tri(m, [...c, z - thick], [...q, z - thick], [...p, z - thick]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};
/** Something turned on a wheel, from [height, radius] pairs. */
const lathe = (g, m, list, { n = 32, x = 0, z = 0 } = {}) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** A stepped base under a hall, from [height, how far it reaches out] pairs. */
const plinth = (g, m, w, l, list) => g.skin(m, list.map(([y, k]) => rect(0, 0, 2 * (w + k), 2 * (l + k), y)), { base: true });
/** Steps going down toward the south. */
const steps = (g, m, w, z, y, n, run = 0.32, low = -0.4) => { for (let i = 0; i < n; i++) block(g, m, -w / 2, w / 2, low, y - (i * y) / n, z + i * run, z + (i + 1) * run); };
/** A pointed arch, `w` wide and `h` high. */
const leaf = (x, y, w, h) => [[x - w / 2, y], [x + w / 2, y], [x + w * 0.5, y + h * 0.42], [x + w * 0.24, y + h * 0.78], [x, y + h], [x - w * 0.24, y + h * 0.78], [x - w * 0.5, y + h * 0.42]];

/**
 * A steep Thai roof along z, with a gable at each end. `slopes` go from the ridge down: each is [x, y] at its top and at its foot, with a board between one and the next.
 * `tiles` are the colors of a slope from its edge inward. `ends` says which gables are drawn: 0 is the south one, 2 the north one.
 */
function roof(g, { from, to, slopes, tiles, trim, board, wood, gable, finial, ends = [0, 2] }) {
  const [top] = slopes, ridge = top[0][1];
  for (const e of [-1, 1]) slopes.forEach(([a, b], i) => {
    const at = (t, z, up = 0) => [e * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t + up, z], face = (m, t0, t1, z0, z1, up) => { const q = [at(t1, z1, up), at(t1, z0, up), at(t0, z0, up), at(t0, z1, up)]; g.quad(m, ...(e > 0 ? q : q.reverse())); };
    tiles.forEach((m, k) => { if (k && i) return; const t = k * 0.13, s = k * 0.55; face(m, t, 1 - t, from + s, to - s, 0.03 * k); });
    const under = [at(1, to, -0.14), at(1, from, -0.14), at(0, from, -0.14), at(0, to, -0.14)]; g.quad(wood, ...(e > 0 ? under.reverse() : under));
    const next = slopes[i + 1]?.[0], low = next ? next[1] : b[1] - 0.3; block(g, board, ...(e > 0 ? [b[0] - 0.12, b[0]] : [-b[0], -b[0] + 0.12]), low, b[1] - 0.01, from + 0.05, to - 0.05);
  });
  g.bar(trim, [0, ridge + 0.03, from], [0, ridge + 0.03, to], 0.26, 0.24);
  for (const k of ends) {
    const s = shape(), z = k ? -from : to;
    // The gable fills the space under the slopes.
    const edge = slopes.flatMap(([a, b]) => [a, b]).map(([x, y]) => [x * 0.94, y - 0.2]), foot = edge.at(-1)[1];
    for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = [edge[i], edge[i + 1]]; if (a[1] - b[1] < 0.01) continue; plate(s, wood, [[-b[0], b[1]], [b[0], b[1]], [a[0], a[1]], [-a[0], a[1]]], z - 0.55, 0.15); }
    const w = top[1][0] * 0.72, y = top[1][1] - 0.1, h = (ridge - y) * 0.76; plate(s, gable, [[-w, y], [w, y], [0, y + h]], z - 0.44, 0.1); plate(s, trim, [[-w, y - 0.3], [w, y - 0.3], [w, y - 0.02], [-w, y - 0.02]], z - 0.38, 0.2);
    plate(s, trim, leaf(0, y + 0.1, w * 0.5, h * 0.62), z - 0.36, 0.08);
    for (const e of [-1, 1]) for (const [a, b] of slopes) {
      s.bar(trim, [e * a[0], a[1] + 0.06, z], [e * b[0], b[1] + 0.06, z], 0.2, 0.3);
      // Small leaves stand along the edge, and its foot curls up.
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = whole(long / 0.62); for (let i = 1; i < n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, v = a[1] + ((b[1] - a[1]) * i) / n; s.tri(trim, [e * (x - 0.12), v + 0.16, z], [e * (x + 0.14), v + 0.05, z], [e * (x + 0.2), v + 0.52, z]); s.tri(trim, [e * (x + 0.14), v + 0.05, z], [e * (x - 0.12), v + 0.16, z], [e * (x + 0.2), v + 0.52, z]); }
      s.bar(trim, [e * b[0], b[1] + 0.05, z], [e * (b[0] + 0.24), b[1] + 0.32, z], 0.2); s.bar(trim, [e * (b[0] + 0.24), b[1] + 0.3, z], [e * (b[0] + 0.2), b[1] + 0.85, z], 0.11);
    }
    // The finial on the ridge curves like a bird's neck.
    const neck = [[0, 0, 0.3], [0.22, 0.16, 0.24], [0.5, 0.12, 0.16], [0.78, 0.2, 0.11], [1, 0.36, 0.06]]; for (let i = 0; i + 1 < neck.length; i++) { const [a, b] = [neck[i], neck[i + 1]]; s.bar(trim, [0, ridge + a[0] * finial, z + a[1] * finial * 0.7], [0, ridge + b[0] * finial, z + b[1] * finial * 0.7], a[2]); }
    add(g, s.turn(k * 90));
  }
}
/** A low fence of small balusters toward the south, from x0 to x1. */
const fence = (s, m, x0, x1, z, y, h) => { block(s, m, x0, x1, y, y + 0.14, z - 0.1, z + 0.1); block(s, m, x0, x1, y + h - 0.14, y + h, z - 0.12, z + 0.12); const n = whole((x1 - x0) / 0.36); for (let i = 0; i <= n; i++) { const x = x0 + 0.08 + ((x1 - x0 - 0.16) * i) / n; block(s, m, x - 0.06, x + 0.06, y + 0.1, y + h - 0.1, z - 0.06, z + 0.06); } };

/** Phra Chedi Klang Nam: a white bell of swelling rings, 10 m high, on a square platform with a fence around it. */
function drawChedi() {
  const g = shape(), WHITE = "stone #ebe8e1", SHADE = "stone #d2cec5", BRICK = "brick #a8614a", RED = "paint #a5323f", PINK = "paint #c65a70", DARK = "paint #25302b", GOLD = "gold #b98f3c", S = 3.5, T = 1.95, F = 2.7;
  block(g, BRICK, -7.7, 7.7, -1, 0.1, -7.7, 7.7);
  // The platform leans in, and carries a parapet with dark lattices.
  const cut = (r, y, c = 0.7) => [[r - c, r], [r - c, r - c * 0.5], [r - c * 0.5, r - c * 0.5], [r - c * 0.5, r - c], [r, r - c]].flatMap((p) => [p]).reduce((all, p) => [...all, p], []), square = (r, y) => [0, 1, 2, 3].flatMap((k) => cut(r).map(([p, q]) => { for (let i = 0; i < k; i++) [p, q] = [q, -p]; return [p, y, q]; }));
  g.skin(WHITE, [[0, S + 0.35], [0.35, S + 0.32], [0.4, S + 0.12], [0.75, S + 0.08], [1.3, S - 0.12], [1.65, S - 0.05], [1.7, S + 0.12], [T, S + 0.14]].map(([y, r]) => square(r, y)), { base: true });
  sides(g, (s, k) => {
    const gap = k === 0 ? 0.95 : 0; for (const [a, b] of gap ? [[-S + 0.65, -gap], [gap, S - 0.65]] : [[-S + 0.65, S - 0.65]]) { block(s, WHITE, a, b, T, F, S - 0.12, S + 0.1); const n = gap ? 2 : 4, w = (b - a) / n; for (let i = 0; i < n; i++) { block(s, DARK, a + i * w + 0.18, a + (i + 1) * w - 0.18, T + 0.24, F - 0.2, S + 0.05, S + 0.13); } }
    block(s, WHITE, S - 0.6, S - 0.3, T, F, S - 0.68, S - 0.36); for (const e of [-1, 1]) block(s, WHITE, e < 0 ? -S + 0.35 : S - 0.68, e < 0 ? -S + 0.68 : S - 0.35, T, F + 0.02, S - 0.68, S - 0.35);
    if (gap) {
      // Stairs under a red carpet, between white walls that curve down.
      steps(s, WHITE, 1.5, S + 0.1, T, 7, 0.27, 0); for (let i = 0; i < 7; i++) block(s, RED, -0.5, 0.5, T - (i * T) / 7, T - (i * T) / 7 + 0.03, S + 0.1 + i * 0.27, S + 0.1 + (i + 1) * 0.27 + 0.02);
      for (const e of [-1, 1]) { const curve = [[0, F - 0.1], [0.5, F - 0.35], [1, F - 1], [1.5, F - 1.75], [2.05, 0.5]]; for (let i = 0; i + 1 < curve.length; i++) s.bar(WHITE, [e * 0.9, curve[i][1] - 0.3, S + curve[i][0]], [e * 0.9, curve[i + 1][1] - 0.3, S + curve[i + 1][0]], 0.26, 0.62); block(s, WHITE, e < 0 ? -1.03 : 0.77, e < 0 ? -0.77 : 1.03, 0, 0.75, S + 0.2, S + 2.15); lathe(s, DARK, [[F, 0.1], [F + 0.12, 0.13], [F + 0.34, 0.02]], { n: 8, x: e * 1.1, z: S }); }
    } else if (k === 2) { plate(s, SHADE, leaf(0, 0.1, 1, 1.35), S + 0.4, 0.3); plate(s, DARK, leaf(0, 0.1, 0.7, 1.05), S + 0.43, 0.1); }
    // The fence stays open in the middle of each side.
    const R = 6.4; for (const e of [-1, 1]) { fence(s, WHITE, e < 0 ? -R : 1.25, e < 0 ? -1.25 : R, R, 0.1, 0.85); for (const x of [1.25, 3.8, R]) { block(s, WHITE, e * x - 0.15, e * x + 0.15, 0.1, 1.05, R - 0.15, R + 0.15); lathe(s, DARK, [[1.05, 0.08], [1.18, 0.13], [1.42, 0.02]], { n: 8, x: e * x, z: R }); } }
    block(s, WHITE, 6.95, 7.6, 0.1, 0.95, 6.95, 7.6); lathe(s, DARK, [[0.95, 0.1], [1.2, 0.12], [1.35, 0.02]], { n: 8, x: 7.27, z: 7.27 });
  });
  // The rings of the bell, with a pink cloth at the foot and a red one higher up.
  const y = (p) => F + (505 - p) * (10 / 340), r = (w) => (w / 2) * (10 / 340);
  lathe(g, WHITE, [[T, r(152)], [y(503), r(150)]]); lathe(g, PINK, [[y(505), r(146)], [y(500), r(144)], [y(491), r(134)]], { n: 40 });
  for (const [a, b, w, v] of [[494, 464, 132, 122], [465, 442, 121, 110], [443, 423, 110, 98], [424, 404, 97, 85], [405, 387, 84, 74], [388, 366, 74, 66]]) lathe(g, WHITE, Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [y(a + (b - a) * t), r(w + (v - w) * t + 7 * sin(t * PI) - 4)]; }), { n: 40 });
  // Folds in the red cloth.
  const folds = [[368, 65], [352, 62], [338, 52], [327, 42], [321, 37]].map(([p, w]) => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * PI, k = r(w) * (i % 2 ? 1.03 : 0.96); return [cos(a) * k, y(p), -sin(a) * k]; })); g.skin(RED, folds, { base: true });
  // A square seat with small columns, then the ringed spire and its gold tip.
  for (const [a, b, w] of [[322, 317, 34], [317, 311, 38], [311, 308, 33]]) g.box(WHITE, 0, 0, 2 * r(w), 2 * r(w), y(a), y(b));
  lathe(g, SHADE, [[y(308), r(13)], [y(300), r(13)]], { n: 12 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, x = cos(a) * r(23), z = sin(a) * r(23); g.bar(WHITE, [x, y(308), z], [x, y(300), z], 0.09); }
  lathe(g, WHITE, [[y(301), r(29)], [y(298), r(31)], [y(294), r(27)]], { n: 24 });
  const N = 17, h = (i) => 295 - 104 * (1 - (1 - i / N) ** 1.25); for (let i = 0; i < N; i++) { const a = h(i), b = h(i + 1), w = along([[0, 27], [0.3, 18], [1, 7]], i / N); lathe(g, WHITE, [[y(a), r(w * 0.78)], [y(a + (b - a) * 0.3), r(w)], [y(a + (b - a) * 0.7), r(w)], [y(b), r(w * 0.72)]], { n: 16 }); }
  lathe(g, GOLD, [[y(193), r(7)], [y(186), r(5)], [y(174), r(3)], [y(165), r(0.6)]], { n: 10 });
  return g;
}

/** The old ordination hall of Wat Pa Pradu: cream walls, tiles in three colors, a painted gable and a porch in front. */
function drawPradu() {
  const g = shape(), WALL = "stone #d9ccb9", BASE = "stone #dcbf7c", GREEN = "slate #3f6652", ORANGE = "slate #b9622c", RED = "slate #7a2f2b", TRIM = "gold #ab7f35", WOOD = "paint #5a2f26", BOARD = "paint #97392f", PAINT = "paint #cfc3b4", DARK = "paint #2a2320", W = 3.8, B = 1.25, E = 5.3, N = -9.9, S = 6.4;
  for (const [k, y0, y1] of [[0.75, -1, 0.35], [0.55, 0.35, 0.6], [0.35, 0.6, 0.95], [0.5, 0.95, B]]) { block(g, BASE, -W - k, W + k, y0, y1, N - k, S + k); block(g, BASE, -W - k, W + k, y0, y1 - 0.12, S + 1.15, 10.3 + k * 0.8); }
  block(g, WALL, -W, W, B, E, N, S);
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const z = N + 1.8 + (i * (S - N - 3.6)) / 4, x = e * W; block(g, WALL, ...(e > 0 ? [x, x + 0.1] : [x - 0.1, x]), B + 0.75, B + 2.95, z - 0.62, z + 0.62); block(g, DARK, ...(e > 0 ? [x, x + 0.14] : [x - 0.14, x]), B + 0.95, B + 2.75, z - 0.42, z + 0.42); }
  // Beams reach out under the eaves.
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const z = N + 0.4 + (i * (S - N - 0.8)) / 6; g.bar(BOARD, [e * W, E - 0.5, z], [e * 4.85, E - 0.72, z], 0.2); }
  for (const e of [-1, 1]) { block(g, WOOD, e * 1.7 - 0.55, e * 1.7 + 0.55, B, B + 2.6, S, S + 0.08); block(g, WOOD, e * 1.7 - 0.55, e * 1.7 + 0.55, B, B + 2.6, N - 0.08, N); }
  const o = { tiles: [GREEN, ORANGE, RED], trim: TRIM, board: BOARD, wood: WOOD, gable: PAINT, finial: 1.7 };
  roof(g, { ...o, from: N - 0.7, to: S + 0.7, slopes: [[[0, 10.1], [2.95, 6.6]], [[3.05, 6.3], [4.2, 5.45]], [[4.25, 5.25], [5.05, 4.75]]] });
  roof(g, { ...o, from: N + 1.7, to: S - 1.7, slopes: [[[0, 10.75], [2.9, 7.2]], [[3, 6.75], [4.25, 5.85]]] });
  // The gable is painted all over, and the porch leans against it.
  plate(g, PAINT, [[-3, 6.2], [3, 6.2], [0, 9.6]], S + 0.3, 0.12);
  const z0 = S + 0.35, z1 = 10.9; for (const [m, i, up] of [[GREEN, 0, 0], [ORANGE, 0.4, 0.03]]) { const at = (t) => 5.95 - 1.55 * t + up, a = i / (z1 - z0), b = 1 - a; g.quad(m, [-4.8 + i, at(b), z0 + (z1 - z0) * b], [4.8 - i, at(b), z0 + (z1 - z0) * b], [4.8 - i, at(a), z0 + (z1 - z0) * a], [-4.8 + i, at(a), z0 + (z1 - z0) * a]); }
  g.quad(WOOD, [-4.8, 5.8, z0], [4.8, 5.8, z0], [4.8, 4.25, z1], [-4.8, 4.25, z1]); g.bar(WOOD, [-4.8, 4.3, z1], [4.8, 4.3, z1], 0.16, 0.24);
  for (const e of [-1, 1]) { g.bar(TRIM, [e * 4.8, 5.97, z0], [e * 4.8, 4.42, z1], 0.2, 0.28); g.bar(TRIM, [e * 4.8, 4.4, z1], [e * 4.8, 5.05, z1 + 0.25], 0.26); g.bar(TRIM, [e * 4.8, 5, z1 + 0.25], [e * 4.8, 5.6, z1 + 0.05], 0.14); for (let i = 1; i < 7; i++) { const t = i / 7, y = 5.97 - 1.55 * t, z = z0 + (z1 - z0) * t; g.tri(TRIM, [e * 4.8, y, z - 0.14], [e * 4.8, y, z + 0.16], [e * 4.8, y + 0.5, z + 0.2]); g.tri(TRIM, [e * 4.8, y, z + 0.16], [e * 4.8, y, z - 0.14], [e * 4.8, y + 0.5, z + 0.2]); } }
  for (const x of [-3.7, -1.85, 0, 1.85, 3.7]) block(g, WALL, x - 0.27, x + 0.27, B - 0.12, 4.5, 9.85, 10.39); for (const x of [-3.7, 3.7]) block(g, WALL, x - 0.27, x + 0.27, B - 0.12, 5.1, 7.7, 8.24);
  g.bar(WOOD, [-4.2, 4.45, 10.12], [4.2, 4.45, 10.12], 0.2, 0.26); for (const x of [-3.7, 3.7]) g.bar(WOOD, [x, 4.5, 10.1], [x, 4.7, S], 0.2, 0.26);
  return g;
}

/** A window or door in a gilded frame that ends in a point, on the side toward the south. */
function framed(s, { x, y, z, w, h, tip, frame, door, inner }) {
  block(s, frame, x - w * 0.78, x + w * 0.78, y - 0.32, y, z, z + 0.3); for (const e of [-1, 1]) block(s, frame, x + e * w * 0.64 - w * 0.13, x + e * w * 0.64 + w * 0.13, y, y + h, z, z + 0.24);
  block(s, door, x - w * 0.5, x + w * 0.5, y, y + h, z, z + 0.08); block(s, inner, x - w * 0.3, x + w * 0.3, y + 0.12, y + h - 0.12, z, z + 0.12); block(s, frame, x - w * 0.85, x + w * 0.85, y + h, y + h + 0.22, z, z + 0.32);
  plate(s, frame, leaf(x, y + h + 0.2, w * 1.5, tip), z + 0.24, 0.24); plate(s, door, leaf(x, y + h + 0.24, w * 0.8, tip * 0.55), z + 0.28, 0.1);
}

/** The ordination hall of Wat Lum: a cross of steep orange roofs in three tiers, with a porch at each end. */
function drawLum() {
  const g = shape(), WALL = "stone #e6ddc6", WHITE = "stone #eeece6", PEACH = "stone #cfa283", TILE = "slate #b5502b", GILT = "gold #b5852f", TRIM = "gold #8d6031", BOARD = "paint #a5382c", WOOD = "paint #8f2f28", BLUE = "paint #42527e", B = 1.3, E = 6.5, A = 3.1;
  const o = { tiles: [TILE], trim: TRIM, board: BOARD, wood: WOOD, gable: BLUE, finial: 1.8 };
  /** One pair of arms along z, `L` long to the wall and `P` to the end of the porch. */
  const arms = (L, P) => {
    const s = shape();
    for (const [k, y0, y1] of [[0.95, -1, 0.3], [0.75, 0.3, 0.55], [0.5, 0.55, 0.95], [0.65, 0.95, B]]) block(s, PEACH, -A - k, A + k, y0, y1, -P - k * 0.3, P + k * 0.3);
    block(s, WALL, -A, A, B, E, -L, L);
    // Three roofs, each a little higher and shorter than the one before.
    [[0, 0], [1.15, 0.5], [2.3, 1]].forEach(([back, up]) => roof(s, { ...o, from: -L - 0.6 + back, to: L + 0.6 - back, slopes: [[[0, 11.6 + up], [2.35, 8.35 + up]], [[2.45, 8 + up], [3.3, 7.3 + up]], [[3.35, 6.95 + up], [4.05, 6.45 + up]]] }));
    // The porch roof is lower and narrower.
    roof(s, { ...o, from: -P - 0.35, to: P + 0.35, slopes: [[[0, 8.7], [1.75, 6.5]], [[1.85, 6.2], [2.4, 5.8]], [[2.45, 5.5], [2.95, 5.15]]], finial: 1.5 });
    sides(s, (t) => {
      for (const x of [-A, A]) for (const z of [L - 0.05, L - 2.1]) { if (z < A) continue; block(t, WHITE, x - 0.24, x + 0.24, B, E, z - 0.24, z + 0.24); block(t, GILT, x - 0.33, x + 0.33, E - 1.05, E - 0.1, z - 0.33, z + 0.33); }
      for (const x of [-2.05, 2.05]) { lathe(t, WHITE, [[B, 0.26], [B + 3.1, 0.22]], { n: 14, x, z: P - 0.35 }); lathe(t, GILT, [[B + 3, 0.24], [B + 3.75, 0.36]], { n: 14, x, z: P - 0.35 }); t.bar(BOARD, [x, 5.15, L], [x, 5.15, P], 0.24, 0.3); }
      // A gilded lace hangs under the front of the porch.
      plate(t, GILT, [[-2.2, 5.1], [-1.6, 4.3], [0, 4.85], [1.6, 4.3], [2.2, 5.1], [0, 5.35]], P - 0.2, 0.14); framed(t, { x: 0, y: B, z: L, w: 1.3, h: 2.35, tip: 1.3, frame: GILT, door: BOARD, inner: TRIM });
      steps(t, PEACH, 2.6, P + 0.28, B, 4, 0.2);
    }, [0, 2]);
    return s;
  };
  add(g, arms(7.2, 9.3)); add(g, arms(5.7, 7.6).turn(90));
  // Windows on the walls between the arms.
  for (const [c, wide] of [[5.15, [1, 3]], [4.4, [0, 2]]]) sides(g, (s) => { for (const e of [-1, 1]) framed(s, { x: e * (c), y: B + 0.75, z: A, w: 0.95, h: 1.9, tip: 1.25, frame: GILT, door: BOARD, inner: TRIM }); }, wide);
  return g;
}

/** The new ordination hall of Wat Khot: long and high, with rose tiles in three stacked slopes. */
function drawKhot() {
  const g = shape(), WALL = "stone #dbd3c0", BASE = "stone #cfc7b6", TILE = "slate #a14f48", BOARD = "paint #8c6574", TRIM = "paint #6f4a3c", WOOD = "paint #7c4a4e", GABLE = "stone #b3aa92", GILT = "gold #a9803c", BLUE = "paint #5d6b86", RED = "paint #7e2f28", B = 1.4, E = 7.4, W = 6.3, L = 14.6;
  plinth(g, BASE, W, L, [[-1, 1.5], [0.4, 1.5], [0.45, 1.2], [0.9, 1.1], [0.95, 0.85], [B, 0.85]]); block(g, WALL, -W, W, B, E, -L, L);
  const o = { tiles: [TILE], trim: TRIM, board: BOARD, wood: WOOD, gable: GABLE, finial: 2.5 }, slopes = (u) => [[[0, 14.3 + u], [4.6, 9.4 + u]], [[4.75, 8.7 + u], [6.4, 7.75 + u]], [[6.5, 7.15 + u], [8, 6.45 + u]]];
  roof(g, { ...o, from: -L - 1.5, to: L + 1.5, slopes: slopes(0) }); roof(g, { ...o, from: -L + 3.1, to: L - 3.1, slopes: slopes(1) });
  sides(g, (s) => {
    for (let i = 0; i < 9; i++) { const x = -L + 0.35 + (i * (2 * L - 0.7)) / 8; block(s, WALL, x - 0.27, x + 0.27, B, E - 0.6, W, W + 0.2); block(s, GILT, x - 0.38, x + 0.38, E - 1.25, E - 0.6, W, W + 0.36); s.bar(GILT, [x, E - 2.3, W + 0.2], [x, E - 1.25, W + 1], 0.16, 0.34);
      if (i < 8) { const c = x + (L - 0.35) / 8; framed(s, { x: c, y: B + 0.8, z: W, w: 1.1, h: 2, tip: 1.2, frame: BLUE, door: RED, inner: GILT }); s.bar(BLUE, [c, B + 3.9, W + 0.14], [c, B + 5, W + 0.14], 0.24); s.bar(GILT, [c, B + 4.9, W + 0.14], [c, B + 5.7, W + 0.14], 0.1); } }
  }, [1, 3]);
  sides(g, (s) => {
    // Columns under the gable, three doors, and a low porch over the stairs.
    for (const x of [-6, -3.3, 3.3, 6]) { block(s, WALL, x - 0.32, x + 0.32, B, E, L + 0.15, L + 0.79); block(s, GILT, x - 0.42, x + 0.42, E - 0.95, E - 0.2, L + 0.05, L + 0.89); } block(s, GILT, -6.4, 6.4, E - 0.25, E + 0.15, L, L + 0.85);
    for (const x of [-4.6, 0, 4.6]) framed(s, { x, y: B, z: L, w: 1.4, h: 2.6, tip: 1.5, frame: GILT, door: RED, inner: GILT });
    block(s, BASE, -2.9, 2.9, -1, B, L + 0.8, L + 4.6); for (const x of [-2.4, 2.4]) { block(s, WALL, x - 0.25, x + 0.25, B, 4.7, L + 3.9, L + 4.4); block(s, GILT, x - 0.33, x + 0.33, 4.1, 4.7, L + 3.82, L + 4.48); }
    steps(s, BASE, 3, L + 4.6, B, 5, 0.26);
  }, [0, 2]);
  roof(g, { ...o, from: -L - 5.2, to: L + 5.2, slopes: [[[0, 7.05], [1.9, 5.5]], [[2, 5.2], [3.1, 4.65]]], finial: 1.3 });
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/rayong.mjs.", FILE = "https://commons.wikimedia.org/wiki/File:", OUTLINE = "Where it stands and how big it is come from the outline in Overture Maps, because OpenStreetMap has no outline for it.", NONE = "No published height was found.";
const photo = (name) => FILE + encodeURI(name.replaceAll(" ", "_"));
/** `turn` is how far the drawing's south side is turned clockwise. */
const ALL = {
  chedi: { draw: drawChedi, turn: 11, o: { id: "phra-chedi-klang-nam", name: "Phra Chedi Klang Nam", building: "n2711505254", at: [12.666094, 101.241866], source: photo("(2022) พระเจดีย์กลางน้ำ อ.เมือง จ.ระยอง (1).jpg"), notes: `${DRAWN} The height of 10 m is from https://travel.trueid.net/detail/Avnk8B0gEpVz, and is taken as the chedi without the platform of 2.7 m under it. ${OUTLINE} The shape, the colors and which side has the stairs are estimated from two photos in the same set.` } },
  pradu: { draw: drawPradu, turn: -85, o: { id: "wat-pa-pradu", name: "Wat Pa Pradu", building: "w168899785", at: [12.682872, 101.279645], source: photo("(2022) วัดป่าประดู่ อ.เมือง จ.ระยอง,Wat Pa Pradu,Rayong (28).jpg"), notes: `${DRAWN} This is the temple's old ordination hall. ${OUTLINE} Which outline is this hall was worked out from the photo. ${NONE} The height of about 11 m to the ridge, the shape and the colors are estimated from the photo. The back, which no photo shows, is plain. The hall of the reclining Buddha and the white fence aren't drawn.` } },
  lum: { draw: drawLum, turn: 71, o: { id: "wat-lum-mahachai-chumphon", name: "Wat Lum Mahachai Chumphon", building: "w168899998", at: [12.679665, 101.282537], source: photo("อุโบสถหลังใหม่ วัดลุ่ม.JPG"), notes: `${DRAWN} This is the temple's ordination hall. ${OUTLINE} ${NONE} The height of about 13 m to the ridge, the shape and the colors are estimated from this photo and others in the same category.` } },
  khot: { draw: drawKhot, turn: -88, o: { id: "wat-khot-thimtharam", name: "Wat Khot Thimtharam", building: "n4626780495", at: [12.679359, 101.272915], source: photo("อุโบสถ(หลังใหม่)วัดโขดทิมทาราม.JPG"), notes: `${DRAWN} This is the temple's new ordination hall. ${OUTLINE} ${NONE} The height of about 15 m to the ridge, the shape and the colors are estimated from the photo. The porches at both ends are in the outline but not in the photo, so their shape is a guess. The old hall isn't drawn.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "rayong-"));
try {
  for (const [name, { draw, turn, o }] of Object.entries(ALL)) {
    if (only && only !== name) continue;
    const g = draw(), file = path(out, `${name}.glb`);
    writeFileSync(folder === "--test" ? path(by, `${name}.glb`) : file, glb(g));
    if (folder === "--test") { console.log(name, g.sets.size, "colors", [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles", [...g.sets.values()].flat().some((v) => !Number.isFinite(v)) ? "BAD NUMBER" : ""); continue; }
    await addLandmark(folder, file, { ...o, by, turn, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
