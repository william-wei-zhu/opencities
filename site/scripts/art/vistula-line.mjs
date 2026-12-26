// The left bank of the Vistula in Warsaw as one long line, for vistula-ground.mjs and vistula-boulevards.mjs.
// A spot is `s` meters along the water's edge, from the Citadel in the north to Cypel Czerniakowski in the south, and `t` meters toward the water, so land is below zero.
// vistula-boulevards.json holds the line, the top edge of the embankment (`crest`) and the inner edge of the promenade (`inner`), every 8 m. They are read from the survey office's 1 m ground heights of 2025 and its aerial photo of spring 2025 (GUGiK).
import { readFileSync } from "node:fs";

const { max, min, hypot, floor } = Math, STEP = 8, CELL = 60;
export const D = JSON.parse(readFileSync(new URL("vistula-boulevards.json", import.meta.url), "utf8"));
export const axis = Array.from({ length: D.axis.length / 2 }, (_, i) => [D.axis[i * 2], D.axis[i * 2 + 1]]), LONG = (axis.length - 1) * STEP;
/** Straight on at every point of the line: along it, and toward the water, which is on its left. */
const ways = axis.map((_, i) => { const a = axis[max(0, i - 1)], b = axis[min(axis.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
const between = (list, s) => { const k = max(0, min(list.length - 1.001, s / STEP)), i = floor(k), u = k - i; return list[i] * (1 - u) + list[i + 1] * u; };
export const crest = (s) => between(D.crest, s), inner = (s) => between(D.inner, s);
/** Reads a value from [s, value] pairs, in straight lines. */
export const read = (list, s) => { for (let i = 1; i < list.length; i++) if (s <= list[i][0]) { const [a, v] = list[i - 1], [b, w] = list[i]; return v + (w - v) * max(0, (s - a) / (b - a || 1)); } return list.at(-1)[1]; };

/** Meters east and north of the map's center. */
export function spot(s, t) {
  const k = max(0, min(axis.length - 1.001, s / STEP)), i = floor(k), u = k - i, over = s - k * STEP, [a, b] = [axis[i], axis[i + 1]], [c, d] = [ways[i], ways[i + 1]], x = c[0] + (d[0] - c[0]) * u, y = c[1] + (d[1] - c[1]) * u, l = hypot(x, y);
  return [a[0] + (b[0] - a[0]) * u + (x * over - y * t) / l, a[1] + (b[1] - a[1]) * u + (y * over + x * t) / l];
}
const cells = new Map();
axis.forEach(([x, y], i) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = `${floor(x / CELL) + a},${floor(y / CELL) + b}`; cells.set(k, [...(cells.get(k) ?? []), i]); } });
/** The way back: [s, t] of a spot, or null when it is more than about 100 m from the bank. */
export function onBank([x, y]) {
  const near = cells.get(`${floor(x / CELL)},${floor(y / CELL)}`);
  if (!near) return null;
  let i = near[0], least = Infinity;
  for (const k of near) { const d = hypot(x - axis[k][0], y - axis[k][1]); if (d < least) [i, least] = [k, d]; }
  // Two rounds are enough, because the bank bends gently.
  let s = i * STEP, t = 0;
  for (let round = 0; round < 6; round++) { const [a, b] = spot(s, t), [c, d] = spot(s + 0.5, t), [e, f] = spot(s, t + 0.5), m = [(c - a) * 2, (d - b) * 2, (e - a) * 2, (f - b) * 2], det = m[0] * m[3] - m[1] * m[2], dx = x - a, dy = y - b; s += (dx * m[3] - dy * m[2]) / det; t += (m[0] * dy - m[1] * dx) / det; }
  return s > -3 && s < LONG + 3 ? [s, t] : null;
}

/** Where the promenade ends in an upright wall: from, to, and how high the foot of that wall is above the sea. */
export const WALLS = [[812, 1440, 79], [1440, 1505, 80.2], [1505, 1862, 78], [1978, 2158, 78.1], [2236, 2306, 80.3], [2640, 2790, 79.9]];
export const wallAt = (s) => WALLS.find(([a, b]) => s >= a && s < b);
/** Where the outer edge of the lower quay lies. */
export const quayEdge = (s) => read([[812, -13], [830, -10], [846, 3], [928, 4], [934, -12], [950, -12.5], [976, -5.5], [1000, -1.5], [1016, -0.4], [1505, -0.4], [1550, -0.6], [1590, -1.1], [1700, -0.6], [1712, 3.4], [1724, 3.4], [1745, -0.4], [1866, -0.4]], s);
/** Stepped stone between the promenade and the water: how far out its lowest step lies. */
const FOOT = [[0, -5], [200, -9.5], [400, -11.5], [520, -11], [640, -10.7], [740, -9], [762, -8.5], [1866, -2], [2306, -2], [2308, -4], [2470, -5], [2600, -3], [2638, -0.5], [2788, -0.5], [2790, -7], [3000, -7], [3140, -4.5], [3250, -4], [3345, -6], [3400, -7.5], [3600, -8.5], [3750, -8.5], [3950, -7.5], [4060, -5.5], [4136, -4.5]];
export const STEPS = [[2, 762], [1880, 1978], [2158, 2790], [2790, 3352], [3394, 4134]];
export const foot = (s) => read(FOOT, s), stepsAt = (s) => STEPS.some(([a, b]) => s >= a && s <= b);
/** How high the promenade is above the sea. It is nearly flat; where the bank behind it rises, a low wall holds that back. */
export function promenade(s, t) {
  const c = crest(s), w = inner(s), top = between(D.top, s), mid = max(top - 0.3, min(top + 0.6, between(D.mid, s))), back = max(mid - 0.2, min(mid + 0.5, between(D.back, s))), u = max(0, min(1, (c - t) / max(1, c - w)));
  return u < 0.5 ? top + (mid - top) * u * 2 : mid + (back - mid) * (u * 2 - 1);
}
/** How far behind the promenade the model draws the bank itself. */
export const BEHIND = 6;
/** How high the lowest step is. */
export const footHeight = (s) => max(77.6, min(between(D.low, s), 80));
/** Rocks run from the lowest step into the water: how far out they end, and how high they are. */
export const SHORE = 1.6;
export const shoreAt = (s, t) => { const a = foot(s), y = footHeight(s) - 0.35; return y + (76.55 - y) * max(0, min(1, (t - a) / (SHORE - a))); };
/** The map's ground is cut away under what vistula-boulevards.mjs builds there: heights above the sea, `v` before and after. */
export function carved(p, v, water) {
  const q = onBank(p);
  if (!q || q[0] < 2 || q[0] > LONG - 2) return v;
  const [s, t] = q, wall = wallAt(s), edge = crest(s), low = foot(s), stepped = stepsAt(s);
  if (t > inner(s) - BEHIND + 1 && t <= edge - (wall ? 4 : 1.5)) return min(v, promenade(s, max(t, inner(s))) - 0.25);
  // A wall has no slope in front of it, so the ground drops to the water a few meters before its edge, under the quay.
  if (wall && t > edge - 4) v = min(v, max(water, wall[0] === 1978 ? wall[2] + (76.5 - wall[2]) * max(0, min(1, (t - edge) / (SHORE - edge))) - 0.35 : !stepped && t > quayEdge(s) - 4 ? water : wall[2] - 0.2));
  if (stepped && t > edge - 1.5 && t < low + 1) { const u = max(0, min(1, (t - edge) / max(0.5, low - edge))), top = wall ? wall[2] : promenade(s, edge); v = min(v, max(water, top + (footHeight(s) - top) * u - 0.4)); }
  if (stepped && t >= low && t < SHORE + 3) v = min(v, max(water, shoreAt(s, min(t, SHORE)) - 0.35));
  return v;
}
