// Landmarks of Kamphaeng Phet, in Thailand, as light 3D models: the ruins of Wat Phra Kaeo, Wat Phra That, Wat Chang Rop and Wat Phra Si Iriyabot, and the golden chedi of Wat Phra Borommathat.
// Spots are from OpenStreetMap, and from an open Sentinel-2 picture for the golden chedi. Layouts follow the plans on the temples' own signs. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each file.
// Run after "npm run new": node site/scripts/art/kamphaeng-phet.mjs GITHUB_USERNAME
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/kamphaeng-phet/", import.meta.url), out = new URL("buildings/", place);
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

const GOLD = "#d2a22c", BRIGHT = "#e2b843", DEEP = "#b58722", WHITE = "#ece9e2", SHADE = "#d6d2c9", TILE = "#b5633a", DARK = "#7c3f28";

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
const tree = (m, c, r, up, color = "#4f7038") => { const p = m.circle(c, 0.12, 4); m.solid(p, up - 1.6, p, up, "#6a5238"); ball(m, c, up + r * 0.6, r, color); };

/** A hall with its long side along the axis and roofs that step down toward both ends. */
function hall(a, { half, w, wall, steps, base, tile, trim, horn, white, front, door, pillars }) {
  a.box(-half - 1.4, half + 1.4, -w - 0.9, w + 0.9, -4, base, SHADE); a.box(-half, half, -w * 0.8, w * 0.8, base, steps[0][2] + (steps[0][1] - steps[0][2]) * 0.05, white);
  for (const [h, ridge, eave] of steps) a.roof({ u0: -h, u1: h, w, ridge, eave, tile, trim, horn });
  const [, ridge, eave] = steps[0];
  for (const d of [1, -1]) { a.gable(d * (half + 0.02), d, w * 0.97, ridge, eave, front); a.panel(d * (half + 0.08), d, [[-1.1, base], [1.1, base], [1.1, base + 3.3], [0, base + 4.3], [-1.1, base + 3.3]], door); for (let i = 0; i < 4; i++) a.box(Math.min(d * (half + 1.4 + i * 0.45), d * (half + 1.85 + i * 0.45)), Math.max(d * (half + 1.4 + i * 0.45), d * (half + 1.85 + i * 0.45)), -2, 2, -3, base - 0.25 - i * 0.28, "#b9aea2"); if (pillars) for (const v of [-0.7, -0.25, 0.25, 0.7]) { const p = m0(a, d * (half + 0.9), v * w); a.m.solid(p, base, p, eave + (ridge - eave) * 0.2, pillars); } }
  for (let u = -half + 2.6; u <= half - 2.4; u += 3.6) for (const s of [1, -1]) a.window(u, s * (w * 0.8 + 0.05), s, 0.55, base + 1.2, base + 3.2, "#6a3a28");
}
const m0 = (a, u, v) => a.m.circle(a.at(u, v).slice(0, 2), 0.38, 8);


const Q = Math.SQRT2, STUCCO = "#d3cbbb", LATERITE = "#976852", BRICK = "#ad7052", SHADOW = "#745649", WORN = "#c69a7c", TILES = "#a8402f";
const LEAF = ["#5c7c39", "#66873f", "#547334", "#6f9147"];
const chances = chance(29);
/** A larger tree, made of two rounded steps. */
const shade = (m, c, k) => { const t = m.circle(c, 0.25, 4), color = pick(LEAF, chances); m.solid(t, -1, t, k, "#5b4a35"); m.solid(m.circle(c, k * 0.75, 7), k * 0.8, m.circle(c, k, 7), k * 1.4, color); m.solid(m.circle(c, k, 7), k * 1.4, m.circle(c, k * 0.45, 7), k * 2.2, color); };
/** A low wall along a line of spots. */
const wall = (m, spots, half, high, color, low = -1) => { for (let i = 0; i + 1 < spots.length; i++) { const q = m.along(spots[i], spots[i + 1], half); m.solid(q, low, q, high, color); } };

/** A square laterite post, with a slightly smaller and lighter top. */
const post = (m, a, u, v, half, z0, z1, color = LATERITE) => { const at = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => a.at(u + x, v + y).slice(0, 2)); m.solid(at(half), z0, at(half * 0.88), z1, color); };
/** A square heap of steps: `list` holds [half width, half depth, bottom, top]. */
const steps = (a, u, v, list, colors = [LATERITE, BRICK]) => list.forEach(([w, d, z0, z1], i) => a.box(u - w, u + w, v - d, v + d, z0, z1, colors[i % colors.length], SHADOW));
/** A seated Buddha, seen from the front along `dir` (1 or -1 of u). */
const seated = (m, a, u, v, z, k, color = STUCCO) => { const c = a.at(u, v).slice(0, 2), up = (n) => z + n * k; const b = axis(m, c, a.turn ?? 0); m.solid(m.circle(c, 1.25 * k, 8), z, m.circle(c, 1.1 * k, 8), up(0.6), color); m.solid(m.circle(c, 0.72 * k, 8), up(0.6), m.circle(c, 0.85 * k, 8), up(1.9), color); m.solid(m.circle(c, 0.85 * k, 8), up(1.9), m.circle(c, 0.3 * k, 8), up(2.25), color); ball(m, c, up(2.7), 0.48 * k, color); m.solid(m.circle(c, 0.2 * k, 6), up(3.05), m.circle(c, 0.05 * k, 6), up(3.6), color); };
/** A ruined bell chedi of brick on a square foot. `r` is half the foot's width, and `h` its height. */
const bell = (m, a, u, v, r, h, eight = false) => {
  const c = a.at(u, v).slice(0, 2), T = a.turn, z = (n) => n * h, R = (n) => n * r;
  tower(m, c, 4, T, [[-1, R(1) * Q, LATERITE], [z(0.09), R(1) * Q, SHADOW], [z(0.092), R(0.88) * Q, BRICK], [z(0.17), R(0.84) * Q, SHADOW], [z(0.175), R(0.7) * Q, SHADOW]]);
  tower(m, c, eight ? 8 : 16, T, [[z(0.17), R(0.86), WORN], [z(0.23), R(0.84), SHADOW], [z(0.235), R(0.8), BRICK], [z(0.29), R(0.76), SHADOW], [z(0.295), R(0.71), WORN], [z(0.33), R(0.69), SHADOW]]);
  tower(m, c, 16, T, [[z(0.33), R(0.66), BRICK], [z(0.37), R(0.63), SHADOW], [z(0.375), R(0.6), LATERITE], [z(0.41), R(0.57), SHADOW], [z(0.415), R(0.54), BRICK], [z(0.45), R(0.51), SHADOW], [z(0.455), R(0.47), BRICK], [z(0.53), R(0.41), WORN], [z(0.6), R(0.38), BRICK], [z(0.65), R(0.33), SHADOW], [z(0.68), R(0.23), SHADOW]]);
  tower(m, c, 4, T, [[z(0.665), R(0.2) * Q, BRICK], [z(0.72), R(0.2) * Q, WORN], [z(0.73), R(0.14) * Q, SHADOW]]);
  tower(m, c, 12, T, [[z(0.72), R(0.15), BRICK], [z(0.765), R(0.24), WORN], [z(0.78), R(0.24), WORN], [z(0.79), R(0.17), WORN], [z(0.86), R(0.13), SHADOW], [z(0.93), R(0.08), WORN], [z(1), R(0.03), WORN]]);
};
const line = (m, at, deg) => { const a = axis(m, at, (deg * PI) / 180); a.m = m; a.turn = (deg * PI) / 180; return a; };

// Wat Phra Kaeo: a row of ruins inside the old city, with a bell chedi, three white Buddhas in front of it and a great platform.
{
  const m = model([16.48839, 99.51775]), a = line(m, [0, 0], -21);
  // The bell chedi on its high foot, with a niche for a lion in every side, and the posts of the hall east of it.
  const CU = 33.6, CV = -2; steps(a, CU, CV, [[8.4, 8.4, -1, 0.9], [7.2, 7.2, 0.9, 2.1]]);
  { const c = a.at(CU, CV).slice(0, 2); tower(m, c, 24, a.turn, [[2.1, 6.3, WORN], [4, 6.1, SHADOW], [4.05, 5.5, LATERITE], [4.8, 5.1, SHADOW], [4.85, 4.7, BRICK], [5.6, 4.3, SHADOW], [5.65, 3.9, LATERITE], [6.4, 3.6, SHADOW], [6.45, 3.4, BRICK], [8.5, 2.9, WORN], [9.8, 2.7, BRICK], [10.6, 2.2, SHADOW], [10.7, 1.5, SHADOW]]); for (let i = 0; i < 24; i++) { const t = a.turn + ((i + 0.5) * PI) / 12, r = 6.24, w = 0.42, f = (s, z) => [c[0] + Math.cos(t) * r - Math.sin(t) * s, c[1] + Math.sin(t) * r + Math.cos(t) * s, z]; m.face([f(-w, 2.3), f(w, 2.3), f(w, 3.2), f(0, 3.8), f(-w, 3.2)], "#35251f"); } tower(m, c, 4, a.turn, [[10.6, 1.2 * Q, BRICK], [11.5, 1.15 * Q, WORN], [11.6, 0.8 * Q, SHADOW]]); tower(m, c, 12, 0, [[11.5, 0.95, WORN], [11.9, 1.3, WORN], [12.1, 1, WORN], [13.6, 0.72, SHADOW], [15.3, 0.45, WORN]]); }
  a.box(44, 66, CV - 8, CV + 8, -1, 0.7, LATERITE, "#a5745c"); a.box(46, 52, CV - 3, CV + 3, 0.7, 2.1, BRICK, SHADOW);
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const tall = i === 0 ? 6.2 : i === 3 && s > 0 ? 4.6 : 1.3 + chances() * 1.6; post(m, a, 45.5 + i * 3.9, CV + s * 4.4, 0.55, 0.7, 0.7 + tall, tall > 4 ? WORN : LATERITE); post(m, a, 45.5 + i * 3.9, CV + s * 7.2, 0.45, 0.7, 1.5 + chances(), LATERITE); }
  // Two seated Buddhas and one lying in front, all in weathered white stucco, between low posts.
  a.box(2, 20, CV - 8, CV + 8, -1, 0.8, LATERITE, "#a5745c"); a.box(4, 16, CV - 6, CV + 6, 0.8, 1.5, BRICK, SHADOW);
  for (const v of [-3, 3]) seated(m, a, 7, CV + v, 1.5, 1.55);
  { const y = 13, body = (v0, v1, r0, r1) => { const P = a.at(y, CV + v0).slice(0, 2), W = a.at(y, CV + v1).slice(0, 2); m.solid(m.along(P, W, r0), 1.5, m.along(P, W, r1 * 0.5), 1.5 + r0 * 1.7, STUCCO); }; body(-5, -1, 0.55, 0.4); body(-1.2, 2.4, 0.85, 0.7); ball(m, a.at(y, CV + 3.5).slice(0, 2), 2.7, 0.75, STUCCO); a.box(y - 0.6, y + 0.6, CV + 2.9, CV + 4.3, 1.5, 2.1, LATERITE); }
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) post(m, a, 3 + i * 4, CV + s * 7.2, 0.5, 0.8, 1.8 + chances() * 2.6, chances() > 0.5 ? WORN : LATERITE);
  // The great platform with one seated Buddha left on top, and the stepped ruin beside it.
  steps(a, -36, CV, [[19, 11, -1, 1], [18.2, 10.3, 1, 1.5], [18.6, 10.6, 1.5, 2.6], [10, 7, 2.6, 3.5], [8.6, 5.8, 3.5, 4.6]]); a.box(-18, -16, CV - 2, CV + 2, -1, 1.6, WORN, SHADOW); seated(m, a, -34, CV, 4.6, 1.15, "#8a5a45"); steps(a, -47, CV, [[5.6, 5.6, 2.6, 4.2], [4.4, 4.4, 4.2, 5.7], [3.3, 3.3, 5.7, 7], [2, 2, 7, 7.7]]);
  // Chedi Chang Phueak in the west, the ring of small ruins, and the low wall of upright stones.
  steps(a, -83, -1.8, [[6.2, 6.2, -1, 1.3], [5.4, 5.4, 1.3, 2.6], [4, 4, 2.6, 4.2], [3, 3, 4.2, 5.6]]); tower(m, a.at(-83, -1.8).slice(0, 2), 12, 0, [[5.6, 2.5, BRICK], [7, 2, SHADOW], [7.6, 1, SHADOW]]);
  for (const [x, y, r] of [[43, -17, 3.6], [90, -38, 3.6], [25, -26, 2.8], [18, -31, 2.4], [12, -25, 3.8], [13, -40, 3.8], [3, -19, 2.2], [-3.5, -16, 2.2], [-11, -13.5, 1.9], [-28, -10, 2], [-25, 7, 3], [-28, 14, 3], [-46, -14, 3], [-51, 22, 4.4], [-83, 42, 2.4], [-68, 40, 2.4], [-94, 28, 1.9]]) { const c = [x, y], b = line(m, c, -21); steps(b, 0, 0, [[r, r, -1, 0.8], [r * 0.8, r * 0.8, 0.8, 1.5], [r * 0.55, r * 0.55, 1.5, 2.3 + chances() * 0.8]]); }
  for (const [p, q] of [[[-98, 17], [76, 17]], [[-98, -34], [76, -34]], [[-98, -34], [-98, 17]], [[76, -34], [76, 17]]]) { const P = a.at(...p), W = a.at(...q), l = Math.hypot(W[0] - P[0], W[1] - P[1]); for (let s = 0; s < l; s += 3.4) { const k = (s + 1.3) / l, o = 1.3 / l, f = (t) => [P[0] + (W[0] - P[0]) * t, P[1] + (W[1] - P[1]) * t]; if (chances() > 0.12) wall(m, [f(k - o), f(k + o)], 0.35, 0.7 + chances() * 0.5, LATERITE); } }
  m.save("n12784783296", "Wat Phra Kaeo", `Drawn in code by site/scripts/art/kamphaeng-phet.mjs. OpenStreetMap has the spots of two chedis. The height of about 15 m, the shapes and the colors are estimated from "วัดพระแก้ว จังหวัดกำแพงเพชร 4.jpg", "Kamphaeng Phet03.JPG" and "Kamphaeng Phet01.JPG" on Wikimedia Commons. The great platform, the three Buddhas and the wall stand only roughly in their places.`, ["w1428629951", "w1544020008"]);
}

// Wat Phra That: a tall brick bell chedi inside a gallery of laterite posts, with a hall and a smaller chedi in front.
{
  const m = model([16.48751, 99.52032]), a = line(m, [-14, 6], -21);
  a.box(-15, 15, -15, 15, -1, 0.6, LATERITE, "#a5745c"); a.box(-11.4, 11.4, -11.4, 11.4, 0.6, 0.62, "#7f8a4c"); bell(m, a, 0, 0, 8.2, 18, true);
  for (let i = -6; i <= 6; i++) for (const s of [1, -1]) { post(m, a, i * 2.2, s * 13.2, 0.3, 0.6, 1.6 + chances() * 1.5); if (Math.abs(i) < 6) post(m, a, s * 13.2, i * 2.2, 0.3, 0.6, 1.6 + chances() * 1.5); }
  a.box(17, 43, -8, 8, -1, 0.5, LATERITE, "#a5745c"); for (let i = 0; i < 7; i++) for (const v of [-6.4, -2.9, 2.9, 6.4]) post(m, a, 19 + i * 3.7, v, 0.6, 0.5, 1.2 + chances() * 1.3); a.box(18, 23, -2.2, 2.2, 0.5, 1.6, BRICK, SHADOW);
  const b = line(m, [26.7, -30.5], -21); bell(m, b, 0, 0, 5.4, 13);
  m.save("n4133355890", "Wat Phra That", `Drawn in code by site/scripts/art/kamphaeng-phet.mjs. OpenStreetMap has the spots and the width of both chedis. The heights, about 18 and 13 m, the shapes and the colors are estimated from "วัดพระธาตุ จังหวัดกำแพงเพชร 1.jpg", "วัดพระธาตุ จังหวัดกำแพงเพชร 2.jpg" and "Wat Phra That (Kamphaeng Phet) 05.JPG" on Wikimedia Commons. How far the hall and the gallery reach is made up.`, ["w1428629952", "w1428629953"]);
}

// Wat Chang Rop, "the temple surrounded by elephants": a square base of laterite with 68 elephants, and the round foot of a chedi that has lost its top.
{
  const m = model([16.50291, 99.50976]), a = line(m, [0, 0], -13), H = 15.5, WHITE = "#cfc4b0", RED = "#8d5a47";
  steps(a, 0, 0, [[H + 2.2, H + 2.2, -1, 0.9], [H + 1.5, H + 1.5, 0.9, 1.9], [H + 0.7, H + 0.7, 1.9, 2.9], [H - 0.9, H - 0.9, 2.9, 5.9], [H - 0.2, H - 0.2, 5.9, 6.5], [H - 0.6, H - 0.6, 6.5, 7.1]], [LATERITE, BRICK, LATERITE, SHADOW, BRICK, LATERITE]);
  /** The front half of an elephant, standing out of the wall: two legs, a chest and a head with a trunk. */
  const elephant = (s, v, color) => { s.box(H - 1, H + 0.25, v - 0.52, v - 0.14, 2.9, 4.4, color); s.box(H - 1, H + 0.25, v + 0.14, v + 0.52, 2.9, 4.4, color); s.box(H - 1, H + 0.35, v - 0.55, v + 0.55, 4.4, 5.2, color); const c = s.at(H + 0.35, v).slice(0, 2); ball(m, c, 5.35, 0.52, color); s.box(H + 0.6, H + 0.85, v - 0.13, v + 0.13, 4.3, 5.2, color); };
  for (let k = 0; k < 4; k++) {
    const s = line(m, [0, 0], -13 + k * 90);
    for (let i = 0; i < 8; i++) for (const d of [1, -1]) elephant(s, d * (2.5 + i * 1.6), chances() < (k === 0 ? 0.7 : 0.45) ? WHITE : RED);
    { const c = s.at(H - 0.4, H - 0.4).slice(0, 2), t = axis(m, c, s.turn + PI / 4); t.box(-0.2, 0.9, -0.5, 0.5, 2.9, 5.2, RED); ball(m, t.at(0.9, 0).slice(0, 2), 5.35, 0.52, RED); }
    // The stairs up the middle, through a small gate with a pointed roof.
    for (let i = 0; i < 12; i++) s.box(H - 2, H + 4.4 - i * 0.42, -1, 1, i ? i * 0.56 : -1, (i + 1) * 0.56, "#8b5e4b", "#a5745c"); for (const d of [1, -1]) s.prism([[d * 1.05 - 0.2, 0], [d * 1.05 + 0.2, 0], [d * 1.05 + 0.2, 7], [d * 1.05 - 0.2, 7]], H - 1.6, H - 0.2, LATERITE);
    if (k !== 1) { for (const d of [1, -1]) s.box(H - 2.2, H - 0.6, d * 1.2 - 0.35, d * 1.2 + 0.35, 6.7, 9.2, LATERITE); s.box(H - 2.4, H - 0.4, -1.7, 1.7, 9.2, 9.6, BRICK); tower(m, s.at(H - 1.4, 0).slice(0, 2), 4, s.turn, [[9.6, 1.15 * Q, LATERITE], [10.3, 0.8 * Q, SHADOW], [10.4, 0.65 * Q, BRICK], [11, 0.4 * Q, SHADOW], [11.1, 0.3 * Q, BRICK], [11.8, 0.05, BRICK]]); }
    { const c = s.at(H - 2.6, H - 2.6).slice(0, 2); tower(m, c, 4, s.turn, [[7.1, 1.2 * Q, BRICK], [8, 1 * Q, SHADOW], [8.1, 0.7 * Q, LATERITE], [8.7, 0.3 * Q, SHADOW]]); }
  }
  // The eight-sided and round foot of the lost bell, broken at the top.
  const c = a.at(0, 0).slice(0, 2); tower(m, c, 8, a.turn, [[7.1, 10.6, BRICK], [8.1, 10.4, SHADOW], [8.15, 9.7, WORN], [9.3, 9.5, SHADOW], [9.35, 9.2, SHADOW]]);
  tower(m, c, 24, a.turn, [[9.3, 9, LATERITE], [9.9, 8.7, SHADOW], [9.95, 8.2, BRICK], [10.5, 7.9, SHADOW], [10.55, 7.3, LATERITE], [11.1, 7, SHADOW], [11.15, 6.3, STUCCO], [11.6, 6.1, SHADOW], [11.65, 5.4, LATERITE], [12.2, 4.7, SHADOW]]);
  // The hall east of it, the pond where its stone was cut, and the row of small chedis in the south.
  steps(a, 37, 0, [[16, 8.6, -1, 0.8], [14.6, 7.4, 0.8, 1.7]]); a.box(24, 30, -3, 3, 1.7, 2.6, BRICK, SHADOW); for (let i = 0; i < 7; i++) for (const s of [1, -1]) post(m, a, 24.5 + i * 4.1, s * 4.4, 0.5, 1.7, i === 1 || i === 5 ? 6.4 : 2.6 + chances() * 1.6); for (let i = 0; i < 6; i++) for (const s of [1, -1]) post(m, a, 24 + i * 5, s * 9.4, 0.4, -1, 1.6 + chances() * 1.6);
  a.box(58, 82, -13, 13, -1, 0.3, LATERITE, LATERITE); a.box(59, 81, -12, 12, 0.3, 0.34, "#4c6a63"); 
  for (let i = 0; i < 9; i++) steps(a, -19 + i * 4.8, -23.5, [[1.7, 1.7, -1, 0.9], [1.3, 1.3, 0.9, 1.6], [0.7, 0.7, 1.6, 2.6]]); for (const [u, v] of [[-21, 19], [20.5, 20.5], [-20.5, -19.4], [21, -19.6]]) steps(a, u, v, [[2.2, 2.2, -1, 1], [1.7, 1.7, 1, 1.9], [0.9, 0.9, 1.9, 3.2]]);
  a.box(62, 74, 42, 51, -1, 0.7, LATERITE, "#a5745c"); for (let i = 0; i < 4; i++) for (const v of [43.6, 49.4]) post(m, a, 63.5 + i * 3, v, 0.35, 0.7, 2.6);
  m.save("n739820312", "Wat Chang Rop", `Drawn in code by site/scripts/art/kamphaeng-phet.mjs. The base's width of 31 m, the 68 elephants and the layout are from the temple's own sign, in "Wat Chang Rob sign 3.JPG" on Wikimedia Commons. The heights, about 12 m at most, the shapes and the colors are estimated from "Wat Chang Rob 1.JPG", "Wat Chang Rob 5.JPG" and "ด้านหน้าวัดช้างรอบ.jpg" there. Which elephants still have white stucco is made up.`);
}

// Wat Phra Si Iriyabot: a brick tower that once held four Buddhas, standing, walking, sitting and lying. The standing one still looks west.
{
  const m = model([16.50124, 99.51457]), a = line(m, [-9.9, -3], 7), PALE = "#d9d2c4";
  steps(a, 0, 0, [[20, 19.5, -1, 1.1], [19.2, 18.7, 1.1, 1.8]], [LATERITE, LATERITE]); steps(a, 0, 0, [[12.5, 7, 1.8, 2.6], [7, 12.5, 1.8, 2.6]]); a.box(-6.4, 6.4, -6.4, 6.4, 2.6, 3.2, BRICK, SHADOW);
  // The four walls lean in, with broken tops. Each side has a hollow, and the one in the west holds the standing Buddha.
  for (let k = 0; k < 4; k++) {
    const s = line(m, a.at(0, 0).slice(0, 2), 187 + k * 90), top = [13.4, 11, 12.4, 9.6][k], g = (u, v, z) => s.at(u, v, z), W = 5.4;
    const edge = [[-W, 3.2], [-W, top * 0.55], [-W * 0.82, top * 0.7], [-W * 0.72, top * 0.86], [-W * 0.4, top * 0.97], [0, top], [W * 0.42, top * 0.96], [W * 0.68, top * 0.84], [W * 0.86, top * 0.68], [W, top * 0.52], [W, 3.2]], lean = (z) => 5.4 - (z - 3.2) * 0.13, deep = (z) => lean(z) - 1.9;
    for (let i = 0; i < edge.length - 1; i++) { const [v0, z0] = edge[i], [v1, z1] = edge[i + 1]; if (v0 === v1) continue; const dv = (v) => (Math.abs(v) < W * 0.75 ? deep : lean), f = (v, z) => g(dv(v)(z), v, z); m.face([f(v0, 3.2), f(v1, 3.2), f(v1, z1), f(v0, z0)], i % 2 ? BRICK : WORN); m.face([f(v0, z0), f(v1, z1), g(2.6, v1 * 0.8, z1), g(2.6, v0 * 0.8, z0)], SHADOW); m.face([g(2.5, v1 * 0.8, 3.2), g(2.5, v0 * 0.8, 3.2), g(2.5, v0 * 0.8, z0), g(2.5, v1 * 0.8, z1)], SHADOW); }
    for (const d of [1, -1]) s.box(3.3, 5.4, d * W - 0.7, d * W + 0.7, 3.2, top * 0.5, WORN, SHADOW);
    if (k === 0) { const u = 4.6, at = (v) => s.at(u, v).slice(0, 2); s.box(3, 5.8, -1.6, 1.6, 3.2, 3.9, LATERITE, SHADOW); for (const d of [1, -1]) m.solid(m.circle(at(d * 0.42), 0.34, 8), 3.9, m.circle(at(d * 0.45), 0.5, 8), 7, PALE); m.solid(m.circle(at(0), 0.95, 10), 6.6, m.circle(at(0), 0.85, 10), 8.4, PALE); m.solid(m.circle(at(0), 0.85, 10), 8.4, m.circle(at(0), 1.3, 10), 10.4, PALE); m.solid(m.circle(at(0), 1.3, 10), 10.4, m.circle(at(0), 0.4, 10), 11, PALE); m.solid(m.circle(at(1.45), 0.32, 6), 7.2, m.circle(at(1.4), 0.4, 6), 10.4, PALE); m.solid(m.circle(at(-1.45), 0.32, 6), 9, m.circle(at(-1.4), 0.4, 6), 10.4, PALE); m.solid(m.circle(at(0), 0.36, 8), 10.8, m.circle(at(0), 0.4, 8), 11.4, PALE); ball(m, at(0), 11.9, 0.68, PALE); }
    if (k === 3 || k === 1) s.box(3, 5.4, -3, 3, 3.2, 4.8, BRICK, SHADOW);
    for (const [u, v, h] of [[9.2, 4.6, 5], [9.2, -4.6, 3.4], [11.8, 4.6, 2.4], [11.8, -4.6, 4.4]]) post(m, s, u, v, 0.6, 1.8, 1.8 + h, h > 4 ? WORN : LATERITE); s.box(18.6, 21, -2, 2, -1, 0.9, WORN, SHADOW);
  }
  // The hall in the east on its long base with round ends, and the wall of upright stones around the temple.
  { const p = [[18, -13], [54, -13], [58, -10], [60, -5], [60, 5], [58, 10], [54, 13], [18, 13]], f = (k, c = 38) => p.map(([u, v]) => a.at(c + (u - c) * k, v * k).slice(0, 2)); m.solid(f(1), -1, f(1), 1.2, LATERITE); m.solid(f(0.94), 1.2, f(0.93), 1.9, BRICK); a.box(24, 51, -8, 8, 1.9, 2.7, LATERITE, "#a5745c"); a.box(26, 32, -3, 3, 2.7, 4, BRICK, SHADOW); for (let i = 0; i < 7; i++) for (const v of [-6.6, -3.4, 3.4, 6.6]) post(m, a, 25.5 + i * 4, v, 0.55, 2.7, 3.4 + chances() * 2.4); a.box(59, 62, -2.4, 2.4, -1, 1, WORN, SHADOW); }
  for (const [p, q] of [[[-101, 58], [69, 58]], [[-101, -72], [69, -72]], [[-101, -72], [-101, 58]], [[69, -72], [69, -10]], [[69, -4], [69, 58]]]) { const P = a.at(...p), W = a.at(...q), l = Math.hypot(W[0] - P[0], W[1] - P[1]); for (let s = 0; s < l; s += 5) { const f = (t) => [P[0] + (W[0] - P[0]) * t, P[1] + (W[1] - P[1]) * t]; if (chances() > 0.1) wall(m, [f(s / l), f(Math.min(1, (s + 4.2) / l))], 0.4, 1 + chances() * 0.4, LATERITE); } }
  m.save("n739818593", "Wat Phra Si Iriyabot", `Drawn in code by site/scripts/art/kamphaeng-phet.mjs. The layout follows the plan on the temple's own sign, in "Wat Phra Si Iriyabot (Kamphaeng Phet) 03.JPG" on Wikimedia Commons, set on OpenStreetMap's paths. The heights, about 13 m for the walls and 9 m for the Buddha, are estimated from "Wat Phra Si lriyabot5.jpg", "Kamphaeng Phet12.JPG" and "วัดพระสี่อิริยาบถด้านหลัง.jpg" there. How the other three sides look is partly made up.`);
}

// Wat Phra Borommathat at Nakhon Chum, across the river: a golden Burmese chedi on a white foot, between two halls with red roofs.
{
  const m = model([16.479681, 99.510475]), a = line(m, [0, 0], -7), T = a.turn;
  const sq = (rings) => tower(m, [0, 0], 4, T, rings.map(([z, r, color]) => [z, r * Q, color]));
  sq([[-1, 18.2, "#e4e3de"], [0.9, 18, "#cfcdc6"], [1, 17.4, "#e9e8e3"], [2, 17.2, "#cfcdc6"], [2.1, 16.4, "#ecebe6"], [3, 16.2, "#d8d6ce"], [3.05, 14.2, GOLD], [4.2, 14, BRIGHT], [4.3, 13.2, GOLD], [6.4, 12.4, DEEP], [6.5, 11.8, BRIGHT], [7.4, 11.5, GOLD], [7.5, 10.7, GOLD], [9.6, 9.9, DEEP], [9.7, 9.3, BRIGHT], [10.5, 9, GOLD], [10.6, 8.3, GOLD], [12.4, 7.6, DEEP], [12.5, 7.1, BRIGHT], [13.4, 6.8, GOLD], [13.5, 6.2, GOLD]]);
  for (let k = 0; k < 4; k++) {
    const s = line(m, [0, 0], -7 + k * 90), niche = (r, v, z, w, h) => { s.box(r - 2.4, r, v - w, v + w, z, z + h, BRIGHT, GOLD); s.prism([[v - w * 1.25, z + h], [v + w * 1.25, z + h], [v, z + h + w * 1.7]], r - 2.4, r + 0.12, "#e8d28a"); s.panel(r + 0.05, 1, [[v - w * 0.55, z + 0.1], [v + w * 0.55, z + 0.1], [v + w * 0.55, z + h * 0.75], [v, z + h * 1.15], [v - w * 0.55, z + h * 0.75]], "#5a3a16"); };
    niche(14.2, 0, 3.05, 1.7, 3.6); niche(11.9, 5, 6.5, 0.85, 1.7); niche(11.9, -5, 6.5, 0.85, 1.7); niche(9.3, 0, 9.7, 0.85, 1.7);
    // The stepped corners that climb to the bell.
    for (let i = 0; i < 4; i++) { const r = [13, 10.6, 8.2, 6.4][i], z = [3.05, 6.5, 9.7, 12.5][i]; s.box(r - 1.5, r + 0.45, r - 1.5, r + 0.45, z, z + 3, i % 2 ? GOLD : BRIGHT, DEEP); }
    for (let i = -7; i <= 7; i++) { const c = s.at(20.4, i * 2.8).slice(0, 2); m.solid(m.circle(c, 0.09, 5), -1, m.circle(c, 0.09, 5), 1.3, "#d8c98f"); } s.box(20.35, 20.45, -20.4, 20.4, 0.9, 1.1, "#d8c98f");
  }
  tower(m, [0, 0], 24, T, [[13.4, 6.6, BRIGHT], [14.2, 6.4, GOLD], [14.3, 5.9, BRIGHT], [15.2, 5.7, DEEP], [15.3, 5.3, GOLD], [16.4, 4.9, "#e8d28a"], [17.7, 4.5, "#e8d28a"], [17.8, 4.4, GOLD], [19.2, 3.6, DEEP], [19.3, 3.5, BRIGHT], [19.9, 3.2, DEEP], [20, 3.05, GOLD], [20.7, 2.75, DEEP], [20.8, 2.6, BRIGHT], [21.5, 2.3, DEEP], [21.6, 2.2, GOLD], [22.4, 1.9, DEEP], [22.5, 1.8, BRIGHT], [23.4, 1.5, DEEP], [23.5, 1.4, GOLD], [25, 1.05, BRIGHT], [27, 0.95, GOLD], [28.6, 0.8, GOLD]]);
  tower(m, [0, 0], 10, 0, [[28.4, 0.9, BRIGHT], [29, 1.7, GOLD], [29.4, 1.4, BRIGHT], [30.2, 1.35, GOLD], [30.6, 0.9, BRIGHT], [31.6, 0.6, GOLD], [32.6, 0.3, BRIGHT], [34.8, 0.03, GOLD]]);
  // The two halls beside it, the pillar with a golden bird, and pots of trees along the fence.
  const red = { tile: TILES, trim: "#7e2f24", horn: GOLD, white: "#efe6d2", front: "#4d6f8f", door: "#7a2420" };
  { const e = line(m, [29, -4.4], 83); hall(e, { ...red, half: 13.5, w: 5.4, base: 1, steps: [[15.4, 7.2, 5], [11, 8.4, 6.4]] }); const w = line(m, [-36.6, 7.6], 83); hall(w, { ...red, half: 14, w: 3.4, base: 0.6, steps: [[15.4, 4.4, 3.6]] }); }
  for (const s of [1, -1]) { const c = a.at(s * 23, -23).slice(0, 2); tower(m, c, 6, 0, [[-1, 0.8, "#e4e3de"], [1.4, 0.7, "#e4e3de"], [1.5, 0.3, GOLD], [8.4, 0.24, GOLD], [8.5, 0.6, BRIGHT], [8.8, 0.5, BRIGHT]]); ball(m, c, 9.4, 0.55, GOLD); }
  for (const [u, v] of [[-14, 25], [0, 26], [14, 25], [-15, -26], [15, -27], [-24, 22], [-25, -12]]) shade(m, a.at(u, v).slice(0, 2), 1.6 + chances() * 0.7);
  m.save("w530434055", "Wat Phra Borommathat", `Drawn in code by site/scripts/art/kamphaeng-phet.mjs. The map lacks the chedi, so its spot and width of about 28 m are from an open Sentinel-2 satellite picture, which is only good to a few meters. The halls follow outlines from the Overture Maps Foundation. The height of about 35 m, the shapes and the colors are estimated from "วัดพระบรมธาตุนครชุม.jpg", "พระบรมธาตุนครชุม.jpg" and "Phra Nakhon Chum.jpg" on Wikimedia Commons.`);
}

// The map fills the forest with trees and doesn't know the ruins, so the trees that would grow through them go. Each piece is [middle, turn, west, east, south, north] in meters. This needs the finished map, so run the script again after "npm run new".
if (existsSync(new URL("trees.bin", place))) {
  const { center } = JSON.parse(readFileSync(new URL("place.json", place))), file = new URL("trees.bin", place), b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), kept = [], KX = 111320 * cos((center[0] * PI) / 180);
  const CLEAR = [[[16.50291, 99.50976], [0, 0], -13, -50, 88, -29, 26], [[16.50291, 99.50976], [0, 0], -13, 57, 79, 26, 56], [[16.50124, 99.51457], [-9.9, -3], 7, -46, 67, -25, 25], [[16.48839, 99.51775], [0, 0], -21, -98, 76, -33, 16], [[16.48751, 99.52032], [-14, 6], -21, -40, 60, -34, 20]];
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i] / 2, y = list[i + 1] / 2;
    if (!CLEAR.some(([[la, lo], [e, n], deg, u0, u1, v0, v1]) => { const p = x - (lo - center[1]) * KX - e, q = y - (la - center[0]) * 111320 - n, t = (deg * PI) / 180, u = p * cos(t) + q * sin(t), v = q * cos(t) - p * sin(t); return u > u0 && u < u1 && v > v0 && v < v1; })) kept.push(list[i], list[i + 1], list[i + 2]);
  }
  writeFileSync(file, Buffer.from(Int16Array.from(kept).buffer)); console.log(`Trees: ${(list.length - kept.length) / 3} taken away, ${kept.length / 3} kept`);
}
