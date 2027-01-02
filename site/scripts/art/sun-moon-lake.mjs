// The sights of Sun Moon Lake: Ci'en Pagoda, Wenwu Temple, Xuanzang Temple, Xuanguang Temple, Lalu Island, Shuishe Pier with its boats, and the ropeway's station. Photos are listed in places/tw/sun-moon-lake/SOURCES.md.
// Plans follow OpenStreetMap. Heights come from photos and the ground's own heights, and are estimates unless SOURCES.md says otherwise. No sign, carving or statue is copied.
// Run it again after the place is built again, because everything rests on the map's ground: node --experimental-strip-types site/scripts/art/sun-moon-lake.mjs [pagoda ...]
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { finerGround } from "../../../packages/opencities/src/builder/finer.mjs";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import { brackets, detail, front, pointed, railing, roof, slab, shape, steps, turned, BLUE, DARK, DEEP, GOLD, GRAY, PAVING, RED, STONE, TEAL, TILE, TILE_DEEP, WHITE } from "./sun-moon-lake-temples.mjs";
import { glb, rect } from "./tools.mjs";

const { PI, sin, cos, abs, max, min, hypot, round: near } = Math, folder = "places/tw/sun-moon-lake", KY = 111320;
const read = (f) => JSON.parse(readFileSync(join(folder, f), "utf8"));
const draft = process.env.DRAFT, { center } = draft ? { center: [23.862, 120.922] } : read("place.json"), hills = draft ? null : read("scene.json").hills, drawn = hills && groundOf(hills);
const kx = KY * cos((center[0] * PI) / 180), onMap = ([lat, lon]) => [(lon - center[1]) * kx, (lat - center[0]) * KY];
/** The map's ground in meters above the sea, east and north of the center. */
export const land = (x, y) => (drawn ? drawn(x, -y) + hills.low : 0);
const smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SOURCE = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/sun-moon-lake.mjs";

// ---- Ci'en Pagoda ----

/** Eight sides around the middle, with corners that rise by `lift`. `h` is half the width across two flat sides, and one side faces south. */
function eight(h, y, lift = 0, n = 4) {
  if (!detail.on) n = 2;
  const r = h / cos(PI / 8), out = [];
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI, b = a + PI / 4; for (let i = 0; i < n; i++) { const t = i / n; out.push([r * (cos(a) * (1 - t) + cos(b) * t), y + lift * abs(2 * t - 1) ** 3, -r * (sin(a) * (1 - t) + sin(b) * t)]); } }
  return out;
}
const sideOf = (h, k) => { const a = (k / 8) * 2 * PI - PI / 2, o = [cos(a), 0, -sin(a)], t = [-sin(a), 0, -cos(a)]; return (u, v, y) => [o[0] * (h + v) + t[0] * u, y, o[2] * (h + v) + t[2] * u]; };
/** A flat plate on one side: [along, height] corners, counterclockwise seen from outside. */
function plate(s, m, at, v, corners) { const p = corners.map(([u, y]) => at(u, v, y)); for (let i = 1; i + 1 < p.length; i++) s.tri(m, p[0], p[i], p[i + 1]); }
const arch = (w, y0, y1, n = 8) => [[-w, y0], [w, y0], ...Array.from({ length: n + 1 }, (_, i) => [w * cos((i / n) * PI), y1 - w + w * sin((i / n) * PI)])];

function pagoda() {
  const s = shape(), CLAY = "slate #4d584c", RIM = "slate #a8763a", WALL = "paint #bf7a37", CREAM = "paint #cfcfae", BRACKET = "paint #8fa27f", SHUTTER = "paint #6fa3c4", FLOOR = 3.6;
  // Three terraces of white stone, 3.6 m high together, with stairs on the south side.
  const T = [[20.5, 1.2], [15.6, 2.4], [11.2, FLOOR]];
  T.forEach(([h, y], i) => {
    s.skin(WHITE, [rect(0, 0, 2 * h, 2 * h, i ? T[i - 1][1] - 0.05 : -6), rect(0, 0, 2 * h, 2 * h, y)], { cap: false }); s.skin(WHITE, [rect(0, 0, 2 * h + 0.4, 2 * h + 0.4, y - 0.25), rect(0, 0, 2 * h + 0.4, 2 * h + 0.4, y)], { base: true });
    s.box(PAVING, 0, 0, 2 * h - 1, 2 * h - 1, y - 0.1, y + 0.015);
    const a = 3.3; for (const line of [[[-a, y, h], [-h, y, h], [-h, y, -h], [0, y, -h]], [[0, y, -h], [h, y, -h], [h, y, h], [a, y, h]]]) railing(s, line.map(([x, , z]) => [x * 0.985, y, z * 0.985]), { apart: 2.1 });
  });
  const foot = 0.1; steps(s, "stone #6d6b68", 0, 23.4, 11.2 - 0.2, 5.8, foot, FLOOR, -4);
  for (const k of [-1, 1]) { slab(s, WHITE, [k * 3.15, foot - 0.4, 23.6], [k * 3.15, FLOOR - 0.1, 11.2], 0.4, 0.6); railing(s, [[k * 3.15, foot + 0.2, 23.4], [k * 3.15, FLOOR + 0.4, 11.3]], { apart: 1.9, tall: 0.75 }); }
  // The foot: a sloping wall of ocher tile with a tall white arch on the south side and round windows.
  s.skin(WHITE, [eight(4.95, FLOOR - 0.3), eight(4.85, FLOOR + 0.55)]); s.skin(WALL, [eight(4.8, FLOOR + 0.5), eight(4.62, 7.95)]); s.skin(CREAM, [eight(4.3, 7.9), eight(4.25, 8.95)], { cap: false });
  for (let k = 0; k < 8; k++) {
    const at = sideOf(4.72, k);
    if (k % 4 === 0) { plate(s, WHITE, at, 0.2, arch(1.5, FLOOR, 7)); plate(s, DARK, at, 0.26, arch(1, FLOOR, 6.4)); s.bar("paint #4d6f8c", at(0, 0.3, FLOOR), at(0, 0.3, 6.3), 0.1); s.bar("paint #4d6f8c", at(-1, 0.3, 5.4), at(1, 0.3, 5.4), 0.1); }
    else { const oval = (w, h) => Array.from({ length: 14 }, (_, i) => [w * cos((i / 14) * 2 * PI), 5.55 + h * sin((i / 14) * 2 * PI)]); plate(s, WHITE, at, 0.16, oval(0.72, 0.95)); plate(s, DARK, at, 0.2, oval(0.5, 0.72)); }
    for (let i = -3; i <= 3; i++) plate(s, TEAL, sideOf(4.28, k), 0.03, [[i * 0.5 - 0.18, 8.2], [i * 0.5 + 0.18, 8.2], [i * 0.5 + 0.18, 8.7], [i * 0.5 - 0.18, 8.7]]);
  }
  { const at = sideOf(4.3, 0); plate(s, RED, at, 0.55, [[-1.15, 8.15], [1.15, 8.15], [1.15, 9.2], [-1.15, 9.2]]); plate(s, DARK, at, 0.6, [[-0.95, 8.3], [0.95, 8.3], [0.95, 9.05], [-0.95, 9.05]]); }
  /** One of its roofs: brackets, red rafters, dark tiles with a clay rim, and a bell at every corner. */
  const eaves = (y, h, wall, rise, lift = 0.4) => {
    s.skin(RED, [eight(wall, y - 0.55), eight(h - 0.12, y, lift)], { cap: false, base: true }); s.skin(RIM, [eight(h - 0.12, y, lift), eight(h, y + 0.2, lift)], { cap: false });
    s.skin(CLAY, [[0, 1], [0.3, 0.65], [0.65, 0.25], [1, 0]].map(([t, l]) => eight(h + (wall - h) * t, y + 0.2 + rise * t ** 1.3, lift * l)), { cap: true });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * 2 * PI, R = h / cos(PI / 8), W = wall / cos(PI / 8), p = (r, yy) => [r * cos(a), yy, -r * sin(a)]; s.bar(RIM, p(R + 0.05, y + 0.3 + lift), p(R + (W - R) * 0.5, y + 0.45 + rise * 0.42 + lift * 0.4), 0.26, 0.3); s.bar(RIM, p(R + (W - R) * 0.5, y + 0.45 + rise * 0.42 + lift * 0.4), p(W, y + 0.4 + rise), 0.26, 0.3);
      for (let i = 0; i < 3; i++) { const q = p(R - 0.15 - i * 0.28, 0); s.box(RIM, q[0], q[2], 0.16, 0.16, y + 0.4 + lift, y + 0.8 + lift); }
      const q = p(R - 0.05, 0); turned(s, "metal #7b5136", q[0], q[2], [[0.13, y + lift - 0.55], [0.1, y + lift - 0.25], [0.02, y + lift - 0.05]], 6);
      if (!detail.on) continue;
      const at = sideOf(wall, k), n = 9; for (let i = 0; i <= n; i++) { const u = (-1 + (2 * i) / n) * h * 0.4; s.bar(CLAY, at(u, h - wall - 0.03, y + 0.24 + lift * abs((2 * i) / n - 1) ** 3), at(u * wall / h, 0.05, y + 0.24 + rise), 0.12, 0.1); }
      for (const u of [-0.26, 0.26]) for (const [v, w, y0, y1] of [[0.12, 0.3, -1.35, -0.95], [0.3, 0.62, -0.97, -0.62], [0.5, 0.95, -0.66, -0.3]]) { const c = at(u * wall * 1.6, v, 0), d = at(u * wall * 1.6, v + 0.4, 0); s.bar(BRACKET, [c[0], y + (y0 + y1) / 2, c[2]], [d[0], y + (y0 + y1) / 2, d[2]], w, y1 - y0); }
    }
  };
  eaves(10, 5.7, 4.15, 1.25, 0.5); s.skin(CREAM, [eight(4.1, 11.3), eight(4.05, 12.3)], { cap: false }); for (let k = 0; k < 8; k++) plate(s, TEAL, sideOf(4.07, k), 0.03, [[-1.2, 11.55], [1.2, 11.55], [1.2, 11.95], [-1.2, 11.95]]);
  // Six floors with balconies, then a double roof. The heights are those of the eaves in a photo.
  const E = [12.55, 16.25, 19.9, 23.4, 26.95, 30.85, 34.3];
  E.forEach((y, i) => {
    const wall = 3.95 - i * 0.05; eaves(y, 5.4 - i * 0.01, wall, 0.45);
    if (i === 6) return;
    const f = y + 0.65, next = E[i + 1], rail = 4.5; s.skin(WALL, [eight(wall - 0.35, f - 0.4), eight(wall - 0.4, next - 0.4)], { cap: false }); s.skin(WHITE, [eight(rail + 0.12, f - 0.2), eight(rail + 0.12, f)], { base: true });
    for (let k = 0; k < 8; k++) { const at = sideOf(rail, k), w = rail * Math.tan(PI / 8), side = sideOf(wall - 0.37, k); railing(s, [at(w, 0, f), at(-w, 0, f)], { apart: 1.25, tall: 0.95, post: 0.18, last: false }); if (k % 2 === 0) { plate(s, WHITE, side, 0.07, arch(0.72, f, f + 2.05)); plate(s, DARK, side, 0.11, arch(0.52, f, f + 1.8)); for (const c of [-1, 1]) plate(s, SHUTTER, side, 0.1, [[c * 1.02 - 0.24, f + 0.2], [c * 1.02 + 0.24, f + 0.2], [c * 1.02 + 0.24, f + 1.7], [c * 1.02 - 0.24, f + 1.7]]); } else plate(s, "paint #a9672c", side, 0.06, [[-0.9, f + 0.4], [0.9, f + 0.4], [0.9, f + 1.9], [-0.9, f + 1.9]]); }
  });
  s.skin(WALL, [eight(3.4, 34.8), eight(3.4, 37)], { cap: false }); eaves(36.7, 5.45, 3.4, 0.9);
  s.skin(CLAY, [eight(3.4, 37.75), eight(2.2, 38.35), eight(1.15, 39.2)]); turned(s, RIM, 0, 0, [[1.45, 38.9], [1.3, 39.4], [1.05, 39.7]], 16);
  turned(s, GOLD, 0, 0, [[0.9, 39.6], [1.02, 40.4], [0.95, 41.1], [0.72, 41.8], [0.72, 42], [0.92, 42.5], [0.92, 42.95], [0.6, 43]], 18); turned(s, "metal #c9ccce", 0, 0, [[0.06, 42.9], [0.05, 46]], 6);
  return s;
}
/** The memorial hall that faces the pagoda across a white court: a red tiled roof over a hall on pillars. */
/** A parapet where a railing is, only for the simple shape: high and thick enough that nobody walks over it and falls, even after the builder has simplified it. */
const parapet = (s, m, a, b) => slab(s, m, a, b, 1.2, 2.6);
function memorialHall() {
  const s = shape(), y = 1.9; s.box(WHITE, 0, 0, 25, 15.4, y - 0.5, y); for (let i = 0; i <= 6; i++) for (const z of [-7, -2.5, 2.5, 7]) s.box(WHITE, -11.8 + i * 3.93, z, 0.6, 0.6, -9, y - 0.4);
  s.box("paint #6f3a2c", 0, 0, 19, 10.4, y, y + 4); front(s, 0, 0, 19, 5.2, y, y + 3.9, 5, { porch: 1.9, panel: "paint #8a5140" }); front(s, 0, 0, 19, 5.2, y, y + 3.9, 5, { turn: 2, porch: 1.9, panel: "paint #8a5140" });
  // People walk on the simple shape, where wide eaves would be a wall. So there the roof ends at the hall, and parapets stand where the railings are: high and thick enough that nobody walks over them and falls.
  roof(s, 0, 0, detail.on ? 25.5 : 20.2, detail.on ? 16 : 11.4, y + 4.1, y + 8.6, { long: 18, lift: 0.45, tile: "slate #b06352", deep: "slate #97503f", under: WHITE, edge: "slate #97503f", gable: "stone #d8cfc0", beasts: false });
  railing(s, [[-2.6, y, 7.5], [-12.3, y, 7.5], [-12.3, y, -7.5], [12.3, y, -7.5], [12.3, y, 7.5], [2.6, y, 7.5]], { apart: 2 }); steps(s, STONE, 0, 14.5, 7.5, 5, 0, y, -2);
  for (const k of [-1, 1]) railing(s, [[k * 2.6, 0.1, 14.3], [k * 2.6, y, 7.5]], { apart: 2 });
  if (!detail.on) {
    const W = "paint #6f3a2c", high = 1.9; for (const k of [-1, 1]) { slab(s, W, [k * 2.65, 0, 14.5], [k * 2.65, y, 7.3], 0.5, high); s.box(W, k * 7.55, 7.45, 9.9, 0.5, y, y + high); s.box(W, k * 12.25, 0, 0.5, 15.4, y, y + high); }
    s.box(W, 0, -7.45, 25, 0.5, y, y + high);
  }
  return s;
}

/** Adds one drawing to another, moved by [east, up, south]. */
function join2(s, part, [x, y, z] = [0, 0, 0]) { for (const [m, p] of part.sets) for (let i = 0; i < p.length; i += 9) s.tri(m, ...[0, 3, 6].map((j) => [p[i + j] + x, p[i + j + 1] + y, p[i + j + 2] + z])); return s; }
/** The pagoda, the memorial hall that faces it, and between them a white court with a green-roofed drum pavilion. */
function hilltop() {
  const s = pagoda(); join2(s, memorialHall().turn(180), [0.5, -2, 79.3]);
  // The court falls gently toward the hall, as the hilltop does.
  s.skin("stone #d9d6cc", [rect(0, 42.4, 46, 43.2, -7), [[-23, -2.04, 65.3], [23, -2.04, 65.3], [23, 0.02, 20.4], [-23, 0.02, 20.4]]]);
  const x = 15, z = 44, g = -1.08, P = [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]; for (const [a, b] of P) turned(s, "paint #c03a2c", x + a, z + b, [[0.24, g - 0.3], [0.22, 3.3]], 10);
  s.box("paint #46607c", x, z, 5.1, 5.1, 2.7, 3.2); brackets(s, x, z, 5, 5, 3.1, 0.7, TEAL, 1); pointed(s, x, z, 7.4, 3.8, 6.4, { lift: 0.9, tile: "slate #3f7a4c", deep: "slate #34683f", edge: "slate #34683f", finial: 1 });
  { const n = 14, ring = (r, q) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), 1.5 + r * sin((i / n) * 2 * PI), z - q]); s.skin(DEEP, [ring(0.7, 0.8), ring(0.95, 0), ring(0.7, -0.8)]); s.skin("paint #d8cdb4", [ring(0.7, -0.82), ring(0.05, -0.83)]); s.skin("paint #d8cdb4", [ring(0.05, 0.83), ring(0.7, 0.82)], { cap: false }); }
  s.box(DARK, x, z, 1.4, 0.3, 0.2, 0.7); s.box(DARK, x, z, 4.4, 0.14, 0.1, 0.25);
  return s;
}

// ---- Wenwu Temple ----

const ASH = "ashlar #7d8580", PLASTER = "paint #8c2f28", SLATE = "stone #55625d", BRONZE = "metal #a07c35";
/** A platform of dressed stone with a paved top: from z1 at the back to z0 at the front, w wide around x. */
const terrace = (s, x, w, z0, z1, y, foot, m = ASH) => { s.box(m, x, (z0 + z1) / 2, w, z0 - z1, foot, y - 0.05); s.box(PAVING, x, (z0 + z1) / 2, w + 0.3, z0 - z1 + 0.3, y - 0.3, y); };
/** A hall with two roofs, one above the other: outer columns, a painted beam, brackets, a low upper wall and a big roof. `w` and `d` are the lower eaves. */
function doubleHall(s, x, z, w, d, y, { low = 7.2, up = 10.2, ridge = 14, bays = 5, long = w * 0.55, back = true, panel = GRAY, column = RED, inner = 2.6 } = {}) {
  const cw = w - 4, cd = d - 3.6, wall = cd - 2 * inner * 0.6;
  s.box(STONE, x, z, w - 1.6, d - 1.4, y - 0.4, y + 0.02); s.box(PLASTER, x, z, cw, wall, y, y + low);
  front(s, x, z, cw, wall / 2, y, y + low - 1.9, bays, { porch: inner * 0.6, panel, r: 0.36, column }); if (back) front(s, x, z, cw, wall / 2, y, y + low - 1.9, bays, { turn: 2, porch: inner * 0.6, panel: PLASTER, r: 0.36 });
  s.box("paint #c9cdc4", x, z, cw + 0.5, cd + 0.3, y + low - 1.95, y + low - 1.15); s.box(TEAL, x, z, cw + 0.62, cd + 0.42, y + low - 1.2, y + low - 1.02); brackets(s, x, z, cw + 0.3, cd + 0.1, y + low - 1.05, 0.85, "paint #6d8c74", 1.35);
  roof(s, x, z, w, d, y + low, y + low + 1.35, { skirt: [w - 5, d - 4.6], lift: 0.9 }); s.box(RED, x, z, w - 5.1, d - 4.7, y + low, y + up + 0.2); front(s, x, z, w - 5.1, (d - 4.7) / 2, y + low + 1.3, y + up - 0.5, bays * 2 + 1, { porch: 0.12, r: 0.14, panel: DEEP }); if (back) front(s, x, z, w - 5.1, (d - 4.7) / 2, y + low + 1.3, y + up - 0.5, bays * 2 + 1, { turn: 2, porch: 0.12, r: 0.14, panel: DEEP });
  brackets(s, x, z, w - 5, d - 4.6, y + up - 0.75, 0.7, "paint #6d8c74", 1.35); roof(s, x, z, w - 1.6, d - 1.4, y + up, y + ridge, { long, lift: 1.1 });
}
/** A tower at the corner of the front court: two roofs, the upper one pointed. */
function tower(s, x, z, y) {
  s.box(PLASTER, x, z, 6.4, 6.4, y, y + 4); for (const turn of [0, 1, 2, 3]) front(s, x, z, 6.4, 3.2, y, y + 2.9, 3, { turn, porch: 0.5, r: 0.2, panel: DEEP }); brackets(s, x, z, 6.9, 6.9, y + 2.8, 0.8, TEAL, 1.2);
  roof(s, x, z, 9.6, 9.6, y + 3.6, y + 4.8, { skirt: [5.6, 5.6], lift: 0.8 }); s.box(RED, x, z, 5.4, 5.4, y + 3.6, y + 6.1); for (const turn of [0, 1, 2, 3]) front(s, x, z, 5.4, 2.7, y + 4.9, y + 5.8, 5, { turn, porch: 0.1, r: 0.1, panel: DEEP }); brackets(s, x, z, 5.5, 5.5, y + 5.4, 0.6, TEAL, 1.2); pointed(s, x, z, 8.6, y + 6, y + 9, { lift: 0.9 });
}
function burner(s, x, z, y) {
  for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI; s.box(BRONZE, x + 0.55 * cos(a), z + 0.55 * sin(a), 0.22, 0.22, y, y + 0.6); }
  turned(s, BRONZE, x, z, [[0.5, y + 0.5], [0.95, y + 0.75], [1.05, y + 1.15], [0.85, y + 1.4], [0.95, y + 1.5]], 14); for (let k = 0; k < 4; k++) { const a = ((k + 0.5) / 4) * 2 * PI; s.box(BRONZE, x + 0.6 * cos(a), z + 0.6 * sin(a), 0.12, 0.12, y + 1.45, y + 2.4); }
  pointed(s, x, z, 2.1, y + 2.4, y + 3, { lift: 0.25, tile: BRONZE, deep: BRONZE, under: DARK, edge: BRONZE, finial: 0.8 });
}
/** The gate at the foot of the stairs: four stone pillars, beams, and five small roofs in steps. */
function templeGate(s, z, y) {
  const P = [-9.2, -3.5, 3.5, 9.2]; for (const x of P) { const h = abs(x) > 5 ? 7 : 8.6; s.box(SLATE, x, z, 1.5, 1.7, y - 1.5, y + h); s.box("stone #46524d", x, z, 1.9, 2.2, y - 1.5, y + 0.7); }
  s.box(SLATE, 0, z, 7, 0.9, y + 5.6, y + 6.6); s.box("stone #6b7973", 0, z, 5.4, 0.7, y + 6.6, y + 8.4); s.box(SLATE, 0, z, 8.2, 1.1, y + 8.3, y + 8.9);
  for (const k of [-1, 1]) { s.box(SLATE, k * 6.35, z, 5.7, 0.9, y + 4.9, y + 5.8); s.box("stone #6b7973", k * 6.35, z, 4.2, 0.7, y + 5.8, y + 7.1); s.box(SLATE, k * 6.35, z, 6.4, 1.1, y + 7, y + 7.5); s.box(SLATE, k * 10.4, z, 1.6, 0.8, y + 5.2, y + 6); }
  const cap = (x, w, yy, high) => { brackets(s, x, z, w - 1.4, 1.5, yy - 0.75, 0.75, TEAL, 0.85); roof(s, x, z, w, 4, yy, yy + high, { long: w - 2.2, lift: 0.55, beasts: false }); };
  cap(0, 8.6, y + 9.5, 1.2); for (const k of [-1, 1]) { cap(k * 6.6, 6, y + 8.2, 1); cap(k * 10.4, 3.4, y + 6.7, 0.8); }
}
/** The stone archway on the upper terrace: eight pillars with drums on top, openings and panels by turns. */
function archway(s, z, y) {
  const P = [3.2, 8.2, 13.2, 18.4], M = "stone #5f6b66", N = "stone #8a938e", tall = [9, 8.4, 7.8, 7.4];
  P.forEach((p, i) => { for (const k of [-1, 1]) { s.box(M, k * p, z, 1.05, 1.3, y, y + tall[i] - 1.6); s.box(N, k * p, z, 1.5, 1.7, y + tall[i] - 1.6, y + tall[i] - 1.1); turned(s, N, k * p, z, [[0.45, y + tall[i] - 1.1], [0.45, y + tall[i] + 0.5]], 12); s.box(N, k * p, z, 1.6, 2.4, y, y + 0.7); } });
  s.box(M, 0, z, 6.4, 0.7, y + 4.6, y + 5.2); s.box(N, 0, z, 5.6, 0.5, y + 5.2, y + 6.4); s.box(M, 0, z, 7, 0.9, y + 6.4, y + 7);
  for (const k of [-1, 1]) for (const [a, b, open] of [[3.2, 8.2, 0], [8.2, 13.2, 1], [13.2, 18.4, 0]]) { const x = k * (a + b) / 2, w = b - a; s.box(M, x, z, w, 0.7, y + 4.3, y + 4.9); s.box(M, x, z, w + 0.2, 0.9, y + 5.6, y + 6.1); s.box(N, x, z, w - 0.8, 0.45, y + 4.9, y + 5.6); if (!open) { s.box(M, x, z, w, 0.5, y, y + 4.3); for (const f of [-1, 1]) { const n = 18, c = [x, y + 2.4, z + f * 0.3], ring = (r, v) => Array.from({ length: n }, (_, i) => [c[0] + r * cos((i / n) * 2 * PI) * f, c[1] + r * sin((i / n) * 2 * PI), c[2] + f * v]), o = ring(1.45, 0.02), q = ring(1.05, 0.03); for (let i = 0; i < n; i++) s.quad("stone #d9dad5", o[i], o[(i + 1) % n], q[(i + 1) % n], q[i]); } } }
}
/** Heights over the ground at the temple's middle, 824.8 m above the sea. South is the front, toward the lake. */
const WENWU = { court: -3.6, middle: 0.7, rear: 4.2, walk: 8.8, top: 13.4, street: -8.7 };
function wenwu() {
  const s = shape(), { court, middle, rear, walk, top, street } = WENWU, foot = -13;
  // The front hall stands above a wide stair, with a corner tower on each side. Passages under the side galleries lead to the first court.
  terrace(s, 0, 47, 39.6, 11.5, court, foot); steps(s, "stone #b9a27c", 0, 54.5, 39.6, 38, street, court, foot, 0.17);
  for (const k of [-1, 1]) { slab(s, WHITE, [k * 19.3, street, 54.5], [k * 19.3, court, 39.6], 0.5, 0.5); railing(s, [[k * 19.3, street + 0.45, 54.5], [k * 19.3, court + 0.45, 39.6]], { apart: 2.2 }); railing(s, [[k * 19.3, court, 39.6], [k * 23.4, court, 39.6]]); }
  templeGate(s, 58, street); terrace(s, 0, 30, 60.5, 54.4, street, foot); steps(s, STONE, 0, 63.2, 60.5, 20, street - 1.5, street, foot, 0.17);
  doubleHall(s, 0, 28.5, 26, 13.6, court, { ridge: 14, column: "stone #9a9f9b" });
  for (const k of [-1, 1]) {
    const deck = court + 4.9; s.box("ashlar #8a847a", k * 20.4, 28.5, 6.2, 12.6, court, deck - 0.4); s.box(WHITE, k * 18.4, 28.5, 10.6, 13.2, deck - 0.45, deck); s.box(DEEP, k * 20.4, 34.85, 4.2, 0.2, court, court + 2.9); roof(s, k * 20.4, 34.4, 5.4, 3, court + 3.1, court + 4, { long: 4, lift: 0.2, beasts: false });
    railing(s, k < 0 ? [[-13.2, deck, 35], [-23.6, deck, 35], [-23.6, deck, 22], [-13.2, deck, 22]] : [[13.2, deck, 22], [23.6, deck, 22], [23.6, deck, 35], [13.2, deck, 35]], { apart: 2 }); tower(s, k * 19.2, 28.5, deck);
    railing(s, [[k * 23.4, court, 21.5], [k * 23.4, court, 12]]);
  }
  burner(s, 0, 37.6, court);
  // The middle hall on its white terrace. Two stairs run beside a long sloping stone.
  terrace(s, 0, 40, 13.6, -11.5, middle, foot, "ashlar #6f7873"); s.box("stone #a39b80", 0, 13.65, 39, 0.12, court + 0.5, middle - 0.7);
  for (const k of [-1, 1]) { steps(s, STONE, k * 5.9, 20.4, 13.6, 3.4, court, middle, court - 1); for (const x of [4.05, 7.75]) { slab(s, WHITE, [k * x, court, 20.4], [k * x, middle, 13.6], 0.35, 0.35); railing(s, [[k * x, court + 0.3, 20.4], [k * x, middle + 0.3, 13.6]], { apart: 1.8 }); } railing(s, k < 0 ? [[-7.75, middle, 13.4], [-19.8, middle, 13.4], [-19.8, middle, -11]] : [[7.75, middle, 13.4], [19.8, middle, 13.4], [19.8, middle, -11]], { apart: 2 }); }
  { const q = [[-3.9, court, 20.2], [3.9, court, 20.2], [3.9, middle, 13.6], [-3.9, middle, 13.6]]; s.quad("stone #77706a", ...q); railing(s, [[-4, middle, 13.4], [4, middle, 13.4]], { apart: 2 }); }
  burner(s, 0, 11.2, middle); doubleHall(s, 0, -0.5, 30, 18.6, middle, { low: 7, up: 10.6, ridge: 16, long: 15, inner: 3.6 });
  // The rear hall, with a lower wing and a roof terrace on each side.
  terrace(s, 0, 52, -18.4, -35.8, rear, foot); steps(s, STONE, 0, -12.4, -18.4, 8, middle, rear, middle - 1); for (const k of [-1, 1]) railing(s, k < 0 ? [[-4.2, rear, -18.7], [-25.8, rear, -18.7], [-25.8, rear, -35]] : [[4.2, rear, -18.7], [25.8, rear, -18.7], [25.8, rear, -35]], { apart: 2 });
  terrace(s, 0, 40, -11.4, -18.5, middle, foot); doubleHall(s, 0, -27.2, 24, 13.4, rear, { low: 6, up: 8.6, ridge: 12.6 });
  for (const k of [-1, 1]) { const x = k * 18.2; s.box("paint #b59a6a", x, -27.4, 9, 7.4, rear, rear + 3.6); front(s, x, -27.4, 10.6, 3.7, rear, rear + 3.4, 3, { porch: 1.5, panel: PLASTER }); front(s, x, -27.4, 9, 5.3 - 0.5, rear, rear + 3.4, 3, { turn: k > 0 ? 1 : 3, porch: 0.9, panel: PLASTER });
    // In the simple shape, which people walk on, the eaves end at the wall beside the stair. Otherwise they would be a wall over its first steps.
    if (detail.on) { s.box(TEAL, x, -27.4, 11.4, 10.8, rear + 3.3, rear + 4.1); roof(s, x, -27.4, 14, 13, rear + 4.2, rear + 5.3, { skirt: [10.6, 9.4], lift: 0.7 }); s.box(PAVING, x, -27.4, 10.5, 9.3, rear + 4.6, rear + 5.93); }
    else { const u = k * 17.05, v = -26.05; s.box(TEAL, u, v, 11.3, 10.1, rear + 3.3, rear + 4.1); roof(s, u, v, 11.7, 10.3, rear + 4.2, rear + 5.3, { skirt: [9.6, 8.4], lift: 0.7 }); s.box(PAVING, u, v, 9.5, 8.3, rear + 4.6, rear + 5.93); }
    if (detail.on) for (const y of [6.4, 6.9]) for (const [a, b] of [[[-5.2, 4.6], [5.2, 4.6]], [[5.2, 4.6], [5.2, -4.6]], [[5.2, -4.6], [-5.2, -4.6]], [[-5.2, -4.6], [-5.2, 4.6]]]) s.bar(DARK, [x + a[0], rear + y, -27.4 + a[1]], [x + b[0], rear + y, -27.4 + b[1]], 0.06); }
  // Two stone walls behind it hold up the walk and the top terrace with its archway.
  terrace(s, 0, 54, -37.2, -43, walk, foot, "ashlar #5f6d66"); terrace(s, 0, 54, -42.8, -66, top, foot, "ashlar #6b7770"); s.box("stone #a39b80", 0, -42.75, 50, 0.12, walk + 1.4, top - 1);
  for (const k of [-1, 1]) { steps(s, STONE, k * 22, -31.3, -37.2, 3, rear, walk, rear - 1); for (const q of [20.35, 23.65]) if (detail.on) railing(s, [[k * q, rear + 0.1, -31.5], [k * q, walk, -37.3]], { m: "stone #5d6a64", apart: 2 }); else { const u = k * (q < 22 ? 19.9 : 24.1); parapet(s, "stone #5d6a64", [u, rear, -31.3], [u, walk, -37.2]); }
    if (!detail.on) for (const [a, b] of [[0, 20.4], [23.7, 26.8]]) parapet(s, "stone #5d6a64", [k * a, walk, -36.9], [k * b, walk, -36.9]);
    steps(s, STONE, k * 7, -37.6, -42.8, 2.6, walk, top, walk - 0.5); const G = { m: "stone #5d6a64", apart: 2.2 }; railing(s, k < 0 ? [[-26.8, walk, -37.4], [-23.7, walk, -37.4]] : [[23.7, walk, -37.4], [26.8, walk, -37.4]], G); railing(s, k < 0 ? [[-20.4, walk, -37.4], [0, walk, -37.4]] : [[0, walk, -37.4], [20.4, walk, -37.4]], G); railing(s, k < 0 ? [[-8.5, top, -43], [-26.8, top, -43], [-26.8, top, -65.8]] : [[8.5, top, -43], [26.8, top, -43], [26.8, top, -65.8]], G); railing(s, [[k * 5.5, top, -43], [0, top, -43]], G); if (!detail.on) s.box(WHITE, k * 13, -55, 2.2, 2.2, top, top + 10); else turned(s, WHITE, k * 13, -55, [[1.5, top], [1.5, top + 0.8], [1.1, top + 1.2], [0.62, top + 1.4], [0.56, top + 9], [1.1, top + 9.3], [1.1, top + 9.7], [0.5, top + 9.8], [0.5, top + 10.6]], 14); }
  archway(s, -46.4, top);
  // The small hall northwest of the middle one.
  s.box(ASH, -32.4, -2.2, 9.4, 20.6, foot, 0.3); s.box(PLASTER, -32.4, -2.2, 7, 17.6, 0.3, 4.6); for (const turn of [1, 3]) front(s, -32.4, -2.2, 17, 3.5, 0.3, 4.4, 7, { turn, porch: 0.12, r: 0.22, panel: DEEP });
  { const r = shape(); roof(r, 0, 0, 21.4, 10.4, 4.8, 8.6, { long: 14.5, lift: 0.6 }); r.turn(90); for (const [m, p] of r.sets) for (let i = 0; i < p.length; i += 9) s.tri(m, ...[0, 3, 6].map((j) => [p[i + j] - 32.4, p[i + j + 1], p[i + j + 2] - 2.2])); }
  return s;
}

// ---- Xuanzang Temple ----

function xuanzang() {
  const s = shape(), y = 1.05, SASH = "paint #4a3a34", BAND = "paint #8fa7ae"; s.box(WHITE, 0, 0, 18.6, 15.6, -2.5, y - 0.12); s.box(STONE, 0, 0, 18.8, 15.8, y - 0.14, y); steps(s, STONE, 0, 10.4, 7.8, 13, 0, y, -2.5, 0.15); steps(s, STONE, 0, -10.9, -7.8, 5, -0.4, y, -2.5, 0.15);
  // White walls that lean in at the corners, with three doors between red columns on every side.
  s.box("paint #d8d2c6", 0, 0, 12.6, 9.9, y, y + 4.2); for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) s.skin(WHITE, [rect(a * 6.05, b * 4.7, 3.1, 3.1, y), rect(a * 5.95, b * 4.6, 2.7, 2.7, y + 3.5)]);
  for (const turn of [0, 1, 2, 3]) front(s, 0, 0, turn % 2 ? 6 : 8.6, turn % 2 ? 6.6 : 5.3, y, y + 3.8, turn % 2 ? 2 : 3, { turn, porch: 0.35, r: 0.2, panel: "paint #a8503f", door: "paint #a8503f" });
  s.box(BAND, 0, 0, 14.2, 11.4, y + 3.5, y + 4.5); brackets(s, 0, 0, 14.4, 11.6, y + 4.3, 0.9, "paint #6e8c8a", 1.25);
  // In the simple shape, which people walk on, the eaves over the stairs end at the balcony. Otherwise they would be a wall in front of the doors.
  roof(s, 0, 0, 21, detail.on ? 18 : 12.8, y + 5.1, y + 6.5, { skirt: [14, 11.2], lift: 1 });
  s.box(WHITE, 0, 0, 13.6, 10.8, y + 5, y + 7.1); brackets(s, 0, 0, 13.4, 10.6, y + 7, 0.8, "paint #6e8c8a", 1.25); s.box(WHITE, 0, 0, 15.6, 12.8, y + 7.75, y + 8); railing(s, [[7.6, y + 8, 6.2], [-7.6, y + 8, 6.2], [-7.6, y + 8, -6.2], [7.6, y + 8, -6.2], [7.6, y + 8, 6.2]], { apart: 1.9, post: 0.16, tall: 0.85 });
  s.box(WHITE, 0, 0, 12.6, 9.8, y + 7.9, y + 11); for (const turn of [0, 1, 2, 3]) front(s, 0, 0, turn % 2 ? 6.4 : 8.6, turn % 2 ? 6.3 : 4.9, y + 8, y + 10.6, turn % 2 ? 2 : 3, { turn, porch: 0.2, r: 0.17, panel: SASH, door: SASH }); for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) turned(s, RED, a * 6.2, b * 4.8, [[0.2, y + 8], [0.2, y + 10.8]], 8);
  s.box(BAND, 0, 0, 12.9, 10.1, y + 10.2, y + 10.7); brackets(s, 0, 0, 13, 10.2, y + 10.5, 0.85, "paint #6e8c8a", 1.25); roof(s, 0, 0, 19.4, detail.on ? 16.4 : 12.8, y + 11.3, y + 15.2, { long: 8, lift: 1.3 });
  return s;
}
/** The white gate of Xuanzang Temple above the road, with stairs on both sides, and the paved court behind it. */
function forecourt(s) {
  const Y = -1.2, z = 36, low = -5.4; s.box("stone #a9a59b", 0, 24.2, 27, 27.6, low - 3, Y); steps(s, STONE, 0, 13.6, 10.6, 13, Y, 0, Y - 2); s.box(STONE, 0, 10.45, 13, 0.7, Y - 2, 0); s.box(WHITE, 0, 38.1, 27.2, 0.5, low - 3, Y + 0.02); s.box(WHITE, 0, 39.5, 12.9, 2.6, low - 3, Y);
  for (const [x, w, y0, y1] of [[2.75, 1.5, 0, 6.2], [6.9, 1.3, 0, 4.6]]) for (const k of [-1, 1]) { s.box(WHITE, k * x, z, w, 1.6, Y, Y + y1); s.box(WHITE, k * x, z, w + 0.5, 2.1, Y, Y + 0.9); }
  s.box(WHITE, 0, z, 7, 1.1, Y + 4.6, Y + 6.4); s.box(WHITE, 0, z, 5.2, 0.9, Y + 6.4, Y + 7.3); for (const k of [-1, 1]) { s.box(WHITE, k * 5, z, 4.6, 1, Y + 3.1, Y + 5.3); for (const q of [3.9, 4.9, 5.9]) s.box(DARK, k * q, z, 0.55, 1.04, Y + 4.1, Y + 4.6); }
  const cap = (x, w, y, h) => { brackets(s, x, z, w - 1.2, 1.3, y - 0.6, 0.6, "paint #6e8c8a", 0.8); roof(s, x, z, w, 3.2, y, y + h, { long: w - 1.8, lift: 0.4, beasts: false }); }; cap(0, 8, Y + 7.7, 1); for (const k of [-1, 1]) cap(k * 6.2, 5.4, Y + 5.7, 0.8);
  for (const k of [-1, 1]) { const t = shape(); steps(t, WHITE, 0, 0, -7.5, 2.4, low, Y, low - 3); t.turn(k * 90); join2(s, t, [k * 13.9, 0, 39.5]); railing(s, [[k * 13.2, Y, 38], [k * 6.2, Y, 38]].sort((a, b) => a[0] - b[0]), { apart: 1.9 }); }
  railing(s, [[-6.3, Y, 40.6], [6.3, Y, 40.6]], { apart: 1.8 }); for (const k of [-1, 1]) railing(s, k < 0 ? [[-13.3, Y, 38], [-13.3, Y, 11]] : [[13.3, Y, 11], [13.3, Y, 38]], { apart: 2.4 });
}

// ---- On the water ----

/** A white tour boat with two decks, about 15 m long. It lies along north and south, with its bow to the south. */
function boat(s, x, z, turn = 0, { long = 15, wide = 4.2, stripe = "paint #b5493c", up = 0 } = {}) {
  const b = shape(), H = "paint #eceae4", G = "glass #3c4a52", hull = (y, w, a, c) => [[-w, y, -a], [-w, y, c - 3.4], [-w * 0.62, y, c - 1.2], [0, y, c], [w * 0.62, y, c - 1.2], [w, y, c - 3.4], [w, y, -a]], L = long / 2, W = wide / 2;
  b.skin("paint #4b5a63", [hull(-0.5, W * 0.72, L - 0.3, L - 1.4), hull(0.25, W * 0.92, L, L - 0.4)], { cap: false }); b.skin(H, [hull(0.25, W * 0.92, L, L - 0.4), hull(1.15, W, L, L)]); b.skin(stripe, [hull(0.8, W * 0.985, L + 0.02, L + 0.02), hull(0.98, W + 0.015, L + 0.02, L + 0.03)], { cap: false });
  b.box(H, 0, -0.9, wide - 0.6, long - 5, 1.15, 1.75); b.box(G, 0, -0.9, wide - 0.7, long - 5.2, 1.75, 2.75); for (let i = 0; i <= 5; i++) b.box(H, 0, -0.9 - (long - 5.1) / 2 + ((long - 5.1) * i) / 5, wide - 0.58, 0.16, 1.7, 2.8); b.box(H, 0, -0.8, wide - 0.2, long - 4.2, 2.75, 2.95);
  b.box(H, 0, 1.4, wide - 1.6, 3, 2.95, 3.5); b.box(G, 0, 1.4, wide - 1.7, 2.9, 3.5, 4.2); b.box(H, 0, -1.4, wide - 0.7, long - 7, 4.9 - 0.7, 4.32);
  if (detail.on) { for (const k of [-1, 1]) { for (const q of [-5.6, -3.4, -1.2]) b.bar(H, [k * (W - 0.5), 2.95, q], [k * (W - 0.5), 4.2, q], 0.08); b.bar(H, [k * (W - 0.2), 3.75, -L + 1.6], [k * (W - 0.2), 3.75, 0], 0.06); b.bar(H, [k * W * 0.98, 1.95, L - 3.6], [k * 0.2, 1.95, L - 0.3], 0.06); } b.bar(H, [0, 4.3, 1], [0, 5.6, 1], 0.08); b.box(stripe, 0, -L + 1.2, 1.4, 0.2, 1.15, 1.9); }
  return join2(s, b.turn(turn), [x, up, z]);
}
/** The shelter at the end of a pier: eight sides, white posts and two red roofs. */
function shelter(s, x, z, y) {
  const M = "paint #d9d4c8", T = "slate #9a4a35", ring = (r, yy) => Array.from({ length: 8 }, (_, i) => [x + r * cos(((i + 0.5) / 8) * 2 * PI), yy, z - r * sin(((i + 0.5) / 8) * 2 * PI)]);
  s.skin(M, [ring(8.4, y - 0.55), ring(8.6, y)], { base: true }); for (const p of ring(3.4, 0)) { s.box(M, p[0], p[2], 0.42, 0.42, y, y + 3.1); s.box("stone #8d8a80", x + (p[0] - x) * 1.9, z + (p[2] - z) * 1.9, 0.7, 0.7, y - 6, y - 0.5); }
  s.skin(T, [ring(4.6, y + 3), ring(4.75, y + 3.1), ring(1.9, y + 4.35)], { base: true }); s.skin(M, [ring(1.7, y + 4.2), ring(1.7, y + 4.9)]); s.skin(T, [ring(2.4, y + 4.85), ring(0.2, y + 6.1)], { base: true }); turned(s, WHITE, x, z, [[0.12, y + 6], [0.05, y + 6.9]], 6);
  s.box("paint #7a3527", x, z, 1, 1, y, y + 3); railing(s, ring(8.2, y).map((p) => p).slice(0, 7), { m: "metal #3f5a48", apart: 2, post: 0.1 });
}
/** The ropeway's round station by the lake: a glass hall under a shallow metal roof, with a smaller one on top. `r` is the wide roof's radius. */
// People walk on the simple shape, where wide eaves would be a wall. So there the roof ends at the glass hall, without the columns.
function station(r = 24) {
  const s = shape(), n = detail.on ? 48 : 24, R = (a, y) => round2(a, y, n), METAL = "metal #a9b1b4", G = "glass #5b7076", M = "paint #dcdcd6"; s.skin("stone #b3aa98", [R(r * 0.94, -5), R(r * 0.94, 0.3)]);
  s.skin(G, [R(r * 0.78, 0.3), R(r * 0.78, 5.4)], { cap: false }); if (detail.on) for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * PI, x = cos(a), z = -sin(a); turned(s, M, r * 0.9 * x, r * 0.9 * z, [[0.26, 0.3], [0.26, 5.5]], 8); for (const q of [0, 0.5]) { const b = ((k + q) / 24) * 2 * PI; s.box(M, r * 0.785 * cos(b), -r * 0.785 * sin(b), 0.16, 0.16, 0.3, 5.4); } }
  s.skin(M, [R(r * 0.79, 2.7), R(r * 0.79, 3)], { cap: false }); s.skin(METAL, [...(detail.on ? [R(r * 0.8, 5.2), R(r - 0.1, 5.5), R(r, 5.8)] : [R(r * 0.78, 5.3), R(r * 0.79, 6.9)]), R(r * 0.7, 7.5), R(r * 0.4, 8.5)]); s.skin(G, [R(r * 0.34, 8.3), R(r * 0.34, 10.4)], { cap: false }); for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; s.box(M, r * 0.345 * cos(a), -r * 0.345 * sin(a), 0.2, 0.2, 8.4, 10.4); }
  s.skin(METAL, [R(r * 0.34, 10.3), R(r * 0.43, 10.5), R(r * 0.43, 10.75), R(r * 0.12, 12.3)], { cap: false }); s.skin(M, [R(r * 0.1, 12.1), R(r * 0.1, 13)]); s.skin(METAL, [R(r * 0.13, 12.95), R(0.2, 13.7)], { base: true });
  return s;
}
const round2 = (r, y, n) => Array.from({ length: n }, (_, i) => [r * cos((i / n) * 2 * PI), y, -r * sin((i / n) * 2 * PI)]);

/** The piers as OpenStreetMap has them: the map's id, whether it floats, and its line. */
const PIERS = {
  shuishe: [
    ["w82260465", true, [[23.863755, 120.912043], [23.864168, 120.911576], [23.864304, 120.911729]]],
    ["w528958440", false, [[23.864545, 120.912028], [23.864619, 120.912083], [23.864802, 120.911874], [23.864884, 120.911781]]],
    ["w528958441", true, [[23.864545, 120.912028], [23.864143, 120.912474]]],
    ["w528958442", true, [[23.864341, 120.911807], [23.863941, 120.912262]]],
    ["w696140880", true, [[23.864619, 120.912083], [23.864749, 120.912237], [23.864352, 120.912666]]],
    ["w1202818318", false, [[23.864304, 120.911729], [23.864499, 120.911540]]],
    ["w1202818319", true, [[23.864304, 120.911729], [23.864283, 120.911755], [23.864341, 120.911807]]],
    ["w1202818320", false, [[23.864341, 120.911807], [23.864545, 120.912028]]],
  ],
  ita: [
    ["w285467859", false, [[23.849185, 120.928228], [23.849385, 120.928508], [23.849540, 120.928739], [23.849550, 120.928755], [23.849561, 120.928770]]],
    ["w285467860", true, [[23.849754, 120.928194], [23.849385, 120.928508]]],
    ["w285467861", false, [[23.849931, 120.929300], [23.849732, 120.929015], [23.849583, 120.928802], [23.849561, 120.928770]]],
    ["w285467862", true, [[23.850110, 120.928706], [23.849732, 120.929015]]],
    ["w1202818323", true, [[23.850297, 120.928966], [23.849931, 120.929300]]],
    ["w1202818324", true, [[23.849664, 120.927846], [23.849185, 120.928228]]],
  ],
};
/** The visitor center on the boardwalk at Ita Thao, from OpenStreetMap (w285467870). */
const VISITOR_CENTER = [[23.849174, 120.929498], [23.848800, 120.928970], [23.848615, 120.929125], [23.848660, 120.929185], [23.848725, 120.929133], [23.849005, 120.929517], [23.849150, 120.929530]];
/** Two spots under the boardwalk, far from its edge, where the ground goes deeper, so that the shore beside them gets finer ground. */
const SHORE = [[23.848867, 120.929828], [23.849180, 120.930370]];
const within = (p, e, n) => p.reduce((q, [a, b], i) => { const [c, d] = p[(i + p.length - 1) % p.length]; return (b > n) !== (d > n) && e < ((c - a) * (n - b)) / (d - b) + a ? !q : q; }, false);
/** The wide boardwalk at Ita Thao. */
const BOARDWALK = [[23.849814, 120.929596], [23.849776, 120.929537], [23.849689, 120.929525], [23.849622, 120.929579], [23.849618, 120.929679], [23.849480, 120.929797], [23.849137, 120.929320], [23.849209, 120.929246], [23.849146, 120.929153], [23.849524, 120.928831], [23.849576, 120.928840], [23.849608, 120.928808], [23.849618, 120.928763], [23.849604, 120.928717], [23.849566, 120.928697], [23.849526, 120.928701], [23.849495, 120.928737], [23.849501, 120.928787], [23.849120, 120.929094], [23.849061, 120.929008], [23.848970, 120.929077], [23.848810, 120.928854], [23.848449, 120.929135], [23.848834, 120.929717], [23.848717, 120.929809], [23.849045, 120.930280], [23.849269, 120.930680], [23.849330, 120.930775], [23.849452, 120.930686], [23.849427, 120.930648], [23.849472, 120.930607], [23.849501, 120.930581], [23.849326, 120.930348], [23.849392, 120.930297], [23.849251, 120.930089], [23.849652, 120.929742], [23.849747, 120.929761], [23.849812, 120.929699]];
function boardwalk(s, to, y) { const p = BOARDWALK.map(to), top = y + 1.2, W = "paint #9a7f62", v = p.map(([x, z]) => new Vector2(x, -z)), ccw = !ShapeUtils.isClockWise(v); for (const f of ShapeUtils.triangulateShape(v, [])) { const q = f.map((i) => [p[i][0], top, p[i][1]]), up = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) > 0; s.tri(W, ...(up ? q : q.reverse())); } p.forEach(([x, z], i) => { const [u, w] = p[(i + 1) % p.length], e = [[x, y - 0.5, z], [u, y - 0.5, w], [u, top, w], [x, top, z]]; s.quad("paint #7d6750", ...(ccw ? e : e.reverse())); }); }
/** Moves [latitude, longitude] to [east, south] of a spot. */
const from = (at) => ([lat, lon]) => [(lon - at[1]) * KY * cos((at[0] * PI) / 180), -(lat - at[0]) * KY];
const LAKE = 747;
/** Piers with boats beside the floating ones. The boats' number and moorings are typical, not surveyed. */
function harbor(list, at, up, seed, extra = () => {}) {
  const s = shape(), to = from(at), y = LAKE - up, WOOD = "paint #9a7f62", FLOAT = "paint #b9a58c"; let n = seed;
  const fixed = list.filter((l) => !l[1]).flatMap((l) => l[2].map(String));
  for (const [, floats, line] of list) {
    // A short ramp leads from a fixed pier down to a floating one.
    if (floats) for (const [i, j] of [[0, 1], [line.length - 1, line.length - 2]]) if (fixed.includes(String(line[i]))) { const [a, b] = [to(line[i]), to(line[j])], k = min(1, 5 / hypot(b[0] - a[0], b[1] - a[1])); slab(s, FLOAT, [a[0], y + 1.42, a[1]], [a[0] + (b[0] - a[0]) * k, y + 0.5, a[1] + (b[1] - a[1]) * k], 2, 0.3); }
    const deck = y + (floats ? 0.75 : 1.7), w = floats ? 2.6 : 3.4, p = line.map(to);
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], long = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; const tall = floats ? 1.05 : 0.5; slab(s, floats ? FLOAT : WOOD, [a[0] - d[0], deck - tall, a[1] - d[1]], [b[0] + d[0], deck - tall, b[1] + d[1]], w, tall);
      if (!floats) { for (let t = 3; t < long; t += 6) s.box("stone #8d8a80", a[0] + d[0] * t, a[1] + d[1] * t, 0.5, 0.5, y - 4, deck - 0.4); continue; }
      if (detail.on) for (let t = 2; t < long; t += 9) turned(s, "metal #5d666a", a[0] + d[0] * t + d[1] * 1.3, a[1] + d[1] * t - d[0] * 1.3, [[0.14, deck - 2], [0.14, deck + 1.6]], 8);
      if (long < 30) continue;
      for (let t = 11; t < long - 8; t += 18.5) for (const k of [-1, 1]) { n = (n * 37 + 11) % 101; if (n % 3 === 0) continue; const heading = (Math.atan2(d[0], d[1]) * 180) / PI + (n % 2 ? 180 : 0); boat(s, a[0] + d[0] * t + d[1] * k * 4, a[1] + d[1] * t - d[0] * k * 4, heading, { up: y, long: 13.5 + (n % 4), stripe: ["paint #b5493c", "paint #3f78a8", "paint #3f8a6a", "paint #c99a3a"][n % 4] }); }
    }
  }
  extra(s, y); return s;
}

// ---- Lalu Island ----

const ISLAND = [[23.855820, 120.911254], [23.855809, 120.911215], [23.855782, 120.911160], [23.855734, 120.911131], [23.855679, 120.911153], [23.855632, 120.911167], [23.855573, 120.911201], [23.855538, 120.911247], [23.855528, 120.911296], [23.855552, 120.911342], [23.855585, 120.911393], [23.855623, 120.911432], [23.855661, 120.911451], [23.855704, 120.911450], [23.855747, 120.911437], [23.855787, 120.911409], [23.855817, 120.911362], [23.855829, 120.911314]], FLOATS = [[[23.855472, 120.911555], [23.855439, 120.911511], [23.855323, 120.911584], [23.855332, 120.911598], [23.855374, 120.911662]], [[23.855553, 120.911628], [23.855591, 120.911657], [23.855568, 120.911745], [23.855503, 120.911715]], [[23.856198, 120.911330], [23.856181, 120.911191], [23.856001, 120.911217], [23.856009, 120.911306]]];
/** The island as nature only: its shore, grass, bushes and two trees, with floating planted walks around it. It is a sacred place of the Thao people, so nothing that stands on it is drawn. */
function island(at, up) {
  const s = shape(), to = from(at), y = LAKE - up, shore = ISLAND.map(to).map(([x, z]) => [x, z]), G1 = "plain #6f8a4a", G2 = "plain #54743c", ring = (k, h) => shore.map(([x, z]) => [x * k, y + h, z * k]).reverse(), turnRight = (r) => { let a = 0; r.forEach(([x, , z], i) => { const [u, , v] = r[(i + 1) % r.length]; a += x * v - u * z; }); return a < 0 ? r : [...r].reverse(); };
  s.skin("stone #8a7b62", [turnRight(ring(1.03, -1.5)), turnRight(ring(1, 0.35))], { cap: false }); s.skin(G1, [turnRight(ring(1, 0.35)), turnRight(ring(0.86, 0.95)), turnRight(ring(0.6, 1.7)), turnRight(ring(0.3, 2.3))]);
  const bush = (x, z, r, h, yy, m = G2) => { const q = detail.on ? 9 : 6; s.skin(m, [[0.75, 0], [1, 0.35], [0.85, 0.7], [0.45, 0.95]].map(([a, b], j) => Array.from({ length: q }, (_, i) => { const t = (i / q) * 2 * PI, w = r * a * (1 + 0.16 * sin(i * 2.4 + j * 1.7 + x)); return [x + w * cos(t), yy + h * b, z - w * sin(t)]; })), { base: true }); };
  const tree = (x, z, h, r) => { turned(s, "paint #6b5a45", x, z, [[0.38, y], [0.22, y + h * 0.6]], 7); bush(x, z, r, h * 0.5, y + h * 0.42, "plain #4a6a35"); bush(x + r * 0.45, z - r * 0.3, r * 0.65, h * 0.38, y + h * 0.36, "plain #557639"); bush(x - r * 0.5, z + r * 0.25, r * 0.6, h * 0.36, y + h * 0.4, "plain #42602f"); };
  tree(-5.5, -1, 9.5, 4); tree(6, -2.5, 8.5, 2.6); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 3 + ((i * 5.3) % 10.5); bush(d * cos(a), d * sin(a), 0.9 + ((i * 7) % 5) * 0.22, 0.9 + ((i * 3) % 4) * 0.3, y + 1.9 - d * 0.1, i % 3 ? G2 : "plain #7d9450"); }
  // Floating walks with reeds. OpenStreetMap has three of them, and photos show them on every side but the landing's.
  const float = (x, z, r, h = 0.45) => { s.box("paint #8a7458", x, z, r * 2, r * 1.5, y - 0.4, y + 0.22); bush(x, z, r, h + 0.5, y + 0.2, "plain #7b9148"); };
  for (const f of FLOATS) { const p = f.map(to), [cx, cz] = [0, 1].map((j) => p.reduce((t, q) => t + q[j], 0) / p.length); p.forEach(([x, z], i) => { const [u, v] = p[(i + 1) % p.length], n = max(1, near(hypot(u - x, v - z) / 3)); for (let k = 0; k < n; k++) float(cx + (x + ((u - x) * k) / n - cx) * 0.8, cz + (z + ((v - z) * k) / n - cz) * 0.8, 1.9); }); }
  for (let i = 0; i < 62; i++) { const a = 0.32 + (i / 62) * 5.75; if (i % 21 === 13) continue; float(42 * cos(a) + 2, -40 * sin(a), 2.3 + (i % 4) * 0.35, 0.3 + (i % 5) * 0.16); }
  s.box("paint #6d5b48", 45, 2, 9, 4, y + 0.1, y + 0.6); for (const [a, b] of [[41, 0.4], [49, 0.4], [41, 3.6], [49, 3.6]]) s.box("paint #6d5b48", a, b, 0.2, 0.2, y - 1.5, y + 1.5);
  return s;
}

// ---- Where everything stands ----

/** The ground under courts and halls, as builders shaped it: rectangles as [west, east, back, front, height above the sea], from a spot and its turn in degrees. `floors` cut the slope down, and `fills` raise it. Both end 0.3 m under the paving, so the ground never shows through it. Under a wide stair the cut goes deeper, because only squares with a real difference get finer ground. */
const COURTS = {
  wenwu: { at: [23.86992 - 0.0000226, 120.92766 - 0.0000006], turn: 57.5, floors: [[-24, 24, 54, 61, 815.7], [-24, 24, 47, 54, 818], [-24, 24, 40, 47, 820], [-14, 14, 44, 51, 814], [-24, 24, 12.3, 40, 820.8], [-21, 21, -19.5, 13, 825], [-27, 27, -38.3, -17, 828.5], [-28, 28, -43.9, -36, 833.1], [-28, 28, -67, -42, 837.8], [-37.5, -27, -13, 9, 824.5]], fills: [[-22, 22, 13, 38.2, 820.8], [-13.8, 13.8, 55, 63, 815.7]] },
  pagoda: { at: [23.841973, 120.920801], turn: 0, floors: [[-24, 24, -24, 30, 951.2], [-24, 24, 30, 45, 950.3], [-24, 24, 45, 66, 949.3]] },
  xuanzang: { at: [23.84732, 120.917101], turn: 135, floors: [[-14, 14, -13, 12, 862.2], [-14, 14, 12, 30, 861.2], [-14, 14, 30, 38, 860.8], [-17, -10, 40.5, 45, 857.2], [10, 17, 40.5, 45, 857.2]], fills: [[-12.6, 12.6, 12, 35, 861.1], [-4, 4, 35, 39.6, 861.1]] },
  station: { at: [23.852284, 120.934746], turn: 0, floors: [[-28, 28, -28, 28, 756.8]] },
};
/** East and north of a site's spot, from meters to its right (x) and to its front (z). */
const turnedBy = (deg) => { const a = (deg * PI) / 180, c = cos(a), d = sin(a); return { out: (x, z) => [x * c - z * d, -x * d - z * c], into: (e, n) => [e * c - n * d, -e * d - n * c] }; };
const spotOf = ({ at, turn }, x, z) => { const [e, n] = turnedBy(turn).out(x, z); return [at[0] + n / KY, at[1] + e / (KY * cos((at[0] * PI) / 180))].map((v) => near(v * 1e6) / 1e6); };

const GATE = (site, wide, high, x, a, b) => ({ width: wide, height: high, ends: [spotOf(COURTS[site], x, a), spotOf(COURTS[site], x, b)] });
/** The paving in the gates, for people on foot: inside a gate they walk on the ground, which lies 0.3 m lower. Strips of 3.6 m with round ends, side by side: site, half the gate's room, height above the sea, and x, front and back as for GATE. */
const strips = (site, half, up, low, x, a, b, turn = COURTS[site].turn) => [-1, 0, 1].map((k) => {
  const end = (z) => { const [e, n] = turnedBy(turn).out(x + k * half, z), [e0, n0] = onMap(COURTS[site].at); return [near(2 * (e0 + e)), near(2 * (n0 + n)), near(20 * (up - low)) / 10]; }; return [2, ...end(a - 1.4), ...end(b + 1.4)];
});
const GATE_FLOORS = (low) => [...[["wenwu", 1.7, 816.1, 0, 60, 56], ["wenwu", 1.2, 816.1, 6.35, 60, 56], ["wenwu", 1.2, 816.1, -6.35, 60, 56], ["wenwu", 0.4, 821.1, 15.1, 36.5, 20.5], ["wenwu", 0.4, 821.1, -15.1, 36.5, 20.5], ["wenwu", 1.4, 838.1, 0, -44.6, -48.2], ["wenwu", 0.7, 838.1, 10.7, -44.6, -48.2], ["wenwu", 0.7, 838.1, -10.7, -44.6, -48.2], ["xuanzang", 1, 861.4, 0, 37.8, 34.2]].flatMap(([site, half, up, x, a, b]) => strips(site, half, up, low, x, a, b)), ...STATION_FLOORS(low)];
/** The paving under the station's round roof, as two rings of short strips. People walk all around the glass hall. */
const STATION_FLOORS = (low) => [21.6, 22.6].flatMap((r) => Array.from({ length: 20 }, (_, i) => { const [x0, y0] = onMap(COURTS.station.at), end = (k) => { const a = (k / 20) * 2 * PI; return [near(2 * (x0 + r * cos(a))), near(2 * (y0 + r * sin(a))), near(20 * (757.1 - low)) / 10]; }; return [2, ...end(i), ...end(i + 1)]; }));
const MADE = {
  pagoda: { building: "w1198896246", replaces: ["w1425385899"], name: "Ci'en Pagoda", level: 951.7, draw: hilltop, notes: "The pagoda is 46 m tall from its court to the tip. A photo and the published height agree. Its floors, terraces and the memorial hall are drawn after photos, to about half a meter." },
  wenwu: { building: "w799608745", replaces: ["w799608744", "w799608746", "w695925823"], name: "Wenwu Temple", level: 824.8, draw: wenwu, gates: [["wenwu", 5.4, 5.2, 0, 60, 56], ["wenwu", 4, 4.5, 6.35, 60, 56], ["wenwu", 4, 4.5, -6.35, 60, 56], ["wenwu", 2.6, 4.2, 15.1, 36.5, 20.5], ["wenwu", 2.6, 4.2, -15.1, 36.5, 20.5], ["wenwu", 4.6, 18.3, 0, -44.6, -48.2], ["wenwu", 3.2, 18, 10.7, -44.6, -48.2], ["wenwu", 3.2, 18, -10.7, -44.6, -48.2]], notes: "Three halls with two roofs each, two corner towers, a gate and an archway. Their plans follow OpenStreetMap. Heights come from photos, to about 1 m. Reliefs, statues, lions and signs are left out." },
  xuanzang: { building: "w695945186", replaces: [], name: "Xuanzang Temple", level: 862.6, draw: () => { const s = xuanzang(); forecourt(s); return s; }, gates: [["xuanzang", 3.8, 4.4, 0, 37.8, 34.2]], notes: "Two floors with leaning white corners under tiled roofs, and the white gate on its forecourt. Drawn after photos, with heights to about 1 m." },
  station: { building: "w1495761796", replaces: [], name: "Sun Moon Lake Ropeway", level: 756.8, draw: () => station(26.5), notes: "The round station by the lake in plain colors. Its outline follows OpenStreetMap, and its height of about 14 m is an estimate from photos." },
  shuishe: { building: "n957984760", replaces: PIERS.shuishe.map(([id]) => id), at: [23.8644, 120.9119], name: "Shuishe Pier", draw: (up) => harbor(PIERS.shuishe, [23.8644, 120.9119], up, 5), notes: "The piers follow OpenStreetMap. The number of boats and where they lie are typical, not surveyed." },
  ita: { building: "n2891414333", replaces: PIERS.ita.map(([id]) => id), at: [23.849561, 120.92877], name: "Ita Thao Pier", draw: (up) => harbor(PIERS.ita, [23.849561, 120.92877], up, 4, (s, y) => { const [x, z] = from([23.849561, 120.92877])([23.849384 + 19 / KY, 120.929559 - 81 / (KY * cos((23.85 * PI) / 180))]); shelter(s, x, z, y + 1.32); boardwalk(s, from([23.849561, 120.92877]), y); }), notes: "The piers follow OpenStreetMap, and the shelter is drawn after a photo. The number of boats and where they lie are typical, not surveyed." },
  lalu: { building: "w558290837", at: [23.8557, 120.9113], land: true, name: "Lalu Island", draw: (up) => island([23.8557, 120.9113], up), notes: "Drawn as nature only, out of respect: the island is a sacred place of the Thao people. Its shore follows OpenStreetMap. The plants and the floating walks are drawn after photos." },
};

/** Takes out trees inside the courts, in the lake, on the piers and at the edge of cliffs, where their shadow would hang in the air when the sun is low. */
function clearTrees(scene) {
  const file = join(folder, "trees.bin"), b = readFileSync(file), T = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), ground = groundOf(scene.hills), kept = [], edge = scene.hills.half - 20;
  const paved = [...Object.values(COURTS).map((c) => { const [x0, y0] = onMap(c.at), t = turnedBy(c.turn); return (e, n) => { const [x, z] = t.into(e - x0, n - y0); return c.floors.some(([a, b, p, q]) => x > a - 3 && x < b + 3 && z > p - 3 && z < q + 3); }; }), (e, n) => { const r = BOARDWALK.map(onMap); let on = false; r.forEach(([x, y], i) => { const [u, v] = r[(i + 1) % r.length]; if (y > n !== v > n && e < ((u - x) * (n - y)) / (v - y) + x) on = !on; }); return on; }, (e, n) => { const [x, y] = onMap([23.8557, 120.9113]); return hypot(e - x, n - y) < 60; }];
  const hangs = (x, z, tall) => {
    if (max(abs(x), abs(z)) > edge) return false;
    const gx = (ground(x + 8, z) - ground(x - 8, z)) / 16, gz = (ground(x, z + 8) - ground(x, z - 8)) / 16, base = ground(x, z);
    return [[-1.03, 0.83], [1.03, 0.83], [-0.13, 0.46]].some(([rx, rz]) => { const k = (tall * 0.65) / max(0.3, 1 - gx * rx - gz * rz), [ox, oz] = [-rx * k, -rz * k]; return base + gx * ox + gz * oz + 0.5 - ground(x + ox, z + oz) > 4; });
  };
  let courts = 0, cliffs = 0;
  for (let i = 0; i < T.length; i += 3) { const [e, n] = [T[i] / 2, T[i + 1] / 2]; if (paved.some((on) => on(e, n)) || abs(ground(e, -n) + scene.hills.low - LAKE) < 0.03) courts++; else if (hangs(e, -n, (T[i + 2] % 1000) / 10)) cliffs++; else kept.push(T[i], T[i + 1], T[i + 2]); }
  writeFileSync(file, Buffer.from(new Int16Array(kept).buffer)); const place = read("place.json"); place.counts.trees = kept.length / 3; writeFileSync(join(folder, "place.json"), `${JSON.stringify(place, null, 2)}\n`); console.log(`${courts} trees on courts and in the lake and ${cliffs} at cliffs taken out`);
}

const asked = process.argv.slice(2), size = (s) => [...s.sets.values()].reduce((n, p) => n + p.length / 9, 0), both = (draw) => [true, false].map((on) => { detail.on = on; const s = draw(); detail.on = true; return s; });
if (draft) { mkdirSync(draft, { recursive: true }); for (const k of asked) { const [s, plain] = both(() => MADE[k].draw(LAKE)); writeFileSync(join(draft, `${k}.glb`), glb(s)); writeFileSync(join(draft, `${k}-plain.glb`), glb(plain)); console.log(k, size(s), size(plain), "triangles"); } }
else {
  // First the ground, once on a freshly built map. Then every model stands on it.
  const scene = read("scene.json");
  if (!scene.hills.fine) {
    // At Ita Thao the shore ends under the boardwalk, and the visitor center stands on it, not in the lake below.
    const deck = LAKE + 0.9, walk = BOARDWALK.map(onMap), center1 = VISITOR_CENTER.map(onMap), away = (p, e, n) => within(p, e, n) ? 0 : min(...p.map(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], t = max(0, min(1, ((e - a) * (c - a) + (n - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return hypot(a + (c - a) * t - e, b + (d - b) * t - n); }));
    const sites = Object.values(COURTS), raw = (e, n) => { let v = drawn(e, -n) + scene.hills.low; if (v > deck && away(walk, e, n) < 2.6) v = deck; if (SHORE.some((p) => { const [a, b] = onMap(p); return hypot(a - e, b - n) < 6; })) v = LAKE - 1.5; if (away(center1, e, n) < 3.6) v = max(v, deck); for (const c of sites) { const [x0, y0] = onMap(c.at), [x, z] = turnedBy(c.turn).into(e - x0, n - y0); for (const [a, b, p, q, up] of c.floors) if (x > a - 2.6 && x < b + 2.6 && z > p - 2.6 && z < q + 2.6) v = min(v, up); for (const [a, b, p, q, up] of c.fills ?? []) if (x > a && x < b && z > p && z < q) v = max(v, up); } return v; };
    const all = sites.map((c) => { const zs = c.floors.flatMap((f) => [f[2], f[3]]), mid = (max(...zs) + min(...zs)) / 2; return [...spotOf(c, 0, mid), (max(...zs) - min(...zs)) / 2 + 34]; }); all.push([23.84915, 120.92975, 95]);
    scene.hills = await finerGround(scene.hills, center, all, async (at) => { const [x, y] = onMap(at); return (dx, dy) => raw(x + dx, y + dy); }); console.log(`${scene.hills.fine.squares.length} squares of finer ground`); writeFileSync(join(folder, "scene.json"), JSON.stringify(scene));
    clearTrees(scene);
  }
  scene.floors = GATE_FLOORS(scene.hills.low); writeFileSync(join(folder, "scene.json"), JSON.stringify(scene));
  const ground = groundOf(scene.hills), heightAt = ([lat, lon]) => { const [x, y] = onMap([lat, lon]); return near(10 * ground(x, -y)) / 10 + scene.hills.low; }, drafts = mkdtempSync(join(tmpdir(), "sun-moon-lake-"));
  for (const k of asked.length ? asked : Object.keys(MADE)) {
    const { draw, level, gates, notes, building, name, replaces, land: natural } = MADE[k], at = MADE[k].at ?? COURTS[k].at, up = heightAt(at), [s, plain] = both(() => { const s = draw(up); if (level) { for (const p of s.sets.values()) for (let i = 1; i < p.length; i += 3) p[i] += level - up; s.turn(-COURTS[k].turn); } return s; });
    writeFileSync(join(drafts, "near.glb"), glb(s)); writeFileSync(join(drafts, "plain.glb"), glb(plain)); console.log(k, size(s), size(plain), "triangles");
    await addLandmark(folder, join(drafts, "near.glb"), { building, name, replaces, notes, by: "rajivjc", at, plain: join(drafts, "plain.glb"), terrainFit: true, source: SOURCE, license: "MIT", ...(natural && { land: true }), ...(gates && { gates: gates.map((g) => Array.isArray(g) ? GATE(...g) : g) }) }, console.log);
  }
}
