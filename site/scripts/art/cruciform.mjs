// The Cruciform Building in London, the old University College Hospital of 1897 to 1906, drawn in code.
// Its plan and roofs are measured from two laser scans by the Environment Agency: 0.5 m from 2012, and 1 m from December 12, 2020.
// Four openly licensed photos, whose cameras were found from corners that the scan knows, were straightened into measured drawings of the walls.
// They gave the windows, bands and gables of the north, east and south wings. No open photo shows the west wing's end or the back yard, so those are drawn like the rest.
// Run with: node site/scripts/art/cruciform.mjs places/gb/london
// Or save it as a file: node site/scripts/art/cruciform.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { lift, masonry } from "./masonry.mjs";
import { cross, mix, sub } from "./tools.mjs";

const { PI, cos, sin, hypot, abs, sqrt, round, max } = Math;
/** Between the four wings. Plans are [east, north] in meters from here along the building, which is turned `TURN` degrees clockwise from true north.
 *  Heights are meters above the street, 27 m above the sea. The map's ground dips under the middle of the building, so everything is raised by `RAISE` to meet the streets. */
const AT = [51.5240605, -0.135112], TURN = 10.5, RAISE = 0.7, FOOT = -2;

const BRICK = "brick #8a4c3d", TERRA = "ashlar #a05c42", CREAM = "ashlar #cdb995", SLATE = "slate #7d8582", LEAD = "lead #a4aaac", WHITE = "paint #e9e6dd", GLASS = "glass #3f4a52", LOUVRE = "paint #46534f", IRON = "metal #2b302f", PIPE = "paint #8a6a5c", GRANITE = "stone #b28d7c", FLOOR = "concrete #98918a", TINT = "glass #54727c";

// The wings. `axis` is how far the middle line of a wing is from the middle of the building, and `shift` how far the whole wing is moved outward.
const WINGS = {
  N: { put: (a, c) => [-1.59 + c, a + 0.55], recess: 1, pavilions: [1, -1], blind: 1, small: false, porch: true },
  E: { put: (a, c) => [a, -0.47 + c], recess: 1, pavilions: [1, -1], small: false },
  S: { put: (a, c) => [0.72 + c, -a - 0.1], recess: 1, pavilions: [], small: true },
  W: { put: (a, c) => [-a - 0.7, 1.75 + c], recess: -1, pavilions: [-1], small: true },
};
/** Half a wing's width, its eaves and ridge, the middle of the crossing block, half that block's length, and how far out it stands. */
const HALF = 4.95, EAVE = 20.85, RIDGE = 23.95, MID = 24.3, BLOCK = 4.55, OUT = 10.75;
/** The end tower: its tip, its shoulders and where its sloping sides begin. */
const TIP = 48.9, SHOULDER = [44.5, 4.4], BACK = 42.3, TOWER = 45.2;
/** Where the narrow bands of terracotta and pale brick run around the whole building. */
const FLOORS = [[4.15, 6.35], [7.72, 9.98], [11.33, 13.62], [15.06, 17.3]];

/** A wall between two corners of a plan, with the side away from `inside` as its front. `x(d)` turns meters from `p` into meters along it. */
function wall(p, q, inside) {
  const flip = (q[0] - p[0]) * (inside[1] - p[1]) - (q[1] - p[1]) * (inside[0] - p[0]) < 0, [a, b] = flip ? [q, p] : [p, q];
  const long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return { long, flip, x: (d) => (flip ? long - d : d), at: (s, y, d = 0) => [a[0] + t[0] * s + t[1] * d, y, -(a[1] + t[1] * s - t[0] * d)] };
}
const area = (p) => p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - a[1] * b[0]; }, 0), left = (p) => (area(p) < 0 ? [...p].reverse() : p);

/** Capital letters in strokes, on a grid 4 wide and 6 high. */
const LETTERS = { C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.4, 4, 1.6, 2.6, 0, 0, 0]], E: [[3.4, 6, 0, 6, 0, 0, 3.4, 0], [0, 3, 2.7, 3]], G: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 4, 0, 4, 2.7, 2.6, 2.7]], I: [[0, 0, 0, 6]], L: [[0, 6, 0, 0, 3.2, 0]], M: [[0, 0, 0.4, 6, 2.2, 1, 4, 6, 4.4, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 0, 1.2, 0, 4.8, 1, 6, 3, 6, 4, 4.8, 4, 1.2, 3, 0, 1, 0]], R: [[0, 0, 0, 6, 2.6, 6, 3.4, 5.2, 3.4, 3.8, 2.6, 3, 0, 3], [1.8, 3, 3.8, 0]], S: [[3.4, 5.2, 2.6, 6, 0.8, 6, 0, 5.2, 0, 4, 3.4, 2.2, 3.4, 0.8, 2.6, 0, 0.8, 0, 0, 0.8]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], U: [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]], V: [[0, 6, 2, 0, 4, 6]], Y: [[0, 6, 2, 3, 4, 6], [2, 3, 2, 0]], " ": [] };

export function cruciform() {
  const k = masonry(), { s } = k;
  /** A flat piece of roof, turned so that it faces up. */
  const roof = (m, ...p) => { const up = cross(sub(p[1], p[0]), sub(p[2], p[0]))[1] > 0, q = up ? p : [...p].reverse(); for (let i = 1; i + 1 < q.length; i++) s.tri(m, q[0], q[i], q[i + 1]); };
  /** A skin over plans at rising heights, in any order around. */
  const skin = (m, plans, o = { cap: false }) => { const turn = area(plans[0][0]) < 0; s.skin(m, plans.map(([p, y]) => lift(turn ? [...p].reverse() : p, y)), o); };
  const block = (m, f, a, b, y0, y1, d0, d1) => { const [u, v] = [f.x(a), f.x(b)].sort((p, q) => p - q); k.block(m, f, u, v, y0, y1, d0, d1); };
  const pane = (m, f, a, b, y0, y1, d) => { const [u, v] = [f.x(a), f.x(b)].sort((p, q) => p - q); k.pane(m, f, u, v, y0, y1, d); };
  /** A block along a wall that is seen from behind too. */
  const curb = (m, f, a, b, y0, y1, d0, d1) => { block(m, f, a, b, y0, y1, d0, d1); const [u, v] = [f.x(a), f.x(b)].sort((p, q) => p - q); s.quad(m, f.at(v, y0, d0), f.at(u, y0, d0), f.at(u, y1, d0), f.at(v, y1, d0)); };
  /** An upright strip seen from both sides, for thin iron. */
  const strip = (m, a, b, w) => { const t = [b[0] - a[0], b[2] - a[2]], l = hypot(...t), n = l > 0.01 ? [0, w / 2, 0] : w; if (Array.isArray(n)) { const p = [a, b, b, a].map((q, i) => [q[0], q[1] + (i < 2 ? -n[1] : n[1]), q[2]]); s.quad(m, ...p); s.quad(m, ...[...p].reverse()); } else for (const [x, z] of [[n / 2, 0], [0, n / 2]]) { const p = [[a[0] - x, a[1], a[2] - z], [a[0] + x, a[1], a[2] + z], [b[0] + x, b[1], b[2] + z], [b[0] - x, b[1], b[2] - z]]; s.quad(m, ...p); s.quad(m, ...[...p].reverse()); } };
  const write = (m, f, mid, y, d, size, words, long) => {
    const q = size / 6, gap = 1.6, wide = (c) => max(0, ...LETTERS[c].flat().filter((_, i) => i % 2 === 0)), all = [...words].reduce((w, c) => w + wide(c) + gap, -gap), g = long / (all * q);
    let x = mid - long / 2;
    for (const c of words) {
      for (const line of LETTERS[c]) for (let i = 0; i + 3 < line.length; i += 2) { const [a, b, e, h] = line.slice(i, i + 4), p = [x + a * q * g, y + b * q], r = [x + e * q * g, y + h * q], l = hypot(r[0] - p[0], r[1] - p[1]), n = [(-(r[1] - p[1]) / l) * size * 0.08, ((r[0] - p[0]) / l) * size * 0.08]; s.quad(m, f.at(p[0] + n[0], p[1] + n[1], d), f.at(p[0] - n[0], p[1] - n[1], d), f.at(r[0] - n[0], r[1] - n[1], d), f.at(r[0] + n[0], r[1] + n[1], d)); }
      x += (wide(c) + gap) * q * g;
    }
  };

  // ---------- Windows ----------
  /** Glass in a white frame. `bars` are the heights of its crossbars, from 0 to 1, and `cols` the panes side by side. */
  const sash = (f, bars, cols = 1, m = WHITE, t = 0.07) => (h, e) => {
    const r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, top = h.arch ? h.y1 - r : h.y1;
    k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e + 0.01);
    k.pane(m, f, h.u0, h.u0 + t, h.y0, top, e + 0.05); k.pane(m, f, h.u1 - t, h.u1, h.y0, top, e + 0.05); k.pane(m, f, h.u0, h.u1, h.y0, h.y0 + 0.1, e + 0.05);
    if (h.arch) k.hoop(m, f, [c, top], [[r, e + 0.05], [r - t, e + 0.05]], 10, 0, 0.5); else k.pane(m, f, h.u0, h.u1, h.y1 - t, h.y1, e + 0.05);
    for (const b of bars) { const y = mix(h.y0, h.y1, b); k.pane(m, f, h.u0, h.u1, y - 0.035, y + 0.035, e + 0.05); }
    for (let i = 1; i < cols; i++) { const u = mix(h.u0, h.u1, i / cols); k.pane(m, f, u - 0.025, u + 0.025, h.y0, h.arch ? top + 0.95 * sqrt(max(0, r * r - (u - c) ** 2)) : h.y1, e + 0.04); }
  };
  const brick = (f) => (h, e) => k.pane(BRICK, f, h.u0, h.u1, h.y0, h.y1, e);
  /** An opening `d` meters from the start of a wall, with a terracotta frame. */
  const hole = (f, d, w, y0, y1, { bars = [0.5], cols = 1, arch, blind, frame = 0.16, sill = true, deep = 0.16 } = {}) => {
    const c = f.x(d), a = c - w / 2, b = c + w / 2, t = frame;
    if (t && arch) { const r = w / 2; k.block(TERRA, f, a - t, a, y0, y1 - r, 0, 0.05); k.block(TERRA, f, b, b + t, y0, y1 - r, 0, 0.05); k.hoop(TERRA, f, [c, y1 - r], [[r + t, 0], [r + t, 0.07], [r, 0.07], [r, 0]], 10, 0, 0.5); }
    else if (t) { k.block(TERRA, f, a - t, a, y0, y1, 0, 0.05); k.block(TERRA, f, b, b + t, y0, y1, 0, 0.05); k.block(TERRA, f, a - t - 0.06, b + t + 0.06, y1, y1 + 0.2, 0, 0.1); }
    if (sill) k.block(TERRA, f, a - t - 0.04, b + t + 0.04, y0 - 0.17, y0, 0, 0.13);
    return { u0: a, u1: b, y0, y1, arch, deep: blind ? 0.08 : deep, side: TERRA, fill: blind ? brick(f) : sash(f, bars, cols) };
  };
  /** A tall ward window: a crossbar near the top, and a terracotta panel or a round grille below the sill. */
  const tall = (f, d, w, [y0, y1], i) => {
    const c = f.x(d);
    if (i === 3) { k.block(TERRA, f, c - 0.75, c + 0.75, 14.0, 14.9, 0, 0.04); k.hoop(IRON, f, [c, 14.48], [[0.3, 0.05], [0.01, 0.05]], 14); k.hoop(TERRA, f, [c, 14.48], [[0.42, 0.04], [0.42, 0.1], [0.29, 0.1], [0.29, 0.05]], 14); for (const u of [-0.12, 0.12]) { k.pane(TERRA, f, c + u - 0.025, c + u + 0.025, 14.2, 14.76, 0.07); k.pane(TERRA, f, c - 0.3, c + 0.3, 14.48 + u - 0.025, 14.48 + u + 0.025, 0.07); } }
    if (i === 1 || i === 2) { k.block(TERRA, f, c - 0.66, c + 0.66, y0 - 0.95, y0 - 0.15, 0, 0.05); for (const u of i === 1 ? [-0.36, 0, 0.36] : [-0.26, 0.26]) k.pane(IRON, f, c + u - 0.11, c + u + 0.11, y0 - 0.75, y0 - 0.32, 0.06); k.block(TERRA, f, c - 0.72, c + 0.72, y0 - 1.05, y0 - 0.95, 0, 0.1); }
    return hole(f, d, w, y0, y1, { bars: [0.44, 0.8], frame: 0.2 });
  };
  /** Two curls and a point over a tower window. */
  const pediment = (f, d, y) => { const c = f.x(d); k.slab(TERRA, f, [[-0.5, 0], [0.5, 0], [0.42, 0.16], [0.16, 0.2], [0.1, 0.42], [0.17, 0.52], [0, 0.82], [-0.17, 0.52], [-0.1, 0.42], [-0.16, 0.2], [-0.42, 0.16]].map(([u, z]) => [c + u, y + z]), 0, 0.13); };
  /** A low arched hood over a small window. */
  const hood = (f, d, w, y) => { const c = f.x(d), r = w / 2 + 0.22; k.slab(TERRA, f, [[-r, 0], [r, 0], ...[0.6, 0.3, 0, -0.3, -0.6].map((t) => [r * t * 1.2, 0.24 * sqrt(1 - t * t)])].map(([u, z]) => [c + u, y + z]), 0, 0.1); };

  // ---------- Lines that run along the walls ----------
  const bands = (f, list, a = 0, b = f.long) => { for (const [y0, y1, m = CREAM, d = 0.012] of list) { if (d < 0.03) k.pane(m, f, a, b, y0, y1, d); else k.block(m, f, a, b, y0, y1, 0, d); } };
  const STRIPES = [[16.2, 16.36], [16.65, 16.81], [17.1, 17.26]], LINES = [[10.92, 11.06], [11.06, 11.16, TERRA, 0.07], [14.25, 14.42], [14.78, 14.92], [14.92, 15.03, TERRA, 0.07]];
  /** The main ledge under the top floor, with its row of small blocks. */
  const cornice = (f, y = 18.45, a = 0, b = f.long, out = 0.42, e = 0) => {
    k.mould(TERRA, f, a, b, [[0, y - 0.85], [0.09, y - 0.82], [0.09, y - 0.5], [out * 0.55, y - 0.42], [out * 0.6, y - 0.28], [out, y - 0.16], [out, y - 0.04], [0, y + 0.04]].map(([d, z]) => [d + e, z]));
    k.row(TERRA, f, a + 0.05, b - 0.05, 0.46, 0.2, y - 0.74, y - 0.46, e + 0.09, e + 0.24);
  };
  const pipe = (f, d, y0, y1) => block(PIPE, f, d - 0.06, d + 0.06, y0, y1, 0.02, 0.16);
  const gutter = (f, y, a = 0, b = f.long) => { k.block(TERRA, f, a, b, y - 0.3, y - 0.08, 0, 0.12); k.block(IRON, f, a, b, y - 0.08, y + 0.05, 0, 0.24); };
  const strips = (f, list, y0, y1, w = 0.24, d = 0.09) => { for (const u of list) { block(TERRA, f, u - w / 2, u + w / 2, y0, y1, 0, d); block(TERRA, f, u - w / 2 - 0.05, u + w / 2 + 0.05, y1 - 0.18, y1 - 0.06, 0, d + 0.05); } };

  /** A pointed roof with a lead tip and a ball. `plan` is its edge. */
  const cone = (plan, y, high, over = 0.2) => {
    const c = plan.reduce((t, p) => [t[0] + p[0] / plan.length, t[1] + p[1] / plan.length], [0, 0]), at = (t) => plan.map((p) => [mix(c[0], p[0], t), mix(c[1], p[1], t)]), g = 1 + over;
    skin(IRON, [[at(g), y - 0.06], [at(g), y + 0.05]]); skin(SLATE, [[at(g), y + 0.05], [at(0.62), y + high * 0.36], [at(0.28), y + high * 0.75]]); skin(LEAD, [[at(0.31), y + high * 0.72], [at(0.12), y + high * 0.88], [at(0.05), y + high]]);
    k.turned(PIPE, ...c, [[0.05, y + high], [0.05, y + high + 0.25], [0.12, y + high + 0.32], [0.12, y + high + 0.4], [0.05, y + high + 0.47], [0.05, y + high + 0.85], [0.01, y + high + 1]], 8);
    k.lid(TERRA, left(at(g)), y - 0.06, true);
  };

  for (const wing of Object.values(WINGS)) {
    const P = wing.put, W = (p, q, inside) => wall(P(...p), P(...q), P(...inside)), R = (a, c, y) => { const [e, n] = P(a, c); return [e, y, -n]; };
    const slope = (c) => mix(RIDGE, EAVE, abs(c) / HALF);

    for (const g of [1, -1]) {
      const recess = wing.recess === g, pavilion = wing.pavilions.includes(g);
      // ---------- The inner half, next to the middle ----------
      {
        const f = W([10.9, g * HALF], [MID - BLOCK, g * HALF], [15, 0]), list = [], cols = [3.8, 6.5];
        for (const d of cols) FLOORS.forEach((y, i) => list.push(tall(f, d, 0.92, y, i)));
        for (const d of [2.5, 3.8, 5.15, 6.5]) list.push(hole(f, d, 0.84, 18.88, 20.15, { arch: true, bars: [0.5] }));
        for (const [y0, y1] of [[4.9, 6.35], [8.5, 9.98], [12.1, 13.6], [15.1, 16.55], [18.9, 20.1]]) list.push(hole(f, 1.2, 0.5, y0, y1, { blind: true, sill: false }));
        k.wall(BRICK, f, 0, f.long, FOOT, EAVE, 0, list); bands(f, LINES); for (const [a, b] of [[0, 3.0], [4.65, 5.7], [7.4, f.long]]) bands(f, STRIPES, f.flip ? f.x(b) : a, f.flip ? f.x(a) : b);
        cornice(f); gutter(f, EAVE); strips(f, [1.85, 3.15, 4.48, 5.82, 7.2], 18.5, 20.5); strips(f, [3.08, 4.52, 5.78, 7.22], 15.0, 17.6); for (const d of [2.1, 8.4]) pipe(f, d, 2, 20.6);
        for (const d of cols) dormer(R, 10.9 + d, g);
      }
      // ---------- The outer half ----------
      {
        const from = MID + BLOCK, end = recess ? 37.45 : pavilion ? 39.6 : BACK, f = W([from, g * HALF], [end, g * HALF], [33, 0]), at = (a) => a - from, list = [];
        const cols = recess ? [31.2, 34.1] : [30.9, 33.55, 36.2];
        // On the side without a fire escape, the top ward floor has fewer windows.
        for (const a of cols) FLOORS.forEach((y, i) => { if (recess || i < 3 || a === 30.9 + 0 || a === 31.2) list.push(tall(f, at(a), 0.96, y, i)); });
        if (recess) { for (const [y0, y1] of [[4.2, 5.3], [7.6, 8.95], [11.25, 12.6], [15.03, 16.4], [18.85, 19.85]]) list.push(hole(f, at(36.55), 0.46, y0, y1)); }
        else { list.push(hole(f, at(33.6), 0.42, 15.05, 16.1)); list.push(hole(f, at(35.9), 1.25, 18.9, 19.9, { bars: [], cols: 3 })); hood(f, at(35.9), 1.25, 19.95); list.push(hole(f, at(33.6), 0.42, 18.9, 19.95)); }
        for (const a of recess ? cols : [30.9]) list.push(hole(f, at(a), 0.9, 18.85, 20.12, { arch: true, bars: [0.5] }));
        for (const a of recess ? [32.65, 35.5] : [32.3]) list.push(hole(f, at(a), 0.9, 18.85, 20.15, { arch: true, blind: true, sill: false }));
        k.wall(BRICK, f, 0, f.long, FOOT, EAVE, 0, list); bands(f, LINES);
        for (const [a, b] of recess ? [[from, 30.45], [32.0, 33.35], [34.9, end]] : [[from, 30.1], [31.7, end]]) bands(f, STRIPES, f.flip ? f.x(at(b)) : at(a), f.flip ? f.x(at(a)) : at(b));
        cornice(f); gutter(f, EAVE); strips(f, (recess ? [30.45, 31.95, 33.35, 34.85, 36.1, 37.1] : [30.15, 31.65, 32.95, 34.6, 37.2]).map(at), 18.5, 20.5); strips(f, (recess ? [30.45, 31.95, 33.35, 34.85] : [30.15, 31.65]).map(at), 15.0, 17.6);
        pipe(f, at(29.6), 2, 20.6); pipe(f, at(recess ? 37.2 : 38.6), 2, 17.5);
        for (const a of recess ? cols : [30.9]) dormer(R, a, g);
        // ---------- The open recess with its iron stairs ----------
        if (recess) {
          const [a0, a1, back] = [37.45, 39.6, g * 2.4], w = W([a0, back], [a1, back], [38, 0]), ends = [W([a0, g * HALF], [a0, back], [30, g * 3]), W([a1, back], [a1, g * HALF], [45, g * 3])];
          const door = (y) => ({ u0: w.long / 2 - 0.5, u1: w.long / 2 + 0.5, y0: y, y1: y + 2.1, deep: 0.1, side: TERRA, fill: (h, e) => k.pane(IRON, w, h.u0, h.u1, h.y0, h.y1, e) });
          k.wall(BRICK, w, 0, w.long, FOOT, EAVE, 0, [2.3, 8.6, 12.4, 16.2].map(door)); for (const q of ends) { k.pane(BRICK, q, 0, q.long, FOOT, EAVE, 0); bands(q, LINES); }
          k.lid(FLOOR, left([[a0, back], [a1, back], [a1, g * 5.8], [a0, g * 5.8]].map((p) => P(...p))), 2.26);
          const front = W([a0, g * HALF], [a1, g * HALF], [38, 0]), r = (a1 - a0) / 2 - 0.12;
          k.wall(TERRA, front, 0, front.long, 18.5, EAVE, 0, [{ u0: 0.12, u1: front.long - 0.12, y0: 18.5, y1: 20.2, arch: true, deep: 0.45 }]); k.hoop(TERRA, front, [front.long / 2, 20.2 - r], [[r + 0.16, 0], [r + 0.16, 0.08], [r, 0.08]], 14, 0, 0.5); gutter(front, EAVE);
          for (const y of [8.5, 12.3, 16.1]) {
            // A curved landing, a railing and a straight flight down.
            const mid = (a0 + a1) / 2, bow = Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * PI; return [mid - 1.25 * cos(t), g * (HALF + 0.05 + 0.95 * sin(t))]; }), plan = [[a0, back], ...bow, [a1, back]].map((p) => P(...p));
            skin(IRON, [[plan, y - 0.2], [plan, y]], { cap: true, base: true });
            const rail = bow.map((p) => R(...p, 0)), high = 1.95;
            rail.slice(1).forEach((b, i) => { const a = rail[i]; for (const z of [0.1, high]) strip(IRON, [a[0], y + z, a[2]], [b[0], y + z, b[2]], 0.05); for (const t of [0, 0.33, 0.66]) { const x = mix(a[0], b[0], t), z = mix(a[2], b[2], t); strip(IRON, [x, y, z], [x, y + high + 0.12, z], 0.035); } });
          }
          for (const y of [2.3, 8.5, 12.3]) for (let i = 0; i < 12; i++) { const top = y === 2.3 ? 8.5 : y + 3.8, z = mix(y, top - 0.2, (i + 1) / 13), a = mix(a0 + 0.1, a1 - 0.35, (i % 12) / 11), c = g * 3.1, p = [[a, c - 0.45], [a + 0.3, c - 0.45], [a + 0.3, c + 0.45], [a, c + 0.45]].map((q) => P(...q)); skin(IRON, [[p, z - 0.05], [p, z]], { cap: true, base: true }); }
          roof(SLATE, R(a0, g * HALF, EAVE), R(a1, g * HALF, EAVE), R(a1, 0, RIDGE), R(a0, 0, RIDGE));
        }
      }
      // ---------- The square bay beside the tower ----------
      const mids = [[17.0, 17.6, 15.3, 16.5], [13.35, 13.95, 11.4, 12.65], [9.55, 10.15, 7.65, 8.95], [5.75, 6.35, 3.95, 5.15]];
      if (pavilion) {
        const c = g * 5.75, a0 = 39.6, a1 = BACK, f = W([a0, c], [a1, c], [41, 0]), all = [f, W([a0, g * 2.4], [a0, c], [41, g * 3]), W([a1, c], [a1, g * 4.9], [41, g * 3])], mid = f.long / 2, list = [];
        mids.forEach(([u0, u1, t0, t1], i) => { if (i === 3 && recess) return; list.push(hole(f, mid, 0.52, u0, u1, { bars: [] }), hole(f, mid, 0.52, t0, t1)); if (i) hood(f, mid, 0.52, u1 + 0.2); });
        list.push(hole(f, mid, 0.85, 18.95, 20.2, { arch: true }));
        if (recess) { list.push(hole(f, mid, 1.0, 2.9, 5.4, { arch: true, cols: 3, bars: [0.35, 0.7] })); block(TERRA, f, -0.1, f.long + 0.1, 6.35, 6.6, 0, 0.8); block(CREAM, f, -0.15, f.long + 0.15, 6.6, 6.85, 0, 0.95); for (const d of [0.15, f.long - 0.15]) block(TERRA, f, d - 0.15, d + 0.15, 5.3, 6.35, 0, 0.6); }
        all.forEach((q, i) => { k.wall(BRICK, q, 0, q.long, FOOT, 21, 0, i ? [] : list); bands(q, [...LINES, ...STRIPES]); cornice(q, 18.7); k.block(TERRA, q, 0, q.long, 20.7, 21, 0, 0.12); }); strips(f, [0.6, f.long - 0.6], 18.75, 20.7);
        cone([[a0, c], [a1, c], [a1, g * 2.6], [a0, g * 2.6]].map((p) => P(...p)), 21, 2.3, 0.14);
      }
      // ---------- The sloping wall between the bay and the tower's front ----------
      {
        const f = W([BACK, g * 4.95], [SHOULDER[0], g * SHOULDER[1]], [43, 0]), list = [];
        for (const d of [0.62, 1.45]) { mids.forEach(([u0, u1, t0, t1], i) => { list.push(hole(f, d, 0.4, u0, u1, { bars: [], frame: 0.1 }), hole(f, d, 0.4, t0, t1, { frame: 0.1 })); if (i) hood(f, d, 0.4, u1 + 0.2); }); list.push(hole(f, d, 0.4, 19.3, 20.2, { arch: true, bars: [], frame: 0.08, blind: d > 1 })); }
        k.wall(BRICK, f, 0, f.long, FOOT, EAVE, 0, list); bands(f, LINES); bands(f, STRIPES.map(([a, b]) => [a + 0.03, b])); cornice(f, 18.85); gutter(f, EAVE);
      }
      // ---------- One of the tower's two fronts ----------
      {
        const f = W([TIP, 0], [SHOULDER[0], g * SHOULDER[1]], [44, 0]), list = [], small = [[16.88, 17.52], [13.12, 13.75], [9.15, 9.75], [5.3, 5.95]], high = [[15.2, 16.42], [11.32, 12.55], [7.3, 8.55], [3.4, 4.7]];
        [1.2, 3.1, 5.02].forEach((d, n) => {
          if (wing.small) { high.slice(0, 3).forEach((y, i) => { list.push(hole(f, d, 0.42, ...y), hole(f, d, 0.42, ...small[i], { bars: [] })); if (i) hood(f, d, 0.42, small[i][1] + 0.2); }); list.push(hole(f, d, 0.7, 3.4, 5.6, { blind: true })); }
          else { high.forEach((y, i) => { list.push(hole(f, d, 0.44, ...y)); if (n === 1) { list.push(hole(f, d, 0.44, ...small[i], { bars: [] })); if (i) hood(f, d, 0.44, small[i][1] + 0.2); } else if (i < 2) pediment(f, d, y[1] + 0.2); }); }
          list.push(hole(f, d, 0.8, 19.15, 20.3, { arch: true, bars: [0.4], sill: false }));
        });
        k.wall(BRICK, f, 0, f.long, FOOT, EAVE, 0, list);
        bands(f, [[14.45, 14.6], [14.92, 15.06, TERRA, 0.09], [10.95, 11.08], [11.08, 11.2, TERRA, 0.09], [2.95, 3.12, TERRA, 0.1], [1.85, 2.2, TERRA, 0.12], ...(wing.small ? [[12.75, 12.9]] : [])]);
        for (const [a, b] of [[0, 0.8], [1.62, 2.3], [3.8, 4.58], [5.45, f.long]]) bands(f, [[17.2, 17.34], [16.8, 16.94], [16.4, 16.54]], f.flip ? f.x(b) : a, f.flip ? f.x(a) : b);
        block(BRICK, f, 2.32, 2.52, 3.1, 18, 0, 0.1); block(BRICK, f, 3.7, 3.9, 3.1, 18, 0, 0.1); pipe(f, 3.98, 2, 18);
        cornice(f, 18.88, 0, f.long, 0.5); strips(f, [2.15, 4.07], 18.9, 20.6); gutter(f, EAVE);
        if (wing.porch) { // A round hood on columns over a door, on the side of Gower Street, and a flatter one around the corner.
          const deep = g > 0 ? 1.5 : 0.55, c = f.x(3.1); k.hoop(LEAD, f, [c, 3.7], [[1.65, 0], [1.65, deep]], 14, 0, 0.5); k.hoop(TERRA, f, [c, 3.7], [[1.65, deep], [1.25, deep], [1.25, 0]], 14, 0, 0.5); for (const d of [-1.45, 1.45]) { k.block(TERRA, f, c + d - 0.2, c + d + 0.2, FOOT, 3.7, 0, deep); } k.pane(IRON, f, c - 1, c + 1, 0.4, 3.2, 0.06); k.hoop(TERRA, f, [c, 3.7], [[1.25, 0.05], [0.01, 0.05]], 14, 0, 0.5);
        }
      }
      // ---------- Half of the block across the wing ----------
      {
        const lo = MID - BLOCK, hi = MID + BLOCK, cut = [3.55, 9.35], inside = [MID, g * 6], F = W([MID - cut[0], g * OUT], [MID + cut[0], g * OUT], inside), m = cut[0], list = [];
        const blind = wing.blind === g;
        for (const d of [-1.42, 1.42]) FLOORS.forEach((y, i) => list.push(tall(F, m + d, 0.92, y, i)));
        k.wall(BRICK, F, 0, F.long, FOOT, 18.5, 0, list); bands(F, LINES); for (const [a, b] of [[0, 1.3], [2.95, 4.15], [5.8, F.long]]) bands(F, STRIPES, a, b); strips(F, [1.42, 2.85, 4.25, 5.68], 15, 17.6);
        for (const e of [-1, 1]) {
          const a = MID + e * BLOCK, q = W([a, g * HALF], [a, g * cut[1]], [MID, g * 7]), cant = W([a, g * cut[1]], [MID + e * cut[0], g * OUT], inside), win = [];
          const mid = q.long / 2 + 0.1; FLOORS.forEach((y, i) => win.push(tall(q, mid, 0.9, y, i))); k.wall(BRICK, q, 0, q.long, FOOT, 18.5, 0, win); bands(q, LINES); 
          const slits = [[4.2, 5.35], [7.75, 9.1], [11.4, 12.75], [15.1, 16.5]].map(([y0, y1]) => hole(cant, cant.long / 2, 0.42, y0, y1)); k.wall(BRICK, cant, 0, cant.long, FOOT, 18.5, 0, slits); bands(cant, LINES); bands(cant, STRIPES.slice(1)); pipe(cant, 0.12, 2, 17.4);
          // Steps of terracotta carry the square top over the sloping corner.
          for (let i = 0; i < 4; i++) { const t = (i + 1) / 5, y = 16.9 + i * 0.22, p = [[a, g * mix(cut[1], OUT, 0)], [MID + e * mix(cut[0], cut[0], t), g * OUT], [mix((a + MID + e * cut[0]) / 2, a, t), g * mix((cut[1] + OUT) / 2, OUT, t)]].map((v) => P(...v)); k.lid(TERRA, left(p), y, true); skin(TERRA, [[p, y], [p, y + 0.22]]); }
          k.lid(TERRA, left([[a, g * cut[1]], [MID + e * cut[0], g * OUT], [a, g * OUT]].map((v) => P(...v))), 17.6, true);
        }
        // The square top: a ledge all around, side windows, and a gable with a great half-round window.
        const G = W([lo, g * OUT], [hi, g * OUT], inside), top = [G, W([lo, g * HALF], [lo, g * OUT], [MID, g * 7]), W([hi, g * HALF], [hi, g * OUT], [MID, g * 7])], c = BLOCK;
        top.forEach((q, i) => {
          k.pane(BRICK, q, 0, q.long, 17.6, 18.5, 0); cornice(q, 18.5, -0.35, q.long + 0.35, 0.5);
          if (i) { const d = q.long / 2; k.wall(BRICK, q, 0, q.long, 18.5, EAVE, 0, [hole(q, d, 0.85, 18.88, 20.15, { arch: true })]); gutter(q, EAVE); strips(q, [d - 0.75, d + 0.75, q.long - 0.3], 18.5, 20.5); }
        });
        const lunette = { u0: c - 1.75, u1: c + 1.75, y0: 19.0, y1: 21.5, arch: true, deep: blind ? 0.25 : 0.2, side: TERRA, fill: (h, e) => {
          if (blind) return k.pane(BRICK, G, h.u0, h.u1, h.y0, h.y1, e);
          k.pane(GLASS, G, h.u0, h.u1, h.y0, h.y1, e + 0.01); k.hoop(WHITE, G, [c, 19.75], [[1.75, e + 0.06], [1.62, e + 0.06]], 16, 0, 0.5);
          for (const u of [-1.05, -0.38, 0.38, 1.05]) k.pane(WHITE, G, c + u - 0.05, c + u + 0.05, 19, 19.75 + sqrt(1.75 ** 2 - u * u) - 0.05, e + 0.06); for (const y of [19.05, 19.8, 20.5]) { const w = y > 19.75 ? sqrt(1.75 ** 2 - (y - 19.75) ** 2) : 1.75; k.pane(WHITE, G, c - w, c + w, y - 0.04, y + 0.04, e + 0.05); }
        } };
        k.wall(BRICK, G, 0, G.long, 18.5, 21.5, 0, [lunette, ...[1.45, 7.65].map((d) => hole(G, d, 0.5, 19.0, 19.98, { blind, cols: 2, sill: false }))]);
        k.hoop(TERRA, G, [c, 19.75], [[2.02, 0], [2.02, 0.1], [1.75, 0.1], [1.75, 0]], 20, 0, 0.5);
        k.slab(BRICK, G, [[0.5, 21.45], [2 * c - 0.5, 21.45], [c + 2.2, 22.85], [c - 2.2, 22.85]], -0.4, 0); bands(G, [[20.62, 20.76, CREAM], [21.02, 21.16, CREAM]], 0.62, 2.3); bands(G, [[20.62, 20.76, CREAM], [21.02, 21.16, CREAM]], 2 * c - 2.3, 2 * c - 0.62); k.block(TERRA, G, 0.6, 2.35, 20.2, 20.34, 0, 0.1); k.block(TERRA, G, 2 * c - 2.35, 2 * c - 0.6, 20.2, 20.34, 0, 0.1); k.block(TERRA, G, 0, 2 * c, 18.72, 18.9, 0, 0.14);
        for (const d of [0.28, 2 * c - 0.28]) { curb(TERRA, G, d - 0.3, d + 0.3, 18.5, 21.3, -0.55, 0.1); curb(TERRA, G, d - 0.38, d + 0.38, 21.3, 21.52, -0.62, 0.2); }
        for (const d of [c - 2.12, c + 2.12]) { curb(TERRA, G, d - 0.16, d + 0.16, 18.5, 22.8, -0.4, 0.14); } curb(TERRA, G, c - 0.14, c + 0.14, 21.55, 22.8, -0.4, 0.14);
        for (const e of [-1, 1]) { k.block(TERRA, G, c + e * 1.05 - 0.8, c + e * 1.05 + 0.8, 22.18, 22.62, 0, 0.05); for (let i = 0; i < 7; i++) k.pane(IRON, G, c + e * 1.05 - 0.66 + i * 0.2, c + e * 1.05 - 0.54 + i * 0.2, 22.31, 22.5, 0.06); }
        curb(TERRA, G, c - 2.42, c + 2.42, 22.8, 23.02, -0.5, 0.28); k.slab(BRICK, G, [[c - 1.7, 23.02], [c + 1.7, 23.02], [c, 24.15]], -0.35, 0.02); bands(G, [[23.3, 23.42, CREAM, 0.03]], c - 1.1, c + 1.1);
        for (const e of [-1, 1]) { const run = ([u0, y0], [u1, y1]) => k.slab(TERRA, G, [[c + e * u0, y0], [c + e * u1, y1], [c + e * u1, y1 + 0.2], [c + e * u0, y0 + 0.2]], -0.45, 0.14); run([1.85, 22.98], [0, 24.18]); run([4.1, 21.35], [2.2, 22.78]); }
        { const [e, , n] = G.at(c, 0, -0.12); k.turned(TERRA, e, -n, [[0.2, 24.3], [0.2, 24.42], [0.14, 24.5], [0.14, 24.75], [0.21, 24.82], [0.16, 24.98], [0.05, 25.08], [0.03, 25.35], [0.01, 25.4]], 8); }
        for (const e of [-1, 1]) { roof(SLATE, R(MID + e * BLOCK, g * HALF, EAVE), R(MID + e * BLOCK, g * (OUT - 0.4), EAVE), R(MID, g * (OUT - 0.4), RIDGE), R(MID, 0, RIDGE)); roof(SLATE, R(MID + e * BLOCK, g * HALF, EAVE), R(MID, 0, RIDGE), R(MID + e * BLOCK, 0, RIDGE)); }
        const [p, q] = [R(MID, g * (OUT - 0.4), RIDGE + 0.05), R(MID, 0, RIDGE + 0.05)]; s.bar(SLATE, p, q, -0.3, 0.14);
        // The great chimney in the corner toward the middle, seen from Gower Street.
        if (wing.recess === g && !wing.small || wing === WINGS.W && g < 0) { const a = lo - 0.45, z = [18.4, 22.35], plan = (e) => [[a - 0.45 - e, g * 5.3 - e * g], [a + 0.45 + e, g * 5.3 - e * g], [a + 0.45 + e, g * 7.6 + e * g], [a - 0.45 - e, g * 7.6 + e * g]].map((v) => P(...v)); skin(TERRA, [[plan(-0.3), 17.6], [plan(0), 18.4], [plan(0), z[1] - 0.25], [plan(0.18), z[1]], [plan(0.18), z[1] + 0.18], [plan(0.02), z[1] + 0.25]], { cap: true }); for (const e of [0.5, 1.05, 1.6]) for (const o of [-1, 1]) { const f = W([a + o * 0.45, g * 5.3], [a + o * 0.45, g * 7.6], [a, g * 6]); block(CREAM, f, e, e + 0.16, 18.6, 21.9, 0, 0.05); } for (let i = 0; i < 4; i++) k.turned(TERRA, ...P(a, g * (5.7 + i * 0.5)), [[0.17, z[1] + 0.2], [0.14, z[1] + 0.5]], 8); }
      }
      // ---------- Roofs over the two halves of the wing ----------
      for (const [a, b] of [[10.9, MID - BLOCK], [MID + BLOCK, recess ? 37.45 : 39.6], [39.6, 43.2]]) roof(SLATE, R(a, g * HALF, EAVE), R(b, g * HALF, EAVE), R(b, 0, RIDGE), R(a, 0, RIDGE));
      if (recess) for (const a of [37.45, 39.6]) roof(SLATE, R(a - 0.001, g * HALF, EAVE), R(a + 0.001, g * HALF, EAVE), R(a, 0, RIDGE));
    }
    s.bar(SLATE, R(10.9, 0, RIDGE + 0.05), R(MID, 0, RIDGE + 0.05), -0.3, 0.14); s.bar(SLATE, R(MID, 0, RIDGE + 0.05), R(43.2, 0, RIDGE + 0.05), -0.3, 0.14);

    // ---------- The tower's roof ----------
    const eaves = [[TIP + 0.25, 0], [SHOULDER[0] + 0.1, SHOULDER[1] + 0.2], [BACK - 0.2, 5.0], [BACK - 0.2, -5.0], [SHOULDER[0] + 0.1, -SHOULDER[1] - 0.2]].map((p) => P(...p)), foot = (r) => [[TOWER + r, 0], [TOWER, r], [TOWER - r * 0.55, r * 0.45], [TOWER - r * 0.55, -r * 0.45], [TOWER, -r]].map((p) => P(...p));
    const half = eaves.map((p, i) => { const q = foot(2.75)[i]; return [mix(p[0], q[0], 0.58), mix(p[1], q[1], 0.58)]; });
    skin(SLATE, [[eaves, EAVE + 0.03], [half, 22.05], [foot(2.75), 23.45]]); const square = (r) => [[TOWER + r, 0], [TOWER, r], [TOWER - r, 0], [TOWER, -r]].map((p) => P(...p));
    skin(LEAD, [[square(2.8), 23.1], [square(2.8), 23.45], [square(2.95), 23.6], [square(2.6), 23.75]]); skin(LOUVRE, [[square(2.62), 23.7], [square(2.62), 25.0], [square(3.05), 25.0], [square(3.05), 25.2]]);
    const sq = square(2.62); sq.forEach((p, i) => { // Three groups of small arched openings on each side.
      const f = wall(p, sq[(i + 1) % 4], P(TOWER, 0)); for (const c of [0.65, f.long / 2, f.long - 0.65]) { for (const u of [-0.36, 0, 0.36]) { k.pane(IRON, f, c + u - 0.13, c + u + 0.13, 23.85, 24.65, 0.015); k.hoop(IRON, f, [c + u, 24.65], [[0.13, 0.015], [0.01, 0.015]], 8, 0, 0.5); for (const y of [24.05, 24.3, 24.55]) k.pane(LOUVRE, f, c + u - 0.13, c + u + 0.13, y, y + 0.07, 0.03); } }
      for (const c of [0.08, 1.26, f.long - 1.26, f.long - 0.08]) k.block(LOUVRE, f, c - 0.07, c + 0.07, 23.75, 24.95, 0, 0.1);
    });
    skin(SLATE, [[3.1, 25.2], [2.3, 25.75], [1.72, 26.45], [1.22, 27.4], [0.8, 28.3], [0.5, 29.05]].map(([r, y]) => [square(r), y])); skin(LEAD, [[0.55, 29.0], [0.3, 29.5], [0.15, 30.2], [0.12, 30.6]].map(([r, y]) => [square(r), y]));
    k.turned(LEAD, ...P(TOWER, 0), [[0.12, 30.55], [0.26, 30.68], [0.26, 30.82], [0.12, 30.95], [0.09, 31.4], [0.03, 31.5], [0.02, 31.95], [0.01, 32]], 10);
    // ---------- Three corner turrets, standing out on steps ----------
    for (const [a, c] of [[TIP, 0], [SHOULDER[0], SHOULDER[1]], [SHOULDER[0], -SHOULDER[1]]]) {
      // Each has a flat front across the corner, and two sides that run back into the tower.
      const tip = c === 0, n = tip ? [1, 0] : [0.42, Math.sign(c) * 0.9], t = [-n[1], n[0]], at = (out, w) => [[-0.95, -w], [-0.95, w], [out - 0.45, w + 0.12], [out, w * 0.72], [out, -w * 0.72], [out - 0.45, -w - 0.12]].map(([d, e]) => P(a + n[0] * d + t[0] * e, c + n[1] * d + t[1] * e)), o = tip ? 0.12 : 0.28;
      skin(TERRA, [[-0.6, 0.25, 16.95], [-0.42, 0.45, 17.25], [-0.42, 0.45, 17.32], [-0.2, 0.65, 17.6], [-0.2, 0.65, 17.7], [0, 0.85, 17.95], [0, 0.85, 18.05], [0.18, 1.0, 18.3], [0.18, 1.0, 18.62], [0.4, 1.15, 18.78], [0.4, 1.15, 18.95], [0.05, 0.98, 19.02]].map(([d, w, y]) => [at(d + o, w), y]));
      const plan = at(o, 0.95), hub = P(a - n[0] * 0.4, c - n[1] * 0.4);
      plan.forEach((p, i) => { if (!i) return; const q = plan[(i + 1) % plan.length], f = wall(p, q, hub), l = f.long; if (l < 0.3) return; const w = 0.3, spots = l > 1.2 ? [l / 2 - 0.36, l / 2 + 0.36] : l > 0.6 ? [l / 2] : []; k.wall(TERRA, f, 0, l, 18.95, 21, 0, spots.map((u) => ({ u0: u - w / 2, u1: u + w / 2, y0: 19.35, y1: 20.4, arch: true, deep: 0.25, fill: (h, e) => k.pane(IRON, f, h.u0, h.u1, h.y0, h.y1, e) }))); k.block(TERRA, f, 0, l, 20.62, 20.76, 0, 0.1); k.block(TERRA, f, 0, l, 19.12, 19.26, 0, 0.07); });
      cone(plan, 21, 1.75, 0.24);
    }
    // The wing's inner end: brick up to the roof, with a pair of chimneys.
    const inner = W([10.9, -HALF], [10.9, HALF], [15, 0]); k.pane(BRICK, inner, 0, inner.long, FOOT, EAVE, 0); k.slab(BRICK, inner, [[0, EAVE], [inner.long, EAVE], [inner.long / 2, RIDGE]], -0.3, 0);
    for (const c of wing === WINGS.S ? [-2.3] : wing === WINGS.W ? [] : [3.55, -3.3]) stack(P, 11.4, c, 0.62, 1.15, EAVE - 1, 25.1);
    if (wing === WINGS.N) stack(P, 36.3, 2.4, 0.55, 0.55, 21.5, 25.4);
  }
  /** A square chimney with pale stripes and openings below its cap. */
  function stack(P, a, c, x, y, z0, z1) {
    const plan = (e) => [[a - x - e, c - y - e], [a + x + e, c - y - e], [a + x + e, c + y + e], [a - x - e, c + y + e]].map((p) => P(...p));
    skin(BRICK, [[plan(0), z0], [plan(0), z1 - 1.05]]); skin(TERRA, [[plan(0), z1 - 1.05], [plan(0.1), z1 - 0.98], [plan(0.02), z1 - 0.9], [plan(0.02), z1 - 0.15], [plan(0.2), z1], [plan(0.2), z1 + 0.12]], { cap: true });
    const p = plan(0); p.forEach((v, i) => { const f = wall(v, p[(i + 1) % 4], P(a, c)); for (let z = z1 - 1.5; z > z0 + 0.3; z -= 0.5) k.pane(CREAM, f, 0, f.long, z, z + 0.17, 0.012); const n = max(1, round(f.long / 0.65)); for (let j = 0; j < n; j++) { const u = ((j + 0.5) * f.long) / n; k.pane(IRON, f, u - 0.17, u + 0.17, z1 - 0.8, z1 - 0.25, 0.035); } });
  }
  /** A small dormer of two lights over the wall, with a flat top that runs back into the roof. */
  function dormer(R, a, g) {
    const c = g * (HALF - 0.05), y0 = EAVE, y1 = 21.95, back = g * (HALF * (RIDGE - y1) / (RIDGE - EAVE)), w = 0.72, plan = (x) => { const p = R(...x, 0); return [p[0], -p[2]]; };
    const f = wall(plan([a - w, c]), plan([a + w, c]), plan([a, 0]));
    k.wall(TERRA, f, 0, f.long, y0 - 0.1, y1, 0, [0.45, 0.99].map((d) => ({ u0: d - 0.18, u1: d + 0.18, y0: y0 + 0.12, y1: y1 - 0.2, deep: 0.1, side: WHITE, fill: sash(f, [], 1, WHITE, 0.05) })));
    for (const d of [0.09, f.long / 2, f.long - 0.09]) k.block(TERRA, f, d - 0.07, d + 0.07, y0, y1, 0, 0.09); k.block(TERRA, f, -0.12, f.long + 0.12, y1, y1 + 0.16, -0.3, 0.24);
    for (const e of [-1, 1]) { const t = [R(a + e * w, c, y0), R(a + e * w, c, y1), R(a + e * w, back, y1)]; s.tri(TERRA, ...t); s.tri(TERRA, ...[...t].reverse()); }
    roof(LEAD, R(a - w - 0.1, c, y1 + 0.14), R(a + w + 0.1, c, y1 + 0.14), R(a + w + 0.1, back, y1 + 0.06), R(a - w - 0.1, back, y1 + 0.06));
  }

  // ---------- The middle: eight sides, a cross of gables and a spire ----------
  const C = [0.3, 1.6], Q = Math.SQRT1_2, eight = (r) => Array.from({ length: 8 }, (_, i) => { const a = ((i * 45 + 22.5) * PI) / 180, q = r / cos(PI / 8); return [C[0] + q * cos(a), C[1] + q * sin(a)]; }), D = (r, t) => [C[0] + (r - t) * Q, C[1] + (r + t) * Q], up = ([e, n], y) => [e, y, -n];
  const sides8 = (r) => { const p = eight(r); return p.map((a, i) => wall(a, p[(i + 1) % 8], C)); };
  sides8(7.45).forEach((f, i) => {
    const m = f.long / 2, corner = i % 2 === 0, list = []; // Even sides look into the four yards.
    if (corner) for (const d of [-1.62, 0, 1.62]) { list.push(hole(f, m + d, 0.74, 17.9, 21.35, { arch: true, bars: [0.27, 0.56] })); for (const [y0, y1] of [[4.6, 7.1], [8.6, 11.2], [12.5, 14.95]]) { list.push(hole(f, m + d, 0.74, y0, y1, { bars: [0.5] })); hood(f, m + d, 0.74, y1 + 0.2); } }
    k.wall(BRICK, f, 0, f.long, FOOT, 23.5, 0, list); bands(f, [[17.1, 17.25, TERRA, 0.1], [15.65, 15.78], [11.75, 11.9]]); k.block(TERRA, f, 0, f.long, 22.7, 23.2, 0, 0.1); k.row(TERRA, f, 0.1, f.long - 0.1, 0.5, 0.26, 21.85, 22.05, 0, 0.08); strips(f, [0.3, m - 2.35, m - 0.81, m + 0.81, m + 2.35, f.long - 0.3], 17.25, 22.0, 0.22, 0.07);
    k.mould(TERRA, f, -0.1, f.long + 0.1, [[0.1, 23.15], [0.3, 23.4], [0.3, 23.5]]); k.block(LEAD, f, -0.1, f.long + 0.1, 23.45, 23.6, 0, 0.36);
  });
  skin(SLATE, [[eight(7.6), 23.58], [eight(4.75), 25.95]]); k.lid(LEAD, eight(4.75), 25.95);
  { // The long gable, from the southwest to the northeast, and a lower flat-topped one across it.
    const [r0, r1, w, y0, y1] = [-7.35, 4.7, 3.3, 24.6, 29.85];
    for (const e of [-1, 1]) roof(SLATE, up(D(r0, e * w), y0 + 0.5), up(D(r1, e * w), y0 + 0.5), up(D(r1, 0), y1), up(D(r0, 0), y1));
    for (const [r, i] of [[r1, 0], [r0, 0]]) {
      const f = wall(D(r, -w), D(r, w), D(i, 0)), slit = [w - 0.3, w + 0.3]; k.slab(BRICK, f, [[0, y0], [2 * w, y0], [2 * w, y0 + 0.5], [w, y1], [0, y0 + 0.5]], -0.3, 0); for (const u of slit) { k.block(TERRA, f, u - 0.2, u + 0.2, 26.9, 27.85, 0, 0.06); k.pane(IRON, f, u - 0.11, u + 0.11, 27.0, 27.7, 0.07); }
      for (const e of [-1, 1]) k.slab(TERRA, f, [[w + e * w, y0 + 0.42], [w, y1 - 0.05], [w, y1 + 0.2], [w + e * (w + 0.12), y0 + 0.6]], -0.4, 0.12); const [e, , n] = f.at(w, 0, -0.1); k.turned(TERRA, e, -n, [[0.16, y1 + 0.1], [0.12, y1 + 0.5], [0.2, y1 + 0.62], [0.1, y1 + 0.8], [0.02, y1 + 1.05]], 8);
    }
    s.bar(SLATE, up(D(r0, 0), y1 + 0.03), up(D(r1, 0), y1 + 0.03), -0.25, 0.12);
    const flat = [[-2.5, -8.3], [2.5, -8.3], [2.5, 8.3], [-2.5, 8.3]].map((p) => D(...p)); skin(BRICK, [[flat, 22.8], [flat, 26.35]]); skin(LEAD, [[flat, 26.35], [flat.map((p) => [C[0] + (p[0] - C[0]) * 1.02, C[1] + (p[1] - C[1]) * 1.02]), 26.4], [flat, 26.62]], { cap: true });
    for (const t of [-8.3, 8.3]) { const f = wall(D(-2.5, t), D(2.5, t), C); for (const u of [1.2, 2.5, 3.8]) { k.block(TERRA, f, u - 0.42, u + 0.42, 24.1, 25.85, 0, 0.05); k.pane(GLASS, f, u - 0.3, u + 0.3, 24.25, 25.7, 0.06); k.pane(WHITE, f, u - 0.3, u + 0.3, 24.95, 25.02, 0.08); } }
  }
  skin(LOUVRE, [[2.15, 28], [2.15, 30.6], [2.4, 30.75], [2.4, 31.1], [1.95, 31.35], [1.9, 34.4], [2.15, 34.55], [2.2, 34.85]].map(([r, y]) => [eight(r), y]));
  for (const f of sides8(1.93)) { k.pane(IRON, f, f.long / 2 - 0.34, f.long / 2 + 0.34, 31.8, 33.8, 0.03); k.hoop(IRON, f, [f.long / 2, 33.8], [[0.34, 0.03], [0.01, 0.03]], 8, 0, 0.5); for (let y = 31.95; y < 33.8; y += 0.28) k.pane(LOUVRE, f, f.long / 2 - 0.34, f.long / 2 + 0.34, y, y + 0.1, 0.05); for (const u of [0.1, f.long - 0.1]) k.block(LOUVRE, f, u - 0.08, u + 0.08, 31.35, 34.4, 0, 0.07); }
  skin(LEAD, [[2.2, 34.85], [2.25, 35.0], [1.9, 35.12]].map(([r, y]) => [eight(r), y])); skin(SLATE, [[1.95, 35.05], [1.55, 35.9], [1.25, 36.95]].map(([r, y]) => [eight(r), y])); skin(LOUVRE, [[1.25, 36.9], [1.5, 37.1], [1.5, 37.3], [1.2, 37.38]].map(([r, y]) => [eight(r), y])); skin(SLATE, [[1.24, 37.35], [0.8, 38.7], [0.45, 40]].map(([r, y]) => [eight(r), y])); skin(LEAD, [[0.48, 39.95], [0.25, 40.9], [0.16, 41.5]].map(([r, y]) => [eight(r), y]));
  k.turned(LEAD, ...C, [[0.16, 41.45], [0.34, 41.6], [0.34, 41.8], [0.18, 41.95], [0.24, 42.2], [0.08, 42.4], [0.035, 42.5], [0.03, 43.4], [0.01, 43.45]], 10);

  // ---------- Glass links between the middle and the wings ----------
  for (const { put } of Object.values(WINGS)) {
    const plan = [[6.6, -3.0], [10.95, -4.3], [10.95, 4.3], [6.6, 3.0]].map((p) => put(...p)); k.lid(LEAD, left(plan), 21.0);
    for (const [a, b] of [[0, 1], [2, 3]]) { const f = wall(plan[a], plan[b], put(9, 0)); k.pane(TINT, f, 0, f.long, FOOT, 21, 0); for (let y = 2; y < 21; y += 1.35) k.block(IRON, f, 0, f.long, y, y + 0.07, 0, 0.05); for (const u of [0.05, f.long / 3, (2 * f.long) / 3, f.long - 0.05]) k.block(IRON, f, u - 0.03, u + 0.03, FOOT, 21, 0, 0.06); k.block(LEAD, f, 0, f.long, 20.9, 21.15, -0.2, 0.08); }
  }
  // ---------- The stair tower toward University Street, and its link. No open photo shows them, so they are plain ----------
  {
    const box4 = (r0, r1, t0, t1) => [[r0, t0], [r1, t0], [r1, t1], [r0, t1]].map(([r, t]) => [C[0] + (r + t) * Q, C[1] + (t - r) * Q]);
    for (const [plan, y] of [[box4(7, 14.8, -2.1, 2.6), 24.4], [box4(14.8, 21.2, -2.7, 2.7), 26.8]]) { const p = left(plan); k.lid(LEAD, p, y); p.forEach((a, i) => { const f = wall(a, p[(i + 1) % 4], [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]); k.pane(BRICK, f, 0, f.long, FOOT, y - 0.3, 0); bands(f, LINES); curb(TERRA, f, -0.1, f.long + 0.1, y - 0.3, y + 0.25, -0.3, 0.12); }); }
  }
  // ---------- A brick turret with an open top, beside the north wing ----------
  {
    const c = [-7.05, 12.75], ring = (r) => Array.from({ length: 8 }, (_, i) => { const a = ((i * 45 + 22.5) * PI) / 180; return [c[0] + r * cos(a), c[1] + r * sin(a)]; });
    skin(BRICK, [[ring(1.3), FOOT], [ring(1.3), 26]]); for (const y of [25.2, 24.4, 23.6, 22.8]) skin(CREAM, [[ring(1.312), y], [ring(1.312), y + 0.35]]); skin(TERRA, [[ring(1.3), 25.95], [ring(1.45), 26.05], [ring(1.45), 26.2], [ring(1.25), 26.25]], { cap: true });
    for (const p of ring(1.12)) k.square(TERRA, ...p, [[0.17, 26.2], [0.17, 28.0]]); skin(TERRA, [[ring(1.2), 27.95], [ring(1.55), 28.2], [ring(1.55), 28.4], [ring(1.25), 28.45]], { cap: true, base: true }); for (const p of ring(1.3)) k.turned(TERRA, ...p, [[0.17, 28.4], [0.17, 28.95], [0.1, 29.1], [0.01, 29.15]], 8); skin(SLATE, [[ring(1.05), 28.42], [ring(0.03), 31.3]], { cap: true });
  }

  // ---------- The raised ground floor between the wings ----------
  /** Where a wall along Gower Street passes a spot, `t` meters from the middle of the entrance. */
  const along = (f, t) => { const [x, , y] = f.at(0, 0), [x1, , y1] = f.at(1, 0), p = D(0, t - 1.8); return (p[0] - x) * (x1 - x) + (-p[1] - y) * (y1 - y); };
  const shoulder = (w, g) => WINGS[w].put(SHOULDER[0], g * SHOULDER[1]), yards = [["N", 1, "E", 1], ["E", -1, "S", 1], ["S", -1, "W", -1], ["W", 1, "N", -1]];
  yards.forEach(([a, g, b, h], n) => {
    const p = shoulder(a, g), q = shoulder(b, h), f = wall(p, q, C), l = f.long, back = n === 2, high = back ? 5.0 : 2.25;
    const ground = left(back ? [p, q, WINGS.W.put(20, -9), [-9.5, -20]] : [p, q, WINGS[b].put(8, h * 4), WINGS[a].put(8, g * 4)]); k.lid(back ? LEAD : FLOOR, ground, high);
    if (back) { // A low modern range along Huntley Street, with long skylights.
      k.pane(BRICK, f, 0, l, FOOT, high, 0); curb(TERRA, f, 0, l, high - 0.15, high + 0.35, -0.35, 0.08); for (let u = 6; u < l - 6; u += 4.2) { k.pane(IRON, f, u, u + 2.4, 0.9, 2.6, 0.02); k.block(TERRA, f, u - 0.1, u + 2.5, 2.6, 2.8, 0, 0.06); }
      const yard = wall(WINGS.W.put(20, -9), [-9.5, -20], [-30, -30]); k.pane(BRICK, yard, 0, yard.long, FOOT, high, 0);
      for (let u = 14; u < l - 12; u += 5) { const c = [u, u + 1.6].map((v) => [f.at(v, high, -2.5), f.at(v, high, -11)]).flat().map(([e, , m]) => [e, -m]), plan = [c[0], c[1], c[3], c[2]]; skin(WHITE, [[plan, high], [plan, high + 0.35]]); k.lid(GLASS, left(plan), high + 0.36); }
      return;
    }
    // Basement windows, a ledge, and a parapet with crossed openings.
    const gap = n === 0 ? [along(f, -4.7), along(f, 4.7)].sort((u, v) => u - v) : [l, l], runs = [[0, gap[0]], [gap[1], l]].filter(([u, v]) => v - u > 1);
    for (const [u0, u1] of runs) {
      const many = round((u1 - u0) / 1.85), step = (u1 - u0) / many, low = [];
      for (let i = 0; i < many; i++) { const c = u0 + (i + 0.5) * step; low.push({ u0: c - 0.5, u1: c + 0.5, y0: 0, y1: 1.55, deep: 0.2, side: TERRA, fill: i % 2 ? (o, e) => k.pane(BRICK, f, o.u0, o.u1, o.y0, o.y1, e + 0.08) : sash(f, [0.6], 2) }); }
      k.wall(TERRA, f, u0, u1, FOOT, 2.0, 0, low); k.mould(TERRA, f, u0, u1, [[0, 1.8], [0.2, 1.95], [0.2, 2.08], [0.05, 2.14]]);
      const open = Array.from({ length: many }, (_, i) => { const c = u0 + (i + 0.5) * step; return { u0: c - 0.6, u1: c + 0.6, y0: 2.4, y1: 2.88, deep: 0.3 }; }); k.wall(TERRA, f, u0, u1, 2.1, 3.2, 0.02, open); for (const o of open) for (const [y0, y1] of [[o.y0, o.y1], [o.y1, o.y0]]) for (const j of [0, 1]) { const [a0, a1] = [mix(o.u0, o.u1, j / 2), mix(o.u0, o.u1, (j + 1) / 2)]; s.quad(TERRA, f.at(a0, y0 - 0.05, -0.12), f.at(a1, y1 - 0.05, -0.12), f.at(a1, y1 + 0.05, -0.12), f.at(a0, y0 + 0.05, -0.12)); s.quad(TERRA, f.at(a0, y0 + 0.05, -0.13), f.at(a1, y1 + 0.05, -0.13), f.at(a1, y1 - 0.05, -0.13), f.at(a0, y0 - 0.05, -0.13)); }
      const inner = { at: (u, y, d = 0) => f.at(u1 + u0 - u, y, -0.28 - d) }; k.wall(TERRA, inner, u0, u1, 2.1, 3.2, 0, open.map((o) => ({ ...o, u0: u0 + u1 - o.u1, u1: u0 + u1 - o.u0, deep: 0 }))); k.block(TERRA, f, u0, u1, 3.2, 3.36, -0.36, 0.12);
    }
  });
  // ---------- Iron railings along the four streets ----------
  {
    const tip = Object.values(WINGS).map((w) => w.put(TIP + 2.5, 0)), way = [tip[0], tip[1], tip[2], tip[3]];
    way.forEach((a, i) => {
      const f = wall(a, way[(i + 1) % 4], C), gate = i === 0 ? [along(f, -3.0), along(f, 3.0)].sort((u, v) => u - v) : [0, 0], many = round(f.long / 0.19);
      for (let j = 0; j < many; j++) { const u = ((j + 0.5) * f.long) / many; if (u > gate[0] && u < gate[1]) continue; strip(IRON, f.at(u, -0.4), f.at(u, j % 14 ? 1.45 : 1.75), j % 14 ? 0.035 : 0.12); }
      for (const [u, v] of gate[1] ? [[0, gate[0]], [gate[1], f.long]] : [[0, f.long]]) { for (const y of [0.2, 1.25]) strip(IRON, f.at(u, y), f.at(v, y), 0.05); k.block(GRANITE, f, u, v, -1.2, 0.12, -0.15, 0.15); }
    });
  }

  // ---------- The entrance on Gower Street, dated 1905 ----------
  {
    // `r` runs from the middle of the building toward the street, and `t` toward the north wing.
    const T0 = -1.8, WIDE = 4.8, FRONT = 33.35, REAR = 25.2, bend = (r, y0 = 0) => { const p = [[REAR, -WIDE - y0]]; for (let i = 0; i <= 5; i++) { const a = (i / 5) * (PI / 2); p.push([FRONT - r + (r + y0) * sin(a), -WIDE + r - (r + y0) * cos(a)]); } for (let i = 0; i <= 5; i++) { const a = (i / 5) * (PI / 2); p.push([FRONT - r + (r + y0) * cos(a), WIDE - r + (r + y0) * sin(a)]); } p.push([REAR, WIDE + y0]); return p.map(([a, b]) => D(a, b + T0)); };
    const plan = bend(1.5), middle = D(29, T0), n = plan.length;
    plan.slice(1).forEach((b, i) => {
      const f = wall(plan[i], b, middle), l = f.long, flat = l > 3, list = [], m = l / 2;
      if (flat && i === 6) for (const d of [-2.45, 2.45]) { list.push(hole(f, m + d, 1.1, 1.95, 4.0, { arch: true, cols: 3, bars: [0.3, 0.58], frame: 0.2 })); }
      if (flat && i === 6) for (const [d, w] of [[-2.45, 1.1], [-0.72, 1.05], [0.72, 1.05], [2.45, 1.1]]) { list.push(hole(f, m + d, w, 5.35, 7.0, { cols: 3, bars: [0.25, 0.5, 0.75], frame: 0.14 })); hood(f, m + d, w - 0.1, 7.05); }
      if (flat && i !== 6) for (const d of [-2.4, -0.4, 1.6]) { list.push(hole(f, m + d, 1.0, 5.35, 7.0, { cols: 3, bars: [0.25, 0.5, 0.75], frame: 0.14 }), hole(f, m + d, 1.1, 2.5, 4.0, { arch: true, cols: 3, bars: [0.4] })); hood(f, m + d, 0.95, 7.05); }
      k.wall(BRICK, f, 0, l, FOOT, 7.6, 0, list);
      // Pale stripes, cut where the windows are.
      for (const [y0, step, y1, a, b] of [[2.75, 0.52, 4.6, 2.75, 4.6], [5.3, 0.5, 7.2, 5.3, 7.2]]) for (let y = y0; y < y1 - 0.1; y += step) { const cut = list.filter((h) => h.y0 < y + 0.24 && h.y1 + 0.2 > y).sort((p, q) => p.u0 - q.u0); let u = 0; for (const h of cut) { if (h.u0 - 0.22 > u) k.pane(CREAM, f, u, h.u0 - 0.22, y, y + 0.24, 0.02); u = h.u1 + 0.22; } if (u < l) k.pane(CREAM, f, u, l, y, y + 0.24, 0.02); }
      k.block(TERRA, f, 0, l, 4.68, 4.85, 0, 0.12); k.block(TERRA, f, 0, l, 5.02, 5.2, 0, 0.18); k.block(TERRA, f, 0, l, 1.75, 2.0, 0, 0.12); k.pane(TERRA, f, 0, l, 7.22, 7.6, 0.03); if (l > 0.3) k.row(TERRA, f, 0, l, 0.3, 0.14, 7.36, 7.58, 0.03, 0.2);
    });
    const cor = [[0.05, 7.55], [0.3, 7.6], [0.45, 7.75], [0.45, 7.88], [0.1, 7.95]]; for (let i = 0; i + 1 < cor.length; i++) { const a = bend(1.5, cor[i][0]), b = bend(1.5, cor[i + 1][0]); a.slice(1).forEach((p, j) => { const f = wall(a[j], p, middle), A = [up(a[j], cor[i][1]), up(p, cor[i][1]), up(p === a[j + 1] ? b[j + 1] : p, cor[i + 1][1]), up(b[j], cor[i + 1][1])]; s.quad(TERRA, ...(f.flip ? [A[1], A[0], A[3], A[2]] : A)); }); }
    // A steep roof of slate, lead corners, a flat top and white dormers.
    const low = bend(1.5, 0.1), high = bend(0.9, -1.0); low.slice(1).forEach((p, j) => { const round_ = hypot(p[0] - low[j][0], p[1] - low[j][1]) < 1; roof(round_ ? LEAD : SLATE, up(low[j], 7.93), up(p, 7.93), up(high[j + 1], 10.2), up(high[j], 10.2)); }); roof(SLATE, up(low[0], 7.93), up(low[n - 1], 7.93), up(high[n - 1], 10.2), up(high[0], 10.2)); k.lid(LEAD, left(high), 10.2);
    const white = (f, c, w) => { k.block(WHITE, f, c - w / 2, c + w / 2, 8.05, 10.05, -1.1, 0); k.block(LEAD, f, c - w / 2 - 0.08, c + w / 2 + 0.08, 10.05, 10.18, -1.2, 0.1); k.pane(GLASS, f, c - w / 2 + 0.13, c + w / 2 - 0.13, 8.22, 9.9, 0.01); for (const i of [1, 2]) { const u = c - w / 2 + 0.13 + (i / 3) * (w - 0.26); k.pane(WHITE, f, u - 0.02, u + 0.02, 8.2, 9.9, 0.03); } for (const y of [8.62, 9.04, 9.46]) k.pane(WHITE, f, c - w / 2, c + w / 2, y - 0.02, y + 0.03, 0.03); };
    const front = wall(D(FRONT, T0 - WIDE), D(FRONT, T0 + WIDE), middle), c = WIDE; for (const d of [-2.75, 2.75]) white(front, c + d, 1.15); for (const e of [-1, 1]) { const f = wall(D(REAR, T0 + e * WIDE), D(FRONT, T0 + e * WIDE), middle); for (const d of [1.0, 2.55, 4.1, 5.65]) white(f, f.x(d), 1.1); for (const d of [1.78, 3.33, 4.88]) block(LOUVRE, f, d - 0.23, d + 0.23, 8.05, 10.0, -0.9, -0.08); }
    // The triangle over the middle, with a wreath and the year.
    k.slab(TERRA, front, [[c - 2.3, 7.93], [c + 2.3, 7.93], [c, 9.55]], -1.4, 0.05); for (const e of [-1, 1]) k.slab(TERRA, front, [[c + e * 2.55, 7.9], [c, 9.55], [c, 9.8], [c + e * 2.75, 8.0]], -1.5, 0.42); k.hoop(TERRA, front, [c, 8.88], [[0.34, 0.05], [0.34, 0.16], [0.24, 0.16], [0.2, 0.1], [0.01, 0.1]], 16); write(CREAM, front, c, 8.1, 0.07, 0.32, "MDCCCCV", 1.75);
    // The porch: an arch between two columns, under a curved top.
    const out = FRONT + 2, porch = wall(D(out, T0 - 2.15), D(out, T0 + 2.15), middle), l = porch.long, m = l / 2, r = 1.18;
    k.wall(TERRA, porch, 0, l, FOOT, 4.55, 0, [{ u0: m - r, u1: m + r, y0: 0.55, y1: 4.0, arch: true, deep: 1.9, fill: (h, e) => { k.pane(IRON, porch, h.u0, h.u1, h.y0, h.y1, e); for (const u of [-0.55, 0.55]) { k.pane(GLASS, porch, m + u - 0.4, m + u + 0.4, 1.7, 2.7, e + 0.02); } k.pane(WHITE, porch, m - 0.02, m + 0.02, 0.6, 2.8, e + 0.03); } }]);
    k.hoop(TERRA, porch, [m, 4.0 - r], [[r + 0.36, 0], [r + 0.36, 0.1], [r + 0.02, 0.1], [r + 0.02, 0]], 20, 0, 0.5); for (let i = 0; i < 17; i++) { const a = ((i + 0.5) / 17) * PI, u = m + (r + 0.19) * cos(a), y = 4.0 - r + (r + 0.19) * sin(a); k.hoop(CREAM, porch, [u, y], [[0.07, 0.115], [0.005, 0.115]], 5); }
    for (const y of [2.75, 3.25, 3.75, 4.25]) for (const [a, b] of [[0.45, m - r - 0.4], [m + r + 0.4, l - 0.45]]) k.pane(CREAM, porch, a, b, y, y + 0.25, 0.02);
    for (const e of [-1, 1]) { const w = wall(D(FRONT, T0 + e * 2.15), D(out, T0 + e * 2.15), middle); k.pane(TERRA, w, 0, w.long, FOOT, 5.2, 0); const [x, , y] = porch.at(m + e * 1.92, 0, 0.12); k.square(GRANITE, x, -y, [[0.36, FOOT], [0.36, 1.35], [0.3, 1.42]], 45 + 0); k.turned(GRANITE, x, -y, [[0.28, 1.4], [0.22, 1.55], [0.21, 2.6], [0.18, 4.05]], 14); k.turned(TERRA, x, -y, [[0.18, 4.02], [0.3, 4.3], [0.32, 4.45]], 10); }
    curb(TERRA, porch, -0.1, l + 0.1, 4.5, 5.15, -2, 0.35); k.block(TERRA, porch, -0.3, l + 0.3, 5.15, 5.35, -2, 0.6); write(CREAM, porch, m, 4.63, 0.365, 0.4, "UNIVERSITY COLLEGE LONDON", 3.7);
    { const top = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [mix(l, 0, t), 5.65 + 0.35 * (2 * t - 1) ** 2]; }); k.slab(TERRA, porch, [[0, 5.3], [l, 5.3], ...top], -0.2, 0.35); for (const u of [0.22, l - 0.22]) { k.block(TERRA, porch, u - 0.27, u + 0.27, 5.3, 6.2, -0.3, 0.45); const [x, , y] = porch.at(u, 0, 0.07); k.turned(TERRA, x, -y, [[0.12, 6.2], [0.1, 6.32], [0.2, 6.42], [0.24, 6.58], [0.18, 6.74], [0.02, 6.83]], 12); } }
    for (let i = 0; i < 3; i++) k.block(GRANITE, porch, m - 1.5 - 0.1, m + 1.6, i ? i * 0.18 : FOOT, 0.19 + i * 0.18, -1.9, 0.75 - i * 0.3);
    { const [x, , y] = porch.at(m, 0, -0.8); k.turned(WHITE, x, -y, [[0.09, 5.3], [0.05, 14.3], [0.12, 14.4], [0.1, 14.55], [0.01, 14.6]], 10); }
    // The hall behind it, which leads to the middle.
    for (const e of [-1, 1]) { const f = wall(D(7.3, T0 + 0.5 + e * 2.7), D(REAR, T0 + 0.5 + e * 2.7), D(15, T0)), list = [2.6, 6, 9.4, 12.8, 16.2].map((d) => hole(f, d, 0.95, 3.9, 6.3, { arch: true, cols: 3, bars: [0.25, 0.5, 0.75], frame: 0.12 })); k.wall(BRICK, f, 0, f.long, FOOT, 7.7, 0, list); k.block(TERRA, f, 0, f.long, 7.35, 7.7, 0, 0.12); k.block(IRON, f, 0, f.long, 7.68, 7.8, 0, 0.25); roof(SLATE, up(D(7.3, T0 + 0.5 + e * 2.85), 7.75), up(D(REAR + 0.6, T0 + 0.5 + e * 2.85), 7.75), up(D(REAR + 0.6, T0 + 0.5), 9.75), up(D(7.3, T0 + 0.5), 9.75)); }
  }

  k.lower(-RAISE); k.turn(-TURN);
  return k.save();
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], cruciform());
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "cruciform-")), file = join(dir, "cruciform.glb");
  writeFileSync(file, cruciform());
  await addLandmark(process.argv[2], file, {
    building: "w863409196", id: "cruciform-building", name: "Cruciform Building", by: "jasoncartwright", at: AT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/cruciform.mjs. Plan and roofs measured from the Environment Agency's laser scans of 2012 (0.5 m) and December 12, 2020 (1 m). Windows, bands and gables of the north, east and south wings, and the spires, measured from four open photos matched to the scan, to about 30 cm. No open photo shows the end of the west wing, the back yard or the stair tower toward University Street, so the wing is drawn like the south one and the rest is plain. Railings, small ornament and colors are estimated.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
