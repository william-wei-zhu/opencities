// Tainan's landmarks from the outside: original shapes drawn from OpenStreetMap outlines and openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/tainan.mjs OUT_FOLDER [name ...]
// Then place each on the map with `npm run landmark`. No signs or writing are copied, and deities and visitors are left out.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { glb, mix, rect, round, shape as plain } from "./tools.mjs";

const { PI, abs, cos, hypot, max, min, sign, sin } = Math, whole = Math.round;

const TILE = "roof #b5633c", ROLL = "roof #cd8250", OLD_TILE = "roof #9c5a43", OLD_ROLL = "roof #b27760", GREEN_TILE = "roof #54776a", GREEN_ROLL = "roof #83a08e";
const RIDGE = "plaster #aaa69a", PALE = "plaster #dcd7c8", BLUE = "paint #37548c", JADE = "paint #3f7d5e", GOLD = "paint #c79a3e", RED = "plaster #bd4a2e", DEEP = "paint #8c2f26", MAUVE = "paint #85606a", DARK = "paint #2a2023", LATTICE = "paint #6d2f2c", WHITE = "plaster #ddd3bd";
/** How high paving lies over the ground, in meters. Any closer, and bare ground shows through it. */
const PAVE = 0.28;
const STONE = "ashlar #a49c8c", GRAY = "stone #8d8a82", PAVED = "stone #a08478", BRICK = "brick #9e5139";

/** The shared tools, with a bar whose faces look outward. */
function shape() {
  const s = plain(), bar = s.bar;
  s.bar = (m, a, b, w, h = w) => bar(m, a, b, -w, h);
  return s;
}
/** Adds a shape that was drawn around its own middle to a bigger one, `degrees` turned and moved east and south. */
function put(s, part, east = 0, south = 0, degrees = 0, up = 0) {
  part.turn(degrees);
  for (const [m, p] of part.sets) for (let i = 0; i < p.length; i += 9) {
    const at = (k) => [p[i + k] + east, p[i + k + 1] + up, p[i + k + 2] + south];
    s.tri(m, at(0), at(3), at(6));
  }
}
/** A box from its edges: west, east, north, south. */
const block = (s, m, [w, e, n, d], y0, y1) => s.box(m, (w + e) / 2, (n + d) / 2, e - w, d - n, y0, y1);
/** A round bar along a path, with a radius for each point. */
function tube(s, m, path, radii, n = 5) {
  const d3 = (a, b) => a.map((v, i) => v - b[i]), unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  s.skin(m, path.map((p, i) => {
    const d = unit(d3(path[min(i + 1, path.length - 1)], path[max(i - 1, 0)])), a = unit(cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), r = Array.isArray(radii) ? radii[i] : radii;
    return Array.from({ length: n }, (_, j) => { const t = (j / n) * 2 * PI; return p.map((v, k) => v + a[k] * r * cos(t) + b[k] * r * sin(t)); });
  }), { base: true });
}
/** A round shape turned around an upright axis, from [radius, height] pairs. */
const turned = (s, m, x, z, list, n = 10) => s.skin(m, list.map(([r, y]) => round(r, y, n, x, z)));

/** The four ways a wall can look. Each gives a point from: meters to the right of someone who looks at the wall, up, and out from the middle. */
const WAYS = [(u, y, o) => [u, y, o], (u, y, o) => [o, y, -u], (u, y, o) => [-u, y, -o], (u, y, o) => [-o, y, u]];
const [SOUTH, EAST, NORTH, WEST] = [0, 1, 2, 3];

/** One slope of a southern Fujian roof: flat at the eaves, steep at the top, with rows of round tiles. It rises from half width `a0`, `o0` meters out, to half width `a1`, `o1` meters out. `lift` raises its corners. */
function slope(s, way, { a0, o0, y0, a1, o1, y1, lift = 0, sag = 0, tile = TILE, roll = ROLL, gap = 0.5, under = MAUVE, drop = 0.24, curve = 1.35, back = 0.9 }) {
  const P = typeof way === "function" ? way : WAYS[way], rows = 5, cols = max(4, whole(a0 / 0.9)), half = (t) => mix(a0, a1, t), rise = (u, t) => mix(y0, y1, t ** curve) + (abs(u) / a0) ** 2.4 * mix(lift, sag, t);
  const q = (k, t) => { const u = k * half(t); return P(u, rise(u, t), mix(o0, o1, t)); };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k0 = (i / cols) * 2 - 1, k1 = ((i + 1) / cols) * 2 - 1, t0 = j / rows, t1 = (j + 1) / rows; s.quad(tile, q(k0, t0), q(k1, t0), q(k1, t1), q(k0, t1)); }
  // The edge under the tiles, and the boards below them.
  for (let i = 0; i < cols; i++) {
    const [u0, u1] = [i, i + 1].map((v) => ((v / cols) * 2 - 1) * a0), e = (u, dy, o) => P(u, rise(u, 0) + dy, o0 + o);
    s.quad(under, e(u0, -drop, 0), e(u1, -drop, 0), e(u1, 0, 0), e(u0, 0, 0));
    s.quad(under, e(u0 * (1 - back / o0 * 0.5), -drop, -back), e(u1 * (1 - back / o0 * 0.5), -drop, -back), e(u1, -drop, 0), e(u0, -drop, 0));
  }
  const n = max(2, whole((2 * a0) / gap)), w = 0.085, h = 0.1;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (2 * a0 - 0.2) - a0 + 0.1, top = a1 >= a0 - 0.01 ? 1 : min(1, (a0 - abs(u)) / (a0 - a1)); if (top < 0.08) continue;
    const at = (t, v, dy) => P(u + v, rise(u, t) + dy, mix(o0 + 0.06, o1, t)), steps = top > 0.5 ? 3 : 2;
    for (let j = 0; j < steps; j++) { const t0 = (j / steps) * top, t1 = ((j + 1) / steps) * top; s.quad(roll, at(t0, -w, 0), at(t0, 0, h), at(t1, 0, h), at(t1, -w, 0)); s.quad(roll, at(t0, 0, h), at(t0, w, 0), at(t1, w, 0), at(t1, 0, h)); }
    s.tri(roll, at(0, -w, -0.06), at(0, w, -0.06), at(0, 0, h));
  }
  return { rise, half, P, q };
}
/** The ridge of a roof along x, sagging in the middle and ending in two thin tips like a swallow's tail. */
function ridge(s, x0, x1, y, z = 0, { tall = 0.55, up = 0.7, tip = 1.1, wide = 0.3, m = RIDGE, band = BLUE } = {}) {
  const c = (x0 + x1) / 2, h = (x1 - x0) / 2, n = 12, at = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [c + t * h, y + up * abs(t) ** 2.2]; });
  for (let i = 0; i < n; i++) {
    const [a, b] = [at[i], at[i + 1]], part = (mat, y0, y1, w) => s.bar(mat, [a[0], a[1] + (y0 + y1) / 2, z], [b[0], b[1] + (y0 + y1) / 2, z], w, y1 - y0 + 0.02);
    part(m, -0.15, tall * 0.3, wide * 1.2); part(band ?? m, tall * 0.3, tall * 0.78, wide * 0.7); part(m, tall * 0.78, tall, wide * 1.2);
  }
  for (const k of [-1, 1]) { const [x, h0] = k < 0 ? at[0] : at[n]; for (const v of [-1, 1]) tube(s, m, [[x - k * 0.2, h0 + tall * 0.7, z + v * wide * 0.3], [x + k * tip * 0.45, h0 + tall + tip * 0.3, z + v * wide * 0.45], [x + k * tip * 0.8, h0 + tall + tip * 0.75, z + v * wide * 0.6], [x + k * tip, h0 + tall + tip * 1.25, z + v * wide * 0.7]], [0.16, 0.12, 0.07, 0.015], 5); }
  return at;
}
/** A ridge that runs down a slope, from the points it passes. */
const spine = (s, points, w = 0.3, h = 0.3, m = RIDGE) => { for (let i = 1; i < points.length; i++) s.bar(m, points[i - 1], points[i], w, h); };

/** A flat upright shape in the plane of a wall, from [right, up] points, `out` meters from the middle. */
function panel(s, m, way, out, points) {
  const flat = points.map(([u, y]) => new Vector2(u, y));
  for (const t of ShapeUtils.triangulateShape(flat, [])) { let [p, q, r] = t.map((i) => points[i]); if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0) [q, r] = [r, q]; s.tri(m, ...[p, q, r].map(([u, y]) => WAYS[way](u, y, out))); }
}
const square = (u, w, y0, y1) => [[u - w / 2, y0], [u + w / 2, y0], [u + w / 2, y1], [u - w / 2, y1]];
const arch = (u, w, y0, y1, n = 10) => { const r = w / 2; return [[u - r, y0], [u + r, y0], ...Array.from({ length: n + 1 }, (_, i) => [u + r * cos((i / n) * PI), y1 - r + r * sin((i / n) * PI)])]; };

/** A roof with two slopes and a wall at each end that follows it. The ridge runs along x. Returns the shape, drawn around its own middle. */
function gabled(long, deep, eave, top, { tile = TILE, roll = ROLL, wall = RED, foot = 0, over = 1, side = 0.35, sag = 0.35, tip = 1, tall = 0.5, cap = RIDGE, under = MAUVE, ends = [-1, 1], band = BLUE, up = 0.55 } = {}) {
  const s = shape(), o0 = deep / 2 + over, a = long / 2 + side, y0 = eave, both = [SOUTH, NORTH].map((way) => slope(s, way, { a0: a, o0, y0, a1: a, o1: 0.05, y1: top, lift: sag, sag, tile, roll, under, back: over }));
  ridge(s, -a - 0.1, a + 0.1, top - 0.05, 0, { tip, tall, up: up, m: cap, band });
  for (const { q } of both) for (const k of [-1, 1]) spine(s, [0.02, 0.35, 0.7, 1].map((t) => { const [x, y, z] = q(k * 0.985, t); return [x, y + 0.12, z]; }), 0.42, 0.26, cap);
  if (wall) for (const k of ends) {
    const way = k > 0 ? EAST : WEST, line = [];
    for (let i = 0; i <= 12; i++) { const v = ((i / 12) * 2 - 1) * (deep / 2), t = 1 - abs(v) / o0; line.push([v, both[0].rise(long / 2, t) - 0.03]); }
    panel(s, wall, way, long / 2, [[-deep / 2, foot], [deep / 2, foot], ...line.reverse()]);
    // The edge of the roof over the wall, seen from below and from the side.
    for (const { q, P, rise } of both) for (let j = 0; j < 4; j++) { const e = (t, dy) => { const p = q(k, t); return [p[0], p[1] + dy, p[2]]; }, [t0, t1] = [j / 4, (j + 1) / 4], c = [e(t0, -0.2), e(t0, 0), e(t1, 0), e(t1, -0.2)]; if ((k > 0) === (P === WAYS[SOUTH])) c.reverse(); s.quad(cap, ...c); }
  }
  return s;
}
/** Roofs on all four sides of a rectangle, with raised corners. `inner` is the half width and half depth they rise to. */
function skirt(s, [a, b], [ia, ib], y0, y1, { lift = 0.5, tile = TILE, roll = ROLL, under = MAUVE, cap = RIDGE, back = 1, curve = 1.25, tips = true } = {}) {
  const sides = [[SOUTH, a, b, ia, ib], [NORTH, a, b, ia, ib], [EAST, b, a, ib, ia], [WEST, b, a, ib, ia]].map(([way, a0, o0, a1, o1]) => slope(s, way, { a0, o0, y0, a1, o1, y1, lift, tile, roll, under, back, curve }));
  for (const { q } of sides) { const line = [0, 0.33, 0.66, 1].map((t) => { const [x, y, z] = q(1, t); return [x, y + 0.14, z]; }); spine(s, line, 0.3, 0.28, cap); if (tips) { const [x, y, z] = line[0], f = 0.26; tube(s, cap, [[x, y, z], [x + sign(x) * f, y + 0.16, z + sign(z) * f], [x + sign(x) * f * 1.9, y + 0.5, z + sign(z) * f * 1.9]], [0.14, 0.09, 0.02], 5); } }
}
/** A hipped roof with gables at its two ends. The ridge runs along x. */
function hipped(a, b, eave, top, { cut = 0.42, tile = TILE, roll = ROLL, under = MAUVE, cap = RIDGE, lift = 0.55, tip = 1.3, tall = 0.6, up = 0.7, back = 1, face = WHITE, trim = BLUE, band = BLUE, bend = 1.2 } = {}) {
  const s = shape(), ia = a - b * cut * 0.95, ib = b * (1 - cut), hy = mix(eave, top, cut * 0.8);
  skirt(s, [a, b], [ia, ib], eave, hy, { lift, tile, roll, under, cap, back, curve: 1.15 });
  const g = ia + 0.25, both = [SOUTH, NORTH].map((way) => slope(s, way, { a0: g, o0: ib, y0: hy, a1: g, o1: 0.05, y1: top, sag: 0.25, tile, roll, under, curve: bend, drop: 0.05, back: 0.1 }));
  for (const { q } of both) for (const k of [-1, 1]) spine(s, [0, 0.35, 0.7, 1].map((t) => { const [x, y, z] = q(k * 0.98, t); return [x, y + 0.14, z]; }), 0.36, 0.3, cap);
  for (const k of [-1, 1]) {
    const way = k > 0 ? EAST : WEST, line = Array.from({ length: 9 }, (_, i) => { const v = ((i / 8) * 2 - 1) * ib; return [v, both[0].rise(ia, 1 - abs(v) / ib) - 0.02]; });
    panel(s, face, way, ia - 0.05, [[-ib, hy - 0.1], [ib, hy - 0.1], ...[...line].reverse()]);
    for (let i = 0; i < 8; i++) { const [p, r] = [line[i], line[i + 1]].map(([v, y]) => WAYS[way](v, y - 0.18, ia + 0.02)); s.bar(trim, p, r, 0.12, 0.26); }
  }
  ridge(s, -g - 0.1, g + 0.1, top - 0.05, 0, { tip, tall, up, m: cap, band });
  return s;
}
/** A dragon on a ridge, as simple bent bars. It runs toward the middle. */
function dragon(s, x, y, dir, size = 1, m = JADE) {
  const n = 9, path = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x + dir * t * 2.1 * size, y + (0.35 + 0.28 * sin(t * 2.6 * PI) + 0.75 * max(0, 0.35 - t) * 2) * size, 0.1 * sin(t * 7) * size]; });
  tube(s, m, path, path.map((_, i) => (0.05 + 0.1 * sin(((i + 1) / (n + 2)) * PI)) * size), 5);
  const [hx, hy] = path[n]; s.box(GOLD, hx + dir * 0.12 * size, 0, 0.36 * size, 0.24 * size, hy - 0.05, hy + 0.24 * size);
  for (const t of [3, 6]) s.box(m, path[t][0], 0, 0.1 * size, 0.3 * size, y - 0.05, path[t][1]);
}
/** The small tower of rings in the middle of a ridge. */
const pagoda = (s, y, tall = 1.3) => { for (let i = 0; i < 6; i++) { const h = (tall * i) / 6, r = 0.24 - i * 0.032; turned(s, GRAY, 0, 0, [[r * 0.6, y + h], [r, y + h + tall / 14], [r * 0.6, y + h + tall / 6]], 8); } };

/** Round columns with a stone foot. */
const column = (s, m, x, z, y0, y1, r = 0.2) => { turned(s, GRAY, x, z, [[r * 1.7, y0], [r * 1.8, y0 + 0.18], [r * 1.2, y0 + 0.34]], 10); turned(s, m, x, z, [[r, y0 + 0.3], [r * 0.95, y1]], 10); };
/** Doors and windows with bars, in a wall: each is [right, width, bottom, top, kind]. */
function openings(s, way, out, list) {
  for (const [u, w, y0, y1, kind = "door", frame = MAUVE] of list) {
    const P = WAYS[way], bar = (m, a, b, t, h = t) => s.bar(m, P(...a, out + 0.05), P(...b, out + 0.05), t, h);
    if (kind === "hole") { panel(s, DARK, way, out + 0.02, square(u, w, y0, y1)); continue; }
    panel(s, kind === "door" ? LATTICE : DARK, way, out + 0.02, square(u, w, y0, y1));
    for (const [a, b] of [[[u - w / 2, y0], [u - w / 2, y1]], [[u + w / 2, y0], [u + w / 2, y1]], [[u - w / 2, y1], [u + w / 2, y1]], [[u - w / 2, y0], [u + w / 2, y0]]]) bar(frame, a, b, 0.14);
    if (kind === "door") { const n = max(2, whole(w / 0.75)); for (let i = 1; i < n; i++) { const x = u - w / 2 + (w * i) / n; bar(frame, [x, y0], [x, y1], 0.09); } bar(frame, [u - w / 2, mix(y0, y1, 0.42)], [u + w / 2, mix(y0, y1, 0.42)], 0.12); panel(s, frame, way, out + 0.03, square(u, w, y0, mix(y0, y1, 0.4))); }
    if (kind === "grid") { const n = max(3, whole(w / 0.45)); for (let i = 1; i < n; i++) { const x = u - w / 2 + (w * i) / n; bar(frame, [x, y0], [x, y1], i % 3 ? 0.04 : 0.1); } for (let i = 1; i < 4; i++) { const y = mix(y0, y1, i / 4); bar(frame, [u - w / 2, y], [u + w / 2, y], i === 2 ? 0.08 : 0.04); } }
    if (kind === "bars") { const n = max(3, whole(w / 0.2)); for (let i = 1; i < n; i++) { const x = u - w / 2 + (w * i) / n; bar(PALE, [x, y0], [x, y1], 0.07); } }
  }
}
/** A side of a building with several equal sides, as a wall direction for `slope`. */
const facing = (a) => (u, y, o) => [u * cos(a) + o * sin(a), y, o * cos(a) - u * sin(a)];
/** A roof around a round or many-sided tower: `n` sides that rise from `r0` meters out to `r1`. */
function crown(s, n, r0, y0, r1, y1, { lift = 0.2, turn = 0, gap = 0.5, tile = TILE, roll = ROLL } = {}) {
  for (let i = 0; i < n; i++) { const { q } = slope(s, facing(turn + (i / n) * 2 * PI), { a0: r0 * Math.tan(PI / n), o0: r0, y0, a1: r1 * Math.tan(PI / n), o1: r1, y1, lift, gap, tile, roll, back: 0.7, drop: 0.18, curve: 1.1 }); spine(s, [0, 0.5, 1].map((t) => { const [x, y, z] = q(1, t); return [x, y + 0.1, z]; }), 0.2, 0.2); }
}
/** Walls along a closed line of [east, south] points, seen from outside. */
function walls(s, m, line, y0, y1) {
  const area = line.reduce((t, [x, z], i) => { const [u, v] = line[(i + 1) % line.length]; return t + x * v - u * z; }, 0), p = area > 0 ? [...line].reverse() : line;
  p.forEach(([x, z], i) => { const [u, v] = p[(i + 1) % p.length]; s.quad(m, [x, y0, z], [u, y0, v], [u, y1, v], [x, y1, z]); });
}
/** A flat floor inside a closed line, seen from above. */
function floor(s, m, line, y) {
  for (const t of ShapeUtils.triangulateShape(line.map(([x, z]) => new Vector2(x, z)), [])) { let [a, b, c] = t.map((i) => line[i]); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) [b, c] = [c, b]; s.tri(m, ...[a, b, c].map(([x, z]) => [x, y, z])); }
}
/** Steps that go down toward the south from z = `z0`, `long` meters far, with a low wall on both sides. */
function steps(s, m, x, z0, wide, long, y0, y1, { side = 0.4, n = Math.ceil((y1 - y0) / 0.17), wall = m, over = 0.25 } = {}) {
  for (let i = 0; i < n; i++) s.box(m, x, z0 + ((i + 1) * long) / n / 2, wide, ((i + 1) * long) / n, y1 - ((i + 1) * (y1 - y0)) / n - (i === n - 1 ? 0.3 : 0), y1 - (i * (y1 - y0)) / n);
  if (side) for (const k of [-1, 1]) { const a = x + k * (wide / 2 + 0.01), b = a + k * side, [l, r] = k > 0 ? [a, b] : [b, a], z1 = z0 + long + 0.25, h0 = y0 + over + 0.1, h1 = y1 + over;
    s.quad(wall, [l, h0, z1], [r, h0, z1], [r, h1, z0], [l, h1, z0]); s.quad(wall, [l, y0 - 0.3, z1], [r, y0 - 0.3, z1], [r, h0, z1], [l, h0, z1]);
    s.quad(wall, [r, y0 - 0.3, z1], [r, y0 - 0.3, z0], [r, h1, z0], [r, h0, z1]); s.quad(wall, [l, y0 - 0.3, z0], [l, y0 - 0.3, z1], [l, h0, z1], [l, h1, z0]); }
}
/** A low wall with openwork panels between posts, along a line of [east, south] points. */
function parapet(s, line, y, { tall = 1, every = 2.4, post = BRICK, cap = STONE, panel: fill = "brick #8f4234", closed = false } = {}) {
  const n = closed ? line.length : line.length - 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [line[i], line[(i + 1) % line.length]], l = hypot(b[0] - a[0], b[1] - a[1]), k = max(1, whole(l / every)), at = (t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    for (let j = 0; j < k; j++) {
      const [p, q] = [at(j / k), at((j + 1) / k)], up = (r, h) => [r[0], y + h, r[1]], m = at((j + 0.5) / k), f = (t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      s.box(post, p[0], p[1], 0.42, 0.42, y, y + tall + 0.12);
      s.bar(post, up(p, 0.1), up(q, 0.1), 0.3, 0.2); s.bar(cap, up(p, tall - 0.07), up(q, tall - 0.07), 0.34, 0.14);
      // Crossed bricks, open between.
      const d = min(4, whole(l / k / 0.55)); for (let c = 0; c < d; c++) { const [u, v] = [f(0.08 + (0.84 * c) / d), f(0.08 + (0.84 * (c + 1)) / d)]; s.bar(fill, up(u, 0.2), up(v, tall - 0.14), 0.12, 0.12); s.bar(fill, up(v, 0.2), up(u, tall - 0.14), 0.12, 0.12); }
      void m;
    }
    if (!closed && i === n - 1) s.box(post, b[0], b[1], 0.42, 0.42, y, y + tall + 0.12);
  }
}
/** A round mass of leaves. */
function leaves(s, m, x, y, z, rx, ry, rz = rx, n = 9) { s.skin(m, [-0.85, -0.45, 0, 0.45, 0.8, 0.97].map((h, j) => round(sqrt1(h), y + h * ry, n, 0, 0).map(([a, b, c], i) => { const w = 1 + 0.09 * sin(i * 2.4 + j * 1.7 + x); return [x + a * rx * w, b, z + c * rz * w]; })), { base: true }); }
const sqrt1 = (h) => Math.sqrt(max(0, 1 - h * h));
/** The same number for the same place, between 0 and 1. */
const some = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** A long low hall with a veranda toward the south. */
function wing(long, deep, eave, top, { veranda = 2, doors = [0], end = [-1, 1] } = {}) {
  const s = gabled(long, deep, eave, top, { over: 0.35, side: 0.1, tip: 0.5, tall: 0.4, up: 0.25, sag: 0.12, ends: end, band: null }), d = deep / 2, wall = d - veranda, n = whole(long / 3.4);
  block(s, STONE, [-long / 2, long / 2, -d, d], -0.8, 0.28);
  block(s, RED, [-long / 2, long / 2, -d, -d + 0.4], 0.28, eave + 0.15);
  block(s, RED, [-long / 2, long / 2, wall - 0.3, wall], 0.28, 1.25); block(s, MAUVE, [-long / 2, long / 2, wall - 0.32, wall - 0.02], 1.25, eave + 0.6);
  for (let i = 0; i < n; i++) { const w = long / n, u = -long / 2 + w * (i + 0.5); openings(s, SOUTH, wall, [doors.includes(i - Math.floor(n / 2)) ? [u, w * 0.75, 0.3, eave - 0.4, "door"] : [u, w * 0.86, 1.3, eave - 0.45, "grid"]]); }
  for (let i = 0; i <= n; i++) { const u = -long / 2 + 0.3 + ((long - 0.6) * i) / n; column(s, MAUVE, u, d - 0.35, 0.28, eave + 0.1, 0.13); s.bar(MAUVE, [u, eave - 0.25, d - 0.35], [u, eave - 0.05, wall], 0.14, 0.22); }
  s.bar(MAUVE, [-long / 2, eave - 0.1, d - 0.35], [long / 2, eave - 0.1, d - 0.35], 0.16, 0.24);
  return s;
}

/** A whole shape, turned by `degrees`. */
const turn = (part, degrees) => { const s = shape(); put(s, part, 0, 0, degrees); return s; };

const LANDMARKS = {
  // The Confucius Temple's inner court: the Dacheng Hall on its walled terrace, the gate in front, the long halls on both sides and the shrine behind. Around 22.99035, 120.20409.
  confucius() {
    const s = shape();
    // The court's brick floor.
    block(s, PAVED, [-20, 19.7, -44.3, 16.9], -0.8, 0.03);
    put(s, wing(40.5, 8.3, 3, 4.9, { doors: [-3, 0, 3] }), -15.85, -12.75, 90); put(s, wing(40.5, 7.8, 3, 4.9, { doors: [-3, 0, 3] }), 15.8, -12.75, -90);
    // The shrine at the back. Its middle is a little higher.
    put(s, wing(12.6, 9.6, 3.1, 5.1, { doors: [0], end: [-1] }), -13.4, -38.6); put(s, wing(12.6, 9.6, 3.1, 5.1, { doors: [0], end: [1] }), 13.3, -38.6);
    { const h = gabled(14.2, 10.2, 3.9, 6.6, { over: 0.7, side: 0.3, tip: 1 }); block(h, STONE, [-7.1, 7.1, -5.1, 5.1], -0.8, 0.45); block(h, RED, [-7.1, 7.1, -5.1, -4.7], 0.45, 4.1); block(h, MAUVE, [-7, 7, 2.7, 3], 0.45, 4.6); openings(h, SOUTH, 3, [[0, 3.6, 0.5, 3.4], [-4.4, 3.6, 0.5, 3.4], [4.4, 3.6, 0.5, 3.4]]); for (const x of [-6.6, -2.2, 2.2, 6.6]) column(h, MAUVE, x, 4.6, 0.45, 4.1, 0.17); s.box(STONE, -0.05, -32.6, 5, 1.2, -0.3, 0.22); put(s, h, -0.05, -38.6); }
    // The Dacheng Gate, with studded doors. The middle door stands open.
    { const h = gabled(14.4, 8.4, 3.7, 6.4, { over: 0.9, side: 0.35, tip: 1.2 }); block(h, STONE, [-7.2, 7.2, -4.2, 4.2], -0.8, 0.16);
      for (const [a, b] of [[-7.1, -5.6], [-3.6, -1.3], [1.3, 3.6], [5.6, 7.1]]) block(h, RED, [a, b, -0.2, 0.2], 0.16, 4.8); block(h, MAUVE, [-7.1, 7.1, -0.19, 0.19], 3, 5);
      for (const x of [-4.6, 4.6]) { block(h, DEEP, [x - 1, x + 1, -0.1, 0.1], 0.16, 3); for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) for (const k of [-1, 1]) h.box(GOLD, x - 0.8 + i * 0.4, k * 0.12, 0.09, 0.06, 0.5 + j * 0.36, 0.59 + j * 0.36); }
      for (const k of [-1, 1]) block(h, DEEP, [k * 1.24 - 0.05, k * 1.24 + 0.05, -1.3, -0.1], 0.16, 3);
      for (const x of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-3.6, 3.6]) column(h, MAUVE, x, z, 0.16, 4, 0.17);
      put(s, h, 0.05, 11.95); }
    for (const k of [-1, 1]) { const h = gabled(12.6, 8.2, 3, 4.9, { over: 0.35, side: 0.1, tip: 0.5, tall: 0.4, up: 0.25, sag: 0.12, ends: [k], band: null }); block(h, RED, [-6.3, 6.3, -4.1, 4.1], -0.8, 3.1); openings(h, SOUTH, 4.1, [[-2.8, 1, 1.1, 2.2, "bars", PALE], [2.8, 1, 1.1, 2.2, "bars", PALE]]); openings(h, NORTH, 4.1, [[0, 1.8, 0.2, 2.5]]); put(s, h, k * 13.6 - 0.1, 11.95); }
    // The terrace, with openwork in its walls, and the raised platform in front.
    block(s, RED, [-7, 7, -30.7, -14.1], -0.8, 0.92); block(s, RED, [-4, 4.2, -14.1, -7.6], -0.8, 0.9); floor(s, PAVED, [[-6.8, -30.5], [6.8, -30.5], [6.8, -14.1], [4, -14.1], [4, -7.8], [-3.8, -7.8], [-3.8, -14.1], [-6.8, -14.1]], 0.94);
    const rail = (a, b, way) => { const l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, whole(l / 2.2)); s.bar(RED, [a[0], 1.17, a[1]], [b[0], 1.17, b[1]], 0.34, 0.56); s.bar(STONE, [a[0], 1.48, a[1]], [b[0], 1.48, b[1]], 0.4, 0.08); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), w = (l / n) * 0.72, P = WAYS[way], at = (u, y) => { const [dx, , dz] = P(u, 0, 0.19); return [x + dx, y, z + dz]; }; s.quad(LATTICE, at(-w / 2, 0.75), at(w / 2, 0.75), at(w / 2, 1.36), at(-w / 2, 1.36)); } };
    rail([-6.85, -30.55], [-6.85, -14.25], WEST); rail([6.85, -14.25], [6.85, -30.55], EAST); rail([-6.85, -30.55], [6.85, -30.55], NORTH); rail([-6.85, -14.25], [-4, -14.25], SOUTH); rail([4.2, -14.25], [6.85, -14.25], SOUTH);
    rail([-3.85, -12.2], [-3.85, -7.75], WEST); rail([4.05, -7.75], [4.05, -12.2], EAST); rail([-3.85, -7.75], [-1.6, -7.75], SOUTH); rail([1.8, -7.75], [4.05, -7.75], SOUTH);
    for (const [x, z] of [[-3.85, -7.75], [4.05, -7.75], [-6.85, -14.25], [6.85, -14.25]]) { s.box(RED, x, z, 0.44, 0.44, -0.3, 1.56); s.box(GRAY, x, z, 0.26, 0.34, 1.56, 1.95); }
    steps(s, STONE, 0.1, -7.6, 3.2, 2, 0.03, 0.92, { side: 0.3, over: 0.1 });
    for (const k of [-1, 1]) { const h = shape(); steps(h, STONE, 0, 0, 1.7, 1.1, 0.03, 0.92, { side: 0.18, over: 0.06 }); put(s, h, k > 0 ? 4.2 : -4, -13.2, k * 90); }
    // The hall itself: dark behind its folding doors, red on the other sides, with two roofs.
    const cz = -22.4;
    for (const k of [-1, 1]) block(s, RED, [k * 5.45 - 0.2, k * 5.45 + 0.2, cz - 6.9, cz + 6.9], 0.92, 4.7); block(s, RED, [-5.65, 5.65, cz - 6.9, cz - 6.5], 0.92, 4.7);
    block(s, DARK, [-5.25, 5.25, cz + 4.4, cz + 4.6], 0.92, 4.7);
    for (const x of [-5.1, -1.85, 1.85, 5.1]) { column(s, MAUVE, x, cz + 6.7, 0.92, 4.5, 0.2); column(s, MAUVE, x, cz + 5, 0.92, 4.6, 0.18); s.bar(MAUVE, [x, 4.1, cz + 7.6], [x, 4.35, cz + 5], 0.18, 0.3); }
    for (const x of [-4.55, -2.4, -1.3, 1.3, 2.4, 4.55]) { block(s, MAUVE, [x - 0.06, x + 0.06, cz + 5, cz + 6.1], 1.05, 3.7); block(s, PALE, [x - 0.07, x + 0.07, cz + 5.2, cz + 5.9], 1.3, 1.9); }
    s.bar(MAUVE, [-5.6, 4, cz + 6.7], [5.6, 4, cz + 6.7], 0.24, 0.34); s.bar(MAUVE, [-5.6, 3.85, cz + 5], [5.6, 3.85, cz + 5], 0.2, 0.3);
    { const h = shape(); skirt(h, [6.75, 8.15], [4.75, 6.15], 4.3, 5.15, { lift: 0.45, back: 1.2 });
      for (const [a, b, c, d] of [[-4.75, 4.75, 5.95, 6.15], [-4.75, 4.75, -6.15, -5.95], [-4.75, -4.55, -6.15, 6.15], [4.55, 4.75, -6.15, 6.15]]) block(h, MAUVE, [a, b, c, d], 4.9, 6.1);
      openings(h, SOUTH, 6.15, [[-2.9, 2.6, 5.25, 5.75, "grid"], [2.9, 2.6, 5.25, 5.75, "grid"]]); block(h, DEEP, [-0.55, 0.55, 6.2, 6.32], 4.95, 6);
      put(h, hipped(6.1, 7.5, 5.75, 8.5, { cut: 0.3, lift: 0.6, tip: 0.85, tall: 0.65, up: 0.75, band: PALE }));
      pagoda(h, 9.05, 1.5); dragon(h, -3.4, 9.15, 1, 1); dragon(h, 3.4, 9.15, -1, 1);
      put(s, h, 0, cz); }
    // A stone step before the gate. Everything stands a little over the ground, so that no bare ground shows through the court's floor.
    s.box(STONE, 0.05, 17.3, 5, 0.8, -0.3, -0.03);
    const raised = shape(); put(raised, s, 0, 0, 0, PAVE - 0.03); return raised;
  },
  // Chihkan Tower: the Haishen Temple in front with its nine steles, the Wenchang Pavilion behind it, and a piece of the old fort's brick wall. Both halls look west. Around 22.99755, 120.20257.
  "chihkan-tower"() {
    const s = shape(), OLD = "plaster #a0927e", RAIL = "plaster #d3cec0", INK = "paint #2f4a96", TURQ = "paint #6a9c8c", CAP = "plaster #e4e1d8", CARVED = "stone #d2cbba", LEAF = "leaf #3f6133", OLDBRICK = "brick #9a5344";
    /** A railing between two points on `y`, with small green posts. */
    const rail = (h, [ax, az], [bx, bz], y, bays) => {
      const l = hypot(bx - ax, bz - az), n = whole(l / 0.36), at = (t, up) => [mix(ax, bx, t), y + up, mix(az, bz, t)];
      h.bar(RAIL, at(0, 0.08), at(1, 0.08), 0.24, 0.16); h.bar(RAIL, at(0, 0.9), at(1, 0.9), 0.24, 0.16);
      for (let i = 0; i <= bays; i++) { const [x, , z] = at(i / bays, 0); h.box(RAIL, x, z, 0.27, 0.27, y, y + (i % bays ? 0.98 : 1.16)); }
      for (let i = 1; i < n; i++) { const [x, , z] = at(i / n, 0); h.box(i % 2 ? TURQ : JADE, x, z, 0.13, 0.13, y + 0.16, y + 0.82); }
    };
    /** One of the two halls around its own middle. `deep` is how far its lower roof reaches from north to south, `y` the height of its floor, `side` its walls. */
    const hall = (deep, y, side) => {
      const h = shape(), a = 9.5, b = deep / 2, up = (v) => y + v, wb = b - 4.1, cb = b - 1.9, ua = 6.15, ub = b - 3;
      // The raised floor with its railing of open brickwork.
      block(h, OLD, [-a + 1.2, a - 1.2, -b + 0.9, b - 0.9], -0.8, y - 0.02); floor(h, PAVED, [[-a + 1.2, -b + 0.9], [a - 1.2, -b + 0.9], [a - 1.2, b - 0.9], [-a + 1.2, b - 0.9]], y);
      parapet(h, [[-a + 1.4, b - 1.1], [a - 1.4, b - 1.1], [a - 1.4, -b + 1.1], [-a + 1.4, -b + 1.1]], y, { tall: 1.05, every: 2.7, post: RAIL, cap: RAIL, panel: "brick #a4543f" });
      // The walls below, open to the west behind folding doors.
      block(h, side, [-4.9, 6.6, -wb, wb], y, up(4.6));
      for (const k of [-1, 1]) block(h, WHITE, [-6.1, -4.9, k * wb - 0.18, k * wb + 0.18], y, up(4.2));
      block(h, INK, [-5.05, -4.85, -wb, wb], up(3.1), up(4.7)); openings(h, WEST, 5.06, [[0, 4.1, up(0.1), up(3), "hole"], [-wb * 0.7, 2.1, up(0.1), up(3), "door", DEEP], [wb * 0.7, 2.1, up(0.1), up(3), "door", DEEP]]);
      for (const z of [-1.95, -0.7, 0.7, 1.95]) h.box(DEEP, -5.35, z, 0.55, 0.09, y, up(3));
      for (const z of [-wb, -2.3, 2.3, wb]) column(h, DEEP, -5.6, z, y, up(4.3), 0.17);
      { // The window like an opened scroll, and the small vent beside it.
        const wave = (x) => 0.13 * cos(x * 2.2), top = Array.from({ length: 13 }, (_, i) => 1.45 - (i / 12) * 2.9), low = [...top].reverse(), P = WAYS[SOUTH], put2 = (m, w, dy, o) => panel(h, m, SOUTH, wb + o, [...low.map((x) => [x * w, up(1.3 - dy) + 0.4 * wave(x)]), ...top.map((x) => [x * w, up(2.62 + dy) + wave(x)])]);
        put2(CARVED, 1.1, 0.13, 0.03); put2(DARK, 1, 0, 0.05); for (let i = 1; i < 12; i++) { const x = -1.45 + (i * 2.9) / 12; h.bar(TURQ, P(x, up(1.32), wb + 0.1), P(x, up(2.62) + wave(x), wb + 0.1), 0.1); }
        openings(h, SOUTH, wb, [[4.4, 0.75, up(2.8), up(3.5), "grid", GRAY]]);
      }
      // Stone columns, blue beams and hanging buds under the lower roof.
      const posts = []; for (const x of [-7.6, -2.55, 2.55, 7.6]) for (const k of [-1, 1]) posts.push([x, k * cb]); for (const x of [-7.6, 7.6]) for (const z of [-2.3, 2.3]) posts.push([x, z]);
      for (const [x, z] of posts) { column(h, GRAY, x, z, y, up(3), 0.2); h.box(INK, x, z, 0.36, 0.36, up(3), up(3.9)); }
      for (const k of [-1, 1]) { h.bar(INK, [-7.7, up(3.55), k * cb], [7.7, up(3.55), k * cb], 0.2, 0.34); h.bar(INK, [k * 7.6, up(3.55), -cb], [k * 7.6, up(3.55), cb], 0.2, 0.34); }
      skirt(h, [a, b], [ua + 0.05, ub + 0.05], up(3.85), up(5.25), { lift: 0.4, back: 1.5, cap: CAP, under: DEEP, curve: 1.2 });
      // The balcony around the upper room.
      block(h, INK, [-ua, ua, -ub, ub], up(4.9), up(5.3)); block(h, RAIL, [-ua - 0.08, ua + 0.08, -ub - 0.08, ub + 0.08], up(5.3), up(5.42));
      const e = ua - 0.08, f = ub - 0.08; rail(h, [-e, f], [e, f], up(5.42), 3); rail(h, [e, -f], [-e, -f], up(5.42), 3); rail(h, [e, f], [e, -f], up(5.42), 3); rail(h, [-e, -f], [-e, f], up(5.42), 3);
      const vb = ub - 1.7, va = 4.5; block(h, INK, [-va, va, -vb, vb], up(5.4), up(8.9));
      const room = (way, out, half) => { openings(h, way, out, [[0, 1.25, up(5.5), up(8.1), "hole"], ...[-0.86, -0.38, 0.38, 0.86].map((k) => [k * half, half * 0.27, up(6.6), up(8.1), "grid", DEEP])]); for (const k of [-0.86, -0.38, 0.38, 0.86]) panel(h, "paint #b9c3c0", way, out + 0.04, square(k * half, half * 0.25, up(6.65), up(8.05))); for (const k of [-0.86, -0.38, 0.38, 0.86]) panel(h, PALE, way, out + 0.02, square(k * half, half * 0.25, up(5.6), up(6.4))); };
      room(SOUTH, vb, va); room(NORTH, vb, va); room(WEST, va, vb); room(EAST, va, vb);
      for (const x of [-5.05, -2.3, 2.3, 5.05]) for (const k of [-1, 1]) turned(h, DEEP, x, k * (ub - 0.95), [[0.16, up(5.4)], [0.15, up(8.8)]], 8); for (const k of [-1, 1]) for (const z of [-1.6, 1.6]) turned(h, DEEP, k * 5.05, z, [[0.16, up(5.4)], [0.15, up(8.8)]], 8);
      for (const k of [-1, 1]) { h.bar(INK, [-5.2, up(8.45), k * (ub - 0.95)], [5.2, up(8.45), k * (ub - 0.95)], 0.18, 0.32); h.bar(INK, [k * 5.05, up(8.45), -ub + 0.95], [k * 5.05, up(8.45), ub - 0.95], 0.18, 0.32); }
      // The upper roof, whose ridge runs from north to south and ends in tall tips.
      { const r = hipped(b - 2.65, 6.7, up(8.7), up(12), { cut: 0.5, lift: 0.45, tip: 1.05, tall: 0.6, up: 0.8, bend: 1.75, back: 1.3, face: CAP, trim: CAP, cap: CAP, under: DEEP, band: CAP }); pagoda(r, up(12.5), 0.9); dragon(r, -2.1, up(12.75), 1, 0.7); dragon(r, 2.1, up(12.75), -1, 0.7); put(h, r, 0, 0, 90); }
      // White curls on the corners of both roofs and at the feet of the gables.
      const curl = (x, y1, z, dx, dz, k = 1) => { const l = hypot(dx, dz), P = (o, v) => [x + (dx / l) * o * k, y1 + v * k, z + (dz / l) * o * k]; tube(h, CAP, [P(-0.5, -0.05), P(0, 0.1), P(0.32, 0.5), P(0.3, 1), P(0.05, 1.25)], [0.13, 0.12, 0.1, 0.07, 0.02].map((r) => r * k), 5); for (const [o, v, p, q] of [[0.1, 0.25, -0.35, 0.8], [0.32, 0.55, 0.72, 0.85], [0.3, 0.95, 0.6, 1.3], [0, 0.12, 0.5, 0.2]]) tube(h, CAP, [P(o, v), P(p, q)], [0.08 * k, 0.02], 4); };
      for (const k of [-1, 1]) for (const j of [-1, 1]) { curl(k * a, up(4.35), j * b, k, j); curl(k * 6.7, up(9.25), j * (b - 2.65), k, j); curl(k * 3.5, up(10.15), j * (b - 5.6), k, j * 0.2, 0.7); }
      return h;
    };
    /** The lower terrace in front of a hall, with two short flights beside a stone slab that lead to the hall's door. */
    const front = (h, deep, y0, y) => {
      const b = deep / 2 - 0.1; block(h, OLD, [-13.2, -8.2, -b, b], -0.8, y0 - 0.02); floor(h, PAVED, [[-13.2, -b], [-8.2, -b], [-8.2, b], [-13.2, b]], y0);
      const g = shape(), l = 1.9; for (const k of [-1, 1]) { const p = shape(); steps(p, STONE, 0, 0, 1.5, l, y0, y, { side: 0.3, over: 0.05 }); put(g, p, k * 2.7, 0); }
      g.quad(GRAY, [-1.6, y0, l], [1.6, y0, l], [1.6, y, 0], [-1.6, y, 0]); put(h, g, -8.3, 0, -90);
    };
    const low = (h, line, y) => parapet(h, line, y, { tall: 0.75, every: 2.6, post: RAIL, cap: RAIL, panel: JADE });
    /** Steps toward the west from the edge of a terrace. */
    const down = (h, z, wide, long, y0) => { const p = shape(); steps(p, STONE, 0, 0, wide, long, 0, y0 - 0.02, { side: 0.3, over: 0.25 }); put(h, p, -13.05, z, -90); };
    { const h = hall(16.6, 3.2, "brick #a2563c"); front(h, 16.6, 2, 3.2); down(h, 5.9, 2.8, 4.6, 2); down(h, -6.6, 2.4, 4.2, 2); low(h, [[-8.3, 8], [-13, 8]], 2); low(h, [[-13, 4], [-13, -4.8]], 2);
      // The nine steles on the lawn, behind a clipped hedge. Their writing is left out.
      for (let i = 0; i < 9; i++) { const x = -14 + i * 2.9, z = 10.3; h.box(CARVED, x, z, 1.55, 0.34, 0.3, 2.95); h.box(CARVED, x, z, 1.3, 0.34, 2.95, 3.12); h.box(GRAY, x, z, 1.7, 1.5, -0.3, 0.45); panel(h, "stone #bdb6a4", SOUTH, z + 0.18, square(x, 1.2, 2.35, 2.85)); }
      h.box(LEAF, -1.4, 12, 29, 0.8, -0.2, 0.95);
      put(s, h, -0.35, 8.05, -9.4); }
    { const h = hall(18.2, 2.4, WHITE); front(h, 18.2, 1.2, 2.4); down(h, 2.6, 3, 2.6, 1.2); low(h, [[-8.3, 9], [-13, 9], [-13, 4.6]], 1.2); low(h, [[-13, 0.6], [-13, -9], [-8.3, -9]], 1.2); put(s, h, 9.05, -9.2, -10.9); }
    { // A corner of the old fort's brick wall, with a ragged top.
      const h = shape(), wall = (x0, x1, z0, z1, hs) => { const long = x1 - x0 > z1 - z0, n = hs.length; hs.forEach((t, i) => block(h, OLDBRICK, long ? [mix(x0, x1, i / n), mix(x0, x1, (i + 1) / n), z0, z1] : [x0, x1, mix(z0, z1, i / n), mix(z0, z1, (i + 1) / n)], -0.6, t)); };
      wall(-2.3, 2.3, -1.8, -1.1, [2.3, 2.15, 2.25, 2.4, 2.5, 2.7]); wall(-2.3, -1.5, -1.1, 1.6, [2.25, 2.2, 2.05, 1.7]); wall(1.5, 2.3, -1.1, 1.6, [2.7, 2.6, 2.35, 1.9]); put(s, h, 18.4, -24.6, -80); }
    return s;
  },
  // The gate of the old Penghu Academy, on the lane behind Chihkan Tower. It looks west. Around 22.997817, 120.202442.
  "penghu-academy"() {
    const h = gabled(9.8, 4.4, 3.75, 4.75, { over: 0.35, side: 0.1, tip: 1, tall: 0.35, up: 0.55, sag: 0.3, wall: WHITE, band: null }), z = 2.2, ORANGE = "brick #b4603f", BLUISH = "paint #7f93a8";
    block(h, WHITE, [-4.9, 4.9, -z, -z + 0.35], -0.6, 3.8); for (const k of [-1, 1]) { const e = (a, b) => (k > 0 ? [a, b] : [-b, -a]); block(h, WHITE, [...e(2.05, 4.9), -z, z], -0.6, 1.2); block(h, ORANGE, [...e(2.05, 4.9), z - 0.35, z], 1.2, 3.25); block(h, GRAY, [...e(2.05, 4.9), z - 0.4, z + 0.12], 3.25, 3.8); openings(h, SOUTH, z, [[k * 3.55, 0.75, 1.3, 2.25, "hole"]]); for (const [u, w, y0, y1] of [[3.55, 0.95, 1.2, 1.3], [3.55, 0.95, 2.25, 2.35], [3.12, 0.1, 1.2, 2.35], [3.98, 0.1, 1.2, 2.35]]) h.box(WHITE, k * u, z + 0.03, w, 0.1, y0, y1); for (let i = 1; i < 4; i++) { h.box(JADE, k * 3.55 - 0.375 + i * 0.1875, z + 0.03, 0.06, 0.05, 1.3, 2.25); h.box(JADE, k * 3.55, z + 0.03, 0.75, 0.05, 1.3 + i * 0.2375 - 0.03, 1.3 + i * 0.2375 + 0.03); } }
    block(h, STONE, [-2.05, 2.05, -z, z - 0.1], -0.6, 0.35); h.box(STONE, 0, z + 0.2, 3, 0.6, -0.3, 0.18);
    block(h, BLUISH, [-2.05, 2.05, 1, 1.15], 0.35, 3.8); panel(h, "paint #d9d9d6", SOUTH, 1.17, square(0, 1.65, 0.4, 2.7)); h.box("paint #7d828a", 0, 1.18, 0.04, 0.03, 0.4, 2.7); for (const k of [-1, 1]) panel(h, PALE, SOUTH, 1.17, square(k * 1.42, 0.5, 1.2, 2.7));
    for (const k of [-1, 1]) block(h, BLUISH, [k * 1.95 - 0.1, k * 1.95 + 0.1, 1.15, z], 0.35, 3.7); block(h, BLUISH, [-2.05, 2.05, z - 0.15, z], 3.5, 3.75);
    return turn(h, -90);
  },
  // The Minglun Hall, the temple's old classroom, with its open front hall. Around 22.99048, 120.20437 (28.75 m east and 14.5 m north of the court's origin).
  "minglun-hall"() {
    const s = gabled(13.2, 13.2, 3.7, 6.5, { over: 0.8, side: 0.3, tip: 1.3, foot: 0.38 }), z1 = 6.6;
    block(s, STONE, [-6.6, 6.6, -6.6, z1], -0.8, 0.38); block(s, PAVED, [-3.75, 3.75, z1, 11.3], -0.8, 0.34); s.box(STONE, 0, 11.55, 3, 0.5, -0.3, 0.17);
    block(s, RED, [-6.6, 6.6, -6.6, -6.2], 0.38, 3.9);
    for (const k of [-1, 1]) { block(s, RED, [k * 6 - 0.6, k * 6 + 0.6, z1 - 0.5, z1], 0.38, 3.9); block(s, WHITE, [k * 5.95 - 0.5, k * 5.95 + 0.5, z1, z1 + 0.05], 0.4, 1.5); }
    block(s, DARK, [-6.5, 6.5, 3.2, 3.4], 0.38, 4.6); block(s, PALE, [-2.6, 2.6, 3.4, 3.44], 0.8, 3.1);
    for (const x of [-5.2, -4, -2.7, -1.35, 0, 1.35, 2.7, 4, 5.2]) block(s, MAUVE, [x - 0.09, x + 0.09, 5.2, 5.5], 0.38, 3.8); block(s, MAUVE, [-5.4, 5.4, 5.2, 5.5], 3.1, 4.4); block(s, MAUVE, [-5.4, 5.4, 5.25, 5.45], 0.38, 0.65);
    for (const k of [-1, 1]) { column(s, MAUVE, k * 3.15, 10.9, 0.34, 4.9, 0.2); column(s, MAUVE, k * 2.95, 9.2, 0.34, 5, 0.17); column(s, MAUVE, k * 3.15, 7, 0.34, 5, 0.17); s.bar(MAUVE, [k * 3.15, 4.7, 7], [k * 3.15, 4.7, 11.2], 0.18, 0.3); }
    s.bar(MAUVE, [-3.9, 4.75, 10.9], [3.9, 4.75, 10.9], 0.2, 0.32); s.bar(MAUVE, [-3.2, 4.5, 9.2], [3.2, 4.5, 9.2], 0.16, 0.28);
    put(s, hipped(4.65, 3.1, 5.05, 6.55, { cut: 0.35, lift: 0.35, tip: 1.6, tall: 0.55, up: 0.55, band: null, back: 0.8 }), 0, 9.2);
    return s;
  },
  // The Wenchang Pavilion: square below, round in the middle, eight-sided on top. Around 22.990653, 120.204541.
  "wenchang-pavilion"() {
    const s = shape(), white = "plaster #dad5c7", wood = "paint #9b3a31";
    s.box(STONE, 0, 0, 8.6, 8.6, -0.8, 0.35); s.box(STONE, 0, 4.6, 1.9, 0.6, -0.3, 0.18);
    s.box(white, 0, 0, 5.2, 5.2, 0.35, 4.4);
    for (const way of [SOUTH, EAST, NORTH, WEST]) { panel(s, GRAY, way, 2.61, arch(0, 1.5, 0.35, 2.9)); panel(s, DEEP, way, 2.63, arch(0, 1.1, 0.35, 2.7)); }
    for (const a of [-3.75, -0.95, 0.95, 3.75]) for (const b of [-3.75, 3.75]) for (const [x, z] of abs(a) > 3 ? [[a, b]] : [[a, b], [b, a]]) { turned(s, GRAY, x, z, [[0.17, 0.35], [0.16, 2.4]], 8); turned(s, wood, x, z, [[0.15, 2.4], [0.14, 3.95]], 8); }
    skirt(s, [4.65, 4.65], [2.5, 2.5], 3.85, 4.75, { lift: 0.25, back: 0.8, tips: false });
    // The balconies, each with a red railing.
    const story = (r, y, top, n, rail) => { s.skin(white, [round(r, y, n), round(r, top, n)]); s.skin(STONE, [round(rail + 0.12, y - 0.25, n), round(rail + 0.12, y, n)], { base: true }); const p = round(rail, 0, n); p.forEach(([x, , z], i) => { const [u, , v] = p[(i + 1) % n]; for (const h of [0.15, 0.85]) s.bar(wood, [x, y + h, z], [u, y + h, v], 0.08); for (const t of [0, 0.25, 0.5, 0.75]) s.box(wood, mix(x, u, t), mix(z, v, t), t ? 0.05 : 0.11, t ? 0.05 : 0.11, y, t ? y + 0.85 : top + 0.1); }); for (const a of [0, 1, 2, 3]) { const h = shape(); panel(h, DEEP, SOUTH, r * cos(PI / n) + 0.04, arch(0, 0.95, y, y + 1.95)); put(s, h, 0, 0, a * 90); } };
    story(2.05, 5, 7.3, 16, 2.6); crown(s, 16, 3.5, 6.95, 1.7, 7.7, { lift: 0.05 });
    story(1.55, 7.95, 10, 8, 2); crown(s, 8, 2.85, 9.7, 0.12, 11.6, { lift: 0.25 }); turned(s, GRAY, 0, 0, [[0.3, 11.5], [0.2, 11.9], [0.38, 12.2], [0.2, 12.5], [0.03, 13]], 10);
    return s;
  },
  // The Gate of Rites, which stands free in the front yard. The Path of Righteousness is its twin. People go through from east to west. Around 22.990132, 120.204269.
  "gate-of-rites"() {
    const h = gabled(4.6, 2.9, 3.75, 4.95, { over: 0.75, side: 0.35, tip: 1.1, tall: 0.45, up: 0.45, foot: 0, band: null });
    for (const k of [-1, 1]) { block(h, RED, [k * 2.12 - 0.18, k * 2.12 + 0.18, -1.45, 1.45], -0.8, 3.9); block(h, RED, [k * 1.42 - 0.54, k * 1.42 + 0.54, -0.2, 0.2], -0.8, 4.5); block(h, STONE, [k * 0.93 - 0.07, k * 0.93 + 0.07, -0.26, 0.26], -0.3, 2.85); for (const way of [SOUTH, NORTH]) { panel(h, DARK, way, 0.21, square(k * 1.42, 0.86, 1.15, 2.6)); panel(h, LATTICE, way, 0.23, square(k * 1.42, 0.6, 1.25, 2.5)); } }
    block(h, RED, [-0.9, 0.9, -0.2, 0.2], 2.85, 4.5); h.box(STONE, 0, 0, 2, 0.6, 2.8, 2.97);
    const s = shape(); put(s, h, 0, 0, 90); return s;
  },
  // The East Gate on the street, the temple's entrance. Its board is left without writing. People go through from east to west. Around 22.990025, 120.2046.
  "east-gate"() {
    const h = gabled(4.6, 2.2, 4.15, 5.05, { over: 0.75, side: 0.3, wall: null, tip: 0.8, tall: 0.42, up: 0.4 });
    for (const k of [-1, 1]) {
      for (const [x, w, d, y, m] of [[1.3, 0.5, 1.5, 2.85, RED], [1.95, 0.85, 2.1, 3.1, RED], [2.9, 1.05, 1.1, 2.85, RED]]) { h.box(m, k * x, 0, w, d, -0.8, y); h.box(PALE, k * x, 0, w + 0.12, d + 0.12, y, y + 0.12); }
      const c = gabled(1.2, 1.1, 3, 3.35, { over: 0.15, side: 0.1, wall: null, tip: 0.4, tall: 0.2, up: 0.1, band: null, gap: 0.4 }); put(h, c, k * 2.85, 0);
      for (const z of [-0.75, 0.75]) h.box(MAUVE, k * 1.85, z, 0.2, 0.2, 3.2, 4.3); block(h, "wood #6f5058", [k * 1.02 - 0.05, k * 1.02 + 0.05, -1.5, -0.4], 0, 2.6); h.box(RED, k * 4.1, 0, 1.5, 0.45, -0.8, 1.75); h.box(ROLL, k * 4.1, 0, 1.5, 0.7, 1.75, 1.9);
    }
    block(h, MAUVE, [-1.9, 1.9, -0.25, 0.25], 2.65, 4.5); for (const way of [SOUTH, NORTH]) { panel(h, GOLD, way, 0.27, square(0, 2.3, 2.95, 3.95)); panel(h, "paint #2f3a34", way, 0.29, square(0, 2.1, 3.05, 3.85)); }
    const s = shape(); put(s, h, 0, 0, 90); return s;
  },
  // Its twin on the west side, after the east one, because no photo of it was found. Around 22.990037, 120.20378.
  "west-gate"() { return LANDMARKS["east-gate"](); },
  // The entrance hall south of the Minglun Hall, with two doors. Around 22.990232, 120.204363.
  "entrance-hall"() {
    const s = gabled(15.7, 5.4, 3.2, 5, { over: 0.6, side: 0.25, tip: 1.3, up: 0.7, tile: OLD_TILE, roll: OLD_ROLL }), w = "plaster #cfc6b2";
    block(s, STONE, [-7.85, 7.85, -2.7, 2.7], -0.8, 0.15);
    for (const [a, b] of [[-7.8, -4.6], [-3, 3.1], [4.6, 7.8]]) block(s, w, [a, b, 0.9, 1.25], 0.15, 3.9); block(s, w, [-7.8, 7.8, 0.91, 1.24], 2.55, 4.2);
    for (const x of [-3.8, 3.85]) { for (const k of [-1, 1]) s.box(STONE, x + k * 0.8, 1.08, 0.2, 0.5, 0, 2.6); s.box(STONE, x, 1.08, 1.8, 0.5, 2.5, 2.7); }
    for (const way of [SOUTH, NORTH]) openings(s, way, way === SOUTH ? 1.25 : -0.9, [-6.2, -1.5, 1.5, 6.2].map((x) => [way === SOUTH ? x : -x, 0.8, 1.1, 2.1, "door", STONE]));
    for (const x of [-7.4, -2.5, 2.5, 7.4]) for (const z of [-2.3, 2.3]) column(s, MAUVE, x, z, 0.15, 3.5, 0.13);
    const raised = shape(); put(raised, s, 0, 0, 0, PAVE - 0.15); return raised;
  },
  // Anping Old Fort: brick terraces, the exhibition hall, the white lookout tower, and the old wall of the Dutch fort to the west. Around 23.00155, 120.16088.
  "anping-old-fort"() {
    const s = shape(), LOW = 1.6, HIGH = 6.2, GRASS = "grass #6f8f4a", PATH = "stone #a1796a", old = "brick #96503f", lime = "plaster #a9a195", leaf = "leaf #55703a", dark = "leaf #465f33";
    const outer = [[-40.9, 20.5], [-33.8, 37.3], [-7.1, 30.1], [0.6, 34.4], [4.5, 47.9], [19.1, 46.1], [30.3, 40.5], [55.8, 34], [54.3, 29.3], [52.1, 29.8], [48.1, 18], [52.4, 16.6], [49.5, 5.9], [22.1, -50], [16.1, -51.8], [-7.1, -46.4], [-5.4, -37.9], [-29.4, -31], [-41.2, -10.3], [-50.7, -5.4]], inner = [[7.7, -31.7], [-22, -19.9], [-12.9, 4.3], [-5.7, 25.6], [35.2, 9.6]];
    walls(s, BRICK, outer, -0.8, LOW); floor(s, PATH, outer, LOW); walls(s, BRICK, inner, LOW - 0.1, HIGH); floor(s, PATH, inner, HIGH);
    // Beds of grass and hedges on the lower terrace.
    for (const p of [[[-37, 19], [-32, 33.5], [-20, 30.5], [-24.5, 14.5]], [[-3, 27.5], [2, 32], [28, 21], [26, 16]], [[37, 14], [45, 11], [22, -42], [13, -39]], [[-27, -21], [-24, -28], [4, -36.5], [6, -33.5]]]) { floor(s, GRASS, p, LOW + 0.03); p.forEach((a, i) => { const b = p[(i + 1) % 4]; s.bar(leaf, [a[0], LOW + 0.25, a[1]], [b[0], LOW + 0.25, b[1]], 0.6, 0.55); }); }
    // The brick band and the openwork wall around the upper terrace. It is open where the stairs come up.
    const door = 2.6, a = [-22, -19.9], b = [-5.7, 25.6], m = [-12.9, 4.3], l = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], g = (t) => [m[0] + d[0] * t, m[1] + d[1] * t];
    parapet(s, [g(-door), a, inner[0], inner[4], b, g(door)], HIGH); inner.forEach((p, i) => { const q = inner[(i + 1) % 5]; s.bar("brick #8c3f30", [p[0], HIGH - 0.9, p[1]], [q[0], HIGH - 0.9, q[1]], 0.24, 0.16); });
    for (const t of [-door - 0.5, door + 0.5, -door - 1.9, door + 1.9]) { const [x, z] = g(t); s.box("concrete #aaa598", x + 0.3, z - 0.1, 0.62, 0.62, HIGH, HIGH + 2); }
    { const h = shape(); steps(h, BRICK, 0, 0, 4.2, 9.2, LOW, HIGH, { side: 0.45, over: 0.35, n: 26 }); put(s, h, m[0], m[1], -70.3); }
    { const h = shape(); steps(h, BRICK, 0, 0, 5, 2.8, 0, LOW, { side: 0.45, over: 0.2, n: 9 }); put(s, h, -46.6, 5.4, -69.3); }
    // The exhibition hall: cream walls with arches under gray tiles.
    { const h = shape(), cream = "plaster #d6c5a2", gray = "roof #59616b", light = "roof #717983", r = { tile: gray, roll: light, under: cream, cap: light, lift: 0, tips: false, back: 0.8 }, w = [10.25, 7.65];
      h.box(STONE, 0, 0, 2 * w[0] + 0.8, 2 * w[1] + 0.8, 0, 0.2); h.box(cream, 0, 0, 2 * w[0], 2 * w[1], 0.2, 4.1); skirt(h, [w[0] + 0.7, w[1] + 0.7], [w[0] - 2.2, w[1] - 2.2], 4, 5.3, r); h.box(cream, 0, 0, 2 * w[0] - 4.6, 2 * w[1] - 4.6, 4.9, 5.9); skirt(h, [w[0] - 1.8, w[1] - 1.8], [w[0] - w[1], 0.05], 5.8, 7.5, r); h.bar(light, [-(w[0] - w[1]) - 0.2, 7.55, 0], [w[0] - w[1] + 0.2, 7.55, 0], 0.4, 0.3);
      for (const [way, half] of [[SOUTH, w[0]], [WEST, w[1]], [EAST, w[1]], [NORTH, w[0]]]) { const n = whole((2 * half) / 3.1), c = (2 * half) / n; for (let i = 0; i < n; i++) { const u = -half + c * (i + 0.5), o = way === SOUTH || way === NORTH ? w[1] : w[0]; panel(h, "plaster #6a5f52", way, o + 0.03, arch(u, c * 0.72, 0.25, 3.35)); panel(h, DARK, way, o + 0.05, square(u, c * 0.42, 0.25, 2.5)); } }
      h.box(cream, 4.4, -12, 7.7, 8.8, 0, 4); { const k = shape(); skirt(k, [4.4, 5], [0.05, 0.6], 3.9, 6, r); put(h, k, 4.4, -12); }
      put(s, h, 7.1, -0.65, 19.5, HIGH); }
    // The lookout tower, narrower toward the top, with a glazed room under a red roof.
    { const h = shape(), white = "plaster #e6e6e1", red = "roof #a5492f", R = (r, y) => rect(0, 0, 2 * r, 2 * r, y);
      h.skin(white, [R(3.05, 0), R(3.05, 1.35), R(2.98, 1.36), R(2.78, 4.8), R(2.88, 4.82), R(2.88, 5.05), R(2.74, 5.07), R(2.5, 8.6), R(2.58, 8.62), R(2.58, 8.82), R(2.46, 8.84), R(2.2, 11.3), R(3.15, 13), R(3.15, 15.45)]);
      for (const way of [SOUTH, EAST, NORTH, WEST]) { panel(h, "glass #35454f", way, 3.18, [[-2.35, 13.05], [2.35, 13.05], [2.75, 15.1], [-2.75, 15.1]]); for (const t of [-1, -0.33, 0.33, 1]) h.bar("metal #24292c", WAYS[way](t * 2.35, 13.05, 3.21), WAYS[way](t * 2.75, 15.1, 3.21), 0.09); for (const [y, w] of [[13.05, 2.35], [15.1, 2.75]]) h.bar("metal #24292c", WAYS[way](-w, y, 3.21), WAYS[way](w, y, 3.21), 0.09); for (const [u, y, o] of [[-0.9, 2, 2.97], [0.8, 6.1, 2.69], [-0.6, 9.4, 2.43]]) { panel(h, "metal #2b3033", way, o + 0.02, square(u, 0.75, y, y + 1.25)); } }
      const e = 3.62; for (const f of [0, 1, 2, 3]) { const k = facing((f * PI) / 2); h.tri(red, k(-e, 15.5, e), k(e, 15.5, e), k(0, 20.6, 0)); h.quad(white, k(-e, 15.3, e), k(e, 15.3, e), k(e, 15.5, e), k(-e, 15.5, e)); for (const y of [0.18, 0.36, 0.54, 0.72, 0.88]) h.bar("roof #b75b3e", k(-e * (1 - y), 15.52 + y * 5.1, e * (1 - y)), k(e * (1 - y), 15.52 + y * 5.1, e * (1 - y)), 0.07, 0.05); } floor(h, white, [[-e, -e], [e, -e], [e, e], [-e, e]].reverse(), 15.3); h.bar("metal #8a8f92", [0, 20.5, 0], [0, 22, 0], 0.08);
      put(s, h, -2, -16, -4.4, HIGH); }
    // The stone with the old fort's name, left without writing, west of the stairs.
    s.box(STONE, -33.5, -1.5, 4.2, 4.2, LOW, LOW + 1.5); s.box(GRAY, -33.5, -1.5, 2.7, 2.7, LOW + 1.5, LOW + 2.1); s.box(GRAY, -33.5, -1.5, 1.8, 1.8, LOW + 2.1, LOW + 2.6); s.skin(GRAY, [rect(-33.5, -1.5, 1, 1, LOW + 2.6), rect(-33.5, -1.5, 0.8, 0.8, LOW + 6.6), rect(-33.5, -1.5, 0.2, 0.2, LOW + 6.85)]);
    // Clipped shade trees by the stairs and old trees on top, as in the photos.
    const tree = (x, z, y, r, h, m2 = leaf) => { turned(s, "wood #6b5a48", x, z, [[0.45, y - 0.1], [0.3, y + h * 0.45], [0.35, y + h * 0.7]], 7); leaves(s, m2, x, y + h * 0.82, z, r, h * 0.3, r, 11); };
    for (const [x, z, y, r, h, k] of [[-25.5, -7.5, LOW, 4.2, 6], [-20.5, 13.5, LOW, 3.4, 5.4], [-28, 21, LOW, 3.4, 5.2], [-12.5, -14.5, HIGH, 3.1, 5.2, dark], [-9, 9, HIGH, 3.4, 5.6, dark], [23, 9.5, HIGH, 3.6, 5.6, dark], [40, 5, LOW, 3.6, 6, dark], [31, -20, LOW, 3.6, 6.4, dark], [-20, -26, LOW, 3.4, 6, dark]]) tree(x, z, y, r, h, k);
    // The old outer wall: weathered brick with patches of lime plaster, plants on top and roots down its south side.
    { const h = shape(), L = 66, n = 33, top = (i) => (i < 3 ? 2.6 + i * 1.1 : 5.7 + 0.5 * sin(i * 0.9) + 0.35 * some(i)) - (i > 30 ? (i - 30) * 0.45 : 0), W = 1.15, lean = (j) => (j < 6 || j > 29 ? 0 : 0.2);
      for (let i = 0; i < n; i++) { const x0 = -L / 2 + (L * i) / n, x1 = x0 + L / n, [t0, t1] = [top(i), top(i + 1)]; for (const k of [1, -1]) { const e = (j, t) => min(t - 0.5, 2.6 + 1.1 * sin(j * 1.3) + 0.9 * some(j + 60)), [e0, e1] = [max(1.45, e(i, t0)), max(1.45, e(i + 1, t1))], w = (j, y, t) => k * W * (1 - (lean(j) * (y - 1.4)) / (t - 1.4)); for (const [m, q] of [[old, [[x0, -0.8, k * W], [x1, -0.8, k * W], [x1, 1.4, k * W], [x0, 1.4, k * W]]], [old, [[x0, 1.4, k * W], [x1, 1.4, k * W], [x1, e1, w(i + 1, e1, t1)], [x0, e0, w(i, e0, t0)]]], [lime, [[x0, e0, w(i, e0, t0)], [x1, e1, w(i + 1, e1, t1)], [x1, t1, w(i + 1, t1, t1)], [x0, t0, w(i, t0, t0)]]]]) { if (k < 0) q.reverse(); h.quad(m, ...q); } } { const [a, c] = [i, i + 1].map((j) => W * (1 - lean(j))); h.quad(old, [x0, t0, a], [x1, t1, c], [x1, t1, -c], [x0, t0, -a]); }
        for (const k of [1, -1]) for (let j = 0; j < 3; j++) { const r = some(i * 7 + j * 13 + k); if (r < 0.45) continue; const u = x0 + some(i + j * 5 + k) * 1.2, y = 0.6 + j * 1.7 + some(i * 3 + j) * 0.7, w = 0.8 + r * 1.3, t = 0.6 + some(i * 11 + j * 3) * 0.9; if (y + t > min(t0, t1) - 0.15 || u + w > L / 2) continue; const o = (v) => k * (W * (i < 6 || i > 29 ? 1 : 1 - (0.2 * max(0, v - 1.4)) / (min(t0, t1) - 1.4)) + 0.04), q = [[u, y, o(y)], [u + w, y + 0.15, o(y)], [u + w * 0.85, y + t, o(y + t)], [u + 0.15, y + t * 0.9, o(y + t)]]; if (k < 0) q.reverse(); h.quad(lime, ...q); }
        if (some(i + 40) > 0.45) leaves(h, dark, (x0 + x1) / 2, max(t0, t1) + 0.25, 0, 1.5, 0.75, 1.2, 7);
        if (some(i + 80) > 0.55) for (let j = 0; j < 4; j++) { const u = x0 + 0.5 * j, e = u + (some(i * 5 + j) - 0.5) * 1.2; tube(h, "wood #857868", [[u, t0 - 0.1, W * 0.86], [(u + e) / 2 + 0.2, t0 * 0.5, W * 0.98], [e, 0, W * 1.12]], [0.05, 0.08, 0.1], 4); } }
      for (const [x, k] of [[-L / 2, -1], [L / 2, 1]]) { const t = top(k < 0 ? 0 : n), q = [[x, -0.8, -k * -W], [x, -0.8, k * -W], [x, t, k * -W], [x, t, k * W]]; h.quad(old, ...q); }
      for (const [x, y] of [[-14, 3.2], [2, 3.4], [13, 0], [22, 3.1]]) h.box(DARK, x, 0, y ? 0.5 : 1, 2.24, y, y ? y + 0.5 : 1.9);
      put(s, h, -82.45, 13.55, 22.2); }
    return s;
  },
  // Eternal Golden Castle: four grassy bastions around a drill ground, with a brick gate and tunnel and a stone bridge over the moat. Around 22.987473, 120.158671.
  "eternal-golden-castle"() {
    const s = shape(), GRASS = "grass #4f7038";
    const toe = [[86.9, 35.8], [133.4, 14.2], [134.5, 1.7], [96, -35.5], [86.2, -32.2], [76.8, -46.2], [79, -47.7], [76.5, -51.3], [74.2, -54.7], [72, -53.2], [62.7, -66.9], [68.4, -76.3], [48.7, -122.4], [33.3, -126], [-0.4, -89.5], [0, -76.3], [-34.4, -52.3], [-44.5, -57.8], [-89.5, -38.7], [-92, -23], [-56.1, 10.8], [-44, 7.2], [-20.3, 42.9], [-26.4, 52.8], [-6.6, 98.2], [9, 102.5], [43.4, 67.4], [40.5, 56], [77.2, 28.5]];
    const crest = [[81.2, -20.9], [50.6, -65.8], [57.4, -76.9], [41.2, -115.4], [35.5, -116.6], [7.6, -86.4], [8.2, -72.4], [-35.2, -41.6], [-46.5, -50.4], [-80.5, -35.5], [-81, -29.1], [-63.7, -20.4], [-54.5, -7.2], [-44.4, -13.4], [-39.1, -13.8], [-35.5, -11.5], [-34.2, -7.2], [-35.9, -3.7], [-33.6, 0.2], [-30.1, 0.2], [-26.3, 1.9], [-24.4, 4.5], [-23.3, 9.1], [-25.7, 13.5], [-22.6, 18.5], [-18.6, 18.1], [-14.8, 19.3], [-11.9, 23.2], [-11.2, 28.1], [-14, 32.3], [-11.5, 35.8], [-7.1, 35.5], [-3.6, 38], [-2, 42.7], [-3.2, 46.7], [-6.3, 50], [-14.8, 52.5], [1.6, 89.2], [5.8, 90.3], [31.5, 63.6], [27.9, 50.3], [75.9, 14.2], [88.7, 23.8], [123.4, 8], [123.7, 2.5], [94.5, -25.5]];
    const yard = [[-36.4, -25.5], [-30.7, -23.5], [28.4, -65.1], [29.2, -71.3], [24.9, -82.3], [33.1, -90.5], [36.2, -90], [40.6, -80.3], [33.1, -71], [32.5, -64.7], [75, -2.9], [77.6, -2.9], [90.4, -6.4], [100.2, -0.1], [100.1, 3.5], [88.8, 7.3], [77.6, 0], [74.4, -0.1], [51.6, 15.1], [49.9, 12.9], [36, 23.1], [37.9, 25.4], [11.6, 44.9], [11.1, 49.9], [16, 60.3], [9.5, 68.1], [5.5, 67.8], [-0.2, 59.9], [7.1, 49.5], [7.6, 43.7], [-34.2, -20.9], [-37.4, -22.3], [-50.5, -20.8], [-59.6, -29.2], [-58.9, -32.1], [-47.7, -36.7]];
    // How far a point is inside a line of points. Outside it is negative.
    const inside = (line, x, z) => { let d = 1e9, on = false; line.forEach(([a, b], i) => { const [c, e] = line[(i + 1) % line.length], vx = c - a, vz = e - b, t = min(1, max(0, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); d = min(d, hypot(x - a - t * vx, z - b - t * vz)); if (b > z !== e > z && x < ((c - a) * (z - b)) / (e - b) + a) on = !on; }); return on ? d : -d; };
    // Along the way in: t meters from the bridge's outer end, u meters to its side.
    const D = [-0.833, 0.553], O = [85.5, -57.3], way = (t, u, y) => [O[0] + D[0] * t - D[1] * u, y, O[1] + D[1] * t + D[0] * u], T0 = 11.4, T1 = 39.4;
    const height = (x, z) => {
      const a = inside(toe, x, z), y = inside(yard, x, z); if (a < 0 || y > 0) return -0.5 * max(-a, y);
      const c = inside(crest, x, z), t = (x - O[0]) * D[0] + (z - O[1]) * D[1], u = abs(-(x - O[0]) * D[1] + (z - O[1]) * D[0]);
      let h = c < 0 ? 4.6 * min(1, a / 6.5) : c < 2.6 ? 4.6 : c < 3.8 ? mix(4.6, 3, (c - 2.6) / 1.2) : 3;
      h = min(h, -y * 1.15 + 0.05); if (u < 3.5 && t > T0 + 1 && t < T1 - 1) h = max(h, 4.6);
      return h;
    };
    // The nearest point on a line of points, just under the ground, so that the foot of the bank follows the map's line.
    const near = (line, [x, , z]) => { let d = 1e9, best; line.forEach(([a, b], i) => { const [c, e] = line[(i + 1) % line.length], vx = c - a, vz = e - b, t = min(1, max(0, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))), q = [a + t * vx, -0.3, b + t * vz], l = hypot(x - q[0], z - q[2]); if (l < d) [d, best] = [l, q]; }); return best; };
    // Drawn in rows beside the way in, so that the bank meets the gate and the tunnel in straight lines.
    const long = Array.from({ length: 101 }, (_, i) => T0 + (i - 12) * 2.3333), side = Array.from({ length: 46 }, (_, i) => 3 + i * 2.4), rows = [...side.map((u) => -u).reverse(), ...side], kept = new Map();
    const at = (i, j) => { const k = i * 1000 + j; if (!kept.has(k)) { let p = way(long[i], rows[j], 0); const u = abs(rows[j]) > 3.1, off = inside(toe, p[0], p[2]), court = inside(yard, p[0], p[2]); if (u && off < 0 && off > -3.4) p = near(toe, p); else if (u && court > 0 && court < 3.4) p = near(yard, p); else p[1] = height(p[0], p[2]); kept.set(k, p); } return kept.get(k); }, up = (a, b, c) => max(a[1], b[1], c[1]) > -0.05 && s.tri(GRASS, a, ...((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0 ? [b, c] : [c, b]));
    for (let i = 0; i + 1 < long.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
      if (rows[j] === -3 && long[i] > T0 - 9 && long[i] < T1 + 8) continue;
      const [a, b, c, d] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; if (max(a[1], b[1], c[1], d[1]) <= -0.05) continue;
      if (abs(a[1] - c[1]) < abs(b[1] - d[1])) { up(a, b, c); up(a, c, d); } else { up(a, b, d); up(b, c, d); }
    }
    s.quad(GRASS, way(T0 + 3, 3, 4.6), way(T1 - 3, 3, 4.6), way(T1 - 3, -3, 4.6), way(T0 + 3, -3, 4.6));
    for (const k of [-1, 1]) { const c = [way(T0, k * 3, -0.6), way(T1, k * 3, -0.6), way(T1, k * 3, 4.6), way(T0, k * 3, 4.6)]; if (k < 0) c.reverse(); s.quad(BRICK, ...c); }
    // The gate at both ends of the tunnel.
    const face = (t, out, wide, m, y0, y1, hole = 1.95, high = 3.9) => {
      const P = (u, y) => way(t, u, y), n = 14, ring = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return [hole * cos(a), high - hole + hole * sin(a)]; }), q = (...p) => { const c = p.map(([u, y]) => P(u, y)); if (out < 0) c.reverse(); s.quad(m, ...c); };
      q([wide, y0], [hole, y0], [hole, high - hole], [wide, high - hole]); q([-hole, y0], [-wide, y0], [-wide, high - hole], [-hole, high - hole]);
      for (let i = 0; i < n; i++) { const [a, b] = [ring[i], ring[i + 1]], e = (p) => { const k = max(abs(p[0]) / wide, (p[1] - (high - hole)) / (y1 - (high - hole))); return [p[0] / k, high - hole + (p[1] - (high - hole)) / k]; }, [c, d] = [e(a), e(b)]; q(c, a, b, d); }
      const corner = (k) => { const p = ring.map((r) => { const f = max(abs(r[0]) / wide, (r[1] - (high - hole)) / (y1 - (high - hole))); return [r[0] / f, high - hole + (r[1] - (high - hole)) / f]; }).filter(([u]) => sign(u) === k || abs(u) < 0.01), side = p.filter(([u]) => abs(u) > wide - 0.001).sort((c, d) => d[1] - c[1])[0], top = p.filter(([, y]) => y > y1 - 0.001).sort((c, d) => abs(d[0]) - abs(c[0]))[0]; q(...(k > 0 ? [side, top, top, [wide, y1]] : [top, side, side, [-wide, y1]])); };
      corner(1); corner(-1);
      // The arch of bricks on edge, and the stone board above it, left without writing.
      for (let i = 0; i < n; i++) { const [a, b] = [ring[i], ring[i + 1]], o = ([u, y], r) => [u * r, high - hole + (y - (high - hole)) * r], z = t + (out > 0 ? 0.05 : -0.05), c = [o(a, 1.02), o(a, 1.28), o(b, 1.28), o(b, 1.02)].map(([u, y]) => way(z, u, y)); if (out > 0) c.reverse(); s.quad("brick #7f3a2e", ...c); }
      { const z = t + (out > 0 ? 0.06 : -0.06), c = [[-1.15, y1 - 1], [1.15, y1 - 1], [1.15, y1 - 0.25], [-1.15, y1 - 0.25]].map(([u, y]) => way(z, u, y)); if (out > 0) c.reverse(); s.quad("stone #b9b19d", ...c); }
    };
    const TOP = 5.9; face(T0, -1, 3, BRICK, -0.6, TOP); face(T1, 1, 3, BRICK, -0.6, TOP);
    for (const k of [-1, 1]) for (const [a, b] of [[T0, T0 + 3], [T1 - 3, T1]]) { const c = [way(a, k * 3, 4.6), way(b, k * 3, 4.6), way(b, k * 3, TOP), way(a, k * 3, TOP)]; if (k < 0) c.reverse(); s.quad(BRICK, ...c); }
    for (const [a, b, back] of [[T0, T0 + 3, T0 + 3], [T1 - 3, T1, T1 - 3]]) { s.quad("stone #8f7f72", way(a, 3, TOP), way(b, 3, TOP), way(b, -3, TOP), way(a, -3, TOP)); const c = [way(back, -3, 4.6), way(back, 3, 4.6), way(back, 3, TOP), way(back, -3, TOP)]; if (back > a) c.reverse(); s.quad(BRICK, ...c); }
    { const n = 14, hole = 1.95, high = 3.9, r = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return [hole * cos(a), high - hole + hole * sin(a)]; }), line = [[hole, -0.1], ...r, [-hole, -0.1]]; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]]; s.quad("brick #7d4034", way(T0, ...a), way(T0, ...b), way(T1, ...b), way(T1, ...a)); } s.bar("stone #93796c", way(T0 + 0.2, 0, PAVE - 0.4), way(T1 + 5, 0, PAVE - 0.4), 2 * hole, 0.8); }
    // Walls beside the inner arch that lean back with the bank, and stairs up to the walk.
    for (const k of [-1, 1]) { const u = k * 3.15; s.bar(STONE, way(T1 + 4.2, u, 0.2), way(T1 - 0.2, u, 3.4), 0.5, 0.35); s.bar(BRICK, way(T1 + 3.6, u, 0), way(T1 - 0.2, u, 2.5), 0.4, 0.5); s.bar(BRICK, way(T1 + 2.6, u, 0), way(T1 - 0.2, u, 1.6), 0.4, 1.2); const c = [way(T1 - 0.6, k * 3, 3), way(T1 - 0.6, k * 5.8, 3), way(T1 - 0.6, k * 3.6, 5.6), way(T1 - 0.6, k * 3, 5.6)]; s.quad("concrete #a19b8c", ...(k > 0 ? c.reverse() : c)); s.quad("concrete #a19b8c", ...[...c].reverse().map((p) => [p[0] - D[0] * 0.4, p[1], p[2] - D[1] * 0.4])); }
    // The bridge with round holes in its rails.
    s.bar("stone #a9a497", way(-0.5, 0, PAVE - 0.35), way(T0 + 0.2, 0, PAVE - 0.35), 4.9, 0.7);
    const white = "stone #cfcabd", rails = shape(); for (const k of [-1, 1]) { const n = 5; for (let i = 0; i <= n; i++) { const t = -0.4 + ((T0 + 0.1) * i) / n, [x, , z] = way(t, k * 2.25, 0), end = i === 0 || i === n; turned(rails, white, x, z, end ? [[0.3, -0.1], [0.3, 0.95], [0.18, 1.02], [0.27, 1.25], [0.12, 1.48]] : [[0.16, -0.1], [0.16, 1]], 10); if (i === n) break; const e = t + (T0 + 0.1) / n; for (const y of [0.18, 0.88]) rails.bar(white, way(t, k * 2.25, y), way(e, k * 2.25, y), 0.2, 0.16); for (const f of [0.03, 0.35, 0.65, 0.97]) rails.bar(white, way(mix(t, e, f), k * 2.25, 0.2), way(mix(t, e, f), k * 2.25, 0.85), 0.18, 0.2); } } put(s, rails, 0, 0, 0, PAVE - 0.05);
    // A gun on each bastion: copies stand there today.
    for (const [x, z, a] of [[36, -101, 20], [-68, -30, 105], [8, 78, 190], [108, 4, 285]]) { const h = shape(), iron = "metal #33373b"; h.box(STONE, 0, 0, 4.4, 4.4, -0.8, 0.15); h.box(iron, 0, 0.3, 1.5, 3.6, 0.15, 0.5); for (const k of [-1, 1]) h.skin(iron, [rect(k * 0.55, 0.3, 0.16, 2, 0.5), rect(k * 0.55, 0.1, 0.16, 0.8, 1.35)], { base: true }); tube(h, iron, [[0, 1.3, 1.5], [0, 1.35, 1], [0, 1.45, -0.2], [0, 1.5, -0.4], [0, 1.75, -2.6]], [0.3, 0.42, 0.42, 0.27, 0.2], 10); put(s, h, x, z, a, 3.05); }
    return s;
  },
  // The Grand Matsu Temple: front hall, court with side corridors, main halls and rear hall in one line. Around 22.996561, 120.201779. Deities are left out.
  "grand-matsu-temple"() {
    const h = shape(), t = OLD_TILE, r = "roof #bd8068", red = "paint #a02a24", wall = "plaster #b9b2a3", side = "plaster #8e5a4c", stone = "stone #97948b", trim = "paint #3d7f8a";
    // Drawn with the front toward the south, its middle at 0 and depth to the north.
    const roof = { tile: t, roll: r, under: red, cap: PALE, band: BLUE };
    block(h, stone, [-7.75, 7.75, -61.9, 0], -0.8, 0.9);
    // Front hall.
    { const f = gabled(15, 10, 6.1, 8.3, { ...roof, over: 0.6, side: 0.45, wall: side, foot: 0.9, tip: 0.9, up: 0.8 }); put(f, hipped(4.7, 4.3, 7.35, 9.1, { ...roof, cut: 0.35, lift: 0.4, tip: 1, tall: 0.6, up: 0.5, face: red }));
      dragon(f, -2.4, 9.55, 1, 0.75); dragon(f, 2.4, 9.55, -1, 0.75); pagoda(f, 9.55, 0.9); for (const k of [-1, 1]) { dragon(f, k * 7.4, 7.5, -k, 0.8); dragon(f, k * 5.2, 8.75, -k, 0.6); }
      for (const k of [-1, 1]) { block(f, stone, [k * 7.2 - 0.55, k * 7.2 + 0.55, -5, 5], 0.9, 5.9); block(f, "stone #b3afa5", [k * 7.2 - 0.62, k * 7.2 + 0.62, 4.6, 5.1], 0.9, 6); column(f, red, k * 6.2, 4.3, 0.9, 5.8, 0.17); }
      block(f, red, [-6.65, 6.65, 1.9, 2.1], 0.9, 6.3); for (const k of [-1, 1]) { panel(f, DARK, SOUTH, 2.13, square(k * 4.7, 1.8, 0.95, 3.9)); panel(f, stone, SOUTH, 2.13, square(k * 2.05, 1.15, 0.95, 2.1)); panel(f, "paint #3f7f86", SOUTH, 2.13, square(k * 2.05, 1.15, 2.2, 4.1)); panel(f, GOLD, SOUTH, 2.15, square(k * 2.05, 0.75, 2.4, 3.9)); }
      panel(f, DARK, SOUTH, 2.13, square(0, 2.2, 0.95, 3.7)); panel(f, "paint #7a2c2a", SOUTH, 2.14, square(0, 4.6, 4.3, 4.9));
      for (const k of [-1, 1]) { const x = k * 2.95, z = 4.1; turned(f, stone, x, z, [[0.45, 0.9], [0.45, 1.15], [0.27, 1.3], [0.27, 4.9]], 10); tube(f, "stone #b5b1a6", Array.from({ length: 22 }, (_, i) => { const a = i * 0.75; return [x + 0.31 * cos(a), 1.4 + i * 0.155, z + 0.31 * sin(a)]; }), 0.1, 5); turned(f, red, x, z, [[0.2, 4.9], [0.2, 5.9]], 8); }
      for (const [y, z] of [[5.35, 4.1], [5.75, 4.5]]) f.bar(y > 5.5 ? trim : GOLD, [-6.7, y, z], [6.7, y, z], 0.2, 0.3);
      put(h, f, 0, -5); }
    steps(h, stone, 0, 0, 4.3, 1.6, 0, 0.9, { side: 0.35, over: 0.08 }); for (const k of [-1, 1]) { steps(h, stone, k * 5.4, 0, 2.6, 1.6, 0, 0.9, { side: 0.35, over: 0.08 }); h.box(stone, k * 3, 0.7, 0.9, 0.9, -0.3, 1.15); h.box("stone #7f7c74", k * 3, 0.7, 0.45, 0.6, 1.15, 2.05); }
    // The court and its corridors.
    for (const k of [-1, 1]) { const f = gabled(9.4, 4, 4.3, 5.6, { ...roof, over: 0.5, side: 0, wall: null, tip: 0.01, tall: 0.3, up: 0.05, sag: 0 }); block(f, side, [-4.7, 4.7, -2, -1.7], 0.9, 4.5); for (const x of [-3.6, 0, 3.6]) { turned(f, stone, x, 1.6, [[0.16, 0.9], [0.16, 2.6]], 8); turned(f, red, x, 1.6, [[0.15, 2.6], [0.15, 4.3]], 8); } put(h, f, k * 5.75, -14.6, -k * 90); }
    // Hall of worship with two roofs, then the main hall behind it, which is higher.
    { const f = shape(); skirt(f, [6.6, 6], [4.4, 4], 5.4, 6.3, { ...roof, lift: 0.35, tips: false }); for (const k of [-1, 1]) block(f, side, [k * 7.35 - 0.35, k * 7.35 + 0.35, -5.8, 5.4], 0.9, 6); block(f, side, [-7.7, 7.7, -5.8, 5.2], 5.2, 5.5); block(f, red, [-4.2, 4.2, -3.8, 3.8], 6, 7.6); openings(f, SOUTH, 3.8, [[0, 4, 6.4, 7.2, "door", GOLD]]); put(f, hipped(5.6, 5.2, 7.4, 9.3, { ...roof, cut: 0.36, lift: 0.5, tip: 1, tall: 0.55, up: 0.6, face: red })); block(f, DARK, [-6.9, 6.9, 1, 1.3], 0.9, 5.4); for (const x of [-6.2, -2.7, 2.7, 6.2]) column(f, abs(x) > 3 ? red : stone, x, 5, 0.9, 5.5, 0.22); put(h, f, 0, -25.4); }
    { const f = gabled(15, 12, 5.8, 9.8, { ...roof, over: 0.2, side: 0.4, wall: side, tip: 1.5, tall: 0.65, up: 1.1, band: WHITE }); block(f, side, [-7.5, 7.5, -6, 6], 0.9, 5.9); pagoda(f, 10.35, 1.7); dragon(f, -4, 10.6, 1, 0.9); dragon(f, 4, 10.6, -1, 0.9); put(h, f, 0, -37.2); }
    { const f = gabled(15, 13, 4.8, 7.8, { ...roof, over: 0.5, side: 0.35, wall: side, tip: 1.1 }); block(f, side, [-7.5, 7.5, -6.5, 6.4], 0.9, 4.9); openings(f, SOUTH, 6.4, [[0, 3, 0.95, 3.6], [-4.6, 3, 0.95, 3.6], [4.6, 3, 0.95, 3.6]]); put(h, f, 0, -55.2); }
    // The low side halls to the north.
    for (const [z, l] of [[-15.8, 21], [-37.2, 21]]) { const f = gabled(l, 9.9, 3.9, 6, { ...roof, over: 0.4, side: 0.1, wall: side, tip: 0.6, tall: 0.4, up: 0.3 }); block(f, side, [-l / 2, l / 2, -4.95, 4.95], -0.8, 4); openings(f, SOUTH, 4.95, [-7, -3.5, 0, 3.5, 7].map((x) => [x, 1.4, 1.1, 2.5, "bars", stone])); put(h, f, -12.8, z, -90); }
    // The brick furnace for paper offerings, left of the front, with its metal chimney.
    { const x = -9.4, z = -1.6, n = 8; for (const [y0, y1, w] of [[-0.3, 0.6, 1.35], [0.6, 3.3, 1.15], [3.6, 5.3, 1], [5.6, 7.1, 0.85]]) h.skin(y0 < 0 ? stone : "brick #9b4a38", [round(w, y0, n, x, z), round(w, y1, n, x, z)]); for (const [y, w] of [[3.3, 1.35], [5.3, 1.2], [7.1, 1.05]]) h.skin(ROLL, [round(w, y, n, x, z), round(w * 0.7, y + 0.35, n, x, z)], { base: true }); turned(h, "metal #6d7073", x, z, [[0.5, 7.4], [0.46, 9], [0.3, 13.4]], 14); turned(h, "metal #85888b", x, z, [[0.53, 8.9], [0.53, 9.1]], 14); }
    const s = shape(); put(s, h, -32.3, -5.25, -112.8); return s;
  },
  // The State Temple of the Martial God, next to the Grand Matsu Temple. Its long red side wall follows the rise and fall of the roofs. Around 22.996282, 120.202109, the middle of its front. Deities are left out.
  "martial-temple"() {
    const h = shape(), red = "paint #8f2c28", wall = "plaster #ab3f36", stone = "stone #97948b", white = "plaster #cfc4b0", r = { tile: OLD_TILE, roll: OLD_ROLL, under: red, cap: PALE };
    block(h, stone, [-5.2, 5.2, -41, 0], -0.8, 0.45);
    // Front hall under green tiles, with brick piers, three bays and four stone columns.
    { const f = gabled(10.2, 10, 4.5, 6.7, { ...r, tile: GREEN_TILE, roll: GREEN_ROLL, over: 0.4, side: 0.35, wall, foot: 0.45, tip: 1, tall: 0.5, up: 0.8 });
      for (const k of [-1, 1]) { block(f, BRICK, [k * 4.75 - 0.4, k * 4.75 + 0.4, 4, 5], 0.45, 2.7); block(f, stone, [k * 4.75 - 0.46, k * 4.75 + 0.46, 3.95, 5.05], 2.7, 4.4); block(f, wall, [k * 4.95 - 0.15, k * 4.95 + 0.15, -5, 4], 0.45, 4.4); dragon(f, k * 2.9, 7.1, -k, 0.8); dragon(f, k * 4.7, 7.5, -k, 0.6); }
      for (const x of [-2.3, 2.3]) { turned(f, stone, x, 4.2, [[0.38, 0.45], [0.38, 0.7], [0.23, 0.85], [0.21, 3.6]], 10); turned(f, red, x, 4.2, [[0.2, 3.6], [0.2, 4.4]], 10); }
      f.bar(red, [-4.7, 4.15, 4.2], [4.7, 4.15, 4.2], 0.2, 0.34); block(f, red, [-4.8, 4.8, 1.4, 1.6], 0.45, 4.7); for (const x of [-3.45, 0, 3.45]) panel(f, DARK, SOUTH, 1.63, square(x, x ? 1.5 : 2, 0.5, 3)); for (const x of [-1.55, 1.55]) panel(f, "paint #35413c", SOUTH, 1.63, square(x, 0.75, 1.2, 2.9));
      pagoda(f, 6.95, 0.6); put(h, f, 0, -5); }
    h.box(stone, 0, 0.35, 8, 0.7, -0.3, 0.24);
    // The court, with a corridor on each side.
    for (const k of [-1, 1]) { const f = gabled(12, 2.6, 3.3, 4.2, { ...r, tile: GREEN_TILE, roll: GREEN_ROLL, over: 0.4, side: 0, wall: null, tip: 0.01, tall: 0.25, up: 0.05, sag: 0, band: null }); block(f, white, [-6, 6, -1.05, -0.95], 0.45, 3.5); block(f, wall, [-6, 6, -1.35, -1.05], -0.8, 3.5); for (const x of [-4.5, -1.5, 1.5, 4.5]) { turned(f, stone, x, 1.05, [[0.15, 0.45], [0.14, 1.9]], 8); turned(f, red, x, 1.05, [[0.13, 1.9], [0.13, 3.3]], 8); } put(h, f, k * 3.8, -16, -k * 90); }
    // The main hall has two roofs, and the hall behind it one.
    { const f = shape(); block(f, wall, [-5.1, 5.1, -6.8, 5.6], 0.45, 4.6); block(f, DARK, [-3.8, 3.8, 5.6, 5.63], 0.6, 4.2); for (const x of [-4.3, -1.7, 1.7, 4.3]) column(f, red, x, 5.9, 0.45, 4.6, 0.15); skirt(f, [5.75, 7.3], [4, 5.4], 4.5, 5.5, { ...r, lift: 0.35, back: 0.6 }); block(f, red, [-4, 4, -5.4, 5.4], 5.2, 6.3); put(f, hipped(4.9, 6.2, 6.1, 8.6, { ...r, cut: 0.3, lift: 0.45, tip: 0.9, tall: 0.55, up: 0.6, face: wall })); pagoda(f, 9.1, 1.2); dragon(f, -2.6, 9.2, 1, 0.8); dragon(f, 2.6, 9.2, -1, 0.8); put(h, f, 0, -28.4); }
    { const f = gabled(10.2, 5.6, 3.6, 5.6, { ...r, over: 0.3, side: 0.3, wall, tip: 0.8 }); block(f, wall, [-5.1, 5.1, -2.8, 2.8], -0.8, 3.7); put(h, f, 0, -38.2); }
    // Leaning supports along the street wall, as the photo shows them.
    for (let i = 0; i < 12; i++) h.bar(wall, [5.9, 0, -23 - i * 1.05], [5.15, 2.6, -23 - i * 1.05], 0.16, 0.16);
    // The halls beside and behind, lower, with slatted fronts.
    const low = (x, z, long, deep, eave, top, way = 0) => { const f = gabled(long, deep, eave, top, { ...r, over: 0.5, side: 0.25, wall, tip: 0.8, up: 0.45, band: null }); block(f, wall, [-long / 2, long / 2, -deep / 2, deep / 2 - 0.6], -0.8, eave + 0.1); const n = max(1, whole(long / 3.3)), w = long / n; for (let i = 0; i < n; i++) openings(f, SOUTH, deep / 2 - 0.6, [[-long / 2 + w * (i + 0.5), w * 0.8, i === Math.floor(n / 2) ? 0.3 : 1.1, eave - 0.6, i === Math.floor(n / 2) ? "hole" : "bars", GRAY]]); put(h, f, x, z, way); };
    low(-9.1, -7.6, 7, 15, 3.6, 5.7); low(-9.1, -26, 7, 17, 3.5, 5.7); low(-16.8, -45.9, 12.3, 10.6, 3.6, 5.8); low(-9.2, -57.2, 27.4, 5.7, 3.4, 5.1); low(-0.2, -52, 9.8, 4.4, 3.2, 4.6); low(-30.7, -31.1, 11, 8, 3.3, 5.1);
    const s = shape(); put(s, h, 0, 0, -20.6); return s;
  },
  // The former Tait & Co. merchant house beside the Anping Tree House: two floors behind arcades on three sides, and a porch with outside stairs. Around 23.003452, 120.159794.
  "tait-house"() {
    const s = shape(), white = "plaster #e6e1d6", worn = "plaster #c9c4b8", sea = "paint #3f8f88", rail = "paint #2f6f62", door = "paint #7fa0a3", tile = "roof #6a665f", roll = "roof #8a857b", a = 12.95, b = 12.15, up = 3.2, eave = 7.4, deep = 2.8;
    // A wall with arches that are open down to its foot, with its thickness and its back.
    const arcade = (way, out, half, y0, y1, list, m = white, thick = 0.42) => {
      const line = [[-half, y0], ...list.flatMap(([u, w, top]) => { const r = w / 2; return Array.from({ length: 11 }, (_, i) => { const t = PI - (i / 10) * PI; return [u + r * cos(t), top - r + r * sin(t)]; }).reduce((l, q, i) => (i ? [...l, q] : [[u - r, y0], q]), []).concat([[u + r, y0]]); }), [half, y0], [half, y1], [-half, y1]];
      panel(s, m, way, out, line); panel(s, m, (way + 2) % 4, thick - out, line.map(([u, y]) => [-u, y]));
      const P = WAYS[way]; for (const [u, w, top] of list) { const r = w / 2, q = [[u - r, y0], ...Array.from({ length: 11 }, (_, i) => { const t = PI - (i / 10) * PI; return [u + r * cos(t), top - r + r * sin(t)]; }), [u + r, y0]]; for (let i = 1; i < q.length; i++) s.quad(m, P(...q[i - 1], out), P(...q[i - 1], out - thick), P(...q[i], out - thick), P(...q[i], out)); }
    };
    const railing = (way, out, u, w, y) => { const P = WAYS[way], n = max(2, whole(w / 0.42)); s.bar(sea, P(u - w / 2, y + 0.95, out - 0.2), P(u + w / 2, y + 0.95, out - 0.2), 0.16, 0.12); s.bar(worn, P(u - w / 2, y + 0.08, out - 0.2), P(u + w / 2, y + 0.08, out - 0.2), 0.3, 0.16); for (let i = 0; i < n; i++) { const [x, , z] = P(u - w / 2 + (w * (i + 0.5)) / n, 0, out - 0.2); turned(s, rail, x, z, [[0.05, y + 0.14], [0.11, y + 0.36], [0.05, y + 0.66], [0.07, y + 0.9]], 6); } };
    const front = [-10.75, -7.35, -3.85, 3.85, 7.35, 10.75], side = Array.from({ length: 7 }, (_, i) => (i - 3) * 3.4);
    for (const [way, out, half, at] of [[SOUTH, b, a, front], [EAST, a, b, side], [WEST, a, b, side]]) {
      arcade(way, out, half, -0.5, up, at.map((u) => [u, way === SOUTH && abs(u) > 9 ? 2.5 : 2.6, 2.55]));
      arcade(way, out, half, up, eave, (way === SOUTH ? [...at.slice(0, 3), 0, ...at.slice(3)] : at).map((u) => [u, way === SOUTH && abs(u) > 9 ? 2.5 : 2.75, up + 3.05]));
      for (const u of at) railing(way, out, u, way === SOUTH && abs(u) > 9 ? 2.5 : 2.75, up);
      const P = WAYS[way]; for (const [y, w, h] of [[up, 0.3, 0.26], [eave - 0.12, 0.46, 0.3]]) s.bar(worn, P(-half - 0.05, y, out + 0.02), P(half + 0.05, y, out + 0.02), w, h);
    }
    panel(s, white, NORTH, b, [[-a, -0.5], [a, -0.5], [a, eave], [-a, eave]]);
    s.box(white, 0, 0, 2 * a - 0.9, 2 * b - 0.9, up - 0.28, up); s.box("tiles #a05a45", 0, 0, 2 * a, 2 * b, -0.5, PAVE);
    // The rooms inside the arcades.
    const core = [-a + deep, a - deep, -b + 0.1, b - deep]; block(s, white, core, 0, eave);
    const doors = (way, out, u, y) => { panel(s, door, way, out + 0.02, square(u, 1.5, y, y + 2.5)); for (const k of [-1, 1]) panel(s, "paint #4a5f63", way, out + 0.03, square(u + k * 0.35, 0.44, y + 1.15, y + 2.3)); };
    for (const y of [PAVE, up]) {
      for (const u of [-7.35, -3.85, 3.85, 7.35]) doors(SOUTH, b - deep, u, y); panel(s, DARK, SOUTH, b - deep + 0.02, square(0, 1.8, y, y + 2.6));
      for (const way of [EAST, WEST]) for (const i of [-2, 0, 2]) doors(way, a - deep, i * 3.4 + (way === EAST ? deep / 2 : -deep / 2), y);
    }
    // Low roofs over the arcades, and two gables behind.
    const lean = { y0: eave + 0.05, y1: eave + 0.75, tile, roll, under: worn, drop: 0.12, curve: 1, gap: 0.6, back: 0.4 };
    slope(s, SOUTH, { ...lean, a0: a + 0.2, o0: b + 0.3, a1: a - deep, o1: b - deep }); for (const way of [EAST, WEST]) slope(s, way, { ...lean, a0: b + 0.3, o0: a + 0.2, a1: b - deep, o1: a - deep });
    slope(s, NORTH, { ...lean, a0: a + 0.2, o0: b + 0.3, a1: a - deep, o1: b - deep });
    for (const x of [-5.07, 5.07]) { const g = gabled(2 * b - 2 * deep + 2.4, 9.3, eave + 0.65, eave + 2.35, { tile, roll, wall: null, over: 0.35, side: 0.1, sag: 0, tip: 0.01, tall: 0.18, up: 0, cap: tile, under: worn, band: null }); for (const [way, k] of [[EAST, 1], [WEST, -1]]) panel(g, worn, way, b - deep + 1.05, [[-4.65, eave - 0.2], [4.65, eave - 0.2], [4.65, eave + 0.6], [0, eave + 2.2], [-4.65, eave + 0.6]]), void k; put(s, g, x, 0, 90); s.box(worn, x, b - deep + 1.12, 0.8, 0.08, eave + 0.95, eave + 1.6); }
    // The porch, its arch and the stairs.
    const z1 = b + 2.6; block(s, white, [-2.3, 2.3, b - 0.4, z1 - 0.05], -0.5, up);
    arcade(SOUTH, z1, 2.35, up, eave + 0.55, [[0, 3.1, up + 3.3]]);
    for (const [x, way] of [[2.35, EAST], [-2.35, WEST]]) { const u = way === EAST ? -(b + 1.25) : b + 1.25, line = (w) => [[u - 1.45, up], [u - w, up], ...Array.from({ length: 9 }, (_, i) => { const t = PI - (i / 8) * PI; return [u + w * cos(t), up + 2.6 + w * sin(t)]; }), [u + w, up], [u + 1.45, up], [u + 1.45, eave + 0.55], [u - 1.45, eave + 0.55]]; panel(s, white, way, abs(x), line(0.75)); railing(way, abs(x) + 0.1, u, 1.5, up); }
    block(s, worn, [-2.55, 2.55, b - 0.2, z1 + 0.2], eave + 0.5, eave + 0.8); block(s, white, [-2.35, 2.35, b - 0.4, z1 - 0.4], eave - 0.2, eave + 0.5);
    s.box(worn, 0, z1 - 0.6, 0.7, 0.7, eave + 0.8, eave + 1.7); s.bar(DARK, [0, eave + 1.7, z1 - 0.6], [0, eave + 3.1, z1 - 0.6], 0.06, 0.06); for (const [x, z] of [[0.6, 0], [0, 0.6]]) s.bar(DARK, [-x, eave + 2.4, z1 - 0.6 - z], [x, eave + 2.4, z1 - 0.6 + z], 0.05, 0.05);
    steps(s, GRAY, 0, z1, 2.3, 5.2, 0, up, { wall: worn, over: 0.15, side: 0.35 });
    for (const k of [-1, 1]) { const x = k * 1.32; s.bar(sea, [x, up + 0.95, z1 + 0.1], [x, 0.95, z1 + 5.2], 0.2, 0.12); for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11; turned(s, rail, x, mix(z1 + 0.1, z1 + 5.2, t), [[0.05, mix(up, 0, t) + 0.2], [0.1, mix(up, 0, t) + 0.45], [0.05, mix(up, 0, t) + 0.9]], 6); } s.box(GRAY, x, z1 + 5.45, 0.42, 0.42, -0.3, 1.35); }
    return turn(s, 5.3);
  },
  // The former martial arts hall beside the Confucius Temple: a cream hall on a gray base, with a big gray roof, a gable over the front and a curved porch. Around 22.990595, 120.203440.
  "martial-arts-hall"() {
    const s = shape(), cream = "plaster #dcc68e", base = "ashlar #9a9382", gray = { tile: "roof #6b6963", roll: "roof #87847c", under: "paint #7d6a45", cap: "roof #5d5b56" }, rail = "plaster #cfccc0", white = "plaster #d9d9d2", glass = "paint #3a3a37", W = 16.9, B = 12, y0 = 2.7, eave = 7.9;
    block(s, base, [-W, W, -B, B], -0.8, y0); block(s, cream, [-W, W, -B, B], y0, eave + 0.25); block(s, base, [-9, 8.4, -16.2, -B], -0.8, 3.2); block(s, cream, [-8.6, 8, -15.8, -B], 3.2, 5.6); block(s, gray.cap, [-9.2, 8.6, -16.4, -B], 5.6, 5.9);
    // The balcony on the front and on both ends, on brackets.
    for (const box of [[-W - 1.6, -5, B, B + 1.5], [5, W + 1.6, B, B + 1.5], [-W - 1.6, -W, -5, B], [W, W + 1.6, -5, B]]) block(s, rail, box, y0 - 0.35, y0);
    for (const [a, b] of [[[-W - 1.5, B + 1.4], [-4.6, B + 1.4]], [[4.6, B + 1.4], [W + 1.5, B + 1.4]], [[-W - 1.5, -5], [-W - 1.5, B + 1.4]], [[W + 1.5, -5], [W + 1.5, B + 1.4]]]) { for (const y of [0.3, 0.62, 0.95]) s.bar(rail, [a[0], y0 + y, a[1]], [b[0], y0 + y, b[1]], 0.1, 0.1); const n = whole(hypot(b[0] - a[0], b[1] - a[1]) / 1.6); for (let i = 0; i <= n; i++) { const [x, z] = [mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]; s.box(rail, x, z, 0.14, 0.14, y0 - 0.1, y0 + 1.02); } }
    // Posts, beams and windows in the walls.
    const side = (way, out, half, skip = 0) => { const n = whole((2 * half) / 2.8), w = (2 * half) / n, P = WAYS[way]; for (const y of [y0 + 0.15, y0 + 3.1, y0 + 4.6]) s.bar(cream, P(-half, y, out + 0.05), P(half, y, out + 0.05), 0.14, 0.26);
      for (let i = 0; i <= n; i++) s.bar(cream, P(-half + i * w, y0, out + 0.08), P(-half + i * w, eave + 0.15, out + 0.08), 0.34, 0.2);
      for (let i = 0; i < n; i++) { const u = -half + (i + 0.5) * w; if (abs(u) < skip) continue; for (const v of [-0.55, 0.55]) panel(s, glass, way, out + 0.03, square(u + v, 0.85, y0 + 0.4, y0 + 2.85)); panel(s, glass, way, out + 0.03, square(u, 1.9, y0 + 3.4, y0 + 4.2)); panel(s, "paint #c9cac4", way, out + 0.03, square(u, 1.7, 0.8, 2)); } };
    side(SOUTH, B, W, 3.6); side(NORTH, B, W, 9.5); side(EAST, W, B); side(WEST, W, B);
    put(s, hipped(W + 1.9, B + 1.9, eave, 13.8, { ...gray, cut: 0.45, lift: 0.5, tip: 0.35, tall: 0.55, up: 0.1, back: 1.8, face: white, trim: white, band: null }));
    // The gable over the front, and the porch with its curved roof.
    { const g = gabled(8, 9.4, 9.3, 12.9, { ...gray, wall: null, over: 0.4, side: 0.1, sag: 0.1, tip: 0.35, tall: 0.45, up: 0.05, band: null }); panel(g, white, EAST, 3.5, [[-4.3, 9.4], [4.3, 9.4], [0, 12.7]]); panel(g, glass, EAST, 3.55, [[-2, 9.9], [2, 9.9], [0.6, 11.3], [-0.6, 11.3]]); for (const k of [-1, 1]) g.bar(white, [3.9, 9.35, k * 4.9], [3.9, 12.75, 0], 0.16, 0.5); put(s, g, 0, 8.4, -90); }
    const z0 = B, z1 = B + 5; block(s, rail, [-4.2, 4.2, z0, z1], -0.6, y0); for (const x of [-3.6, -2.7, 2.7, 3.6]) for (const z of [z1 - 0.6, z1 - 2.4]) s.box(cream, x, z, 0.34, 0.34, y0, 6.4);
    panel(s, DARK, SOUTH, B + 0.12, square(0, 4.6, y0, y0 + 2.9)); block(s, cream, [-4, 4, z1 - 0.8, z1 - 0.4], 5.9, 6.6);
    for (const k of [-1, 1]) block(s, rail, [k < 0 ? -4.2 : 2.3, k < 0 ? -2.3 : 4.2, z1 - 0.3, z1], y0, y0 + 0.9);
    { const n = 14, h = (u) => 6.5 + 1.75 * cos(min(1, abs(u) / 3.4) * PI * 0.5) ** 1.5 + 0.35 * max(0, abs(u) - 3.4), us = Array.from({ length: n + 1 }, (_, i) => -5.2 + (10.4 * i) / n), copper = "roof #7f8c78"; for (let i = 0; i < n; i++) { const [u, v] = [us[i], us[i + 1]], [a, b] = [h(u), h(v)], z = z1 + 0.8, back = B - 0.6; s.quad(copper, [u, a, z], [v, b, z], [v, b, back], [u, a, back]); s.quad(gray.cap, [u, a - 0.4, z], [v, b - 0.4, z], [v, b, z], [u, a, z]); s.quad(cream, [v, b - 0.4, z], [u, a - 0.4, z], [u, a - 0.4, back], [v, b - 0.4, back]); if (abs(u + v) < 7) s.quad(cream, [u, 6.4, z1 - 0.2], [v, 6.4, z1 - 0.2], [v, b - 0.35, z1 - 0.2], [u, a - 0.35, z1 - 0.2]); } }
    steps(s, rail, 0, z1, 4.4, 2.8, 0, y0, { side: 0.5, over: 0.5 });
    return s;
  },
  // The Matsu temple beside the old fort: a front hall under two green roofs between two small towers, and a plain hall behind. The middle of its front is at 23.000594, 120.160710, and it looks east-southeast.
  "anping-matsu-temple"() {
    const h = shape(), r = { tile: "roof #3a8a74", roll: "roof #62ab93", cap: "roof #b9b49a", under: "paint #8a3f36", band: "paint #a5483d" }, stone = "ashlar #72756c", red = "paint #96392f", gold = "paint #b48a3f", white = "plaster #d8d8d0", cream = "plaster #d9cba4";
    // One floor of stone with a balustrade on top, on the map's outline.
    const line = [[-14.8, 0], [14.8, 0], [15.2, -25.4], [8, -33.6], [-6.4, -34.8], [-14.6, -28]]; walls(h, stone, line, -0.8, 4.6); floor(h, "stone #a59f92", line, 4.6); block(h, STONE, [-9, 9, -1, 1.6], -0.5, 0.35);
    for (const [a, b] of [[[-14.6, -0.2], [-8.4, -0.2]], [[8.4, -0.2], [14.6, -0.2]], [[14.6, -0.2], [15, -9]], [[-14.6, -0.2], [-14.5, -9]]]) { h.bar(white, [a[0], 5.45, a[1]], [b[0], 5.45, b[1]], 0.22, 0.16); h.bar(white, [a[0], 4.72, a[1]], [b[0], 4.72, b[1]], 0.3, 0.2); const n = whole(hypot(b[0] - a[0], b[1] - a[1]) / 0.8); for (let i = 0; i <= n; i++) h.box(white, mix(a[0], b[0], i / n), mix(a[1], b[1], i / n), i % 3 ? 0.12 : 0.26, i % 3 ? 0.12 : 0.26, 4.6, i % 3 ? 5.45 : 5.7); }
    for (const k of [-1, 1]) for (const u of [9.8, 12.9]) panel(h, "ashlar #5f625a", SOUTH, 0.04, square(k * u, 2.3, 0.6, 3.7));
    // The front hall: a deep porch with four carved columns, drawn plain, and two roofs with dragons.
    { const f = shape(); block(f, red, [-6.8, 6.8, -7, -1.2], 4.4, 7.2); block(f, DARK, [-7, 7, -0.7, 0.12], 0.4, 4.7); for (const x of [-7.4, 7.4]) block(f, stone, [x - 0.6, x + 0.6, -1, 1.3], -0.5, 5); for (const x of [-2.9, 2.9]) { turned(f, STONE, x, 1, [[0.62, 0.35], [0.62, 0.75], [0.4, 0.95], [0.42, 4.6], [0.55, 4.8]], 10); f.box(red, x, 1, 0.5, 0.5, 4.7, 5.6); }
      for (const [x, w] of [[0, 3], [-4.9, 2], [4.9, 2]]) for (const k of [-1, 1]) f.box(gold, x + k * w / 2, 0.2, 0.3, 0.16, 0.4, 3.6); block(f, gold, [-7.6, 7.6, 0.6, 1.2], 4.75, 5.5); block(f, red, [-7.6, 7.6, 0.3, 0.6], 4.6, 5.9);
      { const g = shape(); skirt(g, [8.4, 5.4], [5.4, 2.7], 5.7, 7, { ...r, lift: 0.45, back: 0.9 }); put(f, g, 0, -3.2); } put(h, f, 0, 0); }
    { const f = gabled(10.4, 6, 7.5, 9.5, { ...r, wall: cream, over: 1, side: 0.7, tip: 1.2, tall: 0.6, up: 0.6 }); block(f, red, [-5.1, 5.1, -2.9, 2.9], 6.4, 7.7); block(f, gold, [-5.2, 5.2, 2.9, 3], 7.1, 7.6); pagoda(f, 10, 0.8); for (const k of [-1, 1]) { dragon(f, k * 4.4, 10.5, -k, 1); dragon(f, k * 5.4, 8.2, -k, 0.6); } put(h, f, 0, -3.2); }
    // The two towers.
    for (const k of [-1, 1]) { const f = shape(), P = (R, y) => round(R, y, 6); f.skin(cream, [P(1.5, 4.6), P(1.5, 7.2)]); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; turned(f, red, 2.1 * cos(a), 2.1 * sin(a), [[0.15, 4.6], [0.14, 7.1]], 6); } crown(f, 6, 2.7, 7, 1.3, 7.9, { lift: 0.35, tile: r.tile, roll: r.roll }); f.skin(red, [P(1.25, 7.6), P(1.25, 8.9)]); crown(f, 6, 2.1, 8.8, 0.15, 10.2, { lift: 0.4, tile: r.tile, roll: r.roll }); turned(f, gold, 0, 0, [[0.18, 10.1], [0.3, 10.5], [0.1, 10.9], [0.02, 11.3]], 8); put(h, f, k * 11.4, -3.4); }
    // The hall behind, which no photo shows, in the same colors and without detail.
    { const f = gabled(15, 11, 6.8, 10, { ...r, wall: cream, over: 1, side: 0.6, tip: 0.9 }); block(f, red, [-7.5, 7.5, -5.5, 5.5], 4.6, 7); put(h, f, 0, -20); }
    return turn(h, 60.7);
  },
};

/** Landmarks on a slope: everything that ends just under the ground goes further down, so that no wall or step hangs on the low side. */
const DEEPER = ["confucius", "minglun-hall", "wenchang-pavilion", "gate-of-rites", "east-gate", "west-gate", "entrance-hall", "martial-arts-hall", "grand-matsu-temple", "martial-temple", "chihkan-tower", "penghu-academy"];
const deepen = (s) => { for (const p of s.sets.values()) for (let i = 1; i < p.length; i += 3) if (p[i] < -0.2) p[i] = -1.8; };
const [out, ...names] = process.argv.slice(2);
if (!out) throw new Error("Say where to put the models");
mkdirSync(out, { recursive: true });
for (const name of names.length ? names : Object.keys(LANDMARKS)) { const s = LANDMARKS[name](); if (DEEPER.includes(name)) deepen(s); writeFileSync(join(out, `${name}.glb`), glb(s)); if (process.env.COUNT) console.log(name, [...s.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles"); }
