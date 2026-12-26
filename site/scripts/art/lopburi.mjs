// Landmarks of Lopburi, drawn in code: Phra Prang Sam Yot, the prang and the great hall of Wat Phra Si Rattana Mahathat, Prang Khaek, a hall of King Narai's Palace, the Phra Kan Shrine and the monument of Sa Kaeo Circle.
// The heights of the two great prangs are published (see `notes`), and where they stand comes from OpenStreetMap and Overture. Everything else is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/lopburi.mjs places/th/lopburi GITHUB_USERNAME [samyot|mahathat|wihan|khaek|palace|shrine|sakaeo]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { along, glb, rect, shape } from "./tools.mjs";

const { abs, cos, max, min, PI, round: whole, sin } = Math;
/** The same number between 0 and 1 for the same seed, so a ruin's edges look worn but never change. */
const worn = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Adds one shape to another, moved by x and z. */
const add = (g, s, x = 0, z = 0) => { for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (let i = 0; i < p.length; i += 3) to.push(p[i] + x, p[i + 1], p[i + 2] + z); } };
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.tri(m, [...c, z - thick], [...q, z - thick], [...p, z - thick]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};
/** Draws one side toward the south and repeats it on the others. */
const sides = (g, draw, which = [0, 1, 2, 3], x = 0, z = 0) => { for (const k of which) { const s = shape(); draw(s, k); s.turn(k * 90); add(g, s, x, z); } };
/** A square with its corners cut back in two steps, as on every prang. */
const stepped = (r, y, x = 0, z = 0) => {
  const s = r * 0.17, a = r - 2 * s, b = r - s, corner = [[a, r], [a, b], [b, b], [b, a], [r, a]];
  return [0, 1, 2, 3].flatMap((k) => corner.map(([p, q]) => { for (let i = 0; i < k; i++) [p, q] = [q, -p]; return [x + p, y, z + q]; }));
};
/** Stepped rings from [height, half of the width] pairs. */
const rings = (g, m, list, x = 0, z = 0) => g.skin(m, list.map(([y, r]) => stepped(r, y, x, z)), { base: true });
/** A pointed leaf, `w` wide and `h` high. */
const leaf = (x, y, w, h) => [[x - w / 2, y], [x + w / 2, y], [x + w * 0.52, y + h * 0.42], [x + w * 0.26, y + h * 0.78], [x, y + h], [x - w * 0.26, y + h * 0.78], [x - w * 0.52, y + h * 0.42]];

/** The corncob tower of a prang: tiers that curve in, each with a cornice and pointed stones that stand on it. `curve` gives the width at each part of the height. */
function cob(g, { x = 0, z = 0, r, y0, y1, n, curve, stones, edges, teeth = 0.8 }) {
  const at = (t) => r * along(curve, t);
  for (let i = 0; i < n; i++) {
    // Each tier is a little lower than the one under it.
    const t0 = 1 - (1 - i / n) ** 1.12, t1 = 1 - (1 - (i + 1) / n) ** 1.12, a = y0 + (y1 - y0) * t0, h = (y1 - y0) * (t1 - t0), w = at(t0), v = at(t1), m = stones[i % stones.length], e = edges[i % edges.length];
    rings(g, m, [[a, w * 0.93], [a + h * 0.58, v * 0.94 + w * 0.02]], x, z);
    rings(g, e, [[a + h * 0.56, v * 0.95 + w * 0.02], [a + h * 0.68, v * 0.99 + w * 0.03], [a + h * 0.84, v * 1.0 + w * 0.03], [a + h, v * 0.95]], x, z);
    if (i === n - 1) continue;
    sides(g, (s, k) => {
      const out = v * 0.99, d = max(0.3, w * 0.2), b = a + h * 0.86;
      [[0, 0.52, 1.1], [-0.42, 0.26, 0.85], [0.42, 0.26, 0.85], [-0.7, 0.24, 0.8], [0.7, 0.24, 0.8]].forEach(([q, wide, tall], j) => {
        // Some of the stones have fallen.
        if (worn(i * 31 + k * 7 + j + r) < 0.14) return;
        plate(s, j ? m : e, leaf(q * v, b, wide * v, h * teeth * tall * (0.75 + 0.35 * worn(i + k * 5 + j * 3))), out - (abs(q) > 0.6 ? v * 0.2 : 0), d);
      });
    }, undefined, x, z);
  }
  const top = at(1);
  rings(g, stones[0], [[y1 - 0.05, top * 0.9], [y1 + top * 0.35, top * 0.98], [y1 + top * 0.75, top * 0.72], [y1 + top, top * 0.2]], x, z);
}

/** A porch toward the south with a door under a double pointed gable. */
function porch(s, { w, from, to, y, wall, top, stone, edge, dark, door = 1.1, open = 2.5 }) {
  const h = w / 2;
  block(s, stone, -h, h, y, wall, from, to); block(s, edge, -h - 0.12, h + 0.12, wall - 0.35, wall, from, to + 0.12); block(s, edge, -h - 0.12, h + 0.12, y, y + 0.35, from, to + 0.12);
  const arch = (k, a, b) => [[-h * k, a], [h * k, a], [h * k * 1.02, a + (b - a) * 0.3], [h * k * 0.74, a + (b - a) * 0.62], [h * k * 0.3, a + (b - a) * 0.88], [0, b], [-h * k * 0.3, a + (b - a) * 0.88], [-h * k * 0.74, a + (b - a) * 0.62], [-h * k * 1.02, a + (b - a) * 0.3]];
  plate(s, stone, arch(0.92, wall, top - 0.35), to - 0.25, to - from - 0.25);
  plate(s, edge, arch(1.1, wall, top), to + 0.1, 0.4); plate(s, stone, arch(0.72, wall + 0.1, top - (top - wall) * 0.34), to + 0.2, 0.15);
  if ((to - from) > 2) plate(s, edge, arch(1.2, wall + 0.2, top + 0.7), (from + to) / 2, 0.4);
  // A dark doorway in a stone frame.
  block(s, edge, -door / 2 - 0.28, door / 2 + 0.28, y, y + open + 0.35, to, to + 0.14); block(s, dark, -door / 2, door / 2, y, y + open, to + 0.05, to + 0.18);
}

/** A wall toward the south, from x0 to x1, with worn edges on top and pointed openings of [middle, width, sill, spring, tip]. */
function wall(g, m, x0, x1, y0, high, z, thick, openings = [], wear = 0, seed = 1) {
  const cuts = new Set([x0, x1]);
  for (let x = x0; x < x1; x += 1.1) cuts.add(x);
  for (const [c, w] of openings) for (let i = 0; i <= 6; i++) cuts.add(c - w / 2 + (w * i) / 6);
  const xs = [...cuts].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), top = (x) => high(x) - wear * worn(whole(x * 1.3) + seed);
  const piece = (a, b, la, lb, ha, hb) => g.skin(m, [[[a, la, z], [b, lb, z], [b, lb, z - thick], [a, la, z - thick]], [[a, ha, z], [b, hb, z], [b, hb, z - thick], [a, ha, z - thick]]], { base: true });
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 0.001) continue;
    const o = openings.find(([c, w]) => (a + b) / 2 > c - w / 2 && (a + b) / 2 < c + w / 2);
    if (!o) { piece(a, b, y0, y0, top(a), top(b)); continue; }
    const [c, w, sill, spring, tip] = o, head = (x) => spring + (tip - spring) * (1 - (abs(x - c) / (w / 2)) ** 1.5);
    if (sill > y0) piece(a, b, y0, y0, sill, sill);
    if (min(top(a), top(b)) > max(head(a), head(b))) piece(a, b, head(a), head(b), top(a), top(b));
  }
}
/** Steps going down toward the south. */
const steps = (g, m, w, z, y, n, run = 0.32, low = 0, x = 0) => { for (let i = 0; i < n; i++) block(g, m, x - w / 2, x + w / 2, low, y - (i * (y - low)) / n, z + i * run, z + (i + 1) * run); };

const DARK = "paint #211b18", SILT = "stone #74665a", PALE = "stone #938470", GRAY = "stone #564d45", ASH = "stone #655a50", BRICK = "brick #935640", RED = "brick #9c5a43", PLASTER = "stone #a59d8f";

/** Three prangs in a row from north to south, joined by low passages, with a brick hall in front of the middle one. North is -z. */
function drawSamYot() {
  const g = shape(), P = 1.9, GAP = 12.9;
  const curve = [[0, 1], [0.25, 0.98], [0.45, 0.9], [0.65, 0.76], [0.82, 0.56], [1, 0.3]];
  for (const [z, top, r, n] of [[0, 20, 3.45, 7], [-GAP, 17.5, 3.25, 6], [GAP, 18, 3.25, 6]]) {
    const body = z ? 8.1 : 9;
    // A stepped foundation, a pale body with a strong cornice, then the tower.
    for (const [a, b, k] of [[-1.5, 0.5, 5], [0.5, 1.1, 4.7], [1.1, P, 4.35]]) rings(g, k > 4.6 ? GRAY : SILT, [[a, k], [b, k]], 0, z);
    rings(g, SILT, [[P, r * 1.12], [P + 0.35, r * 1.12], [P + 0.5, r * 1.04], [P + 0.9, r]], 0, z);
    rings(g, PALE, [[P + 0.9, r * 0.99], [body - 1.5, r * 0.97]], 0, z);
    rings(g, SILT, [[body - 1.5, r * 0.98], [body - 1.3, r * 1.04], [body - 0.9, r * 1.02], [body - 0.5, r * 1.1], [body, r * 1.13], [body + 0.1, r * 1.02]], 0, z);
    cob(g, { z, r, y0: body, y1: top - 0.9, n, curve, stones: [GRAY, ASH, GRAY, SILT], edges: [SILT, ASH, PALE] });
    // Porches on the open sides. The passages take the others.
    const which = z ? (z < 0 ? [1, 2, 3] : [0, 1, 3]) : [1, 3];
    sides(g, (s) => {
      porch(s, { w: 3.7, from: r * 0.8, to: 6.1, y: P, wall: 5.6, top: 8.1, stone: PALE, edge: SILT, dark: DARK });
      block(s, GRAY, -2.7, 2.7, -1.5, 0.9, 4, 7.1); block(s, SILT, -2.4, 2.4, 0.9, P, 4, 6.7); steps(s, GRAY, 2.2, 6.7, P, 5, 0.32, -0.2);
    }, which, 0, z);
  }
  // Passages with a vaulted roof of laterite, a ridge of small stones and windows on both sides.
  for (const s of [-1, 1]) {
    const a = s < 0 ? -GAP + 3 : 3, b = a + GAP - 6;
    block(g, GRAY, -3.1, 3.1, -1.5, 1.1, a, b); block(g, SILT, -2.7, 2.7, 1.1, P, a, b); block(g, PALE, -2.1, 2.1, P, 5.4, a, b); block(g, SILT, -2.35, 2.35, 5.1, 5.6, a, b);
    plate(g, GRAY, [[-2.2, 5.6], [2.2, 5.6], [1.9, 6.4], [1, 7.05], [0, 7.3], [-1, 7.05], [-1.9, 6.4]], b, b - a);
    for (let z = a + 0.5; z < b; z += 0.7) block(g, ASH, -0.14, 0.14, 7.2, 7.75 + 0.2 * worn(z), z - 0.22, z + 0.22);
    for (const e of [-1, 1]) { const m = (a + b) / 2; block(g, SILT, e * 2.1 - 0.12, e * 2.1 + 0.12, 2.7, 4.9, m - 0.9, m + 0.9); block(g, DARK, e * 2.17 - 0.1, e * 2.17 + 0.1, 2.9, 4.6, m - 0.55, m + 0.55); }
  }
  // The brick hall has lost its roof. Its gable toward the east has a pointed doorway.
  const gable = (x) => 8.1 - abs(x) * 0.95, side = () => 4.7, h = shape();
  wall(h, BRICK, -3.3, 3.3, -1, gable, 18.2, 0.75, [[0, 1.7, 1, 3.3, 4.3]], 0.35, 3); add(g, h.turn(90));
  for (const s of [1, -1]) { const w = shape(); wall(w, BRICK, 6.6, 17.6, -1, side, 3.3 * s + (s < 0 ? 0.7 : 0), 0.7, [[9, 1, 1.6, 2.8, 3.5], [12, 1, 1.6, 2.8, 3.5], [15, 1, 1.6, 2.8, 3.5]], 0.7, 5 + s); add(g, w); }
  block(g, BRICK, 6.4, 18.6, -1.5, 0.7, -3.7, 3.7);
  return g;
}

/** The great prang, 30.7 m high, with a deep porch toward the hall in the east. */
function drawMahathat() {
  const g = shape(), P = 3.3, r = 5, B = 16;
  for (const [a, b, k] of [[-1.5, 0.8, 8.6], [0.8, 1.7, 7.7], [1.7, P, 6.7]]) rings(g, k > 8 ? BRICK : SILT, [[a, k], [b, k]]);
  rings(g, SILT, [[P, r * 1.18], [P + 0.6, r * 1.18], [P + 0.9, r * 1.08], [P + 1.5, r * 1.1], [P + 1.9, r]]);
  rings(g, PALE, [[P + 1.9, r], [B - 2.6, r * 0.97]]);
  rings(g, SILT, [[B - 2.6, r * 0.98], [B - 2.3, r * 1.08], [B - 1.7, r * 1.04], [B - 1.2, r * 1.14], [B - 0.6, r * 1.12], [B, r * 1.2], [B + 0.15, r * 1.08]]);
  cob(g, { r: r * 1.13, y0: B, y1: 29.5, n: 7, curve: [[0, 1], [0.2, 0.99], [0.4, 0.9], [0.6, 0.74], [0.8, 0.52], [1, 0.24]], stones: [ASH, SILT, GRAY], edges: [PALE, SILT, PALE], teeth: 0.95 });
  // False doors under tall gables on three sides.
  sides(g, (s) => porch(s, { w: 3.6, from: 3.5, to: 5.9, y: P, wall: 7.8, top: 11.6, stone: PALE, edge: SILT, dark: DARK, door: 1.3, open: 3 }), [0, 2, 3]);
  sides(g, (s) => {
    porch(s, { w: 4.8, from: 3.5, to: 9.4, y: P, wall: 7.4, top: 12.4, stone: PALE, edge: SILT, dark: DARK, door: 1.4, open: 3 });
    block(s, BRICK, -4, 4, -1.5, 1.7, 6, 11.4); block(s, SILT, -3.3, 3.3, 1.7, P, 6, 10.4); steps(s, BRICK, 2.4, 10.4, P, 9, 0.32, 0);
  }, [1]);
  return g;
}

/** The great hall in front of the prang: tall walls without a roof. Its front toward the east has three doors under a high, worn gable. */
function drawWihan() {
  const g = shape(), L = 18.4, W = 6.9, P = 1.3, front = (t) => (x) => t - along([[0, 0], [1.6, 0.2], [3.2, 1.9], [4.6, 3.6], [5.6, 5.2], [6.9, 5.6]], abs(x));
  block(g, BRICK, -L - 1.2, L + 1.2, -1.5, 0.7, -W - 1.2, W + 1.2); block(g, RED, -L - 0.6, L + 0.6, 0.7, P, -W - 0.6, W + 0.6);
  const e = shape(), doors = [[0, 1.9, P, 5.2, 5.3], [-4.3, 1.3, P, 4.1, 4.2], [4.3, 1.3, P, 4.1, 4.2]];
  wall(e, PLASTER, -W, W, P, front(15), L, 0.9, doors, 0.25, 2);
  // Bricks show along the edge of the gable, where the plaster has gone.
  for (let i = 0; i < 26; i++) { const x = -W + ((i + 0.5) * 2 * W) / 26, y = front(15)(x); block(e, BRICK, x - 0.29, x + 0.29, y - 1 - 0.6 * worn(i), y + 0.15 * worn(i + 9), L - 0.95, L + 0.05); }
  for (const x of [-6.7, -2.6, 2.6, 6.7]) block(e, PLASTER, x - 0.25, x + 0.25, P, x * x > 9 ? 8.6 : 10.4, L, L + 0.16);
  for (const [x, w, , , t] of doors) { block(e, "stone #8d887c", x - w / 2 - 0.5, x + w / 2 + 0.5, t + 0.1, t + 0.4, L, L + 0.35); for (const s of [-1, 1]) block(e, PLASTER, x + s * (w / 2 + 0.2) - 0.18, x + s * (w / 2 + 0.2) + 0.18, P, t + 0.1, L, L + 0.18); }
  // A spire in plaster stands over the middle door.
  e.skin("stone #8d887c", [[5.75, 1.3], [6.4, 0.95], [6.9, 0.62], [7.9, 0.5], [8.3, 0.24], [10.2, 0.05]].map(([y, r]) => rect(0, L + 0.1, r * 2, 0.36, y)), { base: true });
  steps(e, BRICK, 2.6, L + 0.6, P, 4, 0.32, -0.3); add(g, e.turn(90));
  const b = shape(); wall(b, PLASTER, -W, W, P, front(12.5), L, 0.9, [[-3, 1.2, P, 4, 4.1], [3, 1.2, P, 4, 4.1]], 1, 6); add(g, b.turn(270));
  // Narrow slits let the air in along both sides.
  const slits = []; for (let bay = 0; bay < 7; bay++) for (let k = -1; k <= 1; k++) slits.push([-L + 3 + bay * 5.1 + k * 0.75, 0.26, 3.6, 6.4, 6.5]);
  for (const s of [0, 180]) {
    const w = shape(); wall(w, PLASTER, -L + 0.9, L - 0.9, P, () => 9.3, W, 0.85, slits.filter(([x]) => abs(x) < L - 1.5), 0.55, 11 + s);
    for (let i = 0; i <= 7; i++) { const x = -L + 0.45 + (i * (2 * L - 0.9)) / 7; block(w, "stone #8d887c", x - 0.3, x + 0.3, P, 8.8, W, W + 0.2); }
    add(g, w.turn(s));
  }
  return g;
}

/** Three brick prangs in a row from north to south. Their doors face east, and the others are false. */
function drawKhaek() {
  const g = shape(), curve = [[0, 1], [0.2, 0.92], [0.45, 0.77], [0.7, 0.56], [0.88, 0.36], [1, 0.16]], BROWN = "brick #8a4e3a";
  for (const [z, r, body, top, n] of [[0, 3.5, 7.4, 15, 6], [-9, 2.75, 5.2, 10.6, 5], [9, 2.75, 5.2, 10.6, 5]]) {
    rings(g, BROWN, [[-1.5, r * 1.24], [0.4, r * 1.24], [0.5, r * 1.16], [0.9, r * 1.16], [1.1, r * 1.05], [1.4, r * 1.08], [1.6, r]], 0, z);
    rings(g, RED, [[1.6, r * 0.99], [body - 0.9, r * 0.96]], 0, z); rings(g, BROWN, [[body - 0.9, r * 0.97], [body - 0.6, r * 1.05], [body - 0.3, r * 1.03], [body, r * 1.09], [body + 0.1, r]], 0, z);
    cob(g, { z, r, y0: body, y1: top - 0.3, n, curve, stones: [RED, BROWN], edges: [BRICK, RED, BROWN], teeth: 0.7 });
    sides(g, (s, k) => {
      const w = r * 0.86; block(s, PLASTER, -w / 2, w / 2, 1.2, body * 0.55, r * 0.6, r + 0.16); block(s, k === 1 ? DARK : BROWN, -w * 0.24, w * 0.24, 1.2, body * 0.46, r * 0.6, r + 0.22);
      plate(s, PLASTER, leaf(0, body * 0.55, w * 1.12, body * 0.3), r + 0.24, 0.4); plate(s, RED, leaf(0, body * 0.57, w * 0.66, body * 0.18), r + 0.29, 0.1);
      // Patches of old plaster.
      for (const x of [-1, 1]) block(s, PLASTER, x * r * 0.58 - 0.3, x * r * 0.58 + 0.3, 1.8 + worn(k + x + z), body - 1.6 - worn(k * 3 + x), r * 0.5, r * 1.0 + 0.02);
    }, undefined, 0, z);
  }
  return g;
}

/** The audience hall of the palace, open to the sky. Its front toward the east is drawn toward the south. */
function drawPalace() {
  const g = shape(), W = 6.1, D = 4.9, P = 2.9, T = 0.95;
  block(g, BRICK, -W - 1, W + 1, -1.5, 1.5, -D - 0.6, D + 1.6); block(g, RED, -W - 0.6, W + 0.6, 1.5, P, -D - 0.4, D + 1.1);
  wall(g, PLASTER, -W, W, P, () => 12.6, D, T, [[0, 2.5, P, 6.7, 8], [-3.9, 1.2, P, 5.6, 6.5], [3.9, 1.2, P, 5.6, 6.5]], 0.35, 4);
  for (const x of [-5.8, -2.4, 2.4, 5.8]) { block(g, PLASTER, x - 0.3, x + 0.3, P, 11.4, D, D + 0.16); }
  // The bricks show over the door and along the top.
  plate(g, BRICK, [[-1.3, 8.15], [1.3, 8.15], [1.1, 9.1], [0.2, 9.9], [-0.9, 9.2]], D + 0.05, 0.06);
  for (let i = 0; i < 20; i++) { const x = -W + ((i + 0.5) * 2 * W) / 20; block(g, BRICK, x - 0.31, x + 0.31, 11.4 - worn(i) * 0.7, 12.2 + 0.4 * worn(i + 40), D - T - 0.04, D + 0.05); }
  for (const s of [90, 270]) { const w = shape(); wall(w, s === 90 ? PLASTER : RED, -D + 0.02, D - T - 0.02, P, () => 12.2, W, T, [[-2.2, 1.3, P, 5.8, 6.8], [1.4, 1.3, P, 5.8, 6.8]], 0.8, s); add(g, w.turn(s)); }
  // The throne stood in a window high in the back wall, which rises over the others.
  wall(g, RED, -W, W, P, (x) => (abs(x) < 2.3 ? 13.2 : 12), -D + T, T, [[0, 1.4, 6.3, 8.3, 9.3], [-3.6, 1, P + 1.4, 6.8, 7.4], [3.6, 1, P + 1.4, 6.8, 7.4]], 0.3, 8);
  block(g, BRICK, -2.2, 2.2, P, 6.1, -D + T, -D + T + 0.35); block(g, PLASTER, -2.35, 2.35, 5.9, 6.2, -D + T, -D + T + 0.5);
  // Stairs rise to the door from both sides.
  block(g, PLASTER, -1.5, 1.5, -1.5, P, D + 1, D + 2.7);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = s * (1.5 + i * 0.36), b = a + s * 0.36; block(g, PLASTER, min(a, b), max(a, b), -1.5, P - ((i + 1) * P) / 9, D + 1, D + 2.7); }
  return g;
}

/** The shrine stands on a high base over an older ruin, with long stairs toward the west, drawn toward the south. */
function drawShrine() {
  const g = shape(), F = 4.2, W = 3.5, D = 6.4, STONE = "stone #7d7b74", LIGHT = "stone #c9c4b6", ROOF = "slate #b9b7ae", GOLD = "gold #c99a35", GREEN = "paint #2f6a55", BLUE = "paint #3f7fa8";
  g.skin("stone #6d665c", [[-1.5, 0.7], [F - 0.5, 0.5], [F - 0.5, 0.9], [F, 0.9]].map(([y, k]) => rect(0, 0, (W + k) * 2, (D + k) * 2, y)), { base: true });
  steps(g, LIGHT, 2.6, D + 0.9, F, 18, 0.36, -0.4); for (const x of [-1.5, 1.5]) g.bar(LIGHT, [x, F + 0.4, D + 0.9], [x, 0.5, D + 7.4], 0.3, 0.8);
  // Granite walls with posts and green lattice windows.
  block(g, STONE, -W + 0.3, W - 0.3, F, F + 4, -D + 0.3, D - 1.4);
  for (const x of [-W + 0.25, W - 0.25]) for (let i = 0; i < 6; i++) { const z = -D + 0.3 + (i * (2 * D - 0.6)) / 5; block(g, LIGHT, x - 0.24, x + 0.24, F, F + 4, z - 0.24, z + 0.24); if (i < 5) { const c = z + (2 * D - 0.6) / 10, s = Math.sign(x); block(g, GREEN, x - s * 0.1 - 0.12, x - s * 0.1 + 0.12, F + 0.9, F + 3.5, c - 0.75, c + 0.75); } }
  for (const x of [-1.3, 1.3]) block(g, LIGHT, x - 0.22, x + 0.22, F, F + 4, D - 0.55, D - 0.1);
  block(g, DARK, -1.1, 1.1, F, F + 2.7, D - 1.45, D - 1.35); plate(g, "paint #a8261f", [[-1.2, F + 2.5], [1.2, F + 2.5], [1.2, F + 3.4], [-1.2, F + 3.4]], D - 0.3, 0.05);
  for (const x of [-1, 1]) for (const y of [0.5, 0.95]) block(g, GREEN, x > 0 ? 1.4 : -W, x > 0 ? W : -1.4, F + y - 0.05, F + y + 0.05, D + 0.4, D + 0.5);
  // A low roof all around, a short wall, and a steep roof over it with a gable at each end.
  const y = F + 4; block(g, LIGHT, -W - 0.2, W + 0.2, y, y + 0.35, -D - 0.2, D + 0.2);
  g.skin(ROOF, [[y + 0.3, 0.95], [y + 0.45, 0.95], [y + 1.25, -0.5]].map(([v, k]) => rect(0, 0, (W + k) * 2, (D + k) * 2, v)), { base: true });
  block(g, LIGHT, -W + 0.6, W - 0.6, y + 1.2, y + 1.9, -D + 0.6, D - 0.6);
  g.skin(ROOF, [[y + 1.8, 0.35], [y + 1.95, 0.35], [y + 2.5, -0.5]].map(([v, k]) => rect(0, 0, (W + k) * 2, (D + k) * 2, v)), { base: true });
  for (const s of [-1, 1]) { const a = [s * 2.9, y + 2.35], b = [0, y + 5], q = [[...a, D - 0.3], [...a, -D + 0.3], [...b, -D + 0.3], [...b, D - 0.3]]; g.quad(ROOF, ...(s > 0 ? q : [...q].reverse())); g.quad(ROOF, ...(s > 0 ? [...q].reverse() : q)); }
  for (const k of [0, 180]) {
    const s = shape(), e = D - 0.35; plate(s, BLUE, [[-2.7, y + 2.3], [2.7, y + 2.3], [0, y + 4.8]], e, 0.2); plate(s, GOLD, [[-1.1, y + 2.5], [1.1, y + 2.5], [0, y + 4]], e + 0.06, 0.08);
    for (const d of [-1, 1]) { s.bar(GOLD, [d * 3, y + 2.2, e + 0.1], [0, y + 5.05, e + 0.1], 0.24, 0.3); s.bar(GOLD, [d * 3, y + 2.2, e + 0.1], [d * 3.45, y + 2.85, e + 0.1], 0.16); for (let i = 1; i < 7; i++) { const t = i / 7, x = d * 3 * (1 - t), v = y + 2.2 + 2.85 * t; s.bar(GOLD, [x, v, e + 0.1], [x + d * 0.12, v + 0.42, e + 0.1], 0.1); } }
    s.bar(GOLD, [-2.9, y + 2.3, e + 0.1], [2.9, y + 2.3, e + 0.1], 0.2); s.bar(GOLD, [0, y + 5, e + 0.1], [0, y + 6.1, e + 0.25], 0.14); add(g, s.turn(k));
  }
  return g;
}

/** The monument in the pond of the roundabout: an eight-sided bowl with a tall shaft. The four footbridges are left out, because a model is solid. */
function drawSaKaeo() {
  const g = shape(), CREAM = "paint #e6d5b0", ROSE = "paint #e5cfc3", SHAFT = "paint #ead0b2", GOLD = "paint #c8ad66", RIM = "paint #96403f", BAND = "paint #a9814f", LAMP = "lamp #ffd48a";
  const at = (r, y) => Array.from({ length: 8 }, (_, i) => { const a = PI / 8 + (i * PI) / 4, k = r / cos(PI / 8); return [cos(a) * k, y, -sin(a) * k]; });
  const eight = (m, list) => g.skin(m, list.map(([y, r]) => at(r, y)), { base: true });
  /** Repeats something on all eight sides, drawn toward the south. */
  const around = (draw) => { for (let i = 0; i < 8; i++) { const s = shape(); draw(s, i); add(g, s.turn(i * 45)); } };
  eight(CREAM, [[-2, 11.2], [1.7, 11.2]]); eight(RIM, [[1.7, 11.4], [2, 11.4]]);
  eight(ROSE, [[2, 8.9], [5, 8.8]]); eight(CREAM, [[5, 9], [5.4, 9.1], [6.6, 8.9], [7.2, 9.05], [8, 9.7], [8.8, 10.5], [9.2, 10.9]]); eight(CREAM, [[9.2, 11], [10.9, 11.1]]); eight(RIM, [[10.9, 11.3], [11.3, 11.2]]);
  around((s, i) => {
    // Two rows of petals, scrolls around a medal on the rim, and pointed finials beside the way in.
    for (let k = -5; k <= 5; k++) { const x = k * 0.62; plate(s, GOLD, leaf(x, 5.45, 0.46, 0.95), 9.14, 0.12); if (k > -5) block(s, BAND, x - 0.42, x - 0.2, 6.75, 7.05, 8.7, 9.1); }
    for (const k of [-3.2, -1.9, 1.9, 3.2]) for (const [a, b] of [[0.55, 0.38], [0.24, 0.1]]) for (let q = 0; q < 10; q++) { const u = (q / 10) * 2 * PI, v = ((q + 1) / 10) * 2 * PI; s.bar(BAND, [k + cos(u) * a, 10.05 + sin(u) * a, 11.12], [k + cos(v) * a, 10.05 + sin(v) * a, 11.12], a - b, 0.1); }
    plate(s, "gold #cfae5c", Array.from({ length: 14 }, (_, q) => [cos((q / 14) * 2 * PI) * 0.62, 10.05 + sin((q / 14) * 2 * PI) * 0.62]), 11.2, 0.16);
    block(s, LAMP, -4.1, 4.1, 10.72, 10.8, 11.02, 11.16);
    if (i % 2) for (const x of [-1.5, 1.5]) { block(s, CREAM, x - 0.4, x + 0.4, 2, 2.7, 9.7, 10.5); s.skin(RIM, [[2.7, 0.55], [2.9, 0.55], [4.3, 0.02]].map(([y, r]) => rect(x, 10.1, r * 2, r * 2, y)), { base: true }); }
    // Gilded leaves point up and down along the shaft.
    for (const [y, h] of [[11.5, 1], [19.6, -0.95], [20.1, 0.95], [27.6, -1]]) for (const x of [-1, 0, 1]) { const p = [[x - 0.48, y], [x + 0.48, y], [x, y + h * (x ? 0.8 : 1.25)]]; plate(s, GOLD, h > 0 ? p : [p[1], p[0], p[2]], 3.62, 0.12); }
    s.bar(GOLD, [1.47, 11.5, 3.55], [1.47, 27.6, 3.55], 0.13);
  });
  eight(SHAFT, [[11.3, 3.5], [27.6, 3.5]]);
  for (const y of [11.35, 19.7, 27.5]) eight(BAND, [[y, 3.62], [y + 0.4, 3.62]]);
  eight(GOLD, [[27.9, 3.75], [28.2, 3.75]]); eight(SHAFT, [[28.2, 3.4], [28.8, 2.7], [29, 1.6]]);
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/lopburi.mjs.", OSM = "https://www.openstreetmap.org/way/", SEEN = "openly licensed photos on Wikimedia Commons";
/** `facing` is the compass direction of what is drawn toward the south. */
const ALL = {
  samyot: { draw: drawSamYot, facing: 183, o: { id: "phra-prang-sam-yot", name: "Phra Prang Sam Yot", building: "w1011171287", at: [14.802923, 100.614064], source: `${OSM}1011171287`, notes: `${DRAWN} The plan is the outline on the map. The middle prang's height of about 20 m is from the report on its restoration of 1994, http://bidyarcharn.blogspot.com/2012/03/2537.html. The heights of the other two, the shape and the colors are estimated from ${SEEN}.` } },
  mahathat: { draw: drawMahathat, facing: 180, o: { id: "wat-phra-si-rattana-mahathat", name: "Wat Phra Si Rattana Mahathat", building: "w196252384", partly: true, at: [14.798682, 100.613879], source: `${OSM}196252384`, notes: `${DRAWN} The height of 30.7 m is from https://siamrath.co.th/regional/340720. Where the prang stands is from the outline in Overture. The width, the shape and the colors are estimated from ${SEEN}. The smaller towers and ruins around it aren't drawn.` } },
  wihan: { draw: drawWihan, facing: 180, o: { id: "wat-mahathat-great-hall", name: "Great Hall of Wat Phra Si Rattana Mahathat", building: "w196252384", partly: true, at: [14.798667, 100.614257], source: `${OSM}196252384`, notes: `${DRAWN} Where it stands, its length and its width are from the outline in Overture. No published height was found. The height of about 15 m, the shape and the colors are estimated from ${SEEN}. The back wall is drawn like the front.` } },
  khaek: { draw: drawKhaek, facing: 180, o: { id: "prang-khaek", name: "Prang Khaek", building: "n2066042913", at: [14.802277, 100.61164], source: "https://www.openstreetmap.org/node/2066042913", notes: `${DRAWN} Where it stands and its length are from the outline in Overture. No published height was found. The height of about 15 m, the shape and the colors are estimated from ${SEEN}. The small ruins beside it aren't drawn.` } },
  palace: { draw: drawPalace, facing: 90, o: { id: "king-narai-palace", name: "King Narai's Palace", building: "w40634521", at: [14.799618, 100.609956], source: `${OSM}40634521`, notes: `${DRAWN} This is the front of the Dusit Sawan Thanya Mahaprasat Hall, with its place and size from the outline in Overture. No published height was found. The height of about 13 m, the shape and the colors are estimated from ${SEEN}. The other halls of the palace keep their plain blocks.` } },
  shrine: { draw: drawShrine, facing: 272.7, o: { id: "phra-kan-shrine", name: "Phra Kan Shrine", building: "w1128114911", at: [14.802269, 100.615047], source: `${OSM}1128114911`, notes: `${DRAWN} The plan is the outline on the map. No published height was found. The height of about 14 m, the shape and the colors are estimated from ${SEEN}. The older ruin behind it isn't drawn.` } },
  sakaeo: { draw: drawSaKaeo, facing: 180, o: { id: "sa-kaeo-circle", name: "Sa Kaeo Circle", building: "n14188561438", at: [14.799658, 100.634205], source: "https://www.openstreetmap.org/node/14188561438", notes: `${DRAWN} The base is the island on the map. No published height was found. The height of about 29 m, the shape and the colors are estimated from ${SEEN}. The four footbridges aren't drawn.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "lopburi-"));
try {
  // The hall comes before the prang, because the last one names the temple they share.
  for (const name of ["samyot", "wihan", "mahathat", "khaek", "palace", "shrine", "sakaeo"]) {
    if (only && only !== name) continue;
    const { draw, facing, o } = ALL[name], g = draw(), file = path(out, `${name}.glb`);
    writeFileSync(folder === "--test" ? path(by, `${name}.glb`) : file, glb(g));
    if (folder === "--test") { console.log(name, [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles"); continue; }
    // The front is drawn toward the south.
    await addLandmark(folder, file, { ...o, by, turn: facing - 180, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
