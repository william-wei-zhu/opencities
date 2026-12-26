// Draws the landmarks of Uthai Thani as light 3D models. Run: node site/scripts/art/uthai-thani.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each model's notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/uthai-thani/", import.meta.url), out = new URL("buildings/", place);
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
const GOLD = "#d2a22c", BRIGHT = "#e2b843", DEEP = "#b58722";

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
/** Rounded shapes along an axis, from [height, middle along, middle across, half length, half width] rings. */
const round = (m, a, rings, color, n = 14) => { const ring = ([, u, v, ru, rv]) => Array.from({ length: n }, (_, i) => a.at(u + ru * cos((i * 2 * PI) / n), v + rv * sin((i * 2 * PI) / n)).slice(0, 2)); for (let i = 0; i + 1 < rings.length; i++) m.solid(ring(rings[i]), rings[i][0], ring(rings[i + 1]), rings[i + 1][0], color); };
const spot2 = (a, u, v) => a.at(u, v).slice(0, 2);

const sq = (h) => h * Math.SQRT2, rad = (deg) => (deg * PI) / 180;
/** Four sides of a square, each as an axis that points away from the middle. */
const sides = (m, c, T) => [0, 1, 2, 3].map((i) => axis(m, c, T + (i * PI) / 2));

const TILE = "#a59fc0", WALL = "#b38d58", INLAY = "#8a5a48", DARK = "#33291f";
/** A slim spire on a gable or a roof, `k` high. */
const spire = (m, p, z, k, r) => tower(m, p, 6, 0, [[z, r, DEEP], [z + k * 0.1, r * 0.95, GOLD], [z + k * 0.2, r * 0.6, DEEP], [z + k * 0.24, r * 0.66, BRIGHT], [z + k * 0.42, r * 0.3, GOLD], [z + k, 0.03, GOLD], [z + k + 0.01, 0.03, GOLD]]);
/** A small golden gable that looks out of a roof at `u1`: two thick sloping edges, a carved field and a horn. */
const gablet = (a, v, u0, u1, w, eave, ridge) => {
  a.prism([[v - w, eave], [v + w, eave], [v, ridge]], u0, u1 - 0.3, TILE, DEEP);
  for (const s of [1, -1]) { const q = [[v + s * (w + 0.25), eave - 0.1], [v, ridge + 0.4], [v, ridge - 0.35], [v + s * (w - 0.45), eave - 0.1]]; a.prism(s > 0 ? q : q.reverse(), u1 - 0.35, u1, BRIGHT); a.horn(u1 - 0.2, v + s * w, eave, 0.05, s * 0.3, 0.9, GOLD); }
  a.horn(u1 - 0.2, v, ridge + 0.3, 0.3, 0, 1.1, GOLD);
};

// The Golden Castle of Wat Tha Sung: three square floors with rows of golden gables, and an open spire over a standing Buddha.
{
  const m = model([15.329346, 100.069214]), T = rad(6.5), S = sides(m, [0, 0], T), a = S[0];
  for (let i = 0; i < 8; i++) a.box(-20.5 - (7 - i) * 0.8, 20.5 + (7 - i) * 0.8, -20.5 - (7 - i) * 0.8, 20.5 + (7 - i) * 0.8, i ? 0.32 + (i - 1) * 0.28 : -2, 0.32 + i * 0.28, "#9c8f86", "#b3a79c");
  const floor = 2.3;
  a.box(-16.8, 16.8, -16.8, 16.8, floor, 7.8, INLAY); a.box(-17.6, 17.6, -17.6, 17.6, 7.2, 8, DEEP, TILE);
  a.box(-16.5, 16.5, -16.5, 16.5, 8, 13, WALL); a.box(-17.2, 17.2, -17.2, 17.2, 12.5, 13.3, GOLD, TILE);
  a.box(-13.5, 13.5, -13.5, 13.5, 13.3, 15.4, WALL, TILE); a.box(-9.8, 9.8, -9.8, 9.8, 15.4, 20.9, WALL); a.box(-10.5, 10.5, -10.5, 10.5, 20.4, 21.2, GOLD, TILE);
  a.box(-7.4, 7.4, -7.4, 7.4, 21.2, 27, "#d5d0dc"); a.box(-7.8, 7.8, -7.8, 7.8, 27, 27.7, GOLD, DEEP);
  for (const [i, f] of S.entries()) {
    // The porch: eight pointed doorways between golden pillars.
    for (let k = 0; k < 8; k++) { const v = -15.75 + k * 4.5; gablet(f, v, 16.4, 20.4, 2.1, 6.2, 9); f.panel(16.86, 1, [[v - 1.15, floor], [v + 1.15, floor], [v + 1.15, 5], [v, 6.4], [v - 1.15, 5]], DARK); for (const s of [1, -1]) f.box(19.3, 19.8, v + s * 1.75 - 0.25, v + s * 1.75 + 0.25, floor, 6.3, GOLD); }
    f.box(19.2, 20, -18, 18, 6, 6.5, DEEP, GOLD);
    // The second floor: windows with golden frames, and seven gables with spires.
    for (let k = 0; k < 13; k++) { const v = -14.7 + k * 2.45, big = k % 2 === 0; f.box(16.5, 16.62, v - (big ? 0.6 : 0.45), v + (big ? 0.6 : 0.45), 8.9, big ? 11.4 : 11.9, GOLD); f.panel(16.65, 1, [[v - 0.32, 9.2], [v + 0.32, 9.2], [v + 0.32, 10.8], [v - 0.32, 10.8]], DARK); }
    for (let k = 0; k < 7; k++) { const v = -14.7 + k * 4.9; gablet(f, v, 13.4, 17.1, 1.75, 13.3, 16.7); if (k && k < 6) spire(m, spot2(f, 15.2, v), 15.6, 7, 1.05); }
    // The third floor.
    for (let k = 0; k < 7; k++) { const v = -8.1 + k * 2.7; f.box(9.8, 9.92, v - 0.55, v + 0.55, 16.4, 19.2, GOLD); f.panel(9.95, 1, [[v - 0.3, 16.8], [v + 0.3, 16.8], [v + 0.3, 18.6], [v - 0.3, 18.6]], DARK); }
    for (let k = 0; k < 4; k++) { const v = -8.1 + k * 5.4; gablet(f, v, 7.4, 10.4, 1.8, 21.2, 24.7); if (k && k < 3) spire(m, spot2(f, 8.9, v), 23.6, 7.4, 1.05); }
    const c = axis(m, [0, 0], T + PI / 4 + (i * PI) / 2); spire(m, spot2(c, 14.9 * Math.SQRT2, 0), 15.6, 7.6, 1.25); spire(m, spot2(c, 8.5 * Math.SQRT2, 0), 23.6, 8, 1.25);
    // The steps under the open spire, with flames at the corners, and its pillars.
    for (const [z, h] of [[27.7, 4.9], [29.4, 4.4], [31.1, 3.9]]) { if (!i) { a.box(-h, h, -h, h, z, z + 1.3, DEEP, GOLD); a.box(-h - 0.25, h + 0.25, -h - 0.25, h + 0.25, z + 1.3, z + 1.7, GOLD); } c.horn(h * Math.SQRT2 - 0.1, 0, z + 1.4, 0.9, 0, 1.6, BRIGHT); }
    f.box(3.6, 5.1, -0.85, 0.85, 27.7, 32.8, BRIGHT, GOLD);
    const p = spot2(c, 2.35 * Math.SQRT2, 0); tower(m, p, 4, T, [[32.8, 0.95, DEEP], [33.8, 0.75, GOLD], [37.4, 0.7, DEEP], [38.8, 1.35, GOLD], [38.81, 1.35, GOLD]]); f.prism([[-1.8, 38.8], [-1.3, 37.6], [0, 38.3], [1.3, 37.6], [1.8, 38.8]].reverse(), 2.2, 2.6, GOLD);
  }
  tower(m, [0, 0], 10, 0, [[32.8, 0.85, DEEP], [33.2, 0.6, BRIGHT], [35.2, 0.55, BRIGHT], [36.3, 0.75, BRIGHT], [36.7, 0.3, BRIGHT], [36.9, 0.36, BRIGHT], [37.6, 0.28, GOLD], [38, 0.03, GOLD], [38.01, 0.03, GOLD]]);
  tower(m, [0, 0], 12, T, [[38.8, 3.7, DEEP], [39.4, 3.75, GOLD], [40, 3.1, DEEP], [40.05, 2.95, GOLD], [40.9, 2.5, DEEP], [40.95, 2.4, GOLD], [41.8, 1.95, DEEP], [41.85, 1.85, GOLD], [42.7, 1.4, DEEP], [42.75, 1.2, BRIGHT], [45, 0.6, GOLD], [45.6, 0.5, DEEP], [46.6, 0.42, GOLD], [48.6, 0.22, BRIGHT], [53.6, 0.08, GOLD], [53.8, 0.45, GOLD], [54.4, 0.3, GOLD], [55, 0.03, GOLD], [55.01, 0.03, GOLD]]);
  m.save("w1425745439", "Golden Castle, Wat Tha Sung", "The square is OpenStreetMap's. The floors, gables, spires and colors, and the height of about 55 m, are estimated from the open photos (2023) วัดจันทาราม (วัดท่าซุง) อ.เมือง จ.อุทัยธานี (1), (22), (26) and (32).jpg on Wikimedia Commons. The four sides are drawn alike, which the photos of two corners support, but the real front has more carving.");
}

// The white hall that faces the Golden Castle, and the paved avenue with palms between them.
{
  const m = model([15.331329, 100.068992]), T = rad(-83.2), a = axis(m, [0, 0], T), W = "#eef0f0", L = "#d6dadd", chances = chance(17);
  a.box(-14, 14, -20.6, 20.6, -1, 1.6, L); a.box(-8.4, 12, -12.6, 12.6, 1.6, 9.6, W, "#c9ccce"); a.box(-8.6, 12.2, -12.6, 12.6, 9, 9.7, L, "#c9ccce"); a.box(8.6, 13.4, -12.6, 12.6, 1.6, 5.4, W);
  for (const s of [1, -1]) {
    const lo = Math.min(s * 12.4, s * 20.4), hi = Math.max(s * 12.4, s * 20.4); a.box(-13.8, 11, lo, hi, 1.6, 11.2, W, "#c9ccce"); a.box(-14.1, 11.3, lo - 0.3, hi + 0.3, 10.2, 11.4, L, "#c9ccce");
    a.box(12.1, 12.15, Math.min(s * 6, s * 9), Math.max(s * 6, s * 9), 1.6, 1.61, L); a.panel(13.45, 1, [[s * 8.2 - 1.3, 1.7], [s * 8.2 + 1.3, 1.7], [s * 8.2 + 1.3, 4.5], [s * 8.2 - 1.3, 4.5]], "#a9b4ba"); for (let i = 0; i < 6; i++) a.box(13.4 + i * 0.55, 13.95 + i * 0.55, s * 8.2 - 1.6, s * 8.2 + 1.6, -1, 1.5 - i * 0.24, L, W);
    const p = spot2(a, 13, s * 17); tower(m, p, 8, T, [[-1, 3.8, L], [1.6, 3.8, W], [1.61, 3.1, W], [6.2, 3.1, L], [6.6, 3.5, W], [6.61, 3, L], [7.3, 2.8, W], [7.31, 2.2, L], [8.2, 1.9, W], [8.9, 1.4, W], [11, 1, L], [11.2, 1.3, W], [12.2, 1.1, W], [13.2, 0.3, GOLD], [14.2, 0.04, GOLD], [14.21, 0.04, GOLD]]); a.panel(16.05, 1, [[s * 17 - 0.6, 1.9], [s * 17 + 0.6, 1.9], [s * 17 + 0.6, 4], [s * 17, 5.2], [s * 17 - 0.6, 4]], "#5b6167");
    for (const [u, v] of [[17, 12.2], [11, 23.4]]) tower(m, spot2(a, u, s * v), 8, T, [[-1, 1.5, L], [1, 1.4, W], [1.8, 1, L], [2.6, 0.8, W], [3.6, 0.55, L], [3.7, 0.72, W], [4.6, 0.6, W], [5.4, 0.04, W], [5.41, 0.04, W]]);
  }
  // The tall gabled front with its window and the standing Buddha.
  a.box(11, 27, -4.6, 4.6, -1, 1.6, L, W); a.box(11, 26, -4.3, 4.3, 1.6, 8.4, W); a.roof({ u0: 10, u1: 26.8, w: 5.7, ridge: 15.4, eave: 7, tile: W, trim: L, horn: "#d9ab2c", out: [0, 1] }); a.gable(26.05, 1, 5.4, 15.4, 7, W);
  a.panel(26.1, 1, [[-0.95, 1.8], [0.95, 1.8], [0.95, 8], [0, 9.8], [-0.95, 8]], "#c79a2c"); a.panel(26.14, 1, [[-0.75, 2], [0.75, 2], [0.75, 7.8], [0, 9.2], [-0.75, 7.8]], "#5d7780"); for (const s of [1, -1]) a.panel(26.1, 1, [[s * 3 - 0.35, 2.6], [s * 3 + 0.35, 2.6], [s * 3 + 0.35, 5.2], [s * 3, 6], [s * 3 - 0.35, 5.2]], "#3f454a");
  { const q = spot2(a, 27, 0); tower(m, q, 10, 0, [[1.6, 0.9, W], [2.5, 0.7, W], [2.51, 0.5, GOLD], [4.3, 0.36, BRIGHT], [5.4, 0.5, BRIGHT], [5.7, 0.2, BRIGHT], [5.85, 0.25, BRIGHT], [6.3, 0.2, GOLD], [6.8, 0.03, GOLD], [6.81, 0.03, GOLD]]); }
  // The avenue: colored paving with round patterns, hedges and two rows of palms.
  a.box(29, 195, -12, 12, -2, 0.36, "#d8a584"); for (let u = 44; u < 190; u += 29) { tower(m, spot2(a, u, 0), 20, 0, [[0.36, 7.5, "#8a4c40"], [0.42, 7.5, "#e8d3ac"], [0.43, 7.5, "#e8d3ac"]]); tower(m, spot2(a, u, 0), 16, 0, [[0.43, 4, "#a9685a"], [0.48, 4, "#a9685a"], [0.49, 4, "#a9685a"]]); }
  for (const s of [1, -1]) for (let u = 34; u < 145; u += 11.5) {
    a.box(u, u + 8.5, s * 13.4 - 1, s * 13.4 + 1, -1, 0.95, "#5f8a3c", "#6d9a45");
    const p = spot2(a, u + 4, s * 16.5), k = 8 + chances() * 2.5; tower(m, p, 5, 0, [[-1, 0.25, "#8a7a66"], [k, 0.18, "#8a7a66"], [k + 0.01, 0.18, "#8a7a66"]]);
    for (let i = 0; i < 7; i++) { const f = axis(m, p, (i * 2 * PI) / 7 + chances()), g = (c) => { m.face(c, "#5d8436"); m.face([...c].reverse(), "#4f7330"); }; g([f.at(0.1, -0.2, k + 0.2), f.at(1.7, -0.75, k + 1), f.at(1.7, 0.75, k + 1), f.at(0.1, 0.2, k + 0.2)]); g([f.at(1.7, -0.75, k + 1), f.at(3, -0.3, k - 0.5), f.at(3, 0.3, k - 0.5), f.at(1.7, 0.75, k + 1)]); }
  }
  m.save("w1425745440", "White hall and avenue, Wat Tha Sung", "The hall and its front stand on OpenStreetMap's outlines. The height, about 17 m, the parts, the avenue's width, patterns and palms, and the colors are estimated from the open photos (2023) วัดจันทาราม (วัดท่าซุง) อ.เมือง จ.อุทัยธานี (15), (17) and (20).jpg on Wikimedia Commons. Open Sentinel-2 pictures show the avenue between the hall and the Golden Castle.", ["w1425745441"]);
}

// Wat Uposatharam on the Sakae Krang River: two white halls, three old chedis in front of them, and the eight-sided pavilion.
{
  const m = model([15.384, 100.03055]), T = rad(30.9), a = axis(m, [0, 0], T), RED = "#8f4230", STONE = "#cfcbc1", MOSS = "#a5a198", W = "#efece4";
  a.box(1.5, 32, -25, 5.5, -2, 0.75, STONE, "#c08a6c"); a.box(1.2, 1.8, -25.3, 5.8, -2, 1.1, STONE); for (const v of [-25.3, 5.2]) a.box(1.2, 32, v, v + 0.6, -2, 1.1, STONE);
  for (const [u, v, trim, face] of [[20.1, -4, "#8a4a35", "#b98a35"], [20.2, -17.2, "#f0ede6", "#dedad0"]]) {
    const h = axis(m, spot2(a, u, v), T), B = 0.75;
    h.box(-7.4, 7.4, -4.4, 4.4, B, B + 0.6, W); h.box(-6.9, 4, -3.7, 3.7, B, 5.6, W);
    for (const [k, r, e] of [[7.4, 9.4, 5], [5.2, 10.4, 5.9]]) h.roof({ u0: -k, u1: k, w: 4.7, ridge: r, eave: e, tile: RED, trim, horn: trim });
    h.gable(-6.95, -1, 4.6, 9.4, 5, face); h.gable(5.6, 1, 4.6, 9.4, 5, "#b98a35");
    for (const s of [-1, 1]) { h.box(5.5, 6.2, s * 3.4 - 0.35, s * 3.4 + 0.35, B, 5.3, W); h.box(5.7, 6.4, s * 1.5 - 0.35, s * 1.5 + 0.35, B, 6.4, W); for (let x = -5.2; x < 3.5; x += 2.6) { h.box(x - 0.55, x + 0.55, s * 3.78 - 0.1, s * 3.78 + 0.1, 1.8, 3.9, "#dcd8ce"); h.window(x, s * 3.9, s, 0.33, 2, 3.6, "#4a2a20"); } }
    h.panel(4.05, 1, [[-0.7, 1.35], [0.7, 1.35], [0.7, 3.9], [-0.7, 3.9]], "#8c2f22"); h.box(-7.15, -6.85, -0.55, 0.55, 1.6, 4.1, "#dcd8ce");
  }
  const B = 0.75, low = (p, r, list, n = 4) => tower(m, p, n, T, list.map(([z, k, c]) => [B + z, (n === 4 ? sq(k) : k) * r, c]));
  const n = spot2(a, 7.6, 0.3), c = spot2(a, 7.3, -8.3), s = spot2(a, 7, -17.3);
  // The northern one: tall steps with cut corners and a plain body.
  low(n, 1, [[0, 2.5, MOSS], [0.7, 2.4, STONE], [0.71, 2.1, MOSS], [1.4, 2, STONE], [1.41, 1.8, MOSS], [2.1, 1.65, STONE], [2.8, 1.35, MOSS], [3.4, 1.1, STONE], [5.6, 0.8, MOSS], [5.9, 1, STONE], [6.2, 0.7, STONE], [6.21, 0.7, STONE]], 8);
  tower(m, n, 10, 0, [[B + 6.2, 0.75, MOSS], [B + 6.7, 0.62, STONE], [B + 8.6, 0.25, STONE], [B + 10.8, 0.03, W], [B + 10.81, 0.03, W]]);
  // The middle one: four niches with Buddhas, small spires at its corners and a tall lotus bell.
  low(c, 1, [[0, 2.9, MOSS], [0.6, 2.8, STONE], [0.61, 2.5, MOSS], [1.2, 2.4, STONE], [1.21, 2.1, STONE], [1.6, 1.9, STONE], [1.61, 1.3, W], [3.9, 1.2, STONE], [3.91, 1, MOSS], [4.6, 0.8, MOSS], [4.61, 0.8, MOSS]]);
  for (const f of sides(m, c, T)) { f.box(1, 1.75, -0.6, 0.6, B + 1.6, B + 3.4, W); f.prism([[-0.75, B + 3.4], [0.75, B + 3.4], [0, B + 4.4]], 1, 1.85, W); f.panel(1.78, 1, [[-0.35, B + 1.8], [0.35, B + 1.8], [0.35, B + 2.9], [0, B + 3.3], [-0.35, B + 2.9]], "#c9a14a"); }
  for (let i = 0; i < 4; i++) { const q = axis(m, c, T + PI / 4 + (i * PI) / 2), p = spot2(q, 1.75, 0); tower(m, p, 6, 0, [[B + 1.6, 0.42, W], [B + 3.6, 0.36, STONE], [B + 4.2, 0.2, STONE], [B + 6, 0.03, W], [B + 6.01, 0.03, W]]); }
  tower(m, c, 12, 0, [[B + 4.6, 1.05, STONE], [B + 5.1, 1.15, MOSS], [B + 5.5, 0.85, STONE], [B + 7.2, 0.5, MOSS], [B + 7.4, 0.62, STONE], [B + 7.8, 0.4, MOSS], [B + 8, 0.45, STONE], [B + 9, 0.22, W], [B + 12, 0.03, W], [B + 12.01, 0.03, W]]);
  // The southern one: a round bell on lotus petals.
  tower(m, s, 16, 0, [[B, 2.5, MOSS], [B + 0.5, 2.4, STONE], [B + 0.6, 2.1, STONE], [B + 1, 2.25, STONE], [B + 1.4, 2.2, W], [B + 1.8, 1.9, MOSS], [B + 2.3, 1.6, "#8f8b82"], [B + 3.4, 1.4, "#8f8b82"], [B + 4.6, 1.2, MOSS], [B + 5, 0.9, STONE], [B + 5.01, 0.95, STONE], [B + 5.6, 0.7, MOSS], [B + 5.7, 0.78, STONE], [B + 7.6, 0.28, STONE], [B + 8.4, 0.2, W], [B + 10.8, 0.03, W], [B + 10.81, 0.03, W]]);
  // The eight-sided pavilion with its two arched porches.
  const o = spot2(a, -12.3, -4.6), O = "#ebe6da", b = axis(m, o, T), ring = [[-1, 4.4, O], [0.6, 4.4, O], [0.61, 4.1, O], [3.6, 4.1, STONE], [3.9, 4.2, O], [3.91, 4, O], [6.6, 4, "#8d8a84"], [6.7, 4.7, "#77746f"], [9.6, 0.4, STONE], [10.2, 0.12, STONE], [10.21, 0.1, STONE]];
  tower(m, o, 8, T, ring);
  for (let i = 0; i < 8; i++) { const f = axis(m, o, T + (i * PI) / 4), k = 4.1 * cos(PI / 8); f.box(k - 0.1, k + 0.02, -0.5, 0.5, 4.2, 6, "#d5cfc0"); f.panel(k + 0.05, 1, [[-0.36, 4.3], [0.36, 4.3], [0.36, 5.8], [-0.36, 5.8]], "#6d4434"); }
  for (const d of [-1, 1]) { const f = axis(m, o, T + (d * PI) / 2); f.box(3.6, 5.6, -1.3, 1.3, -1, 3.9, O); f.box(3.6, 5.6, -1.3, 1.3, 3.9, 6.2, O); f.prism([[-1.4, 6.2], [1.4, 6.2], [1, 7], [0, 7.3], [-1, 7]], 3.6, 5.7, STONE); f.panel(5.63, 1, [[-0.6, 4], [0.6, 4], [0.6, 5.3], [0, 5.9], [-0.6, 5.3]], "#6b5a48"); for (let i = 0; i < 8; i++) f.box(4, 5.4, -1.3 - (i + 1) * 0.55, -1.3 - i * 0.55, -1, 3.9 - i * 0.48, O, "#d5cfc0"); }
  m.save("w1485650898", "Wat Uposatharam", "The spots and sizes of the two halls and three chedis are OpenStreetMap's, and the eight-sided pavilion stands on Overture's outline. Heights, about 13 m at most, parts and colors are estimated from the open photos Uposataram temple 1, 3 and 4.jpg, วัดอุโปสถาราม.JPG, วัดอุโปสถาราม1.jpg and วัดอุโปสถาราม อุทัยธานี02.jpg on Wikimedia Commons. The direction of the pavilion's porches and the edge of the terrace are guesses.", ["w1485650900", "w1485650901", "w1485650902", "w1485650903", "w1485650904"]);
}

// Wat Sangkat Rattana Khiri on Khao Sakae Krang: the pointed Mondop on the hilltop, with the standing and the laughing Buddha beside it.
const HILL = [15.37848, 100.01691];
{
  const m = model(HILL), T = rad(6.7), S = sides(m, [0, 0], T), a = S[0], CREAM = "#e3cf96", RED = "#7c2c33", BLUE = "#33557c";
  a.box(-5.6, 5.6, -5.6, 5.6, -3, 0.45, "#55585c"); a.box(-5, 5, -5, 5, 0.45, 0.9, "#6b6e72"); a.box(-3, 3, -3, 3, 0.9, 7.6, CREAM);
  for (const f of S) {
    for (const v of [-3.9, -1.35, 1.35, 3.9]) { f.box(3.55, 4.25, v - 0.35, v + 0.35, 0.9, 7.6, CREAM); f.box(3.45, 4.35, v - 0.45, v + 0.45, 0.9, 1.7, GOLD); f.box(3.45, 4.35, v - 0.45, v + 0.45, 6.6, 7.6, GOLD); }
    f.panel(3.03, 1, [[-0.9, 0.9], [0.9, 0.9], [0.9, 3.3], [0, 4.8], [-0.9, 3.3]], RED); f.panel(3.05, 1, [[-0.6, 0.9], [0.6, 0.9], [0.6, 3.1], [-0.6, 3.1]], DARK);
  }
  for (let i = 0; i < 7; i++) { const h = 4.75 - i * 0.6, z = 7.6 + i * 0.95; a.box(-h, h, -h, h, z, z + 0.4, RED, GOLD); a.box(-h + 0.2, h - 0.2, -h + 0.2, h - 0.2, z + 0.4, z + 0.95, DEEP, GOLD); for (const f of S) { const k = Math.max(1, 5 - i); for (let j = 0; j < k; j++) { const v = k === 1 ? 0 : -h * 0.8 + (j * h * 1.6) / (k - 1); f.prism([[v - 0.45, z + 0.4], [v + 0.45, z + 0.4], [v, z + 1.35]], h - 0.35, h, BRIGHT, GOLD); } f.horn(h - 0.1, h - 0.1, z + 0.4, 0.2, 0.2, 1, BRIGHT); } }
  tower(m, [0, 0], 4, T, [[14.2, 1.15, BLUE], [15.8, 0.75, GOLD], [15.81, 1, DEEP], [16.1, 0.95, GOLD], [16.6, 0.6, DEEP], [17.6, 0.42, BRIGHT], [19.4, 0.2, GOLD], [21.3, 0.06, GOLD], [21.4, 0.4, GOLD], [21.7, 0.3, GOLD], [22.3, 0.03, GOLD], [22.31, 0.03, GOLD]]);
  // The two statues on their stone blocks look east over the terrace.
  const at = m.spot([15.378634, 100.016885]), E = axis(m, at, 0), F = axis(m, m.spot([15.378691, 100.016877]), 0), BRONZE = "#4b3a2e";
  E.box(-2, 2, -2.6, 2.6, -3, 1.7, "#b9b7b0"); tower(m, at, 12, 0, [[1.7, 1.3, GOLD], [2.6, 1, DEEP], [2.61, 0.62, BRONZE], [5.2, 0.55, BRONZE], [6.9, 0.8, BRONZE], [7.3, 0.3, BRONZE], [7.5, 0.4, BRONZE], [8.2, 0.34, BRONZE], [8.6, 0.04, BRONZE], [8.61, 0.04, BRONZE]]);
  F.box(-2.4, 2.4, -3.6, 3.6, -3, 1.7, "#b9b7b0"); round(m, F, [[1.7, 0, 0, 1.6, 2.3], [2.6, 0, 0, 1.5, 2.1], [3.4, 0, 0, 1.3, 1.5], [4.8, 0, 0, 1.1, 1.4], [5.2, 0, 0, 0.6, 0.7], [5.3, 0.1, 0, 0.7, 0.75], [6.2, 0.1, 0, 0.75, 0.8], [6.9, 0, 0, 0.35, 0.4]], GOLD, 12);
  m.save("n14483086504", "Wat Sangkat Rattana Khiri", "The Mondop stands on OpenStreetMap's point, with the size of an outline in Overture. Its height, about 22 m, its parts and colors, and the two statues are estimated from the open photos (2023) วัดสังกัสรัตนคีรี อ.เมือง จ.อุทัยธานี (15) and (125).jpg, and the photo of the statues in the same category on Wikimedia Commons. That the statues look east is a guess from that photo.");
}

// The long stairs up to it, on the map's ground.
if (existsSync(new URL("scene.json", place))) {
  const { hills } = JSON.parse(readFileSync(new URL("scene.json", place))), { center } = JSON.parse(readFileSync(new URL("place.json", place))); let sum = 0; const heights = hills.steps.map((s) => hills.low + (sum += s) / 10);
  const ground = ([lat, lon]) => { const cell = (2 * hills.half) / (hills.across - 1), x = ((lon - center[1]) * KY * cos((center[0] * PI) / 180) + hills.half) / cell, y = (hills.half - (lat - center[0]) * KY) / cell, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (a, b) => heights[b * hills.across + a]; return f(i, j) * (1 - u) * (1 - v) + f(i + 1, j) * u * (1 - v) + f(i, j + 1) * (1 - u) * v + f(i + 1, j + 1) * u * v; };
  const FOOT = [15.3784 - 292.3 / KY, 100.0166 + 101.8 / 107340], m = model(FOOT), zero = ground(FOOT), line = [[101.8, -292.3], [96.7, -264], [85, -205.8], [59, -100.2], [53.1, -72.4], [44.1, -34.3], [36.5, -2]].map(([e, n]) => [e - 101.8, n + 292.3]);
  const pts = []; for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let j = 0; j < n; j++) pts.push([p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]); } pts.push(line.at(-1));
  const z = pts.map((q, i) => (i ? Math.max(0.6, ground([FOOT[0] + q[1] / KY, FOOT[1] + q[0] / 107340]) - zero + 0.7) : 0.5));
  const strip = (u0, u1, up, color, down) => { for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[1] - p[1]) / l, y = -(q[0] - p[0]) / l, g = (r, k, h) => [r[0] + x * k, r[1] + y * k, h]; m.face([g(p, u0, z[i] + up), g(p, u1, z[i] + up), g(q, u1, z[i + 1] + up), g(q, u0, z[i + 1] + up)], color); m.face([g(p, u1, z[i] - down), g(q, u1, z[i + 1] - down), g(q, u1, z[i + 1] + up), g(p, u1, z[i] + up)], color); m.face([g(q, u0, z[i + 1] - down), g(p, u0, z[i] - down), g(p, u0, z[i] + up), g(q, u0, z[i + 1] + up)], color); } };
  strip(-1.9, 1.9, 0, "#a5a5a3", 3); strip(-2.7, -1.9, 1, "#c4c5c3", 3); strip(1.9, 2.7, 1, "#c4c5c3", 3);
  // Lamps on both sides, each with a golden bird, on yellow posts.
  for (let i = 1; i < pts.length - 2; i += 2) for (const s of [1, -1]) { const p = [pts[i][0] + s * 3.1, pts[i][1] + s * 0.7]; tower(m, p, 4, 0, [[z[i] - 2, 0.16, "#e0b43a"], [z[i] + 3.6, 0.14, GOLD], [z[i] + 3.61, 0.45, BRIGHT], [z[i] + 4.3, 0.1, GOLD], [z[i] + 4.31, 0.1, GOLD]]); }
  m.save("w160079240", "Stairs of Khao Sakae Krang", "The line of the 452 steps is OpenStreetMap's, laid on the map's ground, and drawn on to the terrace. The gray naga walls are drawn plain. They, the lamps and the colors are estimated from the open photos (2023) วัดสังกัสรัตนคีรี อ.เมือง จ.อุทัยธานี (45) and (80).jpg on Wikimedia Commons.");
}

// Wat Mani Sathit Kapittharam: the white prang on its steps.
{
  const m = model([15.383539, 100.023783]), T = rad(11.5), S = sides(m, [0, 0], T), a = S[0], W = "#eceef0", L = "#d3d8de", up = (z) => 6.95 + (z - 6.95) * 1.35;
  tower(m, [0, 0], 8, T, [[-1, 6, L], [0.6, 6, W], [0.61, 5.5, L], [1.3, 5.5, W], [1.31, 5, L], [2, 5, W], [2.01, 5, W]]);
  for (const [z, h, w] of [[2, 0.5, 4], [2.5, 1.3, 3.7], [3.8, 0.35, 3.95], [4.15, 1.1, 3.1], [5.25, 0.35, 3.4], [5.6, 1, 2.5], [6.6, 0.35, 2.8]]) { a.box(-w, w, -w * 0.72, w * 0.72, z, z + h, h < 0.6 ? W : L, W); a.box(-w * 0.72, w * 0.72, -w, w, z, z + h, h < 0.6 ? W : L, W); a.box(-w * 0.88, w * 0.88, -w * 0.88, w * 0.88, z, z + h, h < 0.6 ? W : L, W); }
  for (const f of S) { for (const [z, w] of [[4.15, 3.75], [6.95, 2.65]]) for (let v = -w * 0.62; v <= w * 0.63; v += w * 0.31) f.box(w - 0.3, w - 0.05, v - 0.14, v + 0.14, z, z + 0.65, W); }
  for (let i = 0; i < 9; i++) S[2].box(2.3 + i * 0.4, 2.7 + i * 0.4, -0.8, 0.8, 2, 6.9 - i * 0.54, W, L);
  for (const [z, w] of [[6.95, 1.9], [7.5, 1.65], [8.05, 1.4], [8.6, 1.2]]) { a.box(-w, w, -w * 0.7, w * 0.7, up(z), up(z + 0.4), L, W); a.box(-w * 0.7, w * 0.7, -w, w, up(z), up(z + 0.4), L, W); a.box(-w * 0.8, w * 0.8, -w * 0.8, w * 0.8, up(z), up(z + 0.55), W); }
  a.box(-0.95, 0.95, -0.95, 0.95, up(9.1), up(11), W); for (const f of S) { f.box(0.9, 1.2, -0.45, 0.45, up(9.1), up(10.3), W); f.panel(1.22, 1, [[-0.25, up(9.3)], [0.25, up(9.3)], [0.25, up(10)], [-0.25, up(10)]], "#4f4c48"); f.prism([[-0.6, up(10.3)], [0.6, up(10.3)], [0, up(11.4)]], 0.8, 1.2, GOLD); tower(m, spot2(f, 0.95, 0), 6, 0, [[up(11), 0.32, W], [up(12), 0.26, W], [up(12.4), 0.05, GOLD], [up(12.8), 0.02, GOLD], [up(12.81), 0.02, GOLD]]); }
  tower(m, [0, 0], 12, T, [[up(11), 0.95, W], [up(11.6), 0.98, L], [up(11.65), 0.93, W], [up(12.2), 0.92, L], [up(12.25), 0.86, W], [up(12.8), 0.8, L], [up(12.85), 0.73, W], [up(13.4), 0.55, L], [up(13.8), 0.15, GOLD], [up(14.6), 0.04, GOLD], [up(14.61), 0.04, GOLD]]);
  m.save("w1486031997", "Wat Mani Sathit Kapittharam", "The spot and size are OpenStreetMap's. The height, about 17 m, the steps and the colors are estimated from the open photo (2023) วัดมณีสถิตกปิฏฐาราม อ.เมือง จ.อุทัยธานี (14).jpg on Wikimedia Commons, which shows it from one side. The side with the stairs is a guess.");
}

// The map's own trees also fill the paved hilltop, the stairs and the temple yards. Take those away.
if (existsSync(new URL("trees.bin", place))) {
  const { center } = JSON.parse(readFileSync(new URL("place.json", place))), file = new URL("trees.bin", place), raw = readFileSync(file), list = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), KX = KY * cos((center[0] * PI) / 180), kept = [];
  // Each: a spot, a turn in degrees, and how far to clear along and across.
  const CLEAR = [[HILL, 6.7, -14, 34, -12, 34], [[15.377063, 100.017281], 103.8, -145, 150, -7, 7], [[15.384, 100.03055], 30.9, -30, 36, -30, 10], [[15.329346, 100.069214], 6.5, -32, 32, -40, 245], [[15.383539, 100.023783], 11.5, -14, 14, -30, 14]];
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i] / 2, y = list[i + 1] / 2;
    if (!CLEAR.some(([[la, lo], deg, u0, u1, v0, v1]) => { const p = x - (lo - center[1]) * KX, q = y - (la - center[0]) * KY, t = rad(deg), u = p * cos(t) + q * sin(t), v = q * cos(t) - p * sin(t); return u > u0 && u < u1 && v > v0 && v < v1; })) kept.push(list[i], list[i + 1], list[i + 2]);
  }
  writeFileSync(file, Buffer.from(Int16Array.from(kept).buffer)); console.log(`Trees: ${(list.length - kept.length) / 3} taken away, ${kept.length / 3} kept`);
}
