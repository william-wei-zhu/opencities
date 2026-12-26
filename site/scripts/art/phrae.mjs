// Draws the landmarks of Phrae as light 3D models. Run: node site/scripts/art/phrae.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each model's notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/phrae/", import.meta.url), out = new URL("buildings/", place);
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

// Wat Phra That Cho Hae: the golden chedi in its fence, the white hall with four arms, and the tiled gallery around three sides.
{
  const m = model([18.08624, 100.204385]), T = rad(-41), MAROON = "#7a2f2b";
  tower(m, [0, 0], 4, T, [[-4, sq(6.6), SHADE], [0.8, sq(6.6), SHADE], [0.801, sq(5.2), DEEP], [2.2, sq(5.1), GOLD], [3.6, sq(4.9), GOLD], [3.61, sq(4.9), GOLD]]);
  for (const s of sides(m, [0, 0], T)) { s.box(6.15, 6.3, -6.3, 6.3, 0.8, 2.6, DEEP); for (let v = -6; v <= 6; v += 2) s.box(6.1, 6.35, v - 0.12, v + 0.12, 0.8, 3.1, BRIGHT); }
  const R = [[3.6, 5.2, GOLD]]; for (let i = 0; i < 8; i++) { const z = 4.8 + i * 2, r = 5.2 - i * 0.46; R.push([z, r, DEEP], [z + 0.35, r + 0.12, BRIGHT], [z + 0.8, r - 0.18, GOLD]); }
  tower(m, [0, 0], 8, 0, [...R, [21, 1.65, DEEP], [21.6, 1.9, BRIGHT], [22, 1.5, GOLD]]);
  tower(m, [0, 0], 12, 0, [[22, 1.5, BRIGHT], [22.8, 1.4, DEEP], [23.1, 1.25, BRIGHT], [23.9, 1.15, DEEP], [24.2, 1, BRIGHT], [25, 0.9, DEEP], [25.3, 0.78, BRIGHT], [26.1, 0.66, DEEP], [26.4, 0.5, GOLD], [29.4, 0.16, GOLD], [29.41, 0.5, BRIGHT], [29.7, 0.45, DEEP], [30.6, 0.35, BRIGHT], [31, 0.1, GOLD], [33, 0.04, GOLD], [33.01, 0.04, GOLD]]);
  for (const s of sides(m, [0, 0], T).slice(0, 3)) { const p = spot2(s, 7.6, 5.6); tower(m, p, 8, 0, [[-1, 0.7, SHADE], [1.4, 0.6, SHADE], [1.41, 0.12, DEEP], [5, 0.12, DEEP], [5.01, 1.35, DEEP], [5.7, 1.2, BRIGHT], [6.2, 0.2, GOLD], [7.6, 0.04, GOLD], [7.61, 0.04, GOLD]]); }
  const c = m.spot([18.086383, 100.20455]);
  for (const [t, half] of [[T, 9.6], [T + PI / 2, 11]]) {
    const h = axis(m, c, t); h.box(-half - 0.8, half + 0.8, -5.2, 5.2, -4, 1.3, SHADE); h.box(-half, half, -4.4, 4.4, 1.3, 10.2, WHITE);
    h.roof({ u0: -half - 1, u1: half + 1, w: 5.6, ridge: 15, eave: 8.6, tile: MAROON, trim: WHITE }); h.roof({ u0: -half + 2.6, u1: half - 2.6, w: 5.6, ridge: 17, eave: 10.4, tile: MAROON, trim: WHITE });
    for (const d of [1, -1]) { h.gable(d * (half + 0.03), d, 5.4, 15, 8.6, "#b98a45"); h.panel(d * (half + 0.1), d, [[-0.9, 1.3], [0.9, 1.3], [0.9, 4.7], [0, 6.2], [-0.9, 4.7]], "#8a6a2c"); for (let i = 0; i < 4; i++) h.box(Math.min(d * (half + i * 0.4), d * (half + 1.2 + i * 0.4)), Math.max(d * (half + i * 0.4), d * (half + 1.2 + i * 0.4)), -1.7, 1.7, -4, 1.1 - i * 0.3, SHADE); for (const u of [6.4, 8.4]) if (u < half - 0.7) for (const s of [1, -1]) h.window(d * u, s * 4.45, s, 0.5, 2.6, 5, "#5d4a35"); }
  }
  // The gallery, along the middle of its three sides.
  const G = [[-0.5, 17.8], [-21, 0], [-2.5, -20.6], [18.5, -2.2]];
  for (let i = 0; i < 3; i++) { const [p, q] = [G[i], G[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, g = axis(m, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], Math.atan2(q[1] - p[1], q[0] - p[0])); g.box(-l - 1.5, l + 1.5, -2.2, 2.2, -4, 3.4, WHITE); g.roof({ u0: -l - 2, u1: l + 2, w: 3, ridge: 5.9, eave: 3.1, tile: "#b5532f", trim: "#6d4a35" }); }
  m.save("w540201653", "Wat Phra That Cho Hae", "The outlines and the chedi's height of 33 m are OpenStreetMap's. The chedi's steps, the hall with four arms, about 17 m, the gallery and the colors are estimated from the open photos Phra That Cho Hae Temple1.jpg and Temple2.jpg, Wat Phra That Cho Hae1.JPG, วัดพระธาตุช่อแฮ1.jpg, วัดพระธาตุช่อแฮ3.jpg and Wat Phra That Cho Hae DSCF6113.JPG on Wikimedia Commons.", ["w540201667", "w540201665"]);
}

// Khum Chao Luang: the white residence of the last ruler, with green shutters and a gabled porch.
{
  const m = model([18.144213, 100.138777]), a = axis(m, [-4.4, 3.6], Math.atan2(24.2, 20)), GREEN = "#7fa58a", CREAM = "#efe9d6", ROOF = "#5f554c", DARK = "#4b5a50";
  // `u` runs northeast along the house. Its front, with the porch, is on the side where `v` is negative.
  a.box(-15.7, 15.7, -9.1, 9.1, -1.5, 1.5, SHADE); a.box(-15.5, 15.5, -8.9, 8.9, 1.5, 9.6, CREAM); a.box(-15.75, 15.75, -9.15, 9.15, 5.4, 5.8, WHITE);
  const hip = (u0, u1, v0, v1, z, top, k) => { const p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => spot2(a, u, v)), r = [[u0 + k, (v0 + v1) / 2 - 0.1], [u1 - k, (v0 + v1) / 2 - 0.1], [u1 - k, (v0 + v1) / 2 + 0.1], [u0 + k, (v0 + v1) / 2 + 0.1]].map(([u, v]) => spot2(a, u, v)); m.solid(p, z - 0.35, p, z, GREEN); m.solid(p, z, r, top, ROOF); };
  hip(-17, 17, -10.4, 10.4, 9.6, 14, 9);
  for (const s of [1, -1]) for (let u = -13.6; u <= 13.7; u += 3.4) { if (s < 0 && Math.abs(u) < 5) continue; a.window(u, s * 8.95, s, 0.95, 6.4, 8.9, GREEN); a.window(u, s * 8.98, s, 0.42, 6.5, 8.8, DARK); a.window(u, s * 8.95, s, 0.8, 2.6, 4.7, GREEN); a.window(u, s * 8.98, s, 0.35, 2.7, 4.6, DARK); }
  for (const d of [1, -1]) for (let v = -6.8; v <= 6.9; v += 3.4) for (const [z, t, w] of [[6.4, 8.9, 0.9], [2.6, 4.7, 0.75]]) { a.panel(d * 15.55, d, [[v - w, z], [v + w, z], [v + w, t], [v - w, t]], GREEN); a.panel(d * 15.58, d, [[v - w * 0.45, z + 0.1], [v + w * 0.45, z + 0.1], [v + w * 0.45, t - 0.1], [v - w * 0.45, t - 0.1]], DARK); }
  a.box(-4.5, 4.5, -13.9, -8.9, -1.5, 1.5, SHADE); a.box(-4.4, 4.4, -13.8, -8.9, 1.5, 10, CREAM); a.box(-4.65, 4.65, -14, -8.9, 5.4, 5.8, WHITE);
  a.window(0, -13.86, -1, 1.5, 1.5, 4.9, DARK); a.window(0, -13.86, -1, 1.9, 6.7, 9.2, GREEN); a.window(0, -13.9, -1, 1.6, 6.9, 9, "#cfdccf"); for (const u of [-3.2, 3.2]) a.window(u, -13.86, -1, 0.55, 7.1, 8.8, GREEN);
  { const b = axis(m, spot2(a, 0, -8), Math.atan2(24.2, 20) - PI / 2); b.prism([[-5.6, 9.7], [5.6, 9.7], [5.6, 10], [0, 14.2], [-5.6, 10]], -6, 7.1, ROOF, GREEN); b.panel(7.15, 1, [[-3.6, 10.2], [3.6, 10.2], [2.6, 11.6], [0, 13.1], [-2.6, 11.6]], CREAM); b.horn(7, 0, 14, 0, 0, 1.3, GREEN); for (let i = 0; i < 6; i++) b.box(5.8 + i * 0.4, 6.4 + i * 0.4, -2, 2, -1.5, 1.4 - i * 0.24, "#b9b4aa"); for (const v of [-2.3, 2.3]) b.box(5.8, 8.6, v - 0.2, v + 0.2, -1.5, 1.7, WHITE); }
  for (const u of [-9.4, 9.4]) for (let i = 0; i < 6; i++) a.box(u - 1.2, u + 1.2, -9.4 - i * 0.4, -8.9 - i * 0.4, -1.5, 1.4 - i * 0.24, "#a5492f");
  m.save("w433838558", "Khum Chao Luang", "The outline is OpenStreetMap's. The heights, about 14 m to the ridge, the windows and the colors are estimated from the open photos จวนเจ้าเมืองแพร่.JPG, Khum Chao Luang Muang Phrae2.jpg, Khum Chao Luang Muang Phrae3.jpg and Khum Chao Luang Muang Phrae1.jpg on Wikimedia Commons, which show the front. The back is drawn like it.");
}

// Wat Chom Sawan: the teak hall in the Burmese style, with two porches under tiered spires and a side wing. It faces north.
{
  const m = model([18.15045, 100.1507 + 47 / (KY * cos(rad(18.15)))]), TEAK = "#6f3b2b", DARKER = "#54291f", ROOF = "#7a7168", FLOOR = "#8b5a41", a = axis(m, [0, 0], PI / 2);
  // `u` runs north, `v` west.
  const block = (u0, u1, v0, v1, top) => { for (let u = u0 + 0.6; u < u1; u += 3) for (let v = v0 + 0.6; v < v1; v += 3) { const p = m.circle(spot2(a, u, v), 0.18, 4); m.solid(p, -1, p, 1.9, DARKER); } a.box(u0, u1, v0, v1, 1.7, 2.1, FLOOR); a.box(u0 + 0.8, u1 - 0.8, v0 + 0.8, v1 - 0.8, 2.1, top, TEAK); };
  const skirt = (u0, u1, v0, v1, z, k, top, color = ROOF) => m.solid([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => spot2(a, u, v)), z, [[u0 + k, v0 + k], [u1 - k, v0 + k], [u1 - k, v1 - k], [u0 + k, v1 - k]].map(([u, v]) => spot2(a, u, v)), top, color);
  block(-19, 7, -9, 9, 5.6); block(-19, -2, -17, -9, 5.4);
  skirt(-20.2, 8, -10.2, 10.2, 5.2, 5.6, 8.4); a.box(-13.6, 1.4, -3.6, 3.6, 8.2, 9.4, TEAK); a.prism([[-4.6, 9.2], [4.6, 9.2], [0, 11.6]], -14.6, 2.4, ROOF, TEAK);
  { const w = axis(m, spot2(a, -10.5, -13), 0); w.prism([[-8.8, 5.1], [8.8, 5.1], [0, 8.4]], -5, 5.4, ROOF, TEAK); w.prism([[-4, 7.4], [4, 7.4], [0, 10]], -4.6, 4.2, ROOF, TEAK); w.panel(5.46, 1, [[-6.6, 5.4], [6.6, 5.4], [0, 7.8]], DARKER); }
  for (let u = -16.5; u <= 5; u += 2.7) a.window(u, 8.25, 1, 0.7, 2.9, 4.8, DARKER);
  for (let v = -6.6; v <= 6.7; v += 2.6) a.panel(-18.25, -1, [[v - 0.7, 2.9], [v + 0.7, 2.9], [v + 0.7, 4.8], [v - 0.7, 4.8]], DARKER);
  for (const v of [4.9, -4.9]) {
    for (const u of [8.2, 11.4, 14.6]) for (const s of [-2.3, 2.3]) { const p = m.circle(spot2(a, u, v + s), 0.2, 6); m.solid(p, -1, p, 4.4, DARKER); }
    a.box(6.4, 15, v - 2.6, v + 2.6, -1, 0.35, "#a5563d"); for (let i = 0; i < 6; i++) a.box(7 + i * 0.4, 7.6 + i * 0.4, v - 1.3, v + 1.3, 0.3, 2 - i * 0.28, FLOOR);
    a.prism([[v - 3.8, 4], [v + 3.8, 4], [v, 6.6]], 6, 15.8, ROOF, TEAK);
    const c = spot2(a, 10.6, v), R = [[5, 2.7], [6.8, 2.05], [8.2, 1.5], [9.4, 1.05], [10.4, 0.7]];
    R.forEach(([z, w], i) => { const n = R[i + 1]?.[1] ?? 0.4; tower(m, c, 4, 0, [[z, sq(w * 0.72), TEAK], [z + 0.62, sq(w * 0.72), TEAK], [z + 0.621, sq(w), ROOF], [z + 1.25, sq(n * 0.8), ROOF], [(R[i + 1]?.[0] ?? 11.6) + 0.05, sq(n * 0.72), TEAK], [(R[i + 1]?.[0] ?? 11.6) + 0.06, sq(n * 0.72), TEAK]]); });
    tower(m, c, 8, 0, [[11.6, 0.35, GOLD], [12.4, 0.2, DEEP], [12.6, 0.32, GOLD], [13, 0.1, GOLD], [14.6, 0.03, GOLD], [14.61, 0.03, GOLD]]);
  }
  m.save("w1226068525", "Wat Chom Sawan", "The teak hall stands on outlines from Overture. That it faces north is read from the light in the photos, the side wing and open satellite pictures. The heights, about 14.6 m for the spires, and the colors are estimated from the open photos จอมสวรรค์ (1).JPG, จอมสวรรค์ (2).JPG, จอมสวรรค์2.jpg and Kor11.jpg on Wikimedia Commons, which show the front. The temple's old Burmese chedi is left out, because its exact place isn't known.");
}

// Wat Luang: the white chedi with elephants on its terrace, and the hall beside it.
{
  const m = model([18.144908, 100.136885]), T = rad(31), PLASTER = "#e2ddd2", WORN = "#c9c3b6", a4s = sides(m, [0, 0], T);
  tower(m, [0, 0], 4, T, [[-1, sq(8.2), WORN], [0.5, sq(7.9), PLASTER], [2.3, sq(7.3), WORN], [2.6, sq(7.5), PLASTER], [3, sq(7.5), PLASTER], [3.001, sq(7.1), WORN], [3.002, sq(7.1), WORN]]);
  for (const s of a4s) {
    s.box(7.2, 7.5, -7.5, 7.5, 2.6, 3.4, PLASTER); for (const v of [-7.3, 7.3]) { const p = spot2(s, 7.3, v); tower(m, p, 4, T, [[2.6, 0.5, PLASTER], [4, 0.45, WORN], [4.3, 0.1, PLASTER], [4.31, 0.1, PLASTER]]); }
    for (let i = 0; i < 9; i++) s.box(7 + i * 0.32, 7.6 + i * 0.32, -1.2, 1.2, -1, 2.9 - i * 0.31, "#b48a57");
    for (const v of [-1.6, 1.6]) { s.prism([[v - 0.3, -1], [v + 0.3, -1], [v + 0.3, 1.6], [v - 0.3, 1.6]], 7.2, 9.9, WORN); s.box(9.5, 10.1, v - 0.32, v + 0.32, -1, 2.5, "#7d6d5c"); }
    s.box(4.2, 5.35, -0.8, 0.8, 3, 5.6, PLASTER); s.panel(5.38, 1, [[-0.5, 3.3], [0.5, 3.3], [0.5, 4.8], [0, 5.4], [-0.5, 4.8]], "#5b4d3f"); s.box(5.36, 5.5, -0.2, 0.2, 3.4, 4.7, GOLD); s.prism([[-1, 5.6], [1, 5.6], [0, 6.8]], 4, 5.4, WORN);
  }
  const R = []; for (let i = 0; i < 6; i++) { const z = 3 + i * 1.08, r = 5.1 - i * 0.68; R.push([z, r, PLASTER], [z + 0.72, r - 0.12, WORN], [z + 0.9, r + 0.08, PLASTER]); }
  tower(m, [0, 0], 8, 0, [...R, [9.5, 1.35, WORN], [9.8, 1.4, GOLD], [10.7, 0.95, BRIGHT], [11, 1, DEEP], [11.2, 0.75, GOLD], [12.8, 0.25, BRIGHT], [13, 0.12, GOLD], [15, 0.03, GOLD], [15.01, 0.03, GOLD]]);
  for (const [u, v] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const e = axis(m, spot2(a4s[0], u * 4.1, v * 4.1), T + Math.atan2(v, u)); e.box(-0.9, 0.9, -0.5, 0.5, 3.6, 4.7, WORN); e.box(0.7, 1.4, -0.35, 0.35, 4, 5, WORN); e.box(1.3, 1.6, -0.13, 0.13, 3.1, 4.4, WORN); for (const [x, y] of [[-0.6, -0.3], [-0.6, 0.3], [0.6, -0.3], [0.6, 0.3]]) e.box(x - 0.18, x + 0.18, y - 0.18, y + 0.18, 3, 3.7, WORN); }
  const h = axis(m, m.spot([18.145028, 100.137073]), rad(30.8)); h.m = m;
  hall(h, { half: 11.6, w: 6.4, wall: 0, steps: [[13.4, 9.6, 4.6], [10, 10.6, 5.6]], base: 0.9, tile: "#8f3a33", trim: "#7b5a44", horn: "#8a6a4a", white: WHITE, front: "#a27a45", door: "#7c4a2c" });
  m.save("w1491381436", "Wat Luang", "The outlines are OpenStreetMap's. The terrace, which is wider than the outline, the chedi's steps, its height of about 15 m, the hall, about 11 m, and the colors are estimated from the open photos วัดหลวง.jpg, วัดหลวง..jpg, 4.วัดหลวง.JPG, วัดหลวง....jpg and Wat luang pagoda.jpg on Wikimedia Commons.", ["w1230420579"]);
}

// Wat Phra That Chom Chaeng: the golden chedi and the standing Buddha beside it.
{
  const m = model([18.076155, 100.192283]), T = rad(-25);
  tower(m, [0, 0], 4, T, [[-3, sq(7.2), DEEP], [1, sq(7.1), GOLD], [2.6, sq(6.9), "#e3a92a"], [4.2, sq(6.8), GOLD], [4.6, sq(7), BRIGHT], [5.4, sq(7), DEEP], [5.6, sq(6.2), GOLD], [6.6, sq(6.1), BRIGHT], [7, sq(6.3), DEEP], [7.4, sq(5), DEEP], [7.41, sq(5), DEEP]]);
  const R = []; for (let i = 0; i < 9; i++) { const z = 7.2 + i * 1.5, r = 5.5 - i * 0.47; R.push([z, r, GOLD], [z + 1.05, r - 0.1, DEEP], [z + 1.2, r + 0.1, BRIGHT]); }
  tower(m, [0, 0], 8, 0, [...R, [20.7, 1.3, GOLD], [21.4, 1.1, DEEP], [21.6, 1.2, BRIGHT], [22.2, 0.9, DEEP], [22.4, 0.95, GOLD], [25.4, 0.3, BRIGHT], [25.7, 0.14, GOLD], [29, 0.04, GOLD], [29.01, 0.04, GOLD]]);
  for (const s of sides(m, [0, 0], T)) for (const v of [-5.2, 5.2]) { const p = spot2(s, 5.6, v); tower(m, p, 4, T, [[5.4, 0.8, GOLD], [7.6, 0.7, BRIGHT], [8.4, 0.05, GOLD], [8.41, 0.05, GOLD]]); }
  // The Buddha: one hand raised, a gold robe over a white body, under a parasol.
  const c = [5.6, -11], b = axis(m, c, rad(-65)), SKIN = "#eeebe4", ROBE = "#dba53a", FOLD = "#b9832a";
  b.box(-1.8, 1.8, -2.2, 2.2, -3, 1.2, "#b98a3a"); 
  round(m, b, [[1.2, 0, 0, 1.15, 1.6], [2, 0, 0, 1, 1.35], [4.8, 0, 0, 1, 1.4], [6.6, 0, 0, 0.95, 1.3], [8.4, 0, 0, 1.05, 1.55], [9.6, 0, 0, 0.95, 1.75]], ROBE); round(m, b, [[9.6, 0, 0, 0.95, 1.75], [10.2, 0, 0, 0.65, 1.2], [10.5, 0.05, 0, 0.4, 0.45], [10.9, 0.05, 0, 0.4, 0.42]], SKIN);
  round(m, b, [[10.8, 0.1, 0, 0.45, 0.45], [11.2, 0.12, 0, 0.68, 0.62], [12, 0.1, 0, 0.7, 0.66], [12.5, 0, 0, 0.55, 0.52]], SKIN); round(m, b, [[12.05, -0.05, 0, 0.74, 0.72], [12.6, -0.05, 0, 0.6, 0.58], [12.9, -0.05, 0, 0.3, 0.3], [13.3, -0.05, 0, 0.08, 0.08]], "#2f2c2b");
  for (const v of [-0.5, 0, 0.5]) b.box(1, 1.12, v - 0.06, v + 0.06, 2, 7.6, FOLD); 
  round(m, b, [[4.9, 0.1, -1.75, 0.28, 0.22], [5.6, 0.1, -1.75, 0.35, 0.28], [9.5, 0, -1.6, 0.45, 0.4]], SKIN, 8); round(m, b, [[7, 0.2, 1.7, 0.5, 0.45], [9.5, 0, 1.55, 0.45, 0.42]], ROBE, 8); round(m, b, [[7, 0.5, 1.6, 0.5, 0.35], [7.6, 1, 1.4, 0.4, 0.3], [8.7, 1.15, 1.15, 0.3, 0.3], [9.4, 1.2, 1.1, 0.12, 0.28]], SKIN, 8);
  b.box(-1.6, -1.4, -0.1, 0.1, 1, 13.8, DEEP); tower(m, spot2(b, -0.4, 0), 14, 0, [[13.4, 2, "#5a3a22"], [14.1, 2.05, DEEP], [14.4, 1.9, "#4a3524"], [15.2, 0.2, GOLD], [15.7, 0.05, GOLD], [15.71, 0.05, GOLD]]);
  m.save("w1491381433", "Wat Phra That Chom Chaeng", "The chedi's outline and height of 29 m are OpenStreetMap's. Its steps, the standing Buddha, about 13 m, and the colors are estimated from the open photos พระยืนวัดจอมแจ้ง.JPG, Stupa of Wat Phra That Chom Jang. DSCF6144.JPG and DSCF6145.JPG on Wikimedia Commons. The Buddha stands on a small outline from Overture beside the chedi, and that place is a guess.");
}
