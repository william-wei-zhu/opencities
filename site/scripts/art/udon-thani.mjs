// Four landmarks of Udon Thani, drawn in code: the stupa of Wat Phothisomphon, the City Pillar Shrine, the City Museum and the yellow duck on Nong Prajak lake.
// Where they stand and how wide they are comes from OpenStreetMap, or from Overture for the museum. No published heights were found, so the rest is estimated from openly licensed photos on Wikimedia Commons (see `notes`).
// Run with: node site/scripts/art/udon-thani.mjs places/th/udon-thani GITHUB_USERNAME [stupa|shrine|museum|duck]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { glb, rect, round, shape } from "./tools.mjs";

const { cos, max, PI, round: whole, sin, tan } = Math;

/** Adds a piece drawn on its own, turned counterclockwise in degrees and then moved. */
function put(g, draw, degrees = 0, [x, z] = [0, 0]) {
  const s = shape(); draw(s); s.turn(degrees);
  for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (let i = 0; i < p.length; i += 3) to.push(p[i] + x, p[i + 1], p[i + 2] + z); }
}
/** Draws one side toward the south and repeats it on the others. `k` counts them: south, east, north, west. */
const sides = (g, draw, which = [0, 1, 2, 3]) => { for (const k of which) put(g, (s) => draw(s, k), k * 90); };
/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Square rings from [height, half of the width] pairs. */
const tiers = (g, m, list, { x = 0, z = 0 } = {}) => g.skin(m, list.map(([y, r]) => rect(x, z, r * 2, r * 2, y)), { base: true });
/** Round rings from [height, radius] pairs. */
const turned = (g, m, list, { n = 16, x = 0, z = 0 } = {}) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};
const GOLD = "gold #d3a23a", DEEP = "gold #a87a2c", GRAY = "stone #8b8984", DARK = "glass #2a1d1b", RED = "paint #7e2323";

/** A ring with eight sides, one of them toward the south. `r` is the distance to the middle of a side. */
const eight = (r, y) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) * PI) / 4, l = r / cos(PI / 8); return [l * cos(a), y, -l * sin(a)]; });
const octagon = (g, m, list, o = { base: true }) => g.skin(m, list.map(([y, r]) => eight(r, y)), o);
/** A gilded frame that rises to a flame over a door. */
const flame = (g, y, w, h, z) => {
  plate(g, GOLD, [[-w, y], [w, y], [w * 1.05, y + h * 0.42], [w * 0.55, y + h * 0.62], [w * 0.25, y + h * 0.82], [0, y + h], [-w * 0.25, y + h * 0.82], [-w * 0.55, y + h * 0.62], [-w * 1.05, y + h * 0.42]], z, 0.7);
  plate(g, RED, [[-w * 0.55, y + 0.05], [w * 0.55, y + 0.05], [w * 0.55, y + h * 0.4], [0, y + h * 0.62], [-w * 0.55, y + h * 0.4]], z + 0.04, 0.05);
  plate(g, DEEP, [[-w * 0.35, y + h * 0.38], [w * 0.35, y + h * 0.38], [0, y + h * 0.56]], z + 0.1, 0.05);
};
/** A scaly body along a line of points, with a ridge on its back. */
function snake(g, line, r) {
  for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]]; g.bar(DEEP, a, b, r * 2, r * 1.7); g.bar(GOLD, [a[0], a[1] + r * 0.9, a[2]], [b[0], b[1] + r * 0.9, b[2]], r * 0.8, r * 0.5); }
}

/** Three gray floors with eight sides, under a gilded bell and spire. The long stair is drawn toward the south. */
function drawStupa() {
  const g = shape(), W = 5.7, OUT = 8.3;
  octagon(g, GRAY, [[-1.5, 6.4], [0.35, 6.4]]); octagon(g, GRAY, [[0.3, W], [10.4, W]]);
  // Two galleries lean out over the floor below.
  for (const [y, h] of [[4.9, 1.65], [9.6, 0.95]]) {
    octagon(g, "paint #6a4a3c", [[y - 0.1, W], [y + 0.8, OUT - 0.1]]);
    octagon(g, GRAY, [[y + 0.75, OUT], [y + 0.75 + h, OUT]], { cap: false }); octagon(g, "stone #a09a92", [[y + 0.8, OUT - 0.3], [y + 0.95 + (h > 1 ? 0.4 : h - 0.2), OUT - 0.3]]);
    const back = eight(OUT - 0.3, y + 0.75).map(([x, , z]) => [x, z]), top = y + 0.75 + h;
    // The inside of the wall around the gallery, and its top.
    eight(OUT, top).forEach((p, i, all) => { const q = all[(i + 1) % 8], [a, b] = [back[i], back[(i + 1) % 8]]; g.quad(GRAY, p, q, [b[0], top, b[1]], [a[0], top, a[1]]); g.quad(GRAY, [a[0], top, a[1]], [b[0], top, b[1]], [b[0], y + 0.9, b[1]], [a[0], y + 0.9, a[1]]); });
  }
  // The railing of the upper gallery, with a small gilded lantern on each corner.
  eight(OUT - 0.15, 11.3).forEach((p, i, all) => {
    const q = all[(i + 1) % 8], mid = p.map((v, k) => (v + q[k]) / 2), up = (a, h) => [a[0], a[1] + h, a[2]];
    for (const h of [0.35, 0.75, 1.1]) g.bar("stone #a8948b", up(p, h), up(q, h), 0.16, h > 1 ? 0.2 : 0.14);
    for (const a of [p, mid]) block(g, GRAY, a[0] - 0.17, a[0] + 0.17, 11.3, 12.55, a[2] - 0.17, a[2] + 0.17);
    turned(g, GOLD, [[12.55, 0.3], [12.7, 0.3], [12.7, 0.17], [13, 0.17], [13, 0.27], [13.1, 0.2], [13.25, 0.2], [13.35, 0.1], [13.8, 0.01]], { n: 8, x: p[0], z: p[2] });
  });
  octagon(g, GRAY, [[11.2, 5.35], [14.2, 5.35], [14.3, 4.7]]);
  // Three gilded rolls under the lip of the bell.
  const rolls = []; for (let k = 0; k < 3; k++) for (const [t, r] of [[0, 4.55], [0.1, 4.72], [0.3, 4.8], [0.46, 4.72], [0.56, 4.55]]) rolls.push([14.3 + k * 0.6 + t, r]);
  octagon(g, DEEP, rolls);
  octagon(g, GOLD, [[16.1, 4.6], [16.3, 5], [16.95, 5], [17.2, 4.55], [19.9, 3.45], [20.05, 2.35]]);
  octagon(g, GOLD, [[20, 2.2], [20.35, 2.5], [24.7, 1.62]]);
  octagon(g, GOLD, [[24.6, 1.6], [25, 1.85], [25.9, 1.85], [26, 1.4], [26.3, 1.4], [26.35, 1.1], [26.7, 1.1]]);
  octagon(g, GOLD, [[26.7, 0.78], [27.3, 0.85], [28, 0.72], [29.2, 0.42]]);
  turned(g, GOLD, [[29.1, 0.42], [29.3, 0.52], [29.6, 0.42], [29.8, 0.46], [30.2, 0.42], [30.8, 0.27], [31.4, 0.17], [31.5, 0.25], [31.75, 0.25], [31.9, 0.12], [32.4, 0.07]]);
  for (const [y, r] of [[32.6, 0.6], [33.1, 0.45], [33.5, 0.33], [33.9, 0.23], [34.2, 0.15]]) turned(g, GOLD, [[y - 0.2, r], [y, r], [y + 0.4, r * 0.5]]);
  turned(g, GOLD, [[32.4, 0.08], [34.5, 0.07], [35.6, 0.01]], { n: 8 });
  sides(g, (s, k) => {
    flame(s, 11.3, 1.15, 4.3, 5.65);
    if (k) flame(s, 0.35, 1.4, 4, 6);
  });
  // The door at the head of the stair.
  block(g, GOLD, -1.35, 1.35, 6.3, 9.2, W - 0.1, W + 0.35); block(g, DARK, -0.85, 0.85, 6.3, 8.3, W, W + 0.4);
  plate(g, GOLD, [[-1.5, 9.1], [1.5, 9.1], [1.8, 9.7], [0.7, 9.45], [0, 9.9], [-0.7, 9.45], [-1.8, 9.7]], W + 0.45, 0.4);
  // The stair, between two sloping walls that carry the snakes.
  const Z = OUT - 0.4, RUN = 11.5, TOP = 6.2, HALF = 1.9, steps = 26;
  for (let i = 0; i < steps; i++) { const y = TOP * (1 - i / steps), z = Z + (RUN * i) / steps; g.quad("stone #a58a66", [-HALF, y, z + RUN / steps], [HALF, y, z + RUN / steps], [HALF, y, z], [-HALF, y, z]); g.quad("stone #7f6a50", [-HALF, y - TOP / steps, z + RUN / steps], [HALF, y - TOP / steps, z + RUN / steps], [HALF, y, z + RUN / steps], [-HALF, y, z + RUN / steps]); }
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? HALF : -HALF - 0.7, x1 = x0 + 0.7, ring = (x) => [[x, -1.5, Z], [x, -1.5, Z + RUN], [x, 0.9, Z + RUN], [x, TOP + 1.1, Z]];
    const [a, b] = [ring(x0), ring(x1)];
    g.quad(GRAY, b[1], b[0], b[3], b[2]); g.quad(GRAY, ...a);
    g.quad(GRAY, a[1], b[1], b[2], a[2]); g.quad(GRAY, a[2], b[2], b[3], a[3]);
    const x = s * (HALF + 0.35), line = Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [x, TOP + 1.35 - (TOP + 0.2) * t + 0.3 * sin(t * PI * 5), Z + RUN * t]; });
    snake(g, line, 0.28);
    // It lifts its crested head at the bottom.
    snake(g, [line.at(-1), [x, 1.2, Z + RUN + 0.7], [x, 2.2, Z + RUN + 0.9], [x, 3, Z + RUN + 0.7], [x, 3.4, Z + RUN + 1.3]], 0.32);
    g.skin(GOLD, [[3.2, 0.4], [3.8, 0.3], [4.7, 0.02]].map(([y, r]) => rect(x, Z + RUN + 0.7, r, r * 2, y)));
    block(g, GRAY, x - 0.5, x + 0.5, -1.5, 0.9, Z + RUN - 0.1, Z + RUN + 1.2);
    // Two more snakes rest on the wall around the lower gallery and meet at the far side.
    const l = OUT * tan(PI / 8), corners = [[HALF + 0.7, OUT], [l, OUT], [OUT, l], [OUT, -l], [l, -OUT], [0.8, -OUT]], body = [];
    corners.slice(1).forEach((q, i) => { const p = corners[i]; for (let n = 0; n < 6; n++) { const t = n / 6; body.push([s * (p[0] + (q[0] - p[0]) * t), 7.5 + 0.14 * sin((i + t) * PI * 2), p[1] + (q[1] - p[1]) * t]); } });
    snake(g, [...body, [s * 0.8, 7.7, -OUT], [s * 0.7, 8.7, -OUT]], 0.2);
  }
  return g;
}

/** A steep roof over one arm, toward the south, with gilded boards along its gable. */
function gable(s, { out, half, eave, top, back = 0, field = true }) {
  const TILE = "slate #7c2f28", RIDGE = "paint #e9e4da", rise = top - eave, knee = [half * 0.5, eave + rise * 0.38], tip = [0, top];
  for (const x of [-1, 1]) {
    const a = [x * half, eave], b = [x * knee[0], knee[1]], at = (p, z) => [p[0], p[1], z];
    for (const [p, q] of [[a, b], [b, tip]]) {
      if (x > 0) s.quad(TILE, at(p, out), at(p, back), at(q, back), at(q, out)); else s.quad(TILE, at(q, out), at(q, back), at(p, back), at(p, out));
      s.bar(GOLD, at([p[0], p[1] + 0.05], out + 0.05), at([q[0], q[1] + 0.05], out + 0.05), 0.24, 0.42);
      s.bar(RED, at([p[0], p[1] - 0.18], out - 0.12), at([q[0], q[1] - 0.18], out - 0.12), 0.3, 0.3);
    }
    // The curl at the foot of each board.
    s.skin(GOLD, [[-0.25, 0.12], [0.1, 0.26], [0.45, 0.2], [0.75, 0.03]].map(([t, r]) => rect(a[0] + x * (0.12 + max(0, t) * 0.15), out + 0.05, r * 1.6, 0.26, a[1] + t)));
  }
  s.bar(RIDGE, [0, top + 0.05, out - 0.1], [0, top + 0.05, back], 0.3, 0.26);
  s.skin(GOLD, [[0, 0.2], [0.5, 0.14], [1.15, 0.01]].map(([t, r]) => rect(0, out + 0.05, r * 1.6, r * 1.2, top + t)));
  if (!field) return;
  const inner = (k, z, m) => plate(s, m, [[-half * k, eave + 0.05], [half * k, eave + 0.05], [knee[0] * k, eave + (knee[1] - eave) * k], [0, eave + rise * k], [-knee[0] * k, eave + (knee[1] - eave) * k]], z, 0.1);
  inner(0.94, out - 0.35, RED);
  // Gilded bars and squares fill the field.
  for (const [y, w, n] of [[0.12, 0.62, 4], [0.32, 0.42, 3], [0.52, 0.25, 2]]) {
    const y0 = eave + rise * y, w0 = half * w; block(s, GOLD, -w0, w0, y0 - 0.06, y0 + 0.08, out - 0.36, out - 0.26);
    for (let i = 0; i < n; i++) { const c = -w0 + ((i + 0.5) * w0 * 2) / n, q = (w0 / n) * 0.62; block(s, DEEP, c - q, c + q, y0 + 0.16, y0 + 0.16 + q * 1.4, out - 0.36, out - 0.28); }
  }
}

/** A square hall of pale stone under stacked, crossing roofs, on a wide terrace with stairs on every side. */
function drawShrine() {
  const g = shape(), M = "ashlar #cfc4b4", P = "stone #ddd3c4", F = 4.2;
  tiers(g, "stone #b9b2a6", [[-1.5, 13], [0, 13], [1.5, 11.2]]); tiers(g, "paint #6f8a4c", [[1.5, 11.1], [1.55, 11.1]]);
  tiers(g, P, [[1.5, 9.9], [1.9, 9.9], [2, 9.6], [2.9, 9.6], [3, 9.9], [3.3, 9.9]]); tiers(g, P, [[3.3, 6.2], [3.5, 6.2], [3.6, 5.9], [F, 5.9]]);
  // The hall is a cross with a square in the middle.
  tiers(g, M, [[F, 3.3], [10, 3.3]]); for (const [a, b] of [[2, 4], [4, 2]]) block(g, M, -a, a, F, 8.6, -b, b);
  sides(g, (s) => {
    const stairs = (z0, y0, y1, w) => { const n = whole((y1 - y0) / 0.17); for (let i = 0; i < n; i++) block(s, "stone #8f8d8a", -w, w, y0 - 0.3, y1 - ((i + 1) * (y1 - y0)) / (n + 1), z0 + i * 0.3, z0 + (i + 1) * 0.3); for (const x of [-w - 0.25, w + 0.25]) { s.bar(P, [x, y1 + 0.25, z0], [x, y0 + 0.25, z0 + n * 0.3], 0.4, 0.6); block(s, P, x - 0.25, x + 0.25, y0 - 0.2, y0 + 0.7, z0 + n * 0.3 - 0.2, z0 + n * 0.3 + 0.3); } };
    stairs(5.9, 3.3, F, 1.5); stairs(9.9, 1.55, 3.3, 2.4); stairs(11.2, 0, 1.5, 4);
    // Pillars with gilded heads, four across each front.
    for (const [x, y] of [[-4.6, 6.7], [-1.9, 8.7], [1.9, 8.7], [4.6, 6.7]]) { tiers(s, M, [[F, 0.42], [F + 0.3, 0.42], [F + 0.4, 0.34], [y - 1, 0.27]], { x, z: 4.75 }); tiers(s, GOLD, [[y - 1, 0.3], [y - 0.7, 0.36], [y - 0.65, 0.28], [y - 0.35, 0.4], [y, 0.42]], { x, z: 4.75 }); }
    // A door, and two hanging arches between the pillars.
    block(s, DARK, -0.9, 0.9, F, 7.2, 3.9, 4.04); plate(s, GOLD, [[-1.05, 7], [1.05, 7], [0.6, 7.5], [0, 7.9], [-0.6, 7.5]], 4.1, 0.12); for (const x of [-1, 1]) block(s, GOLD, x - 0.09, x + 0.09, F, 7.1, 3.95, 4.09);
    for (const x of [-0.9, 0.9]) { const n = 8; for (let i = 0; i < n; i++) { const a = (PI * i) / n, b = (PI * (i + 1)) / n; s.bar(GOLD, [x + 0.82 * cos(a), 7.75 + 0.7 * sin(a), 4.8], [x + 0.82 * cos(b), 7.75 + 0.7 * sin(b), 4.8], 0.2, 0.22); } }
    tiers(s, GOLD, [[7.2, 0.02], [7.5, 0.2], [7.85, 0.14]], { z: 4.8 });
    block(s, GOLD, -2.3, 2.3, 8.62, 8.95, 4.7, 4.95); block(s, RED, -3, 3, 8.5, 8.65, 0, 4.9);
    // The low roof on both sides of the front, and three gables behind each other.
    for (const x of [-1, 1]) {
      const a = [x * 5.55, 6.55], b = [x * 3.9, 7.35], c = [x * 2.3, 8.6], at = (p, z) => [p[0], p[1], z];
      for (const [p, q] of [[a, b], [b, c]]) { if (x > 0) s.quad("slate #7c2f28", at(p, 5), at(p, 0), at(q, 0), at(q, 5)); else s.quad("slate #7c2f28", at(q, 5), at(q, 0), at(p, 0), at(p, 5)); s.bar(GOLD, at(p, 5.05), at(q, 5.05), 0.24, 0.36); s.bar(RED, at([p[0], p[1] - 0.2], 4.9), at([q[0], q[1] - 0.2], 4.9), 0.3, 0.26); }
      s.skin(GOLD, [[-0.25, 0.12], [0.1, 0.26], [0.45, 0.2], [0.75, 0.03]].map(([t, r]) => rect(a[0] + x * 0.15, 5.05, r * 1.6, 0.26, a[1] + t)));
      block(s, "paint #e9e4da", ...(x > 0 ? [2.6, 3.2] : [-3.2, -2.6]), 8.4, 8.7, 0, 4.6);
    }
    gable(s, { out: 5.2, half: 3.25, eave: 8.8, top: 11.7 });
    gable(s, { out: 3.3, half: 3.15, eave: 10.1, top: 13 });
    gable(s, { out: 1.5, half: 1.5, eave: 12.3, top: 13.7, field: false });
  });
  // The pale spire, with a waist between two square moldings.
  tiers(g, P, [[11.5, 1.05], [13.9, 1.05], [14, 1.2], [14.25, 1.2], [14.3, 1], [14.6, 1.02], [15.2, 0.8], [15.9, 0.62], [16.3, 0.66], [16.45, 0.85], [16.75, 0.85], [16.8, 0.55]]);
  const cone = []; for (let i = 0; i < 5; i++) { const r = 0.62 - i * 0.09, y = 16.8 + i * 0.28; cone.push([y, r], [y + 0.16, r * 0.92], [y + 0.16, r * 0.8], [y + 0.28, r * 0.78]); } tiers(g, P, cone);
  sides(g, (s) => plate(s, GOLD, [[-0.4, 14.65], [0.4, 14.65], [0.28, 15.2], [0.12, 15.7], [0, 16.15], [-0.12, 15.7], [-0.28, 15.2]], 1.03, 0.5));
  turned(g, P, [[18.2, 0.2], [19.5, 0.08]]); turned(g, GOLD, [[19.5, 0.09], [20, 0.09], [20.05, 0.2], [20.25, 0.2], [20.3, 0.1], [20.5, 0.28], [20.75, 0.24], [21, 0.1], [21.6, 0.01]], { n: 12 });
  // Green and gold caps on pale bowls stand on the corners of the terrace.
  for (const x of [-8.7, 8.7]) for (const z of [-8.7, 8.7]) {
    turned(g, P, [[3.3, 0.8], [3.5, 0.8], [3.6, 0.4], [3.9, 0.35], [4.4, 0.75], [4.7, 0.8]], { x, z });
    for (let i = 0; i < 6; i++) { const r = 0.82 - i * 0.12, y = 4.7 + i * 0.28; turned(g, i % 2 ? GOLD : "paint #1f6a55", [[y, r], [y + 0.28, r - 0.12]], { x, z }); }
    turned(g, GOLD, [[6.35, 0.1], [7, 0.01]], { x, z, n: 8 });
  }
  return g;
}

/** Two floors of arches in pale yellow plaster under a wide red roof. The gabled front is drawn toward the south, and two wings reach back to the north. */
function drawMuseum() {
  const g = shape(), Y = "paint #ecd08c", T = "paint #f3dfa9", WOOD = "paint #59352c", TILE = "slate #b5716c", BASE = 0.9, MID = 4.8, EAVE = 9.1;
  const box = (x0, x1, z0, z1) => { block(g, Y, x0, x1, -1.5, EAVE, z0, z1); for (const [y0, y1, o] of [[BASE - 0.15, BASE, 0.12], [MID - 0.25, MID, 0.16], [MID + 0.05, MID + 0.15, 0.1], [EAVE - 0.4, EAVE - 0.1, 0.15]]) block(g, T, x0 - o, x1 + o, y0, y1, z0 - o, z1 + o); };
  box(-14.5, 14.5, -5.5, 16.5); box(-4.5, 4.5, 16, 24); box(-14.5, -1.8, -16.5, -5); box(1.8, 14.5, -16.5, -5);
  /** One round-headed opening: an open arch with a railing, or a window with brown shutters. */
  const arch = (s, x, floor, w, open) => {
    const foot = floor + (open ? 0 : 0.95), spring = floor + 2.35, r = w / 2, n = 10, head = Array.from({ length: n + 1 }, (_, i) => [x + r * cos((PI * i) / n), spring + r * sin((PI * i) / n)]);
    plate(s, open ? "paint #6b5636" : WOOD, [[x - r, foot], [x + r, foot], ...head], 0.05, 0.05);
    for (let i = 0; i < n; i++) s.bar(T, [...head[i], 0.08], [...head[i + 1], 0.08], 0.2, 0.2);
    for (const k of [-1, 1]) { block(s, T, x + k * (r + 0.14) - 0.14, x + k * (r + 0.14) + 0.14, foot, spring, 0, 0.12); block(s, T, x + k * (r + 0.16) - 0.24, x + k * (r + 0.16) + 0.24, spring - 0.2, spring + 0.05, 0, 0.22); }
    block(s, WOOD, x - 0.11, x + 0.11, spring + r - 0.05, spring + r + 0.3, 0, 0.2); block(s, T, x - 0.24, x + 0.24, spring + r + 0.3, spring + r + 0.42, 0, 0.26);
    if (!open) { block(s, T, x - r - 0.25, x + r + 0.25, foot - 0.14, foot, 0, 0.18); block(s, "paint #3d2520", x - 0.04, x + 0.04, foot, spring + r, 0, 0.08); return; }
    block(s, T, x - r, x + r, floor + 0.75, floor + 0.9, 0, 0.16); block(s, T, x - r, x + r, floor, floor + 0.12, 0, 0.16);
    const posts = max(3, whole(w / 0.34)); for (let i = 0; i < posts; i++) { const a = x - r + ((i + 0.5) * w) / posts; block(s, T, a - 0.07, a + 0.07, floor + 0.12, floor + 0.75, 0.02, 0.14); }
  };
  /** A wall of bays: `list` holds [middle, width, open below, open above], and a pilaster stands between them. */
  const wall = (degrees, at, list, posts) => put(g, (s) => { for (const [x, w, low, high] of list) { arch(s, x, BASE, w, low); arch(s, x, MID + 0.15, w, high); } for (const x of posts) for (const [y0, y1] of [[BASE, MID - 0.25], [MID + 0.15, EAVE - 0.4]]) block(s, T, x - 0.3, x + 0.3, y0, y1, 0, 0.16); }, degrees, at);
  const bays = (from, to, n, ...kind) => Array.from({ length: n }, (_, i) => [from + ((i + 0.5) * (to - from)) / n, ((to - from) / n) * 0.6, ...kind]), marks = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + (i * (to - from)) / n);
  for (const s of [-1, 1]) { const [a, b] = s > 0 ? [4.8, 14.2] : [-14.2, -4.8]; wall(0, [0, 16.5], bays(a, b, 3, true, true), marks(a, b, 3)); }
  wall(0, [0, 24], bays(-4.2, 4.2, 3, true, false), marks(-4.2, 4.2, 3));
  // Turned a quarter, the wall runs from south to north.
  for (const s of [1, -1]) { wall(s * 90, [s * 14.5, 0], bays(-16.2, 16.2, 11, true, true), marks(-16.2, 16.2, 11)); wall(s * 90, [s * 4.5, 20.25], [[-1.6 * s, 2.4, true, false], [1.9 * s, 1.1, false, false]], [-3.4 * s, 0.4 * s]); }
  for (const s of [-1, 1]) { wall(180, [s * 8.15, -16.5], [[-4.6 * s, 1.9, true, true], [0.2 * s, 1.2, false, false], [2.4 * s, 1.2, false, false]], [-6 * s, -3 * s, 6 * s]); }
  // Steps up to the door on both long sides.
  for (const s of [90, -90]) put(g, (q) => { for (let i = 0; i < 5; i++) block(q, "stone #9a9088", -1.5, 1.5, -0.5, BASE - i * 0.17, 0, 0.4 + i * 0.32); for (const x of [-1.75, 1.75]) { q.bar(T, [x, BASE + 0.6, 0.1], [x, 0.7, 1.9], 0.3, 0.3); block(q, T, x - 0.25, x + 0.25, -0.5, 0.95, 1.8, 2.3); } }, s, [s > 0 ? 14.5 : -14.5, 0]);
  const flat = (y) => (x, z) => [x, y, z], e = flat(EAVE), H = 17.1, r = 5.6;
  // The main roof slopes to all four sides, over brown boards.
  const [x1, z0, z1, zr] = [15.6, -6, 17.6, 5.8];
  g.quad(TILE, e(-x1, z1), e(x1, z1), [r, H, zr], [-r, H, zr]); g.quad(TILE, e(x1, z0), e(-x1, z0), [-r, H, zr], [r, H, zr]);
  g.tri(TILE, e(x1, z1), e(x1, z0), [r, H, zr]); g.tri(TILE, e(-x1, z0), e(-x1, z1), [-r, H, zr]);
  block(g, WOOD, -x1, x1, EAVE - 0.22, EAVE, z0, z1);
  g.bar("paint #c98a83", [-r, H, zr], [r, H, zr], 0.35, 0.25); for (const x of [-1, 1]) for (const z of [z0, z1]) g.bar("paint #c98a83", [x * r, H, zr], [x * x1, EAVE, z], 0.3, 0.2);
  // The gable over the front, deep under its boards.
  const front = 25.2, half = 5.7, peak = 13.7;
  for (const x of [-1, 1]) { const a = [x * half, EAVE - 0.1], q = (p, z) => [...p, z], t = [0, peak]; if (x > 0) g.quad(TILE, q(a, front), q(a, 12), q(t, 9), q(t, front)); else g.quad(TILE, q(t, front), q(t, 9), q(a, 12), q(a, front)); g.bar(WOOD, q([a[0], a[1] - 0.15], front - 0.1), q([0, peak - 0.15], front - 0.1), 0.25, 0.45); g.quad(WOOD, ...(x > 0 ? [q([0, peak - 0.3], front), q([0, peak - 0.3], 23.9), q([a[0], EAVE - 0.4], 23.9), q([a[0], EAVE - 0.4], front)] : [q([a[0], EAVE - 0.4], front), q([a[0], EAVE - 0.4], 23.9), q([0, peak - 0.3], 23.9), q([0, peak - 0.3], front)])); }
  g.bar("paint #c98a83", [0, peak, front], [0, peak, 9.5], 0.3, 0.2);
  plate(g, Y, [[-4.6, EAVE - 0.2], [4.6, EAVE - 0.2], [4.6, EAVE + 0.45], [0, peak - 0.4], [-4.6, EAVE + 0.45]], 24, 0.3);
  // The gilded emblem.
  plate(g, GOLD, [[-0.35, 10.6], [0.35, 10.6], [0.5, 11.3], [0.25, 11.9], [0, 12.6], [-0.25, 11.9], [-0.5, 11.3]], 24.1, 0.12);
  // The two wings at the back, whose gables are cut off at the top by a small slope.
  for (const s of [-1, 1]) {
    const c = s * 8.2, w = 7.4, top = 14.9, cut = 0.72, back = -17.6, p = (k, z) => [c + k * w, EAVE + (1 - Math.abs(k)) * (top - EAVE), z], k = 1 - cut;
    g.quad(TILE, p(1, 4), p(1, back), p(k, back), p(k, 4)); g.quad(TILE, p(k, 4), p(k, back), p(0, back + 2.2), p(0, 4)); g.quad(TILE, p(-k, 4), p(-k, back), p(-1, back), p(-1, 4)); g.quad(TILE, p(0, 4), p(0, back + 2.2), p(-k, back), p(-k, 4));
    g.tri(TILE, p(k, back), p(-k, back), p(0, back + 2.2));
    put(g, (q) => { plate(q, Y, [[-6.35, EAVE - 0.2], [6.35, EAVE - 0.2], [6.35, EAVE + 0.4], [k * w, p(k, 0)[1] - 0.25], [-k * w, p(k, 0)[1] - 0.25], [-6.35, EAVE + 0.4]], 0, 0.3); arch(q, 0, EAVE - 0.2, 1, false); }, 180, [c, -16.5]);
    for (const [a, b] of [[p(1, back), p(k, back)], [p(k, back), p(-k, back)], [p(-k, back), p(-1, back)]]) g.bar(WOOD, [a[0], a[1] - 0.12, a[2]], [b[0], b[1] - 0.12, b[2]], 0.2, 0.4);
    block(g, WOOD, c - w, c + w, EAVE - 0.22, EAVE - 0.02, -16.7, -5);
    g.bar("paint #c98a83", p(0, back + 2.2), p(0, 3), 0.3, 0.2);
    // A lightning rod.
    g.bar("metal #3a3a3a", p(0, back + 2.4), [c, top + 2.2, back + 2.4], 0.08);
  }
  return g;
}

/** A plump toy duck. Its bill is drawn toward the south. */
function drawDuck() {
  const g = shape(), Y = "paint #f5b81c", n = 28;
  /** An egg from [height, half of the width, half of the depth, how far forward]. */
  const egg = (m, list) => g.skin(m, list.map(([y, a, b, z = 0]) => round(1, y, n).map(([p, , q]) => [p * a, y, q * b + z])), { base: true });
  const curve = (low, high, a, b, z, steps = 12) => Array.from({ length: steps + 1 }, (_, i) => { const t = -PI / 2 + (PI * i) / steps, c = max(0.02, cos(t)); return [(low + high) / 2 + ((high - low) / 2) * sin(t), a * c, b * c, z]; });
  egg(Y, curve(-0.7, 2.9, 1.95, 2.15, -0.15)); egg(Y, curve(1.95, 4.6, 1.42, 1.4, 0.2));
  // The tail and the two short wings.
  g.skin(Y, [[0.9, 0.75, -1.5], [1.5, 0.6, -2.05], [2.1, 0.28, -2.4], [2.35, 0.03, -2.5]].map(([y, r, z]) => round(r, y, 16, 0, z)));
  for (const s of [-1, 1]) { const w = curve(0.75, 2.15, 0.42, 1, 0, 10).map(([y, a, b]) => [y, a, b]); g.skin("paint #eaa714", w.map(([y, a, b]) => round(1, y, 18).map(([p, , q]) => [s * (1.88 + (y - 1.2) * 0.12) + p * a, y, q * b - 0.25]))); }
  // The bill, in two halves, and the eyes.
  g.skin("paint #e2622a", [[2.95, 0.3, 1.3], [3.05, 0.5, 1.45], [3.14, 0.58, 1.5], [3.26, 0.5, 1.45], [3.42, 0.2, 1.4]].map(([y, r, z]) => round(1, y, 20).map(([p, , q]) => [p * r * 1.15, y, z + q * r])), { base: true });
  g.skin("paint #a83c1c", [[3.1, 0.6], [3.13, 0.6]].map(([y, r]) => round(1, y, 20).map(([p, , q]) => [p * r * 1.15, y, 1.5 + q * r])));
  for (const s of [-1, 1]) for (const [m, r, y, z, x] of [["paint #1d1a18", 0.19, 3.66, 1.33, 0.66], ["paint #ffffff", 0.07, 3.75, 1.49, 0.62]]) { const ring = curve(y - r, y + r, r, r, 0, 8); g.skin(m, ring.map(([h, a]) => round(a, h, 14, s * x, z))); }
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/udon-thani.mjs.", OSM = "https://www.openstreetmap.org/", COMMONS = "https://commons.wikimedia.org/wiki/File:";
const MAP = { credit: "OpenStreetMap contributors", license: "ODbL-1.0" };
/** `facing` is the compass direction of the front. The two landmarks without an outline on the map use the ids of their points. */
const ALL = {
  stupa: { draw: drawStupa, facing: 118, o: { ...MAP, id: "wat-phothisomphon-stupa", name: "Phra Borommathat Thammachedi", building: "w1344569865", at: [17.413716, 102.778565], source: `${OSM}way/1344569865`, notes: `${DRAWN} No published height was found. The upper gallery is as wide as the outline on the map, about 17 m, and the height of about 36 m, the shape and the colors are measured from it in photos: ${COMMONS}Udon_Thani_-_Wat_Pothisompon_-_0010.jpg, ${COMMONS}Udon_Thani_-_Wat_Pothisompon_-_0005.jpg and ${COMMONS}Phra_Parama_Dhatu_Dhamma_Cetiya,_Wat_Bodhisombhorn.jpg. The direction of the stair comes from the buildings behind it in them.` } },
  shrine: { draw: drawShrine, facing: 116, o: { ...MAP, id: "udon-thani-city-pillar-shrine", name: "Udon Thani City Pillar Shrine", building: "w1344565721", at: [17.413429, 102.787629], source: `${OSM}way/1344565721`, notes: `${DRAWN} No published height was found. The roof is as wide as the outline on the map, about 11 m, and the height of about 21.5 m, the shape and the colors are estimated from it and from photos: ${COMMONS}Udon2.jpg and ${COMMONS}Udon_Thani_-_The_City_Pillar_Shrine_-_0002.jpg. All four sides are drawn alike, and the size of the terrace is estimated.` } },
  museum: { draw: drawMuseum, facing: 208, o: { id: "udon-thani-city-museum", name: "Udon Thani City Museum", building: "n757650160", at: [17.412403, 102.781971], source: "https://docs.overturemaps.org/attribution/", credit: "Overture Maps Foundation, from Google Open Buildings", license: "CC-BY-4.0", notes: `${DRAWN} OpenStreetMap has the museum as a point, ${OSM}node/757650160. The outline, about 31 by 43 m, is the one Google Open Buildings found there, read from Overture. No published height was found: about 17 m, the shape and the colors are estimated from photos: ${COMMONS}Udon_Thani_city_museum.jpg and ${COMMONS}พิพิธภัณฑ์เมืองอุดรธานี_03.JPG.` } },
  duck: { draw: drawDuck, facing: 125, o: { ...MAP, id: "nong-prajak-yellow-duck", name: "Nong Prajak Yellow Duck", building: "n4585547189", at: [17.4141, 102.78434], source: `${OSM}node/4585547189`, notes: `${DRAWN} The city floats an inflatable duck on the lake, and takes it in when storms come. No published size was found. About 4.5 m is estimated from the height of the horizon in ${COMMONS}ANIVLOG_THAILAND_E200.jpg.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "udon-thani-"));
try {
  for (const [name, { draw, facing, o }] of Object.entries(ALL)) {
    if (only && only !== name) continue;
    const file = path(out, `${name}.glb`);
    writeFileSync(file, glb(draw()));
    // The front is drawn toward the south.
    await addLandmark(folder, file, { ...o, by, turn: facing - 180 }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
