// Saint John's Archcathedral in Warsaw: the nave with its stepped brick gable, the chancel, chapels and sacristy, the bell tower, and the two ways on foot along Dziekania Street, under the tower and under the link to the Castle.
// The plan follows OpenStreetMap, and the roofs, steps of the gable, buttresses and tower follow GUGiK's 0.5 m surface model and its aerial photo.
// Windows, brickwork, moldings, the frieze and all colors are drawn by eye from Commons photos. No photo shows the yard on the north side, so the walls and windows of the chapels there are guesses.
//   node site/scripts/art/st-john.mjs st-john.glb [--light]
// With --light it leaves out what nobody sees from far away. site/scripts/art/old-town-models.mjs makes the far version of the model from that, so the map opens faster.
import { church } from "./church.mjs";

const BRICK = "brick #a65c43", ROLL = "paint #a4583f", EDGE = "paint #6f3f31", COPING = "tile #b4583c", WHITE = "paint #e6e1d6", GLASS = "glass #39434c", LEAD = "metal #596064", STONE = "stone #a29d92", RELIEF = "stone #726e65", GRANITE = "stone #8b8a86";
const COPPER = "copper #86a893", SEAM = "copper #6f9583", GUTTER = "copper #58786b", TILE = "tile #b9573a", PLASTER = "paint #e9e4d8", TRIM = "paint #d6cfc0", SHADE = "paint #c9c2b3", SALMON = "paint #cf8f7c", TOWER = "paint #ddd5c5", TOWER_TRIM = "paint #c8bfad", TIN = "metal #7f8a88", DARK = "paint #2d2b2a", IRON = "metal #33353a", GOLD = "gold #c9a24a", DOOR = "copper #41514d";
const { sin, cos, PI, abs, min, max, sqrt, hypot } = Math, LIGHT = process.argv.includes("--light"), near = (f) => { if (!LIGHT) f(); };
// x runs right along the front, seen from Świętojańska Street, and d goes into the church. The church stands at `at`.
const c = church({ o: [156.721, 968.096], t: [0.62743, -0.77866], at: [178.8, 988.7] }), { box, turned, P, s } = c, M = 0.1;

// ---- Tools
/** A straight bar whose sides face outward. */
function limb(m, a, b, w) {
  const d = b.map((v, i) => v - a[i]), l = hypot(...d) || 1, e = d.map((v) => v / l), u = abs(e[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n = x(e, u), k = hypot(...n), side = n.map((v) => (v / k) * (w / 2)), up = x(side, e);
  const at = (p, i, j) => p.map((v, q) => v + side[q] * i + up[q] * j), r = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => [at(a, i, j), at(b, i, j)]);
  r.forEach(([p, q], i) => { const [p2, q2] = r[(i + 1) % 4]; s.quad(m, p, p2, q2, q); }); s.quad(m, r[0][1], r[1][1], r[2][1], r[3][1]); s.quad(m, r[3][0], r[2][0], r[1][0], r[0][0]);
}
/** A wall from a to b, left to right as seen from outside. Gives a point `x` along it, at height y and `out` in front of it. */
const face = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return Object.assign((x, y, out = 0) => P(a[0] + t[0] * x + t[1] * out, a[1] + t[1] * x - t[0] * out, y), { long: l }); };
const from = (f, x0) => Object.assign((x, y, out = 0) => f(x + x0, y, out), { long: f.long });
const rect4 = (m, f, x0, x1, y0, y1, out = 0) => s.quad(m, f(x0, y0, out), f(x1, y0, out), f(x1, y1, out), f(x0, y1, out));
/** A block that stands `out` in front of a wall. */
const slab = (m, f, x0, x1, y0, y1, out, back = 0) => { rect4(m, f, x0, x1, y0, y1, out); const q = (a, b, e, g) => s.quad(m, a, b, e, g); q(f(x0, y1, out), f(x1, y1, out), f(x1, y1, back), f(x0, y1, back)); q(f(x0, y0, back), f(x1, y0, back), f(x1, y0, out), f(x0, y0, out)); q(f(x0, y0, back), f(x0, y0, out), f(x0, y1, out), f(x0, y1, back)); q(f(x1, y0, out), f(x1, y0, back), f(x1, y1, back), f(x1, y1, out)); };
/** An opening: `kind` is a pointed, round, flat (segment) or square top. */
const hole = (x, w, y0, y1, kind = "point", n = LIGHT ? 2 : 5, rise = 0.78) => {
  const r = w / 2, h = kind === "point" ? w * rise : kind === "round" ? r : kind === "flat" ? w * 0.16 : 0, R = (r * r + h * h) / (2 * r), Q = h && (r * r + h * h) / (2 * h);
  const top = (q) => { const a = min(r, abs(q - x)); return kind === "point" ? y1 - h + sqrt(max(0, R * R - (a + R - r) ** 2)) : kind === "square" ? y1 : y1 - Q + sqrt(max(0, Q * Q - a * a)); };
  const xs = kind === "square" ? [x - r, x + r] : Array.from({ length: 2 * n + 1 }, (_, i) => x - r * cos((i / (2 * n)) * PI));
  return { x, w, y0, y1, kind, top, xs, loop: [[x - r, y0], [x + r, y0], ...[...xs].reverse().map((q) => [q, top(q)])] };
};
/** A wall with openings cut out of it. */
function wall(m, f, x0, x1, y0, y1, holes = []) {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => h.xs)])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b), top = typeof y1 === "function" ? y1 : () => y1;
  for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b] = [xs[i], xs[i + 1]], mid = (a + b) / 2; let low = [y0, y0]; if (b - a < 1e-6) continue;
    for (const h of holes.filter((h) => abs(mid - h.x) < h.w / 2).sort((p, q) => p.y0 - q.y0)) { if (h.y0 > low[0]) s.quad(m, f(a, low[0]), f(b, low[1]), f(b, h.y0), f(a, h.y0)); low = [h.top(a), h.top(b)]; }
    s.quad(m, f(a, low[0]), f(b, low[1]), f(b, top(b)), f(a, top(a)));
  }
}
const fill = (m, f, list, out) => { const p = list.map(([x, y]) => f(x, y, out)); for (let i = 1; i + 1 < p.length; i++) s.tri(m, p[0], p[i], p[i + 1]); };
/** The sides of an opening, from its edge in the wall to a smaller one deeper inside. */
const reveal = (m, f, a, b, from_, to) => a.loop.forEach((p, i) => { const j = (i + 1) % a.loop.length, q = a.loop[j], [u, v] = [b.loop[i], b.loop[j]]; s.quad(m, f(...p, from_), f(...q, from_), f(...v, to), f(...u, to)); });
const line = (m, f, a, b, w, out) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, k = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)]; s.quad(m, f(a[0] - k[0], a[1] - k[1], out), f(b[0] - k[0], b[1] - k[1], out), f(b[0] + k[0], b[1] + k[1], out), f(a[0] + k[0], a[1] + k[1], out)); };
/** Glass with its lead bars. */
function glass(f, h, out, { lights = 3, rows = 0.85, bar = LEAD, w = 0.09 } = {}) {
  fill(GLASS, f, h.loop, out); if (LIGHT) return;
  for (let i = 1; i < lights; i++) { const x = h.x - h.w / 2 + (h.w * i) / lights; line(bar, f, [x, h.y0], [x, h.top(x) - 0.02], w, out + 0.05); }
  for (let y = h.y0 + rows; y < h.top(h.x - h.w * 0.45); y += rows) line(LEAD, f, [h.x - h.w / 2, y], [h.x + h.w / 2, y], 0.05, out + 0.03);
}
const cuts = [];
/** A window in a splayed recess. It returns the opening to cut in the wall, and draws the rest. */
function gothic(f, x, wide, narrow, y0, y1, { shift = 0, side = WHITE, deep = 0.65, low = 0.35, drop = 0.9, ...o } = {}) {
  const a = hole(x, wide, y0, y1), b = hole(x + shift, narrow, y0 + low, y1 - drop);
  if (LIGHT) { fill(side, f, a.loop, 0.04); fill(GLASS, f, b.loop, 0.1); return a; }
  reveal(side, f, a, b, 0, -deep); glass(f, b, -deep, o); return a;
}
const cut = (list) => (LIGHT ? [] : list);
/** A solid with an outline seen from above, counterclockwise. `list` gives the openings of each side. */
function solid(m, poly, y0, y1, list = {}, cap = m) { poly.forEach((p, i) => wall(m, face(p, poly[(i + 1) % poly.length]), 0, hypot(poly[(i + 1) % poly.length][0] - p[0], poly[(i + 1) % poly.length][1] - p[1]), y0, y1, cut(list[i] ?? []))); if (cap) for (let i = 1; i + 1 < poly.length; i++) s.tri(cap, P(...poly[0], y1), P(...poly[i], y1), P(...poly[i + 1], y1)); }
/** A molding along a wall's plan, from left to right as seen from outside. The profile lists [how far out, height] from the bottom up. */
function run(m, path, profile, closed = false) {
  if (LIGHT && profile.length > 3) profile = [profile[0], profile[profile.length - 2], profile.at(-1)];
  const n = path.length, way = path.map(([x, d], i) => { const q = path[(i + 1) % n], l = hypot(q[0] - x, q[1] - d) || 1; return [(q[1] - d) / l, -(q[0] - x) / l]; });
  const out = path.map((_, i) => { const a = way[closed ? (i + n - 1) % n : max(0, i - 1)], b = way[closed ? i : min(n - 2, i)], k = max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
  const at = (i, [o, y]) => P(path[i][0] + out[i][0] * o, path[i][1] + out[i][1] * o, y);
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i < (closed ? n : n - 1); i++) { const k = (i + 1) % n; s.quad(m, at(i, profile[j]), at(k, profile[j]), at(k, profile[j + 1]), at(i, profile[j + 1])); }
}
const cornice = (y, h, o) => [[0, y], [o * 0.35, y + h * 0.25], [o * 0.4, y + h * 0.5], [o, y + h * 0.75], [o, y + h], [-0.3, y + h + 0.04]];
/** A slope between a lower edge a-b and an upper edge d-e, with standing seams about every `step` meters. */
function slope(m, a, b, e, d, step = 0.62, seam = SEAM) {
  s.quad(m, a, b, e, d); if (LIGHT || !step) return;
  const u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - a[i]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...N), up = N.map((q) => (q / l) * 0.05), n = max(2, Math.round(hypot(...u) / step));
  const at = (p, q, t) => p.map((r, i) => r + (q[i] - r) * t + up[i]);
  for (let i = 1; i < n; i++) { const w = 0.035 / hypot(...u), t = i / n; s.quad(seam, at(a, b, t - w), at(a, b, t + w), at(d, e, t + w), at(d, e, t - w)); }
}
const fan = (m, poly, tip, y, step = 0) => poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], top = P(tip[0], tip[1], tip[2]); if (step && !LIGHT) slope(m, P(...p, y), P(...q, y), top, top, step); else s.tri(m, P(...p, y), P(...q, y), top); });
/** A buttress. Stages are [how far out, height of its front], from the outermost in. */
function buttress(f, x, w, stages, { m = BRICK, cap = COPING, rise = 0.75 } = {}) {
  const [a, b] = [x - w / 2, x + w / 2], n = stages.length, top = (i) => stages[i][1] + (stages[i][0] - (stages[i + 1]?.[0] ?? 0)) * rise; if (LIGHT) stages = [[stages[0][0] * 0.8, stages[n - 1][1]]];
  stages.forEach(([o, y], i) => {
    const o2 = stages[i + 1]?.[0] ?? 0, h = y + (o - o2) * rise, low = i ? stages[i - 1][1] + (stages[i - 1][0] - o) * rise : -1.5;
    rect4(m, f, a, b, low, y, o); s.quad(m, f(b, -1.5, o), f(b, -1.5, o2), f(b, h, o2), f(b, y, o)); s.quad(m, f(a, -1.5, o2), f(a, -1.5, o), f(a, y, o), f(a, h, o2));
    const e = LIGHT ? 0 : 0.07, t = LIGHT ? 0.02 : 0.1; s.quad(cap, f(a - e, y + t - e, o + e), f(b + e, y + t - e, o + e), f(b + e, h + t, o2), f(a - e, h + t, o2)); near(() => { rect4(cap, f, a - e, b + e, y - e, y + t - e, o + e); s.quad(cap, f(b + e, y - e, o + e), f(b + e, h, o2), f(b + e, h + t, o2), f(b + e, y + t - e, o + e)); s.quad(cap, f(a - e, h, o2), f(a - e, y - e, o + e), f(a - e, y + t - e, o + e), f(a - e, h + t, o2)); });
  });
  near(() => slab(GRANITE, f, a - 0.05, b + 0.05, -1.5, 0.45, stages[0][0] + 0.05));
}
const post = (m, at, list, n = 8, off = 0.5) => turned(m, at, list, LIGHT ? min(n, 6) : n, off);
/** An iron cross that faces the front, with small rings of gold at its ends. */
function cross(at, y, h, w = 0.1) { const arm = h * 0.27, z = y + h * 0.66; limb(IRON, P(...at, y), P(...at, y + h), w); limb(IRON, P(at[0] - arm, at[1], z), P(at[0] + arm, at[1], z), w); near(() => { for (const [x, q] of [[-arm, z], [arm, z], [0, y + h]]) c.ball([at[0] + x, at[1]], q, w * 0.95); }); }
const ball = (at, y, r) => post(GOLD, at, [[0.01, y - r], [r * 0.75, y - r * 0.66], [r, y], [r * 0.75, y + r * 0.66], [0.01, y + r]], 10);

// ---- Nave
const HALF = 13.25, RIDGE = 41.3, EAVE = 18, L0 = 0.5, L1 = 39.4, FRONT = -2.15, XL = M - 12.65, XR = M + 13.5;
for (const k of [1, -1]) { const e = M + k * (HALF + 0.45), yE = EAVE - 0.45 * 1.758, q = [P(e, k > 0 ? L0 : L1, yE), P(e, k > 0 ? L1 : L0, yE), P(M, k > 0 ? L1 : L0, RIDGE), P(M, k > 0 ? L0 : L1, RIDGE)]; slope(COPPER, ...q, 0.75); }
const south = face([M + HALF, 0], [M + HALF, L1]), north = face([M - HALF, L1], [M - HALF, 0]), S = [9.1, 16.3, 23.9, 31.4], nx = (d) => L1 - d;
{
  const holes = [...[12.7, 20.1, 27.65].map((d) => gothic(south, d, 3, 1.95, 5, 15.2)), gothic(south, 34.6, 2.7, 1.8, 9.3, 15.2), gothic(south, 7, 1.9, 1.2, 5, 15.2)];
  wall(BRICK, south, 0, L1, -1.5, EAVE, cut(holes)); for (const h of holes) slab(COPING, south, h.x - h.w / 2 - 0.12, h.x + h.w / 2 + 0.12, h.y0 - 0.22, h.y0, 0.12);
  for (const d of S) buttress(south, d, 1.15, [[2.1, 3.4], [1.65, 7.2], [1.1, 15.3]]);
  const up = [19.3, 26.65].map((d) => gothic(north, nx(d), 2.5, 1.7, 9.4, 15.6)); wall(BRICK, north, 0, L1, -1.5, EAVE, cut(up)); for (const d of [7.9, 15.6, 23, 30.3, 37.8]) buttress(north, nx(d), 1.15, [[1, 16.4]]);
  for (const path of [[[M + HALF, 0], [M + HALF, L1]], [[M - HALF, L1], [M - HALF, 0]]]) { run(STONE, path, [[0, 16.5], [0.07, 16.55], [0.07, 17.2]]); run(ROLL, path, [[0.07, 17.2], [0.16, 17.3], [0.16, 17.5], [0.3, 17.6], [0.3, 17.8]]); near(() => run(GUTTER, path, [[0.42, 17.02], [0.62, 17.08], [0.62, 17.26], [0.42, 17.28]])); near(() => run(GRANITE, path, [[0.08, -1.5], [0.08, 0.42], [0, 0.46]])); }
  near(() => { for (const f of [south, north]) for (let x = 0.5; x < L1 - 0.3; x += 0.62) line(RELIEF, f, [x, 16.68], [x + 0.36, 17.06], 0.11, 0.09); });
}
near(() => { for (let d = 1.2; d < L1; d += 1.3) limb(SEAM, P(M, d, RIDGE), P(M, d, RIDGE + 0.55), 0.07); limb(SEAM, P(M, L0, RIDGE + 0.32), P(M, L1, RIDGE + 0.32), 0.05); });
// Small vents stand on the roof in three rows, each row shifted from the last.
for (const k of [1, -1]) for (const [r, first] of [[3.6, 6.4], [6.9, 3.8], [10.2, 5.2]]) for (let i = 0; i < 6; i++) { const d = first + i * 5.75, y = RIDGE - r * 1.758, w = 0.24; if (d > L1 - 1 || (LIGHT && i % 2)) continue; const p = (e, q, h) => P(M + k * e, d + q, h), t = [p(r + 0.35, -w, y - 0.6), p(r + 0.35, w, y - 0.6), p(r + 0.35, 0, y + 0.35)], b = p(r - 0.55, 0, y + 0.99); const tri = (m, x, z, q) => (k > 0 ? s.tri(m, x, z, q) : s.tri(m, x, q, z)); tri(IRON, ...t); tri(COPPER, t[1], b, t[2]); tri(COPPER, b, t[0], t[2]); }

// ---- Front wall
const front = from(face([0, FRONT], [1, FRONT]), 0);
{
  const a = gothic(front, M - 8.75, 3.05, 1.95, 4.75, 15.2, { shift: 0.4 }), b = gothic(front, M + 8.75, 3.05, 1.95, 4.75, 15.2, { shift: -0.4 }), rings = [0, 1, 2].map((i) => hole(M, 2.95 - i * 0.3, 7.2, 15.9 - i * 0.38)), door = [0, 1, 2, 3, 4, 5].map((i) => hole(M, 5.1 - i * 0.44, -1.5, 6.5 - i * 0.28, "point", LIGHT ? 2 : 6, 0.62));
  wall(BRICK, front, XL, XR, -1.5, 18.1, cut([a, b, rings[0], door[0]]));
  if (LIGHT) { fill(EDGE, front, rings[0].loop, 0.04); fill(GLASS, front, rings[2].loop, 0.1); fill(ROLL, front, door[0].loop, 0.04); fill(DOOR, front, door[5].loop, 0.1); }
  else {
    // Every order steps back, with a rounded brick edge.
    const orders = (list, step) => { for (let i = 0; i + 1 < list.length; i++) { reveal(i % 2 ? BRICK : ROLL, front, list[i], list[i], -i * step, -(i + 0.8) * step); reveal(i % 2 ? ROLL : EDGE, front, list[i], list[i + 1], -(i + 0.8) * step, -(i + 1) * step); } };
    orders(rings, 0.28); const g = rings[2]; glass(front, g, -0.58); orders(door, 0.24);
    const D = door[5], z = -1.22, lintel = 3.35; fill(DOOR, front, D.loop, z); for (const x of [-0.72, 0.72]) { slab(DARK, front, M + x - 0.42, M + x + 0.42, 0, 2.3, z + 0.03, z); near(() => rect4("copper #56695f", front, M + x - 0.62, M + x + 0.62, 2.45, 3.2, z + 0.03)); }
    slab("copper #56695f", front, M - 1.42, M + 1.42, lintel, lintel + 0.16, z + 0.1, z); slab("copper #56695f", front, M - 0.06, M + 0.06, 0, lintel, z + 0.08, z); slab("copper #6b8074", front, M - 0.09, M + 0.09, 3.6, 4.95, z + 0.12, z); slab("copper #6b8074", front, M - 0.42, M + 0.42, 4.42, 4.6, z + 0.12, z);
    for (const x of [-0.78, 0.78]) fill("copper #6b8074", front, [[M + x - 0.3, 3.75], [M + x, 3.6], [M + x + 0.3, 3.75], [M + x + 0.32, 4.3], [M + x - 0.32, 4.3]], z + 0.06);
    slab(EDGE, front, M - 1.75, M + 1.75, 6.78, 7.12, 0.2); for (const x of [M - 8.75, M + 8.75]) { const f = front; s.quad(COPING, f(x - 1.72, 4.45, 0.3), f(x + 1.72, 4.45, 0.3), f(x + 1.72, 4.8, 0), f(x - 1.72, 4.8, 0)); slab(COPING, f, x - 1.72, x + 1.72, 4.35, 4.45, 0.3); }
    slab(IRON, front, M - 9.9, M - 8.3, 2, 2.6, 0.05); turned(IRON, [M + 8.9, FRONT - 0.05], [[0.38, 2.4], [0.45, 2.8], [0.38, 3.2]], 10); rect4(GRANITE, front, XL, M - 6.5, -1.5, 0.45, 0.06); rect4(GRANITE, front, M + 6.5, XR, -1.5, 0.45, 0.06);
  }
  for (const k of [-1, 1]) {
    const x = M + k * 5.25; buttress(front, x, 2.3, [[1.95, 4], [1.45, 8.7], [0.95, 15.5]]);
    near(() => { const n = hole(x, 1.45, 4.95, 8.35); fill(WHITE, front, n.loop, 1.48); const side = face([M + k * (5.25 - 1.15), FRONT - (k > 0 ? 0 : 1.45)], [M + k * (5.25 - 1.15), FRONT - (k > 0 ? 1.45 : 0)]); for (const [y0, y1] of [[0.9, 3.7], [5, 8.2]]) fill(WHITE, side, hole(0.72, 0.5, y0, y1).loop, 0.03); });
  }
  // The corner buttresses stand at an angle.
  { const f = face([XL - 0.95, FRONT + 1.1], [XL + 0.6, FRONT - 0.45]); buttress(f, f.long / 2, 1.8, [[1.9, 4], [1.5, 14.6]]); const g = face([XR - 0.5, FRONT - 0.2], [XR + 0.5, FRONT + 0.8]); buttress(g, g.long / 2, 0.9, [[0.9, 4], [0.6, 14.8]]); }
  // A frieze of stone squares, each with its own small sign, and a brick cornice in steps.
  const path = [[XL, 0.4], [XL, FRONT], [XR, FRONT], [XR, 0.4]]; run(STONE, path, [[0, 18.1], [0.1, 18.14], [0.1, 19.36]]); run(ROLL, path, [[0.1, 19.36], [0.2, 19.42], [0.2, 19.62], [0.36, 19.68], [0.36, 19.88], [0.52, 19.94], [0.52, 20.16]]); run(EDGE, path, [[0.52, 20.16], [0.55, 20.2], [0.55, 20.26], [-1.6, 20.5]]);
  near(() => { const n = 25, w = (XR - XL) / n; for (let i = 0; i < n; i++) { const x = XL + (i + 0.5) * w, r = w / 2 - 0.12, y = 18.76; rect4(RELIEF, front, x - r, x + r, y - 0.42, y + 0.42, 0.115); const o = 0.14, q = i % 5; if (q === 0) fill(STONE, front, [[x - 0.26, y], [x, y - 0.3], [x + 0.26, y], [x, y + 0.3]], o); else if (q === 1) { line(STONE, front, [x, y - 0.32], [x, y + 0.32], 0.11, o); line(STONE, front, [x - 0.24, y + 0.1], [x + 0.24, y + 0.1], 0.11, o); } else if (q === 2) fill(STONE, front, Array.from({ length: 8 }, (_, j) => [x + 0.25 * cos((j / 4) * PI), y + 0.25 * sin((j / 4) * PI)]), o); else if (q === 3) { line(STONE, front, [x - 0.24, y - 0.26], [x + 0.24, y + 0.26], 0.11, o); line(STONE, front, [x - 0.24, y + 0.26], [x + 0.24, y - 0.26], 0.11, o + 0.005); } else fill(STONE, front, [[x - 0.24, y + 0.28], [x - 0.2, y - 0.1], [x, y - 0.32], [x + 0.2, y - 0.1], [x + 0.24, y + 0.28]], o); } });
}

// ---- The stepped gable: twelve brick fins, and eleven white bays between them.
const PITCH = 2.16, tiers = [24.4, 28.3, 32.3, 36.2, 40.1], finTop = [45.7, 42.1, 38.2, 34.2, 30.2, 26.3], bayTop = [43.6, 40.6, 36.7, 32.7, 28.8, 24.9], G = -0.4, gable = face([0, G], [1, G]), back = face([1, 0.75], [0, 0.75]);
for (let i = 0; i < 11; i++) {
  const x = M + (i - 5) * PITCH, t = bayTop[abs(i - 5)], w = PITCH / 2, f = from(gable, x), b = from(back, 1 - x), h = hole(0, 1.12, 20.75, t - 0.75);
  wall(BRICK, f, -w, w, 20.2, t, cut([h])); rect4(BRICK, b, -w, w, 17, t); s.quad(EDGE, f(-w, t, 0.12), f(w, t, 0.12), f(w, t + 0.25, -1.2), f(-w, t + 0.25, -1.2)); rect4(EDGE, f, -w, w, t - 0.12, t, 0.12);
  fill(WHITE, f, h.loop, LIGHT ? 0.04 : -0.22); near(() => { reveal(BRICK, f, h, h, 0, -0.22); });
  for (const y of tiers) if (y < t - 1.6) slab(ROLL, f, -w + 0.25, w - 0.25, y, y + (LIGHT ? 0.3 : 0.2), LIGHT ? 0.06 : 0.1, -0.22);
  if (i > 3 && i < 7) { const y = i === 5 ? 29.6 : 25.6; slab(RELIEF, f, -0.46, 0.46, y, y + 1.9, LIGHT ? 0.07 : -0.1, -0.22); near(() => fill(STONE, f, [[-0.34, y + 0.95], [-0.24, y + 0.4], [0, y + 0.15], [0.24, y + 0.4], [0.34, y + 0.95], [0.3, y + 1.5], [-0.3, y + 1.5]], -0.06)); }
}
for (let i = 0; i < 12; i++) {
  const x = M + (i - 5.5) * PITCH, t = finTop[Math.floor(abs(i - 5.5))], half = LIGHT ? [[0.4, 0.8], [0.33, -1.6]] : [[0.4, 0.8], [0.4, -1.02], [0.3, -1.08], [0.3, -1.28], [0.18, -1.36], [0.14, -1.6]], plan = [...half.map(([a, d]) => [-a, d]), ...[...half].reverse()], y = (d) => t - 0.75 - (d + 1.6) * 0.32;
  s.skin(BRICK, [plan.map(([a, d]) => P(x + a, d, 20.1)), plan.map(([a, d]) => P(x + a, d, y(d)))]);
  // A dark coping runs back from a pointed stone cap.
  s.quad(EDGE, P(x - 0.45, -0.9, y(-0.9) + 0.12), P(x + 0.45, -0.9, y(-0.9) + 0.12), P(x + 0.45, 0.85, y(0.85) + 0.12), P(x - 0.45, 0.85, y(0.85) + 0.12)); near(() => { for (const k of [-1, 1]) { const q = [P(x + k * 0.45, -0.9, y(-0.9) - 0.05), P(x + k * 0.45, 0.85, y(0.85) - 0.05), P(x + k * 0.45, 0.85, y(0.85) + 0.12), P(x + k * 0.45, -0.9, y(-0.9) + 0.12)]; s.quad(EDGE, ...(k > 0 ? q : q.reverse())); } });
  const cap = (r, z, q) => [[-r, -1.24 - r * 1.1], [r, -1.24 - r * 1.1], [r, -1.24 + r * 1.1], [-r, -1.24 + r * 1.1]].map(([a, d]) => P(x + a, d, z + q)); s.skin(BRICK, [cap(0.36, t - 1.4, 0), cap(0.36, t - 0.55, 0)]); s.skin(STONE, [cap(0.44, t - 0.55, 0), cap(0.42, t - 0.4, 0), cap(0.05, t, 0.1)]);
  near(() => { for (const z of tiers) if (z < t - 2) s.skin(EDGE, [z - 0.02, z + 0.12].map((h) => [...half.slice(1).map(([a, d]) => [-a - 0.05, d - 0.05]), ...[...half.slice(1)].reverse().map(([a, d]) => [a + 0.05, d - 0.05])].map(([a, d]) => P(x + a, d, h))), { cap: true }); });
}
{ // The eagle and the cross on top
  const at = [M, -0.35]; post(TIN, at, [[0.4, 43.8], [0.3, 44.1], [0.34, 44.9]], 8); near(() => { for (const k of [-1, 1]) { const q = [[0, 43.95], [k * 0.75, 43.9], [k * 0.62, 44.7], [k * 0.2, 45.3]].map(([a, y]) => [M + a, y]); const f = face([0, at[1] - 0.12], [1, at[1] - 0.12]), g = face([1, at[1] + 0.02], [0, at[1] + 0.02]); fill(TIN, f, k > 0 ? q : [...q].reverse(), 0); fill(TIN, g, (k > 0 ? [...q].reverse() : q).map(([a, y]) => [1 - a, y]), 0); } });
  ball(at, 45.35, 0.46); cross(at, 45.7, 2.9, 0.13); near(() => { const z = 45.7 + 2.9 * 0.66; for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) limb(GOLD, P(at[0], at[1], z), P(at[0] + a, at[1], z + b), 0.06); });
}

// ---- Back gable, over the chancel
{
  const W = 13.3, A = L1 - 0.6, B = L1 + 0.6, y = (x) => 18.4 + (W - abs(x - M)) * 1.79, f = face([M + W, B], [M - W, B]), holes = [];
  for (const [o, y0, y1] of [[1.35, 25.3, 37.8], [4.2, 18.6, 32.9], [7, 14.8, 28], [9.75, 14, 23.6]]) for (const k of [1, -1]) holes.push(hole(W + k * o, 1.3, y0, y1));
  const top = (q) => y(M + W - q); wall(BRICK, f, 0, W, -1.5, top, cut(holes.filter((h) => h.x < W))); wall(BRICK, f, W, 2 * W, -1.5, top, cut(holes.filter((h) => h.x > W)));
  for (const h of holes) { fill(WHITE, f, h.loop, LIGHT ? 0.04 : -0.2); near(() => reveal(BRICK, f, h, h, 0, -0.2)); }
  for (const k of [-1, 1]) { const lo = 18.4, hi = 18.4 + W * 1.79, q = [P(M + k * (W + 0.12), A, lo), P(M + k * (W + 0.12), B + 0.12, lo), P(M, B + 0.12, hi + 0.2), P(M, A, hi + 0.2)]; s.quad(EDGE, ...(k > 0 ? q : q.reverse())); const e = [P(M + k * (W + 0.12), B + 0.12, lo - 0.3), P(M, B + 0.12, hi - 0.15), P(M, B + 0.12, hi + 0.2), P(M + k * (W + 0.12), B + 0.12, lo)]; s.quad(EDGE, ...(k > 0 ? [...e].reverse() : e)); const i = [P(M + k * W, A, 17), P(M, A, 41), P(M, A, hi + 0.2), P(M + k * W, A, lo)]; s.quad(BRICK, ...(k > 0 ? i : i.reverse())); }
  box(BRICK, M - 0.6, M + 0.6, A, B + 0.1, 41, 43.1); c.gable(EDGE, BRICK, M - 0.6, M + 0.6, A, B + 0.1, 43.1, 43.6, 0.08); cross([M, (A + B) / 2], 43.5, 1.7, 0.09); near(() => fill(DARK, f, Array.from({ length: 10 }, (_, i) => [W + 0.24 * cos((i / 5) * PI), 42.3 + 0.24 * sin((i / 5) * PI)]), 0.13));
}

// ---- Chancel with five sides
const AX = -0.45, H = 6.25, N = 54.15, k8 = H * Math.tan(PI / 8), apse = [[AX + H, 40], [AX + H, N + k8], [AX + k8, N + H], [AX - k8, N + H], [AX - H, N + k8], [AX - H, 40]];
{
  const list = {}; const tall = { lights: 4, rows: 0.95, deep: 0.5, bar: "stone #c9c4b8", w: 0.1 };
  apse.slice(0, 5).forEach((p, i) => {
    const q = apse[i + 1], f = face(p, q), at = i === 0 ? [f.long - 3.6] : i === 4 ? [3.6] : [f.long / 2];
    list[i] = at.map((x) => gothic(f, x, 2.9, 2.15, i === 0 ? 8.6 : i === 4 ? 9.5 : 3.7, 12.7, { ...tall, drop: 0.5 }));
    // The bars of each window meet in small pointed arches.
    near(() => { for (const x of at) { const y0 = 10.4; for (let j = 0; j < 4; j++) { const h = hole(x - 0.806 + j * 0.5375, 0.5, y0 - 0.6, y0 + 0.15 + (j === 1 || j === 2 ? 0.55 : 0), "point", 3), l = h.xs.map((e) => [e, h.top(e)]); for (let a = 0; a + 1 < l.length; a++) line("stone #c9c4b8", f, l[a], l[a + 1], 0.08, -0.43); } } });
    const y = 13.05; near(() => { for (let x = 0.35; x < f.long - 0.2; x += 0.62) line(RELIEF, f, [x, y + 0.2], [x + 0.36, y + 0.6], 0.1, 0.1); });
  });
  solid(BRICK, apse, -1.5, 14.4, list, null); const path = apse; run(STONE, path, [[0, 13], [0.07, 13.03], [0.07, 13.85]]); run(ROLL, path, [[0.07, 13.85], [0.18, 13.92], [0.18, 14.12], [0.34, 14.2], [0.34, 14.44]]); near(() => { run(GUTTER, path, [[0.42, 14.34], [0.64, 14.4], [0.64, 14.58], [0.4, 14.6]]); run(GRANITE, path, [[0.08, -1.5], [0.08, 0.4], [0, 0.45]]); });
  for (let i = 1; i < 5; i++) { const [a, b, e] = [apse[i - 1], apse[i], apse[i + 1]], u = (p, q) => { const l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; }, n1 = u(a, b), n2 = u(b, e), l = hypot(n1[0] + n2[0], n1[1] + n2[1]), n = [(n1[0] + n2[0]) / l, (n1[1] + n2[1]) / l], f = face([b[0] + n[1] - n[0] * 0.2, b[1] - n[0] - n[1] * 0.2], [b[0] - n[1] - n[0] * 0.2, b[1] + n[0] - n[1] * 0.2]); buttress(f, 1, 1, [[1.75, 3.1], [1.5, 7.4], [1.2, 12]]); }
  // Copper roof, hipped over the end
  const r = H + 0.5, k = r * Math.tan(PI / 8), Y = 14.5, T = 26, tip = P(AX, N - 0.4, T), rim = [[AX + r, N + k], [AX + k, N + r], [AX - k, N + r], [AX - r, N + k]]; slope(COPPER, P(AX + r, 39.9, Y), P(...rim[0], Y), tip, P(AX, 39.9, T)); slope(COPPER, P(...rim[3], Y), P(AX - r, 39.9, Y), P(AX, 39.9, T), tip);
  for (let i = 0; i < 3; i++) slope(COPPER, P(...rim[i], Y), P(...rim[i + 1], Y), tip, tip, 0.7); near(() => { for (const p of rim) limb(SEAM, P(...p, Y + 0.05), tip, 0.13); limb(SEAM, P(AX, 40, T + 0.05), tip, 0.13); });
  // The turret: a base with eight sides, a small open lantern, and a bent spire
  const t = [AX, 52.7], turret = (m, l) => turned(m, t, l, 8, 0.5); turret(COPPER, [[1.3, 23.4], [1.22, 26.7]]); turret(GUTTER, [[1.3, 26.7], [1.42, 26.85], [1.42, 27.05], [1.1, 27.15]]); turret(COPPER, [[1.12, 27.1], [1.12, 27.6]]);
  if (LIGHT) turret("copper #4f6a5f", [[1.05, 27.6], [1.05, 29.2]]); else { turret(DARK, [[0.35, 27.6], [0.35, 29.1]]); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 2 * PI; post(COPPER, [t[0] + 1.05 * cos(a), t[1] + 1.05 * sin(a)], [[0.17, 27.6], [0.13, 27.7], [0.13, 28.75], [0.2, 28.9]], 6); } turret(COPPER, [[1.05, 28.85], [1.18, 28.95], [1.18, 29.2]]); }
  turret(GUTTER, [[1.2, 29.2], [1.62, 29.4], [1.62, 29.55]]); turret(COPPER, [[1.62, 29.55], [0.95, 30.3], [0.6, 31.2], [0.3, 32.2], [0.12, 32.8]]); ball(t, 33.05, 0.27); cross(t, 33.25, 1.9, 0.08);
  // A statue of Mary on a stone pedestal by the end wall
  const o = [AX + 0.4, N + H + 0.85]; box(STONE, o[0] - 0.85, o[0] + 0.85, o[1] - 0.75, o[1] + 0.7, -1, 3); box(STONE, o[0] - 1, o[0] + 1, o[1] - 0.8, o[1] + 0.85, 3, 3.25); near(() => { post("stone #aca596", o, [[0.4, 3.25], [0.36, 3.7], [0.27, 4.3], [0.31, 4.6], [0.12, 4.9]], 8); post("stone #aca596", o, [[0.1, 4.85], [0.16, 5], [0.14, 5.15], [0.03, 5.25]], 8); });
}

// ---- Sacristy: a white house of two floors with cut corners
{
  const J = [[-6.8, 42.8], [-6.8, 60], [-19.2, 60], [-22.3, 57.4], [-22.3, 46.1], [-19.4, 42.8]], E = 12.35, list = {};
  J.forEach((p, i) => {
    const q = J[(i + 1) % 6], f = face(p, q), l = f.long, big = l > 8; if (i === 0 || i === 5) return;
    const spots = big ? [0.165, 0.5, 0.835].map((k) => k * l) : [l / 2]; list[i] = [];
    spots.forEach((x, j) => {
      const blind = j === 1 || !big, lo = hole(x, 1.75, 1.25, 4.85, "flat", 3), hi = hole(x, 1.6, 8.1, 10.75, "flat", 3);
      for (const h of [lo, hi]) { if (LIGHT) { fill(blind ? TRIM : GLASS, f, h.loop, 0.05); continue; } list[i].push(h); reveal(TRIM, f, h, h, 0, -0.2); if (blind) fill(PLASTER, f, h.loop, -0.12); else glass(f, h, -0.2, { rows: 0.8, bar: "paint #4a3f37" }); const o = hole(x, h.w + 0.45, h.y0, h.y1 + 0.25, "flat", 3); for (let a = 1; a < o.loop.length; a++) { const b = (a + 1) % o.loop.length; if (b) s.quad(TRIM, f(...h.loop[a], 0.05), f(...o.loop[a], 0.05), f(...o.loop[b], 0.05), f(...h.loop[b], 0.05)); } line(TRIM, f, [x - 0.8, h.y0 - 0.1], [x - h.w / 2 - 0.22, h.y0 - 0.1], 0.01, 0.05); slab(TRIM, f, x - h.w / 2 - 0.3, x + h.w / 2 + 0.3, h.y0 - 0.2, h.y0, 0.14); }
      near(() => { const r = big ? l / 6 - 0.35 : l / 2 - 0.4; for (const [a, b] of [[x - r, x - r + 0.35], [x + r - 0.35, x + r]]) line(TRIM, f, [(a + b) / 2, 6.75], [(a + b) / 2, 11.3], b - a, 0.03); });
    });
    near(() => { for (let y = 1.1; y < 5.7; y += 0.46) for (let a = 0, g = [0, ...spots.flatMap((x) => [x - 1.12, x + 1.12]), l]; a < g.length; a += 2) line(SHADE, f, [g[a], y], [g[a + 1], y], 0.05, 0.02); });
  });
  solid(PLASTER, J, -1.5, E, list, null); const path = J.slice(1).concat([J[0]]); run(TRIM, path, [[0.1, -1.5], [0.1, 0.85], [0, 0.95]]); run(TRIM, path, [[0, 5.85], [0.1, 5.95], [0.18, 6.15], [0.18, 6.3], [0, 6.36]]); run(PLASTER, path, cornice(11.45, 0.85, 0.42)); run(GUTTER, path, [[0.42, 12.26], [0.6, 12.3], [0.6, 12.46], [0.3, 12.5]]);
  const hub = [[-12, 50.6], [-12, 53.4], [-15, 53.4], [-15, 50.6]], rim = [[-6.4, 42.4], [-6.4, 60.5], [-19.4, 60.5], [-22.8, 57.6], [-22.8, 45.9], [-19.6, 42.4]], Y = 12.4, Z = 18.6, TOP = "copper #93a99d", g = (p, y) => P(...p, y);
  slope(TOP, g(rim[0], Y), g(rim[1], Y), g(hub[1], Z), g(hub[0], Z)); slope(TOP, g(rim[1], Y), g(rim[2], Y), g(hub[2], Z), g(hub[1], Z)); slope(TOP, g(rim[2], Y), g(rim[3], Y), g(hub[2], Z), g(hub[2], Z)); slope(TOP, g(rim[3], Y), g(rim[4], Y), g(hub[3], Z), g(hub[2], Z)); slope(TOP, g(rim[4], Y), g(rim[5], Y), g(hub[3], Z), g(hub[3], Z)); slope(TOP, g(rim[5], Y), g(rim[0], Y), g(hub[0], Z), g(hub[3], Z));
  box(PLASTER, -14.9, -12.1, 50.7, 53.3, 18.3, 20.3); box(TRIM, -15.1, -11.9, 50.5, 53.5, 20.3, 20.55);
  // Dormers toward Kanonia Street: a curved one, and one with a window
  near(() => { const f = face([-10.2, 57.6], [-14.2, 57.6]), a = hole(2, 2.6, 14.35, 15.1, "flat", 4), b = P(-12.2, 55.4, 16.6); fill(TIN, f, hole(2, 3.2, 14.3, 15.35, "flat", 4).loop, 0); fill(DARK, f, a.loop, 0.05); const o = hole(2, 3.2, 14.3, 15.35, "flat", 4).loop.slice(2); for (let i = 0; i + 1 < o.length; i++) s.tri(TOP, f(...o[i], 0), b, f(...o[i + 1], 0)); box(TIN, -20.4, -18.2, 50.8, 52.6, 13.4, 15.6); box(GUTTER, -20.7, -17.4, 50.6, 52.8, 15.6, 15.8); rect4(GLASS, face([-20.4, 52.4], [-20.4, 51]), 0.1, 1.3, 14.3, 15.4, 0.04); });
  box(PLASTER, -13.4, -6.6, 39.9, 42.9, -1.5, 12.4); s.quad(TIN, P(-6.6, 39.9, 12.7), P(-6.6, 42.9, 12.7), P(-13.4, 42.9, 12.45), P(-13.4, 39.9, 12.45));
}

// ---- Chapel with a curved copper roof, south of the chancel, and the white wings along Dziekania Street
{
  const f = face([13.4, 40], [13.4, 51.6]), arches = [44.6, 47.3, 50].map((d) => hole(d - 40, 1.5, 9.7, 11.7, "flat", 3)), e = face([13.4, 51.6], [5.8, 51.6]), eh = hole(3.8, 2, 9.4, 11.6, "flat", 3);
  solid(SALMON, [[5.8, 40], [13.4, 40], [13.4, 51.6], [5.8, 51.6]], -1.5, 13.1, { 1: arches, 2: [eh] }, TIN); for (const [g, list] of [[f, arches], [e, [eh]]]) for (const h of list) { if (LIGHT) { fill(GLASS, g, h.loop, 0.05); continue; } reveal(TRIM, g, h, h, 0, -0.25); glass(g, h, -0.25, { rows: 0.6 }); const o = hole(h.x, h.w + 0.5, h.y0 - 0.25, h.y1 + 0.25, "flat", 3); h.loop.forEach((p, i) => { const j = (i + 1) % h.loop.length; s.quad(TRIM, g(...o.loop[i], 0.05), g(...o.loop[j], 0.05), g(...h.loop[j], 0.05), g(...p, 0.05)); }); }
  run(TRIM, [[13.4, 40], [13.4, 51.6], [5.8, 51.6]], cornice(12.5, 0.7, 0.3));
  const D = [9.4, 47.5], ring = (r, y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P(D[0] + a * r * (a > 0 ? 1.03 : 0.95), D[1] + b * r, y)), prof = LIGHT ? [[4, 13.2], [2.9, 15], [1.3, 16.6], [0.3, 17.3]] : [[4.05, 13.2], [3.75, 13.6], [3.35, 14.3], [2.8, 15.05], [2.1, 15.8], [1.35, 16.4], [0.7, 16.8], [0.3, 17.3]]; s.skin(COPPER, prof.map(([r, y]) => ring(r, y))); near(() => { for (let k = 0; k < 4; k++) for (let i = 0; i + 1 < prof.length; i++) limb(SEAM, ring(prof[i][0], prof[i][1] + 0.03)[k], ring(prof[i + 1][0], prof[i + 1][1] + 0.03)[k], 0.1); }); ball(D, 17.45, 0.25); cross(D, 17.65, 1.6, 0.07);
}
const plain = (f, x, w, y0, y1) => { if (LIGHT) return rect4(GLASS, f, x - w / 2, x + w / 2, y0, y1, 0.05); slab(TRIM, f, x - w / 2 - 0.16, x + w / 2 + 0.16, y0 - 0.16, y1 + 0.16, 0.07); rect4(GLASS, f, x - w / 2, x + w / 2, y0, y1, 0.09); line("paint #ece8de", f, [x, y0], [x, y1], 0.07, 0.12); line("paint #ece8de", f, [x - w / 2, (y0 + y1) / 2 + 0.2], [x + w / 2, (y0 + y1) / 2 + 0.2], 0.07, 0.12); };
{
  const wing = face([16.7, 36.6], [16.7, 51.7]); solid(PLASTER, [[13.3, 36.6], [16.7, 36.6], [16.7, 51.8], [13.3, 51.8]], -1.5, 7, {}, null); for (const x of [2, 4.9, 7.8, 10.7, 13.4]) { plain(wing, x, 0.85, 4.4, 5.8); if (x > 3) plain(wing, x, 0.75, 1.5, 2.6); } near(() => { slab(TRIM, wing, 0.6, 2.8, 2.75, 3, 0.25); slab(DARK, wing, 1.1, 2.3, 0, 2.5, 0.03); });
  run(TRIM, [[13.3, 36.6], [16.7, 36.6], [16.7, 51.7]], cornice(6.75, 0.4, 0.3)); s.quad(TILE, P(17.1, 36.2, 7.1), P(17.1, 51.9, 7.1), P(13.3, 51.9, 8.95), P(13.3, 38.6, 8.95)); s.tri(TILE, P(13.3, 36.2, 7.1), P(17.1, 36.2, 7.1), P(13.3, 38.6, 8.95));
}
/** A wall with a way through it, and the passage behind: two walls and a vault, with nothing across the street. */
function passage(m, a, b, x, w, spring, top, inside) {
  const n = LIGHT ? 6 : 13, xs = Array.from({ length: n + 1 }, (_, i) => x - (w / 2) * cos((i / n) * PI)), y = (q) => spring + (top - spring) * sqrt(max(0, 1 - ((q - x) / (w / 2)) ** 2)), at = (q) => [P(q, a, y(q)), P(q, b, y(q))];
  for (let i = 0; i < n; i++) { const [p, q] = [at(xs[i]), at(xs[i + 1])]; s.quad(inside, p[0], p[1], q[1], q[0]); }
  for (const k of [-1, 1]) { const q = [P(x + (k * w) / 2, a, -1.5), P(x + (k * w) / 2, b, -1.5), P(x + (k * w) / 2, b, spring), P(x + (k * w) / 2, a, spring)]; s.quad(inside, ...(k < 0 ? q : q.reverse())); }
  return { x, w, y0: -1.5, xs, top: y };
}
{ // The link to the Castle, over Dziekania Street
  const [a, b, x0, x1] = [51.7, 54.7, 7, 21.7], g = passage(PLASTER, a, b, 19.1, 4.3, 2.4, 3.95, "paint #cfc9bc"), w = face([x0, a], [x1, a]), e = face([x1, b], [x0, b]), mirror = { ...g, x: x1 - g.x, xs: g.xs.map((q) => x1 - q), top: (q) => g.top(x1 - q) }, near_ = { ...g, x: g.x - x0, xs: g.xs.map((q) => q - x0), top: (q) => g.top(q + x0) };
  wall(PLASTER, w, 0, x1 - x0, -1.5, 7.1, [near_]); wall(PLASTER, e, 0, x1 - x0, -1.5, 7.1, [mirror]); rect4(PLASTER, face([x1, a], [x1, b]), 0, b - a, -1.5, 7.1); rect4(PLASTER, face([x0, b], [x0, a]), 0, b - a, -1.5, 7.1);
  for (const [f, h] of [[w, near_], [e, mirror]]) { near(() => { const xs = [...h.xs].sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i++) { const [p, q] = [xs[i], xs[i + 1]], o = (r) => [h.x + (r - h.x) * 1.09, h.top(r) + 0.26]; s.quad(TRIM, f(p, h.top(p), 0.06), f(q, h.top(q), 0.06), f(...o(q), 0.06), f(...o(p), 0.06)); } }); slab(TRIM, f, h.x - 2.45, h.x + 2.45, 4.3, 4.45, 0.08); plain(f, h.x, 0.75, 5.1, 5.75); }
  for (const x of [5.6, 7.9, 10.2, 12.5]) { plain(e, x, 0.8, 4.4, 5.8); plain(e, x, 0.75, 1.4, 2.6); } for (const p of [[[x0, a], [x1, a]], [[x1, b], [x0, b]]]) run(TRIM, p, cornice(6.7, 0.4, 0.3));
  const R = 8.25; s.quad(TILE, P(x0 - 0.2, a - 0.45, 7.1), P(x1, a - 0.45, 7.1), P(x1, (a + b) / 2, R), P(x0 - 0.2, (a + b) / 2, R)); s.quad(TILE, P(x1, b + 0.45, 7.1), P(x0 - 0.2, b + 0.45, 7.1), P(x0 - 0.2, (a + b) / 2, R), P(x1, (a + b) / 2, R)); s.tri(PLASTER, P(x0, b, 7.1), P(x0, a, 7.1), P(x0, (a + b) / 2, R)); s.tri(PLASTER, P(x1, a, 7.1), P(x1, b, 7.1), P(x1, (a + b) / 2, R));
}

// ---- Low chapels on the north side
{
  const A = [[-13.2, 8.3], [-13.2, 15.4], [-16.4, 15.4], [-18.1, 13.7], [-18.1, 10], [-16.4, 8.3]], win = (f, x, w, y0, y1) => gothic(f, x, w, w * 0.65, y0, y1, { deep: 0.3, drop: 0.35, low: 0.2, lights: 2 });
  solid(BRICK, A, -1.5, 9.1, { 3: [win(face(A[3], A[4]), 1.85, 1.9, 2.4, 6.9)] }, null); fan(COPPER, A.map(([x, d]) => [x < -14 ? x - 0.25 : x, d]), [-13.4, 11.9, 16], 9.1, 0.6);
  const f = face([-17.9, 30.8], [-17.9, 15.4]); wall(BRICK, f, 0, 15.4, -1.5, 6.1, cut([2, 5.8, 9.6, 13.4].map((x) => win(f, x, 1.6, 1.9, 4.9)))); slope(COPPER, P(-18.3, 30.8, 6.05), P(-18.3, 15.4, 6.05), P(-13.2, 15.4, 8.3), P(-13.2, 30.8, 8.3));
  const D = [[-13.2, 30.8], [-13.2, 38.2], [-19.1, 38.2], [-19.1, 30.8]]; solid(BRICK, D, -1.5, 8.5, { 2: [win(face(D[2], D[3]), 3.7, 2.2, 2.4, 7.2)] }, COPPER); const hub = [-15.9, 34.5]; turned(COPPER, hub, LIGHT ? [[3, 8.5], [2.4, 11.6], [0.8, 13.1]] : [[3.05, 8.5], [3.05, 9.4], [2.85, 10.5], [2.35, 11.6], [1.6, 12.6], [0.7, 13.1]], LIGHT ? 8 : 20); near(() => { for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, p = (r, y) => P(hub[0] + r * cos(a), hub[1] + r * sin(a), y); limb(SEAM, p(2.85, 10.5), p(2.35, 11.62), 0.09); limb(SEAM, p(2.35, 11.62), p(1.6, 12.62), 0.08); } }); post(COPPER, hub, [[0.62, 13], [0.62, 14], [0.8, 14.1], [0.4, 14.6], [0.06, 15]], 8);
  solid(BRICK, [[-13.2, 38.2], [-13.2, 42.8], [-19, 42.8], [-19, 38.2]], -1.5, 7.3, {}, null); slope(COPPER, P(-19.3, 42.8, 7.2), P(-19.3, 38.2, 7.2), P(-13.2, 38.2, 8.2), P(-13.2, 42.8, 8.2));
  // A low chapel between the front and the Jesuit church
  const Q = [[-13.2, 0.5], [-13.2, 8.3], [-18.9, 8.3], [-18.9, 0.5]]; solid(BRICK, Q, -1.5, 8.1, {}, null); fan(COPPER, Q, [-15.9, 4.2, 10.3], 8.1, 0.6);
}

// ---- Bell tower. Dziekania Street runs under it.
{
  const [a, b, x0, x1] = [-4.4, 5.2, 14.15, 23.3], g = passage(TOWER, a, b, 18.9, 3.8, 2.9, 4.6, "paint #c6bfb0"), W = face([x0, a], [x1, a]), E = face([x1, b], [x0, b]), w = x1 - x0, west = { ...g, x: g.x - x0, xs: g.xs.map((q) => q - x0), top: (q) => g.top(q + x0) }, east = { ...g, x: x1 - g.x, xs: g.xs.map((q) => x1 - q), top: (q) => g.top(x1 - q) }, S1 = face([x1, a], [x1, b]), N1 = face([x0, b], [x0, a]), T = 19.4, plan = [[x0, a], [x1, a], [x1, b], [x0, b]];
  wall(TOWER, W, 0, w, -1.5, T, [west]); wall(TOWER, E, 0, w, -1.5, T, [east]); rect4(TOWER, S1, 0, b - a, -1.5, T); rect4(TOWER, N1, 0, b - a, -1.5, T);
  // Stone band at the spring of the arch, only beside the opening
  for (const [f, h] of [[W, west], [E, east]]) for (const [p, q] of [[0, h.x - h.w / 2], [h.x + h.w / 2, w]]) { slab(TOWER_TRIM, f, p, q, 2.95, 3.15, 0.1); near(() => rect4("paint #cfc9bb", f, p, q, -1.5, 0.7, 0.05)); }
  run(TOWER_TRIM, plan, [[0, 18.6], [0.08, 18.65], [0.08, 18.85], [0, 18.9]], true); run(TOWER, plan, cornice(18.95, 0.55, 0.38), true); run(GUTTER, plan, [[0.42, 19.48], [0.42, 19.55], [-0.35, 19.95]], true);
  const i = 0.3, up = [[x0 + i, a + i], [x1 - i, a + i], [x1 - i, b - i], [x0 + i, b - i]], list = {};
  up.forEach((p, k) => { const q = up[(k + 1) % 4], f = face(p, q), l = f.long, h = hole(l / 2, 2, 21.7, 24.9, "round", 6); list[k] = [h]; if (LIGHT) return fill(DARK, f, h.loop, 0.05); reveal(TOWER_TRIM, f, h, h, 0, -0.35); fill(DARK, f, h.loop, -0.35); for (let y = 21.9; y < 24.8; y += 0.24) { const r = y > 23.9 ? sqrt(max(0.02, 1 - (y - 23.9) ** 2)) : 1; s.quad("paint #4a4541", f(h.x - r, y, -0.1), f(h.x + r, y, -0.1), f(h.x + r, y + 0.17, -0.32), f(h.x - r, y + 0.17, -0.32)); } for (const [m, n] of [[0.35, h.x - 1.05], [h.x + 1.05, l - 0.35]]) slab(TOWER_TRIM, f, m, n, 23.75, 23.9, 0.07); for (const [p0, p1] of [[[1.6, 20.6], [l - 1.6, 20.6]], [[l - 1.6, 20.6], [l - 1.6, 25.4]], [[l - 1.6, 25.4], [1.6, 25.4]], [[1.6, 25.4], [1.6, 20.6]]]) line(TOWER_TRIM, f, p0, p1, 0.1, 0.03); });
  solid(TOWER, up, 19.5, 26, list, null); run(TOWER_TRIM, up, cornice(25.75, 0.5, 0.4), true);
  const R = 0.75, rim = [[x0 + i - R, a + i - R], [x1 - i + R, a + i - R], [x1 - i + R, b - i + R], [x0 + i - R, b - i + R]], tip = [(x0 + x1) / 2, (a + b) / 2, 30.7]; fan("tile #a34f38", rim, tip, 26.2); near(() => { for (const p of rim) limb("tile #8f4631", P(...p, 26.25), P(...tip), 0.2); run(GUTTER, rim, [[-0.4, 26.1], [0.02, 26.12], [0.05, 26.24]], true); }); post(GOLD, tip, [[0.12, 30.5], [0.1, 30.9]], 6); ball(tip.slice(0, 2), 31.1, 0.24); cross(tip.slice(0, 2), 31.3, 2.2, 0.12);
  for (const f of [W, E]) near(() => { for (const [p, q] of [[[1.9, 14.6], [w - 1.9, 14.6]], [[w - 1.9, 14.6], [w - 1.9, 18.2]], [[w - 1.9, 18.2], [1.9, 18.2]], [[1.9, 18.2], [1.9, 14.6]]]) line(TOWER_TRIM, f, p, q, 0.1, 0.03); });
  for (const [y0, y1, dx] of [[16.4, 17.6, 0.3], [11.6, 13, 0.75], [7.2, 8.6, 0.95]]) { const x = w / 2 + dx; rect4(DARK, E, x - 0.62, x + 0.62, y0 - 0.1, y1 + 0.1, 0.03); rect4(GLASS, E, x - 0.5, x + 0.5, y0, y1, 0.05); near(() => { line(LEAD, E, [x, y0], [x, y1], 0.06, 0.07); line(LEAD, E, [x - 0.5, (y0 + y1) / 2], [x + 0.5, (y0 + y1) / 2], 0.06, 0.07); }); } rect4(DARK, E, 2.2, 2.6, 8.2, 9.1, 0.03);
  near(() => slab("metal #54463a", W, 0.8, 2.4, 1.5, 2.4, 0.05));
  // The low part between the tower and the house beside it
  solid(TOWER, [[x1, -2.7], [25.7, -2.7], [25.7, 1.9], [x1, 1.9]], -1.5, 15.2, {}, TILE);
}

const GATES = [[18.9, 3.7, 4.2, -5.4, 6.2], [19.1, 4.2, 3.6, 50.7, 55.7]].map(([x, w, h, a, b]) => { const at = (d) => { const p = P(x, d, 0); return [52.24 + (988.7 - p[2]) / 111320, 21.011 + (178.8 + p[0]) / (111320 * cos((52.24 * PI) / 180))].map((v) => v.toFixed(6)); }; return [w, h, ...at(a), ...at(b)].join(", "); });
if (process.argv.includes("--at")) console.log(c.where); else if (process.argv.includes("--gates")) console.log(GATES.join("\n")); else c.save(process.argv[2] ?? "st-john.glb");
