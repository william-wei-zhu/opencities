// Three landmarks of Khon Kaen, drawn in code: the nine-story stupa of Wat Nong Waeng, the City Gate and the City Pillar Shrine.
// The stupa's height is published (see `notes`), and where they stand comes from OpenStreetMap. Everything else is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/khon-kaen.mjs places/th/khon-kaen GITHUB_USERNAME [stupa|gate|shrine]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { glb, rect, round, shape } from "./tools.mjs";

const { cos, max, PI, round: whole, sin } = Math;

/** Draws one side toward the south and repeats it on the others. `k` counts them: south, east, north, west. */
function sides(g, draw, which = [0, 1, 2, 3]) {
  for (const k of which) {
    const s = shape(); draw(s, k); s.turn(k * 90);
    for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); }
  }
}
/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Square rings from [height, half of the width] pairs. `long` stretches them from east to west. */
const tiers = (g, m, list, { x = 0, z = 0, long = 1, base = true } = {}) => g.skin(m, list.map(([y, r]) => rect(x, z, r * 2 * long, r * 2, y)), { base });
/** A square with its corners cut back in two steps, as on a Thai spire. */
const stepped = (r, y, x = 0, z = 0) => {
  const a = r * 0.6, b = r * 0.82, corner = [[r, -a], [r, a], [b, a], [b, b], [a, b], [a, r]], out = [];
  for (let k = 0; k < 4; k++) for (const [p, q] of corner.slice(1)) { const c = cos((k * PI) / 2), s = sin((k * PI) / 2); out.push([x + p * c - q * s, y, z - (p * s + q * c)]); }
  return out;
};
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};

const GOLD = "gold #cf9b32", DEEP = "gold #a8742a", WHITE = "paint #f1ede4", RED = "paint #8f2722", DARK = "glass #2a1d1b", LAMP = "lamp #fff3d6";
/** A row of pointed leaves along the edge of a roof. */
const leaves = (g, m, half, z, y, h, step) => { const n = whole((half * 2) / step), w = (half * 2) / n; for (let i = 0; i < n; i++) { const x = -half + i * w, a = [x, y, z], b = [x + w, y, z], t = [x + w / 2, y + h, z - 0.05]; g.tri(m, a, b, t); g.tri(m, b, a, t); } };
/** A gilded frame that rises to a flame over a window. */
const flame = (g, x, y, w, h, z) => { plate(g, GOLD, [[x - w, y], [x + w, y], [x + w * 0.8, y + h * 0.3], [x + w * 0.42, y + h * 0.46], [x + w * 0.22, y + h * 0.7], [x, y + h], [x - w * 0.22, y + h * 0.7], [x - w * 0.42, y + h * 0.46], [x - w * 0.8, y + h * 0.3]], z, 0.3); plate(g, DEEP, [[x - w * 0.5, y + 0.1], [x + w * 0.5, y + 0.1], [x, y + h * 0.5]], z + 0.05, 0.05); };
/** A lamp on a white post. */
const lamp = (g, x, z, y, h) => { g.bar(WHITE, [x, y, z], [x, y + h, z], 0.12); g.skin(LAMP, [[0, 0.1], [0.18, 0.2], [0.4, 0.16], [0.62, 0.01]].map(([t, r]) => round(r, y + h + t, 6, x, z))); };

/** Nine floors, each smaller than the one below, under a gilded spire. */
function drawStupa() {
  const g = shape(), FLOOR = 2.2;
  // [half of the wall, half of the roof, top of the roof, bays]
  const floors = [[22.3, 24.6, 7.5, 10], [17.7, 19.3, 13.4, 8], [14.4, 16, 18.2, 6], [11.6, 13, 22.5, 5], [8.8, 10, 26.9, 4], [7.1, 8.2, 31, 3], [5.4, 6.4, 35.4, 3], [4, 4.9, 39.4, 2]];
  tiers(g, WHITE, [[-1.5, 25.2], [0.5, 25.2], [0.5, 24.9], [1.5, 24.9], [1.5, 25.2], [FLOOR, 25.2]]);
  tiers(g, RED, [[0.75, 24.96], [0.9, 24.96]]); tiers(g, RED, [[1.1, 24.96], [1.25, 24.96]]);
  let low = FLOOR;
  floors.forEach(([wall, roof, top, bays], n) => {
    const high = top - 2.1, tall = high - low, bay = (wall * 2) / bays, big = n < 2;
    tiers(g, n > 3 ? RED : WHITE, [[low, wall], [high, wall]]);
    // A red ceiling under bands of gold, then a railing of leaves.
    tiers(g, RED, [[high - 0.05, wall], [high + 0.25, roof - 0.35], [high + 0.35, roof - 0.35]]);
    tiers(g, GOLD, [[high + 0.3, roof - 0.15], [high + 0.6, roof], [high + 0.85, roof], [high + 0.85, roof - 0.25], [high + 1.1, roof - 0.25]]);
    tiers(g, DEEP, [[high + 1.1, roof - 0.4], [high + 1.35, roof - 0.4]]);
    tiers(g, GOLD, [[high + 1.35, roof - 0.2], [high + 1.6, roof - 0.2], [high + 1.6, roof - 0.5], [top - 0.1, roof - 0.5]]);
    sides(g, (s) => {
      leaves(s, GOLD, roof - 0.05, roof + 0.02, high + 0.85, 0.42, 0.55);
      leaves(s, GOLD, roof - 0.25, roof - 0.18, high + 1.6, 0.75, 0.6);
      for (let i = 0; i < bays; i++) {
        const x = -wall + i * bay, z = wall, w = big ? 0.45 : 0.3;
        // Columns with gilded heads, which lean out to carry the roof.
        s.skin(WHITE, [low, high - tall * 0.24].map((y) => rect(x, z, w * 2, w * 2, y)));
        s.skin(DEEP, [[high - tall * 0.26, w * 1.15], [high - tall * 0.2, w * 1.25], [high - 0.35, w * 1.8], [high + 0.1, w * 2]].map(([y, r]) => rect(x, z, r * 2, r * 2, y)), { base: true });
        s.bar(GOLD, [x, high - tall * 0.3, z + w], [x, high + 0.2, z + (roof - wall) * 0.8], 0.16, 0.3);
        // Dark openings in red frames.
        const c = x + bay / 2, a = bay * (big ? 0.24 : 0.3), foot = low + tall * (big ? 0.12 : 0.18), head = low + tall * (big ? 0.6 : 0.74);
        block(s, RED, c - a - 0.16, c + a + 0.16, foot, head + 0.12, z - 0.1, z + 0.12);
        block(s, DARK, c - a, c + a, foot + 0.12, head, z, z + 0.17);
        for (const t of [-0.34, 0.34]) block(s, RED, c + a * t - 0.05, c + a * t + 0.05, foot, head, z, z + 0.21);
        if (n < 4) { block(s, GOLD, c - a - 0.42, c - a - 0.16, foot, head, z, z + 0.24); block(s, GOLD, c + a + 0.16, c + a + 0.42, foot, head, z, z + 0.24); flame(s, c, head + 0.05, a + 0.55, tall * (big ? 0.34 : 0.24), z + 0.34); }
      }
      const posts = max(2, whole(roof / 2.4)); for (let i = 0; i < posts; i++) lamp(s, -roof + 0.3 + (i * (roof * 2 - 0.6)) / posts, roof - 0.3, high + 1.6, 1.5);
    });
    low = top - 0.4;
  });
  // The terrace: gilded railings that open at the stairs, which snakes guard. The main stairs face west, and the front is drawn toward the south.
  sides(g, (s, k) => {
    const E = 24.9, wide = k === 0 ? 11 : 3.2, mid = k === 0 ? 0 : 15.5, runs = [[-E, mid - wide], [mid + wide, E]];
    for (const [a, b] of runs) {
      block(s, GOLD, a, b, FLOOR, FLOOR + 0.2, E - 0.35, E); block(s, DEEP, a, b, FLOOR + 0.2, FLOOR + 0.72, E - 0.25, E - 0.12); block(s, GOLD, a, b, FLOOR + 0.72, FLOOR + 0.92, E - 0.38, E + 0.02);
      const n = whole((b - a) / 0.6); for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; block(s, GOLD, x - 0.1, x + 0.1, FLOOR + 0.2, FLOOR + 0.72, E - 0.28, E - 0.06); const t = [x, FLOOR + 1.45, E - 0.18], p = [x - 0.27, FLOOR + 0.92, E - 0.18], q = [x + 0.27, FLOOR + 0.92, E - 0.18]; s.tri(GOLD, p, q, t); s.tri(GOLD, q, p, t); }
      for (const x of [a, b]) { block(s, GOLD, x - 0.3, x + 0.3, FLOOR, FLOOR + 1.3, E - 0.5, E + 0.1); lamp(s, x, E - 0.2, FLOOR + 1.3, 1.4); }
    }
    const steps = 12; for (let i = 0; i < steps; i++) block(s, "stone #a39c92", mid - wide, mid + wide, -1.5, FLOOR - (i * FLOOR) / steps, E, E + 0.4 * (i + 1));
    for (const x of k === 0 ? [-wide, -wide / 3, wide / 3, wide] : [-wide, wide]) snake(s, mid + x, E, FLOOR, 0.4 * steps);
  });
  // The ninth floor holds the relics, inside the gilded foot of the spire.
  const ring = (list) => g.skin(GOLD, list.map(([y, r]) => stepped(r * 1.08, y)), { base: true });
  ring([[39, 4.2], [40.2, 4.2], [40.2, 3.8], [41, 3.8], [41.2, 4.2], [42, 4.2], [42.2, 3.6], [43.1, 3.75], [43.6, 3.5], [45.4, 3.4], [47.5, 3.2]]);
  ring([[47.5, 3.45], [47.9, 3.45], [48.1, 2.95], [49.4, 2.7], [51.5, 2.35], [53.9, 2]]);
  ring([[53.9, 2.05], [54.4, 2.4], [55.5, 2.35], [55.8, 1.9], [57, 1.5], [59, 1.35], [60.8, 1.25], [61.2, 1.6], [62, 1.6], [62.3, 1.2]]);
  sides(g, (s) => { for (const [y, z, w, h] of [[40.3, 4.15, 1.5, 3.2], [44, 3.6, 1.1, 2.6], [48.3, 2.95, 0.8, 2.6], [56, 1.75, 0.5, 2]]) flame(s, 0, y, w, h, z + 0.35); });
  g.skin(GOLD, [[62.3, 1.2], [64, 0.98], [64.2, 1.1], [64.6, 0.95], [66, 0.78], [66.2, 0.92], [66.6, 0.76], [68, 0.55], [68.2, 0.68], [68.6, 0.5], [70, 0.34], [71, 0.28]].map(([y, r]) => round(r, y, 16)));
  // A tiered umbrella carries the tip.
  for (const [y, r] of [[71.2, 1.1], [72.8, 0.78], [74.2, 0.52], [75.4, 0.32]]) g.skin(GOLD, [[y - 0.35, r], [y, r], [y + 0.5, 0.18]].map(([h, q]) => round(q, h, 16)), { base: true });
  g.skin(GOLD, [[71, 0.16], [77, 0.12], [77.4, 0.26], [77.8, 0.12], [80, 0.01]].map(([y, r]) => round(r, y, 10)));
  return g;
}
/** A gilded snake that slides down beside a stair and lifts its crested head at the bottom. */
function snake(g, x, z, top, run) {
  const line = [[0.2, top + 0.6], [0.9, top + 0.75], [run * 0.45, top * 0.62 + 0.7], [run * 0.8, top * 0.25 + 0.6], [run, 0.75], [run + 0.5, 1.1], [run + 0.55, 1.9], [run + 0.35, 2.6], [run + 0.6, 3.1]];
  for (let i = 0; i + 1 < line.length; i++) { const a = [x, line[i][1], z + line[i][0]], b = [x, line[i + 1][1], z + line[i + 1][0]]; g.bar(GOLD, a, b, 0.42, 0.5); g.bar("paint #8f2722", [x, a[1] - 0.2, a[2]], [x, b[1] - 0.2, b[2]], 0.46, 0.14); }
  const [q, y] = line.at(-1); g.bar(GOLD, [x, y, z + q - 0.1], [x, y - 0.12, z + q + 0.75], 0.4, 0.42);
  g.skin(GOLD, [[0, 0.24], [0.5, 0.2], [1.3, 0.01]].map(([t, r]) => rect(x, z + q - 0.15 - t * 0.2, r, r * 2, y + 0.15 + t)));
  g.bar(WHITE, [x, -1.5, z + run], [x, 0.6, z + run], 0.7);
}

/** The gate spans the road from north to south, and its front is drawn toward the south here. */
function drawGate() {
  const g = shape(), Y = "gold #c79230", STONE = "stone #232325", TRIM = "paint #d9d8d2", TILE = "paint #b4573a", D = 0.72;
  const ring = (x0, x1, z, y) => [[x0, y, z], [x1, y, z], [x1, y, -z], [x0, y, -z]];
  for (const s of [-1, 1]) {
    const leg = (m, list) => g.skin(m, list.map(([y, inner, outer]) => (s > 0 ? ring(inner, outer, outer * D, y) : ring(-outer, -inner, outer * D, y))), { base: true });
    leg(STONE, [[-1.5, 10.4, 13.9], [6.7, 8.55, 11.1]]);
    leg(Y, [[6.7, 8.45, 11], [8.6, 8, 10]]);
    // The pale frame of the opening.
    for (const z of [-1, 1]) g.bar(TRIM, [s * 8.5, 6.7, z * 11.05 * D], [s * 8, 8.5, z * 10.1 * D], 0.4, 0.3);
    for (const z of [-1, 1]) {
      const x = s * 9, q = z * 9 * D;
      tiers(g, Y, [[11.6, 1.25], [12, 1.25], [12, 1], [12.4, 0.85], [12.9, 0.8], [12.9, 1], [13.1, 0.95], [13.5, 0.5], [14, 0.2], [14.6, 0.02]], { x, z: q });
    }
  }
  g.skin(Y, [[8.4, 10], [8.6, 10], [11.2, 11.4]].map(([y, r]) => ring(-r, r, r * D, y)), { base: true });
  for (const z of [-1, 1]) block(g, TRIM, -8, 8, 8.3, 8.7, z * 10.05 * D - 0.12, z * 10.05 * D + 0.12);
  const long = 1 / D, flat = (m, list) => tiers(g, m, list.map(([y, r]) => [y, r * D]), { long });
  flat(TRIM, [[11.2, 11.65], [11.6, 11.65]]);
  flat(Y, [[11.6, 7.3], [12.4, 6.6], [12.8, 6.4], [13, 6], [13.6, 5.6], [14.3, 5.9]]);
  flat(STONE, [[12.95, 6.15], [13.1, 6.15]]);
  flat(TRIM, [[14.3, 6.2], [15, 6.5], [15.05, 6.5]]);
  flat(Y, [[15, 4.9], [15.5, 4.9], [15.5, 4], [17, 2.95], [17.6, 2.4], [18, 1.75], [18.9, 1.35]]);
  flat(Y, [[18.9, 1.25], [19.1, 1.6], [19.8, 1.5], [19.9, 1.1]]);
  g.skin(Y, [[19.85, 1.15], [20, 1.15], [20.2, 0.95], [21, 0.8], [21.7, 0.5], [21.8, 0.62], [22.1, 0.62], [22.2, 0.42], [23, 0.5], [23.3, 0.42], [24, 0.22], [24.1, 0.3], [24.4, 0.22], [25.3, 0.08], [25.4, 0.16], [27, 0.01]].map(([y, r]) => round(r, y, 20)));
  // Four gables lean outward, tiled between pale boards.
  sides(g, (s, k) => {
    const road = k % 2 === 0, low = [2, 15.4, road ? 3.3 : 4.2], tip = [0, 18.1, road ? 3.8 : 5.3], h = 2.05;
    const l = [-low[0], low[1], low[2]], r = [...low];
    for (const [a, b, back] of [[r, tip, 1], [tip, l, -1]]) {
      const inner = (p) => [p[0], p[1], 0.6]; if (back > 0) s.quad(TILE, a, inner(a), inner(b), b); else s.quad(TILE, a, inner(a), inner(b), b);
      s.bar(TRIM, a, b, 0.3, 0.42);
    }
    const inside = (p) => [p[0] * 0.8, 15.4 + (p[1] - 15.4) * 0.8, p[2] - 0.7]; s.tri(DARK, inside(l), inside(r), inside(tip));
    s.bar(TRIM, [0, 18.1, tip[2] - 0.1], [0, 18.9, tip[2] + 0.35], 0.12);
    // The Buddha sits in the two gables over the road.
    if (road) s.skin("stone #8d8a80", [[15.4, 0.75], [15.75, 0.7], [15.8, 0.42], [16.35, 0.36], [16.45, 0.16], [16.55, 0.2], [16.8, 0.18], [17.1, 0.01]].map(([y, q]) => round(q * (h / 2.05), y, 12, 0, 3.1)), { base: true });
  });
  return g;
}

/** The shrine is a cross of white marble under steep, stacked roofs, with a stepped spire in the middle. */
function drawShrine() {
  const g = shape(), M = "ashlar #efece5", P = "paint #f3f0e9", TILE = "slate #8b8a88", EDGE = "gold #d6a032", UNDER = "paint #a5302a", BASE = "stone #2c2c2e";
  tiers(g, "stone #cfcac0", [[-1.5, 12], [0.35, 12]]);
  const cross = (m, a, b, y0, y1) => { block(g, m, -a, a, y0, y1, -b, b); block(g, m, -b, b, y0, y1, -a, a); };
  cross(BASE, 4.4, 9.2, 0.35, 0.8); cross(BASE, 4, 8.8, 0.8, 1.3);
  block(g, BASE, -6.4, 6.4, 0.35, 1.3, -6.4, 6.4);
  cross(M, 2.5, 6.4, 1.3, 8.4); block(g, M, -4.6, 4.6, 1.3, 8.8, -4.6, 4.6);
  // Three roofs on each arm. Each one inward is higher.
  const roofs = [[8.7, 3.5, 7.2, 4.6], [7.2, 4.1, 8, 5.1], [5.7, 4.7, 8.8, 5.6]];
  sides(g, (s) => {
    for (const [out, half, eave, rise] of roofs) {
      const top = eave + rise, back = 0.5, knee = [half * 0.52, eave + rise * 0.36];
      block(s, UNDER, -half + 0.15, half - 0.15, eave - 0.3, eave - 0.1, back, out - 0.15); block(s, P, -half, half, eave - 0.12, eave + 0.05, back, out);
      for (const x of [-1, 1]) {
        const a = [x * half, eave, out], b = [x * knee[0], knee[1], out], c = [0, top, out], to = (p) => [p[0], p[1], back];
        for (const [p, q] of [[a, b], [b, c]]) x > 0 ? s.quad(TILE, p, to(p), to(q), q) : s.quad(TILE, q, to(q), to(p), p);
        // White boards along the gable, with raised ends.
        for (const [p, q] of [[a, b], [b, c]]) { s.bar(P, [p[0], p[1] + 0.12, out], [q[0], q[1] + 0.12, out], 0.34, 0.5); }
        for (const p of [a, b]) s.skin(P, [[0, 0.2], [0.5, 0.16], [1, 0.02]].map(([t, r]) => rect(p[0] + x * (0.15 + t * 0.3), out, r * 2, 0.3, p[1] + t)));
        const n = whole((out - back) / 0.4); for (let i = 0; i < n; i++) { const z = back + ((i + 0.5) * (out - back)) / n; s.tri(EDGE, [x * half, eave, z - 0.2], [x * half, eave, z + 0.2], [x * half, eave + 0.45, z]); s.tri(EDGE, [x * half, eave, z + 0.2], [x * half, eave, z - 0.2], [x * half, eave + 0.45, z]); }
      }
      const wall = (m, k, z) => { const a = [half * k, eave], b = [knee[0] * k, eave + rise * 0.36 * k], t = [0, eave + rise * k]; plate(s, m, [[-a[0], a[1]], [a[0], a[1]], b, t, [-b[0], b[1]]], z, 0.1); };
      wall(P, 0.95, out - 0.3); wall(UNDER, 0.6, out - 0.2);
      // Carved leaves around a figure in the red field.
      for (const [x, w, h] of [[-0.9, 0.4, 0.9], [0, 0.55, 2.1], [0.9, 0.4, 0.9]]) plate(s, P, [[x - w, eave + 0.1], [x + w, eave + 0.1], [x + w * 0.5, eave + 0.1 + h * 0.5], [x, eave + 0.1 + h], [x - w * 0.5, eave + 0.1 + h * 0.5]], out - 0.08, 0.1);
      leaves(s, EDGE, half, out + 0.02, eave - 0.05, 0.4, 0.4);
      s.skin(P, [[-0.1, 0.18], [0.6, 0.12], [1.5, 0.01]].map(([t, r]) => rect(0, out + t * 0.18, r * 2, r * 2, top + t)));
    }
    // Tapered pillars with a wide head, a door under a pointed frame, and the steps up to it.
    for (const [x, z, y] of [[-2.6, 8, 7.1], [2.6, 8, 7.1], [-3.4, 6.3, 7.9], [3.4, 6.3, 7.9]]) s.skin(M, [[1.3, 0.55], [1.9, 0.55], [2, 0.45], [y - 1, 0.38], [y - 0.8, 0.5], [y - 0.4, 0.5], [y - 0.2, 0.62], [y, 0.62]].map(([h, r]) => rect(x, z, r * 2, r * 2, h)), { base: true });
    block(s, P, -1.25, 1.25, 1.3, 4.6, 6.3, 6.65); block(s, "glass #3f5a52", -0.75, 0.75, 1.3, 4.2, 6.4, 6.7);
    plate(s, P, [[-1.5, 4.5], [1.5, 4.5], [0.9, 5.4], [0.35, 6], [0, 7], [-0.35, 6], [-0.9, 5.4]], 6.75, 0.3); plate(s, EDGE, [[-0.75, 4.7], [0.75, 4.7], [0, 5.9]], 6.8, 0.06);
    for (const x of [-5.4, 5.4]) block(s, "glass #3f5a52", x * 0.68 - 0.18, x * 0.68 + 0.18, 2.6, 6.4, 4.5, 4.68);
    for (let i = 0; i < 4; i++) block(s, BASE, -1.7, 1.7, 0.2, 1.3 - i * 0.24, 8.6, 9.4 + i * 0.35);
    for (const x of [-1.95, 1.95]) block(s, M, x - 0.22, x + 0.22, 0.2, 1.7, 8.6, 10.3);
  });
  const tower = []; for (let i = 0; i < 7; i++) { const r = 3 - i * 0.29, y = 11.9 + i * 0.62; tower.push([y, r * 0.88], [y + 0.36, r * 0.88], [y + 0.36, r], [y + 0.62, r]); }
  g.skin(P, [[9, 3], ...tower].map(([y, r]) => stepped(r, y)));
  g.skin(P, [[16.2, 1.15], [16.5, 1.2], [16.7, 0.95], [17.3, 0.8], [17.7, 0.5], [17.9, 0.62], [18.1, 0.5], [18.3, 0.34], [18.5, 0.45], [18.7, 0.3], [19, 0.36], [19.2, 0.22], [19.6, 0.2]].map(([y, r]) => round(r, y, 20)));
  g.skin(EDGE, [[19.6, 0.2], [19.8, 0.26], [20.2, 0.1], [21, 0.01]].map(([y, r]) => round(r, y, 12)));
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/khon-kaen.mjs.", OSM = "https://www.openstreetmap.org/way/";
/** `facing` is the compass direction of the front, from the outline on the map. A model is solid unless a road runs through it, so the gate brings the street along, at the height of the ground. */
const ALL = {
  stupa: { draw: drawStupa, facing: 266, o: { id: "phra-mahathat-kaen-nakhon", name: "Phra Mahathat Kaen Nakhon", building: "w1559845274", at: [16.408094, 102.8343], source: `${OSM}1559845274`, notes: `${DRAWN} The height of 80 m is from https://snc.lib.su.ac.th/snclibblog/?p=64454, and the 50 m base matches the outline on the map. The height of each floor, the spire and the colors are measured or estimated from openly licensed photos on Wikimedia Commons. Where the stairs on the north, east and south sides stand is a guess.` } },
  gate: { draw: drawGate, facing: 278.4, o: { id: "khon-kaen-city-gate", name: "Khon Kaen City Gate", building: "w1365254582", at: [16.43186, 102.8252], road: { height: 16.27, width: 20, ends: [[16.43188, 102.825061], [16.43184, 102.825339]], along: [[16.43188, 102.825061, 15.8], [16.43186, 102.8252, 16.27], [16.43184, 102.825339, 16.34]] }, source: `${OSM}1365254582`, notes: `${DRAWN} No published height was found. The width of 23 m is the outline on the map, and the height of about 27 m, the shape and the colors are estimated from it and from openly licensed photos on Wikimedia Commons.` } },
  shrine: { draw: drawShrine, facing: 184, o: { id: "khon-kaen-city-pillar-shrine", name: "Khon Kaen City Pillar Shrine", building: "w106646063", at: [16.431092, 102.828439], source: `${OSM}106646063`, notes: `${DRAWN} No published height was found. The height of about 21 m, the shape and the colors are estimated from openly licensed photos on Wikimedia Commons. All four sides are drawn like the front.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "khon-kaen-"));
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
