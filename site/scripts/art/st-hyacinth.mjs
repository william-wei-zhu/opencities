// The Dominican church of St. Hyacinth in Warsaw's New Town, with the domed Kotowski chapel at its side and the belfry on Freta Street.
// The plan follows OpenStreetMap. Roofs and heights follow GUGiK's building models and its 0.5 m surface model of 2025. The front and the belfry are measured from Commons photos.
// The windows along the sides, which trees hide in every open photo we found, are drawn by eye.
//   node site/scripts/art/st-hyacinth.mjs st-hyacinth.glb
import { church } from "./church.mjs";

const WALL = "paint #e2dac6", TRIM = "paint #ece6d7", SHADE = "paint #cbc3af", STONE = "stone #a39a89", ROOF = "copper #526b61", DOME = "copper #6da68d", LEAD = "lead #474a47", DARK = "lead #393b39", LOUVER = "paint #2b2a28", GLASS = "glass #39434c";
const c = church({ o: [-141.62, 1260.16], t: [0.7266, -0.6871], at: [-134, 1242] }), { s, P, flat, window, front, left, right } = c, { cos, sin, PI } = Math, MID = 18.2, B = -6;
/** A block without the faces nobody sees: its far side unless `deep`, and its foot when it stands on something. */
const box = (m, u0, u1, d0, d1, y0, y1, deep = y1 - y0 > 6 && d1 - d0 > 3) => {
  const q = (y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)], a = q(y0), b = q(y1); s.quad(m, ...b); if (y0 > 7) s.quad(m, a[3], a[2], a[1], a[0]);
  for (let i = 0; i < 4; i++) if (i !== 2 || deep) s.quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
};
/** Rings of points across and into the church, from the bottom up. */
const rings = (m, list, opt) => s.skin(m, list.map(([pts, y]) => pts.map(([u, d]) => P(u, d, y))), opt);
const turned = (m, [u, d], list, n = 16, off = 0, opt) => rings(m, list.map(([r, y]) => [Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * 2 * PI; return [u + r * cos(a), d + r * sin(a)]; }), y]), opt);
const ball = (at, y, r) => turned("gold #c69a45", at, [[0.1, y - r], [r, y - r * 0.35], [r, y + r * 0.35], [0.1, y + r]], 6);
/** Openings on all sides of a small eight-sided lantern. */
const slits = ([u, d], r, w, y0, y1) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, k = r * cos(PI / 8) + 0.04, q = (x, y) => P(u + k * cos(a) - x * sin(a), d + k * sin(a) + x * cos(a), y); s.quad(LOUVER, q(-w, y0), q(w, y0), q(w, y1), q(-w, y1)); } };
/** A plain opening with a round top. */
const arch = (m, wall, x, w, y0, y1, e) => flat(m, (u, y) => wall(u, y, e), [[x - w / 2, y0], [x + w / 2, y0], ...Array.from({ length: 7 }, (_, i) => [x + (w / 2) * cos((i / 6) * PI), y1 - w / 2 + (w / 2) * sin((i / 6) * PI)])]);
/** A plain side window with a cross of bars. */
const pane = (wall, x, w, y0, y1, arch = true) => {
  const h = w / 2, top = arch ? Array.from({ length: 6 }, (_, i) => [x + h * cos((i / 5) * PI), y1 - h + h * sin((i / 5) * PI)]) : [[x + h, y1], [x - h, y1]], bar = (a, b, c, d) => flat(LOUVER, (u, y) => wall(u, y, 0.1), [[a, b], [c, b], [c, d], [a, d]]);
  flat(GLASS, (u, y) => wall(u, y, 0.07), [[x - h, y0], [x + h, y0], ...top]); bar(x - 0.04, y0, x + 0.04, y1); bar(x - h, y1 - h - 0.08, x + h, y1 - h);
};
/** A square with cut corners. `k` is how much of each side stays straight. */
const cut = ([u, d], r, k = 0.62) => [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]].map(([x, y]) => [u + x * r, d + y * r]);
const square = ([u, d], r) => [[u - r, d - r], [u + r, d - r], [u + r, d + r], [u - r, d + r]];
/** Draws something on both halves of the front. */
const both = (f) => { f((u0, u1) => [u0, u1], (u) => u); f((u0, u1) => [2 * MID - u1, 2 * MID - u0], (u) => 2 * MID - u); };
/** A ledge of two steps, the upper one wider. */
const ledge = (u0, u1, d0, d1, y, h, out) => { box(SHADE, u0 - out / 2, u1 + out / 2, d0 - out / 2, d1, y, y + h * 0.5); box(TRIM, u0 - out, u1 + out, d0 - out, d1, y + h * 0.5, y + h); };

// Nave, aisles and choir
box(WALL, 11.9, 24.9, -1.2, 38.4, B, 18.5); c.gable(ROOF, WALL, 11.9, 24.9, -1.1, 38.4, 18.5, 26.2, 0.4); box(TRIM, 11.65, 25.15, 0, 38.45, 17.7, 18.4);
box(WALL, 5.9, 12, -1, 38.4, B, 11.2); c.lean(ROOF, WALL, 5.6, 11.2, 11.9, 14.3, -1, 38.5); box(TRIM, 5.65, 6, 0, 38.45, 10.5, 11.1);
box(WALL, 24.8, 31.4, -1, 38.4, B, 11.4); c.lean(ROOF, WALL, 31.7, 11.4, 24.9, 14.5, -1, 38.5); box(TRIM, 31.3, 31.65, 0, 38.45, 10.7, 11.3);
const APSE = [[11.9, 38.3], [24.9, 38.3], [24.9, 57.9], [21.4, 62.5], [15, 62.5], [11.9, 57.8]], wider = (k) => APSE.map(([u, d]) => [u + (u > MID ? k : -k), d > 60 ? d + k : d]);
rings(WALL, [[APSE, B], [APSE, 13.8]]); rings(TRIM, [[wider(0.25), 13], [wider(0.25), 13.7]]);
{ const e = wider(0.4).map(([u, d]) => P(u, d, 13.7)), a = P(18.3, 38.4, 23), b = P(18.3, 56.8, 23); s.quad(ROOF, e[1], e[2], b, a); s.quad(ROOF, e[5], e[0], a, b); s.tri(ROOF, e[2], e[3], b); s.tri(ROOF, e[3], e[4], b); s.tri(ROOF, e[4], e[5], b); }
box(WALL, -0.1, 12, 38.4, 57.4, B, 6.2); c.lean(ROOF, WALL, -0.4, 6.1, 12, 13, 38.4, 57.5); box(WALL, -0.1, 6, 25.8, 38.5, B, 6.2); c.lean(ROOF, WALL, -0.4, 6.1, 6, 9.6, 25.7, 38.5);
box(WALL, 24.8, 31.3, 38.3, 44.6, B, 5.4); c.lean(ROOF, WALL, 31.6, 5.4, 24.9, 8.4, 38.3, 44.7); box(WALL, 24.8, 31.3, 44.6, 60.9, B, 3.6); box(LEAD, 24.8, 31.5, 44.6, 61, 3.6, 3.8);
for (const d of [5, 12, 19, 26, 33]) { pane(left(11.9), -d, 1.5, 14.9, 17); pane(right(24.9), d, 1.5, 15, 17); pane(right(31.4), d, 1.7, 5, 9.2); if (d > 8 && d < 25) pane(left(5.9), -d, 1.7, 5, 9.2); }
for (const d of [30, 36, 42, 48, 54]) pane(left(-0.1), -d, 1.2, 2, 4.4, false); for (const d of [48, 54]) pane(right(24.9), d, 1.7, 6, 11.6);
for (const d of [1.6, 8.5, 15.5, 22.5, 29.5, 36.6]) box(TRIM, 31.4, 31.65, d - 0.5, d + 0.5, B, 10.7);
// The small bell turret on the ridge
const T = [18.3, 35.6]; turned(DOME, T, [[1.75, 23], [1.6, 26.8]], 8, 0.5); turned(DOME, T, [[1.25, 26.8], [1.25, 29.6], [1.75, 30.2], [1.3, 31.2], [0.75, 32], [0.7, 33.2], [0.95, 33.5], [0.5, 34.2], [0.12, 36.4]], 8, 0.5);
slits(T, 1.25, 0.24, 27.2, 29.3); c.cross(T, 36.3, 2);

// Kotowski chapel: a low square block, a ribbed dome and a stone lantern
const K = [2.9, 3.35]; box(WALL, -0.1, 6, 0, 6.7, B, 8.6); box(STONE, -0.2, 6, -0.1, 6.8, B, 0.4); ledge(-0.1, 6, 0, 6.8, 8.3, 0.8, 0.45);
for (const [u0, u1] of [[-0.2, 0.8], [4.6, 5.7]]) box(TRIM, u0, u1, -0.12, 0.2, 0.4, 8.3); for (const [d0, d1] of [[-0.12, 0.9], [5.8, 6.75]]) box(TRIM, -0.22, 0.1, d0, d1, 0.4, 8.3);
turned(TRIM, K, [[3.05, 9], [3.05, 9.9]], 16); turned(DOME, K, [[3.2, 9.85], [3, 10.7], [2.4, 11.75], [1.5, 12.5], [0.9, 12.7]], 16);
turned(STONE, K, [[1.15, 12.4], [1.05, 12.9], [0.9, 13], [0.9, 14.9], [1.15, 15.1], [1.15, 15.25]], 8, 0.5); slits(K, 0.9, 0.18, 13.3, 14.6);
turned(DOME, K, [[1.25, 15.2], [0.75, 16], [0.9, 16.4], [0.4, 17], [0.08, 18.5]], 8, 0.5); c.cross(K, 18.4, 1.6);
window(front(-0.0), 2.75, 1.3, 5, 6.7, { glass: GLASS, frame: TRIM }); window(left(-0.1), -3.35, 1.3, 4.6, 6.7, { glass: GLASS, frame: TRIM });

// The front: giant pilasters under a deep ledge that steps out over each of them
box(WALL, 4.8, 31.6, -2.1, -0.4, B, 13); box(STONE, 4.6, 31.8, -2.25, -0.4, B, 0.5); ledge(4.8, 31.6, -2.1, -0.4, 12.1, 1.1, 0.55); box(TRIM, 4.7, 31.7, -2.25, -0.4, 10.2, 10.6);
both((w, m) => {
  for (const [u0, u1, d] of [[4.7, 6.35, -2.75], [6.45, 8.1, -2.75], [11.4, 14, -3.1]]) {
    const [a, b] = w(u0, u1); box(TRIM, a, b, d, -2, B, 9.25);
    box(SHADE, a, b, d + 0.05, -2, 9.25, 9.7); box(TRIM, a - 0.22, b + 0.22, d - 0.22, -2, 9.7, 10.15); for (const u of [a + 0.05, b - 0.05]) flat(TRIM, front(d - 0.24), Array.from({ length: 6 }, (_, i) => [u + 0.27 * cos((i / 6) * 2 * PI), 9.72 + 0.27 * sin((i / 6) * 2 * PI)]));
  }
  for (const [u0, u1, d] of [[4.7, 8.1, -2.75], [11.4, 14, -3.1]]) { const [a, b] = w(u0, u1); box(TRIM, a, b, d, -2, 10.15, 12.1); ledge(a, b, d, -2, 12.1, 1.1, 0.55); }
  const f = front(-2.1), n = m(9.75), h = (m, x0, x1, y0, y1, e) => flat(m, (u, y) => f(u, y, e), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  flat(SHADE, (u, y) => f(u, y, 0.09), Array.from({ length: 9 }, (_, i) => [n + 0.7 * cos((i / 8) * PI), 4.4 + 0.7 * sin((i / 8) * PI)]).concat([[n - 0.7, 1.1], [n + 0.7, 1.1]])); h(TRIM, n - 1.65, n - 0.75, 4.1, 4.3, 0.14); h(TRIM, n + 0.75, n + 1.65, 4.1, 4.3, 0.14); h(TRIM, n - 1.05, n + 1.05, 6.4, 8.7, 0.06); h(WALL, n - 0.9, n + 0.9, 6.55, 8.55, 0.1);
  // Pedestals with two obelisks each
  const [a, b] = w(4.85, 8); box(TRIM, a, b, -2.6, -0.9, 13.1, 15.4); box(WALL, a - 0.12, b + 0.12, -2.72, -0.8, 13.1, 13.6); ledge(a, b, -2.6, -0.9, 15.4, 0.55, 0.25);
  for (const u of [m(5.65), m(7.2)]) rings(TRIM, [[square([u, -1.75], 0.6), 15.9], [square([u, -1.75], 0.17), 20.2]]);
  // The curved shoulder beside the upper part
  const top = [[8, 15.2], [9, 15.7], [9.9, 16.8], [10.5, 18.1], [10.9, 19.3], [11.7, 20.2]], q = (u, d, y) => P(m(u), d, y), flip = m(0) > 1;
  const tri = (k, ...p) => s.tri(k, ...(flip ? p.reverse() : p)), four = (k, a, b, c, d) => { tri(k, a, b, c); tri(k, a, c, d); };
  for (let i = 1; i < top.length; i++) { const [u0, y0] = top[i - 1], [u1, y1] = top[i]; four(WALL, q(u0, -1.95, 13), q(u1, -1.95, 13), q(u1, -1.95, y1), q(u0, -1.95, y0)); four(WALL, q(u1, -1.2, 13), q(u0, -1.2, 13), q(u0, -1.2, y0), q(u1, -1.2, y1)); four(LEAD, q(u0, -2.1, y0), q(u1, -2.1, y1), q(u1, -1.1, y1), q(u0, -1.1, y0)); four(TRIM, q(u0, -2.1, y0 - 0.35), q(u1, -2.1, y1 - 0.35), q(u1, -2.1, y1), q(u0, -2.1, y0)); }
});
// Upper part with its pediment
box(WALL, 11.6, 24.8, -2.1, -1, 13, 20.2); box(TRIM, 11.4, 25, -2.3, -1, 13.2, 14); both((w) => { const [a, b] = w(11.5, 13.3), [e, g] = w(13.3, 13.9); box(TRIM, a, b, -2.55, -1, 13.2, 19.6); box(TRIM, e, g, -2.32, -1, 13.2, 19.6); box(SHADE, a - 0.1, b + 0.1, -2.65, -1, 19.3, 19.6); box(TRIM, a, b, -2.55, -1, 19.6, 20.3); ledge(a, b, -2.55, -1, 20.3, 1.2, 0.5); });
ledge(11.6, 24.8, -2.1, -1, 20.3, 1.2, 0.5); box(TRIM, 14.2, 22.2, -2.2, -1, 19.2, 19.4);
{ const p = [[11.3, 21.4], [25.1, 21.4], [MID, 26]]; flat(WALL, front(-2.1), p); flat(WALL, c.back(-1), p.map(([u, y]) => [-u, y]).reverse()); for (const [a, b] of [[p[0], p[2]], [p[2], p[1]]]) { s.bar(TRIM, P(a[0], -1.85, a[1] + 0.15), P(b[0], -1.85, b[1] + 0.15), 1.7, 0.7); s.bar(LEAD, P(a[0], -1.85, a[1] + 0.52), P(b[0], -1.85, b[1] + 0.52), 1.9, 0.08); } }
window(front(-2.1), MID, 0.65, 22.3, 23.6, { glass: LOUVER, arch: false }); window(front(-2.1), MID, 2.9, 13.6, 17.4, { glass: GLASS, frame: TRIM }); for (let i = 0; i < 5; i++) s.bar(LOUVER, P(MID - 1.6 + i * 0.8, -2.75, 13.2), P(MID - 1.6 + i * 0.8, -2.75, 14.1), 0.05); s.bar(LOUVER, P(MID - 1.65, -2.75, 14.1), P(MID + 1.65, -2.75, 14.1), 0.07);
for (const [u, y] of [[MID, 26.5], [12.3, 21.7], [2 * MID - 12.3, 21.7]]) { box(TRIM, u - 0.55, u + 0.55, -2.35, -1.25, y - 0.6, y + 0.6); turned("stone #827d73", [u, -1.8], [[0.42, y + 0.6], [0.32, y + 1.8], [0.42, y + 2.35], [0.18, y + 2.6], [0.2, y + 2.9], [0.1, y + 3.1]], 5); }

// Porch, and the round stair beside it
const F = front(-8); box(WALL, 14.9, 21.5, -8, -2, B, 8.3); box(STONE, 14.8, 21.6, -8.1, -2, B, 0.4); for (const u of [14.85, 20.25]) box(TRIM, u, u + 1.3, -8.12, -7, 0.4, 7.6); box(TRIM, 14.78, 15.5, -8, -6.9, 0.4, 7.6); box(TRIM, 20.9, 21.62, -8, -6.9, 0.4, 7.6);
ledge(14.9, 21.5, -8, -2, 7.7, 0.7, 0.35); c.gable(ROOF, WALL, 14.9, 21.5, -7.9, -2, 8.4, 10.8, 0.5); for (const [a, b] of [[14.5, MID], [MID, 21.9]]) s.bar(TRIM, P(a, -8.05, a < 15 ? 8.4 : 10.8), P(b, -8.05, b > 21 ? 8.4 : 10.8), 0.55, 0.42); c.cross([MID, -8], 10.9, 1);
const sheet = (m, u0, u1, y0, y1, e) => flat(m, (u, y) => F(u, y, e), [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]); sheet(STONE, 16.85, 19.55, -0.5, 4.3, 0.06); sheet("paint #26241f", 17.2, 19.2, -0.5, 3.9, 0.1); box(STONE, 16.5, 19.9, -8.4, -8, 4.75, 5); sheet("stone #a5735c", 17.6, 18.8, 5.8, 6.4, 0.08);
window(left(14.9), 5.5, 1.1, 5.6, 6.8, { glass: LOUVER, arch: false }); turned(WALL, [21.7, -3], [[2.5, B], [2.5, 6.8]], 16); turned(ROOF, [21.7, -3], [[2.65, 6.8], [1.2, 7.6], [0.1, 8]], 16);

// Belfry
const G = [28.75, -11.75], four = (f) => { f((u, y, e = 0) => P(G[0] + u, G[1] - 3.5 - e, y), 0); f((u, y, e = 0) => P(G[0] + 3.5 + e, G[1] + u, y), 1); f((u, y, e = 0) => P(G[0] - u, G[1] + 3.5 + e, y), 2); f((u, y, e = 0) => P(G[0] - 3.5 - e, G[1] - u, y), 3); };
const block = (m, r, y0, y1) => rings(m, [[square(G, r), y0], [square(G, r), y1]]), slope = (m, r0, y0, r1, y1) => rings(m, [[square(G, r0), y0], [square(G, r1), y1]]);
block(WALL, 3.5, B, 11.6); block(STONE, 3.72, B, 0.9); block(TRIM, 3.75, 9.3, 9.6); block(SHADE, 3.8, 10.6, 11); block(TRIM, 4.15, 11, 11.5); slope(LEAD, 4.2, 11.5, 3.4, 12); block(WALL, 3.4, 11.9, 19); block(SHADE, 3.65, 18.6, 19.1); block(TRIM, 4, 19.1, 19.7);
for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = G[0] + x * 2.95, d = G[1] + y * 2.95; rings(TRIM, [[square([u, d], 0.7), B], [square([u, d], 0.7), 11]]); rings(TRIM, [[square([u, d], 0.8), 8.9], [square([u, d], 0.8), 9.6]]); rings(TRIM, [[square([u, d], 0.58), 11.9], [square([u, d], 0.58), 18.6]]); }
four((w, k) => { const v = (u, y, e = 0) => w(u, y, e - 0.1); arch(TRIM, v, 0, 2.6, 12.8, 17.3, 0.05); arch(LOUVER, v, 0, 2, 13.1, 17, 0.09); for (let y = 13.4; y < 16; y += 0.8) flat("paint #45423e", (u, q) => v(u, q, 0.11), [[-0.98, y], [0.98, y], [0.98, y + 0.1], [-0.98, y + 0.1]]); if (k !== 1) window(w, 0.1, 1.1, 4.3, 6.1, { glass: GLASS, frame: TRIM, arch: false }); });
four((w, k) => { if (k) return; window(w, 0.6, 1.8, 0.9, 2.7, { glass: GLASS, frame: TRIM }); flat(STONE, (u, y) => w(u, y, 0.05), [[-2.15, -0.5], [-0.75, -0.5], [-0.75, 2.2], [-1.1, 2.6], [-1.8, 2.6], [-2.15, 2.2]]); flat(LOUVER, (u, y) => w(u, y, 0.1), [[-1.9, -0.5], [-1, -0.5], [-1, 1.9], [-1.25, 2.25], [-1.65, 2.25], [-1.9, 1.9]]); });
rings(DARK, [[square(G, 4.25), 19.7], [square(G, 3.4), 20.8], [square(G, 2.95), 21.3], [square(G, 2.95), 21.6], [square(G, 2.6), 22.1]]);
const oct = (m, list, k) => rings(m, list.map(([r, y]) => [cut(G, r, k), y])); oct(DARK, [[2.6, 22], [2.2, 22.9], [2.2, 28.1]]); oct(DARK, [[2.25, 27.6], [2.55, 28.2], [2.8, 28.7], [2.8, 28.95]]); oct("lead #56675f", [[2.65, 28.95], [2.3, 29.6], [1.6, 30.3], [1.1, 31]]); oct(DARK, [[1.05, 31], [1.05, 31.5], [1.5, 31.9], [1.5, 32.3], [0.95, 32.7]]);
oct("copper #7fa191", [[0.95, 32.6], [0.6, 33.4], [0.32, 35], [0.15, 37]], 0.45);
for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rings(DARK, [[square([G[0] + x * 1.86, G[1] + y * 1.86], 0.42), 22.3], [square([G[0] + x * 1.82, G[1] + y * 1.82], 0.28), 23.2], [square([G[0] + x * 1.82, G[1] + y * 1.82], 0.28), 27.6], [square([G[0] + x * 2.1, G[1] + y * 2.1], 0.45), 28.6]]);
four((w) => { const v = (u, y, e = 0) => w(u, y, e - 1.3); arch("lead #555855", v, 0, 1.75, 23.3, 27.7, 0.09); flat(LOUVER, (u, y) => v(u, y, 0.14), [[-0.5, 23.4], [0.5, 23.4], [0.5, 25.7], [-0.5, 25.7]]); flat("lead #7b7f79", (u, y) => v(u, y, 0.14), Array.from({ length: 10 }, (_, i) => [0.48 * cos((i / 10) * 2 * PI), 26.6 + 0.48 * sin((i / 10) * 2 * PI)])); });
ball(G, 37.2, 0.35); c.cross(G, 37.4, 2.8);

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "st-hyacinth.glb");
