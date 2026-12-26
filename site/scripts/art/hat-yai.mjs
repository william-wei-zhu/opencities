// Landmarks of Hat Yai, drawn in code: the standing Buddha Phra Phutthamongkol Maharat, the stainless steel chedi on Kho Hong hill, the statue of Guan Yin and the Central Mosque of Songkhla.
// The heights of the Buddha, the chedi and Guan Yin are published (see `notes`). Where everything stands comes from OpenStreetMap, and the rest is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/hat-yai.mjs places/th/hat-yai GITHUB_USERNAME [NAME], where NAME is one from `ALL`, such as buddha.
// The mosque's minarets and the pavilions beside the Buddha are models of their own, so people can walk between them.
// To look at the shapes only: node site/scripts/art/hat-yai.mjs --test FOLDER
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { abs, box as slab, egg, hypot, join, lighten, max, mesh, min, rod, step } from "./sculpt.mjs";
import { along, glb, rect, round, shape } from "./tools.mjs";

const { PI, atan2, cos, sign, sin, round: whole } = Math;

/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Something turned on a wheel, from [height, radius] pairs. */
const lathe = (g, m, list, { n = 32, x = 0, z = 0 } = {}) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** Adds one shape to another, moved and made larger or smaller, with its smooth directions. */
const add = (g, s, x = 0, y = 0, z = 0, k = 1) => {
  for (const [m, p] of s.sets) {
    if (!g.sets.has(m)) g.sets.set(m, []);
    const to = g.sets.get(m), had = to.length;
    for (let i = 0; i < p.length; i += 3) to.push(p[i] * k + x, p[i + 1] * k + y, p[i + 2] * k + z);
    const n = s.normals?.get(m);
    if (!n) continue;
    if (had && !g.normals?.has(m)) throw new Error(`${m} is both smooth and flat`);
    g.normals ??= new Map(); if (!g.normals.has(m)) g.normals.set(m, []); for (const v of n) g.normals.get(m).push(v);
  }
};
/** Draws one side toward the south and repeats it on the others: 1 is east, 2 north and 3 west. */
const sides = (g, draw, which = [0, 1, 2, 3]) => { for (const k of which) { const s = shape(); draw(s, k); add(g, s.turn(k * 90)); } };
/** A thick line through points, each [x, y, z, half its thickness]. */
const tube = (points, k = 0.3) => (x, y, z) => { let d = 99; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; d = join(d, rod(x, y, z, a, b, a[3], b[3]), k); } return d; };
/** Meshes a solid, drops flat triangles and sorts the rest by material. `paint` gets a spot on the surface, and may give three materials at most. */
async function sculpted(solid, bounds, cell, error, paint) {
  const g = shape(), m = mesh(solid, bounds, cell, cell * 0.4), kinds = [];
  const color = Array.from({ length: m.position.length / 3 }, (_, i) => { const kind = paint(...m.position.slice(i * 3, i * 3 + 3)); if (!kinds.includes(kind)) kinds.push(kind); return [0, 1, 2].map((k) => (kinds.indexOf(kind) === k ? 9 : 0)); });
  const light = await lighten({ ...m, name: "skin", color }, error);
  g.normals = new Map();
  for (let t = 0; t < light.index.length; t += 3) {
    const at = [0, 1, 2].map((k) => light.index[t + k] * 3), votes = at.map((i) => light.color[i / 3].findIndex((v) => v > 5)), kind = kinds[votes[0] === votes[1] || votes[0] === votes[2] ? votes[0] : votes[1]];
    if (!g.sets.has(kind)) { g.sets.set(kind, []); g.normals.set(kind, []); }
    for (const i of at) for (let j = 0; j < 3; j++) { g.sets.get(kind).push(light.position[i + j]); g.normals.get(kind).push(light.normal[i + j]); }
  }
  return g;
}
/** Makes everything above `from` end exactly at `top`. */
const fit = (g, from, top) => { let high = 0; for (const p of g.sets.values()) for (let i = 1; i < p.length; i += 3) high = max(high, p[i]); const k = (top - from) / (high - from); for (const p of g.sets.values()) for (let i = 1; i < p.length; i += 3) if (p[i] > from) p[i] = from + (p[i] - from) * k; return g; };
/** Steps going down toward the south. */
const steps = (g, m, x0, x1, z, top, foot, n, run) => { for (let i = 0; i < n; i++) block(g, m, x0, x1, foot - 0.5, top - ((i + 1) * (top - foot)) / (n + 1), z + i * run, z + (i + 1) * run); };
/** A balustrade between two points on one level, with a post at each end. */
const railing = (g, m, [x0, z0], [x1, z1], y, h = 0.95) => {
  const far = hypot(x1 - x0, z1 - z0), n = max(2, whole(far / 0.5)), at = (t, up) => [x0 + (x1 - x0) * t, y + up, z0 + (z1 - z0) * t];
  g.bar(m, at(0, h - 0.08), at(1, h - 0.08), 0.24, 0.16); g.bar(m, at(0, 0.1), at(1, 0.1), 0.24, 0.2);
  for (let i = 1; i < n; i++) g.bar(m, at(i / n, 0.1), at(i / n, h - 0.1), 0.13);
  for (const [x, z] of [[x0, z0], [x1, z1]]) { block(g, m, x - 0.2, x + 0.2, y, y + h + 0.2, z - 0.2, z + 0.2); lathe(g, m, [[y + h + 0.2, 0.18], [y + h + 0.42, 0.2], [y + h + 0.75, 0.02]], { n: 8, x, z }); }
};

/** The Buddha faces south here, so his raised right hand is toward the west. */
async function drawBuddha() {
  const g = shape(), GOLD = "gold #d9a433", HAIR = "gold #b9822a", ROBE = "gold #cf9527", GRAY = "stone #77777a", DARK = "stone #626266", WHITE = "paint #ebe9e2", TILE = "stone #a19c92", RED = "paint #a02a24", FEET = 9.5;
  const raised = tube([[-2.35, 13.05, 0, 0.72], [-2.75, 10.3, 0.1, 0.6], [-2.5, 10.7, 1.4, 0.46], [-2.4, 11.6, 1.75, 0.34]], 0.35);
  const hanging = tube([[2.35, 13.05, 0, 0.72], [2.8, 9.8, -0.05, 0.56], [2.95, 7.2, 0.15, 0.4], [3, 6.3, 0.2, 0.33]], 0.35);
  const solid = (x, y, z) => {
    const s = abs(x);
    // Chest, waist and hips.
    let d = join(egg(x, y - 12, z, 2.15, 2.5, 1.35), egg(x, y - 9.3, z, 1.65, 1.9, 1.1), 1.1);
    d = join(d, egg(s - 1.6, y - 13.25, z, 1.25, 0.75, 0.9), 0.6);
    d = join(d, egg(x, y - 7.6, z, 1.95, 2.3, 1.2), 1);
    d = min(d, join(raised(x, y, z), slab(x + 2.4, y - 12.55, z - 1.8, 0.4, 0.85, 0.16, 0.14), 0.25)); d = join(d, rod(x, y, z, [-2.05, 12.1, 1.75], [-1.85, 12.6, 1.8], 0.13, 0.1), 0.12);
    d = min(d, join(hanging(x, y, z), slab(x - 3.02, y - 5.55, z - 0.2, 0.16, 0.8, 0.36, 0.14), 0.25));
    // The long skirt over both legs, with a pleat in the middle.
    const skirt = 1.62 + 0.012 * (8 - y); d = join(d, max(slab(x, y - 4.4, z, skirt, 3.9, 0.95, 0.7), 0.75 - y), 0.7);
    d -= 0.05 * max(0, 1 - abs(s - 0.42) * 9) * step(9.4, 8.8, y) * step(0.6, 1, y);
    // The robe spreads behind him like a cape, down to the ankles.
    const wide = along([[0, 2.75], [1.4, 2.7], [5, 2.35], [9, 2.45], [12.6, 2.3]], y); d = join(d, max(slab(x, y - 6.7, z + 0.55 + 0.02 * s * s, wide, 5.9, 0.2, 0.16), 0.95 + 0.3 * (1 - s / 2.8) - y), 0.18);
    // Ankles and feet.
    d = join(d, rod(x, y, z, [x < 0 ? -0.72 : 0.72, 1.2, 0], [x < 0 ? -0.72 : 0.72, 0.4, 0], 0.42, 0.42), 0.2); d = join(d, egg(s - 0.75, y - 0.22, z - 0.55, 0.5, 0.33, 1.05), 0.2);
    // Neck, head, long ears, nose and lips.
    d = join(d, rod(x, y, z, [0, 13.6, 0], [0, 15, 0.05], 0.72, 0.62), 0.35);
    d = join(d, egg(x, y - 16, z - 0.08, 1.12, 1.42, 1.12), 0.15);
    d = join(d, rod(x, y, z, [0, 16.4, 1.12], [0, 15.85, 1.28], 0.08, 0.17), 0.14); d = join(d, rod(s, y, z, [0, 15.42, 1.08], [0.3, 15.47, 0.98], 0.1, 0.05), 0.06);
    d = join(d, rod(s, y, z, [0.18, 16.55, 1.1], [0.72, 16.62, 0.82], 0.08, 0.05), 0.08);
    d = join(d, rod(s, y, z, [1.14, 16.4, 0], [1.24, 14.75, 0.1], 0.17, 0.13), 0.08);
    // Curls, the bun on top and the flame.
    const bumps = 0.06 * sin(x * 11) * sin(y * 11) * sin(z * 11 + 0.8), hair = max(egg(x, y - 16.25, z + 0.06, 1.24, 1.5, 1.22), 16.85 - y - max(0, (0.45 - z) * 1.5));
    d = min(d, join(hair, egg(x, y - 17.7, z, 0.72, 0.62, 0.72), 0.2) - bumps);
    return join(d, rod(x, y, z, [0, 18.1, 0], [0, 19.85, 0], 0.42, 0.05) + 0.04 * sin(y * 9), 0.15);
  };
  const statue = await sculpted(solid, [-3.6, -0.1, -1.9, 3.6, 20.3, 2.6], 0.1, 0.014, (x, y, z) => ((y > 16.85 - max(0, (0.45 - z) * 1.5) + 0.02 && y > 15.2 && egg(x, y - 16.25, z + 0.06, 1.24, 1.5, 1.22) > -0.2) || y > 17.4 ? HAIR : y < 12.6 && z < -0.28 && abs(x) > 1.3 && y > 0.9 && abs(x) < 2.78 ? ROBE : GOLD));
  for (const e of [-1, 1]) statue.bar("paint #3b2d1c", [e * 0.24, 16.2, 1.17], [e * 0.72, 16.22, 0.93], 0.05, 0.05);
  fit(statue, 0, 19.9); add(g, statue, 0, FEET, 0);
  // The round golden base, on a gray pedestal.
  lathe(g, "gold #cf9a2e", [[FEET - 1.7, 2.75], [FEET - 1.35, 2.85], [FEET - 1.2, 2.5], [FEET - 0.75, 2.45], [FEET - 0.55, 2.85], [FEET - 0.2, 2.9], [FEET, 2.6]], { n: 40 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; lathe(g, GOLD.replace("d9a433", "e0ad3c"), [[FEET - 0.6, 0.12], [FEET - 0.35, 0.36], [FEET - 0.08, 0.05]], { n: 6, x: 2.72 * cos(a), z: 2.72 * sin(a) }); }
  block(g, RED, -2.3, 2.3, FEET - 1.35, FEET - 0.7, 2.2, 2.75);
  g.skin(DARK, [[5, 3.5], [5.5, 3.5], [5.6, 3.1], [7.3, 3], [7.4, 3.3], [7.8, 3.3]].map(([y, r]) => rect(0, 0, r * 2, r * 2, y)));
  block(g, WHITE, -0.8, 0.8, 5.9, 7.2, 3, 3.18); lathe(g, "gold #cf9a2e", [[6.3, 0.05], [6.55, 0.4], [6.8, 0.05]], { n: 10, z: 3.1 });
  // Two square terraces with white balustrades. The ground falls away behind, so both reach deep.
  g.skin(GRAY, [[-3, 9.6], [2.2, 9.5], [2.3, 9.8], [2.6, 9.8]].map(([y, r]) => rect(0, 0, r * 2, r * 2, y))); g.skin(GRAY, [[2.6, 6.9], [4.6, 6.8], [4.7, 7.1], [5, 7.1]].map(([y, r]) => rect(0, 0, r * 2, r * 2, y)));
  block(g, TILE, -9.4, 9.4, 2.58, 2.63, -9.4, 9.4); block(g, TILE, -6.8, 6.8, 4.98, 5.03, -6.8, 6.8);
  sides(g, (s, k) => {
    for (const e of [-1, 1]) { railing(s, WHITE, [e * 1.9, 6.8], [e * 6.8, 6.8], 5); railing(s, WHITE, [e * (k ? 0 : 3.3), 9.5], [e * 9.5, 9.5], 2.6); }
    if (k) railing(s, WHITE, [-1.9, 6.8], [1.9, 6.8], 5);
  });
  // Golden buds at the corners of the upper terrace.
  for (const x of [-4.6, 4.6]) for (const z of [-4.6, 4.6]) lathe(g, "gold #d5a02f", [[5, 0.8], [5.4, 0.85], [5.6, 0.5], [6, 0.55], [6.6, 1.05], [7.3, 1.1], [8, 0.75], [8.6, 0.3], [9.2, 0.1], [9.7, 0.02]], { n: 16, x, z });
  // Two flights from the lower terrace meet at a landing in front, and wide steps lead down from there.
  block(g, GRAY, -1.9, 1.9, 2.6, 4.9, 6.8, 8.6); railing(g, WHITE, [-1.9, 8.5], [1.9, 8.5], 4.9);
  for (const e of [-1, 1]) for (let i = 0; i < 10; i++) { const x = e * (1.9 + i * 0.42); block(g, GRAY, min(x, x + e * 0.42), max(x, x + e * 0.42), 2.6, 4.9 - (i + 1) * 0.21, 7, 8.6); }
  for (const e of [-1, 1]) g.bar(WHITE, [e * 1.9, 5.75, 8.6], [e * 6.1, 3.5, 8.6], 0.22, 0.2);
  steps(g, GRAY, -3.2, 3.2, 9.6, 2.6, 0, 13, 0.32); for (const e of [-1, 1]) g.bar(WHITE, [e * 3.4, 3.1, 9.6], [e * 3.4, 0.6, 13.8], 0.4, 0.9);
  // A smaller Buddha stands in front of the landing.
  lathe(g, "gold #c98f24", [[2.6, 0.42], [3, 0.34], [3.8, 0.3], [4.15, 0.36], [4.3, 0.14], [4.4, 0.18], [4.6, 0.17], [4.9, 0.02]], { n: 12, z: 9.05 });
  return g;
}

/** The chedi: a cone of steel tubes on a round, golden hall. */
function drawChedi() {
  const g = shape(), STEEL = "metal #b9bdc1", DARK = "metal #74797e", PALE = "metal #d3d6d8", YELLOW = "paint #c0a02c", OCHRE = "stone #8f7a35", BLACK = "glass #15130f", GILT = "gold #c79a35", R = 10.4, FLOOR = 5.2, TOP = 32;
  lathe(g, OCHRE, [[-3, 11.3], [0.55, 11.3], [0.6, 10.95], [1.15, 10.95]], { n: 48 }); lathe(g, YELLOW, [[1.15, R], [4.3, R]], { n: 48 });
  lathe(g, DARK, [[4.3, R + 0.05], [4.5, R + 0.3], [4.7, R + 0.35], [4.75, R + 0.75], [5.05, R + 0.85], [FLOOR, R + 0.8]], { n: 48 });
  for (let i = 0; i < 12; i++) {
    const s = shape(), n = 28, oval = (r, z, y0 = 2.72) => Array.from({ length: n }, (_, k) => [r * 0.95 * cos((k / n) * 2 * PI), y0 + r * sin((k / n) * 2 * PI), z]), a = oval(1.28, R + 0.02), b = oval(1.28, R + 0.2), c = oval(1.46, R + 0.2), d = oval(1.46, R - 0.3);
    // A round opening with a steel rim and a small crown over it.
    a.forEach((p, k) => { const q = (k + 1) % n; s.tri(BLACK, [0, 2.72, R + 0.02], p, a[q]); s.quad(STEEL, b[k], b[q], a[q], p); s.quad(STEEL, c[k], c[q], b[q], b[k]); s.quad(STEEL, d[k], d[q], c[q], c[k]); });
    lathe(s, STEEL, [[4.1, 0.2], [4.2, 0.42], [4.45, 0.45], [4.6, 0.25], [4.75, 0.28], [4.9, 0.12], [5.25, 0.03]], { n: 10, z: R + 0.42 });
    add(g, s.turn(i * 30));
    // Ribbed steel columns between the openings, and lamps on the base.
    const t = shape(); for (const x of [-0.24, -0.08, 0.08, 0.24]) t.bar(STEEL, [x, 1.15, R + 0.1], [x, 4.6, R + 0.1], 0.14, 0.2);
    block(t, STEEL, -0.2, 0.2, FLOOR, FLOOR + 1.35, R + 0.2, R + 0.6); lathe(t, "lamp #f1ead2", [[FLOOR + 1.35, 0.12], [FLOOR + 1.55, 0.25], [FLOOR + 1.75, 0.12]], { n: 10, z: R + 0.4 });
    add(g, t.turn(i * 30 + 15));
  }
  // The railing around the terrace, with steel balls on it.
  const rail = (y, w) => { const p = round(R + 0.4, y, 48); p.forEach((q, i) => g.bar(PALE, q, p[(i + 1) % 48], w)); }; rail(FLOOR + 1.05, 0.12); rail(FLOOR + 0.12, 0.09);
  round(R + 0.4, 0, 144).forEach(([x, , z], i) => { g.bar(PALE, [x, FLOOR + 0.1, z], [x, FLOOR + 1.05, z], 0.045); if (i % 4 === 2) lathe(g, STEEL, [[FLOOR + 1.1, 0.05], [FLOOR + 1.24, 0.17], [FLOOR + 1.38, 0.05]], { n: 8, x, z }); });
  // A cone of tubes: bright rings with darker, ribbed gaps between them.
  const cone = [[FLOOR, 7.3], [FLOOR + 1.6, 6.9], [9.4, 5.75], [13.8, 4.15], [18.2, 2.75], [21.6, 1.45], [23.4, 0.95], [25.4, 0.62]], r = (y) => along(cone, y);
  lathe(g, DARK, [...Array.from({ length: 41 }, (_, i) => FLOOR + i * 0.505)].map((y) => [y, r(y) - 0.2]), { n: 48 });
  for (let y = FLOOR + 0.3, i = 0; y < 25.3; i++) {
    const gap = along([[FLOOR, 0.66], [15, 0.56], [25, 0.36]], y), q = r(y); lathe(g, i % 2 ? STEEL : PALE, [[y - 0.1, q - 0.12], [y - 0.06, q + 0.06], [y + 0.06, q + 0.06], [y + 0.1, q - 0.12]], { n: 48 });
    if (y < 22) { const n = whole(q * 9), up = min(y + gap, 25.3); for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI, b = a + 0.1; g.bar(STEEL, [(q - 0.06) * cos(a), y, (q - 0.06) * sin(a)], [(r(up) - 0.06) * cos(b), up, (r(up) - 0.06) * sin(b)], 0.09); } }
    y += gap;
  }
  // Two bands of larger rings, the ball near the top and the spire with its golden tip.
  for (const y of [13.6, 18.1]) lathe(g, PALE, [[y - 0.3, r(y) - 0.1], [y - 0.2, r(y) + 0.3], [y + 0.2, r(y) + 0.28], [y + 0.3, r(y) - 0.1]], { n: 48 });
  lathe(g, STEEL, [[25.3, 0.6], [25.6, 0.62], [25.9, 1.02], [26.4, 1.15], [26.9, 0.98], [27.2, 0.5]], { n: 24 });
  lathe(g, DARK, [[27.1, 0.5], [27.6, 0.55], [27.7, 0.36], [28.3, 0.44], [28.4, 0.28], [29, 0.34], [29.1, 0.2], [29.7, 0.26], [29.8, 0.13], [30.6, 0.1]], { n: 16 }); lathe(g, GILT, [[30.5, 0.12], [30.9, 0.24], [31.2, 0.1], [31.4, 0.15], [TOP, 0.02]], { n: 12 });
  // Four small chedis on the terrace.
  for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * 2 * PI, x = 9 * cos(a), z = 9 * sin(a), y = FLOOR; for (const [y0, q] of [[0.2, 0.95], [0.9, 0.8], [1.6, 0.65], [2.2, 0.5]]) lathe(g, STEEL, [[y + y0 - 0.2, q * 0.6], [y + y0, q], [y + y0 + 0.3, q], [y + y0 + 0.6, q * 0.62]], { n: 14, x, z }); lathe(g, DARK, [[y + 2.7, 0.3], [y + 3.1, 0.2], [y + 3.3, 0.42], [y + 3.6, 0.42], [y + 3.8, 0.12], [y + 4.8, 0.02]], { n: 12, x, z }); }
  return g;
}

/** Guan Yin in white stone on an open lotus, with her two attendants. She faces south here. */
async function drawGuanyin() {
  const g = shape(), WHITE = "stone #ecebe6", SHADE = "stone #dcdad3", PAVE = "stone #b4afa5", UP = 4.1;
  const right = tube([[-0.85, 7.25, 0, 0.36], [-1.15, 6.1, 0.2, 0.36], [-0.75, 7.1, 0.72, 0.24], [-0.6, 7.8, 0.72, 0.16]], 0.2), left = tube([[0.85, 7.25, 0, 0.36], [1.2, 5.9, 0.15, 0.38], [1.35, 5.55, 0.85, 0.26], [1.45, 5.6, 1.15, 0.17]], 0.2);
  const solid = (x, y, z) => {
    const s = abs(x), fold = 0.05 * sin(atan2(x, z) * 9 + y * 0.5) * step(6.2, 4.2, y);
    const wide = along([[1, 1.42], [1.6, 1.32], [3.5, 1.12], [5.6, 0.98], [6.9, 0.95], [7.6, 0.55], [8, 0.3]], y), deep = along([[1, 1.1], [1.6, 1], [3.5, 0.85], [5.6, 0.72], [7, 0.62], [7.6, 0.42], [8, 0.28]], y);
    let d = max((hypot(x / wide, z / deep) - 1) * min(wide, deep) * 0.85 - fold, 1 - y, y - 7.95);
    d = join(d, right(x, y, z), 0.16); d = join(d, left(x, y, z), 0.16);
    // Wide sleeves hang from both arms, and a sash down the front.
    d = join(d, egg(x + 1.25, y - 4.9, z - 0.25, 0.42, 1.55, 0.5), 0.3); d = join(d, egg(x - 1.35, y - 4.2, z - 0.35, 0.3, 1.75, 0.45), 0.3);
    d = join(d, rod(x, y, z, [0.12, 6.6, 0.66], [0.4, 2.2, 1.02], 0.09, 0.13), 0.08);
    // Head, hair, crown and hood.
    d = join(d, rod(x, y, z, [0, 7.6, 0], [0, 8.2, 0.03], 0.24, 0.2), 0.12); d = join(d, egg(x, y - 8.5, z - 0.08, 0.4, 0.52, 0.42), 0.05);
    d = join(d, rod(x, y, z, [0, 8.62, 0.46], [0, 8.45, 0.53], 0.03, 0.06), 0.05);
    d = min(d, max(egg(x, y - 8.62, z + 0.05, 0.54, 0.66, 0.52), 8.78 - y - max(0, (0.22 - z) * 2.6))); d = join(d, egg(x, y - 9.15, z - 0.12, 0.36, 0.5, 0.34), 0.08); d = join(d, rod(s, y, z, [0.45, 8.7, -0.12], [0.62, 7.4, -0.2], 0.16, 0.2), 0.12);
    // The halo behind her head, with a notched edge.
    const a = atan2(x, y - 8.45), rim = 1.2 + 0.05 * abs(sin(a * 13)); d = join(d, max((hypot(x, y - 8.45) - rim) * 0.9, abs(z + 0.55) - 0.09), 0.08); d = join(d, max(abs(hypot(x, y - 8.45) - 0.88) - 0.05, abs(z + 0.45) - 0.08), 0.05);
    // The vase in her left hand.
    d = min(d, rod(x, y, z, [1.5, 5.35, 1.35], [1.5, 5.95, 1.35], 0.24, 0.16)); return min(d, rod(x, y, z, [1.5, 6, 1.35], [1.5, 6.3, 1.35], 0.11, 0.19));
  };
  const statue = await sculpted(solid, [-1.95, 0.95, -1.35, 2.05, 10, 1.75], 0.05, 0.008, () => "stone #efeeea");
  // Clouds and a small lotus under her feet count toward her height.
  lathe(statue, WHITE, [[0, 1.72], [0.5, 1.78], [0.62, 1.5], [0.95, 1.6], [1.15, 1.35]], { n: 28 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, x = 1.62 * cos(a), z = 1.62 * sin(a); lathe(statue, SHADE, [[0.6, 0.12], [0.85, 0.32], [1.2, 0.06]], { n: 7, x, z }); lathe(statue, SHADE, [[0, 0.3], [0.28, 0.34], [0.52, 0.14]], { n: 7, x: x * 1.02, z: z * 1.02 }); }
  fit(statue, 0, 9.9); add(g, statue, 0, UP, 0);
  // The great lotus: a bowl with two rows of petals.
  lathe(g, SHADE, [[1.9, 2.3], [2.5, 3.1], [3.3, 3.75], [3.95, 4.05], [UP, 3.9]], { n: 40 });
  for (const [n, off, r0, r1, y1, w] of [[18, 0, 2.5, 4.35, 4.15, 0.78], [18, 0.5, 2.45, 4.2, 4.2, 0.6]]) for (let i = 0; i < n; i++) {
    const s = shape(), at = (t, e) => { const r = r0 + (r1 - r0) * sin(t * PI * 0.5) + 0.12 * (1 - e * e), h = 2 + (y1 - 2) * t ** 1.25; return [e * w * sin(min(1, t * 1.5) * PI * 0.5) * (1 - max(0, t - 0.6) ** 1.6 * 4.3), h, r + (off ? 0 : 0.12)]; };
    for (let k = 0; k < 6; k++) for (const e of [-1, 0]) s.quad(WHITE, at(k / 6, e), at(k / 6, e + 1), at((k + 1) / 6, e + 1), at((k + 1) / 6, e));
    add(g, s.turn(((i + off) / n) * 360));
  }
  lathe(g, WHITE, [[0.6, 3.2], [0.9, 3.2], [1, 2.7], [1.7, 2.6], [1.95, 2.9]], { n: 32 });
  // A round terrace on the slope, with a low railing that is open in front.
  lathe(g, PAVE, [[-2.5, 13], [0.6, 13]], { n: 48 });
  const ring = round(12.6, 0, 40); ring.forEach(([x, , z], i) => { const [u, , v] = ring[(i + 1) % 40]; if (z > 11.6 && v > 11.6) return; railing(g, WHITE, [x, z], [u, v], 0.6, 0.8); });
  steps(g, PAVE, -3, 3, 12.8, 0.6, -0.3, 4, 0.35);
  // The attendants, Long Nü and Shancai, with ribbons over their shoulders.
  for (const [e, k] of [[-1, 0.92], [1, 1.12]]) {
    const small = await sculpted((x, y, z) => {
      const s = abs(x), w = along([[0, 0.62], [0.5, 0.45], [1.5, 0.36], [2.1, 0.42], [2.45, 0.2], [2.7, 0.13]], y); let d = max((hypot(x, z * 1.15) - w) * 0.85, -y, y - 2.7);
      d = join(d, rod(s, y, z, [0.4, 2.25, 0], [0.45, 1.75, 0.2], 0.13, 0.11), 0.08); d = join(d, rod(s, y, z, [0.45, 1.75, 0.2], [0.04, 2.05, 0.45], 0.11, 0.08), 0.06);
      d = join(d, egg(x, y - 2.95, z - 0.02, 0.26, 0.33, 0.27), 0.05); d = join(d, egg(x, y - 3.25, z + 0.05, 0.2, 0.16, 0.2), 0.05);
      return min(d, rod(s, y, z, [0.3, 3, -0.2], [0.72, 2.75, -0.15], 0.06, 0.06), rod(s, y, z, [0.72, 2.75, -0.15], [0.5, 1.2, -0.1], 0.06, 0.05), rod(s, y, z, [0.5, 1.2, -0.1], [0.75, 0.3, 0], 0.05, 0.05));
    }, [-1, -0.1, -0.85, 1, 3.6, 0.85], 0.05, 0.008, () => "stone #efeeea");
    add(g, small, e * 5.6, 1.3, 4.2, k); lathe(g, SHADE, [[0.6, 1], [1.05, 0.95], [1.3, 0.8]], { n: 20, x: e * 5.6, z: 4.2 });
  }
  return g;
}

/** The mosque: a long white hall behind tall pointed arches, under a golden dome. Its front, with the wide steps, faces south here. The four minarets are models of their own. */
function drawMosque() {
  const g = shape(), WHITE = "paint #ebebe8", LACE = "stone #d5cfc0", INNER = "paint #cfcac0", GLASS = "glass #2b3036", GOLD = "gold #c59a48", RIB = "gold #a57d35", STEP = "stone #6f665f", ROCK = "stone #5b5450", FLOOR = "stone #a9a49a", BLUE = "glass #2f5f93", B = 3.6, E = 16, HIGH = 17.6, W = 21, BACK = -45, FRONT = 31.5, NOSE = 37.4, NW = 9.6;
  /** One wall of arches toward the south, from x0 to x1 at z. Each bay has slim piers and a pointed arch with a lace panel over it. */
  const arcade = (s, x0, x1, z, bays, y1, thick = 0.9) => {
    const w = (x1 - x0) / bays, n = 9, pier = 0.62, a = w / 2 - pier, spring = B + (y1 - B) * 0.4, tip = y1 - (y1 - B) * 0.24, lace = y1 - (y1 - B) * 0.2;
    // The arch opens from its foot in a gentle curve, and closes in a point.
    const edge = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a * (1 - t ** 2.1), spring + (tip - spring) * (1 - (1 - t) ** 1.25)]; });
    for (let b = 0; b < bays; b++) {
      const c = x0 + (b + 0.5) * w;
      for (const e of [-1, 1]) {
        block(s, WHITE, ...(e > 0 ? [c + a, c + w / 2] : [c - w / 2, c - a]), B - 0.1, lace, z - thick, z);
        for (let i = 0; i < n; i++) {
          const [p, q] = [edge[i], edge[i + 1]], face = (m, k, back) => { const f = [[c + e * p[0], p[1], k], [c + e * a, p[1], k], [c + e * a, q[1], k], [c + e * q[0], q[1], k]]; s.quad(m, ...(e > 0 !== back ? f : f.reverse())); };
          face(LACE, z - 0.12, false); face(WHITE, z - thick, true);
          const u = [[c + e * p[0], p[1], z - 0.12], [c + e * q[0], q[1], z - 0.12], [c + e * q[0], q[1], z - thick], [c + e * p[0], p[1], z - thick]]; s.quad(WHITE, ...(e > 0 ? u : u.reverse()));
        }
      }
      block(s, LACE, c - a, c + a, tip, lace, z - thick, z - 0.12);
      s.bar(WHITE, [c - a, B + 0.95, z - 0.5], [c + a, B + 0.95, z - 0.5], 0.12, 0.14); for (let i = 1; i < 6; i++) s.bar(WHITE, [c - a + (i * a) / 3, B, z - 0.5], [c - a + (i * a) / 3, B + 0.95, z - 0.5], 0.07);
    }
    block(s, WHITE, x0, x1, lace, y1, z - thick, z);
  };
  /** Dark pointed windows on a wall toward the south. */
  const windows = (s, x0, x1, z, bays, y1) => { const w = (x1 - x0) / bays; for (let b = 0; b < bays; b++) { const c = x0 + (b + 0.5) * w, a = w * 0.33, h = (y1 - B) * 0.36, k = 8, side = Array.from({ length: k + 1 }, (_, i) => [a * (1 - (i / k) ** 2), B + h + h * 0.85 * (1 - (1 - i / k) ** 1.3)]), ring = [[-a, B], [a, B], ...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; s.tri(GLASS, [c, B + h, z], [c + p[0], p[1], z], [c + q[0], q[1], z]); }); s.bar(WHITE, [c - a, B + h, z + 0.05], [c + a, B + h, z + 0.05], 0.12); s.bar(WHITE, [c, B, z + 0.05], [c, B + 1.8 * h, z + 0.05], 0.12); } };
  const D = 5.6;
  // The raised floor, the prayer hall inside the arcades and its roof.
  block(g, ROCK, -W - 2.4, W + 2.4, -2, B - 0.25, BACK - 2.4, FRONT + 2); block(g, FLOOR, -W - 2.4, W + 2.4, B - 0.25, B, BACK - 2.4, FRONT + 2); block(g, FLOOR, -NW - 1.5, NW + 1.5, -2, B, FRONT + 2, NOSE + 1.2);
  block(g, INNER, -W + D, W - D, B, E - 0.8, BACK + D, FRONT - D); block(g, WHITE, -W + 0.3, W - 0.3, E - 1, E - 0.45, BACK + 0.3, FRONT - 0.3); block(g, WHITE, -NW + 0.3, NW - 0.3, HIGH - 1, HIGH - 0.45, FRONT - 6, NOSE - 0.3);
  arcade(g, -W, -NW, FRONT, 2, E); arcade(g, NW, W, FRONT, 2, E); arcade(g, -NW, NW, NOSE, 3, HIGH, 1.1);
  windows(g, -W + D, W - D, FRONT - D + 0.04, 5, E);
  { const s = shape(); arcade(s, -W, W, -BACK, 7, E); windows(s, -W + D, W - D, -BACK - D + 0.04, 5, E); add(g, s.turn(180)); }
  for (const k of [1, 3]) {
    const s = shape(), x0 = k === 1 ? -FRONT : BACK, x1 = k === 1 ? -BACK : FRONT; arcade(s, x0, x1, W, 12, E); windows(s, x0 + D, x1 - D, W - D + 0.04, 10, E);
    // The side of the tall front bay.
    const [p, q] = k === 1 ? [-NOSE, -FRONT + 0.9] : [FRONT - 0.9, NOSE]; arcade(s, p, q, NW, 1, HIGH); add(g, s.turn(k * 90));
  }
  block(g, WHITE, -NW, NW, E - 0.5, HIGH, FRONT - 6, FRONT - 5.4); for (const e of [-1, 1]) block(g, WHITE, ...(e > 0 ? [NW - 0.6, NW] : [-NW, -NW + 0.6]), E - 0.5, HIGH, FRONT - 6, FRONT);
  // Two stepped blocks with a row of windows carry the drum and the dome.
  block(g, WHITE, -9, 9, E - 0.6, E + 2.2, -9, 9); block(g, WHITE, -9.3, 9.3, E + 2, E + 2.4, -9.3, 9.3); block(g, WHITE, -7.5, 7.5, E + 2.4, E + 4.6, -7.5, 7.5); block(g, WHITE, -7.8, 7.8, E + 4.4, E + 4.8, -7.8, 7.8);
  sides(g, (s) => { for (let i = -4; i <= 4; i++) block(s, GLASS, i * 1.8 - 0.55, i * 1.8 + 0.55, E + 0.6, E + 1.7, 8.9, 9.04); });
  lathe(g, WHITE, [[E + 4.8, 6.3], [E + 5.1, 6.3], [E + 5.15, 6.05], [E + 7.2, 6.05], [E + 7.25, 6.45], [E + 7.7, 6.45]], { n: 48 }); for (let i = 0; i < 24; i++) { const s = shape(); block(s, GLASS, -0.4, 0.4, E + 5.5, E + 6.9, 5.9, 6.08); add(g, s.turn(i * 15)); }
  const dome = Array.from({ length: 13 }, (_, i) => { const t = -0.22 + (i / 12) * (PI / 2 + 0.22); return [E + 9.2 + (t > 0 ? 6.9 : 6.6) * sin(t), 6.55 * cos(t) + 0.02]; }); lathe(g, GOLD, dome, { n: 48 });
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; for (let k = 0; k < 11; k++) { const [y, r] = dome[k], [v, q] = dome[k + 1]; g.bar(RIB, [r * cos(a), y, r * sin(a)], [q * cos(a), v, q * sin(a)], 0.09); } }
  g.bar(RIB, [0, E + 15.9, 0], [0, E + 19, 0], 0.16); for (let i = 1; i < 10; i++) { const a = (i / 10) * 1.65 * PI - 0.35, b = ((i + 1) / 10) * 1.65 * PI - 0.35; g.bar(RIB, [0.5 * sin(a), E + 19.4 - 0.5 * cos(a), 0], [0.5 * sin(b), E + 19.4 - 0.5 * cos(b), 0], 0.13); }
  // The wide steps down to the water, with a blue cascade in the middle, and stairs on the other sides.
  steps(g, STEP, -24, -1.1, FRONT + 2, B, 0, 14, 1); steps(g, STEP, 1.1, 24, FRONT + 2, B, 0, 14, 1); for (let i = 5; i < 14; i++) block(g, BLUE, -1.1, 1.1, -0.5, B - ((i + 1) * B) / 15 - 0.12, FRONT + 2 + i, FRONT + 3 + i);
  for (const k of [1, 3]) { const s = shape(); steps(s, STEP, k === 1 ? -4 : 0, k === 1 ? 0 : 4, W + 2.4, B, 0, 11, 0.4); add(g, s.turn(k * 90)); }
  { const s = shape(); steps(s, STEP, -6, 6, -BACK + 2.4, B, 0, 11, 0.4); add(g, s.turn(180)); }
  return g;
}

/** One of the mosque's four minarets: a slim shaft with eight sides, golden screens and a lantern under a small dome. */
function drawMinaret() {
  const g = shape(), WHITE = "paint #ebebe8", GRAY = "stone #4b4e55", DARK = "glass #23262a", GOLD = "gold #b8923f", DOME = "gold #b48a4a", METAL = "metal #8d8f90", eight = (list, m = WHITE) => g.skin(m, list.map(([y, r]) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * PI; return [r * cos(a), y, -r * sin(a)]; })), { base: true });
  eight([[-1.5, 3.1], [7.6, 2.62]], GRAY); eight([[7.6, 2.5], [31.6, 1.8], [32.4, 2.45], [37.2, 2.45]]);
  sides(g, (s, k) => {
    if (k % 2 === 0) for (let i = 0; i < 6; i++) { const y = 9.2 + i * 3.8, z = 2.31 - (y - 7.6) * 0.0269; block(s, DARK, -0.32, 0.32, y, y + 1.4, z - 0.2, z + 0.04); }
    block(s, GOLD, -0.78, 0.78, 32.9, 36.6, 2, 2.6); for (let i = 1; i < 6; i++) block(s, DOME, -0.8, 0.8, 32.9 + i * 0.62 - 0.03, 32.9 + i * 0.62 + 0.03, 2, 2.64);
  });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; lathe(g, WHITE, [[37.2, 0.17], [39.4, 0.17]], { n: 8, x: 1.9 * cos(a), z: 1.9 * sin(a) }); }
  lathe(g, METAL, [[37.2, 0.8], [39.4, 0.8]], { n: 12 }); lathe(g, WHITE, [[39.3, 2.7], [39.4, 2.8], [40.4, 2.8], [40.55, 2.6]], { n: 28 });
  lathe(g, DOME, Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * (PI / 2); return [40.5 + 2.1 * sin(t), 1.95 * cos(t) + 0.01]; }), { n: 24 }); g.bar(METAL, [0, 42.5, 0], [0, 43.5, 0], 0.09);
  return g;
}

/** An open pavilion beside the Buddha: posts under a low roof all around, with a steep red roof over it. The long side faces south here. */
function drawPavilion() {
  const g = shape(), WHITE = "paint #ebe9e2", RED = "slate #8f3a32", POST = "stone #b5b1a8", FLOOR = "stone #a9a59c", WOOD = "paint #b9b4a8";
  block(g, FLOOR, -4.3, 4.3, -0.8, 0.6, -3.2, 3.2); for (const x of [-3.7, 0, 3.7]) for (const z of [-2.6, 2.6]) { block(g, POST, x - 0.22, x + 0.22, 0.6, 3.5, z - 0.22, z + 0.22); g.bar(WHITE, [x, 2.3, z], [x + sign(x) * 0.9, 3.3, z + sign(z) * 0.9], 0.14); }
  block(g, WHITE, -5, 5, 3.3, 3.55, -3.8, 3.8); g.skin(RED, [rect(0, 0, 9.8, 7.4, 3.56), rect(0, 0, 7.4, 4.9, 4.45)]); block(g, WHITE, -3.6, 3.6, 4.4, 4.75, -2.35, 2.35);
  for (const e of [-1, 1]) { const roof = [[-3.75, 4.7, 2.6], [3.75, 4.7, 2.6], [3.75, 7.15, 0], [-3.75, 7.15, 0]].map(([x, y, z]) => [x * e, y, z * e]); g.quad(RED, ...roof); g.quad(WOOD, ...[...roof].reverse().map(([x, y, z]) => [x, y - 0.12, z]));
    const gable = [[e * 3.5, 4.7, e * 2.45], [e * 3.5, 4.7, -e * 2.45], [e * 3.5, 7.05, 0]]; g.tri(WHITE, ...gable); g.tri(WHITE, ...[...gable].reverse().map(([x, y, z]) => [x - e * 0.1, y, z]));
    for (const s of [-1, 1]) { g.bar(WHITE, [e * 3.75, 4.65, s * 2.7], [e * 3.75, 7.25, 0], 0.2, 0.26); g.bar(WHITE, [e * 3.75, 4.7, s * 2.65], [e * 3.75, 5.15, s * 2.95], 0.16); } g.bar(WHITE, [e * 3.75, 7.15, 0], [e * 4, 7.95, 0], 0.16); }
  g.bar(WHITE, [-3.75, 7.2, 0], [3.75, 7.2, 0], 0.22);
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/hat-yai.mjs.", FILE = "https://commons.wikimedia.org/wiki/File:";
const photo = (name) => FILE + encodeURI(name.replaceAll(" ", "_"));
/** `turn` is how far the drawing's south side is turned clockwise. */
const ALL = {
  buddha: { draw: drawBuddha, turn: 83.5, o: { id: "phra-phutthamongkol-maharat", name: "Phra Phutthamongkol Maharat", building: "n12976128304", at: [7.040833, 100.510866], source: photo("Phra Phutthamongkol Maharat (I).jpg"), notes: `${DRAWN} The statue's height of 19.9 m, without its base, is from https://travel.trueid.net/detail/nzn2nPk0NK4z. The base of about 9.5 m, the terraces, the shape and the colors are estimated from this photo and others in the same category. The back is simplified, and the bell arches and trees in front aren't drawn. It faces west by the pavilions on the map and by a photo of Guan Yin with the Buddha behind her.` } },
  chedi: { draw: drawChedi, turn: 0, o: { id: "phra-maha-chedi-tripob-trimongkol", name: "Phra Maha Chedi Tripob Trimongkol", building: "w1454473202", at: [7.004911, 100.516325], source: photo("002 Genral View of the Chedi (9261800838).jpg"), notes: `${DRAWN} The height of 32 m is from https://travel.trueid.net/detail/zkVgMrDAvXyL, and is taken from the ground to the tip. The width is from OpenStreetMap. The shape and the colors are estimated from this photo and others in the same category. The door and the stairs aren't drawn.` } },
  guanyin: { draw: drawGuanyin, turn: 75, o: { id: "guan-yin-hat-yai", name: "Guan Yin of Hat Yai", building: "w1156247873", at: [7.04046, 100.50857], source: photo("Hatyai-Hill-Kuan-Yin-Temple-God-of-Mercy-Statute-Image.jpg"), notes: `${DRAWN} The statue's height of 9.9 m is from https://travel.trueid.net/detail/zW1LbbPgV2O7, and is taken without the great lotus under it. The size of the terrace is from OpenStreetMap. The lotus, the attendants, the shape and the colors are estimated from this photo and others in the same category. Which way she faces is worked out from the Buddha behind her in the photo.` } },
  mosque: { draw: drawMosque, turn: -100.2, o: { id: "songkhla-central-mosque", name: "Songkhla Central Mosque", building: "w980656121", at: [7.07602, 100.491475], source: photo("Masjid Pusat Songkhla (1).jpg"), notes: `${DRAWN} Its length and width are from OpenStreetMap. No published height was found. The height of the hall and the dome, about 32 m without the crescent, is measured on ${photo("Kho Hong, Hat Yai District, Songkhla, Thailand - panoramio (9).jpg")}, taken from 4 km away, by the distance between the minarets on the map. The shape and the colors are estimated from both photos. The back and the inside are simplified.` } },
};

const MINARET = { draw: drawMinaret, turn: -100.2 }, SALA = { draw: drawPavilion, turn: 83.5 };
["w1457902790", "w1457902792", "w1457902793", "w1457902794"].forEach((building, i) => {
  const at = [[7.076212, 100.490976], [7.075651, 100.491034], [7.076377, 100.491904], [7.075836, 100.491986]][i];
  ALL[`minaret-${i + 1}`] = { ...MINARET, o: { id: `songkhla-central-mosque-minaret-${i + 1}`, name: "Minaret of Songkhla Central Mosque", building, at, source: photo("Masjid Pusat Songkhla (2 - menara).jpg"), notes: `${DRAWN} No published height was found. The height of about 43 m is measured on ${photo("Kho Hong, Hat Yai District, Songkhla, Thailand - panoramio (9).jpg")}, taken from 4 km away, by the distance between the minarets on the map. The shape and the colors are estimated from both photos.` } };
});
[["north", "w1454405299", [7.040872, 100.510634]], ["south", "w1454405300", [7.040698, 100.510663]]].forEach(([side, building, at]) => {
  ALL[`pavilion-${side}`] = { ...SALA, o: { id: `phra-phutthamongkol-pavilion-${side}`, name: "Pavilion beside Phra Phutthamongkol Maharat", building, at, source: photo("Phra Phutthamongkol Maharat (I).jpg"), notes: `${DRAWN} Where it stands is from OpenStreetMap. The size, about 7 m high, and the colors are estimated from the photo.` } };
});

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "hat-yai-"));
try {
  for (const [name, { draw, turn, o }] of Object.entries(ALL)) {
    if (only && !name.startsWith(only)) continue;
    const g = await draw(), file = path(out, `${name}.glb`);
    writeFileSync(folder === "--test" ? path(by, `${name}.glb`) : file, glb(g));
    if (folder === "--test") { let high = 0; for (const p of g.sets.values()) for (let i = 1; i < p.length; i += 3) high = max(high, p[i]); console.log(name, g.sets.size, "colors", [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles", high.toFixed(2), "m high", [...g.sets.values()].some((p) => p.some((v) => !Number.isFinite(v))) ? "BAD NUMBER" : ""); continue; }
    await addLandmark(folder, file, { ...o, by, turn, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
