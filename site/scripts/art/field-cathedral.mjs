// The Field Cathedral of the Polish Army on Długa Street in Warsaw: a tall front with a deep arch, two towers with copper spires, and a lower wing on each side.
// The plan follows OpenStreetMap. Roofs and heights follow GUGiK's LoD2 buildings and its 0.5 m surface model of 2025. The front is measured from a straight-on Commons photo of 2024.
// The windows along the sides and at the back, which no open photo we found shows, are drawn by eye.
//   node site/scripts/art/field-cathedral.mjs field-cathedral.glb [--light]
// With --light it leaves out what nobody sees from far away. site/scripts/art/old-town-models.mjs makes the far version of the model from that.
import { church } from "./church.mjs";

const LIGHT = process.argv.includes("--light"), { cos, sin, PI, min, max } = Math, M = 13.6, B = -3;
const WALL = "paint #ede2cb", TRIM = "paint #ddd0b5", SHADE = "paint #c4b79d", LEAF = "paint #a3957b", STONE = "stone #b9ae9a", ROOF = "copper #7d9c82", SPIRE = "copper #6fac96", RIM = "copper #5a917d", LEAD = "lead #5d625f", DARK = "paint #2f2a26", WOOD = "wood #59402f", GLASS = "glass #39434c", BLUE = "glass #34477f", FIGURE = "stone #a8a498";
const c = church({ o: [-280.09, 1009], t: [-0.62138, -0.78351], at: [-274.4, 987.2] }), { s, P, flat, front, back, left, right } = c;

/** A block without its foot when that is in the ground, and without its far side unless `deep`. */
const box = (m, u0, u1, d0, d1, y0, y1, deep = false) => {
  const q = (y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)], a = q(y0), b = q(y1); s.quad(m, ...b); if (y0 > 4) s.quad(m, a[3], a[2], a[1], a[0]);
  for (let i = 0; i < 4; i++) if (i !== 2 || deep) s.quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
};
/** The same on both halves. q counts from the middle of the front outward. */
const two = (m, q0, q1, ...r) => { box(m, M - q1, M - q0, ...r); box(m, M + q0, M + q1, ...r); };
/** Draws one half and its mirror image. `at` takes the distance from the middle, and `quad` and `tri` keep facing the same way. */
const both = (f) => { for (const k of [-1, 1]) f((q, d, y) => P(M + k * q, d, y), (m, ...p) => s.quad(m, ...(k < 0 ? p.reverse() : p)), (m, ...p) => s.tri(m, ...(k < 0 ? p.reverse() : p)), k); };
const rings = (m, list, opt) => s.skin(m, list.map(([pts, y]) => pts.map(([u, d]) => P(u, d, y))), opt);
const square = ([u, d], r) => [[u - r, d - r], [u + r, d - r], [u + r, d + r], [u - r, d + r]];
const turned = (m, [u, d], list, n = 8, opt) => rings(m, list.map(([r, y]) => [Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [u + r * cos(a), d + r * sin(a)]; }), y]), opt);
const arc = (x, y, r, n, from = 0, to = PI) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x + r * cos(a), y + r * sin(a)]; });
const sheet = (m, wall, x0, x1, y0, y1, e) => flat(m, (u, y) => wall(u, y, e), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
/** An opening with a round top. */
const arch = (m, wall, x, w, y0, y1, e) => flat(m, (u, y) => wall(u, y, e), [[x - w / 2, y0], [x + w / 2, y0], ...arc(x, y1 - w / 2, w / 2, LIGHT ? 4 : 8)]);
/** A strip along an arch. */
const band = (m, wall, x, y, r0, r1, e, n = LIGHT ? 6 : 14, from = 0, to = PI) => { const a = arc(x, y, r0, n, from, to), b = arc(x, y, r1, n, from, to); for (let i = 0; i < n; i++) flat(m, (u, q) => wall(u, q, e), [a[i], b[i], b[i + 1], a[i + 1]]); };
const pane = (wall, x, w, y0, y1, glass = GLASS) => {
  if (!LIGHT) arch(TRIM, wall, x, w + 0.5, y0 - 0.2, y1 + 0.25, 0.04); arch(glass, wall, x, w, y0, y1, 0.08); if (LIGHT) return;
  for (const k of [-1, 1]) sheet(DARK, wall, x + (k * w) / 6 - 0.03, x + (k * w) / 6 + 0.03, y0, y1 - w * 0.06, 0.11); for (let y = y0 + 0.8; y < y1 - w * 0.4; y += 0.8) sheet(DARK, wall, x - w / 2, x + w / 2, y - 0.03, y + 0.03, 0.11);
};
/** A ledge of two steps, the upper one wider. */
const ledge = (f, q0, q1, d0, d1, y, h, out) => { f(SHADE, q0, q1 + out / 2, d0 - out / 2, d1, y, y + h / 2); f(TRIM, q0, q1 + out, d0 - out, d1, y + h / 2, y + h); };

// Behind the front: the nave, a lower choir, and the parts along its sides
box(WALL, M - 6.75, M + 6.75, 9.6, 31.2, B, 17.2); c.gable(ROOF, WALL, M - 6.75, M + 6.75, 9.6, 31.2, 17.2, 23.4, 0.35); box(TRIM, M - 6.95, M + 6.95, 9.6, 31.3, 16.5, 17.05, true);
box(WALL, M - 4.75, M + 4.75, 31, 39.6, B, 15.2, true); box(TRIM, M - 4.95, M + 4.95, 31, 39.8, 14.5, 15.1, true);
both((at, quad, tri) => {
  quad(ROOF, at(0, 31, 18.7), at(5.1, 31, 15), at(5.1, 39.95, 15), at(0, 35, 18.7)); tri(ROOF, at(0, 35, 18.7), at(5.1, 39.95, 15), at(0, 39.95, 15));
  // The aisles, and a chapel with its own gable
  quad(WALL, at(9.7, 10, B), at(9.7, 21.7, B), at(9.7, 21.7, 8.4), at(9.7, 10, 8.4)); quad(LEAD, at(6.7, 9.8, 10.6), at(9.95, 9.8, 8.3), at(9.95, 21.7, 8.3), at(6.7, 21.7, 10.6));
  quad(WALL, at(9.7, 21.7, B), at(9.7, 29.5, B), at(9.7, 29.5, 14.3), at(9.7, 21.7, 14.3)); quad(WALL, at(6.7, 21.7, B), at(9.7, 21.7, B), at(9.7, 21.7, 14.3), at(6.7, 21.7, 14.3)); quad(WALL, at(9.7, 29.5, B), at(6.7, 29.5, B), at(6.7, 29.5, 14.3), at(9.7, 29.5, 14.3)); tri(WALL, at(9.7, 21.7, 14.3), at(9.7, 29.5, 14.3), at(9.7, 25.6, 16.6));
  quad(ROOF, at(6.7, 21.4, 14.1), at(9.95, 21.4, 14.1), at(9.95, 25.6, 16.7), at(6.7, 25.6, 16.7)); quad(ROOF, at(9.95, 29.8, 14.1), at(6.7, 29.8, 14.1), at(6.7, 25.6, 16.7), at(9.95, 25.6, 16.7));
  // The low part behind each wing, and the low rooms beside the choir
  quad(WALL, at(13.5, 8.6, B), at(13.5, 16.3, B), at(13.5, 16.3, 6), at(13.5, 8.6, 11.3)); quad(WALL, at(13.5, 16.3, B), at(9.6, 16.3, B), at(9.6, 16.3, 6), at(13.5, 16.3, 6)); quad(LEAD, at(9.6, 8.6, 11.4), at(13.6, 8.6, 11.4), at(13.6, 16.5, 5.9), at(9.6, 16.5, 5.9));
  for (const [q0, q1, d0, d1] of [[4.7, 13.3, 29.5, 36.9], [4.7, 9.7, 36.9, 39]]) { quad(WALL, at(q1, d0, B), at(q1, d1, B), at(q1, d1, 6.1), at(q1, d0, 6.1)); quad(WALL, at(q1, d1, B), at(q0, d1, B), at(q0, d1, 6.1), at(q1, d1, 6.1)); quad(WALL, at(q0, d0, B), at(q1, d0, B), at(q1, d0, 6.1), at(q0, d0, 6.1)); }
  const top = at(9, 33.2, 9.6), in_ = at(4.7, 33.2, 9.6); quad(LEAD, at(4.7, 29.3, 6), at(13.5, 29.3, 6), top, in_); tri(LEAD, at(13.5, 29.3, 6), at(13.5, 37.1, 6), top); quad(LEAD, at(13.5, 37.1, 6), at(4.7, 37.1, 6), in_, top); quad(LEAD, at(4.7, 36.5, 6.6), at(9.9, 36.5, 6.6), at(9.9, 39.2, 6), at(4.7, 39.2, 6));
});
for (const [w, k, e] of [[left, -1, 0], [right, 1, 0]]) { const W = (q) => w(M + k * q); for (const d of [12.2, 15.7, 19.2]) pane(W(6.75), k * d, 1.5, 12.2, 15.6); pane(W(9.7), k * 25.6, 1.7, 9, 13); pane(W(4.75), k * 35, 1.6, 9.8, 13.6); for (const d of [31.2, 34.6]) pane(W(13.3), k * d, 1, 2.2, 4.4); }
arch(DARK, back(31.2), -M, 0.8, 19.6, 21, 0.05);

// The tall front. Its wall is cut open by a deep round niche.
const F = 0.1, N = 1.4, R = 3.1, SPRING = 12.4, f = front(F), n = LIGHT ? 6 : 16;
two(WALL, R, 8.75, F, 3, B, 19.6, true); { const a = arc(M, SPRING, R, n).reverse(); for (let i = 0; i < n; i++) { const [[x0, y0], [x1, y1]] = [a[i], a[i + 1]]; s.quad(WALL, f(x0, y0), f(x1, y1), f(x1, 19.6), f(x0, 19.6)); s.quad(TRIM, P(x0, F, y0), P(x0, N, y0), P(x1, N, y1), P(x1, F, y1)); } }
sheet(WALL, front(N), M - R, M + R, B, SPRING + R, 0); band(TRIM, f, M, SPRING, R, R + 0.85, 0.08); if (!LIGHT) { band(SHADE, f, M, SPRING, R + 0.85, R + 1, 0.12); band(SHADE, f, M, SPRING, R + 0.35, R + 0.42, 0.1); band(TRIM, front(N), M, 12.6, 1.75, 2.1, 0.08); }
box(TRIM, M - 0.35, M + 0.35, -0.15, F, 15.45, 16.7);
box(WALL, M - 6.9, M + 6.9, 2.9, 6, 12, 20.2); c.gable(LEAD, WALL, M - 7.6, M + 7.6, 1.6, 6, 20.2, 22.7, 0.2); box(WALL, M - 5, M + 5, 5.9, 9.7, 12, 23.6, true); box(LEAD, M - 5.05, M + 5.05, 5.85, 9.8, 23.6, 23.75, true); arch(DARK, back(9.7), -M + 2.6, 0.7, 21.9, 23.1, 0.05);

// Pilasters with leafy heads on a tall foot
for (const [q0, q1, d] of [[6.95, 8.45, -0.5], [4.6, 6.3, -0.75]]) {
  two(TRIM, q0, q1, d, F, 4.4, 15.7); two(STONE, q0 - 0.2, q1 + 0.25, d - 0.25, F, B, 0.5); two(TRIM, q0 - 0.15, q1 + 0.2, d - 0.15, F, 0.5, 3.6); two(SHADE, q0 - 0.25, q1 + 0.3, d - 0.3, F, 3.6, 3.9); two(TRIM, q0 - 0.12, q1 + 0.12, d - 0.14, F, 3.9, 4.4);
  both((at, quad) => {
    const w = (y, k) => [at(q0 - k, d - k, y), at(q1 + k, d - k, y), at(q1 + k, F, y), at(q0 - k, F, y)], rise = (m, a, b) => { for (const i of [0, 1, 3]) quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]); };
    rise(LEAF, w(15.7, 0.04), w(17.1, 0.24)); if (!LIGHT) for (const [y, k, e] of [[15.75, 0.06, 5], [16.35, 0.14, 4]]) for (let i = 0; i < e; i++) { const g = (q1 - q0) / e, x = q0 + g * (i + 0.5); quad(TRIM, at(x - g * 0.4, d - k - 0.02, y), at(x + g * 0.4, d - k - 0.02, y), at(x + g * 0.28, d - k - 0.26, y + 0.55), at(x - g * 0.28, d - k - 0.26, y + 0.55)); }
  });
  if (!LIGHT) for (const q of [-q1, -q0, q0, q1]) flat(TRIM, front(d - 0.3), arc(M + q, 16.95, 0.24, 7, 0, 2 * PI).slice(0, 7)); two(TRIM, q0 - 0.25, q1 + 0.25, d - 0.3, F, 17.1, 17.35);
  // What lies on them steps out too
  two(TRIM, q0 - 0.1, q1 + 0.1, d - 0.05, F, 17.35, 18.15); two(WALL, q0 - 0.05, q1 + 0.05, d, F, 18.15, 19.4); ledge(two, q0 - 0.1, q1 + 0.1, d, F, 19.4, 1.15, 0.75);
}
box(TRIM, M - 8.85, M + 8.85, -0.05, 3.1, 17.35, 18.1, true); ledge((m, q0, q1, ...r) => box(m, M - q1, M + q1, ...r, true), 0, 8.8, F, 3, 19.4, 1.15, 0.8);
const teeth = (y, x0, x1, d) => { for (let x = x0; x < x1; x += 0.42) sheet(DARK, front(d), x, x + 0.18, y, y + 0.24, 0); };
if (!LIGHT) teeth(19.62, M - 4.2, M + 4.2, -0.33);

// Pediment, with angels around a chalice in it
flat(WALL, front(-0.1), [[M - 7, 20.55], [M + 7, 20.55], [M, 23.2]]);
both((at, quad) => {
  const rake = (q0, q1, d) => { const y = (q) => 23.6 - (q * 2.75) / 7; quad(SHADE, at(q0, d + 0.4, y(q0) - 0.7), at(q1, d + 0.4, y(q1) - 0.7), at(q1, d + 0.35, y(q1) - 0.35), at(q0, d + 0.35, y(q0) - 0.35)); quad(TRIM, at(q0, d + 0.35, y(q0) - 0.35), at(q1, d + 0.35, y(q1) - 0.35), at(q1, d, y(q1) - 0.3), at(q0, d, y(q0) - 0.3)); quad(TRIM, at(q0, d, y(q0) - 0.3), at(q1, d, y(q1) - 0.3), at(q1, d, y(q1)), at(q0, d, y(q0))); quad(LEAD, at(q0, d, y(q0)), at(q1, d, y(q1)), at(q1, 1.8, y(q1)), at(q0, 1.8, y(q0)));
    quad(TRIM, at(q1, d, y(q1) - 0.35), at(q1, F, y(q1) - 0.7), at(q1, F, y(q1)), at(q1, d, y(q1))); if (!LIGHT) for (let q = q0 + 0.3; q < q1 - 0.3; q += 0.45) quad(DARK, at(q, d + 0.37, y(q) - 0.66), at(q + 0.18, d + 0.37, y(q + 0.18) - 0.66), at(q + 0.18, d + 0.34, y(q + 0.18) - 0.42), at(q, d + 0.34, y(q) - 0.42)); };
  rake(3.7, 7.3, -0.75); rake(0, 3.7, -1);
});
if (LIGHT) sheet(TRIM, front(-0.1), M - 1.5, M + 1.5, 20.75, 21.9, 0.05); else {
  const lump = (x, y, r, h = r) => { const p = arc(x, y, 1, 7, 0, 2 * PI).slice(0, 7).map(([a, b]) => [x + (a - x) * r, y + (b - y) * h]), g = front(-0.1); for (let i = 0; i < 7; i++) s.tri(TRIM, g(x, y, 0.3), g(...p[i], 0.02), g(...p[(i + 1) % 7], 0.02)); };
  lump(M, 21.4, 0.32, 0.6); for (const k of [-1, 1]) { lump(M + k * 0.75, 21.6, 0.24); lump(M + k * 1, 21.2, 0.5, 0.32); lump(M + k * 1.75, 20.95, 0.6, 0.22); lump(M + k * 1.25, 21.65, 0.35, 0.22); lump(M + k * 2.4, 20.85, 0.35, 0.14); }
}

// The curved wall over the pediment carries the statue of Mary, between two flags
both((at, quad) => {
  const top = [[0, 25.4], [0.85, 25.4], [1.05, 24.6], [1.5, 24], [2.2, 23.45], [3.3, 23.1], [4.7, 22.95]].filter((_, i) => !LIGHT || i % 2 === 0 || i === 1);
  for (let i = 1; i < top.length; i++) { const [a, ya] = top[i - 1], [b, yb] = top[i]; quad(WALL, at(a, 1.1, 20.6), at(b, 1.1, 20.6), at(b, 1.1, yb), at(a, 1.1, ya)); quad(WALL, at(b, 1.8, 20.6), at(a, 1.8, 20.6), at(a, 1.8, ya), at(b, 1.8, yb)); quad(LEAD, at(a, 1, ya), at(b, 1, yb), at(b, 1.9, yb), at(a, 1.9, ya)); if (!LIGHT && i > 1) quad(TRIM, at(a, 1, ya - 0.22), at(b, 1, yb - 0.22), at(b, 1, yb), at(a, 1, ya)); }
  quad(WALL, at(4.7, 1.1, 20.6), at(4.7, 1.8, 20.6), at(4.7, 1.8, 22.95), at(4.7, 1.1, 22.95));
});
if (!LIGHT) for (const k of [-1, 1]) { band(TRIM, front(1.1), M + k * 4.1, 22.35, 0.3, 0.5, 0.06, 8, 0, 2 * PI); }
box(TRIM, M - 1, M + 1, 0.85, 2.05, 25.4, 25.9, true); const Y = [M, 1.45]; turned(FIGURE, Y, [[0.7, 25.9], [0.55, 26.2], [0.5, 27], [0.58, 27.7], [0.55, 28.1], [0.36, 28.4], [0.14, 28.5]], LIGHT ? 4 : 8); turned(FIGURE, Y, [[0.12, 28.4], [0.3, 28.65], [0.3, 28.95], [0.08, 29.3]], LIGHT ? 4 : 6);
both((at, quad) => { for (const d of [1.35, 1.6]) { const p = [at(0.3, d, 26.9), at(1.3, d, 27.4), at(1.3, d, 27.6), at(0.3, d, 28.3)]; if (d > 1.5) p.reverse(); quad(FIGURE, ...p); } quad(FIGURE, at(0.3, 1.35, 28.3), at(1.3, 1.35, 27.6), at(1.3, 1.6, 27.6), at(0.3, 1.6, 28.3)); });
if (!LIGHT) for (const [q, a, b] of [[-3.2, "paint #f2c230", "paint #f4f1ea"], [3.15, "paint #f4f1ea", "paint #c8283a"]]) {
  turned("metal #c9c9c4", [M + q, 1.45], [[0.05, 22.9], [0.04, 31.2]], 5); const w = (x, y) => P(M + q - x, 1.45 + 0.12 * sin(x * 4), y); for (let i = 0; i < 4; i++) { const x0 = i * 0.4, x1 = x0 + 0.4, g = (x) => 31 - x * 0.25; for (const [m, y0, y1] of [[a, 0.7, 0], [b, 1.4, 0.7]]) { const p = [w(x1, g(x1) - y0), w(x0, g(x0) - y0), w(x0, g(x0) - y1), w(x1, g(x1) - y1)]; s.quad(m, ...p); s.quad(m, ...p.reverse()); } }
}

// In the niche: the door, the tall stained glass, and a column on each side
const G = front(N); arch(SHADE, G, M, 2.95, 7.7, 14.5, 0.05); arch(BLUE, G, M, 2.3, 8, 14.1, 0.1); box(TRIM, M - 1.9, M + 1.9, N - 0.35, N, 7.55, 7.85);
if (!LIGHT) { for (const [m, x, w, y0, y1] of [["glass #b98a4a", M, 0.9, 11, 13.3], ["glass #6a4a3a", M, 0.45, 11.6, 13], ["glass #9d5a4a", M, 1.1, 9.8, 10.7], ["glass #c6a35c", M, 1.2, 8.7, 9.3]]) sheet(m, G, x - w / 2, x + w / 2, y0, y1, 0.13); for (const k of [-0.62, 0.62]) sheet(DARK, G, M + k - 0.03, M + k + 0.03, 8, 13.8, 0.15); for (let y = 8.9; y < 13.6; y += 0.95) sheet(DARK, G, M - 1.15, M + 1.15, y - 0.03, y + 0.03, 0.15); for (const k of [-1, 1]) { flat(TRIM, (u, y) => G(u, y, 0.08), arc(0, 0, 1, 10, 0, 2 * PI).slice(0, 10).map(([x, y]) => [M + k * 2.32 + 0.4 * x, 10 + 0.55 * y])); flat(k < 0 ? "paint #7f8f5a" : "paint #8d4a4a", (u, y) => G(u, y, 0.12), arc(0, 0, 1, 8, 0, 2 * PI).slice(0, 8).map(([x, y]) => [M + k * 2.32 + 0.2 * x, 10 + 0.3 * y])); } }
box(TRIM, M - 1.65, M + 1.65, N - 0.3, N, B, 5.4); box(SHADE, M - 1.95, M + 1.95, N - 0.6, N, 5.4, 5.75); sheet(WOOD, front(N - 0.3), M - 1.05, M + 1.05, 0.15, 4.6, 0.05); band(TRIM, front(N - 0.3), M, 5.2, 1.35, 1.75, 0.15, LIGHT ? 5 : 10, 0.35, PI - 0.35); flat(WALL, (u, y) => front(N - 0.3)(u, y, 0.08), arc(M, 5.2, 1.4, 8, 0.35, PI - 0.35)); if (!LIGHT) { for (let i = 0; i < 5; i++) for (const k of [-1, 1]) sheet("wood #6d5140", front(N - 0.3), M + k * 0.53 - 0.38, M + k * 0.53 + 0.38, 0.4 + i * 0.83, 1.05 + i * 0.83, 0.08); box(STONE, M - 2.6, M + 2.6, -0.2, N, B, 0.15); }
two(TRIM, 2.75, 4.35, -0.35, N, B, 3.6); two(SHADE, 2.65, 4.4, -0.45, N, 3.6, 3.9); two(TRIM, 2.85, 4.4, -0.35, N, 10.5, 11.3); two(TRIM, 2.75, 4.4, -0.45, N, 11.3, 11.9); two(SHADE, 2.6, 4.45, -0.65, N, 11.9, 12.4);
for (const k of [-1, 1]) turned(TRIM, [M + k * 3.5, 0.2], LIGHT ? [[0.5, 3.9], [0.42, 10.5]] : [[0.62, 3.9], [0.62, 4.1], [0.5, 4.3], [0.42, 10], [0.5, 10.1], [0.44, 10.2], [0.6, 10.5]], LIGHT ? 5 : 12, { cap: false });

// The lower wings, each with a door, a window and a curved top that ends in a vase
const D = 0.9; two(WALL, 8.7, 13.55, D, 8.6, B, 12.4, true); two(TRIM, 12.4, 13.6, 0, D, B, 11); two(STONE, 12.35, 13.65, -0.08, D, B, 0.8); two(TRIM, 8.7, 13.65, D - 0.12, D, 10.9, 11.3); two(TRIM, 12.35, 13.65, -0.12, D, 10.9, 11.3); two(WALL, 12.4, 13.6, 0, D, 11.3, 11.9); two(TRIM, 8.7, 12.5, D - 0.45, D, 11.95, 12.45); two(TRIM, 12.2, 13.8, -0.35, D, 11.95, 12.45);
both((at, quad, tri) => {
  const top = [[8.75, 18.2], [9.05, 17.4], [9.3, 16.4], [9.75, 15.4], [10.5, 14.5], [11.4, 14.15], [12.5, 14.1]].filter((_, i) => !LIGHT || i % 2 === 0);
  for (let i = 1; i < top.length; i++) { const [a, ya] = top[i - 1], [b, yb] = top[i]; quad(WALL, at(a, D, 12.4), at(b, D, 12.4), at(b, D, yb), at(a, D, ya)); quad(WALL, at(b, 1.5, 12.4), at(a, 1.5, 12.4), at(a, 1.5, ya), at(b, 1.5, yb)); quad(TRIM, at(a, D - 0.12, ya - 0.25), at(b, D - 0.12, yb - 0.25), at(b, D - 0.12, yb), at(a, D - 0.12, ya)); quad(LEAD, at(a, D - 0.12, ya), at(b, D - 0.12, yb), at(b, 1.6, yb), at(a, 1.6, ya)); }
  quad(ROOF, at(8.7, 1.3, 13.2), at(13.6, 1.3, 13.2), at(13.6, 8.7, 17), at(8.7, 8.7, 17)); quad(WALL, at(13.55, 8.6, 12), at(8.7, 8.6, 12), at(8.7, 8.6, 17), at(13.55, 8.6, 17)); quad(WALL, at(13.55, 1.3, 12), at(13.55, 8.6, 12), at(13.55, 8.6, 17), at(13.55, 1.3, 13.2));
});
two(TRIM, 12.45, 13.55, 0.1, 1.5, 12.4, 14, true); two(TRIM, 12.35, 13.65, 0, 1.6, 14, 14.2, true);
for (const k of [-1, 1]) {
  turned(FIGURE, [M + k * 13, 0.8], LIGHT ? [[0.3, 14.2], [0.55, 15.6], [0.05, 17.1]] : [[0.4, 14.2], [0.2, 14.45], [0.25, 14.6], [0.52, 15.1], [0.55, 15.6], [0.42, 15.9], [0.45, 16], [0.22, 16.3], [0.26, 16.6], [0.03, 17.1]], LIGHT ? 4 : 8);
  const w = front(D), x = M + k * 10.75; if (!LIGHT) { arch(TRIM, w, x, 3, 6.4, 10.65, 0.04); arch(SHADE, w, x, 2.45, 6.5, 10.35, 0.07); sheet(TRIM, w, x - 0.22, x + 0.22, 10.2, 10.85, 0.16); arch(TRIM, w, x, 2.5, B, 5.3, 0.05); sheet(TRIM, w, x - 0.2, x + 0.2, 5, 5.4, 0.14); }
  arch(GLASS, w, x, 2.1, 6.6, 10.2, 0.1); arch(WOOD, w, x, 1.85, 0.1, 4.95, 0.09); box(SHADE, x - 1.75, x + 1.75, D - 0.35, D, 5.45, 5.65); box(TRIM, x - 1.75, x + 1.75, D - 0.35, D, 6.35, 6.55);
  if (!LIGHT) { for (const e of [-0.4, 0.4]) sheet(DARK, w, x + e - 0.03, x + e + 0.03, 6.6, 10, 0.13); for (let y = 7.3; y < 9.8; y += 0.75) sheet(DARK, w, x - 1.05, x + 1.05, y - 0.03, y + 0.03, 0.13); for (let i = 0; i < 9; i++) box(TRIM, x - 1.3 + i * 0.3, x - 1.12 + i * 0.3, D - 0.27, D - 0.08, 5.65, 6.35); for (const e of [-1.6, 1.6]) box(TRIM, x + e - 0.15, x + e + 0.15, D - 0.32, D, 5.65, 6.35); arch(DARK, w, x, 1.45, 3.3, 4.75, 0.11); }
}

// Towers
for (const k of [-1, 1]) {
  const T = [M + k * 7.35, 7.45], block = (m, r, y0, y1, opt) => rings(m, [[square(T, r), y0], [square(T, r), y1]], opt), stack = (m, list) => rings(m, list.map(([r, y]) => [square(T, r), y]), { base: true });
  const four = (r, g) => { [front(T[1] - r), (u, y, e) => P(T[0] + r + e, T[1] + u - T[0], y), (u, y, e) => P(T[0] - (u - T[0]), T[1] + r + e, y), (u, y, e) => P(T[0] - r - e, T[1] - (u - T[0]), y)].forEach((w) => g((u, y, e = 0) => w(T[0] + u, y, e))); };
  block(WALL, 2.4, 6, 22.6); stack(SHADE, [[2.5, 16.8], [2.65, 17.3]]); if (!LIGHT) stack(TRIM, [[2.55, 19.6], [2.8, 20], [2.8, 20.4]]); stack(TRIM, [[2.55, 22.4], [2.7, 22.7], [2.7, 23.1]]); block(TRIM, 2.4, 23.1, 24.1); block(WALL, 2.05, 24.1, 31.2, { cap: false });
  // Curled feet at the front corners
  if (!LIGHT) for (const e of [-1, 1]) { const u = T[0] + e * 2.25; for (const [d0, d1, y0, y1] of [[3.9, 5.1, 20.5, 22.3], [4.3, 5.1, 22.3, 23.1]]) box(TRIM, u - 0.4, u + 0.4, d0, d1, y0, y1); }
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const Q = [T[0] + x * 1.78, T[1] + y * 1.78], leg = (m, r, y0, y1) => rings(m, [[square(Q, r), y0], [square(Q, r), y1]], { base: y0 > 28 }); leg(TRIM, 0.38, 24.1, 29.9); if (!LIGHT) { leg(SHADE, 0.45, 24.1, 24.5); leg(SHADE, 0.46, 29.3, 29.85); } leg(TRIM, 0.6, 30, 30.35); leg(SHADE, 0.72, 30.35, 30.7); }
  four(2.05, (w) => {
    band(TRIM, w, 0, 30, 1.15, 1.5, 0.3, LIGHT ? 4 : 8, 0.35, PI - 0.35); const a = arc(0, 30, 1.5, LIGHT ? 4 : 8, 0.35, PI - 0.35); for (let i = 1; i < a.length; i++) s.quad(RIM, w(...a[i], 0.3), w(...a[i - 1], 0.3), w(...a[i - 1], -0.3), w(...a[i], -0.3));
    if (!LIGHT) { band(TRIM, w, 0, 29.6, 0.42, 0.68, 0.1, 12, 0, 2 * PI); arch(TRIM, w, 0, 1.95, 24.9, 28.45, 0.05); sheet(TRIM, w, -0.2, 0.2, 28.2, 28.8, 0.14); }
    flat(DARK, (u, y) => w(u, y, 0.08), arc(0, 29.6, 0.42, LIGHT ? 6 : 12, 0, 2 * PI).slice(0, -1)); arch(DARK, w, 0, 1.5, 24.9, 28.2, 0.09);
    if (!LIGHT) { for (let y = 25.2; y < 27.6; y += 0.34) sheet("paint #5b6157", w, -0.72, 0.72, y, y + 0.12, 0.12); sheet(SHADE, w, -1, 1, 24.1, 24.8, 0.06); for (let i = 0; i < 6; i++) sheet(WALL, w, -0.86 + i * 0.31, -0.7 + i * 0.31, 24.2, 24.7, 0.1); sheet(TRIM, w, -1.05, 1.05, 24.75, 24.95, 0.14); }
  });
  stack(SPIRE, LIGHT ? [[2.35, 30.9], [1.4, 32.6], [1.3, 33.2]] : [[2.4, 30.75], [2.35, 31.05], [1.85, 31.6], [1.55, 32.2], [1.4, 32.8], [1.4, 33.2]]); stack(RIM, [[1.45, 33.1], [1.75, 33.4], [1.75, 33.65]]); stack(SPIRE, [[1.5, 33.65], [1.42, 34.6]]); stack(RIM, [[1.55, 34.5], [1.55, 34.7]]);
  stack(SPIRE, LIGHT ? [[1.3, 34.7], [0.62, 35.6], [0.3, 41.4]] : [[1.35, 34.7], [0.95, 35], [0.68, 35.4], [0.62, 35.8], [0.3, 41.3], [0.36, 41.35], [0.36, 41.5]]); turned("metal #3a3a36", T, [[0.14, 41.4], [0.08, 42.6]], 4); turned("gold #c69a45", T, [[0.08, 41.75], [0.27, 41.95], [0.27, 42.2], [0.08, 42.4]], LIGHT ? 4 : 8); c.cross(T, 42.3, 3.2);
  if (!LIGHT) { const [x, , z] = P(...T, 0), t = P(T[0] + 1, T[1], 0), e = [t[0] - x, t[2] - z]; for (const a of [PI / 4, (3 * PI) / 4]) s.bar("metal #3a3a36", [x - 0.6 * cos(a) * e[0], 44.4 - 0.6 * sin(a), z - 0.6 * cos(a) * e[1]], [x + 0.6 * cos(a) * e[0], 44.4 + 0.6 * sin(a), z + 0.6 * cos(a) * e[1]], 0.05); turned("gold #c69a45", T, [[0.04, 44.2], [0.18, 44.4], [0.04, 44.6]], 6); }
}

// In front stand an anchor and a propeller, for the navy and the air force
if (!LIGHT) {
  const I = "metal #34363a", b = (p, q, w, h) => s.bar(I, P(...p), P(...q), w, h), A = M - 7.7, d = -1.5, H = [M + 7.6, -1.5, 1.45];
  b([A, d, 0], [A, d + 0.3, 2.6], 0.18); b([A - 0.55, d + 0.25, 2.1], [A + 0.55, d + 0.25, 2.1], 0.1); for (const e of [-1, 1]) { b([A, d, 0.15], [A + e * 0.7, d, 0.45], 0.2); b([A + e * 0.7, d, 0.45], [A + e * 0.8, d, 1.25], 0.2); }
  for (const a of [-PI / 2, PI / 6, (5 * PI) / 6]) b(H, [H[0] + 1.45 * cos(a), H[1], H[2] + 1.45 * sin(a)], 0.24, 0.1); turned(I, [H[0], H[1]], [[0.05, 1.2], [0.24, 1.35], [0.24, 1.55], [0.05, 1.7]], 8);
}

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "field-cathedral.glb");
