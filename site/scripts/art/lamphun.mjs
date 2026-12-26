// Draws the landmarks of Lamphun as light 3D models. Run: node site/scripts/art/lamphun.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each model's notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/lamphun/", import.meta.url), out = new URL("buildings/", place);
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

// Wat Phra That Hariphunchai: the golden chedi with its fence and four parasols, the main hall to the east, and the old brick chedi to the north.
{
  const C = [18.577323, 99.00774], m = model(C), T = rad(-18), a = axis(m, [0, 0], T);
  tower(m, [0, 0], 4, T, [[-1, sq(15), SHADE], [1, sq(15), SHADE], [1.001, sq(11), DEEP], [2.4, sq(10.8), GOLD], [5.6, sq(10.3), BRIGHT], [6.4, sq(10.6), DEEP], [7, sq(9.8), GOLD], [10.4, sq(9.4), BRIGHT], [11.4, sq(9.9), DEEP], [12, sq(9.2), GOLD], [12.01, sq(9.2), GOLD]]);
  for (const s of sides(m, [0, 0], T)) { s.box(13.4, 13.7, -13.7, 13.7, 1, 3.6, GOLD); for (let v = -12; v <= 12; v += 4) s.box(13.25, 13.85, v - 0.3, v + 0.3, 1, 4.6, BRIGHT); s.box(10.4, 12.2, -1.8, 1.8, 1, 6.4, BRIGHT); s.prism([[-2.2, 6.4], [2.2, 6.4], [0, 9.4]], 10, 12.4, DEEP); }
  tower(m, [0, 0], 20, 0, [[12, 9.9, GOLD], [13.2, 9.9, DEEP], [13.8, 10.5, BRIGHT], [14.8, 10.5, DEEP], [15.2, 9.6, GOLD], [16, 10, BRIGHT], [16.8, 10, DEEP], [17.2, 9, GOLD], [19.4, 8.3, BRIGHT], [21.8, 7.1, GOLD], [24, 5.8, DEEP], [24.5, 6.2, BRIGHT], [25.6, 6.1, DEEP], [25.9, 5.3, BRIGHT], [27, 5.2, DEEP], [27.3, 4.6, BRIGHT], [28.4, 4.5, DEEP], [28.7, 4, BRIGHT], [29.8, 3.9, DEEP], [30.1, 3.3, GOLD], [33, 2.7, GOLD], [34.6, 2.1, DEEP], [35, 2.5, BRIGHT], [36, 2.4, DEEP], [36.3, 1.3, GOLD], [40.5, 0.6, GOLD], [41, 0.85, BRIGHT], [41.5, 0.45, GOLD], [46, 0.06, GOLD], [46.01, 0.05, GOLD]]);
  for (const u of [-17, 17]) for (const v of [-17, 17]) { const p = spot2(a, u, v); tower(m, p, 8, 0, [[-1, 1.1, "#a8432f"], [1.3, 0.9, GOLD], [1.31, 0.22, DEEP], [6.4, 0.2, DEEP], [6.41, 1.9, DEEP], [7.3, 1.8, BRIGHT], [8, 0.3, GOLD], [10.4, 0.05, GOLD], [10.41, 0.05, GOLD]]); }
  const c = m.spot([18.577195, 99.00817]), h = axis(m, c, T); h.m = m;
  hall(h, { half: 16.8, w: 10.4, wall: 0, steps: [[19, 13.6, 5.2], [15.4, 15, 6.6], [11, 16.4, 8]], base: 1.4, tile: "#8f3f30", trim: "#5d6b52", horn: "#b08a3c", white: WHITE, front: "#b98a45", door: "#8a2f28", pillars: "#b98a45" });
  tower(m, m.spot([18.577754, 99.00769]), 4, T, [[-1, sq(3.7), OLD], [1.4, sq(3.6), BRICK], [2.2, sq(3.1), OLD], [2.6, sq(3.1), BRICK], [5, sq(2.9), OLD], [5.4, sq(2.6), BRICK], [7.4, sq(2.4), OLD], [7.8, sq(2.1), BRICK], [9.4, sq(1.95), OLD], [9.8, sq(1.7), BRICK], [11.2, sq(1.5), OLD], [11.5, sq(1.25), BRICK], [12.8, sq(1), GREY], [13, sq(0.8), GREY], [17.5, 0.05, GREY], [17.51, 0.05, GREY]]);
  m.save("w204923654", "Wat Phra That Hariphunchai", "The height of 46 m and the outlines are OpenStreetMap's. The chedi's steps, the hall, about 16 m, the old brick chedi, about 17 m, and the colors are estimated from the open photos 026 Golden Chedi (9203640237).jpg, Wat Phrathat Hariphunchai 001RS.jpg and Wat Phra That Hariphunchai (I) to (IV).jpg on Wikimedia Commons.", ["w101357190", "w361393351", "w1461843332"]);
}

// Wat Chammathewi: the brick chedi Ku Kut with its rows of standing Buddhas, the hall beside it, and the eight-sided Ratana Chedi.
{
  const m = model([18.581665, 98.996073]), T = rad(-22.7);
  tower(m, [0, 0], 4, T, [[-1, sq(7.9), OLD], [1.3, sq(7.9), BRICK], [1.3001, sq(7.2), OLD], [2.6, sq(7.1), BRICK], [2.6001, sq(6.4), OLD], [3.8, sq(6.3), BRICK], [3.8001, sq(5.5), OLD], [4.8, sq(5.4), BRICK], [4.8001, sq(5.4), BRICK]]);
  const T5 = [[4.8, 9.6, 4.5, 4.1], [9.6, 13.2, 3.6, 3.25], [13.2, 15.7, 2.85, 2.55], [15.7, 17.6, 2.2, 1.95], [17.6, 19.2, 1.7, 1.5]];
  for (const [z, t, w, k] of T5) {
    tower(m, [0, 0], 4, T, [[z, sq(w), OLD], [z + (t - z) * 0.1, sq(w * 0.97), PALE], [t - (t - z) * 0.2, sq(k), OLD], [t - (t - z) * 0.08, sq(k * 1.08), BRICK], [t, sq(k * 0.95), BRICK], [t + 0.01, sq(k * 0.95), BRICK]]);
    const h = (t - z) * 0.58, y = z + (t - z) * 0.13;
    for (const s of sides(m, [0, 0], T)) for (const q of [-0.58, 0, 0.58]) { const v = q * w, n = w * 0.17; s.panel(w * 0.985, 1, [[v - n, y], [v + n, y], [v + n, y + h * 0.85], [v, y + h * 1.12], [v - n, y + h * 0.85]], "#6f4433"); s.box(w * 0.95, w * 1.03, v - n * 0.45, v + n * 0.45, y, y + h * 0.88, "#d8cbb4"); }
    for (const [u, v] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const p = spot2(axis(m, [0, 0], T), u * k * 0.98, v * k * 0.98); tower(m, p, 4, T, [[t - 0.2, w * 0.17, BRICK], [t + (t - z) * 0.2, w * 0.13, OLD], [t + (t - z) * 0.34, 0.04, OLD], [t + (t - z) * 0.35, 0.04, OLD]]); }
  }
  tower(m, [0, 0], 4, T, [[19.2, sq(1.3), OLD], [19.9, sq(1.2), BRICK], [20.1, sq(0.95), OLD], [21, sq(0.7), BRICK], [21.01, sq(0.7), BRICK]]);
  const c = m.spot([18.581563, 98.996345]), h = axis(m, c, rad(-19.8)); h.m = m;
  hall(h, { half: 15.6, w: 7.2, wall: 0, steps: [[17.4, 10.2, 5.2], [14.2, 11.2, 6.2], [10.4, 12.2, 7.2]], base: 1.2, tile: "#bd5232", trim: "#8c7a45", horn: "#c79a3e", white: WHITE, front: "#a8893f", door: "#7c4a2c", pillars: "#a8893f" });
  tower(m, m.spot([18.581692, 98.996336]), 8, 0, [[-1, 2.7, OLD], [1.4, 2.6, BRICK], [2.6, 2.5, OLD], [3, 2.7, BRICK], [3.3, 2.25, PALE], [7.2, 1.95, OLD], [7.5, 2.2, BRICK], [7.9, 1.8, PALE], [8.8, 1.7, OLD], [9, 1.9, BRICK], [9.3, 1.4, BRICK], [10.6, 1.25, OLD], [11.2, 0.95, OLD], [11.5, 0.4, OLD], [11.51, 0.4, OLD]]);
  m.save("w205183273", "Wat Chammathewi", "The outlines and the heights of the two chedis, 21 m and 11.5 m, are OpenStreetMap's. The hall's height, about 12 m, the steps, the rows of standing Buddhas and the colors are estimated from the open photos วัดจามเทวี.jpg, Wat-Kukut-Lamphun-1.jpg, ThaiLamphunKukut01.jpg and Ratana Jedi - panoramio.jpg on Wikimedia Commons.", ["w205183275", "w1461848297"]);
}

// Ku Chang: a tall round chedi of brick, like a cylinder, on round steps.
{
  const m = model([18.586881, 99.017904]);
  tower(m, [0, 0], 24, 0, [[-1, 7.6, "#a3323c"], [1.5, 7.5, OLD], [1.5001, 6.8, BRICK], [2.5, 6.7, OLD], [2.5001, 6, BRICK], [3.5, 5.9, OLD], [3.5001, 5.3, BRICK], [4.5, 5.2, OLD], [4.5001, 4.6, BRICK], [5.6, 4.1, "#e6e0d6"], [6.2, 3.6, "#d4807c"], [7.6, 3.4, BRICK], [9.6, 3.35, OLD], [10, 3.3, BRICK], [12, 3, OLD], [13.4, 2.6, "#6f5a4a"], [14.3, 1.9, "#5d5a45"], [14.6, 1, "#5d5a45"], [14.61, 1, "#5d5a45"]]);
  m.save("w1474138959", "Chedi Ku Chang", "The outline is OpenStreetMap's. The height, about 14.6 m, the steps, the cloth around the chedi and the colors are estimated from the open photos Lamphun - Ku Chang กู่ช้าง ลำพูน (2026) - IMG 01.jpg, IMG 03.jpg and IMG 04.jpg on Wikimedia Commons.");
}

// Lamphun Railway Station: the wooden building with its long roof over the platform.
{
  const C = [18.59383, 99.020844], m = model(C), T = rad(90), a = axis(m, [0, 0], T), WOOD = "#8c4526", CREAM = "#d9b56a", ROOF = "#8a8378", SLAB = "#c9b89a";
  // Along the building, `u` runs north and `v` west. The platform is on its east side.
  a.box(-16.6, 16.6, -4.8, 4.8, -1, 0.9, SLAB); a.box(-16, 16, -4, 4, 0.9, 4.4, CREAM);
  for (const s of [1, -1]) { for (let u = -14; u <= 14; u += 3.5) a.window(u, s * 4.05, s, u % 7 === 0 ? 0.75 : 0.95, u % 7 === 0 ? 0.9 : 1.7, 3.5, WOOD); a.box(-16.05, 16.05, Math.min(s * 4, s * 4.12), Math.max(s * 4, s * 4.12), 3.7, 4, WOOD); }
  a.prism([[-5.2, 4.3], [5.2, 4.3], [0, 7.6]], -17, 17, "#9c3b30", CREAM);
  a.box(-28, 78, -10.4, -4.8, -1, 0.9, SLAB);
  const slope = [[-11, 4.7], [-5, 3.9], [-5, 4.08], [-11, 4.88]]; a.prism(slope, -26, 76, ROOF, WOOD);
  for (let u = -24; u <= 74; u += 7) { const p = m.circle(spot2(a, u, -7.6), 0.16, 4); m.solid(p, 0.9, p, 4.4, WOOD); for (const d of [-1.8, 1.8]) { const q = m.circle(spot2(a, u, -7.6 + d), 0.1, 4); m.solid(m.circle(spot2(a, u, -7.6), 0.1, 4), 2.9, q, 4.25 - d * 0.12, WOOD); } }
  for (const u of [-20, 60]) { for (const d of [-1.7, 1.7]) { const p = m.circle(spot2(a, u + d, -9.6), 0.12, 4); m.solid(p, 0.9, p, 3.2, WHITE); } a.box(u - 1.8, u + 1.8, -9.65, -9.55, 1.9, 3.1, WHITE); }
  m.save("w82746581", "Lamphun Railway Station", "The outline is OpenStreetMap's, and so is the platform's line. The heights, how far the long roof over the platform reaches, the windows and the colors are estimated from the open photos Lamphun Train Station.jpg and Станция Лампхун (20260423084652).jpg, (20260423084656).jpg and (20260423084818).jpg on Wikimedia Commons, which show the platform side.");
}

// Wat Phra Yuen: the stepped chedi with a standing Buddha on each side, the main hall to the east, and the ordination hall to the north.
{
  const m = model([18.57607, 99.0198]), T = rad(-14), MOSS = "#77736a", STONE = "#cfcabd";
  tower(m, [0, 0], 4, T, [[-1, sq(9.6), MOSS], [0.9, sq(9.5), STONE], [1.3, sq(9.5), MOSS], [1.3001, sq(8.6), STONE], [2.6, sq(8.5), MOSS], [3, sq(8.8), MOSS], [3.0001, sq(8), STONE], [4.4, sq(7.9), MOSS], [4.8, sq(8.1), MOSS], [4.8001, sq(4.4), MOSS], [5.8, sq(4.3), "#e0b02c"], [6.9, sq(4.1), STONE], [10.2, sq(3.9), MOSS], [10.8, sq(4.4), MOSS], [11.2, sq(3.4), MOSS], [12, sq(3), STONE], [12.4, sq(2.4), MOSS], [13.2, sq(1.7), MOSS], [13.21, sq(1.7), MOSS]]);
  for (const s of sides(m, [0, 0], T)) {
    s.box(4, 5, -1.5, 1.5, 4.8, 10.4, STONE); s.panel(5.03, 1, [[-0.95, 5.4], [0.95, 5.4], [0.95, 9], [0, 10], [-0.95, 9]], "#5f5a52"); s.box(4.95, 5.35, -0.42, 0.42, 5.5, 8.6, GOLD); ball(m, spot2(s, 5.15, 0), 8.95, 0.36, GOLD); s.prism([[-1.8, 10.4], [1.8, 10.4], [0, 12.4]], 3.4, 5.1, MOSS);
    for (let i = 0; i < 8; i++) s.box(8 + i * 0.55, 8.6 + i * 0.55, -1.3, 1.3, -1, 4.6 - i * 0.58, "#a39d90");
    const p = spot2(s, 7.1, 7.1); tower(m, p, 10, 0, [[4.7, 0.9, STONE], [5.5, 0.8, MOSS], [5.8, 0.6, STONE], [6.6, 0.35, MOSS], [8.2, 0.05, GOLD], [8.21, 0.05, GOLD]]);
    const q = spot2(s, 3.3, 3.3); tower(m, q, 6, 0, [[11, 0.55, MOSS], [11.8, 0.4, STONE], [13.2, 0.05, MOSS], [13.21, 0.05, MOSS]]);
  }
  tower(m, [0, 0], 12, 0, [[13.2, 1.5, STONE], [14, 1.2, MOSS], [14.3, 0.7, GOLD], [15.2, 0.5, GOLD], [17.2, 0.05, GOLD], [17.21, 0.05, GOLD]]);
  const K = { wall: 0, tile: "#6e3a35", trim: "#c79a3e", horn: "#d2a22c", white: WHITE, front: "#b8923f", door: "#7c4a2c" };
  const one = axis(m, [39.8, -8], rad(-15)), two = axis(m, m.spot([18.576343, 99.020125]), rad(-17.6)); one.m = m; two.m = m;
  hall(one, { ...K, half: 11.6, w: 7, steps: [[13, 11.4, 6.6], [10.2, 12.4, 7.6], [7, 13.4, 8.6]], base: 2.4, white: "#e3cf9a", pillars: "#b8923f" });
  hall(two, { ...K, half: 10.4, w: 5.9, steps: [[12, 9.4, 5.4], [8.6, 10.4, 6.4]], base: 1.3, pillars: WHITE });
  m.save("n1628628252", "Wat Phra Yuen", "The chedi stands on the four standing Buddhas that OpenStreetMap marks around it. The ordination hall has OpenStreetMap's outline, and the main hall Overture's. The heights, about 17 m for the chedi and 13 m for the main hall, the steps and the colors are estimated from the open photos Lamphun - Wat Phra Yuen วัดพระยืน ลำพูน (2026) - IMG 01.jpg, 05, 09, 10 and 12 on Wikimedia Commons.", ["w1450672198", "w1474105010"]);
}
