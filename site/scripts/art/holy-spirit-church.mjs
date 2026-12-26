// The Pauline church of the Holy Spirit on Długa in Warsaw: a white two-storey front with a pediment between two belfries, a long nave with a green roof, and lower aisles.
// The plan follows OpenStreetMap, and the heights of the roofs and towers follow GUGiK's 0.5 m surface model. The front, the windows and the helmets are drawn by eye from Commons photos.
//   node site/scripts/art/holy-spirit-church.mjs holy-spirit-church.glb
import { church } from "./church.mjs";
import { plus } from "./tools.mjs";

const WALL = "paint #ece7d9", TRIM = "paint #f6f2e7", LEDGE = "paint #ddd6c5", STONE = "stone #b9ae9c", CARVED = "stone #968d7f", ROOF = "copper #8fb3a0", GREEN = "copper #4f665c", DARK = "paint #2c2b2a", LEAD = "lead #4d5450";
const { hypot, cos, sin, PI } = Math, W = 22.9, M = W / 2, o = [-109.9, 1186.4], t = [-19.1, 12.6], at = [-119.4, 1192.8];
const c = church({ o, t, at }), { s, window, front, left, right, back, flat } = c;
// Every triangle here counts, because the far-away shape loads with the city. So blocks and strips leave out the sides that nobody can see.
const block = (P) => (m, u0, u1, d0, d1, y0, y1, ends = true) => { const [p, q] = [y0, y1].map((y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)]); p.forEach((v, i) => { const j = (i + 1) % 4; s.quad(m, v, p[j], q[j], q[i]); }); if (!ends) return; s.quad(m, ...q); if (y0 > 2) s.quad(m, ...p.reverse()); };
/** A strip that stands out from a wall: its face and its two sides, and with `ends` its top and bottom too. */
const strip = (m, wall, x0, x1, y0, y1, out, ends = true) => { const q = (...l) => s.quad(m, ...l.map((v) => wall(...v))); q([x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]); q([x1, y0, out], [x1, y0, 0], [x1, y1, 0], [x1, y1, out]); q([x0, y0, 0], [x0, y0, out], [x0, y1, out], [x0, y1, 0]); if (ends) { q([x0, y1, out], [x1, y1, out], [x1, y1, 0], [x0, y1, 0]); q([x0, y0, 0], [x1, y0, 0], [x1, y0, out], [x0, y0, out]); } };
const box = block(c.P);
/** A gilded ball, and a cross made of flat bars. */
const ball = (p, y, r) => c.turned("gold #c69a45", p, [[0.1, y - r], [r, y], [0.06, y + r]], 6), crossed = ([u, d], y, h) => { const m = "metal #3a3a36", w = front(d), v = back(d); for (const [x0, x1, y0, y1] of [[-0.05, 0.05, 0, h], [-0.24 * h, 0.24 * h, h * 0.63, h * 0.63 + 0.1]]) { flat(m, w, [[u + x0, y + y0], [u + x1, y + y0], [u + x1, y + y1], [u + x0, y + y1]]); flat(m, v, [[-u + x0, y + y0], [-u + x1, y + y0], [-u + x1, y + y1], [-u + x0, y + y1]]); } };
/** The same box on both halves of the front. */
const both = (m, u0, u1, ...v) => { box(m, u0, u1, ...v); box(m, W - u1, W - u0, ...v); }, pair = (m, d, u0, u1, ...v) => { strip(m, front(d), u0, u1, ...v); strip(m, front(d), W - u1, W - u0, ...v); };
/** A round or oval opening with a rim. */
const eye = (wall, x, y, w, h) => { const ring = (k) => Array.from({ length: 10 }, (_, i) => [x + (w + k) * cos((i / 5) * PI), y + (h + k) * sin((i / 5) * PI)]); flat(TRIM, (a, b) => wall(a, b, 0.05), ring(0.2)); flat(DARK, (a, b) => wall(a, b, 0.08), ring(0)); };
const oblong = (wall, m, x0, x1, y0, y1, out = 0.05) => flat(m, (a, b) => wall(a, b, out), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
/** A standing figure of a saint. */
const saint = (u, d, y, h, m = CARVED) => { c.turned(m, [u, d], [[0.25, 0], [0.18, 0.4], [0.22, 0.7], [0.07, 0.83], [0.1, 0.92], [0.03, 1]].map(([r, k]) => [r * h * 0.72, y + k * h]), 5); s.tri(m, c.P(u - h * 0.17, d - h * 0.05, y + h * 0.56), c.P(u, d - h * 0.21, y + h * 0.6), c.P(u, d - h * 0.1, y + h * 0.75)); s.tri(m, c.P(u, d - h * 0.21, y + h * 0.6), c.P(u + h * 0.17, d - h * 0.05, y + h * 0.56), c.P(u, d - h * 0.1, y + h * 0.75)); };
/** An opening with a round top and a rim, without the bars of a window. */
const arch = (wall, x, w, y0, y1, fill, rim = 0.25) => { for (const [m, k, out] of [[TRIM, rim, 0.05], [fill, 0, 0.09]]) flat(m, (a, b) => wall(a, b, out), [[x - w / 2 - k, y0 - k], [x + w / 2 + k, y0 - k], ...Array.from({ length: 7 }, (_, i) => [x + (w / 2 + k) * cos((i / 6) * PI), y1 - w / 2 + (w / 2 + k) * sin((i / 6) * PI)])]); };

// Front, lower storey. The middle stands a little forward of the towers.
box(WALL, 0, W, 0.2, 4.8, -2, 9.9); box(WALL, 5.2, W - 5.2, -0.1, 1, -2, 9.9);
both(STONE, -0.2, 5.2, -0.15, 4.9, -2, 2.1); box(STONE, 5, W - 5, -0.45, 1, -2, 2.1);
const LOW = [[0, 1.3, 0.2], [3, 3.95, 0.2], [5.3, 6.4, -0.1], [8.25, 9.15, -0.1]], UP = [[0.3, 1.2, 0.3], [3.1, 3.9, 0.3], [5.35, 6.25, 0], [8.3, 9.05, 0]];
for (const [a, b, d] of LOW) { pair(TRIM, d, a, b, 2.1, 9.9, 0.22, false); pair(TRIM, d, a - 0.12, b + 0.12, 8.5, 9.1, 0.34); }
/** A deep ledge over the whole front, which steps forward in the middle and runs round the towers. */
const ledge = (y, h, out, back = 4.9, e = 0) => { for (const [k, a, b] of [[0.55, 0, 0.5], [1, 0.5, 1]]) { const m = k === 1 ? TRIM : LEDGE; both(m, e - out * k, 5.4, 0.2 - out * k, back, y + h * a, y + h * b); box(m, 5.2 - out * k * 0.5, W - 5.2 + out * k * 0.5, -0.1 - out * k, 1.2, y + h * a, y + h * b); } };
ledge(9.8, 0.65, 0.95);
const f = front(-0.1), g = front(0.2);
for (const u of [2.15, W - 2.15]) { arch(g, u, 1.15, 4, 6.7, LEDGE); saint(u, -0.05, 4, 2.15);  }
// Door, its curved hood and the tablet over it
box(STONE, 10.05, 12.85, -0.3, 0, 1.9, 5.4); oblong(front(-0.3), DARK, 10.5, 12.4, 1.9, 4.65); box(LEDGE, 9.75, 13.15, -0.65, 0, 5.4, 5.7);
flat(LEDGE, front(-0.5), Array.from({ length: 9 }, (_, i) => [M + 1.65 * cos((i / 8) * PI), 5.7 + 0.85 * sin((i / 8) * PI)])); oblong(f, TRIM, M - 0.75, M + 0.75, 6.65, 7.75); oblong(f, DARK, M - 0.5, M + 0.5, 6.8, 7.6, 0.1);
// Terrace with stairs on both sides, Mary on her pedestal and two lanterns
box(STONE, 7.9, W - 7.9, -3.1, 0, -2, 1.1); box(STONE, 7.9, W - 7.9, -3.4, -3.05, -2, 1.95); box(LEDGE, 7.8, W - 7.8, -3.5, -2.95, 1.85, 2);
for (const k of [0, 1]) { const e = (u) => (k ? W - u : u); for (let i = 0; i < 5; i++) { const p = [e(5.8 + i * 0.42), e(8)].sort((a, b) => a - b); box(STONE, ...p, -2.9, 0, -2, (i + 1) * 0.22); } const q = [[5.7, -2], [8, -2], [8, 1.95], [5.7, 0.95]].map(([u, y]) => [e(u), y]); flat(STONE, front(-3.3), k ? [...q].reverse() : q); const r = q.map(([u, y]) => [-u, y]); flat(STONE, back(-2.95), k ? r : r.reverse()); s.bar(LEDGE, c.P(e(5.6), -3.15, 1), c.P(e(7.9), -3.15, 1.95), 0.45, 0.14); }
box(STONE, M - 0.55, M + 0.55, -3.5, -2.7, 2, 2.9); saint(M, -3.1, 2.9, 2.5, "stone #cbbfa8");
for (const u of [M - 1.5, M + 1.5]) { c.turned(LEAD, [u, -3.2], [[0.1, 2], [0.06, 4]], 4); c.turned("lamp #f3e6bd", [u, -3.2], [[0.12, 4], [0.24, 4.6]], 4); c.turned(LEAD, [u, -3.2], [[0.3, 4.6], [0.03, 4.95]], 4); }

// Front, upper storey
both(WALL, 0.3, 5.4, 0.3, 4.75, 10.4, 19); box(WALL, 5.25, W - 5.25, 0, 1.2, 10.4, 19);
for (const [a, b, d] of UP) { pair(TRIM, d, a - 0.05, b + 0.05, 10.4, 12.6, 0.25, false); pair(LEDGE, d, a - 0.15, b + 0.15, 12.6, 12.9, 0.35); pair(TRIM, d, a, b, 12.9, 18.6, 0.2, false); pair(CARVED, d, a - 0.08, b + 0.08, 17.2, 17.65, 0.3); }
ledge(18.5, 0.95, 0.8, 4.85, 0.3); pair(LEDGE, 0.3, 0.3, 5.3, 12.65, 12.85, 0.15); strip(LEDGE, front(0), 5.3, W - 5.3, 12.65, 12.85, 0.15);
const h = front(0), k = front(0.3);
flat(TRIM, (a, b) => h(a, b, 0.05), [[M - 1.75, 13], [M + 1.75, 13], [M + 1.75, 17], ...[1, 0.5, 0, -0.5, -1].map((e) => [M + 1.4 * e, 17.3 - 0.3 * e * e]), [M - 1.75, 17]]); flat("glass #2f3f5c", (a, b) => h(a, b, 0.09), [[M - 1.35, 13.1], [M + 1.35, 13.1], ...[1, 0.5, 0, -0.5, -1].map((e) => [M + 1.35 * e, 16.65 - 0.4 * e * e])]);
for (const e of [-0.45, 0.45]) oblong(h, DARK, M + e - 0.04, M + e + 0.04, 13.1, 16.5, 0.12); for (const y of [14.1, 15.2]) oblong(h, DARK, M - 1.35, M + 1.35, y - 0.04, y + 0.04, 0.12);
/** A recess with balusters. */
const rail = (wall, x, w, y0, y1, n) => { oblong(wall, CARVED, x - w / 2, x + w / 2, y0, y1, 0.04); for (let i = 0; i < n; i++) { const m = x - w / 2 + ((i + 0.5) * w) / n, r = (w / n) * 0.3; flat(TRIM, (a, b) => wall(a, b, 0.1), [[m - r * 0.8, y0], [m + r * 0.8, y0], [m + r * 0.5, y1], [m - r * 0.5, y1]]); } };
rail(h, M, 3.7, 11.25, 12.4, 10);
for (const u of [7.35, W - 7.35]) { arch(h, u, 0.95, 13.9, 16.1, LEDGE); saint(u, -0.12, 13.9, 1.8); strip(TRIM, h, u - 0.8, u + 0.8, 13.6, 13.85, 0.3); flat(TRIM, front(-0.2), [1, 0.5, 0, -0.5, -1].map((e) => [u + 0.7 * e, 16.75 + 0.4 * (1 - e * e)])); }
// Pediment
const A = [4.4, 19.45], T = [M, 24.75], B = [W - 4.4, 19.45];
s.tri(WALL, c.P(...[A[0], 0.15], A[1]), c.P(B[0], 0.15, B[1]), c.P(T[0], 0.15, T[1])); s.tri(WALL, c.P(B[0], 1, B[1]), c.P(A[0], 1, A[1]), c.P(T[0], 1, T[1]));
// Its sloping ledges, in two steps, with a strip of roof on top
for (const [m, d, low, high] of [[LEDGE, -0.12, 0.75, 1.15], [TRIM, -0.4, 0.05, 0.75]]) for (const k of [0, 1]) {
  const e = (u) => (k ? W - u : u), q = (...l) => s.quad(m, ...(k ? l.reverse() : l).map(([u, y, z]) => c.P(e(u), z, y))), x = A[0] - 0.4, y = A[1] + 0.1, top = T[1] + 0.35;
  q([x + low * 1.7, y, d], [M, top - high, d], [M, top - low, d], [x, y + 0.02, d]); q([x + high * 1.7, y, 0.15], [M, top - high, 0.15], [M, top - high, d], [x + high * 1.7, y, d]);
  if (d < -0.3) for (const [a, b] of [[-0.5, 1.2]]) s.quad(ROOF, ...[[x - 0.1, y, a], [M, top, a], [M, top, b], [x - 0.1, y, b]].map(([u, h, z]) => c.P(e(u), z, h))[k ? "slice" : "reverse"]()), q([x - 0.1, y, a], [M, top - 0.12, a], [M, top, a], [x - 0.1, y + 0.05, a]);
}
eye(front(0.15), M, 20.35, 0.42, 0.34); box(LEAD, M - 0.5, M + 0.5, 0.2, 1.3, 24.4, 25.7); crossed([M, 0.75], 25.7, 1.7);

// The two belfries
const eight = (m, [u, d], list) => s.skin(m, list.map(([r, y, f = 0.586]) => { const q = r * (1 - f); return [[-q, -r], [q, -r], [r, -q], [r, q], [q, r], [-q, r], [-r, q], [-r, -q]].map(([a, b]) => c.P(u + a, d + b, y)); }), { base: true });
for (const x of [2.4, W - 2.4]) {
  const p = [x, 2.4], sides = (q) => [[front(p[1] - q), x], [right(x + q), p[1]], [back(p[1] + q), -x], [left(x - q), -p[1]]], outer = x < M ? 3 : 1;
  for (const i of [0, outer]) { const [wall, m] = sides(2.1)[i]; eye(wall, m, 16.4, 0.36, 0.26); oblong(wall, TRIM, m - 0.75, m + 0.75, 12.4, 14.75); oblong(wall, DARK, m - 0.52, m + 0.52, 12.4, 14.5, 0.1); rail(wall, m, 1.25, 11.3, 12, 4); }
  for (const d of [0.3, 3.85]) { const [wall, k] = x < M ? [left(0.3), -1] : [right(W - 0.3), 1], e = [k * d, k * (d + 0.85)].sort((a, b) => a - b); strip(TRIM, wall, ...e, 10.4, 18.6, 0.2, false); strip(CARVED, wall, e[0] - 0.08, e[1] + 0.08, 17.2, 17.65, 0.3); }
  for (const [wall, m] of sides(2)) oblong(wall, WALL, m - 2, m + 2, 19.5, 24.1, 0); box(TRIM, x - 2.2, x + 2.2, 0.2, 4.6, 19.4, 19.9);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const e = (m, r, y0, y1) => box(m, x + a * 1.6 - r, x + a * 1.6 + r, p[1] + b * 1.6 - r, p[1] + b * 1.6 + r, y0, y1, false); e(TRIM, 0.52, 19.9, 24.2); } for (const [wall, m] of sides(2.12)) for (const e of [-1.6, 1.6]) strip(LEDGE, wall, m + e - 0.6, m + e + 0.6, 23.1, 23.45, 0.1, false);
  box(LEDGE, x - 2.3, x + 2.3, 0.1, 4.7, 24, 24.9); box(TRIM, x - 2.55, x + 2.55, -0.15, 4.95, 24.9, 25.25);
  for (const [wall, m] of sides(2)) { arch(wall, m, 1.25, 19.95, 22.5, DARK); oblong(wall, TRIM, m - 0.18, m + 0.18, 22.6, 23.05, 0.12); for (let y = 20.3; y < 22; y += 0.6) oblong(wall, LEAD, m - 0.6, m + 0.6, y, y + 0.09, 0.12); }
  eight(GREEN, p, [[2.65, 25.2, 0.04], [2.25, 25.75, 0.1], [2, 26.45, 0.2], [1.84, 26.55, 0.26], [1.82, 27.1, 0.32], [1.58, 27.8, 0.42], [1, 28.65], [1.1, 28.95]]);
  // A round frame on each side of the helmet
  for (const [wall, m] of sides(1.25)) { const r = (q, out) => Array.from({ length: 8 }, (_, i) => wall(m + q * cos((i / 4) * PI), 27.4 + q * 1.15 * sin((i / 4) * PI), out)); s.skin(GREEN, [r(0.62, 0.1), r(0.62, 0.72)], { cap: false }); const z = r(0.42, 0.76); for (let i = 1; i < 7; i++) s.tri(LEAD, z[0], z[i], z[i + 1]); const e = wall(m, 28.1, 0.6); s.tri(GREEN, plus(e, [-0.12, 0, 0.1]), plus(e, [0.12, 0, 0.1]), plus(e, [0, 0.6, 0])); s.tri(GREEN, plus(e, [0.12, 0, -0.1]), plus(e, [-0.12, 0, -0.1]), plus(e, [0, 0.6, 0])); }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 4) * PI, n = (y) => [-0.2, 0.2].map((e) => c.P(p[0] + 0.98 * cos(a) - e * sin(a), p[1] + 0.98 * sin(a) + e * cos(a), y)), [i0, i1] = n(28.9), [j0, j1] = n(30.4), [k0] = [c.P(p[0] + 0.72 * cos(a), p[1] + 0.72 * sin(a), 28.9)], k1 = plus(k0, [0, 1.5, 0]); s.quad(GREEN, i0, i1, j1, j0); s.quad(GREEN, i1, k0, k1, j1); s.quad(GREEN, k0, i0, j0, k1); }
  eight(GREEN, p, [[1, 30.35], [1.3, 30.8], [1.3, 30.95], [0.98, 31.1], [0.9, 31.6], [0.3, 32.25], [0.38, 32.6], [0.1, 33.6]]); ball(p, 33.8, 0.25); crossed(p, 34, 1.9);
}

// Nave and aisles. They stand a little askew to the front, so they get lines of their own.
const l = hypot(...t), [a, b] = t.map((v) => v / l), K = 0.038, n = church({ o, t: [a - K * b, b + K * a], at }), E = 22.35, N = [4.5, 18.1], C = [4.5, 16.4], S = 28.5, Z = 39;
const nbox = block(n.P), both2 = (m, r, d0, d1, y0, y1, low) => { nbox(m, N[0] - r, N[0] + 0.1, d0, d1, y0, y1); nbox(m, (low ?? N[1]) - 0.1, (low ?? N[1]) + r, d0, d1, y0, y1); };
nbox(WALL, ...N, 1, S, 9, 19); nbox(WALL, ...C, S - 0.1, Z, 9, 19); both2(TRIM, 0.45, 4, S + 0.3, 18.7, 19.3); both2(TRIM, 0.45, S, Z, 18.7, 19.3, C[1]); nbox(TRIM, C[0] - 0.5, C[1] + 0.5, Z - 0.1, Z + 0.5, 18.8, 19.3);
n.gable(ROOF, WALL, ...N, 0.9, S, 19.45, 24.5, 0.6);
{ const m = (C[0] + C[1]) / 2, u0 = C[0] - 0.6, u1 = C[1] + 0.6, p = n.P, e = 19.2, top = 24.3, q = p(m, Z - 5, top), r = p(m, S - 1, top); n.s.quad(ROOF, p(u0, Z + 0.6, e), p(u0, S - 1, e), r, q); n.s.quad(ROOF, p(u1, S - 1, e), p(u1, Z + 0.6, e), q, r); n.s.tri(ROOF, p(u1, Z + 0.6, e), p(u0, Z + 0.6, e), q); }
nbox(WALL, 0, N[0], 4.6, 43, -2, 9.9); nbox(WALL, N[1], E, 4.6, 38.4, -2, 9.9); nbox(WALL, N[0], 13.8, Z, 43, -2, 9.9); nbox(WALL, 13.8, N[1], Z - 1, Z + 0.1, -2, 9.9);
nbox(TRIM, E, E + 0.75, 4.6, 38.7, 9.95, 10.45); nbox(TRIM, -0.4, 0, 11.8, 25.4, 10.1, 10.45); nbox(STONE, E - 0.1, E + 0.15, 4.8, 38.45, -2, 2);
n.lean(ROOF, WALL, E + 0.9, 10.45, N[1] - 0.05, 13.3, 4.7, 38.5); n.lean(ROOF, WALL, C[1] + 0.1, 13.3, N[1] + 0.1, 13.3, S, 38.5); n.lean(ROOF, WALL, -0.45, 10.45, N[0] + 0.05, 13.3, 4.7, 43);
{ const p = n.P; n.s.quad(ROOF, p(14, 43.3, 10.2), p(-0.3, 43.3, 10.2), p(N[0], Z, 13.2), p(14, Z, 13.2)); n.s.tri(WALL, p(14, Z, 9.9), p(14, 43, 9.9), p(14, Z, 13.2)); }
for (const [wall, k] of [[n.right(N[1]), 1], [n.left(N[0]), -1]]) for (const d of [8.6, 16.2, 23.8, 33.4]) if (d < S || k < 0) window(wall, k * d, 1.9, 13.4, 17.3, { frame: TRIM }); window(n.right(C[1]), 33.4, 1.9, 13.4, 17.3, { frame: TRIM });
for (const [d, u] of [...[5.2, 12.2, 19.9, 27.6].map((d) => [d, N[1]]), [S + 0.6, C[1]], [Z - 0.4, C[1]]]) { strip(TRIM, n.right(u), d - (d > 9 && d < 20 ? 1.1 : 0.3), d + (d > 9 && d < 20 ? 1.1 : 0.3), 12, 18.6, 0.12, false); }
for (const d of [5.2, 11.1, 13.2, 18.8, 20.9, 26.7, 28.8, 38]) { strip(TRIM, n.right(E), d - 0.42, d + 0.42, 2, 9.9, 0.22, false); strip(TRIM, n.right(E), d - 0.54, d + 0.54, 8.4, 9, 0.34); }
for (const d of [10.3, 28.1]) n.s.bar(LEAD, n.P(E + 0.15, d, 1), n.P(E + 0.15, d, 9.9), 0.16);
arch(right(W), 2.5, 0.95, 5.2, 6.9, "glass #3c4450"); for (const d of [0.65, 4.25]) { strip(TRIM, right(W), d - 0.45, d + 0.45, 2.1, 9.9, 0.2, false); strip(TRIM, right(W), d - 0.57, d + 0.57, 8.5, 9.1, 0.32); }
for (const [m, p] of n.s.sets) { if (!s.sets.has(m)) s.sets.set(m, []); for (const v of p) s.sets.get(m).push(v); }

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "holy-spirit-church.glb");
