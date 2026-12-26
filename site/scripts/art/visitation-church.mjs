// The Church of the Visitation in Warsaw's New Town: a brick nave with stepped gables between two low aisles, two white chapels with copper domes, and a bell tower with a way through its foot.
// The plan follows OpenStreetMap. Roofs and heights follow GUGiK's building models and its 0.5 m surface model of 2025.
// The gables, windows, blind arches, domes and the tower's faces are drawn by eye from Commons photos, so their sizes are close, not measured. The side of the tower that faces the church is the least certain.
//   node site/scripts/art/visitation-church.mjs visitation-church.glb [--light]
// With --light it leaves out what nobody sees from far away. site/scripts/art/old-town-models.mjs makes the far version of the model from that, so the map opens faster.
import { church } from "./church.mjs";

const BRICK = "brick #996247", DEEP = "brick #7e4c38", PALE = "brick #a97253", CREAM = "paint #cab37f", TILE = "tile #74463a", WHITE = "paint #e8e6df", TRIM = "paint #f3f1ea", GRAY = "stone #a5a39c", COPPER = "copper #7fae98", OLD = "copper #63877a", GLASS = "glass #3a434d", DARK = "paint #2c2826";
const c = church({ o: [-152.6, 1596], t: [0.33807, -0.94112], at: [-133, 1592] }), { s, P, flat, left, right, front, back } = c, { cos, sin, PI, abs, max, sign, hypot } = Math, NAVE = 13, MID = 6.5;
const LIGHT = process.argv.includes("--light"), turned = (m, at, list, n, off) => c.turned(m, at, LIGHT && list.length > 4 ? list.filter((_, i) => i % 2 === 0 || i === list.length - 1) : list, LIGHT ? Math.min(n, 6) : n, off);

/** Blocks leave out the faces nobody sees. `skip` names them: 0 west, 1 south, 2 east, 3 north, 4 top. */
const box = (m, u0, u1, d0, d1, y0, y1, skip = []) => {
  const q = (y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)], a = q(y0), b = q(y1);
  if (!skip.includes(4)) s.quad(m, ...b); if (y0 > 6) s.quad(m, a[3], a[2], a[1], a[0]);
  for (let i = 0; i < 4; i++) if (!skip.includes(i)) s.quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
};
const out = (wall, e) => (x, y) => wall(x, y, e), strip = (m, wall, x0, x1, y0, y1, e = 0.06) => (!LIGHT || Math.min(x1 - x0, y1 - y0) > 0.4) && flat(m, out(wall, e), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const K = LIGHT ? 4 : 6;
/** Tops of openings, from right to left: pointed, round, or a low curve. */
const TOPS = {
  point: (x, w, y) => { const l = []; for (const a of LIGHT ? [0, 32] : [0, 20, 40]) l.push([x - w / 2 + w * cos((a * PI) / 180), y - w * 0.866 + w * sin((a * PI) / 180)]); return [...l, [x, y], ...l.reverse().map(([p, q]) => [2 * x - p, q])]; },
  round: (x, w, y) => Array.from({ length: K + 1 }, (_, i) => [x + (w / 2) * cos((i / K) * PI), y - w / 2 + (w / 2) * sin((i / K) * PI)]),
  low: (x, w, y) => [0.5, 0.25, 0, -0.25, -0.5].map((k) => [x + k * w, y - k * k * w * 0.6]),
};
const opening = (m, wall, x, w, y0, y1, e = 0.06, top = "point") => flat(m, out(wall, e), [[x - w / 2, y0], [x + w / 2, y0], ...TOPS[top](x, w, y1)]);
/** A leaded window in a deep reveal. */
const lancet = (wall, x, w, y0, y1, reveal = CREAM, wide = 0.6, top = "point") => {
  if (!LIGHT || reveal === CREAM) opening(reveal, wall, x, w + wide, y0 - 0.25, y1 + wide * 0.6, 0.05, top); opening(GLASS, wall, x, w, y0, y1, 0.08, top); strip(DEEP, wall, x - 0.05, x + 0.05, y0, y1 - 0.15, 0.11);
  for (let y = y0 + 1.1; y < y1 - w * 0.8; y += 1.1) strip(DARK, wall, x - w / 2, x + w / 2, y - 0.03, y + 0.03, 0.1);
};
/** A brick pier that leans back in steps. It stands at `at`, runs out along `way`, and its profile lists [how far out, height] from the bottom up. */
const pier = (at, way, w, profile) => {
  if (LIGHT) profile = [profile[0], ...profile.slice(1, -1).filter((_, i, l) => i === (l.length >> 1)), profile.at(-1)];
  const l = hypot(...way), [x, y] = way.map((v) => v / l), Q = (o, k, h) => P(at[0] + x * o - y * k * w / 2, at[1] + y * o + x * k * w / 2, h);
  for (let i = 1; i < profile.length; i++) {
    const [a, ya] = profile[i - 1], [b, yb] = profile[i], slope = a - b > 0.25;
    s.quad(slope ? DEEP : BRICK, Q(a, -1, ya), Q(a, 1, ya), Q(b, 1, yb), Q(b, -1, yb));
    s.quad(BRICK, Q(a, 1, ya), Q(0, 1, ya), Q(0, 1, yb), Q(b, 1, yb)); s.quad(BRICK, Q(0, -1, ya), Q(a, -1, ya), Q(b, -1, yb), Q(0, -1, yb));
  }
};
/** A gable of brick steps, each [half its width, its top], with a sloping cap of tiles on every step. */
const stepped = (d0, d1, foot, list) => list.forEach(([h, top], i) => { box(BRICK, MID - h, MID + h, d0, d1, i ? list[i - 1][1] : foot, top, LIGHT ? [] : [4]); if (!LIGHT) box(DEEP, MID - h - 0.07, MID + h + 0.07, d0 - 0.08, d1 + 0.08, top, top + 0.13); });

// Nave: brick walls with a pale frieze, small windows and blind arches by turns, and stepped gables at both ends.
box(BRICK, 0, NAVE, 0, 22.3, -2, 12.9, [2, 4]); c.gable(TILE, BRICK, 0, NAVE, 0.5, 22.3, 12.9, 19.5, 0.4);
stepped(-0.1, 0.6, 12.9, [[6.5, 15], [5.5, 16.4], [4.5, 17.8], [3.55, 19.2], [2.65, 20.6], [1.75, 22], [0.9, 23.2]]); c.cross([MID, 0.25], 23.2, 1.9);
stepped(22.2, 22.8, 11.5, [[6.4, 14.5], [5, 16.1], [4, 17.7], [3, 19.2], [2, 20.7], [1, 22.2]]); c.cross([MID, 22.5], 22.2, 1.2);
const west = front(0), gable = front(-0.1);
box(DEEP, -0.3, NAVE + 0.3, -0.45, 0.2, 12.75, 13.05); strip(CREAM, west, 0, NAVE, 12.3, 12.75, 0.12);
for (const [u, w, y] of [[0, 1.2, 20.2], [-2.15, 1.05, 17.7], [2.15, 1.05, 17.7], [-4.2, 0.8, 15.2], [4.2, 0.8, 15.2]]) { if (!LIGHT) opening(DEEP, gable, MID + u, w + 0.35, 13.2, y + 0.45); opening(CREAM, gable, MID + u, w, 13.3, y, 0.09); }
strip(DARK, gable, MID - 0.09, MID + 0.09, 14.6, 16.4, 0.12);
for (const u of [1.25, 4.95, 9.6]) opening(CREAM, west, u, 0.95, 9.9, 11.9, 0.06, "round");
lancet(west, 6.9, 0.95, 7.1, 9.8); for (const [m, w, y, e] of LIGHT ? [[DARK, 2, 4.2, 0.14]] : [[PALE, 3.1, 5.1, 0.05], [DEEP, 2.7, 4.75, 0.08], [PALE, 2.35, 4.45, 0.11], [DARK, 1.95, 4.1, 0.14]]) opening(m, west, 7.5, w, 0, y, e);
box(GRAY, 6.1, 8.9, -1, 0, -1, 0.16, [2]);
for (const u of [3.65, 11.8]) pier([u, 0], [0, -1], 1.3, [[2.1, -2], [2.1, 4.3], [1.5, 5.1], [1.5, 8], [0.95, 8.8], [0.95, 10.5], [0, 11.7]]);
strip(CREAM, left(0), -21.4, 0, 12.15, 12.7); strip(CREAM, right(NAVE), 0, 22.2, 12.15, 12.7);
for (let i = 0; i < 8; i++) for (const [wall, k] of [[left(0), -1], [right(NAVE), 1]]) { const d = k * (1.5 + i * 2.75); if (i % 2) lancet(wall, d, 0.85, 10, 11.4, CREAM, 0.55, "round"); else opening(CREAM, wall, d, 0.95, 9.75, 11.75, 0.06, "round"); }

// Aisles: low walls under lean-to roofs, with short piers.
box(BRICK, -5.3, 0, 0, 21.4, -2, 6.5, [1, 2, 4]); c.lean(TILE, BRICK, 0, 9, -5.55, 6.4, 0.05, 21.4);
box(BRICK, NAVE, 19.1, 0, 22.6, -2, 6.4, [3, 4]); c.lean(TILE, BRICK, NAVE, 9.2, 19.4, 6.3, 0.05, 22.6);
flat(DEEP, front(-0.05), [[-5.4, 6.45], [0, 8.95], [0, 9.15], [-5.4, 6.65]]); flat(DEEP, front(-0.05), [[NAVE, 9.15], [19.2, 6.35], [19.2, 6.55], [NAVE, 9.35]]);
for (const [wall, x0, x1] of [[west, -5.3, 6], [west, 9, 19.1], [left(-5.3), -21.4, 0], [right(19.1), 0, 9.3]]) strip(DEEP, wall, x0, x1, 1.15, 1.4);
const LOW = [[1.1, -2], [1.1, 1.3], [0.95, 1.4], [0.9, 3.6], [0.5, 4.2], [0.5, 5], [0, 5.7]], CORNER = LOW.map(([o, y]) => [o + 0.95, y]);
for (const d of [5.9, 12, 16.9]) pier([-5.3, d], [-1, 0], 1.15, LOW); pier([19.1, 6.4], [1, 0], 1.1, LOW); pier([-4.8, 0.5], [-1, -1], 1.25, CORNER); pier([18.6, 0.5], [1, -1], 1.25, CORNER);
for (const d of [2.9, 9, 14.5]) lancet(left(-5.3), -d, 1, 2.6, 5, DEEP, 0.5); lancet(left(-5.3), -19.3, 1, 3.3, 5.4, DEEP, 0.5); opening(DARK, left(-5.3), -19.4, 1.2, 0, 2.6, 0.08); lancet(right(19.1), 3, 1, 2.6, 5, DEEP, 0.5);

// Choir: a tall brick room with a five-sided end, piers at its corners and long windows between them.
const END = [[1.6, 22.8], [1.8, 37.5], [4, 40], [8.8, 39.1], [12, 35.7], [11.9, 22.8]], EAVE = [[1.1, 22.8], [1.3, 37.8], [3.7, 40.5], [9.1, 39.6], [12.5, 35.9], [12.4, 22.8]], H = 11.3, A = P(MID, 35.4, 18.1), B = P(MID, 22.8, 18.1), e = EAVE.map((q) => P(...q, H - 0.3)), at = (q, y) => P(...q, y);
for (let i = 0; i < 5; i++) {
  const [p, q] = [END[i], END[i + 1]], l = hypot(q[0] - p[0], q[1] - p[1]), x = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], wall = (k, y, o = 0) => P((p[0] + q[0]) / 2 - x[0] * k - x[1] * o, (p[1] + q[1]) / 2 - x[1] * k + x[0] * o, y);
  s.quad(BRICK, at(q, -2), at(p, -2), at(p, H), at(q, H)); strip(DEEP, wall, -l / 2, l / 2, H - 0.75, H - 0.35, 0.12);
  s.tri(TILE, e[i + 1], e[i], i > 3 ? B : A); if (i === 0) s.tri(TILE, e[0], B, A); if (i === 4) s.tri(TILE, e[4], A, B);
  if (i > 0 && i < 4) { strip(DEEP, wall, -l / 2, l / 2, 1.3, 1.55); lancet(wall, 0, 1.05, 2.9, 8.8, CREAM, 0.7); }
}
const TALL = [[1.7, -2], [1.7, 3.6], [1.4, 4.1], [1.4, 7.6], [0.5, 9.1]]; pier([4.15, 39.5], [-0.3, 0.95], 1.05, TALL); pier([8.6, 38.6], [0.4, 0.92], 1.05, TALL); pier([11.6, 35.3], [0.78, 0.62], 1.05, TALL); c.cross([MID, 35.4], 18, 2.4);

/** The plan of a dome, from a rectangle (k = 0) to an oval (k = 1), at `f` times its size. `lift` raises the middle of every side. */
const plan = (r, f, y, k = 0, lift = 0, n = LIGHT ? 16 : 32) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * PI, [x, z] = [cos(a), sin(a)], m = 1 / max(abs(x), abs(z)), q = (m + (1 - m) * k) * f, side = m * Math.min(abs(x), abs(z));
  return P((r[0] + r[1]) / 2 + (x * q * (r[1] - r[0])) / 2, (r[2] + r[3]) / 2 + (z * q * (r[3] - r[2])) / 2, y + lift * max(0, cos(Math.min(1, side * 1.7) * PI) + 1) / 2);
});
const dome = (m, r, list, opt) => s.skin(m, list.map((q) => plan(r, ...q)), opt);
/** A white chapel: a gray foot, flat strips at the corners, a cornice and a dome that swells from square to round. */
const chapel = (r, top, lift, rings, sides) => {
  const [u0, u1, d0, d1] = r, big = (o) => [u0 - o, u1 + o, d0 - o, d1 + o];
  box(WHITE, u0, u1, d0, d1, 1.2, top - 0.6, [4]); box(GRAY, u0 - 0.1, u1 + 0.1, d0 - 0.1, d1 + 0.1, -2, 1.2);
  dome(WHITE, r, [[1, top - 0.62], [1, top - 0.5, 0, lift]], { cap: false }); for (const [o, a, b] of [[0.12, -0.5, -0.2], [0.42, -0.2, 0.1]]) dome(TRIM, big(o), [[1, top + a, 0, lift], [1, top + b, 0, lift]], { base: true });
  dome(COPPER, r, [[1.13, top + 0.1, 0, lift], ...rings], {});
  for (const [wall, x0, x1] of sides) for (const [a, b] of [[x0, x0 + 1], [x1 - 1, x1]]) strip(TRIM, wall, a, b, 1.2, top - 0.6);
};
const pane = (wall, x, w, y0, y1) => { if (!LIGHT) opening(TRIM, wall, x, w + 0.6, y0 - 0.35, y1 + 0.35, 0.09, "low"); opening(GLASS, wall, x, w, y0, y1, 0.13, "low"); for (const k of [-0.25, 0, 0.25]) strip(DARK, wall, x + k * w - 0.035, x + k * w + 0.035, y0, y1 - 0.08, 0.16); for (let y = y0 + 0.65; y < y1 - 0.25; y += 0.65) strip(DARK, wall, x - w / 2, x + w / 2, y - 0.03, y + 0.03, 0.16); };
const eye = (wall, x, y, w, h) => { for (const [m, k, e] of [[TRIM, 1.45, 0.09], [GLASS, 1, 0.13]]) flat(m, out(wall, e), Array.from({ length: 10 }, (_, i) => [x + (w / 2) * k * cos((i / 5) * PI), y + (h / 2) * k * sin((i / 5) * PI)])); };

const S = [12, 19.6, 22.6, 31.8], south = right(19.6), east = back(31.8), SC = [15.8, 27.2];
chapel(S, 10.9, 0, [[0.98, 11.35, 0.1], [0.88, 12.4, 0.35], [0.73, 13.6, 0.6], [0.52, 14.5, 0.8], [0.25, 15, 1]], [[south, 22.6, 31.8], [east, -19.6, -12.4]]);
pane(south, 27.2, 2.1, 4.2, 6.9); pane(south, 27.2, 1.9, 8.3, 9.6); pane(east, -16, 1.8, 8.3, 9.6);
turned(COPPER, SC, [[1.05, 14.8], [0.95, 15.3]], 8, 0.5); turned(DARK, SC, [[0.5, 15.3], [0.5, 16.9]], 8, 0.5); if (!LIGHT) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 4) * PI, q = [SC[0] + 0.75 * cos(a), SC[1] + 0.75 * sin(a)]; s.bar(OLD, P(...q, 15.2), P(...q, 17), 0.2); }
turned(OLD, SC, [[1.15, 16.9], [1.1, 17.1], [0.55, 17.6], [0.2, 18], [0.1, 18.5]], 8, 0.5); c.ball(SC, 18.6, 0.2); c.cross(SC, 18.7, 1.5);

const N = [-5.6, 1.4, 21.4, 30.6], NC = [-2.1, 26], north = left(-5.6);
chapel(N, 13.2, 0.75, [[1, 13.75, 0.1, 0.35], [0.92, 14.9, 0.3], [0.78, 16.1, 0.55], [0.55, 16.9, 0.8], [0.28, 17.3, 1]], [[north, -30.6, -21.4], [front(21.4), -5.6, -0.2], [back(30.6), -1.4, 5.6]]);
pane(north, -26, 1.9, 4.4, 7.3); pane(north, -26, 1.7, 8.8, 10.4); eye(north, -26, 12.3, 1.25, 0.75); eye(front(21.4), -2.6, 12.2, 1.25, 0.75);
turned(COPPER, NC, [[1.25, 17.1], [0.95, 17.5], [1.35, 18], [1.45, 18.4], [1.2, 18.9], [0.5, 19.3], [0.32, 19.7], [0.55, 20.4], [0.5, 20.8], [0.22, 21.5], [0.3, 21.8], [0.08, 22.4]], 12); turned("metal #4a4238", NC, [[0.1, 22.2], [0.3, 22.4], [0.3, 22.65], [0.1, 22.9]], 8); c.cross(NC, 22.8, 1.7);

// Sacristy: a low white annex beside the choir under a sloping copper roof.
box(WHITE, -5.2, 1.6, 30.6, 37.4, 0.9, 7, [0, 1, 4]); box(GRAY, -5.28, 1.6, 30.6, 37.48, -2, 0.9, [0, 1]); c.lean(COPPER, WHITE, 1.7, 9.9, -5.6, 6.9, 30.6, 37.4); strip(TRIM, left(-5.2), -37.4, -30.6, 6.45, 6.9, 0.2); strip(TRIM, back(37.4), -1.6, 5.2, 6.45, 6.95, 0.12);
pane(left(-5.2), -34, 1.5, 4.7, 6); strip(GRAY, left(-5.2), -34.95, -33.05, 0.2, 3.2, 0.12); strip(DARK, left(-5.2), -34.6, -33.4, 0.2, 2.9, 0.16); eye(left(-5.2), -34, 3.9, 0.9, 0.6); pane(back(37.4), 2, 1.5, 3, 5);

// Bell tower. Its foot is two blocks with a pointed way between them, wide enough to walk through.
const T = [18.7, 27.4, 9.4, 18.8], TU = 23.05, TD = 14.1, W2 = 1.35, SP = 2.7, TOP = 5, O = 0.12;
box(BRICK, T[0] - O, TU - W2, T[2] - O, T[3] + O, -2, 6, [4]); box(BRICK, TU + W2, T[1] + O, T[2] - O, T[3] + O, -2, 6, [4]);
const arc = [[W2, SP], [1.18, 3.5], [0.75, 4.35], [0, TOP]], bow = [...arc, ...arc.slice(0, 3).reverse().map(([x, y]) => [-x, y])];
for (const [wall, k] of [[front(T[2] - O), 1], [back(T[3] + O), -1]]) for (const h of [1, -1]) {
  const f = arc.map(([x, y]) => [h * x, y]), m = TU * k, z = [[W2 * h, 6], ...f], q = z.map(([x, y]) => [m + x, y]); for (let i = 1; i + 1 < q.length; i++) flat(BRICK, wall, h > 0 ? [q[0], q[i + 1], q[i]] : [q[0], q[i], q[i + 1]]);
  flat(BRICK, wall, h > 0 ? [[m, 6], [m, TOP], [m + W2, 6]] : [[m, 6], [m - W2, 6], [m, TOP]]);
  if (LIGHT) continue; const o = [...arc.map(([x, y]) => [x + 0.38, y + (x < 0.1 ? 0.55 : 0.18)])]; for (let i = 0; i < 3; i++) { const v = [[arc[i][0], arc[i][1]], [o[i][0], o[i][1]], [i === 2 ? 0 : o[i + 1][0], o[i + 1][1]], [arc[i + 1][0], arc[i + 1][1]]].map(([x, y]) => [m + h * x, y]); flat(DEEP, out(wall, 0.05), h > 0 ? v : v.reverse()); }
}
for (let i = 0; i + 1 < bow.length; i++) { const [a, b] = [bow[i], bow[i + 1]]; s.quad(DEEP, P(TU + a[0], T[2] - O, a[1]), P(TU + b[0], T[2] - O, b[1]), P(TU + b[0], T[3] + O, b[1]), P(TU + a[0], T[3] + O, a[1])); }
box(BRICK, T[0] - O, T[1] + O, T[2] - O, T[3] + O, 6, 18.6); box(BRICK, T[0], T[1], T[2], T[3], 18.6, 26.9, [4]);
const belt = (y0, y1, o, m = DEEP) => box(m, T[0] - o, T[1] + o, T[2] - o, T[3] + o, y0, y1); belt(11.5, 11.7, 0.18); belt(18.45, 18.75, 0.22); belt(26.05, 26.3, 0.1); belt(26.6, 26.95, 0.3);
const faces = { w: [front(T[2]), TU], e: [back(T[3]), -TU], s: [right(T[1]), TD], n: [left(T[0]), -TD] };
for (const [side, [wall, x]] of Object.entries(faces)) {
  for (const k of [-3.2, -1.95, 3.2]) opening(CREAM, wall, x + k, 0.95, 23.8, 25.3, 0.06, "round"); strip(DEEP, wall, x - 0.95, x + 0.95, 23.3, 25.5); opening(DARK, wall, x + 1.9, 0.8, 23.8, 25.2, 0.06, "round");
  opening(DEEP, wall, x, 2.2, 19.8, 22.7, 0.05, "round"); opening(DARK, wall, x, 1.35, 19.9, 22.2, 0.09, "round"); for (let y = 20.2; y < 21.6; y += 0.4) strip("wood #6b5a4c", wall, x - 0.6, x + 0.6, y, y + 0.12, 0.12);
  if (side !== "n") { opening(PALE, wall, x, 2.1, 12.1, 17.4, 0.17); for (const k of [-0.46, 0.46]) opening(DARK, wall, x + k, 0.66, 12.3, 16.3, 0.21); }
  if (side === "s" || side === "w") for (const k of [-2.45, 2.45]) opening(DEEP, wall, x + k, 1.25, 12.2, 16.9, 0.17);
}
opening(DARK, faces.s[0], TD - 0.4, 0.8, 7.2, 9.3, 0.17); for (const k of [-1.2, 1.2]) opening(DEEP, faces.w[0], TU + k, 1.2, 7.9, 10.6, 0.17);
lancet((x, y, o = 0) => faces.e[0](x, y, o + 0.12), -TU, 1, 8.7, 10.7, DEEP, 0.6, "round"); for (const k of [-1.75, 1.75]) opening(DEEP, faces.e[0], -TU + k, 1.15, 6.6, 8.4, 0.17);
const LEAN = [[2.8, -2], [2.7, 5.4], [2.05, 6.6], [2, 11], [1.7, 11.7], [1.65, 14.6], [0.4, 18.2]]; pier([26.6, 9.95], [0.87, -0.49], 2, LEAN); pier([26.6, 18.1], [0.8, 0.6], 1.9, LEAN.map(([o, y]) => [max(0.4, o - 0.4), y]));
for (const [d, k, w] of [[T[2], -1, 1.35], [T[3], 1, 1]]) pier([19.85, d], [0, k], 1.7, [[w, -2], [w, 8.6], [w * 0.65, 9.8], [w * 0.65, 13], [0, 14.6]]);

// The tower's roof, between two gables that rise in three curved tiers with pale panels.
const eave = 26.95, ridge = 32.5; for (const k of [-1, 1]) { const q = [P(19, TD + k * 5, eave - 0.1), P(27.1, TD + k * 5, eave - 0.1), P(27.1, TD, ridge), P(19, TD, ridge)]; if (k > 0) q.reverse(); s.quad(TILE, ...q); }
const CURVE = [[4.8, 26.9], [4.7, 27.6], [4.25, 28.4], [3.55, 28.95], [2.75, 29.2], [2.65, 29.9], [2.3, 30.6], [1.8, 31.15], [1.25, 31.4], [1.2, 32.3], [0.85, 33], [0.4, 33.35], [0, 33.45]], tiers = LIGHT ? CURVE.filter((_, i) => ![1, 3, 5, 7, 9, 11].includes(i)) : CURVE, full = [...tiers, ...tiers.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
for (const [wall, x, inner] of [[right(T[1] + 0.05), TD, left(T[1] - 0.5)], [left(T[0] - 0.05), -TD, right(T[0] + 0.5)]]) {
  for (const [w, m] of [[wall, x], [inner, -x]]) for (let i = 0; i + 1 < full.length; i++) flat(BRICK, w, [[m, 26.9], [m + full[i][0], full[i][1]], [m + full[i + 1][0], full[i + 1][1]]]);
  for (let i = 0; i + 1 < full.length; i++) { const [a, b] = [full[i], full[i + 1]], f = (q, o) => wall(x + q[0] * 1.02, q[1] + 0.06, o); s.quad(COPPER, f(a, 0.14), f(a, -0.65), f(b, -0.65), f(b, 0.14)); if (!LIGHT) s.quad(DEEP, wall(x + a[0] * 0.95, a[1] - 0.18, 0.14), f(a, 0.14), f(b, 0.14), wall(x + b[0] * 0.95, b[1] - 0.18, 0.14)); }
  for (const [k, w, y0, y1] of [[0, 0.62, 27.2, 28.75], [0.9, 0.62, 27.2, 28.75], [1.8, 0.62, 27.2, 28.75], [2.7, 0.62, 27.2, 28.6], [3.6, 0.62, 27.2, 28.3], [4.25, 0.35, 27.2, 27.7], [0, 0.6, 29.1, 30.9], [0.85, 0.6, 29.1, 30.8], [1.7, 0.6, 29.1, 30.4], [0.45, 0.72, 31.5, 32.6]]) for (const h of k ? [-1, 1] : [1]) opening(CREAM, wall, x + h * k, w, y0, y1, 0.06, "round");
}
turned("metal #4a4238", [27.2, TD], [[0.1, 33.4], [0.28, 33.6], [0.28, 33.85], [0.1, 34.05]], 8); c.cross([27.2, TD], 34, 1.5);

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "visitation-church.glb");
