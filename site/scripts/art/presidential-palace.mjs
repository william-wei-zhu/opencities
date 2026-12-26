// The forecourt of the Presidential Palace in Warsaw: four stone lions, the monument to Prince Józef Poniatowski, the fence with its gates, hedges, flags and paving.
// Places come from OpenStreetMap. Sizes are measured on openly licensed photos, and the lions' height on GUGiK's surface model. The sculptures are drawn by eye from the photos.
// Run with: node site/scripts/art/presidential-palace.mjs. It follows the map's ground, so run it again after the ground changes.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { ShapeUtils, Vector2 } from "three";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { lightShape, packNear, repeated, sheetOf } from "../../../packages/opencities/src/builder/detail.mjs";
import { surfaceOf } from "../../../packages/opencities/src/builder/glb.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { folder, ground, hills, model, read } from "./map-kit.mjs";
import { abs, box, clamp, cut, egg, join, lighten, mesh, noise, rod, step } from "./sculpt.mjs";

const { PI, cos, sin, hypot, max, min, floor, atan2 } = Math;
// The middle of the monument. `u` runs from the street toward the palace, and `v` to the right, toward Hotel Bristol.
const MID = [304.69, 311.95], U = [0.8818, 0.4717], V = [0.4717, -0.8818];
const at = (u, v) => [MID[0] + u * U[0] + v * V[0], MID[1] + u * U[1] + v * V[1]], TO_PALACE = atan2(U[1], U[0]), TO_STREET = TO_PALACE + PI, TO_RIGHT = atan2(V[1], V[0]);
let seed = 7;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (list) => list[floor(chance() * list.length)];

const LION = "stone #c3b393", PLINTH = "stone #bcae90", DARK = "stone #3a3e40", SLAB = "stone #44484a", BRONZE = "metal #37342e", IRON = "metal #1d1f20", POST = "stone #c2b69c", GOLD = "gold #a98a4c", PALE = "stone #d9d6ce", STATUE = "stone #aaa496";
const LEAF = ["plain #34502a", "plain #385529", "plain #304a28"], FIR = ["plain #2f4a2a", "plain #324e2d", "plain #2c4628"], RED = ["plain #c3272c", "plain #d23a35", "plain #ab1f28"], WHITE = ["plain #eeebe2", "plain #dcdccb"];

// ---------------------------------------------------------------- sculpture
/** A lion lying down, 2.3 m long, looking along +x with its head turned to the right (+z). */
function lion() {
  const T = 0.6, ct = cos(T), st = sin(T), tail = [[-0.98, 0.66, 0.05], [-0.7, 0.74, 0.27], [-0.47, 0.6, 0.4], [-0.44, 0.36, 0.45], [-0.62, 0.17, 0.48], [-1.1, 0.06, 0.4]];
  const f = (x, y, z) => {
    let d = join(egg(x + 0.2, y - 0.42, z, 0.85, 0.37, 0.34), egg(x - 0.36, y - 0.47, z, 0.42, 0.44, 0.37), 0.15);
    d = join(d, egg(x + 0.75, y - 0.4, z, 0.38, 0.38, 0.36), 0.12);
    // Ribs, faintly.
    d += 0.007 * sin(x * 34) * step(0.35, 0.05, abs(x + 0.12)) * step(0.1, 0.3, abs(z));
    for (const s of [-1, 1]) {
      d = join(d, egg(x + 0.7, y - 0.37, z - s * 0.27, 0.36, 0.36, 0.19), 0.04);
      d = join(d, rod(x, y, z, [-0.6, 0.1, s * 0.4], [-0.28, 0.09, s * 0.41], 0.1, 0.08), 0.05);
      d = join(d, rod(x, y, z, [0.32, 0.38, s * 0.3], [0.62, 0.16, s * 0.31], 0.17, 0.13), 0.08);
      d = join(d, rod(x, y, z, [0.62, 0.15, s * 0.31], [1.02, 0.12, s * 0.27], 0.13, 0.1), 0.05);
      // Four toes on every paw.
      for (let i = 0; i < 4; i++) { const w = (i - 1.5) * 0.063; d = join(d, egg(x - 1.1 + 0.5 * w * w * 9, y - 0.085, z - s * 0.27 - w, 0.085, 0.085, 0.034), 0.008); d = join(d, egg(x + 0.2, y - 0.07, z - s * 0.41 - w, 0.08, 0.072, 0.034), 0.008); }
    }
    for (let i = 0; i + 1 < tail.length; i++) d = join(d, rod(x, y, z, tail[i], tail[i + 1], 0.045), 0.012);
    // From here on in the head's own direction: p forward, q to its right.
    const X = x - 0.5, p = X * ct + z * st, q = z * ct - X * st, h = y - 0.98;
    const round = atan2(q, h + 0.1), row = p * 13 + h * 2, lock = abs(sin(round * 6 + (floor(row) % 2) * 1.57 + sin(row) * 0.5)) * (0.35 + 0.65 * abs(sin(row * PI)));
    let mane = join(egg(p + 0.06, h - 0.02, q, 0.29, 0.35, 0.34), egg(X + 0.06, y - 0.68, z - 0.02, 0.33, 0.42, 0.36), 0.12);
    mane = join(mane, egg(p - 0.12, h + 0.36, q, 0.19, 0.27, 0.22), 0.08);
    d = join(d, mane - 0.06 * lock + 0.02, 0.02);
    let head = join(egg(p - 0.15, h - 0.05, q, 0.23, 0.225, 0.2), egg(p - 0.35, h + 0.075, q, 0.16, 0.115, 0.125), 0.07);
    head = join(head, rod(p, h, q, [0.2, 0.16, 0], [0.47, 0.0, 0], 0.085, 0.062), 0.04);
    head = join(head, egg(p - 0.38, h + 0.2, q, 0.105, 0.075, 0.095), 0.035);
    for (const s of [-1, 1]) {
      head = join(head, rod(p, h, q, [0.33, 0.145, s * 0.06], [0.24, 0.165, s * 0.17], 0.04, 0.03), 0.03);
      head = cut(head, egg(p - 0.35, h - 0.075, q - s * 0.115, 0.035, 0.035, 0.05), 0.03);
      head = join(head, egg(p - 0.317, h - 0.077, q - s * 0.108, 0.026, 0.024, 0.032), 0.006);
      head = join(head, egg(p - 0.4, h + 0.085, q - s * 0.075, 0.1, 0.07, 0.065), 0.03);
      head = min(head, cut(egg(p - 0.0, h - 0.21, q - s * 0.24, 0.05, 0.085, 0.075), egg(p - 0.055, h - 0.21, q - s * 0.25, 0.04, 0.055, 0.045), 0.02));
    }
    // The nose, and the line of the mouth.
    head = join(head, egg(p - 0.5, h + 0.02, q, 0.035, 0.035, 0.058), 0.012);
    head = cut(head, max(abs(h + 0.143 - 0.25 * q * q * 10) - 0.02, 0.3 - p, abs(q) - 0.125), 0.02);
    return max(join(d, head, 0.02), -y + 0.002);
  };
  return mesh(f, [-1.3, -0.04, -0.62, 1.28, 1.42, 0.72], 0.024, 0.008);
}

/** Prince Józef on his horse, 3.8 m tall, riding toward +x. */
function rider() {
  const chain = (x, y, z, list, k) => { let d = 9; for (let i = 0; i + 1 < list.length; i++) d = join(d, rod(x, y, z, list[i].slice(0, 3), list[i + 1].slice(0, 3), list[i][3], list[i + 1][3]), k); return d; };
  const f = (x, y, z) => {
    let d = join(egg(x, y - 1.75, z, 1.0, 0.47, 0.41), egg(x - 0.68, y - 1.82, z, 0.44, 0.52, 0.37), 0.16);
    d = join(d, egg(x + 0.76, y - 1.86, z, 0.5, 0.47, 0.41), 0.16);
    const flat = z * 1.35;
    let neck = chain(x, y, flat, [[0.72, 2.0, 0, 0.42], [1.05, 2.5, 0, 0.29], [1.26, 2.86, 0, 0.19]], 0.12);
    // The mane lies on the crest and falls to the right.
    const comb = 0.02 * sin(y * 17 - x * 9 + z * 24);
    neck = join(neck, chain(x, y, z, [[0.42, 2.4, 0.05, 0.08], [0.68, 2.78, 0.07, 0.13], [0.98, 3.05, 0.05, 0.12], [1.24, 3.1, 0.02, 0.08], [1.38, 2.96, 0, 0.05]], 0.05) + comb, 0.04);
    d = join(d, neck, 0.14);
    let head = chain(x, y, z, [[1.28, 2.92, 0, 0.17], [1.46, 2.62, 0, 0.13], [1.62, 2.34, 0, 0.09]], 0.06);
    head = join(head, egg(x - 1.36, y - 2.7, z, 0.17, 0.19, 0.12), 0.05); head = join(head, egg(x - 1.64, y - 2.31, z, 0.09, 0.1, 0.085), 0.03);
    head = cut(head, max(abs(y - 2.29 + (x - 1.6) * 0.6) - 0.012, 1.55 - x), 0.015);
    for (const s of [-1, 1]) { head = min(head, rod(x, y, z, [1.24, 3.02, s * 0.08], [1.29, 3.24, s * 0.1], 0.05, 0.012)); head = join(head, egg(x - 1.43, y - 2.78, z - s * 0.105, 0.045, 0.035, 0.03), 0.015); head = cut(head, egg(x - 1.7, y - 2.34, z - s * 0.05, 0.02, 0.028, 0.02), 0.015); }
    d = join(d, head, 0.06);
    const hoof = (a, z0, y0 = 0) => rod(x, y, z, [a, y0 + 0.15, z0], [a + 0.05, y0 + 0.045, z0], 0.065, 0.095);
    const leg = (list) => { d = join(d, chain(x, y, z, list, 0.05), 0.09); };
    leg([[0.7, 1.6, -0.21, 0.2], [0.72, 0.92, -0.2, 0.095], [0.71, 0.84, -0.2, 0.1], [0.7, 0.25, -0.2, 0.06], [0.72, 0.17, -0.2, 0.075]]); d = join(d, hoof(0.74, -0.2), 0.03);
    leg([[0.74, 1.6, 0.21, 0.21], [1.24, 1.36, 0.21, 0.11], [1.3, 1.3, 0.21, 0.105], [1.2, 0.78, 0.21, 0.06], [1.18, 0.7, 0.21, 0.072]]); d = join(d, rod(x, y, z, [1.17, 0.66, 0.21], [1.26, 0.53, 0.21], 0.065, 0.09), 0.03);
    leg([[-0.8, 1.7, -0.2, 0.32], [-0.52, 1.2, -0.23, 0.18], [-0.84, 0.8, -0.23, 0.095], [-0.86, 0.72, -0.23, 0.09], [-0.7, 0.25, -0.23, 0.062], [-0.68, 0.17, -0.23, 0.075]]); d = join(d, hoof(-0.65, -0.23), 0.03);
    leg([[-0.82, 1.7, 0.2, 0.32], [-0.72, 1.2, 0.23, 0.18], [-1.16, 0.84, 0.23, 0.095], [-1.19, 0.76, 0.23, 0.09], [-1.14, 0.25, 0.23, 0.062], [-1.12, 0.17, 0.23, 0.075]]); d = join(d, hoof(-1.09, 0.23), 0.03);
    d = join(d, chain(x, y, z, [[-1.18, 2.08, 0, 0.09], [-1.42, 1.98, 0, 0.11], [-1.58, 1.5, 0, 0.14], [-1.68, 0.95, 0, 0.12], [-1.82, 0.52, 0, 0.03]], 0.06) + 0.016 * sin((x * 0.3 + z) * 46), 0.05);
    // The rider: a tunic, bare legs in sandals, a short cloak over the left shoulder.
    const fold = 0.02 * sin(z * 26 + x * 14 + y * 5);
    let r = join(egg(x - 0.05, y - 2.42, z, 0.28, 0.24, 0.27), rod(x, y, z, [0.05, 2.5, 0], [0.12, 2.95, 0], 0.22, 0.24), 0.1);
    r = join(r, egg(x - 0.12, y - 3.05, z, 0.19, 0.17, 0.35), 0.08);
    r = join(r, egg(x - 0.18, y - 2.27, z, 0.4, 0.15, 0.44) + fold, 0.06);
    for (const s of [-1, 1]) { r = join(r, chain(x, y, z, [[0.12, 2.34, s * 0.28, 0.17], [0.52, 2.06, s * 0.48, 0.115], [0.5, 1.92, s * 0.51, 0.11], [0.36, 1.42, s * 0.52, 0.065]], 0.04), 0.05); r = join(r, rod(x, y, z, [0.36, 1.36, s * 0.52], [0.6, 1.27, s * 0.55], 0.065, 0.045), 0.03); }
    r = join(r, chain(x, y, z, [[0.12, 3.06, 0.36, 0.12], [0.36, 2.97, 0.62, 0.085], [0.74, 3.02, 0.76, 0.062], [0.84, 3.03, 0.79, 0.065]], 0.04), 0.05);
    r = join(r, chain(x, y, z, [[0.12, 3.05, -0.36, 0.125], [0.02, 2.7, -0.5, 0.09], [0.36, 2.62, -0.28, 0.062], [0.46, 2.62, -0.2, 0.065]], 0.04), 0.05);
    r = join(r, chain(x, y, z, [[0.13, 3.14, 0, 0.095], [0.16, 3.36, 0, 0.08]], 0.03), 0.05);
    r = join(r, egg(x - 0.19, y - 3.51, z, 0.135, 0.18, 0.115), 0.03); r = join(r, egg(x - 0.32, y - 3.5, z, 0.028, 0.045, 0.02), 0.02);
    const curls = 0.018 * sin(x * 60) * sin(y * 55) * sin(z * 60); r = join(r, max(egg(x - 0.15, y - 3.58, z, 0.165, 0.19, 0.15) + curls, x - 0.27 - (y - 3.62) * 0.4), 0.015);
    let cloak = chain(x, y, z, [[0.0, 3.1, -0.2, 0.17], [-0.16, 2.7, -0.3, 0.21], [-0.34, 2.25, -0.36, 0.2], [-0.52, 1.8, -0.42, 0.13], [-0.6, 1.55, -0.42, 0.05]], 0.08);
    cloak = join(cloak, chain(x, y, z, [[-0.02, 3.08, 0.12, 0.14], [-0.16, 2.6, 0.08, 0.19], [-0.42, 2.25, 0.12, 0.14]], 0.08), 0.08);
    r = join(r, cloak + 0.022 * sin(x * 30 + z * 22 - y * 6), 0.03);
    return min(join(d, r, 0.025), box(x + 0.1, y - 0.005, z, 1.25, 0.03, 0.4, 0.01));
  };
  return mesh(f, [-1.98, -0.04, -0.75, 1.84, 3.86, 0.96], 0.034, 0.011);
}

/** Someone in long robes for the edge of the roof, 2.3 m tall with the block below, looking toward +x. `way` changes the pose. */
function robed(way) {
  const s = way % 2 ? -1 : 1, up = way > 1, f = (x, y, z) => {
    let d = egg(x + 0.02 * sin(y * 3), y - 0.75, z - s * 0.05 * (1 - y), 0.25, 0.75, 0.29) + 0.022 * sin(atan2(z, x) * 9 + y * 2.4) * clamp((1.5 - y) * 2);
    d = join(d, egg(x, y - 1.42, z, 0.17, 0.34, 0.25), 0.14); d = join(d, rod(x, y, z, [0, 1.65, 0], [0.02, 1.86, 0], 0.075), 0.05); d = join(d, egg(x - 0.03, y - 1.99, z, 0.12, 0.155, 0.11), 0.03);
    d = join(d, rod(x, y, z, [0, 1.6, 0.22 * s], [-0.04, 1.28, 0.36 * s], 0.085, 0.065), 0.05); d = join(d, rod(x, y, z, [-0.04, 1.28, 0.36 * s], [0.18, 1.12, 0.18 * s], 0.065, 0.05), 0.04);
    d = join(d, rod(x, y, z, [0, 1.6, -0.22 * s], [0.08, 1.32, -0.36 * s], 0.085, 0.065), 0.05); d = join(d, rod(x, y, z, [0.08, 1.32, -0.36 * s], up ? [0.24, 1.72, -0.4 * s] : [0.24, 1.28, -0.12 * s], 0.065, 0.05), 0.04);
    return min(d, box(x, y - 0.06, z, 0.32, 0.08, 0.32, 0.01));
  };
  return mesh(f, [-0.5, -0.06, -0.6, 0.5, 2.25, 0.6], 0.05);
}
/** A leafy capital for a flat pilaster, 1 m wide and 0.85 m high, with its back at x = 0. */
const capital = () => mesh((x, y, z) => {
  let d = egg(x - 0.02, y - 0.75, z, 0.25 + 0.1 * y, 1.0, 0.33 + 0.12 * y);
  for (const [n, y0, h, r] of [[4, 0.02, 0.32, 0.37], [3, 0.26, 0.34, 0.4]]) for (let i = 0; i < n; i++) { const w = ((i - (n - 1) / 2) / n) * 0.86; d = join(d, rod(x, y, z, [r - 0.17, y0, w], [r - 0.12, y0 + h * 0.8, w], 0.075, 0.09), 0.015); d = join(d, egg(x - r + 0.05, y - y0 - h, z - w, 0.075, 0.05, 0.075), 0.02); }
  for (const s of [-1, 1]) d = join(d, cut(egg(x - 0.3, y - 0.66, z - s * 0.4, 0.13, 0.13, 0.13), egg(x - 0.42, y - 0.66, z - s * 0.44, 0.06, 0.045, 0.045), 0.02), 0.02);
  return max(min(d, box(x - 0.17, y - 0.81, z, 0.23, 0.045, 0.5, 0.01)), -y, y - 0.86, -x);
}, [-0.02, -0.02, -0.56, 0.5, 0.88, 0.56], 0.028);
/** A framed relief of two winged figures, 1.2 m wide and 0.8 m high. The figures are only hinted at, as they are too small to see on the photos. */
const relief = () => mesh((x, y, z) => {
  let d = min(box(x, y, z, 0.03, 0.4, 0.6, 0.005), max(box(x, y, z, 0.07, 0.42, 0.62, 0.01), -box(x, y, z, 0.2, 0.36, 0.56, 0.01)));
  for (const s of [-1, 1]) { const w = z * s; d = join(d, egg(x - 0.03, y - 0.2, w - 0.1, 0.06, 0.065, 0.055), 0.02); for (const [a, b, r] of [[[0.03, 0.12, 0.13], [0.03, -0.08, 0.22], 0.06], [[0.03, -0.08, 0.22], [0.03, -0.28, 0.1], 0.04], [[0.03, -0.08, 0.24], [0.03, -0.27, 0.36], 0.04], [[0.03, 0.1, 0.17], [0.03, 0.26, 0.44], 0.05], [[0.03, 0.08, 0.2], [0.03, 0.1, 0.48], 0.045], [[0.03, 0.12, 0.1], [0.03, -0.02, 0.0], 0.03]]) d = join(d, rod(x, y, w, a, b, r, r * 0.7), 0.02); }
  return max(d, -x);
}, [-0.02, -0.46, -0.66, 0.16, 0.46, 0.66], 0.03);
const simple = async (part, error) => lighten({ ...part, name: "part", color: Array.from({ length: part.position.length / 3 }, () => [1, 1, 1]) }, error);
const mirrored = (p) => ({ position: p.position.map((v, i) => (i % 3 === 2 ? -v : v)), normal: p.normal.map((v, i) => (i % 3 === 2 ? -v : v)), index: p.index.flatMap((v, i) => (i % 3 ? [] : [v, p.index[i + 2], p.index[i + 1]])) });

// ---------------------------------------------------------------- on the ground
const CELL = (2 * hills.half) / (hills.across - 1) / (hills.fine?.across ?? 1), GAP = 0.0007;
const clip = (ring, f) => { const out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = f(p), b = f(q); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b))); }); return out; };
/** Cuts a triangle along the ground's own cells, so what lies on the ground bends where it does. */
function cells(three) {
  const cx = ([x]) => (x + hills.half) / CELL, cy = ([, y]) => (hills.half - y) / CELL, c = three.map(cx), r = three.map(cy), out = [];
  for (let i = floor(min(...c)); i <= floor(max(...c)); i++) for (let j = floor(min(...r)); j <= floor(max(...r)); j++) {
    let ring = three;
    for (const f of [(p) => cx(p) - i, (p) => i + 1 - cx(p), (p) => cy(p) - j, (p) => j + 1 - cy(p)]) if (ring.length) ring = clip(ring, f);
    if (ring.length < 3) continue;
    const across = (p) => cx(p) - i + cy(p) - j - 1;
    for (const f of [across, (p) => -across(p)]) { const piece = clip(ring, f); if (piece.length > 2) out.push(piece); }
  }
  return out;
}
/** Lays a flat shape over the ground. With a picture, `uv` turns a point into a spot on it. */
function drape(m, pictured, name, ring, lift, uv) {
  const tiles = (piece) => { if (!uv) return [piece]; const q = piece.map(uv), out = [], [a, b] = [0, 1].map((j) => [floor(min(...q.map((p) => p[j])) + 1e-6), floor(max(...q.map((p) => p[j])) - 1e-6)]); for (let i = a[0]; i <= a[1]; i++) for (let j = b[0]; j <= b[1]; j++) { let r = piece; for (const f of [(p) => uv(p)[0] - i - GAP, (p) => i + 1 - GAP - uv(p)[0], (p) => uv(p)[1] - j - GAP, (p) => j + 1 - GAP - uv(p)[1]]) if (r.length) r = clip(r, f); if (r.length > 2) out.push(r); } return out; };
  for (const t of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(...p)), [])) for (const piece of cells(t.map((i) => ring[i])).flatMap(tiles)) for (let i = 1; i + 1 < piece.length; i++) {
    let three = [piece[0], piece[i], piece[i + 1]];
    const [a, b, c] = three, turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (abs(turn) < 1e-4) continue;
    if (turn < 0) three = [a, c, b];
    const p = three.map(([x, y]) => [x, m.low(x, y) + lift, -y]);
    if (uv) pictured.push({ picture: name, p, uv: three.map(uv) }); else m.s.tri(name, ...p);
  }
}

/** Letters for the monument, as strokes on a grid 4 wide and 6 high. */
const GLYPHS = { K: "00 06|46 03 40", S: "01 10 30 41 42 33 13 04 05 16 36 45", I: "20 26", Ą: "00 26 40|12 32|40 3a", Ż: "06 46 00 40|27 28", Ę: "46 06 00 40|03 33|40 3a", J: "46 41 30 10 01", Ó: "10 01 05 16 36 45 41 30 10|27 38", Z: "06 46 00 40", E: "46 06 00 40|03 33", F: "00 06 46|03 33", P: "00 06 36 45 44 33 03", O: "10 01 05 16 36 45 41 30 10", N: "00 06 40 46", A: "00 26 40|12 32", T: "20 26|06 46", W: "06 10 24 30 46", 1: "14 26 20", 7: "06 46 10", 6: "36 03 01 10 30 41 42 33 03", 3: "05 16 36 45 44 33 42 41 30 10 01|33 13", 8: "13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33", "-": "13 33" };
const write = (s, name, text, tall, f) => [...text].forEach((c, i) => (GLYPHS[c] ?? "").split("|").filter(Boolean).forEach((line) => { const p = line.split(" ").map(([a, b]) => f(((i - (text.length - 1) / 2) * 5.6 + +a - 2) * (tall / 6), (b === "a" ? -1 : +b) * (tall / 6))); for (let j = 1; j < p.length; j++) s.bar(name, p[j - 1], p[j], tall * 0.13, 0.02); }));

function monument(m, bodies, parts, light) {
  const { s, k } = m, corners = [[-3.2, -2.05], [3.2, -2.05], [3.2, 2.05], [-3.2, 2.05]], low = min(...corners.map((c) => m.low(...at(...c)))), base = max(...corners.map((c) => m.low(...at(...c)))) + 0.2;
  const ring = (u, v) => [[-u, -v], [u, -v], [u, v], [-u, v]].map((c) => at(...c));
  m.block(SLAB, ring(3.2, 2.05), low - 0.4, base + 0.5); m.block(DARK, ring(1.95, 1.18), base + 0.45, base + 3.95);
  if (light) { bodies.push({ name: BRONZE, part: parts.far, spot: at(0, 0), y: base + 3.95, facing: TO_STREET }); return; }
  // Joints between the slabs of granite, three rows high.
  const joint = "stone #23282a", rows = [0.5, 1.72, 2.92, 3.95];
  for (const [side, long, deep] of [[0, 1.18, 1.95], [1, 1.95, 1.18], [2, 1.18, 1.95], [3, 1.95, 1.18]]) {
    const f = (a, y, d) => { const [u, v] = [[-deep - d, a], [a, deep + d], [deep + d, -a], [-a, -deep - d]][side], p = at(u, v); return [p[0], base + y, -p[1]]; };
    for (const y of rows.slice(1, 3)) s.bar(joint, f(-long, y, 0), f(long, y, 0), 0.02, 0.012);
    for (let r = 0; r < 3; r++) { const n = side % 2 ? 5 - (r % 2) : 2 + (r % 2), e = r % 2 ? 0 : 0.12; for (let i = 1; i < n; i++) { const a = -long + (2 * long * i) / n + e; s.bar(joint, f(a, rows[r], 0), f(a, rows[r + 1], 0), 0.02, 0.012); } }
    if (side === 0) ["KSIĄŻĘ", "JÓZEF", "PONIATOWSKI", "1763-1813"].forEach((t, i) => write(s, GOLD, t, 0.11, (a, y) => f(a, 2.52 - i * 0.18 + y, 0.012)));
  }
  bodies.push({ name: BRONZE, part: parts.rider, spot: at(0, 0), y: base + 3.95, facing: TO_STREET });
  // The sword and the reins are too thin for the sculpted mesh.
  const own = ([x, y, z]) => { const c = cos(TO_STREET), d = sin(TO_STREET), q = at(0, 0); return [q[0] + x * c + z * d, base + 3.95 + y, -q[1] + z * c - x * d]; };
  s.bar(BRONZE, own([0.8, 3.03, 0.77]), own([1.62, 3.12, 1.0]), 0.02, 0.055); s.bar(BRONZE, own([0.88, 2.94, 0.79]), own([0.88, 3.12, 0.8]), 0.05, 0.03);
  for (const z of [-0.1, 0.1]) { s.bar(BRONZE, own([1.6, 2.38, z]), own([1.0, 2.5, z * 2.6]), 0.015, 0.03); s.bar(BRONZE, own([1.0, 2.5, z * 2.6]), own([0.44, 2.63, -0.2]), 0.015, 0.03); }
}

/** A chain of flat links that hangs between two points. */
function chainOf(s, a, b, sag, phone) {
  const n = Math.round(hypot(b[0] - a[0], b[2] - a[2]) / 0.17), spot = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  if (phone) { for (let i = 0; i < 6; i++) s.bar(IRON, spot(i / 6), spot((i + 1) / 6), 0.09); return; }
  for (let i = 0; i < n; i++) s.bar(IRON, spot((i - 0.12) / n), spot((i + 1.12) / n), i % 2 ? 0.075 : 0.028, i % 2 ? 0.028 : 0.075);
}
/** A clipped plant: a grid of points with a little unevenness, in a few greens. */
function leafy(s, colors, grid) { for (let i = 0; i + 1 < grid.length; i++) for (let j = 0; j + 1 < grid[i].length; j++) s.quad(pick(colors), grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]); }
function flowers(m, colors, u, v, wide, long, n, high = 0.32) {
  for (let i = 0; i < n; i++) { const p = at(u + (chance() - 0.5) * long, v + (chance() - 0.5) * wide), y = m.low(...p), h = high * (0.7 + chance() * 0.6); m.k.square(chance() < 0.3 ? pick(LEAF) : pick(colors), ...p, [[0.09, y], [0.13, y + h * 0.7], [0.04, y + h]], chance() * 90); }
}

/** Everything on the forecourt. A phone gets fewer and thicker bars, because thin ones would be lost when its file is made smaller. */
async function court(parts, phone = false) {
  seed = 7;
  const m = model(MID), { s, k } = m, bodies = [], pictured = [], pictures = [], y = (u, v) => m.low(...at(u, v)), P = (u, v, h) => { const p = at(u, v); return [p[0], h, -p[1]]; }, quad = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((c) => at(...c));
  const into = ([x, n]) => [(x - MID[0]) * U[0] + (n - MID[1]) * U[1], (x - MID[0]) * V[0] + (n - MID[1]) * V[1]];
  const add = async (svg) => { const { data, info } = await sharp(Buffer.from(svg)).png({ palette: true, colours: 24 }).toBuffer({ resolveWithObject: true }), stats = await sharp(data).flatten({ background: "#888" }).stats(), p = { index: pictures.length, data, w: info.width, h: info.height, mean: stats.channels.slice(0, 3).reduce((c, q) => c * 256 + Math.round(q.mean), 0) }; pictures.push(p); return p; };
  const N = 512, stones = (rows, across, joint, tone, off) => { let t = `<rect width="${N}" height="${N}" fill="${joint}"/>`; const h = N / rows, w = N / across; for (let r = 0; r < rows; r++) for (let i = 0; i < across; i++) { const x = (i + (r % 2) * off) * w, fill = tone(); for (const e of x + w > N ? [x, x - N] : [x]) t += `<rect x="${(e + 0.9).toFixed(1)}" y="${(r * h + 0.9).toFixed(1)}" width="${(w - 1.8).toFixed(1)}" height="${(h - 1.8).toFixed(1)}" rx="${across > 12 ? 2.5 : 0}" fill="${fill}"/>`; } return `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${t}</svg>`; };
  const grey = (c, d, warm) => () => { const v = c + (chance() - 0.5) * d; return `rgb(${[v + warm, v, v - warm].map(Math.round)})`; };
  const setts = await add(stones(26, 22, "#75726b", grey(150, 44, 4), 0.5)), yard = await add(stones(26, 22, "#837d70", grey(166, 36, 8), 0.5)), slabs = await add(stones(6, 4, "#98968f", grey(192, 20, 3), 0.5));
  const tiled = (size) => (p) => into(p).map((v) => v / size + 100);
  // The square in front, and the yard behind the fence with its lines of red stone.
  drape(m, pictured, setts, [[-20, -24.4], [17.6, -23.4], [17, 24.9], [-20, 23.6]].map((c) => at(...c)), 0.05, tiled(3));
  drape(m, pictured, yard, [[17.6, -25.2], [75.4, -22.9], [73.2, 29.3], [17, 25.8]].map((c) => at(...c)), 0.05, tiled(phone ? 4 : 3));
  const flat = (name, u0, u1, v0, v1, lift) => drape(m, pictured, name, quad(u0, u1, v0, v1), lift);
  for (let i = -5; i <= 6; i++) flat("stone #8d6a5e", 21.5, 73, i * 3.5 + 1.7, i * 3.5 + 1.98, 0.085);
  // Bands of pale and dark granite around the monument, a ring under every bowl of flowers, and the low step it stands on.
  drape(m, pictured, slabs, quad(-10.6, 9.8, -8.9, 8.9), 0.065, tiled(3.2));
  for (const [a, w] of [[0.15, 0.22], [1.55, 0.22], [2.05, 0.22]]) { const [u0, u1, v0, v1] = [-10.6 + a, 9.8 - a, -8.9 + a, 8.9 - a], c = "stone #5d6061"; flat(c, u0, u0 + w, v0, v1, 0.08); flat(c, u1 - w, u1, v0, v1, 0.08); flat(c, u0 + w, u1 - w, v0, v0 + w, 0.08); flat(c, u0 + w, u1 - w, v1 - w, v1, 0.08); }
  const step0 = quad(-6.6, 6.2, -6.2, 6.2), top = max(...step0.map((p) => m.low(...p))) + 0.16;
  m.block("stone #a5a49f", step0, top - 0.75, top, { cap: false });
  { const n = 8; for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const [u0, u1, v0, v1] = [-6.6 + (12.8 * i) / n, -6.6 + (12.8 * (i + 1)) / n, -6.2 + (12.4 * j) / 8, -6.2 + (12.4 * (j + 1)) / 8]; const c = quad(u0, u1, v0, v1).map(([x, q]) => [x, top, -q]), uv = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [(a * 0.5 + (i % 2) * 0.5) * 0.998 + 0.001, (b * 0.5 + (j % 2) * 0.5) * 0.998 + 0.001]); for (const t of [[0, 2, 1], [0, 3, 2]]) pictured.push({ picture: slabs, p: t.map((e) => c[e]), uv: t.map((e) => uv[e]) }); } }
  for (const [u, v] of [[-9.1, -7.4], [-9.1, 7.4], [8.3, -7.4], [8.3, 7.4]]) {
    const p = at(u, v), h = m.low(...p); for (const [name, r, lift] of [["stone #5d6061", 1.35, 0.1], ["stone #b9b6ad", 1.12, 0.12]]) drape(m, pictured, name, Array.from({ length: 28 }, (_, i) => [p[0] + r * cos((i / 14) * PI), p[1] + r * sin((i / 14) * PI)]), lift);
    k.turned("stone #3f4243", ...p, [[0.3, h], [0.32, h + 0.16], [0.5, h + 0.22], [0.68, h + 0.42], [0.74, h + 0.6], [0.8, h + 0.62], [0.8, h + 0.68], [0.7, h + 0.68]], 20);
    for (let i = 0; i < (phone ? 36 : 90); i++) { const t = chance() * 2 * PI, r = 0.72 * Math.sqrt(chance()), q = [p[0] + r * cos(t), p[1] + r * sin(t)], e = h + 0.62 + 0.24 * (1 - (r / 0.8) ** 2); k.square(chance() < 0.25 ? pick(LEAF) : pick(RED), ...q, [[0.07, e], [0.1, e + 0.1], [0.03, e + 0.16]], chance() * 90); }
  }
  monument(m, bodies, parts);

  // The four lions lie in pairs beside the two ways in. Those of a pair face each other and look at the street.
  const LINE = -19.2, tops = [];
  for (const [v, way] of [[-20.17, 1], [-12.9, -1], [11.37, 1], [18.65, -1]]) {
    const u = LINE - (v > 0 ? 0.1 : 0), low = min(y(u, v - 1.2), y(u, v + 1.2)), h = max(y(u, v - 1.2), y(u, v + 1.2)) + 1.0, r = (d, e) => quad(u - 0.55 - d, u + 0.55 + d, v - 1.21 - e, v + 1.21 + e);
    m.block(PLINTH, r(0.05, 0.05), low - 0.4, low + 0.12); m.block(PLINTH, r(0, 0), low, h - 0.2); m.block("stone #c6b999", r(0.03, 0.03), h - 0.2, h - 0.09, { base: true }); m.block("stone #b5a687", r(-0.03, -0.03), h - 0.09, h);
    bodies.push({ name: LION, part: way > 0 ? parts.lion : parts.other, spot: at(u, v), y: h - 0.01, facing: way > 0 ? TO_RIGHT : TO_RIGHT + PI }); tops.push([u, v, h]);
  }
  // Six stone posts between the pairs, with heavy chains from one to the next and across the ways in.
  const posts = Array.from({ length: 6 }, (_, i) => -11.7 + 0 + ((i + 1) * 21.86) / 7);
  for (const v of posts) { const p = at(LINE - 0.5, v), h = m.low(...p); k.turned(POST, ...p, [[0.24, h - 0.3], [0.24, h + 0.9], [0.23, h + 0.93], [0.225, h + 1.02], [0.18, h + 1.14], [0.1, h + 1.21], [0.01, h + 1.235]], 18); }
  const hook = (v, h = 0.86) => P(LINE - 0.5, v, y(LINE - 0.5, v) + h), spans = [[-11.68, posts[0] - 0.24], ...posts.slice(0, -1).map((v, i) => [v + 0.24, posts[i + 1] - 0.24]), [posts[5] + 0.24, 10.16], [-18.95, -14.12], [12.58, 17.42]];
  for (const [a, b] of spans) chainOf(s, hook(a), hook(b), b - a > 4 ? 0.5 : 0.4, phone);
  // Low panels close the gaps between the outer lions and the wings.
  for (const [a, b] of [[-23, -21.45], [19.95, 21.8]]) { chainOf(s, hook(a), hook(b), 0.2, phone); }

  // The memorial of the Smolensk air disaster: three pale tablets on dark feet.
  for (const [v, w, h] of [[-2.15, 0.95, 1.12], [-1.05, 0.78, 1.42], [0.05, 0.95, 1.12]]) { const g = y(-17.9, v); m.block("stone #2f3335", quad(-18.05, -17.8, v - w * 0.36, v + w * 0.36), g - 0.2, g + 0.36); m.block("stone #dcd8cd", quad(-18.02, -17.92, v - w / 2, v + w / 2), g + 0.22, g + h, { base: true }); if (w < 0.9) { s.bar("stone #4a4a48", P(-18.03, v, g + 1.16), P(-18.03, v, g + 1.34), 0.015, 0.015); s.bar("stone #4a4a48", P(-18.03, v - 0.05, g + 1.28), P(-18.03, v + 0.05, g + 1.28), 0.015, 0.015); } }

  // Two clipped hedges with flowers on the monument's side.
  for (const [side, v0, v1] of [[-1, -13.35, -12.45], [1, 12.2, 13.1]]) {
    const n = phone ? 40 : 130, across = [[v0, 0], [v0, 0.5], [v0, 0.95], [(v0 + v1) / 2, 1], [v1, 0.95], [v1, 0.5], [v1, 0]], grid = across.map(([v, h]) => Array.from({ length: n + 1 }, (_, i) => { const u = -12.1 + (24.9 * i) / n, j = () => (chance() - 0.5) * 0.07; return P(u + j(), v + j(), y(u, v) + (h ? h + j() : -0.1)); }));
    leafy(s, LEAF, grid); for (const e of [0, n]) { const g = grid.map((r) => r[e]), c = P(-12.1 + (24.9 * e) / n, (v0 + v1) / 2, g[0][1]); for (let i = 0; i + 1 < g.length; i++) s.tri(LEAF[0], c, ...(e ? [g[i], g[i + 1]] : [g[i + 1], g[i]])); }
    const bed = side < 0 ? [v1, v1 + 0.75] : [v0 - 0.75, v0]; flat("plain #4a3b2b", -12, 12.7, ...bed, 0.07);
    flowers(m, RED, 0.35, (bed[0] + bed[1]) / 2, 0.6, 24, phone ? 150 : 330); flowers(m, WHITE, 0.35, side < 0 ? bed[1] - 0.12 : bed[0] + 0.12, 0.16, 24, phone ? 50 : 120, 0.24);
  }

  // The iron fence on its low wall, with a lawn and flowers on both sides, and two gates between stone pillars with a ball on top.
  const line = (v) => 18.27 - ((v + 15.25) / 31.69) * 1.26, F = (v, h, d = 0) => P(line(v) + d, v, h);
  drape(m, pictured, "plain #6d8a48", [[14.1, -11.9], [20.7, -11.6], [20.2, 13.2], [13.9, 13.2]].map((c) => at(...c)), 0.075);
  for (const [d, c, n] of [[-1.5, WHITE, 170], [-0.7, RED, 170], [1.1, WHITE, 120], [1.7, RED, 120]]) for (let i = 0; i < (phone ? n / 2 : n); i++) { const v = -11.4 + chance() * 24, p = at(line(v) + d + (chance() - 0.5) * 0.5, v), h = m.low(...p); k.square(chance() < 0.35 ? pick(LEAF) : pick(c), ...p, [[0.09, h], [0.14, h + 0.22], [0.04, h + 0.32]], chance() * 90); }
  const run = (a, b, foot, open = 0) => {
    const n = Math.round((b - a) / (phone ? 0.4 : 0.15)), thick = phone ? 0.07 : 0.024;
    if (foot) { const c = [[a, -0.17], [b, -0.17], [b, 0.17], [a, 0.17]].map(([v, d]) => at(line(v) + d, v)), g = min(y(line(a), a), y(line(b), b)), t = max(y(line(a), a), y(line(b), b)); m.block("stone #b7ab92", c, g - 0.3, t + 0.42); }
    const h = (v) => y(line(v), v), b0 = foot ? 0.42 : 0.08;
    for (let i = 0; i <= n; i++) { const v = a + ((b - a) * i) / n, wide = !phone && i % 16 === 0 && foot ? 0.055 : thick, high = 2.5 + (open ? open * sin((i / n) * PI) : 0), [x, , z] = F(v, 0); s.bar(IRON, F(v, h(v) + b0), F(v, h(v) + high + (phone ? 0.15 : 0)), wide); if (!phone) k.square(IRON, x, -z, [[0.035, h(v) + high], [0.005, h(v) + high + 0.17]], 45); }
    for (const e of foot ? [0.55, 2.25, 2.4] : [0.15, 1.1, 2.25, 2.4]) s.bar(IRON, F(a, h(a) + e), F(b, h(b) + e), phone ? 0.07 : 0.035);
  };
  const pillars = [-17.85, -12.66, 13.96, 18.95];
  for (const v of pillars) { const p = at(line(v), v), h = m.low(...p), turn = (TO_PALACE * 180) / PI; k.square(POST, ...p, [[0.36, h - 0.3], [0.36, h + 0.35], [0.31, h + 0.42]], turn); k.turned(POST, ...p, [[0.29, h + 0.4], [0.3, h + 0.52], [0.25, h + 0.58], [0.25, h + 1.5], [0.27, h + 1.52], [0.27, h + 1.58], [0.24, h + 1.6], [0.23, h + 2.75], [0.27, h + 2.8]], 18); k.square(POST, ...p, [[0.27, h + 2.8], [0.38, h + 2.92], [0.38, h + 3.02], [0.2, h + 3.1]], turn); k.turned(POST, ...p, [[0.16, h + 3.08], [0.1, h + 3.2], [0.12, h + 3.24], [0.2, h + 3.33], [0.22, h + 3.44], [0.19, h + 3.56], [0.1, h + 3.64], [0.01, h + 3.66]], 14); }
  run(-22.6, -18.1, true); run(-12.4, 13.7, true); run(19.2, 23.7, true);
  for (const [a, b] of [[-17.6, -15.3], [-15.2, -12.9], [14.2, 16.4], [16.5, 18.7]]) run(a, b, false, 0.18);

  // Two tall clipped thujas, a small tree, three masts with flags and a taller one without.
  for (const [u, v, r, h] of [[14.7, -10.6, 1.45, 4.7], [14.6, 11.2, 1.45, 4.7]]) { const g = y(u, v), n = phone ? 20 : 44, rows = phone ? 14 : 30, rings = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows, w = r * (t < 0.12 ? 0.8 + t * 1.6 : cos(clamp((t - 0.35) / 0.65) * PI * 0.5) ** 0.55); return Array.from({ length: n + 1 }, (_, j) => { const a = ((j % n) / n) * 2 * PI, e = 1 + noise(cos(a) * 9 + u, t * 26, sin(a) * 9 + v) * 0.13; return P(u + w * e * cos(a), v - w * e * sin(a), g + t * h); }); }); leafy(s, FIR, rings); }
  const mast = (u, v, h) => { const p = at(u, v), g = m.low(...p); k.turned("paint #e9ebeb", ...p, [[0.08, g], [0.065, g + h * 0.5], [0.045, g + h]], 10); k.turned("gold #c9b26a", ...p, [[0.02, g + h], [0.07, g + h + 0.06], [0.02, g + h + 0.13]], 8); k.square(PALE, ...p, [[0.22, g - 0.1], [0.22, g + 0.1]]); return g; };
  const flag = (u, v, y1, wide, tall, bands) => { const t = 9, e = 0.62, spot = (i, w) => { const q = i / t, p = at(u + 0.06 - q * wide * 0.42, v + 0.05 + q * wide * e); return [p[0] + 0.07 * sin(q * 9) * q * U[0], y1 - w * tall - 0.55 * tall * q * q, -p[1]]; }; for (let i = 0; i < t; i++) for (const [name, w0, w1] of bands) { const a = [spot(i, w1), spot(i + 1, w1), spot(i + 1, w0), spot(i, w0)]; s.quad(name, ...a); s.quad(BACK[name], ...[...a].reverse()); } return spot; };
  // The back of a flag has a color of its own, or its two sides would cancel out when the shape is simplified.
  const BACK = { "paint #f3f2ee": "paint #ebeae4", "paint #cf2436": "paint #c62033", "paint #24408f": "paint #203a86" };
  const PL = [["paint #f3f2ee", 0, 0.5], ["paint #cf2436", 0.5, 1]], EU = [["paint #24408f", 0, 1]];
  for (const [v, bands] of [[5.5, EU], [6.8, PL], [8.1, EU]]) {
    const g = mast(14.8, v, 9), spot = flag(14.8, v, g + 8.85, 1.7, 1.1, bands);
    if (bands === EU) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, p = spot(4.5 + 1.9 * cos(a), 0.5 + 0.32 * sin(a)); s.box("paint #f0c832", p[0], p[2], 0.07, 0.07, p[1] - 0.035, p[1] + 0.035); }
  }
  mast(14.4, -8.3, 11);
  // On the palace: ten figures along the edge of the roof, and the flag.
  for (const [i, f] of roofLine().entries()) bodies.push({ name: STATUE, part: parts.robed[(i * 3) % 4], spot: f.spot, y: f.y - m.foot, facing: TO_STREET, size: 0.98 });
  const pole = at(83, 2.6), g = roofLine()[0].y - m.foot; k.turned("paint #dfe2e2", ...pole, [[0.09, g - 3], [0.05, g + 9]], 8); flag(83, 2.6, g + 8.9, 2.6, 1.6, PL);
  front(m, bodies, parts, phone);
  // A low kerb toward the street.
  for (let i = 0; i < 24; i++) { const [a, b] = [-24 + i * 1.985, -24 + (i + 1) * 1.985 - 0.015], g = max(y(-20.3, a), y(-20.3, b)); m.block("stone #aaa391", quad(-20.45, -19.95, a, b), g - 0.4, g + 0.1); }
  return { m, bodies, pictured, pictures };
}

/** What the palace's own sections are too coarse for: capitals, reliefs, boxes of flowers and lanterns. `a` runs along the front from its middle toward the north, and `d` comes out of the wall. */
function front(m, bodies, parts, phone) {
  const { s, k } = m, under = roofLine()[0].y - FIGURES[0][2] - m.foot, C = [371.83, 343.91], A = [-0.4326, 0.9016], O = [-0.9016, -0.4326], on = (a, d) => [C[0] + a * A[0] + d * O[0], C[1] + a * A[1] + d * O[1]], P = (a, y, d) => { const p = on(a, d); return [p[0], under + y, -p[1]]; };
  const facing = atan2(O[1], O[0]), bays = [], pilasters = [];
  for (let i = 0; i < 7; i++) bays.push([(i - 3) * 3.566, 0]);
  for (let i = 1; i < 7; i++) pilasters.push([(i - 3.5) * 3.566, 0.2, 0.8]);
  for (const [a0, a1] of [[-25.93, -12.48], [12.48, 26.46]]) { const l = a1 - a0; for (let i = 0; i < 3; i++) bays.push([a0 + ((i + 0.5) * l) / 3, 0.02]); for (const a of [a0 + 0.4, a0 + l / 3, a0 + (2 * l) / 3, a1 - 0.4]) pilasters.push([a, 0.22, 0.96]); }
  for (const [a, d, size] of pilasters) bodies.push({ name: "stone #c6bfaf", part: parts.capital, spot: on(a, d - 0.2), y: under + 14.12, facing, size });
  for (const [a, d] of bays) {
    bodies.push({ name: "stone #c9c3b4", part: parts.relief, spot: on(a, d + 0.1), y: under + 11.85, facing });
    for (let i = 0; i < (phone ? 16 : 46); i++) { const p = on(a + (chance() - 0.5) * 1.5, 0.45 + chance() * 0.35), h = under + 6.95 + chance() * 0.5; k.square(chance() < 0.18 ? pick(LEAF) : pick(RED), ...p, [[0.07, h], [0.13, h + 0.1], [0.05, h + 0.2]], chance() * 90); }
  }
  const lantern = (p, top) => { const [x, z] = p; k.square(IRON, x, z, [[0.04, top], [0.2, top - 0.16], [0.21, top - 0.2]], 30); k.square("lamp #ffd9a0", x, z, [[0.16, top - 0.62], [0.18, top - 0.2]].map(([r, h]) => [r, h]), 30); k.square(IRON, x, z, [[0.05, top - 0.72], [0.17, top - 0.66], [0.17, top - 0.62]], 30); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = (30 * PI) / 180, e = 0.245, q = [x + e * (i * cos(t + PI / 4) - j * sin(t + PI / 4)), z + e * (i * sin(t + PI / 4) + j * cos(t + PI / 4))]; s.bar(IRON, [q[0], top - 0.64, -q[1]], [q[0], top - 0.18, -q[1]], 0.025); } };
  for (let i = 0; i < 7; i++) { const p = on((i - 3) * 3.566, 0.55), t = under + 4.75; s.bar(IRON, [p[0], t + 0.6, -p[1]], [p[0], t - 0.02, -p[1]], 0.02); lantern(p, t); }
  // The wings: north, then south. The lanterns hang from black arms.
  const wings = [[-1, -9.24], [-1, -12.9], [-1, 1.5], [-1, 4.8], [-1, 22.6], [-1, 25.6], [1, 21.6], [1, 24.6]];
  for (const [side, u] of wings) { const v = side < 0 ? (u < 19 ? -23.85 + (u + 0.42) * 0.029 : -25.3 + (u - 19) * 0.0445) : 24.9 + (u - 16.7) * 0.063 + (u > 16.7 ? 0.8 : 0), g = m.low(...at(u, v)), a = at(u, v), b = at(u, v - side * 1.05), t = under + 4.9; s.bar(IRON, [a[0], t, -a[1]], [b[0], t, -b[1]], 0.06); s.bar(IRON, [a[0], t - 0.4, -a[1]], [(a[0] + b[0]) / 2, t, -(a[1] + b[1]) / 2], 0.04); s.bar(IRON, [b[0], t, -b[1]], [b[0], t - 0.3, -b[1]], 0.025); lantern(b, t - 0.28); }
}
/** Where the figures stand on the edge of the roof: east, north, and how far up the palace. */
const FIGURES = [[383.04, 321.53, 18.2], [377.99, 332.02, 18.2], [375.78, 335.92, 17.7], [374.24, 339.13, 17.7], [372.69, 342.35, 17.7], [371.15, 345.56, 17.7], [369.6, 348.78, 17.7], [368.05, 351.99, 17.7], [366.39, 356.15, 18.2], [361.11, 367.12, 18.2]];
/** The palace stands on the average ground under the corners of its sections, as the viewer places it. */
function roofLine() {
  const points = JSON.parse(readFileSync(`${folder}buildings/w855256739.json`, "utf8")).sections.flatMap((s) => s.outline).map(([la, lo]) => ground((lo - 21.011) * 111320 * cos((52.24 * PI) / 180), (la - 52.24) * 111320)), under = points.reduce((a, b) => a + b, 0) / points.length;
  return FIGURES.map(([x, n, up]) => ({ spot: [x, n], y: under + up }));
}

function soupOf({ m, bodies, pictured = [] }) {
  const out = m.soup(), x0 = (m.at[1] - 21.011) * 111320 * cos((52.24 * PI) / 180), y0 = (m.at[0] - 52.24) * 111320, put = (three, normals, uv, color, kind, picture = 0, flat = 0) => { three.forEach((p, i) => { out.position.push(p[0] - x0, p[1], p[2] + y0); out.normal.push(...normals[i]); out.uv.push(...(uv ? uv[i] : [0, 0])); out.color.push(color); }); out.kind.push(kind); out.under.push(kind < 10 ? kind : 1); out.picture.push(picture); out.flat.push(flat); };
  for (const { picture, p, uv } of pictured) put(p, [[0, 1, 0], [0, 1, 0], [0, 1, 0]], repeated(uv), 0xffffff, 11, picture.index, picture.mean);
  for (const { name, part, spot: [x, n], y, facing, size = 1 } of bodies) {
    const [what, hex] = name.split(" "), kind = surfaceOf({ name: what }), color = parseInt(hex.slice(1), 16), c = cos(facing), d = sin(facing), turn = ([a, b, e]) => [a * c + e * d, b, e * c - a * d];
    for (let i = 0; i < part.index.length; i += 3) { const three = part.index.slice(i, i + 3), q = (l) => three.map((j) => [l[j * 3], l[j * 3 + 1], l[j * 3 + 2]]); put(q(part.position).map((v) => { const w = turn(v); return [x + w[0] * size, y + w[1] * size, -n + w[2] * size]; }), q(part.normal).map(turn), null, color, kind); }
  }
  return out;
}

const lionShape = lion(), beast = await simple(lionShape, 0.003), horse = rider(), parts = { lion: beast, other: mirrored(beast), rider: await simple(horse, 0.004), far: await simple(horse, 0.09), capital: await simple(capital(), 0.012), relief: await simple(relief(), 0.01), robed: await Promise.all([0, 1, 2, 3].map((w) => simple(robed(w), 0.008))) };
const coarse = { lion: await simple(lionShape, 0.012), rider: await simple(horse, 0.012), capital: await simple(capital(), 0.05), relief: await simple(relief(), 0.04), robed: await Promise.all([0, 1, 2, 3].map((w) => simple(robed(w), 0.03))) };
coarse.other = mirrored(coarse.lion);
console.log(`Lion ${parts.lion.index.length / 3} triangles, rider ${parts.rider.index.length / 3}, from far away ${parts.far.index.length / 3}, figure ${parts.robed[0].index.length / 3}, capital ${parts.capital.index.length / 3}, relief ${parts.relief.index.length / 3}`);
const drawn = await court(parts), far = { m: model(MID), bodies: [] };
monument(far.m, far.bodies, parts, true);
const full = soupOf(drawn), { corners, faces } = await lightShape(soupOf(far)), json = (f) => read(`${folder}${f}`), place = json("place.json"), scene = json("scene.json"), outlines = outlinesOf(scene), id = "prince-jozef-poniatowski-monument", building = "w436004310", SELF = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/presidential-palace.mjs";
if (!outlines.has(building)) outlines.set(building, []);
const saved = { id, name: "Prince Józef Poniatowski Monument", building, by: "pablo-mano", at: drawn.m.at, source: SELF, license: "ODbL-1.0", near: true, replaces: [], notes: "The forecourt of the Presidential Palace comes with it: four lions, posts and chains, the fence with its gates, hedges, flags, paving and the figures on the palace's roof. Places are from OpenStreetMap in December 2026. Sizes, plants, flags and paving are estimated from openly licensed photos on Wikimedia Commons, and the lions, the rider and the figures are drawn by eye from them.", corners, faces };
const bad = checkModel(saved, `${id}.json`, { center: place.center, reach: scene.reach, outlines });
if (bad.length) throw new Error(bad.join("\n"));
const lighter = await court(coarse, true), near = await packNear(full, await sheetOf(drawn.pictures)), phone = await packNear(soupOf(lighter), await sheetOf(lighter.pictures));
writeFileSync(`${folder}near/${id}.bin`, near.full); writeFileSync(`${folder}near/${id}-small.bin`, phone.small);
saveModel(folder, saved);
writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, saved, place.center)));
const facts = json("facts.json"); facts[building] = { ...facts[building], name: saved.name };
writeFileSync(`${folder}facts.json`, `{\n${Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${saved.name}: ${full.kind.length} triangles drawn, ${near.faces} kept, ${Math.round(near.full.length / 1024)} KB, on a phone ${phone.smallFaces} and ${Math.round(phone.small.length / 1024)} KB, from far away ${faces.reduce((n, f) => n + (f.length - 2) / 3, 0)}`);

// The clipped trees beside the wings are lower than the map's guess: 3.5 to 4.4 m on the surface model.
{
  const file = `${folder}trees.bin`, b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  let n = 0;
  for (let i = 0; i < list.length; i += 3) { const [u, v] = [list[i] / 2 - MID[0], list[i + 1] / 2 - MID[1]].reduce((r, d, j) => [r[0] + d * U[j], r[1] + d * V[j]], [0, 0]); if (u > -18 && u < 14 && abs(v) > 18.5 && abs(v) < 23) { list[i + 2] = 40; n++; } }
  writeFileSync(file, Buffer.from(list.buffer)); console.log(`Trees made lower: ${n}`);
}
