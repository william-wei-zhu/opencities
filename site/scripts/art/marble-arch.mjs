// Marble Arch in London, drawn in code: John Nash's arch of 1827 to 1833, with its three archways open from side to side.
// Its place, direction and height are measured from the Environment Agency's laser scans of 2012 (0.5 m) and 12 December 2020 (1 m), and its plan is checked against OpenStreetMap.
// The levels, openings, columns and reliefs are measured from three openly licensed photos, whose cameras were found from corners that the scan and the map know. places/gb/london/SOURCES.md names them.
// The carved figures are simplified. They follow the photos in place, size and pose, but not in every fold.
// Run with: node site/scripts/art/marble-arch.mjs places/gb/london
// Or save it as a file: node site/scripts/art/marble-arch.mjs --save out.glb
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { grow, masonry } from "./masonry.mjs";
import { outline } from "./sculpt.mjs";
import { glb } from "./tools.mjs";

const { PI, cos, sin, hypot, max, min, abs, sqrt, exp, atan2 } = Math;
/** The middle of the arch, which is turned `TURN` degrees counterclockwise from east. Heights are meters above the paving. */
const AT = [51.513186, -0.158906], TURN = 12.2;

/** Half its length and half its depth at the walls, and how far the wall goes below the paving. */
const W = 8.7, H = 3.2, LOW = -0.5;
/** The two columns on each side of the middle, and how far their middle stands out from the wall. */
const OUTER = 7.86, INNER = 3.29, OUT = 0.93;
/** Half the width and the springing height of the archways, and the middle of the side ones. */
const BIG = { r: 2.41, y: 6.42, band: 0.45 }, SMALL = { r: 1.4, y: 3.9, band: 0.36 }, SIDE = 5.62;

const WALL = "ashlar #cfcdc6", STONE = "stone #d3d1ca", CARVED = "stone #d6d4cd", RELIEF = "stone #d7d5ce", INSIDE = "ashlar #c3c1ba", ROOF = "lead #a3a5a4", IRON = "metal #1d1f20", LAMP = "lamp #f2e6c8", DARK = "paint #26282a";

/** The four sides. `at(u, y, d)` is u meters right of the middle as seen from outside, y up and d out from the wall. */
const NORTH = { at: (u, y, d = 0) => [-u, y, -(H + d)] }, SOUTH = { at: (u, y, d = 0) => [u, y, H + d] }, EAST = { at: (u, y, d = 0) => [W + d, y, -u] }, WEST = { at: (u, y, d = 0) => [-(W + d), y, u] };

// ---------- Carving: a relief is a height for every spot on a wall ----------
/** A round limb through [across, up, thickness] points. */
const limb = (points, high, z = 0) => (u, y) => {
  let best = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, r] = points[i], [c, e, q] = points[i + 1], du = c - a, dy = e - b, t = max(0, min(1, ((u - a) * du + (y - b) * dy) / (du * du + dy * dy || 1))), k = hypot(u - a - du * t, y - b - dy * t) / (r + (q - r) * t);
    if (k < 1) best = max(best, z + high * sqrt(1 - k * k));
  }
  return best;
};
const ball = (u, y, r, high, z = 0, tall = r) => (a, b) => { const k = hypot((a - u) / r, (b - y) / tall); return k < 1 ? z + high * sqrt(1 - k * k) : 0; };
/** Cloth inside an outline, with folds along a direction in degrees. */
const cloth = (points, high, { turn = 90, folds = 9, deep = 0.35, z = 0, soft = 0.06, sway = 0 } = {}) => {
  const edge = outline(points), a = (turn * PI) / 180;
  return (u, y) => { const s = -edge(u, y); if (s <= 0) return 0; const k = sqrt(min(1, s / soft)), t = u * sin(a) - y * cos(a), l = u * cos(a) + y * sin(a); return z + high * k * (1 - deep * (0.5 + 0.5 * sin(folds * 2 * PI * (t + sway * sin(l * 4))))); };
};
/** Feathers from a root along a leading edge. */
const wing = (root, tips, high, r) => { const all = tips.map((t, i) => limb([[...root, r * 0.7], [(root[0] + t[0]) / 2, (root[1] + t[1]) / 2, r], [...t, r * 0.55]], high * (1 - (0.35 * i) / tips.length))); return (u, y) => all.reduce((h, f) => max(h, f(u, y)), 0); };
const wreath = (u, y, r, thick, high, leaves = 12) => (a, b) => { const q = hypot(a - u, b - y), k = abs(q - r) / thick; return k < 1 ? high * sqrt(1 - k * k) * (0.72 + 0.28 * sin(atan2(b - y, a - u) * leaves)) : 0; };
/** Cloth over limbs, which show through it. Outside the cloth they are bare. */
const draped = (over, under, much = 0.55) => (u, y) => { const a = over(u, y), b = under(u, y); return a > 0 ? a + b * much : b; };
/** A round shield with a rim. */
const shield = (u, y, r, high, tall = r) => (a, b) => { const k = hypot((a - u) / r, (b - y) / tall); return k < 1 ? high * (0.45 + 0.4 * sqrt(1 - k * k) + (k > 0.8 ? 0.2 : 0)) : 0; };
const all = (list) => (u, y) => { let h = 0; for (const f of list) h = max(h, f(u, y)); return h; };

/** A flying Victory with a wreath, to the left of the large archway. The others are this one, smaller or mirrored. */
const VICTORY = all([
  wing([-2.0, 9.32], [[-2.25, 9.86], [-2.42, 9.78], [-2.58, 9.62], [-2.72, 9.45], [-2.82, 9.26], [-2.84, 9.06]], 0.09, 0.115), wing([-1.72, 9.46], [[-1.5, 9.8], [-1.4, 9.7], [-1.36, 9.58], [-1.42, 9.48]], 0.07, 0.09),
  draped(all([cloth([[-1.66, 9.3], [-1.62, 9.08], [-1.4, 8.98], [-1.3, 9.06], [-1.36, 8.84], [-1.62, 8.76], [-1.8, 8.56], [-2.12, 8.42], [-2.34, 8.12], [-2.6, 7.94], [-2.68, 8.16], [-2.94, 7.98], [-2.95, 8.62], [-2.8, 8.86], [-2.5, 9.08], [-2.24, 9.28], [-1.98, 9.44]], 0.1, { turn: 52, folds: 6.5, deep: 0.6, sway: 0.035 }), cloth([[-2.95, 8.8], [-2.72, 8.62], [-2.66, 8.3], [-2.95, 7.86]], 0.13, { turn: 68, folds: 9, deep: 0.55, sway: 0.03 })]),
    all([limb([[-1.98, 9.2, 0.2], [-2.14, 8.96, 0.2], [-2.36, 8.52, 0.15], [-2.62, 8.04, 0.085], [-2.72, 7.86, 0.05], [-2.62, 7.8, 0.035]], 0.15), limb([[-2.2, 8.95, 0.17], [-2.52, 8.44, 0.12], [-2.8, 7.88, 0.065], [-2.87, 7.66, 0.045]], 0.13)])),
  limb([[-1.84, 9.42, 0.125], [-1.94, 9.26, 0.14]], 0.17), limb([[-1.72, 9.42, 0.065], [-1.46, 9.32, 0.05], [-1.02, 9.46, 0.035], [-0.94, 9.5, 0.03]], 0.15), limb([[-1.98, 9.42, 0.065], [-2.36, 9.24, 0.05], [-2.66, 8.94, 0.04], [-2.74, 8.82, 0.03]], 0.14),
  limb([[-1.8, 9.44, 0.055], [-1.76, 9.56, 0.05]], 0.15), ball(-1.75, 9.64, 0.095, 0.17, 0, 0.115), ball(-1.8, 9.68, 0.1, 0.13), wreath(-0.82, 9.6, 0.13, 0.055, 0.1), limb([[-0.98, 9.42, 0.03], [-1.12, 9.24, 0.03], [-1.3, 9.2, 0.02]], 0.05), limb([[-0.74, 9.46, 0.03], [-0.86, 9.28, 0.03], [-1.04, 9.18, 0.02]], 0.05),
]);
const SMALLER = (u, y) => 0.62 * VICTORY(-0.82 + (u + 0.66) / 0.57, 9.6 + (y - 5.72) / 0.6);

/** Someone standing in a long robe, `x` across and `tall` high from the floor `y`. Arms and extras are in parts of the height, from the middle of the feet. */
function person(x, y, tall, { arms = [], lean = 0, wide = 0.15, helmet = false, short = false, look = 0 }, more = []) {
  const p = (list) => list.map(([a, b, r]) => (r === undefined ? [x + a * tall, y + b * tall] : [x + a * tall, y + b * tall, r * tall])), g = tall, body = lean;
  return [
    ...(short
      ? [limb(p([[-0.05, 0.5, 0.055], [-0.055, 0.27, 0.04], [-0.06, 0.03, 0.026], [-0.1, 0.012, 0.02]]), 0.11), limb(p([[0.05, 0.5, 0.055], [0.12, 0.31, 0.04], [0.08, 0.08, 0.026], [0.14, 0.05, 0.02]]), 0.12), cloth(p([[-0.095, 0.62], [0.085, 0.62], [0.13, 0.4], [-0.12, 0.4]]), 0.13, { folds: 14, deep: 0.45 })]
      : [draped(cloth(p([[-0.085 + body, 0.84], [0.085 + body, 0.84], [0.105 + body, 0.6], [wide * 0.86, 0.34], [wide, 0], [-wide, 0], [-wide * 0.86, 0.34], [-0.105 + body, 0.6]]), 0.09, { folds: 11, deep: 0.55, sway: 0.02, soft: 0.05 }), all([limb(p([[-0.045, 0.52, 0.075], [-0.05, 0.28, 0.055], [-0.05, 0.03, 0.04]]), 0.1), limb(p([[0.05, 0.52, 0.075], [0.075, 0.3, 0.06], [0.06, 0.03, 0.04]]), 0.13), limb(p([[-0.04 + body, 0.73, 0.045], [0.04 + body, 0.73, 0.045]]), 0.09)]))]),
    cloth(p([[-0.115 + body, 0.66], [0.02 + body, 0.7], [0.115 + body, 0.6], [0.13, 0.42], [0.02, 0.36], [-0.135, 0.47]]), 0.15, { turn: 55, folds: 8, deep: 0.4, sway: 0.03 }),
    limb(p([[body, 0.79, 0.088], [body, 0.7, 0.09], [body * 0.8, 0.6, 0.08]]), short ? 0.17 : 0.13), limb(p([[-0.085 + body, 0.8, 0.045], [0.085 + body, 0.8, 0.045]]), 0.13), limb(p([[body, 0.82, 0.033], [body + look * 0.01, 0.9, 0.03]]), 0.13),
    ball(x + (body + look * 0.012) * g, y + 0.925 * g, 0.042 * g, 0.16, 0, 0.055 * g), ball(x + (body - look * 0.014) * g, y + 0.945 * g, 0.05 * g, 0.13), ball(x + (body - (look || 1) * 0.055) * g, y + 0.925 * g, 0.026 * g, 0.1), ...(helmet ? [ball(x + body * g, y + 0.97 * g, 0.055 * g, 0.16, 0, 0.04 * g), limb(p([[body - 0.07, 0.97, 0.02], [body, 1.03, 0.022], [body + 0.05, 1.0, 0.016]]), 0.12)] : []),
    ...arms.map((a) => limb(p(a.map(([u, v], i) => [u + body, v, [0.036, 0.03, 0.022, 0.018][i]])), 0.15)), ...more.map((f) => f(p)),
  ];
}
/** The four panels, 1.7 m wide and 1.65 m high, from their middle and their floor. */
const PANELS = {
  // Three women side by side, with a harp and a shield.
  northLeft: all([...person(-0.31, 0.02, 1.42, { arms: [[[-0.09, 0.8], [-0.14, 0.63], [-0.18, 0.55]], [[0.09, 0.8], [0.16, 0.72], [0.2, 0.68]]], look: -1 }, [(p) => limb(p([[-0.24, 0.55, 0.02], [-0.24, 0.3, 0.018], [-0.13, 0.02, 0.02]]), 0.08), ...[0, 1, 2, 3].map((i) => (p) => limb(p([[-0.22 + i * 0.022, 0.5 - i * 0.02, 0.005], [-0.15 + i * 0.012, 0.08, 0.005]]), 0.05))]),
    ...person(0.0, 0.02, 1.5, { arms: [[[-0.08, 0.8], [-0.12, 0.65], [-0.04, 0.55]]], wide: 0.13 }, [(p) => limb(p([[-0.03, 1.0, 0.025], [0.03, 1.0, 0.025]]), 0.13)]), ...person(0.33, 0.02, 1.44, { arms: [[[-0.09, 0.8], [-0.17, 0.75], [-0.19, 0.68]], [[0.09, 0.8], [0.15, 0.62], [0.14, 0.45]]], look: -1, lean: -0.02 }), shield(0.58, 0.36, 0.2, 0.11, 0.33)]),
  // Peace above arms and armour, with children beside her.
  northRight: all([...person(-0.04, 0.05, 1.5, { arms: [[[-0.09, 0.8], [-0.15, 0.68], [-0.17, 0.58]], [[0.09, 0.8], [0.17, 0.92], [0.08, 0.97]]], wide: 0.1 }), wreath(-0.04, 1.22, 0.36, 0.05, 0.07, 5), // The children, then a shield, swords and a helmet on each side.
    ball(-0.56, 0.93, 0.085, 0.13), limb([[-0.5, 0.84, 0.075], [-0.4, 0.7, 0.085], [-0.3, 0.56, 0.06]], 0.13), limb([[-0.52, 0.82, 0.035], [-0.6, 0.72, 0.03], [-0.5, 0.64, 0.025]], 0.12), limb([[-0.36, 0.64, 0.05], [-0.46, 0.52, 0.035]], 0.11), ball(0.47, 0.98, 0.082, 0.13), limb([[0.44, 0.88, 0.075], [0.37, 0.72, 0.08], [0.3, 0.56, 0.055]], 0.13), limb([[0.46, 0.86, 0.035], [0.57, 0.78, 0.03], [0.52, 0.68, 0.025]], 0.12), limb([[0.4, 0.68, 0.05], [0.52, 0.58, 0.035]], 0.11),
    shield(-0.56, 0.3, 0.15, 0.09, 0.17), limb([[-0.72, 0.66, 0.018], [-0.36, 0.26, 0.026]], 0.1), limb([[-0.68, 0.5, 0.05], [-0.62, 0.44, 0.02]], 0.08), ball(-0.27, 0.2, 0.12, 0.14, 0, 0.13), limb([[-0.38, 0.12, 0.03], [-0.16, 0.12, 0.03]], 0.13), limb([[-0.36, 0.34, 0.035], [-0.25, 0.37, 0.04], [-0.14, 0.26, 0.03]], 0.14), shield(0.36, 0.24, 0.17, 0.11, 0.2), limb([[0.1, 0.08, 0.02], [0.74, 0.62, 0.014]], 0.12), shield(0.65, 0.22, 0.12, 0.08, 0.16), cloth([[-0.55, 0], [0.62, 0], [0.5, 0.14], [-0.45, 0.14]], 0.08, { turn: 20, folds: 6 })]),
  // A warrior in a helmet with his foot on a block, and a woman with a column.
  southLeft: all([...person(-0.3, 0.04, 1.52, { arms: [[[-0.09, 0.79], [-0.2, 0.66], [-0.09, 0.57]], [[0.09, 0.79], [0.15, 0.6], [0.15, 0.46]]], short: true, helmet: true, look: 1 }, [(p) => cloth(p([[-0.12, 0.78], [-0.08, 0.6], [-0.12, 0.2], [-0.22, 0.12], [-0.2, 0.5]]), 0.06, { folds: 10 })]), limb([[-0.2, 0.05, 0.05], [0.2, 0.05, 0.05]], 0.07), limb([[0.2, 0.05, 0.03], [0.22, 0.6, 0.025]], 0.05),
    ...person(0.5, 0.02, 1.5, { arms: [[[-0.09, 0.8], [-0.13, 0.66], [-0.14, 0.52]], [[0.09, 0.8], [0.14, 0.7], [0.12, 0.62]]], look: -1 }), limb([[0.62, 1.0, 0.055], [0.76, 0.05, 0.075]], 0.13)]),
  // A winged woman and one with a horn of plenty, reaching for each other over an altar.
  southRight: all([...person(-0.44, 0.02, 1.5, { arms: [[[0.09, 0.8], [0.25, 0.82], [0.38, 0.95]], [[-0.08, 0.8], [-0.1, 0.62], [0.0, 0.52]]], look: 1 }), wing([-0.52, 1.18], [[-0.66, 1.44], [-0.76, 1.3], [-0.78, 1.1], [-0.76, 0.86], [-0.7, 0.62], [-0.62, 0.45]], 0.08, 0.085), ...person(0.5, 0.02, 1.5, { arms: [[[-0.09, 0.8], [-0.2, 0.68], [-0.34, 0.72]], [[0.09, 0.8], [0.13, 0.62], [0.14, 0.52]]], look: -1 }), limb([[0.76, 0.82, 0.1], [0.72, 0.5, 0.065], [0.78, 0.05, 0.02]], 0.12), ball(-0.08, 1.08, 0.07, 0.07, 0, 0.05),
    limb([[-0.2, 0.62, 0.045], [0.2, 0.62, 0.045]], 0.1), limb([[-0.17, 0.52, 0.02], [0.17, 0.52, 0.02]], 0.08), limb([[-0.17, 0.5, 0.022], [-0.13, 0.25, 0.018], [-0.18, 0.03, 0.025]], 0.09), limb([[0.17, 0.5, 0.022], [0.13, 0.25, 0.018], [0.18, 0.03, 0.025]], 0.09), limb([[-0.22, 0.02, 0.025], [0.22, 0.02, 0.025]], 0.07)]),
};
const bump = (u, y, a, b, r, q = r) => exp(-(((u - a) / r) ** 2) - ((y - b) / q) ** 2);
/** A bearded face, one meter high and centered on 0. */
const FACE = (u, y) => {
  const k = hypot(u / 0.27, (y - 0.12) / 0.4), hair = hypot(u / 0.36, y / 0.5);
  if (hair >= 1) return 0;
  const curls = (0.17 + 0.05 * sin(u * 42 + 2.5 * sin(y * 13)) + 0.025 * sin(y * 30 + u * 8)) * sqrt(1 - hair * hair), beard = y < -0.08 ? 0.12 : 0;
  return max(curls + beard * sqrt(1 - hair * hair), k < 1 ? 0.28 * sqrt(1 - k * k) - 0.06 * (bump(u, y, -0.11, 0.17, 0.055, 0.035) + bump(u, y, 0.11, 0.17, 0.055, 0.035)) + 0.05 * bump(u, y, 0, 0.24, 0.17, 0.035) + 0.1 * bump(u, y, 0, 0.06, 0.04, 0.1) - 0.05 * bump(u, y, 0, -0.12, 0.09, 0.025) : 0);
};
const LION = (u, y) => {
  const v = y - 0.1, q = hypot(u / 0.42, v / 0.4), o = atan2(v, u), paw = [-1, 1].reduce((h, e) => max(h, limb([[e * 0.16, -0.24, 0.09], [e * 0.17, -0.38, 0.105]], 0.17)(u, y) - 0.02 * (bump(u, y, e * 0.14, -0.43, 0.012, 0.05) + bump(u, y, e * 0.2, -0.43, 0.012, 0.05))), 0);
  if (q >= 1) return paw;
  const mane = (0.13 + 0.05 * sin(o * 17 + 5 * q)) * sqrt(1 - q * q) + 0.05, k = hypot(u / 0.25, v / 0.27);
  return max(paw, mane, k < 1 ? 0.13 + 0.12 * sqrt(1 - k * k) + 0.12 * bump(u, v, 0, -0.1, 0.12, 0.1) + 0.05 * bump(u, v, 0, 0.03, 0.05, 0.13) - 0.07 * (bump(u, v, -0.11, 0.07, 0.04, 0.03) + bump(u, v, 0.11, 0.07, 0.04, 0.03)) - 0.05 * bump(u, v, 0, -0.17, 0.09, 0.02) : 0);
};
/** A lion walking to the right, as [across, up] from the middle of its ring. */
const BEAST = [[-0.3, -0.2], [-0.24, -0.2], [-0.2, -0.05], [-0.1, -0.02], [-0.05, -0.2], [0.02, -0.2], [0.03, -0.04], [0.14, -0.04], [0.16, -0.2], [0.24, -0.2], [0.21, 0.0], [0.3, 0.08], [0.32, 0.17], [0.24, 0.27], [0.13, 0.26], [0.04, 0.13], [-0.2, 0.12], [-0.28, 0.06], [-0.27, -0.06]];

export function arch() {
  const k = masonry(), { s } = k, fronts = [[NORTH, "north"], [SOUTH, "south"]];
  /** A face from corners on a side, turned so that it is seen from outside. Corners go counterclockwise. */
  const face = (m, f, ...p) => { for (let i = 1; i + 1 < p.length; i++) s.tri(m, f.at(...p[0]), f.at(...p[i]), f.at(...p[i + 1])); };
  /** A block with a square plan that stands against a wall, from [half its width, how far it stands out, height] steps. */
  const pier = (m, f, u, steps, { back = -0.1, cap = true } = {}) => s.skin(m, steps.map(([h, d, y]) => [f.at(u - h, y, d), f.at(u + h, y, d), f.at(u + h, y, back), f.at(u - h, y, back)]), { cap });
  /** Everything with the same cross section from one height to another. `line` lists [across, out] from left to right. */
  const upright = (m, f, line, y0, y1) => { for (let i = 0; i + 1 < line.length; i++) { const [a, b] = line[i], [c, e] = line[i + 1]; face(m, f, [a, y0, b], [c, y0, e], [c, y1, e], [a, y1, b]); } };
  /** A carved surface that stands out from a wall. */
  const relief = (m, f, [u0, u1, y0, y1], cell, d, high) => {
    const nu = Math.ceil((u1 - u0) / cell), ny = Math.ceil((y1 - y0) / cell), at = (i, j) => [u0 + ((u1 - u0) * i) / nu, y0 + ((y1 - y0) * j) / ny], raw = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => high(...at(i, j))));
    // Softened a little, as worn marble is, so that no edge shows the steps of the grid.
    const soft = (list) => list.map((v, i) => ((list[i - 1] ?? v) + 2 * v + (list[i + 1] ?? v)) / 4), turned = (g) => g[0].map((_, j) => g.map((r) => r[j])), h = turned(turned(raw.map(soft)).map(soft)), p = (i, j) => [...at(i, j), d + h[i][j] - 0.006];
    for (let i = 0; i < nu; i++) for (let j = 0; j < ny; j++) if (max(h[i][j], h[i + 1][j], h[i][j + 1], h[i + 1][j + 1]) > 0.002) { if (abs(h[i][j] - h[i + 1][j + 1]) < abs(h[i + 1][j] - h[i][j + 1])) { face(m, f, p(i, j), p(i + 1, j), p(i + 1, j + 1)); face(m, f, p(i, j), p(i + 1, j + 1), p(i, j + 1)); } else { face(m, f, p(i, j), p(i + 1, j), p(i, j + 1)); face(m, f, p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)); } }
  };
  /** A moulding along a wall with closed ends. `steps` lists [meters out, height] from the bottom up. */
  const band = (m, f, a, b, steps) => { k.mould(m, f, a, b, steps); for (const [u, left] of [[a, true], [b, false]]) { const p = steps.map(([d, y]) => [u, y, d]); face(m, f, ...(left ? [...p].reverse() : p)); } };

  // ---------- The walls ----------
  const N = 36, turn = (c, r, y, i) => { const a = PI - (i / N) * PI; return [c + r * cos(a), y + r * sin(a)]; };
  /** A wall over an archway, from its springing to a flat top. */
  const over = (m, f, c, { r, y }, half, top) => {
    const to = Array.from({ length: N + 1 }, (_, i) => { const [u, v] = turn(c, r, y, i), a = PI - (i / N) * PI, up = (top - y) / max(1e-6, sin(a)), out = half / max(1e-6, abs(cos(a))), q = min(up, out); return { on: [u, v], off: [c + q * cos(a), y + q * sin(a)], flat: up < out }; });
    for (let i = 0; i < N; i++) { const a = to[i], b = to[i + 1]; face(m, f, [...a.on, 0], [...b.on, 0], [...b.off, 0], ...(a.flat !== b.flat ? [[c + (i < N / 2 ? -half : half), top, 0]] : []), [...a.off, 0]); }
  };
  const TOP = 9.92, WIDE = BIG.r + 0.6, NARROW = W - SIDE;
  for (const [f, name] of fronts) {
    over(WALL, f, 0, BIG, WIDE, TOP);
    for (const e of [1, -1]) {
      const c = e * SIDE, part = (u0, u1, y0, y1) => k.pane(WALL, f, min(e * u0, e * u1), max(e * u0, e * u1), y0, y1, 0);
      part(BIG.r, SIDE - SMALL.r, LOW, SMALL.y); part(SIDE + SMALL.r, W, LOW, SMALL.y); part(BIG.r, SIDE - NARROW, SMALL.y, 5.92); over(WALL, f, c, SMALL, NARROW, 5.92); part(BIG.r, W, 5.92, BIG.y);
      // The wall over the small archways leaves out the sunk panel.
      part(WIDE, W, BIG.y, 6.8); part(WIDE, SIDE - 1.31, 6.8, 9.47); part(SIDE + 1.31, W, 6.8, 9.47); part(WIDE, W, 9.47, TOP);
      // Two steps down to the carved panel.
      const steps = [[1.31, 6.8, 9.47, 0], [1.31, 6.8, 9.47, -0.1], [1.07, 7.03, 9.2, -0.1], [1.07, 7.03, 9.2, -0.19], [0.85, 7.27, 8.93, -0.19], [0.85, 7.27, 8.93, -0.25]];
      for (let i = 0; i + 1 < steps.length; i++) { const [h, y0, y1, d] = steps[i], [g, z0, z1, q] = steps[i + 1], o = [[c - h, y0, d], [c + h, y0, d], [c + h, y1, d], [c - h, y1, d]], n = [[c - g, z0, q], [c + g, z0, q], [c + g, z1, q], [c - g, z1, q]]; for (let j = 0; j < 4; j++) face(STONE, f, o[j], o[(j + 1) % 4], n[(j + 1) % 4], n[j]); }
      k.pane(STONE, f, c - 0.85, c + 0.85, 7.27, 8.93, -0.25);
      relief(RELIEF, f, [c - 0.85, c + 0.85, 7.27, 8.93], 0.022, -0.25, (u, y) => PANELS[name + (e < 0 ? "Left" : "Right")](u - c, y - 7.27));
    }
  }
  for (const f of [EAST, WEST]) k.pane(WALL, f, -H, H, LOW, TOP, 0);

  // ---------- The three passages ----------
  for (const [c, a] of [[0, BIG], [-SIDE, SMALL], [SIDE, SMALL]]) {
    for (const e of [1, -1]) { const p = [[c + e * a.r, LOW, H], [c + e * a.r, LOW, -H], [c + e * a.r, a.y, -H], [c + e * a.r, a.y, H]]; s.quad(INSIDE, ...(e > 0 ? p.reverse() : p)); }
    for (let i = 0; i < N; i++) { const [p, q] = [turn(c, a.r, a.y, i), turn(c, a.r, a.y, i + 1)]; for (let j = 0; j < 2; j++) { const z = H - j * H, w = z - H; s.quad(INSIDE, [...p, z], [...p, w], [...q, w], [...q, z]); } }
    // Ledges at the springing and a foot, along each wall of the passage.
    for (const e of [1, -1]) { const wall = { at: (u, y, d = 0) => [c + e * (a.r - d), y, e * u] }, ledge = a === BIG ? [[0, 5.92], [0.04, 5.96], [0.04, 6.12], [0.07, 6.14], [0.07, 6.27], [0.15, 6.37], [0.15, 6.42], [0, 6.42]] : [[0, 3.5], [0.03, 3.53], [0.03, 3.68], [0.06, 3.7], [0.12, 3.84], [0.12, 3.9], [0, 3.9]]; k.mould(STONE, wall, -H, H, ledge); k.mould(STONE, wall, -H, H, [[0.07, LOW], [0.07, 0.35], [0, 0.44]]); }
    // The row of blocks along the crown.
    const w = a === BIG ? 0.33 : 0.17, y = a.y + a.r - 0.05; s.quad(INSIDE, [c - w, y, H], [c - w, y, -H], [c + w, y, -H], [c + w, y, H]); for (const e of [1, -1]) { const p = [[c + e * w, y, H], [c + e * w, y, -H], [c + e * w, y + 0.06, -H], [c + e * w, y + 0.06, H]]; s.quad(INSIDE, ...(e > 0 ? p : p.reverse())); }
  }

  // ---------- Both fronts ----------
  const fluted = (h, flutes, d, deep) => { const list = [[-h, 0], [-h, d]], p = (2 * h) / flutes; for (let i = 0; i < flutes; i++) { const a = -h + i * p; list.push([a + p * 0.16, d], [a + p * 0.3, d - deep], [a + p * 0.7, d - deep], [a + p * 0.84, d]); } list.push([h, d], [h, 0]); return list; };
  /** A Corinthian capital around a spot. `flat` squeezes it against the wall for the flat one behind a column. */
  const capital = (f, u, d, r, y0, y1, flat = 1) => {
    const h = y1 - y0, at = (a, o, y, z = 0) => f.at(u + cos(a) * o - sin(a) * z, y, d + flat * (sin(a) * o + cos(a) * z)), ring = (o, y, n = 20) => Array.from({ length: n }, (_, i) => at(-(i / n) * 2 * PI, o, y));
    s.skin(CARVED, [[1.12, -0.06], [1.12, 0], [0.92, 0.01], [0.92, 0.45], [1.0, 0.7], [1.2, 0.86]].map(([o, y]) => ring(r * o, y0 + h * y)), { cap: false });
    // Two rows of eight leaves that curl over at the top.
    for (const [row, low, up, w] of [[0, 0.02, 0.4, 0.34], [1, 0.12, 0.7, 0.36]]) for (let i = 0; i < 8; i++) {
      const a = ((i + row * 0.5 + 0.5) / 8) * 2 * PI, l = [[0.98, low, 0.7], [1.03, low + (up - low) * 0.5, 1], [1.14, low + (up - low) * 0.82, 0.92], [1.32, up, 0.62], [1.4, up - 0.05, 0.4], [1.34, up - 0.1, 0.12]];
      for (let j = 0; j + 1 < l.length; j++) for (const e of [1, -1]) { const [o, y, q] = l[j], [g, z, t] = l[j + 1], b = at(a, r * (o + 0.05), y0 + h * y), c = at(a, r * (g + 0.05), y0 + h * z), x = at(a, r * (o - 0.03), y0 + h * y, e * r * w * q), v = at(a, r * (g - 0.03), y0 + h * z, e * r * w * t); s.quad(CARVED, ...(e > 0 ? [b, c, v, x] : [b, x, v, c])); }
    }
    // Scrolls under the corners, and the slab with hollow sides.
    for (const g of [45, 135, 225, 315]) { const a = (g * PI) / 180; for (const [o, y, t] of [[1.36, 0.79, 0.17], [1.5, 0.77, 0.14]]) s.skin(CARVED, [-0.13, 0.13].map((z) => Array.from({ length: 9 }, (_, i) => { const b = (i / 9) * 2 * PI; return at(a, r * (o + t * cos(b)), y0 + h * y + r * t * sin(b), r * z); })), { base: true }); s.bar(CARVED, at(a, r * 1.02, y0 + h * 0.5), at(a, r * 1.36, y0 + h * 0.84), -r * 0.16, r * 0.1); }
    for (const e of [0, 90, 180, 270]) { const a = (e * PI) / 180; s.skin(CARVED, [[0.13, 1.2], [0.1, 1.32]].map(([t, o]) => Array.from({ length: 8 }, (_, i) => { const b = (i / 8) * 2 * PI; return at(a, r * o, y0 + h * 0.9 + r * t * sin(b), -r * t * cos(b)); }))); }
    const slab = (o) => [45, 135, 225, 315].flatMap((g) => [-4, 4, 25, 45, 65].map((t) => { const a = ((g + t) * PI) / 180; return [a, r * o * (abs(t) === 4 ? 1.66 : t === 45 ? 1.17 : 1.27)]; }));
    s.skin(CARVED, [[0.96, 0.86], [1, 0.9], [1, 0.95], [1.03, 1]].map(([o, y]) => slab(o).map(([a, q]) => at(-a, q, y0 + h * y))), { base: true });
  };
  for (const [f, name] of fronts) {
    // Mouldings around the archways, and a carved block at the top of each.
    for (const [c, a] of [[0, BIG], [-SIDE, SMALL], [SIDE, SMALL]]) {
      const { r, band: b } = a, big = a === BIG; k.hoop(STONE, f, [c, a.y], [[r + b, 0], [r + b, 0.1], [r + b * 0.86, 0.1], [r + b * 0.78, 0.065], [r + b * 0.42, 0.065], [r + b * 0.4, 0.04], [r, 0.04], [r, 0]], 40, 0, 0.5);
      const y0 = a.y + r - (big ? 0.03 : 0.02), y1 = big ? 9.88 : 5.92, w0 = big ? 0.3 : 0.16, w1 = big ? 0.38 : 0.23, d = big ? 0.24 : 0.16;
      k.slab(STONE, f, [[c - w0, y0], [c + w0, y0], [c + w1, y1], [c - w1, y1]], 0, d);
      const tall = y1 - y0, lion = big && name === "north", g = tall * (lion ? 0.86 : 0.98); relief(RELIEF, f, [c - w1 - 0.02, c + w1 + 0.02, y0 - 0.02, y1], big ? 0.015 : 0.013, d, (u, y) => (abs(u - c) > w0 + ((y - y0) / tall) * (w1 - w0) ? 0 : (lion ? LION : FACE)((u - c) / g, (y - (y0 + y1) / 2) / g) * g * (big ? 1 : 0.9)));
      for (const e of [1, -1]) {
        const clear = (u, y) => hypot(u, y - a.y) > r + b + 0.015 && abs(u) > w1 + 0.02;
        if (big) relief(RELIEF, f, e < 0 ? [-2.93, -0.4, 7.5, 9.88] : [0.4, 2.93, 7.5, 9.88], 0.026, 0, (u, y) => (clear(u, y) ? VICTORY(-abs(u), y) : 0));
        else relief(RELIEF, f, e < 0 ? [c - 1.9, c - 0.25, 4.4, 5.9] : [c + 0.25, c + 1.9, 4.4, 5.9], 0.019, 0, (u, y) => (clear(u - c, y) ? SMALLER(-abs(u - c), y) : 0));
      }
    }
    // Ledges on the wall between the columns.
    const line = [[0, 5.92], [0.04, 5.96], [0.04, 6.12], [0.07, 6.14], [0.07, 6.27], [0.15, 6.37], [0.15, 6.42], [0, 6.44]], low = [[0, 3.5], [0.03, 3.53], [0.03, 3.68], [0.06, 3.7], [0.12, 3.84], [0.12, 3.9], [0, 3.9]];
    for (const e of [1, -1]) {
      const put = (m, a, b, steps) => band(m, f, min(e * a, e * b), max(e * a, e * b), steps);
      put(STONE, INNER + 0.3, OUTER - 0.3, line); put(STONE, BIG.r - 0.15, INNER - 0.3, line); put(STONE, SIDE + SMALL.r - 0.12, OUTER - 0.3, low); put(STONE, INNER + 0.3, SIDE - SMALL.r + 0.12, low);
      for (const [a, b] of [[BIG.r - 0.07, SIDE - SMALL.r + 0.07], [SIDE + SMALL.r - 0.07, W + 0.1]]) put(STONE, a, b, [[0.1, LOW], [0.1, 0.35], [0, 0.44]]);
      for (const c of [INNER, OUTER]) {
        const u = e * c;
        // A pedestal, the flat fluted pier on the wall and the column in front of it.
        pier(STONE, f, u, [[0.69, 1.51, LOW], [0.69, 1.51, 0.36], [0.62, 1.47, 0.42], [0.54, 1.42, 0.5], [0.54, 1.42, 2.02], [0.6, 1.48, 2.06], [0.64, 1.53, 2.13], [0.8, 1.7, 2.17], [0.8, 1.7, 2.25], [0.78, 1.68, 2.28]]);
        pier(STONE, f, u, [[0.45, 0.24, 2.28], [0.45, 0.24, 2.5], [0.38, 0.19, 2.56], [0.42, 0.22, 2.66], [0.35, 0.16, 2.72]]); upright(STONE, f, fluted(0.34, 6, 0.16, 0.035).map(([q, d]) => [u + q, d]), 2.72, 9.0); pier(STONE, f, u, [[0.34, 0.16, 8.92], [0.37, 0.19, 8.95], [0.37, 0.19, 9.0]], { back: 0 });
        s.skin(STONE, [[0.56, 2.28], [0.56, 2.42]].map(([h, y]) => [f.at(u - h, y, OUT + h), f.at(u + h, y, OUT + h), f.at(u + h, y, OUT - h), f.at(u - h, y, OUT - h)]));
        const ring = (r, y, n = 32) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return f.at(u + r * cos(a), y, OUT - r * sin(a)); });
        s.skin(STONE, [[0.5, 2.42], [0.55, 2.45], [0.55, 2.52], [0.5, 2.555], [0.455, 2.57], [0.44, 2.61], [0.47, 2.635], [0.485, 2.665], [0.455, 2.7], [0.42, 2.71], [0.42, 2.75], [0.4, 2.78]].map(([r, y]) => ring(r, y)), { cap: false });
        // 24 hollows, and a shaft that narrows more toward the top.
        const shaft = (r, y) => Array.from({ length: 24 * 5 }, (_, i) => { const n = Math.floor(i / 5), a = ((n + [0.12, 0.3, 0.5, 0.7, 0.88][i % 5]) / 24) * 2 * PI, q = r - r * [0, 0.055, 0.075, 0.055, 0][i % 5]; return f.at(u + q * cos(a), y, OUT - q * sin(a)); });
        s.skin(STONE, [[0.395, 2.78], [0.392, 4.6], [0.375, 6.6], [0.345, 8.3], [0.332, 8.9]].map(([r, y]) => shaft(r, y)), { cap: false }); s.skin(STONE, [[0.332, 8.88], [0.332, 8.93], [0.365, 8.95], [0.365, 9.0]].map(([r, y]) => ring(r, y)));
        capital(f, u, OUT, 0.33, 9.0, TOP); capital(f, u, 0.02, 0.35, 9.0, TOP, 0.62);
      }
    }
  }
  for (const f of [EAST, WEST]) {
    band(STONE, f, -H - 0.1, H + 0.1, [[0.1, LOW], [0.1, 0.36], [0, 0.45]]); band(STONE, f, -H - 0.12, H + 0.12, [[0, 2.02], [0.05, 2.07], [0.07, 2.13], [0.17, 2.17], [0.17, 2.25], [0, 2.29]]);
    // Three round windows in wreaths.
    for (const u of [-1.86, 0, 1.86]) {
      const y = 9.36, n = 36; s.skin(DARK, [Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return f.at(u + 0.31 * cos(a), y + 0.31 * sin(a), 0.015); })]);
      const rim = (a, b) => { const g = (a / n) * 2 * PI, w = (b / 8) * PI, bulge = 1 + 0.16 * sin(g * 14), q = 0.4 + 0.125 * bulge * cos(w); return [u + q * cos(g), y + q * sin(g), 0.13 * bulge * sin(w)]; };
      for (let i = 0; i < n * 2; i++) for (let j = 0; j < 8; j++) face(CARVED, f, rim(i / 2, j), rim((i + 1) / 2, j), rim((i + 1) / 2, j + 1), rim(i / 2, j + 1));
    }
  }

  // ---------- The beam over the columns, its cornice and the attic ----------
  /** The outline of the whole arch, stepping forward over each column by `out`. `h` is half as wide as such a step. */
  const plan = (w, d, h, out) => { const south = [-OUTER, -INNER, INNER, OUTER].flatMap((u) => [[u - h, -d], [u - h, -out], [u + h, -out], [u + h, -d]]), list = [[-w, -d], ...south, [w, -d]]; return [...list, ...list.map(([e, n]) => [-e, -n])]; };
  const beam = plan(W, H, 0.33, H + 1.27);
  k.lid(STONE, beam, TOP, true);
  k.ledge(STONE, beam, [[0, TOP], [0, 10.05], [0.02, 10.055], [0.02, 10.21], [0.04, 10.215], [0.04, 10.38], [0.1, 10.44], [0.1, 10.48], [0, 10.5], [0, 11.0], [0.05, 11.03], [0.12, 11.08], [0.12, 11.17]]);
  k.ledge(STONE, beam, [[0.12, 11.17], [0.46, 11.175], [0.46, 11.27], [0.5, 11.29], [0.54, 11.36], [0.54, 11.39]]); k.lid(ROOF, grow(beam, 0.54), 11.39);
  // Small blocks under the cornice.
  for (const [f, w] of [[NORTH, W], [SOUTH, W], [EAST, H], [WEST, H]]) {
    const n = Math.round((2 * w) / 0.4);
    for (let i = 0; i < n; i++) { const u = -w + ((i + 0.5) * 2 * w) / n; if (w === W && [OUTER, INNER].some((c) => abs(abs(u) - c) < 0.62)) continue; k.block(STONE, f, u - 0.065, u + 0.065, 11.08, 11.18, 0.08, 0.38); }
    if (w === W) for (const c of [-OUTER, -INNER, INNER, OUTER]) for (const u of [-0.32, 0, 0.32]) { k.block(STONE, f, c + u - 0.065, c + u + 0.065, 11.08, 11.18, 1.35, 1.65); for (const e of [1, -1]) { const g = { at: (q, y, d = 0) => f.at(c + e * (0.33 + d), y, 0.95 + e * q) }; k.block(STONE, g, u - 0.065, u + 0.065, 11.08, 11.18, 0.08, 0.38); } }
  }
  const attic = plan(W - 0.17, H - 0.1, 0.38, H + 0.72);
  k.ledge(STONE, attic, [[0.06, 11.38], [0.06, 11.82], [0, 11.86]]); k.ledge(WALL, attic, [[0, 11.86], [0, 12.7]]);
  k.ledge(STONE, attic, [[0, 12.7], [0.04, 12.73], [0.06, 12.8], [0.18, 12.88], [0.2, 12.95], [0.2, 12.99], [0, 13.03], [0, 13.12]]); k.lid(ROOF, attic, 13.12);
  for (const f of [NORTH, SOUTH]) for (const u of [-OUTER, -INNER, INNER, OUTER]) {
    pier(STONE, f, u, [[0.33, 0.7, 13.08], [0.33, 0.7, 13.36]], { back: -0.05 });
    // An upside-down scroll on a sloping foot, in front of each step.
    pier(STONE, f, u, [[0.33, 1.2, 11.38], [0.33, 1.2, 11.68], [0.3, 1.12, 11.98]], { back: 0.6 });
    const roll = (y, d, r, h, n = 18) => { s.skin(CARVED, [-h, -h * 0.72, -h * 0.2, 0, h * 0.2, h * 0.72, h].map((q, i) => { const t = [1, 1, 0.86, 0.93, 0.86, 1, 1][i]; return Array.from({ length: n }, (_, j) => { const a = (j / n) * 2 * PI; return f.at(u + q, y + r * t * sin(a), d + r * t * cos(a)); }); }).reverse(), { base: true }); };
    roll(12.17, 0.94, 0.19, 0.3); roll(12.53, 0.82, 0.145, 0.27); pier(CARVED, f, u, [[0.27, 0.98, 12.1], [0.26, 0.86, 12.55], [0.26, 0.8, 12.68]], { back: 0.6 });
    for (const [y, d, r] of [[12.17, 0.94, 0.19], [12.53, 0.82, 0.145]]) for (const e of [1, -1]) { const g = { at: (q, v, o = 0) => f.at(u + e * ((r > 0.15 ? 0.3 : 0.27) + o), v, d - e * q) }; k.hoop(CARVED, g, [0, y], [[r, 0], [r, 0.025], [r * 0.74, 0.025], [r * 0.7, 0]], 16); k.hoop(CARVED, g, [0, y], [[r * 0.42, 0], [r * 0.3, 0.03], [0.001, 0.035]], 12); }
  }

  // ---------- Iron gates and lanterns ----------
  /** A flat iron shape seen from both sides, between two depths. */
  const iron = (f, u0, u1, y0, y1, t = 0.02) => k.block(IRON, f, u0, u1, y0, y1, -t, t), hoop = (f, u, y, r, w, n = 14) => { for (let i = 0; i < n; i++) { const p = [i, i + 1].map((q) => { const a = (q / n) * 2 * PI; return [cos(a), sin(a)]; }), c = p.map(([a, b]) => [u + a * (r + w), y + b * (r + w)]), e = p.map(([a, b]) => [u + a * r, y + b * r]); for (const [d, back] of [[0.012, false], [-0.012, true]]) { const q = [[...e[0], d], [...c[0], d], [...c[1], d], [...e[1], d]]; face(IRON, f, ...(back ? q.reverse() : q)); } } };
  const spear = (f, u, y, r = 0.035) => { const p = (h, v) => [f.at(u - h, v, h), f.at(u + h, v, h), f.at(u + h, v, -h), f.at(u - h, v, -h)]; s.skin(IRON, [p(r * 0.4, y), p(r, y + 0.07), p(0.002, y + 0.3)]); };
  // The small gates stay shut.
  for (const c of [-SIDE, SIDE]) {
    const g = { at: (u, y, d = 0) => [c + u, y, -0.8 - d * -1] };
    for (const u of [-1.33, 0, 1.33]) { iron(g, u - 0.045, u + 0.045, 0.04, 3.2, 0.045); k.turned(IRON, c + u, 0.8, [[0.075, 3.2], [0.075, 3.26], [0.03, 3.3], [0.07, 3.4], [0.02, 3.52], [0.005, 3.6]], 8); }
    for (const e of [-1, 1]) {
      const from = e < 0 ? -1.29 : 0.04, to = e < 0 ? -0.04 : 1.29;
      for (const [y, t] of [[0.12, 0.03], [0.4, 0.03], [1.02, 0.02], [2.68, 0.03], [2.96, 0.03]]) iron(g, from, to, y, y + t);
      for (let i = 1; i <= 5; i++) { const u = from + ((to - from) * i) / 6; iron(g, u - 0.014, u + 0.014, 0.08, 3.18, 0.014); spear(g, u, 3.16); }
      for (let i = 0; i < 6; i++) { const u = from + ((to - from) * (i + 0.5)) / 6; for (const y of [0.275, 2.835]) hoop(g, u, y, 0.06, 0.025, 10); }
    }
  }
  // The two large leaves stand open toward the park, under a pierced beam.
  const bar = { at: (u, y, d = 0) => [u, y, -1.1 + d] };
  for (const y of [6.27, 6.67]) iron(bar, -2.36, 2.36, y, y + 0.05, 0.04);
  for (let i = 0; i < 16; i++) { const u = -2.2 + (i * 4.4) / 15; hoop(bar, u, 6.495, 0.085, 0.035, 12); if (i < 15) { const v = u + 2.2 / 15; iron(bar, v - 0.012, v + 0.012, 6.3, 6.7, 0.012); } }
  for (const e of [-1, 1]) {
    const a = (84 * PI) / 180, g = { at: (u, y, d = 0) => [e * (2.24 - u * cos(a) + d * sin(a)), y, -1.1 + u * sin(a) + d * cos(a)] }, L = 2.18, flat = (points) => k.slab(IRON, g, points, -0.012, 0.012);
    for (const u of [0, L - 0.09]) iron(g, u, u + 0.09, 0.1, 6.2, 0.04);
    for (const u of [0.36, L - 0.4]) iron(g, u, u + 0.04, 0.2, 6.15);
    // From the ground up: a ring, the plain part with the lock, and two more rings with borders between them.
    for (const [y, t] of [[0.1, 0.1], [0.42, 0.04], [2.1, 0.05], [2.36, 0.05], [3.1, 0.05], [3.36, 0.05], [4.32, 0.05], [4.58, 0.05], [5.84, 0.05], [6.12, 0.08]]) iron(g, 0.05, L - 0.05, y, y + t, 0.03);
    iron(g, 0.09, L - 0.09, 2.41, 3.1, 0.012);
    for (const [y, n] of [[0.31, 9], [2.255, 9], [3.255, 9], [4.475, 9], [6.0, 9]]) for (let i = 0; i < n; i++) hoop(g, 0.52 + (i * (L - 1.04)) / (n - 1), y, 0.055, 0.025, 8);
    for (const u of [0.225, L - 0.225]) for (let y = 0.6; y < 5.8; y += 0.2) if (y < 2.05 || (y > 3.45 && abs(y - 4.47) > 0.16)) hoop(g, u, y, 0.06, 0.026, 8);
    for (const [y, r] of [[1.28, 0.6], [3.86, 0.38], [5.24, 0.56]]) {
      const c = L / 2; hoop(g, c, y, r, 0.05, 28); hoop(g, c, y, r * 0.68, 0.035, 24);
      for (let i = 0; i < 16; i++) { const p = [-0.13, 0, 0.13].map((q, j) => { const b = ((i + 0.5) / 16) * 2 * PI + q, o = j === 1 ? r : r * 0.73; return [c + o * cos(b), y + o * sin(b)]; }); flat([p[0], p[1], p[2]].reverse()); }
      for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) if (r > 0.4) hoop(g, c + i * 0.57, y + j * 0.53, 0.07, 0.03, 8);
      if (r === 0.56) { flat(BEAST.map(([u, v]) => [c + u, y + v])); iron(g, c - 0.36, c + 0.36, y - 0.235, y - 0.205); } else if (r > 0.5) { for (const q of [0, 60, 120]) { const b = (q * PI) / 180; s.bar(IRON, g.at(c - 0.4 * cos(b), y - 0.4 * sin(b)), g.at(c + 0.4 * cos(b), y + 0.4 * sin(b)), 0.03); } } else hoop(g, c, y, 0.12, 0.04, 12);
    }
  }
  /** A hanging lantern with six panes, from its lowest point. */
  const lantern = (x, z, y, hang) => {
    const six = (r, v) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 2 * PI; return [x + r * cos(a), v, z - r * sin(a)]; }), t = (steps, n = 8) => k.turned(IRON, x, -z, steps, n);
    t([[0.01, y - 0.14], [0.05, y - 0.08], [0.15, y]]); s.skin(LAMP, [six(0.14, y), six(0.25, y + 0.72)], { base: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; s.bar(IRON, [x + 0.145 * cos(a), y, z - 0.145 * sin(a)], [x + 0.255 * cos(a), y + 0.72, z - 0.255 * sin(a)], -0.025, 0.025); }
    t([[0.29, y + 0.7], [0.29, y + 0.76], [0.27, y + 0.79], [0.22, y + 0.92], [0.1, y + 1.02], [0.08, y + 1.06], [0.11, y + 1.1], [0.11, y + 1.2], [0.03, y + 1.24], [0.03, hang]], 12);
  };
  for (const c of [-SIDE, SIDE]) lantern(c, 0, 3.34, SMALL.y + SMALL.r - 0.05);
  for (const e of [-1, 1]) { lantern(e * 1.52, 1.0, 5.2, 6.5); s.bar(IRON, [e * 2.4, 6.3, 1.0], [e * 1.5, 6.5, 1.0], -0.05, 0.05); s.bar(IRON, [e * 2.4, 5.85, 1.0], [e * 1.95, 6.38, 1.0], -0.04, 0.04); hoop({ at: (u, y, d = 0) => [e * 2.16 + u, y, 1.0 + d] }, 0, 6.18, 0.08, 0.025, 12); }

  k.turn(TURN);
  // Carved surfaces get smooth light: every corner takes the middle direction of the faces around it.
  const list = s.sets.get(RELIEF), sum = new Map(), name = (i) => `${Math.round(list[i] * 1e4)},${Math.round(list[i + 1] * 1e4)},${Math.round(list[i + 2] * 1e4)}`, normals = [];
  for (let i = 0; i < list.length; i += 9) { const e = [0, 1, 2].map((j) => list[i + 3 + j] - list[i + j]), g = [0, 1, 2].map((j) => list[i + 6 + j] - list[i + j]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; for (const j of [0, 3, 6]) { const q = name(i + j), t = sum.get(q); if (t) for (const o of [0, 1, 2]) t[o] += n[o]; else sum.set(q, [...n]); } }
  for (let i = 0; i < list.length; i += 3) { const n = sum.get(name(i)), l = hypot(...n) || 1; normals.push(...n.map((v) => v / l)); }
  s.normals = new Map([[RELIEF, normals]]);
  return k.save();
}

/** Plain blocks hidden inside the stone on one side of the middle archway. The site takes the outer shape of each model as solid, so these keep people out of the stone and the shut side gates. */
export function core(side) {
  const out = [], [c, n] = [cos((TURN * PI) / 180), sin((TURN * PI) / 180)];
  for (const [u0, u1, deep, top] of [[BIG.r + 0.2, INNER + 0.7, H - 0.35, 10.5], [OUTER - 0.7, W - 0.25, H - 0.35, 10.5], [BIG.r + 0.3, INNER + 0.7, H - 0.9, 12.8], [OUTER - 0.7, W - 0.4, H - 0.9, 12.8], ...[INNER, OUTER].map((u) => [u - 0.45, u + 0.45, H + OUT + 0.4, 2])]) {
    const p = (i, y, j) => { const u = side * [u0, u1][i], v = [-deep, deep][j]; return [u * c - v * n, [LOW, top][y], -(u * n + v * c)]; };
    for (const f of [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]]) { const q = f.map((k) => p(...k)); for (const k of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) out.push(...q[k]); }
  }
  return glb({ sets: new Map([[STONE, out]]) });
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], arch());
else if (process.argv[2]) {
  const folder = process.argv[2], dir = mkdtempSync(join(tmpdir(), "arch-")), file = join(dir, "arch.glb"), json = (f) => JSON.parse(readFileSync(join(folder, f), "utf8"));
  const plane = project(json("place.json").center), [x, y] = plane.to({ lat: AT[0], lon: AT[1] }), a = (TURN * PI) / 180, street = groundFrom(json("scene.json").hills)([x, y]);
  const shared = { building: "w41772567", name: "Marble Arch", by: "jasoncartwright", at: AT, source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme" };
  writeFileSync(file, arch());
  await addLandmark(folder, file, {
    ...shared, id: "marble-arch",
    // With a road, people can walk through a model, as through the towers of a bridge. This one is the path under the middle archway, level with the ground.
    road: { height: Math.round((street + 0.2) * 100) / 100, width: 4.4, ends: [-H, H].map((v) => { const { lat, lon } = plane.from([x - 2 * v * sin(a), y + 2 * v * cos(a)]); return [lat, lon].map((n) => Math.round(n * 1e6) / 1e6); }) },
    notes: "Drawn in site/scripts/art/marble-arch.mjs. Place, direction, size and height measured from the Environment Agency's laser scans of 2012 (0.5 m) and 12 December 2020 (1 m). Levels, archways, columns and panels measured from open photos matched to the scan, good to about 10 cm. The carved figures and the gates are simplified. The large gates are drawn open, although they are sometimes shut. \"road\" lets people walk through the middle archway.",
  }, console.log);
  for (const [side, where] of [[-1, "west"], [1, "east"]]) {
    writeFileSync(file, core(side));
    await addLandmark(folder, file, { ...shared, id: `marble-arch-${where}`, partly: true, notes: `Plain blocks hidden inside the ${where} side of the arch, so people who roam can't walk through its stone. Made by site/scripts/art/marble-arch.mjs.` });
  }
  rmSync(dir, { recursive: true });
}
