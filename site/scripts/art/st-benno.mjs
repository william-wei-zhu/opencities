// The Redemptorist church of St. Benno in Warsaw's New Town, with its round chancel, the sacristy, the south wing and the copper bell turret.
// The plan follows OpenStreetMap. Roofs and heights follow GUGiK's building models and its 0.5 m surface model of 2025. The front, the turret and the windows on the street side are measured from Commons photos.
// The windows on the garden side of the south wing, which no open photo we found shows, are drawn by eye.
//   node site/scripts/art/st-benno.mjs st-benno.glb
import { church } from "./church.mjs";

const WALL = "paint #ece2cd", TRIM = "paint #d3c4a8", SHADE = "paint #bfaf93", STONE = "stone #a8a39a", TILE = "tile #6b4a3e", COPPER = "copper #7da592", COPING = "copper #82978c", LEAD = "lead #3d4242", DARK = "lead #2f3333", GLASS = "glass #39434c", BAR = "paint #2b2a28", WOOD = "wood #4a211b";
const c = church({ o: [-107.33, 1514.45], t: [3.73, -11.82], at: [-106, 1508] }), { s, P, flat, front, left, right } = c, { cos, sin, PI } = Math, M = 6.2, B = -5;
/** A block without the faces nobody sees: its far side unless `deep`, and its foot when it hangs or stands on something. */
const box = (m, u0, u1, d0, d1, y0, y1, deep = true) => {
  const q = (y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)], a = q(y0), b = q(y1); s.quad(m, ...b); if (y0 > 2.5) s.quad(m, a[3], a[2], a[1], a[0]);
  for (let i = 0; i < 4; i++) if (i !== 2 || deep) s.quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
};
/** Rings of points across and into the church, from the bottom up. */
const rings = (m, list, opt) => s.skin(m, list.map(([pts, y]) => pts.map(([u, d]) => P(u, d, y))), opt);
/** A square with cut corners. `k` is how much of each half side stays straight. */
const cut = ([u, d], r, k) => [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]].map(([x, y]) => [u + x * r, d + y * r]);
const square = ([u, d], r) => [[u - r, d - r], [u + r, d - r], [u + r, d + r], [u - r, d + r]];
/** The outline of an opening with a shallow arch on top. */
const arched = (x, w, y0, y1, rise = 0.28) => [[x - w / 2, y0], [x + w / 2, y0], ...Array.from({ length: 6 }, (_, i) => { const k = 1 - (i / 5) * 2; return [x + (k * w) / 2, y1 - rise * k * k]; })];
/** A window with a shallow arch, small panes, and a frame and a sill when asked for. */
const win = (wall, x, w, y0, y1, frame) => {
  const on = (m, e, l) => flat(m, (u, y) => wall(u, y, e), l), bar = (a, b, p, q) => on(BAR, 0.12, [[a, b], [p, b], [p, q], [a, q]]);
  if (frame) on(TRIM, 0.05, arched(x, w + 0.6, y0 - 0.1, y1 + 0.32)); on(GLASS, 0.09, arched(x, w, y0, y1));
  for (const k of [-1, 1]) bar(x + (k * w) / 6 - 0.025, y0, x + (k * w) / 6 + 0.025, y1 - 0.05); for (let y = y0 + 0.55; y < y1 - 0.4; y += 0.55) bar(x - w / 2, y - 0.025, x + w / 2, y + 0.025);
  const e = w / 2 + (frame ? 0.45 : 0.12); s.quad(SHADE, wall(x - e, y0 - 0.26, 0.2), wall(x + e, y0 - 0.26, 0.2), wall(x + e, y0 - 0.1, 0.2), wall(x - e, y0 - 0.1, 0.2)); s.quad(SHADE, wall(x - e, y0 - 0.1, 0.2), wall(x + e, y0 - 0.1, 0.2), wall(x + e, y0, 0), wall(x - e, y0, 0));
};
/** Draws something on both halves of the front. */
const both = (f) => { f((a, b) => [a, b], (u) => u, false); f((a, b) => [2 * M - b, 2 * M - a], (u) => 2 * M - u, true); };
/** An entablature round an outline: a thin band, then two steps, the upper one wider. */
const cornice = (grow, y) => { rings(TRIM, [[grow(0.08), y - 1.55], [grow(0.08), y - 1.35]], { cap: true, base: true }); rings(TRIM, [[grow(0.14), y - 0.8], [grow(0.14), y - 0.5], [grow(0.42), y - 0.22], [grow(0.42), y]], { cap: true, base: true }); };

// Nave, with its tiled roof and the gable that rises over the chancel
box(WALL, 0.3, 12.1, 1.6, 16.7, B, 11.4); c.gable(TILE, WALL, 0.3, 12.1, 1.5, 16.75, 11.5, 17.55, 0.42);
box(WALL, -0.1, 0.4, 10.1, 15.1, B, 10.4); box(TRIM, 0.08, 0.4, 5.5, 6.5, B, 10.4); box(TRIM, 12, 12.35, 14.9, 16.6, B, 10.4);
for (const [a, b, d0, d1] of [[0.18, 0.4, 1.8, 16.75], [12, 12.22, 12.4, 16.75]]) { box(TRIM, a, b, d0, d1, 9.75, 9.95); box(TRIM, a - 0.06, b + 0.06, d0, d1, 10.45, 10.8); box(TRIM, a - 0.28, b + 0.28, d0, d1, 10.8, 11.1); }
for (const d of [3.75, 8.3]) win(left(0.3), -d, 1.5, 6.8, 9.05); win(left(-0.1), -12.6, 1.5, 6.8, 9.05); win(right(12.1), 14, 1.4, 6.8, 9.05);
{ const w = left(0.3), on = (m, e, l) => flat(m, (x, y) => w(x, y, e), l), r = (a, b, p, q) => [[a, b], [p, b], [p, q], [a, q]]; on(TRIM, 0.06, r(-9.1, B, -7.3, 2.75)); on(WOOD, 0.1, r(-8.85, B, -7.55, 2.5)); on(TRIM, 0.08, r(-8.8, 3, -7.6, 3.5)); }

for (const [u, d, y] of [[0.12, 2, 10.6], [12.28, 2.1, 10.6]]) s.bar(BAR, P(u - (u < 1 ? 0.12 : -0.1), d, B + 4), P(u - (u < 1 ? 0.12 : -0.1), d, y), 0.12);

// Chancel with its round end, and the sacristy beside it
const A = [5.9, 19.9], round = (r) => [[A[0] - r, 16.6], [A[0] + r, 16.6], ...Array.from({ length: 13 }, (_, i) => [A[0] + r * cos((i / 12) * PI), A[1] + r * sin((i / 12) * PI)])], apse = (e, a, k = 0) => (x, y, out = 0) => { const q = a + (x * k) / e; return k ? P(A[0] + (e + out) * cos(q), A[1] + (e + out) * sin(q), y) : P(A[0] + (e + out) * cos(a) - x * sin(a), A[1] + (e + out) * sin(a) + x * cos(a), y); };
rings(WALL, [[round(4.45), B], [round(4.45), 11]], { cap: false }); cornice((k) => round(4.45 + k), 11.05);
{ const e = round(4.95).map(([u, d]) => P(u, d, 11)), top = P(A[0], 16.6, 15.6), end = P(...A, 15.6), n = e.length; s.quad(TILE, e[1], e[2], end, top); for (let i = 2; i < n - 1; i++) s.tri(TILE, e[i], e[i + 1], end); s.quad(TILE, e[n - 1], e[0], top, end); }
for (const a of [0.3, 0.7]) for (const y of [0]) { const w = apse(4.45, a * PI, 1); s.quad(TRIM, w(-0.55, B, 0.09), w(0.55, B, 0.09), w(0.55, 9.6, 0.09), w(-0.55, 9.6, 0.09)); }
{ const w = apse(4.4, PI / 2), disc = (m, r, e) => flat(m, (x, y) => w(x, y, e), Array.from({ length: 14 }, (_, i) => [r * cos((i / 14) * 2 * PI), 7.6 + r * sin((i / 14) * 2 * PI)])); disc(TRIM, 0.95, 0.08); disc(GLASS, 0.68, 0.13); flat(SHADE, (x, y) => w(x, y, 0.1), arched(0, 1.5, 1.2, 3.6, 0.6)); }
{ const g = (k) => [[-3.1 - k, 15.1 - k], [2.4, 15.1 - k], [2.4, 22.2 + k], [-3.1 - k, 22.2 + k]], e = g(0.4).map(([u, d]) => P(u, d, 7.45)), a = P(-0.2, 18.65, 10.1), b = P(2.4, 18.65, 10.1); rings(WALL, [[g(0), B], [g(0), 7.4]]); rings(TRIM, [[g(0.1), 6.7], [g(0.1), 7], [g(0.35), 7.2], [g(0.35), 7.42]], { base: true }); s.quad(TILE, e[0], e[1], b, a); s.quad(TILE, e[2], e[3], a, b); s.tri(TILE, e[3], e[0], a); win(left(-3.1), -19.6, 1.1, 2.2, 4); win(c.back(22.2), 0.8, 1.2, 0.8, 2.2); }

// South wing, two floors under a hipped roof
{ const g = (k) => [[12, 4.6 - k], [21 + k, 4.6 - k], [21 + k, 12.5 + k], [12, 12.5 + k]], e = g(0.5).map(([u, d]) => P(u, d, 11)), a = P(8.3, 8.55, 15.35), b = P(17.4, 8.55, 15.35); rings(WALL, [[g(0), B], [g(0), 10.95]]); cornice(g, 11); s.quad(TILE, e[0], e[1], b, a); s.tri(TILE, e[1], e[2], b); s.quad(TILE, e[2], e[3], a, b);
  for (const [d0, d1] of [[4.35, 5.6], [11.5, 12.75]]) box(TRIM, 19.9, 21.25, d0, d1, B, 10.2);
  for (const y of [1.7, 6]) { win(front(4.6), 15.8, 1.6, y, y + 2.4, true); win(c.back(12.5), -15.8, 1.6, y, y + 2.4, true); win(right(21), 8.55, 1.6, y, y + 2.4, true); } }

// The front below: tall feet under paired pilasters, and a heavy cornice
box(WALL, 0, 12.4, 0.45, 1.8, B, 11);
both((r, x) => {
  const q = (m, a, b, ...rest) => box(m, ...r(a, b), ...rest);
  q(WALL, -0.08, 3.35, -0.1, 1.8, B, 2.75); q(SHADE, -0.2, 3.47, -0.22, 1.8, 2.75, 2.95); q(TRIM, -0.14, 3.41, -0.16, 1.8, B, 0.35);
  for (const [a, b] of [[0.3, 1.3], [2.15, 3.15]]) { q(TRIM, a - 0.1, b + 0.1, 0.05, 0.5, 2.95, 3.3, false); q(TRIM, a, b, 0.17, 0.5, 3.3, 8.85, false); q(TRIM, a - 0.07, b + 0.07, 0.1, 0.5, 8.85, 9.05, false); q(TRIM, a - 0.14, b + 0.14, 0.03, 0.5, 9.25, 9.5, false); }
  q(TRIM, 0.05, 1.4, 0.1, 0.5, 9.5, 10.5, false); q(TRIM, 2, 3.3, 0.1, 0.5, 9.5, 10.5, false); q(SHADE, -0.4, 1.7, -0.3, 1.8, 10.75, 11.2); q(SHADE, 1.75, 3.6, -0.3, 1.8, 10.75, 11.2);
});
box(TRIM, -0.05, 12.45, 0.3, 1.8, 9.5, 9.85); box(TRIM, -0.15, 12.55, 0.1, 1.8, 10.4, 10.75); box(TRIM, -0.3, 12.7, -0.15, 1.85, 10.75, 11.12); box(COPING, -0.38, 12.78, -0.28, 1.9, 11.12, 11.24);
win(front(0.45), M, 1.6, 6.2, 8.75, true);

// The front above: one bay between scrolls, under a pediment
box(WALL, 2.05, 10.35, 0.5, 1.55, 11.2, 15.2); { const y = [11.6, 14.6], f = front(0.5); for (const [a, b, p, q] of [[3.55, y[0], 3.62, y[1]], [8.78, y[0], 8.85, y[1]], [3.55, y[1], 8.85, y[1] + 0.07]]) flat(SHADE, (u, v) => f(u, v, 0.04), [[a, b], [p, b], [p, q], [a, q]]); }
both((r, x, flip) => {
  box(TRIM, ...r(2.05, 2.95), 0.3, 0.55, 11.2, 14.7, false); box(TRIM, ...r(1.95, 3.05), 0.2, 0.55, 14.7, 14.95, false);
  const k = [[0.75, 12.25], [1.1, 12.6], [1.45, 13.15], [1.72, 13.85], [1.9, 14.6], [2.05, 14.75]], quad = (m, ...p) => s.quad(m, ...(flip ? p.reverse() : p)), at = (u, d, y) => P(x(u), d, y), disc = (m, h, e, n = 12) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI, b = ((i + 1) / n) * 2 * PI, q = (t, d, g = h) => at(0.62 + g * cos(t), d, 11.76 + g * sin(t)); quad(m, at(0.62, e, 11.76), at(0.62, e, 11.76), q(a, e), q(b, e)); if (h > 0.5) quad(COPING, q(a, e), q(a, 1.45), q(b, 1.45), q(b, e)); });
  for (let i = 1; i < k.length; i++) { const [a, b] = k[i - 1], [p, q] = k[i]; quad(WALL, at(a, 0.6, 11.2), at(p, 0.6, 11.2), at(p, 0.6, q), at(a, 0.6, b)); quad(WALL, at(p, 1.45, 11.2), at(a, 1.45, 11.2), at(a, 1.45, b), at(p, 1.45, q)); quad(COPING, at(a, 0.5, b), at(p, 0.5, q), at(p, 1.5, q), at(a, 1.5, b)); }
  disc(TRIM, 0.56, 0.42); disc(SHADE, 0.36, 0.38, 10); disc(TRIM, 0.24, 0.35, 8);
});
win(front(0.5), M, 1.35, 11.95, 13.85, true);
box(TRIM, 1.9, 10.5, 0.2, 1.6, 15.05, 15.35); box(TRIM, 1.65, 10.75, -0.05, 1.65, 15.35, 15.7);
{ const [y, top] = [15.7, 18.25], w = [[2, y], [10.4, y], [M, top - 0.15]]; flat(WALL, (u, v) => P(u, 0.35, v), w); flat(WALL, (u, v) => P(2 * M - u, 1.55, v), w); for (const [a, b] of [[1.55, M], [M, 10.85]]) { const h = (u) => (u === M ? top : y - 0.05); s.quad(COPING, P(a, -0.12, h(a) + 0.14), P(b, -0.12, h(b) + 0.14), P(b, 1.7, h(b) + 0.14), P(a, 1.7, h(a) + 0.14)); for (const [d0, z] of [[-0.12, 0.3], [0.08, 0.55]]) { s.quad(TRIM, P(a, d0, h(a) - z), P(b, d0, h(b) - z), P(b, d0, h(b) + 0.14), P(a, d0, h(a) + 0.14)); s.quad(TRIM, P(a, 0.36, h(a) - z), P(b, 0.36, h(b) - z), P(b, d0, h(b) - z), P(a, d0, h(a) - z)); } } }
{ const f = front(0.35), ring = (r, w, n = 14) => { for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => (k / n) * 2 * PI), q = (t, h) => f(M + h * cos(t), 16.62 + h * sin(t), 0.06); s.quad(SHADE, q(a, r), q(a, r + w), q(b, r + w), q(b, r)); } }, bar = (a, b, p, q) => flat(SHADE, (u, y) => f(u, y, 0.07), [[a, b], [p, b], [p, q], [a, q]]); ring(0.5, 0.14); bar(M - 0.05, 16.25, M + 0.05, 17); bar(M - 0.25, 16.7, M + 0.25, 16.8); bar(M - 0.95, 15.98, M + 0.95, 16.08); bar(M - 0.22, 17.26, M + 0.22, 17.42); }
rings(DARK, [[square([M, 0.7], 0.34), 18.2], [square([M, 0.7], 0.3), 18.75], [square([M, 0.7], 0.42), 18.85], [square([M, 0.7], 0.15), 19.15]]); c.cross([M, 0.7], 19.1, 1.1);

// The door, and the steps up to it
const F = front(0.45), sheet = (m, u0, u1, y0, y1, e) => flat(m, (u, y) => F(u, y, e), [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
for (const [k, y] of [[0, 0.15], [1, 0.3], [2, 0.45]]) box(STONE, 3.36 - (2 - k) * 0.35, 9.04 + (2 - k) * 0.35, -1.9 + k * 0.38, 0.45, B, y);
for (const u of [4.35, 7.3]) { box(TRIM, u, u + 0.75, 0.15, 0.5, 0.45, 3.35, false); box(SHADE, u - 0.07, u + 0.82, 0.08, 0.5, 3.35, 3.55, false); } sheet(SHADE, 5.15, 7.25, 0.45, 3.2, 0.06); sheet(WOOD, 5.35, 7.05, 0.45, 2.95, 0.1); sheet(BAR, 6.18, 6.22, 0.45, 2.95, 0.12); for (const u of [5.5, 6.35]) for (const y of [0.7, 1.45, 2.2]) sheet("wood #5e2d25", u, u + 0.55, y, y + 0.55, 0.12);
box(TRIM, 4.25, 8.15, 0.1, 0.5, 3.55, 4.05, false); box(TRIM, 4, 8.4, -0.12, 0.5, 4.05, 4.3, false);
flat(WALL, (u, y) => F(u, y, 0.3), [[4.2, 4.3], [8.2, 4.3], [M, 5.5]]); for (const [a, b] of [[3.95, M], [M, 8.45]]) { const h = (u) => (u === M ? 5.75 : 4.45); s.quad(TRIM, P(a, -0.15, h(a) - 0.3), P(b, -0.15, h(b) - 0.3), P(b, -0.15, h(b)), P(a, -0.15, h(a))); s.quad(SHADE, P(a, -0.15, h(a)), P(b, -0.15, h(b)), P(b, 0.5, h(b)), P(a, 0.5, h(a))); }
flat("metal #3f4246", (u, y) => F(u, y, 0.06), [[8.35, 1.7], [9, 1.7], [9, 2.75], [8.35, 2.75]]); flat("stone #b9b2a6", (u, y) => P(u, -0.14, y), [[1.3, 1.5], [1.9, 1.5], [1.9, 2.15], [1.3, 2.15]]);

// The bell turret: a clad foot across the ridge, an open lantern with four small gables, and a copper spire
const T = [6.1, 4.1], K = 0.72, oct = (m, list, k = K, opt) => rings(m, list.map(([r, y]) => [cut(T, r, k), y]), opt), four = (f) => { f((x, y, e = 0) => P(T[0] + x, T[1] - e, y)); f((x, y, e = 0) => P(T[0] + e, T[1] + x, y)); f((x, y, e = 0) => P(T[0] - x, T[1] + e, y)); f((x, y, e = 0) => P(T[0] - e, T[1] - x, y)); };
rings(LEAD, [[square(T, 1.6), 14.6], [square(T, 1.6), 18.7]], { cap: false }); rings(DARK, [[square(T, 1.66), 18.6], [square(T, 1.9), 18.95], [square(T, 1.9), 19.1], [square(T, 1.6), 19.3]], { base: true });
oct(LEAD, [[1.5, 19.25], [1.62, 19.5], [1.58, 19.8], [1.36, 20.1]]); oct(DARK, [[1.42, 20.05], [1.42, 20.25]]);
// The lantern stands on four corner piers, so the sky shows through it.
for (const [x, y] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) { const q = (a, b) => [T[0] + a * x, T[1] + b * y], l = [q(0.55, 0.55), q(1.28, 0.55), q(1.28, 0.95), q(0.95, 1.28), q(0.55, 1.28)]; if (x * y < 0) l.reverse(); rings(LEAD, [[l, 20.2], [l, 22.95]], { cap: false }); }
four((w) => {
  // The wall over each arch, front and back
  for (const [e, f] of [[1.28, 0], [0.98, 1]]) for (let i = 0; i < 6; i++) { const [a, b] = [i, i + 1].map((k) => { const t = PI - (k / 6) * PI; return [0.55 * cos(t), 22.05 + 0.55 * sin(t)]; }), q = [w(...a, e), w(...b, e), w(b[0], 22.95, e), w(a[0], 22.95, e)]; s.quad(LEAD, ...(f ? q.reverse() : q)); }
  for (const x of [-0.82, 0.62]) s.quad(DARK, w(x, 20.25, 1.33), w(x + 0.2, 20.25, 1.33), w(x + 0.2, 22.9, 1.33), w(x, 22.9, 1.33));
  s.tri(LEAD, w(-1.25, 23.3, 1.5), w(1.25, 23.3, 1.5), w(0, 24.05, 1.5)); for (const [a, b] of [[-1.35, 0], [0, 1.35]]) { const h = (x) => (x ? 23.3 : 24.15); s.quad(DARK, w(a, h(a) - 0.16, 1.62), w(b, h(b) - 0.16, 1.62), w(b, h(b) + 0.06, 1.62), w(a, h(a) + 0.06, 1.62)); s.quad(COPPER, w(a, h(a) + 0.06, 1.62), w(b, h(b) + 0.06, 1.62), w(b, h(b) + 0.06, 0.7), w(a, h(a) + 0.06, 0.7)); }
});
oct(DARK, [[1.3, 22.85], [1.42, 23], [1.62, 23.15], [1.62, 23.32]], K, { base: true }); oct(COPPER, [[1.6, 23.32], [1.25, 23.9], [0.95, 24.6], [0.6, 25.7], [0.3, 26.75], [0.2, 26.95]], 0.6);
const turned = (m, list, n = 8) => rings(m, list.map(([r, y]) => [Array.from({ length: n }, (_, i) => [T[0] + r * cos((i / n) * 2 * PI), T[1] + r * sin((i / n) * 2 * PI)]), y])); turned(COPPER, [[0.2, 26.9], [0.36, 27.1], [0.36, 27.3], [0.12, 27.55], [0.07, 28.1]]); turned("copper #4f6a5e", [[0.05, 28], [0.2, 28.15], [0.2, 28.3], [0.05, 28.45]], 6); c.cross(T, 28.4, 1.2);
// The bell
turned("copper #6b5a3c", [[0.42, 20.9], [0.34, 21.15], [0.24, 21.6], [0.08, 21.8]]); s.bar(DARK, P(T[0] - 1, T[1], 21.85), P(T[0] + 1, T[1], 21.85), 0.12);

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "st-benno.glb");
