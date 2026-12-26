// St Martin-in-the-Fields in London, drawn in code: James Gibbs's portico, church and steeple of 1722 to 1726.
// Plan, sides and east end are measured from Gibbs's own plates in "A Book of Architecture" (1728), https://archive.org/details/gri_33125008501807
// The steeple's levels and widths are read from the measured drawing in the Survey of London, volume 20 (1940), plate 16. It gives 192 feet from the church floor to the top.
// The Environment Agency's laser scan of 12 December 2020 (National LIDAR Programme, 1 m) gives the position, the turn and the heights above the sea.
// Gibbs drew urns on the parapet that aren't there today, so they are left out. The royal arms, capitals and railings are simplified.
// Run with: node site/scripts/art/st-martin-in-the-fields.mjs places/gb/london
// Or save it as a file: node site/scripts/art/st-martin-in-the-fields.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, grow, lift, masonry, sides } from "./masonry.mjs";
import { mix } from "./tools.mjs";

const { PI, cos, sin, hypot, abs, max, min, sqrt, round } = Math;
/** Where the west wall crosses the church's middle line. Plans are [east, north] in meters from here along the church, which is turned `TURN` degrees counterclockwise from true north. Heights are meters above the sea, and `ZERO` is the ground here. */
const AT = [51.508831, -0.12693], TURN = 0.46, ZERO = 14.2, FOOT = 11.6;

// The far-away version keeps 18 colors, so the whole church uses no more than that.
const WALL = "ashlar #cbc5b6", STONE = "stone #d9d3c5", TRIM = "stone #d0cabc", PLINTH = "ashlar #bdb7a9", STEP = "stone #b9b4a8", CARVED = "stone #e0dbcf", ROOF = "lead #8d9398", GLASS = "glass #39434b", LEADS = "metal #6d7274", LOUVRE = "slate #55585a", DARK = "metal #24282b", WOOD = "paint #3a2d24", IRON = "metal #1f2224", BLUE = "paint #1f4f8f", GOLD = "gold #d2a544", INK = "stone #8f897c";

// ---------- Levels and lines ----------
/** Top of the plinth and floor of the church, foot and top of the capitals, then the tops of architrave, frieze, cornice and balustrade, and the ridge. */
const FLOOR = 15.75, CAP = 24.5, ORDER = 25.65, ARCH = 26.27, FRIEZE = 26.95, CORNICE = 27.5, RAIL = 29.2, RIDGE = 32;
/** Half the width over the pilasters, the length, and how far pilasters stand out. */
const H = 12.05, L = 41.5, OUT = 0.28;
/** The portico: its front columns, the pair behind them, and how far apart they stand. */
const FRONT = -6.8, SECOND = -3.15, ACROSS = [-9, -5.4, -1.8, 1.8, 5.4, 9], HALF = 9.42, EAST = 9.5;
/** Along the sides, from the west: the deep bays with columns, the pilasters and the windows between. */
const DEEP = 1.33, BAYS = [[1.2, 7.86], [33.4, 40.1]], PILASTERS = [0.5, 8.4, 13.4, 18.28, 23.15, 28.02, 32.9, L - 0.5], WINDOWS = [10.95, 15.84, 20.71, 25.58, 30.46], PAIRS = [[2.43, 6.63], [34.6, 38.86]];

const LETTERS = { A: [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.4, 4, 1.6, 2.6, 0, 0, 0]], E: [[3.4, 6, 0, 6, 0, 0, 3.4, 0], [0, 3, 2.7, 3]], F: [[3.4, 6, 0, 6, 0, 0], [0, 3, 2.7, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[0, 0, 0, 6]], M: [[0, 0, 0.4, 6, 2.2, 1, 4, 6, 4.4, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 0, 1.4, 0, 4.6, 1, 6, 3, 6, 4, 4.6, 4, 1.4, 3, 0, 1, 0]], P: [[0, 0, 0, 6, 2.6, 6, 3.4, 5.2, 3.4, 3.6, 2.6, 2.8, 0, 2.8]], R: [[0, 0, 0, 6, 2.6, 6, 3.4, 5.2, 3.4, 3.8, 2.6, 3, 0, 3], [1.8, 3, 3.8, 0]], S: [[3.4, 5.2, 2.6, 6, 0.8, 6, 0, 5.2, 0, 4, 3.4, 2.2, 3.4, 0.8, 2.6, 0, 0.8, 0, 0, 0.8]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], V: [[0, 6, 2, 0, 4, 6]], X: [[0, 0, 4, 6], [0, 6, 4, 0]], "·": [[0, 2.7, 0, 3.4]], " ": [] };

export function church() {
  const k = masonry(), { s } = k, P = (e, n, y) => [e, y, -n];
  /** A straight wall from one corner to another, with the outside on its right. Its middle is u = 0. */
  const side = (a, b) => sides([a, b, [(a[0] + b[0]) / 2 - (b[1] - a[1]), (a[1] + b[1]) / 2 + (b[0] - a[0])]])[0];
  /** A block with a back, so it can be seen from behind. */
  const solid = (m, f, u0, u1, y0, y1, d0, d1) => { k.block(m, f, u0, u1, y0, y1, d0, d1); s.quad(m, f.at(u1, y0, d0), f.at(u0, y0, d0), f.at(u0, y1, d0), f.at(u1, y1, d0)); };
  /** A block turned around its middle. `a` is the way its depth points. */
  const turned = (m, [e, n], a, wide, deep, y0, y1) => { const c = cos(a), d = sin(a); s.skin(m, [y0, y1].map((y) => [[-1, 1], [-1, -1], [1, -1], [1, 1]].map(([i, j]) => P(e + (i * deep * c - j * wide * d) / 2, n + (i * deep * d + j * wide * c) / 2, y))), { base: true }); };
  const prism = (m, plan, y0, y1) => { s.skin(m, [y0, y1].map((y) => lift(plan, y)), { cap: false }); k.lid(m, plan, y1); };
  /** A round or oval lump on a side, for carving. */
  const lump = (m, f, u, y, d, ru, ry, rd, tilt = 0, n = 10) => {
    const at = (i, j) => { const a = (i / n) * 2 * PI, b = (j / 4) * (PI / 2), x = ru * cos(a) * cos(b), z = ry * sin(a) * cos(b); return f.at(u + x * cos(tilt) - z * sin(tilt), y + x * sin(tilt) + z * cos(tilt), d + rd * sin(b)); };
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { if (j === 3) s.tri(m, at(i, j), at(i + 1, j), at(i, 4)); else s.quad(m, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
  };
  /** A flat disc on a side. */
  const disc = (m, f, u, y, r, d, n = 32, ry = r) => { for (let i = 0; i < n; i++) { const p = (j) => { const a = (j / n) * 2 * PI; return f.at(u + r * cos(a), y + ry * sin(a), d); }; s.tri(m, f.at(u, y, d), p(i), p(i + 1)); } };

  // ---------- Openings with Gibbs's own surround: blocks that stick out, and a keystone ----------
  /** `top` is how high the curved part rises: half the width for a round arch, less for a flat one. */
  const surround = (f, u, w, y0, y1, d, { top = w / 2, band = 0.3, block = 0.5, tooth = 0.36, sill = true, m = STONE } = {}) => {
    const spring = y1 - top, n = max(1, round((spring - y0) / (tooth * 2))), h = (spring - y0) / n, R = (w * w / 4 + top * top) / (2 * top), cy = y1 - R, a0 = Math.asin(min(1, w / 2 / R));
    for (const j of [-1, 1]) {
      const q = (a, b) => (j < 0 ? [u - w / 2 - b, u - w / 2 - a] : [u + w / 2 + a, u + w / 2 + b]);
      k.block(m, f, ...q(0, band), y0, spring, d, d + 0.07);
      for (let i = 0; i < n; i++) k.block(m, f, ...q(-0.02, block), y0 + (i + 0.25) * h, y0 + (i + 0.78) * h, d, d + 0.17);
    }
    // Wedges around the arch: a flat band, and every other stone standing out.
    const wedge = (a, b, r0, r1, e) => { const p = (r, t) => [u + r * sin(t), cy + r * cos(t)]; k.slab(m, f, [p(r0, a), p(r1, a), p(r1, b), p(r0, b)], d, d + e); }, many = top > w * 0.4 ? 9 : 5, t = (2 * a0) / many;
    for (let i = 0; i < many; i++) { const a = -a0 + i * t; wedge(a, a + t, R, R + band, 0.07); if (i % 2 === 0) { const key = i === (many - 1) / 2; wedge(a + t * 0.1, a + t * 0.9, R - 0.02, R + (key ? block + 0.12 : block), key ? 0.26 : 0.17); } }
    if (sill) { k.block(m, f, u - w / 2 - block - 0.05, u + w / 2 + block + 0.05, y0 - 0.2, y0, d, d + 0.24); for (const j of [-1, 1]) k.block(m, f, u + j * (w / 2 + 0.22) - 0.17, u + j * (w / 2 + 0.22) + 0.17, y0 - 0.5, y0 - 0.2, d, d + 0.17); }
  };
  /** Wall over a low arch, down to the opening. */
  const over = (m, f, u, w, y1, top, d, deep) => {
    const R = (w * w / 4 + top * top) / (2 * top), at = (x) => y1 - R + sqrt(max(0, R * R - x * x)), n = 8;
    for (let i = 0; i < n; i++) { const a = -w / 2 + (i * w) / n, b = a + w / n; s.quad(m, f.at(u + a, at(a), d), f.at(u + b, at(b), d), f.at(u + b, y1, d), f.at(u + a, y1, d)); s.quad(m, f.at(u + a, at(a), d - deep), f.at(u + b, at(b), d - deep), f.at(u + b, at(b), d), f.at(u + a, at(a), d)); }
  };
  /** Clear glass in small oblong panes. */
  const panes = (f, cols, rows) => (h, e) => {
    const r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, foot = h.arch ? h.y1 - r : h.y1; k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e);
    for (let i = 1; i < cols; i++) { const u = mix(h.u0, h.u1, i / cols); k.pane(LEADS, f, u - 0.025, u + 0.025, h.y0, h.arch ? foot + sqrt(max(0, r * r - (u - c) ** 2)) : h.y1, e + 0.03); }
    for (let i = 1; i < rows; i++) { const y = mix(h.y0, h.y1, i / rows); k.pane(LEADS, f, h.u0, h.u1, y - 0.025, y + 0.025, e + 0.03); }
  };
  const slats = (f, pitch) => (h, e) => { k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e); for (let y = h.y0 + 0.05; y < h.y1 - 0.1; y += pitch) s.quad(LOUVRE, f.at(h.u0, y, e + 0.28), f.at(h.u1, y, e + 0.28), f.at(h.u1, y + pitch * 0.72, e + 0.04), f.at(h.u0, y + pitch * 0.72, e + 0.04)); };
  const high = (f, u, d, fill = panes(f, 4, 9)) => { surround(f, u, 1.72, 21.45, 25, d); return { u0: u - 0.86, u1: u + 0.86, y0: 21.45, y1: 25, deep: 0.4, arch: true, side: TRIM, fill }; };
  const low = (f, u, d) => { surround(f, u, 1.72, 17.65, 19.45, d, { top: 0.28 }); over(WALL, f, u, 1.72, 19.45, 0.28, d, 0.4); return { u0: u - 0.86, u1: u + 0.86, y0: 17.65, y1: 19.45, deep: 0.4, side: TRIM, fill: panes(f, 4, 5) }; };
  /** A door under a small pediment. */
  const door = (f, u, d, w = 1.4, y1 = 18.65) => {
    surround(f, u, w, FLOOR, y1, d, { top: 0.02, sill: false, tooth: 0.3 }); const a = w / 2 + 0.75, z = y1 + 0.55; k.block(STONE, f, u - a, u + a, z, z + 0.2, d, d + 0.38); k.slab(STONE, f, [[u - a, z + 0.2], [u + a, z + 0.2], [u, z + 0.78]], d, d + 0.2);
    for (const j of [-1, 1]) k.slab(STONE, f, j < 0 ? [[u - a - 0.05, z + 0.2], [u - a + 0.35, z + 0.2], [u, z + 0.72], [u, z + 0.92]] : [[u + a - 0.35, z + 0.2], [u + a + 0.05, z + 0.2], [u, z + 0.92], [u, z + 0.72]], d, d + 0.42);
    return { u0: u - w / 2, u1: u + w / 2, y0: FLOOR, y1, deep: 0.45, side: TRIM, fill: (h, e) => { k.pane(WOOD, f, h.u0, h.u1, h.y0, h.y1, e); for (const x of [-1, 1]) for (const [a0, a1] of [[0.25, 0.95], [1.1, 1.8], [1.95, 2.65]]) k.block(WOOD, f, u + x * w * 0.25 - w * 0.17, u + x * w * 0.25 + w * 0.17, h.y0 + a0, h.y0 + a1, e, e + 0.05); } };
  };

  // ---------- The Corinthian order ----------
  /** One leaf that curls outward at its tip. `a` is where it points. */
  const leaf = (m, [e, n], a, r, wide, y0, high, curl) => {
    const c = cos(a), d = sin(a), at = (o, v, y) => P(e + o * c - v * d, n + o * d + v * c, y), rows = [[r, wide, 0], [r + 0.04, wide, 0.55], [r + curl * 0.6, wide * 0.8, 0.88], [r + curl, wide * 0.45, 1], [r + curl * 1.05, wide * 0.3, 0.86]];
    for (let i = 0; i + 1 < rows.length; i++) { const [o, w, y] = rows[i], [q, x, z] = rows[i + 1]; s.quad(m, at(o, -w / 2, y0 + y * high), at(o, w / 2, y0 + y * high), at(q, x / 2, y0 + z * high), at(q, -x / 2, y0 + z * high)); s.quad(m, at(o - 0.05, w / 2, y0 + y * high), at(o - 0.05, -w / 2, y0 + y * high), at(q - 0.05, -x / 2, y0 + z * high), at(q - 0.05, x / 2, y0 + z * high)); }
  };
  const column = (e, n, y0 = FLOOR, r = 0.5) => {
    k.square(STONE, e, n, [[r * 1.4, y0], [r * 1.4, y0 + 0.17]]); k.turned(STONE, e, n, [[r * 1.36, y0 + 0.17], [r * 1.36, y0 + 0.28], [r * 1.14, y0 + 0.33], [r * 1.14, y0 + 0.38], [r * 1.22, y0 + 0.41], [r * 1.22, y0 + 0.47], [r * 1.03, y0 + 0.52], [r, y0 + 0.62], [r, y0 + 3], [r * 0.95, y0 + 5.6], [r * 0.86, CAP - 0.12], [r * 0.95, CAP - 0.1], [r * 0.95, CAP], [r * 0.84, CAP + 0.02], [r * 0.86, CAP + 0.55], [r * 1.12, ORDER - 0.17]], 32);
    for (let i = 0; i < 8; i++) { leaf(CARVED, [e, n], (i / 8) * 2 * PI, r * 0.86, 0.34, CAP + 0.02, 0.42, 0.17); leaf(CARVED, [e, n], ((i + 0.5) / 8) * 2 * PI, r * 0.86, 0.34, CAP + 0.2, 0.56, 0.2); }
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; leaf(CARVED, [e, n], a, r * 0.95, 0.2, CAP + 0.5, 0.5, 0.36); turned(CARVED, [e + cos(a) * r * 1.6, n + sin(a) * r * 1.6], a, 0.12, 0.2, CAP + 0.72, ORDER - 0.15); turned(CARVED, [e + cos(a + PI / 4) * r * 1.22, n + sin(a + PI / 4) * r * 1.22], a + PI / 4, 0.18, 0.14, ORDER - 0.2, ORDER); }
    k.square(STONE, e, n, [[r * 1.32, ORDER - 0.15], [r * 1.42, ORDER - 0.04], [r * 1.42, ORDER]]);
  };
  /** A flat column on a wall. */
  const pilaster = (f, u, d0, d1, w = 1) => {
    const a = w / 2, y = FLOOR; k.block(STONE, f, u - a * 1.28, u + a * 1.28, y, y + 0.17, d0, d1 + 0.16); k.block(STONE, f, u - a * 1.22, u + a * 1.22, y + 0.17, y + 0.3, d0, d1 + 0.13); k.block(STONE, f, u - a * 1.08, u + a * 1.08, y + 0.3, y + 0.5, d0, d1 + 0.05);
    k.block(STONE, f, u - a, u + a, y + 0.5, CAP - 0.1, d0, d1); k.block(STONE, f, u - a * 1.06, u + a * 1.06, CAP - 0.1, CAP, d0, d1 + 0.04); k.block(STONE, f, u - a * 0.95, u + a * 0.95, CAP, ORDER - 0.14, d0, d1 - 0.02); k.block(STONE, f, u - a * 1.32, u + a * 1.32, ORDER - 0.14, ORDER, d0, d1 + 0.14);
    const o = f.at(u, 0, d1 - 0.03), out = f.at(u, 0, d1 + 0.97), way = Math.atan2(-(out[2] - o[2]), out[0] - o[0]), spot = (v) => { const p = f.at(u + v, 0, d1 - 0.03); return [p[0], -p[2]]; };
    for (const v of [-0.33, 0, 0.33]) leaf(CARVED, spot(v * w), way, 0, 0.3 * w, CAP + 0.02, 0.42, 0.16); for (const v of [-0.17, 0.17]) leaf(CARVED, spot(v * w), way, 0, 0.3 * w, CAP + 0.2, 0.56, 0.19); for (const j of [-1, 1]) k.block(CARVED, f, u + j * a * 1.02 - 0.11, u + j * a * 1.02 + 0.11, CAP + 0.7, ORDER - 0.14, d1 - 0.05, d1 + 0.13);
  };
  const band = (f, u0, u1, d) => k.block(TRIM, f, u0, u1, 20.2, 20.58, d, d + 0.07);

  // ---------- The long sides ----------
  for (const south of [true, false]) {
    const f = south ? side([0, -H], [L, -H]) : side([L, H], [0, H]), u = (x) => (south ? x - L / 2 : L / 2 - x), span = (a, b) => [min(u(a), u(b)), max(u(a), u(b))];
    // The wall between the two deep bays, with five windows over five.
    k.wall(WALL, f, ...span(BAYS[0][1], BAYS[1][0]), FLOOR, ORDER, -OUT, WINDOWS.flatMap((x) => [high(f, u(x), -OUT), low(f, u(x), -OUT)]));
    for (let i = 0; i < WINDOWS.length; i++) band(f, ...span(PILASTERS[i + 1] + 0.5, PILASTERS[i + 2] - 0.5), -OUT);
    for (const [a, b] of [[0, BAYS[0][0]], [BAYS[1][1], L]]) k.pane(WALL, f, ...span(a, b), FLOOR, ORDER, -OUT);
    for (const x of PILASTERS) pilaster(f, u(x), -OUT, 0);
    // Two deep bays with a door behind a pair of columns.
    BAYS.forEach(([a, b], i) => {
      const [u0, u1] = span(a, b), mid = u((PAIRS[i][0] + PAIRS[i][1]) / 2), d = -DEEP;
      k.wall(WALL, f, u0, u1, FLOOR, ORDER, d, [high(f, mid, d), door(f, mid, d)]); band(f, u0, u1, d);
      s.quad(WALL, f.at(u0, FLOOR, 0), f.at(u0, FLOOR, d), f.at(u0, ORDER, d), f.at(u0, ORDER, 0)); s.quad(WALL, f.at(u1, FLOOR, d), f.at(u1, FLOOR, 0), f.at(u1, ORDER, 0), f.at(u1, ORDER, d));
      s.quad(STEP, f.at(u0, FLOOR, 0.1), f.at(u1, FLOOR, 0.1), f.at(u1, FLOOR, d), f.at(u0, FLOOR, d)); s.quad(TRIM, f.at(u0, ORDER, d), f.at(u1, ORDER, d), f.at(u1, ORDER, 0), f.at(u0, ORDER, 0));
      for (const x of PAIRS[i]) { const [e, , z] = f.at(u(x), 0, -0.52); column(e, -z); pilaster(f, u(x), d, d + 0.16, 0.9); }
      // Rounded steps down to the street.
      for (let j = 0; j < 9; j++) { const w = 1.25 + j * 0.17, o = 0.45 + j * 0.17, y = FLOOR - 0.17 - j * 0.17, r = 0.5, plan = [[mid - w, 0], [mid + w, 0], [mid + w, o - r], [mid + w - r * 0.3, o - r * 0.3], [mid + w - r, o], [mid - w + r, o], [mid - w + r * 0.3, o - r * 0.3], [mid - w, o - r]].map(([p, q]) => { const [e, , z] = f.at(p, 0, q + 0.1); return [e, -z]; }).reverse(); prism(STEP, plan, j === 8 ? FOOT : y - 0.17, y + 0.17); }
    });
  }

  // ---------- The east end ----------
  {
    const f = side([L, -H], [L, H]), g = side([L + OUT, -EAST], [L + OUT, EAST]);
    for (const j of [-1, 1]) { k.pane(WALL, f, ...(j < 0 ? [-H, -EAST] : [EAST, H]), FLOOR, ORDER, -OUT); pilaster(f, j * (H - 0.5), -OUT, 0); s.quad(WALL, ...(j < 0 ? [g.at(-EAST, FLOOR, -0.6), g.at(-EAST, FLOOR, -OUT), g.at(-EAST, ORDER, -OUT), g.at(-EAST, ORDER, -0.6)] : [g.at(EAST, FLOOR, -OUT), g.at(EAST, FLOOR, -0.6), g.at(EAST, ORDER, -0.6), g.at(EAST, ORDER, -OUT)])); k.block(TRIM, f, j * 10.3 - 0.33, j * 10.3 + 0.33, 21, 24.4, -OUT, -OUT + 0.06); k.block(TRIM, f, j * 10.3 - 0.33, j * 10.3 + 0.33, 16.7, 19.9, -OUT, -OUT + 0.06); band(f, ...(j < 0 ? [-H + 1, -EAST] : [EAST, H - 1]), -OUT); }
    // The great window in three parts, with an arch over the middle one.
    const d = -OUT, R = 1.2, SILL = 19, SPRING = 23.4, ring = { u0: -R, u1: R, y0: SILL, y1: SPRING + R, deep: 0.45, arch: true, side: TRIM, fill: panes(g, 6, 14) };
    const lights = [-1, 1].map((j) => ({ u0: j * 2.25 - 0.62, u1: j * 2.25 + 0.62, y0: SILL, y1: 22.6, deep: 0.45, side: TRIM, fill: panes(g, 3, 9) }));
    k.wall(WALL, g, -EAST, EAST, FLOOR, ORDER, d, [ring, ...lights, ...[-6.55, 6.55].flatMap((u) => [high(g, u, d), low(g, u, d)])]);
    for (const j of [-1, 1]) {
      pilaster(g, j * 9, d, 0); pilaster(g, j * 4.2, d, 0); band(g, ...(j < 0 ? [-8.5, -4.7] : [4.7, 8.5]), d);
      for (const u of [1.42, 3.08]) { const [e, , z] = g.at(j * u, 0, d + 0.2); k.square(STONE, e, -z, [[0.24, SILL], [0.24, SILL + 0.12]]); k.turned(STONE, e, -z, [[0.23, SILL + 0.12], [0.17, SILL + 0.28], [0.17, 21], [0.145, 22.3], [0.2, 22.4]], 12); k.square(STONE, e, -z, [[0.23, 22.4], [0.23, 22.6]]); }
      k.block(STONE, g, j * 2.25 - 1.12, j * 2.25 + 1.12, 22.6, 23.15, d, d + 0.38); k.block(STONE, g, j * 2.25 - 1.27, j * 2.25 + 1.27, 23.15, 23.4, d, d + 0.55);
    }
    k.hoop(STONE, g, [0, SPRING], [[R + 0.45, d], [R + 0.45, d + 0.2], [R + 0.3, d + 0.26], [R + 0.05, d + 0.14], [R - 0.02, d]], 20, 0, 0.5); k.slab(STONE, g, [[-0.2, SPRING + R - 0.05], [0.2, SPRING + R - 0.05], [0.36, 25.45], [-0.36, 25.45]], d, d + 0.4);
    k.block(TRIM, g, -3.45, 3.45, 17.65, SILL - 0.2, d, d + 0.2); k.block(STONE, g, -3.6, 3.6, SILL - 0.2, SILL, d, d + 0.42); k.block(STONE, g, -3.6, 3.6, 17.45, 17.65, d, d + 0.34); for (const [u, w] of [[0, 0.95], [-2.25, 0.42], [2.25, 0.42]]) k.block(STONE, g, u - w, u + w, 17.95, 18.5, d + 0.2, d + 0.25);
  }

  // ---------- The west wall behind the portico ----------
  {
    const f = side([0, H], [0, -H]), d = -OUT, w = 2.05, y1 = 19.75, holes = [];
    for (const u of [-7.2, 7.2]) { holes.push(door(f, u, d)); holes.push(high(f, u, d, slats(f, 0.24))); }
    surround(f, 0, w, FLOOR, y1, d, { sill: false }); holes.push(high(f, 0, d, slats(f, 0.24)), { u0: -w / 2, u1: w / 2, y0: FLOOR, y1, deep: 0.5, arch: true, side: TRIM, fill: (h, e) => { k.pane(WOOD, f, h.u0, h.u1, h.y0, 18.6, e); k.pane(GLASS, f, h.u0, h.u1, 18.6, h.y1, e); k.block(STONE, f, h.u0, h.u1, 18.5, 18.72, e, e + 0.2); for (const a of [-0.6, 0, 0.6]) k.slab(LEADS, f, [[-0.03, 18.72], [0.03, 18.72], [0.03 + sin(a), 18.72 + cos(a)], [-0.03 + sin(a), 18.72 + cos(a)]], e, e + 0.04); for (const x of [-1, 1]) for (const [a0, a1] of [[0.25, 0.95], [1.1, 1.8], [1.95, 2.6]]) k.block(WOOD, f, x * w * 0.25 - w * 0.17, x * w * 0.25 + w * 0.17, h.y0 + a0, h.y0 + a1, e, e + 0.05); } });
    k.wall(WALL, f, -H, H, FLOOR, ORDER, d, holes); for (const u of [...ACROSS, -(H - 0.5), H - 0.5]) pilaster(f, u, d, 0);
    for (const [a, b] of [[-8.5, -5.9], [-4.9, -2.3], [2.3, 4.9], [5.9, 8.5], [-1.3, 1.3]]) band(f, a, b, d);
    for (const u of [-3.6, 3.6]) k.block(TRIM, f, u - 0.75, u + 0.75, 21.4, 24.4, d, d + 0.06), k.block(TRIM, f, u - 0.75, u + 0.75, 16.7, 19.6, d, d + 0.06);
  }

  // ---------- The plinth, the portico's floor and its steps ----------
  const BODY = [[0, -H], [L, -H], [L, -EAST], [L + OUT, -EAST], [L + OUT, EAST], [L, EAST], [L, H], [0, H]];
  s.skin(PLINTH, [FOOT, FLOOR - 0.18].map((y) => lift(grow(BODY, 0.22), y)), { cap: false }); s.skin(STONE, [[0.27, FLOOR - 0.18], [0.27, FLOOR - 0.06], [0.2, FLOOR], [-0.4, FLOOR]].map(([e, y]) => lift(grow(BODY, e), y)), { cap: false });
  for (const south of [true, false]) { const f = south ? side([0, -H], [L, -H]) : side([L, H], [0, H]); for (const x of [WINDOWS[0], WINDOWS[2], WINDOWS[4]]) { const u = south ? x - L / 2 : L / 2 - x; k.pane(DARK, f, u - 0.85, u + 0.85, 14.75, 15.3, 0.235); } }
  { const f = side([L + OUT, -EAST], [L + OUT, EAST]); k.pane(DARK, f, -0.9, 0.9, 14.75, 15.3, 0.235); }
  const EDGE = 0.95; for (let j = 0; j < 9; j++) { const e = EDGE + j * 0.36, y = FLOOR - j * 0.17; prism(STEP, box(FRONT - e, 0, -9 - e, 9 + e), j === 8 ? FOOT : y - 0.19, y); }
  for (const n of ACROSS) column(FRONT, n); for (const n of [-9, 9]) column(SECOND, n);
  // Iron railings between the columns, with gates in the middle.
  {
    const run = (a, b) => { const f = side(a, b), l = f.long / 2 - 0.6, n = round((l * 2) / 0.15); for (const y of [0.18, 1.85]) solid(IRON, f, -l, l, FLOOR + y, FLOOR + y + 0.05, -0.025, 0.025); for (let i = 0; i <= n; i++) { const u = mix(-l, l, i / n); solid(IRON, f, u - 0.014, u + 0.014, FLOOR + 0.05, FLOOR + 2.1, -0.014, 0.014); } };
    for (let i = 0; i < 5; i++) run([FRONT, ACROSS[i + 1]], [FRONT, ACROSS[i]]); for (const n of [-9, 9]) { run([FRONT, n], [SECOND, n]); const f = side([SECOND, n], [0, n]); for (const y of [0.18, 1.85]) solid(IRON, f, -1, 1.5, FLOOR + y, FLOOR + y + 0.05, -0.025, 0.025); for (let i = 0; i <= 16; i++) { const u = -1 + (i * 2.5) / 16; solid(IRON, f, u - 0.014, u + 0.014, FLOOR + 0.05, FLOOR + 2.1, -0.014, 0.014); } }
  }

  // ---------- The beams, cornice and balustrade that run around everything ----------
  const TOP = [[FRONT - 0.42, -HALF], [0, -HALF], [0, -H], [L, -H], [L, -EAST], [L + OUT, -EAST], [L + OUT, EAST], [L, EAST], [L, H], [0, H], [0, HALF], [FRONT - 0.42, HALF]];
  k.ledge(STONE, TOP, [[-0.03, ORDER], [-0.03, ORDER + 0.2], [0.02, ORDER + 0.2], [0.02, ORDER + 0.42], [0.06, ORDER + 0.42], [0.06, ARCH - 0.1], [0.16, ARCH], [0, ARCH], [0, FRIEZE], [0.1, FRIEZE + 0.05], [0.14, FRIEZE + 0.12], [0.34, FRIEZE + 0.12], [0.34, FRIEZE + 0.15], [0.72, FRIEZE + 0.27], [0.72, CORNICE - 0.14], [0.78, CORNICE - 0.12], [0.92, CORNICE - 0.03], [0.92, CORNICE]]);
  k.lid(ROOF, grow(TOP, 0.92), CORNICE); for (const [a, b, w] of [[FRONT - 1.34, FRONT - 0.3, HALF + 0.92], [L + OUT - 0.1, L + OUT + 0.92, EAST + 0.92]]) k.lid(STONE, box(a, b, -w, w), CORNICE + 0.02);
  sides(TOP).forEach((f) => { if (f.long > 1) k.row(STONE, f, -f.long / 2 + 0.1, f.long / 2 - 0.1, 0.6, 0.24, FRIEZE + 0.13, FRIEZE + 0.29, 0.1, 0.64); });
  // Under the portico: beams from column to column and a coffered ceiling.
  {
    const under = (x0, x1, y0, y1, z) => k.lid(STONE, box(x0, x1, y0, y1), z, true), IN = 8.58, X = FRONT + 0.42;
    under(FRONT - 0.42, X, -HALF, HALF, ORDER); for (const j of [-1, 1]) under(X, 0, ...(j < 0 ? [-HALF, -IN] : [IN, HALF]), ORDER);
    const inner = [side([X, IN], [0, IN]), side([0, -IN], [X, -IN]), side([X, -IN], [X, IN])]; for (const f of inner) k.pane(STONE, f, -f.long / 2, f.long / 2, ORDER, ARCH + 0.2, 0);
    k.pane(STONE, side([0, IN], [0, -IN]), -IN, IN, ORDER, ARCH + 0.2, -0.02); under(X, 0, -IN, IN, ARCH + 0.2);
    for (const n of ACROSS.slice(1, -1)) s.box(STONE, (X + 0) / 2, -n, -X, 0.62, ARCH - 0.15, ARCH + 0.2); s.box(STONE, SECOND, 0, 0.62, IN * 2, ARCH - 0.15, ARCH + 0.2);
  }
  /** Pedestals with rows of small turned posts between them. `spots` are the middles of the pedestals along a side. */
  const balusters = (f, spots, d, w = 0.95) => {
    const at = [...spots].sort((a, b) => a - b), end = [at[0] - w / 2, at.at(-1) + w / 2]; solid(STONE, f, ...end, CORNICE, CORNICE + 0.42, d - 0.4, d); solid(STONE, f, end[0], end[1], RAIL - 0.22, RAIL, d - 0.42, d + 0.04);
    for (const u of at) solid(STONE, f, u - w / 2, u + w / 2, CORNICE, RAIL - 0.05, d - 0.44, d + 0.05);
    for (let i = 0; i + 1 < at.length; i++) { const a = at[i] + w / 2, b = at[i + 1] - w / 2, n = round((b - a) / 0.33), y = CORNICE + 0.42, h = RAIL - 0.22 - y; for (let j = 0; j < n; j++) { const [e, , z] = f.at(a + ((j + 0.5) * (b - a)) / n, 0, d - 0.2); k.turned(STONE, e, -z, [[0.09, y], [0.06, y + h * 0.12], [0.115, y + h * 0.36], [0.05, y + h * 0.8], [0.09, y + h]], 6); } }
  };
  for (const south of [true, false]) {
    const f = south ? side([0, -H], [L, -H]) : side([L, H], [0, H]), u = (x) => (south ? x - L / 2 : L / 2 - x), n = south ? -1 : 1; balusters(f, [0.55, 2.43, 6.63, 8.4, 13.4, 18.28, 23.15, 28.02, 32.9, 34.6, 38.86, L - 0.55].map(u), 0);
    const g = south ? side([FRONT, -HALF], [0, -HALF]) : side([0, HALF], [FRONT, HALF]), l = -FRONT / 2, v = (x) => (south ? x + l : -x - l); balusters(g, [-6.3, SECOND, -0.5].map(v), 0);
    // Short returns at the four corners, up to the pediments.
    solid(STONE, side([L, n * 9.9], [L, n * H].map((q) => q)), -(H - 9.9) / 2, (H - 9.9) / 2, CORNICE, RAIL, ...(south ? [0, 0.4] : [-0.4, 0])); solid(STONE, side([0, n * H], [0, n * 9]), -(H - 9) / 2, (H - 9) / 2, CORNICE, RAIL, ...(south ? [0, 0.4] : [-0.4, 0]));
  }

  // ---------- The roof and the two pediments ----------
  const WEST = FRONT - 0.42, END = L + OUT, REACH = 10.34, up = (n) => mix(RIDGE, CORNICE, abs(n) / REACH);
  for (const j of [-1, 1]) { const q = [P(WEST - 0.5, j * REACH, CORNICE), P(END + 0.5, j * REACH, CORNICE), P(END + 0.5, 0, RIDGE - 0.05), P(WEST - 0.5, 0, RIDGE - 0.05)]; s.quad(ROOF, ...(j < 0 ? q : q.reverse())); for (let x = WEST + 1.1; x < END; x += 0.92) if (!(x > 0 && x < 8.3)) { const a = P(x, j * REACH, CORNICE + 0.06), b = P(x, 0, RIDGE + 0.01), w = 0.03; s.quad(ROOF, ...(j < 0 ? [[a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]]] : [[a[0] + w, a[1], a[2]], [a[0] - w, a[1], a[2]], [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]]])); } }
  const pediment = (f) => {
    const n = 0.62; s.tri(WALL, f.at(-REACH + 1, CORNICE - 0.02, -0.12), f.at(REACH - 1, CORNICE - 0.02, -0.12), f.at(0, RIDGE - 0.5, -0.12));
    // The sloping cornice, with small blocks under it. `list` holds [meters out, height below the top].
    const list = [[-0.12, n], [0.12, n], [0.12, n - 0.14], [0.34, n - 0.14], [0.72, n - 0.24], [0.72, 0.13], [0.92, 0.02], [0.92, 0], [-0.55, 0]];
    for (const j of [-1, 1]) for (let i = 0; i + 1 < list.length; i++) { const [d, y] = list[i], [e, z] = list[i + 1], q = [f.at(j * REACH, CORNICE - y, d), f.at(0, RIDGE - y, d), f.at(0, RIDGE - z, e), f.at(j * REACH, CORNICE - z, e)]; s.quad(STONE, ...(j < 0 ? q : q.reverse())); }
    for (const j of [-1, 1]) for (let i = 0; i < 16; i++) { const u = j * (0.35 + i * 0.6), w = 0.12, y = (v) => up(v) - n; if (abs(u) < 9.4) k.slab(STONE, f, [[u - w, y(u - w) + 0.02], [u + w, y(u + w) + 0.02], [u + w, y(u + w) + 0.24], [u - w, y(u - w) + 0.24]], -0.05, 0.64); }
  };
  const west = side([WEST, HALF], [WEST, -HALF]), east = side([END, -HALF], [END, HALF]); pediment(west); pediment(east);
  // Plain pedestals stand on both points.
  for (const x of [WEST + 0.3, END - 0.3]) { k.square(STONE, x, 0, [[0.45, RIDGE - 0.6], [0.45, RIDGE + 1.1]]); k.square(STONE, x, 0, [[0.58, RIDGE + 1.1], [0.58, RIDGE + 1.3]]); }
  // The royal arms: a crowned shield between a lion and a unicorn.
  {
    const f = west, d = -0.12, y = CORNICE + 0.1; lump(CARVED, f, 0, y + 1.55, d, 0.95, 1.15, 0.42, 0, 16); k.hoop(CARVED, f, [0, y + 1.55], [[1.2, d], [1.16, d + 0.34], [0.96, d + 0.34], [0.94, d]], 24); k.block(CARVED, f, -0.035, 0.035, y + 0.8, y + 2.3, d + 0.2, d + 0.45); k.block(CARVED, f, -0.65, 0.65, y + 1.52, y + 1.59, d + 0.2, d + 0.45); for (const [u, v] of [[-0.35, 1.95], [0.35, 1.95], [-0.32, 1.15], [0.32, 1.15]]) lump(CARVED, f, u, y + v, d + 0.3, 0.17, 0.2, 0.14, 0, 7);
    lump(CARVED, f, 0, y + 2.98, d, 0.55, 0.24, 0.42); lump(CARVED, f, 0, y + 3.2, d, 0.42, 0.28, 0.36); lump(CARVED, f, 0, y + 3.5, d, 0.1, 0.12, 0.3, 0, 6);
    // Each lump is [across, up, half width, half height, tilt, how far it stands out]. The lion has a mane, and the unicorn a thin neck and a horn.
    const beast = (j, list) => { for (const [u, v, a, b, t, o] of list) lump(CARVED, f, j * u, y + v, d, a, b, o ?? 0.34, j * t, 9); };
    const body = [[1.75, 1.35, 0.3, 0.72, 0.3], [1.5, 1.85, 0.34, 0.42, 0.2, 0.42], [2.05, 0.75, 0.36, 0.38, 0.3, 0.4], [1.75, 0.38, 0.14, 0.42, -0.5], [2.3, 0.35, 0.13, 0.4, 0.15], [1.55, 0.12, 0.26, 0.1, 0], [2.4, 0.08, 0.28, 0.1, 0], [1.18, 2.0, 0.36, 0.11, -0.45], [1.2, 1.45, 0.36, 0.1, -0.15], [0.9, 2.2, 0.13, 0.11, 0]], tail = [[2.5, 0.95, 0.08, 0.42, -0.5], [2.72, 1.5, 0.08, 0.35, 0.05], [2.62, 1.95, 0.16, 0.2, 0.3]];
    beast(-1, [...body, ...tail, [1.42, 2.42, 0.42, 0.42, 0, 0.36], [1.32, 2.45, 0.27, 0.27, 0, 0.5], [1.12, 2.38, 0.15, 0.12, 0, 0.46]]); beast(1, [...body, ...tail, [1.42, 2.25, 0.2, 0.42, 0.1], [1.25, 2.62, 0.3, 0.15, 0.5, 0.4], [1.42, 2.82, 0.06, 0.13, 0]]);
    s.bar(CARVED, f.at(1.2, y + 2.78, d + 0.3), f.at(0.82, y + 3.4, d + 0.3), -0.07, 0.07);
    k.block(CARVED, f, -2.6, 2.6, y - 0.05, y + 0.14, d, d + 0.3);
  }
  // The round opening in the east pediment, in a carved frame.
  { const f = east, d = -0.12, y = 29.45; k.hoop(CARVED, f, [0, y], [[1.02, d], [0.95, d + 0.22], [0.72, d + 0.22], [0.66, d + 0.02]], 24); disc(LOUVRE, f, 0, y, 0.68, d + 0.02, 20); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; lump(CARVED, f, 1.22 * cos(a), y + 1.22 * sin(a), d, 0.34, 0.22, 0.2, a + PI / 2, 7); } lump(CARVED, f, 0, y + 1.5, d, 0.5, 0.26, 0.3); for (const j of [-1, 1]) lump(CARVED, f, j * 1.6, y - 0.1, d, 0.2, 0.85, 0.16, j * -0.3, 8); }
  // The inscription on the frieze.
  {
    const words = "D·SACRAM ÆDEM·S·MARTINI PAROCHIANI EXTRVI FEC·A·D·MDCCXXVI".replace("Æ", "AE"), wide = (c) => max(0, ...LETTERS[c].flat().filter((_, i) => i % 2 === 0)), q = 0.4 / 6, gap = 1.9, total = [...words].reduce((w, c) => w + (c === " " ? 2 : wide(c)) + gap, -gap) * q, k2 = 16.6 / total; let x = -8.3;
    for (const c of words) { for (const l of LETTERS[c]) for (let i = 0; i + 3 < l.length; i += 2) { const a = [x + l[i] * q * k2, ARCH + 0.14 + l[i + 1] * q], b = [x + l[i + 2] * q * k2, ARCH + 0.14 + l[i + 3] * q], t = hypot(b[0] - a[0], b[1] - a[1]), n = [(-(b[1] - a[1]) / t) * 0.028, ((b[0] - a[0]) / t) * 0.028]; s.quad(INK, west.at(a[0] + n[0], a[1] + n[1], 0.012), west.at(a[0] - n[0], a[1] - n[1], 0.012), west.at(b[0] - n[0], b[1] - n[1], 0.012), west.at(b[0] + n[0], b[1] + n[1], 0.012)); } x += ((c === " " ? 2 : wide(c)) + gap) * q * k2; }
  }

  steeple({ k, s, P, side, solid, turned, prism, lump, disc, surround, slats, panes });
  k.lower(ZERO); k.turn(TURN);
  return k.save();
}

/** The steeple. Its measures are in feet, as on the drawing: heights from the drawing's own zero, and widths from its middle. */
function steeple({ k, s, P, prism, lump, disc, surround, slats, panes }) {
  const F = 0.3048, X = 4.15, D = 32.95, z = (ft) => D + ft * F, at = (plan) => plan.map(([e, n]) => [X + e * F, n * F]), four = (corner) => [0, 1, 2, 3].flatMap((i) => corner.map(([a, b]) => [[a, b], [-b, a], [-a, -b], [b, -a]][i]));
  const square = (r) => at([[-r, -r], [r, -r], [r, r], [-r, r]]), eight = (r, c = [0, 0]) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * PI; return [X + (c[0] + r * cos(a)) * F, (c[1] + r * sin(a)) * F]; }), ledge = (m, plan, steps) => k.ledge(m, plan, steps.map(([o, h]) => [o * F, z(h)]));
  const spot = (r, a) => [X + r * cos(a) * F, r * sin(a) * F], round_ = (m, p, list, n) => k.turned(m, p[0], p[1], list.map(([r, h]) => [r * F, z(h)]), n);
  const block = (m, p, a, wide, deep, y0, y1) => { const c = cos(a), d = sin(a); s.skin(m, [y0, y1].map((y) => [[-1, 1], [-1, -1], [1, -1], [1, 1]].map(([i, j]) => P(p[0] + ((i * deep * c - j * wide * d) / 2) * F, p[1] + ((i * deep * d + j * wide * c) / 2) * F, z(y)))), { base: true }); };

  // The square foot that rises from the roof, with a round window on each side.
  prism(WALL, square(13.4), z(-22), z(-1.5)); ledge(STONE, square(12.6), [[0.8, -1.7], [0.8, -1.1], [0.45, -0.7], [0, -0.35]]);
  for (const f of sides(square(12.6))) {
    const l = f.long / 2, y = z(7.5), r = 3 * F, R = 4.7 * F, n = 32, p = (rad, i) => { const a = (i / n) * 2 * PI; return [rad * cos(a), y + rad * sin(a)]; };
    // A wall with a round hole: rays from the ring to the edge of a square, and plain wall around it.
    k.wall(WALL, f, -l, l, z(-0.35), z(15.2), 0, [{ u0: -R, u1: R, y0: y - R, y1: y + R, deep: 0 }]);
    for (let i = 0; i < n; i++) { const out = (j) => { const a = (j / n) * 2 * PI, m = max(abs(cos(a)), abs(sin(a))); return [(R * cos(a)) / m, y + (R * sin(a)) / m]; }; s.quad(WALL, f.at(...p(R, i), 0), f.at(...out(i), 0), f.at(...out(i + 1), 0), f.at(...p(R, i + 1), 0)); }
    k.hoop(STONE, f, [0, y], [[R, 0], [R, 0.16], [R - 0.12, 0.2], [R - 0.2, 0.1], [R - 0.38, 0.06], [r, -0.05], [r, -0.35]], n); disc(GLASS, f, 0, y, r + 0.02, -0.34, n);
    for (let i = -2; i <= 2; i++) { const u = i * r * 0.36, h = sqrt(r * r - u * u); k.pane(LEADS, f, u - 0.025, u + 0.025, y - h, y + h, -0.3); k.pane(LEADS, f, -h, h, y + u - 0.025, y + u + 0.025, -0.3); }
  }
  ledge(STONE, square(12.6), [[0, 15], [0.35, 15.2], [0.35, 15.6], [0.7, 15.8], [1.4, 16.3], [1.4, 17], [1.6, 17.2], [0, 17.5]]);

  // The bell stage: louvres between pairs of flat columns. The middle stands forward by half a foot.
  const bell = (o = 0) => at(four([[-7.9, -12.9 - o], [7.9, -12.9 - o], [7.9, -12.4 - o], [12.4 + o, -12.4 - o], [12.4 + o, -7.9]].map(([a, b]) => [a, b])));
  prism(STONE, bell(0.1), z(17.3), z(19));
  for (const f of sides(square(11.5))) {
    const w = 6.2 * F, y0 = z(20.1), y1 = z(35.1); surround(f, 0, w, y0, y1, 0, { band: 0.26, block: 0.42, tooth: 0.33, sill: false });
    k.wall(WALL, f, -f.long / 2, f.long / 2, z(19), z(37), 0, [{ u0: -w / 2, u1: w / 2, y0, y1, deep: 0.5, arch: true, side: TRIM, fill: slats(f, 0.32) }]); k.block(STONE, f, -5.3 * F, 5.3 * F, z(19), z(20.1), 0, 0.3);
    for (const j of [-1, 1]) for (const [u, d] of [[11.15, 0.9], [6.6, 1.4]]) { const c = j * u * F, a = 1.25 * F, o = d * F; k.block(STONE, f, c - a * 1.22, c + a * 1.22, z(19), z(19.6), 0, o + 0.12); k.block(STONE, f, c - a * 1.1, c + a * 1.1, z(19.6), z(20.1), 0, o + 0.06); k.block(STONE, f, c - a, c + a, z(20.1), z(36), 0, o); k.block(CARVED, f, c - a * 1.25, c + a * 1.25, z(36.05), z(36.6), 0, o + 0.07); for (const v of [-1, 1]) lump(CARVED, f, c + v * a * 1.05, z(36.15), o, 0.13, 0.15, 0.13, 0, 7); k.block(STONE, f, c - a * 1.18, c + a * 1.18, z(36.6), z(37), 0, o + 0.09); }
  }
  ledge(STONE, bell(), [[0, 36.9], [0, 37.5], [0.1, 37.5], [0.1, 38], [0.35, 38.2], [0, 38.2], [0, 39.1], [0.35, 39.3], [0.5, 39.6], [1.1, 39.9], [1.1, 40.4], [1.4, 40.7], [-1, 40.9]]);
  prism(STONE, square(12.1), z(40.6), z(42.5)); s.skin(STONE, [[12.1, 42.5], [11.4, 43], [11.4, 43.4], [10.9, 43.9]].map(([r, h]) => lift(square(r), z(h))));

  // The clock stage: a square with its corners cut off, an urn on each corner, and a cornice that bends over each clock.
  const stage = at(four([[-6.07, -11.3], [6.07, -11.3], [6.07, -9.85], [9.7, -6.2], [11.3, -6.2]].slice(0, 4).concat([[11.3, -6.07]])).filter((p, i, all) => { const q = all.at(i - 1); return hypot(p[0] - q[0], p[1] - q[1]) > 0.3; }));
  s.skin(WALL, [43.4, 50.3].map((h) => lift(stage, z(h))), { cap: false }); ledge(STONE, stage, [[0.25, 43.4], [0.25, 44.6], [0, 44.8]]); // Its cornice stops at both ends of each clock's curved top.
  { const list = [[0, 50.2], [0.25, 50.5], [0.7, 50.8], [0.7, 51.2], [0.9, 51.5], [-1, 51.7]], rings = list.map(([o, h]) => lift(grow(stage, o * F), z(h))), n = stage.length, gap = 1.6;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, clock = hypot(stage[j][0] - stage[i][0], stage[j][1] - stage[i][1]) > 3.2; for (let q = 0; q + 1 < rings.length; q++) { const a = rings[q], b = rings[q + 1], part = (p, w, t) => { const l = hypot(w[0] - p[0], w[2] - p[2]), v = t < 0 ? 0.5 - gap / l : 0.5 + gap / l; return p.map((x, c) => mix(x, w[c], v)); };
      if (!clock) s.quad(STONE, a[i], a[j], b[j], b[i]); else { s.quad(STONE, a[i], part(a[i], a[j], -1), part(b[i], b[j], -1), b[i]); s.quad(STONE, part(a[i], a[j], 1), a[j], b[j], part(b[i], b[j], 1)); } } } }
  k.lid(STONE, stage, z(51.6)); prism(STONE, grow(stage, -0.35 * F), z(51.5), z(53));
  for (const f of sides(square(11.3))) {
    const y = z(48), r = 3.95 * F, d = 0.16; // Between the two flat sides stands a round frame with a wreath.
    k.hoop(STONE, f, [0, y], [[r + 0.24, 0], [r + 0.24, d], [r + 0.08, d + 0.1], [r, d + 0.02]], 40); for (let i = 0; i < 22; i++) { const a = -0.25 + (i / 21) * (PI + 0.5); lump(CARVED, f, (r + 0.17) * cos(a), y + (r + 0.17) * sin(a), d, 0.13, 0.13, 0.13, 0, 6); }
    disc(STONE, f, 0, y, r + 0.45, 0.03, 40); disc(BLUE, f, 0, y, r, d + 0.02, 40); k.hoop(GOLD, f, [0, y], [[r, d + 0.03], [r - 0.07, d + 0.03]], 40); k.hoop(GOLD, f, [0, y], [[r - 0.36, d + 0.03], [r - 0.4, d + 0.03]], 40);
    const ray = (a, r0, r1, w, e) => { const c = sin(a), g = cos(a); s.quad(GOLD, f.at(r0 * c - w * g, y + r0 * g + w * c, e), f.at(r0 * c + w * g, y + r0 * g - w * c, e), f.at(r1 * c + w * g, y + r1 * g - w * c, e), f.at(r1 * c - w * g, y + r1 * g + w * c, e)); };
    for (let i = 0; i < 12; i++) ray((i / 12) * 2 * PI, r - 0.33, r - 0.1, i % 3 ? 0.028 : 0.05, d + 0.035); ray((10.17 / 12) * 2 * PI, -0.15, r * 0.52, 0.045, d + 0.05); ray((10 / 60) * 2 * PI, -0.2, r * 0.82, 0.03, d + 0.06); disc(GOLD, f, 0, y, 0.07, d + 0.065, 10);
    // The curved cornice.
    const c = z(48.2), curve = (list) => k.hoop(STONE, f, [0, c], list, 18, 0.1, 0.4); curve([[2.04, -0.5], [2.04, 0.46], [1.92, 0.46], [1.84, 0.36], [1.72, 0.3], [1.62, 0.12], [1.6, 0]]);
    for (const j of [-1, 1]) k.block(TRIM, f, j * 1.63 - 0.12, j * 1.63 + 0.12, z(45.4), z(49.6), 0, 0.05);
  }
  for (const [e, n] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = [X + e * 10.6 * F, n * 10.6 * F]; k.square(STONE, ...p, [[1.05 * F, z(42.4)], [1.05 * F, z(44.2)]]); round_(CARVED, p, [[0.8, 44.2], [0.45, 44.7], [0.5, 45.1], [1.1, 45.9], [1.3, 47.1], [1.3, 47.5], [0.95, 47.7], [0.9, 48.2], [1.1, 48.4], [0.6, 48.9], [0.25, 49.2], [0.3, 49.5], [0.05, 49.9]], 12); }

  // The open eight-sided stage, with a column at each corner and an arch in each side.
  const corners = Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * 2 * PI);
  prism(STONE, eight(9.6), z(52.8), z(55.7));
  for (const f of sides(eight(8.4))) {
    const w = 2.7 * F, y0 = z(60.4), y1 = z(67.9), l = f.long / 2;
    k.wall(WALL, f, -l, l, z(55.7), z(71.2), 0, [{ u0: -w / 2, u1: w / 2, y0, y1, deep: 0.35, arch: true, side: TRIM, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) }]);
    k.hoop(STONE, f, [0, y1 - w / 2], [[w / 2 + 0.24, 0], [w / 2 + 0.24, 0.1], [w / 2, 0.1], [w / 2, 0]], 14, 0, 0.5); for (const j of [-1, 1]) { const u = j * (w / 2 + 0.12); k.block(STONE, f, u - 0.12, u + 0.12, y0, y1 - w / 2, 0, 0.08); k.block(STONE, f, u - 0.16, u + 0.16, y1 - w / 2 - 0.1, y1 - w / 2 + 0.1, 0, 0.13); }
    k.slab(STONE, f, [[-0.09, y1 - 0.04], [0.09, y1 - 0.04], [0.15, z(69.4)], [-0.15, z(69.4)]], 0, 0.2); k.block(STONE, f, -l + 0.2, l - 0.2, z(59.6), z(60.1), 0, 0.14); k.block(TRIM, f, -0.5, 0.5, z(57), z(58.9), 0, 0.06);
  }
  for (const a of corners) {
    const p = spot(8.75, a); block(STONE, p, a, 2.2, 2.2, 53.2, 56.4); round_(STONE, p, [[0.95, 56.4], [0.95, 56.75], [0.72, 57], [0.7, 57.2], [0.68, 63], [0.58, 69.1], [0.75, 69.3], [0.62, 69.4], [0.95, 70.8]], 14); block(STONE, p, a, 2, 2, 70.7, 71.1);
    for (let i = 0; i < 6; i++) { const b = a + (i / 6) * 2 * PI; lump2(p, b, z(69.9)); }
    block(STONE, p, a, 1.7, 1.7, 71, 72.7); block(STONE, p, a, 2.6, 2.6, 72.9, 73.4); block(STONE, p, a, 3, 3, 73.4, 74); block(STONE, p, a, 1.6, 1.6, 74, 75.4);
    round_(CARVED, p, [[0.55, 75.4], [0.35, 75.7], [0.8, 76.6], [0.75, 77], [0.35, 78.2], [0.03, 78.9]], 8);
  }
  function lump2([e, n], b, y) { const o = 0.21, c = cos(b), d = sin(b); s.skin(CARVED, [[o, -0.12, 0.09], [o + 0.05, 0.05, 0.08], [o + 0.12, 0.14, 0.05]].map(([r, h, w]) => [[r, w], [r - 0.06, w], [r - 0.06, -w], [r, -w]].map(([u, v]) => P(e + u * c - v * d, n + u * d + v * c, y + h))), { cap: true }); }
  ledge(STONE, eight(8.75), [[0, 71], [0, 71.5], [0.12, 71.5], [0.12, 72], [0, 72.1], [0, 72.7], [0.4, 72.9], [0.8, 73.3], [0.8, 73.7], [1, 74], [-1.5, 74.2]]);
  s.skin(STONE, [[7.9, 74], [7.9, 75.4], [7.6, 75.6], [7.3, 76.4], [6.7, 77], [6.7, 77.4], [6.1, 77.5]].map(([r, h]) => lift(eight(r), z(h))));

  // The drum with round openings, and the spire over it.
  for (const f of sides(eight(6.1))) { k.pane(WALL, f, -f.long / 2, f.long / 2, z(77.4), z(81.7), 0); k.hoop(STONE, f, [0, z(79.5)], [[1.35 * F, 0], [1.3 * F, 0.07], [1.05 * F, 0.07], [1 * F, 0]], 18); disc(DARK, f, 0, z(79.5), 1.05 * F, 0.012, 18); }
  s.skin(STONE, [[6.1, 81.5], [6.4, 81.7], [7, 82.2], [7.25, 82.7], [6.3, 82.8], [6.3, 83.7], [6, 83.8], [6, 84.9], [5.95, 85.1], [6, 85.4], [5.4, 85.9], [4.95, 86.1]].map(([r, h]) => lift(eight(r), z(h))));
  const Y0 = 86, Y1 = 116.7, R0 = 4.9, R1 = 2.15, wide = (h) => mix(R0, R1, (h - Y0) / (Y1 - Y0)); s.skin(WALL, [Y0, Y1].map((h) => lift(eight(wide(h)), z(h))), { cap: false });
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 8] + (i === 7 ? 2 * PI : 0), mid = (a + b) / 2;
    /** A point on one leaning side: `t` runs from -1 to 1 across it, and `d` is meters out. */
    const on = (t, h, d) => { const r = wide(h), half = r * sin(PI / 8), flat = r * cos(PI / 8) + d / F, c = cos(mid), e = sin(mid), v = t * half; return P(X + (flat * c - v * e) * F, (flat * e + v * c) * F, z(h)); };
    const strip = (t0, t1, h0, h1, d = 0.06, m = STONE) => { s.quad(m, on(t0, h0, d), on(t1, h0, d), on(t1, h1, d), on(t0, h1, d)); s.quad(m, on(t1, h0, d), on(t1, h0, 0), on(t1, h1, 0), on(t1, h1, d)); s.quad(m, on(t0, h0, 0), on(t0, h0, d), on(t0, h1, d), on(t0, h1, 0)); s.quad(m, on(t0, h1, d), on(t1, h1, d), on(t1, h1, 0), on(t0, h1, 0)); s.quad(m, on(t0, h0, 0), on(t1, h0, 0), on(t1, h0, d), on(t0, h0, d)); };
    strip(-1, -0.52, Y0, Y1); strip(0.52, 1, Y0, Y1); strip(-0.52, 0.52, Y0, 86.7); strip(-0.52, 0.52, 114.6, Y1);
    // Three oval openings in stone bands, the lowest the largest.
    for (const [h, r] of [[90.6, 1.35], [98.9, 1.1], [107.1, 0.85]]) {
      strip(-0.52, 0.52, h - r - 0.55, h + r + 0.55); const n = 14, ring = (q, d) => Array.from({ length: n }, (_, j) => { const g = (j / n) * 2 * PI; return on(((q * cos(g)) / (wide(h) * sin(PI / 8))) * 0.62, h + q * sin(g), d); });
      const [o, v] = [ring(r * 1.12, 0.1), ring(r * 0.86, 0.1)], c = on(0, h, 0.075), back = ring(r * 0.87, 0.075); for (let j = 0; j < n; j++) { const l = (j + 1) % n; s.quad(STONE, v[j], o[j], o[l], v[l]); s.tri(DARK, c, back[j], back[l]); }
    }
  });
  s.skin(STONE, [[2.25, 116.5], [2.25, 116.8], [1.5, 117.6], [1.15, 118.6], [0.95, 119.2], [0.75, 119.8]].map(([r, h]) => lift(eight(r), z(h))));

  // The golden ball, the weather vane and the crown on its tip.
  const top = [X, 0]; round_(STONE, top, [[0.5, 119.7], [0.8, 120.5], [0.75, 121], [0.35, 121.7], [0.3, 122.9]], 12); round_(GOLD, top, [[0.1, 122.85], [0.7, 123.05], [1.15, 123.5], [1.33, 124.2], [1.15, 124.85], [0.7, 125.35], [0.1, 125.55]], 18); round_(GOLD, top, [[0.3, 125.4], [0.3, 126.5], [0.5, 126.8], [0.2, 127.1], [0.14, 132.8], [0.35, 134], [0.5, 134.7], [0.35, 135.2], [0.02, 135.4]], 8);
  const flat = (points) => { const f = { at: (u, y, d) => P(X + u * F, d, z(y)) }; k.slab(GOLD, f, points, -0.03, 0.03); };
  flat([[-0.1, 129.2], [2.9, 129.2], [3, 129.6], [4.2, 130.1], [3, 130.7], [2.9, 131], [-0.1, 131]]); flat([[-4, 130.1], [-3, 129.65], [-3, 129.98], [0, 129.98], [0, 130.22], [-3, 130.22], [-3, 130.55]]); flat([[-1.9, 129.6], [-0.4, 129.3], [-0.4, 130.9], [-1.9, 130.6]]);
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], church());
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "st-martin-")), file = join(dir, "church.glb");
  writeFileSync(file, church());
  await addLandmark(process.argv[2], file, {
    building: "w30734422", id: "st-martin-in-the-fields", name: "St Martin-in-the-Fields", by: "jasoncartwright", at: AT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/st-martin-in-the-fields.mjs. Plan, sides and east end from James Gibbs's plates of 1728 (archive.org/details/gri_33125008501807). Steeple from the Survey of London, volume 20, plate 16. Position and heights from the Environment Agency's 1 m laser scan of 12 December 2020, which the roofs match within about 0.2 m. Gibbs's urns on the parapet are gone today and left out. The side steps follow Gibbs and may have changed. Royal arms, capitals, colors, railings and glazing bars are estimated.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
