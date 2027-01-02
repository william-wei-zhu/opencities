// Roofs, railings and halls in northern Chinese palace style, as at the temples of Sun Moon Lake. Drawn in meters: east, up, south, with every front facing south. See sun-moon-lake.mjs.
import { plus, rect, round, shape as made, sub } from "./tools.mjs";

const { PI, sin, cos, abs, max, ceil, hypot } = Math;
export const TILE = "slate #c98434", TILE_DEEP = "slate #b06d28", RED = "paint #a03328", DEEP = "paint #7c241f", WHITE = "stone #ece9e1", STONE = "stone #8e938f", GRAY = "ashlar #6a736f", TEAL = "paint #4f7f78", GOLD = "paint #c99a3a", DARK = "paint #2f2a28", PAVING = "stone #b9b2a2", BLUE = "paint #56779a";
const mix = (a, b, t) => a + (b - a) * t;

/** A loop of points around a rectangle, counterclockwise from above, with corners that rise by `lift`. */
function loop(x, z, hw, hd, y, lift, n = 7) {
  if (!detail.on) n = min1(n, 4);
  const out = [], C = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (let k = 0; k < 4; k++) { const [a, b] = [C[k], C[(k + 1) % 4]]; for (let i = 0; i < n; i++) { const t = i / n; out.push([x + mix(a[0], b[0], t) * hw, y + lift * abs(2 * t - 1) ** 4, z + mix(a[1], b[1], t) * hd]); } }
  return out;
}
const RIBS = 0.75;
/** Turned off for the light shape: ribs, posts and brackets would only be simplified away. */
export const detail = { on: true };
/** Triangles by material, as in tools.mjs. Bars show their outside, so they don't look dark in sunlight. */
export function shape() { const s = made(), bar = s.bar; s.bar = (m, a, b, w, h) => bar(m, b, a, -w, h ?? w); return s; }

/** A palace roof. `w` and `d` are the eaves' size, `eave` and `ridge` the heights, `long` the ridge's length. Hipped to a third of its height, then a gable at each end. With `skirt`, it stops at walls of that size, as a lower roof does. */
export function roof(s, x, z, w, d, eave, ridge, { long = w * 0.6, lift = 0.8, skirt = null, tile = TILE, deep = TILE_DEEP, under = RED, edge = "slate #a85a2a", beasts = true, gable = DEEP, rib = true, n = 7 } = {}) {
  const hw = w / 2, hd = d / 2, high = ridge - eave;
  // Both slopes sag: steep at the top, flat at the eaves.
  const inner = skirt ? [skirt[0] / 2, skirt[1] / 2] : [long / 2, 0], rise = (t) => high * t ** 1.45, G = skirt ? 1 : 0.42;
  const half = (t) => skirt ? [mix(hw, inner[0], t), mix(hd, inner[1], t)] : [t < G ? mix(hw, inner[0], t / G) : inner[0], mix(hd, 0, t)];
  const T = !detail.on ? [0, G / 2, G] : skirt ? [0, 0.35, 0.7, 1] : [0, 0.14, 0.28, G], ring = (t, dy = 0) => loop(x, z, ...half(t), eave + 0.28 + rise(t) + dy, lift * max(0, 1 - t * (skirt ? 0.8 : 2)) ** 1.6, n);
  s.skin(under, [loop(x, z, hw - 1.5, hd - 1.5, eave - 0.45, 0, n), loop(x, z, hw - 0.1, hd - 0.1, eave, lift, n)], { cap: false, base: true });
  s.skin(edge, [loop(x, z, hw - 0.1, hd - 0.1, eave, lift, n), loop(x, z, hw, hd, eave + 0.28, lift, n)], { cap: false });
  s.skin(tile, T.map((t) => ring(t)), { cap: false });
  const corner = T.map((t) => { const [a, b] = half(t); return [a, eave + 0.28 + rise(t) + lift * max(0, 1 - t * (skirt ? 0.8 : 2)) ** 1.6, b]; });
  rib &&= detail.on;
  if (rib) {
    // A rib runs straight up the slope, so it starts at the eaves or at the hip.
    for (const [side, len, dep, far] of [[0, hw, hd, inner[0]], [1, hd, hw, skirt ? inner[1] : mix(hd, 0, G)]]) for (const k of [-1, 1]) {
      const m = Math.round((2 * len) / RIBS);
      for (let i = 1; i < m; i++) {
        const u = -len + (2 * len * i) / m, from = abs(u) <= far ? G : G * (len - abs(u)) / max(0.01, len - far); if (from < 0.08) continue;
        const spot = (t) => { const v = half(t)[side ? 0 : 1], share = abs(u) / half(t)[side ? 1 : 0], y = eave + 0.3 + rise(t) + lift * max(0, 1 - t * (skirt ? 0.8 : 2)) ** 1.6 * share ** 4; return side ? [x + k * v, y, z + u] : [x + u, y, z + k * v]; };
        for (let j = 0; j < 2; j++) s.bar(deep, spot((from * j) / 2), spot((from * (j + 1)) / 2), 0.2, 0.14);
      }
    }
  }
  if (detail.on) for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    for (let i = 0; i + 1 < corner.length; i++) s.bar(deep, [x + a * corner[i][0], corner[i][1] + 0.12, z + b * corner[i][2]], [x + a * corner[i + 1][0], corner[i + 1][1] + 0.12, z + b * corner[i + 1][2]], 0.34, 0.42);
    if (beasts && detail.on) for (let i = 0; i < 4; i++) { const t = 0.03 + i * 0.05, [p, q] = half(t), y = eave + 0.5 + rise(t) + lift * max(0, 1 - t * (skirt ? 0.8 : 2)) ** 1.6; s.box(tile, x + a * p, z + b * q, 0.22, 0.22, y, y + 0.5); }
  }
  if (skirt) { s.skin(deep, [loop(x, z, inner[0] + 0.25, inner[1] + 0.25, ridge + 0.2, 0, 1), loop(x, z, inner[0] + 0.1, inner[1] + 0.1, ridge + 0.6, 0, 1)]); return; }
  const top = [G, 0.6, 0.8, 1], at = (t, side) => [eave + 0.28 + rise(t), side * mix(hd, 0, t)];
  for (let j = 0; j < 3; j++) for (const k of [-1, 1]) {
    const [[ya, za], [yb, zb]] = [at(top[j], k), at(top[j + 1], k)], e = inner[0] + 0.5, q = [[x - e, ya, z + za], [x + e, ya, z + za], [x + e, yb, z + zb], [x - e, yb, z + zb]];
    if (k > 0) s.quad(tile, ...q); else s.quad(tile, ...[...q].reverse());
    if (rib) { const m = Math.round((2 * e) / RIBS); for (let i = 1; i < m; i++) { const u = x - e + (2 * e * i) / m; s.bar(deep, [u, ya + 0.02, z + za], [u, yb + 0.02, z + zb], 0.2, 0.14); } }
    for (const c of [-1, 1]) { s.bar(deep, [x + c * e, ya + 0.1, z + za], [x + c * e, yb + 0.1, z + zb], 0.36, 0.44); const g = x + c * (inner[0] - 0.05), t = [[g, at(G, 1)[0] - 0.05, z + za], [g, at(G, 1)[0] - 0.05, z + zb], [g, yb, z + zb], [g, ya, z + za]]; if (c * k > 0) s.quad(gable, ...t); else s.quad(gable, ...[...t].reverse()); }
  }
  // The ridge, with a curled tail at each end.
  const e = inner[0] + 0.5; s.box(tile, x, z, 2 * e, 0.5, ridge + 0.1, ridge + 0.85); s.box(deep, x, z, 2 * e + 0.1, 0.64, ridge + 0.78, ridge + 0.98);
  for (const c of [-1, 1]) { s.box(tile, x + c * (e - 0.35), z, 0.8, 0.6, ridge + 0.1, ridge + 1.5); s.box(tile, x + c * (e - 0.05), z, 0.5, 0.5, ridge + 1.45, ridge + 1.95); }
}

/** A square roof that ends in a point, with a gilded finial. */
export function pointed(s, x, z, w, eave, peak, { lift = 0.7, tile = TILE, deep = TILE_DEEP, under = RED, edge = "slate #a85a2a", finial = 2.4 } = {}) {
  const T = detail.on ? [0, 0.25, 0.5, 0.75, 0.97] : [0, 0.4, 0.97], high = peak - eave, L = (t) => lift * max(0, 1 - 1.4 * t) ** 1.6, half = (t) => (w / 2) * (1 - t);
  s.skin(under, [loop(x, z, w / 2 - 1.2, w / 2 - 1.2, eave - 0.4, 0), loop(x, z, w / 2 - 0.1, w / 2 - 0.1, eave, lift)], { cap: false, base: true });
  s.skin(edge, [loop(x, z, w / 2 - 0.1, w / 2 - 0.1, eave, lift), loop(x, z, w / 2, w / 2, eave + 0.25, lift)], { cap: false });
  s.skin(tile, T.map((t) => loop(x, z, half(t), half(t), eave + 0.25 + high * t ** 1.45, L(t))));
  const m = detail.on ? Math.round(w / RIBS) : 0;
  for (const [cx, cz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let i = 1; i < m; i++) { const u = -w / 2 + (w * i) / m, from = 1 - abs(u) / (w / 2); if (from < 0.1) continue; const spot = (t) => { const v = half(t), y = eave + 0.27 + high * t ** 1.45 + L(t) * (abs(u) / v) ** 4; return cx ? [x + cx * v, y, z + u] : [x + u, y, z + cz * v]; }; const a = min1(from, 0.95); s.bar(deep, spot(0), spot(a / 2), 0.2, 0.14); s.bar(deep, spot(a / 2), spot(a), 0.2, 0.14); }
  if (detail.on) for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) for (let i = 0; i + 1 < T.length; i++) { const p = (t) => [x + a * half(t), eave + 0.37 + high * t ** 1.45 + L(t), z + b * half(t)]; s.bar(deep, p(T[i]), p(T[i + 1]), 0.32, 0.4); }
  turned(s, tile, x, z, [[0.55, peak - 0.1], [0.6, peak + 0.4], [0.3, peak + 0.7]], 10); turned(s, GOLD, x, z, [[0.42, peak + 0.65], [0.45, peak + 1.05], [0.18, peak + 1.3], [0.26, peak + 1.6], [0.04, peak + finial]], 10);
}
const min1 = Math.min;
/** Anything round that stands upright: pairs of radius and height. */
export const turned = (s, m, x, z, list, n = 10) => s.skin(m, (detail.on || list.length < 3 ? list : [list[0], list[list.length >> 1], list.at(-1)]).map(([r, y]) => round(r, y, detail.on ? n : 6, x, z)), { base: true });

/** A railing of white marble, or of `m`, along a line of [x, height, z] points: posts with round heads, and panels between them. */
export function railing(s, line, { m = WHITE, apart = 1.9, tall = 1, post = 0.24, last = true } = {}) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], long = hypot(b[0] - a[0], b[2] - a[2]), n = max(1, Math.round(long / apart)), at = (t, y) => [mix(a[0], b[0], t), mix(a[1], b[1], t) + y, mix(a[2], b[2], t)];
    if (!detail.on) { slab(s, m, at(0, 0.02), at(1, 0.02), 0.15, tall * 0.95); continue; }
    slab(s, m, at(0, 0.02), at(1, 0.02), 0.13, tall * 0.6); slab(s, m, at(0, tall * 0.76), at(1, tall * 0.68), 0.17, tall * 0.16);
    for (let k = 0; k <= n; k++) { if (k === n && !(last && i + 2 === line.length)) continue; const [x, y, z] = at(k / n, 0); s.box(m, x, z, post, post, y - 0.05, y + tall * 1.05); turned(s, m, x, z, [[post * 0.62, y + tall * 1.05], [post * 0.66, y + tall * 1.4], [post * 0.3, y + tall * 1.5]], 6); }
  }
}
/** An upright slab along a line that may climb, `tall` above it. */
export function slab(s, m, a, b, thick, tall) {
  const l = hypot(b[0] - a[0], b[2] - a[2]) || 1, o = [(-(b[2] - a[2]) / l) * thick / 2, 0, ((b[0] - a[0]) / l) * thick / 2], up = [0, tall, 0], p = (q, k, u) => plus(plus(q, o, k), up, u);
  for (const k of [1, -1]) { const q = [p(a, k, 0), p(b, k, 0), p(b, k, 1), p(a, k, 1)]; if (k > 0) s.quad(m, ...q); else s.quad(m, ...q.reverse()); }
  s.quad(m, p(a, 1, 1), p(b, 1, 1), p(b, -1, 1), p(a, -1, 1)); s.quad(m, p(a, -1, 0), p(b, -1, 0), p(b, 1, 0), p(a, 1, 0));
  s.quad(m, p(b, 1, 0), p(b, -1, 0), p(b, -1, 1), p(b, 1, 1)); s.quad(m, p(a, -1, 0), p(a, 1, 0), p(a, 1, 1), p(a, -1, 1));
}
/** Steps from a low front edge at `z0` up to a high back edge at `z1`, solid below. */
export function steps(s, m, x, z0, z1, wide, y0, y1, foot = y0 - 2, high = 0.17) {
  if (!detail.on) { const h = wide / 2, q = [[x - h, y0, z0], [x + h, y0, z0], [x + h, y1, z1], [x - h, y1, z1]], turn = z1 > z0; s.quad(m, ...(turn ? q.reverse() : q)); for (const k of [-1, 1]) { const u = x + k * h, e = [[u, foot, z0], [u, foot, z1], [u, y1, z1], [u, y0, z0]]; if (turn ? k < 0 : k > 0) s.quad(m, ...e); else s.quad(m, ...e.reverse()); } return; }
  const n = max(1, Math.round((y1 - y0) / high));
  for (let i = 0; i < n; i++) { const a = mix(z0, z1, i / n), b = z1, y = mix(y0, y1, (i + 1) / n), lo = i ? mix(y0, y1, i / n) - 0.02 : foot; const front = rect(x, a, wide, 0, 0)[0][2]; s.quad(m, [x - wide / 2, lo, front], [x + wide / 2, lo, front], [x + wide / 2, y, front], [x - wide / 2, y, front]); const c = mix(z0, z1, (i + 1) / n); s.quad(m, [x - wide / 2, y, a], [x + wide / 2, y, a], [x + wide / 2, y, c], [x - wide / 2, y, c]);
    for (const k of [-1, 1]) { const u = x + (k * wide) / 2, q = [[u, foot, a], [u, foot, c], [u, y, c], [u, y, a]]; if (z1 < z0 ? k > 0 : k < 0) s.quad(m, ...q); else s.quad(m, ...q.reverse()); } }
}
/** Brackets under the eaves: small painted blocks in two rows around a hall. */
export function brackets(s, x, z, w, d, y, tall = 0.8, m = TEAL, apart = 1.5) {
  s.box("paint #6b8f86", x, z, w, d, y, y + tall * 0.35);
  if (!detail.on) { s.box(m, x, z, w + 1.2, d + 1.2, y + tall * 0.35, y + tall); return; }
  for (const [long, off, side] of [[w, d / 2, 0], [d, w / 2, 1]]) { const n = max(2, Math.round(long / apart)); for (const k of [-1, 1]) for (let i = 0; i <= n; i++) { const u = -long / 2 + (long * i) / n, p = (o, a, b, y0, y1) => (side ? s.box(m, x + k * (off + o), z + u, a, b, y0, y1) : s.box(m, x + u, z + k * (off + o), b, a, y0, y1)); p(0.15, 0.5, 0.35, y + tall * 0.3, y + tall * 0.65); p(0.4, 0.9, 0.55, y + tall * 0.62, y + tall); } }
}
/** Doors, windows and columns along one side of a hall. The side faces `turn` quarter turns from south. */
export function front(s, x, z, w, off, y0, y1, bays, { turn = 0, column = RED, door = DEEP, panel = GRAY, porch = 1.6, r = 0.32, round: n = 8 } = {}) {
  const P = (u, v) => [[x + u, z + off + v], [x + off + v, z - u], [x - u, z - off - v], [x - off - v, z + u]][turn], box = (m, u, v, a, b, lo, hi) => { const [p, q] = P(u, v); s.box(m, p, q, turn % 2 ? b : a, turn % 2 ? a : b, lo, hi); }, bay = w / bays;
  if (!detail.on) { for (let i = 0; i < bays; i += 2) box(DARK, -w / 2 + bay * (i + 0.5), 0.05, bay * 0.6, 0.12, y0, y0 + (y1 - y0) * 0.7); if (porch > 1) for (let i = 0; i <= bays; i++) { const [p, q] = P(-w / 2 + bay * i, porch); s.box(column, p, q, r * 1.8, r * 1.8, y0, y1); } return; }
  for (let i = 0; i < bays; i++) { const u = -w / 2 + bay * (i + 0.5), h = y1 - y0; box(i % 2 === (bays >> 1) % 2 ? door : panel, u, 0.04, bay * 0.62, 0.12, y0, y0 + h * 0.68); box(DARK, u, 0.08, bay * 0.3, 0.1, y0, y0 + h * 0.62); box(GOLD, u, 0.06, bay * 0.66, 0.12, y0 + h * 0.68, y0 + h * 0.71); box(BLUE, u, 0.05, bay * 0.7, 0.1, y0 + h * 0.76, y0 + h * 0.92); }
  for (let i = 0; i <= bays; i++) { const [p, q] = P(-w / 2 + bay * i, porch); s.box(STONE, p, q, r * 2.7, r * 2.7, y0 - 0.02, y0 + 0.28); turned(s, column, p, q, [[r, y0 + 0.28], [r * 0.94, y1]], n); }
}
export { sub, sin, cos, PI, ceil, loop, mix };
