// Kensington Palace in London, drawn in code: the King's Gallery, the State Apartments with their pediment and cupola, the ranges around the three courts, and the clock tower.
// Walls, roofs, chimneys and dormers are measured from the Environment Agency's laser scans: 2007 and 2012 at 0.5 m, and 12 December 2020 at 1 m for what changed since.
// Fronts, windows and colors are read from openly licensed photos on Wikimedia Commons, so parts smaller than about a meter are estimated. Fronts that no photo shows get plain windows under their measured dormers.
// Run with: node site/scripts/art/kensington-palace.mjs places/gb/london
// Or save it as a file: node site/scripts/art/kensington-palace.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, masonry, sides } from "./masonry.mjs";
import { glb } from "./tools.mjs";

const { PI, abs, cos, hypot, max, min, round, sin, sqrt } = Math;
/** The drawing is square to the palace: x runs along the south front, y toward the north, in meters. Its corner lies at 525780, 179940 on Britain's National Grid, and it is turned 16.6 degrees counterclockwise from that grid, or 15.2 from true east.
 *  Heights are meters above the sea. The model hangs on SPOT, in the Clock Court, whose ground lies at STREET. */
const TURN = 15.2, SPOT = [95, 50], STREET = 23.4, LOW = 20;
/** SPOT as latitude and longitude, turned with OSTN15. */
const AT = [51.505064, -0.187988];

// The far-away version keeps 18 colors, so the whole palace uses no more than that.
const PLUM = "brick #80574a", STOCK = "brick #736253", RED = "brick #a65a43", RUB = "brick #b5623f", STACK = "brick #6b5345", WHITE = "stone #e9e4d6", COPING = "stone #b5afa2", RENDER = "stone #94857f", SLATE = "slate #737a7c", LEAD = "lead #959b9f", BLUE = "lead #5f7391", GLASS = "glass #3f4a53", SASH = "paint #f0ece1", GREEN = "paint #7ba78d", DARK = "paint #33302e", PIPE = "metal #3b4248", GOLD = "gold #c9a04a", POT = "brick #b4552f";

function kensingtonPalace() {
  const k = masonry(), s = k.s, P = (x, y, z) => [x, z, -y];
  /** One side, from a to b, seen from outside. Outside is on the right when you walk from a to b. */
  const side = (a, b) => sides([a, b])[0];
  /** Where a spot along the x or y axis falls on a side. */
  const on = (f, v) => { const t = [-f.out[1], f.out[0]]; return abs(t[0]) > abs(t[1]) ? (v - f.mid[0]) / t[0] : (v - f.mid[1]) / t[1]; };
  /** A flat piece of roof through [x, y, z] corners, turned to face up. */
  const plane = (m, ...p) => {
    let area = 0; p.forEach(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; area += x * v - u * y; });
    const q = (area < 0 ? [...p].reverse() : p).map((c) => P(...c)); for (let i = 1; i + 1 < q.length; i++) s.tri(m, q[0], q[i], q[i + 1]);
  };
  /** An upright piece of wall through [x, y, z] corners, seen from both sides. */
  const sheet = (m, ...p) => { const q = p.map((c) => P(...c)); for (let i = 1; i + 1 < q.length; i++) { s.tri(m, q[0], q[i], q[i + 1]); s.tri(m, q[0], q[i + 1], q[i]); } };
  const prism = (m, plan, y0, y1, lid = m) => { s.skin(m, [y0, y1].map((y) => plan.map(([x, y2]) => P(x, y2, y))), { cap: false }); k.lid(lid, plan, y1); };
  const block = (m, x0, x1, y0, y1, z0, z1, lid = m) => prism(m, box(x0, x1, y0, y1), z0, z1, lid);
  const bar = (m, a, b, w, h = w) => { const { quad } = s; s.quad = (n, ...p) => quad(n, ...p.reverse()); s.bar(m, a, b, w, h); s.quad = quad; };

  /** A sash window: a white frame, thin bars, a sill, and a head of rubbed red brick. `surround` is red brick all around it. */
  const sash = (v, y, w, h, { cols = 3, rows = 4, head = RUB, surround = 0, deep = 0.16, sill = true, key = false } = {}) => (f) => {
    const c = on(f, v), u0 = c - w / 2, u1 = c + w / 2, y1 = y + h;
    if (surround) { k.pane(RED, f, u0 - surround, u0, y - 0.1, y1, 0.02); k.pane(RED, f, u1, u1 + surround, y - 0.1, y1, 0.02); }
    if (head) s.quad(head, f.at(u0 - surround, y1, 0.025), f.at(u1 + surround, y1, 0.025), f.at(u1 + surround + 0.1, y1 + 0.32, 0.025), f.at(u0 - surround - 0.1, y1 + 0.32, 0.025));
    if (key) s.quad(WHITE, f.at(c - 0.16, y1, 0.08), f.at(c + 0.16, y1, 0.08), f.at(c + 0.3, y1 + 1.05, 0.08), f.at(c - 0.3, y1 + 1.05, 0.08));
    if (sill) k.block(WHITE, f, u0 - 0.08, u1 + 0.08, y - 0.13, y, 0, 0.1);
    return { u0, u1, y0: y, y1, deep, side: SASH, fill(_, e) {
      k.pane(GLASS, f, u0, u1, y, y1, e); const d = e + 0.05, b = 0.09;
      k.pane(SASH, f, u0, u0 + b, y, y1, d); k.pane(SASH, f, u1 - b, u1, y, y1, d); k.pane(SASH, f, u0, u1, y, y + b, d); k.pane(SASH, f, u0, u1, y1 - b, y1, d); k.pane(SASH, f, u0, u1, y + h / 2 - 0.045, y + h / 2 + 0.045, d);
      for (let i = 1; i < cols; i++) { const u = u0 + (i * w) / cols; k.pane(SASH, f, u - 0.022, u + 0.022, y, y1, d - 0.01); }
      for (let j = 1; j < rows; j++) if (j * 2 !== rows) { const z = y + (j * h) / rows; k.pane(SASH, f, u0, u1, z - 0.022, z + 0.022, d - 0.01); }
    } };
  };
  /** A window that was bricked up: a sill, a head and a shallow recess. */
  const blind = (v, y, w, h) => (f) => {
    const c = on(f, v), u0 = c - w / 2, u1 = c + w / 2, y1 = y + h; s.quad(RUB, f.at(u0, y1, 0.025), f.at(u1, y1, 0.025), f.at(u1 + 0.1, y1 + 0.32, 0.025), f.at(u0 - 0.1, y1 + 0.32, 0.025)); k.block(WHITE, f, u0 - 0.08, u1 + 0.08, y - 0.13, y, 0, 0.1);
    return { u0, u1, y0: y, y1, deep: 0.12, side: STOCK, fill(_, e) { k.pane(STOCK, f, u0, u1, y, y1, e); } };
  };
  /** A round-headed opening, with a door or a window in it. */
  const arch = (v, y, w, h, m, { stone = WHITE, frame = 0.18, deep = 0.2, bars = 0 } = {}) => (f) => {
    const c = on(f, v), r = w / 2, foot = y + h - r, N = 14, ring = (q) => Array.from({ length: N + 1 }, (_, i) => { const a = PI - (i / N) * PI; return [c + q * cos(a), foot + q * sin(a)]; }), a = ring(r), b = ring(r + frame);
    for (let i = 0; i < N; i++) s.quad(stone, f.at(...a[i], 0.06), f.at(...a[i + 1], 0.06), f.at(...b[i + 1], 0.06), f.at(...b[i], 0.06));
    return { u0: c - r, u1: c + r, y0: y, y1: y + h, deep, arch: true, side: stone, fill(_, e) {
      k.pane(m, f, c - r, c + r, y, foot, e); for (let i = 0; i < N; i++) s.tri(m, f.at(c, foot, e), f.at(...a[i + 1], e), f.at(...a[i], e));
      for (let i = 1; i < bars; i++) { const u = -r + (i * w) / bars; k.pane(SASH, f, c + u - 0.025, c + u + 0.025, y, foot + sqrt(r * r - u * u), e + 0.04); }
      if (bars) for (let z = y + 0.75; z < foot + r * 0.6; z += 0.75) { const q = z > foot ? sqrt(r * r - (z - foot) ** 2) : r; k.pane(SASH, f, c - q, c + q, z - 0.025, z + 0.025, e + 0.04); }
    } };
  };
  const wall = (m, a, b, y0, y1, ...holes) => { const f = side(a, b); k.wall(m, f, -f.long / 2, f.long / 2, y0, y1, 0, holes.flat().map((h) => h(f))); return f; };
  /** A band along a side from [meters out, height] steps. `ends` is 1 at an outer corner, -1 at an inner one and 0 at a plain end, so bands meet at the corners. */
  const band = (m, f, steps, [p, q] = [0, 0]) => {
    for (let i = 0; i + 1 < steps.length; i++) { const [d, y] = steps[i], [e, z] = steps[i + 1], L = f.long / 2; s.quad(m, f.at(-L - p * d, y, d), f.at(L + q * d, y, d), f.at(L + q * e, z, e), f.at(-L - p * e, z, e)); }
  };
  /** The white cornice with small blocks under every slate roof. `y` is the height of the gutter. */
  const eaves = (f, y, ends) => { band(WHITE, f, [[0, y - 0.62], [0.1, y - 0.58], [0.1, y - 0.36], [0.34, y - 0.32], [0.42, y - 0.08], [0.42, y], [0, y + 0.02]], ends); k.row(WHITE, f, -f.long / 2, f.long / 2, 0.46, 0.2, y - 0.52, y - 0.32, 0.1, 0.28); };
  const pipe = (f, v, y0, y1) => { const u = on(f, v); k.block(PIPE, f, u - 0.07, u + 0.07, y0, y1, 0, 0.16); k.block(PIPE, f, u - 0.16, u + 0.16, y1 - 0.35, y1, 0, 0.26); };
  /** A dormer: a white window under a small gable, with leaded cheeks that run back into the roof. `f` is the wall below, `v` its middle, `y` the foot of its window. */
  const dormer = (f, v, y, { back = 0.95, w = 1.3, h = 1.2, run = 2.1 } = {}) => {
    const c = on(f, v), u0 = c - w / 2, u1 = c + w / 2, y1 = y + h, d = -back, e = d - run, top = y1 + 0.42;
    k.pane(SASH, f, u0, u1, y - 0.12, y1, d); k.pane(GLASS, f, u0 + 0.2, u1 - 0.2, y + 0.08, y1 - 0.14, d + 0.02);
    for (const u of [c - 0.15, c + 0.15]) k.pane(SASH, f, u - 0.02, u + 0.02, y + 0.08, y1 - 0.14, d + 0.03); k.pane(SASH, f, u0 + 0.2, u1 - 0.2, y + h / 2 - 0.05, y + h / 2 + 0.02, d + 0.035);
    s.quad(LEAD, f.at(u1, y - 0.4, d), f.at(u1, y - 0.4, e), f.at(u1, y1, e), f.at(u1, y1, d)); s.quad(LEAD, f.at(u0, y - 0.4, e), f.at(u0, y - 0.4, d), f.at(u0, y1, d), f.at(u0, y1, e));
    const o = 0.16, g = d + 0.16; k.slab(SASH, f, [[u0 - o, y1], [u1 + o, y1], [u1 + o, y1 + 0.1], [c, top + 0.06], [u0 - o, y1 + 0.1]], d - 0.05, g);
    s.quad(LEAD, f.at(u1 + o, y1 + 0.11, g), f.at(u1 + o, y1 + 0.11, e), f.at(c, top + 0.08, e), f.at(c, top + 0.08, g)); s.quad(LEAD, f.at(u0 - o, y1 + 0.11, e), f.at(u0 - o, y1 + 0.11, g), f.at(c, top + 0.08, g), f.at(c, top + 0.08, e));
  };
  /** A chimney with a brick collar and a row of pots. The scan smooths narrow tops, so it stands a little over the height that was measured. */
  const chimney = (x0, x1, y0, y1, foot, top, pots = 0) => {
    const t = top + 0.2; block(STACK, x0, x1, y0, y1, foot, t - 0.5); block(STACK, x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, t - 0.5, t - 0.12); block(COPING, x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, t - 0.12, t);
    const long = x1 - x0 > y1 - y0, l = max(x1 - x0, y1 - y0); for (let i = 0; i < pots; i++) { const v = ((i + 0.5) / pots - 0.5) * l * 0.92, x = (x0 + x1) / 2 + (long ? v : 0), y = (y0 + y1) / 2 + (long ? 0 : v); k.turned(POT, x, y, [[0.17, t], [0.13, t + 0.55], [0.17, t + 0.57], [0.17, t + 0.66]], 8); }
  };
  const rows = (list, ...levels) => list.flatMap((v) => levels.map(([y, w, h, o]) => sash(v, y, w, h, o)));

  // ---------- The King's Gallery, 1695: two tall floors over a low one, with a taller red middle ----------
  {
    const X = [104.7, 141.6], Y = [22.2, 33.6], GUTTER = 37, MID = [117.75, 128.55], C = 123.15, cols = Array.from({ length: 11 }, (_, i) => C + (i - 5) * 3.14), floors = (list, o) => rows(list, [24.5, 1.35, 1.8, { rows: 4, ...o }], [27.15, 1.35, 2.95, { rows: 6, ...o }], [31.45, 1.35, 3.15, { rows: 6, ...o }]);
    const south = wall(STOCK, [X[0], Y[0]], [X[1], Y[0]], LOW, GUTTER - 1.2, floors(cols, { surround: 0.28 })), east = wall(STOCK, [X[1], Y[0]], [X[1], Y[1]], LOW, GUTTER - 1.2, floors([24.8, 27.9, 31], { surround: 0.28 }));
    const west = wall(STOCK, [X[0], 30.4], [X[0], Y[0]], LOW, GUTTER - 1.2), north = wall(STOCK, [X[1], Y[1]], [X[0], Y[1]], LOW, 35.2);
    // Red corners, and the middle bay of finer red brick that stands a little forward.
    for (const [f, a, b] of [[south, X[0], X[0] + 1.05], [south, X[1] - 1.05, X[1]], [east, Y[0], Y[0] + 1.05], [east, Y[1] - 1.05, Y[1]], [west, Y[0] + 1.05, Y[0]]]) { const [u, v] = [on(f, a), on(f, b)].sort((p, q) => p - q); k.block(RED, f, u, v, LOW, GUTTER - 1.2, 0, 0.09); }
    { const f = side([MID[0], Y[0] - 0.22], [MID[1], Y[0] - 0.22]); k.wall(RED, f, -f.long / 2, f.long / 2, LOW, GUTTER - 1.2, 0, floors(cols.slice(4, 7), { head: RUB }).map((h) => h(f))); for (const [a, b] of [[MID[0], MID[0] + 1], [C - 2.05, C - 1.1], [C + 1.1, C + 2.05], [MID[1] - 1, MID[1]]]) k.block(RED, f, on(f, a), on(f, b), LOW, GUTTER - 1.2, 0, 0.16); for (const u of [-1, 1]) { const g = u < 0 ? side([MID[0], Y[0]], [MID[0], Y[0] - 0.22]) : side([MID[1], Y[0] - 0.22], [MID[1], Y[0]]); k.pane(RED, g, -g.long / 2, g.long / 2, LOW, GUTTER - 1.2, 0); } band(WHITE, f, [[0, 26.68], [0.24, 26.7], [0.24, 27], [0, 27.02]]); }
    for (const [f, e] of [[south, [1, 1]], [east, [1, 0]], [west, [0, 1]]]) band(WHITE, f, [[0, 26.68], [0.13, 26.7], [0.13, 26.98], [0, 27.02]], e);
    for (const x of [109.05, 115.25, 131.05, 137.3]) pipe(south, x, LOW, GUTTER - 0.9); pipe(south, 128.9, LOW, GUTTER - 0.9); for (const y of [26.35, 29.45, 33.3]) pipe(east, y, LOW, GUTTER - 0.9);
    // The deep white cornice on carved brackets.
    for (const [f, e] of [[south, [1, 1]], [east, [1, 1]], [west, [0, 1]]]) {
      band(WHITE, f, [[0, 35.72], [0.12, 35.78], [0.12, 36.5], [0.55, 36.58], [0.6, 36.72], [0.74, 36.8], [0.78, 36.95], [0.78, GUTTER], [0, GUTTER + 0.03]], e);
      const n = round(f.long / 0.79), p = f.long / n; for (let i = 0; i <= n; i++) { const u = -f.long / 2 + i * p; k.block(WHITE, f, u - 0.13, u + 0.13, 36.05, 36.55, 0.12, 0.48); k.block(WHITE, f, u - 0.1, u + 0.1, 35.85, 36.05, 0.12, 0.3); }
    }
    band(WHITE, side([X[1], Y[1]], [X[1] - 1, Y[1]]), [[0, 35.72], [0.12, 35.78], [0.12, 36.5], [0.78, 36.8], [0.78, GUTTER], [0, GUTTER + 0.03]], [1, 0]);
    { const f = side([MID[0], Y[0] - 0.22], [MID[1], Y[0] - 0.22]); band(WHITE, f, [[0, 35.72], [0.12, 35.78], [0.12, 36.5], [0.55, 36.58], [0.78, 36.8], [0.8, GUTTER + 0.02], [0, GUTTER + 0.05]], [1, 1]); }
    // The attic with its three panels, and four urns of carved stone.
    {
      const a = box(MID[0] + 0.05, MID[1] - 0.05, Y[0] - 0.12, 26), f = sides(a)[0]; block(RED, MID[0] + 0.05, MID[1] - 0.05, Y[0] - 0.12, 26, GUTTER, 39.85, LEAD); k.ledge(WHITE, a, [[0, 39.75], [0.16, 39.85], [0.24, 40], [0.24, 40.2], [0, 40.24]]); k.lid(LEAD, a, 40.2);
      for (const x of [C - 3.14, C, C + 3.14]) { const u = on(f, x); k.block(RUB, f, u - 0.95, u + 0.95, 37.75, 39.15, 0, 0.05); k.pane(RED, f, u - 0.78, u + 0.78, 37.92, 38.98, 0.06); } for (const x of [MID[0] + 0.55, C - 1.57, C + 1.57, MID[1] - 0.55]) k.block(RED, f, on(f, x) - 0.45, on(f, x) + 0.45, GUTTER, 39.8, 0, 0.14);
      for (const x of [MID[0] + 0.55, C - 1.57, C + 1.57, MID[1] - 0.55]) { block(WHITE, x - 0.34, x + 0.34, Y[0] - 0.1, Y[0] + 0.58, 40.2, 40.42); k.turned(WHITE, x, Y[0] + 0.24, [[0.28, 40.42], [0.13, 40.52], [0.13, 40.62], [0.36, 40.9], [0.5, 41.3], [0.44, 41.5], [0.3, 41.62], [0.4, 41.75], [0.42, 41.85], [0.24, 42], [0.12, 42.12], [0.13, 42.25], [0.03, 42.4]], 14); }
    }
    // Slate slopes on all sides, with a wing toward the State Apartments.
    const e = GUTTER + 0.02, x0 = X[0] - 0.76, x1 = X[1] + 0.76, y0 = Y[0] - 0.76, y1 = Y[1] + 0.6, T = 39.95, w = [x0 + 3.5, x1 - 3.4], r = [25.3, 26.4];
    plane(SLATE, [x0, y0, e], [x1, y0, e], [w[1], r[0], T], [w[0], r[0], T]); plane(LEAD, [w[0], r[0], T], [w[1], r[0], T], [w[1], r[1], T], [w[0], r[1], T]); plane(SLATE, [x0, y0, e], [w[0], r[0], T], [w[0], r[1], T], [x0, 30.4, e]); plane(SLATE, [w[0], r[1], T], [135.6, r[1], T], [135.6, 30.4, 37.4], [x0, 30.4, 37.4]);
    plane(SLATE, [x1, y0, e], [x1, y1, e], [138.7, y1, 38.7], [138.7, r[1], T], [w[1], r[0], T]); plane(SLATE, [138.7, r[1], T], [138.7, y1, 38.7], [135, y1, 36.4], [135, 30.4, 36.4], [135.6, r[1], T]);
    wall(STOCK, [135, 30.4], [X[0], 30.4], 35, 37.4); sheet(STOCK, [135, 30.4, 35], [135, y1, 35], [135, y1, 36.4], [135, 30.4, 36.4]); sheet(STOCK, [135, y1 - 0.02, 35], [X[1], y1 - 0.02, 35], [x1, y1 - 0.02, e], [138.7, y1 - 0.02, 38.7], [135, y1 - 0.02, 36.4]);
    k.lid(LEAD, box(X[0], 135, 30.4, 34.2), 35.2); for (const [a, b] of [[106, 109.4], [112.8, 115.4], [124.5, 127.6], [130.8, 133.2]]) block(PLUM, a, b, 30.8, 33.1, 35, 37.7, LEAD);
    chimney(112.2, 115.1, 28.9, 29.8, 37, 42.1); chimney(118.5, 120.7, 28.9, 29.8, 37, 42.6); chimney(121.7, 124.3, 28.9, 29.8, 37, 42.8); chimney(125.2, 127.8, 28.8, 29.8, 37, 42.9); chimney(134.4, 135.8, 25.8, 28.4, 38, 43.2);
    bar(PIPE, P(121.2, 26.2, 40.2), P(121.2, 26.2, 43.4), 0.08); s.quad(GOLD, P(120.7, 26.2, 42.9), P(121.8, 26.2, 42.9), P(121.8, 26.2, 43.25), P(120.7, 26.2, 43.25)); s.quad(GOLD, P(120.7, 26.2, 43.25), P(121.8, 26.2, 43.25), P(121.8, 26.2, 42.9), P(120.7, 26.2, 42.9));
  }

  // ---------- The east front of the State Apartments, 1718 to 1726: a tall middle under a pediment, with a lower wing on each side ----------
  {
    const E = 141.1, Z = 36.05, links = [[33.6, 42.3, [35.2, 38.1, 41]], [54.9, 64.6, [56.4, 59.6, 62.7]]], top = 42.25;
    const lower = (list) => list.flatMap((v) => [sash(v, 23.55, 1.3, 2.35, { cols: 2, rows: 2, head: null, sill: false }), sash(v, 27.15, 1.3, 2.65, { rows: 4 }), sash(v, 31.4, 1.3, 2.9, { rows: 6 })]);
    for (const [a, b, list] of links) {
      const f = wall(STOCK, [E, a], [E, b], LOW, 36.95, lower(list)); band(WHITE, f, [[0, 26.68], [0.08, 26.7], [0.08, 27], [0, 27.02]], [0, b > 60 ? 1 : 0]); band(WHITE, f, [[0, Z - 0.35], [0.12, Z - 0.3], [0.2, Z - 0.05], [0.2, Z + 0.05], [0, Z + 0.12]], [0, b > 60 ? 1 : 0]);
      for (const v of list) if (v) { const u = on(f, v); k.pane(RENDER, f, u + 0.65, u + 0.66, 23, 23.1, 0.01); }
      const n = [...list].sort((p, q) => p - q), cut = [-f.long / 2, ...n.flatMap((v) => [on(f, v) - 0.65, on(f, v) + 0.65]), f.long / 2]; for (let i = 0; i < cut.length; i += 2) k.pane(RENDER, f, cut[i], cut[i + 1], LOW, 26.68, 0.02); for (const v of list) k.pane(RENDER, f, on(f, v) - 0.65, on(f, v) + 0.65, 25.9, 26.68, 0.02);
      sheet(STOCK, [E - 0.35, a, 36], [E - 0.35, b, 36], [E - 0.35, b, 36.95], [E - 0.35, a, 36.95]); k.block(COPING, f, -f.long / 2, f.long / 2, 36.95, 37.03, -0.4, 0.05);
    }
    // The wing toward the Orangery goes on around its corner.
    const n = wall(STOCK, [E, 64.6], [128.4, 64.6], LOW, 36.95, rows([131], [23.55, 1.3, 2.35, { head: null }], [27.15, 1.3, 2.65, {}], [31.4, 1.3, 2.9, { rows: 6 }]), rows([138.6], [23.55, 1.3, 2.35, { head: null }]), [138.6, 134.8].flatMap((v) => [blind(v, 27.15, 1.3, 2.65), blind(v, 31.4, 1.3, 2.9)])), w = wall(STOCK, [128.4, 64.6], [128.4, 54.9], LOW, 36.95, rows([61.8, 58.4], [27.15, 1.3, 2.65, {}], [31.4, 1.3, 2.9, { rows: 6 }]));
    for (const [f, e] of [[n, [1, 1]], [w, [1, 0]]]) { band(WHITE, f, [[0, 26.68], [0.08, 26.7], [0.08, 27], [0, 27.02]], e); band(WHITE, f, [[0, Z - 0.35], [0.12, Z - 0.3], [0.2, Z - 0.05], [0.2, Z + 0.05], [0, Z + 0.12]], e); k.block(COPING, f, -f.long / 2, f.long / 2, 36.95, 37.03, -0.4, 0.05); }
    sheet(STOCK, [E - 0.35, 64.25, 36], [128.75, 64.25, 36], [128.75, 64.25, 36.95], [E - 0.35, 64.25, 36.95]); sheet(STOCK, [128.75, 64.25, 36], [128.75, 54.9, 36], [128.75, 54.9, 36.95], [128.75, 64.25, 36.95]);
    pipe(side([E, 54.9], [E, 64.6]), 64.2, LOW, 36.6); pipe(side([E, 33.6], [E, 42.3]), 33.85, LOW, 36.6);
    for (const [a, b, z0] of [[E, 139.25, LOW], [137.95, 131.65, LOW], [130.35, 128.4, LOW], [139.25, 137.95, 25.9], [131.65, 130.35, 25.9]]) k.pane(RENDER, n, on(n, a), on(n, b), z0, 26.68, 0.02);
    // Their roofs: a ridge toward the middle, and a slope at the far end.
    for (const [a, b, z] of [[64.3, 54.9, 38.95], [33.7, 42.3, 39.4]]) { const y = a > b ? a - 4.6 : a + 4.3, c = 134.8, l = 128.5, r = E - 0.3; plane(SLATE, [r, a, 36.6], [r, b, 36.6], [c, b, z], [c, y, z]); plane(SLATE, [l, a, 36.6], [l, b, 36.6], [c, b, z], [c, y, z]); plane(SLATE, [l, a, 36.6], [r, a, 36.6], [c, y, z]); }

    // The middle: five floors of openings between plain brick piers.
    const X = 142.6, Y = [42.3, 54.9], C = 48.6, f = side([X, Y[0]], [X, Y[1]]), L = f.long / 2, D = [C - 3.55, C, C + 3.55], GUT = 39.95;
    {
      const door = (v, w) => (g) => { const c = on(g, v), u0 = c - w / 2, u1 = c + w / 2, z = 26.05; for (const [a, b] of [[u0 - 0.28, u0], [u1, u1 + 0.28]]) k.block(WHITE, g, a, b, 23, z + 0.28, 0, 0.1); k.block(WHITE, g, u0, u1, z, z + 0.28, 0, 0.1); k.block(WHITE, g, u0 - 0.4, u1 + 0.4, z + 0.28, z + 0.45, 0, 0.24); return { u0, u1, y0: 23.4, y1: z, deep: 0.3, side: WHITE, fill(_, e) { k.pane(GLASS, g, u0, u1, 23.4, z, e); for (const u of [u0 + 0.05, c, u1 - 0.05]) k.pane(SASH, g, u - 0.05, u + 0.05, 23.4, z, e + 0.03); for (const y of [23.6, 24.5, 25.3, 26]) k.pane(SASH, g, u0, u1, y - 0.04, y + 0.04, e + 0.03); } }; };
      const holes = [...D.map((v) => door(v, 1.5)), ...D.map((v) => sash(v, 27.35, 1.4, 2.1, { cols: 2, rows: 2 })), sash(D[0], 31.65, 1.35, 3.1, { rows: 6, surround: 0.34, key: true, head: RED }), sash(D[2], 31.65, 1.35, 3.1, { rows: 6, surround: 0.34, key: true, head: RED }), arch(C, 31.65, 1.6, 4, GLASS, { frame: 0.36, bars: 4 })];
      k.wall(STOCK, f, -L, L, LOW, GUT - 1.1, 0, holes.map((h) => h(f)));
      for (const [a, b] of [[-L, on(f, D[0]) - 1.05], [on(f, D[0]) + 1.05, on(f, C) - 1.05], [on(f, C) + 1.05, on(f, D[2]) - 1.05], [on(f, D[2]) + 1.05, L]]) k.block(RENDER, f, a, b, LOW, 24.9, 0, 0.1);
      // Raised blocks of brick up the corners, a red band, and the Venetian window's columns.
      for (let i = 0; i < 11; i++) for (const j of [-1, 1]) { const y = 25 + i * 0.52, u = j < 0 ? [-L - 0.05, -L + 1.05] : [L - 1.05, L + 0.05]; if (i % 2 === 0) k.block(STOCK, f, ...u, y, y + 0.46, 0, 0.09); }
      band(RED, f, [[0, 30.72], [0.12, 30.74], [0.12, 31.4]], [1, 1]); band(WHITE, f, [[0.12, 31.4], [0.2, 31.42], [0.2, 31.5], [0, 31.54]], [1, 1]);
      for (const j of [-1, 1]) { const u = on(f, C) + j * 1.08, [x, , z] = f.at(u, 0, 0.2); k.block(WHITE, f, u - 0.27, u + 0.27, 31.5, 31.85, 0, 0.44); k.turned(WHITE, x, -z, [[0.23, 31.85], [0.2, 31.95], [0.18, 34.3], [0.27, 34.6]], 12); k.block(WHITE, f, u - 0.33, u + 0.33, 34.6, 34.87, 0, 0.5); }
      for (const v of D) { const u = on(f, v); k.block(RED, f, u - 0.98, u + 0.98, 36.6, 38.3, 0, 0.05); k.pane(STOCK, f, u - 0.68, u + 0.68, 36.9, 38, 0.06); }
    }
    const back = 129.5, sideS = wall(STOCK, [back, Y[0]], [X, Y[0]], LOW, GUT - 1.1), sideN = wall(STOCK, [X, Y[1]], [back, Y[1]], LOW, GUT - 1.1), corn = [[0, -1.12], [0.14, -1.06], [0.14, -0.8], [0.5, -0.66], [0.55, -0.42], [0.72, -0.3], [0.78, -0.07], [0.78, 0], [0, 0.02]].map(([d, y]) => [d, GUT + y]);
    for (const [g, e] of [[f, [1, 1]], [sideS, [0, 1]], [sideN, [1, 0]]]) { band(RED, g, [[0, 30.72], [0.1, 30.74], [0.1, 31.4], [0, 31.42]], [0, 0]); band(WHITE, g, corn, e); k.row(WHITE, g, -g.long / 2, g.long / 2, 0.52, 0.24, GUT - 0.78, GUT - 0.5, 0.14, 0.46); }
    // The pediment, and the roof behind it.
    {
      const o = 0.78, a = [-L - o, GUT], b = [L + o, GUT], h = [0, top + 0.28]; k.slab(STOCK, f, [[-L, GUT], [L, GUT], [0, top - 0.1]], -0.4, 0);
      for (const [p, q] of [[a, h], [h, b]]) { const l = hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], at = (u, v, d) => f.at(p[0] + t[0] * u - t[1] * v, p[1] + t[1] * u + t[0] * v, d), steps = [[0, -0.72], [0.14, -0.66], [0.14, -0.42], [0.5, -0.34], [0.72, -0.14], [0.78, 0.04], [-0.1, 0.06]]; for (let i = 0; i + 1 < steps.length; i++) s.quad(WHITE, at(0, steps[i][1], steps[i][0]), at(l, steps[i][1], steps[i][0]), at(l, steps[i + 1][1], steps[i + 1][0]), at(0, steps[i + 1][1], steps[i + 1][0])); const n2 = round(l / 0.52); for (let i = 1; i < n2 - 1; i++) { const u = (i * l) / n2, c = [[u - 0.12, -0.64], [u + 0.12, -0.64], [u + 0.12, -0.4], [u - 0.12, -0.4]]; s.quad(WHITE, ...c.map(([v, y]) => at(v, y, 0.46))); s.quad(WHITE, at(u - 0.12, -0.64, 0.14), at(u + 0.12, -0.64, 0.14), at(u + 0.12, -0.64, 0.46), at(u - 0.12, -0.64, 0.46)); } }
      plane(SLATE, [X + 0.7, Y[0] - 0.75, GUT], [back, Y[0] - 0.75, GUT], [back, C, top + 0.25], [X + 0.7, C, top + 0.25]); plane(SLATE, [X + 0.7, Y[1] + 0.75, GUT], [back, Y[1] + 0.75, GUT], [back, C, top + 0.25], [X + 0.7, C, top + 0.25]);
    }
    chimney(133.8, 137.6, 53.2, 54.2, 40, 43.8); chimney(134.2, 137.8, 42.9, 43.8, 40, 43.8);

    // The Cupola Room, with the lantern that gives it its name.
    {
      const p = box(116.4, back, 41.7, 55.7), q = [122.9, 48.4], all = sides(p); all.forEach((g, i) => k.wall(STOCK, g, -g.long / 2, g.long / 2, i === 2 ? LOW : 34, 41.45, 0, i === 2 ? rows([126.4, 122.9, 119.4], [27.2, 1.3, 2.7, {}], [31.4, 1.3, 3.2, { rows: 6 }]).map((h) => h(g)) : []));
      k.ledge(WHITE, p, [[0, 41], [0.12, 41.05], [0.25, 41.3], [0.25, 41.45], [0, 41.5]]); p.forEach((a, i) => { const b = p[(i + 1) % 4]; plane(LEAD, [...a, 41.45], [...b, 41.45], [...q, 44.35]); });
      const oct = (r, z) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * PI; return P(q[0] + r * cos(a), q[1] + r * sin(a), z); }); s.skin(WHITE, [oct(1.05, 43.5), oct(1.05, 44.6), oct(1.15, 44.65), oct(1.15, 44.75), oct(0.85, 44.8)]); s.skin(GLASS, [oct(0.74, 44.75), oct(0.74, 46.05)], { cap: false }); oct(0.78, 44.75).forEach((a, i) => bar(WHITE, a, oct(0.78, 46.05)[i], 0.2)); s.skin(WHITE, [oct(0.85, 46), oct(1.05, 46.15), oct(1.05, 46.25), oct(0.8, 46.4), oct(0.4, 46.75), oct(0.2, 47)]); k.turned(GOLD, ...q, [[0.1, 47], [0.12, 47.1], [0.3, 47.35], [0.3, 47.55], [0.1, 47.8], [0.02, 48.1]], 10);
      chimney(122.2, 124.4, 41.7, 42.7, 41, 44);
    }
    // The King's Staircase and the rooms over the Clock Court, whose roof leans up toward the Cupola Room.
    {
      const x0 = 107.5, x1 = 116.4, y0 = 42.3, y1 = 54.9; const c = 48.4, R = 42.45; plane(LEAD, [x0 - 0.2, y0, 36.6], [x0 - 0.2, y1, 36.6], [109, y1, 38.8], [109, y0, 38.8]); plane(LEAD, [109, y0, 38.8], [109, y1, 38.8], [114.6, c, R]); for (const y of [y0, y1]) plane(LEAD, [109, y, 38.8], [x1, y, 41], [x1 + 3, c, R], [114.6, c, R]);
      const g = wall(PLUM, [x0, y1], [x0, y0], LOW, 36.6, rows([52.6, 49.6, 46.6], [28.9, 1.35, 2.2, {}], [32.2, 1.35, 2.9, { rows: 6 }])); eaves(g, 36.6, [1, 0]); wall(PLUM, [x1, y1], [x0, y1], LOW, 36.6);
      sheet(PLUM, [x0, y1, 36.5], [x1, y1, 36.5], [x1, y1, 41], [109, y1, 38.8], [x0, y1, 36.6]); sheet(PLUM, [x0, y0, 35], [x1, y0, 35], [x1, y0, 41], [109, y0, 38.8], [x0, y0, 36.6]);
      chimney(110.4, 113.7, 53.5, 54.4, 37, 43.6); chimney(111, 114.1, 42.4, 43.3, 37, 43.9);
      // The low entrance hall, with a small stone porch on columns.
      const h = box(98.4, x0, 44.6, 54.4), a = sides(h); a.forEach((v, i) => { if (i !== 1) k.wall(PLUM, v, -v.long / 2, v.long / 2, LOW, 27, 0, i === 3 ? [53, 51.6, 45.6].map((y) => sash(y, 24.4, 0.9, 1.7, { cols: 2 })(v)) : []); }); k.ledge(WHITE, h, [[0, 26.7], [0.15, 26.8], [0.2, 27.1], [0.2, 27.3], [0, 27.35]]); k.lid(LEAD, h, 27.33);
      const p = box(94.7, 98.4, 46.6, 50.4); s.skin(WHITE, [[0, 26.1], [0.05, 26.2], [0.05, 26.6], [0.25, 26.75], [0.25, 26.95], [0, 27]].map(([e, z]) => box(94.7 - e, 98.4, 46.6 - e, 50.4 + e).map(([x, y]) => P(x, y, z))), { base: true }); k.lid(LEAD, p, 27); for (const [x, y] of [[94.95, 46.85], [94.95, 47.75], [94.95, 49.25], [94.95, 50.15], [97.9, 46.85], [97.9, 50.15]]) { block(WHITE, x - 0.27, x + 0.27, y - 0.27, y + 0.27, LOW, 23.6); k.turned(WHITE, x, y, [[0.24, 23.6], [0.21, 23.75], [0.17, 25.85], [0.24, 25.95], [0.24, 26.1]], 12); }
      { const v = a[3], c = on(v, 48.5); k.block(DARK, v, c - 0.75, c + 0.75, 23.2, 25.7, 0, 0.05); }
    }
    // The rooms between the hall and the King's Gallery, and the small inner court, which has had a glass roof since 2012.
    {
      const b = [97.9, 117.7, 34, 44.6], [x0, x1, y0, y1] = b, e = 35.75, T = 39.35, t = [103.2, 114.2, 37, 39.6]; const g = wall(PLUM, [x0, y1], [x0, y0], LOW, e, rows([42.7, 39.6], [24.5, 1.3, 2.4, {}], [28.4, 1.3, 2.5, {}], [32.1, 1.3, 2.4, {}])), h = wall(PLUM, [107.5, y1], [x0, y1], LOW, e, rows([105.5, 102.7, 99.9], [28.4, 1.3, 2.5, {}], [32.1, 1.3, 2.4, {}])); eaves(g, e, [1, 0]); eaves(h, e, [0, 1]); wall(PLUM, [x1, y0], [x1, y1], 33, e); wall(PLUM, [x0, y0], [x1, y0], 33, e);
      const o = [[x0 - 0.4, y0], [x1, y0], [x1, y1 + 0.4], [x0 - 0.4, y1 + 0.4]], u = [[t[0], t[2]], [t[1], t[2]], [t[1], t[3]], [t[0], t[3]]]; o.forEach((p, i) => { const j = (i + 1) % 4; plane(SLATE, [...p, e], [...o[j], e], [...u[j], T], [...u[i], T]); }); k.lid(LEAD, box(t[0], t[1], t[2], t[3]), T); chimney(101.2, 102.4, 35.6, 36.6, 36, 38.9, 3); chimney(108.4, 109.5, 37, 38.4, 38, 41.6);
      const q = box(117.7, 128.4, 34.2, 41.7), r = [[120.6, 38], [125.5, 38]]; k.lid(LEAD, q, 35.8); const c = q.map((p) => [...p, 36.2]), l = [...r[0], 38.4], m = [...r[1], 38.4]; plane(GLASS, c[0], c[1], m, l); plane(GLASS, c[2], c[3], l, m); plane(GLASS, c[1], c[2], m); plane(GLASS, c[3], c[0], l); sides(q).forEach((v) => k.pane(WHITE, v, -v.long / 2, v.long / 2, 35.8, 36.2, 0)); for (const [p2, q2] of [[c[0], l], [c[1], m], [c[2], m], [c[3], l], [l, m]]) bar(SASH, P(...p2), P(...q2), 0.14);
    }
    // The entrance canopy of 2012, kept simple: plain posts under a glass roof.
    {
      const y0 = C - 4.5, y1 = C + 4.5, x0 = X, x1 = 146.4, z = 26.3; for (const y of [y0, C - 2.45, C - 1.15, C + 1.15, C + 2.45, y1]) block(GREEN, x1 - 0.3, x1, y - 0.15, y + 0.15, 22.8, z); for (const y of [y0, y1]) block(GREEN, x0 + 0.5, x0 + 0.8, y - 0.15, y + 0.15, 22.8, z);
      for (const [a, b] of [[[x1 - 0.15, y0 - 0.2], [x1 - 0.15, y1 + 0.2]], [[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]]]) bar(GREEN, P(...a, z + 0.12), P(...b, z + 0.12), 0.34, 0.26);
      const r0 = [x0, y0 + 1.7, 27.45], r1 = [x0, y1 - 1.7, 27.45], c = [[x0, y0 - 0.3, z + 0.25], [x1 + 0.3, y0 - 0.3, z + 0.25], [x1 + 0.3, y1 + 0.3, z + 0.25], [x0, y1 + 0.3, z + 0.25]]; plane(GREEN, c[0], c[1], r0); plane(GREEN, c[2], c[3], r1); plane(GREEN, c[1], c[2], r1, r0);
    }
  }

  // ---------- The terrace in front of the Queen's Gallery, with the round-arched front of the cafe under it. The scan of 2020 gives its height and edges; the number of arches is estimated ----------
  {
    // The real garden rises to the terrace north of the cafe. The map's ground is flat there, so the terrace ends in a plain wall.
    const x0 = 118, x1 = 128.5, y0 = 56, y1 = 112.6, y2 = 92, TOP = 26.65, spots = Array.from({ length: 7 }, (_, i) => 67 + i * 3.6), f = wall(PLUM, [x1, y0], [x1, y2], LOW, 27.35, spots.map((y) => arch(y, 22.9, 2.1, 2.85, GLASS, { stone: RUB, frame: 0.36, deep: 0.3, bars: 4 })));
    const g = wall(PLUM, [x1, y2], [x1, y1], LOW, 27.35), h = wall(PLUM, [x1, y1], [x0, y1], LOW, 27.35); wall(PLUM, [x0, y1], [x0, y0], LOW, TOP); wall(PLUM, [x0, y0], [x1, y0], LOW, TOP); k.lid(COPING, box(x0, x1, y0, y1), TOP);
    band(COPING, f, [[0, 26.35], [0.14, 26.42], [0.2, 26.6], [0.2, 26.68], [0, 26.74]]); k.row(COPING, f, -f.long / 2, f.long / 2, 0.4, 0.16, 26.24, 26.42, 0, 0.12);
    for (const v of [f, g, h]) { k.block(COPING, v, -v.long / 2, v.long / 2, 27.35, 27.45, -0.35, 0.05); s.quad(PLUM, v.at(v.long / 2, TOP, -0.3), v.at(-v.long / 2, TOP, -0.3), v.at(-v.long / 2, 27.35, -0.3), v.at(v.long / 2, 27.35, -0.3)); }
    [65, ...spots, 91.4].forEach((y, i, l) => { if (!i) return; const a = l[i - 1] + (i > 1 ? 1.05 : 0), b = y - (i < l.length - 1 ? 1.05 : 0); k.block(WHITE, f, on(f, a), on(f, b), 24.45, 24.8, 0, 0.05); }); pipe(f, 72.4, LOW, 26.3);
    block(COPING, 116.3, x0, 105.4, 107.6, LOW, TOP - 0.25);
  }

  // ---------- The ranges of 1689 to 1695 around the courts: plum brick under slate, with white cornices and dormers where the scan has them ----------
  const small = { rows: 4 };
  {
    // The Queen's Gallery and the ranges to its west and north.
    const GUT = 35, east = [58.2, 61.6, 65.1, 68.6, 72.1, 75.6, 79, 82.5, 85.9, 89.4, 92.9, 96.3, 99.8, 103.2];
    const e = wall(PLUM, [116.3, 55.7], [116.3, 110.6], LOW, GUT, rows(east, [26.95, 1.25, 2.6, { surround: 0.12 }], [31.05, 1.25, 3, { rows: 6, surround: 0.12 }]), sash(109, 31.05, 1.1, 3, { rows: 6 })), n = wall(PLUM, [116.3, 110.6], [90.3, 110.6], LOW, GUT, rows([94.5, 97.6, 100.8, 104, 107.2, 110.6, 113.9], [27.1, 1.25, 2.4, small], [31.05, 1.25, 2.8, small]));
    eaves(e, GUT, [0, 1]); eaves(n, GUT, [1, 0]); for (const y of [63.3, 77.3, 91.2, 105]) pipe(e, y, LOW, GUT - 0.6); band(COPING, e, [[0, 26.3], [0.1, 26.32], [0.1, 26.5], [0, 26.54]], [0, 1]);
    // The Queen's door at the north end: a hood on brackets, and a niche over it.
    { const u = on(e, 106.5); k.block(DARK, e, u - 0.6, u + 0.6, 26.4, 28.7, 0, 0.04); for (const j of [-1, 1]) k.block(WHITE, e, u + j * 0.8 - 0.14, u + j * 0.8 + 0.14, 26.4, 29.1, 0, 0.14); k.block(WHITE, e, u - 1.1, u + 1.1, 29.1, 29.35, 0, 0.75); k.hoop(WHITE, e, [u, 29.35], [[0.95, 0.6], [0.7, 0.62], [0.7, 0.05], [0.05, 0.05]], 16, 0, 0.5); k.block(WHITE, e, u - 0.75, u + 0.75, 30.6, 30.8, 0, 0.3); k.hoop(RED, e, [u, 32.6], [[0.75, 0.05], [0.5, 0.05]], 14, 0, 0.5); for (const j of [-1, 1]) k.pane(RED, e, u + j * 0.625 - 0.125, u + j * 0.625 + 0.125, 30.8, 32.6, 0.05); k.block(WHITE, e, u - 0.25, u + 0.25, 30.8, 32.3, 0, 0.25); }
    for (const y of [60, 63.2, 65.5, 69.3, 73.5, 78.8, 82.5, 85.8, 89.5, 93, 96.3, 100, 105.5]) dormer(e, y, 35.95, { back: 0.7 }); for (const x of [94.5, 97.6, 100.8, 104, 107.2, 110.6]) dormer(n, x, 35.95, { back: 0.7 });
    const T = 38.95; plane(SLATE, [116.7, 54.9, GUT], [116.7, 111, GUT], [113, 106.3, T], [113, 54.9, T]); plane(SLATE, [116.7, 111, GUT], [90.3, 111, GUT], [90.3, 106.3, T], [113, 106.3, T]);
    // Princess's Court side: the lower rooms with their own roofs stand in front of the gallery.
    const s1 = wall(PLUM, [89.4, 102], [104.9, 102], LOW, 34.8, rows([94.2, 97.8, 101.1], [24.6, 1.2, 2, small], [27.9, 1.25, 2.3, small], [31.3, 1.25, 2.4, small])); eaves(s1, 34.8, [0, -1]); plane(SLATE, [90.3, 101.6, 34.8], [104.5, 101.6, 34.8], [110.2, 104.6, 36.8], [113, 106.3, T], [90.3, 106.3, T]); for (const x of [94.4, 97.6, 101.2]) dormer(s1, x, 35.75, { back: 0.7 });
    const w1 = wall(PLUM, [104.9, 102], [104.9, 91.8], LOW, 34.3, rows([99.7, 97, 94.3], [24.6, 1.2, 2, small], [27.9, 1.25, 2.3, small], [31.3, 1.25, 2.1, small])); eaves(w1, 34.3, [-1, 0]); plane(LEAD, [104.5, 101.6, 34.3], [104.5, 91.8, 34.3], [110.2, 91.8, 36.2], [110.2, 104.6, 36.8]); plane(SLATE, [110.2, 91.8, 36.2], [110.2, 104.6, 36.8], [113, 106.3, T], [113, 91.8, T]); sheet(PLUM, [104.9, 91.8, 31], [113, 91.8, 31], [113, 91.8, T], [110.2, 91.8, 36.2], [104.9, 91.8, 34.4]);
    const w2 = wall(PLUM, [104.9, 91.8], [104.9, 72], LOW, 31.5, rows([89.3, 86.3, 83.3, 80.3, 77.3, 74.3], [24.6, 1.2, 2, small], [28, 1.25, 2.4, small])); wall(PLUM, [104.9, 72], [107.6, 72], LOW, 31.5); eaves(w2, 31.5, [0, 1]); plane(LEAD, [104.5, 91.8, 31.5], [104.5, 71.8, 31.5], [107.6, 71.8, 32.3], [107.6, 91.8, 32.3]);
    const w3 = wall(PLUM, [107.6, 91.8], [107.6, 68], LOW, 34.2); eaves(w3, 34.2); plane(SLATE, [107.2, 91.8, 34.2], [107.2, 66, 34.2], [113, 66, T], [113, 91.8, T]); for (const y of [80.8, 84.1, 88, 91]) if (y < 91) dormer(w3, y, 35.2, { back: 0.8 });
    // One-floor rooms at both ends of the court.
    for (const [a, b, c, d, z] of [[89.4, 104.9, 95.2, 99.1, 27.2], [95.4, 98.7, 99.1, 102, 27.2], [91, 107.6, 68, 70.8, 27.6]]) { const p = box(a, b, c, d); sides(p).forEach((f, i) => k.wall(PLUM, f, -f.long / 2, f.long / 2, LOW, z, 0, f.long > 10 && i === (c < 80 ? 2 : 0) ? [93, 96, 99, 102.2].map((x) => sash(x, 24.4, 1.3, 1.9, small)(f)) : [])); k.ledge(WHITE, p, [[0, z - 0.2], [0.12, z - 0.1], [0.12, z + 0.05], [0, z + 0.08]]); k.lid(LEAD, p, z + 0.06); }
    // The corner toward the Clock Court, with taller roofs.
    const c = wall(PLUM, [102.3, 60.2], [102.3, 54.4], LOW, 35, rows([58.7, 56], [28.1, 1.2, 2.3, small], [31.6, 1.2, 2.5, small])), c2 = wall(PLUM, [102.3, 54.4], [107.5, 54.4], LOW, 35), c3 = wall(PLUM, [97.2, 60.2], [102.3, 60.2], LOW, 35, rows([99.8], [24.5, 1.2, 2.3, small], [28.1, 1.2, 2.3, small], [31.6, 1.2, 2.5, small])), c4 = wall(PLUM, [107.6, 68.2], [97.2, 68.2], LOW, 35, rows([105, 102, 99], [28.4, 1.2, 2.2, small], [31.8, 1.2, 2.2, small]));
    eaves(c, 35, [-1, 1]); eaves(c2, 35, [1, 0]); eaves(c3, 35, [0, -1]); eaves(c4, 35); sheet(PLUM, [97.2, 60, 32], [97.2, 68.6, 32], [97.2, 68.6, 35], [97.2, 64.2, 38.6], [97.2, 60, 35]);
    const R = 38.7; plane(SLATE, [101.9, 59.8, 35], [101.9, 54.1, 35], [106.4, 54.1, R], [106.4, 64.2, R]); plane(SLATE, [97.2, 59.8, 35], [101.9, 59.8, 35], [106.4, 64.2, R], [97.2, 64.2, 38.6]); plane(SLATE, [97.2, 68.6, 35], [107.4, 68.6, 35], [106.4, 64.2, R], [97.2, 64.2, 38.6]); plane(LEAD, [106.4, 54.1, R], [113, 54.1, T], [113, 68, T], [106.4, 68, R], [106.4, 64.2, R]); sheet(PLUM, [101.9, 54.1, 35], [113, 54.1, 35], [113, 54.1, T], [106.4, 54.1, R]); sheet(PLUM, [106, 68.3, 34], [113, 68.3, 34], [113, 68.3, T], [106, 68.3, R]);
    chimney(105.5, 106.8, 63, 66.8, 37, 41.5, 5); chimney(109.3, 110.6, 58.3, 61.9, 38, 41.6, 5); chimney(112.4, 114.6, 67.3, 68.4, 37, 40.5, 3); chimney(111, 113.4, 75.5, 76.6, 37, 40.5, 3); chimney(111.4, 112.6, 71.3, 72.3, 37, 40.1, 2); chimney(107.9, 109.1, 84.2, 86.5, 34, 39.5, 3); chimney(105.6, 106.9, 105.6, 106.8, 38, 40.4, 2); chimney(89.2, 90.5, 104.8, 107.6, 36, 40.1, 4);
    sheet(SLATE, [104.5, 101.6, 34.3], [110.2, 104.6, 36.8], [104.5, 101.6, 34.8]); sheet(PLUM, [90.3, 111, 32], [90.3, 101.6, 32], [90.3, 101.6, 34.8], [90.3, 106.3, T], [90.3, 111, 35]);
  }
  {
    // The four sides of the Prince of Wales's Court, west of it.
    const GUT = 32.75, T = 37, W = [65.3, 69, 72.8, 76.2, 79.8, 83.4, 87, 90.4, 94, 97.5, 101, 105, 108.6, 112], G = (z) => [z, 1.25, 2.3, small];
    const w = wall(PLUM, [50.1, 114.4], [50.1, 60.2], LOW, GUT, rows([...W, 62.3], G(25.1), G(28.9))), sw = wall(PLUM, [50.1, 60.2], [57.2, 60.2], LOW, GUT, rows([52, 55], G(24.8), G(28.9))), so = wall(PLUM, [63.4, 60.2], [97.2, 60.2], LOW, GUT, rows([65.7, 68.8, 71.9, 75, 78, 80.9, 83.9, 86.9, 89.9, 92.6, 95.4], G(24.5), G(28.7)));
    const n1 = wall(PLUM, [64.5, 114.4], [50.1, 114.4], LOW, GUT, rows([62, 58.8, 55.6, 52.4], G(26), G(29.2))), n2 = wall(PLUM, [90.3, 112.6], [64.5, 112.6], LOW, GUT, rows([65.9, 68.7, 71.8, 75.1, 78.1, 81.1, 84.1, 87.4], G(26), G(29.2))); wall(PLUM, [64.5, 112.6], [64.5, 114.4], LOW, GUT); wall(PLUM, [90.3, 110.6], [90.3, 112.6], LOW, GUT);
    eaves(w, GUT, [1, 1]); eaves(sw, GUT, [1, 0]); eaves(so, GUT); eaves(n1, GUT, [1, 1]); eaves(n2, GUT, [1, 0]); for (const y of [74.5, 88.7, 103]) pipe(w, y, LOW, GUT - 0.6); for (const x of [76.6, 91.3]) pipe(so, x, LOW, GUT - 0.6);
    const iw = wall(PLUM, [67, 70.8], [67, 95.2], LOW, GUT, rows([73, 76.2, 79.5, 83.2, 86.9, 89.8, 93], G(25.1), G(28.9))), is = wall(PLUM, [82.5, 70.8], [67, 70.8], LOW, GUT, rows([69, 71.9, 75.1, 78.1, 80.8], G(25.1), G(28.9))), ie = wall(PLUM, [82.5, 95.2], [82.5, 70.8], LOW, GUT, rows([73.2, 76, 78.8, 82.8, 86.4, 89.5, 92.8], G(25.1), G(28.9))), inn = wall(PLUM, [67, 95.2], [82.5, 95.2], LOW, GUT, rows([69, 72, 75, 78.1, 80.8], G(25.1), G(28.9)));
    const m = wall(PLUM, [91, 68], [91, 91.7], LOW, GUT, rows([74.8, 78, 81.2, 84.4, 87.6, 90.4], G(24.6), G(28.7))), m2 = wall(PLUM, [89.4, 91.7], [89.4, 102], LOW, GUT, rows([100.6], G(24.6)), rows([94, 97.4, 100.6], G(28.7))); wall(PLUM, [91, 91.7], [89.4, 91.7], LOW, GUT); wall(PLUM, [97.2, 68.2], [91, 68.2], LOW, GUT); eaves(m, GUT); eaves(m2, GUT); for (const f of [iw, is, ie, inn]) eaves(f, GUT, [-1, -1]);
    const y = GUT + 1.05; for (const v of W.slice(0, 13)) dormer(w, v, y); for (const x of [68.8, 71.9, 75, 78, 80.8, 83.8, 88.2, 91.8]) dormer(so, x, y); for (const x of [53.6, 60.7]) dormer(n1, x, y); for (const x of [65.6, 68.7, 71.8, 75.1, 78.1, 81.1, 84.1]) dormer(n2, x, y); for (const v of [76.1, 79.5, 83.2, 86.9, 89.8]) dormer(iw, v, y); for (const x of [71.9, 75.1, 78.1]) { dormer(is, x, y); dormer(inn, x, y); } for (const v of [76, 78.8, 82.8, 86.4, 89.5]) dormer(ie, v, y); dormer(m, 74.8, y);
    const e = GUT + 0.01, O = [49.7, 59.8], I = [67.4, 82.1, 71.2, 94.8], N = 107.3;
    plane(SLATE, [O[0], 114.8, e], [O[0], O[1], e], [55, 65.4, T], [55, N, T]); plane(SLATE, [O[0], O[1], e], [87, O[1], e], [87, 65.4, T], [55, 65.4, T]); plane(SLATE, [87, O[1], e], [97.2, O[1], e], [97.2, 64.2, 35.3], [87, 64.2, 35.3]); sheet(SLATE, [87, O[1], e], [87, 65.4, T], [87, 71, e]);
    plane(SLATE, [97.2, 68.2, e], [91.4, 68.2, e], [87, 64.2, 35.3], [97.2, 64.2, 35.3]); plane(SLATE, [91.4, 68.2, e], [91.4, 91.7, e], [87, 91.7, 36.2], [87, 64.2, 36.2]); plane(SLATE, [89.8, 91.7, e], [89.8, 102, e], [87, 102, 36.2], [87, 91.7, 36.2]); plane(SLATE, [I[1], I[3], e], [I[1], I[2], e], [87, 65.4, 36.4], [87, 101, 36.4]);
    plane(SLATE, [I[0], I[2], e], [I[0], I[3], e], [62, 101, T], [62, 65.4, T]); plane(SLATE, [I[0], I[2], e], [I[1], I[2], e], [87, 65.4, T - 0.3], [62, 65.4, T]); plane(SLATE, [I[0], I[3], e], [I[1], I[3], e], [87, 101, 36.6], [74.5, 101, 37.5], [62, 101, 37.2]);
    plane(SLATE, [O[0], 114.8, e], [64.9, 114.8, e], [64.9, N, 37.5], [55, N, T]); plane(SLATE, [64.5, 113, e], [90.3, 113, e], [90.3, N, 36.9], [74.5, N, 36.9], [74.5, N, 37.6], [64.5, N, 37.6]); sheet(SLATE, [64.9, 114.8, e], [64.9, N, 37.5], [64.9, N, e]); sheet(SLATE, [91.4, 91.7, e], [89.8, 91.7, e], [87, 91.7, 36.2]); sheet(PLUM, [90.3, 112.6, 32], [90.3, 113, e], [90.3, N, 36.9], [90.3, N, 32]); sheet(SLATE, [55, N, 36.1], [64.9, N, 36.1], [64.9, N, 37.5], [55, N, T]);
    // Lead flats behind the slopes.
    k.lid(LEAD, box(56.6, 60.4, 66, 102.4), 36.15); for (const [a, b] of [[55, 56.6], [62, 60.4]]) plane(LEAD, [a, 65.4, T], [a, N, T], [b, N, 36.15], [b, 65.4, 36.15]); block(LEAD, 55, 63.6, 102.4, N, 35.5, 36.3); block(LEAD, 60.4, 63.6, 101, 102.4, 35.5, 36.9); block(LEAD, 63.6, 74.4, 101, N, 35.5, 37.65); k.lid(LEAD, box(74.4, 87.6, 100.6, N), 35.45); sheet(LEAD, [74.4, N, 35.4], [87.6, N, 35.4], [87.6, N, 36.9], [74.4, N, 36.9]); sheet(LEAD, [74.4, 101, 35.4], [87, 101, 35.4], [87, 101, 36.6], [74.5, 101, 37.5]); block(LEAD, 87, 90.3, 101, N, 35, 36.4); block(WHITE, 82.6, 85.7, 102.1, 104.8, 35.4, 37.4); { const c = [84.15, 103.45, 38.5]; const p = box(82.5, 85.8, 102, 104.9); p.forEach((a, i) => plane(GLASS, [...a, 37.4], [...p[(i + 1) % 4], 37.4], c)); }
    for (const c of [[55, 58.8, 102.5, 103.6, 39.3, 5], [55, 61.5, 81.3, 82.5, 39.3, 8], [55, 58.6, 92, 93.3, 39.2, 5], [55, 58.8, 66.5, 67.7, 39.3, 5], [55.2, 56.5, 105.8, 109.4, 39.2, 5], [55.9, 60.9, 70, 71.1, 39.4, 7], [72.2, 73.5, 63.7, 65.3, 38.7, 3], [77.6, 79.6, 63.8, 65.8, 38.6, 3], [83.5, 85.5, 63.8, 66, 38.3, 3], [63.6, 64.5, 105.6, 106.6, 39.2, 2], [73.2, 74.2, 105.3, 107.2, 39.4, 3], [73.2, 74.2, 100.2, 101.9, 38.8, 3]]) chimney(...c.slice(0, 4), 35.5, ...c.slice(4));
  }

  // ---------- The Stone Gallery, 1689 to 1695, along the south side of the Clock Court ----------
  {
    const GUT = 33.05, e = GUT + 0.01, T = 35.48, DORM = [66.9, 69.75, 72.6, 75.4, 78.25, 81.1, 83.9, 86.75, 89.6, 92.4, 95.2, 98.1, 100.9, 103], f = wall(PLUM, [64.6, 24.4], [104.7, 24.4], LOW, GUT, rows(DORM, [24.9, 1.25, 2.4, small]), DORM.map((x, i) => sash(x, i > 7 ? 28.95 : 29.4, 1.3, i > 7 ? 2.95 : 2.45, { rows: i > 7 ? 6 : 4 }))), n = wall(PLUM, [97.9, 36.1], [63.4, 36.1], LOW, 32.6, rows([68.2, 71.1, 74, 77, 80, 83, 85.9, 88.6, 91.5, 94.6], [24.4, 1.25, 2.3, small], [28.6, 1.25, 2.4, small]));
    eaves(f, GUT); eaves(n, 32.6); for (const x of [79.7, 91]) pipe(f, x, LOW, GUT - 0.6); for (const x of DORM) dormer(f, x, 33.95, { back: 0.85, run: 2.3 }); for (const x of [68.2, 71.1, 74, 77, 80, 88.6, 91.5]) dormer(n, x, 33.45, { back: 0.75 });
    plane(SLATE, [61.5, 24, e], [104.7, 24, e], [104.7, 27.4, T], [61.5, 27.4, T]); plane(LEAD, [61.5, 27.4, T], [104.7, 27.4, T], [104.7, 33.2, T], [61.5, 33.2, T]); plane(SLATE, [61.5, 36.5, 32.6], [98, 36.5, 32.6], [98, 33.2, T], [61.5, 33.2, T]); k.lid(LEAD, box(98, 104.7, 33, 34.2), T);
    for (const c of [[69.6, 70.6, 28.4, 30.4, 38.3, 4], [75.6, 76.8, 30.6, 31.7, 38.2, 3], [80.5, 81.7, 30.9, 32, 38.1, 0], [85.2, 87.3, 31, 32, 38.1, 4], [92.2, 93.2, 28.3, 30.5, 38.4, 4], [95.7, 96.9, 27.3, 30.9, 38.6, 6]]) chimney(...c.slice(0, 4), 35, ...c.slice(4));
  }

  // ---------- The west side of the Clock Court, with the clock tower over the gate. It stands about 2 degrees off the rest ----------
  {
    const lean = (y) => (55 - y) * 0.036, w = (y) => 57 + lean(y), e = (y) => 63.4 + lean(y), GUT = 31.75, T = 34.95, TW = [44.7, 51.7], END = 4.6;
    const list = (a, b) => { const n = round((b - a) / 3.35); return Array.from({ length: n }, (_, i) => a + ((i + 0.5) * (b - a)) / n); }, G = (y, h = 2.2) => [y, 1.15, h, small];
    for (const [a, b] of [[TW[1], 60.2], [END, TW[0]]]) {
      const f = wall(PLUM, [w(b), b], [w(a), a], LOW, GUT, rows(list(a < 10 ? 19.5 : a, b), G(24.3), G(28.1))), g = wall(PLUM, [e(a), a], [e(b), b], LOW, GUT, rows(a < 10 ? [6.6, 9.8, 13, 16.2, 19.4, 22.4, 38, 40.8, 43.4] : [54, 57], G(24.3), G(28.1))); eaves(f, GUT); eaves(g, GUT); for (const y of a < 10 ? [22, 25.5, 29.3, 33.4, 37.2, 41] : [54, 57]) dormer(f, y, GUT + 0.95, { back: 0.7, run: 1.6 }); for (const y of a < 10 ? [7, 10.6, 13.6, 16.7, 19.8, 38, 41] : [54, 57]) dormer(g, y, GUT + 0.95, { back: 0.7, run: 1.6 });
      const c = (y) => (w(y) + e(y)) / 2; plane(SLATE, [w(a) - 0.4, a, GUT], [w(b) - 0.4, b, GUT], [c(b), b, T], [c(a), a, T]); plane(SLATE, [e(a) + 0.4, a, GUT], [e(b) + 0.4, b, GUT], [c(b), b, T], [c(a), a, T]); if (a < 10) { wall(PLUM, [w(a), a], [e(a), a], LOW, GUT, rows([61.2, 64], G(24.3), G(28.1))); sheet(PLUM, [w(a), a, GUT], [e(a), a, GUT], [c(a), a, T]); }
    }
    plane(SLATE, [56.6, 60.2, GUT], [63.8, 60.2, GUT], [60.2, 65, T + 1]);
    for (const c of [[59.4, 61.3, 59.5, 60.6, 37.8, 3], [59.8, 61.8, 35, 36, 37.7, 4], [60.5, 61.7, 26.7, 27.9, 38.2, 3], [61, 62.4, 16.8, 18.3, 37.6, 3], [59.4, 63, 8.8, 9.8, 37, 5]]) chimney(...c.slice(0, 4), 33, ...c.slice(4));
    // The tower: an arched way through, a clock on both sides, and a white lantern with a leaded dome.
    const p = [[w(TW[0]) - 0.35, TW[0]], [e(TW[0]) + 0.35, TW[0]], [e(TW[1]) + 0.35, TW[1]], [w(TW[1]) - 0.35, TW[1]]], c = [(w(48.2) + e(48.2)) / 2, 48.2], TOP = 36, all = sides(p);
    all.forEach((f, i) => { k.wall(PLUM, f, -f.long / 2, f.long / 2, LOW, TOP, 0, i % 2 ? [arch(48.2, 23.1, 3, 4.5, DARK, { stone: RUB, frame: 0.35, deep: 0.7 }), sash(48.2, 28.6, 1.3, 2.3, small), sash(46.3, 28.6, 0.9, 2.3, { cols: 2 }), sash(50.1, 28.6, 0.9, 2.3, { cols: 2 })].map((h) => h(f)) : []); band(RED, f, [[0, 27.85], [0.08, 27.87], [0.08, 28.15], [0, 28.2]], [1, 1]); band(RED, f, [[0, 32], [0.08, 32.02], [0.08, 32.3], [0, 32.34]], [1, 1]); eaves(f, TOP, [1, 1]); for (const j of [-1, 1]) k.block(RED, f, j < 0 ? -f.long / 2 : f.long / 2 - 0.55, j < 0 ? -f.long / 2 + 0.55 : f.long / 2, LOW, TOP - 0.6, 0, 0.06); if (i % 2) { const q = [on(f, 48.2), 33.9]; k.hoop(WHITE, f, q, [[1.12, 0.02], [1.12, 0.14], [0.95, 0.14], [0.95, 0.06]], 28); k.hoop(BLUE, f, q, [[0.95, 0.06], [0.03, 0.06]], 28); for (let h = 0; h < 12; h++) { const a = (h / 12) * 2 * PI; bar(GOLD, f.at(q[0] + 0.72 * cos(a), q[1] + 0.72 * sin(a), 0.09), f.at(q[0] + 0.9 * cos(a), q[1] + 0.9 * sin(a), 0.09), 0.07); } bar(GOLD, f.at(...q, 0.12), f.at(q[0] - 0.36, q[1] + 0.32, 0.12), 0.09); bar(GOLD, f.at(...q, 0.12), f.at(q[0] + 0.42, q[1] + 0.58, 0.12), 0.07); } });
    p.forEach((a, i) => { const b = p[(i + 1) % 4], q = (v) => [c[0] + (v[0] - c[0]) * 0.5, c[1] + (v[1] - c[1]) * 0.5]; const g = (v) => [c[0] + (v[0] - c[0]) * 1.12, c[1] + (v[1] - c[1]) * 1.12]; plane(LEAD, [...g(a), TOP], [...g(b), TOP], [...q(b), 37.5], [...q(a), 37.5]); });
    {
      const oct = (r, z) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * PI + 0.02, q = r / cos(PI / 8); return P(c[0] + q * cos(a), c[1] + q * sin(a), z); }), plan = oct(1.5, 0).map(([x, , z]) => [x, -z]);
      s.skin(WHITE, [oct(1.95, 36.9), oct(1.95, 38.5), oct(2.05, 38.55), oct(2.05, 38.7), oct(1.5, 38.75)]); s.skin(DARK, [oct(1.2, 38.7), oct(1.2, 41.2)], { cap: false });
      sides(plan).forEach((f) => { const u = f.long / 2, foot = 40.2, r = u - 0.24; for (const j of [-1, 1]) k.block(WHITE, f, j < 0 ? -u : u - 0.24, j < 0 ? -u + 0.24 : u, 38.7, 41.2, -0.25, 0); for (let i = 0; i < 8; i++) { const a = [i, i + 1].map((q) => { const v = PI - (q / 8) * PI; return [r * cos(v), foot + r * sin(v)]; }); s.quad(WHITE, f.at(...a[0]), f.at(...a[1]), f.at(a[1][0], 41.2), f.at(a[0][0], 41.2)); } });
      s.skin(WHITE, [oct(1.5, 41.15), oct(1.75, 41.3), oct(1.85, 41.45), oct(1.85, 41.6), oct(1.45, 41.65)]); k.turned(BLUE, ...c, [[1.5, 41.6], [1.48, 42], [1.36, 42.45], [1.1, 42.9], [0.72, 43.25], [0.3, 43.45]], 24); k.turned(GOLD, ...c, [[0.16, 43.4], [0.12, 43.6], [0.3, 43.8], [0.3, 43.98], [0.1, 44.2]], 10); bar(DARK, P(...c, 44.1), P(...c, 45.6), 0.07); bar(GOLD, P(c[0] - 0.45, c[1], 45.15), P(c[0] + 0.45, c[1], 45.15), 0.07, 0.24);
    }
  }

  // ---------- Lower buildings to the southwest and west, kept plain ----------
  {
    const flat = (plan, y0, z, m, win = {}) => { sides(plan).forEach((f, i) => k.wall(m, f, -f.long / 2, f.long / 2, LOW, z + 0.35, 0, (win[i] ?? []).map((h) => h(f)))); k.ledge(COPING, plan, [[0, z + 0.2], [0.08, z + 0.22], [0.08, z + 0.35], [-0.3, z + 0.37]]); k.lid(LEAD, plan, z); };
    const three = [23.1, 26.3].map((y) => [y, 1.15, 2, small]); flat(box(46.4, 58.9, 4.7, 18.8), LOW, 32, PLUM, { 0: rows([48.6, 52, 55.4], ...three, [29.4, 1.15, 1.6, small]), 3: rows([7.2, 10.2, 13.3, 16.4], ...three, [29.4, 1.15, 1.6, small]), 2: rows([49, 52.4, 55.8], [29.4, 1.15, 1.6, small]) });
    flat([[39.5, 25.3], [57.9, 25.3], [57.6, 34.8], [54.4, 34.8], [54.4, 40.6], [45, 40.6], [45, 41.6], [39.5, 41.6]], LOW, 27.4, PLUM, { 7: rows([28, 31.6, 35.2, 38.8], [23.8, 1.3, 2, small]) }); block(LEAD, 40.2, 57, 27.5, 34.6, 27.4, 28.1); flat(box(47.4, 50.6, 18.8, 25.3), LOW, 27.2, PLUM);
    // The long low row along Palace Avenue.
    const a = [[41.4, 56], [45.8, 56], [44, 112], [39.2, 112]], z = (y) => 25.7 + (y - 56) * 0.036; const at = (y, j) => (j ? 45.8 - ((y - 56) * 1.8) / 56 : 41.4 - ((y - 56) * 2.2) / 56); sides(a).forEach((f, i) => { const [p, q] = [a[i], a[(i + 1) % 4]]; s.quad(PLUM, P(...p, LOW), P(...q, LOW), P(...q, z(q[1])), P(...p, z(p[1]))); }); const mid = (y) => (at(y, 0) + at(y, 1)) / 2; for (const j of [0, 1]) plane(LEAD, [at(56, j), 56, z(56)], [at(112, j), 112, z(112)], [mid(112), 112, z(112) + 0.7], [mid(56), 56, z(56) + 0.5]);
    for (const [y, i] of [[56, 0], [112, 2]]) sheet(PLUM, [at(y, 0), y, z(y)], [at(y, 1), y, z(y)], [mid(y), y, z(y) + (i ? 0.7 : 0.5)]);
  }

  // From palace coordinates to meters east, up and south of SPOT.
  k.lower(STREET); for (const p of s.sets.values()) for (let i = 0; i < p.length; i += 3) { p[i] -= SPOT[0]; p[i + 2] += SPOT[1]; } s.turn(TURN);
  return s;
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], glb(kensingtonPalace()));
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "kensington-")), file = join(dir, "model.glb");
  writeFileSync(file, glb(kensingtonPalace()));
  await addLandmark(process.argv[2], file, {
    by: "jasoncartwright", at: AT, source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme", building: "r904705", id: "kensington-palace", name: "Kensington Palace",
    notes: "Drawn in site/scripts/art/kensington-palace.mjs. Walls, roofs, chimneys and dormers measured from the Environment Agency's laser scans of 2007, 2012 and 12 December 2020. Fronts, windows and colors read from open photos, so parts under about 1 m are estimated. Fronts that no photo shows have plain windows under their measured dormers. The number of arches under the east terrace is estimated.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
