// County Hall in London, drawn in code: Ralph Knott's building of 1911 to 1933, with the crescent on the river, the four fronts, the copper turret and the courts.
// Walls, roofs, chimneys and courts are measured from the Environment Agency's laser scan of 12 December 2020 (National LIDAR Programme, first return, 1 m).
// The river front was straightened from two openly licensed photos, whose camera was found from chimneys that the scan knows. That gave its floors, windows and columns.
// The other fronts follow the same floors, with their bays counted in open photos. Sculpture is simplified, and parts smaller than about half a meter are estimated.
// Run with: node site/scripts/art/county-hall.mjs places/gb/london
// Or save it as a file: node site/scripts/art/county-hall.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { masonry } from "./masonry.mjs";

const { PI, cos, sin, hypot, sqrt, max, abs } = Math;
/** Plans are [east, north] in meters on Britain's National Grid, counted from 530600, 179600. Heights are meters above the sea.
 *  SPOT is AT on that grid, turned with OSTN15. The grid itself is turned 1.472 degrees here. */
const SPOT = [60, 195], AT = [51.501998, -0.118901], GRID = 1.472, FOOT = 1.6;

// The far-away version keeps 18 colors, so the whole building uses no more than that.
const STONE = "ashlar #d8d2c4", BAND = "stone #d8d2c4", TRIM = "stone #dfdacd", GRANITE = "stone #b0aa9f", COURT = "stone #cdc6b6", TILE = "slate #573b2e", COPPER = "copper #7fbfa3", GREEN = "copper #8fcab0", LEAD = "lead #83827f", GLASS = "glass #39434b", WHITE = "paint #efece3", DARK = "metal #33302e", PIPE = "metal #2b2c2e", PAVING = "stone #a9a297", GOLD = "gold #c9a04a";

/** Floors, from the straightened photos: [bottom, top] of each row of windows. */
const LEDGE = 10.5, GROUND = [6.95, 9.2], FIRST = [10.65, 13.85], SECOND = [15.7, 18.15], THIRD = [19.5, 21.6], STRING = [22.75, 23.1], ATTIC = [23.25, 24.95], EAVE = 27.2;
/** The roof climbs from just inside the wall to a ridge, then drops to a flat roof. Meters inside the wall, and heights. */
const FOLD = [0.35, 6.15, 7.6], RIDGE = 38.1, FLAT = 36.1, slopeAt = (z) => -(FOLD[0] + ((z - EAVE) * (FOLD[1] - FOLD[0])) / (RIDGE - EAVE));

/** The crescent: a circle, and a frame whose first axis runs from its middle through the turret. */
const C = [3.9, 199.8], TILT = (-6.2 * PI) / 180, E = [cos(TILT), sin(TILT)], N = [-sin(TILT), cos(TILT)], pq = (p, q) => [C[0] + E[0] * p + N[0] * q, C[1] + E[1] * p + N[1] * q];
const around = (r, degrees) => pq(r * cos((degrees * PI) / 180), r * sin((degrees * PI) / 180));
/** From one column to the next, in degrees. Sixteen columns stand on both sides of a double bay. */
const STEP = 7.44;

/** A wall from one corner to the next, with the outside on the right. `at(s, y, d)` is s meters along it as seen from outside, and d meters out. */
function side(a, b, out = 0) {
  const long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], o = [a[0] + t[1] * out, a[1] - t[0] * out];
  return { long, t, plan: (s, d = 0) => [o[0] + t[0] * s + t[1] * d, o[1] + t[1] * s - t[0] * d], at: (s, y, d = 0) => [o[0] + t[0] * s + t[1] * d, y, -(o[1] + t[1] * s - t[0] * d)] };
}
/** Where two walls would meet, each moved outward by some meters. */
function meet(f, g, d = 0, e = d) {
  const [a, b] = [f.plan(0, d), g.plan(0, e)], k = f.t[0] * g.t[1] - f.t[1] * g.t[0], s = ((b[0] - a[0]) * g.t[1] - (b[1] - a[1]) * g.t[0]) / k;
  return [a[0] + f.t[0] * s, a[1] + f.t[1] * s];
}
/** How far along the first wall the second one crosses it. */
const crossing = (f, g) => alongside(f, meet(f, g));
/** How far along a wall a point lies. */
const alongside = (f, [x, y]) => { const [a, b] = f.plan(0); return (x - a) * f.t[0] + (y - b) * f.t[1]; };

const LETTERS = { A: [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], L: [[0, 6, 0, 0, 3.2, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 3, 0, 4, 1, 4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], U: [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]], Y: [[0, 6, 2, 3, 4, 6], [2, 3, 2, 0]] };

export function countyHall() {
  const k = masonry(), { s } = k, up = ([x, y], z) => [x, z, -y];
  /** A flat piece that faces a direction, whichever way its corners run. */
  const face = (m, dir, ...p) => {
    const u = p[1].map((v, i) => v - p[0][i]), w = p[2].map((v, i) => v - p[0][i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], q = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0 ? [...p].reverse() : p;
    for (let i = 1; i + 1 < q.length; i++) s.tri(m, q[0], q[i], q[i + 1]);
  };
  const UP = [0, 1, 0], roof = (m, ...p) => face(m, UP, ...p);
  /** A flat roof or floor with holes in it. */
  const floor = (m, plan, z, holes = []) => {
    const v = (l) => l.map((p) => new Vector2(...p)), a = left(plan) ? plan : [...plan].reverse(), h = holes.map((l) => (left(l) ? [...l].reverse() : l)), list = [a, ...h].flat();
    for (const t of ShapeUtils.triangulateShape(v(a), h.map(v))) roof(m, ...t.map((i) => up(list[i], z)));
  };
  const bar = (m, a, b, w, h = w) => s.bar(m, a, b, -w, h);
  const curb = (m, f, a, b, y0, y1, d0, d1) => { k.block(m, f, a, b, y0, y1, d0, d1); s.quad(m, f.at(b, y0, d0), f.at(a, y0, d0), f.at(a, y1, d0), f.at(b, y1, d0)); };
  /** A block turned to any angle: `a` meters along the angle and `b` across it. */
  const block = (m, [x, y], turn, a, b, z0, z1) => { const c = cos(turn), d = sin(turn), ring = (z) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => up([x + (u * c - v * d) / 2, y + (u * d + v * c) / 2], z)); s.skin(m, [ring(z0), ring(z1)]); };
  /** Whether a plan runs counterclockwise from above, with its outside on the right. */
  const left = (l) => l.reduce((t, [x, y], i) => t + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0) > 0;
  const plansides = (plan) => plan.map((a, i) => side(a, plan[(i + 1) % plan.length]));
  const prism = (wall, top, given, z0, z1) => { const plan = left(given) ? given : [...given].reverse(); for (const f of plansides(plan)) k.pane(wall, f, 0, f.long, z0, z1, 0); k.lid(top, plan, z1); };

  // ---------- Parts of a front ----------
  const sash = (f, cols, rows) => (h, e) => {
    k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e);
    const o = e + 0.05, t = 0.09;
    for (const [a, b] of [[h.u0, h.u0 + t], [h.u1 - t, h.u1]]) k.pane(WHITE, f, a, b, h.y0, h.y1, o);
    for (const [a, b] of [[h.y0, h.y0 + t], [h.y1 - t, h.y1]]) k.pane(WHITE, f, h.u0 + t, h.u1 - t, a, b, o);
    for (let i = 1; i < cols; i++) { const u = h.u0 + ((h.u1 - h.u0) * i) / cols; k.pane(WHITE, f, u - 0.03, u + 0.03, h.y0 + t, h.y1 - t, o); }
    for (let i = 1; i < rows; i++) { const y = h.y0 + ((h.y1 - h.y0) * i) / rows; k.pane(WHITE, f, h.u0 + t, h.u1 - t, y - 0.03, y + 0.03, o); }
  };
  const window = (f, c, w, [y0, y1], cols = 4, rows = 5, more = {}) => ({ u0: c - w / 2, u1: c + w / 2, y0, y1, deep: 0.42, fill: sash(f, cols, rows), ...more });
  /** Bands of stone with grooves between them. They stop at openings, and follow an arch. */
  const courses = (m, f, a, b, y0, y1, d = 0, holes = [], pitch = 0.46, out = 0.07) => {
    const n = max(1, Math.round((y1 - y0) / pitch)), h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const lo = y0 + i * h + 0.05, hi = y0 + (i + 1) * h - 0.05, mid = (lo + hi) / 2;
      const cuts = holes.filter((o) => o.y0 < hi && o.y1 > lo).map((o) => { const r = (o.u1 - o.u0) / 2, c = (o.u0 + o.u1) / 2, spring = o.y1 - r, w = o.arch && mid > spring ? sqrt(max(0, r * r - (mid - spring) ** 2)) : r; return [c - w, c + w]; }).sort((p, q) => p[0] - q[0]);
      let u = a;
      for (const [p, q] of [...cuts, [b, b]]) { if (p - u > 0.12) k.block(m, f, u, p, lo, hi, d, d + out); u = max(u, q); }
    }
  };
  /** A long strip with the same outline from end to end. At a corner each end is cut at an angle, so two of them meet: `ends` says how much, 0 for a straight cut and 1 for a right angle. */
  const run = (m, f, a, b, steps, [p, q] = [0, 0]) => { for (let i = 0; i + 1 < steps.length; i++) { const [[d, y], [e, z]] = [steps[i], steps[i + 1]]; s.quad(m, f.at(a - d * p, y, d), f.at(b + d * q, y, d), f.at(b + e * q, z, e), f.at(a - e * p, z, e)); } };
  const CORNICE = [[0.1, 25.25], [0.1, 25.5], [0.5, 25.62], [0.55, 26.0], [0.95, 26.2], [0.95, 26.75], [0.12, 26.92], [0.12, EAVE], [-0.5, EAVE + 0.01]];
  const moved = (f, d) => (d ? { ...f, plan: (s, e = 0) => f.plan(s, e + d), at: (s, y, e = 0) => f.at(s, y, e + d) } : f);
  const cornice = (f, a, b, d = 0, ends) => { run(TRIM, moved(f, d), a, b, CORNICE, ends); k.row(TRIM, f, a, b, 0.95, 0.5, 25.28, 25.55, d, d + 0.38); };
  const ledge = (f, a, b, d = 0, ends) => run(TRIM, moved(f, d), a, b, [[-0.1, 9.95], [0.32, 9.95], [0.32, LEDGE], [-0.1, LEDGE]], ends);
  /** An arched hood with a large keystone, over the windows of the main floor. */
  const hood = (f, c, d = 0) => {
    k.hoop(TRIM, f, [c, 14.35], [[1.12, d], [1.12, d + 0.24], [0.88, d + 0.24], [0.88, d]], 10, 0, 0.5);
    k.slab(TRIM, f, [[c - 0.36, 13.85], [c + 0.36, 13.85], [c + 0.6, 14.85], [c - 0.6, 14.85]], d, d + 0.24);
  };
  const dormer = (f, c, w, z0, z1, d0, cols, { gable = false, rows = 4 } = {}) => {
    const back = slopeAt(z1) - 0.2, a = c - w / 2, b = c + w / 2;
    k.wall(COPPER, f, a, b, z0, z1, d0, [{ ...window(f, c, w - 0.42, [z0 + 0.12, z1 - 0.32], cols, rows), deep: 0.08 }]);
    s.quad(COPPER, f.at(b, z0, d0), f.at(b, z0, back), f.at(b, z1, back), f.at(b, z1, d0)); s.quad(COPPER, f.at(a, z0, back), f.at(a, z0, d0), f.at(a, z1, d0), f.at(a, z1, back));
    k.block(GREEN, f, a - 0.18, b + 0.18, z1, z1 + 0.28, back, d0 + 0.2);
    if (gable) k.slab(GREEN, f, [[a - 0.2, z1 + 0.2], [b + 0.2, z1 + 0.2], [c, z1 + 0.95]], back, d0 + 0.2);
  };
  const lowDormer = (f, c, wide = 1.95) => dormer(f, c, wide, EAVE - 0.1, 29.45, -0.55, wide > 2.4 ? 5 : 4), highDormer = (f, c) => dormer(f, c, 1.5, 30.05, 32.0, slopeAt(30.05) + 0.12, 3);
  const pipe = (f, u, d = 0) => { k.block(PIPE, f, u - 0.09, u + 0.09, 6.7, 24.4, d, d + 0.2); k.block(PIPE, f, u - 0.3, u + 0.3, 24.3, 24.95, d, d + 0.42); };

  /** A length of front with the same five floors in every bay. `small` lists narrow bays, `bare` bays without the lower floors, `rustic` draws grooves up the whole wall. */
  const wing = (f, a, b, bays, { small = [], bare = [], rustic = false, basement = false, doors = [], pipes = [], low = bays, high = [], ends } = {}) => {
    const w = (c, l) => (small.includes(c) ? l * 0.72 : l), cols = (c) => (small.includes(c) ? 3 : 4), full = bays.filter((c) => !bare.includes(c));
    const ground = full.map((c) => (doors.includes(c) ? { u0: c - 0.95, u1: c + 0.95, y0: 5.6, y1: 9.3, deep: 0.5, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) } : window(f, c, w(c, 1.6), GROUND, cols(c), 5)));
    k.wall(STONE, f, a, b, 6.7, 9.95, 0, ground.map((h) => ({ ...h, y0: max(h.y0, 6.7) })));
    courses(STONE, f, a, b, 6.75, 9.8, 0, ground, 1.02, 0.12);
    k.block(GRANITE, f, a, b, FOOT, 6.7, -0.2, 0.18); for (const c of doors) k.pane(DARK, f, c - 0.95, c + 0.95, FOOT, 6.75, 0.2);
    if (basement) for (const c of full) if (!doors.includes(c)) k.pane(DARK, f, c - 0.75, c + 0.75, 4.75, 5.5, 0.2);
    ledge(f, a, b, 0, ends);
    const main = full.map((c) => window(f, c, w(c, 1.5), FIRST, cols(c), 6)), upper = bays.flatMap((c) => [window(f, c, w(c, 1.55), SECOND, cols(c), 5), window(f, c, w(c, 1.62), THIRD, cols(c), 4)]);
    k.wall(STONE, f, a, b, LEDGE, STRING[0], 0, [...main, ...upper]);
    if (rustic) courses(STONE, f, a, b, LEDGE + 0.1, STRING[0], 0, [...main, ...upper]);
    else {
      k.block(TRIM, f, a, b, 14.38, 14.56, 0, 0.14);
      const edges = [a + 0.1, ...full.flatMap((c) => [c - 1.02, c + 1.02]), b - 0.1];
      for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 0.5 && edges[i + 1] - edges[i] < 4) for (let j = 0; j < 4; j++) k.block(STONE, f, edges[i], edges[i + 1], 10.7 + j * 0.9, 11.35 + j * 0.9, 0, 0.07);
      for (const c of full) small.includes(c) ? k.block(TRIM, f, c - 0.85, c + 0.85, 13.85, 14.1, 0, 0.12) : hood(f, c);
    }
    for (const c of bays) for (const [y, l] of [[SECOND[0], 1.95], [THIRD[0], 2]]) k.block(TRIM, f, c - w(c, l) / 2, c + w(c, l) / 2, y - 0.17, y, 0, 0.14);
    k.block(TRIM, f, a, b, ...STRING, 0, 0.2);
    const attic = bays.map((c) => window(f, c, w(c, 1.65), ATTIC, cols(c), 3));
    k.wall(STONE, f, a, b, STRING[1], 25.3, 0, attic);
    const gaps = [a, ...bays.flatMap((c) => [c - 1.05, c + 1.05]), b];
    for (let i = 0; i < gaps.length; i += 2) if (gaps[i + 1] - gaps[i] > 0.4) for (const [y0, y1] of [[23.25, 24.05], [24.15, 24.95]]) k.block(STONE, f, gaps[i], gaps[i + 1], y0, y1, 0, 0.1);
    cornice(f, a, b, 0, ends);
    for (const c of low) lowDormer(f, c); for (const c of high) highDormer(f, c); for (const u of pipes) pipe(f, u);
  };

  /** Three windows side by side over two floors, with stone posts and dark panels between the floors. */
  const triple = (f, c, d, y0 = 15.6, y1 = 21.5, [mid, edge] = [1.3, 0.85], blank = [18.3, 19.4]) => {
    const post = 0.42, list = [[c - mid / 2 - post - edge, edge, 3], [c - mid / 2, mid, 4], [c + mid / 2 + post, edge, 3]];
    for (const [u, w, n] of list) { for (const [a, b] of [[y0, blank[0]], [blank[1], y1]]) sash(f, n, 5)({ u0: u, u1: u + w, y0: a, y1: b }, d + 0.02); k.pane(DARK, f, u, u + w, blank[0], blank[1], d + 0.04); }
    for (const u of [c - mid / 2 - post, c + mid / 2]) k.block(TRIM, f, u, u + post, y0, y1, d, d + 0.3);
    k.block(TRIM, f, list[0][0] - 0.2, list[2][0] + edge + 0.2, y0 - 0.25, y0, d, d + 0.3);
  };
  /** A seated or standing figure, as a few rounded shapes. */
  const figure = (f, c, y, d, size = 1) => {
    const [x, , z] = f.at(c, 0, d), g = (u, list) => { const [a, , b] = f.at(c + u, 0, d); k.turned(TRIM, a, -b, list.map(([r, h]) => [r * size, y + h * size]), 8); };
    k.turned(TRIM, x, -z, [[0.75, 0], [0.7, 0.5], [0.5, 1.2], [0.52, 1.8], [0.2, 2.15], [0.24, 2.35], [0.2, 2.65], [0.02, 2.75]].map(([r, h]) => [r * size, y + h * size]), 10);
    for (const u of [-0.6, 0.6]) g(u * size, [[0.3, 0], [0.32, 0.8], [0.16, 1.5], [0.02, 1.7]]);
  };
  const pediment = (f, c, y, w, high, d0, d1) => { k.block(TRIM, f, c - w / 2, c + w / 2, y, y + 0.22, d0, d1); k.slab(TRIM, f, [[c - w / 2 - 0.1, y + 0.2], [c + w / 2 + 0.1, y + 0.2], [c, y + high]], d0, d1 - 0.05); };
  const urn = (f, c, d) => { const [x, , z] = f.at(c, 0, d); k.block(TRIM, f, c - 1.25, c + 1.25, EAVE - 0.05, 27.55, d - 0.9, d + 0.9); k.turned(TRIM, x, -z, [[1.05, 27.5], [1.0, 27.8], [0.72, 27.95], [0.98, 28.25], [0.9, 28.7], [0.5, 29.05], [0.16, 29.15], [0.22, 29.35], [0.03, 29.6]], 12); };

  /** The projecting end of a front, with one tall arch. */
  const OUT = 1.25;
  const pavilion = (f, c, half = 5.2, { flank = false, back = true } = {}) => {
    const a = c - half, b = c + half, r = 2.08, arch = { u0: c - r, u1: c + r, y0: 10.55, y1: 21.75, arch: true, deep: 1.05, side: STONE, fill: () => {} };
    const e = OUT - 1.05, extra = flank ? [c - 4.35, c + 4.35] : [], holes = [arch, ...extra.flatMap((u) => [window(f, u, 1.0, FIRST, 3, 6), window(f, u, 1.05, SECOND, 3, 5), window(f, u, 1.05, THIRD, 3, 4)])];
    for (const [u, g] of [[a, side(f.plan(a), f.plan(a, OUT))], [b, side(f.plan(b, OUT), f.plan(b))]]) { k.pane(STONE, g, 0, OUT, LEDGE, 25.3, 0); courses(BAND, g, 0, OUT, LEDGE + 0.1, STRING[0], 0, [], 0.46, 0.12); k.pane(GRANITE, g, 0, OUT, FOOT, 6.7, 0); k.pane(STONE, g, 0, OUT, 6.7, 9.95, 0); const ends = u === a ? [0, 1] : [1, 0]; ledge(g, 0, OUT, 0, ends); k.block(TRIM, g, 0, OUT, ...STRING, 0, 0.2); cornice(g, 0, OUT, 0, ends); }
    k.wall(STONE, f, a, b, LEDGE, STRING[0], OUT, holes); courses(BAND, f, a, b, LEDGE + 0.1, STRING[0], OUT, holes, 0.46, 0.12);
    // The arch stones, and a keystone that reaches the attic window.
    k.hoop(TRIM, f, [c, arch.y1 - r], [[r + 0.85, OUT], [r + 0.85, OUT + 0.14], [r, OUT + 0.14], [r, OUT]], 20, 0, 0.5); k.slab(TRIM, f, [[c - 0.55, 21.7], [c + 0.55, 21.7], [c + 1.0, 23.2], [c - 1.0, 23.2]], OUT, OUT + 0.32);
    k.pane(STONE, f, c - r, c + r, 10.5, 21.8, e);
    sash(f, 4, 6)({ u0: c - 0.72, u1: c + 0.72, y0: FIRST[0], y1: FIRST[1] }, e + 0.03); for (const u of [-1.62, 1.62]) sash(f, 2, 6)({ u0: c + u - 0.26, u1: c + u + 0.26, y0: FIRST[0], y1: FIRST[1] }, e + 0.03);
    for (const u of [-1.05, 1.05]) k.block(TRIM, f, c + u - 0.2, c + u + 0.2, 10.5, 14.1, e, e + 0.3);
    pediment(f, c, 14.1, 2.9, 1.0, e, e + 0.75); triple(f, c, e, 15.7, 21.4, [1.25, 0.8]); figure(f, c, 14.9, e + 0.55, 0.95);
    k.wall(STONE, f, a, b, 6.7, 9.95, OUT, []); const door = { u0: c - 2.1, u1: c + 2.1, y0: 6.7, y1: 9.1 }; courses(STONE, f, a, b, 6.75, 9.8, OUT, [door], 1.02, 0.12);
    k.block(GRANITE, f, a - 0.1, b + 0.1, FOOT, 6.7, OUT - 0.2, OUT + 0.15);
    k.slab(DARK, f, [[c - 2.1, FOOT], [c + 2.1, FOOT], [c + 2.1, 8.6], [c + 1.1, 9.1], [c - 1.1, 9.1], [c - 2.1, 8.6]], OUT, OUT + 0.17); k.slab(TRIM, f, [[c - 0.55, 9.1], [c + 0.55, 9.1], [c + 0.95, 10.3], [c - 0.95, 10.3]], OUT, OUT + 0.4);
    ledge(f, a, b, OUT, [1, 1]); k.block(TRIM, f, a - 0.1, b + 0.1, ...STRING, OUT, OUT + 0.2);
    const top = [window(f, c, 2.9, ATTIC, 7, 3), ...extra.map((u) => window(f, u, 1.1, ATTIC, 3, 3))]; k.wall(STONE, f, a, b, STRING[1], 25.3, OUT, top); courses(BAND, f, a, b, 23.2, 25.0, OUT, [{ ...top[0], u0: c - 1.95, u1: c + 1.95 }, ...top.slice(1)], 0.9);
    for (const u of [-1.7, 1.7]) k.block(TRIM, f, c + u - 0.22, c + u + 0.22, 23.2, 25.1, OUT, OUT + 0.35);
    cornice(f, a, b, OUT, [1, 1]); s.quad(LEAD, f.at(a, EAVE, OUT), f.at(b, EAVE, OUT), f.at(b, EAVE + 0.02, -0.6), f.at(a, EAVE + 0.02, -0.6));
    for (const u of [c - 3.95, c + 3.95]) urn(f, u, 0.35); dormer(f, c, 2.2, EAVE, 29.1, -0.45, 4, { gable: true }); if (back) highDormer(f, c - 2.9);
  };

  /** An Ionic column, or a flat pier with the same capital. */
  const column = (f, u, d, [y0, y1] = [LEDGE + 0.05, 23.2], r = 0.82) => {
    const [x, , z] = f.at(u, 0, d);
    k.block(TRIM, f, u - r * 1.35, u + r * 1.35, y0, y0 + 0.2, d - r * 1.35, d + r * 1.35);
    k.turned(TRIM, x, -z, [[r * 1.3, y0 + 0.2], [r * 1.3, y0 + 0.36], [r * 1.12, y0 + 0.45], [r * 1.18, y0 + 0.6], [r * 1.02, y0 + 0.7], [r, y0 + 0.8], [r * 0.99, y0 + 4], [r * 0.86, y1 - 0.85], [r * 0.95, y1 - 0.75]], 18); capital(f, u, d, y1, r);
  };
  function capital(f, u, d, y1, r) {
    k.block(TRIM, f, u - r * 1.1, u + r * 1.1, y1 - 0.72, y1 - 0.25, d - r, d + r * 0.92); k.block(TRIM, f, u - r * 1.15, u + r * 1.15, y1 - 0.25, y1, d - r, d + r * 1.05);
    for (const e of [-1, 1]) { k.hoop(TRIM, f, [u + e * r * 1.08, y1 - 0.6], [[0.4, d - r * 0.4], [0.4, d + r * 1.02], [0.26, d + r * 1.02], [0.24, d + r * 0.9], [0.12, d + r * 0.9], [0.1, d + r * 1.05], [0.01, d + r * 1.05]], 12); }
  }
  /** Beam, rounded frieze and cornice over columns. */
  const BEAM = [[-0.15, 23.2], [0, 23.2], [0, 23.55], [0.08, 23.6], [0.08, 23.9], [0.02, 23.95], [0.2, 24.15], [0.26, 24.5], [0.2, 24.85], [0.05, 25.0]];
  const beam = (f, a, b, ends) => { run(TRIM, f, a, b, [...BEAM, [0.05, 25.3]], ends); cornice(f, a, b, 0, ends); };
  /** The top of a tower, a little behind its front. */
  const crown = (f, high, ends) => run(TRIM, f, 0, f.long, [[-0.35, high - 0.95], [-0.05, high - 0.75], [0, high - 0.35], [-0.35, high - 0.25], [-0.35, high], [-1.2, high]], ends);

  /** The four towers beside the crescent and the portico: two columns between grooved piers, and an arch through the attic. */
  const tower = (f, ends, high = 32.3) => {
    const L = f.long, c = L / 2, half = 4.4, IN = -1.7, a = c - half, b = c + half;
    for (const [u, w] of [[0, a], [b, L]]) { k.pane(STONE, f, u, w, LEDGE, 23.2, 0); courses(STONE, f, u, w, LEDGE + 0.1, 23.1, 0); }
    s.quad(STONE, f.at(a, LEDGE, 0), f.at(a, LEDGE, IN), f.at(a, 25.3, IN), f.at(a, 25.3, 0)); s.quad(STONE, f.at(b, LEDGE, IN), f.at(b, LEDGE, 0), f.at(b, 25.3, 0), f.at(b, 25.3, IN)); s.quad(TRIM, f.at(a, LEDGE, 0.1), f.at(b, LEDGE, 0.1), f.at(b, LEDGE, IN), f.at(a, LEDGE, IN));
    k.pane(STONE, f, a, b, LEDGE, 25.3, IN);
    for (const u of [c - 3.05, c + 3.05]) column(f, u, -0.8);
    sash(f, 3, 5)({ u0: c - 0.75, u1: c + 0.75, y0: 10.7, y1: 13.8 }, IN + 0.05); for (const u of [-1.05, 1.05]) k.block(TRIM, f, c + u - 0.25, c + u + 0.25, LEDGE, 14.1, IN, IN + 0.35);
    pediment(f, c, 14.1, 3, 1.05, IN, IN + 0.8); triple(f, c, IN, 15.7, 21.4, [1.2, 0.78]); figure(f, c, 15.0, IN + 0.55, 0.95);
    sash(f, 6, 3)({ u0: c - 1.15, u1: c + 1.15, y0: 23.3, y1: 24.9 }, IN + 0.05);
    for (const [u, w, cut] of [[0, c - 1.75, [ends[0], 0]], [c + 1.75, L, [0, ends[1]]]]) { beam(f, u, w, cut); s.quad(TRIM, f.at(u, 23.2, IN), f.at(w, 23.2, IN), f.at(w, 23.2, 0), f.at(u, 23.2, 0)); }
    s.quad(TRIM, f.at(c - 1.75, 23.2, IN), f.at(c - 1.75, 23.2, 0), f.at(c - 1.75, 25.3, 0), f.at(c - 1.75, 25.3, IN)); s.quad(TRIM, f.at(c + 1.75, 23.2, 0), f.at(c + 1.75, 23.2, IN), f.at(c + 1.75, 25.3, IN), f.at(c + 1.75, 25.3, 0)); s.quad(TRIM, f.at(c - 1.75, 25.27, IN), f.at(c + 1.75, 25.27, IN), f.at(c + 1.75, 25.27, 0.1), f.at(c - 1.75, 25.27, 0.1));
    cornice(f, c - 1.75, c + 1.75);
    // The attic, set back a little, with its arch.
    const r = 2.45, hole = { u0: c - r, u1: c + r, y0: 27.1, y1: 29.95, arch: true, deep: 1.7, side: TRIM, fill: (h, e) => { k.pane(STONE, f, h.u0, h.u1, h.y0, h.y1, e); const g = 1.6; k.hoop(WHITE, f, [c, 27.3], [[g + 0.16, e], [g + 0.16, e + 0.12], [g, e + 0.12]], 14, 0, 0.5); for (let i = 0; i < 12; i++) { const p = (j) => { const t = (j / 12) * PI; return f.at(c + g * cos(t), 27.3 + g * sin(t), e + 0.04); }; s.tri(GLASS, f.at(c, 27.3, e + 0.04), p(i), p(i + 1)); } for (const u of [-1.05, -0.52, 0, 0.52, 1.05]) k.pane(WHITE, f, c + u - 0.035, c + u + 0.035, 27.3, 27.3 + sqrt(g * g - u * u), e + 0.08); for (const y of [0.55, 1.05]) k.pane(WHITE, f, c - sqrt(g * g - y * y), c + sqrt(g * g - y * y), 27.3 + y - 0.03, 27.3 + y + 0.03, e + 0.08); } };
    k.wall(STONE, f, 0.35 * ends[0], L - 0.35 * ends[1], 27.1, high - 0.9, -0.35, [hole]);
    // Radiating stones around the arch.
    for (let i = 0; i < 13; i++) { const t0 = PI * ((i + 0.08) / 13), t1 = PI * ((i + 0.92) / 13), q = i === 6 ? 4.0 : 3.65, y = 29.95 - r, p = (t, w) => [c + w * cos(t), y + w * sin(t)]; k.slab(TRIM, f, [p(t0, r), p(t0, q), p(t1, q), p(t1, r)], -0.35, -0.2); }
    crown(f, high, ends);
    for (const u of [c - 3.4, c + 3.4]) { k.block(TRIM, f, u - 0.35, u + 0.35, high - 1.9, high - 0.7, -0.35, 0.1); const [x, , z] = f.at(u, 0, -0.35); k.turned(LEAD, x, -z, [[0.3, high], [0.42, high + 0.35], [0.05, high + 0.75]], 8); }
    const door = { u0: c - 2.15, u1: c + 2.15, y0: 5, y1: 9 };
    k.wall(STONE, f, 0, L, 6.7, 9.95, 0.15, []); courses(STONE, f, 0, L, 6.75, 9.8, 0.15, [door], 1.02, 0.12); k.block(GRANITE, f, -0.15, L + 0.15, FOOT, 6.7, -0.2, 0.3); ledge(f, -0.15, L + 0.15, 0.15, ends);
    k.slab(DARK, f, [[c - 2.15, FOOT], [c + 2.15, FOOT], [c + 2.15, 8.5], [c + 1.1, 9], [c - 1.1, 9], [c - 2.15, 8.5]], 0.15, 0.34); k.slab(TRIM, f, [[c - 0.55, 9], [c + 0.55, 9], [c + 1.0, 10.3], [c - 1.0, 10.3]], 0.15, 0.6);
  };
  /** The plain sides of a tower. */
  const flank = (f, ends, { high = 32.3, windows = [] } = {}) => {
    const L = f.long, holes = windows.flatMap((u) => [window(f, u, 1.1, FIRST, 3, 6), window(f, u, 1.1, SECOND, 3, 5), window(f, u, 1.1, THIRD, 3, 4)]);
    k.pane(GRANITE, f, 0, L, FOOT, 6.7, 0.15); k.pane(STONE, f, 0, L, 6.7, 9.95, 0); courses(STONE, f, 0, L, 6.75, 9.8, 0, [], 1.02, 0.12); ledge(f, 0, L, 0, ends);
    k.wall(STONE, f, 0, L, LEDGE, 23.2, 0, holes); courses(STONE, f, 0, L, LEDGE + 0.1, 23.1, 0, holes); beam(f, 0, L, ends);
    run(STONE, f, 0, L, [[-0.35, 27.1], [-0.35, high - 0.9]], ends); crown(f, high, ends);
  };

  // ---------- The lines of the fronts ----------
  // From OpenStreetMap's outline, each moved to where the scan has the edge of the cornice, less 0.95 m.
  const WN = side([27, 305.7], [20.4, 240.3], -0.75), WS = side([12.8, 156.1], [4.9, 86.6], 0.15), S = side([4.9, 86.6], [81.4, 73.8], -0.7), ES = side([82.9, 87], [96.9, 147.4], -0.75), EN = side([113.9, 221.4], [127.9, 280.5], -0.65), NO = side([132.5, 294.1], [27.6, 311.5], -1.6);
  const NW = (d) => meet(NO, WN, -d), SW = (d) => meet(WS, S, -d), SE = (d) => meet(S, ES, -d), NE = (d) => meet(EN, NO, -d);
  const from = (f, corner) => alongside(f, corner(0)), many = (n, a, step) => Array.from({ length: n }, (_, i) => a + i * step), odd = (l) => l.filter((_, i) => i % 2 === 0), even = (l) => l.filter((_, i) => i % 2);
  /** The grooved stone at a corner, up to the pavilion beside it. */
  const corner = (f, a, b, ends) => { k.pane(STONE, f, a, b, 6.7, 25.3, 0); courses(BAND, f, a, b, LEDGE + 0.1, STRING[0], 0, [], 0.46, 0.12); courses(STONE, f, a, b, 6.75, 9.8, 0, [], 1.02, 0.12); k.block(GRANITE, f, a, b, FOOT, 6.7, -0.2, 0.18); ledge(f, a, b, 0, ends); run(TRIM, f, a, b, [[0, STRING[0]], [0.2, STRING[0]], [0.2, STRING[1]], [0, STRING[1]]], ends); cornice(f, a, b, 0, ends); };
  // The walls that the fronts run into: the outer sides of the crescent's towers, and of the two beside the portico.
  const P = 6.3, Q = [28.2, 41.5], outer = [side(pq(13.6, Q[1]), pq(P, Q[1])), side(pq(P, -Q[1]), pq(13.6, -Q[1]))];
  const piers = [side([100, 149.8], [103, 162.9], -0.9), side([112.8, 204.9], [115.7, 218], -0.9)], beside = [side(piers[0].plan(0, -3.2), piers[0].plan(0)), side(piers[1].plan(piers[1].long), piers[1].plan(piers[1].long, -3.2))];
  {
    // The river, south of the crescent.
    const end = from(WS, SW), bays = [4.1, 7.7, 11.45, 15.2, 19, 22.75, 26.45, 30.2, 34, 37.7, 41.3, 45, 48.7, 52.3, 55.7], c = end - 6.8;
    wing(WS, crossing(WS, outer[1]), c - 5.2, bays, { small: [4.1], doors: [30.2], pipes: [2.1, 20.9, 39.5], high: even(bays) }); pavilion(WS, c); corner(WS, c + 5.2, end, [0, 1]);
    k.block(TRIM, WS, 28.4, 32, 10.5, 11.3, 0.3, 0.9); k.block(TRIM, WS, 28.4, 32, 9.9, 10.5, 0, 0.95); for (const u of [28.7, 31.7]) k.block(TRIM, WS, u - 0.45, u + 0.45, FOOT, 9.9, 0, 0.45);
    // The river, north of it.
    const start = from(WN, NW), d = start + 6.7, north = [10.3, 13.8, 17.5, 21.1, 24.9, 28.6, 32.3, 35.9, 39.6, 43.4, 46.9, 50.6, 54.1];
    corner(WN, start, d - 5.2, [1, 0]); pavilion(WN, d); wing(WN, d + 5.2, crossing(WN, outer[0]), north, { doors: [35.9], pipes: [8.2, 26.7, 45.1], high: odd(north) }); k.block(TRIM, WN, 34.1, 37.7, 9.9, 11.3, 0, 0.95);
    // Westminster Bridge Road, with the arch to the members' courtyard.
    const a = from(S, SW), b = from(S, SE), m = (a + b) / 2, side6 = many(6, 4.4, 3.68), south = [...side6.map((u) => m - u).reverse(), m, ...side6.map((u) => m + u)];
    corner(S, a, a + 1.6, [1, 0]); pavilion(S, a + 6.8); pavilion(S, b - 6.8); corner(S, b - 1.6, b, [0, 1]);
    const at = south.map((u) => (u === m ? null : u)).filter((u) => u !== null), near = [south[5], south[7]], gate = { u0: m - 2.6, u1: m + 2.6, y0: FOOT, y1: 17.7, arch: true, deep: 6, side: TRIM, fill: () => {} };
    for (const [p, q, l] of [[a + 12, m - 6.2, south.slice(0, 5)], [m + 6.2, b - 12, south.slice(8)]]) wing(S, p, q, l, { basement: false, low: l, high: odd(l), pipes: [p < m ? p + 0.4 : q - 0.4] });
    const upper = near.flatMap((u) => [window(S, u, 1.2, SECOND, 3, 5), window(S, u, 1.55, THIRD, 4, 4)]);
    k.wall(STONE, S, m - 6.2, m + 6.2, FOOT, STRING[0], 0, [gate, ...upper]); ledge(S, m - 6.2, m - 2.7); ledge(S, m + 2.7, m + 6.2); courses(STONE, S, m - 6.2, m + 6.2, 6.8, 14.3, 0, [{ ...gate, y0: 0 }], 0.75, 0.1);
    for (const u of near) for (const y of [SECOND[0], THIRD[0]]) k.block(TRIM, S, u - 0.95, u + 0.95, y - 0.17, y, 0, 0.14);
    // The passage is dark, 14 m deep and rounded on top.
    for (const [u, g] of [[-2.6, 1], [2.6, -1]]) { const p = [S.at(m + u, FOOT, 0), S.at(m + u, FOOT, -14), S.at(m + u, 15.1, -14), S.at(m + u, 15.1, 0)]; s.quad(COURT, ...(g > 0 ? p : p.reverse())); } k.pane(DARK, S, m - 2.6, m + 2.6, FOOT, 17.7, -14);
    for (let i = 0; i < 12; i++) { const p = (j, d) => { const t = (j / 12) * PI; return S.at(m + 2.6 * cos(t), 15.1 + 2.6 * sin(t), d); }; s.quad(COURT, p(i, -14), p(i + 1, -14), p(i + 1, 0), p(i, 0)); }
    for (let i = 0; i < 17; i++) { const t0 = PI * ((i + 0.07) / 17), t1 = PI * ((i + 0.93) / 17), q = i === 8 ? 4.4 : 4.1, p = (t, w) => [m + w * cos(t), 15.1 + w * sin(t)]; k.slab(TRIM, S, [p(t0, 2.6), p(t0, q), p(t1, q), p(t1, 2.6)], 0, 0.16); }
    const oval = (r, d) => { for (let i = 0; i < 20; i++) { const p = (j) => { const t = (j / 10) * PI; return S.at(m + r[0] * cos(t), 20.9 + r[1] * sin(t), d); }; s.tri(d > 0.2 ? GLASS : TRIM, S.at(m, 20.9, d), p(i), p(i + 1)); } };
    oval([1.45, 1.25], 0.18); oval([1.05, 0.88], 0.24); for (const u of [-1.85, 1.85]) figure(S, m + u, 19.6, 0.1, 0.8);
    k.block(TRIM, S, m - 6.2, m + 6.2, ...STRING, 0, 0.2); k.wall(STONE, S, m - 6.2, m + 6.2, STRING[1], 25.3, 0, [window(S, m, 2.9, ATTIC, 7, 3), ...near.map((u) => window(S, u, 1.65, ATTIC, 4, 3))]); cornice(S, m - 6.2, m + 6.2); lowDormer(S, m, 3.0); for (const u of near) lowDormer(S, u); highDormer(S, m);
    for (const u of [-5.2, 5.2]) { curb(GRANITE, S, m + u - 1.6, m + u + 1.6, FOOT, 10.4, 0, 2.6); k.block(GRANITE, S, m + u - 1.75, m + u + 1.75, 10.4, 10.8, 0, 2.75); const [x, , z] = S.at(m + u, 0, 1.5); k.turned(PIPE, x, -z, [[0.35, 10.8], [0.12, 11.5], [0.1, 14.8], [0.3, 15.1], [0.05, 15.4]], 8); }
  }
  {
    // Belvedere Road, south and north of the portico.
    const a = from(ES, SE), b = alongside(ES, [97.2, 148.4]), bays = many(16, a + 14.3, (b - a - 16.4) / 15), all = { basement: true };
    corner(ES, a, a + 1.6, [1, 0]); pavilion(ES, a + 6.8); wing(ES, a + 12, crossing(ES, beside[0]), bays, { ...all, doors: [bays[7]], pipes: [bays[5] + 1.85, bays[10] + 1.85], high: odd(bays) });
    const c = alongside(EN, [113.3, 219.3]), d = from(EN, NE), north = many(16, c + 2.1, (d - c - 16.4) / 15);
    wing(EN, crossing(EN, beside[1]), d - 12, north, { ...all, doors: [north[8]], pipes: [north[4] + 1.85, north[9] + 1.85], high: even(north) }); pavilion(EN, d - 6.8); corner(EN, d - 1.6, d, [0, 1]);
    // The north front of 1933: three grooved bays, a pavilion, fourteen bays, and the same again.
    const e = from(NO, NE), f = from(NO, NW), three = [5.6, 9.7, 13.7], left = three.map((u) => e + u), right = three.map((u) => f - u).reverse(), p = e + 21.8, q = f - 21.8, mid = many(14, p + 8.1, (q - p - 16.2) / 13);
    wing(NO, e, p - 6.4, left, { ...all, rustic: true, ends: [1, 0], high: left, pipes: [p - 6.8] }); pavilion(NO, p, 6.4, { flank: true }); wing(NO, p + 6.4, q - 6.4, mid, { ...all, high: mid, pipes: [mid[4] + 1.8, mid[8] + 1.8] }); pavilion(NO, q, 6.4, { flank: true }); wing(NO, q + 6.4, f, right, { ...all, rustic: true, ends: [0, 1], high: right, pipes: [q + 6.8] });
  }

  // ---------- The crescent on the river ----------
  const facet = [12.94, 25.35], EASY = 0.66;
  tower(side(pq(P, Q[1]), pq(P, Q[0])), [1, EASY]); tower(side(pq(P, -Q[0]), pq(P, -Q[1])), [EASY, 1]);
  flank(outer[0], [0, 1], { windows: [2.2] }); flank(outer[1], [1, 0], { windows: [5.1] });
  for (const [f, ends] of [[side(pq(P, Q[0]), pq(...facet)), [EASY, 0]], [side(pq(facet[0], -facet[1]), pq(P, -Q[0])), [0, EASY]]]) {
    const L = f.long, c = L / 2;
    k.pane(STONE, f, 0, L, FOOT, 23.2, 0); beam(f, 0, L, ends); run(STONE, f, 0, L, [[-0.35, 27.1], [-0.35, 31.4]], ends); crown(f, 32.3, ends); ledge(f, 0, L, 0, ends);
    for (const u of [c - 2.2, c + 2.2]) { k.block(TRIM, f, u - 0.75, u + 0.75, LEDGE, 23.2, 0, 0.35); capital(f, u, -0.35, 23.2, 0.75); }
    sash(f, 4, 5)({ u0: c - 0.8, u1: c + 0.8, y0: 15.7, y1: 18.2 }, 0.03); sash(f, 4, 4)({ u0: c - 0.8, u1: c + 0.8, y0: 19.4, y1: 21.6 }, 0.03); k.pane(DARK, f, c - 0.8, c + 0.8, 18.2, 19.4, 0.03); k.pane(DARK, f, c - 0.8, c + 0.8, 10.6, 13.9, 0.05); pediment(f, c, 14.0, 2.5, 1.0, 0, 0.4);
    figure(f, c, 27.2, 0.3, 1.25); k.block(TRIM, f, c - 1.4, c + 1.4, EAVE - 0.1, 27.9, -0.3, 0.8);
  }
  const arc = (r, from, to) => side(around(r, to), around(r, from));
  /** A shape swept around the crescent from [radius, height] steps, facing the river. */
  const sweep = (m, steps, from, to, n, dir) => { for (let i = 0; i < n; i++) { const [t0, t1] = [i, i + 1].map((j) => from + ((to - from) * j) / n); for (let j = 0; j + 1 < steps.length; j++) { const [[r, y], [q, z]] = [steps[j], steps[j + 1]], c = pq(0, 0), g = around(1, (t0 + t1) / 2); face(m, dir ?? [c[0] - g[0], 0.4 * (q > r ? 1 : -1), -(c[1] - g[1])], up(around(r, t0), y), up(around(r, t1), y), up(around(q, t1), z), up(around(q, t0), z)); } } };
  const END = 63.3, FRONT = 30.1, WALL = 32.0;
  const bays = [0, ...many(8, STEP * 1.5, STEP).flatMap((t) => [t, -t])];
  for (const t of bays) {
    const w = t ? STEP / 2 : STEP, f = arc(WALL, t - w, t + w), c = f.long / 2;
    if (abs(t) + w > END + 5) continue;
    if (t) {
      const holes = [{ ...window(f, c, 1.7, [10.6, 13.95], 1, 1), fill: (h, e) => { k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e); k.pane(DARK, f, h.u0, h.u1, 13.2, 13.3, e + 0.05); } }, window(f, c, 1.7, [15.7, 18.2], 4, 5), window(f, c, 1.7, [19.4, 21.6], 4, 4), { u0: c - 0.85, u1: c + 0.85, y0: 18.2, y1: 19.4, deep: 0.3, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) }];
      k.wall(STONE, f, 0, f.long, 9.3, 23.2, 0, holes); hood(f, c); k.block(TRIM, f, c - 1.2, c + 1.2, 15.4, 15.6, 0, 0.2); for (const u of [-1.1, 1.1]) k.block(TRIM, f, c + u - 0.14, c + u + 0.14, 15.6, 21.9, 0, 0.12); k.block(TRIM, f, c - 1.24, c + 1.24, 21.75, 21.95, 0, 0.2);
    } else {
      // The middle bay is twice as wide, with an arched way in.
      const g = arc(WALL - 0.55, t - w, t + w), m = g.long / 2, arch = { u0: m - 1.75, u1: m + 1.75, y0: 9.3, y1: 16.6, arch: true, deep: 2.2, side: TRIM, fill: (h, e) => k.pane(GLASS, g, h.u0, h.u1, h.y0, h.y1, e) };
      k.wall(STONE, g, 0, g.long, 9.3, 23.2, 0, [arch, window(g, m, 1.4, [19.4, 21.5], 4, 4), window(g, m - 1.55, 0.6, [19.4, 21.5], 2, 4), window(g, m + 1.55, 0.6, [19.4, 21.5], 2, 4)]); courses(STONE, g, 0.6, g.long - 0.6, 9.4, 14.6, 0, [arch], 0.75, 0.1);
      for (let i = 0; i < 11; i++) { const t0 = PI * ((i + 0.08) / 11), t1 = PI * ((i + 0.92) / 11), q = i === 5 ? 3.6 : 3.1, p = (a, r) => [m + r * cos(a), 14.85 + r * sin(a)]; k.slab(TRIM, g, [p(t0, 1.75), p(t0, q), p(t1, q), p(t1, 1.75)], 0, 0.14); } figure(g, m, 17.2, 0.3, 0.75);
    }
  }
  for (let i = 1; i <= 8; i++) for (const t of [i * STEP, -i * STEP]) column(arc(31.0, t - 1, t + 1), arc(31.0, t - 1, t + 1).long / 2, 0);
  // The floor the columns stand on, the beam over them, and the high parapet with its round windows.
  sweep(TRIM, [[29.7, 8], [29.7, 10.1], [29.55, 10.15], [29.55, LEDGE], [WALL, LEDGE + 0.05]], -END - 3, END + 3, 54);
  sweep(TRIM, [[WALL, 23.19], ...BEAM.map(([e, z]) => [FRONT - e, z]), ...CORNICE.map(([e, z]) => [FRONT - e, z])], -END - 3, END + 3, 54);
  for (let i = -58; i <= 58; i++) { const t = i * 1.09, f = arc(FRONT, t - 0.45, t + 0.45); k.block(TRIM, f, 0, f.long, 25.28, 25.55, 0, 0.38); }
  sweep(STONE, [[30.45, EAVE - 0.05], [30.45, 27.7], [30.62, 27.75], [30.62, 30.6]], -END - 5, END + 5, 60); sweep(TRIM, [[30.62, 30.55], [30.3, 30.75], [30.25, 31.1], [30.6, 31.25], [30.6, 31.4], [31.7, 31.42]], -END - 5, END + 5, 60);
  for (const t of bays) {
    const f = arc(30.62, t - 1.6, t + 1.6), c = f.long / 2, wide = t ? 1 : 1.55, ring = (r0, r1, d0, d1, m) => { for (let i = 0; i < 18; i++) { const p = (j, r, d) => { const a = (j / 9) * PI; return f.at(c + r * wide * cos(a), 29.05 + r * sin(a), d); }; s.quad(m, p(i, r0, d0), p(i + 1, r0, d0), p(i + 1, r1, d1), p(i, r1, d1)); } };
    ring(1.0, 1.0, 0, 0.22, TRIM); ring(1.0, 0.74, 0.22, 0.22, TRIM); ring(0.74, 0.7, 0.22, 0.06, TRIM); ring(0.71, 0.01, 0.07, 0.07, GLASS);
    for (const a of [0.25, 0.75, 1.25]) { const x = 0.7 * cos(a * PI), y = 0.7 * sin(a * PI); for (const o of [-0.22, 0.22]) bar(WHITE, f.at(c + (x + o * -y) * wide, 29.05 + y + o * x, 0.1), f.at(c + (-x + o * -y) * wide, 29.05 - y + o * x, 0.1), 0.05); }
  }
  for (let i = 1; i <= 8; i++) for (const t of [i * STEP, -i * STEP]) {
    // Carved arms between the round windows, and a flagpole over every column.
    const f = arc(30.62, t - 1.2, t + 1.2), c = f.long / 2; k.block(TRIM, f, c - 0.56, c + 0.56, 28.25, 29.85, 0, 0.16); k.slab(TRIM, f, [[c, 28.4], [c + 0.36, 28.8], [c + 0.36, 29.6], [c - 0.36, 29.6], [c - 0.36, 28.8]], 0.16, 0.26); for (const u of [-0.85, 0.85]) k.block(TRIM, f, c + u - 0.12, c + u + 0.12, 28.1, 30.0, 0, 0.24);
    const [x, y] = around(31.5, t); k.turned(WHITE, x, y, [[0.07, 31.3], [0.04, 37.4]], 6);
  }
  // Windows behind the parapet, then the long curved roof.
  sweep(GLASS, [[31.7, 31.4], [31.7, 32.5]], -END - 3, END + 3, 54); for (let i = -51; i <= 51; i++) { const f = arc(31.66, i * 1.24 - 0.12, i * 1.24 + 0.12); k.pane(i % 6 ? WHITE : TRIM, f, i % 6 ? 0 : -0.25, i % 6 ? f.long : f.long + 0.25, 31.4, 32.5, 0); }
  sweep(TRIM, [[31.75, 32.45], [31.45, 32.5], [31.45, 32.7], [32.1, 32.75]], -END - 3, END + 3, 54);
  const BEND = 68.5, TOP = 41.4;
  sweep(TILE, [[32, 32.7], [37.6, TOP]], -BEND, BEND, 48, UP); sweep(TILE, [[37.6, TOP], [40.2, 38.3]], -BEND, BEND, 48, UP); sweep(LEAD, [[40.2, 38.2], [44.2, 38.2]], -46, 52, 32, UP);
  for (let i = 0; i < 32; i++) { const [a, b] = [i, i + 1].map((j) => -46 + (98 * j) / 32), f = side(around(44.2, a), around(44.2, b)); k.pane(COURT, f, 0, f.long, 20, 38.2, 0); }
  // Each letter stands on its own piece of the curve.
  [..."COUNTY HALL"].forEach((ch, i) => {
    if (ch === " ") return;
    const t = -((i - 5) * 2.12 / 30.6) * (180 / PI), f = arc(30.1, t - 1.2, t + 1.2), q = 1.05 / 6, x = f.long / 2 - 2 * q;
    for (const line of LETTERS[ch]) for (let j = 0; j + 3 < line.length; j += 2) bar(PIPE, f.at(x + line[j] * q, 30.45 + line[j + 1] * q, 0), f.at(x + line[j + 2] * q, 30.45 + line[j + 3] * q, 0), 0.15, 0.12);
  });
  // Roofs of the two towers: hipped toward the river, with their ridges running into the curve.
  for (const w of [1, -1]) {
    const z = 32.3, p = (a, b, h) => up(pq(a, b * w), h), tip = p(12, 35, TOP + 0.1), end = p(24, 35, TOP + 0.1), [a, b, c, d] = [p(P + 0.4, 41.1, z), p(P + 0.4, 28.6, z), p(24, 41.1, z), p(20, 28.6, z)];
    roof(TILE, a, b, tip); roof(TILE, a, tip, end, c); roof(TILE, b, d, end, tip); floor(LEAD, [pq(P + 0.2, 41.3 * w), pq(P + 0.2, 28.4 * w), pq(13, 25.5 * w), pq(20, 28 * w), pq(20, 41.3 * w)], z - 0.02); face(COURT, [E[0], 0, -E[1]], c, d, end);
    prism(COURT, LEAD, [pq(22, 30 * w), pq(28, 30 * w), pq(28, 42.5 * w), pq(22, 41.2 * w)], 28, FLAT + 0.05);
  }
  // The raised court in front of the crescent.
  {
    const plan = [pq(3.7, -28.2), pq(8, -27), ...many(23, -65, 5.9).map((t) => around(29.8, t)), pq(8, 27), pq(3.7, 28.2)].filter((p, i, l) => i < 2 || i > l.length - 3 || (p[0] - C[0]) * E[0] + (p[1] - C[1]) * E[1] > 4), f = side(pq(3.7, 28.2), pq(3.7, -28.2));
    floor(PAVING, plan, 8.4); k.pane(STONE, f, 0, f.long, FOOT, 9.3, 0); s.quad(STONE, f.at(f.long, 8.3, -0.4), f.at(0, 8.3, -0.4), f.at(0, 9.3, -0.4), f.at(f.long, 9.3, -0.4)); k.block(TRIM, f, 0, f.long, 9.3, 9.45, -0.5, 0.12);
    for (const g of [side(pq(P, 28.2), pq(3.7, 28.2)), side(pq(3.7, -28.2), pq(P, -28.2))]) k.pane(STONE, g, 0, g.long, FOOT, 9.4, 0);
    for (const [u, w] of [[4.5, 2.6], [9, 2.6], [13, 2.2], [17.5, 2.6], [47, 3]]) k.pane(DARK, f, u - w / 2, u + w / 2, 5.1, 7.6, 0.04);
  }

  // ---------- The portico on Belvedere Road ----------
  {
    const f = side([100.8, 163.4], [110.5, 205.4], 0.2), L = f.long, c = L / 2, IN = -2.6, HIGH = 34.2;
    const doors = [0, 8.65, -8.65, 16.75, -16.75].map((u) => ({ u0: c + u - 1.45, u1: c + u + 1.45, y0: 3.9, y1: u ? 8.7 : 9.1, deep: 0.8, fill: (h, e) => { k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e); if (!u || abs(u) < 9) k.pane(GLASS, f, h.u0 + 0.3, h.u1 - 0.3, h.y0 + 0.1, h.y1 - 0.5, e + 0.03); } }));
    k.wall(STONE, f, 0, L, FOOT, 9.95, 0.3, doors); courses(STONE, f, 0, L, 5.9, 9.8, 0.3, doors, 0.98, 0.12); ledge(f, 0, L, 0.3); s.quad(TRIM, f.at(0, LEDGE, 0.5), f.at(L, LEDGE, 0.5), f.at(L, LEDGE, IN), f.at(0, LEDGE, IN));
    for (let i = 0; i < 4; i++) k.block(GRANITE, f, 1 - i * 0.3, L - 1 + i * 0.3, FOOT, 3.9 - i * 0.17, 0.2, 1.6 + i * 0.35);
    k.pane(STONE, f, 0, L, LEDGE, 23.25, IN);
    for (const u of [-19.8, -13.7, -11.7, -5.6, -3.7, 3.7, 5.6, 11.7, 13.7, 19.8]) { column(f, c + u, -0.9, [LEDGE, 23.2], 0.86); k.block(STONE, f, c + u - 0.7, c + u + 0.7, LEDGE, 23.2, IN, IN + 0.25); }
    for (const u of [0, 8.65, -8.65, 16.75, -16.75]) {
      triple(f, c + u, IN, 15.6, 22.0, [1.6, 0.9], [18.4, 19.7]); for (const e of [-1.0, 1.0]) k.block(TRIM, f, c + u + e - 0.2, c + u + e + 0.2, 21.9, 23.0, IN, IN + 0.45);
      if (u) { sash(f, 4, 6)({ u0: c + u - 0.75, u1: c + u + 0.75, y0: 10.7, y1: 13.85 }, IN + 0.03); for (const e of [-1.7, 1.7]) sash(f, 2, 6)({ u0: c + u + e - 0.4, u1: c + u + e + 0.4, y0: 10.7, y1: 13.85 }, IN + 0.03); hood(f, c + u, IN); k.block(TRIM, f, c + u - 2.4, c + u - 1.1, 14.38, 14.56, IN, IN + 0.14); k.block(TRIM, f, c + u + 1.1, c + u + 2.4, 14.38, 14.56, IN, IN + 0.14); }
    }
    for (const u of [-12.7, -4.65, 4.65, 12.7]) for (const [y0, y1] of [[11, 13.6], [15.8, 18.1], [19.6, 21.6]]) sash(f, 2, 4)({ u0: c + u - 0.3, u1: c + u + 0.3, y0, y1 }, IN + 0.03);
    // The way in: a porch under a low gable, with an arched window over it.
    for (const e of [-1, 1]) k.block(TRIM, f, c + e * 2.15 - 0.6, c + e * 2.15 + 0.6, FOOT, 10.4, 0.3, 1.3); pediment(f, c, 10.4, 6.2, 1.6, -0.2, 1.7);
    for (let i = 0; i < 13; i++) { const t0 = PI * ((i + 0.08) / 13), t1 = PI * ((i + 0.92) / 13), q = 3.1, p = (a, r) => [c + r * cos(a), 11.7 + r * sin(a)]; k.slab(TRIM, f, [p(t0, 1.75), p(t0, q), p(t1, q), p(t1, 1.75)], IN, IN + 0.3); }
    for (let i = 0; i < 12; i++) { const p = (j) => { const a = (j / 12) * PI; return f.at(c + 1.75 * cos(a), 11.7 + 1.75 * sin(a), IN + 0.05); }; s.tri(GLASS, f.at(c, 11.7, IN + 0.05), p(i), p(i + 1)); }
    beam(f, 0, L); s.quad(TRIM, f.at(0, 23.2, IN), f.at(L, 23.2, IN), f.at(L, 23.2, 0), f.at(0, 23.2, 0));
    k.block(STONE, f, 0, L, EAVE - 0.05, 28.5, -2, -0.35); k.block(TRIM, f, 0, L, 28.5, 28.75, -2, -0.2); k.pane(STONE, f, 0, L, 28.5, HIGH - 0.8, -1.5); k.mould(TRIM, f, 0, L, [[-1.5, HIGH - 0.85], [-1.05, HIGH - 0.6], [-1, HIGH - 0.25], [-1.4, HIGH - 0.15], [-1.4, HIGH], [-2.4, HIGH]]); s.quad(COURT, f.at(L, 32, -2.4), f.at(0, 32, -2.4), f.at(0, HIGH, -2.4), f.at(L, HIGH, -2.4));
    for (const u of [-15.7, -8.0, 8.0, 15.7]) { k.block(TRIM, f, c + u - 0.32, c + u + 0.32, 31.9, 33.4, -1.5, -0.9); const [x, , z] = f.at(c + u, 0, -1.3); k.turned(WHITE, x, -z, [[0.08, HIGH - 0.2], [0.05, 41.6]], 6); }
    { const [x, , z] = f.at(c, 0, -0.9); k.turned(WHITE, x, -z, [[0.17, 28.7], [0.13, 38], [0.07, 45.8]], 8); k.block(COPPER, f, c - 0.75, c + 0.75, 31.4, 33.2, -1.5, -0.6); }
    // Towers on both sides of it.
    for (const g of piers) { tower(g, [1, 1], 31.9); flank(side(g.plan(0, -3.2), g.plan(0)), [0, 1], { high: 31.9 }); flank(side(g.plan(g.long), g.plan(g.long, -3.2)), [1, 0], { high: 31.9 }); floor(LEAD, [g.plan(0.1, -0.3), g.plan(g.long - 0.1, -0.3), g.plan(g.long - 0.1, -6), g.plan(0.1, -6)], 31.6); }
  }

  // ---------- The long roofs ----------
  const ring = (d) => [SW(d), SE(d), NE(d), NW(d)], [r0, r1, r2] = FOLD.map(ring);
  const strip = (m, a, b) => { for (let i = 0; i + 1 < a.length; i++) roof(m, a[i], a[i + 1], b[i + 1], b[i]); };
  const cutS = pq(17, -43), cutN = pq(17, 43), stop = (f, d, p, z) => up(f.plan(alongside(f, p), -d), z);
  const [e0, e1, e2] = [EAVE, RIDGE, FLAT];
  // Along Belvedere Road each wing has its own ridge, and the portico a third one, farther out and a little lower.
  const PORTICO = side([100.8, 163.4], [110.5, 205.4], 0.2), low = 37.6, along = (f, u, w, steps) => { for (let i = 0; i + 1 < steps.length; i++) strip(TILE, [u, w].map((v) => f.at(v, steps[i][1], steps[i][0])), [u, w].map((v) => f.at(v, steps[i + 1][1], steps[i + 1][0]))); };
  const middle = [[-1.95, 30.8], [-5.6, low], [-7.4, e2]], [m0, m1] = [-13, PORTICO.long + 12.5], sEnd = crossing(ES, beside[0]) + 2, nEnd = crossing(EN, beside[1]) - 2;
  along(PORTICO, m0, m1, middle); for (const [u, w] of [[m0, -1], [m1, 1]]) face(TILE, [PORTICO.t[0] * w, 0, -PORTICO.t[1] * w], ...middle.map(([d, z]) => PORTICO.at(u, z, d)), PORTICO.at(u, 30.8, -7.4));
  for (const [f, u, tip] of [[ES, sEnd, SE], [EN, nEnd, NE]]) for (const [i, [z, y]] of [[e0, e1], [e1, e2]].entries()) roof(TILE, f.at(u, z, -FOLD[i]), up(tip(FOLD[i]), z), up(tip(FOLD[i + 1]), y), f.at(u, y, -FOLD[i + 1]));
  for (const [f, u, w] of [[ES, sEnd, 1], [EN, nEnd, -1]]) face(TILE, [f.t[0] * w, 0, -f.t[1] * w], f.at(u, e0, -FOLD[0]), f.at(u, e1, -FOLD[1]), f.at(u, e2, -FOLD[2]), f.at(u, e0, -FOLD[2]));
  for (const [a, b] of [[0, 1], [2, 3]]) { roof(TILE, up(r0[a], e0), up(r0[b], e0), up(r1[b], e1), up(r1[a], e1)); roof(TILE, up(r1[a], e1), up(r1[b], e1), up(r2[b], e2), up(r2[a], e2)); }
  for (const [f, p, i] of [[WS, cutS, 0], [WN, cutN, 3]]) { roof(TILE, up(r0[i], e0), stop(f, FOLD[0], p, e0), stop(f, FOLD[1], p, e1), up(r1[i], e1)); roof(TILE, up(r1[i], e1), stop(f, FOLD[1], p, e1), stop(f, FOLD[2], p, e2), up(r2[i], e2)); }
  // The flat roof behind them, around the courts.
  const MEMBERS = [[30, 125.3], [69.9, 118.9], [77.9, 154.1], [32.9, 161.1]], SOUTH = [[19.3, 98.5], [22, 101], [38.5, 101], [39, 94.5], [50.5, 92.5], [52.5, 98.5], [66.5, 95.5], [66.5, 89.5], [70.5, 89], [73.5, 107.4], [20.6, 116]], MIDDLE = [[41.5, 232.4], [46.5, 220], [46, 205], [47.5, 190], [48.5, 176], [50, 174.5], [66, 171.5], [88, 167], [91, 180], [97.7, 213], [93.8, 224], [98, 243.7], [43.6, 253.8]], NORTH = [[41.4, 268.4], [100.9, 257.2], [102.5, 265.3], [105.3, 264.7], [107.9, 278.3], [42.8, 289.4]];
  floor(LEAD, [r2[0], r2[1], ES.plan(sEnd, -FOLD[2]), PORTICO.plan(m0 + 2, -7.4), PORTICO.plan(m1 - 2, -7.4), EN.plan(nEnd, -FOLD[2]), r2[2], r2[3], ...[cutN].map((p) => WN.plan(alongside(WN, p), -FOLD[2])), pq(24, 40), around(42, 48), around(42, 20), around(42, 0), around(42, -20), around(42, -44), pq(24, -38), WS.plan(alongside(WS, cutS), -FOLD[2])], e2, [MEMBERS, SOUTH, MIDDLE, NORTH]);
  /** Plain windows on a court wall, drawn as panes. */
  const plain = (f, floors, { step = 3.7, wide = 1.45, tall = 2.1, a = 0, b = f.long } = {}) => { const n = Math.floor((b - a - 1) / step); for (let i = 0; i < n; i++) { const c = (a + b) / 2 + (i - (n - 1) / 2) * step; for (const y of floors) { k.pane(WHITE, f, c - wide / 2, c + wide / 2, y, y + tall, 0.03); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) k.pane(GLASS, f, c - wide / 2 + 0.1 + p * (wide / 2 - 0.02), c - 0.1 + p * (wide / 2) + 0.02, y + 0.1 + q * (tall / 2 - 0.02), y + tall / 2 - 0.05 + q * (tall / 2), 0.05); } } };
  const FLOORS = [7.2, 11.3, 15.7, 19.5, 23.2, 27.4, 31.4], ground = { [MEMBERS]: 5.2, [SOUTH]: 5.2, [MIDDLE]: 4.6, [NORTH]: 4.5 };
  for (const court of [MEMBERS, SOUTH, MIDDLE, NORTH]) {
    const low = ground[court]; floor(PAVING, court, low);
    // Seen from the court its walls run the other way around.
    [...court].reverse().forEach((a, i, l) => {
      const f = side(a, l[(i + 1) % l.length]), tiled = court === MEMBERS && abs(f.t[0]) > 0.9;
      if (!tiled) { k.pane(COURT, f, 0, f.long, low, e2 + 0.5, 0); s.quad(COURT, f.at(f.long, e2 - 0.1, -0.35), f.at(0, e2 - 0.1, -0.35), f.at(0, e2 + 0.5, -0.35), f.at(f.long, e2 + 0.5, -0.35)); k.block(TRIM, f, 0, f.long, e2 + 0.45, e2 + 0.6, -0.4, 0.08); if (court === MEMBERS || f.long > 14) k.block(TRIM, f, 0, f.long, 26.2, 26.7, 0, 0.3); if (f.long > 5) plain(f, FLOORS.filter((y) => y > low + 1.5)); return; }
      // The two sides of the members' court with tiled roofs have the fronts' cornice and dormers, and an arched door in the middle.
      const c = f.long / 2, n = 5, list = [...many(n, 4.6, 3.7).map((u) => c - u), ...many(n, 4.6, 3.7).map((u) => c + u)];
      k.pane(COURT, f, 0, f.long, low, 25.3, 0); courses(COURT, f, 0, f.long, 6, 9.9, 0, [{ u0: c - 2.2, u1: c + 2.2, y0: 5, y1: 12 }], 0.95, 0.1); k.block(TRIM, f, 0, f.long, 9.95, 10.4, 0, 0.2); k.block(TRIM, f, 0, f.long, ...STRING, 0, 0.2); cornice(f, 0, f.long);
      for (const u of list) for (const y of [10.8, 15.7, 19.5]) { k.pane(WHITE, f, u - 0.78, u + 0.78, y, y + 2.2, 0.03); for (const q of [0, 1]) k.pane(GLASS, f, u - 0.68 + q * 0.7, u - 0.02 + q * 0.7, y + 0.1, y + 2.1, 0.05); }
      for (const u of [c, ...list]) sash(f, u === c ? 6 : 4, 3)({ u0: u - (u === c ? 1.3 : 0.8), u1: u + (u === c ? 1.3 : 0.8), y0: ATTIC[0], y1: ATTIC[1] }, 0.03);
      k.slab(DARK, f, [[c - 1.9, 5.1], [c + 1.9, 5.1], ...Array.from({ length: 11 }, (_, j) => [c + 1.9 * cos((j / 10) * PI), 10.6 + 1.9 * sin((j / 10) * PI)])], 0, 0.06); for (let j = 0; j < 13; j++) { const t0 = PI * ((j + 0.08) / 13), t1 = PI * ((j + 0.92) / 13), p = (t, r) => [c + r * cos(t), 10.6 + r * sin(t)]; k.slab(TRIM, f, [p(t0, 1.9), p(t0, 3.6), p(t1, 3.6), p(t1, 1.9)], 0, 0.15); }
      for (const u of [c, ...list]) { lowDormer(f, u, u === c ? 2.9 : 1.95); highDormer(f, u); }
      const at = (u, d, z) => f.at(u, z, d); roof(TILE, at(-5, -FOLD[0], e0), at(f.long + 5, -FOLD[0], e0), at(f.long + 5, -FOLD[1], e1), at(-5, -FOLD[1], e1)); roof(TILE, at(-5, -FOLD[1], e1), at(f.long + 5, -FOLD[1], e1), at(f.long + 5, -FOLD[2], e2), at(-5, -FOLD[2], e2));
      for (const u of [-5, f.long + 5]) face(TILE, [f.t[0] * (u < 0 ? -1 : 1), 0, -f.t[1] * (u < 0 ? -1 : 1)], at(u, -FOLD[0], e0), at(u, -FOLD[1], e1), at(u, -FOLD[2], e2), at(u, -FOLD[2], e0));
    });
  }
  // The map's ground is smoother than the real one, so the floors above are up to 1.5 m higher than the scan's.
  // What stands in the courts: the round court for carriages, the council chamber, and a glazed hall.
  const disc = ([x, y], r, n = 8, turn = PI / 8) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI + turn), y + r * sin((i / n) * 2 * PI + turn)]);
  prism(TRIM, PAVING, disc([53.5, 140], 17.6, 32, 0), 4, 7.5); prism(TRIM, PAVING, disc([53.5, 140], 4, 16, 0), 7, 9);
  prism(COURT, LEAD, [[39.3, 94.6], [50.6, 92.6], [52.8, 110.7], [39.8, 112.8]], 3, 18.5);
  prism(COURT, LEAD, [[47.6, 204], [47.6, 190], [48.6, 176], [50, 174.6], [66, 171.6], [87.9, 167.1], [92, 186.5], [85, 190], [78.5, 200], [74.5, 213.4], [57.5, 216.4], [55, 205]], 4, 19.6); prism(COURT, LEAD, disc([62, 193.7], 15.6), 19, 22.7); prism(COURT, LEAD, disc([62, 193.7], 12.6), 22, 26); prism(COURT, LEAD, [[43.8, 231.7], [46.6, 220.2], [57.5, 216.5], [73, 213.7], [97.4, 213.3], [93.7, 222.6]], 4, 33); prism(COURT, LEAD, [[57.6, 216], [73.2, 213], [74.6, 220], [58.8, 223]], 32, 35.2);
  { const f = side([93.7, 222.6], [43.8, 231.7]); plain(f, FLOORS.filter((y) => y > 6 && y < 29)); plain(side([73, 213.7], [97.4, 213.3]), FLOORS.filter((y) => y > 20 && y < 29)); }
  prism(COURT, LEAD, [[66.8, 249.4], [66.6, 227.4], [70.6, 226.7], [71.2, 248.6]], 4, 14.6);
  prism(GLASS, LEAD, disc([75.2, 275.6], 11.1), 3, 31.6); prism(TRIM, LEAD, disc([75.2, 275.6], 11.3), 31.4, 32.1); prism(COURT, LEAD, [[57, 271.5], [64.5, 270], [66, 283.5], [58.5, 285]], 3, 18); prism(COURT, LEAD, [[84.5, 268], [92, 266.5], [93.8, 281], [86.5, 282.5]], 3, 18); prism(COURT, LEAD, [[70, 263.6], [77, 262.2], [78, 268], [71, 269]], 3, 24.5);
  // A tiled ridge on the cross wing, and the plain rooms for lifts and machines on the flat roofs.
  { const f = side([63, 252.4], [92, 247.2]); const at = (u, d, z) => f.at(u, z, d); roof(TILE, at(0, -1.6, e2), at(f.long, -1.6, e2), at(f.long, -4.2, 38), at(0, -4.2, 38)); roof(TILE, at(0, -4.2, 38), at(f.long, -4.2, 38), at(f.long, -6.8, e2), at(0, -6.8, e2)); }
  const SKEW = (-9.4 * PI) / 180;
  for (const [x, y, a, b, z] of [[27.5, 160.4, 6.2, 6, 40], [38.2, 230.4, 8.6, 10, 40.8], [107.7, 261.3, 7.6, 11.4, 40.2], [36.4, 288.2, 5.2, 4, 39.6], [56, 292.4, 12, 4.4, 38.5], [98.8, 286, 11.5, 5, 38.6], [31, 100, 15, 5.5, 37], [60, 97, 14.5, 5, 36.9]]) { block(COURT, [x, y], SKEW, a, b, 35.8, z); block(LEAD, [x, y], SKEW, a + 0.3, b + 0.3, z, z + 0.15); }

  // ---------- Chimneys ----------
  /** `turn` runs from the front to the back of a stack. */
  const stack = ([x, y], turn, a, b, top) => {
    const p = [x, y], half = top - 5.4;
    block(STONE, p, turn, a + 0.3, b + 0.3, 30, half); block(TRIM, p, turn, a + 0.6, b + 0.6, half, half + 0.28);
    block(STONE, p, turn, a - 0.02, b - 0.02, half, top - 0.7); for (let i = 0; i < 6; i++) block(STONE, p, turn, a + 0.12, b + 0.12, half + 0.35 + i * 0.72, half + 0.94 + i * 0.72);
    block(TRIM, p, turn, a + 0.35, b + 0.35, top - 0.75, top - 0.5); block(TRIM, p, turn, a + 0.55, b + 0.55, top - 0.5, top - 0.1); block(PIPE, p, turn, a - 0.3, b - 0.3, top - 0.1, top - 0.02);
    const c = cos(turn), d = sin(turn), at = (u, v, z) => up([x + (u * c - v * d) / 2, y + (u * d + v * c) / 2], z), ends = [[-a, -b], [a, -b], [a, b], [-a, b]];
    ends.forEach(([u, v], i) => { const [w, h] = ends[(i + 1) % 4]; bar(PIPE, at(u, v, top - 0.1), at(u, v, top + 0.95), 0.05); bar(PIPE, at(u, v, top + 0.9), at(w, h, top + 0.9), 0.05); });
  };
  const dirW = Math.atan2(WS.t[0], -WS.t[1]) + PI, dirE = Math.atan2(ES.t[0], -ES.t[1]) + PI, dirS = Math.atan2(S.t[0], -S.t[1]);
  for (const p of [[15.2, 131.4], [13.9, 120.4], [11.5, 98], [29.2, 264.6], [30.3, 275.3], [32.8, 297]]) stack(p, dirW, 2.7, 1.6, 43.9);
  for (const p of [[25.7, 90.4], [60.9, 84.4], [31.1, 119.8], [65.6, 113.9], [49.5, 165], [62.9, 163.1], [44.1, 302.2], [55.1, 300], [103, 291.8], [113.1, 290.2]]) stack(p, dirS, 2.7, 1.6, 43.9);
  for (const p of [[76.8, 87], [78.6, 94.6], [82.5, 112.5], [84.8, 123.3], [89, 141], [96.1, 171.8], [102, 198.9], [109.8, 229], [113.9, 247.4], [116.8, 258.4], [120.5, 275.5], [122.4, 282]]) stack(p, dirE, 2.7, 1.6, 43.9);
  for (const p of [[92.6, 151.9], [107.8, 218.3]]) stack(p, dirE, 3.4, 1.9, 44.3);
  // The two broad ones beside the crescent stand on curled stone feet.
  for (const w of [1, -1]) {
    stack(pq(17.5, 43.2 * w), TILT, 4.5, 1.9, 45.1); const f = side(pq(12.4, 42.2 * w), pq(16, 42.2 * w)), y = (list) => k.slab(TRIM, f, list, -1.9, 0);
    y([[0.4, 26.9], [4, 26.9], [4, 38.5], [3, 38.5], [2.4, 38], [2.7, 36.5], [2.3, 34.6], [1.2, 33.4], [0.4, 33.1]]);
  }
  for (const p of [[42.6, 259], [53.2, 256.8], [65.2, 254.8], [77, 253], [89.5, 251]]) { block(STONE, p, SKEW, 1.2, 1.4, 35, 40.5); block(TRIM, p, SKEW, 1.5, 1.7, 40.5, 40.8); }

  // ---------- The copper turret ----------
  // Its levels come from the photo of the river front, lowered 0.7 m to agree with the scan. The scan misses the thin top.
  {
    const T = pq(37.6, 0), at = (u, v) => [T[0] + E[0] * u + N[0] * v, T[1] + E[1] * u + N[1] * v], sq = (m, steps, cap = true) => s.skin(m, steps.map(([r, z]) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => up(at(u, v), z))), { cap });
    sq(COPPER, [[2.9, 35.5], [2.72, 44.3]]); sq(GREEN, [[2.75, 44.2], [2.95, 44.48], [2.95, 44.75], [2.6, 45.02], [2.45, 45.2]]);
    sq(COPPER, [[2.25, 45.11], [2.2, 47.7]]); sq(GREEN, [[2.25, 47.64], [2.42, 47.84], [2.42, 48.1], [2.2, 48.21]]);
    for (const [u, v] of [[2.45, 2.45], [2.45, -2.45], [-2.45, 2.45], [-2.45, -2.45]]) k.turned(GREEN, ...at(u, v), [[0.24, 45.02], [0.3, 45.73], [0.12, 46.25], [0.2, 46.65], [0.03, 47.31]], 8);
    // Four open arches, with a pair of columns at every corner.
    for (let i = 0; i < 4; i++) {
      const c = (i * PI) / 2, turn = (u, v) => at(u * cos(c) - v * sin(c), u * sin(c) + v * cos(c)), f = side(turn(1.62, -1.62), turn(1.62, 1.62)), m = f.long / 2;
      k.wall(COPPER, f, 0, f.long, 48.1, 53.71, 0, [{ u0: m - 0.7, u1: m + 0.7, y0: 48.32, y1: 52.48, arch: true, deep: 0.55, side: GREEN, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) }]); k.hoop(GREEN, f, [m, 51.78], [[0.92, 0], [0.92, 0.12], [0.7, 0.12], [0.7, 0]], 12, 0, 0.5);
      for (const v of [-1.12, 1.12]) k.turned(GREEN, ...turn(1.95, v), [[0.32, 48.16], [0.32, 48.38], [0.24, 48.49], [0.2, 53.04], [0.32, 53.26], [0.32, 53.6]], 8);
      const g = side(turn(1.02, -1.02), turn(1.02, 1.02)); k.pane(DARK, g, 0.72, 1.32, 55.86, 57.1, 0.05); k.block(GREEN, g, 0.6, 1.44, 57.1, 57.27, 0, 0.12);
    }
    sq(GREEN, [[2.15, 53.54], [2.2, 54.04], [2.55, 54.32], [2.55, 54.6], [2.15, 54.72]]); sq(COPPER, [[2.1, 54.68], [1.55, 54.98], [1.2, 55.37], [1.12, 55.6]]); sq(COPPER, [[1.02, 55.52], [1.02, 57.44]]); sq(GREEN, [[1.05, 57.36], [1.3, 57.57], [1.3, 57.7], [1.0, 57.81]]); sq(COPPER, [[0.98, 57.76], [0.6, 58.26], [0.36, 58.92], [0.18, 59.7]]);
    k.turned(GREEN, ...T, [[0.1, 59.59], [0.32, 59.96], [0.36, 60.3], [0.25, 60.73], [0.06, 60.9]], 10); k.turned(PIPE, ...T, [[0.05, 60.73], [0.04, 63.3]], 6);
    // A dolphin turns with the wind, over the four letters of the compass.
    for (const [u, v] of [[0.7, 0], [0, 0.7]]) bar(PIPE, up(at(-u, -v), 61.59), up(at(u, v), 61.59), 0.05); const f = side(at(-1, 0), at(1, 0)); k.slab(GOLD, f, [[0.25, 62.56], [0.6, 62.33], [1.3, 62.39], [1.75, 62.79], [1.9, 63.19], [1.6, 63.07], [1.2, 62.84], [0.6, 62.9]], -0.05, 0.05);
  }

  // From the grid to the model's own spot, with north up.
  for (const list of s.sets.values()) for (let i = 0; i < list.length; i += 3) { list[i] -= SPOT[0]; list[i + 2] += SPOT[1]; }
  k.lower(ZERO); k.turn(-GRID);
  return k.save();
}
/** The map's own ground at SPOT, so that heights above the sea come out right. */
const ZERO = 4;

if (process.argv[2] === "--save") writeFileSync(process.argv[3], countyHall());
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "county-hall-")), file = join(dir, "model.glb");
  writeFileSync(file, countyHall());
  await addLandmark(process.argv[2], file, {
    building: "r1789966", id: "county-hall", name: "County Hall", by: "jasoncartwright", at: AT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/county-hall.mjs. Walls, roofs, chimneys and courts measured from the Environment Agency's 1 m laser scan of 12 December 2020. Floors, windows and columns of the river front measured from two open photos matched to the scan. The other fronts follow the same floors, with their bays counted in open photos. Sculpture is simplified, and court walls, colors and parts smaller than about half a meter are estimated.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
