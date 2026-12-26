// Saint Martin's Church on Piwna Street in Warsaw, with its waving front and the convent's tower beside it.
// The plan follows OpenStreetMap. Heights follow GUGiK's 0.5 m surface model, and the tower and the low roofs at the back its LoD2 roofs too.
// The two orders of columns, the split gable, the statues and the tower's windows are drawn by eye from Commons photos, so their sizes are close, not measured.
//   node site/scripts/art/st-martin.mjs st-martin.glb [--light]
// With --light it leaves out what nobody sees from far away. site/scripts/art/old-town-models.mjs makes the far version of the model from that, so the map opens faster.
import { church } from "./church.mjs";

const OCHRE = "paint #dfae6c", PALE = "paint #ebd3a8", CREAM = "paint #e6cf9d", GREEN = "copper #7a9c8a", STONE = "stone #b9ad97", FIGURE = "stone #b3b1aa", DARK = "paint #2f2a27", TIN = "metal #55605a", BRICK = "brick #a5654e", NIGHT = "glass #3c4450";
const { sin, cos, PI, abs, min, max, sqrt, hypot, ceil, sign } = Math, c = church({ o: [109.6, 931], t: [-12.7, 14.6], at: [90, 918] }), { box, turned, right, left, back, P, s } = c, M = 8.35;

const LIGHT = process.argv.includes("--light"), few = (list) => (LIGHT ? list.filter((_, i) => i === 0 || i === list.length - 1 || i % 3 === 1) : list);

/** A molding that runs along a wall's plan, from left to right as seen from the street. The profile lists [how far out, height] from the bottom up. */
function run(m, path, profile) {
  if (LIGHT && profile.length > 2) profile = [profile[0], ...(profile.length > 4 ? [profile[2]] : []), profile.at(-1)];
  const way = path.slice(1).map(([u, d], i) => { const x = u - path[i][0], y = d - path[i][1], l = hypot(x, y); return [y / l, -x / l]; });
  const out = path.map((_, i) => { const a = way[max(0, i - 1)], b = way[min(way.length - 1, i)], k = max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
  const at = (i, [o, y]) => P(path[i][0] + out[i][0] * o, path[i][1] + out[i][1] * o, y);
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i + 1 < path.length; i++) s.quad(m, at(i, profile[j]), at(i + 1, profile[j]), at(i + 1, profile[j + 1]), at(i, profile[j + 1]));
}
/** Half of the plan, from the middle to the right, as [from the middle, depth], becomes the whole front. */
const both = (half) => [...half.slice(half[0][0] ? 0 : 1).reverse().map(([k, d]) => [M - k, d]), ...half.map(([k, d]) => [M + k, d])];
const CURVE = (d) => [[0, 2.35], [1.5, 2.35], ...(LIGHT ? [] : [[2, 2.1]]), [2.35, 1.65], [2.55, d]], STEPS = (d, f) => [[2.6, f], [3.7, f], [3.7, d], [5.8, d], [5.8, f], [6.9, f]], END = [[10, 1.15], [10.2, 0.6], [10.25, 0.1], [11.35, 0.1], [11.35, 3]];
const low = both([...CURVE(1.2), [2.6, 0.9], [6.9, 0.9], [6.9, 1.1], [7.8, 1.1], [7.8, 1.45], [9.5, 1.45], ...END]), lowOut = LIGHT ? low : both([...CURVE(1), ...STEPS(0.9, 0.3), [6.95, 0.85], [7.85, 0.85], [7.9, 1.45], [9.5, 1.45], ...END]);
const high = both([...CURVE(1.2), [2.6, 1], [6.9, 1], [6.95, 1.45], [7.6, 1.45], [7.6, 4.2]]), highOut = LIGHT ? high : both([...CURVE(1), ...STEPS(1, 0.35), [6.95, 1.3], [7.65, 1.3], [7.65, 4.2]]);
const cornice = (y, k = 1) => [[0.06, y], [0.13, y + 0.45 * k], [0.32, y + 0.62 * k], [0.34, y + 0.82 * k], [0.64, y + 1 * k], [0.66, y + 1.2 * k]], cap = (path, y, o) => run(TIN, path, [[o + 0.04, y], [o + 0.04, y + 0.09], [-0.7, y + 0.16]]);

// Lower half: a stone foot, a tall base, the columns, and a deep cornice that steps out over each of them.
run(STONE, lowOut, [[0.12, -2], [0.12, 1.3], [0, 1.38]]); run(OCHRE, lowOut, [[0, 1.3], [0, 3]]); for (const k of [-1, 1]) { const part = lowOut.filter(([u]) => k * (u - M) >= 1.5); run(PALE, part, [[0, 2.95], [0.12, 3.08]]); cap(part, 3.08, 0.12); }
run(OCHRE, low, [[0, 3], [0, 10.9]]); run(PALE, lowOut, [[-0.3, 10], [0.06, 10.02], [0.14, 10.34], [0.04, 10.4]]); run(OCHRE, lowOut, [[0.02, 10.36], [0.02, 10.9]]); run(PALE, lowOut, cornice(10.8)); cap(lowOut, 12, 0.66);
// Upper half: pedestals, the second order and its cornice.
run(PALE, highOut, [[0.05, 12], [0.05, 13.05], [0.07, 13.1], [0.07, 13.22], [-0.6, 13.24]]); run(OCHRE, high, [[0, 12], [0, 20.6]]); run(PALE, highOut, [[-0.3, 19.5], [0.05, 19.52], [0.12, 19.84], [0.03, 19.9]]); run(OCHRE, highOut, [[0.02, 19.86], [0.02, 20.4]]); run(PALE, highOut, cornice(20.2)); cap(highOut, 21.4, 0.66);

/** The half of a column that stands out from the wall. */
function column(m, u, d, rings, n = LIGHT ? 3 : 6) { rings = LIGHT ? [rings[1], rings[3], rings.at(-1)] : rings; const at = (r, i, y) => P(u - r * cos((i / n) * PI), d - r * sin((i / n) * PI), y); for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const [a, b] = [rings[j], rings[j + 1]]; s.quad(m, at(a[0], i, a[1]), at(a[0], i + 1, a[1]), at(b[0], i + 1, b[1]), at(b[0], i, b[1])); } }
for (const k of [-6.35, -3.15, 3.15, 6.35]) {
  column(PALE, M + k, 0.85, [[0.63, 3.2], [0.61, 3.45], [0.5, 3.75], [0.47, 3.85], [0.4, 9.3], [0.47, 9.4], [0.43, 9.55], [0.61, 9.8], [0.61, 10.05]]);
  column(PALE, M + k, 0.95, [[0.57, 13.24], [0.55, 13.42], [0.44, 13.6], [0.37, 18.4], [0.43, 18.5], [0.52, 18.88], [0.44, 18.92], [0.62, 19.35], [0.62, 19.55]]);
}
// Flat strips between the bays, and the two square piers at the ends.
if (!LIGHT) for (const k of [-1, 1]) { const strip = (a, b, d, y0, y1) => { const u = [M + k * a, M + k * b].sort((p, q) => p - q); run(PALE, [[u[0], d + 0.3], [u[0], d], [u[1], d], [u[1], d + 0.3]], [[0.12, y0], [0.12, y0 + 0.4], [0, y0 + 0.5], [0, y1 - 0.5], [0.1, y1 - 0.4], [0.1, y1]]); }; strip(7, 7.75, 0.98, 3.2, 10.05); strip(10.3, 11.32, 0, 3.2, 10.05); strip(7, 7.6, 1.38, 13.2, 19.55); }

// What the front hides from the street: its back, and the flat tops behind the two cornices.
for (const k of [-1, 1]) { const at = (q, d, y) => P(M + k * q, d, y), quad = (m, ...p) => s.quad(m, ...(k < 0 ? p.reverse() : p)); for (const [q0, q1, d, y0, y1] of [[5.9, 11.35, 3, -2, 12], [0, 7.6, 4.2, 12, 21.45]]) { quad(OCHRE, at(q1, d, y0), at(q0, d, y0), at(q0, d, y1), at(q1, d, y1)); quad(TIN, at(q0, 1.7, y1), at(q1, 1.7, y1), at(q1, d, y1), at(q0, d, y1)); } quad(TIN, at(10.2, 0.1, 12), at(11.35, 0.1, 12), at(11.35, 1.7, 12), at(10.2, 1.7, 12)); }

// Between the halves the wall swings down to a pier with an urn on each side.
for (const k of [-1, 1]) {
  const at = (q, d, y) => P(M + k * q, d, y), quad = (m, ...p) => s.quad(m, ...(k < 0 ? p.reverse() : p)), top = (t) => 12.35 + 2.6 * (1 - t) ** 2.6, S = 6;
  for (let i = 0; i < S; i++) { const [a, b] = [i / S, (i + 1) / S], [p, q] = [7.6 + 2.5 * a, 7.6 + 2.5 * b]; quad(OCHRE, at(p, 1.6, 12), at(q, 1.6, 12), at(q, 1.6, top(b)), at(p, 1.6, top(a))); quad(TIN, at(p, 1.5, top(a) + 0.06), at(q, 1.5, top(b) + 0.06), at(q, 2.3, top(b) + 0.06), at(p, 2.3, top(a) + 0.06)); quad(OCHRE, at(q, 2.3, 11), at(p, 2.3, 11), at(p, 2.3, top(a) + 0.06), at(q, 2.3, top(b) + 0.06)); }
  const u = M + k * 10.75, block = (m, r, y0, y1) => box(m, u - r, u + r, 0.9 - r, 0.9 + r, y0, y1); block(OCHRE, 0.72, 11.9, 13.1); block(PALE, 0.84, 13.1, 13.32); block(STONE, 0.5, 13.3, 14.1); block(STONE, 0.6, 14.1, 14.25);
  turned(STONE, [u, 0.9], [[0.34, 14.25], [0.22, 14.5], [0.26, 14.75], [0.55, 15.05], [0.62, 15.6], [0.74, 15.75], [0.72, 15.95], [0.4, 16.1], [0.2, 16.4], [0.24, 16.65], [0.02, 17.1]], LIGHT ? 4 : 7);
}

// The gable is split: each side rises in a quarter circle toward the middle, under a rounded copper roof.
const TOP = 26.1, EDGE = 7.35, INNER = 2.45, arc = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (PI / 2); return [INNER + 0.35 + (EDGE - INNER - 0.35) * cos(a), 21.5 + (TOP - 21.5) * sin(a), cos(a), sin(a)]; }).concat([[INNER, TOP - 0.12, -0.35, 0.94]]);
for (const k of [-1, 1]) {
  const at = (q, d, y) => P(M + k * q, d, y), quad = (m, ...p) => s.quad(m, ...(k < 0 ? p.reverse() : p)), tri = (m, ...p) => s.tri(m, ...(k < 0 ? p.reverse() : p)), rim = (i, r, d) => at(arc[i][0] - arc[i][2] * r, d, arc[i][1] - arc[i][3] * r);
  for (let i = 0; i + 1 < arc.length; i++) {
    const j = i + 1;
    tri(OCHRE, at(INNER, 1.15, 21.4), at(arc[i][0], 1.15, arc[i][1]), at(arc[j][0], 1.15, arc[j][1])); tri(OCHRE, at(INNER, 4.2, 21.4), at(arc[j][0], 4.2, arc[j][1]), at(arc[i][0], 4.2, arc[i][1]));
    for (const [r0, d0, r1, d1] of [[0.75, 1.15, 0.7, 0.98], [0.7, 0.98, 0.42, 0.96], [0.42, 0.96, 0.02, 0.6]]) quad(PALE, rim(i, r0, d0), rim(i, r1, d1), rim(j, r1, d1), rim(j, r0, d0));
    quad(GREEN, rim(i, 0, 0.55), rim(i, 0, 4.3), rim(j, 0, 4.3), rim(j, 0, 0.55));
  }
  quad(OCHRE, at(INNER, 4.2, 21.4), at(INNER, 1.15, 21.4), at(INNER, 1.15, TOP - 0.1), at(INNER, 4.2, TOP - 0.1)); quad(PALE, at(INNER, 1.15, 25.4), at(INNER, 0.6, 25.7), at(INNER, 0.6, TOP - 0.1), at(INNER, 1.15, TOP - 0.1));
  quad(PALE, at(INNER + 0.05, 1.08, 21.5), at(INNER + 0.6, 1.08, 21.5), at(INNER + 0.6, 1.08, 25.45), at(INNER + 0.05, 1.08, 25.4));
}
const middle = both(CURVE(1.3)); run(OCHRE, middle, [[0, 21.4], [0, 25.1]]); run(PALE, middle, [[0.04, 24.85], [0.12, 25.2], [0.5, 25.5], [0.54, 25.78]]); middle.slice(1).forEach(([u, d], i) => { const [a, e] = middle[i], y = 25.8; s.quad(GREEN, P(a, e - 0.6, y), P(u, d - 0.6, y), P(u, 4.2, y), P(a, 4.2, y)); s.quad(OCHRE, P(u, 4.2, 21), P(a, 4.2, 21), P(a, 4.2, y), P(u, 4.2, y)); });
turned(FIGURE, [M, 2.6], [[0.75, 25.8], [0.8, 26.2], [0.5, 26.6], [0.55, 26.9], [0.25, 27.3], [0.1, 27.5]], LIGHT ? 4 : 8); c.cross([M, 2.6], 27.4, 1.5);

/** Things on a flat bit of the front: `d` is the wall's depth there. */
const wall = (d) => (u, y, out = 0) => P(u, d - out, y);
const bow = (u, w, y0, y1, r = w / 2, n = LIGHT ? 4 : 6) => [[u - w / 2, y0], [u + w / 2, y0], ...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return [u + (w / 2) * cos(a), y1 - r + r * sin(a)]; })], rect = (u, w, y0, y1) => [[u - w / 2, y0], [u + w / 2, y0], [u + w / 2, y1], [u - w / 2, y1]];
const put = (m, at, out, list) => c.flat(m, (u, y) => at(u, y, out), list);
/** A raised frame between two outlines with as many points, so what is inside stays open. */
function frame(m, at, big, small, out = 0.12) { if (LIGHT) return put(m, at, 0.05, big); big.forEach((p, i) => { const j = (i + 1) % big.length, [a, b, e, f] = [at(...p, out), at(...big[j], out), at(...small[j], out), at(...small[i], out)]; s.quad(m, a, b, e, f); s.quad(m, at(...p), at(...big[j]), b, a); }); }
/** A curved hood over an opening, with its dark tin cover. */
function hood(at, u, w, y, rise = 0.42, out = 0.42) { if (LIGHT) return; const n = 5, line = Array.from({ length: n + 1 }, (_, i) => { const x = -1 + (2 * i) / n; return [u + (x * w) / 2, y + rise * (1 - x * x)]; }); for (let i = 0; i < n; i++) { const [a, b] = [line[i], line[i + 1]], up = (p, k) => [p[0], p[1] + k]; s.quad(PALE, at(...a, 0), at(...b, 0), at(...up(b, 0.1), out), at(...up(a, 0.1), out)); s.quad(PALE, at(...up(a, 0.1), out), at(...up(b, 0.1), out), at(...up(b, 0.26), out), at(...up(a, 0.26), out)); s.quad(TIN, at(...up(a, 0.26), out + 0.04), at(...up(b, 0.26), out + 0.04), at(...up(b, 0.4), 0), at(...up(a, 0.4), 0)); } }
const sill = (d, u, w, y) => box(PALE, u - w / 2, u + w / 2, d - 0.3, d + 0.1, y - 0.18, y);
const bars = (at, u, w, y0, y1, across, down) => { if (LIGHT) return; const h = (p, q, r, v) => put(DARK, at, 0.07, [[p, q], [r, q], [r, v], [p, v]]); for (let i = 1; i < across; i++) h(u - w / 2 + (w * i) / across - 0.03, y0, u - w / 2 + (w * i) / across + 0.03, y1); for (let i = 1; i < down; i++) h(u - w / 2, y0 + ((y1 - y0) * i) / down - 0.03, u + w / 2, y0 + ((y1 - y0) * i) / down + 0.03); };

/** An arm or a leg. The bar from tools.mjs faces inward, which shows on a pale figure, so its corners are put the other way round. */
function limb(a, b, w) { const p = s.sets.get(FIGURE) ?? [], from = p.length; s.bar(FIGURE, a, b, w); const q = s.sets.get(FIGURE); for (let i = from; i < q.length; i += 9) for (let j = 0; j < 3; j++) [q[i + 3 + j], q[i + 6 + j]] = [q[i + 6 + j], q[i + 3 + j]]; }
/** A saint in a long robe, turned a little to one side. */
function figure(u, d, y, h, { miter, staff, turn = 0 } = {}) {
  if (LIGHT) return turned(FIGURE, [u, d], [[0.2 * h, y], [0.17 * h, y + 0.7 * h], [0.05 * h, y + h]], 4);
  const ring = (rx, ry, k, x = 0) => Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 2 * PI; return P(u + x * h + rx * h * cos(a), d + ry * h * sin(a), y + k * h); });
  s.skin(FIGURE, [[0.2, 0.13, 0], [0.18, 0.12, 0.12], [0.15, 0.11, 0.42, 0.02], [0.17, 0.12, 0.62, 0.01], [0.17, 0.11, 0.72], [0.09, 0.07, 0.79], [0.05, 0.05, 0.8], [0.075, 0.085, 0.86], [0.07, 0.075, 0.91], ...(miter ? [[0.08, 0.075, 0.915], [0.095, 0.05, 1], [0.015, 0.02, 1.12]] : [[0.03, 0.03, 0.97]])].map(([a, b, k, x = 0]) => ring(a, b, k, x + turn * k * 0.04)));
  for (const k of [-1, 1]) limb(P(u + k * 0.15 * h, d, y + 0.72 * h), P(u + k * (k === turn ? 0.25 : 0.08) * h, d - 0.16 * h, y + (k === turn ? 0.68 : 0.55) * h), 0.075 * h);
  if (staff) s.bar(DARK, P(u + turn * 0.25 * h, d - 0.17 * h, y + 0.02 * h), P(u + turn * 0.25 * h, d - 0.17 * h, y + 1.12 * h), 0.05);
}
const lower = wall(0.9), upper = wall(1), mid = wall(2.35), outer = wall(1.45), SHADE = "paint #c08f55";
for (const k of [-1, 1]) {
  const u = M + k * 4.75, e = M + k * 8.75;
  // Statue bay, below and above. Saint Martin with the beggar is on the right.
  frame(PALE, lower, bow(u, 2, 4, 7.05), bow(u, 1.5, 4.12, 6.8)); put(SHADE, lower, 0.03, bow(u, 1.5, 4.1, 6.8)); sill(0.75, u, 2.3, 4.08); hood(lower, u, 2.3, 7.15); figure(u, 0.62, 4.1, 2.35, { miter: true, staff: k > 0, turn: 1 });
  frame(PALE, lower, rect(u, 1.95, 8.05, 9.7), rect(u, 1.5, 8.27, 9.48), 0.08);
  frame(PALE, upper, bow(u, 1.65, 14.6, 17.7), bow(u, 1.2, 14.72, 17.45)); put(SHADE, upper, 0.03, bow(u, 1.2, 14.7, 17.45)); sill(0.85, u, 1.8, 14.68); hood(upper, u, 1.9, 17.8, 0.35, 0.36); figure(u, 0.75, 14.7, 2.15, { turn: -k });
  // Outer bay: an arched window with a small square one above.
  frame(PALE, outer, bow(e, 1.5, 4.1, 7.2, 0.5), bow(e, 1.1, 4.3, 7, 0.4)); put(NIGHT, outer, 0.04, bow(e, 1.1, 4.3, 7, 0.4)); bars(outer, e, 1.1, 4.3, 6.7, 3, 5); sill(1.4, e, 1.7, 4.15); hood(outer, e, 1.7, 7.4, 0.35, 0.35);
  frame(PALE, outer, rect(e, 1.4, 8.3, 9.75), rect(e, 1, 8.5, 9.55), 0.09); put(NIGHT, outer, 0.04, rect(e, 1, 8.5, 9.55)); put(CREAM, outer, 0.07, rect(e, 0.07, 8.5, 9.55));
}
if (!LIGHT) for (const [x, y, z, r] of [[-0.75, 4.15, 0, 0.3], [-0.55, 4.35, -0.2, 0.24], [-0.8, 4.75, 0, 0.24]]) turned(FIGURE, [M + 4.75 + x, 0.45 + z], [[r * 0.7, y - 0.15], [r, y + 0.1], [r * 0.6, y + 0.4]], 6); turned(FIGURE, [M + 3.95, 0.45], [[0.08, 5.1], [0.14, 5.25], [0.05, 5.42]], 6); limb(P(M + 4.05, 0.35, 4.3), P(M + 4.75, 0.2, 4.15), 0.17); limb(P(M + 4.75, 0.2, 4.15), P(M + 4.9, 0.2, 3.65), 0.13);
// The middle: steps, a carved door, two reliefs and the tall window above.
for (let i = 0; i < (LIGHT ? 1 : 4); i++) box(STONE, M - 2.5 + i * 0.22, M + 2.5 - i * 0.22, 0.75 + i * 0.32, 2.5, -1, 0.55 + i * 0.17);
frame(PALE, mid, rect(M, 2.95, 1.05, 5.2), rect(M, 2.3, 1.06, 4.95), 0.16); put(DARK, mid, 0.05, rect(M, 2.3, 1.06, 4.95)); for (const k of [-1, 1]) for (const y of [1.3, 2.5, 3.7]) put("metal #56524b", mid, 0.08, rect(M + k * 0.57, 0.75, y, y + 1)); put(PALE, mid, 0.1, bow(M, 2.5, 5.2, 6.5, 0.6)); hood(mid, M, 3.1, 6.05, 0.62, 0.5);
const relief = (u, y, w, h, spots) => { if (LIGHT) return; for (const [x, v, r] of spots) { const n = 6, o = mid(u + x * w, y + v * h, 0.22), g = Array.from({ length: n }, (_, i) => mid(u + x * w + r * cos((i / n) * 2 * PI), y + v * h + r * 1.35 * sin((i / n) * 2 * PI), 0.1)); g.forEach((p, i) => s.tri("stone #cbbd9c", o, p, g[(i + 1) % n])); } };
relief(M, 5.5, 2, 0.8, [[-0.3, 0.35, 0.3], [0, 0.6, 0.38], [0.3, 0.35, 0.3], [0, 0.1, 0.28]]); frame(PALE, mid, rect(M, 2.9, 7.4, 9.5), rect(M, 2.5, 7.6, 9.3), 0.14); put("stone #d3c5a4", mid, 0.05, rect(M, 2.5, 7.6, 9.3)); relief(M, 7.6, 2.5, 1.7, [[0, 0.5, 0.42], [0, 0.85, 0.2], [-0.3, 0.3, 0.34], [-0.32, 0.72, 0.24], [0.3, 0.35, 0.3], [0.34, 0.75, 0.26], [0.14, 0.2, 0.3], [-0.12, 0.15, 0.28]]);
frame(PALE, mid, bow(M, 2.3, 13.3, 18.3, 0.35), bow(M, 1.8, 13.5, 18.05, 0.3)); put(NIGHT, mid, 0.04, bow(M, 1.8, 13.5, 18.05, 0.3)); bars(mid, M, 1.8, 13.5, 17.8, 4, 8);

// Nave, and behind it the choir, which is a little wider and higher.
/** A window in a plain wall, and a gutter pipe. */
const plain = (at, x, w, y0, y1) => { put(PALE, at, 0.04, bow(x, w + 0.5, y0 - 0.25, y1 + 0.25)); put(NIGHT, at, 0.08, bow(x, w, y0, y1)); bars((u, y, o) => at(u, y, o + 0.04), x, w, y0, y1 - 0.5, 3, 4); };
for (const [r, d0, d1, eave, ridge] of [[5.95, 3.6, 31, 19.3, 24.1], [6.7, 31, 45, 19.8, 25]]) {
  const [u0, u1] = [M - r, M + r]; box(OCHRE, u0, u1, d0, d1, -2, eave); c.gable(GREEN, OCHRE, u0, u1, d0, d1 + 0.35, eave + 0.1, ridge, 0.55); for (const [side, u] of [[-1, u0], [1, u1]]) for (const [o, y0, y1] of [[0.14, eave - 0.75, eave - 0.45], [0.36, eave - 0.45, eave - 0.05]]) box(PALE, min(u, u + side * o), max(u, u + side * o), d0, d1 + (d1 > 40 ? o : 0), y0, y1);
}
for (const d of [10, 18.5, 27]) { plain(right(M + 5.95), d, 2.1, 14.3, 17.9); plain(left(M - 5.95), -d, 2.1, 14.3, 17.9); } for (const [at, k] of [[right(M + 6.7), 1], [left(M - 6.7), -1]]) plain(at, k * 38, 2.4, 13.6, 17.6); if (!LIGHT) for (const d of [5, 14.2, 22.8]) for (const k of [-1, 1]) turned(TIN, [M + k * 6.05, d], [[0.1, 12], [0.1, 18.7]], 5);
plain(back(45), -M, 1.9, 12.6, 16); run(PALE, [[M + 6.7, 45], [M - 6.7, 45]], [[0, 19], [0.14, 19.15], [0.14, 19.4], [0.42, 19.65], [0.42, 19.85], [0, 19.95]]);
for (const k of [-1, 1]) { const a = [M + k * 7.1, 19.75], b = [M, 24.95], q = [[a, 0, 0.4], [b, 0, 0.4], [b, -0.45, 0.4], [a, -0.45, 0.4]].map(([[u, y], dy, o]) => P(u, 45 + o, y + dy)); s.quad(PALE, ...(k > 0 ? q.reverse() : q)); }
put(DARK, back(45.35), 0.06, Array.from({ length: 10 }, (_, i) => [-M + 0.45 * cos((i / 10) * 2 * PI), 21.6 + 0.65 * sin((i / 10) * 2 * PI)])); c.cross([M, 45.1], 24.9, 2.4);
// Aisles under low roofs, and the sacristies at the back.
for (const [u0, u1, lowest, highest, d0, d1] of [[M + 5.95, 18.7, 10.6, 13, 3, 45], [M - 5.95, -3.4, 9.8, 13.2, 3, 43]]) { const k = sign(u1 - u0); box(OCHRE, min(u0, u1), max(u0, u1), d0, d1, -2, lowest); box(PALE, min(u0, u1 + k * 0.22), max(u0, u1 + k * 0.22), d0, d1 + 0.2, lowest - 0.45, lowest); c.lean(GREEN, OCHRE, u0, highest, u1 + k * 0.35, lowest, d0, d1 + 0.3); }
for (const d of [9, 16, 23, 30, 37]) plain(right(18.7), d, 1.8, 4.2, 7.8);
box(OCHRE, -5.5, 5.2, 45, 51, -2, 6.5); { const a = [-5.8, 45, 6.4], b = [-5.8, 51.3, 6.4], e = [5.5, 51.3, 6.4], f = [5.5, 45, 6.4], t = [2.2, 45, 11.9]; for (const q of [[b, a, t], [e, b, t], [f, e, t]]) s.tri(GREEN, ...q.map((p) => P(...p))); }
box(OCHRE, 5.2, 8.6, 45, 52.3, -2, 7.2); c.lean(GREEN, OCHRE, 5.2, 9.6, 8.9, 7.1, 45, 52.6); s.quad(OCHRE, P(5.2, 52.6, 7), P(5.2, 45, 7), P(5.2, 45, 9.6), P(5.2, 52.6, 9.6)); box(OCHRE, -5.1, 4.6, 51, 55, -2, 3.6); s.quad(GREEN, P(-5.3, 51, 5.8), P(4.9, 51, 5.8), P(4.9, 55.4, 3.5), P(-5.3, 55.4, 3.5)); box(OCHRE, 11, 16.8, 45, 49.5, -2, 7); s.quad(GREEN, P(10.8, 45, 9), P(17, 45, 9), P(17, 49.8, 6.9), P(10.8, 49.8, 6.9));
for (const u of [-3, 2]) put(NIGHT, back(51), 0.05, rect(-u, 0.9, 4.2, 5.6));

// The convent's tower: a square brick foot, two eight-sided floors, a copper onion and an open lantern.
const T = [-10.1, 3], F = 3.45, ring = (m, list, n = 8) => s.skin(m, few(list).map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * PI, q = r / cos(PI / n); return P(T[0] + q * cos(a), T[1] + q * sin(a), y); })), { base: true });
const side = (i, r) => { const a = (i / 8) * 2 * PI; return (u, y, out = 0) => P(T[0] + (r + out) * cos(a) - u * sin(a), T[1] + (r + out) * sin(a) + u * cos(a), y); };
ring(BRICK, [[F, -2], [F, 14.2]], 4); ring(OCHRE, [[F - 0.02, 14.2], [F - 0.02, 20.7]]); ring(PALE, [[F + 0.02, 14.2], [F + 0.08, 14.25], [F + 0.08, 14.45], [F, 14.5]]); ring(PALE, [[F, 16.2], [F + 0.1, 16.25], [F + 0.1, 16.45], [F, 16.5]]); ring(PALE, [[F, 20.4], [F + 0.1, 20.5], [F + 0.28, 20.75], [F + 0.28, 20.95], [F, 21]]); ring(OCHRE, [[F - 0.12, 20.9], [F - 0.12, 24]]); ring(PALE, [[F, 23.6], [F + 0.05, 23.8], [F + 0.3, 24.15], [F + 0.5, 24.4], [F + 0.5, 24.62]]);
for (let i = 0; i < 8; i++) {
  const a = side(i, F - 0.02), b = side(i, F - 0.12), half = F * Math.tan(PI / 8), main = i % 2 === 0;
  if (!LIGHT) for (const k of [-1, 1]) { put(PALE, b, 0.1, rect(k * (half - 0.2), 0.36, 21, 23.75)); if (main) put(PALE, b, 0.1, rect(k * (half - 0.72), 0.3, 21, 23.75)); }
  if (main) { for (const [at, y0, y1] of [[a, 17.1, 19], [b, 21.4, 23.2]]) { put(PALE, at, 0.05, bow(0, 1.35, y0 - 0.15, y1 + 0.2)); put(DARK, at, 0.09, bow(0, 0.95, y0, y1)); if (!LIGHT) for (let y = y0 + 0.2; y < y1 - 0.4; y += 0.34) put("paint #6b665d", at, 0.11, rect(0, 0.95, y, y + 0.08)); } frame(PALE, a, rect(0, 2.4, 14.75, 16), rect(0, 2.24, 14.83, 15.92), 0.04); }
  else frame(PALE, a, rect(0, 1.7, 16.9, 20), rect(0, 1.54, 16.98, 19.92), 0.04);
}
// Narrow windows in the brick, and the pointed white gate on the street.
{ const f = side(6, F), slit = (at, u, w, y0, y1) => { put("stone #8d5a48", at, 0.03, bow(u, w + 0.3, y0 - 0.1, y1 + 0.2, w)); put(DARK, at, 0.06, bow(u, w, y0, y1, w)); }; for (const u of [-0.9, 0.9]) slit(f, u, 0.5, 12.3, 13.5); slit(f, 0, 0.6, 9, 11); slit(f, 0, 0.6, 5.6, 7.6); put(PALE, f, 0.04, bow(0, 4.2, 0, 4, 2.3)); put(DARK, f, 0.08, rect(0, 1.15, 0.2, 2.6)); for (const i of [0, 4]) slit(side(i, F), 0, 0.6, 11.7, 13.3); }
turned(GREEN, T, [[4.25, 24.6], [3.5, 25.1], [2.95, 25.4], [3.2, 25.75], [3.32, 26.5], [3.15, 27.4], [2.6, 28.3], [1.9, 29], [1.45, 29.4], [1.5, 29.7]], LIGHT ? 8 : 16);
ring(DARK, [[0.8, 29.6], [0.8, 32]]); if (!LIGHT) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 2 * PI; turned(GREEN, [T[0] + 1.1 * cos(a), T[1] + 1.1 * sin(a)], [[0.27, 29.6], [0.27, 31.5]], 5); } ring(GREEN, [[1.2, 29.55], [1.2, 29.95]]); ring(GREEN, [[1.2, 31.4], [1.2, 32]]);
ring(GREEN, [[1.15, 31.9], [1.5, 32.15], [1.5, 32.3], [1.05, 32.5]]); turned(GREEN, T, [[1.05, 32.45], [1.35, 32.8], [1.38, 33.3], [1.1, 33.9], [0.6, 34.4], [0.34, 34.8], [0.42, 35.1], [0.24, 35.4], [0.1, 37.9]], LIGHT ? 6 : 12); if (!LIGHT) c.ball(T, 38.1, 0.3); c.cross(T, 38.3, 2.2);

if (process.argv[2] === "--at") console.log(c.where); else c.save(process.argv[2] ?? "st-martin.glb");
