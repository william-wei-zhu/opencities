// Draws the landmarks of Nakhon Sawan as light 3D models. Run: node site/scripts/art/nakhon-sawan.mjs <github-username>
// Outlines and places are from OpenStreetMap and Overture. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each model's notes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const by = process.argv[2], place = new URL("../../../places/th/nakhon-sawan/", import.meta.url), out = new URL("buildings/", place);
if (!by) throw new Error("Give your GitHub username.");
const { cos, sin, PI } = Math, KY = 111320;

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

/** Rounded shapes along an axis, from [height, middle along, middle across, half length, half width] rings. */
const round = (m, a, rings, color, n = 14) => { const ring = ([, u, v, ru, rv]) => Array.from({ length: n }, (_, i) => a.at(u + ru * cos((i * 2 * PI) / n), v + rv * sin((i * 2 * PI) / n)).slice(0, 2)); for (let i = 0; i + 1 < rings.length; i++) m.solid(ring(rings[i]), rings[i][0], ring(rings[i + 1]), rings[i + 1][0], color); };
const spot2 = (a, u, v) => a.at(u, v).slice(0, 2);

const rad = (deg) => (deg * PI) / 180;
/** A bent tube, such as a naga's body, through [along, across, up, radius] points of an axis. */
const tube = (m, a, points, color, n = 6) => {
  const rings = points.map(([u, v, z, r], i) => { const p = points[Math.max(0, i - 1)], q = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, du = -(q[2] - p[2]) / l, dz = (q[0] - p[0]) / l; return Array.from({ length: n }, (_, k) => { const t = (k * 2 * PI) / n; return a.at(u + du * r * sin(t), v + r * cos(t), z + dz * r * sin(t)); }); });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]].reverse(), color); m.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], color); }
};
/** A sitting Buddha about 1.9 `k` high. */
const sitting = (m, a, z, k, skin, robe = skin, hair = skin) => { const R = (list, color) => round(m, a, list.map(([h, u, v, ru, rv]) => [z + h * k, u * k, v * k, ru * k, rv * k]), color, 10); R([[0, 0.1, 0, 0.55, 0.95], [0.25, 0.1, 0, 0.5, 0.9], [0.4, 0, 0, 0.35, 0.6]], robe); R([[0.4, 0, 0, 0.32, 0.45], [1, 0, 0, 0.3, 0.52], [1.18, 0, 0, 0.2, 0.3], [1.25, 0, 0, 0.13, 0.13]], robe); R([[1.2, 0, 0, 0.15, 0.15], [1.4, 0.02, 0, 0.21, 0.19], [1.58, 0, 0, 0.18, 0.17]], skin); R([[1.55, 0, 0, 0.19, 0.18], [1.7, 0, 0, 0.09, 0.09], [1.95, 0, 0, 0.02, 0.02]], hair); };

/** A slim chedi `k` meters high: round steps, a bell, rings and a small parasol. */
const slim = (m, p, z, k, r) => tower(m, p, 12, 0, [[z, r * 1.15, DEEP], [z + k * 0.06, r, BRIGHT], [z + k * 0.12, r * 0.92, DEEP], [z + k * 0.18, r * 0.8, GOLD], [z + k * 0.24, r * 0.66, BRIGHT], [z + k * 0.42, r * 0.42, GOLD], [z + k * 0.45, r * 0.5, DEEP], [z + k * 0.48, r * 0.34, GOLD], [z + k * 0.88, r * 0.08, DEEP], [z + k * 0.885, r * 0.28, GOLD], [z + k, 0.03, GOLD], [z + k + 0.01, 0.03, GOLD]]);

// Wat Khiri Wong: Phra Chulamani Pagoda, a golden building of two floors on the hilltop, with nine chedis.
{
  const m = model([15.71841, 100.125885]), T = rad(162.6), a = axis(m, [0, 0], T), U = 11.2, V = 9.3, RED = "#8c2f22", DARK = "#33302c", WALL = "#dba92a", p = (u, v) => spot2(a, u, v);
  // The square in front is about 2 m higher than the middle on the map's ground, so the whole model is raised.
  // The terrace, and the wide stairs up to it with their green and white walls.
  a.box(-U - 5.5, U + 6, -V - 6, V + 6, -4, 0.5, SHADE, "#c9a58a");
  for (let i = 0; i < 7; i++) a.box(U + 6 + i * 1.2, U + 7.2 + i * 1.2, -4.2, 4.2, -6, 0.3 - i * 0.28, "#b4714f");
  for (const s of [1, -1]) { a.box(U + 5, U + 14.6, Math.min(s * 4.2, s * 5), Math.max(s * 4.2, s * 5), -6, 1.1, "#efe9dc", "#3f7f5c"); a.box(U + 5, U + 6.2, Math.min(s * 4, s * 5.2), Math.max(s * 4, s * 5.2), -2, 2.1, WHITE, GOLD); sitting(m, axis(m, p(U + 5.6, s * 4.6), T), 2.1, 0.8, "#efe9e0", "#5d8fb0", GOLD); }
  // The golden building: walls with pillars and dark windows, and a cornice with a red fringe.
  a.box(-U, U, -V, V, 0.5, 1.6, DEEP, DEEP); a.box(-U + 0.3, U - 0.3, -V + 0.3, V - 0.3, 1.6, 8.6, WALL);
  a.box(-U - 0.5, U + 0.5, -V - 0.5, V + 0.5, 8, 8.6, RED, GOLD); a.box(-U - 0.9, U + 0.9, -V - 0.9, V + 0.9, 8.6, 9.3, BRIGHT, GOLD); a.box(-U - 0.4, U + 0.4, -V - 0.4, V + 0.4, 9.3, 9.9, GOLD, "#cbb27a");
  for (const [b, w, l] of [[a, V, U], [axis(m, [0, 0], T + PI / 2), U, V], [axis(m, [0, 0], T + PI), V, U], [axis(m, [0, 0], T - PI / 2), U, V]]) {
    for (const k of [-1, -0.68, -0.36, 0.36, 0.68, 1]) b.box(l - 0.35, l + 0.05, k * (w - 0.45) - 0.28, k * (w - 0.45) + 0.28, 1.6, 8, BRIGHT);
    for (const s of [1, -1]) for (const [z0, z1, h] of [[1.9, 4, 1.35], [5.4, 7.1, 0.85]]) { const v = s * w * 0.62; b.box(l - 0.35, l - 0.12, v - h - 0.2, v + h + 0.2, z0 - 0.2, z1 + 0.2, DEEP); b.panel(l - 0.1, 1, [[v - h, z0], [v + h, z0], [v + h, z1], [v - h, z1]], DARK); }
  }
  // The porch with its pointed gables, its stairs and the standing Buddha.
  for (let i = 0; i < 5; i++) a.box(U + 0.5 + i * 0.7, U + 1.2 + i * 0.7, -1.7, 1.7, -1, 2.2 - i * 0.4, "#b4714f");
  for (const s of [1, -1]) { a.box(U - 0.2, U + 3.4, Math.min(s * 1.7, s * 2.2), Math.max(s * 1.7, s * 2.2), 0, 1.6, WHITE, GOLD); for (const u of [U + 0.3, U + 1.9]) a.box(u - 0.22, u + 0.22, s * 2 - 0.22, s * 2 + 0.22, 1.4, 5.2, DEEP, DEEP); }
  a.roof({ u0: U - 0.6, u1: U + 2.3, w: 3.4, ridge: 9.2, eave: 4.3, tile: "#a8542f", trim: BRIGHT, horn: GOLD, out: [0, 1] }); a.roof({ u0: U - 0.6, u1: U + 1.4, w: 3.7, ridge: 10.2, eave: 5.2, tile: "#a8542f", trim: BRIGHT, horn: GOLD, out: [0, 1] });
  a.gable(U + 2.05, 1, 3.2, 9.2, 4.3, DEEP); a.panel(U + 2.1, 1, [[-1, 5.2], [1, 5.2], [0, 7.6]], "#5f3a63"); a.panel(U - 0.05, 1, [[-1.1, 1.8], [1.1, 1.8], [1.1, 4.3], [0, 5.6], [-1.1, 4.3]], "#3d2a20");
  { const b = p(U + 4.6, 0); tower(m, b, 8, 0, [[0.5, 0.8, DEEP], [1, 0.62, GOLD], [1.6, 0.42, BRIGHT], [2.9, 0.46, BRIGHT], [3.3, 0.22, BRIGHT], [3.45, 0.27, BRIGHT], [3.85, 0.2, GOLD], [4.2, 0.03, GOLD], [4.21, 0.03, GOLD]]); }
  // The big chedi on its own block, four on the roof and four on the ground.
  a.box(-5.4, 5.4, -4.8, 4.8, 9.9, 11, GOLD, GOLD); a.box(-4.4, 4.4, -4, 4, 11, 12.4, BRIGHT, GOLD); a.panel(4.42, 1, [[-2, 11.2], [2, 11.2], [2, 12.1], [-2, 12.1]], DARK);
  sitting(m, axis(m, p(4.1, 0), T), 12.4, 1, GOLD);
  tower(m, [0, 0], 20, 0, [[12.4, 3.6, DEEP], [12.9, 3.5, BRIGHT], [13.3, 3.2, DEEP], [13.5, 3.3, BRIGHT], [13.9, 3, DEEP], [14.1, 3.1, BRIGHT], [14.5, 2.8, DEEP], [14.7, 2.9, BRIGHT], [15.2, 2.55, GOLD], [15.8, 2.3, BRIGHT], [17.4, 1.95, BRIGHT], [18.6, 1.6, GOLD], [19, 1.25, DEEP], [19.01, 1.45, GOLD], [19.7, 1.4, DEEP], [20, 1.02, GOLD], [20.6, 0.95, DEEP], [20.7, 0.98, BRIGHT], [21.4, 0.86, DEEP], [21.5, 0.89, BRIGHT], [22.2, 0.76, DEEP], [22.3, 0.79, BRIGHT], [23, 0.66, DEEP], [23.1, 0.69, BRIGHT], [23.8, 0.56, DEEP], [23.9, 0.59, BRIGHT], [24.6, 0.46, DEEP], [24.7, 0.49, BRIGHT], [25.4, 0.36, DEEP], [25.5, 0.39, GOLD], [27.6, 0.16, DEEP], [27.61, 0.7, GOLD], [28.2, 0.55, DEEP], [28.6, 0.4, GOLD], [30, 0.03, GOLD], [30.01, 0.03, GOLD]]);
  for (const s of [1, -1]) for (const t of [1, -1]) { slim(m, p(s * (U - 2.6), t * (V - 2.2)), 9.9, 7.6, 1.5); slim(m, p(s * (U + 2.6), t * (V + 3)), 0.5, 9.4, 1.8); for (const k of [0.38, 0.62]) sitting(m, axis(m, p(s * (U - 0.8), t * V * k), s > 0 ? T : T + PI), 9.9, 0.55, GOLD); }
  m.save("w1477779826", "Wat Khiri Wong", "Phra Chulamani Pagoda has OpenStreetMap's outline. Its height, about 30 m, its parts and colors are estimated from the open photos Wat nakhon sawan 3.jpg, Wat nakhon sawan.jpg and พระจุฬามณีเจดีย์ nakhon sawan.jpg on Wikimedia Commons, which show the front. That the front looks west-northwest, toward the paved square on open Sentinel-2 pictures, and that the other sides look like it without the porch, are guesses.", [], { from: [0, 0, -2.2] });
}

// Wat Woranat Banphot: the golden chedi on the top of Khao Kop, on its round steps, with sitting Buddhas around it.
{
  const m = model([15.715228, 100.133532]), c = [0, 0], T = rad(-80);
  tower(m, c, 28, 0, [[-6, 9.5, SHADE], [0.25, 9.5, "#a8604a"], [0.26, 5.5, DEEP], [0.75, 5.5, GOLD], [0.76, 5, DEEP], [1.25, 5, GOLD], [1.26, 4.5, DEEP], [1.75, 4.5, GOLD], [1.76, 4.25, "#a87d20"], [2.35, 4.35, GOLD], [2.36, 3.8, "#a87d20"], [2.9, 3.9, GOLD], [2.91, 3.35, "#a87d20"], [3.3, 3.45, GOLD]]);
  tower(m, c, 20, 0, [[3.3, 2.3, DEEP], [4.1, 2.3, GOLD], [4.3, 2.05, "#c98232"], [5, 1.95, DEEP], [5.1, 2.05, GOLD], [5.6, 1.85, DEEP], [5.7, 1.95, GOLD], [6.2, 1.7, DEEP], [6.3, 1.8, BRIGHT], [6.8, 1.5, BRIGHT], [7.8, 1.22, BRIGHT], [8.8, 1.08, GOLD], [9.2, 0.8, DEEP], [9.4, 0.62, GOLD], [9.8, 0.52, DEEP], [9.9, 0.56, GOLD], [10.3, 0.45, DEEP], [10.4, 0.48, GOLD], [10.8, 0.38, DEEP], [10.9, 0.41, GOLD], [11.3, 0.31, DEEP], [11.4, 0.33, GOLD], [11.9, 0.22, DEEP], [12, 0.13, GOLD], [13.6, 0.08, DEEP], [13.61, 0.52, GOLD], [14, 0.44, DEEP], [14.4, 0.25, GOLD], [15.2, 0.03, GOLD], [15.21, 0.03, GOLD]]);
  for (let i = 0; i < 4; i++) { const t = T + (i * PI) / 2, f = axis(m, c, t), s = axis(m, c, t + PI / 4), q = axis(m, spot2(s, 2.6, 0), t + PI / 4); f.prism([[-0.75, 4.3], [0.75, 4.3], [0, 6.4]], 1.4, 2.25, BRIGHT, GOLD); f.panel(2.27, 1, [[-0.4, 4.6], [0.4, 4.6], [0, 5.7]], "#5a1f1c"); q.box(-0.7, 0.8, -0.95, 0.95, 3.3, 3.9, WHITE, GOLD); sitting(m, q, 3.9, 1.05, i ? GOLD : "#2f3331", GOLD, GOLD); }
  m.save("n3549062434", "Wat Woranat Banphot", "The golden chedi on the top of Khao Kop, which belongs to the temple at the foot of the hill. Its height, about 15 m, its parts and colors are estimated from the open photos Chedi Wat Khao Kob 1, 2 and 3.jpg on Wikimedia Commons. OpenStreetMap doesn't have the chedi, so its exact spot on the hilltop is estimated from open Sentinel-2 pictures.");
}

// Phasan, where the Ping and the Nan become the Chao Phraya: a roof that rises from the ground like a ribbon and bends over the point of the island.
{
  const m = model([15.70133, 100.142691]), a = axis(m, [0, 0], rad(215.5)), TOP = "#e3e1da", UNDER = "#c9c6bd", RAIL = "#b3b6b5", GLASS = "#5f7a86";
  /** A curved sheet through [along, middle across, half width, up] points, `d` thick. */
  const ribbon = (points, d) => { for (let i = 0; i + 1 < points.length; i++) { const [p, q] = [points[i], points[i + 1]], g = ([u, v, w, z], s, k) => a.at(u, v + s * w, z - k); m.face([g(p, -1, 0), g(q, -1, 0), g(q, 1, 0), g(p, 1, 0)], TOP); m.face([g(p, 1, d), g(q, 1, d), g(q, -1, d), g(p, -1, d)], UNDER); for (const s of [1, -1]) { const e = [g(p, s, d), g(q, s, d), g(q, s, 0), g(p, s, 0)]; m.face(s < 0 ? e : e.reverse(), UNDER); const r = [g(p, s, -1), g(q, s, -1), g(q, s, -1.12), g(p, s, -1.12)]; m.face(r, RAIL); m.face([...r].reverse(), RAIL); } } const [f, l] = [points[0], points.at(-1)], g = ([u, v, w, z], s, k) => a.at(u, v + s * w, z - k); m.face([g(f, 1, d), g(f, -1, d), g(f, -1, 0), g(f, 1, 0)], UNDER); m.face([g(l, -1, d), g(l, 1, d), g(l, 1, 0), g(l, -1, 0)], UNDER); };
  const curve = (list, n) => { const out = []; for (let i = 0; i + 1 < list.length; i++) { const at = (k) => list[Math.max(0, Math.min(list.length - 1, k))]; for (let j = 0; j < n; j++) { const t = j / n; out.push(list[i].map((_, k) => 0.5 * (2 * at(i)[k] + (at(i + 1)[k] - at(i - 1)[k]) * t + (2 * at(i - 1)[k] - 5 * at(i)[k] + 4 * at(i + 1)[k] - at(i + 2)[k]) * t * t + (3 * at(i)[k] - at(i - 1)[k] - 3 * at(i + 1)[k] + at(i + 2)[k]) * t * t * t))); } } return [...out, list.at(-1)]; };
  ribbon(curve([[-31, 2.5, 5, 0.6], [-20, 2.4, 4.8, 3.4], [-8, 1.8, 4.6, 8], [4, 0.8, 4.4, 12.4], [13, 0, 4.3, 14], [22, -0.4, 4, 12.8], [29, -0.6, 3.5, 10.6], [34, -0.6, 2.8, 8.6]], 4), 1);
  ribbon(curve([[-34, -4.4, 2.6, 3], [-22, -4.6, 2.8, 3.8], [-10, -4.4, 2.8, 5.4], [2, -3.6, 2.6, 7.4], [12, -2.6, 2.2, 8.4]], 4), 0.7);
  a.box(-14, 6, -4.6, 5, -5, 0.4, UNDER, "#b9b4a6"); a.box(-8, 5, -3.6, 4.2, 0.4, 5, GLASS, UNDER); for (let u = -8; u <= 5; u += 2.6) for (const v of [-3.7, 4.3]) a.box(u - 0.12, u + 0.12, v - 0.12, v + 0.12, 0.4, 5, "#e6e4de");
  for (const [u, v, z] of [[8, 2.6, 12.2], [8, -2, 12.2], [15, 2.2, 12.8], [15, -2.4, 12.8], [-26, -4.5, 2.8], [-16, -4.6, 3.8]]) tower(m, spot2(a, u, v), 8, 0, [[-7, 0.45, TOP], [z, 0.38, TOP], [z + 0.01, 0.38, TOP]]);
  m.save("n11212239866", "Phasan", "The place and length come from an outline in Overture, because OpenStreetMap only has a point here. The curve is drawn from one open photo, Pasan, the origin of Chao Phraya River, illuminated at night.jpg on Wikimedia Commons, which shows the lit roof from across the river. The height, about 14 m, the lower second roof, the glass hall, the color by day, and that the roof bends over the point of the island, are estimated.");
}

// Sawan Park: the golden dragon on its round white terrace.
{
  const m = model([15.697587, 100.121876]), a = axis(m, [0, 0], rad(80)), GREEN = "#1f6b57", LEG = "#4f8a3c", FIN = "#9b2f66", SCALE = "#cf9d2f", CLOUD = ["#7d9fd0", "#e8ebee", "#4f78b8"], FOOT = 3.1;
  for (const [z, r] of [[0, 11], [1.3, 9.6]]) { tower(m, [0, 0], 24, 0, [[z - (z ? 0 : 4), r, "#e2dfd7"], [z + 1.3, r, WHITE], [z + 1.31, r, WHITE]]); for (let i = 0; i < 24; i++) { const f = axis(m, [0, 0], ((i + 0.5) * PI) / 12), w = r * sin(PI / 24) * 0.98; f.box(r - 0.45, r - 0.15, -w, w, z + 2, z + 2.2, WHITE); f.box(r - 0.42, r - 0.18, -0.35, 0.35, z + 1.3, z + 2, SHADE); const g = axis(m, [0, 0], (i * PI) / 12); g.box(r - 0.5, r, -0.25, 0.25, z + 1.3, z + 2.7, WHITE); } }
  tower(m, [0, 0], 20, 0, [[2.6, 8, "#d9d5cb"], [FOOT, 8, "#e9e6de"], [FOOT + 0.01, 8, "#e9e6de"]]);
  // Points were read from the photo, then turned into meters along the dragon and up.
  const at = (x, y) => [(520 - x) / 38, FOOT + (450 - y) / 38], sway = (x) => 0.7 * sin((x - 330) / 60);
  const line = [[418, 243, 0.75], [385, 262, 0.95], [350, 288, 1.1], [325, 325, 1.2], [325, 365, 1.2], [350, 402, 1.2], [395, 420, 1.2], [440, 408, 1.2], [466, 365, 1.2], [490, 320, 1.2], [530, 298, 1.15], [575, 308, 1.1], [602, 345, 1.05], [610, 395, 1], [622, 440, 0.85], [640, 425, 0.75], [652, 390, 0.7], [668, 378, 0.65], [686, 400, 0.55], [700, 435, 0.5], [735, 440, 0.4]].map(([x, y, r]) => { const [u, z] = at(x, y); return [u, sway(x), z, r]; });
  tube(m, a, line, SCALE, 8);
  /** A flat pointed fin, seen from both sides. */
  const fin = (p, q, tip, color) => { const f = [a.at(...p), a.at(...q), a.at(...tip)]; m.face(f, color); m.face([...f].reverse(), color); };
  for (let i = 1; i + 1 < line.length; i++) for (const k of [0, 0.33, 0.66]) { const [p, q] = [line[i], line[i + 1]], g = p.map((x, j) => x + (q[j] - x) * k), l = Math.hypot(q[0] - p[0], q[2] - p[2]), du = (q[0] - p[0]) / l, dz = (q[2] - p[2]) / l, [nu, nz] = [dz, -du], r = g[3]; fin([g[0] + nu * r * 0.9 - du * 0.22, g[1], g[2] + nz * r * 0.9 - dz * 0.22], [g[0] + nu * r * 0.9 + du * 0.22, g[1], g[2] + nz * r * 0.9 + dz * 0.22], [g[0] + nu * r * 1.85 - du * 0.3, g[1], g[2] + nz * r * 1.85 - dz * 0.3], FIN); }
  const bend = (list, color, n = 6) => tube(m, a, list.map(([x, y, r, v = 0]) => { const [u, z] = at(x, y); return [u, v, z, r]; }), color, n);
  const h = sway(385);
  bend([[425, 215, 0.6, h], [400, 208, 1, h], [365, 200, 1.05, h], [330, 205, 0.8, h], [298, 196, 0.62, h], [274, 198, 0.3, h]], SCALE, 8); bend([[385, 232, 0.55, h], [345, 243, 0.45, h], [312, 232, 0.28, h], [300, 224, 0.1, h]], "#c0482f"); bend([[296, 182, 0.3, h], [278, 186, 0.36, h], [266, 192, 0.12, h]], "#c23b3b");
  for (const s of [1, -1]) { ball(m, a.at(at(328, 0)[0], h + s * 0.75, 0).slice(0, 2), at(0, 180)[1], 0.26, "#f4f1e6"); bend([[375, 178, 0.28, h + s * 0.5], [385, 145, 0.18, h + s * 0.8], [398, 118, 0.05, h + s]], "#24443c", 5); bend([[280, 190, 0.09, h + s * 0.4], [264, 180, 0.08, h + s * 0.9], [292, 158, 0.07, h + s], [288, 136, 0.03, h + s]], "#c23b3b", 4); }
  for (const s of [-1, -0.33, 0.33, 1]) for (const [x, y] of [[440, 128], [462, 145], [472, 172], [468, 200], [458, 228]]) bend([[398, 200 + (y - 170) * 0.2, 0.3, h + s * 0.7], [430, (y + 205) / 2 + 4, 0.2, h + s * 1.1], [x, y, 0.03, h + s * 1.4]], GREEN, 4);
  for (const s of [-1, 0, 1]) bend([[352, 235, 0.3, h + s * 0.4], [335, 258, 0.22, h + s * 0.5], [322, 278, 0.03, h + s * 0.5]], GREEN, 4);
  for (const [x, y, s] of [[318, 408, 1], [350, 415, -1], [575, 400, 1], [600, 415, -1]]) { bend([[x, y, 0.55, s * 0.9], [x - 38, y + 5, 0.42, s * 1.9], [x - 72, y - 8, 0.38, s * 2.1], [x - 66, y - 52, 0.4, s * 2.1]], LEG); for (const d of [-1, 0, 1]) bend([[x - 66, y - 52, 0.22, s * 2.1 + d * 0.25], [x - 80, y - 66, 0.17, s * 2.1 + d * 0.4], [x - 98, y - 52, 0.03, s * 2.1 + d * 0.5]], d ? "#e9e6da" : LEG, 4); }
  for (const [x, y, v, r, i] of [[340, 425, 1, 1, 0], [370, 435, 1.2, 0.9, 1], [315, 435, -0.9, 0.9, 2], [355, 400, -1.1, 0.75, 1], [395, 442, 0.2, 0.8, 0], [530, 440, 1.1, 0.8, 1], [560, 440, -1, 0.8, 0], [505, 442, -0.6, 0.7, 2]]) ball(m, a.at(at(x, 0)[0], v, 0).slice(0, 2), at(0, y)[1], r, CLOUD[i]);
  for (const [x, y] of [[700, 375], [722, 340], [745, 330], [768, 350], [780, 385]]) bend([[738, 440, 0.35, sway(735)], [(738 + x) / 2 + 4, (440 + y) / 2, 0.22, sway(735)], [x, y, 0.03, sway(735)]], GREEN, 4);
  m.save("n4935897321", "Sawan Park", "The golden dragon at the park's entrance. Its shape and colors are drawn from the open photo Dragon of Sawan Park.jpg on Wikimedia Commons, which shows one side, and its terrace also from A glimpse of Sawan Park at night.jpg. OpenStreetMap only has a point for the monument. The dragon's spot, beside that point on an outline in Overture, its direction, and its height, about 12 m with the terrace, are estimated.");
}

// The map fills both hills with trees and doesn't know the paved squares, so the trees on those go. Each piece is [middle, turn, back, front, right, left] in meters. This needs the finished map, so run the script again after "npm run new".
if (existsSync(new URL("trees.bin", place))) {
  const { center } = JSON.parse(readFileSync(new URL("place.json", place))), file = new URL("trees.bin", place), b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), kept = [], KX = KY * cos((center[0] * PI) / 180);
  const CLEAR = [[[15.71841, 100.125885], 162.6, -26, 100, -22, 22], [[15.715228, 100.133532], 0, -50, 45, -28, 34]];
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i] / 2, y = list[i + 1] / 2;
    if (!CLEAR.some(([[la, lo], deg, u0, u1, v0, v1]) => { const p = x - (lo - center[1]) * KX, q = y - (la - center[0]) * KY, t = rad(deg), u = p * cos(t) + q * sin(t), v = q * cos(t) - p * sin(t); return u > u0 && u < u1 && v > v0 && v < v1; })) kept.push(list[i], list[i + 1], list[i + 2]);
  }
  writeFileSync(file, Buffer.from(Int16Array.from(kept).buffer)); console.log(`Trees: ${(list.length - kept.length) / 3} taken away, ${kept.length / 3} kept`);
}
