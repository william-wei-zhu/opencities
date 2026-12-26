// The Jesuit church of Our Lady of Grace beside Warsaw's cathedral: a tall pink nave behind a stepped front, a domed choir, a low corner wing, and a slender tower with a green helmet.
// The plan and the heights of the nave, wing, dome, tower and ledges follow GUGiK's 0.5 m surface model and its 3D roofs. The front is measured from a photo set to those heights, and the rest is drawn by eye from Commons photos.
//   node site/scripts/art/jesuit-church.mjs jesuit-church.glb          the detailed church
//   node site/scripts/art/jesuit-church.mjs --light jesuit-church.glb  without its small ornament, for the shape seen from far away
import { church } from "./church.mjs";

const PINK = "paint #d26c60", DEEP = "paint #bd564e", CREAM = "paint #e8dcc0", LEDGE = "paint #d9caa8", STONE = "stone #b9ae9c", DARKSTONE = "stone #8d877d", STEP = "stone #a3a29e", TILE = "tile #a4523f", GREEN = "copper #74a794", OLD = "copper #58786c", DARK = "glass #343a42", DOOR = "paint #3b352d", GOLD = "gold #c99b3f", IRON = "metal #33322f", WHITE = "stone #eeece6";
const LIGHT = process.argv.includes("--light"), { cos, sin, PI } = Math, c = church({ o: [130.5, 989.1], t: [8.8, -9.6], at: [145, 998] }), { s, P, front, left, right, back } = c;
/** A window. From far away, or walled up, it is a frame and a pane without bars. */
const window = (wall, x, w, y0, y1, o = {}) => { if (!LIGHT && !o.blind) return c.window(wall, x, w, y0, y1, o); const top = (e) => (o.arch === false ? [[x + w / 2 + e, y1 + e], [x - w / 2 - e, y1 + e]] : arc(x, y1 - w / 2, w / 2 + e, w / 2 + e, 0, 180, LIGHT ? 4 : 8)), pane = (m, e, z) => c.flat(m, (p, q) => wall(p, q, z), [[x - w / 2 - e, y0 - e], [x + w / 2 + e, y0 - e], ...top(e)]); if (o.frame) pane(o.frame, 0.3, 0.05); pane(o.glass ?? DARK, 0, 0.1); };
/** Ornament too small to see from far away. */
const fine = (f) => { if (!LIGHT) f(); };
/** Round things have fewer sides from far away. */
const turned = (m, at, list, n = 24, off = 0) => {
  if (!LIGHT) return c.turned(m, at, list, n, off);
  const [x, , z] = P(...at, 0), k = n > 8 ? Math.round(n * 0.55) : n, some = list.length > 6 ? list.filter((_, i) => i % 2 === 0 || i === list.length - 1) : list;
  s.skin(m, some.map(([r, y]) => Array.from({ length: k }, (_, i) => { const e = ((i + off) / k) * 2 * PI; return [x + r * cos(e), y, z - r * sin(e)]; })), { cap: some.at(-1)[0] > 0.3 });
};
/** A block between u0 and u1, d0 and d1. */
const box = (m, u0, u1, d0, d1, y0, y1) => { const [a, b] = [y0, y1].map((y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)]); for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; s.quad(m, a[i], a[n], b[n], b[i]); } s.quad(m, ...b); if (!LIGHT && y0 > 0) s.quad(m, a[3], a[2], a[1], a[0]); };
const ball = (at, y, r) => (LIGHT ? c.turned(GOLD, at, [[r * 0.4, y - r * 0.9], [r, y], [r * 0.4, y + r * 0.9]], 5) : c.ball(at, y, r));
const M = 6.5, both = (f) => { f(-1); f(1); };
/** A block on the front, from x0 to x1 to the right of the middle, standing `out` from the line of the front. Backs are inside the wall, so they are left out. */
const slab = (m, x0, x1, y0, y1, out, deep = 0.6) => { const [a, b] = x0 < x1 ? [M + x0, M + x1] : [M + x1, M + x0], q = (u, y) => [P(u, -out, y), P(u, deep, y)], [e, E] = q(a, y0), [f, F] = q(b, y0), [g, G] = q(b, y1), [h, H] = q(a, y1); s.quad(m, e, f, g, h); if (LIGHT && out < 0.01 && m !== PINK) return; s.quad(m, f, F, G, g); s.quad(m, E, e, h, H); s.quad(m, h, g, G, H); if (!LIGHT || out > 0.2) s.quad(m, E, F, f, e); };
/** A solid from an outline on the front, given as points across and up, counterclockwise. */
const plate = (m, list, out, deep = 0.6) => { const f = list.map(([x, y]) => P(M + x, -out, y)), b = list.map(([x, y]) => P(M + x, deep, y)); for (let i = 1; i + 1 < f.length; i++) { s.tri(m, f[0], f[i], f[i + 1]); } f.forEach((p, i) => { const n = (i + 1) % f.length; s.quad(m, p, b[i], b[n], f[n]); }); };
const mirror = (k, list) => (k > 0 ? list : list.map(([x, y]) => [-x, y]).reverse());
const arc = (x, y, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * PI) / 180; return [x + rx * cos(a), y + ry * sin(a)]; });
/** A curved band, `w` wide, round x and y. `flatter` squeezes it from above. */
const band = (m, x, y, r, w, a0, a1, n, out, deep = 0.5, flatter = 1) => { if (LIGHT) n = Math.ceil(n / 2); const ring = (e, d) => arc(x, y, e, e * flatter, a0, a1, n).map(([p, q]) => P(M + p, d, q)), o = ring(r, -out), i = ring(r - w, -out), O = ring(r, deep), I = ring(r - w, deep); for (let k = 0; k < n; k++) { s.quad(m, i[k], o[k], o[k + 1], i[k + 1]); s.quad(m, o[k], O[k], O[k + 1], o[k + 1]); s.quad(m, i[k + 1], I[k + 1], I[k], i[k]); } };

// Nave, side aisle and the low choir
box(PINK, -2, 12.9, 0.6, 24.6, -2, 23); c.gable(TILE, PINK, -2.1, 13.1, 1, 24.7, 23, 33.1); box(CREAM, -2.25, 13.15, 1, 24.7, 21.9, 22.5); box(LEDGE, -2.4, 13.4, 1, 24.8, 22.5, 23.05); box(OLD, 13.35, 13.6, 1.2, 24.8, 22.85, 23.1);
box(PINK, -7.5, -1.9, 7, 19, -2, 13.1); box(CREAM, -7.65, -1.9, 7, 19, 12.5, 13.1); c.lean(TILE, PINK, -7.8, 13.1, -1.9, 16.4, 7, 19.1);
box(PINK, -11.4, -2, 19, 32.3, -2, 15.4); box(CREAM, -11.55, -2, 18.9, 32.45, 14.8, 15.4); c.lean(TILE, PINK, -11.7, 15.4, -5.6, 19, 18.9, 32.5); box(PINK, -9, -7.5, 14, 19, -2, 8);
box(PINK, 2.5, 12.8, 24.6, 37.2, -2, 13.3); box(CREAM, 2.35, 12.95, 24.6, 37.35, 12.7, 13.3); c.gable(TILE, PINK, 2.4, 12.9, 24.6, 37.3, 13.3, 17, 0.25);
for (const d of [7.6, 13.4, 19]) { box(CREAM, 12.8, 13.35, d - 0.65, d + 0.65, 0.2, 18.9); box(LEDGE, 12.8, 13.45, d - 0.75, d + 0.75, 18.9, 19.15); }
for (const d of [4.6, 10.5, 16.2]) { window(right(12.9), d, 1.7, 6.8, 11.2, { arch: false }); box(LEDGE, 12.9, 13.1, d - 1.15, d + 1.15, 6.5, 6.75); window(right(12.9), d, 1.6, 16.5, 17.9, { arch: false }); box(LEDGE, 12.9, 13.1, d - 1.1, d + 1.1, 16.25, 16.45); }
if (!LIGHT) for (const d of [4, 9, 14, 19]) { box(OLD, 11.3, 12.5, d - 0.45, d + 0.45, 23.7, 24.6); c.flat(DARK, right(12.5), [[d - 0.3, 23.9], [d + 0.3, 23.9], [d + 0.3, 24.45], [d - 0.3, 24.45]].map(([x, y]) => [x, y])); }
for (const d of [10, 15]) { window(left(-7.5), -d, 1.5, 6, 9.6, { frame: CREAM }); } for (const d of [9, 14, 19]) window(left(-2), -d, 1.5, 18.6, 20.8, { frame: CREAM });
for (const u of [5, 7.7, 10.4]) { window(back(37.2), -u, 1.3, 8, 10.6, { frame: CREAM }); window(back(37.2), -u, 1.2, 3, 5.4, { frame: CREAM, arch: false }); } for (const u of [-9.4, -6.2, -3.4]) { window(back(32.3), -u, 1.2, 9.6, 12.2, { frame: CREAM }); window(back(32.3), -u, 1.2, 4, 6.4, { frame: CREAM, arch: false }); }

// Dome over the choir, with a tall onion on a black skirt
const HUB = [5.4, 28]; turned(PINK, HUB, [[4.75, 12], [4.75, 27.6]], 20); turned(CREAM, HUB, [[4.8, 26.9], [5.1, 27.6], [5.1, 27.9]], 20);
turned(GREEN, HUB, [[5.25, 27.9], [4.95, 28.9], [4.35, 30.1], [3.4, 31.3], [2.4, 32]], 20); turned(OLD, HUB, [[2.55, 31.9], [2.1, 32.6], [1.9, 33.2], [1.6, 33.5]], 8, 0.5);
turned(GREEN, HUB, [[1.35, 33.5], [1.85, 34.3], [2, 35.1], [1.8, 36], [1.15, 37.3], [0.65, 38.7], [0.35, 40.4], [0.18, 41]], 12); ball(HUB, 41.4, 0.45);

// The corner wing, with a statue over its door and a bear at the steps
box(PINK, -7.1, 0.3, -4.6, 7, -2, 13); box(CREAM, -7.3, 0.5, -4.8, 7, 12.2, 12.9); box(LEDGE, -7.5, 0.7, -5, 7, 12.9, 13.35); box(DARKSTONE, -7.25, 0.4, -4.75, 7, -2, 1.75);
{ const y = 13.35, A = P(-7.7, -5.2, y), B = P(0.9, -5.2, y), C = P(0.9, 0.3, y), D = P(-7.7, 7.1, y), T = P(-3.5, -1, 16.1), R = P(-3.5, 7.1, 16.1), E = P(0.9, 7.1, y); s.tri(TILE, A, B, T); s.tri(TILE, B, C, T); s.quad(TILE, C, E, R, T); s.quad(TILE, D, A, T, R); s.tri(PINK, E, D, R); }
for (const [u0, u1] of [[-7.25, -5.9], [-0.9, 0.42]]) box(CREAM, u0, u1, -4.75, -4.5, 1.75, 12.2); for (const [d0, d1] of [[-4.75, -3.6], [-0.95, 0.2]]) box(CREAM, 0.2, 0.44, d0, d1, 1.75, 12.2);
{ const w = right(0.3), f = front(-4.6), m = -2.25; window(f, -3.4, 2, 8, 11.3, { glass: DEEP, frame: CREAM, blind: true }); box(LEDGE, -4.8, -2, -4.85, -4.5, 7.45, 7.7); if (!LIGHT) for (const u of [-3.95, -2.85]) window(f, u, 0.75, 4, 6.6, { glass: DEEP, blind: true }); box(LEDGE, -4.8, -2, -4.85, -4.5, 3.55, 3.8);
  c.flat(DEEP, (x, y) => w(x, y, 0.06), [[m - 0.85, 9.5], [m + 0.85, 9.5], ...arc(m, 11.1, 0.85, 0.28, 0, 180, 6)]); box(OLD, 0.3, 0.5, m - 0.95, m + 0.95, 9.36, 9.5);
  c.flat("paint #3d4046", (x, y) => w(x, y, 0.06), [[m - 0.42, 5.9], [m + 0.42, 5.9], ...arc(m, 7.6, 0.42, 0.42, 0, 180, 8)]); box(LEDGE, 0.3, 0.65, m - 0.6, m + 0.6, 5.65, 5.88);
  turned(WHITE, [0.48, m], [[0.24, 5.88], [0.24, 6.2], [0.3, 6.22], [0.25, 6.7], [0.27, 7.1], [0.1, 7.32], [0.13, 7.5], [0.05, 7.72]], 8);
  box(STONE, 0.25, 0.48, m - 0.8, m + 0.8, 1.8, 4.5); c.flat("paint #35261f", (x, y) => w(x, y, 0.22), [[m - 0.52, 1.8], [m + 0.52, 1.8], [m + 0.52, 4.2], [m - 0.52, 4.2]]); if (!LIGHT) for (const y of [2.7, 3.2, 3.7]) both((k) => c.flat(DARK, (x, q) => w(x, q, 0.24), [[m + k * 0.24 - 0.17, y], [m + k * 0.24 + 0.17, y], [m + k * 0.24 + 0.17, y + 0.38], [m + k * 0.24 - 0.17, y + 0.38]])); box(STONE, 0.3, 0.42, m - 0.25, m + 0.25, 4.5, 5); }
/** A rounded lump, longer one way than the others, for the bear. */
const lump = (m, u, d, y, a, b, h) => s.skin(m, [-0.9, -0.4, 0.2, 0.7, 0.96].map((k) => { const r = Math.sqrt(1 - k * k); return Array.from({ length: 8 }, (_, i) => { const e = (i / 8) * 2 * PI; return P(u + a * r * cos(e), d - b * r * sin(e), y + h * k); }); }));
box(DARKSTONE, 0.45, 2, -5.3, -4.1, -1, 1.7); { const m = "stone #a9a295"; lump(m, 1.15, -4.65, 2.1, 0.75, 0.42, 0.48); if (!LIGHT) { lump(m, 0.62, -4.75, 2.35, 0.34, 0.3, 0.32); lump(m, 0.38, -4.8, 2.22, 0.2, 0.16, 0.16); lump(m, 0.7, -4.98, 1.85, 0.42, 0.14, 0.17); lump(m, 1.65, -4.95, 1.9, 0.38, 0.17, 0.22); } }

// Steps up to the door, and the ramp on their right
for (let i = 0; i < 8; i += LIGHT ? 3 : 1) {
  const y = 1.8 - i * 0.16, d = -2.4 - i * 0.36, u = i < 3 ? 9 + i * 0.3 : 11 + (i - 3) * 0.36, r = 1.1, ring = [[0.3, 0], [0.3, d], [u - r, d], ...[1, 2, 3].map((k) => [u - r + r * sin((k * PI) / 6), d + r - r * cos((k * PI) / 6)]), [u, 0]];
  s.skin(STEP, [LIGHT ? 0 : -1, y].map((h) => ring.map(([a, b]) => P(a, b, h))));
}
{ const y = (u) => 1.8 - ((u - 8.9) / 4.9) * 1.2, a = 8.9, b = 13.8, q = (u, d, h) => P(u, d, h); s.quad(STEP, q(a, -1.9, y(a)), q(b, -1.9, y(b)), q(b, -0.4, y(b)), q(a, -0.4, y(a))); s.quad(STONE, q(a, -2, 0), q(b, -2, 0), q(b, -2, y(b) + 0.2), q(a, -2, y(a) + 0.2)); s.quad(STONE, q(b, -1.8, 0), q(a, -1.8, 0), q(a, -1.8, y(a) + 0.2), q(b, -1.8, y(b) + 0.2)); s.quad(STONE, q(a, -2, y(a) + 0.2), q(b, -2, y(b) + 0.2), q(b, -1.8, y(b) + 0.2), q(a, -1.8, y(a) + 0.2)); if (!LIGHT) for (const u of [9, 10.6, 12.2, 13.7]) s.bar(IRON, q(u, -1.9, y(u)), q(u, -1.9, y(u) + 1.1), 0.05); s.bar(IRON, q(9, -1.9, y(9) + 1.1), q(13.7, -1.9, y(13.7) + 1.1), 0.06); }

// Front, first storey: pink wall, four giant pilasters with leafy capitals, and a ledge that steps forward over each
slab(PINK, -6.4, 6.4, 1, 23, -0.45, 1.2); slab(LEDGE, -6.4, 6.4, 0, 2.35, -0.3);
const POSTS = [[4.95, 6.5], [1.52, 2.74]], deep = (i) => (i ? 0.6 : 2);
/** A ledge that runs along the front in growing steps, and stands further out over the pilasters. */
const ledge = (y, steps, half, posts, side = 0.6) => { if (LIGHT) steps = [[CREAM, steps.reduce((h, p) => h + p[1], 0), steps.at(-1)[2] * 0.8]]; for (const [m, h, out] of steps) { slab(m, -half - out * 0.7, half + out * 0.7, y, y + h, out - 0.35, side); posts.forEach(([a, b], i) => both((k) => slab(m, k * (a - out * 0.35), k * (b + out * (i ? 0.35 : 0.72)), y, y + h, out, i ? 0.6 : side))); y += h; } };
POSTS.forEach(([a, b], i) => both((k) => {
  const S = (m, e, y0, y1, d = deep(i)) => slab(m, k * (a - e), k * (b + e), y0, y1, e, d);
  S(DARKSTONE, 0.3, -1, 1.75); if (!LIGHT) S(STONE, 0.26, 1.75, 2); S(STONE, 0.15, LIGHT ? 1.75 : 2, 2.4); S(CREAM, 0, 2.4, 11.4);
  if (!LIGHT) S(STONE, 0.07, 11.35, 11.5); S(STONE, 0.02, 11.4, 12.3); S(STONE, 0.27, 12.3, 12.5);
  if (LIGHT) return;
  const n = i ? 3 : 4, w = (b - a) / n, leaf = (at, y, h, r) => { const x = k * at, z = w * 0.42; plate(STONE, [[x - z, y], [x + z, y], [x + z * 0.8, y + h], [x - z * 0.8, y + h]], r * 0.5, 0.1); slab(STONE, x - z * 0.75, x + z * 0.75, y + h - 0.12, y + h, r, 0.1); };
  for (let j = 0; j < n; j++) leaf(a + w * (j + 0.5), 11.5, 0.36, 0.18); for (let j = 1; j < n; j++) leaf(a + w * j, 11.8, 0.34, 0.2);
  for (const x of [a - 0.02, b + 0.02]) { const q = arc(k * x, 12.14, 0.19, 0.19, 0, 315, 7); plate(STONE, q, 0.27, 0.1); }
  if (!i && k > 0) for (const d of [0.25, 0.75, 1.25, 1.75]) box(STONE, M + b, M + b + 0.2, d - 0.18, d + 0.18, 11.5, 11.95);
}));
ledge(12.5, [[CREAM, 0.42, 0.05], [LEDGE, 0.1, 0.16], [CREAM, 0.4, 0.1], [LEDGE, 0.12, 0.24]], 6.4, POSTS, 2); POSTS.forEach(([a, b], i) => both((k) => slab(CREAM, k * a, k * b, 13.5, 14.4, 0, deep(i))));
ledge(14.4, [[CREAM, 0.35, 0.18], [LEDGE, 0.25, 0.4], [CREAM, 0.55, 0.85], [LEDGE, 0.3, 1.02], [CREAM, 0.42, 1.18], [OLD, 0.1, 1.28]], 6.4, POSTS, 2.1);

/** The ribs of a shell in the top of a niche. */
const shell = (x, y) => fine(() => { for (let i = 0; i < 6; i++) flat(PINK, [[x, y + 0.02], ...arc(x, y + 0.02, 0.46, 0.46, i * 30 + 5, i * 30 + 25, 1)], 0.08); });
// Door, windows, shell niches and the panels between the pilasters
const f = front(0.45), at = (x) => M + x, flat = (m, list, out) => c.flat(m, (x, y) => f(at(x), y, out), list), rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const frame = (m, x0, x1, y0, y1, w, out) => { slab(m, x0 - w, x0, y0, y1 + w, out); slab(m, x1, x1 + w, y0, y1 + w, out); slab(m, x0, x1, y1, y1 + w, out); };
frame(STONE, -0.92, 0.92, 1.8, 5.2, 0.38, -0.1); flat(DOOR, rect(-0.92, 0.92, 1.8, 5.2), 0.06); flat(IRON, rect(-0.02, 0.02, 1.8, 5.2), 0.08); fine(() => { const B = "metal #5b5142"; lump(B, at(0), 0.42, 4.5, 0.2, 0.18, 0.62); lump(B, at(0), 0.42, 5, 0.13, 0.2, 0.16); both((k) => { lump(B, at(k * 0.45), 0.42, 3.35, 0.32, 0.16, 0.18); plate(B, mirror(k, [[0.55, 3.3], [0.85, 3.2], [0.8, 3.9], [0.6, 3.75]]), -0.33); }); });
slab(STONE, -1.05, 1.05, 5.58, 6.35, -0.2); flat(WHITE, rect(-0.65, 0.65, 5.7, 6.25), 0.3); slab(STONE, -1.45, 1.45, 6.35, 6.6, 0.15); plate(STONE, arc(0, 5.75, 1.45, 1.45, 36, 144, 8), -0.1); band(DARKSTONE, 0, 5.72, 1.66, 0.22, 32, 148, 8, 0.2);
frame(CREAM, -0.72, 0.72, 8.1, 10.9, 0.42, -0.25); slab(CREAM, -0.8, 0.8, 11.3, 11.6, -0.2); slab(LEDGE, -1.35, 1.35, 7.75, 8.05, -0.02); window(f, M, 1.42, 8.1, 10.9, { glass: DARK, arch: false });
both((k) => {
  const x = k * 3.84; frame(CREAM, x - 0.48, x + 0.48, 8.3, 10.4, 0.18, -0.28); band(CREAM, x, 10.4, 0.68, 0.18, 0, 180, 8, -0.24); flat(DEEP, [[x - 0.48, 8.3], [x + 0.48, 8.3], ...arc(x, 10.4, 0.48, 0.48, 0, 180, 8)], 0.05); shell(x, 10.4); slab(CREAM, x - 0.55, x + 0.55, 10.32, 10.42, -0.26); slab(LEDGE, x - 0.85, x + 0.85, 8, 8.28, -0.05);
  if (!LIGHT) frame(CREAM, x - 0.55, x + 0.55, 6.15, 7.2, 0.16, -0.32); slab(CREAM, x - 0.71, x + 0.71, 6, 6.15, -0.32); fine(() => { s.bar(IRON, P(at(x), 0.4, 6.85), P(at(x), -0.05, 6.85), 0.05); turned("lamp #e8dcae", [at(x), -0.05], [[0.12, 6.3], [0.19, 6.7]], 4); turned(IRON, [at(x), -0.05], [[0.22, 6.7], [0.04, 6.88]], 4); });
  frame(CREAM, x - 0.5, x + 0.5, 2.4, 5.45, 0.17, -0.32); flat("paint #7f1d22", rect(x - 0.38, x + 0.38, 2.55, 5.3), 0.07); flat("paint #d3a94a", arc(x, 4.85, 0.25, 0.28, 0, 315, 7), 0.1);
});

// Second storey: broad pilasters, a window under a curved pediment, and niches under pointed ones
const HIGH = [[5.2, 6.35], [1.6, 2.74]];
HIGH.forEach(([a, b], i) => both((k) => { slab(CREAM, k * a, k * b, 16.5, 21.75, -0.05, i ? 0.6 : 2); if (!LIGHT) slab(LEDGE, k * (a - 0.05), k * (b + 0.05), 21.2, 21.35, 0.02, i ? 0.6 : 2); if (!i) plate(CREAM, mirror(k, [[6.35, 16.5], [6.75, 16.5], [6.75, 18.5], [6.35, 19]]), -0.3, 1.8); }));
ledge(21.75, [[CREAM, 0.3, 0.12], [LEDGE, 0.2, 0.26], [CREAM, 0.45, 0.48], [LEDGE, 0.35, 0.62], [OLD, 0.1, 0.7]], 6.25, HIGH, 1.9);
const aedicule = (x, w) => { both((k) => { slab(CREAM, x + k * (w - 0.36), x + k * w, 16.5, 20.2, -0.22); if (!LIGHT) slab(LEDGE, x + k * (w - 0.42), x + k * (w + 0.06), 19.95, 20.2, -0.16); }); slab(CREAM, x - w - 0.08, x + w + 0.08, 20.2, 20.5, -0.12); };
aedicule(0, 1.42); band(CREAM, 0, 19.4, 1.92, 0.24, 37, 143, 8, 0); window(f, M, 1.45, 16.7, 19.5, { frame: PINK });
both((k) => { const x = k * 3.95; aedicule(x, 1.1); for (const q of [-1, 1]) plate(CREAM, mirror(q, [[0, 21.45], [1.25, 20.5], [1.25, 20.72], [0, 21.7]]).map(([a, y]) => [a + x, y]), 0); band(CREAM, x, 19.1, 0.6, 0.12, 0, 180, 8, -0.24); if (!LIGHT) both((q) => slab(CREAM, x + q * 0.48, x + q * 0.6, 16.6, 19.1, -0.28)); flat(DEEP, [[x - 0.48, 16.6], [x + 0.48, 16.6], ...arc(x, 19.1, 0.48, 0.48, 0, 180, 8)], 0.05); shell(x, 19.1); });

// Gable in three steps, with the signs of Jesus and Mary, gilded balls and two stone spikes
const letters = (list, m, x, y, w, h, out) => fine(() => { for (const [a, b, p, q] of list) s.bar(m, P(at(x + a * w), -out, y + b * h), P(at(x + p * w), -out, y + q * h), 0.11, 0.08); });
slab(PINK, -4, 4, 23.1, 26.5, -0.45, 1.1); both((k) => {
  slab(CREAM, k * 3.32, k * 4.02, 23.1, 26.4, -0.15, 1.1); slab(CREAM, k * 1.45, k * 2.28, 23.1, 26.4, -0.15); if (!LIGHT) for (const [a, b] of [[3.32, 4.02], [1.45, 2.28]]) slab(LEDGE, k * (a - 0.05), k * (b + 0.05), 25.7, 25.85, -0.08);
  flat("paint #7c3f3c", rect(k * 2.8 - 0.32, k * 2.8 + 0.32, 23.4, 25.1), 0.05); plate(PINK, mirror(k, [[4, 23.1], [5.5, 23.1], [4, 26]]), -0.45, 1); plate(CREAM, mirror(k, [[4, 25.8], [5.6, 23.1], [5.95, 23.1], [4, 26.3]]), -0.3, 1.05);
  slab(CREAM, k * 5.45, k * 6.3, 23.3, 24.2, -0.1, 0.95); slab(LEDGE, k * 5.35, k * 6.4, 24.2, 24.4, 0, 1.05); turned(DARKSTONE, [at(k * 5.87), 0.5], [[0.42, 24.4], [0.42, 24.7], [0.3, 24.8], [0.17, 26.5], [0.22, 26.6], [0.05, 26.95]], 4, 0.5);
  slab(LEDGE, k * 3.3, k * 3.95, 27.35, 28.1, -0.2, 0.8); if (!LIGHT) slab(DARKSTONE, k * 3.2, k * 4.05, 28.1, 28.22, -0.1, 0.9); ball([at(k * 3.63), 0.5], 28.9, 0.36); if (!LIGHT) s.bar(GOLD, P(at(k * 3.63), 0.5, 28.2), P(at(k * 3.63), 0.5, 30), 0.07);
});
ledge(26.4, [[CREAM, 0.25, 0.1], [LEDGE, 0.2, 0.25], [CREAM, 0.35, 0.42], [OLD, 0.1, 0.5]], 3.95, [[3.32, 4.02], [1.45, 2.28]], 1.1);
{ band(CREAM, 0, 24.65, 1.02, 0.16, 0, 360, 16, -0.2, 0.5, 0.9); flat(LEDGE, arc(0, 24.65, 0.88, 0.79, 0, 337.5, 15), 0.08); letters([[-0.5, -0.4, -0.5, 0.4], [-0.2, -0.4, -0.2, 0.4], [0.2, -0.4, 0.2, 0.4], [-0.2, 0, 0.2, 0], [0, 0, 0, 1], [-0.16, 0.7, 0.16, 0.7], [0.72, 0.36, 0.46, 0.3], [0.46, 0.3, 0.7, -0.1], [0.7, -0.1, 0.44, -0.38]], WHITE, 0, 24.55, 1, 0.55, -0.3); fine(() => both((k) => { for (const y of [23.35, 25.75]) slab(CREAM, k * 0.55, k * 1.25, y, y + 0.14, -0.28); slab(CREAM, k * 1.15, k * 1.28, 23.5, 24.1, -0.28); slab(CREAM, k * 1.15, k * 1.28, 25.2, 25.8, -0.28); })); }
slab(PINK, -2.15, 2.15, 27.3, 29.7, -0.45, 1.1); both((k) => {
  slab(CREAM, k * 1.5, k * 2.17, 27.3, 29.6, -0.2, 1.1); if (!LIGHT) slab(LEDGE, k * 1.45, k * 2.22, 29.05, 29.18, -0.13, 1.1); flat("paint #7c3f3c", rect(k * 1.1 - 0.2, k * 1.1 + 0.2, 27.7, 28.8), 0.05); plate(PINK, mirror(k, [[2.15, 27.3], [3.1, 27.3], [2.15, 29.2]]), -0.45, 1); plate(CREAM, mirror(k, [[2.15, 28.95], [3.1, 27.3], [3.4, 27.3], [2.15, 29.4]]), -0.3, 1.05);
  slab(LEDGE, k * 1.55, k * 2.1, 30.35, 30.95, -0.2, 0.8); if (!LIGHT) slab(DARKSTONE, k * 1.45, k * 2.2, 30.95, 31.07, -0.1, 0.9); ball([at(k * 1.82), 0.5], 31.75, 0.36); if (!LIGHT) s.bar(GOLD, P(at(k * 1.82), 0.5, 31), P(at(k * 1.82), 0.5, 32.8), 0.07);
  const N = LIGHT ? 2 : 5, q = arc(1.75, 32.3, 1.2, 1.75, 180, 270, N); for (let i = 0; i < N; i++) { plate(PINK, mirror(k, [[0, 30.3], [q[i + 1][0], 30.3], q[i + 1], [q[i][0], q[i][1]], [0, q[i][1]]].filter((_, j) => j !== 3)), -0.45, 0.95); plate(CREAM, mirror(k, [q[i + 1], [q[i + 1][0] + 0.12, q[i + 1][1] + 0.14], [q[i][0] + 0.14, q[i][1] + 0.1], q[i]]), -0.25, 1); }
});
plate(CREAM, [[-0.55, 27.75], [0.55, 27.75], [0.75, 27.95], [0.75, 28.9], [0.55, 29.15], [-0.55, 29.15], [-0.75, 28.9], [-0.75, 27.95]], -0.35); letters([[-0.6, -0.5, -0.6, 0.5], [-0.6, 0.5, -0.3, -0.1], [-0.3, -0.1, 0, 0.5], [0, 0.5, 0, -0.5], [0, -0.5, 0.3, 0.5], [0.3, 0.5, 0.6, -0.5], [0.1, -0.1, 0.5, -0.1]], LEDGE, 0, 28.42, 0.75, 0.7, -0.27);
ledge(29.6, [[CREAM, 0.22, 0.08], [LEDGE, 0.18, 0.2], [CREAM, 0.27, 0.34], [OLD, 0.08, 0.4]], 2.1, [[1.5, 2.17]], 1.1);
slab(CREAM, -0.48, 0.48, 30.3, 32.35, -0.25, 1); { const T = [M, 0.7]; turned(PINK, T, [[0.62, 32], [0.6, 33.5]], 8, 0.5); turned(STONE, T, [[0.66, 33.35], [0.86, 33.6], [0.86, 33.72], [0.45, 34.05]], 8, 0.5); turned(GREEN, T, [[0.4, 34], [0.2, 34.6]], 8, 0.5); ball(T, 34.95, 0.42); }
/** A gilded cross with knobs at its ends, along the front. */
const cross = ([u, d], y, h, m, knob) => { const q = (x, z) => P(u + x, d, y + z), w = h * 0.27, a = h * 0.62; s.bar(m, q(0, 0), q(0, h), h * 0.035); s.bar(m, q(-w, a), q(w, a), h * 0.035); if (LIGHT) return; for (const [x, z] of [[-w, a], [w, a], [0, h]]) c.turned(knob, [u + x, d], [[0.02, y + z - 0.12], [0.13, y + z], [0.02, y + z + 0.12]], 6); both((k) => both((e) => s.bar(knob, q(0, a), q(k * h * 0.11, a + e * h * 0.11), h * 0.022))); };
cross([M, 0.7], 35.3, 3.8, GOLD, GOLD); cross(HUB, 41.8, 3.4, GOLD, GOLD);

// Tower: a square foot, then eight sides with tall openings under a two-part green helmet
const T = [-1.75, 27.7], O = 0.5, K = 1 / cos(PI / 8), eight = (m, list) => turned(m, T, list.map(([r, y]) => [r * K, y]), 8, O);
box(PINK, T[0] - 3.75, T[0] + 3.75, T[1] - 3.75, T[1] + 3.75, -2, 27.6); for (const y of [22, 27.3]) box(CREAM, T[0] - 3.95, T[0] + 3.95, T[1] - 3.95, T[1] + 3.95, y, y + 0.6);
eight(PINK, [[3.5, 27.6], [3.5, 33.7]]); eight(CREAM, [[3.75, 33.55], [3.95, 33.75], [4.05, 34.25]]); eight(OLD, [[4.2, 34.25], [4.2, 34.35], [3.45, 35.15]]);
eight(PINK, [[3.28, 35], [3.28, 44]]); eight(CREAM, [[3.42, 35], [3.42, 35.65]]); eight(CREAM, [[3.42, 36.95], [3.5, 37.35], [3.55, 37.55]]); eight(CREAM, [[3.4, 42.3], [3.5, 42.65]]); eight(CREAM, [[3.42, 43.75], [3.9, 44.5], [3.95, 44.75]]);
/** Places on side i of the tower: across, up and out from a wall `r` from the middle. */
const side = (i, r) => { const [x, , z] = P(...T, 0), a = (i / 8) * 2 * PI; return (u, y, out = 0) => [x + cos(a) * (r + out) - sin(a) * u, y, z - sin(a) * (r + out) - cos(a) * u]; };
/** A block standing on such a wall. */
const on = (m, w, u0, u1, y0, y1, out, y2 = y1) => { const p = [w(u0, y0, 0), w(u1, y0, 0), w(u1, y0, out), w(u0, y0, out)], q = [w(u0, y2, 0), w(u1, y2, 0), w(u1, y1, out), w(u0, y1, out)]; s.quad(m, p[3], p[2], q[2], q[3]); if (LIGHT && out < 0.2) return; s.quad(m, p[2], p[1], q[1], q[2]); s.quad(m, p[0], p[3], q[3], q[0]); if (LIGHT) return; s.quad(m, q[3], q[2], q[1], q[0]); s.quad(m, p[0], p[1], p[2], p[3]); };
for (let i = 0; i < 8; i++) {
  const w = side(i, 3.28), e = 3.28 * Math.tan(PI / 8);
  both((k) => { const a = k > 0 ? e - 0.42 : -e - 0.05, b = a + 0.47; on(CREAM, w, a, b, 35.6, 37, 0.13); on(CREAM, w, a, b, 37.5, 43.8, 0.13); if (LIGHT) return; on(CREAM, w, a - 0.04, b + 0.04, 37.5, 38, 0.2); on(CREAM, w, a - 0.05, b + 0.05, 41.95, 42.2, 0.24); on(CREAM, w, k * 0.62 - 0.1 + k * 0.1, k * 0.62 + 0.1 + k * 0.1, 40.85, 41.05, 0.1); });
  const J = LIGHT ? 4 : 8, o = arc(0, 41, 0.86, 0.86, 0, 180, J), n = arc(0, 41, 0.74, 0.74, 0, 180, J); for (let j = 0; j < J; j++) c.flat(CREAM, (x, y) => w(x, y, 0.07), [o[j], o[j + 1], n[j + 1], n[j]]);
  c.flat(DARK, (x, y) => w(x, y, 0.05), [[-0.58, 37.6], [0.58, 37.6], ...arc(0, 41, 0.58, 0.58, 0, 180, LIGHT ? 4 : 8)]); if (!LIGHT) for (let y = 38.2; y < 41.3; y += 0.75) c.flat("paint #4a3228", (x, q) => w(x, q, 0.08), rect(-0.58, 0.58, y, y + 0.09));
  if (LIGHT) continue;
  const g = side(i, 3.5); for (let j = 0; j < 6; j++) { const u = (j - 2.5) * 0.48; on(CREAM, g, u - 0.12, u + 0.12, 32.7, 33.55, 0.2); } on(CREAM, g, -1.45, 1.45, 32.55, 32.72, 0.09);
  // Gilded tassels round the helmet
  const h = side(i, 3.12); for (const [u, y, r] of [[-0.52, 46.1, 0.17], [0, 46.05, 0.13], [0.52, 46.1, 0.17]]) { c.flat(GOLD, (x, q) => h(x, q, 0.16 - (q - 46) * 0.1), [[u - r, y], [u + r, y], [u + r * 0.4, y + 0.62], [u - r * 0.4, y + 0.62]]); if (u) c.flat(GOLD, (x, q) => h(x, q, 0.18 - (q - 46) * 0.12), rect(u - 0.04, u + 0.04, y + 0.6, y + 1.35)); }
}
eight(GREEN, [[4.1, 44.75], [3.55, 45.4], [3.2, 46], [3.05, 46.8], [2.7, 47.6], [2.35, 47.75]]); eight(OLD, [[2.4, 47.7], [2.55, 47.95], [2.4, 48.25], [1.7, 48.45]]);
// The open lantern stands on four corner piers, with a bell inside
eight("paint #26302c", [[0.85, 48.4], [0.85, 51.4]]); for (let i = 0; i < 4; i++) { const w = side(i * 2 + 1, 1.3), v = side(i * 2, 1.45); on(OLD, w, -0.6, 0.6, 48.4, 48.9, 1.15, 49.2); on(GREEN, w, -0.42, 0.42, 48.9, 51.5, 0.6); if (LIGHT) continue; on(GREEN, w, -0.52, 0.52, 50.9, 51.1, 0.72); on(GREEN, v, -0.85, -0.58, 48.4, 51.4, 0.12); on(GREEN, v, 0.58, 0.85, 48.4, 51.4, 0.12); for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4]].map(([p, q]) => [arc(0, 50.2, 0.6, 0.6, p * 45, p * 45, 1)[0], arc(0, 50.2, 0.6, 0.6, q * 45, q * 45, 1)[0]])) c.flat(GREEN, (x, y) => v(x, y, 0.12), [a, [a[0], 51.4], [b[0], 51.4], b]);
  on(OLD, w, -0.85, 0.85, 51.4, 51.7, 1); on(GREEN, w, -1, 1, 51.7, 52.05, 1.25); const q = [0, 1].map((j) => T[j]), a = ((i * 2 + 1) * PI) / 4, [x, , z] = P(...T, 0), r = 2, X = x + r * cos(a), Z = z - r * sin(a); s.skin(GREEN, [[0.36, 52.05], [0.3, 52.4], [0.14, 52.55], [0.3, 53.1], [0.27, 53.5], [0.12, 53.7], [0.17, 54], [0.03, 54.9]].filter((_, j) => !LIGHT || [0, 3, 7].includes(j)).map(([e, y]) => Array.from({ length: LIGHT ? 4 : 6 }, (_, j, n = LIGHT ? 4 : 6) => [X + e * cos((j * 2 * PI) / n), y, Z - e * sin((j * 2 * PI) / n)]))); }
eight(GREEN, [[1.9, 51.4], [1.95, 51.7], [2.05, 51.75], [2.05, 52.05], [1.45, 52.5], [1.3, 53.3], [1.05, 53.5]]); turned(GREEN, T, [[0.75, 53.5], [1.05, 53.9], [1.15, 54.5], [0.95, 55.1], [0.5, 55.7], [0.38, 56.1], [0.4, 56.2], [0.15, 56.7]], 12);
turned(GOLD, T, [[0.12, 56.6], [0.36, 56.8], [0.38, 57.2], [0.12, 57.45]], 10); turned(GREEN, T, [[0.14, 57.4], [0.08, 58.1]], 6); cross(T, 58, 2.7, IRON, GOLD);

// The street outside is 0.4 m above the level that the heights are measured from.
for (const p of s.sets.values()) for (let i = 1; i < p.length; i += 3) p[i] -= 0.4;
if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv.slice(2).find((a) => a.endsWith(".glb")) ?? "jesuit-church.glb");
