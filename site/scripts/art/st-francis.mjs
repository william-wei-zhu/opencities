// The Franciscan church of St. Francis in Warsaw's New Town, with its two obelisk towers on Zakroczymska Street.
// The plan follows OpenStreetMap. Roofs and heights follow GUGiK's building models and its 0.5 m surface model of 2025. The front and the south side are measured from Commons photos.
// The windows on the north side, which face the friary's courtyard, repeat the ones on the south.
//   node site/scripts/art/st-francis.mjs st-francis.glb
import { church } from "./church.mjs";

const WALL = "paint #e2cb86", TRIM = "paint #ecdca6", SHADE = "paint #cdb673", STONE = "stone #aba291", ROOF = "copper #8a9c86", AISLE = "copper #76877a", DARK = "copper #4a5a55", GREEN = "copper #5b6e66", LEAD = "lead #55584f", LOUVER = "paint #4a2f22", IRON = "paint #2b2a28", GLASS = "glass #39434c", DOOR = "wood #4b2a1e";
// Heights are meters above the pavement in front of the church.
const c = church({ o: [-295.61, 1503.83], t: [-0.2297, 0.97326], at: [-318, 1511] }), { s, P, flat, front, back, left, right } = c, { cos, sin, PI } = Math, MID = 12.1, B = -6;
/** A block without the faces nobody sees: its far side unless `deep`, its foot unless it hangs above the street, and its top when `open`. */
const box = (m, u0, u1, d0, d1, y0, y1, deep = false, open = false, foot = y0 > 7) => {
  const q = (y) => [P(u0, d0, y), P(u1, d0, y), P(u1, d1, y), P(u0, d1, y)], a = q(y0), b = q(y1); if (!open) s.quad(m, ...b); if (foot) s.quad(m, a[3], a[2], a[1], a[0]);
  for (let i = 0; i < 4; i++) if (i !== 2 || deep) s.quad(m, a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]);
};
const rings = (m, list, opt) => s.skin(m, list.map(([pts, y]) => pts.map(([u, d]) => P(u, d, y))), opt);
const square = ([u, d], r) => [[u - r, d - r], [u + r, d - r], [u + r, d + r], [u - r, d + r]];
/** Draws something on both halves of the church. `w` turns a span across, `m` a single place. */
const both = (f) => { f((a, b) => [a, b], (u) => u); f((a, b) => [2 * MID - b, 2 * MID - a], (u) => 2 * MID - u); };
const sheet = (m, wall, x0, x1, y0, y1, e) => flat(m, (x, y) => wall(x, y, e), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
/** An opening with a top that is round (`rise` 1) or only slightly curved. */
const arch = (m, wall, x, w, y0, y1, e, rise = 1, n = rise < 0.5 ? 3 : 6) => { const h = w / 2, k = h * rise; flat(m, (u, y) => wall(u, y, e), [[x - h, y0], [x + h, y0], ...Array.from({ length: n + 1 }, (_, i) => [x + h * cos((i / n) * PI), y1 - k + k * sin((i / n) * PI)])]); };
/** A side window. */
const pane = (wall, x, w, y0, y1, { rise = 0.25, bars = 2, frame = 0.3 } = {}) => {
  arch(TRIM, wall, x, w + 2 * frame, y0 - frame, y1 + frame, 0.05, rise); arch(GLASS, wall, x, w, y0, y1, 0.09, rise);
  for (let i = 1; i <= bars; i++) sheet(IRON, wall, x - w / 2 + (w * i) / (bars + 1) - 0.03, x - w / 2 + (w * i) / (bars + 1) + 0.03, y0, y1 - w * 0.08, 0.12);
  for (let y = y0 + 0.7; y < y1 - 0.3; y += 0.7) sheet(IRON, wall, x - w / 2, x + w / 2, y - 0.025, y + 0.025, 0.12);
};
/** The street half of a round column, with its foot. */
const column = (u, d, r, y0, y1) => {
  const half = (r0, r1, a, b, m = TRIM) => { const q = (r, y) => Array.from({ length: 5 }, (_, i) => { const e = PI + (i / 4) * PI; return P(u + r * cos(e), d + r * sin(e), y); }), p = q(r0, a), t = q(r1, b); for (let i = 0; i < 4; i++) s.quad(m, p[i], p[i + 1], t[i + 1], t[i]); };
  half(r + 0.16, r, y0, y0 + 0.42); half(r, r * 0.88, y0 + 0.42, y1);
};
/** A Corinthian capital: a cup that widens under a flat slab, with two curls. */
const capital = (u, d, w, back, y, h) => {
  const a = w / 2, q = (k, f, y) => [P(u - a - k, d - f, y), P(u + a + k, d - f, y), P(u + a + k, back, y), P(u - a - k, back, y)], lo = q(0.02, 0.02, y), hi = q(0.2, 0.2, y + h * 0.8);
  for (const i of [0, 1, 3]) s.quad(TRIM, lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]); box(TRIM, u - a - 0.2, u + a + 0.2, d - 0.2, back, y + h * 0.8, y + h, false, true, false);
  for (const x of [u - a, u + a]) flat(SHADE, front(d - 0.24), Array.from({ length: 4 }, (_, i) => [x + 0.18 * cos((i / 4) * 2 * PI), y + h * 0.6 + 0.2 * sin((i / 4) * 2 * PI)]));
};
/** The bands above the capitals: beam, frieze and a ledge of two steps with a sheet of dark metal on top. */
const bands = (u0, u1, d0, d1, y0, y1, k = 1, sides = 1) => {
  const h = y1 - y0, e = (v) => v * sides, step = (m, k, a, b, open, foot) => box(m, u0 - e(k), u1 + e(k), d0 - k, d1, y0 + h * a, y0 + h * b, false, open, foot);
  step(TRIM, 0, 0, 0.62, true, true); step(SHADE, 0.22 * k, 0.62, 0.77, true, true); step(TRIM, 0.55 * k, 0.77, 0.95, true, true); step(LEAD, 0.6 * k, 0.95, 1, false, false);
};

// Nave and choir with the round end, one roof from the front to the back
const S = 6, N = 18.4, EAVE = 20.6, TOP = 24.4, ledge = (u0, u1, d0, d1) => box(TRIM, u0, u1, d0, d1, EAVE - 0.75, EAVE);
box(WALL, S, N, 1.5, 42, B, EAVE); ledge(S - 0.3, N + 0.3, 2, 42); c.gable(ROOF, WALL, S, N, 1.6, 42, EAVE, TOP, 0.45);
{ const at = [12.2, 42], n = 12, ring = (r, y) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return P(at[0] + r * cos(a), at[1] + r * 0.97 * sin(a), y); }), R = (N - S) / 2, tip = P(12.2, 42, TOP);
  const strip = (m, a, b) => { for (let i = 0; i < n; i++) s.quad(m, a[i], a[i + 1], b[i + 1], b[i]); }; strip(WALL, ring(R, B), ring(R, EAVE - 0.75)); strip(TRIM, ring(R + 0.05, EAVE - 1.7), ring(R + 0.05, EAVE - 1.5)); strip(TRIM, ring(R, EAVE - 0.8), ring(R + 0.45, EAVE - 0.3)); strip(TRIM, ring(R + 0.45, EAVE - 0.3), ring(R + 0.45, EAVE)); const e = ring(R + 0.5, EAVE); for (let i = 0; i < n; i++) s.tri(ROOF, tip, e[i], e[i + 1]);
  for (const a of [0.14, 0.5, 0.86].map((k) => k * PI)) { const r = R * 0.985; pane((x, y, e = 0) => P(at[0] + (r + e) * cos(a) - x * sin(a), at[1] + (r + e) * 0.97 * sin(a) + x * cos(a), y), 0, 1.6, 15, 17.9); } }
c.cross([12.2, 42], TOP - 0.1, 2);
// Transept, with a sloping roof at each end
box(WALL, 0, 24.2, 18.2, 30, B, EAVE, true); box(TRIM, -0.35, 24.55, 17.85, 30.35, EAVE - 0.75, EAVE, true); box(TRIM, -0.06, 24.26, 18.14, 30.06, EAVE - 1.7, EAVE - 1.5, true);
{ const q = (u, d, y = EAVE) => P(u, d, y), a = q(-0.45, 17.75), b = q(24.65, 17.75), e = q(24.65, 30.45), f = q(-0.45, 30.45), g = q(6, 24.1, TOP + 0.15), h = q(18.2, 24.1, TOP + 0.15); s.quad(ROOF, a, b, h, g); s.quad(ROOF, e, f, g, h); s.tri(ROOF, b, e, h); s.tri(ROOF, f, a, g); }
// Aisles under lean-to roofs, and the rooms beside the choir
both((w, m) => {
  const south = m(0) === 0, wall = south ? left(0) : right(24.2), way = south ? -1 : 1;
  for (const [d0, d1, hip] of [[4.3, 18.2, 0], [30, 41.7, 1]]) {
    const [a, b] = w(0, 6.4), [e, f] = w(-0.32, 6.4); box(WALL, a, b, d0, d1, B, 10.6, true); box(TRIM, e, f, d0, d1 + (hip ? 0.32 : 0), 9.9, 10.6, true);
    const lo = m(-0.4), hi = m(6.2), end = hip ? d1 + 0.4 : d1, q = [P(lo, d0, 10.6), P(hi, d0, 14), P(hi, hip ? d1 - 4 : d1, 14), P(lo, end, 10.6)]; if (!south) q.reverse(); s.quad(AISLE, ...q);
    if (hip) { const t = [P(lo, end, 10.6), P(hi, d1 - 4, 14), P(hi, end, 10.6)]; if (!south) t.reverse(); s.tri(AISLE, ...t); }
  }
  { const [a, b] = w(-0.32, 1); box(TRIM, a, b, 18.2, 30, 9.9, 10.6); }
  for (const d of [8.3, 14.3]) { arch(TRIM, wall, way * d, 2.3, 6.7, 8.2, 0.05); arch(GLASS, wall, way * d, 1.9, 6.9, 8, 0.09, 1); sheet(IRON, wall, way * d - 0.03, way * d + 0.03, 6.9, 7.95, 0.12); pane(south ? left(S) : right(N), way * d, 1.2, 15.2, 17.3); }
  for (const d of [33.4, 38.4]) { pane(wall, way * d, 1.2, 4.6, 7.3, { rise: 1 }); pane(south ? left(S) : right(N), way * d, 1.6, 15, 17.9); }
  pane(back(41.7), -m(3), 1.1, 4.6, 7.1, { rise: 1 }); pane(wall, way * 24.1, 1.7, 15, 17.9);
  for (const d of [18.55, 29.65]) sheet(TRIM, wall, way * d - 0.35, way * d + 0.35, B, EAVE - 0.8, 0.04); sheet(STONE, wall, Math.min(way * 4.3, way * 41.7), Math.max(way * 4.3, way * 41.7), B, 0.7, 0.05);
});

// The middle of the front: two orders of columns under ledges that step out over each group
const W = 0.75, F = front(W), LOW = [1.35, 9.4, 10.3, 12], HIGH = [12, 18.4, 19.2, 20.7];
box(WALL, 5.3, 18.9, W, 2.2, B, 20.6); box(STONE, 5.3, 18.9, W - 0.12, 2, B, LOW[0]); bands(5.3, 18.9, W - 0.1, 2, LOW[2], LOW[3], 0.8, 0); bands(5.3, 18.9, W - 0.1, 2, HIGH[2], HIGH[3], 0.8, 0);
both((w, m) => {
  // [middle, width, how far out, round]
  for (const [[y0, y1, y2, y3], foot, list] of [[LOW, LOW[0], [[9.25, 0.95, 0.72, 1], [8.35, 0.78, 0.45, 1], [7, 0.78, 0.55, 1], [6.15, 0.75, 0.42, 0]]], [HIGH, 13.2, [[9.1, 0.95, 0.5, 0], [8.25, 0.62, 0.36, 1], [7, 0.62, 0.36, 1], [6.25, 0.75, 0.42, 0]]]]) {
    for (const [u, wide, out, round] of list) {
      const [a, b] = w(u - wide / 2, u + wide / 2), d = W - out;
      if (round) column(m(u), d + wide / 2, wide / 2, foot, y1); else box(TRIM, a, b, d, W, foot, y1, false, true, false);
      capital(m(u), d, wide * 0.92, W, y1, y2 - y1);
    }
    for (const [i, j] of [[0, 1], [2, 3]]) { const [a, b] = w(list[j][0] - list[j][1] / 2, list[i][0] + list[i][1] / 2); const d = W - Math.max(list[i][2], list[j][2]); bands(a, b, d, W, y2, y3, 0.85); box(y0 > 5 ? TRIM : STONE, a - 0.12, b + 0.12, d - 0.12, W, y0 > 5 ? y0 : B, foot); }
  }
});
// Door, its gable and the stone tablet
for (let i = 0; i < 3; i++) box(STONE, 9.95 - i * 0.02, 14.25 + i * 0.02, -1.1 + i * 0.4, W, i ? i * 0.2 : B, 0.2 + i * 0.2);
box("stone #d3c8b0", MID - 1.5, MID + 1.5, W - 0.22, W, 0.5, 5.1); sheet(DOOR, F, MID - 1.05, MID + 1.05, 0.6, 3.75, 0.25); sheet(IRON, F, MID - 1.05, MID + 1.05, 3.75, 4.6, 0.25); sheet(IRON, F, MID - 0.025, MID + 0.025, 0.6, 3.75, 0.28); for (const x of [-0.53, 0.53]) for (const y of [0.85, 1.85, 2.8]) sheet("wood #63392a", F, MID + x - 0.38, MID + x + 0.38, y, y + 0.75, 0.28);
box(TRIM, MID - 1.8, MID + 1.8, W - 0.55, W, 5.1, 5.35); flat(SHADE, (u, y) => F(u, y, 0.2), [[MID - 1.6, 5.35], [MID + 1.6, 5.35], [MID, 6.35]]); for (const x of [-1, 1]) { s.bar(TRIM, P(MID + x * 1.85, W - 0.27, 5.4), P(MID, W - 0.27, 6.5), 0.55, 0.2); s.bar(LEAD, P(MID + x * 1.9, W - 0.27, 5.52), P(MID, W - 0.27, 6.64), 0.62, 0.05); } flat(TRIM, (u, y) => F(u, y, 0.26), [[MID - 0.6, 5.5], [MID + 0.6, 5.5], [MID + 0.3, 5.85], [MID, 6.02], [MID - 0.3, 5.85]]);
box("stone #9a9ea2", MID - 1, MID + 1, W - 0.1, W, 6.9, 8.05); flat(TRIM, (u, y) => F(u, y, 0.06), [[MID - 0.6, 8.1], [MID + 0.6, 8.1], [MID + 0.3, 8.35], [MID, 8.55], [MID - 0.3, 8.35]]);
// Window with the coat of arms under its sill
pane(F, MID, 1.95, 14.2, 18.4, { bars: 4, rise: 0.12, frame: 0.32 }); box(TRIM, MID - 1.75, MID + 1.75, W - 0.4, W, 13.6, 13.85); for (const x of [-1.35, 1.35]) box(TRIM, MID + x - 0.14, MID + x + 0.14, W - 0.3, W, 13, 13.6);
flat(TRIM, (u, y) => F(u, y, 0.18), [[-0.75, 12.05], [0.75, 12.05], [0.5, 12.5], [0.55, 13], [0.25, 13.35], [0, 13.6], [-0.25, 13.35], [-0.55, 13], [-0.5, 12.5]].map(([x, y]) => [MID + x, y])); flat(SHADE, (u, y) => F(u, y, 0.22), Array.from({ length: 8 }, (_, i) => [MID + 0.28 * cos((i / 8) * 2 * PI), 12.75 + 0.38 * sin((i / 8) * 2 * PI)]));
// Top wall: shoulders, a small window, a ledge and steps up to the cross
box(WALL, 8.1, 16.1, W, 2, 20.7, 21.7, true); box(LEAD, 7.95, 16.25, W - 0.15, 2.1, 21.7, 21.8, true); box(WALL, 9.6, 14.6, W - 0.1, 2.1, 20.7, 22.5, true); box(TRIM, 9.35, 14.85, W - 0.35, 2.3, 22.4, 22.65, true); box(TRIM, 9.05, 15.15, W - 0.65, 2.6, 22.65, 23, true); box(LEAD, 9, 15.2, W - 0.7, 2.65, 23, 23.08, true);
arch(TRIM, F, MID, 1.6, 21, 22.35, 0.14, 0.25); arch(IRON, F, MID, 1.1, 21, 22.05, 0.18, 0.25);
for (const [k, y] of [[2.3, 23.05], [1.8, 23.6], [1.3, 24.15], [0.8, 24.7]]) box(WALL, MID - k, MID + k, 0.75, 2.15, y, y + 0.55, true); box(TRIM, MID - 0.62, MID + 0.62, 0.85, 2.05, 25.25, 26, true); rings(LEAD, [[square([MID, 1.45], 0.7), 26], [square([MID, 1.45], 0.7), 26.1], [square([MID, 1.45], 0.3), 26.5]]);
{ const y = 28.4, q = (x, h) => P(MID + x, 1.45, h); s.bar(IRON, q(0, 26.4), q(0, 29.6), 0.12); s.bar(IRON, q(-0.95, y), q(0.95, y), 0.1); for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; for (const e of [-0.28, 0.28]) { const [x, h, g, k] = [cos(a + e), sin(a + e), 0.025, 0.8], z = [q(h * g, y - x * g), q(x * k + h * g, y + h * k - x * g), q(x * k - h * g, y + h * k + x * g), q(-h * g, y + x * g)]; s.quad(IRON, ...z); s.quad(IRON, ...z.reverse()); } } }

// The two towers
both((w, m) => {
  const south = m(0) === 0, G = [m(3.2), 1.2], tower = (u0, u1, d0, d1, k) => { const [a, b] = w(u0, u1); return [a, b, d0, d1, ...k]; };
  // Lower part, wider than the upper one
  box(WALL, ...tower(0.25, 5.4, -0.95, 4.4, [B, 12]), true); box(STONE, ...tower(0.1, 5.45, -1.1, 4.4, [B, 1.35]));
  const f = front(-0.95), x = m(3.1), side = south ? left(0.25) : right(2 * MID - 0.25), way = south ? -1 : 1;
  for (const [u0, u1, d0] of [[0.45, 1.95, -1.25], [4.2, 5.05, -1.25]]) { const [a, b] = w(u0, u1); box(STONE, a - 0.1, b + 0.1, d0 - 0.12, -0.2, B, 1.35); box(TRIM, a, b, d0, -0.8, 1.35, 9.4, false, true); box(TRIM, a - 0.08, b + 0.08, d0 - 0.08, -0.8, 1.35, 1.8); capital((a + b) / 2, d0, b - a, -0.4, 9.4, 0.9); }
  for (const [u0, u1] of [[0.05, 0.45], [5.05, 5.5]]) box(TRIM, ...tower(u0, u1, -1.03, -0.8, [1.35, 10.3]), false, true);
  for (const d of [0.55, 3.7]) { sheet(TRIM, side, way * d - 0.55, way * d + 0.55, 1.35, 10.3, 0.2); sheet(SHADE, side, way * d - 0.65, way * d + 0.65, 9.45, 10.2, 0.28); }
  bands(...tower(0.05, 5.5, -1.2, 4.4, [10.3, 12]), 1.1);
  sheet(STONE, f, x - 0.75, x + 0.75, 0, 0.5, 0.35); arch(TRIM, f, x, 2, 0.5, 4.1, 0.05); arch(SHADE, f, x, 1.5, 0.5, 3.85, 0.09); arch(IRON, f, x, 1.2, 0.5, 3.7, 0.12); sheet(DOOR, f, x - 0.55, x + 0.55, 0.5, 2.8, 0.15); sheet(TRIM, f, x - 0.75, x + 0.75, 2.8, 3, 0.18);
  flat(TRIM, (u, y) => f(u, y, 0.1), [[x - 0.75, 5.1], [x, 4.75], [x + 0.75, 5.1], [x + 0.75, 5.3], [x, 5.1], [x - 0.75, 5.3]]);
  const rail = (wall, x, y, wide) => { sheet(SHADE, wall, x - wide / 2, x + wide / 2, y, y + 0.95, 0.06); for (let i = 0; i < 4; i++) sheet(TRIM, wall, x - wide / 2 + (wide * (i + 0.5)) / 4 - 0.09, x - wide / 2 + (wide * (i + 0.5)) / 4 + 0.09, y + 0.12, y + 0.82, 0.12); sheet(TRIM, wall, x - wide / 2 - 0.1, x + wide / 2 + 0.1, y + 0.82, y + 0.96, 0.16); };
  arch(TRIM, f, x, 1.75, 6.4, 9.45, 0.05); arch(GLASS, f, x, 1.25, 6.5, 9.2, 0.09); for (const k of [-0.2, 0.2]) sheet(LOUVER, f, x + k - 0.03, x + k + 0.03, 6.5, 9.1, 0.12); for (let y = 6.95; y < 8.7; y += 0.5) sheet(LOUVER, f, x - 0.62, x + 0.62, y - 0.03, y + 0.03, 0.12); rail(f, x, 5.45, 1.5);
  // Upper part with the bells, open on three sides
  const H = 2.05, sides = [(e) => (x, y, k = 0) => P(G[0] + x, G[1] - H - e - k, y), (e) => (x, y, k = 0) => P(G[0] + H + e + k, G[1] + x, y), (e) => (x, y, k = 0) => P(G[0] - x, G[1] + H + e + k, y), (e) => (x, y, k = 0) => P(G[0] - H - e - k, G[1] - x, y)];
  rings(WALL, [[square(G, H), 12], [square(G, H), 19.3]], { cap: false }); rings(TRIM, [[square(G, H + 0.16), 12], [square(G, H + 0.16), 13]], { cap: false });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { // Only the two sides that face out show
    const q = (r, y) => square([G[0] + a * 1.7, G[1] + b * 1.7], r).map(([u, d]) => P(u, d, y)), list = [q(0.62, 12), q(0.62, 13.2), q(0.5, 13.3), q(0.5, 18.4), q(0.7, 19.2)];
    for (const i of [b < 0 ? 0 : 2, a > 0 ? 1 : 3]) for (let j = 1; j < list.length; j++) s.quad(TRIM, list[j - 1][i], list[j - 1][(i + 1) % 4], list[j][(i + 1) % 4], list[j][i]); }
  sides.forEach((g, i) => { if (i === (south ? 1 : 3)) return; const v = g(0); arch(TRIM, v, 0, 1.95, 13, 17.2, 0.1); arch(LOUVER, v, 0, 1.45, 13.1, 16.9, 0.14); for (let y = 13.5; y < 16.4; y += 0.75) sheet("paint #6b4735", v, -0.7, 0.7, y, y + 0.12, 0.17); rail(v, 0, 12.1, 1.6); });
  const ring = (m, list, opt) => rings(m, list.map(([r, y]) => [square(G, r), y]), opt);
  ring(TRIM, [[2.05, 19.2], [2.25, 19.2], [2.25, 20.1]], { cap: false }); ring(SHADE, [[2.25, 20.05], [2.5, 20.3]], { cap: false }); ring(TRIM, [[2.5, 20.3], [2.8, 20.3], [2.8, 20.62]], { cap: false }); ring(GREEN, [[2.85, 20.62], [2.85, 20.72], [2, 20.85]], { cap: false });
  ring(WALL, [[2.02, 20.7], [2.02, 21.75]], { cap: false }); ring(TRIM, [[2.02, 21.75], [2.2, 21.8], [2.2, 21.98]], { cap: false }); ring(DARK, [[2.35, 21.95], [2.35, 22.1], [1.5, 22.5], [1.1, 22.95], [1.5, 23.3]], { cap: false });
  ring(DARK, [[1.5, 23.3], [1.55, 24.45], [1.12, 24.75]], { cap: false }); ring(GREEN, [[1.08, 24.7], [0.9, 27]], { cap: false }); ring(DARK, [[0.97, 26.95], [0.78, 29]], { cap: false }); ring(GREEN, [[0.83, 28.95], [0.68, 30.05], [0.05, 30.65]]);
  c.cross(G, 30.5, 1.4);
});

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "st-francis.glb");
