// St. Casimir's Church of the Benedictine Sisters on the New Town Market Square in Warsaw: a Greek cross of four white arms with pediments round an eight-sided drum, and a green dome with a lantern.
// The plan follows OpenStreetMap, and the heights of the arms, drum, dome and lantern follow GUGiK's 0.5 m surface model. Pilasters, windows, door and carving are drawn by eye from Commons photos.
//   node site/scripts/art/st-casimir.mjs st-casimir.glb
import { church } from "./church.mjs";

const WALL = "paint #f0eee8", TRIM = "paint #f8f6f0", LEDGE = "paint #e2ded4", STONE = "stone #a19b92", SAND = "stone #b09c7a", CARVED = "stone #d9d2c3", FIGURE = "stone #94836d", COPPER = "copper #7db39c", ROOF = "lead #55565c", DARK = "paint #2c2b2a", DOOR = "metal #4b4d52", GLASS = "glass #4a4f55", IRON = "metal #2f2f2d";
const { cos, sin, PI, SQRT1_2, hypot } = Math, K = Math.tan(PI / 8);
// The middle of the dome, and the direction along the front from left to right, in meters east and north of the map's center.
const l = hypot(3.4, -8.8), R = [3.4 / l, -8.8 / l], MID = [-162.3 + R[0] * 4.6 - R[1] * 12.4, 1469.1 + R[1] * 4.6 + R[0] * 12.4];
const made = [];
/** A frame on the side that is turned by `turn` from the front. u = 0 is its middle, and d = 0 lies `far` meters from the middle of the dome. */
const side = (turn, far) => { const t = [R[0] * cos(turn) - R[1] * sin(turn), R[1] * cos(turn) + R[0] * sin(turn)], c = church({ o: [MID[0] + t[1] * far, MID[1] - t[0] * far], t, at: MID }); made.push(c); return c; };
const each = (far, first, f) => { for (let i = 0; i < 4; i++) f(side(first + (i * PI) / 2, typeof far === "number" ? far : far[i]), i); };

// ---------------------------------------------------------------- shapes, which leave out the sides that nobody can see
/** A strip that stands out from a wall: its face and its two sides, and with `ends` its top and bottom too. */
const strip = (c, m, wall, x0, x1, y0, y1, out, ends = true) => { const q = (...v) => c.s.quad(m, ...v.map((p) => wall(...p))); q([x0, y0, out], [x1, y0, out], [x1, y1, out], [x0, y1, out]); q([x1, y0, out], [x1, y0, 0], [x1, y1, 0], [x1, y1, out]); q([x0, y0, 0], [x0, y0, out], [x0, y1, out], [x0, y1, 0]); if (ends) { q([x0, y1, out], [x1, y1, out], [x1, y1, 0], [x0, y1, 0]); q([x0, y0, 0], [x1, y0, 0], [x1, y0, out], [x0, y0, out]); } };
const oblong = (c, wall, m, x0, x1, y0, y1, out = 0.05) => c.flat(m, (a, b) => wall(a, b, out), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
/** Bands along a wall, one above the other, from [out, height] pairs. Each end is [x, how far x moves for a meter out], so two walls can meet in a corner. */
const bands = (c, m, wall, [x0, k0], [x1, k1], list) => { for (let i = 1; i < list.length; i++) { const [[o, y], [p, z]] = [list[i - 1], list[i]]; c.s.quad(m, wall(x0 + k0 * o, y, o), wall(x1 + k1 * o, y, o), wall(x1 + k1 * p, z, p), wall(x0 + k0 * p, z, p)); } };
const oval = (x, y, w, h, n = 8, from = 0, to = 2 * PI) => Array.from({ length: n }, (_, i) => { const e = from + ((to - from) * i) / (to - from > 6 ? n : n - 1); return [x + w * cos(e), y + h * sin(e)]; });
/** An arch that stands out from a wall: its face, its underside and a strip of copper on top. */
const arch = (c, wall, y, [w, h], [v, g], out, back, m = TRIM, n = 8) => { const a = oval(0, y, w, h, n, 0, PI), b = oval(0, y, v, g, n, 0, PI); for (let i = 1; i < n; i++) { const p = (q, o) => wall(...q, o); c.s.quad(m, p(b[i - 1], out), p(a[i - 1], out), p(a[i], out), p(b[i], out)); c.s.quad(LEDGE, p(b[i - 1], back[0]), p(b[i - 1], out), p(b[i], out), p(b[i], back[0])); c.s.quad(back.length > 1 ? COPPER : m, p(a[i - 1], out), p(a[i - 1], back.at(-1)), p(a[i], back.at(-1)), p(a[i], out)); } };
/** A window with a frame, a sill and glazing bars. `round` is how high its curved top rises. */
const pane = (c, wall, x, w, y0, y1, round, { rim = 0.32, rows = 3, cols = 2, out = 0.04, sill = STONE } = {}) => {
  const line = (k) => [[x - w / 2 - k, y0 - k * 0.6], [x + w / 2 + k, y0 - k * 0.6], ...(round ? oval(x, y1 - round, w / 2 + k, round + k, 6, 0, PI) : [[x + w / 2 + k, y1 + k], [x - w / 2 - k, y1 + k]])];
  if (rim) c.flat(LEDGE, (a, b) => wall(a, b, out), line(rim)); c.flat(GLASS, (a, b) => wall(a, b, out + 0.05), line(0));
  for (let i = 1; i < cols; i++) { const e = x - w / 2 + (w * i) / cols; oblong(c, wall, TRIM, e - 0.05, e + 0.05, y0, y1 - 0.05, out + 0.09); }
  for (let i = 1; i < rows; i++) { const y = y0 + ((y1 - round * 0.6 - y0) * i) / (rows - (round ? 0.4 : 0)); oblong(c, wall, TRIM, x - w / 2, x + w / 2, y - 0.03, y + 0.03, out + 0.09); }
  if (sill) strip(c, sill, wall, x - w / 2 - rim - 0.15, x + w / 2 + rim + 0.15, y0 - 0.38, y0 - 0.2, 0.22);
};
const crossed = (c, [u, d], y, h, k = 0.05) => { for (const [wall, x] of [[c.front(d), u], [c.back(d), -u]]) for (const [a, b, p, q] of [[-k, k, 0, h], [-0.26 * h, 0.26 * h, h * 0.62, h * 0.62 + 2 * k]]) oblong(c, wall, IRON, x + a, x + b, y + p, y + q, 0); };
const pilaster = (c, wall, x0, x1, low = true) => {
  strip(c, WALL, wall, x0, x1, 1.2, 12.75, 0.17, false);
  // Its base slopes back to the shaft, and its capital leans out from it
  const cone = (e0, y0, o0, e1, y1, o1) => { const q = (...v) => c.s.quad(STONE, ...v.map((p) => wall(...p))); q([x0 - e0, y0, o0], [x1 + e0, y0, o0], [x1 + e1, y1, o1], [x0 - e1, y1, o1]); q([x1 + e0, y0, o0], [x1, y0, 0], [x1, y1, 0], [x1 + e1, y1, o1]); q([x0, y0, 0], [x0 - e0, y0, o0], [x0 - e1, y1, o1], [x0, y1, 0]); };
  if (low) cone(0.1, 3, 0.36, 0.02, 3.75, 0.2); cone(0.02, 10.6, 0.2, 0.12, 11.15, 0.38); c.s.quad(STONE, wall(x0 - 0.12, 11.15, 0.38), wall(x1 + 0.12, 11.15, 0.38), wall(x1, 11.18, 0), wall(x0, 11.18, 0));
};

// ---------------------------------------------------------------- the four arms
const A = 4.73, IN = 6.2, FAR = [12.4, 11.73, 12.9, 11.79], NEAR = 4.6, CUT = 10.93 * SQRT1_2, HALF = 1.24, EAVE = 13.4, TOP = 15.85, OUT = 0.6;
const CORNICE = [[0, 12.7], [0.24, 12.9], [0.55, 13.1], [OUT, EAVE]];
each(FAR, 0, (c, i) => {
  const { P, s } = c, f = c.front(0), deep = FAR[i] - IN, walls = [[f, [-A, -1], [A, 1]], [c.right(A), [0, -1], [deep, -K]], [c.left(-A), [-deep, K], [0, 1]]];
  for (const [w, a, b] of walls) { bands(c, STONE, w, a, b, [[0.16, -2], [0.16, 1.2], [0, 1.28]]); bands(c, WALL, w, a, b, [[0, 1.2], [0, 11.6], [0.1, 11.75], [0, 11.85], [0, 12.7]]); bands(c, TRIM, w, a, b, CORNICE); }
  // Pilasters: two at each corner of the front, one at the other corners. The convent hides the foot of the last arm.
  for (const k of [-1, 1]) { const set = (a, b) => pilaster(c, f, ...[k * a, k * b].sort((x, y) => x - y), i !== 2); set(A + 0.17, A - 1); if (!i) set(A - 1.2, A - 2.1); const w = k > 0 ? c.right(A) : c.left(-A); pilaster(c, w, ...[k * -0.17, k * 1].sort((x, y) => x - y), i !== 2); pane(c, w, k * (deep / 2 + 0.45), 1.15, 8.4, 10.25, 0.45, { rim: 0.26 }); }
  pane(c, f, 0, 1.5, 8.45, 10.3, 0.55, { cols: i ? 2 : 4, rows: i ? 3 : 4 });
  // Roof, pediment and its sloping ledges
  const slope = (TOP - EAVE) / (A + OUT), e = A + OUT, end = FAR[i] - 5.8;
  s.quad(ROOF, P(-e, end, EAVE), P(-e, -OUT, EAVE), P(0, -OUT, TOP), P(0, end, TOP)); s.quad(ROOF, P(e, -OUT, EAVE), P(e, end, EAVE), P(0, end, TOP), P(0, -OUT, TOP));
  c.flat(WALL, f, [[-A, EAVE - 0.1], [A, EAVE - 0.1], [0, TOP - 0.2]]);
  s.quad(LEDGE, P(-A, -OUT, EAVE + 0.01), P(A, -OUT, EAVE + 0.01), P(A, 0, EAVE + 0.04), P(-A, 0, EAVE + 0.04));
  for (const k of [-1, 1]) for (const [m, out, hi, lo] of [[TRIM, OUT, 0, 0.36], [LEDGE, 0.25, 0.36, 0.55]]) { const y = (x, g) => TOP - g - Math.abs(x) * slope, x0 = e - lo / slope, x1 = e - hi / slope, q = [[k * x0, y(x0, lo), out], [k * x1, y(x1, hi), out], [0, TOP - hi, out], [0, TOP - lo, out]], u = [[k * x0, y(x0, lo), 0], [k * x0, y(x0, lo), out], [0, TOP - lo, out], [0, TOP - lo, 0]]; for (const r of [q, u]) s.quad(m, ...(k > 0 ? r : [...r].reverse()).map((v) => f(...v))); }
  if (!i) { // the arms of the Sobieskis under a crown, between scrolls
    const cut = (m, o, list) => c.flat(m, (x, y) => f(x, y, o), list);
    cut(CARVED, 0.08, [[0, 13.55], [0.7, 13.7], [1.05, 14.05], [0.92, 14.68], [0, 14.62], [-0.92, 14.68], [-1.05, 14.05], [-0.7, 13.7]]); cut(LEDGE, 0.11, [[-0.72, 13.88], [-0.1, 13.75], [-0.1, 14.52], [-0.78, 14.55]]); cut(LEDGE, 0.11, [[0.1, 13.75], [0.72, 13.88], [0.78, 14.55], [0.1, 14.52]]);
    for (const k of [-1, 1]) for (const l of [[[1, 13.95], [1.95, 13.5], [2.05, 13.72], [1.1, 14.25]], [[1.05, 14.15], [1.75, 14.3], [1.3, 14.4]]]) cut(CARVED, 0.07, k > 0 ? l : l.map(([x, y]) => [-x, y]).reverse());
    cut(CARVED, 0.12, [[-0.24, 14.72], [0.24, 14.72], [0.34, 14.98], [0.12, 14.95], [0, 15.12], [-0.12, 14.95], [-0.34, 14.98]]);
  } else c.flat(CARVED, (x, y) => f(x, y, 0.08), oval(0, 14.25, 0.5, 0.42));
  // Stone obelisk with a ball and a cross on the ridge
  const sq = (r, y) => [P(-r, 0.7 - r, y), P(r, 0.7 - r, y), P(r, 0.7 + r, y), P(-r, 0.7 + r, y)];
  s.skin(FIGURE, [[0.66, 15.2], [0.66, 15.95], [0.52, 15.97], [0.52, 16.3], [0.25, 16.85], [0.32, 17.35]].map((v) => sq(...v))); c.turned(COPPER, [0, 0.7], [[0.08, 17.4], [0.2, 17.65], [0.05, 17.9]], 5); crossed(c, [0, 0.7], 17.85, 1.4, 0.035);
});

// ---------------------------------------------------------------- the front door
each(FAR, 0, (c, i) => {
  if (i) return; const f = c.front(0), ring = (k, y0) => [[-k, y0], [k, y0], ...oval(0, 6.1, k, k * 1.02, 9, 0, PI)];
  c.flat(TRIM, (x, y) => f(x, y, 0.03), ring(1.9, 1.25)); c.flat(WALL, (x, y) => f(x, y, 0.06), ring(1.55, 1.25)); arch(c, f, 6.1, [1.9, 1.94], [1.55, 1.58], 0.16, [0.06]);
  for (const k of [-1, 1]) { const [a, b] = [k * 1.5, k * 1.95].sort((x, y) => x - y); strip(c, TRIM, f, a, b, 5.8, 6.12, 0.24); strip(c, CARVED, f, ...[k * 0.98, k * 1.3].sort((x, y) => x - y), 4.45, 5.3, 0.14); }
  strip(c, SAND, f, -0.98, 0.98, 0.5, 4.25, 0.24); strip(c, SAND, f, -0.74, 0.74, 4.25, 5.6, 0.22); strip(c, STONE, f, -1.1, 1.1, 5.98, 6.12, 0.36); oblong(c, f, CARVED, -0.75, 0.75, 5.66, 5.92, 0.1);
  oblong(c, f, DOOR, -0.68, 0.68, 0.5, 4.02, 0.28); oblong(c, f, DARK, -0.02, 0.02, 0.5, 4.02, 0.3); oblong(c, f, DARK, -0.52, 0.52, 4.45, 5.4, 0.26); oblong(c, f, DARK, 2.9, 3.45, 2.45, 2.85, 0.03);
  for (let n = 0; n < 4; n++) strip(c, STONE, f, -1.75 - n * 0.12, 1.75 + n * 0.12, -1, 0.52 - n * 0.14, 0.75 + n * 0.33);
  for (const k of [-1, 1]) { const x = k * 2.25; strip(c, STONE, f, x - 0.16, x + 0.16, -1, 1.05, 1.5); c.s.bar(IRON, f(x, 1.75, 0.2), f(x, 1.35, 1.6), 0.06); c.s.bar(IRON, f(x, 0.6, 1.6), f(x, 1.38, 1.6), 0.06); }
});

// ---------------------------------------------------------------- the slanting walls between the arms
each(CUT, PI / 4, (c) => {
  const f = c.front(0), a = [-HALF, K], b = [HALF, -K];
  bands(c, STONE, f, a, b, [[0.16, -2], [0.16, 1.2], [0, 1.28]]); bands(c, WALL, f, a, b, [[0, 1.2], [0, 12.7]]); bands(c, TRIM, f, a, b, CORNICE);
  c.s.quad(ROOF, c.P(-HALF - 0.6, -OUT, EAVE), c.P(HALF + 0.6, -OUT, EAVE), c.P(HALF + 0.6, 0.7, EAVE + 0.4), c.P(-HALF - 0.6, 0.7, EAVE + 0.4));
  for (const k of [-1, 1]) pilaster(c, f, ...[k * 0.78, k * 1.16].sort((x, y) => x - y)); pane(c, f, 0, 0.85, 8.4, 10.2, 0, { rim: 0.14 });
});

// ---------------------------------------------------------------- the drum: wide sides over the arms, narrow ones between them
const WIDE = 6.35, H = 4, SLANT = (WIDE + H) * SQRT1_2, N = (WIDE - H) * SQRT1_2, LOW = [[0, 17], [0.45, 17.35], [0.48, 17.65]], HIGH = [[-0.1, 20.45], [0.35, 20.8], [0.4, 21.1]];
const drum = (c, half) => { const f = c.front(0), a = [-half, -K], b = [half, K]; bands(c, WALL, f, a, b, [[0, EAVE], [0, 17]]); bands(c, TRIM, f, a, b, LOW); bands(c, COPPER, f, a, b, [[0.5, 17.65], [-0.1, 17.85]]); bands(c, WALL, f, a, b, [[-0.1, 17.85], [-0.1, 20.45]]); return [f, a, b]; };
each(WIDE, 0, (c) => {
  const [f, a, b] = drum(c, H), w = 1.5; bands(c, TRIM, f, a, [-w, 0], HIGH); bands(c, TRIM, f, [w, 0], b, HIGH);
  // The upper ledge bends round the window
  const g = (x, y, o = 0) => f(x, y, o - 0.1); c.flat(WALL, (x, y) => g(x, y, 0.01), [[-1.4, 19], [1.4, 19], ...oval(0, 20.4, 1.4, 0.9, 9, 0, PI)]); arch(c, g, 20.4, [1.8, 1.25], [1.4, 0.85], 0.48, [0, -1]); pane(c, g, 0, 1.75, 18.25, 20.75, 0.7, { cols: 4, rows: 4, out: 0.05, sill: null });
});
each(SLANT, PI / 4, (c) => {
  const [f, a, b] = drum(c, N); bands(c, TRIM, f, a, b, HIGH);
  pane(c, f, 0, 0.95, 14.15, 16.35, 0, { rim: 0.2, rows: 4 }); for (const k of [-1, 1]) strip(c, LEDGE, f, ...[k * 0.95, k * 1.2].sort((x, y) => x - y), 14, 16.75, 0.08, false);
  // A round pediment with a crown, and an urn on it
  c.flat(WALL, (x, y) => f(x, y, 0.08), oval(0, 17.7, 1.4, 1.22, 8, 0, PI)); arch(c, f, 17.7, [1.75, 1.55], [1.36, 1.18], 0.46, [0.05, -0.2]);
  c.flat(CARVED, (x, y) => f(x, y, 0.14), [[-0.3, 17.95], [0.3, 17.95], [0.44, 18.35], [0.16, 18.25], [0, 18.5], [-0.16, 18.25], [-0.44, 18.35]]); for (const k of [-1, 1]) c.flat(CARVED, (x, y) => f(x, y, 0.12), oval(k * 0.75, 17.95, 0.3, 0.14, 6));
  c.turned(FIGURE, [0, -0.15], [[0.12, 19.2], [0.25, 19.75], [0.05, 20.3]], 5);
});

// ---------------------------------------------------------------- dome and lantern
const DOME = [[6.85, 21.1], [6.62, 21.35], [6.45, 22.3], [6.05, 23.6], [5.35, 24.85], [4.4, 26.05], [3.3, 27.05], [1.9, 27.9]];
const wall = (half, k) => (c) => { const f = c.front(0); for (let i = 1; i < DOME.length; i++) { const [[r, y], [q, z]] = [DOME[i - 1], DOME[i]], p = (x, r, y) => f(x * r, y, (r - 1) * k); c.s.quad(COPPER, p(-half, r, y), p(half, r, y), p(half, q, z), p(-half, q, z)); } };
each(1, 0, wall(H / WIDE, 1)); each(SLANT / WIDE, PI / 4, wall(N / WIDE, SLANT / WIDE));
// The lantern has windows in its four wide sides and carving on the narrow ones.
const TOPS = [[LEDGE, [[1.95, 27.5], [1.95, 28.15], [1.7, 28.45]]], [WALL, [[1.62, 28.4], [1.62, 32]]], [TRIM, [[1.62, 32], [1.75, 32.1], [2, 32.4], [2.05, 32.65]]], [COPPER, [[2.1, 32.65], [1.5, 32.95], [1.4, 33.2], [0.8, 33.6], [0.42, 34.2], [0.2, 34.9]]]];
const lantern = (c, half, k) => { for (const [m, list] of TOPS) bands(c, m, c.front(0), [0, -half], [0, half], list.map(([r, y]) => [r * k, y])); };
each(0, 0, (c) => { lantern(c, 0.62, 1); const f = c.front(-1.62); pane(c, f, 0, 1, 28.95, 31.25, 0.5, { rim: 0.14, rows: 4, cols: 3, sill: null }); c.flat(CARVED, (x, y) => f(x, y, 0.06), oval(0, 31.68, 0.6, 0.16, 6)); });
const CORNER = (1 + 0.62) * SQRT1_2;
each(0, PI / 4, (c) => { lantern(c, (1 - 0.62) / (1 + 0.62), CORNER); const f = c.front(-1.62 * CORNER); strip(c, TRIM, f, -0.28, 0.28, 28.6, 32, 0.12, false); oblong(c, f, CARVED, -0.17, 0.17, 29.2, 31.8, 0.16); });
{ const c = side(0, 0); c.turned(COPPER, [0, 0], [[0.12, 34.8], [0.3, 35.05], [0.36, 35.3], [0.26, 35.6], [0.06, 35.8]], 8); crossed(c, [0, 0], 35.7, 2.6, 0.06); }

const c = side(0, 0);
for (const { s } of made) if (s !== c.s) for (const [m, p] of s.sets) { if (!c.s.sets.has(m)) c.s.sets.set(m, []); for (const v of p) c.s.sets.get(m).push(v); }
if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "st-casimir.glb");
