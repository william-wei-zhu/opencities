// Temples of Phitsanulok, in Thailand, as light 3D models: Wat Phra Si Rattana Mahathat, Wat Ratchaburana, Wat Chedi Yot Thong, Wat Aranyik, and the palace ruins with King Naresuan's shrine.
// Spots and outlines are from OpenStreetMap where it has them. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each file.
// Run after "npm run new": node site/scripts/art/phitsanulok.mjs GITHUB_USERNAME
import { mkdirSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/phitsanulok/", import.meta.url), out = new URL("buildings/", place);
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
    save(id, name, notes, replaces = [], [fe, fn, fu] = [0, 0, 0]) {
      const put = corners.map(([e, up, n]) => [e - Math.round(fe * 10), up - Math.round(fu * 10), n - Math.round(fn * 10)]);
      const models = new URL("../models/", out); mkdirSync(models, { recursive: true });
      writeFileSync(new URL(`${id}.json`, models), JSON.stringify({ id, name, building: id, by, at: [Math.round((lat + fn / KY) * 1e6) / 1e6, Math.round((lon + fe / kx) * 1e6) / 1e6], corners: put.flatMap((c, i) => c.map((n, k) => n - (put[i - 1]?.[k] ?? 0))), faces: [...faces].map(([color, list]) => [color, "plain", ...list]), source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", near: false, replaces, notes }) + "\n");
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


const Q = Math.SQRT2, BRICK = "#9a5b41", OLDBRICK = "#84503c", PALEBRICK = "#b0745a", STUCCO = "#e6e3dc", GREEN = "#3f6b4a", RED = "#a8452f";
const LEAF = ["#5c7c39", "#66873f", "#547334", "#6f9147"];
const chances = chance(29);
/** A larger tree, made of two rounded steps. */
const shade = (m, c, k) => { const t = m.circle(c, 0.25, 4), color = pick(LEAF, chances); m.solid(t, -1, t, k, "#5b4a35"); m.solid(m.circle(c, k * 0.75, 7), k * 0.8, m.circle(c, k, 7), k * 1.4, color); m.solid(m.circle(c, k, 7), k * 1.4, m.circle(c, k * 0.45, 7), k * 2.2, color); };
/** A low wall along a line of spots. */
const wall = (m, spots, half, high, color, low = -1) => { for (let i = 0; i + 1 < spots.length; i++) { const q = m.along(spots[i], spots[i + 1], half); m.solid(q, low, q, high, color); } };

// Wat Phra Si Rattana Mahathat, "Wat Yai": the hall of Phra Phuttha Chinnarat in the west, the prang with its golden top in a cloister behind it, and the standing Buddha in the ruined hall in the east.
{
  const AT = [16.8237, 100.2622], m = model(AT), T = (1.5 * PI) / 180, main = axis(m, [-14.8, 2.1], T); main.m = m;
  main.box(-20.5, 19, -8, 8, -2, 0.7, SHADE); main.box(-14, 18.6, -5.6, 5.6, 0.6, 5.2, STUCCO);
  // Long roofs in steps: green edges around red tiles, with golden boards at the front.
  for (const [u0, u1, w, ridge, eave] of [[-19.4, 19, 7.6, 11.2, 3.5], [-16.2, 17, 7.2, 12.4, 4.3], [-12.6, 15, 6.8, 13.6, 5.1]]) main.roof({ u0, u1, w, ridge, eave, tile: RED, trim: GREEN, horn: GOLD });
  main.gable(-19.2, -1, 7.4, 11.2, 3.5, "#6d3326"); main.panel(-19.5, -1, [[-3.5, 6.6], [3.5, 6.6], [0, 10.7]], GOLD); main.gable(18.7, 1, 7.4, 11.2, 3.5, STUCCO);
  for (const v of [-6.4, -2.9, 2.9, 6.4]) { const p = main.at(-19, v).slice(0, 2); m.solid(m.circle(p, 0.5, 8), 0.6, m.circle(p, 0.42, 8), 5.2, STUCCO); }
  main.panel(-14.1, -1, [[-1.5, 0.7], [1.5, 0.7], [1.5, 4.6], [-1.5, 4.6]], "#3b2520"); for (const s of [1, -1]) main.box(-14.4, -14, s * 2.2 - 0.4, s * 2.2 + 0.4, 0.7, 5, GOLD);
  for (let i = 0; i < 3; i++) main.box(-21 - i * 0.45, -20.5 - i * 0.45, -3, 3, -2, 0.5 - i * 0.2, "#b9aea2");
  for (let u = -11; u < 18; u += 3.6) for (const s of [1, -1]) main.window(u, s * 5.66, s, 0.5, 1.8, 3.6, "#6a3a28");
  // The two side halls, in the north and the south.
  for (const [c, half] of [[[7.3, 32.6], 8.4], [[11.2, -27.4], 11.4]]) { const a = axis(m, c, PI / 2 + T); a.m = m; hall(a, { half: half - 0.6, w: 6.4, base: 0.8, steps: [[half + 0.6, 8.4, 3.6], [half - 2.2, 9.6, 4.3]], tile: RED, trim: GREEN, horn: GOLD, white: STUCCO, front: "#6d3326", door: "#5f2a20" }); }
  // The cloister, a low wall with a roof on all four sides of the prang.
  const mid = [19, 4]; for (const [c, half, turn] of [[[19, 21.4], 14, 0], [[19, -13.6], 14, 0], [[31, 4], 19.6, PI / 2], [[6.4, 16.2], 7, PI / 2], [[6.4, -9.6], 6, PI / 2]]) { const a = axis(m, c, T + turn); a.box(-half, half, -1.9, 1.9, -2, 3.5, STUCCO); a.roof({ u0: -half - 0.3, u1: half + 0.3, w: 2.9, ridge: 6, eave: 3.3, tile: RED, trim: GREEN, horn: GOLD }); for (const d of [1, -1]) a.gable(d * (half + 0.05), d, 2.8, 6, 3.3, "#6d3326"); }
  // The prang: white steps with a doorway on each side, and a ribbed golden top.
  for (const [r, z0, z1] of [[9, -2, 1.4], [8.3, 1.4, 3], [7.4, 3, 4.8], [6.7, 4.8, 6.6], [6, 6.6, 8.4]]) { tower(m, mid, 4, T, [[z0, r * Q * 0.94, STUCCO], [z1 - 0.35, r * Q * 0.94, SHADE], [z1, r * Q * 0.94, SHADE]]); for (const k of [0, 1]) { const a = axis(m, mid, T + (k * PI) / 2); a.box(-r * 1.06, r * 1.06, -r * 0.6, r * 0.6, z0, z1, STUCCO, SHADE); } }
  tower(m, mid, 8, T, [[8.3, 5.9, STUCCO], [15.6, 5.2, SHADE], [16.2, 5.6, STUCCO], [16.9, 4.9, STUCCO], [17.8, 4.8, STUCCO]]);
  for (let k = 0; k < 4; k++) { const a = axis(m, mid, T + (k * PI) / 2); a.box(4, 6.9, -2.2, 2.2, 8.3, 14, STUCCO); a.panel(6.95, 1, [[-0.95, 8.4], [0.95, 8.4], [0.95, 12.6], [-0.95, 12.6]], k % 2 ? "#6b2c28" : "#4b3a34"); a.prism([[-2.6, 13.8], [2.6, 13.8], [1.6, 15.8], [0, 17.8], [-1.6, 15.8]], 3.6, 7, SHADE, STUCCO); }
  for (let i = 0; i < 4; i++) a4(axis(m, mid, T + (i * PI) / 2), i);
  function a4(a) { for (let i = 0; i < 8; i++) { const z = 1.4 + i * 0.9; a.box(9.2 - i * 0.42 - 0.6, 9.8 - i * 0.42, -1.2, 1.2, z - 1.6, z, SHADE); } }
  const ribs = 20, bulge = [[17.6, 4.7], [20.5, 4.85], [23.5, 4.7], [26.5, 4.25], [29, 3.5], [31, 2.5], [32.4, 1.4], [33, 0.7]];
  for (let i = 0; i + 1 < bulge.length; i++) { const [z0, r0] = bulge[i], [z1, r1] = bulge[i + 1], star = (r) => Array.from({ length: ribs * 2 }, (_, j) => { const t = T + (j * PI) / ribs, s = r * (j % 2 ? 0.88 : 1); return [mid[0] + s * cos(t), mid[1] + s * sin(t)]; }); m.solid(star(r0), z0, star(r1), z1 - 0.35, i % 2 ? GOLD : BRIGHT); m.solid(star(r1 * 1.04), z1 - 0.35, star(r1), z1, DEEP); }
  // White niches up each face, between the gold.
  for (let k = 0; k < 4; k++) { const a = axis(m, mid, T + (k * PI) / 2); for (let i = 0; i < 6; i++) { const z = 18 + i * 2.05, r = 4.75 - Math.max(0, z - 23) * 0.17; a.box(r - 0.6, r + 0.3, -0.75 + i * 0.07, 0.75 - i * 0.07, z, z + 1.65, STUCCO); } }
  tower(m, mid, 6, T, [[33, 0.35, GOLD], [36, 0.05, GOLD]]); for (let i = 0; i < 6; i++) { const t = (i * PI) / 3, p = [mid[0] + 0.9 * cos(t), mid[1] + 0.9 * sin(t)]; m.solid(m.circle(mid, 0.14, 3), 33.4, m.circle(p, 0.1, 3), 35, GOLD); }
  // The standing Buddha, 9 m or so high, with a white wall like a leaf behind him.
  const b = axis(m, [43.5, 6.9], T); b.box(-3, 3, -4, 4, -1, 1.1, BRICK); const leaf = [[-3, 1], [3, 1], [3, 8.6], [2.2, 10.2], [0, 12.6], [-2.2, 10.2], [-3, 8.6]]; b.prism(leaf, -1.9, -1.1, "#f1efea");
  b.prism([[-1.5, 1.4], [1.5, 1.4], [1.2, 5], [1.55, 7.6], [1.1, 8.5], [-1.1, 8.5], [-1.55, 7.6], [-1.2, 5]], -1, 0.5, "#d3a25c"); const face = b.at(-0.2, 0).slice(0, 2); m.solid(m.circle(face, 0.4, 8), 8.4, m.circle(face, 0.4, 8), 8.9, "#e8dccb"); ball(m, face, 9.6, 0.85, "#ece3d6"); tower(m, face, 8, 0, [[10.1, 0.75, "#3a3834"], [10.6, 0.35, "#3a3834"], [11.4, 0.04, "#3a3834"]]);
  for (const s of [1, -1]) b.box(-0.5, 0.4, s * 1.75 - 0.3, s * 1.75 + 0.3, s > 0 ? 3.4 : 5, 7.8, "#d3a25c"); b.box(0.3, 1, -2, -1.3, 6, 7.3, "#ece3d6");
  // What is left of the hall in front of him.
  const ruin = axis(m, [57.3, 7.5], (-3.2 * PI) / 180); ruin.box(-22, 22, -9.6, 9.6, -2, 0.35, "#c9bfae"); for (const s of [1, -1]) { ruin.box(-21.6, 21.6, s * 9.2 - 0.4, s * 9.2 + 0.4, 0.3, 1.5, BRICK); for (let i = 0; i < 7; i++) { const p = ruin.at(-9 + i * 4.6, s * 4.8).slice(0, 2), high = [6.8, 5.6, 1.3, 1, 1.4, 0.9, 1.2][s > 0 ? i : (i * 3 + 1) % 7]; m.solid(m.circle(p, 0.72, 8), 0.3, m.circle(p, 0.66, 8), high + 0.4, i % 2 ? OLDBRICK : BRICK); } } ruin.box(21.2, 22, -9.2, -2.4, 0.3, 1.5, BRICK); ruin.box(21.2, 22, 2.4, 9.2, 0.3, 1.5, BRICK);
  for (const p of [[39, 20], [39, -6.5], [56, 24], [70, 24], [58, -9], [72, -8], [-28, 16], [-28, -13]]) shade(m, p, 2.8 + chances());
  m.save("w390676925", "Wat Phra Si Rattana Mahathat", `Drawn in code by site/scripts/art/phitsanulok.mjs. The halls' and the ruin's outlines are from OpenStreetMap, which lacks the prang and its cloister. Those stand where the outlines and photos leave room. The prang's height of about 36 m is estimated from photos, and the standing Buddha is about 10 m high. The shapes and colors are estimated from "วัดพระศรีรัตนมหาธาตุ วรมหาวิหาร(วัดใหญ่).jpg", "Wat Phra Si Rattana Mahathat - Phitsanulok.jpg" and "Wat Yai and provincial hall Phitsanulok.jpg" on Wikimedia Commons.`, ["w390676927", "w390676924", "w390676921", "w254012738"]);
}

// Wat Ratchaburana: a great brick chedi with eight sides, and two old halls beside it.
{
  const AT = [16.822052, 100.260645], m = model(AT), T = (8 * PI) / 180;
  tower(m, [0, 0], 8, T, [[-2, 12.6, SHADE], [0.6, 12.6, BRICK], [0.7, 11.8, "#d08a2c"], [2, 11.8, BRICK], [2.1, 11.2, OLDBRICK], [6.4, 8.6, BRICK], [6.8, 8.8, OLDBRICK], [10.6, 6.2, PALEBRICK], [11.2, 6.5, SHADE], [11.6, 6.3, PALEBRICK]]);
  for (let i = 0; i < 9; i++) { const z = 2.4 + i * 0.95, r = 11.2 - i * 0.58; if (i % 2) tower(m, [0, 0], 8, T, [[z, r + 0.12, PALEBRICK], [z + 0.25, r, PALEBRICK]]); }
  tower(m, [0, 0], 16, T, [[11.5, 4, "#c8362f"], [12.4, 3.6, "#c8362f"], [12.5, 3.8, "#b52e28"], [13.6, 2.9, "#8d8983"], [15.4, 2.1, "#77736d"], [17, 1.5, "#77736d"]]); tower(m, [0, 0], 4, T, [[17, 1.4, "#8d8983"], [17.7, 1.4, "#77736d"]]); for (let i = 0; i < 6; i++) tower(m, [0, 0], 10, T, [[17.7 + i * 0.6, 1 - i * 0.12, "#5f5b56"], [18.3 + i * 0.6, 0.82 - i * 0.12, "#5f5b56"]]); tower(m, [0, 0], 6, T, [[21.3, 0.2, "#4f4b47"], [24, 0.03, "#4f4b47"]]);
  for (let i = 0; i < 8; i++) { const t = T + (i * PI) / 4 + PI / 8, c = [5.6 * cos(t), 5.6 * sin(t)]; tower(m, c, 8, T, [[11.3, 0.5, "#c8362f"], [12.6, 0.3, "#c8362f"], [14, 0.03, "#8d8983"]]); }
  const old = { tile: "#a34f35", trim: "#e2ded6", horn: GOLD, white: STUCCO, front: "#7a2f2a", door: "#5a2620" };
  const v = axis(m, [28.2, 3.8], T); v.m = m; hall(v, { ...old, half: 12.4, w: 7.2, base: 1, steps: [[13.6, 10.2, 3.8], [9.6, 11.6, 4.8]] }); for (const d of [1, -1]) v.panel(d * 12.52, d, [[-2.6, 6], [2.6, 6], [0, 9.2]], GOLD);
  const u = axis(m, [51.8, 10.2], (-37 * PI) / 180); u.m = m; hall(u, { ...old, half: 6.6, w: 5, base: 0.8, steps: [[7.6, 7.6, 3.2], [5, 8.6, 3.9]] });
  for (const p of [[-15, 10], [-15, -9], [14, 17], [20, -10], [36, -9], [41, 17], [-8, 17]]) shade(m, p, 2.6 + chances() * 1.2);
  m.save("w438328123", "Wat Ratchaburana", `Drawn in code by site/scripts/art/phitsanulok.mjs. The outlines of the chedi and the two halls are from OpenStreetMap. The chedi's height of about 24 m, the roofs and the colors are estimated from "March 2022 - Royal Stupa, Wat Ratcha Burana, Phitsanulok - พระเจดีย์หลวง วัดราชบูรณะ พิษณุโลก - img 01.jpg", "Wat Ratchaburana Phitsanulok - Wihan Luang พระวิหารหลวง วัดราชบูรณะ พิษณุโลก - img 01.jpg" and "วัดราชบูรณะ พิษณุโลก - ภาพ 07.jpg" on Wikimedia Commons.`, ["w1193826157", "w1193826158"]);
}

// Wat Chedi Yot Thong: an old brick tower with a top like a closed lotus.
{
  const AT = [16.824415, 100.268525], m = model(AT), T = (-68.3 * PI) / 180;
  tower(m, [0, 0], 4, T, [[-2, 7.4 * Q, OLDBRICK], [0.5, 7.4 * Q, BRICK], [0.6, 6.2 * Q, BRICK], [1.5, 6.2 * Q, PALEBRICK], [1.6, 5.4 * Q, SHADE], [2.4, 4.9 * Q, BRICK], [2.5, 4.4 * Q, OLDBRICK], [4.4, 4 * Q, PALEBRICK], [4.8, 4.3 * Q, BRICK], [5.1, 3.6 * Q, OLDBRICK], [6.6, 3.2 * Q, PALEBRICK], [7, 3.5 * Q, BRICK], [7.4, 2.8 * Q, OLDBRICK], [8.2, 2.5 * Q, PALEBRICK], [8.5, 2.8 * Q, BRICK], [8.8, 2 * Q, BRICK]]);
  tower(m, [0, 0], 4, T, [[8.7, 1.8 * Q, BRICK], [12, 1.55 * Q, PALEBRICK], [12.3, 1.75 * Q, BRICK]]); for (let k = 0; k < 4; k++) { const a = axis(m, [0, 0], T + (k * PI) / 2); a.panel(1.86, 1, [[-0.5, 9.2], [0.5, 9.2], [0.5, 11.2], [0, 11.8], [-0.5, 11.2]], "#5f3a2c"); }
  tower(m, [0, 0], 12, T, [[12.2, 1.55, OLDBRICK], [13, 1.95, BRICK], [14.4, 2, PALEBRICK], [15.4, 1.5, "#8d7f72"], [16.4, 0.7, "#8d7f72"], [16.9, 0.5, "#77706a"]]); for (let i = 0; i < 4; i++) tower(m, [0, 0], 8, T, [[16.8 + i * 0.6, 0.55 - i * 0.09, "#77706a"], [17.4 + i * 0.6, 0.4 - i * 0.09, "#8d7f72"]]); tower(m, [0, 0], 6, T, [[19.1, 0.2, "#77706a"], [21, 0.03, "#77706a"]]);
  const grass = m.circle([0, 0], 17, 14); m.solid(grass, -1, grass, 0.4, "#a5bd6a");
  for (const p of [[17, 10], [18, -8], [6, 19], [-9, 18], [-18, -9], [-6, -19]]) shade(m, p, 2.8 + chances() * 1.4);
  m.save("w1420166845", "Wat Chedi Yot Thong", `Drawn in code by site/scripts/art/phitsanulok.mjs. The chedi's outline is from OpenStreetMap. Its height is from Thai Wikipedia. Its steps and colors are estimated from "Wat Chedi Yot Thong วัดเจดีย์ยอดทอง (March 2022) - IMG 04.jpg" on Wikimedia Commons. Where each tree stands is made up.`);
}

// Wat Aranyik: the round brick stump of a great chedi on square steps, once carried by elephants, in a quiet park with a moat.
{
  const AT = [16.826274, 100.277999], m = model(AT), T = (3 * PI) / 180;
  tower(m, [0, 0], 4, T, [[-1.5, 13.6 * Q, OLDBRICK], [0.9, 13.6 * Q, "#a57a5e"], [1, 8.6 * Q, BRICK], [2.6, 8.4 * Q, PALEBRICK], [2.7, 6.3 * Q, BRICK], [3.8, 6.1 * Q, PALEBRICK], [3.9, 5.2 * Q, OLDBRICK], [4.5, 4.6 * Q, PALEBRICK]]);
  tower(m, [0, 0], 16, T, [[4.4, 3.9, "#e0c0b4"], [6, 3.6, "#e0c0b4"], [6.1, 3.7, BRICK], [7.2, 3.4, OLDBRICK], [7.5, 3.55, PALEBRICK], [8, 3.1, OLDBRICK], [8.9, 3.05, BRICK], [9.3, 2.75, PALEBRICK], [12, 2.15, OLDBRICK], [12.3, 1.7, OLDBRICK]]);
  for (let k = 0; k < 4; k++) { const a = axis(m, [0, 0], T + (k * PI) / 2); for (let i = 0; i < 5; i++) { const v = -6 + i * 3; a.box(8.5, 9.8, v - 0.55, v + 0.55, 0.9, 1.7 + ((i * 7 + k * 3) % 4) * 0.25, OLDBRICK); } }
  const c = [14.6, 0]; ball(m, [c[0], -0.8], 1.6, 0.55, GOLD); const base = m.circle([c[0], -0.8], 0.8, 8); m.solid(base, 0.8, base, 1.2, "#e6e3dc");
  // Lower ruins beside it.
  const s = axis(m, [-22, -9], T); s.box(-4, 4, -3, 3, -1, 1.7, BRICK, PALEBRICK); const e = axis(m, [24.5, 0], T); e.box(-7.5, 7.5, -6, 6, -1, 0.8, "#a57a5e"); for (const v of [-4, 4]) for (let i = 0; i < 4; i++) { const p = e.at(-5.4 + i * 3.6, v).slice(0, 2); m.solid(m.circle(p, 0.5, 6), 0.7, m.circle(p, 0.45, 6), 1.3 + (i % 3) * 0.4, OLDBRICK); }
  for (let i = 0; i < 15; i++) { const t = (i / 15) * 2 * PI + 0.2, d = 28 + chances() * 5; if (Math.abs(sin(t)) < 0.35 && cos(t) > 0) continue; shade(m, [d * cos(t), d * sin(t)], 2.8 + chances() * 1.8); }
  m.save("w1257258421", "Wat Aranyik", `Drawn in code by site/scripts/art/phitsanulok.mjs. The chedi's outline is from OpenStreetMap. Its height of about 12 m, the steps, the remains of the elephants and the colors are estimated from "Wat Aranyik Phitsanulok (March 2022) วัดอรัญญิก พิษณุโลก - IMG 01.jpg" and "Wat Aranyik, Phitsanulok วัดอรัญญิก พิษณุโลก - img 03.jpg" on Wikimedia Commons. The lower ruins and where each tree stands are made up.`);
}

// Chan Palace: King Naresuan's shrine on a green mound, among the low brick walls of the palace where he was born.
const WALLS = [[[16.83191,100.261993],[16.83072,100.262122],[16.830574,100.263301]],[[16.830036,100.260584],[16.830177,100.261968]],[[16.830467,100.261938],[16.83033,100.260554]],[[16.83016,100.261166],[16.830241,100.261961]],[[16.829635,100.261211],[16.829577,100.260629],[16.830036,100.260584],[16.83033,100.260554],[16.830464,100.260539],[16.831252,100.260455],[16.831389,100.261838],[16.830601,100.261925],[16.830467,100.261938],[16.830241,100.261961],[16.830177,100.261968],[16.829745,100.262009]],[[16.82939,100.260461],[16.830445,100.260349],[16.831664,100.26022],[16.831875,100.261964],[16.830616,100.262095],[16.829642,100.262197],[16.829557,100.262205],[16.829489,100.26149],[16.82939,100.260461]],[[16.830445,100.260349],[16.830464,100.260539],[16.830601,100.261925],[16.830616,100.262095]]];
{
  const AT = [16.829852, 100.261397], m = model(AT), T = (-14.5 * PI) / 180, a = axis(m, [0, 0], T); a.m = m;
  const g0 = m.circle([0, 0], 22, 20), g1 = m.circle([0, 0], 15, 20); m.solid(g0, 0, g1, 1.3, "#a5bd6a");
  a.box(-9.6, 9.6, -8.6, 8.6, 1, 1.7, "#d8d3c9"); a.box(-8, 3, -5, 5, 1.6, 5.6, STUCCO); for (const u of [-8.4, -4.2, 0, 4.2, 8.4]) for (const v of [-6.8, 6.8]) { const p = a.at(u, v).slice(0, 2); m.solid(m.circle(p, 0.28, 8), 1.6, m.circle(p, 0.25, 8), 5.6, "#f1efea"); }
  for (const v of [-2.4, 2.4]) { const p = a.at(8.6, v).slice(0, 2); m.solid(m.circle(p, 0.28, 8), 1.6, m.circle(p, 0.25, 8), 6, "#f1efea"); }
  for (const [h, ridge, eave] of [[9.8, 10.6, 5.2], [6.6, 11.6, 5.9]]) a.roof({ u0: -h, u1: h, w: 7.8, ridge, eave, tile: "#c8743c", trim: "#e2ded6", horn: GOLD }); for (const d of [1, -1]) a.gable(d * 9.5, d, 7.6, 10.6, 5.2, "#f1efea");
  a.panel(3.05, 1, [[-3.4, 1.7], [3.4, 1.7], [3.4, 5], [-3.4, 5]], "#6d4a35"); const k = a.at(5, 0).slice(0, 2); m.solid(m.circle(k, 1, 8), 1.6, m.circle(k, 0.9, 8), 2.6, "#5b4a35"); m.solid(m.circle(k, 0.75, 8), 2.6, m.circle(k, 0.5, 8), 4.4, "#4b463f"); ball(m, k, 4.8, 0.42, "#4b463f");
  for (let i = 0; i < 4; i++) a.box(9.6 + i * 0.6, 10.2 + i * 0.6, -3, 3, 0, 1.5 - i * 0.3, "#b9aea2");
  // A low gallery on three sides, open toward the front.
  for (const [p, q, half] of [[[-14.9, 20.9], [1.3, 16.6], 4.2], [[-18.6, -9.3], [-12.2, 14.9], 3.9], [[-23.4, -11.4], [-7.4, -15.7], 4.1]]) { const r = m.along(p, q, half); m.solid(r, 3.1, r, 3.5, "#c8743c"); for (const k of r) m.solid(m.circle(k, 0.2, 6), -0.5, m.circle(k, 0.2, 6), 3.2, "#f1efea"); }
  // Rows of small fighting roosters, which visitors leave for the king.
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const p = a.at(14 + i * 1.7, s * 4.2).slice(0, 2); m.solid(m.circle(p, 0.3, 5), 0, m.circle(p, 0.4, 5), 0.9, "#ece9e2"); m.solid(m.circle(p, 0.2, 5), 0.9, m.circle(p, 0.05, 5), 1.5, "#b5382c"); }
  for (const p of [[-19, 6], [-18, -8], [-12, 17], [13, -17], [-8, -19], [19, 10], [2, 20]]) shade(m, p, 2.8 + chances() * 1.4);
  m.save("w474202408", "King Naresuan Shrine", `Drawn in code by site/scripts/art/phitsanulok.mjs. The outline is from OpenStreetMap. The mound, the roof, the heights and the colors are estimated from "ศาลสมเด็จพระนเรศวรมหาราช Shrine of King Naresuan - panoramio.jpg" on Wikimedia Commons, which may show an earlier shrine. The roosters stand for the many that visitors leave there. Where they and the trees stand is made up.`, ["w1551643539"]);
}
{
  const m = model([16.830604, 100.261228]), seen = new Set(); for (const [i, line] of WALLS.entries()) wall(m, line.map(m.spot), 0.8, i % 3 ? 0.75 : 0.95, i % 2 ? BRICK : PALEBRICK);
  for (let i = 0; i < 60; i++) { const p = [-95 + chances() * 150, 5 + chances() * 130 - 70]; const [e, n] = p; if (Math.hypot(e - 18, n + 84) < 34 || seen.has(`${Math.round(e / 14)},${Math.round(n / 14)}`)) continue; seen.add(`${Math.round(e / 14)},${Math.round(n / 14)}`); if (chances() < 0.6) shade(m, p, 2.4 + chances() * 1.8); }
  m.save("w254010790", "Chan Palace", `Drawn in code by site/scripts/art/phitsanulok.mjs. The lines of the palace's walls are from OpenStreetMap. Their height of less than 1 m and their color are estimated from "Ruins of Chan Royal Palace พระราชวังจันทน์ พิษณุโลก - img 01.jpg" on Wikimedia Commons. Where each tree stands is made up.`);
}
