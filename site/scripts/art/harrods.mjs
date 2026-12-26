// Harrods in Knightsbridge, London, drawn in code: the Brompton Road front with its dome, the two corner pavilions, the fronts on Hans Road, Basil Street and Hans Crescent, and the roofs behind them.
// Walls, roofs and the dome are placed by the Environment Agency's laser scan of 2020 (LIDAR Composite, first return, 1 m). Floors, windows and the dome's shape are read from openly licensed photos on Wikimedia Commons, whose cameras were matched to the scan. Parts smaller than about half a meter are estimated.
// The shop's name, its coat of arms and the flags are left out.
// Run with: node site/scripts/art/harrods.mjs places/gb/london
// Or save it as a file: node site/scripts/art/harrods.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { masonry } from "./masonry.mjs";
import { along, glb } from "./tools.mjs";

const { PI, cos, sin, hypot, abs, max, min, round, sqrt } = Math;
/** The drawing has its own plan: u runs along Brompton Road from the Hans Crescent corner, v away from the road, both in meters. Heights are above the pavement of Brompton Road, 9.1 m above the sea. */
const RIGHT = [-0.7221443, -0.6917424], SPOT = [60, 60], AT = [51.499195, -0.162958], GRID = 1.4377, LOW = -1.6;
const plan = ([u, v]) => { const a = u - SPOT[0], b = v - SPOT[1]; return [a * RIGHT[0] - b * RIGHT[1], a * RIGHT[1] + b * RIGHT[0]]; };

// The far-away version keeps 18 colors, so the whole building uses no more than that.
const WALL = "ashlar #c18b5c", TRIM = "stone #c99869", DARK = "stone #a87750", TILE = "ashlar #b27c53", RIB = "stone #b9845a", FAIENCE = "ashlar #c48c63", BROWN = "stone #7f4c39", GRANITE = "paint #2a2c2e", BRONZE = "paint #3d2d27", GLASS = "glass #59666a", GREEN = "copper #7dae97", AWNING = "paint #2f5b3d", LEAD = "lead #8f9294", ROOF = "stone #83837e", PLANT = "metal #8d918f", TANK = "metal #40464b", POLE = "paint #f0efea", LAMP = "lamp #ffe2ae";

export function harrods() {
  const k = masonry(), s = k.s, { block, pane, mould } = k;
  const P = (u, v, y) => { const [e, n] = plan([u, v]); return [e, y, -n]; };
  /** One side of the building, from one corner to the next. `at(x, y, d)` is x meters along it and d meters out. `from` is the number that x starts at. */
  const face = (p, q, from = 0) => {
    const a = plan(p), b = plan(q), long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    return { long, x0: from, x1: from + long, at: (x, y, d = 0) => [a[0] + t[0] * (x - from) + t[1] * d, y, -(a[1] + t[1] * (x - from) - t[0] * d)] };
  };
  const bar = (m, a, b, w, h) => s.bar(m, b, a, -w, h ?? w);
  /** A block with a back, for things that stand free. */
  const solid = (m, f, x0, x1, y0, y1, d0, d1) => { block(m, f, x0, x1, y0, y1, d0, d1); s.quad(m, f.at(x1, y0, d0), f.at(x0, y0, d0), f.at(x0, y1, d0), f.at(x1, y1, d0)); };
  /** An upright shape from rings of [distance out, height] around a many-sided middle, one flat side toward the road. */
  const around = (m, [u, v], steps, n = 8, cap = true) => s.skin(m, steps.map(([r, y]) => corners([u, v], r, n).map((c) => P(...c, y))), { cap });
  const corners = ([u, v], r, n = 8) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * PI - PI / 2, q = r / cos(PI / n); return [u + q * cos(a), v + q * sin(a)]; });
  const facets = (c, r, n = 8) => { const ring = corners(c, r, n); return ring.map((p, i) => { const q = ring[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); return face(ring.at(i - 1), p, -l / 2); }); };
  const urn = (u, v, y, r = 0.3) => around(TRIM, [u, v], [[r * 0.9, y], [r * 0.5, y + r * 0.7], [r, y + r * 1.6], [r * 0.95, y + r * 2.3], [r * 0.3, y + r * 2.9], [0.02, y + r * 4]], 6);
  /** Bulbs along a line. The building is outlined with them after dark. */
  const bulbs = (a, b, out, step = 0.75) => {
    const l = hypot(...a.map((x, i) => b[i] - x)), n = max(1, round(l / step)), d = a.map((x, i) => (b[i] - x) / l), r = 0.09, side = [d[1] * out[2] - d[2] * out[1], d[2] * out[0] - d[0] * out[2], d[0] * out[1] - d[1] * out[0]];
    for (let i = 0; i <= n; i++) { const c = a.map((x, j) => x + (b[j] - x) * (i / n)), q = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([e, g]) => c.map((x, j) => x + (d[j] * e + side[j] * g) * r)), tip = c.map((x, j) => x + out[j] * r * 1.8); q.forEach((p, j) => s.tri(LAMP, p, q[(j + 1) % 4], tip)); }
  };
  const outOf = (f) => { const a = f.at(0, 0, 0), b = f.at(0, 0, 1); return b.map((x, i) => x - a[i]); };
  const string = (f, x0, x1, y0, y1, d) => bulbs(f.at(x0, y0, d), f.at(x1, y1, d), outOf(f));

  // ---------- Pieces of a front ----------
  /** A ledge with small blocks under it. It is `out` deep and ends at `y`. */
  const cornice = (f, x0, x1, y, out = 0.55, { m = TRIM, high = out, teeth = true, ends = [1, 1], d = 0 } = {}) => {
    const a = x0 - (ends[0] ? out * 0.7 : 0), b = x1 + (ends[1] ? out * 0.7 : 0);
    mould(m, f, a, b, [[d, y - high * 1.3], [d + out * 0.25, y - high * 1.15], [d + out * 0.25, y - high * 0.8], [d + out * 0.85, y - high * 0.45], [d + out, y - high * 0.2], [d + out, y - 0.04]]);
    s.quad(ROOF, f.at(a, y - 0.04, d + out), f.at(b, y - 0.04, d + out), f.at(b, y, d - 0.1), f.at(a, y, d - 0.1));
    for (const [x, flip] of [[a, 0], [b, 1]]) { const q = [f.at(x, y - high * 1.3, d), f.at(x, y - high * 0.8, d + out * 0.25), f.at(x, y - 0.04, d + out), f.at(x, y, d)]; s.quad(m, ...(flip ? [q[1], q[0], q[3], q[2]] : q)); }
    if (teeth) k.row(m, f, x0, x1, 0.42, 0.2, y - high * 0.78, y - high * 0.5, d + out * 0.24, d + out * 0.62);
  };
  /** A window with a flat head: lights between stone posts, each a sash with a bar across. */
  const window = (c, w, y0, y1, { lights = [1], post = 0.2, deep = 0.3, stone = TRIM, bars = 1, frame = 0.09 } = {}) => ({
    u0: c - w / 2, u1: c + w / 2, y0, y1, deep, side: stone, draw(f, d) {
      const e = d - deep, clear = w - post * (lights.length - 1), all = lights.reduce((a, b) => a + b, 0); let x = c - w / 2;
      pane(GLASS, f, x, x + w, y0, y1, e);
      lights.forEach((l, i) => {
        const x1 = x + (clear * l) / all;
        for (const [a, b, p, q] of [[x, x + frame, y0, y1], [x1 - frame, x1, y0, y1], [x, x1, y0, y0 + frame], [x, x1, y1 - frame, y1]]) pane(BRONZE, f, a, b, p, q, e + 0.05);
        for (let j = 1; j <= bars; j++) { const y = y0 + ((y1 - y0) * j) / (bars + 1); block(BRONZE, f, x, x1, y - 0.05, y + 0.05, e, e + 0.07); }
        if (i < lights.length - 1) block(stone, f, x1, x1 + post, y0, y1, e, d - 0.04);
        x = x1 + post;
      });
    },
  });
  /** What stands around a window: a frame, a sill on brackets and a small ledge over it. */
  const dress = (f, d, c, w, y0, y1, { sill = 0.4, hood = 0.28, stone = TRIM } = {}) => {
    const a = c - w / 2, b = c + w / 2;
    block(stone, f, a - 0.2, a, y0, y1 + 0.16, d, d + 0.08); block(stone, f, b, b + 0.2, y0, y1 + 0.16, d, d + 0.08); block(stone, f, a, b, y1, y1 + 0.16, d, d + 0.08);
    if (sill) { block(stone, f, a - 0.35, b + 0.35, y0 - 0.2, y0, d, d + sill); for (const x of [a - 0.05, c, b + 0.05]) block(stone, f, x - 0.11, x + 0.11, y0 - 0.55, y0 - 0.2, d, d + sill * 0.7); }
    if (hood) { block(stone, f, a - 0.2, b + 0.2, y1 + 0.3, y1 + 0.42, d, d + hood * 0.6); block(stone, f, a - 0.3, b + 0.3, y1 + 0.42, y1 + 0.55, d, d + hood); }
  };
  /** An opening with a curved head. `rise` is the height of its curve: half the width gives a round arch, less a flat one. */
  const arch = (c, w, y0, y1, { rise = w / 2, deep = 0.35, fill = GLASS, posts = 0, fan = false, stone = TRIM, ring = 0.22, wall = WALL, transom = 0, n = 12 } = {}) => {
    const a = w / 2, R = (a * a + rise * rise) / (2 * rise), foot = y1 - rise, curve = (x) => max(0, sqrt(max(0, R * R - x * x)) - (R - rise)), pts = Array.from({ length: n + 1 }, (_, i) => { const x = -a * cos((i / n) * PI); return [c + x, foot + curve(x)]; });
    return { u0: c - a, u1: c + a, y0, y1, deep, side: stone, draw(f, d) {
      const e = d - deep, o = pts.map(([x, y]) => { const q = [x - c, y - (y1 - R)], l = hypot(...q); return [x + (q[0] / l) * ring, y + (q[1] / l) * ring]; });
      for (let i = 0; i < n; i++) {
        const [p, q] = [pts[i], pts[i + 1]];
        s.quad(wall, f.at(...p, d), f.at(...q, d), f.at(q[0], y1, d), f.at(p[0], y1, d));
        s.quad(stone, f.at(...p, e), f.at(...q, e), f.at(...q, d), f.at(...p, d));
        s.quad(fill, f.at(p[0], foot, e), f.at(q[0], foot, e), f.at(...q, e), f.at(...p, e));
        if (ring) { s.quad(stone, f.at(...p, d + 0.07), f.at(...q, d + 0.07), f.at(...o[i + 1], d + 0.07), f.at(...o[i], d + 0.07)); s.quad(stone, f.at(...o[i], d + 0.07), f.at(...o[i + 1], d + 0.07), f.at(...o[i + 1], d), f.at(...o[i], d)); }
        if (posts) bar(BRONZE, f.at(...p, e + 0.05), f.at(...q, e + 0.05), 0.12);
      }
      pane(fill, f, c - a, c + a, y0, foot, e);
      if (!posts) return;
      for (const x of [c - a + 0.06, c + a - 0.06]) block(BRONZE, f, x - 0.06, x + 0.06, y0, foot, e, e + 0.1);
      block(BRONZE, f, c - a, c + a, y0, y0 + 0.12, e, e + 0.1);
      const bar0 = transom || foot; block(BRONZE, f, c - a, c + a, bar0 - 0.07, bar0 + 0.07, e, e + 0.12);
      for (let i = 1; i <= posts; i++) { const x = c - a + (w * i) / (posts + 1); block(BRONZE, f, x - 0.06, x + 0.06, y0, bar0, e, e + 0.12); }
      // The curved bars in the head of a window spread out like petals.
      if (fan) for (let i = 1; i < 2 * posts + 2; i++) { const p = i / (2 * posts + 2), x = c + (p - 0.5) * w * 0.55, z = c + (p - 0.5) * w * 0.98, top = foot + curve(z - c), mid = [x + (z - x) * 0.35, bar0 + (top - bar0) * 0.62]; bar(BRONZE, f.at(x, bar0, e + 0.05), f.at(...mid, e + 0.05), 0.06); bar(BRONZE, f.at(...mid, e + 0.05), f.at(z, top, e + 0.05), 0.06); }
    } };
  };
  /** A wall with its openings, drawn at `d` meters out. */
  const wall = (m, f, x0, x1, y0, y1, d, holes = []) => { k.wall(m, f, x0, x1, y0, y1, d, holes); for (const h of holes) if (h.u0 >= x0 - 1e-6 && h.u1 <= x1 + 1e-6) h.draw(f, d); };
  /** A tall flat column with grooves, a panelled foot and a scrolled top. */
  const pilaster = (f, c, y0, y1, { d = 0, w = 0.9, foot = 1.9, stone = TRIM, lit = true } = {}) => {
    const top = y1 - 0.7, base = y0 + foot;
    if (foot) { block(stone, f, c - w * 0.62, c + w * 0.62, y0, base - 0.2, d, d + 0.34); block(stone, f, c - w * 0.72, c + w * 0.72, base - 0.2, base, d, d + 0.44); block(DARK, f, c - w * 0.3, c + w * 0.3, y0 + 0.45, base - 0.55, d + 0.34, d + 0.38); }
    block(stone, f, c - w / 2, c + w / 2, base, top, d, d + 0.18); for (let i = 0; i < 5; i++) { const x = c + (i - 2) * w * 0.2; block(stone, f, x - w * 0.06, x + w * 0.06, base + 0.25, top - 0.1, d + 0.18, d + 0.24); }
    block(stone, f, c - w * 0.5, c + w * 0.5, top, y1 - 0.12, d, d + 0.28); block(stone, f, c - w * 0.66, c + w * 0.66, y1 - 0.12, y1, d, d + 0.42);
    for (const j of [-1, 1]) k.hoop(stone, f, [c + j * w * 0.46, top + 0.28], [[0.25, d], [0.25, d + 0.4], [0.02, d + 0.4]], 10);
    if (lit) string(f, c, c, y0 + 0.3, y1 - 0.3, d + 0.26);
  };
  const rail = (f, x0, x1, y, { d = -0.1, high = 1, ends = true, step = 0.36 } = {}) => {
    solid(TRIM, f, x0, x1, y, y + 0.16, d - 0.3, d); solid(TRIM, f, x0, x1, y + high - 0.18, y + high, d - 0.33, d + 0.03);
    const a = x0 + (ends ? 0.6 : 0.1), b = x1 - (ends ? 0.6 : 0.1), n = max(1, round((b - a) / step));
    for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; bar(TRIM, f.at(x, y + 0.16, d - 0.15), f.at(x, y + high - 0.18, d - 0.15), 0.15); }
    if (ends) for (const [p, q] of [[x0, x0 + 0.6], [x1 - 0.6, x1]]) solid(TRIM, f, p, q, y, y + high + 0.12, d - 0.45, d + 0.08);
  };
  /** A window in the steep roof, under a round-topped gable. */
  const dormer = (f, c, y, { w = 2.1, d = 0.05, back = -2.4, high = 3.9 } = {}) => {
    const a = w / 2, eave = y + high - 1.15, hole = window(c, w * 0.5, y + 0.25, y + 2, { deep: 0.25 });
    wall(TRIM, f, c - a * 0.62, c + a * 0.62, y, eave, d, [hole]);
    for (const j of [-1, 1]) { const x = c + j * a * 0.8; solid(TRIM, f, x - a * 0.2, x + a * 0.2, y, eave, back, d + 0.14); solid(TRIM, f, x - a * 0.27, x + a * 0.27, eave, eave + 0.2, back, d + 0.24); }
    const n = 8, top = Array.from({ length: n + 1 }, (_, i) => { const p = -cos((i / n) * PI); return [c + p * a * 1.02, eave + 0.2 + 0.95 * sqrt(max(0, 1 - p * p))]; });
    k.slab(TRIM, f, top.toReversed(), back, d + 0.08); for (let i = 0; i < n; i++) bar(TRIM, f.at(...top[i], d + 0.1), f.at(...top[i + 1], d + 0.1), 0.2, 0.2);
    k.hoop(TRIM, f, [c, y + 2.15], [[w * 0.27, d], [w * 0.27, d + 0.1], [w * 0.05, d + 0.02]], 14, 0, 0.5); solid(LEAD, f, c - a * 0.62, c + a * 0.62, y, eave + 0.1, back, d - 0.3);
    const x = f.at(c, 0, d - 0.1); k.turned(TRIM, x[0], -x[2], [[0.12, y + high], [0.2, y + high + 0.2], [0.02, y + high + 0.5]], 6);
  };
  /** The row of wide shop windows on the first floor, with the ledge over it. */
  const SHOP = 3.75, FIRST = 7.75;
  const shops = (f, x0, x1, list, { base = LOW, top = FIRST, ends = [1, 1], awnings = true, sill = SHOP, m = WALL, spring = top - 1.35, d = 0 } = {}) => {
    wall(m, f, x0, x1, sill, top - 0.3, d, list.map(([c, w]) => arch(c, w, sill + 0.35, spring, { rise: min(0.95, w * 0.3), deep: 0.4, posts: w > 3 ? 3 : w > 1.9 ? 2 : 1, fan: true, ring: 0.16, wall: m, transom: spring - min(0.95, w * 0.3) - 0.1 })));
    for (const [i, [c, w]] of list.entries()) for (const [on, x] of [[i === 0, c - w / 2 - 0.36], [true, c + w / 2 + 0.36]]) if (on && x > x0 && x < x1) { block(TRIM, f, x - 0.15, x + 0.15, sill + 0.3, spring - 0.25, d, d + 0.14); block(TRIM, f, x - 0.24, x + 0.24, spring - 0.25, spring + 0.2, d, d + 0.24); }
    for (const [c, w] of list) block(TRIM, f, c - 0.17, c + 0.17, spring - 0.1, spring + 0.32, d, d + 0.24);
    cornice(f, x0, x1, top, 0.5, { ends, d }); string(f, x0, x1, top - 0.05, top - 0.05, d + 0.54);
    // Dark granite and glass at the pavement, under a broad dark band.
    pane(GRANITE, f, x0, x1, base, 0.55, d); pane(GRANITE, f, x0, x1, 2.95, sill, d + 0.12); block(GRANITE, f, x0, x1, sill - 0.05, sill + 0.35, d, d + 0.3); s.quad(GRANITE, f.at(x0, 2.95, d - 0.35), f.at(x1, 2.95, d - 0.35), f.at(x1, 2.95, d + 0.12), f.at(x0, 2.95, d + 0.12));
    pane(GLASS, f, x0, x1, 0.55, 2.95, d - 0.3); s.quad(GRANITE, f.at(x0, 0.55, d), f.at(x1, 0.55, d), f.at(x1, 0.55, d - 0.3), f.at(x0, 0.55, d - 0.3));
    for (const [c, w] of list) {
      for (const x of [c - w / 2 - 0.35, c + w / 2 + 0.35]) if (x > x0 + 0.1 && x < x1 - 0.1) block(GRANITE, f, x - 0.35, x + 0.35, base, 2.95, d - 0.3, d + 0.1);
      if (!awnings) continue;
      // Rounded green blinds, seen from below too.
      const a = c - w / 2 - 0.1, b = c + w / 2 + 0.1, hi = 3.7, lo = 2.5, d0 = d + 0.32, out = 1.45, n = 5, line = Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * (PI / 2); return [d0 + out * sin(q), lo + (hi - lo) * cos(q)]; });
      line.push([d0 + out, lo - 0.22]);
      line.slice(1).forEach(([d2, y2], i) => {
        const [d1, y1] = line[i]; s.quad(AWNING, f.at(a, y2, d2), f.at(b, y2, d2), f.at(b, y1, d1), f.at(a, y1, d1)); s.quad(AWNING, f.at(b, y2, d2 - 0.02), f.at(a, y2, d2 - 0.02), f.at(a, y1 - 0.02, d1 - 0.01), f.at(b, y1 - 0.02, d1 - 0.01));
        if (i < n) for (const [x, flip] of [[a, 0], [b, 1]]) { const q = [f.at(x, lo, d0), f.at(x, y2, d2), f.at(x, y1, d1)]; s.tri(AWNING, ...(flip ? [q[0], q[2], q[1]] : q)); s.tri(AWNING, ...(flip ? q : [q[0], q[2], q[1]])); }
      });
    }
  };
  /** The band over the giant columns: a grooved strip and a deep ledge. */
  const frieze = (f, x0, x1, y0, y1, { ends = [1, 1], out = 0.6, d = 0 } = {}) => {
    pane(WALL, f, x0, x1, y0 - 0.02, y1, d - 0.02); block(TRIM, f, x0, x1, y0, y0 + 0.16, d, d + 0.12); k.row(TRIM, f, x0, x1, 0.27, 0.15, y0 + 0.26, y1 - out * 0.95, d, d + 0.06);
    cornice(f, x0, x1, y1, out, { ends, high: 0.5, d }); string(f, x0, x1, y1 - 0.06, y1 - 0.06, d + out + 0.04);
  };
  const FLOORS = [[8.55, 10.75], [11.6, 13.8], [14.95, 17.05]], THREE = { lights: [0.55, 1.35, 0.55] };
  /** Three floors of three-part windows, one over the other. */
  const bay = (c, w = 2.75, o = THREE) => FLOORS.map(([a, b]) => window(c, w, a, b, o));
  const dressed = (f, d, c, w = 2.75) => FLOORS.forEach(([a, b], i) => dress(f, d, c, w, a, b, { sill: i ? 0.5 : 0, hood: 0.3 }));
  /** Three narrow round-headed windows side by side. */
  const triple = (c, y0 = 19.15, y1 = 21, m = WALL) => [-0.95, 0, 0.95].map((o) => arch(c + o, 0.68, y0, y1, { ring: 0.12, deep: 0.28, n: 8, wall: m }));
  /** A bay window that swells out of the wall, two lights wide, over three floors. */
  const bow = (f, d, c, w = 3) => {
    const a = w / 2, b = w * 0.3, o = d + 0.65, ring = [[c - a, d], [c - b, o], [c + b, o], [c + a, d]];
    for (const [y0, y1] of FLOORS) {
      ring.slice(1).forEach(([x1, d1], i) => {
        const [x0, d0] = ring[i], l = hypot(x1 - x0, d1 - d0), g = { at: (x, y, e = 0) => { const p = x / l; return f.at(x0 + (x1 - x0) * p - ((d1 - d0) / l) * e, y, d0 + (d1 - d0) * p + ((x1 - x0) / l) * e); } };
        wall(TRIM, g, 0, l, y0 - 0.75, y1 + 0.35, 0, [i === 1 ? window(l / 2, l - 0.3, y0, y1, { lights: [1, 1], deep: 0.18 }) : window(l / 2, l - 0.4, y0, y1, { deep: 0.18 })]);
      });
      for (const [y, h, e] of [[y0 - 0.9, 0.18, 0.3], [y1 + 0.35, 0.16, 0.2]]) { const q = [[c - a - e, d], [c - b - e * 0.5, o + e], [c + b + e * 0.5, o + e], [c + a + e, d]]; q.slice(1).forEach(([x1, d1], i) => { const [x0, d0] = q[i]; s.quad(TRIM, f.at(x0, y, d0), f.at(x1, y, d1), f.at(x1, y + h, d1), f.at(x0, y + h, d0)); }); for (const [z, up] of [[y, 0], [y + h, 1]]) { const r = q.map(([x, e2]) => f.at(x, z, e2)); s.quad(TRIM, ...(up ? r : r.reverse())); } }
    }
    for (const [x, e] of [[c - b, o], [c + b, o]]) bar(TRIM, f.at(x, 7.9, e), f.at(x, 17.3, e), 0.3);
  };

  // ---------- Brompton Road ----------
  // The front bends by less than a degree at its middle, where the dome stands.
  const BEND = [62, 0.5], E = face([0, 0.5], BEND, 0), W = face(BEND, [131, 2.02], 62), HC = 18.75;
  shops(E, -1.35, 62, [[2.1, 3.7], [7.2, 4], [10.95, 1.7], [13.6, 1.7], [17.1, 3.6], [21.6, 4], [25.65, 2.1], [28.5, 2], [31.35, 2.1], [34.2, 2.1], [37.1, 2.1], [40.2, 2.4], [44.2, 3.8], [47.9, 1.9], [50.6, 1.7], [54.6, 4.6], [59.7, 4.2]], { ends: [0, 0] });
  shops(W, 62, 125.6, [[64.9, 4.6], [68.9, 1.7], [71.6, 1.9], [75.3, 3.8], [79.4, 2.4], [82.4, 2.1], [85.4, 2.2], [89, 3.8], [93.7, 4.2], [98.8, 4.6], [103.9, 4.6], [109, 4.2], [113.9, 4.1], [117.8, 1.8], [121.2, 3], [124.2, 1.6]], { ends: [0, 0] });

  /** The two outer wings: four bays set back over the shops, with swelling windows. */
  const wing = (f, x0, x1, list, d) => {
    wall(WALL, f, x0, x1, FIRST, HC - 0.7, d, []); s.quad(LEAD, f.at(x0, FIRST, 0), f.at(x1, FIRST, 0), f.at(x1, FIRST + 0.05, d), f.at(x0, FIRST + 0.05, d));
    for (const c of list) bow(f, d, c);
    frieze(f, x0, x1, 17.45, HC - 0.3, { ends: [0, 0], d, out: 0.45 });
    wall(WALL, f, x0, x1, HC - 0.7, 22.3, d, list.map((c) => window(c, 2.5, 18.85, 20.35, THREE)));
    for (const c of list) { dress(f, d, c, 2.5, 18.85, 20.35, { sill: 0, hood: 0 }); const y = 20.6; k.slab(TRIM, f, [[c - 1.6, y], [c + 1.6, y], [c, y + 0.6]], d, d + 0.18); for (const j of [-1, 1]) bar(TRIM, f.at(c + j * 1.7, y + 0.03, d + 0.16), f.at(c, y + 0.66, d + 0.16), 0.3, 0.13); block(TRIM, f, c - 1.6, c + 1.6, y - 0.12, y, d, d + 0.22); }
    cornice(f, x0, x1, 21.6, 0.35, { ends: [0, 0], d }); string(f, x0, x1, 21.55, 21.55, d + 0.4);
    const p = (x1 - x0) / 8; solid(TRIM, f, x0, x1, 22.3, 22.5, d - 0.4, d + 0.08);
    for (let i = 0; i <= 8; i++) { const x = min(x1 - 0.35, max(x0 + 0.35, x0 + i * p)); solid(TRIM, f, x - 0.35, x + 0.35, 22.3, 22.95, d - 0.45, d + 0.12); k.hoop(TRIM, f, [x, 22.95], [[0.36, d - 0.4], [0.36, d + 0.1], [0.02, d + 0.1]], 10, 0, 0.5); }
  };
  wing(E, 9.9, 29.9, [12.6, 17.5, 22.4, 27.3], -1.25); wing(W, 89.3, 111.4, [92.2, 97.3, 102.5, 107.8], -1.25);

  /** One corner pavilion's front, up to its rail. */
  const pavilion = (f, x0, x1, bays, columns, { narrow = [], blind = [], ends = [0, 0] } = {}) => {
    wall(WALL, f, x0, x1, FIRST, 17.45, 0, [...bays.flatMap((c) => bay(c)), ...narrow.flatMap((c) => [window(c, 0.95, ...FLOORS[0]), arch(c, 0.95, 11.6, 13.9, { ring: 0.16 }), window(c, 0.95, ...FLOORS[2])])]);
    for (const c of bays) dressed(f, 0, c); for (const c of narrow) dress(f, 0, c, 0.95, ...FLOORS[2], { sill: 0.3, hood: 0 });
    for (const c of columns) pilaster(f, c, FIRST, 17.45);
    frieze(f, x0, x1, 17.45, HC, { ends }); wall(WALL, f, x0, x1, HC, 22.2, 0, [...bays.flatMap((c) => triple(c)), ...narrow.map((c) => window(c, 0.95, 19.2, 20.9))]);
    for (const c of bays) { block(TRIM, f, c - 1.6, c + 1.6, 21.1, 21.25, 0, 0.14); block(TRIM, f, c - 1.5, c + 1.5, 18.98, 19.13, 0, 0.16); }
    cornice(f, x0, x1, 22.2, 0.45, { ends }); string(f, x0, x1, 22.15, 22.15, 0.5);
  };
  /** A steep copper roof on four sides, with a stone rail and turrets on top. */
  const mansard = (outer, inner, y0, y1, rails, turrets) => {
    s.skin(GREEN, [outer.map((p) => P(...p, y0)), inner.map((p) => P(...p, y1))], { cap: false }); k.lid(LEAD, inner.map(plan), y1 + 0.02);
    inner.forEach((p, i) => { const q = inner[(i + 1) % inner.length], f = face(p, q); solid(GREEN, f, -0.1, f.long + 0.1, y1 - 0.12, y1 + 0.12, -0.2, 0.14); if (rails.includes(i)) { solid(TRIM, f, 0, f.long, y1 + 0.1, y1 + 0.35, -0.5, 0); rail(f, 0, f.long, y1 + 0.35, { d: -0.06, high: 1.05 }); } });
    for (const [u, v] of turrets) { around(TRIM, [u, v], [[0.6, y1 - 0.4], [0.6, y1 + 0.5], [0.48, y1 + 0.55], [0.48, y1 + 2.1], [0.68, y1 + 2.2], [0.68, y1 + 2.4], [0.5, y1 + 2.5], [0.34, y1 + 2.85], [0.16, y1 + 2.95], [0.18, y1 + 3.15], [0.02, y1 + 3.7]], 4); }
  };
  // The Hans Crescent corner, cut off at an angle where the name hangs today.
  const N0 = [-3.75, 2.75], N1 = [-1.35, 0.5], N2 = [-4.75, 14.2], cut = face(N0, N1), side = face(N2, N0);
  pavilion(E, -1.35, 9.9, [1.9, 6.75], [-0.6, 4.35, 9.2]);
  pavilion(side, 0, side.long, [2.9, 8.2], [0.6, 5.55, 10.8]);
  shops(side, 0, side.long, [[2.7, 3.7], [6.35, 2.2], [9.6, 3.3]], { ends: [0, 0], awnings: false }); shops(cut, 0, cut.long, [[cut.long / 2, 2.5]], { ends: [0, 0], awnings: false });
  wall(WALL, cut, 0, cut.long, FIRST, 22.2, 0); frieze(cut, 0, cut.long, 17.45, HC, { ends: [0, 0] }); cornice(cut, 0, cut.long, 22.2, 0.45, { ends: [0, 0] });
  for (let i = 0; i < 22; i++) block(TRIM, cut, 0.12, cut.long - 0.12, 8.05 + i * 0.42, 8.05 + i * 0.42 + 0.3, 0, 0.07);
  for (const c of [1.9, 6.4]) dormer(E, c, 22.2); for (const c of [2.9, 8.2]) dormer(side, c, 22.2);
  for (const [f, a, b] of [[E, -1.3, 0.75], [E, 3.05, 5.25], [E, 7.55, 9.85], [side, 0.1, 1.75], [side, 4.05, 7.05], [side, 9.35, side.long], [cut, 0, cut.long]]) rail(f, a, b, 22.2);
  for (const [u, v] of [[-1.1, 0.85], [-3.4, 3], [9.5, 0.85], [-4.35, 13.8]]) urn(u, v, 23.4, 0.28);
  mansard([[-1.1, 1.1], [9.3, 1.1], [9.3, 13.6], [-4.1, 13.6], [-3.2, 3.1]], [[1.2, 3.9], [7.9, 3.9], [7.9, 12], [-1.6, 12], [-0.9, 5.7]], 22.25, 26.4, [0, 1, 2, 3, 4], [[1.2, 3.9], [-0.9, 5.7], [7.7, 4.1], [-1.4, 11.8], [7.7, 11.8]]);
  // The pavilion stands a little in front of the wing beside it.
  { const f = face([9.9, 0.5], [9.9, 3]); wall(WALL, f, 0, f.long, FIRST, 22.2, 0); }

  // The middle: nine bays, the central three under a pediment.
  const MID = [[34.6, E], [39.9, E], [45.2, E], [74.5, W], [79.8, W], [85.1, W]], ARC = [[54.2, E], [59.7, E], [65.2, W]], TOP = 24.5;
  for (const [f, x0, x1] of [[E, 29.9, 62], [W, 62, 89.3]]) {
    const mine = MID.filter((b) => b[1] === f).map((b) => b[0]), big = ARC.filter((b) => b[1] === f).map((b) => b[0]);
    wall(WALL, f, x0, x1, FIRST, 17.45, 0, [...mine.flatMap((c) => bay(c, 2.6, { lights: [1, 1] })), ...big.flatMap((c) => bay(c, 3.1))]);
    for (const c of mine) FLOORS.forEach(([a, b], i) => { dress(f, 0, c, 2.6, a, b, { sill: i ? 0.6 : 0, hood: 0.35 }); if (i) for (const j of [-1, 0, 1]) bar(TRIM, f.at(c + j * 1.2, a - 0.9, 0.05), f.at(c + j * 1.2, a - 0.25, 0.5), 0.2); });
    for (const c of big) dressed(f, 0, c, 3.1);
    frieze(f, x0, x1, 17.45, HC, { ends: [0, 0] });
    // On the top floor each bay is an arch: windows in the outer ones, an open gallery in the middle.
    wall(WALL, f, x0, x1, HC, TOP - 0.6, 0, [...mine.map((c) => arch(c, 3.3, 19, 23.1, { deep: 0.4, fill: WALL, ring: 0.35 })), ...big.map((c) => arch(c, 4.1, 19, 23.2, { deep: 2.6, fill: DARK, ring: 0.4 }))]);
    for (const c of mine) { for (const o of [-0.95, 0, 0.95]) { const w = o ? 0.72 : 0.9, y = o ? 21.2 : 21.8; pane(GLASS, f, c + o - w / 2, c + o + w / 2, 19.2, y - w / 2, -0.36); k.hoop(GLASS, f, [c + o, y - w / 2], [[w / 2, -0.36], [0.01, -0.36]], 10, 0, 0.5); block(BRONZE, f, c + o - w / 2, c + o + w / 2, 20.15, 20.25, -0.36, -0.3); } for (const o of [-0.5, 0.5]) block(TRIM, f, c + o - 0.1, c + o + 0.1, 19, 21.3, -0.4, -0.14); k.slab(TRIM, f, [[c - 1.1, 22], [c + 1.1, 22], [c, 22.75]], -0.4, -0.12); }
    for (const c of big) { for (const o of [-1.2, 0, 1.2]) { pane(GLASS, f, c + o - 0.45, c + o + 0.45, 19.3, 21.6, -2.55); } rail(f, c - 2, c + 2, 19, { d: 0.05, high: 0.95, ends: false }); }
    const cols = [...(f === E ? [30.6, 37.25, 42.55, 47.9, 50.4, 51.6, 56.95] : [62.45, 67.8, 69, 71.6, 77.15, 82.45, 88.55])];
    for (const c of cols) { pilaster(f, c, FIRST, 17.45, { w: 0.8 }); block(TRIM, f, c - 0.42, c + 0.42, HC, HC + 0.5, 0, 0.3); block(TRIM, f, c - 0.32, c + 0.32, HC + 0.5, 22.9, 0, 0.2); block(TRIM, f, c - 0.45, c + 0.45, 22.9, 23.6, 0, 0.36); string(f, c, c, HC + 0.6, 22.8, 0.24); }
    block(TRIM, f, x0, x1, 23.6, 23.9, 0, 0.14); cornice(f, x0, x1, TOP, 0.65, { ends: [f === E ? 1 : 0, f === W ? 1 : 0], high: 0.5 }); string(f, x0, x1, TOP - 0.06, TOP - 0.06, 0.7);
    const [a, b] = f === E ? [x0, 49.2] : [70.2, x1]; rail(f, a, b, TOP, { high: 0.95 }); for (const c of [...mine.map((m) => m - 2.65), ...mine.map((m) => m + 2.65)]) if (c > a && c < b) { solid(TRIM, f, c - 0.35, c + 0.35, TOP, TOP + 1.15, -0.6, 0); const q = f.at(c, 0, -0.3); k.turned(TRIM, q[0], -q[2], [[0.2, TOP + 1.15], [0.32, TOP + 1.5], [0.1, TOP + 1.9], [0.02, TOP + 2.1]], 6); }
  }
  for (const [p, q] of [[[29.9, 3], [29.9, 0.5]], [[89.3, 1.1], [89.3, 3.6]]]) { const f = face(p, q); wall(WALL, f, 0, f.long, FIRST, TOP, 0); frieze(f, 0, f.long, 17.45, HC, { ends: [0, 0], out: 0.4 }); cornice(f, 0, f.long, TOP, 0.6, { ends: [0, 0] }); }
  // The pediment, with a crowd of figures in low relief.
  {
    const c = 59.8, a = 8.7, y = TOP, apex = 29.3, f = face([0, 0.5], [131, 1.2], 0);
    k.slab(TRIM, f, [[c - a, y], [c + a, y], [c, apex - 0.4]], -1, -0.15);
    for (const j of [-1, 1]) { bar(TRIM, f.at(c + j * (a + 0.5), y + 0.1, -0.1), f.at(c, apex, -0.1), 1.5, 0.5); bar(TRIM, f.at(c + j * (a - 0.6), y + 0.05, 0), f.at(c, apex - 0.75, 0), 0.5, 0.28); string(f, c + j * a, c, y + 0.4, apex + 0.3, 0.66); }
    for (const [x, h, w] of [[0, 3.1, 0.62], [-1.5, 2.3, 0.6], [1.5, 2.3, 0.6], [-2.9, 1.75, 0.6], [2.9, 1.75, 0.6], [-4.2, 1.2, 0.62], [4.2, 1.2, 0.62], [-5.6, 0.75, 0.6], [5.6, 0.75, 0.6]]) { solid(TRIM, f, c + x - w / 2, c + x + w / 2, y, y + h * 0.72, -0.2, 0.12); const q = f.at(c + x, 0, -0.02); k.turned(TRIM, q[0], -q[2], [[0.05, y + h * 0.7], [0.24, y + h * 0.84], [0.2, y + h * 0.98], [0.02, y + h * 1.06]], 7); }
    // A lead roof runs back from it to the dome.
    s.quad(LEAD, f.at(c - a, y + 0.1, -0.9), f.at(c, apex, -0.9), f.at(c, apex, -5), f.at(c - a, y + 0.1, -5)); s.quad(LEAD, f.at(c, apex, -0.9), f.at(c + a, y + 0.1, -0.9), f.at(c + a, y + 0.1, -5), f.at(c, apex, -5));
    // Two stone turrets close its ends.
    for (const x of [50.1, 69.6]) { solid(WALL, f, x - 1, x + 1, y, 28, -3.1, -0.3); wall(TRIM, f, x - 0.85, x + 0.85, y + 0.3, 27.7, -0.2, [arch(x, 0.95, y + 0.8, 27.2, { deep: 0.4, fill: DARK, ring: 0.16 })]); solid(TRIM, f, x - 1.2, x + 1.2, 28, 28.4, -3.3, 0); k.slab(TRIM, f, [[x - 1.1, 28.4], [x + 1.1, 28.4], [x + 0.7, 29.2], [x, 29.5], [x - 0.7, 29.2]], -3, -0.2); const q = f.at(x, 0, -0.9); k.turned(TRIM, q[0], -q[2], [[0.35, 29.3], [0.2, 29.9], [0.3, 30.3], [0.12, 30.9], [0.02, 32]], 6); }
  }

  // ---------- The dome ----------
  {
    const c = [59.7, 8.6], drum = 5.75;
    around(WALL, c, [[drum + 0.35, 24], [drum + 0.35, 29.4]], 8, false); around(TRIM, c, [[drum + 0.35, 29.2], [drum + 0.75, 29.5], [drum + 0.75, 29.7], [drum + 0.1, 29.8]], 8, false);
    around(TRIM, c, [[drum + 0.1, 29.7], [drum + 0.1, 30.8], [drum + 0.45, 31.1], [drum + 0.45, 31.3], [drum, 31.4]], 8, false);
    facets(c, drum).forEach((f) => {
      const h = f.long / 2;
      wall(WALL, f, -h, h, 31.3, 34.2, 0, [window(0, 1.7, 31.75, 33.25, { lights: [1, 1], post: 0.16 })]);
      // Each side has a window under a curved gable, and a round window over it.
      for (const j of [-1, 1]) { solid(TRIM, f, j * 1.15 - 0.22, j * 1.15 + 0.22, 31.4, 33.7, -0.4, 0.35); } solid(TRIM, f, -1.5, 1.5, 33.7, 33.95, -0.8, 0.5);
      const n = 8, top = Array.from({ length: n + 1 }, (_, i) => { const p = -cos((i / n) * PI); return [p * 1.4, 33.95 + 1.05 * sqrt(max(0, 1 - p * p))]; }); k.slab(TRIM, f, top.toReversed(), -1.4, 0.3); for (let i = 0; i < n; i++) bar(TRIM, f.at(...top[i], 0.32), f.at(...top[i + 1], 0.32), 0.24, 0.2);
      k.hoop(DARK, f, [0, 33.95], [[0.85, 0.36], [0.05, 0.31]], 10, 0, 0.5);
      // Stone posts with small spires on the corners.
      const q = f.at(h, 0, 0.12); k.turned(TRIM, q[0], -q[2], [[0.5, 31.3], [0.5, 33.9], [0.68, 34.05], [0.68, 34.3], [0.4, 34.4], [0.25, 34.8], [0.3, 35.1], [0.1, 35.4], [0.02, 36.1]], 8);
      const r = 0.52, y = 37.55, o = -0.62; k.hoop(TRIM, f, [0, y], [[r + 0.36, o - 0.9], [r + 0.36, o + 0.16], [r, o + 0.16], [r, o - 0.05]], 16); k.hoop(GLASS, f, [0, y], [[r, o - 0.03], [0.01, o - 0.03]], 16); bar(BRONZE, f.at(0, y - r, o), f.at(0, y + r, o), 0.06); solid(TRIM, f, -0.42, 0.42, y + 0.72, y + 1, o - 1.5, o + 0.24);
    });
    around(TRIM, c, [[drum, 34.1], [drum + 0.4, 34.3], [drum + 0.4, 34.45], [drum - 0.05, 34.55]], 8, false);
    const shell = [[34.4, 5.72], [35.4, 5.6], [36.4, 5.28], [37.4, 4.72], [38.3, 3.98], [39.1, 3.18], [39.8, 2.4], [40.3, 1.85], [40.55, 1.62]], rows = 26;
    // The tiles lie in rows, each a little in front of the one above.
    for (let i = 0; i < rows; i++) { const y0 = 34.4 + (6.15 * i) / rows, y1 = 34.4 + (6.15 * (i + 1)) / rows; around(TILE, c, [[along(shell, y0), y0], [along(shell, y0) + 0.05, y0], [along(shell, y1) + 0.05, y1 - 0.02], [along(shell, y1), y1]], 8, i === rows - 1); }
    for (let i = 0; i < 8; i++) for (let j = 0; j + 1 < shell.length; j++) { const [p, q] = [j, j + 1].map((n) => P(...corners(c, shell[n][1] + 0.08)[i], shell[n][0])); bar(RIB, p, q, 0.42, 0.26); if (j > 0) bulbs(p.map((x, n) => (n === 1 ? x + 0.14 : x * 1)), q.map((x, n) => (n === 1 ? x + 0.14 : x)), (() => { const m = P(...c, 0), l = hypot(p[0] - m[0], p[2] - m[2]); return [(p[0] - m[0]) / l, 0.5, (p[2] - m[2]) / l]; })(), 0.6); }
    around(TRIM, c, [[1.7, 40.45], [1.7, 40.75], [1.5, 40.85], [1.5, 41.15], [1.42, 41.2]]);
    for (const [u, v] of corners(c, 1.18)) { bar(TRIM, P(u, v, 41.1), P(u, v, 43.3), 0.34); }
    facets(c, 1.2).forEach((f) => k.slab(TRIM, f, [[-0.5, 43.3], [-0.36, 42.75], [-0.2, 43], [0, 43.08], [0.2, 43], [0.36, 42.75], [0.5, 43.3]], -0.2, 0.04));
    around(TRIM, c, [[1.05, 43.25], [1.3, 43.3], [1.3, 43.55], [1.5, 43.75], [1.5, 43.9], [1.2, 43.95]], 8, false); around(TILE, c, [[1.25, 43.9], [1.22, 44.3], [1.05, 44.8], [0.72, 45.25], [0.3, 45.55]]); around(TRIM, c, [[0.26, 45.5], [0.14, 45.75], [0.24, 45.95], [0.1, 46.15], [0.02, 46.6]], 8);
    bulbs(P(c[0] - 1.5, c[1] - 1.5, 43.8), P(c[0] + 1.5, c[1] - 1.5, 43.8), outOf(E), 0.6);
  }

  // ---------- The Hans Road corner, with its tall lantern ----------
  const S0 = [125.6, 1.9], S1 = [131, 8.6], S2 = [130.1, 20.2], hans = face(S1, S2), C = [127.7, 5.4];
  pavilion(W, 111.4, 125.6, [114.3, 121.7], [112.1, 116.7, 118.9, 124.5], { narrow: [117.8] });
  { const f = face([111.4, 4.1], [111.4, 1.6]); wall(WALL, f, 0, f.long, FIRST, 22.2, 0); }
  pavilion(hans, 0, hans.long, [3, 8.9], [0.8, 5.2, 6.7, 11.05], {}); shops(hans, 0, hans.long, [[2.9, 3.9], [6.7, 2], [9.7, 2.8]], { ends: [0, 0], awnings: false });
  for (const c of [114.3, 121.7]) dormer(W, c, 22.2, { high: 4.1 }); for (const c of [3, 8.9]) dormer(hans, c, 22.2, { high: 4.1 });
  for (const [f, a, b] of [[W, 111.45, 113.15], [W, 115.45, 120.55], [W, 122.85, 124.4], [hans, 1.4, 1.85], [hans, 4.15, 7.75], [hans, 10.05, hans.long]]) rail(f, a, b, 22.2);
  mansard([[111.9, 2.4], [125.2, 2.6], [129.8, 8.5], [129.2, 19.6], [111.9, 13.5]], [[115.2, 4.6], [122.8, 4.6], [124.6, 7], [123.9, 12.1], [115.2, 12.1]], 22.25, 29.6, [0, 1, 2, 3, 4], [[115.4, 4.8], [115.4, 11.9], [123.7, 11.9]]);
  bar(POLE, P(119.5, 9, 29.6), P(119.5, 9, 41.5), 0.14); bar(POLE, P(2.4, 8, 26.4), P(2.4, 8, 38), 0.14);
  {
    const low = face(S0, S1), l = low.long; shops(low, 0, l, [[l / 2, 3.9]], { ends: [0, 0], awnings: false });
    // Over the shop the corner is round, with a pair of windows on each floor.
    const n = 6, mid = [(S0[0] + S1[0]) / 2, (S0[1] + S1[1]) / 2], ring = Array.from({ length: n + 1 }, (_, i) => { const p = -1 + (2 * i) / n, o = 1.15 * (1 - p * p), f = low.at(l / 2 + (p * l) / 2, 0, o); return f; });
    const facesOf = ring.slice(1).map((b, i) => { const a = ring[i], long = hypot(b[0] - a[0], b[2] - a[2]), t = [(b[0] - a[0]) / long, -(b[2] - a[2]) / long]; return { long, at: (x, y, d = 0) => [a[0] + t[0] * x + t[1] * d, y, a[2] - (t[1] * x - t[0] * d)] }; });
    facesOf.forEach((f, i) => {
      const L0 = f.long, open = i === 1 || i === 2 || i === 3 || i === 4; wall(WALL, f, 0, L0, FIRST, 17.45, 0, open ? FLOORS.map(([a, b]) => window(L0 / 2, L0 * 0.62, a, b)) : []);
      frieze(f, 0, L0, 17.45, HC, { ends: [0, 0], out: 0.5 }); wall(WALL, f, 0, L0, HC, 22.2, 0, open ? [window(L0 / 2, L0 * 0.62, 19.2, 21)] : []); cornice(f, 0, L0, 22.2, 0.45, { ends: [0, 0] });
      if (open) for (const [a] of FLOORS.slice(1)) block(TRIM, f, 0, L0, a - 0.22, a, 0, 0.5);
    });
    k.lid(LEAD, [...ring.map(([e, , z]) => [e, -z]), plan([126, 11])], 22.2);
    // The lantern tower: an eight-sided room, a tiled cap, an open stage and a small dome.
    around(WALL, C, [[2.75, 22], [2.75, 23.4], [2.62, 23.5]], 8, false);
    facets(C, 2.55).forEach((f) => { const h = f.long / 2; wall(WALL, f, -h, h, 23.4, 27.3, 0, [window(0, 1.15, 23.9, 25.7, { bars: 1 })]); k.hoop(TRIM, f, [0, 25.85], [[0.62, 0], [0.62, 0.14], [0.1, 0.03]], 12, 0, 0.5); block(TRIM, f, -0.75, 0.75, 23.68, 23.88, 0, 0.3); const q = f.at(h, 0, 0.02); k.turned(TRIM, q[0], -q[2], [[0.26, 23.4], [0.26, 26.4], [0.42, 26.7], [0.42, 27.3]], 6); cornice(f, -h, h, 27.65, 0.45, { ends: [0, 0], high: 0.4 }); const u = f.at(h, 0, 0.3); k.turned(TRIM, u[0], -u[2], [[0.34, 27.6], [0.34, 27.95], [0.16, 28.1], [0.32, 28.5], [0.26, 28.75], [0.02, 29.1]], 6); string(f, -h, h, 27.6, 27.6, 0.5); });
    for (let i = 0; i < 8; i++) { const prof = [[27.6, 2.75], [28.3, 2.5], [29, 2.15], [29.6, 1.75], [30, 1.6]], y0 = 27.6 + i * 0.3, y1 = y0 + 0.3; around(TILE, C, [[along(prof, y0), y0], [along(prof, y0) + 0.04, y0], [along(prof, y1) + 0.04, y1 - 0.02], [along(prof, y1), y1]], 8, i === 7); }
    around(TRIM, C, [[1.62, 29.95], [1.62, 30.25], [1.4, 30.3]]);
    for (const [u, v] of corners(C, 1.12)) { bar(TRIM, P(u, v, 30.2), P(u, v, 32.4), 0.4); } for (const [u, v] of corners(C, 1.42)) k.turned(TRIM, ...plan([u, v]), [[0.15, 30.25], [0.13, 32.2], [0.24, 32.4], [0.24, 32.55]], 6);
    around(TRIM, C, [[1, 32.35], [1.55, 32.45], [1.55, 32.7], [1.75, 32.9], [1.75, 33], [1.2, 33.05]], 8, false); for (const [u, v] of corners(C, 1.5)) urn(u, v, 33, 0.15);
    around(TILE, C, [[1.22, 33], [1.18, 33.4], [0.95, 33.95], [0.6, 34.35], [0.42, 34.5]]); around(TRIM, C, [[0.4, 34.45], [0.28, 34.7], [0.28, 35.2], [0.42, 35.35], [0.42, 35.5], [0.2, 35.65], [0.24, 35.9], [0.02, 36.4]]); bar(POLE, P(...C, 36.3), P(...C, 37.2), 0.04);
  }

  // ---------- Hans Road ----------
  /** A plainer front: a wall with rows of three-part windows over a row of shops. */
  const plain = (f, bays, { floors, w = 2.6, first = 9.1, top, ledge, attic, m = WALL, base = LOW, ends = [0, 0], lights = [1, 1, 1], arches = true, columns = false } = {}) => {
    const L0 = f.long, holes = [...bays.flatMap((c) => floors.map(([a, b]) => window(c, w, a, b, { lights, bars: 1, post: 0.14 }))), ...(attic ? bays.map((c) => window(c, w, ...attic, { lights, bars: 0, post: 0.14 })) : [])];
    if (arches) shops(f, 0, L0, bays.map((c) => [c, min(L0 - 0.8, (L0 / bays.length) * 0.82)]), { base, top: first, ends, awnings: false, spring: first - 1.1 });
    wall(m, f, 0, L0, first, top, 0, holes);
    for (const c of bays) floors.forEach(([a, b], i) => { dress(f, 0, c, w, a, b, { sill: 0.25, hood: 0.25 }); if (i) { k.slab(TRIM, f, [[c - 0.9, a - 1], [c + 0.9, a - 1], [c, a - 0.55]], 0, 0.14); } });
    if (ledge) { cornice(f, 0, L0, ledge, 0.4, { ends }); string(f, 0, L0, ledge - 0.05, ledge - 0.05, 0.45); }
    if (columns) for (let i = 0; i <= bays.length; i++) { const x = min(L0 - 0.35, max(0.35, (i * L0) / bays.length)); block(TRIM, f, x - 0.3, x + 0.3, first, ledge ? ledge - 0.5 : top - 0.4, 0, 0.16); }
    solid(TRIM, f, 0, L0, top, top + 0.25, -0.4, 0.12);
  };
  const evenly = (f, n) => Array.from({ length: n }, (_, i) => ((i + 0.5) * f.long) / n), R3 = [[9.3, 11.6], [12.9, 15.2], [16.4, 18.4]];
  // The former way in to the flats: a great arch between columns, a broken pediment, and two bays under a gable.
  {
    const f = face(S2, [127.2, 33]), L0 = f.long, c = L0 / 2;
    wall(WALL, f, 0, L0, LOW, 8.3, 0, [arch(c, 4.6, LOW, 6.8, { deep: 1.3, fill: BRONZE, ring: 0.55 })]);
    { const e = -1.25; k.hoop(GLASS, f, [c, 4.9], [[1.35, e], [0.01, e]], 16, 0, 0.5); pane(GLASS, f, c - 1.35, c + 1.35, 3.7, 4.9, e); for (const x of [-0.85, 0.85]) { pane(GLASS, f, c + x - 0.55, c + x + 0.55, 1.2, 2.7, e); } for (let i = 1; i < 6; i++) { const a = (i / 6) * PI; bar(BRONZE, f.at(c + 0.3 * cos(a), 4.9 + 0.3 * sin(a), e + 0.03), f.at(c + 1.35 * cos(a), 4.9 + 1.35 * sin(a), e + 0.03), 0.07); } }
    for (const x of [c - 4.6, c - 3.1, c + 3.1, c + 4.6]) { const q = f.at(x, 0, 0.45); block(TRIM, f, x - 0.55, x + 0.55, LOW, 1.5, 0, 1); k.turned(TRIM, q[0], -q[2], [[0.48, 1.5], [0.48, 1.7], [0.4, 1.8], [0.36, 6.6], [0.55, 7]], 12); block(TRIM, f, x - 0.55, x + 0.55, 7, 7.25, 0, 1); }
    block(TRIM, f, c - 5.3, c + 5.3, 7.25, 7.9, 0, 0.9); cornice(f, c - 5.3, c + 5.3, 8.5, 0.5, { d: 0.9 }); s.quad(LEAD, f.at(c - 5.3, 8.5, 0.9), f.at(c + 5.3, 8.5, 0.9), f.at(c + 5.3, 8.5, 0), f.at(c - 5.3, 8.5, 0)); pane(WALL, f, 0, L0, 7.8, 8.6, 0);
    for (const j of [-1, 1]) { k.slab(TRIM, f, j < 0 ? [[c - 5.3, 8.5], [c - 2.2, 8.5], [c - 2.2, 10]] : [[c + 2.2, 8.5], [c + 5.3, 8.5], [c + 2.2, 10]], 0, 0.7); bar(TRIM, f.at(c + j * 5.6, 8.6, 0.55), f.at(c + j * 2.1, 10.25, 0.55), 0.9, 0.3); }
    wall(WALL, f, 0, L0, 8.6, 22.2, 0, [...[-1.05, 0, 1.05].map((o) => arch(c + o, 0.8, 8.9, 10.7, { ring: 0.12 })), ...[-2.6, 2.6].flatMap((o) => [window(c + o, 2.4, 11.9, 14, THREE), window(c + o, 2.4, 15, 17, THREE)]), ...[-2.6, 2.6].flatMap((o) => triple(c + o))]);
    for (const o of [-2.6, 2.6]) for (const [a, b] of [[11.9, 14], [15, 17]]) dress(f, 0, c + o, 2.4, a, b);
    frieze(f, 0, L0, 17.45, HC, { ends: [0, 0] }); cornice(f, 0, L0, 22.2, 0.45, { ends: [0, 0] });
    k.slab(WALL, f, [[c - 3.6, 22.2], [c + 3.6, 22.2], [c + 3.6, 24.6], [c, 26.6], [c - 3.6, 24.6]], -1, 0); for (const j of [-1, 1]) bar(TRIM, f.at(c + j * 4, 24.5, -0.35), f.at(c, 26.75, -0.35), 1.2, 0.3); const v = window(c, 2.2, 22.8, 24.3, THREE); pane(GLASS, f, c - 1.1, c + 1.1, 22.8, 24.3, 0.03); for (const x of [-1.2, -0.45, 0.45, 1.2]) block(TRIM, f, c + x - 0.1, c + x + 0.1, 22.7, 24.4, 0, 0.14); block(TRIM, f, c - 1.3, c + 1.3, 24.4, 24.55, 0, 0.2);
  }
  // The range of 1910 to 1912 follows the road down to the tower. It is a floor lower, and swells out in broad bays.
  const ROAD = [[127.2, 33], [125.6, 45.6], [121.3, 58.6], [119, 71.5], [116.9, 84.5], [112.6, 99.8], [106.6, 113], [99.4, 124.6]], RT = [21.4, 21.4, 21, 21, 21, 21, 21];
  ROAD.slice(1).forEach((q, i) => {
    const f = face(ROAD[i], q), n = i === 6 ? 3 : i === 0 || i === 1 ? 3 : round(f.long / 5), mids = evenly(f, n), top = RT[i], fl = [[10, 12.6], [14.2, 16.8]];
    plain(f, mids, { floors: fl, top: top - 1, ledge: 18.6, first: 8.9, base: LOW - 0.7, columns: true, w: 2.9, lights: [1, 1.4, 1] });
    rail(f, 0, f.long, top - 0.75, { d: 0, high: 1 });
  });
  // The tower begun in 1911 and never finished. A water tank stands on it.
  {
    const A = [99.4, 124.6], B = [90.5, 131.6], t = [(B[0] - A[0]), (B[1] - A[1])], l = hypot(...t);
    const deep = 11, inw = [t[1] / l, -t[0] / l], sgn = inw[0] * (60 - A[0]) + inw[1] * (90 - A[1]) > 0 ? 1 : -1, D = B.map((x, i) => x + sgn * inw[i] * deep), G = A.map((x, i) => x + sgn * inw[i] * deep), H0 = 24.4, four = [A, B, D, G].map((p, i, all) => face(p, all[(i + 1) % 4])), f = four[0], c = l / 2;
    wall(FAIENCE, f, 0, l, LOW - 0.7, H0, 0, [
      window(c, 6.4, LOW, 6.6, { lights: [1, 1, 1], deep: 1.2, bars: 2, post: 0.3 }),
      ...[-2.6, 0, 2.6].flatMap((o) => [window(c + o, 1.7, 9.7, 10.9, { lights: [1, 1] }), arch(c + o, 1.7, 12, 14.6, { ring: 0.2, wall: FAIENCE, posts: 1 }), arch(c + o, 1.75, 17.2, 22.7, { ring: 0.3, deep: 0.9, wall: FAIENCE, transom: 19.8, posts: 1 })]),
    ]);
    for (const x of [c - 4.6, c - 3.75, c + 3.75, c + 4.6]) { const q = f.at(x, 0, 0.4); block(TRIM, f, x - 0.4, x + 0.4, LOW - 0.7, 0.9, 0, 0.85); k.turned(TRIM, q[0], -q[2], [[0.36, 0.9], [0.32, 1.2], [0.29, 6], [0.44, 6.5]], 10); } block(TRIM, f, 0.3, l - 0.3, 6.6, 7.6, 0, 0.85); cornice(f, 0.3, l - 0.3, 8.3, 0.55, { d: 0.85 }); s.quad(LEAD, f.at(0.3, 8.3, 0.85), f.at(l - 0.3, 8.3, 0.85), f.at(l - 0.3, 8.3, 0), f.at(0.3, 8.3, 0));
    rail(f, 1.6, l - 1.6, 8.35, { d: 0.6, high: 0.9 }); for (const x of [-3.9, -1.3, 1.3, 3.9]) { block(TRIM, f, c + x - 0.25, c + x + 0.25, 9.3, 15.2, 0, 0.25); block(TRIM, f, c + x - 0.35, c + x + 0.35, 14.2, 15.4, 0, 0.8); }
    block(TRIM, f, c - 4.6, c + 4.6, 15.4, 15.75, 0, 1); rail(f, c - 4.5, c + 4.5, 15.75, { d: 0.95, high: 0.95 });
    for (const x of [-1.3, 1.3]) { const q = f.at(c + x, 0, 0.1); k.turned(TRIM, q[0], -q[2], Array.from({ length: 13 }, (_, i) => [[0.36, 16 + i * 0.44], [0.36, 16.28 + i * 0.44], [0.28, 16.3 + i * 0.44], [0.28, 16.43 + i * 0.44]]).flat(), 8); }
    for (const j of [-1, 1]) { const x = c + j * 4.75; block(TRIM, f, x - 0.6, x + 0.6, 9.2, 13.2, 0, 0.5); k.slab(TRIM, f, [[x - 0.75, 13.2], [x + 0.75, 13.2], [x, 14]], 0, 0.6); }
    for (const e of [four[1], four[3]]) wall(FAIENCE, e, 0, deep, 8, H0, 0, [arch(deep / 2, 1.9, 18.6, 22.6, { ring: 0.3, wall: FAIENCE, posts: 1 })]); wall(FAIENCE, four[2], 0, l, 18, H0, 0);
    for (const e of four) { block(TRIM, e, 0, e.long, 23.5, 23.7, 0, 0.12); solid(FAIENCE, e, 0, e.long, H0 - 0.2, H0 + 0.2, -0.4, 0.05); }
    k.lid(LEAD, [A, B, D, G].map(plan), H0);
    const mid = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], small = [A, B, D, G].map((p) => p.map((x, i) => mid[i] + (x - mid[i]) * 0.88)); s.skin(TANK, [H0, 28].map((y) => small.map((p) => P(...p, y))));
    small.forEach((p, i) => { const e = face(p, small[(i + 1) % 4]); for (let j = 0; j <= 7; j++) { const x = (j * e.long) / 7; block(TANK, e, max(0, x - 0.08), min(e.long, x + 0.08), H0, 28, 0, 0.14); } block(TANK, e, 0, e.long, 26.1, 26.25, 0, 0.12); for (const y of [28.55, 29.05]) bar(PLANT, e.at(0, y, -0.1), e.at(e.long, y, -0.1), 0.05); for (let j = 0; j <= 5; j++) bar(PLANT, e.at((j * e.long) / 5, 28, -0.1), e.at((j * e.long) / 5, 29.05, -0.1), 0.05); });
    // From the tower to the Basil Street corner: four plain bays.
    const r = face(B, [73.5, 144.4]); plain(r, evenly(r, 4).map((x) => x - 0.2), { floors: R3, top: 22.6, ledge: 19.4, first: 9, attic: [20.1, 21.5], base: LOW - 0.7, w: 2.7 });
  }

  // ---------- The turret on the corner of Basil Street ----------
  const T = [71, 144.7];
  facets(T, 2.7).forEach((f) => {
    const h = f.long / 2;
    shops(f, -h, h, [[0, f.long - 0.6]], { base: LOW - 0.7, top: 9, ends: [0, 0], awnings: false, spring: 7.9 });
    wall(WALL, f, -h, h, 9, 23.6, 0, [arch(0, 1.15, 10, 12.6, { ring: 0.2 }), window(0, 1.1, 14, 16.2), window(0, 1.1, 17.3, 19), arch(0, 1.05, 20.6, 22.6, { ring: 0.18 })]);
    k.slab(TRIM, f, [[-0.9, 16.5], [0.9, 16.5], [0, 17]], 0, 0.25); cornice(f, -h, h, 19.8, 0.35, { ends: [0, 0] }); cornice(f, -h, h, 23.7, 0.35, { ends: [0, 0] });
    for (let i = 0; i < 13; i++) for (const j of [-1, 1]) block(TRIM, f, j < 0 ? -h : h - 0.22, j < 0 ? -h + 0.22 : h, 9.4 + i * 0.78, 9.8 + i * 0.78, 0, 0.06);
  });
  around(LEAD, T, [[2.8, 23.65], [0.1, 24.4]]);

  // ---------- Basil Street and the rounded corner into Hans Crescent, rebuilt from 1929 to 1939 ----------
  // Drawn simply: tall flat columns, brown bronze bays and a heavy ledge.
  const BACK = [[68.2, 147.3], [-1.2, 118.1], [-6.3, 116.2], [-9.8, 114], [-11.8, 111], [-12.1, 107.6], [-10.8, 90], [-10.6, 61.4]];
  BACK.slice(1).forEach((q, i) => {
    const f = face(BACK[i], q), L0 = f.long, n = [15, 1, 1, 1, 1, 3, 6][i], p = L0 / n, top = 20.6;
    pane(GRANITE, f, 0, L0, LOW - 0.7, 0.4, 0); pane(GRANITE, f, 0, L0, 3.2, 5.2, 0.1); pane(GLASS, f, 0, L0, 0.4, 3.2, -0.25); block(BROWN, f, 0, L0, 5.2, 5.6, 0, 0.35);
    for (let j = 0; j < n; j++) {
      const c = (j + 0.5) * p, w = p - 1.35;
      pane(BROWN, f, j * p + 0.6, (j + 1) * p - 0.6, 5.6, 18.7, -0.45);
      block(GRANITE, f, j * p, j * p + 0.6, LOW - 0.7, 3.2, -0.25, 0.1); block(GRANITE, f, (j + 1) * p - 0.6, (j + 1) * p, LOW - 0.7, 3.2, -0.25, 0.1);
      for (const [a, b] of [[5.8, 8.3], [9.4, 11.7], [12.8, 15], [16.1, 18.2]]) { pane(GLASS, f, c - w / 2, c + w / 2, a, b, -0.4); for (const x of [-0.5, -0.24, 0.24, 0.5]) block(BROWN, f, c + x * w - 0.07, c + x * w + 0.07, a, b, -0.45, -0.28); block(BROWN, f, c - w / 2, c + w / 2, a + (b - a) * 0.68, a + (b - a) * 0.68 + 0.07, -0.42, -0.34); }
      for (const x of j === n - 1 ? [j * p, (j + 1) * p] : [j * p]) { const a = max(0, x - 0.68), b = min(L0, x + 0.68); block(FAIENCE, f, a, b, 5.6, 17.8, -0.45, 0.2); block(BROWN, f, a - (a ? 0.06 : 0), b + (b < L0 ? 0.06 : 0), 17.2, 18.6, -0.45, 0.32); block(BROWN, f, a, b, 5.6, 6.8, 0.2, 0.28); }
    }
    pane(BROWN, f, 0, L0, 18.6, 20, 0.12); mould(BROWN, f, 0, L0, [[0.12, 19.6], [0.35, 19.8], [1.1, 20.05], [1.1, 20.35]]); s.quad(LEAD, f.at(0, 20.35, 1.1), f.at(L0, 20.35, 1.1), f.at(L0, 20.6, -0.2), f.at(0, 20.6, -0.2));
    for (let j = 0; j <= n; j++) for (const o of [-0.35, 0, 0.35]) { const x = j * p + o; if (x > 0.1 && x < L0 - 0.1) block(BROWN, f, x - 0.11, x + 0.11, 19.2, 19.95, 0.12, 0.7); }
    solid(FAIENCE, f, 0, L0, top, 22, -0.4, 0); if (i === 0 || i > 4) string(f, 0, L0, 20.4, 20.4, 1.14);
  });
  for (const f of [face([70, 144.9], BACK[0]), face([-10.6, 61.4], [-7.9, 61.6])]) { wall(FAIENCE, f, 0, f.long, LOW, 22, 0); }

  // ---------- The older range on Hans Crescent ----------
  {
    const f = face([-8.2, 61.5], [-7.4, 52.5]), g = face([-7.4, 52.5], [-4.75, 14.2]), c = f.long / 2;
    // Three bays between tall columns, under a broken pediment.
    shops(f, 0, f.long, evenly(f, 3).map((x) => [x, 2.4]), { ends: [0, 0], awnings: false }); const mids = evenly(f, 3);
    wall(WALL, f, 0, f.long, FIRST, 17.45, 0, mids.flatMap((x) => [arch(x, 1.3, 8.4, 10.9, { ring: 0.2 }), window(x, 1.3, ...FLOORS[1]), window(x, 1.3, ...FLOORS[2])])); for (const x of mids) for (const [a, b] of FLOORS.slice(1)) dress(f, 0, x, 1.3, a, b);
    for (const x of [0.5, 3, 6, f.long - 0.5]) pilaster(f, x, FIRST, 17.45, { w: 0.7 }); frieze(f, 0, f.long, 17.45, HC, { ends: [0, 0] }); wall(WALL, f, 0, f.long, HC, 20.2, 0);
    k.slab(TRIM, f, [[0.3, 20.2], [f.long - 0.3, 20.2], [c, 22.8]], -0.5, 0); for (const j of [-1, 1]) bar(TRIM, f.at(c + j * c, 20.2, -0.1), f.at(c + j * 1.3, 22.1, -0.1), 0.9, 0.3); solid(TRIM, f, c - 1.3, c + 1.3, 20.2, 23.2, -1.5, 0.15); pane(GLASS, f, c - 0.75, c - 0.1, 21, 22.6, 0.18); pane(GLASS, f, c + 0.1, c + 0.75, 21, 22.6, 0.18); k.slab(TRIM, f, [[c - 1.5, 23.2], [c + 1.5, 23.2], [c, 24.1]], -1.5, 0.25);
    // Then eight bays of swelling windows with round-topped windows in the roof.
    const eight = evenly(g, 8); shops(g, 0, g.long, eight.map((x) => [x, 3.8]), { ends: [0, 0], awnings: true });
    wall(WALL, g, 0, g.long, FIRST, 17.45, -0.35, []); s.quad(LEAD, g.at(0, FIRST, 0), g.at(g.long, FIRST, 0), g.at(g.long, FIRST, -0.35), g.at(0, FIRST, -0.35)); eight.forEach((x) => bow(g, -0.35, x)); for (let i = 1; i < 8; i++) if (i % 2 === 0) pilaster(g, (i * g.long) / 8, FIRST, 17.45, { w: 0.7, d: -0.35 });
    frieze(g, 0, g.long, 17.45, HC, { ends: [0, 0], d: -0.35 }); for (const x of eight) dormer(g, x, HC, { d: -0.6, high: 3.6 }); for (let i = 0; i < 8; i++) { const a = eight[i] + 1.1, b = i < 7 ? eight[i + 1] - 1.1 : g.long; if (b > a + 1.4) rail(g, a, b, HC, { d: -0.5 }); }
    s.quad(LEAD, g.at(0, HC, -0.8), g.at(g.long, HC, -0.8), g.at(g.long, 22.3, -2.4), g.at(0, 22.3, -2.4));
    const w = face([3, 14.2], [-4.75, 14.2]); wall(WALL, w, 0, w.long, HC - 0.6, 22.2, 0);
  }

  // ---------- Roofs ----------
  // One broad deck behind the parapets, with the higher roofs, plant rooms and glass standing on it, all from the scan.
  const deck = [[9.9, 1.6], [30, 1.4], [89, 2], [111.5, 2.8], [126, 5], [129.4, 20], [126.6, 33], [125, 45.4], [120.7, 58.4], [118.4, 71.4], [116.3, 84.2], [112.1, 99.4], [106.1, 112.5], [99.2, 124], [90.6, 131], [74, 143.4], [68.4, 146.2], [-1, 117.5], [-6, 115.6], [-9.4, 113.4], [-11.2, 110.8], [-11.5, 107.6], [-10.2, 90], [-10, 61.6], [-5.6, 52], [-2.6, 14.4], [3, 14.2], [9.9, 10]];
  k.lid(ROOF, deck.map(plan), 20.5);
  // Heights by block: the corners of each, its top, and the height it starts from.
  const roof = (m, list, y1, y0 = 20.4, edge = true) => { s.skin(m, [y0, y1].map((y) => list.map((p) => P(...p, y))), { cap: false }); k.lid(ROOF, list.map(plan), y1); if (edge) list.forEach((p, i) => { const f = face(p, list[(i + 1) % list.length]); solid(ROOF, f, 0, f.long, y1, y1 + 0.3, -0.25, 0.03); }); };
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  roof(WALL, [[9.9, 9.3], [30.2, 9.3], [30.2, 2.2], [89, 2.8], [89, 9.3], [125.4, 12.2], [124.5, 32], [98, 39.5], [88, 39.5], [56, 41], [10, 41], [2.8, 41], [3.4, 14.4], [9.9, 14.4]], 24.6, 20.4, false);
  roof(ROOF, rect(9.9, 30.8, 10, 40), 26); roof(ROOF, rect(89.2, 124, 12.6, 31), 26); roof(ROOF, [[31.2, 9.4], [53, 9.4], [53, 14.8], [66.4, 14.8], [66.4, 9.4], [88, 9.4], [88, 23], [68.2, 23], [68.2, 39.5], [56, 39.5], [56, 24.5], [32.5, 24.5]], 27);
  // Rows of roof lights between them.
  for (const [u0, u1, v0, v1] of [[33, 42, 27, 38], [44, 54, 27, 38], [70, 78, 26, 38], [80, 87, 26, 38]]) { const n = 3, w = (u1 - u0) / n; for (let i = 0; i < n; i++) { const a = u0 + i * w, b = a + w - 0.5, m = (a + b) / 2; s.quad(TANK, P(a, v1, 24.7), P(a, v0, 24.7), P(m, v0, 26), P(m, v1, 26)); s.quad(TANK, P(b, v0, 24.7), P(b, v1, 24.7), P(m, v1, 26), P(m, v0, 26)); s.tri(LEAD, P(a, v0, 24.7), P(b, v0, 24.7), P(m, v0, 26)); s.tri(LEAD, P(b, v1, 24.7), P(a, v1, 24.7), P(m, v1, 26)); } }
  roof(ROOF, rect(2.6, 33, 41, 58.5), 25.7); roof(ROOF, rect(11, 30, 42.5, 52), 27, 25.6); roof(ROOF, rect(33.4, 46.5, 41.2, 58), 27.2);
  roof(ROOF, rect(46.8, 56, 41.2, 58), 25.6); roof(ROOF, rect(57, 87.5, 42, 56), 20.9, 20.4, false); roof(ROOF, rect(50, 88, 56.6, 66), 26.6); roof(ROOF, rect(88.4, 99, 40, 60), 28); roof(ROOF, rect(99.2, 109.5, 41, 60), 23.6);
  roof(ROOF, [[4, 59], [48.8, 59], [48.8, 66], [4, 66]], 28.2); roof(FAIENCE, rect(-4.4, 2.2, 64.6, 74.5), 32); roof(PLANT, rect(3, 12.6, 66.3, 97.5), 30); roof(ROOF, rect(13, 50, 66.3, 97), 31.2); roof(PLANT, rect(47, 50.6, 60.5, 79), 30, 28);
  roof(PLANT, rect(50.8, 88, 66.3, 97), 26.6); roof(PLANT, rect(72, 88, 79, 92), 28.2, 26.5); roof(PLANT, rect(52, 66, 70, 78), 28, 26.5); roof(ROOF, [[88.2, 60.4], [107, 60.4], [106, 80], [103, 97], [88.2, 97]], 24.6); roof(PLANT, rect(93, 97.5, 78, 94), 28.6, 24.5);
  roof(ROOF, [[-6.8, 75], [2.8, 75], [2.8, 103], [-7.2, 103]], 23.4); roof(WALL, [[3, 98], [58, 98], [97, 98], [96.5, 113], [85, 123], [71, 134], [66, 140.5], [4, 113.5]], 26); roof(PLANT, [[28.5, 95.2], [40.5, 95.2], [52.5, 101.5], [59.5, 101.5], [59.5, 112], [46.5, 111], [31, 104]], 34.9, 26); roof(PLANT, [[61.5, 104.5], [78, 104.5], [73, 121], [62, 121]], 30.2, 26);
  for (let i = 0; i < 7; i++) { const u = 15.5 + i * 5; s.skin(PLANT, [31.4, 32.3].map((y) => rect(u, u + 3, 70, 76).map((p) => P(...p, y)))); } for (let i = 0; i < 5; i++) s.skin(PLANT, [26, 27.3].map((y) => rect(14 + i * 8, 18.5 + i * 8, 106, 110).map((p) => P(...p, y))));
  // Bare flagpoles: a row on the roof, and slanting ones over the shops.
  for (const u of [11.4, 15.2, 19.4, 24.5, 95.5, 100.6, 105.7]) bar(POLE, P(u + 0.2, 2.3, 22.3), P(u + 0.2, 2.3, 29), 0.09);
  for (const [f, x] of [[E, 5], [E, 15], [E, 25], [E, 32.5], [E, 42.5], [E, 48.8], [E, 57], [W, 62.5], [W, 70.3], [W, 77], [W, 87.2], [W, 95], [W, 105], [W, 116.7]]) { bar(POLE, f.at(x, 8.2, 0.2), f.at(x, 11.6, 4.6), 0.1); }
  k.turn(-GRID);
  return s;
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], glb(harrods()));
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "harrods-")), file = join(dir, "model.glb");
  writeFileSync(file, glb(harrods()));
  await addLandmark(process.argv[2], file, {
    building: "w25739565", id: "harrods", name: "Harrods", by: "jasoncartwright", at: AT, source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/harrods.mjs. Walls, roofs and the dome are placed by the Environment Agency's 1 m laser scan of 12 December 2020. Floors, windows and the shapes of the dome and the corner tower are read from open photos matched to the scan, so parts under about 0.5 m are estimated. The fronts on Basil Street and the south of Hans Crescent, from 1929 to 1939, are drawn simply. Signs, the coat of arms and flags are left out.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
