// Draws the landmarks of Phayao as light 3D models. Run: node site/scripts/art/phayao.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each model's notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/phayao/", import.meta.url), out = new URL("buildings/", place);
if (!by) throw new Error("Give your GitHub username.");
const { cos, sin, PI } = Math, KY = 111320;

/** The same chance every time, so a new run changes nothing. */
const chance = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** A light model: corners in decimeters east, up and north of a spot, and faces by color. */
function model([lat, lon]) {
  const corners = [], faces = new Map(), kx = KY * cos((lat * PI) / 180), of = (color) => faces.get(color) ?? faces.set(color, []).get(color);
  const put = ([e, n], up) => corners.push([e, up, n].map((v) => Math.round(v * 10))) - 1;
  const m = {
    /** A place on the map in meters east and north. */
    spot: ([a, b]) => [(b - lon) * kx, (a - lat) * KY],
    /** Corners as [east, north, up], counterclockwise as seen from outside. */
    face(points, color) { const p = points.map(([e, n, up]) => put([e, n], up)), f = of(color); for (let i = 1; i + 1 < p.length; i++) f.push(p[0], p[i], p[i + 1]); },
    /** A solid between two rings, counterclockwise from above, with a flat top. */
    solid(low, a, high, b, color, top = color) { const f = of(color), p = low.map((q) => put(q, a)), t = high.map((q) => put(q, b)), n = p.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push(p[i], p[j], t[j], p[i], t[j], t[i]); } const g = of(top); for (let i = 1; i + 1 < n; i++) g.push(t[0], t[i], t[i + 1]); },
    circle: ([e, n], r, k = 12) => Array.from({ length: k }, (_, i) => [e + r * cos((i * 2 * PI) / k), n + r * sin((i * 2 * PI) / k)]),
    /** A box along a line, with its width to both sides. */
    along: ([x0, y0], [x1, y1], half) => { const l = Math.hypot(x1 - x0, y1 - y0), px = (-(y1 - y0) / l) * half, py = ((x1 - x0) / l) * half; return [[x0 - px, y0 - py], [x1 - px, y1 - py], [x1 + px, y1 + py], [x0 + px, y0 + py]]; },
    /** `from` is another spot to measure from, as meters east, north and up. The builder presses whatever is lower than its spot onto the ground, so a model on a slope starts at the foot. */
    save(id, name, notes, replaces = [], { from: [fe, fn, fu] = [0, 0, 0], ...more } = {}) {
      const put = corners.map(([e, up, n]) => [e - Math.round(fe * 10), up - Math.round(fu * 10), n - Math.round(fn * 10)]);
      const models = new URL("../models/", out); mkdirSync(models, { recursive: true });
      writeFileSync(new URL(`${id}.json`, models), JSON.stringify({ id, name, building: id, by, at: [Math.round((lat + fn / KY) * 1e6) / 1e6, Math.round((lon + fe / kx) * 1e6) / 1e6], corners: put.flatMap((c, i) => c.map((n, k) => n - (put[i - 1]?.[k] ?? 0))), faces: [...faces].map(([color, list]) => [color, "plain", ...list]), source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", near: false, replaces, ...more, notes }) + "\n");
      console.log(name, corners.length, "corners");
    },
  };
  return m;
}

/** A tower with equal sides, from [height, radius, color] rings: each color runs up to the next ring. */
const tower = (m, c, n, turn, rings) => { const ring = (r) => Array.from({ length: n }, (_, i) => { const a = turn + ((i + 0.5) * 2 * PI) / n; return [c[0] + r * cos(a), c[1] + r * sin(a)]; }); for (let i = 0; i + 1 < rings.length; i++) if (rings[i + 1][0] > rings[i][0]) m.solid(ring(rings[i][1]), rings[i][0], ring(rings[i + 1][1]), rings[i + 1][0], rings[i][2]); };
/** A ball with eight sides. */
const ball = (m, c, up, r, color) => { const R = [[-1, 0.3], [-0.6, 0.8], [0, 1], [0.6, 0.8], [1, 0.3]]; for (let i = 0; i < 4; i++) m.solid(m.circle(c, r * R[i][1], 8), up + r * R[i][0], m.circle(c, r * R[i + 1][1], 8), up + r * R[i + 1][0], color); };

const GOLD = "#d2a22c", BRIGHT = "#e2b843", DEEP = "#b58722", WHITE = "#ece9e2", SHADE = "#d6d2c9";

/** Things drawn along an axis: `u` runs along it, `v` to its left. */
function axis(m, c, turn) {
  const x = cos(turn), y = sin(turn), at = (u, v, z) => [c[0] + x * u - y * v, c[1] + y * u + x * v, z];
  const a = {
    at,
    /** A shape seen from the end, as [v, up] corners counterclockwise, pulled along the axis. */
    prism(shape, u0, u1, color, end = color) { const n = shape.length; for (let i = 0; i < n; i++) { const p = shape[i], q = shape[(i + 1) % n]; m.face([at(u1, ...p), at(u0, ...p), at(u0, ...q), at(u1, ...q)], color); } m.face(shape.map((p) => at(u1, ...p)), end); m.face(shape.map((p) => at(u0, ...p)).reverse(), end); },
    box: (u0, u1, v0, v1, low, high, color, topColor = color) => m.solid([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => at(u, v).slice(0, 2)), low, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => at(u, v).slice(0, 2)), high, color, topColor),
    /** A thin horn that leans out from a roof's corner. */
    horn(u, v, z, du, dv, high, color) { const w = 0.16, p = [[-w, -w], [w, -w], [w, w], [-w, w]], ring = (k, s) => p.map(([e, n]) => at(u + du * k + e * s, v + dv * k + n * s).slice(0, 2)); m.solid(ring(0, 1.5), z - 0.3, ring(1, 1), z + high * 0.45, color); m.solid(ring(1, 1), z + high * 0.45, ring(0.6, 0.2), z + high, color); },
    /** A roof in two steps on each side, with trimmed ends and horns. `half` is its half length, `w` how far the eaves reach. */
    roof({ u0, u1, w, ridge, eave, tile, trim, horn = trim, out = [1, 1] }) {
      const k = ridge - eave, mid = [w * 0.56, ridge - k * 0.66], low = [w, eave], start = [w * 0.5, ridge - k * 0.68];
      const sheet = ([v0, z0], [v1, z1], t, s) => { const q = [[v0, z0], [v0, z0 - t], [v1, z1 - t], [v1, z1]]; return s > 0 ? q : q.map(([v, z]) => [-v, z]).reverse(); };
      for (const s of [1, -1]) {
        a.prism(sheet([0, ridge], mid, 0.3, s), u0, u1, tile); a.prism(sheet(start, low, 0.3, s), u0, u1, tile);
        for (const [u, o] of [[u0, out[0]], [u1, out[1]]]) if (o) { a.prism(sheet([0, ridge + 0.22], [mid[0], mid[1] + 0.2], 0.62, s), u - 0.24, u + 0.24, trim); a.prism(sheet([start[0], start[1] + 0.2], [low[0], low[1] + 0.2], 0.55, s), u - 0.24, u + 0.24, trim); const d = u === u0 ? -1 : 1; a.horn(u, s * low[0], low[1], d * 0.1, s * 0.5, 1.1, horn); a.horn(u, s * mid[0], mid[1], d * 0.1, s * 0.4, 0.9, horn); }
      }
      a.prism([[-0.2, ridge - 0.1], [0.2, ridge - 0.1], [0.2, ridge + 0.3], [-0.2, ridge + 0.3]], u0, u1, trim);
      for (const [u, d, o] of [[u0, -1, out[0]], [u1, 1, out[1]]]) if (o) a.horn(u, 0, ridge + 0.2, d * 0.7, 0, 2, horn);
    },
    /** The wall under a gable, up to its roof. */
    gable(u, d, w, ridge, eave, color) { const k = ridge - eave, z = ridge - 0.35, p = [[-w * 0.8, eave + k * 0.12], [w * 0.8, eave + k * 0.12], [w * 0.54, z - k * 0.64], [0, z], [-w * 0.54, z - k * 0.64]], q = p.map(([v, h]) => at(u, v, h)); m.face(d > 0 ? q : q.reverse(), color); },
    /** A flat picture on an end wall, such as a door, as [v, up] corners. */
    panel(u, d, shape, color) { const q = shape.map(([v, h]) => at(u, v, h)); m.face(d > 0 ? q : q.reverse(), color); },
    /** A window on a long wall. */
    window(u, v, s, half, low, high, color) { const q = [at(u + half, v, low), at(u - half, v, low), at(u - half, v, high), at(u + half, v, high)]; m.face(s > 0 ? q : q.reverse(), color); },
  };
  return a;
}
const pick = (list, r) => list[Math.floor(r() * list.length)];

/** A hall with its long side along the axis and roofs that step down toward both ends. */
function hall(a, { half, w, wall, steps, base, tile, trim, horn, white, front, door, pillars }) {
  a.box(-half - 1.4, half + 1.4, -w - 0.9, w + 0.9, -4, base, SHADE); a.box(-half, half, -w * 0.8, w * 0.8, base, steps[0][2] + (steps[0][1] - steps[0][2]) * 0.05, white);
  for (const [h, ridge, eave] of steps) a.roof({ u0: -h, u1: h, w, ridge, eave, tile, trim, horn });
  const [, ridge, eave] = steps[0];
  for (const d of [1, -1]) { a.gable(d * (half + 0.02), d, w * 0.97, ridge, eave, front); a.panel(d * (half + 0.08), d, [[-1.1, base], [1.1, base], [1.1, base + 3.3], [0, base + 4.3], [-1.1, base + 3.3]], door); for (let i = 0; i < 4; i++) a.box(Math.min(d * (half + 1.4 + i * 0.45), d * (half + 1.85 + i * 0.45)), Math.max(d * (half + 1.4 + i * 0.45), d * (half + 1.85 + i * 0.45)), -2, 2, -3, base - 0.25 - i * 0.28, "#b9aea2"); if (pillars) for (const v of [-0.7, -0.25, 0.25, 0.7]) { const p = m0(a, d * (half + 0.9), v * w); a.m.solid(p, base, p, eave + (ridge - eave) * 0.2, pillars); } }
  for (let u = -half + 2.6; u <= half - 2.4; u += 3.6) for (const s of [1, -1]) a.window(u, s * (w * 0.8 + 0.05), s, 0.55, base + 1.2, base + 3.2, "#6a3a28");
}
const m0 = (a, u, v) => a.m.circle(a.at(u, v).slice(0, 2), 0.38, 8);

const LEAF = ["#5c7c39", "#66873f", "#547334", "#6f9147"], chances = chance(29);
/** A larger tree, made of two rounded steps. */
const shade = (m, c, k) => { const t = m.circle(c, 0.25, 4), color = pick(LEAF, chances); m.solid(t, -1, t, k, "#5b4a35"); m.solid(m.circle(c, k * 0.75, 7), k * 0.8, m.circle(c, k, 7), k * 1.4, color); m.solid(m.circle(c, k, 7), k * 1.4, m.circle(c, k * 0.45, 7), k * 2.2, color); };
/** Rounded shapes along an axis, from [height, middle along, middle across, half length, half width] rings. */
const round = (m, a, rings, color, n = 14) => { const ring = ([, u, v, ru, rv]) => Array.from({ length: n }, (_, i) => a.at(u + ru * cos((i * 2 * PI) / n), v + rv * sin((i * 2 * PI) / n)).slice(0, 2)); for (let i = 0; i + 1 < rings.length; i++) m.solid(ring(rings[i]), rings[i][0], ring(rings[i + 1]), rings[i + 1][0], color); };
const a4 = (deg) => (-deg * PI) / 180, spot2 = (a, u, v) => a.at(u, v).slice(0, 2);

const BRICK = "#9a5c42", OLD = "#87503a", PALE = "#c9b79a", GREY = "#8f8a82", sq = (h) => h * Math.SQRT2, rad = (deg) => (deg * PI) / 180;
/** Four sides of a square, each as an axis that points away from the middle. */
const sides = (m, c, T) => [0, 1, 2, 3].map((i) => axis(m, c, T + (i * PI) / 2));

/** A bent tube, such as a naga's body, through [along, across, up, radius] points of an axis. */
const tube = (m, a, points, color, n = 6) => {
  const rings = points.map(([u, v, z, r], i) => { const p = points[Math.max(0, i - 1)], q = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, du = -(q[2] - p[2]) / l, dz = (q[0] - p[0]) / l; return Array.from({ length: n }, (_, k) => { const t = (k * 2 * PI) / n; return a.at(u + du * r * sin(t), v + r * cos(t), z + dz * r * sin(t)); }); });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]].reverse(), color); m.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], color); }
};
/** A sitting Buddha about 1.9 `k` high. */
const sitting = (m, a, z, k, skin, robe = skin, hair = skin) => { const R = (list, color) => round(m, a, list.map(([h, u, v, ru, rv]) => [z + h * k, u * k, v * k, ru * k, rv * k]), color, 10); R([[0, 0.1, 0, 0.55, 0.95], [0.25, 0.1, 0, 0.5, 0.9], [0.4, 0, 0, 0.35, 0.6]], robe); R([[0.4, 0, 0, 0.32, 0.45], [1, 0, 0, 0.3, 0.52], [1.18, 0, 0, 0.2, 0.3], [1.25, 0, 0, 0.13, 0.13]], robe); R([[1.2, 0, 0, 0.15, 0.15], [1.4, 0.02, 0, 0.21, 0.19], [1.58, 0, 0, 0.18, 0.17]], skin); R([[1.55, 0, 0, 0.19, 0.18], [1.7, 0, 0, 0.09, 0.09], [1.95, 0, 0, 0.02, 0.02]], hair); };
/** A parasol on a pole. */
const parasol = (m, p, foot, top, r, color = DEEP, under = BRIGHT) => tower(m, p, 12, 0, [[foot, 0.14, DEEP], [top - 1.4, 0.13, DEEP], [top - 1.399, r, color], [top - 0.7, r * 0.96, under], [top - 0.2, 0.15, GOLD], [top + 0.8, 0.03, GOLD], [top + 0.81, 0.03, GOLD]]);

// Wat Si Khom Kham: the ordination hall in the lake, under one tall curved roof, with its terrace and the way across the water.
{
  const m = model([19.175803, 99.88915]), T = rad(18.7), a = axis(m, [0, 0], T), ROOF = "#aeb2b8", EDGE = "#d9dbdd", WOOD = "#8b5b3c", TILE = "#b9775a";
  a.box(-18, 18, -11, 11, -2, 1.2, WHITE, "#c9b8a6"); a.box(-14.2, 14.2, -5.6, 5.6, 1.2, 1.9, SHADE);
  for (const [u0, u1, v0, v1] of [[-18, 18, -11, -10.7], [-18, 18, 10.7, 11], [-18, -17.7, -11, 11], [17.7, 18, -11, -3], [17.7, 18, 3, 11]]) a.box(u0, u1, v0, v1, 1.2, 2.2, WHITE);
  for (let u = -18; u <= 18; u += 4) for (const v of [-10.85, 10.85]) a.box(u - 0.25, u + 0.25, v - 0.25, v + 0.25, 1.2, 2.6, WHITE);
  a.box(-12.4, 12.4, -4, 4, 1.9, 5.4, "#f1ece2");
  const curve = (k, d) => [[5.9 * k, 4.3 + d], [4.4 * k, 5.5 + d], [3, 7.2 + d], [1.7, 9.7 + d], [0.7, 12.2 + d], [0, 14.2 + d]].map(([v, z]) => [v * (d ? 0.94 : 1), z]);
  const shell = (u0, u1, d, color, rim) => { const c = curve(1, d); for (let i = 0; i + 1 < c.length; i++) for (const s of [1, -1]) { const q = [c[i], [c[i][0] - 0.05, c[i][1] - 0.45], [c[i + 1][0], c[i + 1][1] - 0.6], c[i + 1]].map(([v, z]) => [v * s, z]), r = s > 0 ? q.reverse() : q; a.prism(r, u0, u1, color, rim); } };
  shell(-13, 13, 0, ROOF, EDGE); shell(-14.6, 14.6, -1.1, ROOF, EDGE);
  for (const d of [1, -1]) { const g = curve(1, -0.7).filter(([v]) => v < 5), p = [...g.map(([v, z]) => [v * 0.93, z]), ...g.slice(0, -1).reverse().map(([v, z]) => [-v * 0.93, z])]; a.panel(d * 12.45, d, p, WOOD); a.panel(d * 12.5, d, [[-1, 1.9], [1, 1.9], [1, 4.5], [-1, 4.5]], "#a8803a"); for (const v of [-3.8, 3.8]) a.box(Math.min(d * 13.6, d * 13.9), Math.max(d * 13.6, d * 13.9), v - 0.2, v + 0.2, 1.9, 4.6, WHITE); }
  for (let u = -9; u <= 9; u += 3) for (const s of [1, -1]) a.window(u, s * 4.05, s, 0.45, 2.7, 4.6, "#6b4a34");
  
  // The map's ground rises toward the shore, so the way across climbs with it.
  const up = (u) => 1.25 + ((u - 18) / 27) * 2.2, side = (v) => [a.at(18, v, -2), a.at(45, v, -2), a.at(45, v, up(45)), a.at(18, v, up(18))]; m.face(side(-3.2), SHADE); m.face(side(3.2).reverse(), SHADE); m.face([a.at(18, -3.2, up(18)), a.at(45, -3.2, up(45)), a.at(45, 3.2, up(45)), a.at(18, 3.2, up(18))], TILE); m.face([a.at(45, -3.2, -2), a.at(45, 3.2, -2), a.at(45, 3.2, up(45)), a.at(45, -3.2, up(45))], SHADE);
  for (let i = 0; i < 4; i++) a.box(14.2 + i * 0.5, 14.9 + i * 0.5, -1.8, 1.8, 1.2, 1.9 - i * 0.17, TILE);
  for (let u = 20; u <= 42; u += 5.5) for (const v of [-2.9, 2.9]) { const p = spot2(a, u, v); tower(m, p, 6, 0, [[0, 0.1, "#4b4f4a"], [3.4, 0.08, "#4b4f4a"], [3.41, 0.3, "#f3ead0"], [3.9, 0.3, "#f3ead0"], [3.91, 0.3, "#f3ead0"]].map(([z, ...more]) => [z + up(u), ...more])); a.box(u + 1.9, u + 2.5, v - 0.3, v + 0.3, up(u), up(u) + 0.8, "#8a4a35"); }
  m.save("w534387042", "Wat Si Khom Kham", "The outline is OpenStreetMap's. The ordination hall's height, about 14 m, its curved roof, the terrace, the way across the water and the colors are estimated from the open photo Phayao - Ubosot (ordination hall) at Wat Si Khom Kham Jan 2024.jpg on Wikimedia Commons, which shows the front. The main hall with the great Buddha keeps its plain block, because the open photos show only its inside.");
}

// Wat Phra That Chom Thong: the golden chedi on the hill, with its white fence, the sitting Buddha and the galleries.
{
  const m = model([19.184104, 99.888416]), c = [2.65, -2], T = rad(57.5), F = sides(m, c, T);
  tower(m, c, 4, T, [[-4, sq(8.6), SHADE], [0.7, sq(8.6), "#cdc6b8"], [0.701, sq(6.1), DEEP], [1.8, sq(6), GOLD]]);
  for (const s of F) { s.box(8.3, 8.6, -8.6, 8.6, 0.7, 1.7, WHITE); for (let v = -8; v <= 8.1; v += 1.6) s.prism([[v - 0.45, 1.7], [v + 0.45, 1.7], [v, 2.3]], 8.3, 8.6, WHITE); }
  for (const [w, k] of [[1, 1], [0.86, 1.06], [0.68, 1.11]]) { const R = [[1.8, 5.9], [2.8, 5.75], [3.2, 5.9], [3.7, 5.4], [6, 5.2], [6.4, 5.45], [6.9, 5.2], [9.4, 5], [9.8, 5.3], [10.4, 5.35], [10.9, 4.8]]; for (const s of F.slice(0, 2)) for (let i = 0; i + 1 < R.length; i++) { const r = R[i][1] * k * 0.94, q = R[i + 1][1] * k * 0.94, p = (x) => [[-x, -x * w], [x, -x * w], [x, x * w], [-x, x * w]].map(([u, v]) => spot2(s, u, v)); m.solid(p(r), R[i][0], p(q), R[i + 1][0], i % 3 === 1 ? DEEP : i % 3 ? BRIGHT : GOLD); } }
  tower(m, c, 18, 0, [[10.6, 4.9, GOLD], [11.6, 4.6, BRIGHT], [12.4, 4, DEEP], [12.7, 4.25, BRIGHT], [13.2, 4.1, GOLD], [14.2, 3.5, DEEP], [14.5, 3.75, BRIGHT], [15, 3.6, GOLD], [16, 3, DEEP], [16.3, 3.2, BRIGHT], [16.8, 3, GOLD], [18.2, 2.3, GOLD], [19.4, 1.6, DEEP], [19.8, 1.3, BRIGHT], [20.4, 1.1, DEEP], [20.7, 1, BRIGHT], [21.4, 0.8, DEEP], [21.7, 0.65, GOLD], [25, 0.2, BRIGHT], [25.6, 0.45, BRIGHT], [26.4, 0.3, GOLD], [28, 0.04, GOLD], [28.01, 0.04, GOLD]]);
  for (const s of F) parasol(m, spot2(s, 7.2, 7.2), 0.7, 8.6, 1.5);
  const b = axis(m, [-5, -14.2], rad(-122.5)); b.box(-1.5, 1.7, -2.1, 2.1, -3, 1.4, "#8a6a2c"); sitting(m, b, 1.4, 2.1, "#a8842f"); parasol(m, spot2(b, -1.5, 0), 0, 7.6, 1.9, "#a3322c", "#b9402f");
  for (const line of [[[12, -42.2], [30.9, -12.1], [13.5, -0.5]], [[13, 4], [-2.7, 14], [-22.2, -14.4]]]) for (let i = 0; i < 2; i++) { const [p, q] = [line[i], line[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, g = axis(m, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], Math.atan2(q[1] - p[1], q[0] - p[0])); g.box(-l + (i ? 0 : 0.4), l, -2.2, 2.2, -4, 2.8, WHITE); g.prism([[-3.1, 2.5], [3.1, 2.5], [0, 5]], -l - 0.4, l + 0.4, "#a5482f", WHITE); }
  m.save("n11235911872", "Wat Phra That Chom Thong", "The chedi stands where OpenStreetMap marks it, with its size from Overture, and the galleries have OpenStreetMap's outlines. The heights, about 28 m for the chedi, the steps, the sitting Buddha and the colors are estimated from the open photos พระธาตุจอมทอง(1).JPG to (4).JPG, พระธาตุจอมทอง.JPG, พระธาตุจอมทองพะยาว.jpg and Jomthong23.jpg on Wikimedia Commons. On which side the Buddha sits is a guess.", ["w1212763476", "w1212763477"]);
}

// The nagas of Phayao Lake: two white nagas that face each other on the shore, and the golden chedi in the water between them.
{
  const m = model([19.168497, 99.895281]), land = axis(m, [0, 0], rad(17)), shore = axis(m, spot2(land, 12, 0), rad(107)), SCALE = "#dfe3df", FIN = "#c9a13a", STONE = "#bdb5a6";
  // `u` of the shore runs along it, and the two nagas mirror each other.
  shore.box(-24, 24, -1.6, 1.6, -3, 0.5, STONE);
  for (const s of [1, -1]) {
    const n = axis(m, spot2(land, 12, 0), rad(s > 0 ? 107 : 287));
    tube(m, n, [[23.5, 0, 0.6, 0.12], [21.5, 0, 1.9, 0.4], [19.6, 0, 2.7, 0.6], [17.7, 0, 2.2, 0.7], [16.3, 0, 1.1, 0.75], [14.8, 0, 1, 0.8], [13.4, 0, 2.2, 0.82], [11.9, 0, 3.2, 0.85], [10.3, 0, 2.5, 0.88], [9.2, 0, 1.3, 0.9], [7.6, 0, 1.2, 0.9], [6.5, 0, 2.2, 0.85], [6.2, 0, 3.8, 0.72], [6.3, 0, 5, 0.62], [5.9, 0, 5.9, 0.6], [5.1, 0, 6.2, 0.55], [4.1, 0, 5.9, 0.32], [3.7, 0, 5.8, 0.1]], SCALE, 8);
    for (const [u, z, w, h] of [[19.6, 3.2, 0.8, 0.5], [12, 4, 0.9, 0.5], [7.2, 3.2, 0.5, 1], [7, 4.8, 0.5, 0.9]]) n.prism([[-0.08, z], [0.08, z], [0, z + h]], u - w, u + w, FIN);
    m.solid([[5, -0.22], [6.4, -0.22], [6.4, 0.22], [5, 0.22]].map(([u, v]) => spot2(n, u, v)), 6.2, [[6.1, -0.05], [6.4, -0.05], [6.4, 0.05], [6.1, 0.05]].map(([u, v]) => spot2(n, u, v)), 8.6, FIN);
    n.prism([[-0.3, 5], [0.3, 5], [0.2, 5.4], [-0.2, 5.4]], 4, 5.2, "#b8453a"); for (const v of [0.45, -0.45]) n.box(4.9, 5.2, v - 0.1, v + 0.1, 6.2, 6.5, "#22201e");
  }
  tower(m, [0, 0], 4, rad(17), [[-3, sq(3.1), WHITE], [0.9, sq(2.8), WHITE], [1.6, sq(2.2), DEEP], [2, sq(2.3), GOLD], [2.5, sq(1.9), DEEP], [3.8, sq(1.75), GOLD], [4.1, sq(2), BRIGHT], [4.6, sq(1.5), GOLD], [4.61, sq(1.5), GOLD]]);
  tower(m, [0, 0], 12, 0, [[4.6, 1.6, GOLD], [5.2, 1.4, DEEP], [5.4, 1.5, BRIGHT], [6, 1.15, DEEP], [6.2, 1.25, BRIGHT], [6.8, 0.9, DEEP], [7, 0.95, BRIGHT], [7.6, 0.5, GOLD], [9, 0.12, GOLD], [9.2, 0.4, BRIGHT], [9.5, 0.3, GOLD], [10.4, 0.03, GOLD], [10.41, 0.03, GOLD]]);
  m.save("n6315215537", "Nagas of Phayao Lake", "The place is OpenStreetMap's. The heights, about 8.6 m for the nagas and 10 m for the chedi, the length of the nagas, how far apart they stand and the colors are estimated from the open photo Sunset at Kwan Phayao.jpg on Wikimedia Commons.");
}

// King Ngam Mueang's monument: the statue on its pedestal before a white and gold prang, looking over the plaza to the lake.
{
  const m = model([19.168766, 99.896075]), T = rad(197), a = axis(m, [0, 0], T), IRON = "#2e2b2a", STONE = "#b7a796", CREAM = "#f0e7dc";
  a.box(-7, 7.5, -8.5, 8.5, -1, 2, STONE); for (let i = 0; i < 7; i++) a.box(7.5 + i * 0.4, 8 + i * 0.4, -4.6, 4.6, -1, 1.8 - i * 0.27, "#c3ab96");
  for (const s of [1, -1]) { a.box(7.2, 8.4, Math.min(s * 4.7, s * 7.6), Math.max(s * 4.7, s * 7.6), -1, 2.9, STONE); a.box(6.9, 7.2, Math.min(s * 4.7, s * 8.5), Math.max(s * 4.7, s * 8.5), 2, 3, STONE); const e = [9.6, s * 5.4]; a.box(e[0] - 0.9, e[0] + 0.7, e[1] - 0.6, e[1] + 0.6, 0.7, 2.2, IRON); a.box(e[0] + 0.6, e[0] + 1.3, e[1] - 0.4, e[1] + 0.4, 1.2, 2.5, IRON); a.box(e[0] + 1.25, e[0] + 1.5, e[1] - 0.13, e[1] + 0.13, 0.1, 1.7, IRON); for (const [x, y] of [[-0.6, -0.35], [-0.6, 0.35], [0.45, -0.35], [0.45, 0.35]]) a.box(e[0] + x - 0.2, e[0] + x + 0.2, e[1] + y - 0.2, e[1] + y + 0.2, -1, 0.8, IRON); }
  a.box(-4.8, 1.2, -3.5, 3.5, 2, 4.4, CREAM); a.box(-5, 1.4, -3.7, 3.7, 4.4, 4.7, WHITE); a.box(-4.4, 0.8, -3.2, 3.2, 4.7, 8, CREAM); a.box(-4.7, 1.1, -3.5, 3.5, 8, 8.3, GOLD); for (const v of [-2.6, -1.3, 1.3, 2.6]) a.box(0.78, 0.95, v - 0.18, v + 0.18, 4.9, 7.8, GOLD);
  for (const u of [-4.2, 0.6]) for (const v of [-3, 3]) tower(m, spot2(a, u, v), 4, T, [[8.3, sq(0.5), CREAM], [9, sq(0.45), GOLD], [9.6, 0.3, GOLD], [10.6, 0.03, GOLD], [10.61, 0.03, GOLD]]);
  const c = spot2(a, -1.8, 0); tower(m, c, 4, T, [[8.3, sq(2.3), CREAM], [9.6, sq(2.2), GOLD], [9.9, sq(1.7), CREAM], [10.8, sq(1.6), GOLD], [11.1, sq(1.1), CREAM], [11.8, sq(0.9), GOLD], [12, sq(0.9), GOLD]]); tower(m, c, 10, 0, [[12, 0.9, CREAM], [12.5, 0.5, GOLD], [12.8, 0.6, GOLD], [14.4, 0.12, GOLD], [14.6, 0.3, BRIGHT], [15, 0.2, GOLD], [15.7, 0.03, GOLD], [15.71, 0.03, GOLD]]);
  a.prism([[-1.9, 8.2], [1.9, 8.2], [1.2, 9.8], [0, 11.6], [-1.2, 9.8]], 0.7, 1, GOLD);
  a.box(1.6, 3.6, -1, 1, 2, 6.2, "#a99c8e"); a.panel(3.63, 1, [[-0.4, 2.8], [0.4, 2.8], [0.4, 4.6], [-0.4, 4.6]], IRON); a.box(1.5, 3.7, -1.1, 1.1, 6.2, 6.4, STONE);
  for (const v of [-0.27, 0.27]) round(m, axis(m, spot2(a, 2.6, v), T), [[6.4, 0, 0, 0.24, 0.2], [7.6, 0, 0, 0.24, 0.24]], IRON, 8); round(m, axis(m, spot2(a, 2.6, 0), T), [[7.4, 0, 0, 0.28, 0.5], [7.9, 0, 0, 0.26, 0.42], [8.6, 0, 0, 0.3, 0.56], [8.85, 0, 0, 0.15, 0.2], [9, 0, 0, 0.17, 0.17], [9.3, 0, 0, 0.18, 0.18], [9.75, 0, 0, 0.03, 0.03]], IRON, 10); for (const v of [-0.62, 0.62]) round(m, axis(m, spot2(a, 2.6, v), T), [[7.3, 0, 0, 0.12, 0.12], [8.5, 0, 0, 0.15, 0.13]], IRON, 6);
  m.save("n6315215536", "King Ngam Mueang Monument", "The place is OpenStreetMap's. The height, about 15.7 m, the steps, the statue and the colors are estimated from the open photo King Ngam Mueang Monument in Phayao ลานพระบรมราชานุสาวรีย์ พญางำเมือง กว๊านพะเยา.jpg on Wikimedia Commons, which shows the front. It faces the lake across the plaza that OpenStreetMap shows.");
}

// Wat Si Umong Kham: the white hall behind two big nagas, and the golden chedi.
{
  const m = model([19.16544, 99.900735]), T = rad(-1.5), h = axis(m, [0, 0], T); h.m = m;
  hall(h, { half: 12.4, w: 8.6, wall: 0, steps: [[14.4, 11, 5.6], [11, 12.4, 7], [7.4, 13.8, 8.4]], base: 2, tile: "#6b2f2a", trim: "#d9d2c2", horn: "#7d6a3a", white: "#efe6d2", front: "#b98a45", door: "#8a2f28", pillars: "#efe6d2" });
  for (let i = 0; i < 8; i++) h.box(13.6 + i * 0.45, 14.2 + i * 0.45, -2.4, 2.4, -2, 1.9 - i * 0.24, "#a98a6c");
  for (const v of [-3, 3]) { h.box(13, 17.4, v - 0.4, v + 0.4, -2, 1.1, "#c7a45c"); tube(m, h, [[12.8, v, 2.6, 0.4], [14.2, v, 1.7, 0.5], [15.6, v, 1.4, 0.52], [17, v, 0.6, 0.55], [18.3, v, 0.5, 0.55], [19, v, 1.3, 0.5], [18.9, v, 2.5, 0.45], [19, v, 3.3, 0.45], [19.6, v, 3.6, 0.4], [20.3, v, 3.4, 0.15]], WHITE, 8); m.solid([[18.7, v - 0.18], [19.6, v - 0.18], [19.6, v + 0.18], [18.7, v + 0.18]].map(([p, q]) => spot2(h, p, q)), 3.6, [[18.6, v - 0.04], [18.8, v - 0.04], [18.8, v + 0.04], [18.6, v + 0.04]].map(([p, q]) => spot2(h, p, q)), 5.4, "#5f9a72"); }
  const c = m.spot([19.165446, 99.900462]);
  tower(m, c, 4, T, [[-1, sq(5), DEEP], [1.2, sq(5), GOLD], [1.201, sq(4.2), DEEP], [2.4, sq(4.1), GOLD], [2.401, sq(3.4), DEEP], [3, sq(3.3), GOLD], [3.4, sq(2.7), DEEP], [7.4, sq(2.6), GOLD], [7.8, sq(3.1), BRIGHT], [8.4, sq(3.2), GOLD], [8.8, sq(2.2), DEEP], [9.8, sq(1.9), GOLD], [9.81, sq(1.9), GOLD]]);
  for (const s of sides(m, c, T)) { s.box(2.6, 3, -1.9, 1.9, 3.2, 7.6, GOLD); s.panel(3.03, 1, [[-0.6, 3.9], [0.6, 3.9], [0.6, 6.2], [0, 7], [-0.6, 6.2]], "#7a5a24"); s.box(3, 3.12, -0.28, 0.28, 3.9, 5.9, BRIGHT); s.prism([[-1.6, 8.4], [1.6, 8.4], [0, 10]], 2.2, 3, "#c98a3c"); }
  tower(m, c, 14, 0, [[9.6, 2.4, "#d9cfae"], [10.4, 2.1, GOLD], [10.8, 1.9, DEEP], [11, 2, BRIGHT], [11.6, 1.6, DEEP], [11.8, 1.7, BRIGHT], [12.4, 1.2, GOLD], [13.4, 0.8, DEEP], [13.6, 0.65, GOLD], [15.6, 0.2, GOLD], [15.8, 0.35, BRIGHT], [16.2, 0.2, GOLD], [17.4, 0.03, GOLD], [17.41, 0.03, GOLD]]);
  m.save("w1212763493", "Wat Si Umong Kham", "The hall's outline and the chedi's place are OpenStreetMap's. The heights, about 14 m for the hall and 17 m for the chedi, the chedi's width, the nagas and the colors are estimated from the open photos วัดอุโมงค์คำ.JPG and วัดอุโมงค์คำ(1).JPG on Wikimedia Commons. That the stairs are on the east side is a guess.");
}

// Wat Tilok Aram: the small island in the lake, with the old Buddha under a tall parasol on its square, and two open pavilions.
{
  const m = model([19.158517, 99.899646]), BRICKS = "#a5674a", TILE = "#6f625a", WOOD = "#7a5238";
  const SHORE = [[22.7, -2.2], [22.6, 1.2], [23, 13.7], [9, 18.1], [4.8, 18.7], [-6.2, 17.8], [-13.7, 11.8], [-15.8, 1.6], [-14.4, -10.9], [-4.7, -14.9], [6.2, -17.6], [21.2, -18.1]], inner = SHORE.map(([x, y]) => [3.5 + (x - 3.5) * 0.8, (y) * 0.8]);
  m.solid(SHORE, -3, SHORE, 0.9, "#a08a6c", "#7f9455"); m.solid(inner, 0.8, inner, 1, "#c08a68"); 
  for (const pier of [[[6.2, 29.9], [4.8, 18.7], [9, 18.1], [10.4, 29.4]], [[22.6, 1.2], [22.7, -2.2], [29.5, -2.5], [29.6, 0.9]]]) m.solid(pier, -1, pier, 0.8, WOOD, "#a98a68");
  const c = [6.2, -0.3], b = axis(m, c, rad(90)); tower(m, c, 4, 0, [[1, sq(2.7), "#cf9a78"], [1.25, sq(2.7), "#cf9a78"], [1.251, sq(1.5), BRICKS], [3.2, sq(1.15), "#cfc6ba"], [3.4, sq(1.2), "#cfc6ba"], [3.41, sq(1.2), "#cfc6ba"]]); sitting(m, b, 3.4, 1, "#7d766a", "#d9822b", "#6b655b");
  tower(m, spot2(b, -0.4, 0), 6, 0, [[3.4, 0.06, DEEP], [8.7, 0.05, DEEP], [8.71, 0.05, DEEP]]); [[5.5, 1.05], [6.2, 0.72], [6.8, 0.52], [7.3, 0.36], [7.7, 0.24]].forEach(([z, r]) => tower(m, spot2(b, -0.4, 0), 12, 0, [[z, r, "#8a2f3a"], [z + 0.12, r, BRIGHT], [z + 0.34, r * 0.92, GOLD], [z + 0.42, 0.06, GOLD], [z + 0.43, 0.06, GOLD]]));
  for (const [x, y, w, d] of [[14.6, 6.4, 3.6, 2.4], [12.4, -7.6, 4.2, 2.6]]) { for (const u of [-w + 0.4, 0, w - 0.4]) for (const v of [-d + 0.4, d - 0.4]) { const p = m.circle([x + u, y + v], 0.12, 4); m.solid(p, 0.9, p, 3.4, WOOD); } const g = axis(m, [x, y], 0); g.box(-w, w, -d, d, 0.9, 1.4, WOOD); g.prism([[-d - 0.7, 3.2], [d + 0.7, 3.2], [d * 0.5, 4.3], [-d * 0.5, 4.3]], -w - 0.7, w + 0.7, TILE, WOOD); g.prism([[-d * 0.55, 4.3], [d * 0.55, 4.3], [0, 5.9]], -w * 0.8, w * 0.8, TILE, WOOD); }
  for (const [x, y] of [[19.9, 7.9], [12.9, 14], [-4.8, 16.4], [-9.4, 13.8], [-12.6, 10.9], [-14.1, 0.6], [-13.3, -4.5], [-12.5, -9.1], [-2.7, -13.6], [6.7, -14.7], [18.1, -15.2]]) shade(m, [x, y], 1.7 + ((x * x + y * 7) % 5) * 0.09);
  m.save("n5230006780", "Wat Tilok Aram", "The island, its two piers, the row of trees and the square in the middle are OpenStreetMap's. One pavilion has an outline from Overture. The other pavilion's place, that the Buddha sits on the square, the heights and the colors are estimated from the open photos Wat Tilokaram Kwan Phayao.jpg and Wat Tilokaram Kwan Phayao 2.jpg on Wikimedia Commons.");
}
