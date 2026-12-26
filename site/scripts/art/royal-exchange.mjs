// The Royal Exchange in London, drawn in code: Sir William Tite's building of 1844, with the attic and the glass roofs that were added later.
// The plan, roofs and tower are measured from the Environment Agency's laser scans of 2007 (0.5 m) and 2020 (1 m). They agree on every roof, and the newer one sets the position.
// Pilasters along the streets stand where OpenStreetMap has them. Heights of ledges, columns, windows and the clocks come from open photos whose cameras were found from corners that the scans know.
// Parts smaller than about half a meter are estimated. Statues are simple shapes, and the flag is left out.
// Run with: node site/scripts/art/royal-exchange.mjs places/gb/london
// Or save it as a file: node site/scripts/art/royal-exchange.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, lift, masonry } from "./masonry.mjs";
import { mix, round } from "./tools.mjs";

const { PI, cos, sin, hypot, max, min, abs, sqrt, tan } = Math;
/** The middle of the portico's front edge. Plans are [u, v] in meters from here: u toward the back of the building, v to its left, seen from Bank.
 *  The building is turned `TURN` degrees counterclockwise from true east. Heights are meters above the sea, and `ZERO` is the map's ground at this spot. */
const AT = [51.513538, -0.0879], TURN = 11.03, ZERO = 14.89, FOOT = 13.4;
/** The streets on both sides run apart, so the long walls do too: this much per meter. */
const SPREAD = 0.1165, wallAt = (u) => 22 + SPREAD * (u - 45), LEAN = hypot(1, SPREAD);

// The far-away version keeps 18 colors. The glass roofs count as metal, because each pane of glass would light up by itself after dark.
const WALL = "ashlar #cdc4b2", STONE = "stone #d2cab9", COLUMN = "stone #d9d1c1", BASE = "stone #aca79c", PAVE = "stone #a39d92", ROOF = "concrete #7a7566", LEAD = "lead #8d959b", DARKLEAD = "lead #666d79", GREEN = "metal #56756e", PANEL = "metal #a7a69f", RIB = "metal #50565a", GLASS = "glass #36424a", CREAM = "paint #e2d9b4", BLACK = "metal #23262a", GOLD = "gold #c99a2e", COPPER = "copper #8cbfac", LOUVRE = "paint #7f9c8c", LAMP = "lamp #ffd9a0";

/** A wall from one corner to the next, with the outside on the right. `at(s, y, d)` is s meters along it as seen from outside, and d meters out. */
function side(a, b) {
  const long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return { a, b, long, at: (s, y, d = 0) => [a[0] + t[0] * s + t[1] * d, y, -(a[1] + t[1] * s - t[0] * d)] };
}
const arc = (x, y, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (mix(from, to, i / n) * PI) / 180; return [x + r * cos(a), y + r * sin(a)]; });

/** Capital letters in strokes, on a grid 4 wide and 6 high. */
const LETTERS = { A: [[0, 0, 2, 6, 4, 0], [0.8, 2, 3.2, 2]], B: [[0, 0, 0, 6, 2.5, 6, 3.3, 5.3, 3.3, 3.9, 2.5, 3.2, 0, 3.2], [2.5, 3.2, 3.7, 2.4, 3.7, 0.8, 2.6, 0, 0, 0]], C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]], D: [[0, 0, 0, 6, 2.6, 6, 4, 4.4, 4, 1.6, 2.6, 0, 0, 0]], E: [[3.4, 6, 0, 6, 0, 0, 3.4, 0], [0, 3, 2.7, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[0, 0, 0, 6]], L: [[0, 6, 0, 0, 3.2, 0]], M: [[0, 0, 0.4, 6, 2.2, 1, 4, 6, 4.4, 0]], N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1.2, 0, 0, 1.5, 0, 4.5, 1.2, 6, 3, 6, 4.2, 4.5, 4.2, 1.5, 3, 0, 1.2, 0]], R: [[0, 0, 0, 6, 2.6, 6, 3.4, 5.2, 3.4, 3.8, 2.6, 3, 0, 3], [1.8, 3, 3.8, 0]], S: [[3.4, 5.2, 2.6, 6, 0.8, 6, 0, 5.2, 0, 4, 3.4, 2.2, 3.4, 0.8, 2.6, 0, 0.8, 0, 0, 0.8]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], V: [[0, 6, 2, 0, 4, 6]], X: [[0, 0, 4, 6], [0, 6, 4, 0]], Z: [[0, 6, 3.8, 6, 0, 0, 3.8, 0]], "·": [[0, 2.6, 0, 3.4]] };

export function exchange() {
  const k = masonry(), { s } = k, flip = (list) => list.map(([u, v]) => [u, -v]).reverse();
  const quad = (m, ...p) => s.quad(m, ...p.map(([u, v, z]) => [u, z, -v])), tri = (m, ...p) => s.tri(m, ...p.map(([u, v, z]) => [u, z, -v]));
  const bar = (m, [u, v, z], [x, y, w], t, h = t) => s.bar(m, [u, z, -v], [x, w, -y], -t, h);
  const block = (m, u0, u1, v0, v1, z0, z1) => s.box(m, (u0 + u1) / 2, -(v0 + v1) / 2, u1 - u0, v1 - v0, z0, z1);
  /** A block along the edge of a roof, with a back that shows from above. */
  const curb = (m, f, a, b, y0, y1, d0, d1) => { k.block(m, f, a, b, y0, y1, d0, d1); s.quad(m, f.at(b, y0, d0), f.at(a, y0, d0), f.at(a, y1, d0), f.at(b, y1, d0)); };
  /** A flat roof over a plan with a hole in it. */
  const lid = (m, plan, z, holes = []) => { const all = [...plan, ...holes.flat()]; for (const t of ShapeUtils.triangulateShape(plan.map((p) => new Vector2(...p)), holes.map((h) => h.map((p) => new Vector2(...p))))) { const [a, b, c] = t.map((i) => all[i]), left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; tri(m, ...(left ? [a, b, c] : [a, c, b]).map((p) => [...p, z])); } };
  /** A ledge along an open line of corners, with the outside on the right. `steps` lists [meters out, height] from the bottom up. */
  const sweep = (m, line, steps) => {
    const dirs = line.slice(1).map((b, i) => { const a = line[i], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const at = (i, d) => { const p = dirs[max(0, i - 1)], q = dirs[min(dirs.length - 1, i)], w = 1 + p[0] * q[0] + p[1] * q[1]; return [line[i][0] + ((p[1] + q[1]) * d) / w, line[i][1] - ((p[0] + q[0]) * d) / w]; };
    for (let j = 0; j + 1 < steps.length; j++) for (let i = 0; i + 1 < line.length; i++) { const [d, z] = steps[j], [e, y] = steps[j + 1]; quad(m, [...at(i, d), z], [...at(i + 1, d), z], [...at(i + 1, e), y], [...at(i, e), y]); }
    // Flat ends.
    for (const [i, back] of [[0, true], [line.length - 1, false]]) for (let j = 1; j + 1 < steps.length; j++) { const t = [steps[0], steps[j], steps[j + 1]].map(([d, z]) => [...at(i, d), z]); tri(m, ...(back ? t.reverse() : t)); }
  };
  const sidesOf = (line) => line.slice(1).map((b, i) => side(line[i], b));
  /** A bent strip on a wall, between two arcs around a spot. Angles in degrees, counterclockwise seen from outside. */
  const band = (m, f, [u, y], r0, r1, d0, d1, from = 0, to = 180, n = 14) => k.slab(m, f, [...arc(u, y, r1, from, to, n), ...arc(u, y, r0, to, from, n)], d0, d1);
  const disc = (m, f, [u, y], r, d0, d1, n = 24) => k.slab(m, f, arc(u, y, r, 0, 360, n).slice(0, -1), d0, d1);
  const oval = (x, y, a, b, tilt = 0, n = 12) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * PI, p = a * cos(t), q = b * sin(t); return [x + p * cos(tilt) - q * sin(tilt), y + p * sin(tilt) + q * cos(tilt)]; });
  /** A garland that hangs between two spots on a wall. */
  const garland = (f, u0, u1, y, drop, d) => { for (let i = 0; i <= 8; i++) { const t = i / 8, w = 0.12 + 0.13 * sin(t * PI); k.slab(STONE, f, oval(mix(u0, u1, t), y - drop * (1 - (2 * t - 1) ** 2), w, w, 0, 8), d, d + 0.08 + w * 0.6); } };

  /** A garland between two bunches that hang down a wall. */
  const swag = (f, u0, u1, y, drop, long) => { garland(f, u0, u1, y, drop, 0.02); for (const u of [u0, u1]) for (let i = 0; i < 7; i++) { const w = 0.14 + 0.11 * sin(((i + 1) / 8) * PI); k.slab(STONE, f, oval(u, y - (i / 6) * long, w, w * 1.05, 0, 8), 0.02, 0.12 + w * 0.6); } };

  // ---------- Windows ----------
  /** Glass behind cream glazing bars. */
  const sash = (f, cols, rows, thick = 0.07) => (h, e) => {
    const r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, top = h.arch ? h.y1 - r : h.y1;
    k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e + 0.01);
    for (const [a, b] of [[h.u0, h.u0 + 0.1], [h.u1 - 0.1, h.u1]]) k.pane(CREAM, f, a, b, h.y0, top, e + 0.05);
    k.pane(CREAM, f, h.u0, h.u1, h.y0, h.y0 + 0.14, e + 0.05);
    for (let i = 1; i < cols; i++) { const u = mix(h.u0, h.u1, i / cols), t = i * 2 === cols ? 0.07 : thick / 2; k.pane(CREAM, f, u - t, u + t, h.y0, h.arch ? top + 0.9 * sqrt(max(0, r * r - (u - c) ** 2)) : top, e + 0.03); }
    for (let i = 1; i <= rows; i++) { const y = mix(h.y0, top, i / rows); k.pane(CREAM, f, h.u0, h.u1, y - (i === rows ? 0.12 : thick), y, e + 0.03); }
  };
  /** A shop in an arch: a low wall, a wide pane, a beam, and glass with a round light in the arch. */
  const shop = (f) => (h, e) => {
    const r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, top = h.y1 - r;
    k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e + 0.01); k.block(BLACK, f, h.u0, h.u1, FOOT, 16.3, e, e + 0.1);
    k.block(CREAM, f, h.u0, h.u1, top - 0.42, top, e, e + 0.16);
    for (const u of [h.u0 + 0.05, h.u1 - 0.05, c - r * 0.4, c + r * 0.4]) k.pane(CREAM, f, u - 0.05, u + 0.05, 16.3, top - 0.4, e + 0.05);
    k.hoop(CREAM, f, [c, top + r * 0.45], [[r * 0.45, e + 0.05], [r * 0.45 - 0.1, e + 0.05]], 16); k.hoop(CREAM, f, [c, top], [[r, e + 0.06], [r - 0.09, e + 0.06]], 14, 0, 0.5);
  };
  /** Joints cut into the stone: bands that stand out, with an arch's wedges around an opening. */
  const wedges = (f, c, y, r, long, d) => { for (let i = 0; i < 9; i++) { const a = 10 + i * 17.8, b = a + 15.6, key = i === 4; k.slab(STONE, f, [...arc(c, y, r + (key ? long * 1.25 : long), key ? a - 1 : a, key ? b + 1 : b, 2), ...arc(c, y, r, key ? b + 1 : b, key ? a - 1 : a, 2)], 0, key ? d + 0.12 : d); } };
  const courses = (f, a, b, y0, y1, d, skip = () => false) => { const n = max(1, Math.round((y1 - y0) / 0.62)), h = (y1 - y0) / n; for (let i = 0; i < n; i++) if (!skip(y0 + h * (i + 0.5))) k.block(WALL, f, a, b, y0 + h * i + 0.04, y0 + h * (i + 1) - 0.04, 0, d); };

  // ---------- The Corinthian order ----------
  const LOW = 17.5, NECK = 28.6, HEAD = 29.85, TOP = 32.5;
  /** One curling leaf of a capital: [out, height] points and a width, facing away from a spot. */
  const leaf = (m, x, y, a, w, points) => { const c = cos(a), d = sin(a), p = ([r, z], j) => [x + r * c - j * d, y + r * d + j * c, z]; points.slice(1).forEach((q, i) => { const o = points[i], g = (n) => w * [1, 1.05, 0.7, 0.35][n]; quad(m, p(o, -g(i)), p(o, g(i)), p(q, g(i + 1)), p(q, -g(i + 1))); quad(m, p(q, -g(i + 1)), p(q, g(i + 1)), p(o, g(i)), p(o, -g(i))); }); };
  const capital = (x, y, r, z0, z1) => {
    const h = z1 - z0, w = r * 1.36;
    k.turned(COLUMN, x, y, [[r + 0.07, z0 - 0.06], [r + 0.07, z0 + 0.04], [r, z0 + 0.05], [r, z0 + h * 0.6], [r * 1.22, z1 - h * 0.13]], 14);
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; leaf(COLUMN, x, y, a, r * 0.36, [[r + 0.02, z0 + 0.05], [r + 0.06, z0 + h * 0.28], [r + 0.2, z0 + h * 0.38], [r + 0.24, z0 + h * 0.31]]); leaf(COLUMN, x, y, a + PI / 8, r * 0.34, [[r + 0.01, z0 + h * 0.2], [r + 0.08, z0 + h * 0.56], [r + 0.26, z0 + h * 0.68], [r + 0.31, z0 + h * 0.6]]); }
    for (let i = 0; i < 4; i++) {
      // A scroll under each corner of the slab on top.
      const a = PI / 4 + (i * PI) / 2, c = cos(a), d = sin(a); leaf(COLUMN, x, y, a, 0.13, [[r, z0 + h * 0.55], [r * 1.3, z0 + h * 0.8], [w * 1.28, z1 - h * 0.13], [w * 1.36, z1 - h * 0.3]]);
      const q = (o, z, j) => [x + o * c - j * d, y + o * d + j * c, z], roll = (j) => Array.from({ length: 8 }, (_, n) => q(w * 1.24 + 0.13 * cos((n * PI) / 4), z1 - h * 0.25 + 0.13 * sin((n * PI) / 4), j)), f = roll(-0.09), g = roll(0.09); f.forEach((p, n) => { const o = (n + 1) % 8; quad(COLUMN, p, f[o], g[o], g[n]); if (n > 0 && n < 7) { tri(COLUMN, f[0], f[n + 1], p); tri(COLUMN, g[0], g[n], g[n + 1]); } });
      const e = (i * PI) / 2; k.turned(COLUMN, x + cos(e) * w * 0.93, y + sin(e) * w * 0.93, [[0.02, z1 - h * 0.18], [0.1, z1 - h * 0.1], [0.02, z1 - 0.01]], 6);
    }
    // The slab has hollow sides.
    const slab = Array.from({ length: 4 }, (_, i) => { const a = (i * PI) / 2, t = ([p, q]) => [x + p * cos(a) - q * sin(a), y + p * sin(a) + q * cos(a)]; return [[w * 1.02, -w * 0.92], [w * 0.86, -w * 0.45], [w * 0.82, 0], [w * 0.86, w * 0.45], [w * 1.02, w * 0.92]].map(t); }).flat();
    s.skin(COLUMN, [z1 - h * 0.12, z1].map((z) => lift(slab, z)), { base: true });
  };
  /** A whole column on its square block. */
  const column = (x, y, r, foot, sides = 22) => {
    block(BASE, x - r * 1.42, x + r * 1.42, y - r * 1.42, y + r * 1.42, foot, LOW - 0.02); block(COLUMN, x - r * 1.36, x + r * 1.36, y - r * 1.36, y + r * 1.36, LOW - 0.02, LOW + 0.18);
    k.turned(COLUMN, x, y, [[r * 1.34, LOW + 0.18], [r * 1.38, LOW + 0.28], [r * 1.32, LOW + 0.38], [r * 1.14, LOW + 0.42], [r * 1.12, LOW + 0.5], [r * 1.22, LOW + 0.56], [r * 1.2, LOW + 0.66], [r * 1.04, LOW + 0.7], [r, LOW + 0.85], [r * 0.995, 21], [r * 0.95, 24.5], [r * 0.86, NECK]], sides);
    capital(x, y, r * 0.86, NECK, HEAD);
  };
  /** A flat pillar on a wall. `u` is its middle. */
  const pilaster = (f, u, w, d, foot = FOOT, d0 = 0) => {
    const b = (m, e, y0, y1, o) => k.block(m, f, u - w / 2 - e, u + w / 2 + e, y0, y1, d0, d + o), h = HEAD - NECK;
    b(BASE, 0.16, foot, 16.3, 0.16); b(STONE, 0.1, 16.3, LOW - 0.2, 0.1); b(STONE, 0.18, LOW - 0.2, LOW, 0.18); b(COLUMN, 0.16, LOW, LOW + 0.36, 0.16); b(COLUMN, 0.09, LOW + 0.36, LOW + 0.62, 0.09); b(COLUMN, 0, LOW + 0.62, NECK, 0); b(COLUMN, 0.05, NECK - 0.06, NECK + 0.04, 0.05);
    b(COLUMN, 0.02, NECK, HEAD - 0.3, 0.02); b(COLUMN, 0.1, HEAD - 0.42, HEAD - 0.15, 0.1); b(COLUMN, 0.22, HEAD - 0.15, HEAD, 0.22);
    // Leaves are flat plates that lean out, and a scroll sits at both ends.
    const plate = (c, q, y0, y1, o) => { s.quad(COLUMN, f.at(c - q, y0, d + 0.03), f.at(c + q, y0, d + 0.03), f.at(c + q * 0.75, y1, d + o), f.at(c - q * 0.75, y1, d + o)); s.quad(COLUMN, f.at(c - q * 0.75, y1, d + o), f.at(c + q * 0.75, y1, d + o), f.at(c + q * 0.4, y1 + 0.02, d + 0.03), f.at(c - q * 0.4, y1 + 0.02, d + 0.03)); };
    for (const t of [-0.36, 0, 0.36]) plate(u + t * w, w * 0.16, NECK + 0.05, NECK + h * 0.42, 0.2); for (const t of [-0.45, -0.18, 0.18, 0.45]) plate(u + t * w, w * 0.13, NECK + h * 0.35, NECK + h * 0.72, 0.24);
    for (const e of [-1, 1]) disc(COLUMN, f, [u + e * (w / 2 + 0.06), HEAD - 0.36], 0.17, d, d + 0.24, 10);
  };

  // ---------- The plan ----------
  const WEST = 8.9, EAST = 89.8, R = 6.3, skew = (Math.atan(SPREAD) * 180) / PI, T = R * tan(((90 + skew) * PI) / 360), endV = wallAt(EAST) - T, endU = EAST - T / LEAN;
  // Each rounded corner has three windows on broad facets, and narrow facets between them.
  const facets = [0, 1, 0, 1, 0, 1, 0].map((w) => (w ? 18 : (90 + skew - 54) / 4)), turns = facets.reduce((t, a) => [...t, t.at(-1) + a], [0]);
  const north = turns.map((a) => [EAST - R + R * cos((a * PI) / 180), endV + R * sin((a * PI) / 180)]), south = flip(north), line = [[WEST, -13.4], [WEST, -wallAt(WEST)], ...south, ...north, [WEST, wallAt(WEST)], [WEST, 13.4]], plan = line.slice(1, -1);
  const S = side([WEST, -wallAt(WEST)], south[0]), N = side(north.at(-1), [WEST, wallAt(WEST)]), E = side(south.at(-1), north[0]), along = (f, u) => abs(f.a[0] - u) * LEAN;

  // ---------- One bay of the outside walls ----------
  /** A shop in an arch below and a tall window above. Gives the holes for the wall. */
  const bay = (f, mid, { shopW, winW, plain = false, door = false, statue = false, w }) => {
    const crown = 21.3, r = shopW / 2, holes = [{ u0: mid - r, u1: mid + r, y0: FOOT, y1: crown, arch: true, deep: door ? 1.6 : 0.55, side: STONE, fill: door ? (h, e) => { k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e); k.block(CREAM, f, h.u0, h.u1, crown - r - 0.3, crown - r, e, e + 0.12); for (const u of [h.u0 + 0.06, mid, h.u1 - 0.06]) k.pane(CREAM, f, u - 0.06, u + 0.06, h.y0, crown - r, e + 0.04); } : shop(f) }];
    if (!plain) {
      wedges(f, mid, crown - r, r, 0.62, 0.12);
      for (const e of [-1, 1]) { const a = mid + e * r, b = mid + (e * w) / 2; if (abs(b - a) > 0.15) courses(f, min(a, b), max(a, b), 15.2, crown - r, 0.1); k.block(STONE, f, min(a, b), max(a, b), crown - r - 0.02, crown - r + 0.2, 0, 0.16); }
    }
    k.block(BASE, f, mid - w / 2, mid - r, FOOT, 15.2, 0, 0.14); k.block(BASE, f, mid + r, mid + w / 2, FOOT, 15.2, 0, 0.14);
    // A ledge between the floors, and a panel under the window.
    k.mould(STONE, f, mid - w / 2, mid + w / 2, [[0.05, 22.15], [0.14, 22.3], [0.34, 22.42], [0.34, 22.6], [0, 22.66]]);
    if (statue) {
      holes.push({ u0: mid - 0.85, u1: mid + 0.85, y0: 23.6, y1: 28.1, arch: true, deep: 0.75, side: STONE, fill: (h, e) => k.pane(STONE, f, h.u0, h.u1, h.y0, h.y1, e) });
      band(STONE, f, [mid, 27.25], 0.86, 1.15, 0, 0.12); k.block(STONE, f, mid - 1.1, mid + 1.1, 23.3, 23.6, 0, 0.3);
      const [x, , z] = f.at(mid, 0, -0.3); figure(x, -z, 23.6, 3.1, 0);
    } else {
      k.block(STONE, f, mid - winW / 2 - 0.3, mid + winW / 2 + 0.3, 22.95, 23.95, 0, 0.1); k.block(STONE, f, mid - winW / 2 - 0.42, mid + winW / 2 + 0.42, 24.0, 24.24, 0, 0.28); for (const e of [-1, 1]) k.block(STONE, f, mid + e * (winW / 2 + 0.2) - 0.14, mid + e * (winW / 2 + 0.2) + 0.14, 23.4, 24.0, 0, 0.24);
      holes.push({ u0: mid - winW / 2, u1: mid + winW / 2, y0: 24.24, y1: 27.75, deep: 0.35, side: STONE, fill: sash(f, 2, 4) });
      for (const e of [-1, 1]) { const u = mid + e * (winW / 2 + 0.14); k.block(STONE, f, u - 0.14, u + 0.14, 24.24, 27.75, 0, 0.14); }
      // A curved hood with a keystone.
      const half = winW / 2 + 0.36, rise = 0.42, big = (half * half + rise * rise) / (2 * rise), a = (Math.asin(half / big) * 180) / PI;
      k.slab(STONE, f, [[mid - half, 27.75], [mid + half, 27.75], ...arc(mid, 28.05 + rise - big, big, 90 - a, 90 + a, 8)], 0, 0.12);
      band(STONE, f, [mid, 28.05 + rise - big], big, big + 0.2, 0, 0.32, 90 - a, 90 + a, 8); k.block(STONE, f, mid - 0.2, mid + 0.2, 27.75, 28.75, 0, 0.38);
    }
    return holes;
  };
  /** A standing figure in a robe, looking along `a`. */
  function figure(x, y, z, h, a, { m = COLUMN, lean = 0, arms = 1 } = {}) {
    const c = cos(a), d = sin(a), ring = (rx, ry, up, f = 0) => Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * 2 * PI, p = rx * cos(t) + f + lean * (up / h), q = ry * sin(t); return [x + p * c - q * d, z + up, -(y + p * d + q * c)]; });
    s.skin(m, [ring(h * 0.13, h * 0.16, 0), ring(h * 0.12, h * 0.14, h * 0.25), ring(h * 0.095, h * 0.12, h * 0.5), ring(h * 0.1, h * 0.135, h * 0.7), ring(h * 0.08, h * 0.13, h * 0.8), ring(h * 0.035, h * 0.04, h * 0.845), ring(h * 0.055, h * 0.05, h * 0.88), ring(h * 0.065, h * 0.055, h * 0.93), ring(h * 0.035, h * 0.03, h)]);
    if (arms) for (const e of [-1, 1]) { const p = (f, w, up) => [x + (f + lean * (up / h)) * c - w * e * d, y + (f + lean * (up / h)) * d + w * e * c, z + up]; bar(m, p(0, h * 0.14, h * 0.78), p(h * 0.05, h * 0.18, h * 0.58), h * 0.06); bar(m, p(h * 0.05, h * 0.18, h * 0.58), p(h * 0.16, h * (e > 0 ? 0.08 : 0.12), h * (e > 0 ? 0.62 : 0.52)), h * 0.05); }
  }

  // ---------- The two streets ----------
  /** Middles of the pilasters, as `u`, between the double ones at both ends. */
  const PILLARS = { S: [16.9, 22.1, 27.35, 32.65, 37.75, 42.95, 48.5, 53.85, 59.15, 64.2, 69.6, 75], N: [15.65, 19.95, 24.1, 28.35, 32.95, 38.1, 42.75, 47.45, 52.1, 57.3, 62.05, 66.3, 70.45, 74.75] };
  const parapets = [];
  for (const [f, list, wide, shopW, winW] of [[S, PILLARS.S, 1.55, 2.75, 1.75], [N, PILLARS.N, 1.4, 2.15, 1.45]]) {
    const isS = f === S, from = (u) => along(f, u), ends = [11.35, 79.55], all = [ends[0], ...list, ends[1]], holes = [];
    for (let i = 0; i + 1 < all.length; i++) {
      const a = from(all[i]), b = from(all[i + 1]), mid = (a + b) / 2, half = (all[i] + all[i + 1]) / 2, w = abs(b - a) - wide, middle = isS ? half > 38 && half < 53.5 : half > 38 && half < 52, statue = !isS && ((half > 33 && half < 38) || (half > 52.2 && half < 57.2));
      holes.push(...bay(f, mid, { shopW: min(shopW, w - 0.3), winW, w: w - 0.02, statue, door: half > 44 && half < 47 }));
      // Richer carving over the three bays in the middle.
      if (middle) garland(f, mid - w * 0.36, mid + w * 0.36, 29.55, 0.45, 0.02);
    }
    k.wall(WALL, f, 0, f.long, FOOT, HEAD + 0.2, 0, holes);
    for (const u of list) pilaster(f, from(u), wide, 0.5);
    for (const u of [WEST + 0.72, 11.35 - 0.1]) pilaster(f, from(u), 1.45, u < 10 ? 0.5 : 0.3); for (const u of [79.65, 81.6]) pilaster(f, from(u), 1.45, u > 81 ? 0.5 : 0.35);
    parapets.push([f, [9.6, 11.3, ...list, 79.65, 81.6].map(from), isS]);
  }
  // The west ends beside the portico: garlands and coats of arms on banded stone.
  for (const [a, b] of [[[WEST, 13.3], [WEST, wallAt(WEST)]], [[WEST, -wallAt(WEST)], [WEST, -13.3]]]) {
    const w = b[1] > 0 ? 1 : -1, f = side(w > 0 ? b : [WEST, -13.3], w > 0 ? a : [WEST, -wallAt(WEST)]), corner = w > 0 ? 0.72 : f.long - 0.72, inner = w > 0 ? f.long - 0.1 : 0.1, mid = (corner + inner) / 2 + (w > 0 ? 0.2 : -0.2);
    k.wall(WALL, f, 0, f.long, FOOT, HEAD + 0.2, 0); pilaster(f, corner, 1.45, 0.45); k.block(BASE, f, 0, f.long, FOOT, 16.3, 0, 0.2); k.block(STONE, f, 0, f.long, 16.3, LOW, 0, 0.12);
    const [p, q] = w > 0 ? [corner + 0.75, inner] : [inner, corner - 0.75]; courses(f, p, q, LOW + 0.3, 24.0, 0.09); k.block(STONE, f, p, q, 24.1, 24.4, 0, 0.16);
    k.block(STONE, f, mid - 1.0, mid + 1.0, 24.9, 28.1, 0, 0.08); k.slab(STONE, f, [[mid, 25.1], [mid + 0.62, 25.8], [mid + 0.68, 27.2], [mid + 0.5, 27.5], [mid - 0.5, 27.5], [mid - 0.68, 27.2], [mid - 0.62, 25.8]], 0.08, 0.24); k.slab(STONE, f, oval(mid, 26.4, 0.38, 0.55), 0.24, 0.32); garland(f, mid - 1.1, mid + 1.1, 29.35, 0.6, 0.02);
  }

  // ---------- The back ----------
  const mid = E.long / 2, MIDS = [2.65, 7.7], OUT = [13.5, 18.2];
  {
    const holes = [], put = (v, more) => holes.push(...bay(E, mid + v, { shopW: 2.3, winW: 1.6, w: 3.1, ...more }));
    put(0, { door: true, w: 3.6, shopW: 2.6 }); for (const e of [-1, 1]) { put(e * 5.18, { w: 3.7 }); put(e * 10.6, { w: 3.9 }); put(e * 15.85); }
    k.wall(WALL, E, 0, E.long, FOOT, HEAD + 0.2, 0, holes);
    for (const e of [-1, 1]) {
      for (const v of OUT) pilaster(E, mid + e * v, 1.45, 0.45); pilaster(E, mid + e * (endV - 0.58), 1.12, 0.3);
      for (const v of MIDS) { const [x, , z] = E.at(mid + e * v, 0, 0.62); pilaster(E, mid + e * v, 1.3, 0.12); column(x, -z, 0.58, FOOT, 18); block(BASE, x - 0.95, x + 0.95, -z - 0.95, -z + 0.95, FOOT, 16.3); }
    }
    for (const line of [south, north]) sidesOf(line).forEach((f, i) => {
      if (i % 2) k.wall(WALL, f, 0, f.long, FOOT, HEAD + 0.2, 0, bay(f, f.long / 2, { shopW: 1.6, winW: 1.25, w: f.long, plain: true }));
      else { k.wall(WALL, f, 0, f.long, FOOT, HEAD + 0.2, 0); k.block(BASE, f, 0, f.long, FOOT, 15.2, 0, 0.14); k.mould(STONE, f, 0, f.long, [[0.05, 22.15], [0.14, 22.3], [0.34, 22.42], [0.34, 22.6], [0, 22.66]]); }
    });
  }

  // ---------- Beams, frieze and cornice around everything ----------
  /** The profile above the columns, from [meters out] of the frieze. */
  const over = (d) => [[d - 0.3, HEAD], [d, HEAD], [d, HEAD + 0.26], [d + 0.05, HEAD + 0.27], [d + 0.05, HEAD + 0.58], [d + 0.16, HEAD + 0.66], [d + 0.16, HEAD + 0.74], [d, HEAD + 0.76], [d, 31.3], [d + 0.12, 31.42], [d + 0.2, 31.48], [d + 0.2, 31.78], [d + 0.72, 31.8], [d + 0.74, 32.08], [d + 0.82, 32.14], [d + 0.95, 32.4], [d + 0.95, TOP]];
  const brackets = (f, a, b, d) => k.row(STONE, f, a, b, 0.82, 0.3, 31.52, 31.79, d + 0.18, d + 0.62);
  const F = 0.44; sweep(STONE, line, [...over(F), [0, 32.75]]);
  sidesOf(line).forEach((f) => brackets(f, 0.1, f.long - 0.1, F));
  // The cornice comes forward over the four columns at the back.
  { const f = side([EAST + 0.62, -8.5], [EAST + 0.62, 8.5]), ends = [[EAST, -8.5], [EAST + 0.62, -8.5], [EAST + 0.62, 8.5], [EAST, 8.5]]; sweep(STONE, ends, [...over(0.5), [0, 32.75]]); brackets(f, 0, f.long, 0.5); }

  // ---------- The parapet ----------
  const SET = -0.2, THICK = -0.7;
  /** Balusters between two posts. */
  const rail = (f, a, b, z = 33.9) => { curb(STONE, f, a, b, 32.6, z, THICK, SET); curb(STONE, f, a, b, 35.0, 35.35, THICK - 0.05, SET + 0.05); const n = max(1, Math.round((b - a) / 0.36)); for (let i = 0; i < n; i++) { const [x, , y] = f.at(a + ((i + 0.5) * (b - a)) / n, 0, (SET + THICK) / 2); s.skin(STONE, [[0.12, z], [0.08, z + 0.12], [0.14, z + 0.4], [0.07, z + 0.85], [0.12, 35.0]].map(([r, y0]) => round(r, y0, 6, x, y)), { cap: false }); } };
  const solid = (f, a, b, top, out = SET, back = THICK) => { curb(STONE, f, a, b, 32.6, top - 0.3, back, out); curb(STONE, f, a - 0.06, b + 0.06, top - 0.3, top, back - 0.07, out + 0.1); };
  const post = (f, u, w = 1.2, top = 35.95) => solid(f, u - w / 2, u + w / 2, top, SET + 0.12, THICK - 0.12);
  for (const [f, spots, isS] of parapets) {
    const at = (u) => along(f, u), order = isS ? spots : [...spots].reverse(), u = (q) => (isS ? f.a[0] + q / LEAN : f.a[0] - q / LEAN);
    const tall = isS ? [32.65, 37.6, 42.95, 48.3, 53.6, 58.6] : [];
    for (let i = 0; i < order.length; i++) {
      const here = u(order[i]), next = order[i + 1];
      const inBlock = isS ? here > 32 && here < 59.4 : (here > 32 && here < 38.5) || (here > 51.8 && here < 57.8); if (!inBlock) post(f, order[i]);
      if (next === undefined) break;
      const half = (here + u(next)) / 2; if (isS ? half > 32.7 && half < 59.1 : (half > 33 && half < 38) || (half > 52.2 && half < 57.2)) continue;
      rail(f, order[i] + 0.6, next - 0.6);
    }
    rail(f, isS ? order.at(-1) + 0.6 : 0, isS ? f.long : order[0] - 0.6);
    if (isS) {
      // Toward Cornhill the middle has a plain high wall between posts, and it steps back over the three richer bays.
      for (const [a, b, back] of [[33.2, 37.2, 0], [38.2, 42.4, 1], [43.5, 47.8, 1], [48.8, 53.1, 1], [54.1, 58.1, 0]]) { solid(f, at(a) - 0.1, at(b) + 0.1, 36.85, back ? -1.1 : SET, back ? -1.9 : -1.0); if (back) { const c = (at(a) + at(b)) / 2; k.slab(STONE, f, oval(c, 35.0, 0.75, 0.95), -1.1, -0.9); garland(f, c - 1.7, c + 1.7, 35.9, 0.6, -1.12); } }
      for (const q of tall) post(f, at(q), 1.15, 37.6);
      for (const [a, b] of [[37.6, 53.6]]) curb(LEAD, f, at(a), at(b), 32.6, 33.6, -1.2, -0.25);
    } else for (const [a, b] of [[32.8, 38.3], [52.1, 57.6]]) {
      // Two large blocks toward Threadneedle Street, over the statues.
      const [p, q] = [at(b), at(a)]; solid(f, p, q, 37.3, 0.35, -1.0); k.row(STONE, f, p, q, 0.4, 0.2, 36.8, 37.0, 0.35, 0.5); for (const e of [p + 0.55, q - 0.55]) k.block(STONE, f, e - 0.5, e + 0.5, 32.7, 36.8, 0.3, 0.55); k.slab(STONE, f, oval((p + q) / 2, 34.9, 1.1, 0.95), 0.35, 0.5); garland(f, (p + q) / 2 - 1.4, (p + q) / 2 + 1.4, 36.2, 0.5, 0.36);
      for (const e of [p + 0.8, q - 0.8]) k.block(STONE, f, e - 0.7, e + 0.7, 37.3, 37.55, -0.85, 0.2);
    }
  }
  for (const w of [1, -1]) {
    // The two ends beside the portico, with a carved panel.
    const f = w > 0 ? side([WEST, wallAt(WEST)], [WEST, 13.4]) : side([WEST, -13.4], [WEST, -wallAt(WEST)]), c = w > 0 ? 0.75 : f.long - 0.75, i = w > 0 ? f.long - 0.65 : 0.65; post(f, c, 1.3); post(f, i, 1.1, 35.75); const [a, b] = [min(c, i) + 0.6, max(c, i) - 0.55]; solid(f, a, b, 35.3); const m = (a + b) / 2;
    for (const [x, y, p, q, t] of [[0, 34.5, 0.5, 0.26, 0.4], [-0.5, 34.8, 0.42, 0.14, -0.5], [0.45, 34.2, 0.45, 0.12, -0.6], [0.45, 34.85, 0.22, 0.18, 0]]) k.slab(STONE, f, oval(m + x * w, y, p, q, t * w), SET, SET + 0.2);
    // Around the rounded corner at the back, with a small gable over its middle.
    const bend = w > 0 ? north : south; sidesOf(bend).forEach((g, j) => { if (j === 3) { solid(g, -0.15, g.long + 0.15, 35.9); k.slab(STONE, g, [[-0.3, 35.9], [g.long + 0.3, 35.9], [g.long / 2, 36.6]], THICK, SET + 0.12); k.slab(STONE, g, oval(g.long / 2, 34.6, 0.6, 0.6), SET, SET + 0.15); } else if (j % 2 === 0) post(g, g.long / 2, g.long * 0.95); else rail(g, 0, g.long); });
    // Along the back, between the corner and the tower.
    const spots = [8.2, 13.5, 18.2, endV - 0.4].map((v) => mid + w * v), go = (a0, b0) => rail(E, min(a0, b0), max(a0, b0)); for (const p of spots.slice(1)) post(E, p); go(spots[0] + w * 0.6, spots[1] - w * 0.6); go(spots[1] + w * 0.6, spots[2] - w * 0.6);
    solid(E, min(mid + w * 3.6, spots[0]), max(mid + w * 3.6, spots[0]), 35.9, 0.1); k.slab(STONE, E, oval(mid + w * 5.7, 34.3, 0.95, 0.85), 0.1, 0.34); garland(E, mid + w * 5.7 - 1.3, mid + w * 5.7 + 1.3, 35.1, 1.3, 0.12);
    // A pinnacle at the end of a curling wall that climbs to the tower.
    const [x, , z] = E.at(spots[0], 0, -0.1); block(STONE, x - 0.75, x + 0.75, -z - 0.7, -z + 0.7, 32.6, 36.9); k.square(STONE, x, -z, [[0.85, 36.9], [0.85, 37.15], [0.6, 37.3], [0.52, 40.0], [0.72, 40.15], [0.72, 40.35], [0.42, 40.5]]); k.turned(STONE, x, -z, [[0.42, 40.5], [0.5, 40.9], [0.2, 41.25], [0.28, 41.5], [0.08, 41.8], [0.02, 42.35]], 8);
    const curl = [[3.6, 35.9], [7.5, 35.9], [7.5, 36.15], [6.6, 36.3], [5.6, 36.8], [4.8, 37.6], [4.3, 38.7], [3.6, 38.9]].map(([v, y]) => [mid + w * v, y]); k.slab(STONE, E, w > 0 ? curl : curl.reverse(), -0.6, 0);
  }

  // ---------- Roofs behind the parapet, and the attic ----------
  const DECK = 33.55, FLAT = 40.85, attic = (u) => 18.9 + SPREAD * (u - 45), court = box(76.8, 82.3, -6.3, 6.3);
  const half = [[20, 12.5], [20, attic(20)]], back = [...arc(86.4, 23.4, 3.75, 180, 270, 6).map(([u, v]) => [u, v]), ...arc(86.4, 9.4, 3.3, 90, 180, 6)];
  // Counterclockwise seen from above: the south side first.
  const outer = [[13.3, -12.5], ...flip([...half].reverse()).reverse().map((p) => p), ...[]];
  outer.length = 0; outer.push([13.3, -12.5], [20, -12.5], [20, -attic(20)], ...back.map(([u, v]) => [u, -v]), [76.8, -9.4], [76.8, 9.4], ...[...back].reverse(), [20, attic(20)], [20, 12.5], [13.3, 12.5]);
  lid(PAVE, plan.map(([u, v]) => [u === WEST ? u + 0.3 : u, v * 0.985]), DECK, [court.map((p) => [...p])]);
  // The small court behind the tower goes down further.
  for (const f of [side([82.3, 6.3], [82.3, -6.3]), side([76.8, 6.3], [82.3, 6.3]), side([82.3, -6.3], [76.8, -6.3])]) { const holes = f.long > 8 ? [] : [1.4, 4.0].map((u) => ({ u0: u - 0.5, u1: u + 0.5, y0: 30.6, y1: 32.6, deep: 0.2, side: STONE, fill: sash(f, 2, 3) })); k.wall(WALL, f, 0, f.long, 30, DECK, 0, holes); }
  k.lid(PAVE, court, 30); s.skin(GREEN, [[0, 30.2], [0, 30.5], [1.0, 31.35]].map(([e, z]) => lift(box(78.0 + e, 81.6 - e, -2 + e, 2 - e), z)));
  k.pane(WALL, side([76.8, -6.3], [76.8, 6.3]), 0, 12.6, 30, DECK, 0);
  const small = (f, u, w, y0, y1) => { for (const [a, b, c, d] of [[u - w / 2 - 0.2, u - w / 2, y0, y1], [u + w / 2, u + w / 2 + 0.2, y0, y1], [u - w / 2 - 0.25, u + w / 2 + 0.25, y1, y1 + 0.22], [u - w / 2 - 0.25, u + w / 2 + 0.25, y0 - 0.16, y0]]) k.block(STONE, f, a, b, c, d, 0, 0.09); return { u0: u - w / 2, u1: u + w / 2, y0, y1, deep: 0.22, side: STONE, fill: sash(f, 2, y1 - y0 > 1.5 ? 4 : 2, 0.05) }; };
  const loop = [...outer, outer[0]], strips = sidesOf(loop);
  strips.forEach((f) => {
    const long = f.long, bent = long < 1.2, holes = [], [a, b] = [f.a, f.b], isSide = abs(a[0] - b[0]) > 40, inner = abs(a[0] - 76.8) < 0.01 && abs(b[0] - 76.8) < 0.01, end = a[0] === 86.4 && b[0] === 86.4;
    if (isSide) {
      const n = 24, step = long / n; for (let i = 0; i < n; i++) { const u = (i + 0.5) * step; holes.push(small(f, u, 0.95, 34.5, 36.8), small(f, u, 0.95, 38.1, 39.2)); }
      for (let i = 0; i <= n; i++) { const u = min(long - 0.3, max(0.3, i * step)); k.block(STONE, f, u - 0.28, u + 0.28, DECK, 39.7, 0, 0.12); curb(STONE, f, u - 0.32, u + 0.32, 41.1, 41.35, -0.45, 0.1); }
    }
    if (inner) for (const u of [2.2, 5.2, 9.4, 13.6, 16.6]) holes.push(small(f, u, 0.95, 34.5, 36.6), small(f, u, 0.95, 38.1, 39.2));
    if (end) { holes.push(small(f, long / 2, 0.95, 34.5, 36.6), small(f, long / 2, 0.95, 38.1, 39.2)); for (const u of [0.35, long / 2 - 1.5, long / 2 + 1.5, long - 0.35]) k.block(STONE, f, u - 0.3, u + 0.3, DECK, 39.7, 0, 0.1); }
    k.wall(WALL, f, 0, long, DECK, 41.1, 0, holes);
    // The back of the low wall around the roof.
    if (!bent || a[0] > 80) s.quad(STONE, f.at(long, FLAT, -0.35), f.at(0, FLAT, -0.35), f.at(0, 41.1, -0.35), f.at(long, 41.1, -0.35));
  });
  sweep(STONE, loop, [[0, 39.7], [0.1, 39.8], [0.34, 39.95], [0.34, 40.12], [0, 40.2]]); sweep(STONE, loop, [[0.06, 41.0], [0.06, 41.15], [-0.36, 41.15]]);
  lid(ROOF, outer, FLAT);
  const urn = (u, v, z, h, m = STONE) => { const q = h / 2; block(m, u - q * 0.24, u + q * 0.24, v - q * 0.24, v + q * 0.24, z, z + h * 0.16); k.turned(m, u, v, [[0.09, 0.16], [0.07, 0.22], [0.2, 0.34], [0.23, 0.5], [0.12, 0.6], [0.17, 0.66], [0.1, 0.78], [0.06, 0.9], [0.01, 1]].map(([r, y]) => [r * h * 0.8, z + y * h]), 10); };
  for (const w of [1, -1]) for (const [u, v] of [[82.5, 23.0], [86.1, 19.3], [86.1, 13.0], [82.9, 9.7]]) urn(u, w * v, 41.15, 1.5);
  // The west face over the portico: four chimneys, with a blind arch between each pair.
  {
    const f = side([13.3, 12.5], [13.3, -12.5]), c = 12.5;
    for (const w of [1, -1]) {
      for (const [v0, v1] of [[6.2, 8.1], [10.7, 12.6]]) for (const [u0, u1, up] of [[13.05, 15.1, 42.35], ...(v0 > 9 ? [[18.0, 19.6, 42.3]] : [])]) { const [p, q] = w > 0 ? [v0, v1] : [-v1, -v0]; block(STONE, u0, u1, p, q, DECK, up - 0.35); block(STONE, u0 - 0.14, u1 + 0.14, p - 0.14, q + 0.14, up - 0.35, up - 0.12); block(STONE, u0 - 0.05, u1 + 0.05, p - 0.05, q + 0.05, up - 0.12, up); block(STONE, u0 - 0.12, u1, p - 0.12, q + 0.12, 40.55, 40.85); }
      const m = c - w * 9.4; band(STONE, f, [m, 38.6], 0.95, 1.15, 0, 0.1); k.slab(BASE, f, [[m - 0.95, 37], [m + 0.95, 37], ...arc(m, 38.6, 0.95, 0, 180, 12)], 0, 0.02); curb(STONE, f, m - 1.3, m + 1.3, 41.1, 41.5, -0.5, 0.05); for (const e of [-1, 1]) k.slab(STONE, f, oval(m + e * 0.35, 41.6, 0.36, 0.2), -0.35, -0.05);
    }
    k.block(STONE, f, c - 5.9, c + 5.9, 41.1, 41.3, -0.5, 0.08); for (const v of [-3, 3]) curb(STONE, f, c + v - 0.6, c + v + 0.6, 41.3, 41.5, -0.5, 0.12);
  }

  // ---------- The two glass roofs ----------
  /** A roof like a cushion: steep sides that curve in, and a flat arch across the top. */
  const cushion = (u0, u1, half, side_, top, edge, mats, ribs, z0 = FLAT) => {
    const at = side_.map(([e, z]) => lift(box(u0 + e, u1 - e, -half + e, half - e), z)); s.skin(mats[0], [lift(box(u0, u1, -half, half), z0), ...at], { cap: false });
    const [e, z] = side_.at(-1), h = half - e, a = u0 + e, b = u1 - e, n = 12, y = (v) => z + (top - z) * (1 - (v / h) ** 2);
    for (let i = 0; i < n; i++) { const v0 = mix(-h, h, i / n), v1 = mix(-h, h, (i + 1) / n), m = abs((v0 + v1) / 2) < edge ? mats[1] : mats[2]; quad(m, [a, v0, y(v0)], [b, v0, y(v0)], [b, v1, y(v1)], [a, v1, y(v1)]); tri(mats[0], [b, v0, y(v0)], [b, v0, z], [b, v1, y(v1)]); tri(mats[0], [b, v0, z], [b, v1, z], [b, v1, y(v1)]); tri(mats[0], [a, v0, y(v0)], [a, v1, y(v1)], [a, v0, z]); tri(mats[0], [a, v0, z], [a, v1, y(v1)], [a, v1, z]); }
    const count = Math.round((u1 - u0 - 2 * e) / ribs), path = [[half + 0.04, z0], ...side_.map(([d, q]) => [half - d + 0.05, q + 0.03]), ...[0.66, 0.33, 0].map((t) => [h * t, y(h * t) + 0.05])];
    for (let i = 0; i <= count; i++) { const u = mix(a, b, i / count); for (const w of [1, -1]) for (let j = 0; j + 1 < path.length; j++) bar(RIB, [u, w * path[j][0], path[j][1]], [u, w * path[j + 1][0], path[j + 1][1]], 0.09); }
    const across = Math.round((2 * h) / ribs); for (let i = 0; i <= across; i++) { const v = mix(-h, h, i / across); for (const [p, w] of [[u0, 1], [u1, -1]]) for (let j = 0; j < side_.length; j++) { const q = j ? side_[j - 1] : [0, z0], r = side_[j]; bar(RIB, [p + w * (q[0] - 0.04), v, q[1]], [p + w * (r[0] - 0.04), v, r[1] + 0.02], 0.09); } }
    for (const v of [-edge, edge, -h, h]) bar(RIB, [a, v, y(v) + 0.05], [b, v, y(v) + 0.05], 0.2, 0.14);
  };
  cushion(26.5, 63.4, 9.75, [[0.05, 41.4], [0.25, 42.3], [0.8, 43.3], [1.7, 44.1], [3.0, 44.6]], 45.5, 2.3, [GREEN, GREEN, PANEL], 1.25);
  cushion(64.9, 75.6, 9.75, [[0.05, 41.4], [0.25, 42.1], [0.8, 42.8], [1.8, 43.25]], 44.1, 8, [DARKLEAD, RIB, RIB], 1.5);
  k.turned(GOLD, 27.6, 0, [[0.12, 45.3], [0.1, 46.0], [0.25, 46.2], [0.02, 46.6]], 8);

  // ---------- The portico ----------
  const PV = 13.5, FLOOR = 16.65, COLS = [1.84, 5.52, 9.2, 12.88], FRONT = 1.15, SECOND = 4.95, REAR = 8.75;
  for (const w of [1, -1]) for (const v of COLS) { column(FRONT, w * v, 0.65, FLOOR, 30); if (v > 5 && v < 6 || v > 12) { column(SECOND, w * v, 0.63, FLOOR, 18); const f = side([REAR, 20], [REAR, -20]); pilaster(f, 20 - w * v, 1.25, 0.3, FLOOR - 0.1); } }
  // Floor, steps, and the two blocks beside the steps.
  block(PAVE, 0.4, 15.7, -11.8, 11.8, FOOT, FLOOR); for (let i = 1; i < 11; i++) block(PAVE, 0.4 - i * 0.4, 0.9 - i * 0.4 + 0.4, -11.8, 11.8, FOOT, FLOOR - i * 0.168);
  for (const w of [1, -1]) { const [a, b] = w > 0 ? [11.75, 14.1] : [-14.1, -11.75]; block(BASE, -0.4, REAR + 0.1, a, b, FOOT, FLOOR); block(BASE, -4.0, -0.4, a + (w > 0 ? 0 : 1.6), b - (w > 0 ? 1.6 : 0), FOOT, 15.7); block(BASE, 2.3, REAR, w > 0 ? 13.4 : -13.9, w > 0 ? 13.9 : -13.4, FLOOR, LOW); }
  // The beams: around the outside with frieze and cornice, and across to the wall behind.
  const ring = [[WEST + 0.6, PV], [0.55, PV], [0.55, -PV], [WEST + 0.6, -PV]]; sweep(STONE, ring, [...over(0), [-0.3, 32.6]]); sidesOf(ring).forEach((f) => brackets(f, 0, f.long, 0));
  block(STONE, 0.56, 1.75, -PV + 0.01, PV - 0.01, HEAD, 31.0); for (const v of [-12.88, -5.52, 5.52, 12.88]) block(STONE, 1.7, REAR, v - 0.6, v + 0.6, HEAD, 31.0);
  // Rounded ceilings between the beams.
  for (const [c, r, y] of [[-9.2, 3.08, 30.95], [0, 4.92, 30.95], [9.2, 3.08, 30.95]]) {
    const n = 14, p = arc(c, y, r, 0, 180, n), rise = r > 4 ? 0.85 : 0.68, q = p.map(([v, z]) => [v, y + (z - y) * rise]);
    for (let i = 0; i < n; i++) quad(STONE, [REAR, ...q[i]], [1.7, ...q[i]], [1.7, ...q[i + 1]], [REAR, ...q[i + 1]]);
    for (const u of [3.6, 6.8]) for (let i = 0; i < n; i++) { const g = ([v, z]) => [c + (v - c) * 0.96, y + (z - y) * 0.96]; quad(COLUMN, [u + 0.3, ...g(q[i])], [u - 0.3, ...g(q[i])], [u - 0.3, ...g(q[i + 1])], [u + 0.3, ...g(q[i + 1])]); }
  }
  // Words on the frieze, in gold.
  {
    const f = side([0.55, PV], [0.55, -PV]), wide = (c) => max(0, ...LETTERS[c].flat().filter((_, i) => i % 2 === 0)), words = "ANNO·ELIZABETHAE·R·XIII·CONDITVM·ANNO·VICTORIAE·R·VIII·RESTAVRATVM", gap = 1.8, size = 0.5, q = size / 6, all = [...words].reduce((t, c) => t + wide(c) + gap, -gap), stretch = 23.6 / (all * q); let x = PV - 11.8;
    for (const c of words) {
      for (const l of LETTERS[c]) for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, e, g] = l.slice(i, i + 4), p = [x + a * q * stretch, 30.72 + b * q], r = [x + e * q * stretch, 30.72 + g * q], z = hypot(r[0] - p[0], r[1] - p[1]), n = [(-(r[1] - p[1]) / z) * 0.036, ((r[0] - p[0]) / z) * 0.036]; s.quad(GOLD, f.at(p[0] + n[0], p[1] + n[1], 0.03), f.at(p[0] - n[0], p[1] - n[1], 0.03), f.at(r[0] - n[0], r[1] - n[1], 0.03), f.at(r[0] + n[0], r[1] + n[1], 0.03)); }
      x += (wide(c) + gap) * q * stretch;
    }
  }
  // The gable: a field set back, thick sloping ledges with brackets, and a low roof.
  const TIP = 14.3, PEAK = 37.9, FIELD = 0.95, slope = (PEAK - TOP) / TIP;
  {
    const f = side([FIELD, TIP], [FIELD, -TIP]); k.slab(STONE, f, [[0.6, TOP - 0.1], [2 * TIP - 0.6, TOP - 0.1], [TIP, PEAK - 0.35]], -0.4, 0);
    for (const e of [1, -1]) {
      const at = (t, u, down) => [u, e * TIP * (1 - t), TOP + t * (PEAK - TOP) - down], put = (m, ...q) => quad(m, ...(e > 0 ? q : q.reverse())), prof = [[-0.4, 0], [-0.4, 0.12], [-0.27, 0.4], [-0.2, 0.44], [-0.18, 0.72], [0.36, 0.75], [0.36, 1.02], [0.6, 1.1], [0.78, 1.26], [0.95, 1.28]];
      for (let i = 0; i + 1 < prof.length; i++) { const [u, d] = prof[i], [x, g] = prof[i + 1], t0 = (z) => min(0.9, z / (PEAK - TOP)); put(STONE, at(t0(g), x, g), at(1, x, g), at(1, u, d), at(t0(d), u, d)); }
      for (let i = 2; i < 17; i++) { const t = i / 17, a = at(t, -0.05, 0.86), b = at(t, 0.36, 0.86); bar(STONE, a, b, 0.3, 0.24); }
      // The roof behind is a little lower than its stone edge.
      put(LEAD, at(0, -0.4, 0), at(1, -0.4, 0), at(1, 0.9, 0), at(0, 0.9, 0)); put(LEAD, [0.9, e * TIP, 32.95], [0.9, 0, 37.45], [13.4, 0, 37.45], [13.4, e * TIP, 32.95]); put(LEAD, [WEST, e * TIP, TOP], [0.9, e * TIP, TOP], [0.9, e * TIP, 32.95], [WEST, e * TIP, 32.95]);
      put(STONE, [0.9, e * TIP, TOP], [0.9, 0, PEAK], [0.9, 0, 37.45], [0.9, e * TIP, TOP - 0.45].map((v, i) => (i === 2 ? TOP : v)));
      for (let u = 2; u < 13; u += 0.75) bar(LEAD, [u, e * (TIP - 0.1), 33.02], [u, 0, 37.49], 0.07);
    }
    // Commerce in the middle, and merchants from many countries on both sides. Each entry has a place, a height and a pose.
    const FLOORT = TOP + 0.05, U = 0.45; block(STONE, 0.05, FIELD, -1.85, 1.75, FLOORT, 33.35); block(STONE, 0.05, FIELD, -1.0, 1.0, 33.35, 33.75); block(STONE, 0.15, FIELD, 1.75, 2.75, FLOORT, 33.0); block(STONE, 0.15, FIELD, -3.4, -1.85, FLOORT, 33.0);
    figure(U, 0, 33.75, 2.75, PI); bar(COLUMN, [U - 0.2, 0.45, 35.7], [U - 0.15, 0.75, 36.4], 0.16); bar(COLUMN, [U - 0.2, 0.62, 33.8], [U - 0.15, 0.75, 36.5], 0.09); k.slab(COLUMN, side([0.5, TIP], [0.5, -TIP]), oval(TIP - 0.45, 34.4, 0.28, 0.6, 0.2), 0, 0.2);
    for (const [v, h, z = 0] of [[1.55, 2.25, 0.45], [2.05, 2.2, 0.45], [2.45, 2.15, 0.45], [3.25, 2.2], [3.65, 2.3], [4.35, 2.1], [-1.65, 2.25, 0.45], [-2.05, 2.1, 0.45], [-2.85, 2.05, 0.45], [-3.75, 2.05], [-4.35, 1.95]]) figure(U, v, FLOORT + z, h, PI + (v > 0 ? 0.35 : -0.35));
    // Two people sit, one bends, one kneels and one lies beside a ship's prow.
    const low = (v, h, turn) => { figure(U + 0.05, v, FLOORT + h * 0.18, h * 0.95, PI + turn, { arms: 1 }); k.turned(COLUMN, U - 0.1, v - 0.3 * Math.sign(turn || 1), [[h * 0.24, FLOORT], [h * 0.2, FLOORT + h * 0.35], [0.05, FLOORT + h * 0.42]], 8); };
    low(5.5, 1.5, 0.6); low(6.55, 1.3, -0.6); low(-3.95, 1.15, 0.5); low(-6.85, 1.3, 0.5); figure(U, -5.35, FLOORT, 1.6, PI - 0.9, { lean: 0.7 });
    k.slab(COLUMN, side([0.6, TIP], [0.6, -TIP]), oval(TIP - 8.9, FLOORT + 0.3, 1.1, 0.3, 0.05), 0, 0.45); k.turned(COLUMN, U, 10.0, [[0.05, FLOORT + 0.3], [0.2, FLOORT + 0.4], [0.16, FLOORT + 0.62], [0.02, FLOORT + 0.7]], 8); bar(COLUMN, [U, 7.75, FLOORT], [U, 7.45, FLOORT + 0.95], 0.2);
    for (const [v, r, h] of [[-7.55, 0.26, 0.95], [-8.25, 0.34, 0.75], [-8.95, 0.3, 0.45], [-9.6, 0.3, 0.38]]) k.turned(COLUMN, U, v, [[r * 0.6, FLOORT], [r, FLOORT + h * 0.45], [r * 0.6, FLOORT + h * 0.8], [r * 0.75, FLOORT + h]], 10);
  }
  // The flagpole.
  k.turned(COLUMN, 5.6, 0, [[0.13, 37.2], [0.12, 41.5], [0.07, 49.2], [0.13, 49.3], [0.02, 49.5]], 8); for (const [u, v] of [[4.2, 1.2], [4.2, -1.2], [7, 1.2], [7, -1.2]]) bar(BLACK, [5.6, 0, 41], [u, v, 37.2], 0.03);

  // ---------- The wall inside the portico ----------
  {
    const f = side([REAR, 20], [REAR, -20]), at = (v) => 20 - v, HIGH = 36.0, holes = [];
    for (const w of [1, -1]) {
      const c = at(w * 9.1), r = 2.35, spring = 25.0, inside = side([REAR + 0.95, 20], [REAR + 0.95, -20]);
      holes.push({ u0: c - r, u1: c + r, y0: FLOOR, y1: spring + r, arch: true, deep: 0.95, side: STONE });
      band(STONE, f, [c, spring], r, 2.98, 0, 0.16, 0, 180, 18); for (let i = 0; i < 7; i++) { const a = ((15 + i * 25) * PI) / 180; disc(COLUMN, f, [c + 2.66 * cos(a), spring + 2.66 * sin(a)], 0.17, 0.16, 0.24, 8); }
      k.slab(STONE, f, oval(c, 28.35, 0.55, 0.5), 0, 0.35); swag(f, c - 2.55, c + 2.55, 29.75, 0.75, 2.1);
      // A round window over an arched pair, narrow lights beside the columns, and a tall door.
      const g = inside, door = { u0: c - 1.18, u1: c + 1.18, y0: FLOOR, y1: 20.65, deep: 0.5, side: STONE, fill: (h, e) => { k.pane(BLACK, g, h.u0, h.u1, h.y0, h.y1, e); for (const u of [c - 0.55, c + 0.55]) for (const [a, b] of [[FLOOR + 0.9, 18.9], [19.1, 20.4]]) k.pane(GLASS, g, u - 0.38, u + 0.38, a, b, e + 0.03); } };
      const pair = [-0.58, 0.58].map((d) => ({ u0: c + d - 0.52, u1: c + d + 0.52, y0: 21.1, y1: 23.7, arch: true, deep: 0.25, side: CREAM, fill: sash(g, 2, 3, 0.05) })), slits = [-1.92, 1.92].flatMap((d) => [[18.5, 20.8], [21.1, 23.35]].map(([y0, y1]) => ({ u0: c + d - 0.22, u1: c + d + 0.22, y0, y1, deep: 0.25, side: CREAM, fill: sash(g, 1, 2, 0.05) }))), eye = { u0: c - 1.12, u1: c + 1.12, y0: 24.75, y1: 26.95, deep: 0.01, side: STONE };
      k.wall(STONE, g, c - r - 0.02, c + r + 0.02, FLOOR, 27.4, 0, [door, ...pair, ...slits, eye]); k.pane(STONE, g, eye.u0, eye.u1, eye.y0, eye.y1, -0.02); disc(GLASS, g, [c, 25.85], 1.08, -0.1, 0.03, 28);
      k.hoop(CREAM, g, [c, 25.85], [[1.12, 0], [1.12, 0.09], [0.98, 0.09], [0.98, 0.03]], 28); k.hoop(CREAM, g, [c, 25.85], [[0.5, 0.06], [0.4, 0.06]], 20); for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2, p = [c + 0.45 * cos(a), 25.85 + 0.45 * sin(a)], q = [c + cos(a), 25.85 + sin(a)], n = [-sin(a) * 0.04, cos(a) * 0.04]; s.quad(CREAM, g.at(p[0] - n[0], p[1] - n[1], 0.06), g.at(q[0] - n[0], q[1] - n[1], 0.06), g.at(q[0] + n[0], q[1] + n[1], 0.06), g.at(p[0] + n[0], p[1] + n[1], 0.06)); }
      k.block(CREAM, g, c - 1.18, c + 1.18, 20.65, 21.1, 0, 0.12); k.mould(STONE, g, c - r, c + r, [[0, 23.95], [0.2, 24.05], [0.2, 24.3], [0.4, 24.5], [0.4, 24.68], [0, 24.75]]);
      for (const d of [-1.44, 1.44]) { const [x, , z] = g.at(c + d, 0, 0.12); block(STONE, x - 0.4, x + 0.3, -z - 0.36, -z + 0.36, FLOOR, 18.3); k.turned(COLUMN, x, -z, [[0.3, 18.3], [0.3, 18.42], [0.21, 18.5], [0.19, 23.4], [0.24, 23.5]], 12); block(COLUMN, x - 0.28, x + 0.28, -z - 0.32, -z + 0.32, 23.5, 23.75); }
      for (const [a, b] of [[c - 3.05, c - r], [c + r, c + 3.05]]) { courses(f, a, b, LOW + 0.2, spring - 0.45, 0.1); k.block(STONE, f, a, b, spring - 0.42, spring, 0, 0.22); k.block(BASE, f, a, b, FLOOR, LOW, 0, 0.12); }
    }
    // The middle: a wide recess, an arch, and at the end of a short passage the iron gates between two lamps.
    const wide = 4.3, deep = 1.4, g = side([REAR + deep, 20], [REAR + deep, -20]), c = 20, r = 2.25, spring = 24.85;
    holes.push({ u0: c - wide, u1: c + wide, y0: FLOOR, y1: 31.2, deep, side: STONE });
    k.wall(WALL, f, 5.5, 34.5, FLOOR, 31.2, 0, holes); k.pane(WALL, f, 5.5, 34.5, 31.2, HIGH, 0);
    k.wall(WALL, g, c - wide, c + wide, FLOOR, 31.2, 0, [{ u0: c - r, u1: c + r, y0: FLOOR, y1: spring + r, arch: true, deep: 1.9, side: STONE }]);
    band(STONE, g, [c, spring], r, r + 0.55, 0, 0.18, 0, 180, 18); swag(g, c - 3.2, c + 3.2, 30.0, 0.95, 2.4); k.slab(STONE, g, oval(c, 28.3, 0.7, 0.8), 0, 0.3);
    for (const [a, b] of [[c - wide, c - r], [c + r, c + wide]]) { courses(g, a, b, LOW + 0.2, spring - 0.45, 0.12, (y) => false); k.block(STONE, g, a, b, spring - 0.42, spring, 0, 0.26); k.block(BASE, g, a, b, FLOOR, LOW, 0, 0.14); const m = (a + b) / 2; k.block(BLACK, g, m - 0.28, m + 0.28, 18.9, 20.4, 0.1, 0.14); }
    // A carved half-round over a beam, and the passage below it.
    const h = side([REAR + deep + 1.9, 20], [REAR + deep + 1.9, -20]), end = side([15.7, 20], [15.7, -20]), GATE = 1.22; k.pane(STONE, h, c - r, c + r, 23.75, spring + r, 0); k.block(STONE, h, c - r, c + r, 23.75, 24.7, 0, 0.22);
    for (const e of [-1, 1]) { k.slab(COLUMN, h, oval(c + e * 0.85, 25.35, 0.75, 0.4, e * 0.35), 0, 0.3); k.slab(COLUMN, h, oval(c + e * 1.35, 25.75, 0.28, 0.32), 0, 0.36); } k.slab(COLUMN, h, oval(c, 25.7, 0.42, 0.6), 0, 0.3);
    for (const w of [1, -1]) { const a = [REAR + deep + 1.85, w * (r - 0.01)], b = [15.7, w * (r - 0.01)]; k.pane(WALL, w > 0 ? side(a, b) : side(b, a), 0, 3.7, FLOOR, 23.8, 0); }
    quad(STONE, [15.7, -r, 23.76], [12, -r, 23.76], [12, r, 23.76], [15.7, r, 23.76]);
    k.wall(WALL, end, c - r, c + r, FLOOR, 23.8, 0, [{ u0: c - GATE, u1: c + GATE, y0: FLOOR, y1: 23.2, arch: true, deep: 0.35, side: STONE, fill: (q, e) => { k.pane(GLASS, end, q.u0, q.u1, q.y0, q.y1, e); const top = q.y1 - GATE; for (let i = 0; i <= 14; i++) { const u = mix(q.u0 + 0.05, q.u1 - 0.05, i / 14), w = i % 7 ? 0.022 : 0.07; k.pane(BLACK, end, u - w, u + w, q.y0, top + sqrt(max(0, GATE * GATE - (u - c) ** 2)), e + 0.08); } for (const y of [q.y0 + 0.1, 17.7, 18.9, top - 0.1, top + 0.05]) k.pane(BLACK, end, q.u0, q.u1, y, y + 0.1, e + 0.09); for (const x of [0.35, 0.72, 1.1]) k.hoop(BLACK, end, [c, top], [[x, e + 0.09], [x - 0.07, e + 0.09]], 18, 0, 0.5); k.hoop(GOLD, end, [c, top + 0.55], [[0.3, e + 0.12], [0.23, e + 0.12]], 14); for (const e2 of [-0.5, 0.5]) disc(GOLD, end, [c + e2, 18.3], 0.16, e + 0.08, e + 0.13, 12); } }]);
    for (const w of [-1, 1]) { const [x, , z] = end.at(c + w * 1.55, 0, 0.5); bar(LOUVRE, [15.7, -z, 19.2], [x, -z, 19.35], 0.08); k.square(LAMP, x, -z, [[0.12, 19.45], [0.2, 20.0]]); k.square(LOUVRE, x, -z, [[0.24, 20.0], [0.2, 20.1], [0.06, 20.35], [0.02, 20.5]]); }
  }

  // ---------- The tower ----------
  const CU = 86.6, tower = box(82.5, 90.55, -3.7, 3.7), faces = sidesOf([...tower, tower[0]]), SHELF = 45.1;
  faces.forEach((f, i) => {
    const c = f.long / 2, east = i === 1, west = i === 3, r = east ? 1.05 : 0.95, spring = east ? 40.7 : 40.4, low = east ? 36.9 : 36.2, foot = east ? 32.5 : west ? 30 : DECK;
    k.wall(WALL, f, 0, f.long, foot, 43.9, 0, [{ u0: c - r, u1: c + r, y0: low, y1: spring + r, arch: true, deep: east ? 1.0 : 0.45, side: STONE, fill: (h, e) => { k.pane(east ? STONE : LOUVRE, f, h.u0, h.u1, h.y0, h.y1, e); if (!east) for (let y = low + 0.25; y < spring + r - 0.3; y += 0.32) { const w = y > spring ? sqrt(max(0, r * r - (y - spring) ** 2)) : r; k.block(LOUVRE, f, c - w, c + w, y, y + 0.07, e, e + 0.16); } } }]);
    band(STONE, f, [c, spring], r, r + 0.32, 0, 0.14); wedges(f, c, spring, r + 0.32, 0.55, 0.07); for (const e of [-1, 1]) { k.block(STONE, f, c + e * (r + 0.16) - 0.16, c + e * (r + 0.16) + 0.16, low, spring, 0, 0.14); const a = c + e * (r + 0.32), b = c + e * (f.long / 2 - 1.15); courses(f, min(a, b), max(a, b), max(low, 36.2), spring, 0.07); }
    k.block(STONE, f, c - r - 0.5, c + r + 0.5, low - 0.35, low, 0, 0.45); if (east) for (const e of [-1, 1]) k.block(STONE, f, c + e * 1.15 - 0.22, c + e * 1.15 + 0.22, low - 1.1, low - 0.35, 0, 0.4);
    // Broad pillars at the corners.
    for (const u of [0.62, f.long - 0.62]) { k.block(STONE, f, u - 0.62, u + 0.62, foot, 35.9, 0, 0.3); k.block(STONE, f, u - 0.72, u + 0.72, 35.9, 36.2, 0, 0.42); k.block(COLUMN, f, u - 0.55, u + 0.55, 36.2, 42.6, 0, 0.26); k.block(COLUMN, f, u - 0.58, u + 0.58, 42.6, 43.55, 0, 0.3); for (const e of [-0.3, 0, 0.3]) k.block(COLUMN, f, u + e - 0.11, u + e + 0.11, 42.7, 43.2, 0.3, 0.42); for (const e of [-0.5, 0.5]) disc(COLUMN, f, [u + e, 43.3], 0.17, 0.2, 0.46, 8); k.block(COLUMN, f, u - 0.75, u + 0.75, 43.55, 43.72, 0, 0.45); }
    if (east) { const [x, , z] = f.at(c, 0, -0.35); figure(x, -z, low, 4.2, 0); k.slab(STONE, f, oval(c, 34.4, 1.15, 0.8), 0, 0.3); }
  });
  k.ledge(STONE, tower, [[0.2, 43.7], [0.3, 43.72], [0.3, 44.3], [0.42, 44.4], [0.5, 44.62], [0.75, 44.66], [0.85, 44.95], [0.85, SHELF], [0, 45.2]]); faces.forEach((f) => k.row(STONE, f, -0.3, f.long + 0.3, 0.5, 0.2, 44.42, 44.63, 0.4, 0.68)); lid(LEAD, tower, 45.19);
  // The clock stage, with two urns at each corner.
  const square = (r, z) => lift(box(CU - r, CU + r, -r, r), z), cut = (r, c) => [[r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c], [-r + c, -r], [r - c, -r]].map(([u, v]) => [CU + u, v]);
  s.skin(WALL, [square(2.95, SHELF), square(2.95, 50.7)], { cap: false });
  sidesOf([...box(CU - 3.25, CU + 3.25, -3.25, 3.25), [CU - 3.25, -3.25]]).forEach((f) => {
    const c = 3.25, y = 48.5; k.block(WALL, f, c - 2.24, c + 2.24, SHELF, 50.7, -0.6, 0); k.mould(STONE, f, c - 2.24, c - 1.7, [[0, 48.6], [0.16, 48.72], [0.16, 48.86], [0, 48.9]]); k.mould(STONE, f, c + 1.7, c + 2.24, [[0, 48.6], [0.16, 48.72], [0.16, 48.86], [0, 48.9]]);
    band(STONE, f, [c, y], 1.5, 1.72, 0, 0.1, 0, 360, 28); band(DARKLEAD, f, [c, y + 0.1], 1.72, 1.92, 0, 0.32, 0, 180, 18); disc(BLACK, f, [c, y], 1.5, 0, 0.04, 28); k.hoop(GOLD, f, [c, y], [[1.46, 0.06], [1.4, 0.06]], 28); k.hoop(GOLD, f, [c, y], [[0.95, 0.06], [0.91, 0.06]], 24);
    const hand = (turn, from, to, w, m = GOLD) => { const a = (turn * PI) / 180, p = (q, j) => f.at(c + q * sin(a) + j * cos(a), y + q * cos(a) - j * sin(a), 0.08); s.quad(m, p(from, -w), p(from, w), p(to, w), p(to, -w)); s.quad(m, p(to, -w), p(to, w), p(from, w), p(from, -w)); };
    for (let i = 0; i < 12; i++) hand(i * 30, 1.0, 1.36, i % 3 ? 0.06 : 0.09); hand(305, -0.2, 0.85, 0.06); hand(60, -0.25, 1.25, 0.04);
    for (const u of [0.15, 6.35]) { const [x, , z] = f.at(u, 0, 0.45); block(STONE, x - 0.42, x + 0.42, -z - 0.42, -z + 0.42, SHELF, 46.6); urn(x, -z, 46.6, 1.85); }
  });
  s.skin(STONE, [[2.95, 50.6], [3.15, 50.75], [3.15, 51.05], [2.95, 51.15], [2.95, 51.7]].map(([r, z]) => lift(cut(r, 0.9), z)));
  // The open stage: narrow openings, and columns in pairs set across the corners.
  const eight = cut(2.3, 0.85); sidesOf([...eight, eight[0]]).forEach((f) => {
    const c = f.long / 2, broad = f.long > 2; k.wall(STONE, f, 0, f.long, 51.7, 58.6, 0, broad ? [{ u0: c - 0.45, u1: c + 0.45, y0: 52.95, y1: 57.05, arch: true, deep: 0.4, side: STONE, fill: (h, e) => k.pane(BLACK, f, h.u0, h.u1, h.y0, h.y1, e) }, { u0: c - 0.45, u1: c + 0.45, y0: 52.6, y1: 52.95, deep: 0.4, side: STONE, fill: (h, e) => k.pane(BLACK, f, h.u0, h.u1, h.y0, h.y1, e) }] : []);
    if (broad) { band(COLUMN, f, [c, 56.6], 0.47, 0.72, 0, 0.12, 0, 180, 10); for (const e of [-1, 1]) k.block(COLUMN, f, c + e * 0.6 - 0.12, c + e * 0.6 + 0.12, 52.5, 56.6, 0, 0.12); k.block(COLUMN, f, c - 0.8, c + 0.8, 52.3, 52.5, 0, 0.18); k.block(COLUMN, f, c - 0.7, c + 0.7, 57.6, 58.2, 0, 0.08); }
  });
  for (const a of [1, -1]) for (const b of [1, -1]) for (const [p, q] of [[1.5, 2.5], [2.5, 1.5]]) {
    const u = CU + a * p, v = b * q; k.turned(COLUMN, u, v, [[0.46, 51.7], [0.46, 51.85], [0.38, 51.95], [0.36, 52.1], [0.35, 54.5], [0.3, 57.8]], 12); capital(u, v, 0.3, 57.8, 58.5);
  }
  s.skin(STONE, [[2.6, 58.5], [2.85, 58.5], [2.85, 58.85], [2.9, 58.9], [2.9, 59.3], [3.05, 59.45], [3.1, 59.75], [3.4, 59.85], [3.45, 60.2], [2.4, 60.4]].map(([r, z]) => lift(cut(r, r - 1.5), z)));
  // A round stage with small square windows, held by curling supports.
  k.turned(STONE, CU, 0, [[1.8, 60.3], [1.8, 63.1]], 24);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2, t = [cos(a), sin(a)], o = [-t[1], t[0]], p = (q, j, z) => [CU + t[0] * q + o[0] * j, t[1] * q + o[1] * j, z]; for (const [m, w, z0, z1, q] of [[COLUMN, 0.46, 61.0, 62.2, 1.86], [BLACK, 0.3, 61.15, 62.05, 1.9]]) quad(m, p(q, -w, z0), p(q, w, z0), p(q, w, z1), p(q, -w, z1));
    for (const e of [-0.27, 0.27]) { const b = PI / 4 + a + e, c = [cos(b), sin(b)], n = [-c[1], c[0]], prof = [[1.6, 60.3], [2.95, 60.3], [2.95, 60.6], [2.5, 60.75], [2.2, 61.2], [2.08, 62.0], [2.12, 62.9], [1.6, 63.1]], g = ([r, z], j) => [CU + c[0] * r + n[0] * j, c[1] * r + n[1] * j, z]; for (let j = 0; j + 1 < prof.length; j++) quad(STONE, g(prof[j], -0.18), g(prof[j], 0.18), g(prof[j + 1], 0.18), g(prof[j + 1], -0.18)); for (const w of [-0.18, 0.18]) { const flat = prof.map((q) => new Vector2(...q)); for (const [x, y, z] of ShapeUtils.triangulateShape(flat, [])) { const q = [x, y, z].map((v) => g(prof[v], w)); tri(STONE, ...q); tri(STONE, ...q.reverse()); } } }
  }
  k.turned(STONE, CU, 0, [[1.85, 62.9], [2.2, 63.1], [2.5, 63.2], [2.5, 63.45], [2.3, 63.6], [2.12, 63.95], [2.08, 64.2], [2.3, 64.3], [2.36, 64.45], [2.25, 64.65], [2.02, 64.75], [2.05, 65.1], [1.98, 65.6], [1.75, 66.2], [1.38, 66.75], [0.95, 67.1], [0.7, 67.2]], 28);
  // Scales on the dome, as crossing lines.
  const dome = [[2.05, 64.8], [2.05, 65.1], [1.98, 65.6], [1.75, 66.2], [1.38, 66.75], [0.95, 67.1]]; for (let i = 0; i < 16; i++) for (const e of [1, -1]) for (let j = 0; j + 1 < dome.length; j++) { const g = (n) => { const a = ((i + (e * n) / 2) / 16) * 2 * PI, r = dome[n][0] + 0.01; return [CU + r * cos(a), r * sin(a), dome[n][1] + 0.01]; }; bar(BASE, g(j), g(j + 1), 0.05); }
  k.turned(COPPER, CU, 0, [[0.95, 67.1], [0.95, 67.25], [0.6, 67.4], [0.32, 67.8], [0.2, 68.4], [0.18, 68.6], [0.3, 68.7], [0.3, 68.85], [0.17, 68.95], [0.13, 69.6], [0.08, 71.4]], 12);
  // The golden grasshopper of Sir Thomas Gresham turns with the wind on top.
  k.turned(GOLD, CU, 0, [[0.03, 71.35], [0.15, 71.5], [0.15, 71.6], [0.04, 71.75], [0.03, 72.15]], 8);
  const hopper = (list) => list.map(([x, z]) => [x, 72.0 + z]), G = side([CU - 1, 0], [CU + 1, 0]), on = (list, t) => k.slab(GOLD, G, hopper(list), -t, t); on(oval(1.0, 0.3, 0.5, 0.13, 0.12), 0.09); on(oval(0.42, 0.33, 0.14, 0.15), 0.09); on([[0.95, 0.3], [1.02, 0.3], [1.3, 0.72], [1.24, 0.74]], 0.11); on([[1.24, 0.74], [1.3, 0.72], [1.5, 0.05], [1.44, 0.05]], 0.11); on([[0.6, 0.2], [0.68, 0.2], [0.6, -0.02], [0.54, -0.02]], 0.06); on([[0.8, 0.2], [0.88, 0.2], [0.82, -0.02], [0.76, -0.02]], 0.06); on([[0.34, 0.42], [0.38, 0.44], [0.12, 0.7], [0.1, 0.68]], 0.03);

  // ---------- Clocks that hang over both streets ----------
  for (const [f, u] of [[S, 10.0], [N, 10.0]]) {
    const p = along(f, u), y = 21.3; k.block(BLACK, f, p - 0.12, p + 0.12, y - 0.1, y + 0.1, 0.4, 1.7); k.block(GOLD, f, p - 0.05, p + 0.05, y + 0.14, y + 0.24, 0.4, 1.6); k.slab(BLACK, side([f.at(p, 0, 0.45)[0], -f.at(p, 0, 0.45)[2]], [f.at(p, 0, 1.5)[0], -f.at(p, 0, 1.5)[2]]), [[0, y - 0.9], [0.1, y - 0.9], [1.05, y - 0.1], [0, y - 0.1]], -0.04, 0.04);
    const [a, b] = [f.at(p, 0, 1.6), f.at(p, 0, 3.0)].map(([x, , z]) => [x, -z]); for (const g of [side(a, b), side(b, a)]) { const c = 0.7; k.slab(BLACK, g, [[0.1, -0.95], [1.3, -0.95], [1.3, 0.75], [1.05, 0.95], [0.35, 0.95], [0.1, 0.75]].map(([q, z]) => [q, y + z]), -0.02, 0.26); disc(CREAM, g, [c, y], 0.5, 0.26, 0.29, 20); k.hoop(GOLD, g, [c, y], [[0.62, 0.27], [0.62, 0.32], [0.5, 0.32]], 20); for (const [t, l] of [[300, 0.28], [60, 0.42]]) { const q = (t * PI) / 180, e = (r, j) => g.at(c + r * sin(q) + j * cos(q), y + r * cos(q) - j * sin(q), 0.31); s.quad(BLACK, e(0, -0.025), e(0, 0.025), e(l, 0.025), e(l, -0.025)); s.quad(BLACK, e(l, -0.025), e(l, 0.025), e(0, 0.025), e(0, -0.025)); } k.slab(GOLD, g, [[0.35, 0.95], [1.05, 0.95], [0.9, 1.25], [0.7, 1.5], [0.5, 1.25]].map(([q, z]) => [q, y + z]), -0.02, 0.1); }
  }

  k.lower(ZERO); k.turn(TURN);
  return k.save();
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], exchange());
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "exchange-")), file = join(dir, "exchange.glb");
  writeFileSync(file, exchange());
  await addLandmark(process.argv[2], file, {
    building: "w367646970", id: "royal-exchange", name: "Royal Exchange", by: "jasoncartwright", at: AT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/royal-exchange.mjs. Plan, roofs and tower measured from the Environment Agency's laser scans of 2007 (0.5 m) and 12 December 2020 (1 m). The pilasters along both streets from OpenStreetMap. Ledges, columns, windows and clocks measured from open photos matched to the scans, so they are good to about 0.3 m on the west front and the tower, and to about 0.5 m elsewhere. Parts under about half a meter are estimated, statues are simple shapes, and the flag is left out.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
