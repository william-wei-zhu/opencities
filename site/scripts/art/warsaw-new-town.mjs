// Krasiński Square and the New Town Market Square in Warsaw: the Supreme Court with its columns, the Warsaw Uprising Monument with its steps, and the well, bears and paving of the market.
// Outlines and columns come from OpenStreetMap (warsaw-new-town.json). Heights are measured on GUGiK's open surface model, and the rest is drawn by eye from openly licensed photos.
// Run with: node site/scripts/art/warsaw-new-town.mjs [ids]. It follows the map's ground, so run it again after the ground changes.
import { writeFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { lightShape, packNear, sheetOf } from "../../../packages/opencities/src/builder/detail.mjs";
import { surfaceOf } from "../../../packages/opencities/src/builder/glb.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { CENTER, KX, KY, folder, ground, hills, model, putPits, read, spotted, turning, viewedWith } from "./map-kit.mjs";
import { grow, sides } from "./masonry.mjs";
import { abs, box, cut, egg, join, lighten, mesh, noise, rod } from "./sculpt.mjs";

const { PI, cos, sin, hypot, max, min, floor, round, atan2 } = Math, D = read(new URL("warsaw-new-town.json", import.meta.url));
let seed = 5;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (list) => list[floor(chance() * list.length)], between = (a, b) => a + (b - a) * chance();
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const up = (r) => (turning(r) < 0 ? [...r].reverse() : r);

// ---------------------------------------------------------------- Krasiński Square's levels
// The map's ground has a height every 32 m, too coarse for the terrace with its eight steps, so both are cut into it. All heights here are meters above the sea.
const TERRACE = 106.3, FOOT = 104.95, RIGHT = [0.8301, 0.5576], DOWN = [0.5576, -0.8301];
const sea = (p) => round((ground(...p) + hills.low) * 100) / 100;
const S1 = [-357, 1029.2], C = [S1[0] + RIGHT[0] * 35.5, S1[1] + RIGHT[1] * 35.5], B = [-346.5, 1059.3], P1 = [-377.4, 1037.4], A = [-379.2, 1036.2], WIDE = 4.2, F1 = S1.map((v, i) => v + DOWN[i] * WIDE), F2 = C.map((v, i) => v + DOWN[i] * WIDE), E1 = [-313, 1035.5], E2 = [-304.4, 1025.6], W2 = [-335, 996.8];
{
  const g = (p) => [...spotted(p), sea(p)], h = (p, z) => [...spotted(p), z];
  putPits((name) => name.startsWith("Krasiński Square"), [{
    name: "Krasiński Square", edge: [A, B, C, E1, E2, W2].map(spotted),
    floor: [[h(F1, FOOT), h(F2, FOOT), g(E1)], [h(P1, TERRACE), h(B, TERRACE), h(C, TERRACE), h(S1, TERRACE)], [h(S1, TERRACE), h(C, TERRACE), h(F2, FOOT), h(F1, FOOT)], [h(F1, FOOT), g(E1), g(E2)], [h(F1, FOOT), g(E2), g(W2)], [h(C, TERRACE), h(F2, FOOT), g(E1)], [g(A), h(P1, TERRACE), h(B, TERRACE)], [g(A), h(P1, TERRACE), h(S1, TERRACE)], [g(A), h(S1, TERRACE), g(W2)], [h(S1, TERRACE), h(F1, FOOT), g(W2)]],
  }]);
}
const level = viewedWith("Krasiński Square");
// The flat pieces of the square, for laying paving on them without a gap.
const PIECES = [[F1, F2, E1], [F1, E1, E2], [F1, E2, W2]], DECK = [P1, B, C, S1];

// ---------------------------------------------------------------- shapes
const clip = (ring, f) => { const out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = f(p), b = f(q); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b))); }); return out; };
/** The part of a flat shape inside a convex one. */
const inside = (ring, hull) => { const h = up(hull); return h.reduce((r, a, i) => { const b = h[(i + 1) % h.length]; return r.length ? clip(r, (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) : r; }, ring); };
const CELL = (2 * hills.half) / (hills.across - 1) / (hills.fine?.across ?? 1);
/** Cuts a flat shape along the ground's own cells, so what lies on the ground bends where it does. */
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
const flat = (m, name, piece, h) => { for (let i = 1; i + 1 < piece.length; i++) { let t = [piece[0], piece[i], piece[i + 1]]; const w = turning(t); if (abs(w) < 2e-4) continue; if (w < 0) t = [t[0], t[2], t[1]]; m.s.tri(name, ...t.map(([x, y]) => [x, h([x, y]), -y])); } };
const triangles = (ring) => ShapeUtils.triangulateShape(ring.map((p) => new Vector2(...p)), []).map((t) => t.map((i) => ring[i]));
const drape = (m, name, ring, lift) => { for (const t of triangles(ring)) for (const p of cells(t)) flat(m, name, p, ([x, y]) => m.low(x, y) + lift); };
/** Paving on the lower square, piece by piece. The height is read a little inside each piece, where no wall is near. */
const lay = (m, name, ring, lift) => { for (const three of PIECES) { const mid = [0, 1].map((k) => (three[0][k] + three[1][k] + three[2][k]) / 3), z = three.map((p) => level(...p.map((v, k) => v + (mid[k] - v) * 0.02))), h = (p) => { const [a, b, c] = three, w = turning(three), u = turning([p, b, c]) / w, v = turning([a, p, c]) / w; return z[0] * u + z[1] * v + z[2] * (1 - u - v) - hills.low - m.foot + lift; }; const piece = inside(ring, three); if (piece.length > 2) flat(m, name, piece, h); } };
const band = (a, b, wide) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = [((b[1] - a[1]) / l) * wide / 2, ((a[0] - b[0]) / l) * wide / 2]; return [[a[0] - n[0], a[1] - n[1]], [a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]]]; };
const square = ([x, y], half, a, deep = half) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * half * cos(a) - j * deep * sin(a), y + i * half * sin(a) + j * deep * cos(a)]);
const turned = ([x, y], r, n, a = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(a + (i / n) * 2 * PI), y + r * sin(a + (i / n) * 2 * PI)]);
/** A straight bar. The shared one is drawn inside out unless its height is below zero. */
const rail = (s, name, a, b, wide, high = wide) => s.bar(name, a, b, wide, -high);
/** A low cushion of leaves. */
const bush = (m, [x, y], z, r, h, color) => m.s.skin(color, [[0.75, 0], [1, 0.45], [0.7, 0.85], [0.25, 1]].map(([k, q]) => turned([x, y], r * k * between(0.85, 1.12), 7, chance()).map(([e, n]) => [e, z + h * q * between(0.92, 1.08), -n])));

// ---------------------------------------------------------------- figures
const paint = (p) => ({ ...p, color: Array.from({ length: p.position.length / 3 }, () => [1, 1, 1]) }), simple = (p, error) => lighten(paint(p), error);
const span = (points, r) => [0, 1, 2].map((k) => min(...points.map((p) => p[k])) - r).concat([0, 1, 2].map((k) => max(...points.map((p) => p[k])) + r));
/** A person about 1.8 m tall: x is ahead, y up and z to the right. */
function person(o) {
  const { pelvis: p, chest: c, head: h, kneeL, footL, kneeR, footR, elbowL, handL, elbowR, handR, hat, robe, rifle } = o, near = (a, d) => a.map((v, i) => v + d[i]);
  const hipL = near(p, [0, -0.02, -0.11]), hipR = near(p, [0, -0.02, 0.11]), armL = near(c, [0, 0.12, -0.21]), armR = near(c, [0, 0.12, 0.21]), waist = mix(p, c, 0.45);
  const f = (x, y, z) => {
    let d = join(egg(x - c[0], y - c[1], z - c[2], 0.16, 0.25, 0.23), egg(x - p[0], y - p[1], z - p[2], 0.16, 0.18, 0.19), 0.1);
    d = join(d, rod(x, y, z, p, c, 0.15, 0.16), 0.08);
    d = join(d, rod(x, y, z, armL, armR, 0.085), 0.06);
    d = join(d, rod(x, y, z, near(c, [0, 0.18, 0]), h, 0.06), 0.04);
    for (const [a, k, t] of [[hipL, kneeL, footL], [hipR, kneeR, footR]]) { d = join(d, rod(x, y, z, a, k, 0.125, 0.095), 0.05); d = join(d, rod(x, y, z, k, t, 0.1, 0.075), 0.03); d = join(d, rod(x, y, z, t, near(t, [0.15, -0.02, 0]), 0.055, 0.045), 0.03); }
    for (const [a, e, w] of [[armL, elbowL, handL], [armR, elbowR, handR]]) { d = join(d, rod(x, y, z, a, e, 0.078, 0.062), 0.04); d = join(d, rod(x, y, z, e, w, 0.06, 0.042), 0.03); d = join(d, egg(x - w[0], y - w[1], z - w[2], 0.06, 0.05, 0.045), 0.02); }
    // The hem of a jacket, or a robe down to the ground.
    if (robe) d = join(d, rod(x, y, z, waist, [p[0], 0.05, p[2]], 0.2, 0.27), 0.08); else d = join(d, rod(x, y, z, waist, near(p, [0, -0.13, 0]), 0.17, 0.2), 0.05);
    // Folds.
    d += 0.02 * noise(x * 9, y * 6, z * 9) + 0.01 * noise(x * 19, y * 15, z * 19) - 0.012;
    d = join(d, egg(x - h[0], y - h[1], z - h[2], 0.105, 0.135, 0.085), 0.02);
    d = join(d, egg(x - h[0] - 0.1, y - h[1] + 0.02, z - h[2], 0.03, 0.03, 0.018), 0.015);
    if (hat === "helmet") { d = min(d, max(egg(x - h[0], y - h[1] - 0.05, z - h[2], 0.15, 0.125, 0.13), h[1] + 0.02 - y)); d = min(d, egg(x - h[0], y - h[1] - 0.035, z - h[2], 0.185, 0.02, 0.165)); }
    if (hat === "cap") { d = join(d, egg(x - h[0], y - h[1] - 0.09, z - h[2], 0.125, 0.06, 0.115), 0.01); d = min(d, egg(x - h[0] - 0.12, y - h[1] - 0.065, z - h[2], 0.075, 0.015, 0.07)); }
    if (rifle) d = min(d, rod(x, y, z, ...rifle, 0.034, 0.022));
    return d;
  };
  return mesh(f, span([p, c, h, kneeL, footL, kneeR, footR, elbowL, handL, elbowR, handR, ...(rifle ?? [])], 0.32), 0.036);
}
const POSES = {
  runs: { pelvis: [0, 0.92, 0], chest: [0.2, 1.32, 0], head: [0.36, 1.68, 0], kneeL: [0.38, 0.62, -0.13], footL: [0.42, 0.1, -0.14], kneeR: [-0.14, 0.5, 0.14], footR: [-0.52, 0.32, 0.15], elbowL: [0.05, 1.12, -0.42], handL: [0.28, 0.95, -0.46], elbowR: [0.34, 1.1, 0.4], handR: [0.6, 1.0, 0.34], hat: "helmet", rifle: [[0.25, 0.92, -0.5], [0.95, 1.08, 0.3]] },
  lunges: { pelvis: [-0.1, 0.72, 0], chest: [0.28, 0.98, 0], head: [0.58, 1.2, 0.02], kneeL: [0.38, 0.55, -0.16], footL: [0.36, 0.08, -0.18], kneeR: [-0.42, 0.36, 0.16], footR: [-0.86, 0.1, 0.18], elbowL: [0.42, 0.72, -0.4], handL: [0.62, 0.48, -0.36], elbowR: [0.3, 0.7, 0.42], handR: [0.6, 0.6, 0.36], hat: "helmet" },
  stands: { pelvis: [0, 0.94, 0], chest: [0.05, 1.38, 0], head: [0.1, 1.72, 0], kneeL: [0.08, 0.5, -0.13], footL: [0.02, 0.08, -0.15], kneeR: [0.03, 0.5, 0.13], footR: [-0.1, 0.08, 0.16], elbowL: [0.1, 1.12, -0.36], handL: [0.36, 1.06, -0.12], elbowR: [0.08, 1.1, 0.36], handR: [0.32, 0.98, 0.16], hat: "none" },
  points: { pelvis: [0, 0.94, 0], chest: [0.08, 1.36, 0], head: [0.16, 1.7, 0], kneeL: [0.16, 0.52, -0.14], footL: [0.18, 0.08, -0.15], kneeR: [-0.08, 0.5, 0.14], footR: [-0.3, 0.09, 0.16], elbowL: [0.3, 1.46, -0.46], handL: [0.56, 1.44, -0.72], elbowR: [0.1, 1.12, 0.38], handR: [0.32, 0.98, 0.24], hat: "helmet" },
  armed: { pelvis: [0, 0.92, 0], chest: [0.1, 1.34, 0], head: [0.2, 1.68, 0], kneeL: [0.26, 0.54, -0.14], footL: [0.3, 0.08, -0.16], kneeR: [-0.12, 0.48, 0.14], footR: [-0.4, 0.09, 0.17], elbowL: [0.32, 1.1, -0.34], handL: [0.5, 1.12, -0.05], elbowR: [0.04, 1.06, 0.38], handR: [0.24, 0.94, 0.26], hat: "cap", rifle: [[0.12, 0.78, 0.5], [0.72, 1.5, -0.4]] },
  leans: { pelvis: [-0.35, 0.5, 0], chest: [0.02, 0.8, 0], head: [0.24, 1.08, 0], kneeL: [0.05, 0.42, -0.16], footL: [-0.05, 0.08, -0.2], kneeR: [-0.7, 0.24, 0.12], footR: [-1.1, 0.1, 0.14], elbowL: [0.22, 0.56, -0.36], handL: [0.44, 0.34, -0.3], elbowR: [0.18, 0.55, 0.36], handR: [0.5, 0.52, 0.24], hat: "cap", rifle: [[0.2, 0.3, 0.4], [0.9, 0.75, 0]] },
  // The second group: one goes down into the sewer, one helps, and a priest stands by.
  sinks: { pelvis: [-0.1, 0.34, 0], chest: [0.06, 0.78, 0], head: [0.3, 1.02, 0], kneeL: [0.12, 0.12, -0.16], footL: [-0.1, -0.1, -0.16], kneeR: [0.12, 0.12, 0.16], footR: [-0.1, -0.1, 0.16], elbowL: [0.16, 0.5, -0.36], handL: [0.3, 0.1, -0.4], elbowR: [0.16, 0.5, 0.36], handR: [0.24, 0.1, 0.42], hat: "cap", rifle: [[0.18, 0.05, 0.22], [0.12, 1.2, 0.22]] },
  helps: { pelvis: [-0.42, 0.98, 0], chest: [0.02, 1.26, 0], head: [0.26, 1.46, 0], kneeL: [-0.1, 0.72, -0.16], footL: [-0.35, 0.5, -0.18], kneeR: [-0.5, 0.52, 0.16], footR: [-0.9, 0.5, 0.18], elbowL: [0.2, 0.98, -0.34], handL: [0.4, 0.72, -0.2], elbowR: [0.2, 0.96, 0.32], handR: [0.42, 0.72, 0.14], hat: "helmet" },
  crawls: { pelvis: [-0.45, 0.6, 0], chest: [0, 0.84, 0], head: [0.26, 1.02, 0], kneeL: [-0.3, 0.2, -0.15], footL: [-0.75, 0.1, -0.16], kneeR: [-0.4, 0.2, 0.15], footR: [-0.85, 0.1, 0.16], elbowL: [0.14, 0.5, -0.32], handL: [0.24, 0.12, -0.32], elbowR: [0.2, 0.6, 0.3], handR: [0.42, 0.6, 0.12], hat: "none" },
  priest: { pelvis: [0, 0.94, 0], chest: [0, 1.38, 0], head: [0.05, 1.73, 0], kneeL: [0.03, 0.5, -0.1], footL: [0.02, 0.06, -0.12], kneeR: [0.03, 0.5, 0.1], footR: [0.02, 0.06, 0.12], elbowL: [0.06, 1.12, -0.33], handL: [0.3, 1.14, -0.05], elbowR: [0.06, 1.12, 0.33], handR: [0.3, 1.12, 0.06], hat: "none", robe: true },
};
/** A tall woman in a long dress, one of the three that carry the court's corner. */
const lady = () => mesh((x, y, z) => {
  let d = join(egg(x, y - 1.36, z, 0.13, 0.25, 0.19), egg(x, y - 0.95, z, 0.16, 0.2, 0.2), 0.12);
  d = join(d, rod(x, y, z, [0, 0.95, 0], [0.02, 0.05, 0], 0.17, 0.27), 0.12); d = join(d, rod(x, y, z, [0, 1.5, 0], [0.02, 1.75, 0], 0.055), 0.03);
  for (const s of [-1, 1]) { d = join(d, rod(x, y, z, [0, 1.48, s * 0.17], [-0.03, 1.15, s * 0.25], 0.055, 0.045), 0.03); d = join(d, rod(x, y, z, [-0.03, 1.15, s * 0.25], [0.06, 0.84, s * 0.22], 0.042, 0.035), 0.02); d = join(d, egg(x - 0.1, y - 1.4, z - s * 0.075, 0.06, 0.065, 0.065), 0.03); }
  d += 0.012 * sin(atan2(z, x) * 9 + y * 3) * max(0, 1 - y) + 0.004 * noise(x * 20, y * 14, z * 20);
  d = join(d, egg(x - 0.03, y - 1.82, z, 0.1, 0.13, 0.085), 0.02);
  return join(d, egg(x + 0.02, y - 1.86, z, 0.12, 0.12, 0.105), 0.02);
}, [-0.4, -0.02, -0.42, 0.42, 2.05, 0.42], 0.03);
/** A bear sitting with a shield before it. */
const bear = () => mesh((x, y, z) => {
  let d = join(egg(x + 0.12, y - 0.42, z, 0.36, 0.42, 0.34), egg(x + 0.02, y - 0.86, z, 0.26, 0.32, 0.27), 0.15);
  d = join(d, egg(x - 0.1, y - 1.25, z, 0.2, 0.18, 0.17), 0.08); d = join(d, egg(x - 0.31, y - 1.2, z, 0.14, 0.08, 0.08), 0.04);
  for (const s of [-1, 1]) { d = join(d, egg(x - 0.02, y - 1.42, z - s * 0.13, 0.03, 0.055, 0.05), 0.02); d = join(d, rod(x, y, z, [-0.05, 0.3, s * 0.27], [0.42, 0.1, s * 0.24], 0.16, 0.1), 0.05); d = join(d, rod(x, y, z, [0.05, 0.98, s * 0.24], [0.2, 0.7, s * 0.3], 0.1, 0.085), 0.05); d = join(d, rod(x, y, z, [0.2, 0.7, s * 0.3], [0.4, 0.8, s * 0.12], 0.08, 0.07), 0.04); }
  d += 0.012 * noise(x * 14, y * 12, z * 14);
  return min(d, box(x - 0.42, y - 0.5, z, 0.045, 0.42, 0.21, 0.02));
}, [-0.65, -0.03, -0.55, 0.65, 1.6, 0.55], 0.035);

/** The model's triangles, with its figures in place. */
function soupOf({ m, bodies = [] }) {
  const out = m.soup(), x0 = (m.at[1] - CENTER[1]) * KX, y0 = (m.at[0] - CENTER[0]) * KY;
  for (const { name, part, spot: [x, n], y, facing, size } of bodies) {
    const [what, hex] = name.split(" "), kind = surfaceOf({ name: what }), color = parseInt(hex.slice(1), 16), c = cos(facing), d = sin(facing), turn = ([a, b, e]) => [a * c + e * d, b, e * c - a * d];
    for (let i = 0; i < part.index.length; i += 3) {
      for (const j of part.index.slice(i, i + 3)) { const w = turn(part.position.slice(j * 3, j * 3 + 3)); out.position.push(x + w[0] * size - x0, y + w[1] * size, -n + w[2] * size + y0); out.normal.push(...turn(part.normal.slice(j * 3, j * 3 + 3))); out.uv.push(0, 0); out.color.push(color); }
      out.kind.push(kind); out.under.push(kind); out.picture.push(0); out.flat.push(0);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the Supreme Court
const GLASS = "glass #5f93b5", DEEP = "glass #2f4f68", FRAME = "stone #9fc0c4", COPPER = ["stone #a5c9bb", "stone #97bfb1", "stone #b0cfc3", "stone #8ab5a6"], RIB = "stone #7fa99b", SIGN = "stone #bccabd", BEAM = "stone #b9d0c5", INK = "stone #3d4a48", LAWN = "grass #7f9449", LEAF = ["leaves #4f6b34", "leaves #5d7a3c", "leaves #42592c"], GRAVEL = "stone #a7a8a2";
function court(far, parts) {
  const m = model([-405, 1100]), { s } = m, Z = D.court, bodies = [], TOP = 17.7, ringOf = (r) => up(r);
  const body = (ring, y0, y1, roof = GRAVEL) => {
    const r = ringOf(ring); m.block(GLASS, r, y0, y1, { top: roof, base: y0 > 0 });
    if (far) return;
    for (const f of sides(r)) {
      if (f.long < 1.2) continue;
      const n = max(1, round(f.long / 1.9)), rows = max(1, round((y1 - y0) / 3.1));
      for (let i = 0; i <= n; i++) { const u = -f.long / 2 + (f.long * i) / n; m.k.pane(FRAME, f, u - 0.045, u + 0.045, y0, y1, 0.05); }
      for (let j = 0; j <= rows; j++) { const y = y0 + ((y1 - y0) * j) / rows; m.k.pane(FRAME, f, -f.long / 2, f.long / 2, y - 0.05, y + 0.05, 0.055); }
    }
  };
  // The bodies of glass. The two deep yards are skylights.
  body(Z.main, -1.5, TOP, LAWN); body(Z.ipn, -1.5, TOP); body(Z.west, 4, TOP); body(Z.east, 4, TOP); body(Z.bridge, 8, TOP); body(Z.back, 12, TOP); body(Z.link, 8, 12); body(Z.court, 6, TOP);
  for (const { ring } of D.low) { const r = ringOf(ring); m.block(BEAM, grow(r, 0.4), TOP - 0.1, TOP + 0.35); m.block(DEEP, grow(r, -0.3), TOP, TOP + 0.5); if (!far) for (const f of sides(grow(r, -0.3))) if (f.long > 12) for (let u = -f.long / 2; u < f.long / 2; u += 2.4) rail(s, FRAME, f.at(u, TOP + 0.52, 0), f.at(u, TOP + 0.52, -max(8, 0)), 0.09); }
  for (const { ring, z } of D.up) body(ring, TOP, z - 105.9);
  for (const { ring, z } of D.top) m.block("metal #a8b4b6", ringOf(ring), 21, z - 105.9, { top: "metal #8d989a" });
  // Entablatures: flat slabs of ribbed copper, with bushes on top.
  for (const key of ["front", "street", "free", "corner", "ipnfront", "n1", "n2", "n3"]) {
    const r = ringOf(Z[key]);
    m.block(BEAM, r, 12, 14, { base: true, top: "stone #8f9a90" });
    if (!far) for (const f of sides(r)) if (f.long > 0.3) for (let j = 0; j < (parts.phone ? 3 : 7); j++) m.k.pane(RIB, f, -f.long / 2, f.long / 2, 12.14 + j * 0.27, 12.22 + j * 0.27, 0.02);
  }
  const sameRow = (x, y) => D.columns.some(([a, b]) => hypot(a - x, b - y) < 0.6 && x !== a);
  D.columns.forEach(([x, y, a], i) => {
    const lone = y < 1040 && x > -322, h = lone ? 11.6 : 12, c = COPPER[i % 4], r = square([x, y], 0.76, a);
    m.block(c, r, -2.2, h - 1.75); m.block(SIGN, grow(r, 0.05), h - 1.75, h, { top: RIB });
    if (far || sameRow(x, y)) return;
    sides(up(r)).forEach((f, side) => {
      for (let k = 0; k < 6; k++) { if (parts.phone && (k === 1 || k === 4)) continue; const u = -0.62 + k * 0.248; if (k !== 2 && k !== 3) m.k.pane(RIB, f, u - 0.035, u + 0.035, -1.5, h - 1.85, 0.015); else { m.k.pane(RIB, f, u - 0.035, u + 0.035, -1.5, 3, 0.015); m.k.pane(RIB, f, u - 0.035, u + 0.035, 5, h - 1.85, 0.015); } }
      m.k.pane(RIB, f, -0.76, 0.76, 2.72, 2.8, 0.02);
      // A legal saying in dark letters, as short lines.
      if (!parts.phone) for (let j = 0; j < 6; j++) { const w = 0.2 + 0.2 * chance(); m.k.pane(INK, f, -w, w, 3.3 + j * 0.25, 3.4 + j * 0.25, 0.022); }
      // Scales on the court's columns, and the anchor of Fighting Poland beside the monument.
      const q = h - 0.9, line = (p) => { for (let j = 1; j < p.length; j++) rail(s, "stone #dfe8dc", f.at(p[j - 1][0], q + p[j - 1][1], 0.08), f.at(p[j][0], q + p[j][1], 0.08), 0.075); };
      if (parts.phone && side % 2) return;
      if (x > -346.5) { line([[0, -0.3], [0, 0.55], [0.25, 0.5], [0.3, 0.3], [0, 0.12]]); line([[-0.42, -0.05], [-0.3, -0.42], [0, -0.3], [0.3, -0.42], [0.42, -0.05]]); }
      else { line([[0, -0.45], [0, 0.5]]); line([[-0.45, 0.3], [0.45, 0.3]]); for (const g of [-1, 1]) line([[g * 0.6, -0.1], [g * 0.45, 0.3], [g * 0.3, -0.1], [g * 0.6, -0.1]]); }
    });
  });
  // Bushes behind the edge of every entablature, seen from the street.
  if (!far) for (const [x, y] of D.columns) { if (x > -347 && y < 1061) continue; const into = [-385, 1075], d = hypot(into[0] - x, into[1] - y), p = [x + ((into[0] - x) / d) * 0.1, y + ((into[1] - y) / d) * 0.1]; for (const g of [-0.7, 0.7]) { const row = Z.main.length && abs(x + 415) < 40 && y < 1112 ? [0.55, -0.83] : [0.83, 0.56]; bush(m, [p[0] + row[0] * g, p[1] + row[1] * g], 13.95, between(0.65, 0.95), between(0.7, 1.15), pick(LEAF)); } }
  // Flags over the bridge.
  for (const u of far ? [] : [0.3, 0.42, 0.54, 0.66]) { const p = mix(Z.bridge[0], Z.bridge[2], u); rail(s, "metal #c9cdcf", [p[0], TOP, -p[1]], [p[0], TOP + 7, -p[1]], 0.09); for (const [c, q] of [["fabric #f1f1ee", 5.95], ["fabric #c8263a", 5.05]]) for (const back of [0, 1]) { const w = [[0, q], [1.5, q - 0.12], [1.5, q + 0.78], [0, q + 0.9]].map(([a, b]) => [p[0] + a * 0.85, TOP + b, -p[1] - a * 0.5]); s.quad(c, ...(back ? w.reverse() : w)); } }
  if (!far) for (const p of [[-402, 1133.6], [-405.4, 1137], [-399.2, 1139.4]]) bodies.push({ name: "stone #6fa08c", part: parts.lady, spot: p, y: m.low(...p), facing: -0.6, size: 3.05 });
  return { m, bodies };
}

// ---------------------------------------------------------------- the Warsaw Uprising Monument
const PALE = "stone #b9b5aa", SHADE = "stone #8b8880", DARK = "stone #5f564b", DARKER = "stone #4a433b", BRONZE = "metal #75695a", COBBLE = "block #5c5d5f", JOINT = "stone #7b7b79", GRANITE = "block #b4aea1", STEP = "stone #b8b1a3", RISER = "stone #918b7f";
const along = (r, d) => [S1[0] + RIGHT[0] * r + DOWN[0] * d, S1[1] + RIGHT[1] * r + DOWN[1] * d];
function uprising(far, parts) {
  const m = model([-346, 1040]), { s } = m, deck = TERRACE - hills.low - m.foot, bodies = [], at = (z) => deck + z;
  // A slab that rises off the ground, with a keel below. Heights are [at the foot, at the high end].
  const slab = (back, front, wb, wf, top, mid, low) => {
    const l = hypot(front[0] - back[0], front[1] - back[1]), d = [(front[0] - back[0]) / l, (front[1] - back[1]) / l], n = [d[1], -d[0]], ring = (kb, kf, z, pull) => [[back, -1, wb * kb, z[0], 0], [back, 1, wb * kb, z[0], 0], [front, 1, wf * kf, z[1], pull], [front, -1, wf * kf, z[1], pull]].map(([p, side, w, y, q]) => [p[0] + (n[0] * side * w) / 2 - d[0] * q, at(y), -(p[1] + (n[1] * side * w) / 2 - d[1] * q)]);
    s.skin(SHADE, [ring(0.55, 0.3, low, 1.5), ring(1, 1, mid, 0)], { cap: false, base: true }); s.skin(PALE, [ring(1, 1, mid, 0), ring(1, 1, top, 0)]);
  };
  slab([-354.2, 1048.2], [-350.2, 1038.4], 5.4, 3.6, [3.6, 7.6], [2, 5.7], [-0.2, 4.3]);
  slab([-335.8, 1047.6], [-347, 1038.3], 3.4, 3.6, [2.1, 9], [0.7, 7.1], [-0.3, 5.6]);
  m.block(PALE, up(square([-335.6, 1047.8], 1.5, 0.69, 1.75)), at(-0.3), at(2.1));
  const plate = (p, a, wide, thick, y0, l, r, name = DARK) => { const q = square(p, wide / 2, a, thick / 2); s.skin(name, [q.map(([x, y]) => [x, at(y0), -y]), q.map(([x, y], i) => [x, at(i === 0 || i === 3 ? l : r), -y])]); };
  // The broken walls between the slabs.
  if (far) { plate([-349, 1042.4], 0.5, 3, 1.2, 0, 6.2, 7.4); plate([-342.6, 1043.6], 0.69, 9, 0.6, 0, 4.4, 1.6); return { m, bodies }; }
  for (let i = 0; i < 11; i++) { const t = i / 10; plate([-350.6 + t * 4.2 + between(-0.2, 0.2), 1042.6 - t * 0.6 + between(-0.6, 0.6)], between(0.1, 1), between(0.5, 1.1), between(0.25, 0.5), between(-0.2, 0.4), between(4.6, 7.6), between(5.2, 8.4), pick([DARK, DARKER])); }
  for (let i = 0; i < 9; i++) { const t = i / 8; plate([-346.4 + t * 8 + between(-0.1, 0.1), 1040.9 + t * 6.2], 0.69 + between(-0.2, 0.2), 1.25, between(0.3, 0.6), -0.1, 5.2 - t * 3.9 + between(-0.2, 0.3), 5 - t * 3.9, pick([DARK, DARKER])); }
  // The brick wall that falls away toward the soldiers, brick by brick.
  const w0 = [-355.6, 1043], w1 = [-350.4, 1036.8], long = hypot(w1[0] - w0[0], w1[1] - w0[1]), face = sides([w0, w1, [w1[0] + 0.4, w1[1] + 0.33], [w0[0] + 0.4, w0[1] + 0.33]])[0], crest = (u) => 5 - ((u + long / 2) / long) * 3.4;
  m.k.slab(DARKER, face, [[-long / 2, at(-0.2)], [long / 2, at(-0.2)], [long / 2, at(crest(long / 2))], [-long / 2, at(crest(-long / 2))]], -0.5, 0);
  for (let j = 0; j < 17; j++) for (let u = -long / 2 + (j % 2) * 0.3; u < long / 2 - 0.3; u += 0.62) if (0.02 + j * 0.29 + 0.25 < crest(u + 0.3) + 0.15 && (!parts.phone || (j + round(u / 0.62)) % 3 === 0)) for (const d of [between(0.02, 0.13)]) m.k.block(pick([DARK, DARKER, BRONZE]), face, u, u + 0.57, at(0.02 + j * 0.29), at(0.27 + j * 0.29), 0, d + (u < -long / 2 + 1.2 ? 0.12 : 0));
  // Rubble around the feet.
  const rubble = (p, r, n, h) => { for (let i = 0; i < n; i++) { const a = between(0, 6.28), q = between(0, r); plate([p[0] + q * cos(a), p[1] + q * sin(a)], between(0, 3), between(0.35, 0.95), between(0.3, 0.7), -0.1, between(0.15, h), between(0.15, h), pick([DARK, DARKER, BRONZE])); } };
  rubble([-353.6, 1036.7], 1.4, 14, 0.9); rubble([-349, 1036.6], 1.3, 14, 0.8); rubble([-347.5, 1039.4], 0.9, 8, 0.7); rubble([-340.6, 1043], 1.2, 8, 0.6);
  const SW = atan2(-0.55, -0.83), S = atan2(DOWN[1], DOWN[0]);
  for (const [pose, x, y, facing, z = 0] of [["runs", -354.6, 1036.9, SW], ["lunges", -350.7, 1035.4, S - 0.35], ["stands", -351.7, 1038.2, S], ["armed", -349.6, 1037.7, S - 0.2, 0.25], ["points", -347.6, 1037.4, S - 0.5], ["runs", -344.2, 1038.4, S - 0.55], ["armed", -341.7, 1040.9, S], ["leans", -339, 1043.4, S + 0.3]]) bodies.push({ name: BRONZE, part: parts[pose], spot: [x, y], y: at(z), facing, size: 1.5 });
  // The steps, and granite with dark bands on the terrace.
  const N = 8;
  for (let i = 0; i < N; i++) {
    const h0 = FOOT + ((TERRACE - FOOT) * (N - i)) / N - hills.low - m.foot, d0 = (WIDE * i) / N, d1 = (WIDE * (i + 1)) / N, q = [along(0, d0), along(0, d1), along(35.5, d1), along(35.5, d0)];
    flat(m, STEP, q, () => h0 + 0.02); const [, a, b] = q; s.quad(RISER, [a[0], h0 - 0.19, -a[1]], [b[0], h0 - 0.19, -b[1]], [b[0], h0 + 0.02, -b[1]], [a[0], h0 + 0.02, -a[1]]);
  }
  const paved = (name, ring, lift) => { const r = inside(ring, DECK); if (r.length > 2) flat(m, name, r, () => deck + lift); };
  paved(COBBLE, DECK, 0.05);
  for (let i = 0; i < 9; i++) paved(GRANITE, [along(-14 + i * 2.9, 0), along(-14 + i * 2.9 + 2.35, 0), along(-14 + i * 2.9 + 2.35, -7.5), along(-14 + i * 2.9, -7.5)], 0.08);
  paved(GRANITE, [along(12, 0), along(35.4, 0), along(35.4, -1.1), along(12, -1.1)], 0.08);
  // The lower square: dark cobbles with a wide net of paler lines, and slabs along Długa Street.
  const all = [F1, F2, E1, E2, W2]; lay(m, COBBLE, all, 0.05);
  for (let i = 0; i < 9; i++) lay(m, JOINT, band(along(i * 6, WIDE - 1), along(i * 6, 45), 0.22), 0.075);
  for (let i = 1; i < 7; i++) lay(m, JOINT, band(along(-2, WIDE + i * 6), along(56, WIDE + i * 6), 0.22), 0.075);
  lay(m, GRANITE, band(mix(W2, E2, 0), mix(W2, E2, 1), 5), 0.08);
  // The kerb and hedge between the square and the street.
  const wall = (a, b, wide, h, name) => { const n = 10; for (let i = 0; i < n; i++) { const p = mix(a, b, i / n), q = mix(a, b, (i + 1) / n), r = up(band(p, q, wide)), base = max(level(...p), level(...q)) - hills.low - m.foot; m.block(name, r, base - 1.6, base + h); } };
  wall(mix(F1, W2, 0.12), mix(F1, W2, 0.97), 0.4, 0.35, GRANITE);
  for (let i = 0; i < 46; i++) { const p = mix(S1, W2, between(0.03, 0.5)), q = [p[0] - between(0.8, 3), p[1] - between(0.4, 1.2)]; bush(m, q, level(...q) - hills.low - m.foot - 0.1, between(0.6, 1), between(0.6, 1.1), pick(LEAF)); }
  // The second group: a manhole, a block of ruins, and four people.
  const z = (x, y) => level(x, y) - hills.low - m.foot + 0.05, g = z(-346.5, 1016.8), rock = [[-348.9, 1015.7], [-346.6, 1016.1], [-345.9, 1017.9], [-347, 1019.4], [-349.6, 1018.1]];
  const lifted = (r, y) => up(r).map(([x, n]) => [x + between(-0.1, 0.1), y + between(-0.05, 0.05), -n + between(-0.1, 0.1)]);
  s.skin(DARKER, [lifted(grow(up(rock), -0.35), g - 0.2), lifted(grow(up(rock), -0.1), g + 0.8), lifted(rock, g + 1.75)]);
  for (const f of sides(up(rock))) for (let j = 0; j < 5; j++) for (let u = -f.long / 2; u < f.long / 2 - 0.2; u += between(0.3, 0.55)) m.k.block(pick([DARK, DARKER, BRONZE]), f, u, u + between(0.22, 0.42), g + 0.05 + j * 0.33, g + 0.34 + j * 0.33, -0.4, between(-0.1, 0.12));
  m.block(DARKER, turned([-345.6, 1015], 0.95, 16), g - 0.2, g + 0.04);
  for (const [pose, x, y, facing, lift = 0, size = 1.5] of [["sinks", -345.6, 1015, S], ["helps", -346.6, 1016.5, S + 0.1, 0.9], ["crawls", -347.6, 1014.6, S + 0.5], ["priest", -344.6, 1017.6, S]]) bodies.push({ name: BRONZE, part: parts[pose], spot: [x, y], y: g + lift, facing, size });
  return { m, bodies };
}

// ---------------------------------------------------------------- the New Town Market Square
const IRON = "metal #22272a", GOLD = "gold #b8954a", SETT = "block #8d867a", SLABS = "block #bcb5a6", SAND = "stone #cfc4b0";
function lamp(m, [x, y], z, phone) {
  const n = phone ? 5 : 8; m.k.turned(IRON, x, y, [[0.2, z], [0.17, z + 0.35], [0.09, z + 0.5], [0.07, z + 1], [0.05, z + 3.6], [0.07, z + 3.7]], n);
  for (const a of [0, 2.094, 4.189]) { const p = [x + 0.55 * cos(a), y + 0.55 * sin(a)]; rail(m.s, IRON, [x, z + 3.55, -y], [p[0], z + 3.75, -p[1]], 0.05); m.k.turned("lamp #f3ead0", ...p, [[0.09, z + 3.78], [0.15, z + 4.15]], 6); m.k.turned(IRON, ...p, [[0.19, z + 4.15], [0.05, z + 4.35]], 6); }
}
function market(far, parts) {
  const m = model([-190, 1430]), { s, k } = m, bodies = [], low = (p) => m.low(...p), WELL = [-212.5, 1402.8];
  // The iron well: an eight-sided step, a square shaft with bowls and lions' heads, and a column with a gilded figure.
  const g = low(WELL), a = 0.38, shaft = (h, y0, y1, name = IRON) => m.block(name, up(square(WELL, h, a)), g + y0, g + y1);
  m.block("stone #55585a", turned(WELL, 2, 8, a), g - 0.3, g + 0.3); shaft(0.72, 0.3, 0.95); shaft(0.6, 0.95, 2.6);
  if (far) { k.turned(IRON, ...WELL, [[0.3, g + 2.6], [0.2, g + 5]], 6); return { m, bodies }; }
  shaft(0.7, 2.6, 2.75); shaft(0.8, 2.75, 2.9);
  for (let i = 0; i < 4; i++) { const b = a + (i * PI) / 2, d = [cos(b), sin(b)], p = [WELL[0] + d[0] * 0.95, WELL[1] + d[1] * 0.95], q = [WELL[0] + d[0] * 0.62, WELL[1] + d[1] * 0.62], r = [WELL[0] + (d[0] - d[1]) * 0.55, WELL[1] + (d[1] + d[0]) * 0.55]; k.turned(IRON, ...p, [[0.24, g + 0.3], [0.13, g + 0.45], [0.13, g + 0.75], [0.5, g + 0.98], [0.52, g + 1.03], [0.1, g + 0.95]], 12); k.turned(IRON, ...q, [[0.03, g + 1.5], [0.17, g + 1.62], [0.17, g + 1.8], [0.03, g + 1.92]], 8); k.turned(IRON, ...r, [[0.06, g + 2.9], [0.035, g + 3.05], [0.03, g + 5.1], [0.07, g + 5.2], [0.02, g + 5.5]], 5); rail(s, IRON, [r[0], g + 4.95, -r[1]], [WELL[0], g + 5.05, -WELL[1]], 0.05); }
  k.turned(IRON, ...WELL, [[0.34, g + 2.9], [0.24, g + 3], [0.3, g + 3.3], [0.19, g + 3.45], [0.16, g + 4.6], [0.25, g + 4.75], [0.17, g + 4.85], [0.27, g + 5.05], [0.12, g + 5.3], [0.04, g + 5.45]], 12);
  k.turned(GOLD, ...WELL, [[0.02, g + 5.42], [0.11, g + 5.5], [0.11, g + 5.58], [0.02, g + 5.68]], 8); bodies.push({ name: GOLD, part: parts.stands, spot: WELL, y: g + 5.62, facing: a, size: 0.4 });
  // Setts all over, and slabs around the well and along the trees.
  drape(m, SETT, up(D.market), 0.05); drape(m, SLABS, turned(WELL, 4.6, 8, a), 0.075);
  const [e, f] = [[-148.68, 1421.31], [-199.88, 1401.02]]; drape(m, SLABS, up([mix(e, f, 0.02), mix(e, f, 0.98), mix(e, f, 0.98).map((v, i) => v + [-0.8, 2][i]), mix(e, f, 0.02).map((v, i) => v + [-0.8, 2][i])]), 0.075);
  // A low wall under the trees by nos. 5 to 9, with a bear at each end.
  const BEARS = [[-200.1, 1397.8], [-161.8, 1413]]; const n = 14;
  for (let i = 0; i < n; i++) { if (i === 6 || i === 7) continue; const p = mix(...BEARS, (i + 0.35) / n), q = mix(...BEARS, (i + 1) / n), r = up(band(mix(p, q, i ? -0.35 : 0), q, 0.42)), z = max(low(p), low(q)); m.block(SAND, r, z - 0.5, z + 0.5, { cap: false }); m.block("stone #ddd3c0", grow(r, 0.05), z + 0.5, z + 0.6); }
  for (const p of BEARS) { const z = low(p); m.block(SAND, up(square(p, 0.72, 0.38, 0.55)), z - 0.4, z + 0.65, { top: "stone #8f8c84" }); bodies.push({ name: "stone #cdbfa9", part: parts.bear, spot: p, y: z + 0.65, facing: 0.38 + PI / 2 + (p[0] < -180 ? 1.2 : -1.2), size: 0.95 }); }
  // Benches, bowls of flowers by the houses with red fronts, and lamps.
  for (const p of [[-174.4, 1408.8], [-179.1, 1406.9], [-162.8, 1412.2], [-168.8, 1411], [-212.4, 1394.1], [-207.5, 1396]]) { const z = low(p), q = (u, d) => [p[0] + cos(0.38) * u - sin(0.38) * d, p[1] + sin(0.38) * u + cos(0.38) * d]; for (const [d, h] of [[-0.18, 0.44], [0, 0.45], [0.18, 0.44]]) rail(s, "wood #6e3f2c", [q(-0.9, d)[0], z + h, -q(-0.9, d)[1]], [q(0.9, d)[0], z + h, -q(0.9, d)[1]], 0.13, 0.04); for (const h of [0.65, 0.82]) rail(s, "wood #6e3f2c", [q(-0.9, -0.3)[0], z + h, -q(-0.9, -0.3)[1]], [q(0.9, -0.3)[0], z + h, -q(0.9, -0.3)[1]], 0.04, 0.12); for (const u of [-0.7, 0.7]) { rail(s, IRON, [q(u, 0)[0], z, -q(u, 0)[1]], [q(u, 0)[0], z + 0.43, -q(u, 0)[1]], 0.06); rail(s, IRON, [q(u, -0.24)[0], z + 0.4, -q(u, -0.24)[1]], [q(u, -0.32)[0], z + 0.9, -q(u, -0.32)[1]], 0.05); } }
  const edge = [[-226.5, 1420.8], [-219.6, 1424.4], [-207.3, 1432], [-198, 1438.8], [-189.5, 1446.5]];
  for (let i = 0; i + 1 < edge.length; i++) for (const t of [0.15, 0.65]) { const p = mix(edge[i], edge[i + 1], t), z = low(p); k.turned("stone #8f8a80", ...p, [[0.25, z], [0.6, z + 0.35], [0.66, z + 0.42]], 9); bush(m, p, z + 0.36, 0.6, 0.55, pick(["leaves #8fb03a", "leaves #7da036"])); bush(m, p, z + 0.7, 0.3, 0.5, pick(["leaves #c23a5e", "leaves #4d7a34"])); }
  for (const p of [[-222, 1413.5], [-203.5, 1421], [-196, 1405], [-178, 1412], [-160, 1419], [-201.5, 1434.8], [-187, 1447.5], [-160.5, 1441]]) lamp(m, p, low(p), parts.phone);
  return { m, bodies };
}

const shapes = Object.fromEntries(Object.entries(POSES).map(([k, o]) => [k, person(o)])); shapes.lady = lady(); shapes.bear = bear();
const at = async (error) => Object.fromEntries(await Promise.all(Object.entries(shapes).map(async ([k, p]) => [k, await simple(p, error)])));
const fine = await at(0.007), coarse = { ...(await at(0.028)), phone: true };
console.log("Figures:", Object.entries(fine).map(([k, p]) => `${k} ${p.index.length / 3}/${coarse[k].index.length / 3}`).join(", "));

const SELF = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/warsaw-new-town.mjs", PHOTOS = "Colors and details are drawn by eye from openly licensed photos on Wikimedia Commons.";
const ALL = {
  "supreme-court-warsaw": { make: court, name: "Supreme Court of Poland", building: "r20413865", replaces: ["w239427815", "w1496610246", "w1496610247", "w1496610248", "w1496610251", "w1496610257", "w1496610260", "w1496610265"], notes: `Designed by Marek Budzyński and Zbigniew Badowski. The plan and the places of the columns are from OpenStreetMap in December 2026, and the heights of the roofs, yards and rooftop boxes from GUGiK's surface model of 2025. The sayings on the columns are drawn as lines, not letters. ${PHOTOS}` },
  "warsaw-uprising-monument": { make: uprising, name: "Warsaw Uprising Monument", building: "w1327606552", open: true, partly: true, notes: `Sculpted by Wincenty Kućma, with architecture by Jacek Budyń. The plan is from OpenStreetMap in December 2026, and the levels of the terrace, steps and square from GUGiK's surface model of 2025. The slabs, walls and figures are drawn by eye, so their poses and heights are estimated. ${PHOTOS}` },
  "new-town-market-square-warsaw": { make: market, name: "New Town Market Square", building: "w320220423", open: true, partly: true, notes: `The outline, the well, the bears and the benches are from OpenStreetMap in December 2026. Lamps, flower bowls and paving patterns are estimated. ${PHOTOS}` },
};
const chosen = process.argv.slice(2), json = (f) => read(`${folder}${f}`), place = json("place.json");
for (const [id, o] of Object.entries(ALL)) {
  if (chosen.length && !chosen.includes(id)) continue;
  const draw = (...a) => { seed = 5; return o.make(...a); }, drawn = draw(false, fine), full = soupOf(drawn), { corners, faces } = await lightShape(soupOf(draw(true, coarse))), scene = json("scene.json"), outlines = outlinesOf(scene);
  if (!outlines.has(o.building)) outlines.set(o.building, []);
  const made = { id, name: o.name, building: o.building, by: "pablo-mano", at: drawn.m.at, source: SELF, license: "ODbL-1.0", ...(o.partly && { partly: true }), near: true, replaces: (o.replaces ?? []).filter((r) => outlines.has(r)), ...(o.open && { open: true }), notes: o.notes, corners, faces };
  const bad = checkModel(made, `${id}.json`, { center: place.center, reach: scene.reach, outlines });
  if (bad.length) throw new Error(bad.join("\n"));
  const near = await packNear(full, await sheetOf([])), phone = await packNear(soupOf(draw(false, coarse)), await sheetOf([]));
  writeFileSync(`${folder}near/${id}.bin`, near.full); writeFileSync(`${folder}near/${id}-small.bin`, phone.small);
  saveModel(folder, made);
  writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, made, place.center)));
  const facts = json("facts.json"); facts[o.building] = { ...facts[o.building], name: facts[o.building]?.name ?? o.name };
  writeFileSync(`${folder}facts.json`, `{\n${Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  console.log(`${o.name}: ${full.kind.length} triangles drawn, ${near.faces} kept, ${round(near.full.length / 1024)} KB, on a phone ${phone.smallFaces} and ${round(phone.small.length / 1024)} KB, from far away ${faces.reduce((n, f) => n + (f.length - 2) / 3, 0)}`);
}
