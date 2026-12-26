// Five landmarks of Nakhon Ratchasima (Korat), drawn in code: the Thao Suranari Monument, Chum Phon Gate, the Terminal 21 tower, the hall of Wat Sala Loi and the City Pillar Shrine.
// The tower's height is published (see `notes`), and where they stand comes from OpenStreetMap. Everything else is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/nakhon-ratchasima.mjs places/th/nakhon-ratchasima GITHUB_USERNAME [monument|gate|tower|hall|shrine]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { along, glb, rect, round, shape } from "./tools.mjs";

const { cos, PI, round: whole, sin } = Math;

/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Square rings from [height, half of the width] pairs. */
const tiers = (g, m, list, x = 0, z = 0) => g.skin(m, list.map(([y, r]) => rect(x, z, r * 2, r * 2, y)), { base: true });
/** Round rings from [height, radius] pairs. */
const turned = (g, m, list, n = 16, x = 0, z = 0) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** Oval rings from [height, half width, half depth, x, z]. */
const ovals = (g, m, list, n = 16) => g.skin(m, list.map(([y, a, b, x = 0, z = 0]) => round(1, y, n).map(([p, , q]) => [x + p * a, y, z + q * b])), { base: true });
/** A square with its corners cut off. */
const octagon = (r, cut, y) => [[-r + cut, y, r], [r - cut, y, r], [r, y, r - cut], [r, y, -r + cut], [r - cut, y, -r], [-r + cut, y, -r], [-r, y, -r + cut], [-r, y, r - cut]];
/** A square with its corners cut back in two steps, as on a Thai pedestal. */
const stepped = (r, y) => { const a = r * 0.68, b = r * 0.85, corner = [[r, a], [b, a], [b, b], [a, b], [a, r]], out = []; for (let k = 0; k < 4; k++) for (const [p, q] of corner) { const c = cos((k * PI) / 2), s = sin((k * PI) / 2); out.push([p * c - q * s, y, -(p * s + q * c)]); } return out; };
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.tri(m, [...c, z - thick], [...q, z - thick], [...p, z - thick]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};
/** Draws one side toward the south and repeats it on the others. */
function sides(g, draw, which = [0, 1, 2, 3]) {
  for (const k of which) {
    const s = shape(); draw(s, k); s.turn(k * 90);
    for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); }
  }
}
/** Both slopes of a roof whose ridge runs along x. `low` and `high` give [height, distance from the middle] of the edges at x. */
function pitch(g, m, under, x0, x1, low, high, n = 6) {
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, p = ([y, z], x, d = 0) => [x, y - d, z * s];
    const top = [p(low(a), a), p(low(b), b), p(high(b), b), p(high(a), a)], deep = [p(low(a), a, 0.16), p(low(b), b, 0.16), p(high(b), b, 0.16), p(high(a), a, 0.16)];
    if (s < 0) { top.reverse(); deep.reverse(); }
    g.quad(m, ...top); g.quad(under, ...deep.reverse());
    const e = [p(low(a), a, 0.16), p(low(b), b, 0.16), p(low(b), b), p(low(a), a)]; g.quad(under, ...(s > 0 ? e : e.reverse()));
  }
}
/** A horn that curls up from the end of a ridge. `s` is the way it points along x. */
const horn = (g, m, x, y, z, s, k = 1) => { const line = [[0, 0, 0.26], [0.35, 0.15, 0.24], [0.7, 0.5, 0.18], [0.95, 1.1, 0.1], [1.05, 1.6, 0.03]]; for (let i = 0; i + 1 < line.length; i++) { const [a, b, w] = line[i], [c, d] = line[i + 1]; g.bar(m, [x + s * a * k, y + b * k, z], [x + s * c * k, y + d * k, z], w * k); } };

const WHITE = "paint #efebe2", GOLD = "gold #c99a35", BLACK = "stone #2b2b2e", MARBLE = "stone #b9bab8", BRONZE = "metal #2c2927", LAMP = "lamp #fff1d0";

/** Thao Suranari stands on a white pedestal and faces west, away from the gate. The front is drawn toward the south. */
function drawMonument() {
  const g = shape(), T = 0.9;
  // A marble terrace with steps all around, and a black granite base.
  [[13.3, -1.5, 0.24], [12.9, 0.2, 0.46], [12.5, 0.4, 0.68], [12.1, 0.6, T]].forEach(([r, a, b]) => g.skin(MARBLE, [octagon(r, 3, a), octagon(r, 3, b)]));
  for (const [r, a, b] of [[3.3, T, T + 0.2], [3, T + 0.2, T + 0.4], [2.2, T + 0.4, T + 1]]) tiers(g, BLACK, [[a, r], [b, r]]);
  const P = T + 1, ring = (m, list) => g.skin(m, list.map(([y, r]) => stepped(r, P + y)), { base: true });
  ring(WHITE, [[0, 1.3], [0.2, 1.3], [0.22, 1.18], [0.4, 1.12], [0.55, 0.98], [0.75, 0.92], [2.55, 0.74], [2.6, 0.84], [2.75, 0.84], [2.8, 0.76], [2.95, 0.8], [3.1, 0.98], [3.45, 0.98], [3.5, 0.9], [3.6, 0.9]]);
  // Colored cloths and garlands that people tie around it.
  for (const [y, r, h, c] of [[1.25, 0.96, 0.16, "#d8468c"], [1.43, 0.95, 0.12, "#2f9a55"], [1.57, 0.95, 0.14, "#e8762c"], [1.73, 0.93, 0.14, "#d8468c"], [1.89, 0.9, 0.1, "#3a67b5"], [2.01, 0.89, 0.12, "#e6c53a"]]) ring(`paint ${c}`, [[y, r], [y + h * 0.5, r + 0.04], [y + h, r]]);
  ring("paint #ef9a1f", [[2.58, 0.88], [2.66, 0.93], [2.75, 0.88]]);
  for (const x of [-0.5, 0.5]) g.bar("paint #ef9a1f", [x, P + 3.12, 1.02], [x * 0.8, P + 2.2, 0.94], 0.1);
  plate(g, "paint #d8468c", [[-0.25, P + 0.5], [0.05, P + 0.45], [0.2, P + 1.35], [-0.1, P + 1.4]], 1.1, 0.05);
  plate(g, "paint #2f9a55", [[0.05, P + 0.65], [0.3, P + 0.6], [0.3, P + 1.4], [0.1, P + 1.4]], 1.08, 0.05);
  // The statue: a long pleated skirt, a cloth over the left shoulder, the right hand on a sword and the left on the hip.
  const F = P + 3.6, at = (y) => F + y, B = BRONZE;
  g.box(B, 0, 0, 0.72, 0.62, F, at(0.07));
  ovals(g, B, [[0.07, 0.27, 0.23], [0.2, 0.25, 0.21], [0.55, 0.23, 0.18], [0.85, 0.235, 0.18], [1.0, 0.215, 0.16], [1.1, 0.18, 0.13], [1.16, 0.175, 0.125], [1.28, 0.2, 0.14], [1.42, 0.225, 0.13], [1.5, 0.2, 0.11], [1.55, 0.09, 0.08], [1.62, 0.06, 0.06]].map(([y, a, b]) => [at(y), a, b]));
  ovals(g, B, [[1.6, 0.05, 0.06], [1.66, 0.08, 0.095], [1.74, 0.09, 0.11], [1.81, 0.085, 0.105], [1.86, 0.05, 0.07]].map(([y, a, b]) => [at(y), a, b, 0, 0.01]));
  // Seen from the front, her right side is on the left.
  g.bar(B, [-0.21, at(1.45), 0], [-0.31, at(1.15), 0.03], 0.1); g.bar(B, [-0.31, at(1.17), 0.03], [-0.33, at(0.9), 0.13], 0.075); g.bar(B, [-0.33, at(0.93), 0.13], [-0.38, at(0.08), 0.25], 0.035);
  g.bar(B, [0.21, at(1.45), 0], [0.39, at(1.17), -0.05], 0.1); g.bar(B, [0.39, at(1.19), -0.05], [0.2, at(1.05), 0.08], 0.075);
  plate(g, "metal #4a4238", [[0.02, at(1.2)], [0.12, at(1.18)], [0.26, at(1.48)], [0.16, at(1.52)]], 0.17, 0.06); plate(g, "metal #4a4238", [[-0.2, at(1.18)], [0.02, at(1.14)], [0.2, at(1.5)], [0.08, at(1.52)]], 0.16, 0.05);
  plate(g, "metal #4a4238", [[0.2, at(0.72)], [0.36, at(0.74)], [0.3, at(1.46)], [0.16, at(1.5)]], 0.1, 0.16);
  plate(g, "metal #3a342d", [[-0.06, at(0.1)], [0.06, at(0.1)], [0.05, at(1.05)], [-0.05, at(1.05)]], 0.235, 0.12);
  // A gilded figure, bowls for incense and flowers in front, and a railing around the base.
  ovals(g, GOLD, [[0, 0.24, 0.2], [0.5, 0.18, 0.15], [0.85, 0.2, 0.13], [1.02, 0.07, 0.07], [1.1, 0.1, 0.1], [1.25, 0.03, 0.03]].map(([y, a, b]) => [P + y - 0.6, a, b, 0, 2.6]));
  for (const x of [-4.2, -2.4, 2.4, 4.2]) turned(g, GOLD, [[T, 0.28], [T + 0.15, 0.2], [T + 0.35, 0.42], [T + 0.65, 0.5], [T + 0.7, 0.55]], 14, x, 5);
  for (const x of [-1.6, -0.8, 0.8, 1.6]) turned(g, x % 1.6 ? "paint #ef9a1f" : "paint #d8468c", [[T + 0.4, 0.28], [T + 0.75, 0.32], [T + 1, 0.05]], 10, x, 2.6);
  sides(g, (s, k) => {
    for (const [a, b] of k ? [[-6.4, 6.4]] : [[-6.4, -5], [5, 6.4]]) { for (const y of [0.45, 0.85]) s.bar(BLACK, [a, T + y, 6.4], [b, T + y, 6.4], 0.07); for (let x = a; x <= b + 0.01; x += (b - a) / whole((b - a) / 1.4)) block(s, BLACK, x - 0.07, x + 0.07, T, T + 0.95, 6.33, 6.47); }
    for (const x of [-11, 11]) { s.bar(BLACK, [x * 0.8, T, 11], [x * 0.8, T + 3, 11], 0.1); turned(s, LAMP, [[T + 3, 0.12], [T + 3.2, 0.22], [T + 3.4, 0.18], [T + 3.5, 0.03]], 8, x * 0.8, 11); }
  });
  return g;
}

/** The gate and the old wall beside it run from north (-x here) to south. The west front is drawn toward the south. */
function drawGate() {
  const g = shape(), STONE = "stone #7d4a38", TILE = "paint #a5522f", WOOD = "paint #5b211c", DARK = "paint #3a1714", C = 2.3, O = 1.6, W = 5.2;
  // Half of the wall's thickness at a height: it leans in as it rises.
  const thick = (y) => along([[-1.5, 4], [0, 3.8], [W, 2.3], [7, 2.3]], y);
  const run = (m, x0, x1, y0, y1, more = 0) => g.skin(m, [y0, y1].map((y) => [[x0, y, thick(y) + more], [x1, y, thick(y) + more], [x1, y, -thick(y) - more], [x0, y, -thick(y) - more]]), { base: true });
  const JAMB = O + 0.45, RED = 4.6;
  for (const s of [-1, 1]) {
    const span = (a, b) => (s < 0 ? [C - b, C - a] : [C + a, C + b]), end = s < 0 ? C + 17.6 : 17.2 - C;
    run(STONE, ...span(JAMB, RED), -1.5, W); run(WHITE, ...span(RED, end), -1.5, W);
    run(WHITE, ...span(JAMB, end), W, W + 0.18, 0.18);
    // The wall ends in a rounded bastion.
    const x = s < 0 ? C - end : C + end;
    turned(g, WHITE, [[-1.5, 4.5], [0, 4.3], [W, 2.9], [W, 3.1], [W + 0.18, 3.1]], 28, x, 0);
    const leaf = (m, px, pz, face) => { const s2 = shape(); plate(s2, m, [[-0.34, W + 0.18], [0.34, W + 0.18], [0.5, W + 0.7], [0.46, W + 1.05], [0.24, W + 1.4], [0, W + 1.52], [-0.24, W + 1.4], [-0.46, W + 1.05], [-0.5, W + 0.7]], 0.17, 0.34); s2.turn(face); for (const [mm, p] of s2.sets) { if (!g.sets.has(mm)) g.sets.set(mm, []); const to = g.sets.get(mm); for (let i = 0; i < p.length; i += 3) to.push(p[i] + px, p[i + 1], p[i + 2] + pz); } };
    // Leaf-shaped battlements toward the west and around the bastion, and a pierced parapet toward the city.
    const n = whole((end - 6.6) / 1.25); for (let i = 0; i <= n; i++) leaf(WHITE, C + s * (6.9 + (i * (end - 7.1)) / n), 2.15, 0);
    for (let i = 1; i < 7; i++) { const a = -90 + (i * 180) / 7, r = (a * PI) / 180; leaf(WHITE, x + s * cos(r) * 2.8, sin(r) * 2.8, s * (90 - a)); }
    const [p0, p1] = span(JAMB, end); block(g, WHITE, p0, p1, W + 0.18, W + 0.36, -2.35, -2.1); block(g, WHITE, p0, p1, W + 0.72, W + 0.92, -2.4, -2.05); for (let q = p0; q < p1 - 0.2; q += 0.55) block(g, WHITE, q, q + 0.25, W + 0.36, W + 0.72, -2.32, -2.12);
    // Plastered posts beside the opening, with wooden doors folded back.
    const [j0, j1] = span(O, JAMB); block(g, "paint #d9d2c4", j0, j1, -1.5, 4.9, -3.95, 3.95);
    block(g, DARK, C + s * (O - 0.1) - 0.05, C + s * (O - 0.1) + 0.05, 0.25, 3.9, 0.4, 1.9);
    // An iron fence keeps people off the wall.
    for (const z of [-5.1, 5.1]) { const [a, b] = span(O + 0.6, end); for (const y of [0.35, 1.15]) g.bar("metal #d8d6d0", [a, y, z], [b, y, z], 0.05); for (let q = a; q <= b; q += 0.42) g.bar("metal #d8d6d0", [q, -0.8, z], [q, 1.4, z], 0.035); }
  }
  // The lintel, and the name over both sides.
  block(g, "paint #d9d2c4", C - JAMB, C + JAMB, 4.15, W + 0.18, -3.6, 3.3);
  for (const z of [3.42, -3.62]) { block(g, WHITE, C - 1.5, C + 1.5, 4.45, 5.05, z - 0.1, z + 0.1); block(g, GOLD, C - 1.05, C + 1.05, 4.62, 4.88, z - 0.14, z + 0.14); }
  // The wooden watch house, over the wall.
  const H = 5.4, E = 8, L = 6.4, D = 1.75, X = (x) => C + x;
  block(g, WOOD, X(-L + 0.4), X(L - 0.4), H, E + 0.1, -D, D); block(g, DARK, X(-L + 0.2), X(L - 0.2), H - 0.15, H + 0.08, -D - 0.2, D + 0.2);
  for (let i = 0; i <= 28; i++) { const x = X(-L + 0.4 + (i * (2 * L - 0.8)) / 28); for (const z of [-D, D]) block(g, DARK, x - 0.035, x + 0.035, H, E, z - 0.04, z + 0.04); }
  // The emblem on the west side.
  plate(g, GOLD, [[X(-0.4), 6.3], [X(0.4), 6.3], [X(0.5), 6.75], [X(0.22), 7.1], [X(0), 7.85], [X(-0.22), 7.1], [X(-0.5), 6.75]], D + 0.12, 0.08);
  // A balcony over the way through, on the city's side.
  block(g, WHITE, X(-2.5), X(2.5), H - 0.2, H, -3.6, -D); block(g, "paint #8d4a34", X(-2.3), X(2.3), H + 0.95, H + 1.1, -3.55, -3.4); for (let i = 0; i <= 20; i++) g.bar("paint #8d4a34", [X(-2.3 + i * 0.23), H, -3.48], [X(-2.3 + i * 0.23), H + 1, -3.48], 0.09); for (const s of [-1, 1]) block(g, WHITE, X(s * 2.5) - 0.17, X(s * 2.5) + 0.17, H - 0.2, H + 1.7, -3.6, -3.3);
  // Three roofs. The middle one is raised.
  for (const [a, b, up] of [[-L - 0.35, -2.6, 0], [2.6, L + 0.35, 0], [-3, 3, 0.75]]) {
    const low = () => [E - 0.35 + up, 2.6], knee = () => [E + 0.75 + up, 1.35], high = () => [E + 2.75 + up, 0];
    pitch(g, TILE, DARK, X(a), X(b), low, knee, 1); pitch(g, TILE, DARK, X(a), X(b), knee, high, 1);
    g.bar(WHITE, [X(a), high()[0], 0], [X(b), high()[0], 0], 0.22);
    for (const [x, s] of [[a, -1], [b, 1]]) {
      if (!up && Math.abs(x) < 3) continue;
      const inner = X(x - s * 0.25), t = [[low()[0], 2.2], [knee()[0], 1.2], [high()[0] - 0.1, 0]];
      for (const flip of [1, -1]) { const p = t.map(([y, z]) => [inner, y, z]), q = t.map(([y, z]) => [inner, y, -z]); for (const f of [[p[0], q[0], q[1]], [p[0], q[1], p[1]], [p[1], q[1], p[2]]]) g.tri(WOOD, ...(flip > 0 ? f : [...f].reverse())); }
      for (const z of [-1, 1]) {
        const pts = [low(), knee(), high()].map(([y, d]) => [X(x), y + 0.08, d * z]);
        g.bar(WHITE, pts[0], pts[1], 0.2, 0.3); g.bar(WHITE, pts[1], pts[2], 0.2, 0.3);
        g.bar(WHITE, pts[0], [X(x), pts[0][1] + 0.55, pts[0][2] + z * 0.3], 0.16);
      }
      horn(g, WHITE, X(x), high()[0], 0, s, 0.75);
    }
  }
  return g;
}

/** The tower of the mall, made to look like a flight control tower. Sizes are read from the operator's own drawing, 110 m from the ground to the tip. */
function drawTower() {
  const g = shape(), CLAD = "metal #c7cbd0", TRIM = "metal #a9aeb5", GLASS = "glass #5d7788", N = 48;
  // The shaft narrows to a waist and widens again.
  const width = (y) => along([[-1.5, 8.1], [5, 7.9], [12, 7.2], [19, 6.75], [30, 6.25], [40, 6.05], [47, 6.1], [55, 6.6], [66, 7.7], [75.6, 8.4]], y);
  for (let i = 0; i < 24; i++) { const a = -1.5 + i * 3.2125, b = a + 3.2125; turned(g, CLAD, [[a, width(a)], [b - 0.12, width(b - 0.12)]], N); turned(g, TRIM, [[b - 0.12, width(b) - 0.1], [b, width(b) - 0.1]], N); }
  turned(g, TRIM, [[75.6, 6.2], [77.7, 6.4]], N);
  // The lower deck, and the wide one above it. Both lean out.
  const deck = (y0, r0, y1, r1, n) => { turned(g, GLASS, [[y0, r0], [y1, r1]], N); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, p = (r, y) => [cos(a) * r, y, sin(a) * r]; g.bar(CLAD, p(r0 + 0.05, y0), p(r1 + 0.05, y1), 0.28); } };
  deck(77.7, 7.8, 81.5, 8.5, 24); turned(g, CLAD, [[77.5, 7.9], [77.9, 7.9]], N); turned(g, CLAD, [[81.4, 8.6], [81.8, 8.6]], N);
  turned(g, TRIM, [[81.8, 7], [82.8, 7]], N);
  deck(82.8, 9.7, 89.4, 11.8, 32); turned(g, CLAD, [[82.6, 9.8], [83, 9.8]], N); for (const [y, r] of [[85, 10.45], [87.2, 11.15]]) turned(g, CLAD, [[y - 0.12, r + 0.1], [y + 0.12, r + 0.1]], N);
  turned(g, CLAD, [[89.4, 12], [90.6, 12.1]], N); deck(90.6, 11.9, 91.8, 12.1, 32); turned(g, CLAD, [[91.8, 12.4], [92.2, 12.4]], N);
  deck(92.2, 12, 93.8, 12.6, 36); turned(g, CLAD, [[93.8, 12.9], [94.4, 12.9]], N);
  // The open edge of the roof, a round cap and the mast.
  for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * PI, b = ((i + 1) / 48) * 2 * PI; g.bar(TRIM, [cos(a) * 12.9, 94.4, sin(a) * 12.9], [cos(a) * 13.4, 95.7, sin(a) * 13.4], 0.12); g.bar(TRIM, [cos(a) * 13.4, 95.7, sin(a) * 13.4], [cos(b) * 13.4, 95.7, sin(b) * 13.4], 0.16); }
  deck(94.4, 6.9, 99.3, 7.5, 20); turned(g, CLAD, [[99.3, 7.7], [99.7, 7.7]], N);
  turned(g, TRIM, [[99.7, 1.8], [102, 1.8]], 24); turned(g, TRIM, [[102, 0.6], [104.8, 0.6]], 12); g.bar("metal #e4e6e8", [0, 104.8, 0], [0, 110, 0], 0.28);
  // Colored lights ring the shaft after dark.
  for (const [y, c] of [[28, "#f0c94a"], [38, "#58b8c9"], [48, "#3aa6c4"], [58, "#e0588c"], [68, "#e58bb0"]]) turned(g, `lamp ${c}`, [[y, width(y) + 0.06], [y + 0.35, width(y) + 0.06]], N);
  return g;
}

/** The hall of Wat Sala Loi, like a boat with its high end to the west. Its long south side is drawn toward the south. */
function drawHall() {
  const g = shape(), TILE = "slate #b8683a", DARK = "paint #3b2c25", BRICK = "brick #6b3524", GRAY = "concrete #a49c90", RED = "paint #b52f38", GLASS = "glass #26303a";
  g.skin(GRAY, [[-1.5, 13, 5.3], [1.5, 12.9, 5.2], [1.75, 13.1, 5.4], [2.1, 12.6, 4.9]].map(([y, a, b]) => rect(0, 0, a * 2, b * 2, y)));
  // Brick walls with dark posts, and four pointed bay windows on each side.
  block(g, BRICK, -8.1, 7.9, 2.1, 8.9, -4.1, 4.1);
  for (const s of [0, 180]) {
    const h = shape();
    for (const x of [-8, -4.7, -1.8, 1.1, 4.5, 7.8]) { const q = s ? -x : x; block(h, GRAY, q - 0.17, q + 0.17, 2.1, 8.4, 4.1, 4.3); }
    for (const x of [-6.4, -3.2, -0.3, 2.9]) {
      const q = s ? -x : x, at = (list) => list.map(([a, b]) => [q + a, b]);
      plate(h, WHITE, at([[-0.88, 3], [0.88, 3], [0.88, 5.5], [0, 6.5], [-0.88, 5.5]]), 4.75, 0.65);
      plate(h, "paint #cfc9bd", at([[-0.72, 3.15], [0.72, 3.15], [0.72, 5.42], [0, 6.25], [-0.72, 5.42]]), 4.78, 0.03);
      plate(h, GLASS, at([[-0.6, 3.2], [0.6, 3.2], [0.6, 4.95], [0, 5.35], [-0.6, 4.95]]), 4.81, 0.03); block(h, WHITE, q - 0.03, q + 0.03, 3.2, 5.3, 4.8, 4.85);
      block(h, WHITE, q - 0.68, q + 0.68, 2.1, 3, 4.1, 4.35); for (const d of [-0.78, 0.78]) h.bar(DARK, [q + d, 2.6, 4.15], [q + d, 3, 4.7], 0.12);
    }
    // White flutes with tall windows at the west end.
    for (let i = 0; i < 5; i++) { const x = -11.9 + i * 0.86, q = s ? -x : x; h.skin(WHITE, [2.1, 8.2].map((y) => (s ? [[q - 0.43, y, 3.8], [q + 0.43, y, 4.05], [q + 0.43, y, 3.2], [q - 0.43, y, 3.2]] : [[q - 0.43, y, 4.05], [q + 0.43, y, 3.8], [q + 0.43, y, 3.2], [q - 0.43, y, 3.2]])), { base: true }); if (i > 0 && i < 4) plate(h, GLASS, [[q - 0.2, 3.1], [q + 0.2, 3.1], [q + 0.2, 7.5], [q - 0.2, 7.5]], 4.06, 0.12); }
    // A fence of red lotus buds.
    for (let x = -8.5; x < 11.5; x += 1.12) { const q = s ? -x : x; h.skin(RED, [[0.35, 0.18], [0.85, 0.52], [1.15, 0.5], [1.75, 0.02]].map(([y, r]) => round(r, y, 6, q, 7)), { base: true }); }
    block(h, WHITE, s ? -11.6 : -9, s ? 9 : 11.6, -1.5, 0.36, 6.6, 7.4);
    for (const x of [-0.8]) { const q = s ? -x : x; h.skin(WHITE, [[1, 0.3], [1.35, 0.42], [1.8, 0.4], [2.7, 0.02]].map(([y, r]) => round(r, y, 10, q, 6)), { base: true }); block(h, "paint #c9b98f", q - 0.4, q + 0.4, -1.5, 1, 5.6, 6.4); }
    h.turn(s); for (const [m, p] of h.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); }
  }
  block(g, BRICK, -12.4, -12, 2.1, 8.8, -3.9, 3.9);
  // The open porch at the east end.
  for (const x of [10.6, 12.2]) for (const z of [-3.9, 3.9]) block(g, DARK, x - 0.2, x + 0.2, 2.1, 7.4, z - 0.2, z + 0.2);
  for (const z of [-4.1, 4.1]) { block(g, BRICK, 7.9, 12.5, 2.1, 2.7, z - 0.12, z + 0.12); for (let x = 8.2; x < 12.4; x += 0.3) block(g, DARK, x - 0.04, x + 0.04, 2.7, 3.15, z - 0.04, z + 0.04); }
  block(g, WHITE, 7.9, 12.4, 7.2, 7.35, -4, 4);
  for (let i = 0; i < 6; i++) block(g, GRAY, 12.6 + i * 0.32, 12.92 + i * 0.32, -1.5, 1.85 - i * 0.32, -2, 2);
  // Roofs in two steps, highest at the west, with a ridge that sags like a rope.
  const t = (x, a, b) => (x - a) / (b - a), sag = (x, a, b, ya, yb, d) => { const k = t(x, a, b); return ya + (yb - ya) * k - d * 4 * k * (1 - k); };
  for (const [a, b, eaveA, eaveB, ridgeA, ridgeB, dip] of [[-13, -7.9, 7.9, 7.5, 12.3, 11.9, 0.1], [-8.5, 8.2, 8.3, 7.8, 14, 11.5, 0.45], [7.8, 13, 7.2, 7.3, 10.3, 10.5, 0.1]]) {
    const eave = (x) => sag(x, a, b, eaveA, eaveB, dip * 0.4), ridge = (x) => sag(x, a, b, ridgeA, ridgeB, dip);
    pitch(g, TILE, DARK, a, b, (x) => [eave(x), 5.4], (x) => [eave(x) + 1.05, 3.7], 8);
    pitch(g, TILE, DARK, a, b, (x) => [eave(x) + 1.35, 4], (x) => [ridge(x), 0], 8);
    pitch(g, DARK, DARK, a + 0.05, b - 0.05, (x) => [eave(x) + 0.98, 3.75], (x) => [eave(x) + 1.35, 3.72], 8);
    for (const [x, s] of [[a, -1], [b, 1]]) {
      const inner = x - s * 0.35, p = [[eave(x) - 0.1, 4.6], [eave(x) + 1.2, 3.6], [ridge(x) - 0.15, 0]].map(([y, z]) => [[inner, y, z], [inner, y, -z]]);
      for (const f of [[p[0][0], p[0][1], p[1][1]], [p[0][0], p[1][1], p[1][0]], [p[1][0], p[1][1], p[2][0]]]) { g.tri(s < 0 ? BRICK : DARK, ...f); g.tri(s < 0 ? BRICK : DARK, ...[...f].reverse()); }
      for (const z of [-1, 1]) { g.bar(DARK, [x, eave(x) + 0.05, 5.45 * z], [x, eave(x) + 1.1, 3.7 * z], 0.2, 0.3); g.bar(DARK, [x, eave(x) + 1.4, 4.05 * z], [x, ridge(x) + 0.05, 0], 0.2, 0.3); }
      if ((a < -8.6 && s > 0) || (b > 9 && s < 0)) continue;
      const line = [[-0.3, -0.05, 0.36], [0.6, 0.2, 0.34], [1.2, 0.55, 0.22], [1.65, 0.95, 0.05]]; for (let i = 0; i + 1 < line.length; i++) g.bar(DARK, [x + s * line[i][0], ridge(x) + line[i][1], 0], [x + s * line[i + 1][0], ridge(x) + line[i + 1][1], 0], line[i][2]);
    }
  }
  return g;
}

/** The shrine is a cross of pink pillars under white gables. All four sides are drawn alike. */
function drawShrine() {
  const g = shape(), PINK = "stone #c08b8c", LOW = "stone #b3796c", TILE = "slate #c06a2b", EDGE = "slate #2f6b4a", DARK = "paint #4a1f1c", RED = "paint #a8261f";
  const cross = (m, a, b, y0, y1) => { block(g, m, -a, a, y0, y1, -b, b); block(g, m, -b, b, y0, y1, -a, a); };
  cross(LOW, 2.9, 4.5, -1.5, 0.25); cross(LOW, 2.7, 4.3, 0.25, 0.6);
  block(g, DARK, -1.7, 1.7, 0.6, 3.7, -1.7, 1.7);
  cross(WHITE, 2.75, 4.35, 3.6, 3.8); cross(WHITE, 2.95, 4.6, 3.8, 4.1);
  sides(g, (s) => {
    for (const [x, z] of [[-2.35, 3.95], [2.35, 3.95], [-2.35, 2.35], [2.35, 2.35], [-1, 3.95], [1, 3.95]]) {
      s.box(PINK, x, z, 0.5, 0.5, 0.6, 3.62);
      for (const d of [-1, 1]) s.bar(GOLD, [x + d * 0.2, 2.9, z + 0.28], [x + d * 0.5, 3.6, z + 0.5], 0.1);
    }
    // A low wall with red panels on both sides of the steps, a red cloth, lanterns and white globes.
    for (const d of [-1, 1]) { const a = d < 0 ? -2.3 : 1, b = a + 1.3; block(s, LOW, a, b, 0.6, 1.3, 3.85, 4.05); block(s, RED, a + 0.3, b - 0.3, 0.75, 1.15, 3.83, 4.08); turned(s, "paint #c9312a", [[2.75, 0.1], [2.85, 0.24], [3.1, 0.27], [3.3, 0.22], [3.38, 0.1]], 12, d * 1.65, 4.2); turned(s, LAMP, [[3.05, 0.03], [3.12, 0.14], [3.25, 0.17], [3.38, 0.12], [3.45, 0.02]], 10, d * 2.35, 4.45); }
    block(s, RED, -0.8, 0.8, 3.05, 3.55, 3.7, 3.76);
    for (let i = 0; i < 3; i++) block(s, LOW, -0.9, 0.9, -1.5, 0.45 - i * 0.17, 4.3 + i * 0.3, 4.6 + i * 0.3);
    // A short roof across the front, under the gable.
    const hip = (m, k, y) => { const a = [[-3 + k, 4.12 + y + k * 0.4, 4.7 - k * 0.6], [3 - k, 4.12 + y + k * 0.4, 4.7 - k * 0.6], [2.45 - k * 0.8, 4.75 + y - k * 0.3, 3.75 + k * 0.4], [-2.45 + k * 0.8, 4.75 + y - k * 0.3, 3.75 + k * 0.4]]; s.quad(m, ...a); };
    hip(EDGE, 0, 0); hip(TILE, 0.28, 0.03); block(s, WHITE, -2.5, 2.5, 4.1, 4.95, 0.5, 3.75);
    // Two gables, one behind and above the other.
    for (const [out, half, eave, top] of [[4, 2.5, 4.9, 7.2], [2.6, 2.7, 5.4, 8.1]]) {
      for (const d of [-1, 1]) {
        const slope = (m, k, y) => { const q = [[d * (half - k * 0.75), eave + y + k * 0.85, out - k], [d * (half - k * 0.75), eave + y + k * 0.85, 0.3], [d * k * 0.6, top + y - k * 0.6, 0.3], [d * k * 0.6, top + y - k * 0.6, out - k]]; s.quad(m, ...(d > 0 ? q : q.reverse())); };
        slope(EDGE, 0, 0); slope(TILE, 0.3, 0.03);
        s.bar(WHITE, [d * half, eave + 0.05, out], [0, top + 0.1, out], 0.3, 0.34);
        for (let i = 0; i < 9; i++) { const k = (i + 0.5) / 9, x = d * half * (1 - k), y = eave + (top - eave) * k; s.tri(WHITE, [x - 0.14, y + 0.15, out], [x + 0.14, y + 0.15, out], [x + d * 0.12, y + 0.55, out]); s.tri(WHITE, [x + 0.14, y + 0.15, out], [x - 0.14, y + 0.15, out], [x + d * 0.12, y + 0.55, out]); }
        s.skin(WHITE, [[0, 0.2], [0.5, 0.17], [1.1, 0.09], [1.6, 0.01]].map(([y, r]) => rect(d * (half + 0.1 + y * 0.14), out, r * 2, r * 2, eave - 0.1 + y)), { base: true });
      }
      plate(s, WHITE, [[-half + 0.1, eave - 0.1], [half - 0.1, eave - 0.1], [0, top - 0.05]], out - 0.12, 0.1);
      s.skin(WHITE, [[-0.1, 0.24], [0.5, 0.2], [1.1, 0.1], [1.7, 0.01]].map(([y, r]) => rect(0, out + y * 0.05, r * 2, r * 2, top + y)), { base: true });
    }
    // A dark figure in the gable.
    plate(s, "paint #37302c", [[-0.22, 5.3], [0.22, 5.3], [0.22, 6], [0, 6.35], [-0.22, 6]], 4, 0.1); for (const x of [-0.75, 0.75]) plate(s, "paint #37302c", [[x - 0.12, 5.35], [x + 0.12, 5.35], [x, 5.65]], 3.95, 0.05);
  });
  turned(g, GOLD, [[7.6, 0.6], [8.2, 0.6], [8.3, 0.75], [8.6, 0.55], [9, 0.3], [9.5, 0.02]], 14);
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/nakhon-ratchasima.mjs.", OSM = "https://www.openstreetmap.org/way/", SEEN = "openly licensed photos on Wikimedia Commons";
/** `facing` is the compass direction of the front, from the outline on the map. A model is solid unless a road runs through it, so the gate brings the footpath along, at the height of the ground. */
const ALL = {
  monument: { draw: drawMonument, facing: 266, o: { id: "thao-suranari-monument", name: "Thao Suranari Monument", building: "w549315244", at: [14.97473, 102.098117], source: `${OSM}549315244`, notes: `${DRAWN} The terrace is the outline on the map. No published height was found that could be opened, so the statue, the pedestal, about 7.4 m in all, the shape and the colors are estimated from ${SEEN}.` } },
  gate: { draw: drawGate, facing: 266, o: { id: "chum-phon-gate", name: "Chum Phon Gate", building: "w549315243", replaces: ["w1445754369"], at: [14.974746, 102.098336], road: { height: 17.05, width: 2.6, ends: [[14.974721, 102.098287], [14.974729, 102.098389]], along: [[14.974721, 102.098287, 16.85], [14.974725, 102.098338, 17.05], [14.974729, 102.098389, 17.3]] }, source: `${OSM}549315243`, notes: `${DRAWN} The length and width are the outline on the map. No published height was found. The height of about 13 m, the shape and the colors are estimated from ${SEEN}.` } },
  tower: { draw: drawTower, facing: 180, o: { id: "terminal-21-korat-tower", name: "Terminal 21 Korat Tower", building: "n7196558957", at: [14.981118, 102.090024], source: "https://www.openstreetmap.org/node/7196558957", notes: `${DRAWN} The height of 110 m is from https://www.terminal21.co.th/korat/en/sky-deck-en/, taken as the height above the street with the mast. The widths are estimated from the proportions of the simple drawing on that page, and the colors are estimated.` } },
  hall: { draw: drawHall, facing: 183.7, o: { id: "wat-sala-loi", name: "Wat Sala Loi", building: "w460464456", at: [14.980707, 102.117124], source: `${OSM}460464456`, notes: `${DRAWN} The length and width are the outline on the map. No published height was found. The height of about 15 m, the shape and the colors are estimated from ${SEEN}. The north side is drawn like the south.` } },
  shrine: { draw: drawShrine, facing: 180, o: { id: "korat-city-pillar-shrine", name: "City Pillar Shrine", building: "w549397530", at: [14.974994, 102.106006], source: `${OSM}549397530`, notes: `${DRAWN} The plan is the outline on the map. No published height was found. The height of about 10 m, the shape and the colors are estimated from ${SEEN}. All four sides are drawn like the front.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "nakhon-ratchasima-"));
try {
  for (const [name, { draw, facing, o }] of Object.entries(ALL)) {
    if (only && only !== name) continue;
    const g = draw(), file = path(out, `${name}.glb`);
    writeFileSync(folder === "--test" ? path(by, `${name}.glb`) : file, glb(g));
    if (folder === "--test") { console.log(name, [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles"); continue; }
    // The front is drawn toward the south.
    await addLandmark(folder, file, { ...o, by, turn: facing - 180, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
