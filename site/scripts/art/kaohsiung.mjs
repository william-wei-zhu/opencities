// Kaohsiung's landmarks, drawn in code. Outlines come from OpenStreetMap, and sizes, openings and colors from openly licensed photos, so they are estimates.
// Run with: node site/scripts/art/kaohsiung.mjs places/tw/kaohsiung GITHUB_USERNAME [name ...]
// Or, to write the .glb files only: node site/scripts/art/kaohsiung.mjs --out FOLDER [name ...]
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { bow, box, grow, lift, masonry, sides } from "./masonry.mjs";
import { mix, round } from "./tools.mjs";

const { PI, cos, sin, tan, hypot, max, min, floor } = Math;
const RAD = PI / 180, DARK = "paint #2b2522", PANE = "glass #3b4a50", WHITE = "paint #efede6", RED = "paint #c22f24", TILE = "tile #c9823a", GREEN = "tile #3f6b4c", DECK = "stone #6f7c74", CONCRETE = "concrete #a9a89f";

/** A spot `r` meters from the middle, seen along a compass direction, as [east, north]. */
const spot = (r, bearing) => [r * sin(bearing * RAD), r * cos(bearing * RAD)];
/** A regular plan with `n` sides whose first side faces `bearing`, `a` meters from the middle to a side. */
const ring = (n, a, bearing) => Array.from({ length: n }, (_, i) => spot(a / cos(PI / n), bearing + 180 / n - (i * 360) / n));
/** A plan's side that faces a compass direction. */
const facing = (plan, bearing) => sides(plan).reduce((best, f) => (f.out[0] * sin(bearing * RAD) + f.out[1] * cos(bearing * RAD) > best.out[0] * sin(bearing * RAD) + best.out[1] * cos(bearing * RAD) ? f : best));
/** Fills an opening with something flat, also a round-headed one. */
const flat = (k, m) => (h, e) => {
  const { f } = h, r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, rise = h.rise ?? r, top = h.arch ? h.y1 - rise : h.y1;
  if (top > h.y0 + 0.01) k.pane(m, f, h.u0, h.u1, h.y0, top, e);
  if (h.arch) for (let i = 0; i < 10; i++) { const [a, b] = bow(r, rise, i / 10), [x, y] = bow(r, rise, (i + 1) / 10); k.s.tri(m, f.at(c, top, e), f.at(c + x, top + y, e), f.at(c + a, top + b, e)); }
};
/** A straight bar whose faces look outward. */
const beam = (k, m, a, b, w, h = w) => k.s.bar(m, a, b, -w, h);
/** A block that can be seen from behind too. */
const solid = (k, m, f, u0, u1, y0, y1, d0, d1) => { k.block(m, f, u0, u1, y0, y1, d0, d1); k.pane(m, { at: (u, y, d) => f.at(-u, y, d) }, -u1, -u0, y0, y1, d0); };
/** A raised band along a round arch. */
function band(k, m, f, u, y, r, wide, d0, d1, n = 12) {
  const at = (i, e, d) => f.at(u - (r + e) * cos((i / n) * PI), y + (r + e) * sin((i / n) * PI), d);
  for (let i = 0; i < n; i++) { k.s.quad(m, at(i, 0, d1), at(i + 1, 0, d1), at(i + 1, wide, d1), at(i, wide, d1)); k.s.quad(m, at(i, wide, d1), at(i + 1, wide, d1), at(i + 1, wide, d0), at(i, wide, d0)); k.s.quad(m, at(i + 1, 0, d1), at(i, 0, d1), at(i, 0, d0), at(i + 1, 0, d0)); }
}
/** A window with a frame and bars, in a wall's hole: `across` and `up` are how many panes it has. */
const sash = (k, frame, across, up, wide = 0.07) => (h, e) => {
  flat(k, PANE)(h, e);
  const { f, u0, u1, y0 } = h, top = h.arch ? h.y1 - (h.u1 - h.u0) / 2 : h.y1;
  for (let i = 0; i <= across; i++) { const u = mix(u0 + wide / 2, u1 - wide / 2, i / across); k.block(frame, f, u - wide / 2, u + wide / 2, y0, top, e, e + 0.06); }
  for (let i = 0; i <= up; i++) { const y = mix(y0 + wide / 2, top - wide / 2, i / up); k.block(frame, f, u0, u1, y - wide / 2, y + wide / 2, e, e + 0.05); }
};
/** An eight-sided window: a dark pane in a frame on a wall. */
function octagon(k, f, u, y, r, frame) {
  const plan = (q) => Array.from({ length: 8 }, (_, i) => [u + q * cos(((i + 0.5) * PI) / 4), y + q * sin(((i + 0.5) * PI) / 4)]);
  k.slab(frame, f, plan(r * 1.16), 0, 0.05); k.slab(DARK, f, plan(r), 0.05, 0.08);
}
/** A tiled roof over any plan, with slopes that curve and corners that lift. `outer` is the line of the eaves, and `inner` where the slope ends. */
function eaves(k, outer, inner, y0, y1, { tile = TILE, ridge = "tile #2f6b4a", under = "paint #a8693c", up = 0.45, sag = 1.3, thick = 0.22, steps = 4, across = 6, wall = null, hip = 0.22 } = {}) {
  const { s } = k, n = outer.length;
  const line = (t, drop = 0) => outer.flatMap((p, i) => { const q = outer[(i + 1) % n], a = inner[i], b = inner[(i + 1) % n]; return Array.from({ length: across }, (_, j) => { const e = j / across, far = Math.abs(e - 0.5) * 2; return [mix(mix(p[0], q[0], e), mix(a[0], b[0], e), t), mix(y0, y1, t ** sag) + up * far ** 3 * (1 - t) ** 2 - drop, -mix(mix(p[1], q[1], e), mix(a[1], b[1], e), t)]; }); });
  const rows = Array.from({ length: steps + 1 }, (_, i) => line(i / steps));
  s.skin(tile, rows, { cap: false });
  const edge = line(0, thick); s.skin(under, [edge, rows[0]], { cap: false });
  const held = wall ?? inner, foot = held.flatMap((p, i) => { const q = held[(i + 1) % n]; return Array.from({ length: across }, (_, j) => [mix(p[0], q[0], j / across), y0 - thick - 0.18, -mix(p[1], q[1], j / across)]); });
  s.skin(under, [foot, edge], { cap: false });
  if (hip) for (let i = 0; i < n; i++) for (let j = 0; j < steps; j++) { const a = rows[j][i * across], b = rows[j + 1][i * across]; beam(k, ridge, [a[0], a[1] + hip * 0.3, a[2]], [b[0], b[1] + hip * 0.3, b[2]], hip); }
  // The end of each corner turns up in a small horn.
  if (hip) for (let i = 0; i < n; i++) { const a = rows[0][i * across], b = rows[1][i * across], l = hypot(a[0] - b[0], a[2] - b[2]) || 1; beam(k, ridge, a, [a[0] + ((a[0] - b[0]) / l) * 0.35, a[1] + 0.45, a[2] + ((a[2] - b[2]) / l) * 0.35], hip * 0.8); }
}
/** A stone railing along a plan's edge, with posts. `skip` leaves out sides. */
function railing(k, m, plan, y, { tall = 0.9, post = 0.2, gap = 1.6, skip = () => false } = {}) {
  sides(plan).forEach((f, i) => {
    if (skip(f, i)) return;
    const w = f.long / 2, n = max(1, Math.round(f.long / gap));
    solid(k, m, f, -w, w, y, y + tall * 0.62, -0.14, -0.05); solid(k, m, f, -w, w, y + tall * 0.78, y + tall * 0.92, -0.17, -0.02);
    for (let j = 0; j < n; j++) { const u = mix(-w, w, j / n); solid(k, m, f, u - post / 2, u + post / 2, y, y + tall * 1.22, -0.2, 0); }
  });
}
const column = (k, m, [x, n], y0, y1, r, sides_ = 10) => k.turned(m, x, n, [[r * 1.25, y0], [r * 1.25, y0 + 0.18], [r, y0 + 0.24], [r, y1]], sides_);

/** One of the two pagodas: ten sides, seven floors, and five porches of two floors, over a deck in the water. `first` is the direction of one porch. */
/** People walk on a model's highest surface, so the terrace is a drawing of its own (`terrace`, with the ground floor's walls), and the floors and roofs over it are another, which is open. */
function pagoda(first, gaps, terrace, k = masonry()) {
  const { s } = k, YELLOW = "paint #d9a53a", TRIM = "paint #9c5a3c", N = 10, porches = [0, 1, 2, 3, 4].map((i) => first + i * 72);
  // The deck follows the porches: each stands out from the ring by a square.
  const wing = (a, out, half) => porches.slice().reverse().flatMap((b) => { const d = spot(1, b), t = spot(1, b + 90), at = (r, u) => [d[0] * r + t[0] * u, d[1] * r + t[1] * u]; return [at(a, half), at(out, half), at(out, -half), at(a, -half)]; });
  const deck = wing(6.1, 8.4, 2.9), balcony = wing(5.7, 7.75, 2.45);
  if (terrace) {
  k.lid(DECK, deck, 0); k.ledge(CONCRETE, deck, [[0, -0.4], [0, 0]]); k.lid(CONCRETE, deck, -0.4, true);
  for (const b of porches) for (const [r, u] of [[7.8, 2.2], [7.8, -2.2], [5.2, 1.8], [5.2, -1.8]]) { const d = spot(1, b), t = spot(1, b + 90); k.square("concrete #8fb0ae", d[0] * r + t[0] * u, d[1] * r + t[1] * u, [[0.3, -3.5], [0.3, -0.4]], -b); }
  // No railing where the walkway and the footbridge come in: near `gaps`, each a spot and how far around it.
  railing(k, DECK, deck, 0, { skip: (f) => gaps.some(([x, n, r]) => { const [a, , b] = f.at(0, 0, 0); return hypot(a - x, -b - n) < r; }) });
  k.lid(CONCRETE, ring(N, 4.75, first), 4.2);
  for (const b of porches) for (const u of [-1.95, 1.95]) column(k, RED, sideOf(b, u, 7.3), 0, 3.95, 0.24);
  }
  const base = ring(N, 4.75, first);
  sides(base).forEach((f) => {
    const porch = porches.some((b) => f.out[0] * sin(b * RAD) + f.out[1] * cos(b * RAD) > 0.99), w = f.long / 2;
    for (const [y0, y1] of terrace ? [[0, 4.3]] : [[4.3, 9.3]]) {
      k.wall(YELLOW, f, -w, w, y0, y1, 0, porch ? [{ f, u0: -0.85, u1: 0.85, y0: y0 + 0.02, y1: y0 + 2.75, arch: y0 > 1, deep: 0.35, side: TRIM, fill: flat(k, DARK) }] : []);
      if (!porch) { octagon(k, f, 0, y0 + 1.6, 0.72, TRIM); k.block("paint #5d9a93", f, -0.55, 0.55, y0 + 2.9, y0 + 3.4, 0, 0.06); }
    }
  });
  if (terrace) return k;
  // The second floor's balcony, white all around.
  k.lid("stone #b8b2a4", balcony, 4.3); k.ledge(WHITE, balcony, [[-0.1, 3.95], [0, 4.0], [0, 4.3]]); k.lid("paint #7d6a55", balcony, 3.95, true); railing(k, WHITE, balcony, 4.3);
  for (const b of porches) {
    const d = spot(1, b), t = spot(1, b + 90), at = (r, u) => [d[0] * r + t[0] * u, d[1] * r + t[1] * u];
    for (const u of [-1.95, 1.95]) { column(k, RED, at(7.3, u), 4.3, 7.6, 0.22); column(k, RED, at(5.35, u), 4.3, 7.6, 0.18); }
    const roof = (half, r0, r1) => [at(r0, half), at(r1, half), at(r1, -half), at(r0, -half)], front = facing(roof(1.95, 4.7, 7.3), b);
    solid(k, "paint #3f7f79", front, -1.95, 1.95, 6.6, 7.5, -0.12, 0.1); solid(k, "paint #b83a2c", front, -1.1, 1.1, 6.35, 6.62, 0, 0.14); solid(k, "paint #3f7f79", front, -1.95, 1.95, 3.45, 3.95, -0.12, 0.1);
    eaves(k, roof(3.05, 3.9, 8.6), roof(1.5, 4.3, 6.5), 7.7, 9.0, { wall: roof(1.9, 4.6, 7.3), up: 0.5, across: 6, steps: 3 });
    k.lid("paint #a8693c", roof(1.95, 4.4, 7.35), 7.3, true); k.lid(TILE, roof(1.5, 4.3, 6.5), 9.0); beam(k, "tile #2f6b4a", [at(6.5, -1.7)[0], 9.12, -at(6.5, -1.7)[1]], [at(6.5, 1.7)[0], 9.12, -at(6.5, 1.7)[1]], 0.3);
  }
  // A narrow skirt of tiles between the porches, then five floors, each smaller than the one below.
  eaves(k, ring(N, 5.9, first), ring(N, 4.75, first), 7.9, 9.1, { up: 0.2, steps: 3, across: 4, hip: 0 });
  const levels = [[9.3, 4.2, 5.75, 12.0], [12.9, 3.75, 5.3, 15.75], [16.6, 3.4, 4.85, 19.2], [19.95, 3.0, 4.4, 22.5], [23.1, 2.75, 4.15, 25.3]];
  levels.forEach(([y, a, out, eave], i) => {
    const plan = ring(N, a, first), rail = ring(N, a + 0.72, first), next = levels[i + 1], end = next ? next[0] : 26.7;
    k.lid("stone #b8b2a4", rail, y); k.ledge(WHITE, rail, [[-0.5, y - 0.3], [0, y - 0.14], [0, y]]); railing(k, WHITE, rail, y, { tall: 0.8, gap: 1.2, post: 0.15 });
    sides(plan).forEach((f, j) => {
      const w = f.long / 2, arch = porches.some((b) => f.out[0] * sin(b * RAD) + f.out[1] * cos(b * RAD) > 0.99), r = min(0.75, w * 0.6);
      k.wall(YELLOW, f, -w, w, y, eave - 0.2, 0, arch ? [{ f, u0: -r, u1: r, y0: y + 0.05, y1: y + 2.0, arch: true, deep: 0.3, side: TRIM, fill: flat(k, DARK) }] : []);
      if (arch) band(k, TRIM, f, 0, y + 2.0 - r, r, 0.14, 0, 0.06); else octagon(k, f, 0, y + 1.3, r * 0.92, TRIM);
      k.block("paint #a5382b", f, -w, w, eave - 0.75, eave - 0.6, 0, 0.05);
    });
    eaves(k, ring(N, out, first), ring(N, next ? next[1] + 0.3 : 0.55, first), eave, end - (next ? 0.28 : 0), { wall: plan, up: 0.5, steps: next ? 3 : 5, across: 4, sag: next ? 1.2 : 1.6 });
  });
  // The spire: a foot, eight rings and a point.
  k.turned("stone #cfc8b8", 0, 0, [[0.75, 26.5], [0.85, 26.75], [0.6, 27.0], [0.45, 27.05]], 10);
  k.turned("paint #a8552f", 0, 0, [...Array.from({ length: 8 }, (_, i) => { const y = 27.05 + i * 0.36, r = 0.62 - i * 0.055; return [[r * 0.6, y], [r, y + 0.1], [r, y + 0.22], [r * 0.6, y + 0.3]]; }).flat(), [0.14, 30.0], [0.2, 30.2], [0.04, 30.7]], 12);
  return k;
}

/** One of the Spring and Autumn Pavilions: eight sides, four roofs of green tile, over the water. */
function pavilion(first) {
  const k = masonry(), { s } = k, CREAM = "paint #e9dcae", TEAL = "paint #2f7f73", MOSS = "tile #4d6b34", RIDGE = "tile #3c5a30", N = 8;
  const deck = ring(N, 4.0, first), roofs = { ridge: RIDGE, tile: MOSS, under: "paint #6d8a86" };
  const doors = (f) => [0, 90, 180, 270].some((b) => f.out[0] * sin((first + b) * RAD) + f.out[1] * cos((first + b) * RAD) > 0.99);
  k.lid("stone #a59a8c", deck, 0); k.ledge(CONCRETE, deck, [[0, -0.4], [0, 0]]); k.lid(CONCRETE, deck, -0.4, true);
  for (let i = 0; i < 8; i++) { const [x, n] = spot(3.5, first + 22.5 + i * 45); k.square("concrete #b5b8b4", x, n, [[0.25, -3.5], [0.25, -0.4]], -first); }
  sides(deck).forEach((f) => { if (doors(f)) return; const w = f.long / 2; solid(k, "paint #dfe3e1", f, -w, w, 0, 0.8, -0.16, -0.04); solid(k, TEAL, f, -w, w, 0.8, 0.92, -0.2, 0); for (let j = 0; j < 4; j++) k.pane("paint #a84a48", f, -w + 0.3 + j * 0.78, -w + 0.78 + j * 0.78, 0.25, 0.6, -0.03); });
  for (const [x, n] of ring(N, 3.75, first)) { column(k, "stone #a87f78", [x, n], 0, 3.3, 0.17); k.turned(TEAL, x, n, [[0.1, 0], [0.1, 1.05], [0.02, 1.15]], 6); }
  const levels = [[0, 2.15, 4.55, 3.5, 4.15], [4.15, 2.12, 3.9, 6.95, 7.7], [7.7, 2.0, 3.5, 10.2, 11.0], [11.0, 1.6, 3.0, 11.75, 13.1]];
  levels.forEach(([y, a, out, eave, top], i) => {
    const plan = ring(N, a, first), next = levels[i + 1];
    sides(plan).forEach((f) => {
      const w = f.long / 2;
      k.pane(CREAM, f, -w, w, y, eave + 0.1, 0);
      if (i === 3) { k.block(TEAL, f, -0.4, 0.4, y + 0.25, y + 0.65, 0, 0.05); return; }
      if (doors(f)) { k.block("paint #b3282a", f, -0.62, 0.62, y, y + 2.15, 0, 0.06); k.pane(DARK, f, -0.38, 0.38, y, y + 1.9, 0.07); k.block(DARK, f, -0.5, 0.5, y + 2.4, y + 2.75, 0, 0.07); }
      else { octagon(k, f, 0, y + (i ? 1.45 : 1.25), 0.45, TEAL); k.block(TEAL, f, -0.5, 0.5, y + 2.4, y + 2.7, 0, 0.05); }
    });
    // Under the two middle roofs hang rows of carved brackets.
    if (i === 1 || i === 2) sides(ring(N, a + 0.55, first)).forEach((f, j) => { const w = f.long / 2; solid(k, "paint #37508a", f, -w, w, eave - 0.3, eave - 0.05, -0.2, 0); for (const u of [-w, -w / 3, w / 3]) solid(k, "paint #a8553a", f, u - 0.1, u + 0.1, eave - 0.7, eave - 0.1, -0.35, 0.1); });
    if (!next) { eaves(k, ring(N, out, first), ring(N, 0.35, first), eave, top, { ...roofs, wall: plan, up: 0.3, steps: 4, across: 4 }); return; }
    const rail = ring(N, i === 0 ? 3.35 : 2.75, first);
    eaves(k, ring(N, out, first), i === 2 ? ring(N, 1.6, first) : rail, eave, top, { ...roofs, wall: plan, up: 0.3, steps: 3, across: 4 });
    if (i === 2) return;
    k.lid("stone #b8b2a4", rail, top - 0.02);
    sides(rail).forEach((f) => { const w = f.long / 2;
      if (i === 0) { solid(k, "paint #dfe3e1", f, -w, w, top, top + 0.6, -0.12, -0.02); solid(k, "paint #356b54", f, -w, w, top + 0.6, top + 0.72, -0.16, 0.02); for (const u of [-0.8, 0, 0.8]) k.pane("paint #b3363a", f, u - 0.25, u + 0.25, top + 0.1, top + 0.5, 0); solid(k, "paint #356b54", f, -w - 0.08, -w + 0.08, top, top + 0.95, -0.16, 0.02); }
      else { solid(k, "paint #b52a2e", f, -w, w, top + 0.68, top + 0.75, -0.08, 0); for (let j = 0; j < 9; j++) { const u = mix(-w, w, j / 9); solid(k, "paint #b52a2e", f, u - 0.025, u + 0.025, top, top + 0.7, -0.06, -0.01); } }
    });
  });
  k.turned("stone #9fa39d", 0, 0, [[0.42, 13.0], [0.42, 13.15], ...Array.from({ length: 6 }, (_, i) => { const y = 13.15 + i * 0.22, r = 0.33 - i * 0.035; return [[r * 0.65, y], [r, y + 0.07], [r, y + 0.12], [r * 0.65, y + 0.2]]; }).flat(), [0.05, 14.5], [0.02, 15.0]], 10);
  return k;
}

/** The plain walkway that stands for one animal entrance. The animals themselves are sculptures, so this is only a round tunnel in one color. */
function tunnel(path, color, k = masonry()) {
  const arch = (r, h, i, n = 10) => [r * cos((i / n) * PI), h * sin((i / n) * PI)], rows = (r, h) => path.map(([e, n], i) => {
    const [a, b] = [path[max(0, i - 1)], path[min(path.length - 1, i + 1)]], l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return Array.from({ length: 11 }, (_, j) => { const [x, y] = arch(r, h, j); return [e + t[1] * x, y, -(n - t[0] * x)]; });
  });
  const out = rows(1.45, 3.0), inn = rows(1.15, 2.65), s = k.s;
  for (let i = 0; i + 1 < path.length; i++) for (let j = 0; j < 10; j++) { s.quad(color, out[i][j], out[i + 1][j], out[i + 1][j + 1], out[i][j + 1]); s.quad("paint #8a8378", inn[i][j], inn[i][j + 1], inn[i + 1][j + 1], inn[i + 1][j]); }
  // The floor it stands on, over the water.
  for (let i = 0; i + 1 < path.length; i++) { const [a, b, c, d] = [out[i][0], out[i + 1][0], out[i + 1][10], out[i][10]], low = (p) => [p[0], -0.35, p[2]]; s.quad(DECK, a, b, c, d); s.quad(CONCRETE, low(a), low(d), low(c), low(b)); s.quad(CONCRETE, low(a), low(b), b, a); s.quad(CONCRETE, low(c), low(d), d, c); }
  for (const [i, turn] of [[0, 1], [path.length - 1, 0]]) for (let j = 0; j < 10; j++) { const q = [out[i][j], out[i][j + 1], inn[i][j + 1], inn[i][j]]; s.quad(color, ...(turn ? q : q.reverse())); }
  return k;
}

/** The brick house on the hill, once the British consul's. The hill falls away behind it, so it stands 2.1 m above the ground of its middle and its walls go down 6 m. Its veranda has round arches on three sides. */
function consulate() {
  const k = masonry(), BRICK = "brick #9b5f49", LIGHT = "stone #b3a48f", F = 1.6, plan = [[5.4, 11.7], [-2.7, 15.7], [-12.4, -4.0], [4.0, -12.0], [8.3, -3.3], [0, 0.8]], g = grow(plan, -2.3), along = ([a, b], [c, d]) => { const l = hypot(c - a, d - b); return [a + ((c - a) / l) * 2.3, b + ((d - b) / l) * 2.3]; }, inner = [along(plan[0], plan[5]), g[1], g[2], along(plan[3], plan[4]), plan[4], plan[5]];
  k.ledge(BRICK, plan, [[0.06, -6.4], [0.06, F - 0.2]]); k.ledge(LIGHT, plan, [[0.06, F - 0.2], [0.14, F - 0.2], [0.14, F], [0, F]]); k.lid("stone #a08f7d", plan, F);
  k.ledge("brick #8c5240", plan, [[0, 6.35], [0.08, 6.35], [0.08, 6.5], [0.3, 6.75], [0.3, 6.95], [0.12, 6.95], [0.1, 7.75], [0.18, 7.75], [0.18, 7.88], [-0.25, 7.88], [-0.25, 7.15]]); k.lid("concrete #8d8379", grow(plan, -0.25), 7.15); k.lid("paint #d9d3c6", plan, 6.0, true);
  const sides_ = sides(plan), rows = [[[-2.7, 1.7], [0, 2.2], [2.7, 1.7]], [[-8.8, 1.9], [-5.9, 2.7], [-2.9, 1.9], [0, 1.9], [2.9, 1.9], [5.9, 2.7], [8.8, 1.9]], [[-7.25, 1.7], [-4.55, 2.2], [-1.85, 1.7], [1.85, 1.7], [4.55, 2.2], [7.25, 1.7]]];
  sides_.forEach((f, i) => {
    const w = f.long / 2, arches = rows[i] ?? [], top = 5.15;
    k.row("brick #8c5240", f, -w, w, 0.42, 0.2, 6.5, 6.75, 0, 0.26);
    if (!arches.length) { const n = max(2, Math.round(f.long / 3.2)); k.wall(BRICK, f, -w, w, F, 6.35, 0, Array.from({ length: n }, (_, j) => { const u = mix(-w, w, (j + 0.5) / n); return { f, u0: u - 0.55, u1: u + 0.55, y0: F + 0.9, y1: F + 3.1, arch: true, rise: 0.25, deep: 0.25, fill: sash(k, WHITE, 2, 4) }; })); return; }
    k.wall(BRICK, f, -w, w, F, 6.35, 0, arches.map(([u, a]) => ({ f, u0: u - a / 2, u1: u + a / 2, y0: F, y1: top + (a > 2.5 ? 0.35 : 0), arch: true, open: true, deep: 0.55 })));
    arches.forEach(([u, a], j) => {
      const r = a / 2, head = top + (a > 2.5 ? 0.35 : 0) - r;
      band(k, "brick #b2664a", f, u, head, r, 0.24, 0, 0.05);
      // The entrance has steps in place of a railing.
      if (!(i === 1 && j === 3)) { solid(k, BRICK, f, u - r, u + r, F, F + 0.9, -0.42, -0.14); k.block(LIGHT, f, u - r, u + r, F + 0.9, F + 1.03, -0.5, 0.05); for (let q = -Math.floor(r / 0.62); q <= r / 0.62; q++) { const c = u + q * 0.62; if (Math.abs(c - u) < r - 0.2) { k.block("paint #c9b9a4", f, c - 0.18, c + 0.18, F + 0.4, F + 0.52, -0.14, -0.1); k.block("paint #c9b9a4", f, c - 0.06, c + 0.06, F + 0.26, F + 0.66, -0.14, -0.1); } } }
      for (const e of [-1, 1]) k.block("brick #8c5240", f, u + e * (r + 0.17) - 0.17, u + e * (r + 0.17) + 0.17, head - 0.28, head, 0, 0.09);
    });
    for (const [u, r] of i === 1 ? [[-10.2, 0.42], [10.2, 0.42], [-7.4, 0.28], [7.4, 0.28]] : i === 0 ? [[-1.45, 0.28], [1.45, 0.28]] : [[-8.3, 0.3], [8.3, 0.3]]) k.hoop("brick #8c5240", f, [u, 5.85], [[r + 0.09, 0], [r + 0.09, 0.05], [r, 0.05], [r, 0]], 20);
  });
  // The rooms behind the veranda, with white shutters.
  sides(inner).forEach((f, i) => {
    const w = f.long / 2; if (i > 2) return;
    const list = (rows[i] ?? []).filter(([u]) => Math.abs(u) < w - 0.7);
    k.wall("brick #935f4e", f, -w, w, F, 6.0, 0, list.map(([u]) => ({ f, u0: u - 0.6, u1: u + 0.6, y0: F + 0.02, y1: F + 2.9, arch: true, deep: 0.15, fill: sash(k, WHITE, 2, 4) })));
    for (const [u] of list) for (const e of [-1, 1]) k.block("paint #e4e4da", f, u + e * 0.95 - 0.3, u + e * 0.95 + 0.3, F + 0.1, F + 2.3, 0, 0.07);
  });
  // The middle of the front has a higher piece of parapet, and the corners have pipes shaped like bamboo.
  const front = sides_[1]; solid(k, "brick #8c5240", front, -1.9, 1.9, 7.85, 8.4, -0.35, 0.1); solid(k, LIGHT, front, -2.0, 2.0, 8.4, 8.5, -0.4, 0.16);
  for (const [f, u] of [[sides_[0], -4.2], [sides_[0], 4.2], [sides_[2], -8.8], [sides_[2], 0]]) { const [x, , z] = f.at(u, 0, 0.16); k.turned("paint #a9b39a", x, -z, Array.from({ length: 13 }, (_, i) => [[0.09, i * 0.52 - 0.3], [0.09, i * 0.52 + 0.14], [0.115, i * 0.52 + 0.18]]).flat(), 8); }
  for (let i = 0; i < 9; i++) k.block("stone #a69a8a", front, -1.52, 1.52, -0.6, F - i * (F / 9), 0.1 + i * 0.3, 0.1 + (i + 1) * 0.3);
  for (const e of [-1.66, 1.66]) k.slab(WHITE, { at: (u, y, d) => front.at(e - d, y, u) }, [[0.1, -0.6], [3.0, -0.6], [3.0, 0.35], [2.7, 0.35], [0.1, F + 0.35]].map((p) => p), -0.14, 0.14);
  return k;
}

/** The lighthouse with its hall in front and the small house of two floors behind. The hall faces south here, and the model is turned later. */
function lighthouse(turn, W = 12, D = 13.5) {
  const k = masonry(), { s } = k, WALL = "paint #eceeec", BLACK = "paint #22252a", hall = box(-W / 2, W / 2, -D, 0), y1 = 5.0, T = [0, 1.9], oct = (a) => ring(8, a, 0).map(([e, n]) => [e + T[0], n + T[1]]);
  const base = (plan, y = 0.75) => k.ledge(BLACK, plan, [[0.08, -2.8], [0.08, y], [0, y]]);
  base(hall);
  sides(hall).forEach((f, i) => {
    const w = f.long / 2, at = i === 0 ? [-4.8, -3.2, 3.2, 4.8] : i === 2 ? [-4.8, -3.3, 3.3, 4.8] : i === 1 ? [-3.5, 0, 3.5] : [];
    k.wall(WALL, f, -w, w, 0.75, y1 - 0.7, 0, [...at.map((u) => ({ f, u0: u - 0.5, u1: u + 0.5, y0: 1.5, y1: 3.9, deep: 0.18, fill: sash(k, "paint #5b6f86", 2, 4, 0.06) })), ...(i === 0 ? [{ f, u0: -0.8, u1: 0.8, y0: 0.75, y1: 4.2, arch: true, deep: 0.3, fill: (h, e) => { flat(k, "paint #3a4045")(h, e); k.block(WHITE, f, -0.8, 0.8, 3.2, 3.4, e, e + 0.1); } }] : [])]);
    for (const u of at) k.block(WALL, f, u - 0.62, u + 0.62, 1.36, 1.5, 0, 0.12);
  });
  k.ledge(WALL, hall, [[0, y1 - 0.7], [0.1, y1 - 0.7], [0.1, y1 - 0.5], [0.34, y1 - 0.42], [0.34, y1 - 0.15], [0.05, y1 - 0.15], [0.05, y1], [-0.2, y1], [-0.2, y1 - 0.25]]); k.lid("concrete #b9bab4", grow(hall, -0.2), y1 - 0.25);
  const front = sides(hall)[0];
  for (const e of [-1, 1]) solid(k, WALL, front, e * 1.55 - 0.3, e * 1.55 + 0.3, 0.75, y1 - 0.5, 0, 0.32);
  k.slab(WALL, front, [[-2.15, y1 - 0.5], [2.15, y1 - 0.5], [2.15, y1 - 0.15], [0, y1 + 0.85], [-2.15, y1 - 0.15]], -0.5, 0.36); k.slab("paint #dfe2e0", front, [[-1.6, y1 - 0.2], [1.6, y1 - 0.2], [0, y1 + 0.5]], 0.36, 0.4);
  for (let i = 0; i < 5; i++) k.block("stone #a9a79e", front, -1.52, 1.52, -1.0, 0.75 - i * 0.15, 0.3 + i * 0.3, 0.3 + (i + 1) * 0.3);
  for (const e of [-1.66, 1.66]) k.slab(WALL, { at: (u, y, d) => front.at(e - d, y, u) }, [[0.3, -1.0], [2.0, -1.0], [2.0, 0.25], [0.3, 1.1]], -0.14, 0.14);
  // The tower: eight sides, a gallery on brackets, and the lantern.
  const shaft = oct(2.1); k.ledge(BLACK, shaft, [[0.12, -2.8], [0.1, 0.9], [0, 0.9]]); k.ledge(WALL, shaft, [[0, 0.9], [-0.18, 8.7]]);
  sides(shaft).forEach((f, i) => { if (i % 2) k.block("paint #59636b", f, -0.22, 0.22, 3.4, 4.2, -0.12, 0.0); for (const u of [-0.55, 0.05, 0.65]) k.block(WALL, f, u - 0.1, u + 0.1, 8.55, 9.4, -0.3, 0.55); });
  k.ledge(WALL, shaft, [[-0.18, 8.7], [-0.1, 8.75], [-0.1, 9.3], [0.75, 9.4], [0.95, 9.45], [0.95, 9.65]]); k.lid("concrete #c5c7c2", grow(shaft, 0.95), 9.65);
  for (const y of [10.15, 10.65]) s.skin(BLACK, [[2.72, y], [2.78, y], [2.78, y + 0.07], [2.72, y + 0.07], [2.72, y]].map(([r, h]) => round(r, h, 24, T[0], -T[1])), { cap: false });
  for (let i = 0; i < 24; i++) { const [x, n] = spot(2.75, i * 15); k.square(BLACK, x + T[0], n + T[1], [[0.03, 9.65], [0.03, 10.7]]); }
  k.turned(WALL, ...T, [[1.75, 9.65], [1.75, 10.9], [1.85, 10.95], [1.85, 11.05], [1.5, 11.05]], 16);
  k.turned("glass #cfd9d8", ...T, [[1.45, 11.05], [1.45, 12.9]], 16);
  for (let i = 0; i < 16; i++) { const a = spot(1.48, i * 22.5), b = spot(1.48, (i + 1) * 22.5); beam(k, WALL, [a[0] + T[0], i % 2 ? 11.05 : 12.9, -a[1] - T[1]], [b[0] + T[0], i % 2 ? 12.9 : 11.05, -b[1] - T[1]], 0.07); }
  k.turned(WALL, ...T, [[1.45, 12.85], [1.6, 12.9], [1.6, 13.1]], 16);
  k.turned(BLACK, ...T, [[1.6, 13.1], [1.72, 13.12], [1.68, 13.3], [1.45, 13.85], [1.05, 14.3], [0.5, 14.6], [0.3, 14.65], [0.34, 14.95], [0.15, 15.2], [0.04, 15.25], [0.04, 16.2]], 16);
  for (const [a, b] of [[[-0.55, 0], [0.55, 0]], [[0, -0.55], [0, 0.55]]]) beam(k, BLACK, [T[0] + a[0], 15.65, -T[1] - a[1]], [T[0] + b[0], 15.65, -T[1] - b[1]], 0.05);
  // Behind it a low passage leads to the small house.
  const pass = box(-0.8, 0.8, 3.6, 5.6); base(pass); k.ledge(WALL, pass, [[0, 0.75], [0, 4.2], [0.15, 4.2], [0.15, 4.4]]); k.lid("concrete #b9bab4", grow(pass, 0.15), 4.4);
  const house = box(-2.4, 2.2, 5.4, 9.6); base(house, 0.9);
  sides(house).forEach((f, i) => { const w = f.long / 2; k.wall(WALL, f, -w, w, 0.9, 7.1, 0, i === 0 ? [] : [2.0, 5.0].flatMap((y) => [-1.1, 1.1].map((u) => ({ f, u0: u - 0.4, u1: u + 0.4, y0: y, y1: y + 1.25, deep: 0.12, fill: sash(k, "paint #5b6f86", 2, 2, 0.06) })))); });
  k.ledge(WALL, house, [[0, 7.0], [0.4, 7.1], [0.4, 7.35], [-0.1, 7.45]]); k.lid("concrete #c5c7c2", grow(house, -0.1), 7.45);
  if (turn) k.turn(turn);
  return k;
}

/** The old railway station: white walls, a wide porch and dark tiled roofs. It faces south here. */
function station() {
  const k = masonry(), WALL = "paint #efebdd", OCHRE = "paint #d3bd84", DUSK = "tile #3a3f3d", SAND = "paint #d8cbb0", dusk = { tile: DUSK, ridge: DUSK, under: "paint #cbbf9f" };
  const wings = box(-12.4, 12.4, -7, 14.6), mid = box(-8.6, 8.6, -5.2, 12.5), high = box(-5.4, 5.4, -3.4, 11);
  k.ledge(OCHRE, wings, [[0.06, -0.8], [0.06, 1.25], [0, 1.25]]);
  sides(wings).forEach((f, i) => { const w = f.long / 2, at = i === 0 ? [-11.2, -10, 10, 11.2] : [-8, -6.8, -2.4, -1.2, 2.4, 3.6, 7, 8.2]; k.wall(WALL, f, -w, w, 1.25, 5.1, 0, at.map((u) => ({ f, u0: u - 0.42, u1: u + 0.42, y0: 1.35, y1: 3.75, deep: 0.16, fill: sash(k, "paint #5e625c", 1, 6, 0.06) }))); });
  k.ledge(SAND, wings, [[0, 5.05], [0.18, 5.1], [0.18, 5.4], [-0.25, 5.4], [-0.25, 5.2]]); k.lid("concrete #a5a298", grow(wings, -0.25), 5.2);
  // The middle part, one floor higher, with a narrow roof of tiles around its top.
  sides(mid).forEach((f, i) => { const w = f.long / 2; k.wall(i === 0 ? SAND : WALL, f, -w, w, 5.2, 8.3, 0, (i === 0 ? [-6.5, -4.2, -1.5, 1.5, 4.2, 6.5] : [-6, -3, 0, 3, 6]).map((u) => ({ f, u0: u - 0.5, u1: u + 0.5, y0: 6.6, y1: 7.7, deep: 0.15, fill: sash(k, WHITE, 2, 2, 0.06) }))); });
  eaves(k, grow(mid, 0.55), grow(high, 0), 8.3, 9.0, { ...dusk, up: 0.05, steps: 2, across: 2, hip: 0.16, wall: mid });
  sides(high).forEach((f) => { const w = f.long / 2; k.pane(SAND, f, -w, w, 8.8, 10.3, 0); k.hoop("paint #efe6cf", f, [0, 9.55], [[0.5, 0], [0.5, 0.1], [0.34, 0.1], [0.34, 0]], 20); });
  eaves(k, grow(high, 1.15), box(-3.6, 3.6, 3.6, 4.0), 10.35, 12.6, { ...dusk, up: 0.35, steps: 5, across: 6, hip: 0.3, wall: high }); beam(k, DUSK, [-3.8, 12.72, -3.8], [3.8, 12.72, -3.8], 0.34, 0.45);
  // The curved gable in the middle of the front.
  const gable = { at: (u, y, d) => [u, y, 5.5 + d] }, curve = (t) => [4.4 * t, 11.35 - 2.15 * Math.abs(t) ** 0.72];
  const face = [[-3.6, 8.4], [3.6, 8.4], ...Array.from({ length: 11 }, (_, i) => { const [u, y] = curve(mix(0.82, -0.82, i / 10)); return [u, y - 0.25]; })];
  k.slab(SAND, gable, face, -3, 0);
  for (let i = 0; i < 14; i++) { const [a, b] = curve(-1 + i / 7), [c, d] = curve(-1 + (i + 1) / 7); k.slab(DUSK, gable, [[a, b - 0.28], [c, d - 0.28], [c, d], [a, b]], -4.2, 0.85); }
  k.hoop("paint #efe6cf", gable, [0, 9.75], [[0.62, 0], [0.62, 0.14], [0.4, 0.14], [0.4, 0]], 24); k.slab(DARK, gable, round(0.4, 0, 16).map(([u, , z]) => [u, 9.75 - z]), 0, 0.02);
  for (const u of [-3, 3]) k.block(SAND, gable, u - 0.2, u + 0.2, 8.9, 9.6, 0, 0.7);
  beam(k, DUSK, [0, 11.5, 6.4], [0, 11.5, 1.5], 0.35, 0.5); k.block(DUSK, gable, -0.18, 0.18, 11.3, 12.2, 0.6, 0.85);
  // The porch: four thick pillars and a wide flat roof edged with tiles.
  const porch = box(-9.4, 9.4, -15, -7);
  k.lid("stone #a8a498", box(-10.2, 10.2, -15.6, -7), 0.3); k.ledge("stone #98948a", box(-10.2, 10.2, -15.6, -7), [[0.5, -0.8], [0.5, 0.0], [0.25, 0.0], [0.25, 0.15], [0, 0.15], [0, 0.3]]);
  for (const u of [-7.6, -2.6, 2.6, 7.6]) { k.square(OCHRE, u, -13.6, [[0.55, 0.3], [0.55, 0.9], [0.48, 0.95], [0.45, 3.4], [0.6, 3.5], [0.6, 3.85], [0.8, 4.2]]); if (Math.abs(u) > 5) k.square(OCHRE, u, -7.5, [[0.5, 0.3], [0.45, 4.2]]); }
  k.lid("paint #d9cba4", grow(porch, 1.1), 4.2, true); k.ledge(OCHRE, porch, [[1.1, 4.2], [1.15, 4.6]]);
  eaves(k, grow(porch, 1.1), grow(porch, -0.9), 4.6, 5.35, { ...dusk, up: 0, steps: 2, across: 1, hip: 0.14, wall: porch }); k.ledge(WALL, grow(porch, -0.9), [[0, 5.3], [0, 6.5]]); k.ledge(SAND, grow(porch, -0.9), [[0, 6.45], [0.16, 6.5], [0.16, 6.75], [-0.2, 6.75]]); k.lid("concrete #a5a298", grow(porch, -1.1), 6.7);
  const back = { at: (u, y, d) => [u, y, 7 + d] };
  k.pane("paint #7a6a4d", back, -8.4, 8.4, 0.3, 4.2, 0.02); for (const u of [-5.2, 0, 5.2]) { k.block("paint #35383a", back, u - 1.5, u + 1.5, 0.3, 3.1, 0.02, 0.06); k.pane(PANE, back, u - 1.35, u + 1.35, 0.4, 3.0, 0.08); k.block("paint #35383a", back, u - 0.05, u + 0.05, 0.4, 3.0, 0.08, 0.12); }
  k.turn(-1.6);
  return k;
}

/** The museum in the old city hall: a long front in green tile with a tower in the middle. It faces south here, and is turned to the river road later. */
function museum() {
  const k = masonry(), TILED = "tile #9dbfa4", SANDY = "stone #cfb98f", JADE = "tile #3c7058", jade = { tile: JADE, ridge: "tile #2f5b48", under: "paint #8c7b57" }, EAVE = 10.4;
  const wing = [[-30.9, -22.1], [32.2, -22.3], [32.2, -8.4], [40.4, -8.4], [40.4, 18.2], [27.1, 18.2], [27.1, 9.2], [-22.6, 9.2], [-22.6, 17.4], [-36.6, 17.4], [-36.6, -5.6], [-30.9, -5.6]];
  k.ledge(SANDY, wing, [[0.12, -0.8], [0.12, 0.9], [0, 0.95]]);
  const pair = (f, u, y, wide = 1.55, tall = 2.6) => ({ f, u0: u - wide, u1: u + wide, y0: y, y1: y + tall, deep: 0.25, side: SANDY, fill: sash(k, WHITE, 4, 3, 0.08) });
  sides(wing).forEach((f, i) => {
    const w = f.long / 2, n = floor(f.long / 4.6), at = Array.from({ length: n }, (_, j) => (j - (n - 1) / 2) * (f.long / (n + 0.25))).filter((u) => i !== 0 || (Math.abs(u) > 9 && Math.abs(u) < 27.5));
    k.wall(i === 0 ? SANDY : TILED, f, -w, w, 0.95, EAVE - 1, 0, at.flatMap((u) => [pair(f, u, 1.7), pair(f, u, 6.0)]));
    k.block(SANDY, f, -w, w, 4.9, 5.4, 0, 0.12);
    if (i === 0) for (const u of at) for (const e of [-2.05, 2.05]) k.block(TILED, f, u + e - 0.2, u + e + 0.2, 0.95, EAVE - 1, 0, 0.14);
  });
  k.ledge(SANDY, wing, [[0, EAVE - 1], [0.15, EAVE - 1], [0.15, EAVE - 0.5], [0.9, EAVE - 0.35]]); k.ledge(JADE, wing, [[0.9, EAVE - 0.35], [1.0, EAVE - 0.15], [0.05, EAVE + 0.45], [0.05, EAVE + 1.0]]); k.ledge(JADE, wing, [[0.05, EAVE + 1.0], [0.4, EAVE + 1.05], [0.4, EAVE + 1.2], [-0.5, EAVE + 1.6], [-0.5, EAVE + 1.2]]); k.lid("concrete #a19c8e", grow(wing, -0.5), EAVE + 1.2);
  // Small square rooms with pointed roofs at both ends of the front.
  for (const u of [-28.6, 29.9]) { const room = box(u - 2.4, u + 2.4, -22.7, -17.9); sides(room).forEach((f) => { k.wall(TILED, f, -2.4, 2.4, 0, 11.6, 0, [pair(f, 0, 1.7, 0.7), pair(f, 0, 6.0, 0.7)]); k.pane(SANDY, f, -2.4, 2.4, 10.9, 11.6, 0.03); }); eaves(k, grow(room, 1.0), grow(room, -2.2), 11.75, 13.4, { ...jade, up: 0.25, wall: room, across: 4 }); k.turned(JADE, u, -20.3, [[0.3, 13.3], [0.35, 13.6], [0.12, 13.9], [0.03, 14.4]], 8); }
  // The tower in steps: shoulders, the middle, and a room of windows under a wide roof.
  const shoulder = box(-8.2, 9.8, -23.1, -10), body = box(-4.8, 6.4, -24, -11.5), room = box(-3.6, 5.2, -23.2, -14.4), mid = 0.8;
  const step = (plan, y, holes) => { sides(plan).forEach((f, i) => { const w = f.long / 2; k.wall(TILED, f, -w, w, 0, y - 0.9, 0, holes(f, i)); }); k.ledge(SANDY, plan, [[0, y - 0.9], [0.06, y - 0.9], [0.06, y - 0.2], [0.3, y - 0.1], [0.3, y + 0.1], [-0.3, y + 0.1]]); k.lid("concrete #a19c8e", grow(plan, -0.3), y + 0.1); };
  step(shoulder, 15.4, (f, i) => i === 0 ? [-7.3, 7.3].flatMap((u) => [pair(f, u, 1.7, 0.45), pair(f, u, 6.4, 0.45), { f, u0: u - 0.45, u1: u + 0.45, y0: 11.3, y1: 13, arch: true, deep: 0.2, side: SANDY, fill: sash(k, WHITE, 2, 3, 0.07) }]) : [-3, 3].map((u) => pair(f, u, 12, 0.7, 2)));
  step(body, 16.9, (f, i) => i === 0 ? [-2.4, 0, 2.4].flatMap((u) => [{ f, u0: u - 0.6, u1: u + 0.6, y0: 11.4, y1: 14.6, arch: true, deep: 0.25, side: SANDY, fill: sash(k, WHITE, 2, 5, 0.07) }, pair(f, u, 7.6, 0.6, 1.9)]) : []);
  const tall = sides(body)[0]; for (const u of [-1.9, 1.9]) { k.block(SANDY, tall, u - 1.5, u + 1.5, 0, 4, 0, 0.12); k.pane(DARK, tall, u - 1.2, u + 1.2, 0.1, 3.7, 0.14); } for (const u of [-2.4, 0, 2.4]) k.block(SANDY, tall, u - 0.75, u + 0.75, 9.8, 11.3, 0, 0.08);
  sides(room).forEach((f) => { const w = f.long / 2; k.wall(SANDY, f, -w, w, 16.9, 19.6, 0, [-2.6, 0, 2.6].map((u) => ({ f, u0: u - 1.0, u1: u + 1.0, y0: 17.5, y1: 19.1, deep: 0.2, fill: sash(k, WHITE, 3, 2, 0.08) }))); });
  eaves(k, grow(room, 1.9), box(0.5, 1.1, -19.1, -18.5), 19.7, 22.0, { ...jade, up: 0.35, wall: room, across: 6, steps: 5 }); k.turned(JADE, mid, -18.8, [[0.4, 21.9], [0.5, 22.3], [0.2, 22.7], [0.04, 23.5]], 8);
  // The porch for cars, in pale stone with rounded corners.
  const [x0, x1, n0, n1] = [-5.9, 7.7, -30.3, -23.9], R = 1.6, corner = (x, n, a) => Array.from({ length: 5 }, (_, i) => [x + R * cos((a + i * 22.5) * RAD), n + R * sin((a + i * 22.5) * RAD)]), porch = [...corner(x0 + R, n0 + R, 180), ...corner(x1 - R, n0 + R, 270), [x1, n1], [x0, n1]];
  sides(porch).forEach((f) => { const w = f.long / 2, wide = f.long > 8 ? 3.1 : 1.6; if (Math.abs(f.mid[1] - n1) < 0.1) return; k.wall(SANDY, f, -w, w, -0.8, 6.0, 0, f.long > 3 ? [{ f, u0: -wide, u1: wide, y0: -0.79, y1: 4.3, arch: true, rise: 0.9, deep: 0.7, open: true }] : []); });
  k.lid("stone #bfb08e", porch, 5.6, true); k.ledge(SANDY, porch, [[0, 6.0], [0.2, 6.05], [0.2, 6.35], [-0.2, 6.35], [-0.2, 6.2]]); k.lid("concrete #a19c8e", grow(porch, -0.2), 6.2); k.block("paint #2f4238", sides(porch).find((f) => f.long > 8), -3.2, 3.2, 4.8, 5.7, 0, 0.06);
  // Its paving lies 0.3 m over the ground, or bare ground shows through. The edges slope down like a ramp.
  k.lid("stone #aaa79c", grow(porch, 0.3), 0.32); k.ledge("stone #aaa79c", grow(porch, 0.3), [[1.3, -0.3], [0, 0.32]]);
  k.turn(22.6);
  return k;
}

/** 85 Sky Tower: two legs over a pale base, joined high above a gap, and one shaft on top. Its long side faces south here, and is turned later. */
function skyTower() {
  const k = masonry(), { s } = k, DEEP = "glass #274450", TEAL = "glass #5fa5a3", FRAME = "stone #b79a90", PALE = "stone #c8b0a3", ROW = "glass #6d7f86", ROOF = "concrete #7f837f";
  // Rows of windows: thin bands on a wall, broken by posts.
  const rowsOn = (f, u0, u1, y0, y1, d, { m = TEAL, step = 4.2, tall = 1.9, parts = 6 } = {}) => { for (let y = y0 + 1.2; y + tall <= y1; y += step) for (let i = 0; i < parts; i++) { const w = (u1 - u0) / parts; k.pane(m, f, u0 + i * w + 0.35, u0 + (i + 1) * w - 0.35, y, y + tall, d); } };
  // A framed bay that stands out from a wall and rests on short brackets.
  const bay = (f, u, half, y0, y1, d = 1.6) => { k.block(DEEP, f, u - half, u + half, y0, y1, 0, d); for (const e of [-1, 1]) k.block(FRAME, f, u + e * half - 0.45, u + e * half + 0.45, y0, y1, 0, d + 0.3); k.block(FRAME, f, u - half, u + half, y1 - 0.9, y1 + 0.3, 0, d + 0.3); k.block(FRAME, f, u - half, u + half, y0, y0 + 0.9, 0, d + 0.3); for (let i = 0; i < 6; i++) { const c = mix(u - half + 1.4, u + half - 1.4, i / 5); k.block(FRAME, f, c - 0.5, c + 0.5, y0 - 3, y0, 0, d); } rowsOn(f, u - half + 0.8, u + half - 0.8, y0 + 1, y1 - 1, d + 0.05, { parts: 5 }); };
  // A wall with a pale edge whose corners sweep up. `ends` says which ends rise.
  const crown = (f, y, rise, run, ends) => { const w = f.long / 2, n = 8; for (const e of ends) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, h = (t) => y + rise * (t < 0.2 ? 1 : ((1 - t) / 0.8) ** 1.6), u = (t) => e * (w - run * t), q = [[u(a), y], [u(b), y], [u(b), h(b)], [u(a), h(a)]]; k.slab(DEEP, f, e < 0 ? q : q.reverse(), -1.2, 0); k.slab(FRAME, f, [[u(a), h(a) - 0.5], [u(b), h(b) - 0.5], [u(b), h(b) + 0.2], [u(a), h(a) + 0.2]], -1.4, 0.35); } };
  // The base, in pale stone with long dark rows of windows.
  const base = box(-71.3, 71.3, -33.8, 33.8), P = 37;
  k.ledge(PALE, base, [[0, -1], [0, 30], [-1.5, 30], [-1.5, P]]); k.lid(ROOF, grow(base, -1.5), P);
  for (const f of sides(base)) { const w = f.long / 2; for (let y = 8; y < 29; y += 5) for (let i = 0; i < 6; i++) { const a = mix(-w + 3, w - 3, i / 6); k.pane(ROW, f, a + 0.8, a + (2 * w - 6) / 6 - 0.8, y, y + 1.6, 0.04); } k.pane("glass #39474c", f, -w + 4, w - 4, 0, 5.5, 0.05); k.block(FRAME, f, -w, w, 5.6, 6.6, 0, 1.2); }
  // The legs step in a little at 150 m.
  for (const e of [-1, 1]) {
    const at = (a, b, d) => (e < 0 ? box(-b, -a, -d, d) : box(a, b, -d, d)), low = at(24.5, 65, 29.5), up = at(24.5, 62, 27.5), out = e < 0 ? 3 : 1;
    k.ledge(DEEP, low, [[0, P], [0, 150]]); k.lid(ROOF, low, 150); k.ledge(DEEP, up, [[0, 150], [0, 190]]); k.lid(ROOF, up, 190);
    sides(low).forEach((f, i) => { if (i === (out + 2) % 4) { rowsOn(f, -26, -10, P, 120, 0.05, { parts: 3 }); rowsOn(f, 10, 26, P, 120, 0.05, { parts: 3 }); return; } bay(f, 0, i === out ? 17 : 13.5, 56, 146); rowsOn(f, -f.long / 2 + 1, f.long / 2 - 1, P, 52, 0.05, { parts: 8 }); });
    sides(up).forEach((f, i) => {
      const w = f.long / 2; if (i === (out + 2) % 4) return;
      rowsOn(f, -w + 5, w - 5, 160, 188, 0.05, { parts: 5 }); for (let j = 0; j < 9; j++) { const u = mix(-w + 6, w - 6, j / 8); k.block("paint #20292e", f, u - 0.7, u + 0.7, 151.5, 157.5, 0, 0.1); }
      k.block(FRAME, f, -w, w, 189.4, 190.3, 0, 0.3); crown(f, 190, 14, 14, i === out ? [-1, 1] : [(i === 0) === (e > 0) ? 1 : -1]);
    });
  }
  // The part between the legs stands back, with an opening right through it.
  for (const e of [-1, 1]) { const q = e < 0 ? box(-24.5, -10, -22, 22) : box(10, 24.5, -22, 22); k.ledge(DEEP, q, [[0, P], [0, 128]]); for (const i of [0, 2]) rowsOn(sides(q)[i], -5.5, 5.5, P + 12, 126, 0.05, { parts: 2 }); }
  const gate = box(-13, 13, -29, 29); k.ledge(PALE, gate, [[0, P], [0, 56]]); k.lid(ROOF, gate, 56);
  for (const i of [0, 2]) { const f = sides(gate)[i]; for (const u of [-6.5, 0, 6.5]) { k.block(DARK, f, u - 1.5, u + 1.5, 42, 53, 0, 0.1); } for (const u of [-9.5, 9.5]) { k.slab(PALE, f, [[u - 3.5, 56], [u + 3.5, 56], [u + (u > 0 ? 3.5 : -1), 61], [u + (u > 0 ? 1 : -3.5), 61]], -3, 0); } }
  const bridge = box(-24.5, 24.5, -27, 27); k.lid("paint #20292e", bridge, 128, true); k.ledge(DEEP, bridge, [[0, 128], [0, 190]]);
  for (const i of [0, 2]) { const f = sides(bridge)[i]; k.block(FRAME, f, -14, 14, 135.5, 137.5, 0, 0.6); k.block(FRAME, f, -14, 14, 143, 144.5, 0, 0.6); rowsOn(f, -14, 14, 137, 143, 0.05, { parts: 9 }); rowsOn(f, -22, 22, 146, 164, 0.05, { parts: 9 }); for (let j = 0; j < 7; j++) k.block(FRAME, f, -13 + j * 4.1, -11.6 + j * 4.1, 131, 135.5, 0, 0.5); }
  // The shaft: dark glass edges with a paler middle, and rows of small windows.
  const shaft = box(-25, 25, -24, 24), top = 338; k.ledge(DEEP, shaft, [[0, 188], [0, top]]); k.lid(ROOF, shaft, top);
  sides(shaft).forEach((f) => {
    const w = f.long / 2; k.block(FRAME, f, -14, 14, 168, 306, 0, 3.2);
    for (let y = 172; y < 300; y += 4.2) { if (Math.abs(y - 258) < 4) continue; for (let j = 0; j < 9; j++) { const u = -11.7 + j * 2.92; k.pane("glass #56707a", f, u - 0.95, u + 0.95, y, y + 1.8, 3.25); } }
    for (let j = 0; j < 9; j++) { const u = -11.7 + j * 2.92; for (const y of [255, 301]) k.block(DARK, f, u - 0.7, u + 0.7, y, y + 5, 3.2, 3.3); }
    for (const e of [-1, 1]) for (let y = 196; y < 330; y += 4.2) k.pane(y > 312 ? "glass #7fb0ac" : TEAL, f, e < 0 ? -w + 1 : 15, e < 0 ? -15 : w - 1, y, y + 1.6, 0.05);
    for (const y of [262, 308, 316, 324]) k.block(FRAME, f, -w, w, y, y + 1, 0, 0.35); rowsOn(f, -13, 13, 309, 336, 0.06, { m: "glass #7fb0ac", parts: 7 });
    k.block(FRAME, f, -w, w, top - 0.8, top + 0.4, 0, 0.35); crown(f, top, 9.5, 12, [-1, 1]);
  });
  // The green roof and the spire.
  const eight = (a) => ring(8, a, 0), green = "metal #5f9f92"; s.skin(green, [[17, top], [16, top + 3], [11, top + 5], [7, top + 9], [4.5, top + 10]].map(([a, y]) => lift(eight(a), y)));
  k.turned("metal #cfd4d3", 0, 0, [[3.6, top + 10], [3.6, top + 12], [2.4, top + 13], [2.4, top + 17], [3.0, top + 17.5], [1.6, top + 19], [1.4, top + 24], [0.8, top + 25], [0.6, top + 32], [0.25, top + 33], [0.12, 378]], 10);
  k.turn(108.7);
  return k;
}

/** The footbridges over Lotus Pond, along OpenStreetMap's lines: a deck on short pillars with a railing on both sides, open where two of them meet and at `ends`, which lists [east, north, radius] of what they lead to. */
function footbridges(lines, ends, { deck = DECK, rail = DECK, post = "stone #e6e3da", panel = null, half = 1.5 } = {}) {
  const k = masonry(), legs = lines.flatMap((l) => l.slice(1).map((b, i) => [l[i], b])), off = ([a, b], p) => { const d = [b[0] - a[0], b[1] - a[1]], t = max(0, min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); return hypot(a[0] + d[0] * t - p[0], a[1] + d[1] * t - p[1]); };
  const corners = [...new Map(lines.flat().map((p) => [p.join(), p])).values()];
  legs.forEach(([a, b], i) => {
    const [f, g] = sides([a, b]), w = f.long / 2, lift_ = (i % 4) * 0.004;
    k.s.quad(deck, f.at(-w, lift_, half), f.at(w, lift_, half), f.at(w, lift_, -half), f.at(-w, lift_, -half));
    k.s.quad(CONCRETE, f.at(-w, -0.4, half), f.at(-w, -0.4, -half), f.at(w, -0.4, -half), f.at(w, -0.4, half));
    for (const e of [f, g]) k.pane(CONCRETE, e, -w, w, -0.4, lift_, half);
    const n = max(1, Math.round(f.long / 2.2));
    for (let q = 0; q < n; q++) for (const e of [f, g]) {
      const u0 = mix(-w, w, q / n), u1 = mix(-w, w, (q + 1) / n), free = (u) => { const [x, , z] = e.at(u, 0, half - 0.1), p = [x, -z]; return legs.every((l, j) => j === i || off(l, p) > half - 0.2) && ends.every(([x0, n0, r]) => hypot(p[0] - x0, p[1] - n0) > r); };
      if (!free((u0 + u1) / 2) || !free(u0 + 0.15) || !free(u1 - 0.15)) continue;
      solid(k, rail, e, u0, u1, lift_, 0.62, half - 0.18, half - 0.04); solid(k, rail, e, u0, u1, 0.74, 0.86, half - 0.2, half); if (panel) k.pane(panel, e, u0 + 0.35, u1 - 0.35, 0.12, 0.52, half - 0.03);
      solid(k, rail, e, u0 - 0.11, u0 + 0.11, lift_, 0.9, half - 0.22, half + 0.02); solid(k, post, e, u0 - 0.13, u0 + 0.13, 0.9, 1.2, half - 0.24, half + 0.04);
    }
    for (let q = 0; q < Math.ceil(f.long / 7); q++) for (const d of [-0.9, 0.9]) { const [x, , z] = f.at(mix(-w, w, (q + 0.5) / Math.ceil(f.long / 7)), 0, d); k.square("concrete #93a19c", x, -z, [[0.2, -3.5], [0.2, -0.4]]); }
  });
  for (const [x, n] of corners) { k.lid(deck, ring(12, half, 0).map(([a, b]) => [a + x, b + n]), 0.014); k.ledge(CONCRETE, ring(12, half, 0).map(([a, b]) => [a + x, b + n]), [[-0.02, -0.4], [-0.02, 0]]); k.lid(CONCRETE, ring(12, half, 0).map(([a, b]) => [a + x, b + n]), -0.4, true); }
  return k;
}

/** The planted canopy over the main station: one flat roof with round openings, as on OpenStreetMap, its edge first. In meters east and north of its middle. */
function canopy(low = 10, high = 12.5) {
  const k = masonry(), { s } = k, [edge, ...open] = JSON.parse(readFileSync(new URL("kaohsiung.json", import.meta.url), "utf8")), area = (p) => p.reduce((t, [x, n], i) => { const [a, b] = p[(i + 1) % p.length]; return t + x * b - a * n; }, 0);
  const rings = [area(edge) > 0 ? edge : edge.reverse(), ...open.map((r) => (area(r) < 0 ? r : r.reverse()))], all = rings.flat(), at = ([x, n], y) => [x, y, -n];
  for (const f of ShapeUtils.triangulateShape(...((v) => [v[0], v.slice(1)])(rings.map((r) => r.map(([x, n]) => new Vector2(x, n)))))) {
    const p = f.map((i) => all[i]); if (area(p) < 0) p.reverse();
    s.tri("grass #6d8f55", ...p.map((q) => at(q, high))); s.tri("paint #e9e6dc", ...p.reverse().map((q) => at(q, low)));
  }
  for (const r of rings) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; s.quad("paint #f1efe8", at(p, low), at(q, low), at(q, high), at(p, high)); });
  for (const r of rings.slice(1)) { const c = [0, 1].map((j) => r.reduce((t, p) => t + p[j], 0) / r.length); for (const i of [0, 1, 2, 3]) { const p = r[floor((i * r.length) / 4)], d = hypot(p[0] - c[0], p[1] - c[1]), out = (d + 2.5) / d; k.turned("paint #e9e6dc", c[0] + (p[0] - c[0]) * out, c[1] + (p[1] - c[1]) * out, [[0.45, 0], [0.45, low - 2], [1.1, low + 0.1]], 10); } }
  return k;
}

/** Lotus Pond's footbridges on OpenStreetMap, in meters east and north of the Dragon Pagoda. */
const POND = [22.6805677, 120.2925139], ZIGZAG = [
  [[-69.5, 14.4], [-65.9, 14.7], [-60.5, 18.6], [-59.1, 5.9], [-48.8, 14.2], [-47.5, 0.7], [-36.8, 9.7], [-36, -2.9]],
  [[-27.5, -8.1], [-35.9, -4.6], [-36, -2.9], [-24.7, 6], [-22.4, 5.2], [-15.8, 2.7]], [[-21.2, -10.6], [-27.5, -8.1]], [[4.1, -7.5], [3.8, -9.8], [1.8, -16.1], [1.3, -17.7]],
], CAUSEWAY = [
  [[39.5, 202.3], [43.6, 201.7], [42.8, 196], [46.4, 195.5], [45.5, 189.6], [48.7, 189.1], [47.9, 183.6], [47.1, 178.1], [42.5, 178.8], [41.7, 173.4], [37.6, 174], [36.8, 168.5], [32.3, 169.2]],
  [[47.9, 183.6], [166.4, 161.2], [167, 164], [174.5, 162.5]], [[166.4, 161.2], [165.8, 158.2], [173.4, 156.8]], [[9.6, 207.6], [12.2, 206.3], [18.6, 200.6]], [[18.1, 212.3], [24.3, 212.4], [29.6, 203.8], [32.3, 203.4]], [[25.1, 170.2], [21, 170.8], [14.3, 165.5], [8.8, 167.4], [6.7, 168.3]],
];
/** The middle lines of the two walkways, from their outlines on the map. Each ends at the open side of a porch. */
const DRAGON = [[-15.7, 2.9], [-11.4, 1.3], [-9.95, -0.35], [-6.72, -3.22]], TIGER = [[-14.1, 9.75], [-10.5, 8.3], [-6, 7.48], [-2.21, 7.1]];
/** Pagodas: which way the first porch faces, and which way the porches face where people come in from the walkway and leave by the footbridge. */
const FIRST = 5.7, sideOf = (b, u, r = 7.25) => { const d = spot(1, b), t = spot(1, b + 90); return [d[0] * r + t[0] * u, d[1] * r + t[1] * u]; };
/** Ways on foot, for `gates`: lines of [east, north] from a model's spot, how wide, and how high above the street. */
const ways = ([lat, lon], lines, width, height) => lines.map((l) => ({ width, height, ends: l.map(([e, n]) => [lat + n / 111320, lon + e / (111320 * cos(lat * RAD))].map((v) => Math.round(v * 1e7) / 1e7)) }));
/** A line's pieces, each a bit longer than it is, so that they overlap in the bends. */
const pieces = (path, more = 0.3, start = more, end = more) => path.slice(1).map((q, i) => { const p = path[i], l = hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], a = i ? more : start, b = i + 2 < path.length ? more : end; return [[p[0] - d[0] * a, p[1] - d[1] * a], [q[0] + d[0] * b, q[1] + d[1] * b]]; });
/** The walk around a pagoda's terrace, between its walls and its railing. */
const TERRACE = Array.from({ length: 11 }, (_, i) => spot(5.8, FIRST + i * 36));
/** Turned like `k.turn`, so the ways below fit the drawing. */
const turned = (a, l) => l.map((w) => ({ ...w, line: w.line.map(([e, n]) => [e * cos(a * RAD) - n * sin(a * RAD), e * sin(a * RAD) + n * cos(a * RAD)]) }));
/** A walk between walls that bends. Where two pieces of it meet, the first one counts, so it must end well inside the second one, and the second one must reach past the first one's sides. */
const bent = (path, width, height = 4) => path.slice(1).map((q, i) => { const p = path[i], l = hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], H = width / 2, a = i ? H : 0, b = i + 2 < path.length ? 0.45 - H : 0; return { width, height, line: [[p[0] - d[0] * a, p[1] - d[1] * a], [q[0] + d[0] * b, q[1] + d[1] * b]] }; });
/** Stops people at a blind end of such a walk, just before a wall. */
const blind = ([p, q], height = 4) => { const l = hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], c = [q[0] - d[0] * 0.15, q[1] - d[1] * 0.15]; return { width: 1, height, line: [[c[0] - d[1] * 2, c[1] + d[0] * 2], [c[0] + d[1] * 2, c[1] - d[0] * 2]] }; };
const gatesAt = ([lat, lon], list) => list.map(({ width, height, line: [a, b] }) => ways([lat, lon], [[a, b]], width, height)[0]);
/** The way under the old station's porch: three between its pillars, and one along the wall. */
const STATION = turned(-1.6, [...[-5.1, 0, 5.1].map((u) => ({ width: u ? 3.8 : 4.1, height: 3.6, line: [[u, -17.5], [u, -12.6]] })), { width: 5.6, height: 3.6, line: [[-12, -10.4], [12, -10.4]] }]);
/** Under the museum's porch: in at the front, and through it like a car. */
const MUSEUM = turned(22.6, [{ width: 6, height: 4, line: [[0.9, -33], [0.9, -28.2]] }, { width: 3.1, height: 4, line: [[-9, -27.1], [10.8, -27.1]] }]);
/** The consulate's gallery on three sides, and its entrance in the middle of the front. */
const CONSULATE = (() => {
  const plan = [[5.4, 11.7], [-2.7, 15.7], [-12.4, -4.0], [4.0, -12.0]], [f0, f1, f2] = [0, 1, 2].map((i) => { const [a, b] = [plan[i], plan[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { d, l, at: (u, deep) => [a[0] + d[0] * u - d[1] * deep, a[1] + d[1] * u + d[0] * deep] }; });
  const IN = 1.4, path = [f0.at(1, IN), f0.at(f0.l - IN, IN), f1.at(f1.l - IN, IN), f2.at(f2.l - 1, IN)], [a, b, c] = bent(path, 1.76);
  return { path, floor: [f0.at(0.4, 1.7), f0.at(f0.l - 1.7, 1.7), f1.at(f1.l - 1.7, 1.7), f2.at(f2.l - 0.4, 1.7)], enter: [f1.at(f1.l / 2, -3.6), f1.at(f1.l / 2, IN)], gates: [{ width: 2.1, height: 6, line: [f1.at(f1.l / 2, -4.2), f1.at(f1.l / 2, IN - 0.45)] }, a, b, c, blind([path[1], path[0]]), blind([path[2], path[3]]), ...[b, c].map(({ line: [p, q] }) => blind([q, p]))].map((g) => ({ ...g, height: 6 })) };
})();
/** The round terrace of the Spring and Autumn Pavilions, entered from the east and the west. Every other piece counts first. */
const ROUND = Array.from({ length: 9 }, (_, i) => spot(2.95 / cos(22.5 * RAD), 8.5 + 22.5 + i * 45)), PAVILION = [
  ...[90, 270].map((b) => ({ width: 2.2, height: 3.4, line: [spot(6, 8.5 + b), spot(3.3, 8.5 + b)] })),
  ...[0, 2, 4, 6, 1, 3, 5, 7].map((i) => { const [p, q] = [ROUND[i], ROUND[i + 1]], l = hypot(q[0] - p[0], q[1] - p[1]), m = i % 2 ? 0.75 : 0, d = [((q[0] - p[0]) / l) * m, ((q[1] - p[1]) / l) * m]; return { width: 1.5, height: 3.4, line: [[p[0] - d[0], p[1] - d[1]], [q[0] + d[0], q[1] + d[1]]] }; }),
];
/** Places are OpenStreetMap's. `up` lifts a drawing above the ground or water under it. The ground under the pond isn't quite level, so some pieces are lifted less, and all decks have one height. */
const OVER_WATER = 1.5, ON_TIGER = 1, models = {
  "dragon-pagoda": { building: "w81161400", name: "Dragon Pagoda", at: [22.6805677, 120.2925139], up: OVER_WATER, more: { open: true }, draw: () => pagoda(FIRST), notes: "The outline is OpenStreetMap's. Heights, about 30 m from the deck to the tip, were estimated from openly licensed photos taken before the repairs of 2023 to 2025. The pictures and figures on its walls and roofs are left out." },
  "tiger-pagoda": { building: "w81161399", name: "Tiger Pagoda", at: [22.6803848, 120.2924445], up: ON_TIGER, more: { open: true }, draw: () => pagoda(FIRST), notes: "The twin of the Dragon Pagoda, drawn from the same measurements. The outline is OpenStreetMap's, and the heights are estimated from openly licensed photos." },
  "dragon-walkway": { building: "w1120989224", name: "Dragon walkway", at: [22.6805677, 120.2925139], up: OVER_WATER, more: { gates: ways([22.6805677, 120.2925139], pieces(DRAGON, 0.3, 1.2, 1.2), 2.3, 4.2) }, draw: () => tunnel(DRAGON, "paint #4f9a80", pagoda(FIRST, [[...sideOf(221.7, 2.9), 0.5], [...spot(8.4, 149.7), 0.5]], true)), notes: "The pagoda's terrace and ground floor, and a round passage in the entrance's main color. The dragon itself is a sculpture, so it isn't drawn. The size of the passage is estimated." },
  "tiger-walkway": { building: "w1120989225", name: "Tiger walkway", at: [22.6803848, 120.2924445], up: ON_TIGER, more: { gates: ways([22.6803848, 120.2924445], pieces(TIGER, 0.3, 1.2, 1.2), 2.3, 4.2) }, draw: () => tunnel(TIGER, "paint #d59a3c", pagoda(FIRST, [[...sideOf(5.7, -2.9), 0.5], [...spot(8.4, 77.7), 0.5]], true)), notes: "The pagoda's terrace and ground floor, and a round passage in the entrance's main color. The tiger itself is a sculpture, so it isn't drawn. The size of the passage is estimated." },
  "zigzag-bridge": { building: "w812382052", name: "Zigzag bridge of the Dragon and Tiger Pagodas", at: POND, up: OVER_WATER, more: { open: true }, lines: ZIGZAG, draw: () => footbridges(ZIGZAG, [[0, 0, 8.3], [-7.1, -20.2, 8.3], [-15.7, 3.3, 1.7], [-21.3, -10.9, 1.7], [0.4, -17.2, 1.9]]), notes: "Its lines are OpenStreetMap's. The width, the height over the water and the railing are estimated from openly licensed photos." },
  "lotus-pond-causeway": { building: "w81161410", name: "Footbridge to the Wuli Pavilion", at: POND, up: OVER_WATER, more: { open: true }, lines: CAUSEWAY, draw: () => footbridges(CAUSEWAY, [[35.9, 202.8, 4.2], [28.7, 169.7, 4.2], [181, 158, 8]], { rail: "paint #dfe3e1", post: "paint #dfe3e1", panel: "paint #8fc3d6", deck: "stone #9c9a90" }), notes: "Its lines are OpenStreetMap's. The width, the height over the water and the railing are estimated from openly licensed photos." },
  "spring-pavilion": { building: "w1263362864", name: "Spring and Autumn Pavilions, north", at: [22.682399, 120.2928633], up: 0.8, more: { gates: gatesAt([22.682399, 120.2928633], PAVILION) }, draw: () => pavilion(8.5), notes: "The outline is OpenStreetMap's. Heights, 15 m from the deck to the tip, were estimated from openly licensed photos. The dragon between the pavilions and the figures on the roofs are left out." },
  "autumn-pavilion": { building: "w1263362863", name: "Spring and Autumn Pavilions, south", at: [22.6821003, 120.2927932], up: 0.9, more: { gates: gatesAt([22.6821003, 120.2927932], PAVILION) }, draw: () => pavilion(8.5), notes: "The twin of the northern pavilion, drawn from the same measurements." },
  "sky-tower": { building: "w34170948", name: "85 Sky Tower", at: [22.6116162, 120.3001602], draw: skyTower, notes: "Design by C. Y. Lee & Partners. The base is OpenStreetMap's outline. The roof's height of 347.5 m and the 378 m to the tip are published. Every other height, the depth of the legs and the pattern of windows were estimated from openly licensed photos. Signs are left out." },
  consulate: { building: "w205060859", name: "Former British Consulate at Takao", at: [22.618788, 120.267003], up: 2.1, more: { gates: gatesAt([22.618788, 120.267003], CONSULATE.gates) }, draw: consulate, notes: "The outline is OpenStreetMap's. The arches, the steps and the heights, about 8 m, come from openly licensed photos of its north, west and south sides. The east sides show plain windows, which are a guess." },
  lighthouse: { building: "w683896236", name: "Kaohsiung Lighthouse", at: [22.6151953, 120.2649039], draw: () => lighthouse(46), notes: "The outline is OpenStreetMap's, which draws the hall, the tower and the small house as one. The tower is 15.2 m tall, as published. The other heights, and the windows on the northeast side, are estimated from openly licensed photos." },
  "old-station": { building: "w257770396", name: "Old Kaohsiung Station", at: [22.6383169, 120.3025156], more: { gates: gatesAt([22.6383169, 120.3025156], STATION) }, draw: station, notes: "The outline is OpenStreetMap's. Heights and the shape of the roofs were estimated from openly licensed photos of its front and west side. The back is a guess. The signs on the porch are left out." },
  "station-canopy": { building: "r14940189", name: "Kaohsiung Main Station", at: [22.6388, 120.3027], more: { open: true }, draw: () => canopy(), notes: "Design by Mecanoo. The canopy's outline and its round openings are OpenStreetMap's. Its height, its thickness and the places of its columns are estimated, and the sunken plaza under it isn't drawn." },
  museum: { building: "w203122000", name: "Kaohsiung Museum of History", at: [22.6269793, 120.2867316], more: { gates: gatesAt([22.6269793, 120.2867316], MUSEUM) }, draw: museum, notes: "The outline is OpenStreetMap's. Heights, about 23 m to the tip of the tower, were estimated from openly licensed photos of the front. The back is drawn like the front's plain parts, which is a guess." },
};
export { turned, CAUSEWAY, CONSULATE, DRAGON, models, POND, ROUND, TERRACE, TIGER, ZIGZAG };

const [first, by, ...names] = process.argv.slice(2), wanted = Object.entries(models).filter(([id]) => !names.length || names.includes(id));
const draw = (m) => { const k = m.draw(); if (m.up) k.lower(-m.up); return k.save(); };
if (first === "--out") {
  mkdirSync(by, { recursive: true });
  for (const [id, m] of wanted) { const file = draw(m); writeFileSync(join(by, `${id}.glb`), file); console.log(id, Math.round(file.length / 1024), "KB"); }
} else if (by) {
  const out = mkdtempSync(join(tmpdir(), "kaohsiung-"));
  for (const [id, m] of wanted) { const file = join(out, `${id}.glb`), { building, name, at, notes, more } = m; writeFileSync(file, draw(m)); await addLandmark(first, file, { id, building, name, at, by, notes, source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", terrainFit: true, ...more }, console.log); }
  rmSync(out, { recursive: true });
}
