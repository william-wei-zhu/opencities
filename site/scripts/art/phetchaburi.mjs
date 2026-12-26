// Landmarks of Phetchaburi, drawn in code: a throne hall, a stupa and the eastern temple of Phra Nakhon Khiri, the five prangs of Wat Mahathat, Phra Ram Ratchaniwet, the teak hall of Wat Yai Suwannaram and the towers of Wat Kamphaeng Laeng.
// The heights of the stupa and of the great prang are published (see `notes`), and where everything stands comes from OpenStreetMap. The rest is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/phetchaburi.mjs places/th/phetchaburi GITHUB_USERNAME [khiri|chomphet|kaeo|prang|mahathat|palace|yai|laeng]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { along, glb, rect, round, shape } from "./tools.mjs";

const { abs, cos, floor, max, min, PI, sin } = Math;
/** The same number between 0 and 1 for the same seed, so a ruin looks worn but never changes. */
const worn = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - floor(v); };

/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Adds one shape to another, moved by x, z and y. */
const add = (g, s, x = 0, z = 0, y = 0) => { for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (let i = 0; i < p.length; i += 3) to.push(p[i] + x, p[i + 1] + y, p[i + 2] + z); } };
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.tri(m, [...c, z - thick], [...q, z - thick], [...p, z - thick]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};
/** Draws one side toward the south and repeats it on the others: 1 is east, 2 north and 3 west. */
const sides = (g, draw, which = [0, 1, 2, 3], x = 0, z = 0) => { for (const k of which) { const s = shape(); draw(s, k); add(g, s.turn(k * 90), x, z); } };
/** A square whose corners are cut back in `n` small steps, as on every prang. */
const dented = (r, y, n = 2, deep = 0.17, x = 0, z = 0) => {
  const s = r * deep, corner = [];
  for (let i = 0; i <= n; i++) { corner.push([r - (n - i) * s, r - i * s]); if (i < n) corner.push([r - (n - i) * s, r - (i + 1) * s]); }
  return [0, 1, 2, 3].flatMap((k) => corner.map(([p, q]) => { for (let i = 0; i < k; i++) [p, q] = [q, -p]; return [x + p, y, z + q]; }));
};
/** Stacked rings from [height, half of the width] pairs. */
const rings = (g, m, list, { x = 0, z = 0, n = 2, deep = 0.17 } = {}) => g.skin(m, list.map(([y, r]) => dented(r, y, n, deep, x, z)), { base: true });
/** Something turned on a wheel, from [height, radius] pairs. */
const lathe = (g, m, list, { n = 32, x = 0, z = 0 } = {}) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** A skin over boxes of [height, x0, x1, z0, z1], for roofs that lean in. */
const tent = (g, m, list) => g.skin(m, list.map(([y, x0, x1, z0, z1]) => rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y)), { base: true });
/** A pointed leaf, `w` wide and `h` high. */
const leaf = (x, y, w, h) => [[x - w / 2, y], [x + w / 2, y], [x + w * 0.5, y + h * 0.42], [x + w * 0.24, y + h * 0.78], [x, y + h], [x - w * 0.24, y + h * 0.78], [x - w * 0.5, y + h * 0.42]];
/** An opening with a round top. */
const arch = (x, y, w, h) => { const r = w / 2, p = [[x - r, y], [x + r, y]]; for (let i = 0; i <= 8; i++) p.push([x + cos((i / 8) * PI) * r, y + h - r + sin((i / 8) * PI) * r]); return p; };
/** Steps going down toward the south. */
const steps = (g, m, w, z, y, n, run = 0.32, low = 0, x = 0) => { for (let i = 0; i < n; i++) block(g, m, x - w / 2, x + w / 2, low, y - (i * (y - low)) / n, z + i * run, z + (i + 1) * run); };

const WHITE = "stone #e4e0d6", CREAM = "stone #d3c8b0", AGED = "stone #c3beb2", GRAY = "stone #8f8a7f", GOLD = "gold #cf9f3a", DARK = "paint #2a2320";

/** A gilded trident on top of a prang, in three rows of curved arms. */
function trident(g, x, z, y0, y1) {
  const h = y1 - y0; g.skin(GOLD, [[0, 0.075], [0.1, 0.05], [0.62, 0.035], [1, 0.006]].map(([t, r]) => round(r * h, y0 + t * h, 8, x, z)), { base: true });
  for (const [t, r] of [[0.14, 0.17], [0.3, 0.14], [0.46, 0.1]]) for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, c = cos(a) * h * r, d = sin(a) * h * r, y = y0 + t * h; g.bar(GOLD, [x, y, z], [x + c, y + h * 0.04, z + d], h * 0.035); g.bar(GOLD, [x + c, y + h * 0.03, z + d], [x + c * 1.12, y + h * 0.16, z + d * 1.12], h * 0.028); }
}
/** A slim prang tower: tiers with a cornice each, ribs at the corners and a round top. `curve` gives the width at each part of the height. */
function tower(g, { x = 0, z = 0, r, y0, y1, tiers, curve, stone, edge, n = 3, deep = 0.12 }) {
  const o = { x, z, n, deep }, at = (t) => r * along(curve, t), h = (y1 - y0) / tiers;
  for (let i = 0; i < tiers; i++) {
    const a = y0 + i * h, w = at(i / tiers), v = at((i + 1) / tiers);
    rings(g, stone, [[a, w * 0.95], [a + h * 0.74, v * 0.94]], o); rings(g, edge, [[a + h * 0.72, v * 0.96], [a + h * 0.84, v * 1.03], [a + h, v * 0.98]], o);
  }
  const t = at(1); rings(g, stone, [[y1 - 0.02, t * 0.95], [y1 + t * 0.3, t * 0.8], [y1 + t * 0.52, t * 0.45], [y1 + t * 0.6, t * 0.12]], o);
}

/** The Wechayan Wichian Prasat: a small hall with four arms on a terrace, under one tall prang and four small ones, with a domed lookout at each corner. */
function drawKhiri() {
  const g = shape(), T = 2.6, B = T + 0.9, EDGE = 8.4;
  block(g, AGED, -EDGE, EDGE, -6, T, -EDGE, EDGE); block(g, WHITE, -EDGE - 0.2, EDGE + 0.2, T - 0.35, T, -EDGE - 0.2, EDGE + 0.2);
  sides(g, (s) => {
    // A balustrade with a gap for the stairs.
    for (const e of [-1, 1]) { const a = e < 0 ? -EDGE : 1.7, b = e < 0 ? -1.7 : EDGE; block(s, AGED, a, b, T + 0.8, T + 0.98, EDGE - 0.3, EDGE); for (let x = a + 0.25; x < b; x += 0.5) block(s, WHITE, x - 0.09, x + 0.09, T, T + 0.8, EDGE - 0.24, EDGE - 0.06); }
    steps(s, GRAY, 2.8, EDGE, T, 9, 0.3, -2); for (const x of [-1.6, 1.6]) g.sets.size && s.bar(WHITE, [x, T + 0.5, EDGE], [x, 0.4, EDGE + 2.7], 0.4, 0.7);
  });
  rings(g, WHITE, [[T, 4.3], [T + 0.3, 4.3], [T + 0.35, 4.05], [B, 4]]);
  rings(g, WHITE, [[B, 2.75], [B + 5, 2.7]], { deep: 0.2 }); rings(g, GRAY, [[B + 4.9, 2.95], [B + 5.2, 3.05], [B + 5.4, 2.8]], { deep: 0.2 });
  sides(g, (s) => {
    // Two gables, one in front of the other, over a dark doorway.
    for (const [w, z, wall, top] of [[2.05, 3.35, 4.7, 7.9], [1.3, 3.95, 3.1, 5.3]]) {
      block(s, WHITE, -w, w, B, B + wall, 1, z); for (const x of [-w, w]) { block(s, WHITE, x - 0.17, x + 0.17, B, B + wall, z - 0.2, z + 0.14); block(s, CREAM, x - 0.24, x + 0.24, B + wall - 0.4, B + wall, z - 0.25, z + 0.2); }
      const roof = [[-w - 0.35, B + wall], [w + 0.35, B + wall], [w * 0.42, B + wall + (top - wall) * 0.52], [0, B + top], [-w * 0.42, B + wall + (top - wall) * 0.52]];
      plate(s, GRAY, roof, z + 0.1, z - 0.6); plate(s, CREAM, roof.map(([x, y]) => [x * 0.86, B + wall + (y - B - wall) * 0.86 + 0.03]), z + 0.2, 0.14); plate(s, GOLD, roof.map(([x, y]) => [x * 0.55, B + wall + 0.12 + (y - B - wall) * 0.56]), z + 0.25, 0.08);
      for (const e of [-1, 1]) { s.bar(GRAY, [e * (w + 0.35), B + wall, z + 0.18], [0, B + top + 0.05, z + 0.18], 0.16, 0.2); s.bar(GRAY, [e * (w + 0.35), B + wall, z + 0.18], [e * (w + 0.62), B + wall + 0.65, z + 0.18], 0.1); }
      s.bar(GRAY, [0, B + top, z + 0.18], [0, B + top + 0.8, z + 0.3], 0.1);
    }
    plate(s, DARK, [[-0.6, B], [0.6, B], [0.6, B + 2.5], [-0.6, B + 2.5]], 4.02, 0.1); steps(s, GRAY, 1.8, 4, B, 3, 0.3, T);
  });
  // The tall prang rises from steps over the middle, and the small ones stand between the arms.
  rings(g, GRAY, [[B + 5.3, 2.4], [B + 5.8, 2.3], [B + 5.9, 1.95], [B + 6.6, 1.85], [B + 6.7, 1.55], [B + 7.4, 1.45], [B + 7.5, 1.2], [B + 8.2, 1.05]]);
  tower(g, { r: 0.82, y0: B + 8.1, y1: B + 12.9, tiers: 7, curve: [[0, 1], [0.7, 0.93], [1, 0.7]], stone: AGED, edge: GRAY, n: 2, deep: 0.17 }); lathe(g, GRAY, [[B + 13.1, 0.12], [B + 14, 0.02]], { n: 6 });
  for (const x of [-1.95, 1.95]) for (const z of [-1.95, 1.95]) { rings(g, GRAY, [[B + 5.2, 0.85], [B + 6, 0.8], [B + 6.1, 0.6], [B + 6.9, 0.5]], { x, z }); tower(g, { x, z, r: 0.4, y0: B + 6.8, y1: B + 9.5, tiers: 5, curve: [[0, 1], [0.7, 0.92], [1, 0.65]], stone: AGED, edge: GRAY, n: 1, deep: 0.25 }); lathe(g, GRAY, [[B + 9.6, 0.07], [B + 10.2, 0.02]], { x, z, n: 6 }); }
  for (const x of [-6.6, 6.6]) for (const z of [-6.6, 6.6]) {
    const o = { x, z, n: 8 }; lathe(g, AGED, [[T, 1.75], [T + 0.5, 1.7], [T + 2.3, 1.62]], o); lathe(g, WHITE, [[T + 2.3, 1.85], [T + 2.55, 1.85]], o);
    // Eight posts carry the dome, with pointed arches between them.
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI, b = ((k + 1) / 8) * 2 * PI, p = [x + cos(a) * 1.42, z - sin(a) * 1.42], q = [x + cos(b) * 1.42, z - sin(b) * 1.42], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; g.bar(WHITE, [p[0], T + 2.5, p[1]], [p[0], T + 5.5, p[1]], 0.42); for (const e of [p, q]) g.bar(WHITE, [e[0], T + 4.5, e[1]], [m[0], T + 5.4, m[1]], 0.24); }
    lathe(g, WHITE, [[T + 5.3, 1.6], [T + 5.6, 1.75], [T + 5.85, 1.75]], o);
    const dome = [[5.8, 1.5], [6.4, 1.52], [7, 1.3], [7.5, 0.9], [7.85, 0.3]].map(([y, r]) => [T + y, r]);
    lathe(g, "stone #5d5953", dome, { x, z, n: 16 });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; for (let i = 0; i + 1 < dome.length; i++) g.bar(CREAM, [x + cos(a) * dome[i][1], dome[i][0], z - sin(a) * dome[i][1]], [x + cos(a) * dome[i + 1][1], dome[i + 1][0], z - sin(a) * dome[i + 1][1]], 0.24, 0.16); }
    lathe(g, AGED, [[T + 7.8, 0.35], [T + 8.1, 0.3], [T + 8.3, 0.1], [T + 8.9, 0.03]], { x, z, n: 8 });
  }
  return g;
}

/** The Phra That Chom Phet stupa, 40 m high, on a round terrace. */
function drawChomPhet() {
  const g = shape(), T = 3, up = (list) => list.map(([y, r]) => [T + y, r]);
  lathe(g, AGED, [[-7, 11.7], [T - 0.5, 11.4], [T - 0.45, 11.8], [T, 11.8]], { n: 40 });
  for (let k = 0; k < 40; k++) { const a = (k / 40) * 2 * PI, b = ((k + 1) / 40) * 2 * PI, p = (t, y) => [cos(t) * 11.5, T + y, -sin(t) * 11.5]; g.bar(WHITE, p(a, 0), p(a, 0.9), 0.3); g.bar(WHITE, p(a, 0.85), p(b, 0.85), 0.24, 0.18); }
  // Small doors at the foot, then the steps of the base.
  sides(g, (s) => { plate(s, WHITE, arch(0, -2, 3, T + 1.9), 12, 0.8); plate(s, DARK, arch(0, -2, 1.7, T + 1.1), 12.06, 0.1); });
  const base = [[0, 9.5], [1, 9.3], [1.1, 8.9], [2.3, 8.7], [2.4, 8.45], [3.3, 8.2], [3.5, 7.7], [4.3, 7.5], [4.5, 7.05], [5.2, 6.9], [5.4, 6.5], [6.1, 6.35], [6.3, 6.1], [7, 6]];
  lathe(g, WHITE, up(base)); for (const [y, r] of [[2.3, 8.75], [4.3, 7.6], [6.1, 6.45], [7, 6.1]]) lathe(g, GRAY, up([[y - 0.22, r], [y, r + 0.05]]));
  // The bell, the square block on it, and the ringed spire.
  lathe(g, WHITE, up([[7, 5.85], [8.4, 5.55], [10, 5.05], [12, 4.5], [14, 4.02], [15.6, 3.72], [16.4, 3.5], [16.8, 3]]));
  lathe(g, AGED, up([[15.5, 3.8], [15.9, 3.76]]));
  block(g, WHITE, -2.7, 2.7, T + 16.3, T + 18, -2.7, 2.7); block(g, AGED, -2.95, 2.95, T + 17.6, T + 18.1, -2.95, 2.95);
  lathe(g, WHITE, up([[18, 2.1], [19.2, 2.05]])); for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; g.bar(WHITE, [cos(a) * 2.25, T + 18, sin(a) * 2.25], [cos(a) * 2.25, T + 19.2, sin(a) * 2.25], 0.3); }
  const thin = [[19.1, 2.65], [22, 2.15], [26, 1.6], [30, 1.12], [32.6, 0.86]];
  for (let i = 0, n = 22; i < n; i++) { const a = 19.1 + (i * 13.5) / n, h = 13.5 / n, r = along(thin, a); lathe(g, i % 2 ? AGED : WHITE, up([[a, r * 0.88], [a + h * 0.25, r], [a + h * 0.7, r * 0.99], [a + h, r * 0.86]]), { n: 24 }); }
  lathe(g, WHITE, up([[32.5, 0.8], [33.4, 0.72], [33.6, 0.62], [38.6, 0.2], [38.8, 0.3], [39.1, 0.2], [40, 0.02]]), { n: 16 });
  return g;
}

/** A hall with a steep Thai roof along the z axis, in tiers that step down toward both ends. `R` gives [half length, ridge, eaves] of each tier. */
function thaiRoof(g, { w, R, tile, trim, gable, wood, low }) {
  for (const [half, top, eave, wide = w] of R) {
    // Each side falls steeply, then flattens toward the eaves.
    const p = [[wide, eave], [wide * 0.5, eave + (top - eave) * 0.42], [0, top]];
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const [a, b] = [p[i], p[i + 1]], q = [[e * a[0], a[1], half], [e * a[0], a[1], -half], [e * b[0], b[1], -half], [e * b[0], b[1], half]]; const o = e > 0 ? q : [...q].reverse(); g.quad(tile, ...o); g.quad(wood, ...[...o].reverse().map(([x, y, z]) => [x * 0.985, y - 0.16, z])); g.bar(trim, [e * a[0], a[1] - 0.05, half], [e * a[0], a[1] - 0.05, -half], 0.16, 0.2); }
    g.bar(trim, [0, top + 0.02, -half], [0, top + 0.02, half], 0.28, 0.24);
    sides(g, (s) => {
      plate(s, wood, [[-wide * 0.86, eave + 0.1], [wide * 0.86, eave + 0.1], [wide * 0.48, eave + (top - eave) * 0.42], [0, top - 0.25], [-wide * 0.48, eave + (top - eave) * 0.42]], half - 0.35, 0.2);
      plate(s, gable, [[-wide * 0.4, eave + (top - eave) * 0.16], [wide * 0.4, eave + (top - eave) * 0.16], [0, top - (top - eave) * 0.22]], half - 0.28, 0.12);
      for (const e of [-1, 1]) { s.bar(trim, [e * wide, eave, half], [e * wide * 0.5, eave + (top - eave) * 0.42, half], 0.2, 0.28); s.bar(trim, [e * wide * 0.5, eave + (top - eave) * 0.42, half], [0, top + 0.05, half], 0.2, 0.28); s.bar(trim, [e * wide, eave, half], [e * wide * 1.09, eave + 0.8, half], 0.13); }
      // The finial curves up like a bird's neck.
      s.bar(trim, [0, top, half], [0, top + low * 0.5, half + 0.32], 0.2); s.bar(trim, [0, top + low * 0.48, half + 0.32], [0, top + low, half + 0.12], 0.11);
    }, [0, 2]);
  }
}

/** Wat Phra Kaeo Noi, the temple on the eastern peak: an ordination hall and a stupa of gray stone on one platform. */
function drawKaeo() {
  const g = shape(), P = 3.2, h = shape();
  block(g, AGED, -6, 6, -7, P, -17.6, 0); lathe(g, AGED, [[-7, 9.6], [P, 9.4]], { n: 8, z: 4.9 });
  const fence = (a, b) => { g.bar(WHITE, [a[0], P + 0.95, a[1]], [b[0], P + 0.95, b[1]], 0.25, 0.2); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8); for (let i = 0; i <= n; i++) g.bar(WHITE, [a[0] + ((b[0] - a[0]) * i) / n, P, a[1] + ((b[1] - a[1]) * i) / n], [a[0] + ((b[0] - a[0]) * i) / n, P + 0.95, a[1] + ((b[1] - a[1]) * i) / n], 0.2); };
  fence([-5.8, -3.4], [-5.8, -17.4]); fence([-5.8, -17.4], [5.8, -17.4]); fence([5.8, -17.4], [5.8, -3.4]);
  // The hall is white with a colored roof.
  block(h, WHITE, -2.6, 2.6, P, P + 0.7, -5.9, 5.9); block(h, WHITE, -2.1, 2.1, P + 0.7, P + 4.7, -4.4, 4.4);
  for (const x of [-2.35, 2.35]) for (let i = 0; i < 6; i++) { const z = -5.4 + i * 2.16; block(h, WHITE, x - 0.17, x + 0.17, P + 0.7, P + 4.7, z - 0.17, z + 0.17); if (i < 5 && i > 0) { const e = Math.sign(x), c = z + 1.08 - 1.08 * (i === 0); block(h, GOLD, e * 2.1 - 0.06, e * 2.1 + 0.06, P + 1.6, P + 3.8, c - 0.5, c + 0.5); block(h, DARK, e * 2.1 - 0.09, e * 2.1 + 0.09, P + 1.75, P + 3.5, c - 0.33, c + 0.33); } }
  sides(h, (s) => { plate(s, DARK, [[-0.6, P + 0.7], [0.6, P + 0.7], [0.6, P + 3.2], [-0.6, P + 3.2]], 4.46, 0.1); plate(s, GOLD, leaf(0, P + 3.2, 1.7, 1.2), 4.5, 0.1); for (const x of [-0.85, 0.85]) block(s, WHITE, x - 0.17, x + 0.17, P + 0.7, P + 4.7, 5.23, 5.57); }, [0, 2]);
  thaiRoof(h, { w: 3.1, R: [[5.9, P + 8.6, P + 4.5], [4, P + 9.4, P + 5.1, 2.9]], tile: "slate #56705f", trim: "paint #c9b98f", gable: GOLD, wood: "paint #8c5a35", low: 1.2 });
  add(g, h, 0, -10.2);
  // The stupa stands on stepped rings, with a balustrade around it.
  const z = 4.9, STONE = "stone #a9aca5", up = (list) => list.map(([y, r]) => [P + y, r]);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI, b = ((k + 1) / 8) * 2 * PI, p = (t) => [cos(t) * 9.1, z - sin(t) * 9.1]; if (k === 1 || k === 2) continue; fence(p(a), p(b)); }
  lathe(g, WHITE, up([[0, 6.6], [1.7, 6.5], [1.75, 6.9], [2, 6.9]]), { n: 24, z });
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * PI; g.bar(WHITE, [cos(a) * 6.6, P + 2, z - sin(a) * 6.6], [cos(a) * 6.6, P + 2.8, z - sin(a) * 6.6], 0.24); }
  lathe(g, WHITE, up([[2.7, 6.75], [2.9, 6.75]]), { n: 24, z });
  lathe(g, STONE, up([[2, 5], [3, 4.9], [3.1, 4.5], [4.1, 4.35], [4.2, 3.9], [5, 3.75], [5.2, 3.3], [6, 3.25], [7.4, 2.95], [8.9, 2.45], [10, 1.9], [10.4, 1.4]]), { n: 28, z });
  g.box(STONE, 0, z, 2.5, 2.5, P + 10.2, P + 11.1); g.box(STONE, 0, z, 2.8, 2.8, P + 10.9, P + 11.2);
  for (let i = 0; i < 11; i++) { const a = 11.2 + i * 0.46, r = 1.25 - i * 0.082; lathe(g, i % 2 ? GRAY : STONE, up([[a, r * 0.85], [a + 0.12, r], [a + 0.34, r], [a + 0.46, r * 0.82]]), { n: 16, z }); }
  lathe(g, GRAY, up([[16.2, 0.33], [18.7, 0.12], [20.3, 0.02]]), { n: 10, z });
  return g;
}

/** The red prang north of the temple: five plain stories, each smaller than the last. */
function drawPrang() {
  const g = shape(), RED = "brick #64302a", DEEP = "brick #53261f", o = { deep: 0.13 };
  rings(g, DEEP, [[-7, 5], [0.6, 4.8], [0.7, 4.2], [1.4, 4.1]], o); rings(g, RED, [[1.4, 3.3], [6, 3.15]], o); rings(g, DEEP, [[5.9, 3.4], [6.3, 3.6], [6.6, 3.2]], o);
  [[6.5, 2.85, 2.7], [9, 2.5, 2.4], [11.2, 2.15, 2.1], [13.1, 1.8, 1.9]].forEach(([y, r, t]) => { rings(g, RED, [[y, r], [y + t * 0.8, r * 0.95]], o); rings(g, DEEP, [[y + t * 0.76, r], [y + t * 0.9, r * 1.08], [y + t, r * 0.95]], o); });
  rings(g, RED, [[15, 1.45], [15.8, 1.25], [16.4, 0.7], [16.6, 0.2]], o);
  sides(g, (s) => { for (const [y, w, t, d] of [[1.4, 1.3, 3, 3.34], [6.7, 1, 1.6, 2.88], [9.1, 0.9, 1.4, 2.53], [11.3, 0.8, 1.2, 2.18]]) { plate(s, DEEP, arch(0, y, w + 0.5, t + 0.4), d + 0.06, 0.2); plate(s, DARK, arch(0, y + 0.1, w, t), d + 0.1, 0.1); } });
  return g;
}

/** Five prangs of white stucco. The great one is 55 m high to the tip of its trident, and four smaller ones stand on its sides. */
function drawMahathat() {
  const g = shape(), o = { n: 3, deep: 0.12 }, FAR = 9.9;
  // The foot of the group, in steps.
  rings(g, WHITE, [[-1.5, 9.4], [1.2, 9.3], [1.3, 8.9], [2.8, 8.7], [2.9, 8.3], [4.4, 8.1], [4.6, 7.6], [6.6, 7.3], [6.8, 6.7], [9, 6.4], [9.2, 6], [11.6, 5.7]], o);
  rings(g, WHITE, [[11.5, 5.7], [12.2, 5.65], [12.5, 5.2], [13.4, 5], [25.4, 4.75]], o);
  // Stucco runs up the corners and gathers under a wide cornice.
  for (const [y, r, h] of [[12.6, 5.35, 0.5], [16.8, 5.02, 0.35], [21.2, 4.92, 0.35], [24.6, 4.95, 0.4], [25.6, 5.15, 0.5], [26.6, 5.3, 0.6]]) rings(g, CREAM, [[y, r - 0.1], [y + h * 0.5, r + 0.08], [y + h, r - 0.05]], o);
  rings(g, WHITE, [[25.3, 4.8], [27.6, 4.9]], o);
  tower(g, { r: 4.75, y0: 27.4, y1: 45.4, tiers: 8, curve: [[0, 1], [0.35, 0.97], [0.65, 0.87], [0.85, 0.74], [1, 0.58]], stone: WHITE, edge: CREAM, n: 3, deep: 0.12 });
  trident(g, 0, 0, 46.8, 55);
  sides(g, (s) => {
    // A gilded Buddha stands in a niche high on each side.
    plate(s, CREAM, [[-1.5, 14.5], [1.5, 14.5], [1.5, 22], [0, 25.2], [-1.5, 22]], 5.35, 0.6); plate(s, "paint #9a8f7a", arch(0, 15, 1.9, 7), 5.4, 0.1); lathe(s, GOLD, [[15.2, 0.55], [17.5, 0.45], [19, 0.55], [19.5, 0.2], [19.8, 0.3], [20.3, 0.24], [20.9, 0.02]], { n: 10, z: 5.45 });
    // Pointed stones stand along the cornice.
    for (const [q, w] of [[0, 1.9], [-1.8, 1], [1.8, 1], [-2.9, 0.9], [2.9, 0.9]]) plate(s, CREAM, leaf(q, 26.9, w, w * 1.35), 5.15 - (abs(q) > 2.5 ? 0.6 : 0), 0.35);
    // The smaller prang on this side, joined to the great one by a wall.
    const b = { ...o, z: FAR };
    block(s, WHITE, -1.7, 1.7, -1, 14.2, 4.5, FAR); block(s, CREAM, -1.85, 1.85, 13.8, 14.3, 4.5, FAR);
    rings(s, WHITE, [[-1.5, 5.3], [1.2, 5.2], [1.3, 4.85], [2.9, 4.7], [3.1, 4.3], [5.2, 4.1], [5.4, 3.75], [7.6, 3.55], [7.8, 3.3], [10.4, 3.15], [10.6, 2.9], [15.4, 2.7]], b);
    for (const [y, r, h] of [[2.8, 4.8, 0.3], [5.1, 4.2, 0.3], [7.5, 3.65, 0.3], [10.3, 3.25, 0.3], [14.4, 2.9, 0.35], [15.2, 3.05, 0.45]]) rings(s, CREAM, [[y, r - 0.06], [y + h / 2, r + 0.08], [y + h, r - 0.06]], b);
    rings(s, WHITE, [[15.3, 2.55], [18.6, 2.45]], b); rings(s, CREAM, [[18.2, 2.55], [18.6, 2.75], [18.9, 2.5]], b);
    sides(s, (t) => { plate(t, CREAM, [[-1.5, 15.5], [1.5, 15.5], [0.9, 17.2], [0, 18.9], [-0.9, 17.2]], 2.85, 0.4); plate(t, WHITE, [[-0.75, 15.7], [0.75, 15.7], [0, 17.6]], 2.9, 0.08); for (const q of [-1.9, 1.9]) plate(t, CREAM, leaf(q, 15.6, 0.7, 1.5), 2.5, 0.3); }, undefined, 0, FAR);
    tower(s, { z: FAR, r: 2.45, y0: 18.7, y1: 29.6, tiers: 8, curve: [[0, 1], [0.35, 0.97], [0.65, 0.87], [0.85, 0.74], [1, 0.58]], stone: WHITE, edge: CREAM, n: 3, deep: 0.12 });
    trident(s, 0, FAR, 30.4, 35);
  });
  // Stairs climb to a doorway on the east.
  sides(g, (s) => { block(s, WHITE, -1.5, 1.5, 0, 6.6, 13, 15.6); plate(s, CREAM, [[-1.5, 6.4], [1.5, 6.4], [0.8, 8], [0, 9.6], [-0.8, 8]], 15.7, 1.4); plate(s, DARK, [[-0.7, 3.2], [0.7, 3.2], [0.7, 5.9], [-0.7, 5.9]], 15.66, 0.1); steps(s, WHITE, 2.6, 15.6, 3.2, 10, 0.32, -0.3); }, [1]);
  return g;
}

/** Phra Ram Ratchaniwet: two tall floors under a steep, dark roof, with curved gables, a red tower and a round hall under a metal dome. South is the front. */
function drawPalace() {
  const g = shape(), WALL = "paint #ece2cf", TRIM = "stone #f1ede4", ROOF = "slate #4b3036", RIDGE = "copper #7d4a3c", METAL = "metal #8d9ca3", PANE = "paint #4d5355", BLUE = "paint #2d42a8", BRICK = "brick #8c3a2c", E = 11.2;
  /** A window in a pale frame, with bars. */
  const pane = (s, x, y, w, h, z, m = PANE, round = false) => {
    const f = round ? arch : (a, b, c, d) => [[a - c / 2, b], [a + c / 2, b], [a + c / 2, b + d], [a - c / 2, b + d]];
    plate(s, TRIM, f(x, y - 0.12, w + 0.36, h + 0.34), z + 0.06, 0.12); plate(s, m, f(x, y, w, h), z + 0.1, 0.06);
    const n = max(1, Math.round(w / 0.7)); for (let i = 1; i < n; i++) block(s, TRIM, x - w / 2 + (i * w) / n - 0.04, x - w / 2 + (i * w) / n + 0.04, y, y + h * 0.93, z + 0.1, z + 0.15);
    for (const t of [0.36, 0.68]) block(s, TRIM, x - w / 2, x + w / 2, y + h * t - 0.04, y + h * t + 0.04, z + 0.1, z + 0.15);
  };
  /** Bands along a wall toward the south, from a to b. */
  const bands = (s, a, b, z, top) => { for (const [y, h, d] of [[0, 1, 0.14], [5.5, 0.35, 0.16], [top - 0.7, 0.7, 0.3]]) block(s, TRIM, a, b, y, y + h, z - 0.05, z + d); };
  /** Two rows of windows between a and b. */
  const rows = (s, a, b, n, z, { low = true, high = true, round = true } = {}) => { for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; if (low) pane(s, x, 1.7, 1.3, 2.9, z, PANE, round); if (high) { pane(s, x, 6.9, 1.3, 2.9, z, PANE, round); block(s, TRIM, x - 0.95, x + 0.95, 5.85, 6.6, z, z + 0.24); } } };
  /** The curved gable over a bay `w` wide on each side of x. */
  const curve = (x, w, y, h) => [[-1, 0], [1, 0], [1.02, 0.18], [0.96, 0.3], [0.94, 0.48], [0.84, 0.68], [0.66, 0.84], [0.42, 0.95], [0.16, 1], [-0.16, 1], [-0.42, 0.95], [-0.66, 0.84], [-0.84, 0.68], [-0.94, 0.48], [-0.96, 0.3], [-1.02, 0.18]].map(([a, b]) => [x + a * w, y + b * h]);

  // The main house.
  block(g, WALL, -30, 12, -1.5, E, -10, 13.7);
  tent(g, RIDGE, [[E - 0.05, -30.9, 12.9, -10.9, 14.6], [E + 0.2, -30.9, 12.9, -10.9, 14.6]]);
  tent(g, ROOF, [[E + 0.2, -30.8, 12.8, -10.8, 14.5], [E + 1.6, -29.6, 11.9, -9, 12.7], [E + 4.5, -28.6, 11.3, -7, 10.7]]);
  tent(g, ROOF, [[E + 4.4, -28.8, 11.5, -7.3, 11], [E + 4.7, -28.6, 11.3, -7, 10.7], [E + 11.2, -23.5, 8, 1.4, 2.3]]);
  g.bar(RIDGE, [-23.5, E + 11.3, 1.85], [8, E + 11.3, 1.85], 0.4, 0.3);
  for (const [a, b] of [[[-28.6, -7], [-23.5, 1.4]], [[-28.6, 10.7], [-23.5, 2.3]], [[11.3, -7], [8, 1.4]], [[11.3, 10.7], [8, 2.3]]]) g.bar(RIDGE, [a[0], E + 4.7, a[1]], [b[0], E + 11.2, b[1]], 0.3);
  const front = shape(); bands(front, -30, 12, 13.7, E); rows(front, -29.5, -9.2, 7, 13.7); rows(front, 5.4, 11.8, 3, 13.7); add(g, front);
  // The bay in the south, with the great blue window over the porch.
  const X = -1.9, W = 6.6, Z = 19.7, s = shape();
  block(s, WALL, X - W, X + W, -1.5, E, 13, Z); bands(s, X - W, X + W, Z, E); plate(s, ROOF, curve(X, W * 0.97, E - 0.1, 8.4), Z - 0.5, 14); plate(s, WALL, curve(X, W, E - 0.1, 8), Z, 0.7);
  const rim = curve(X, W * 1.0, E, 8.1); for (let i = 1; i < rim.length; i++) s.bar(TRIM, [...rim[i], Z + 0.05], [...rim[(i + 1) % rim.length], Z + 0.05], 0.5, 0.4);
  for (const x of [X - 4.7, X + 4.7]) { pane(s, x, 6.9, 1.3, 2.6, Z); pane(s, x, 1.7, 1.3, 2.9, Z); }
  for (const x of [-0.75, 0, 0.75]) pane(s, X + x, E + 4.2, 0.5, 1.6 - abs(x) * 0.5, Z, PANE, true);
  s.skin(WALL, [5.6, 13.4].map((y) => [[X - 3.1, y, Z], [X - 1.9, y, Z + 1.5], [X + 1.9, y, Z + 1.5], [X + 3.1, y, Z]]), { base: true }); s.skin(METAL, [[13.4, 1], [13.7, 1], [14.6, 0.25]].map(([y, k]) => [[X - 3.3 * k, y, Z], [X - 2 * k, y, Z + 1.7 * k], [X + 2 * k, y, Z + 1.7 * k], [X + 3.3 * k, y, Z]]), { base: true });
  plate(s, TRIM, arch(X, 6.2, 3.7, 6.9), Z + 1.56, 0.1);
  for (const [x, h] of [[-1.15, 4.5], [0, 5.5], [1.15, 4.5]]) { plate(s, BLUE, x ? [[X + x - 0.5, 7.4], [X + x + 0.5, 7.4], [X + x + 0.5, 7.4 + h - (x > 0 ? 0.7 : 0)], [X + x - 0.5, 7.4 + h - (x < 0 ? 0.7 : 0)]] : arch(X, 7.4, 1.05, 5.5), Z + 1.62, 0.06); for (const y of [8.7, 10.1]) block(s, TRIM, X + x - 0.55, X + x + 0.55, y, y + 0.12, Z + 1.6, Z + 1.68); }
  // The porch and its balcony.
  for (const x of [X - 2.7, X + 2.7]) block(s, WALL, x - 0.5, x + 0.5, -1.5, 5.2, Z, 24.4); block(s, WALL, X - 3.2, X + 3.2, 4.4, 5.5, Z, 24.4); for (const e of [-1, 1]) s.tri(WALL, [X + e * 2.3, 3.1, 24.3], [X + e * (e > 0 ? 0.9 : 2.3), e > 0 ? 4.45 : 4.45, 24.3], [X + e * (e > 0 ? 2.3 : 0.9), 4.45, 24.3]);
  block(s, DARK, X - 1.1, X + 1.1, 0, 3.6, Z, Z + 0.12); block(s, TRIM, X - 3.4, X + 3.4, 5.4, 5.7, Z, 24.6); block(s, TRIM, X - 3.4, X + 3.4, 6.3, 6.5, 24.3, 24.6); for (let x = -3.2; x <= 3.21; x += 0.64) block(s, TRIM, X + x - 0.12, X + x + 0.12, 5.7, 6.3, 24.35, 24.55);
  steps(s, "stone #8f949a", 7.5, 24.4, 1, 6, 0.4, -0.3, X); add(g, s);
  // The west end has its own gable over three arches.
  const w = shape(), O = -0.4, H = 7.9;
  block(w, WALL, O - H, O + H, 4.3, E, 29, 35); for (const x of [-7.4, -2.6, 2.6, 7.4]) block(w, WALL, O + x - 0.5, O + x + 0.5, -1.5, 4.6, 34, 35);
  for (const e of [-5, 0, 5]) { const p = arch(O + e, 0.6, 3.9, 4); for (let i = 2; i < 10; i++) { const a = p[i], b = p[i + 1]; w.quad(WALL, [...b, 35], [...a, 35], [a[0], 4.6, 35], [b[0], 4.6, 35]); w.quad(WALL, [...a, 35], [...b, 35], [...b, 34], [...a, 34]); } pane(w, O + e, 1, 1.5, 2.9, 30.1, DARK); }
  bands(w, O - H, O + H, 35, E); plate(w, ROOF, curve(O, H * 0.97, E - 0.1, 9), 34.4, 14); plate(w, WALL, curve(O, H, E - 0.1, 8.6), 35, 0.8); const edge = curve(O, H, E, 8.7); for (let i = 1; i < edge.length; i++) w.bar(TRIM, [...edge[i], 35.05], [...edge[(i + 1) % edge.length], 35.05], 0.5, 0.4);
  for (const e of [-5, 0, 5]) { pane(w, O + e, 6.5, 2.7, 3.4, 35); block(w, TRIM, O + e - 1.6, O + e + 1.6, 5.7, 6.3, 35, 35.26); } pane(w, O, E + 2.2, 1.2, 2.3, 35, PANE, true); for (const e of [-3, 3]) plate(w, TRIM, leaf(O + e, E + 1.4, 1.7, 4.4), 35.1, 0.15);
  block(w, "stone #b6ab97", O - H, O + H, -1.5, 0.6, 29, 35.3); steps(w, "stone #8f949a", 11, 35.3, 0.6, 5, 0.5, -0.4, O); add(g, w.turn(270));
  // The square tower of red brick, with a lookout and a needle.
  const T = [-2, 5]; block(g, BRICK, T[0] - 2.4, T[0] + 2.4, 18, 26.2, T[1] - 2.4, T[1] + 2.4); block(g, BRICK, T[0] - 2.8, T[0] + 2.8, 25.7, 26.3, T[1] - 2.8, T[1] + 2.8);
  sides(g, (q) => { for (const y of [26.8, 27.4]) block(q, "paint #b4584a", -2.8, 2.8, y, y + 0.1, 2.65, 2.77); for (let x = -2.7; x < 2.8; x += 0.6) block(q, "paint #b4584a", x - 0.05, x + 0.05, 26.3, 27.4, 2.66, 2.76); }, undefined, ...T);
  const t = { x: T[0], z: T[1], n: 8 }; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; g.bar(METAL, [T[0] + cos(a) * 1.7, 26.2, T[1] + sin(a) * 1.7], [T[0] + cos(a) * 1.6, 28.9, T[1] + sin(a) * 1.6], 0.42); } lathe(g, DARK, [[26.3, 0.8], [28.8, 0.8]], t);
  lathe(g, METAL, [[28.7, 1.9], [28.9, 2.1], [29.1, 1.9], [29.9, 1.7], [30.5, 1.15], [30.6, 0.8], [31.3, 0.7], [31.4, 0.85], [32.2, 0.1]], t); g.bar(METAL, [T[0], 32, T[1]], [T[0], 34.6, T[1]], 0.1);
  // The round hall in the east: a low half circle, and a drum with a dome behind it.
  const ring = [[11.2, -5.4], [14.6, -5.5], [17.7, -4.9], [20.2, -3.8], [22.7, -1.5], [24.2, 1.6], [23.9, 4.6], [22.5, 6.8], [19.7, 7.6], [19.4, 9.9], [17.9, 11.7], [15.4, 13], [12, 13.7]].reverse(), at = (k, y) => ring.map(([x, z]) => [11.2 + (x - 11.2) * k, y, 4 + (z - 4) * k]);
  g.skin(WALL, [at(1, -1.5), at(1, 9.6)], { base: true }); g.skin(TRIM, [at(1.03, 9.3), at(1.04, 9.9)], { base: true }); g.skin(METAL, [at(1.04, 9.9), at(0.85, 11.2), at(0.6, 12)], { base: true });
  const D = { x: 18.3, z: 1.2 }; lathe(g, WALL, [[-1, 5.4], [13.8, 5.4]], D); lathe(g, TRIM, [[13.2, 5.5], [13.6, 5.8], [14, 5.8]], D); lathe(g, METAL, [[13.9, 5.5], [14.6, 5.45], [16.2, 5], [17.8, 4], [18.9, 2.7], [19.4, 1.4]], D);
  lathe(g, METAL, [[19.3, 1.5], [19.6, 1.5], [19.7, 1.15], [21, 1.1], [21.1, 1.4], [21.6, 1.1], [22.3, 0.3], [23.2, 0.05]], { ...D, n: 12 });
  for (let k = 0; k < 9; k++) { const q = shape(), a = -60 + k * 26; for (const [y, h] of [[1.7, 2.9], [6.6, 3.4]]) pane(q, 0, y, 1, h, 5.42); block(q, TRIM, 1.05, 1.3, 1, 13.2, 5.3, 5.52); add(g, q.turn(a), D.x, D.z); }
  for (const [x, z, a] of [[16.9, 12.5, 28], [18.9, 10.8, 50], [13.7, 13.45, 13]]) { const q = shape(); for (const y of [1.7, 6.3]) pane(q, 0, y, 1.1, 2.6, 0.02); add(g, q.turn(a), x, z); }
  // Two wings run north to an open porch, around a garden.
  const wing = (x0, x1, z0, z1, eave, top) => { block(g, WALL, x0, x1, -1.5, eave, z0, z1); tent(g, RIDGE, [[eave - 0.1, x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6], [eave + 0.15, x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6]]); const m = (x0 + x1) / 2, n = (z0 + z1) / 2, long = z1 - z0 > x1 - x0, i = min(x1 - x0, z1 - z0) * 0.46; tent(g, ROOF, [[eave + 0.1, x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5], [eave + (top - eave) * 0.42, x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8], long ? [top, m - 0.2, m + 0.2, z0 + i, z1 - i] : [top, x0 + i, x1 - i, n - 0.2, n + 0.2]]); };
  wing(-21.9, -7.7, -37.4, -15.4, 9.6, 14.8); wing(2.1, 10.6, -37, -10, 9.6, 14); wing(-17, 11, -15.8, -9, 9.6, 13);
  const west = shape(); bands(west, -37.4, -15.4, 21.9, 9.6); rows(west, -36.6, -16.2, 6, 21.9, { round: false }); add(g, west.turn(270));
  const east = shape(); bands(east, 10, 37, 10.6, 9.6); rows(east, 11, 36, 8, 10.6, { round: false }); add(g, east.turn(90));
  for (const [x, a] of [[-7.7, 90], [2.1, 270]]) { const q = shape(); rows(q, a === 90 ? 16.4 : -36.4, a === 90 ? 36.4 : -16.4, 6, abs(x) * (a === 90 ? -1 : -1), { round: false }); add(g, q.turn(a)); }
  const back = shape(); bands(back, 12, 21.9, 37.4, 9.6); rows(back, 16.4, 21.5, 2, 37.4, { round: false }); bands(back, 17, 30, 10, E); rows(back, 22.4, 29.6, 3, 10); add(g, back.turn(180));
  // The porch: posts between two corner rooms, all on one floor.
  block(g, TRIM, -15.6, 10, -1.5, 0.8, -45.4, -36.9); block(g, WALL, -15.2, 9.6, 0.8, 5.6, -40.2, -36.9); block(g, WALL, -15.6, 10, 4.7, 5.8, -45.4, -36.9);
  for (let i = 0; i <= 16; i++) { const x = -15.3 + (i * 25) / 16; block(g, WALL, x - 0.24, x + 0.24, 0.8, 4.8, -45.3, -44.8); } for (const x of [-15.2, -8.6, 3, 9.6]) block(g, WALL, x - 0.45, x + 0.45, 0.8, 4.8, -45.4, -44.5); for (const x of [-15.3, 9.7]) for (const z of [-43, -41.4]) block(g, WALL, x - 0.25, x + 0.25, 0.8, 4.8, z - 0.25, z + 0.25);
  block(g, DARK, -3.6, -2, 0.8, 3.9, -40.35, -40.15); tent(g, ROOF, [[5.7, -16.4, 10.8, -46.2, -36.6], [6.4, -15.2, 9.6, -45, -37], [8, -13, 7.5, -41.4, -40.9]]);
  for (const x of [-12, 6.4]) tent(g, ROOF, [[5.8, x - 4.4, x + 4.4, -46.3, -37], [7.4, x - 3.2, x + 3.2, -45.1, -38.2], [7.5, x - 3.4, x + 3.4, -45.3, -38], [9.4, x - 0.3, x + 0.3, -42, -41.3]]);
  const q = shape(); steps(q, "stone #8f949a", 14, 45.4, 0.8, 5, 0.4, -0.3, 2.8); add(g, q.turn(180));
  return g;
}

/** The teak hall of Wat Yai Suwannaram, on posts, under a roof in many tiers. Its long side runs north to south here. */
function drawYai() {
  const g = shape(), TEAK = "paint #7e2f28", WOOD = "paint #6a2620", TILE = "slate #b9b6b0", F = 2.3, W = 5.1, L = 15.2, TOP = 5.9, GILT = "gold #b8923f";
  for (const x of [-W + 0.3, -1.7, 1.7, W - 0.3]) for (let i = 0; i < 11; i++) { const z = -L + 0.3 + (i * (2 * L - 0.6)) / 10; block(g, TEAK, x - 0.22, x + 0.22, -1.5, F, z - 0.22, z + 0.22); }
  block(g, WOOD, -W - 0.15, W + 0.15, F - 0.4, F, -L - 0.15, L + 0.15); block(g, TEAK, -W, W, F, TOP, -L + 1.8, L - 1.8);
  for (const x of [-W, W]) for (const z of [-L + 0.2, -L + 1.9, L - 1.9, L - 0.2]) block(g, WOOD, x - 0.18, x + 0.18, F, TOP, z - 0.18, z + 0.18);
  sides(g, (s, k) => {
    // Panels with frames, small shuttered windows and carved brackets.
    for (let i = 0; i < 11; i++) { const x = -L + 1.8 + (i * (2 * L - 3.6)) / 10; block(s, WOOD, x - 0.13, x + 0.13, F, TOP, W, W + 0.1); s.bar(WOOD, [x, F + 1.7, W + 0.08], [x, TOP - 0.3, W + 1.1], 0.13, 0.3); if (i < 10) { const c = x + (2 * L - 3.6) / 20; for (const y of [F + 0.05, F + 1, TOP - 0.5]) block(s, WOOD, x, x + (2 * L - 3.6) / 10, y, y + 0.12, W, W + 0.07); if (i % 2) { block(s, WOOD, c - 0.62, c + 0.62, F + 0.9, F + 2.9, W, W + 0.12); block(s, DARK, c - 0.42, c + 0.42, F + 1.1, F + 2.7, W + 0.05, W + 0.16); } } }
  }, [1, 3]);
  sides(g, (s) => {
    block(s, WOOD, -0.95, 0.95, F, F + 2.9, L - 1.85, L - 1.7); block(s, DARK, -0.65, 0.65, F, F + 2.6, L - 1.8, L - 1.64); for (const x of [-2.9, 2.9]) { block(s, WOOD, x - 0.6, x + 0.6, F + 0.9, F + 2.8, L - 1.85, L - 1.7); block(s, DARK, x - 0.4, x + 0.4, F + 1.1, F + 2.6, L - 1.8, L - 1.64); }
    steps(s, WHITE, 2.4, L + 0.1, F, 8, 0.32, -0.2);
  }, [0, 2]);
  // Skirts of roof all around, then the steep tiers.
  for (const [y, k, h, n] of [[TOP - 0.55, 1.45, 0.75, 0.4], [TOP + 0.35, 0.3, 0.8, -0.75]]) { tent(g, WOOD, [[y - 0.12, -W - k, W + k, -L - k, L + k], [y, -W - k, W + k, -L - k, L + k]]); tent(g, TILE, [[y, -W - k, W + k, -L - k, L + k], [y + h, -W - n, W + n, -L - n, L + n]]); }
  block(g, TEAK, -W + 0.9, W - 0.9, TOP, TOP + 1.9, -L + 3.4, L - 3.4);
  thaiRoof(g, { w: 4.3, R: [[12.6, TOP + 5.6, TOP + 1.3], [10.6, TOP + 6.5, TOP + 1.9, 4.15]], tile: TILE, trim: GILT, gable: "paint #8a6236", wood: TEAK, low: 2 });
  return g;
}

/** The laterite towers of Wat Kamphaeng Laeng, one `part` at a time so people can walk between them. The great one lost its top, the one in the west is only a stub, and the gate in the east has four arms. */
function drawLaeng(part) {
  const g = shape(), RUST = "stone #6c4a37", BROWN = "stone #594131", BLACK = "stone #41362e", STUCCO = "stone #b89a68";
  /** Rough courses of laterite, each a little out of line with the last. */
  const rough = (m, list, o, seed, h = 0.42) => { for (let i = 0; i + 1 < list.length; i++) { const [a, r] = list[i], [b, s] = list[i + 1], n = max(1, Math.round((b - a) / h)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, c = r + (s - r) * t + (worn(seed + i * 17 + k) - 0.5) * 0.13; rings(g, m[(i + k + seed) % m.length], [[a + ((b - a) * k) / n, c], [a + ((b - a) * (k + 1)) / n + 0.01, c - 0.02]], o); } } };
  const MIX = [RUST, BROWN, RUST, BLACK, BROWN];
  /** A doorway in a broken porch toward the south. */
  const door = (s, { r, y, w, h, out, blind = false }) => { for (const e of [-1, 1]) block(s, RUST, e < 0 ? -w - 0.75 : w, e < 0 ? -w : w + 0.75, y, y + h * 1.12, r * 0.7, r + out); block(s, BROWN, -w - 0.9, w + 0.9, y + h, y + h + 0.45, r * 0.7, r + out + 0.05); plate(s, BROWN, [[-w - 0.9, y + h + 0.4], [w + 0.9, y + h + 0.4], [w * 0.75, y + h + 1.4], [0, y + h + 2.3], [-w * 0.75, y + h + 1.4]], r + out - 0.1, out + 0.2); plate(s, STUCCO, [[-w * 0.8, y + h + 0.5], [w * 0.8, y + h + 0.5], [0, y + h + 1.6]], r + out - 0.04, 0.1); block(s, blind ? BROWN : DARK, -w, w, y, y + h, r * 0.7, r + out - (blind ? 0.25 : 0.5)); };
  /** Stucco still clings to parts of the walls. */
  const patches = (r, y0, y1, o, seed) => sides(g, (s, k) => { for (const e of [-1, 1]) { const x = e * r * 0.72, a = y0 + worn(seed + k + e) * 0.9, b = y1 - worn(seed + k * 3 + e) * 1.2; block(s, STUCCO, x - r * 0.13, x + r * 0.13, a, b, r * 0.5, r * 0.86); block(s, STUCCO, e * r * 0.5 - r * 0.07, e * r * 0.5 + r * 0.07, a + 0.5, b - 0.3, r * 0.5, r * 1.02); } }, undefined, o.x, o.z);
  if (part === "great") {
  const c = { x: 0, z: 0 };
  rough([BROWN, RUST, BLACK], [[-1.5, 5.8], [0.5, 5.6]], c, 1); rough([RUST, BROWN], [[0.5, 5.2], [1, 5.5], [1.5, 5.1]], c, 2); rough([RUST, BROWN], [[1.5, 4.2], [2.1, 4]], c, 3);
  rough(MIX, [[2.1, 3.3], [2.8, 3], [7, 2.85], [7.5, 3.15], [8.1, 3.1]], c, 4); patches(3, 2.9, 7, c, 5); rough(MIX, [[8.1, 2.85], [9, 2.9], [9.4, 3.1], [9.8, 2.7], [10.6, 2.6], [10.9, 2.7], [11.2, 2.2]], c, 6);
  sides(g, (s, k) => { for (const q of [-1.9, -0.8, 0.8, 1.9]) if (worn(q * 7 + k) > 0.25) plate(s, BLACK, leaf(q, 8.2, 0.7, 1.2), 3.05, 0.4); door(s, { r: 3, y: 2, w: 0.7, h: 2.5, out: 1.1, blind: k === 0 || k === 2 }); steps(s, BROWN, 2, 5.4, 1.5, 5, 0.34, 0); });
  }
  // The towers beside it, and the gate, keep their round tops.
  const top = (o, r, y, h, n, seed) => { for (let i = 0; i < n; i++) { const a = y + h * (1 - (1 - i / n) ** 1.15), b = y + h * (1 - (1 - (i + 1) / n) ** 1.15), w = r * (1 - (i / n) ** 1.7 * 0.72); rough([RUST, BLACK, BROWN], [[a, w * 0.9], [a + (b - a) * 0.6, w * 0.9]], o, seed + i, 0.35); rings(g, i % 2 ? BROWN : BLACK, [[a + (b - a) * 0.58, w * 0.95], [a + (b - a) * 0.75, w * 1.04], [b, w * 0.94]], o); if (i < n - 1) sides(g, (s, k) => { for (const q of [-0.6, 0, 0.6]) if (worn(seed + i * 5 + k + q) > 0.3) plate(s, RUST, leaf(q * w, b - 0.15, w * 0.36, (b - a) * 0.6), w * 0.92, 0.3); }, undefined, o.x, o.z); } lathe(g, BLACK, [[y + h - 0.05, r * 0.3], [y + h + 0.35, r * 0.27], [y + h + 0.6, r * 0.08]], { ...o, n: 10 }); };
  if (part === "south" || part === "north") {
    const seed = part === "south" ? 20 : 40, o = { x: 0, z: 0 }; rough([BROWN, RUST], [[-1.5, 3.9], [0.6, 3.75], [0.7, 3.4], [1.2, 3.3]], o, seed); rough(MIX, [[1.2, 2.55], [1.8, 2.3], [5.1, 2.2], [5.5, 2.45], [5.9, 2.4]], o, seed + 3); patches(2.3, 1.9, 5, o, seed);
    top(o, 2.25, 5.9, seed === 20 ? 3.5 : 2.3, seed === 20 ? 4 : 3, seed + 9); sides(g, (s, k) => { door(s, { r: 2.3, y: 1.1, w: 0.55, h: 2, out: 0.9, blind: k !== 1 }); if (k === 1) steps(s, BROWN, 1.6, 3.6, 1.1, 4, 0.32, 0); }, undefined);
  }
  // Only a wall is left of the tower in the west.
  if (part === "west") { const o = { x: 0, z: 0 }; rough([BROWN, RUST], [[-1.5, 3.9], [0.6, 3.75], [0.7, 3.4], [1.2, 3.3]], o, 61); for (let i = 0; i < 9; i++) { const y = 1.2 + i * 0.5; block(g, MIX[i % 5], -0.6 + worn(i) * 0.3, 1.4 - worn(i + 5) * 0.4, y, y + 0.51, -1.6 + i * 0.13, 1.5 - i * 0.1 + worn(i) * 0.2); } }
  if (part !== "gate") return g;
  const e = { x: 0, z: 0 }; rough([RUST, BROWN], [[-1.5, 2.7], [4.9, 2.5]], e, 70); top(e, 2.45, 4.9, 4.7, 5, 75);
  sides(g, (s, k) => {
    const far = k % 2 ? 4.3 : 5, w = 1.65, m = [RUST, BROWN]; block(s, BROWN, -w - 0.35, w + 0.35, -1.5, 0.5, 1, far + 0.3);
    for (let i = 0; i < 7; i++) block(s, m[i % 2], -w - (worn(i + k) - 0.5) * 0.08, w + (worn(i * 3 + k) - 0.5) * 0.08, 0.5 + i * 0.45, 0.96 + i * 0.45, 1, far); block(s, BLACK, -w - 0.2, w + 0.2, 3.5, 3.9, 1, far + 0.1);
    plate(s, RUST, [[-w - 0.1, 3.9], [w + 0.1, 3.9], [w * 0.75, 4.7], [w * 0.35, 5.3], [0, 5.6], [-w * 0.35, 5.3], [-w * 0.75, 4.7]], far - 0.4, far - 1.4); plate(s, BROWN, [[-w - 0.3, 3.9], [w + 0.3, 3.9], [w * 0.8, 5], [0, 6.1], [-w * 0.8, 5]], far + 0.1, 0.5);
    if (k % 2) { block(s, RUST, -0.95, 0.95, 0.5, 3.2, far, far + 0.2); block(s, DARK, -0.6, 0.6, 0.5, 2.8, far, far + 0.26); } else for (const q of [-0.7, -0.35, 0, 0.35, 0.7]) block(s, STUCCO, q - 0.1, q + 0.1, 1.4, 2.6, far, far + 0.1);
  }, undefined, e.x, e.z);
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/phetchaburi.mjs.", OSM = "https://www.openstreetmap.org/way/", SEEN = "openly licensed photos on Wikimedia Commons";
/** `turn` is how far the drawing's south side is turned clockwise. */
const ALL = {
  khiri: { draw: drawKhiri, turn: 23, o: { id: "phra-nakhon-khiri", name: "Phra Nakhon Khiri", building: "w396643502", replaces: ["w232252570"], at: [13.108778, 99.936458], source: `${OSM}232252570`, notes: `${DRAWN} This is the Wechayan Wichian Prasat, the hall with five prangs on the western peak. Where it stands is from the outline on the map. No published height was found. The height of about 17 m with its terrace, the shape and the colors are estimated from ${SEEN}. The other halls of the palace keep their plain blocks.` } },
  chomphet: { draw: drawChomPhet, turn: 0, o: { id: "phra-that-chom-phet", name: "Phra That Chom Phet", building: "w232250197", at: [13.107612, 99.938334], source: `${OSM}232250197`, notes: `${DRAWN} The height of 40 m and the base, 20 m wide, are from the Fine Arts Department, http://virtualhistoricalpark.finearts.go.th/phranakhonkhiri/index.php/th/event.html?layout=edit&id=104. The terrace of 3 m under it is counted on top of that, and is estimated, like the rest of the shape and the colors, from ${SEEN}.` } },
  kaeo: { draw: drawKaeo, turn: -13, o: { id: "wat-phra-kaeo-noi", name: "Wat Phra Kaeo Noi", building: "w232250175", at: [13.107894, 99.939459], source: `${OSM}232250175`, notes: `${DRAWN} The plan is the outlines on the map. No published height was found. The height of about 23 m for the stupa, the shape and the colors are estimated from ${SEEN}. The bell tower and the small halls aren't drawn.` } },
  prang: { draw: drawPrang, turn: -13, o: { id: "red-prang", name: "Red Prang of Wat Phra Kaeo Noi", building: "w232250177", at: [13.108272, 99.939374], source: `${OSM}232250177`, notes: `${DRAWN} Where it stands is from the outline on the map. No published height was found. The height of about 17 m, the shape and the colors are estimated from ${SEEN}.` } },
  mahathat: { draw: drawMahathat, turn: -13.5, o: { id: "wat-mahathat-worawihan", name: "Wat Mahathat Worawihan", building: "w679603523", at: [13.105478, 99.946654], source: `${OSM}679603523`, notes: `${DRAWN} The height of 55 m to the tip of the trident is from https://www.dhammathai.org/watthai/dbview.php?No=120, and so is the distance around the base, 120 m. Where it stands is from the outline on the map, which covers only the great prang. The four smaller prangs, about 35 m high, and the rest of the shape and the colors are estimated from ${SEEN}.` } },
  palace: { draw: drawPalace, turn: 9.7, o: { id: "phra-ram-ratchaniwet", name: "Phra Ram Ratchaniwet", building: "r2004804", at: [13.09295, 99.948467], source: "https://www.openstreetmap.org/relation/2004804", notes: `${DRAWN} The plan is the outline on the map. No published height was found. The height of about 35 m to the tip of the needle, the shape and the colors are estimated from ${SEEN}. The sides that no photo shows have typical windows.` } },
  yai: { draw: drawYai, turn: 84, o: { id: "wat-yai-suwannaram", name: "Wat Yai Suwannaram", building: "w1426009544", at: [13.109029, 99.952997], source: `${OSM}1426009544`, notes: `${DRAWN} This is the temple's teak hall, the Sala Kan Parian. The plan is the outline on the map. No published height was found. The height of about 14 m, the shape and the colors are estimated from ${SEEN}. The ordination hall beside it keeps its plain block.` } },
  ...Object.fromEntries([["north", 0, -14.5, "the north tower"], ["south", 0, 14, "the south tower"], ["west", -14, 0, "the ruined tower in the west, which isn't on the map, so its place is estimated"], ["gate", 23.4, -2, "the gate in the east"], ["great", 0, 0, "the great tower in the middle"]].map(([part, x, z, what]) => {
    // Moves each part from the middle of the temple to its place, turned with the rest.
    const a = (-6 * PI) / 180, east = x * cos(a) - z * sin(a), south = x * sin(a) + z * cos(a), lat = 13.105468, main = part === "great";
    return [main ? "laeng" : `laeng-${part}`, { draw: () => drawLaeng(part), turn: -6, o: { id: main ? "wat-kamphaeng-laeng" : `wat-kamphaeng-laeng-${part}`, name: "Wat Kamphaeng Laeng", building: "n2508265174", partly: true, at: [+(lat - south / 110574).toFixed(6), +(99.95579 + east / (111320 * cos((lat * PI) / 180))).toFixed(6)], source: "https://www.openstreetmap.org/node/2508265174", notes: `${DRAWN} This is ${what}. Where the towers stand is from their points on the map. No published height was found. The heights, about 11 m for the great tower, the shape and the colors are estimated from ${SEEN}. The wall around the temple isn't drawn.` } }];
  })),
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "phetchaburi-"));
try {
  for (const [name, { draw, turn, o }] of Object.entries(ALL)) {
    if (only && only !== name && !name.startsWith(`${only}-`)) continue;
    const g = draw(), file = path(out, `${name}.glb`);
    writeFileSync(folder === "--test" ? path(by, `${name}.glb`) : file, glb(g));
    if (folder === "--test") { console.log(name, [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles", [...g.sets.values()].flat().some((v) => !Number.isFinite(v)) ? "BAD NUMBER" : ""); continue; }
    await addLandmark(folder, file, { ...o, by, turn, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
