// Draws the landmarks of Phetchabun as light 3D models. Run: node site/scripts/art/phetchabun.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named beside each one.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/phetchabun/", import.meta.url), out = new URL("buildings/", place);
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

// The great Buddha, which faces west to the road. Photos: PhetMahaThamm1.jpg, PhetMahaThamm2.jpg, PhetMahaThamm4.jpg. The base stands on OpenStreetMap's outline.
{
  const m = model([16.446394, 101.153347]), a = axis(m, [0, 0], (174.6 * PI) / 180), PINK = "#dfb09b", PALE = "#ecc8b6", FLOOR = "#cfa793", STEP = "#b06a4c", BRONZE = "#66503e", LIGHT = "#7a614b", STONE = "#cdb7a8";
  const base = (k, c) => [[-21.4 + k, -17.4], [-16.4, -22.6 + k], [16.4, -22.6 + k], [21.4 - k, -17.4], [21.4 - k, 17.4], [16.4, 22.6 - k], [-16.4, 22.6 - k], [-21.4 + k, 17.4]].map(([u, v]) => spot2(a, u, v));
  m.solid(base(0), -2, base(0), 7.1, PINK, FLOOR); m.solid(base(-0.3), 7.1, base(-0.3), 7.5, PALE, FLOOR);
  const edge = [[-21.4, -17.4], [-16.4, -22.6], [16.4, -22.6], [21.4, -17.4], [21.4, 17.4], [16.4, 22.6], [-16.4, 22.6], [-21.4, 17.4]];
  for (let i = 0; i < 8; i++) { const p = edge[i], q = edge[(i + 1) % 8]; if (i === 3) for (const s of [1, -1]) m.solid(m.along(spot2(a, 21.2, s < 0 ? -17.4 : 6.2), spot2(a, 21.2, s < 0 ? -6.2 : 17.4), 0.25), 7.4, m.along(spot2(a, 21.2, s < 0 ? -17.4 : 6.2), spot2(a, 21.2, s < 0 ? -6.2 : 17.4), 0.25), 8.5, PALE); else { const l = m.along(spot2(a, p[0] * 0.99, p[1] * 0.99), spot2(a, q[0] * 0.99, q[1] * 0.99), 0.25); m.solid(l, 7.4, l, 8.5, PALE); } }
  // The wide stairs, with a wall and a post on each side.
  for (let i = 0; i < 12; i++) a.box(21, 32 - i * 0.9, -5.2, 5.2, i ? i * 0.62 : -2, (i + 1) * 0.62, i % 2 ? STEP : "#bb7657");
  for (const s of [1, -1]) {
    const v = [Math.min(s * 5.2, s * 6.1), Math.max(s * 5.2, s * 6.1)], side = (x) => [a.at(32.6, x, -2), a.at(32.6, x, 1), a.at(21, x, 8.7), a.at(21, x, -2)], p = side(v[0]), q = side(v[1]);
    m.face(p.slice().reverse(), PINK); m.face(q, PINK); for (let i = 0; i < 3; i++) m.face([p[i], p[i + 1], q[i + 1], q[i]], i === 1 ? PALE : PINK);
    tower(m, spot2(a, 21, s * 5.7), 4, a4(5.4), [[7, 0.9, PALE], [11, 0.8, PALE], [11.4, 1.1, PINK], [12.4, 0.2, PINK], [12.5, 0.2, PINK]]);
    // The doors into the hall under the statue have golden gables.
    a.box(21, 24, s * 13.2 - 3.2, s * 13.2 + 3.2, -2, 3.4, "#8f6c50"); a.box(24, 24.1, s * 13.2 - 1.9, s * 13.2 + 1.9, -1, 2.8, "#4d3b30");
    a.prism([[s * 13.2 - 4.1, 3.2], [s * 13.2 + 4.1, 3.2], [s * 13.2, 6.3]], 21, 24.6, "#c3823f", GOLD);
    for (const w of [8.6, 18]) { const f = m.circle(spot2(a, 27.5, s * w), 0.1, 4); m.solid(f, -1, f, 8, WHITE); }
  }
  // The round base: a pale dome, then two golden steps of lotus petals.
  tower(m, [0, 0], 28, 0, [[7.4, 13.4, STONE], [9, 13.1, STONE], [10.6, 12, STONE], [11.3, 11.2, BRIGHT], [11.7, 11.4, GOLD], [12.9, 10.7, "#a5714a"], [13.6, 9.7, BRIGHT], [14, 8.3, "#a5714a"], [14.9, 7.9, GOLD], [15.6, 8.5, "#a5714a"], [17, 8.2, BRIGHT], [17.6, 8.6, GOLD], [18.5, 7.6, DEEP], [18.55, 7.6, DEEP]]);
  a.prism([[-3.4, 7.4], [3.4, 7.4], [3.2, 9.6], [1.6, 11.6], [0, 13.8], [-1.6, 11.6], [-3.2, 9.6]], 11, 14, "#eadfbd"); a.box(14, 14.2, -0.8, 0.8, 7.4, 11, GOLD);
  a.prism([[-2.2, 18.4], [-1.5, 15.6], [0, 13.9], [1.5, 15.6], [2.2, 18.4]], 7, 9, BRIGHT);
  // The statue: crossed legs, body, arms with the hands in the lap, head, crown and spire.
  const z = 18.5;
  round(m, a, [[z, 0.4, 0, 3.3, 5.7], [z + 0.7, 0.4, 0, 3.6, 6], [z + 1.5, 0.3, 0, 3.3, 5.7], [z + 2.2, 0, 0, 2.6, 4.7]], BRONZE, 18);
  for (const s of [1, -1]) round(m, a, [[z + 0.3, 1.9, s * 4.3, 1.3, 1.6], [z + 1.2, 1.9, s * 4.3, 1.5, 1.8], [z + 2.1, 1.7, s * 4.2, 0.9, 1.2]], LIGHT, 10);
  round(m, a, [[z + 1.8, -0.6, 0, 1.9, 2.4], [z + 3.4, -0.6, 0, 1.6, 2.1], [z + 5.4, -0.6, 0, 1.8, 2.6], [z + 6.5, -0.7, 0, 1.6, 3], [z + 7.2, -0.7, 0, 1.1, 1.9]], BRONZE, 14);
  round(m, a, [[z + 6.3, -0.7, 0, 1.85, 2.5], [z + 7, -0.7, 0, 1.5, 2.3], [z + 7.3, -0.7, 0, 0.9, 1.2]], GOLD, 14);
  for (const s of [1, -1]) { round(m, a, [[z + 2.2, 0.5, s * 3.4, 0.8, 0.75], [z + 4.4, -0.3, s * 3.2, 0.75, 0.75], [z + 6.4, -0.7, s * 2.9, 0.8, 0.8], [z + 7, -0.7, s * 2.5, 0.5, 0.6]], LIGHT, 8); round(m, a, [[z + 4.7, -0.3, s * 3.2, 0.95, 0.95], [z + 5.3, -0.4, s * 3.15, 0.95, 0.95]], GOLD, 8); const f = m.along(spot2(a, 0.6, s * 3.4), spot2(a, 2.6, s * 0.4), 0.55); m.solid(f, z + 2, f, z + 2.9, LIGHT); round(m, a, [[z + 2, 0.6, s * 3.4, 0.85, 0.85], [z + 2.6, 0.6, s * 3.4, 0.85, 0.85]], GOLD, 8); }
  round(m, a, [[z + 7.1, -0.7, 0, 0.75, 0.85], [z + 7.8, -0.6, 0, 0.8, 0.9]], BRONZE, 10);
  round(m, a, [[z + 7.6, -0.4, 0, 0.8, 0.9], [z + 8.2, -0.4, 0, 1.3, 1.4], [z + 9.4, -0.4, 0, 1.5, 1.6], [z + 10.5, -0.5, 0, 1.45, 1.55]], LIGHT, 12);
  for (const s of [1, -1]) round(m, a, [[z + 7.4, -0.5, s * 1.65, 0.25, 0.2], [z + 8.6, -0.5, s * 1.7, 0.3, 0.25], [z + 9.8, -0.5, s * 1.7, 0.2, 0.2]], GOLD, 6);
  a.box(1.02, 1.2, -0.18, 0.18, z + 8.9, z + 9.6, LIGHT); a.box(0.95, 1.12, -0.5, 0.5, z + 8.35, z + 8.6, "#4a392c"); for (const s of [1, -1]) a.box(0.95, 1.12, s * 0.65 - 0.3, s * 0.65 + 0.3, z + 9.65, z + 9.8, "#2f2620");
  tower(m, spot2(a, -0.5, 0), 14, 0, [[z + 10.2, 1.85, BRIGHT], [z + 11, 2.05, GOLD], [z + 11.7, 1.8, DEEP], [z + 12.5, 1.1, GOLD], [z + 13, 0.65, BRONZE], [z + 14.8, 0.2, BRIGHT], [z + 15, 0.45, GOLD], [z + 15.5, 0.12, GOLD], [z + 16.5, 0.05, GOLD]]);
  // The round hedge and the fountain in front.
  const f = spot2(a, 47, 0); m.solid(m.circle(f, 9.5, 20), -1, m.circle(f, 9.5, 20), 1.3, "#5f7a3a", "#5f7a3a"); m.solid(m.circle(f, 7.6, 20), 1, m.circle(f, 7.6, 20), 1.45, "#8a6a55", "#6f9aa5"); m.solid(m.circle(f, 0.25, 5), 1.4, m.circle(f, 0.1, 5), 6, "#dfeaf0");
  m.save("w1340993941", "Phra Phuttha Maha Thammaracha", "The base's outline is from OpenStreetMap. A travel page gives the statue as almost 12 m across the lap and 16.5 m high, and over 35 m from the ground. Everything else is estimated from the open photos PhetMahaThamm1.jpg, PhetMahaThamm2.jpg and PhetMahaThamm4.jpg on Wikimedia Commons. The back, and how far the stairs reach, are made up.");
}

// Wat Mahathat: the old brick chedi, with its hall and a second hall to the east. Photos: PhetMaha2.jpg, PhetMaha3.jpg, PhetMaha5.jpg, PhetMaha6.jpg and the one of Wiki Loves Monuments 2015.
{
  const m = model([16.420476, 101.154637]), T = (11 * PI) / 180, a = axis(m, [0, 0], T), OLD = "#a9583a", DIM = "#8d4a33", TOP = "#b96a49", sq = (h) => h * Math.SQRT2;
  tower(m, [0, 0], 4, T, [[-1, sq(5.7), DIM], [1.1, sq(5.7), OLD], [1.1001, sq(5.3), DIM], [2.3, sq(5.2), OLD], [2.3001, sq(4.8), OLD], [3.4, sq(4.6), TOP], [3.4001, sq(4.1), OLD], [5, sq(4.1), "#e8c12f"], [6.3, sq(4.1), OLD], [7, sq(4.3), DIM], [7.3, sq(4.6), TOP], [8.2, sq(4.6), TOP], [8.2001, sq(3.2), OLD], [9.4, sq(2.7), DIM], [9.8, sq(2.9), TOP], [10.2, sq(2.3), OLD], [11.4, sq(2), DIM], [11.8, sq(2.15), TOP], [12.1, sq(1.6), OLD], [14.6, sq(1.35), DIM], [15, sq(1.5), TOP], [15.4, sq(1.3), TOP], [15.41, sq(1.3), TOP]]);
  tower(m, [0, 0], 12, 0, [[15.3, 1.3, WHITE], [16, 1.75, WHITE], [17.2, 1.75, WHITE], [18.3, 0.8, WHITE], [18.6, 0.6, WHITE], [22, 0.06, WHITE], [22.01, 0.05, WHITE]]);
  for (const [p, q] of [[[-8.5, -8.5], [8.5, -8.5]], [[8.5, -8.5], [8.5, 8.5]], [[8.5, 8.5], [-8.5, 8.5]], [[-8.5, 8.5], [-8.5, -8.5]]]) { const l = m.along(spot2(a, ...p), spot2(a, ...q), 0.15); m.solid(l, -1, l, 1, WHITE); tower(m, spot2(a, ...p), 4, T, [[-1, 0.5, WHITE], [1.3, 0.5, WHITE], [1.8, 0.1, WHITE], [1.81, 0.1, WHITE]]); }
  const RED = "#b8492f", TRIM = "#c79a3e", FRONT = "#c9a657", DOOR = "#7c4a2c";
  const one = axis(m, [40.5, 4.2], T), two = axis(m, [49.3, -17.4], T); one.m = m; two.m = m;
  hall(one, { half: 11.6, w: 6.6, wall: 0, steps: [[13.4, 12.4, 6.4], [10.6, 13.4, 7.4], [7.4, 14.4, 8.4]], base: 1.2, tile: RED, trim: TRIM, horn: TRIM, white: WHITE, front: FRONT, door: DOOR, pillars: WHITE });
  hall(two, { half: 11.4, w: 4.4, wall: 0, steps: [[13, 9.6, 5.6], [9.4, 10.5, 6.5]], base: 1, tile: RED, trim: TRIM, horn: TRIM, white: WHITE, front: FRONT, door: DOOR, pillars: WHITE });
  // The bell tower between them.
  const b = spot2(a, 22, -12), B = axis(m, b, T);
  B.box(-2.2, 2.2, -2.2, 2.2, -1, 2.6, SHADE); for (const u of [-1.7, 1.7]) for (const v of [-1.7, 1.7]) { const p = m.circle(spot2(B, u, v), 0.35, 4); m.solid(p, 2.5, p, 9.4, WHITE); }
  for (const z of [5.6, 9]) B.box(-2.1, 2.1, -2.1, 2.1, z, z + 0.7, GOLD); tower(m, b, 10, 0, [[3.4, 0.7, "#6d5a35"], [4.6, 0.4, "#6d5a35"], [4.7, 0.3, "#6d5a35"]]); tower(m, b, 4, T, [[9.7, 3.1, WHITE], [10.6, 1.9, GOLD], [11.4, 1.5, WHITE], [12.4, 0.7, GOLD], [15, 0.05, GOLD], [15.01, 0.05, GOLD]]);
  for (const [u, v, k] of [[14, 14, 3.2], [60, 14, 3.4], [66, -6, 3], [30, -26, 3]]) shade(m, spot2(a, u, v), k);
  m.save("w1456688283", "Wat Mahathat", "OpenStreetMap has the chedi's outline, and Overture those of the two halls. The heights, about 22 m for the chedi, and the colors are estimated from the open photos PhetMaha2.jpg, PhetMaha3.jpg, PhetMaha5.jpg and PhetMaha6.jpg on Wikimedia Commons, taken in 2019. The chedi has the white tip of those photos. Where the bell tower and the trees stand is made up.");
}

// The city pillar shrine, which faces west to the road. Photos: the two named in the notes. It stands on the Overture outline that fits the photo from the road.
{
  const m = model([16.42097, 101.16008]), a = axis(m, [-17, 2], (193 * PI) / 180), WALL = "#a33a2a", TILE = "#8a3038", RAIL = "#c0552f";
  a.box(-6, 6, -6, 6, -1, 2, RAIL, "#b98c6a"); for (const s of [1, -1]) { a.box(-6, 6, Math.min(s * 5.6, s * 6), Math.max(s * 5.6, s * 6), 2, 2.9, GOLD); a.box(5.6, 6, Math.min(s * 2.6, s * 6), Math.max(s * 2.6, s * 6), 2, 2.9, GOLD); }
  for (let i = 0; i < 8; i++) a.box(6, 9.6 - i * 0.45, -2.5, 2.5, i ? i * 0.25 : -1, (i + 1) * 0.25, i % 2 ? "#55585a" : "#66696b"); for (const s of [1, -1]) a.box(6, 9.8, Math.min(s * 2.5, s * 2.9), Math.max(s * 2.5, s * 2.9), -1, 1.9, WALL);
  a.box(-3, 3, -3, 3, 2, 6, WALL); a.box(3, 3.1, -1, 1, 2, 5, "#4a2a20");
  for (const u of [-4.3, 4.3]) for (const v of [-2.4, 2.4]) for (const c of [spot2(a, u, v), spot2(a, v, u)]) { const p = m.circle(c, 0.28, 6); m.solid(p, 2, p, 6.4, GOLD); }
  const cross = axis(m, [-17, 2], (283 * PI) / 180);
  for (const x of [a, cross]) { for (const [h, up] of [[5, 0], [3.6, 0.9]]) x.roof({ u0: -h, u1: h, w: 3.4, ridge: 9.4 + up, eave: 5.8 + up, tile: TILE, trim: BRIGHT }); for (const d of [1, -1]) x.gable(d * 4.6, d, 3.2, 9.4, 5.8, "#b9682f"); }
  tower(m, [-17, 2], 4, (13 * PI) / 180, [[9.8, 1.3, GOLD], [11.2, 0.5, BRIGHT], [13.4, 0.05, BRIGHT], [13.41, 0.05, BRIGHT]]);
  const side = axis(m, spot2(a, 4, -10.5), (193 * PI) / 180); side.box(-2.4, 2.4, -2, 2, -1, 0.7, RAIL); for (const u of [-1.9, 1.9]) for (const v of [-1.6, 1.6]) { const p = m.circle(spot2(side, u, v), 0.2, 5); m.solid(p, 0.6, p, 4.2, GOLD); } side.roof({ u0: -2.7, u1: 2.7, w: 2.5, ridge: 6.8, eave: 3.9, tile: TILE, trim: BRIGHT }); for (const d of [1, -1]) side.gable(d * 2.4, d, 2.4, 6.8, 3.9, "#b9682f");
  // The pole with a golden dragon around it, two poles with golden birds, and the low wall along the road.
  const pole = spot2(a, 7.5, -16); tower(m, pole, 8, 0, [[-1, 0.75, "#c23a26"], [12, 0.6, GOLD], [12.8, 0.1, GOLD], [12.81, 0.1, GOLD]]); for (let i = 0; i < 26; i++) { const t = i * 0.72; ball(m, [pole[0] + 0.8 * cos(t), pole[1] + 0.8 * sin(t)], 1.4 + i * 0.4, 0.42, i % 2 ? BRIGHT : GOLD); }
  for (const s of [1, -1]) { const c = spot2(a, 10.4, s * 5), p = m.circle(c, 0.16, 6); m.solid(p, -1, p, 8.4, WALL); ball(m, c, 8.9, 0.55, BRIGHT); const w = m.along(spot2(a, 10.4, s * 5 - 0.9), spot2(a, 10.4, s * 5 + 0.9), 0.14); m.solid(w, 9, w, 9.4, GOLD); const l = m.along(spot2(a, 12, s * 3.6), spot2(a, 12, s * 19), 0.2); m.solid(l, -1, l, 0.7, WALL); m.solid(l, 0.7, l, 1.4, GOLD); for (let v = 3.6; v < 20; v += 3.85) tower(m, spot2(a, 12, s * v), 4, (13 * PI) / 180, [[-1, 0.55, RAIL], [1.8, 0.5, GOLD], [2.4, 0.1, GOLD], [2.41, 0.1, GOLD]]); }
  for (const [u, v, k] of [[-9, -9, 4], [-10, 8, 4.4], [2, 12, 3.8], [-3, -17, 3.6], [6, 17, 3.2]]) shade(m, spot2(a, u, v), k);
  m.save("n2322827369", "Phetchabun City Pillar Shrine", "Drawn on the Overture outline by the road that fits the photos, about 17 m west of OpenStreetMap's point. The height of about 13 m, the sizes and the colors are estimated from two open photos on Wikimedia Commons, ศาลเจ้าพ่อหลักเมือง จ.เพชรบูรณ์.jpg and ศาลเจ้าพ่อหลักเมืองเพชรบูรณ์.jpg. The back, and where the trees stand, are made up.");
}

// Wat Tung Sadiang: its largest hall. No open photo was found, so only the outline, from Overture, and the red roof, from an open Sentinel-2 picture, are its own.
{
  const m = model([16.419036, 101.139538]), T = (154 * PI) / 180, a = axis(m, [0, 0], T); a.m = m;
  hall(a, { half: 12.2, w: 7.6, wall: 0, steps: [[14, 12, 6], [11, 13, 7], [7.6, 14, 8]], base: 1.2, tile: "#a94632", trim: "#c79a3e", horn: "#c79a3e", white: WHITE, front: "#c9a657", door: "#7c4a2c", pillars: WHITE });
  m.save("w570565038", "Wat Tung Sadiang", "OpenStreetMap has only the temple's grounds. This is the outline of its largest hall from Overture, with the red roof that an open Copernicus Sentinel-2 picture of 2026 shows. The height of about 16 m, the walls and the gables are typical of temple halls in this town, because I found no open photo of it.");
}

// Phetchabun Rajabhat University: two of its longest buildings. No open photo was found, so only their outlines, from Overture, are their own.
{
  const m = model([16.4548, 101.14714]), blocks = [[[-8.5, -36], [4, -33], [19, 28], [7, 31]], [[7.6, -32.1], [13.8, -33.5], [26.5, 23.8], [20.2, 25.2]]], grow = (q, k) => { const c = q.reduce((t, p) => [t[0] + p[0] / 4, t[1] + p[1] / 4], [0, 0]); return q.map((p) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / d) * k, p[1] + ((p[1] - c[1]) / d) * k]; }); };
  blocks.forEach((q, b) => {
    const floors = b ? 3 : 4, top = floors * 3.6;
    m.solid(q, -2, q, top, "#e6e0d2", "#b9b3a6");
    for (let f = 0; f < floors; f++) for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 5)), ux = (x1 - x0) / l, uy = (y1 - y0) / l, w = l / n;
      for (let k = 0; k < n; k++) { const at = (t, z) => [x0 + ux * t + uy * 0.06, y0 + uy * t - ux * 0.06, z], s = w * k + 0.7, e = w * (k + 1) - 0.7; m.face([at(s, f * 3.6 + 1.1), at(e, f * 3.6 + 1.1), at(e, f * 3.6 + 2.8), at(s, f * 3.6 + 2.8)], "#6f8791"); }
    }
    m.solid(grow(q, 1), top, grow(q, 1), top + 0.4, "#9a5a42"); const c = q.reduce((t, p) => [t[0] + p[0] / 4, t[1] + p[1] / 4], [0, 0]), ridge = q.map((p) => [c[0] + (p[0] - c[0]) * 0.86, c[1] + (p[1] - c[1]) * 0.86]), end = (i, j) => [(ridge[i][0] + ridge[j][0]) / 2, (ridge[i][1] + ridge[j][1]) / 2], A = end(0, 1), B = end(2, 3), r = grow(q, 1), z = top + 0.4, h = top + 3.4;
    m.face([[...r[0], z], [...r[1], z], [...A, h]], "#a86047"); m.face([[...r[2], z], [...r[3], z], [...B, h]], "#a86047"); m.face([[...r[1], z], [...r[2], z], [...B, h], [...A, h]], "#a86047"); m.face([[...r[3], z], [...r[0], z], [...A, h], [...B, h]], "#a86047");
  });
  m.save("w1464335062", "Phetchabun Rajabhat University", "OpenStreetMap has only the campus. These are two of its longest buildings, on their outlines from Overture. The heights, the windows, the roofs and the colors are typical, because I found no open photo of them.");
}

// The map fills the park with trees and doesn't know the great Buddha's open forecourt, so the trees on it go. Each piece is [middle, turn, west, east, south, north] in meters. This needs the finished map, so run the script again after "npm run new".
if (existsSync(new URL("trees.bin", place))) {
  const { center } = JSON.parse(readFileSync(new URL("place.json", place))), file = new URL("trees.bin", place), b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), kept = [], KX = 111320 * cos((center[0] * PI) / 180);
  const CLEAR = [[[16.446394, 101.153347], [0, 0], 174.6, -24, 80, -24, 24]];
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i] / 2, y = list[i + 1] / 2;
    if (!CLEAR.some(([[la, lo], [e, n], deg, u0, u1, v0, v1]) => { const p = x - (lo - center[1]) * KX - e, q = y - (la - center[0]) * 111320 - n, t = (deg * PI) / 180, u = p * cos(t) + q * sin(t), v = q * cos(t) - p * sin(t); return u > u0 && u < u1 && v > v0 && v < v1; })) kept.push(list[i], list[i + 1], list[i + 2]);
  }
  writeFileSync(file, Buffer.from(Int16Array.from(kept).buffer)); console.log(`Trees: ${(list.length - kept.length) / 3} taken away, ${kept.length / 3} kept`);
}
