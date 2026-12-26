// Four landmarks of Nakhon Si Thammarat, drawn in code: the great stupa of Wat Phra Mahathat with its cloister, the old city wall, the City Pillar Shrine and Chedi Yak.
// The great stupa follows heights measured during its restoration (see `notes`), and where everything stands comes from OpenStreetMap. The rest is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/nakhon-si-thammarat.mjs places/th/nakhon-si-thammarat GITHUB_USERNAME [wat|wall|shrine|yak]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { glb, rect, round, shape } from "./tools.mjs";

const { PI, abs, cos, hypot, max, min, round: whole, sin } = Math;

/** Draws one side toward the south and repeats it on the others. */
function sides(g, draw, which = [0, 1, 2, 3]) {
  for (const k of which) {
    const s = shape(); draw(s, k); s.turn(k * 90);
    for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); }
  }
}
/** A block from corner to corner. */
const block = (g, m, x0, x1, y0, y1, z0, z1) => g.box(m, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1);
/** Square and round rings from [height, half of the width] pairs. */
const tiers = (g, m, list, x = 0, z = 0) => g.skin(m, list.map(([y, r]) => rect(x, z, r * 2, r * 2, y)), { base: true });
const turned = (g, m, list, n, x = 0, z = 0) => g.skin(m, list.map(([y, r]) => round(r, y, n, x, z)), { base: true });
/** A plate standing toward the south, from points running counterclockwise. */
const plate = (g, m, points, z, thick) => {
  const n = points.length, c = points.reduce((t, p) => [t[0] + p[0] / n, t[1] + p[1] / n], [0, 0]);
  points.forEach((p, i) => { const q = points[(i + 1) % n]; g.tri(m, [...c, z], [...p, z], [...q, z]); g.quad(m, [...q, z], [...p, z], [...p, z - thick], [...q, z - thick]); });
};

const WHITE = "paint #e9e6de", GRAY = "concrete #98958e", PALE = "concrete #c3c0b8", DARK = "concrete #85827b", GOLD = "gold #d4a22f", RED = "paint #a82a24", TILE = "paint #b4603a", GREEN = "paint #4d7558", SHADE = "glass #33291f";

/** A tiled gable roof on white walls. `long` is the direction of its ridge, x or z. */
function hall(g, x0, x1, z0, z1, eave, ridge, long, { gold = false, walls = true, out = 0.5 } = {}) {
  const along = long === "x", a0 = along ? x0 : z0, a1 = along ? x1 : z1, m = along ? (z0 + z1) / 2 : (x0 + x1) / 2, half = (along ? z1 - z0 : x1 - x0) / 2, wide = half + out;
  const at = (a, y, w) => (along ? [a, y, m + w] : [m + w, y, a]), flip = along ? 1 : -1;
  const face = (mat, p, q, r, s) => { const down = (p[2] - q[2]) * (r[0] - q[0]) > (p[0] - q[0]) * (r[2] - q[2]), top = down ? [s, r, q, p] : [p, q, r, s]; g.quad(mat, ...top); };
  if (walls) block(g, WHITE, x0, x1, 0, eave, z0, z1);
  for (const s of [-1, 1]) {
    // Green tiles run along the edges of the orange ones.
    for (const [mat, t0, t1] of [[GREEN, 0, 0.13], [TILE, 0.13, 0.9], [GREEN, 0.9, 1]]) face(mat, at(a0, eave + (ridge - eave) * t0, s * wide * (1 - t0)), at(a1, eave + (ridge - eave) * t0, s * wide * (1 - t0)), at(a1, eave + (ridge - eave) * t1, s * wide * (1 - t1)), at(a0, eave + (ridge - eave) * t1, s * wide * (1 - t1)));
    for (const a of [a0, a1]) g.bar(gold ? GOLD : WHITE, at(a, eave, s * wide), at(a, ridge, 0), 0.3, 0.4);
  }
  for (const [a, k] of [[a0, -1], [a1, 1]]) {
    const p = at(a - k * 0.15, eave, -half * flip * k), q = at(a - k * 0.15, eave, half * flip * k), t = at(a - k * 0.15, ridge - 0.2, 0);
    g.tri(WHITE, p, q, t); g.tri(WHITE, q, p, t);
    if (gold) g.bar(GOLD, at(a, ridge - 0.1, 0), at(a + k * 0.4, ridge + 1.6, 0), 0.22);
  }
  g.bar(WHITE, at(a0, ridge, 0), at(a1, ridge, 0), 0.3, 0.35);
}

/** A small stupa of the same shape as the great one, `h` meters tall. */
function little(g, m, x, z, h, n = 10, y = 0) {
  const k = h / 9, up = (list) => list.map(([t, r]) => [y + t * k, r * k]);
  tiers(g, m, up([[-0.5, 1.95], [0.5, 1.95], [0.5, 1.75], [1.1, 1.75]]), x, z);
  turned(g, m, up([[1.1, 1.72], [1.5, 1.55], [2.6, 1.5], [3.1, 1.3], [3.4, 0.8]]), n, x, z);
  tiers(g, m, up([[3.3, 0.72], [3.7, 0.7], [3.9, 0.92], [4.15, 0.92]]), x, z);
  turned(g, m, up([[4.15, 0.5], [4.5, 0.5], [4.6, 0.72], [4.8, 0.62], [9, 0.05]]), n, x, z);
}

/** The heights of the stupa are the ones measured between 1987 and 1995. North is toward -z, along the cloister. */
function drawWat() {
  const g = shape();
  // A square base of 29.2 m, and the terrace on it at 5 m.
  tiers(g, WHITE, [[-0.8, 14.6], [5, 14.6]]);
  sides(g, (s) => {
    block(s, WHITE, -14.6, 14.6, 5, 5.75, 14.2, 14.6);
    for (let i = 0; i < 24; i++) { const x = -13.8 + i * 1.2; plate(s, PALE, [[x - 0.35, 5.75], [x + 0.35, 5.75], [x + 0.42, 6.2], [x, 6.75], [x - 0.42, 6.2]], 14.5, 0.2); }
  });
  for (const x of [-1, 1]) for (const z of [-1, 1]) little(g, PALE, x * 12.9, z * 12.9, 8.5, 14, 5);
  // Round moldings, the bell of 21.98 m, and its shoulder at 17.9 m.
  turned(g, PALE, [[5, 12], [5.6, 12], [5.8, 11.7], [6.3, 11.7], [6.6, 11.9], [7, 11.9], [7.2, 11.5], [7.7, 11.5], [8.1, 10.99]], 72);
  turned(g, GRAY, [[8.1, 10.99], [8.5, 10.85], [10, 10.75], [11.5, 10.65], [13, 10.45], [14.2, 10.05], [15.2, 9.4], [16, 8.6], [16.7, 7.6], [17.3, 6.5], [17.9, 5]], 72);
  // The square throne, up to 23.2 m, set with blue and white plates.
  tiers(g, PALE, [[17, 5.35], [17.7, 5.35], [17.9, 5], [18.4, 4.95], [18.6, 4.65], [20.7, 4.65], [20.9, 4.9], [21.3, 5], [21.6, 5.3], [22.1, 5.45], [22.2, 5.6], [23.2, 5.6]]);
  sides(g, (s) => {
    const dish = (x, y, r, z, m = "paint #2c4478") => plate(s, m, Array.from({ length: 6 }, (_, i) => [x + r * cos((i * PI) / 3), y + r * sin((i * PI) / 3)]), z, 0.04);
    for (let i = 0; i < 22; i++) dish(-5.25 + i * 0.5, 22.7, i % 2 ? 0.17 : 0.24, 5.66);
    for (const x of [-4.3, -2.6, -0.9, 0.9, 2.6, 4.3]) { block(s, WHITE, x - 0.42, x + 0.42, 18.6, 20.7, 4.6, 4.78); for (let j = 0; j < 4; j++) for (const t of [-0.2, 0.2]) dish(x + t, 18.95 + j * 0.47, 0.15, 4.84); }
    for (const x of [-1.75, 0, 1.75]) dish(x, 19.65, 0.32, 4.7, WHITE);
  });
  // A round neck with eight gilded monks, under a red cloth.
  turned(g, WHITE, [[23.2, 3.1], [23.5, 2.8], [26, 2.8]], 48);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * PI) / 4, x = 3.15 * cos(a), z = 3.15 * sin(a); turned(g, GOLD, [[23.2, 0.28], [24.9, 0.24], [25.1, 0.12], [25.4, 0.17], [25.65, 0.05]], 8, x, z); }
  turned(g, RED, [[25.75, 3.45], [26.4, 3.72]], 48);
  // 52 rings, up to the gilded lotus at 43.9 m.
  const rings = [], step = 17.5 / 52;
  for (let i = 0; i < 52; i++) { const y = 26.35 + i * step, t = i / 51, r = 3.75 - 2.62 * t ** 0.92, cut = 0.06 + 0.1 * (1 - t); rings.push([y, r - cut], [y + step * 0.3, r], [y + step * 0.75, r]); }
  turned(g, PALE, [...rings, [43.9, 1.05]], 40);
  turned(g, GOLD, [[43.9, 1.05], [44.2, 1.3], [44.45, 1.12], [44.7, 1.15], [45.1, 1.4], [45.15, 1.05], [47, 0.85], [50, 0.52], [52.5, 0.27], [52.7, 0.36], [53, 0.2], [54.6, 0.1], [54.8, 0.2], [55.1, 0.07], [55.99, 0.01]], 24);
  // The covered walk around the base.
  const inner = 14.6, top = 4.7, eave = 2.9;
  for (const [x0, x1, z0, z1] of [[-20, 19.4, 17, 18.2], [-20, 19.4, -21, -19.8], [-20.2, -19, -21, 18.2], [18.4, 19.6, -21, 18.2]]) block(g, WHITE, x0, x1, -0.5, eave, z0, z1);
  const low = [[-20.8, eave, 18.8], [20.2, eave, 18.8], [20.2, eave, -21.6], [-20.8, eave, -21.6]], high = [[-inner, top, inner], [inner, top, inner], [inner, top, -inner], [-inner, top, -inner]], mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [m, a, b] of [[GREEN, 0, 0.12], [TILE, 0.12, 0.9], [GREEN, 0.9, 1]]) { const q = [mid(low[i], high[i], a), mid(low[j], high[j], a), mid(low[j], high[j], b), mid(low[i], high[i], b)]; g.quad(m, ...q); } }
  // The hall with the stairs up to the terrace, and the wider hall north of it.
  hall(g, -5.2, 7.3, -46, -19, 5, 11, "z", { gold: true });
  hall(g, -14.4, 13.2, -73.4, -45.5, 3.6, 6.6, "z"); hall(g, -8, 6.8, -74, -45, 6, 11.5, "z", { gold: true });
  // The cloister, with a gate on the east side.
  const E = 4.1, R = 6.3;
  hall(g, -42.7, 42.8, 35.4, 42.4, E, R, "x"); hall(g, -42.7, 43.5, -88, -81.6, E, R, "x");
  hall(g, -42.7, -36.6, -113.6, 42.3, E, R, "z"); hall(g, 36.5, 43.1, -7, 42.3, E, R, "z"); hall(g, 36.5, 43.4, -88, -11, E, R, "z");
  hall(g, 36.5, 43.3, -11, -7, 4.3, 7.6, "x", { gold: true, walls: false });
  // Three larger stupas stand where the map has them. The rows of small ones fill the court.
  const big = [[-30.1, -74.3], [30.7, 30.5], [-30, -37.3]]; for (const [x, z] of big) little(g, PALE, x, z, 16, 20);
  const rows = [];
  for (const z of [23.4, 29.6]) for (let x = -31.5; x < 34; x += 5.2) rows.push([x, z]);
  for (const x of [-31.5, -25.4, 24.9, 31.3]) for (let z = 17.8; z > -22; z -= 5.2) rows.push([x, z]);
  for (const x of [-31.5, -25.4, -19.4, 18.2, 24.9, 31.3]) for (let z = -26; z > -78; z -= 5.2) rows.push([x, z]);
  const houses = [[29.9, -41.8], [23.7, -70.5]];
  rows.forEach(([x, z], i) => {
    if (houses.some(([p, q]) => hypot(p - x, q - z) < 9) || big.some(([p, q]) => hypot(p - x, q - z) < 6.5) || (x > 20 && z < -5.5 && z > -12.5)) return;
    little(g, i % 5 === 2 ? PALE : i % 3 ? DARK : GRAY, x, z, 7.6 + 2.6 * abs(sin(i * 2.4)));
  });
  return g;
}

/** The covered porch in front of the cloister. People can't walk through a model or the gaps in its outline, so it is one of its own and the forecourt beside it stays open. */
function drawPorch() { const g = shape(); hall(g, 43, 67, -3.6, 7.7, 3.6, 7.4, "x"); return g; }

/** What is left of the old wall: brick, with rounded battlements. Each piece is its own model, so the streets and lawns between them stay open. Middle lines are [east, north] from `WALL`. */
const WALL = [8.42771, 99.96408], PIECES = [
  { way: 781194536, line: [[-56.4, -5.4], [84.9, 8.2]], thick: 3.6, skip: 5.5 },
  { way: 781194538, line: [[-140.1, -22.5], [-90.7, -13.4]], thick: 3.1 },
  { way: 781194537, line: [[-268.6, -44.6], [-168, -27.4]], thick: 3 },
  { way: 781194539, line: [[-357.4, -63.7], [-364.2, -39.6], [-319, -35.8], [-312.7, -55.3]], thick: 3 },
];
/** The middle of a piece, as [east, north]. */
const middle = ({ line }) => [0, 1].map((j) => (min(...line.map((p) => p[j])) + max(...line.map((p) => p[j]))) / 2);
const spot = (piece) => { const [e, n] = middle(piece); return [WALL[0] + n / 110600, WALL[1] + e / (111320 * cos((WALL[0] * PI) / 180))]; };
function drawWall(piece) {
  const g = shape(), BRICK = "brick #a4583c", OLD = "brick #8b4a35", H = 4.4;
  const run = (points, thick, skip = 0) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, n0] = points[i], [x1, n1] = points[i + 1], l = hypot(x1 - x0, n1 - n0), d = [(x1 - x0) / l, (n1 - n0) / l], from = i ? 0 : skip;
      const at = (t, w, y) => [x0 + d[0] * t - d[1] * w, y, -(n0 + d[1] * t + d[0] * w)];
      const wall = (m, a, b, w0, w1, y0, y1) => g.skin(m, [y0, y1].map((y) => [at(a, w0, y), at(b, w0, y), at(b, w1, y), at(a, w1, y)]), { base: true });
      const h = thick / 2; wall(OLD, from, l, -h, h, -0.8, 0.9); wall(BRICK, from, l, -h + 0.25, h - 0.25, 0.9, H);
      const n = whole((l - from) / 2.1), w = (l - from) / n;
      for (let k = 0; k < n; k++) { const a = from + (k + 0.5) * w; for (const [y0, y1, r] of [[H, H + 0.75, 0.72], [H + 0.75, H + 1.1, 0.55], [H + 1.1, H + 1.3, 0.3]]) wall(BRICK, a - r, a + r, -h + 0.25, -h + 0.95, y0, y1); }
      if (skip && !i) {
        // The gate: two piers under a round arch.
        const W = 5.5, y = 3.6, r = 1.75, c = 2.75, steps = 10;
        wall(OLD, 0, c - r, -h, h, -0.8, 6.4); wall(OLD, c + r, W, -h, h, -0.8, 6.4);
        for (let k = 0; k < steps; k++) { const p = (k * PI) / steps, q = ((k + 1) * PI) / steps; wall(BRICK, c - r * cos(p), c - r * cos(q), -h, h, y + r * sin((p + q) / 2), 6.4); }
        for (let k = 0; k < 5; k++) wall(BRICK, 0.2 + k * 1.1, 0.9 + k * 1.1, -h, h, 6.4, 6.7 + 0.35 * abs(sin(k * 3)));
      }
    }
  };
  const [e, n] = middle(piece); run(piece.line.map(([x, y]) => [x - e, y - n]), piece.thick, piece.skip);
  return g;
}

/** Eight sides, each `r` meters from the middle. */
const eight = (r, y) => { const a = r / cos(PI / 8); return Array.from({ length: 8 }, (_, i) => [a * cos(PI / 8 + (i * PI) / 4), y, -a * sin(PI / 8 + (i * PI) / 4)]); };
/** The shrine: a white tower in three floors under a ringed spire, on a terrace with eight sides. */
function drawShrine() {
  const g = shape(), M = "ashlar #e6e3dc", P = "paint #f1eee7", T = 1.9;
  const deck = (m, list) => g.skin(m, list.map(([y, r]) => eight(r, y)), { base: true });
  deck(P, [[-1, 16.4], [0.5, 16.4], [0.5, 16], [1.5, 16], [1.7, 16.3], [T, 16.3]]);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4, s = shape(), door = i % 2 === 0, half = 6.6, parts = door ? [[-half, -2.6], [2.6, half]] : [[-half, half]];
    for (const [x0, x1] of parts) {
      block(s, P, x0, x1, T + 0.8, T + 1.02, 15.75, 16.15); block(s, P, x0, x1, T, T + 0.15, 15.75, 16.15);
      const n = whole((x1 - x0) / 0.55); for (let k = 0; k <= n; k++) block(s, P, x0 + ((x1 - x0) * k) / n - 0.1, x0 + ((x1 - x0) * k) / n + 0.1, T, T + 0.85, 15.85, 16.05);
    }
    if (door) {
      for (let k = 0; k < 9; k++) block(s, "stone #c9c5bc", -2.4, 2.4, -0.5, T - (k * T) / 9, 16, 16.4 + k * 0.42);
      for (const x of [-2.75, 2.75]) { block(s, P, x - 0.35, x + 0.35, -0.5, 1.1, 16, 20.2); s.bar(P, [x, 2.4, 16], [x, 1, 19.4], 0.6, 0.7); turned(s, P, [[0.9, 0.5], [1.6, 0.55], [2.4, 0.35], [2.8, 0.05]], 8, x, 19.8); }
    }
    s.turn((a * 180) / PI); for (const [m, p] of s.sets) { if (!g.sets.has(m)) g.sets.set(m, []); const to = g.sets.get(m); for (const v of p) to.push(v); }
  }
  const at = (list) => list.map(([y, r]) => [y + T, r]);
  tiers(g, P, at([[0, 7.7], [0.4, 7.7], [0.5, 7.4], [0.9, 7.4]]));
  tiers(g, M, at([[0.9, 6.7], [5.2, 6.7]]));
  tiers(g, P, at([[4.7, 6.8], [4.9, 7], [5.2, 7.1], [5.4, 7.7], [5.7, 7.9], [5.8, 8], [5.95, 7.6], [6.6, 5.9], [6.7, 6.1], [7.1, 6.1], [7.2, 5.4], [7.9, 4]]));
  tiers(g, M, at([[7.6, 3], [10.2, 3]]));
  tiers(g, P, at([[10, 3.1], [10.3, 3.5], [10.6, 3.9], [10.8, 3.95], [10.9, 3.6], [11.4, 2.8], [11.5, 2.9], [11.8, 2.9], [11.9, 2.2]]));
  turned(g, M, at([[11.8, 1.55], [13.9, 1.55]]), 8);
  turned(g, P, at([[13.8, 1.65], [14.1, 2.05], [14.35, 2.1], [14.5, 1.7], [15, 1.35]]), 16);
  const rings = []; for (let i = 0; i < 7; i++) { const y = 15 + i * 0.48, r = 1.3 - i * 0.14; rings.push([y, r * 0.8], [y + 0.15, r], [y + 0.36, r], [y + 0.46, r * 0.75]); }
  turned(g, P, at(rings), 20);
  turned(g, GOLD, at([[18.3, 0.36], [18.5, 0.5], [18.8, 0.24], [19.2, 0.3], [19.5, 0.14], [20.6, 0.01]]), 12);
  sides(g, (s) => {
    // A projecting door under a wavy gable, with a gilded emblem.
    block(s, M, -3.1, 3.1, T, T + 5.1, 6, 7.6); block(s, P, -3.3, 3.3, T + 5, T + 5.5, 6, 8.1);
    block(s, P, -1.75, 1.75, T, T + 4.1, 7.5, 7.8); block(s, SHADE, -1.3, 1.3, T, T + 3.7, 7.6, 7.86);
    const G = [[-4.1, 5.4], [4.1, 5.4], [3.5, 6.2], [2.4, 6.6], [1.5, 7.5], [0.7, 7.9], [0, 8.6], [-0.7, 7.9], [-1.5, 7.5], [-2.4, 6.6], [-3.5, 6.2]].map(([x, y]) => [x, y + T]);
    plate(s, P, G, 8.3, 2.6); plate(s, M, G.map(([x, y]) => [x * 0.72, T + 5.55 + (y - T - 5.4) * 0.7]), 8.36, 0.06);
    plate(s, GOLD, Array.from({ length: 10 }, (_, i) => [0.62 * cos((i * PI) / 5), T + 6.6 + 0.62 * sin((i * PI) / 5)]), 8.46, 0.1);
    // Ribs of the roof, small gilded niches and pointed corners.
    for (const x of [-7, -6.2, -5.4, -4.6, 4.6, 5.4, 6.2, 7]) s.bar(P, [x, T + 6.02, 7.7], [x * 0.78, T + 6.75, 5.9], 0.3, 0.3);
    for (const x of [-5.9, -4.9, -3.9, 3.9, 4.9, 5.9]) plate(s, GOLD, [[x - 0.2, T + 4.3], [x + 0.2, T + 4.3], [x + 0.2, T + 4.7], [x, T + 4.98], [x - 0.2, T + 4.7]], x * x > 11 ? 6.78 : 7.65, 0.06);
    block(s, P, -1.2, 1.2, T + 7.6, T + 10, 2.9, 3.2); block(s, RED, -0.8, 0.8, T + 7.8, T + 9.7, 3, 3.26);
    plate(s, P, [[-1.7, T + 10.5], [1.7, T + 10.5], [0.8, T + 11.4], [0, T + 12.2], [-0.8, T + 11.4]], 4, 0.6);
    block(s, SHADE, -0.4, 0.4, T + 12, T + 13.5, 1.4, 1.6);
    for (const [r, y, h] of [[7.6, 5.9, 1.1], [3.7, 10.85, 0.9], [2.7, 11.8, 0.7]]) turned(s, P, [[T + y, 0.32], [T + y + h * 0.5, 0.22], [T + y + h, 0.02]], 6, r, r);
  });
  return g;
}

/** An unfinished-looking brick stupa, dark with age, whose spire lost its tip. */
function drawYak() {
  const g = shape(), B = "brick #6b5a4e", L = "brick #7d6656";
  const foot = [[-0.8, 9.5], [0.7, 9.5], [0.7, 8.9], [1.5, 8.9]]; let r = 8.6, y = 1.5;
  for (let i = 0; i < 8; i++) { foot.push([y, r - 0.25], [y + 0.25, r], [y + 0.65, r], [y + 0.85, r - 0.3]); y += 0.95; r -= 0.36; }
  turned(g, B, foot, 40);
  turned(g, L, [[y - 0.1, 5.9], [y + 0.5, 5.7], [11, 5.2], [13, 4.7], [15, 4.25], [16.2, 3.8], [17, 3.1], [17.3, 2.2]], 40);
  tiers(g, B, [[16.8, 2.35], [17.6, 2.35], [17.8, 2.1], [19, 2.1], [19.2, 2.5], [19.8, 2.5]]);
  turned(g, L, [[19.8, 1.5], [20.6, 1.5]], 20);
  const rings = []; for (let i = 0; i < 12; i++) { const h = 20.6 + i * 0.6, q = 1.95 - i * 0.085; rings.push([h, q - 0.16], [h + 0.15, q], [h + 0.42, q]); }
  turned(g, B, [...rings, [27.8, 0.85], [28, 0.5]], 20);
  return g;
}

const DRAWN = "Drawn in code by site/scripts/art/nakhon-si-thammarat.mjs.", OSM = "https://www.openstreetmap.org/way/", PHOTOS = "openly licensed photos on Wikimedia Commons";
/** `turn` is clockwise, in degrees. */
const ALL = {
  wat: { draw: drawWat, turn: -7.5, o: { id: "phra-borommathat-chedi", name: "Wat Phra Mahathat", building: "w774945305", at: [8.41099, 99.96619], replaces: ["w766207685", "w766207688", "w766207689", "w766207691", "w774945306", "w774945307", "w774945308"], source: `${OSM}774945305`, notes: `${DRAWN} Its height of 55.99 m, the height of each part, the 21.98 m bell, the 29.2 m base and the 52 rings are from pages 61 and 62 of https://yri.mbu.ac.th/wp-content/uploads/2023/01/A7.pdf. The cloister, halls and larger stupas follow the map, with heights estimated from photos on Wikimedia Commons. The gray plaster follows a photo from March 2026. That source counts 188 small stupas in the court in 1884: fewer are drawn, each placed by guess.` } },
  porch: { draw: drawPorch, turn: -7.5, o: { id: "wat-phra-mahathat-porch", name: "Wat Phra Mahathat, front porch", building: "w766207690", at: [8.41099, 99.96619], source: `${OSM}766207690`, notes: `${DRAWN} It follows the part of way 766207690 in front of the cloister. The rest of that outline is in the model of the temple. The height of about 7 m is estimated from ${PHOTOS}.` } },
  ...Object.fromEntries(PIECES.map((piece, i) => [`wall${i || ""}`, { draw: () => drawWall(piece), turn: 0, o: { id: `old-city-wall${i ? `-${i + 1}` : ""}`, name: `Old City Wall${i ? `, piece ${i + 1}` : ""}`, building: `w${piece.way}`, at: spot(piece), source: `${OSM}${piece.way}`, notes: `${DRAWN} It follows way ${piece.way} on OpenStreetMap. No published height was found. The height of about 5.7 m${i ? "" : ", or 7 m at the gate, the place of the gate"} and the battlements are estimated from ${PHOTOS}.` } }])),
  shrine: { draw: drawShrine, turn: 40, o: { id: "nakhon-si-thammarat-city-pillar-shrine", name: "City Pillar Shrine", building: "w766420736", at: [8.430452, 99.962218], source: `${OSM}766420736`, notes: `${DRAWN} The terrace and its four stairs follow the outline on the map. No published height was found. The height of about 22 m, the shape and the colors are estimated from ${PHOTOS}. All four sides are drawn like the front, and the four small shrines around it are left out.` } },
  yak: { draw: drawYak, turn: 0, o: { id: "chedi-yak", name: "Chedi Yak", building: "w1575712748", at: [8.435849, 99.963287], source: `${OSM}1575712748`, notes: `${DRAWN} The width of 19 m is the outline on the map. No published height was found. The height of about 28 m, the moldings and the colors are estimated from it and from https://commons.wikimedia.org/wiki/File:Nakhon_Si_Thammarat_Chedi_Yak.jpg.` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "nakhon-"));
try {
  for (const [name, { draw, turn, o }] of Object.entries(ALL)) {
    if (only && only !== name) continue;
    const g = draw(), file = path(out, `${name}.glb`); writeFileSync(file, glb(g));
    console.log(name, max(...[...g.sets.values()].map((p) => p.length / 9)), "triangles in its largest material,", [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "in all");
    await addLandmark(folder, file, { ...o, by, turn, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
