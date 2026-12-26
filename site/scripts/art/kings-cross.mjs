// King's Cross station in London, drawn in code: Lewis Cubitt's front with its two great arches and clock tower, both train sheds, and the offices on either side.
// Walls, roofs and the tower are measured from the Environment Agency's laser scan of 12 December 2020 (National LIDAR Programme, first return, 1 m).
// Arches, windows, the clock and colors are read from openly licensed photos on Wikimedia Commons, three of them matched to the scan, so parts smaller than about a meter are estimated.
// The western concourse, the canopy and the roof plant are recent work, so they are plain shapes without their pattern or structure.
// Run with: node site/scripts/art/kings-cross.mjs places/gb/london
// Or save it as a file: node site/scripts/art/kings-cross.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, masonry, sides } from "./masonry.mjs";
import { along } from "./tools.mjs";

const { PI, cos, sin, hypot, abs, min, max, round, sqrt } = Math;
/** x runs along the front to the east and y along the platforms to the north, in meters from SPOT, which is 530270, 183008 on Britain's National Grid.
 *  Heights are meters above the sea, and the square in front lies at STREET. The station is turned 1.07 degrees from the grid, and the grid 1.469 degrees here. */
const SPOT = [51.530962, -0.12333], TURN = -1.07 - 1.469, STREET = 16.7, LOW = 13;

// The far-away version keeps 18 colors, so the whole station uses no more than that.
const BRICK = "brick #b8955c", SHADE = "brick #9c7c4c", STONE = "stone #cbb98f", CREAM = "paint #ddcb9d", COPING = "stone #9d9483", SLATE = "slate #5b5b62", LEAD = "lead #878c90", STEEL = "metal #39424a", PALE = "metal #a9b1b5", PANEL = "metal #46525f", GLAZED = "metal #7d8d95", SCREEN = "lamp #94a5a2", SKY = "lamp #b9c5c8", GLASS = "glass #2f3940", WHITE = "paint #e8e6df", FLOOR = "lamp #8d8b87", GOLD = "gold #c9a04a", DOME = "metal #bfc2bf";
const S = 0, E = 1, N = 2, W = 3;

const k = masonry(), s = k.s, P = (x, y, z) => [x, z, -y];
/** A bar whose faces look outward: the shared one has them turned inward. */
const bar = (m, a, b, w, h = w) => s.bar(m, a, b, -w, h);
/** Walls around a plan. `holes` lists the windows of each side by its number, and `skip` the sides nobody can see. */
const walls = (m, plan, y0, y1, holes = {}, skip = []) => sides(plan).forEach((f, i) => { if (!skip.includes(i)) k.wall(m, f, -f.long / 2, f.long / 2, y0, y1, 0, (holes[i] ?? []).map((h) => h(f))); });
const prism = (m, plan, y0, y1, lid = m) => { walls(m, plan, y0, y1); k.lid(lid, plan, y1); };
/** A ledge along some sides of a plan. */
const band = (m, plan, y, out, high, only = [0, 1, 2, 3]) => sides(plan).forEach((f, i) => { if (only.includes(i)) k.block(m, f, -f.long / 2 - out, f.long / 2 + out, y, y + high, -0.02, out); });
/** Courses of large blocks at the foot of a wall, with a groove between them. */
const courses = (m, plan, y0, y1, only, step = 0.78, skip = null) => sides(plan).forEach((f, i) => {
  if (!only.includes(i)) return;
  const n = round((y1 - y0) / step), h = (y1 - y0) / n;
  for (let j = 0; j < n; j++) for (const [a, b] of skip && i === skip.side && y0 + (j + 0.5) * h < skip.top ? [[-f.long / 2 - 0.09, skip.u0], [skip.u1, f.long / 2 + 0.09]] : [[-f.long / 2 - 0.09, f.long / 2 + 0.09]]) k.block(m, f, a, b, y0 + j * h, y0 + j * h + h - 0.1, 0, 0.09);
});
/** A sash window. `c` is its middle along the wall, seen from outside. */
const sash = (c, y, w, h, { cols = 2, rows = 4, curved = 0, sill = true, deep = 0.22 } = {}) => (f) => {
  const u0 = c - w / 2, u1 = c + w / 2, y1 = y + h;
  if (sill) k.block(STONE, f, u0 - 0.15, u1 + 0.15, y - 0.16, y, 0, 0.12);
  if (curved) head(BRICK, f, c, w / 2, y1 - curved, y1, 0.005, (x) => curved * (1 - x * x));
  return { u0, u1, y0: y, y1, deep, fill(_, e) {
    k.pane(GLASS, f, u0, u1, y, y1, e);
    for (const [a, b] of [[u0, u0 + 0.09], [u1 - 0.09, u1]]) k.pane(WHITE, f, a, b, y, y1, e + 0.05);
    for (let i = 1; i < cols; i++) k.pane(WHITE, f, u0 + (i * w) / cols - 0.03, u0 + (i * w) / cols + 0.03, y, y1, e + 0.05);
    for (let j = 0; j <= rows; j++) { const v = y + (j * h) / rows, t = j === 0 || j === rows || j * 2 === rows ? 0.055 : 0.025; k.pane(WHITE, f, u0, u1, max(y, v - t), min(y1, v + t), e + 0.06); }
  } };
};
/** What is left of a wall over an arch. `rise` gives the arch's height over its foot, from -1 to 1 across. */
const head = (m, f, c, a, foot, top, d, rise, n = 12) => { for (let i = 0; i < n; i++) { const p = -cos((i / n) * PI), q = -cos(((i + 1) / n) * PI); s.quad(m, f.at(c + p * a, foot + rise(p), d), f.at(c + q * a, foot + rise(q), d), f.at(c + q * a, top, d), f.at(c + p * a, top, d)); } };
/** An opening under a curved head that rises `rise` over its foot. */
const arched = (c, y, w, foot, rise, { deep = 0.5, fill, n = 14, m = BRICK } = {}) => (f) => {
  const a = w / 2, up = (x) => rise * sqrt(max(0, 1 - x * x));
  head(m, f, c, a, foot, foot + rise, 0, up, n);
  return { u0: c - a, u1: c + a, y0: y, y1: foot + rise, deep, fill(_, e) {
    for (let i = 0; i < n; i++) { const p = -cos((i / n) * PI), q = -cos(((i + 1) / n) * PI); s.quad(m, f.at(c + p * a, foot + up(p), e), f.at(c + q * a, foot + up(q), e), f.at(c + q * a, foot + up(q), 0), f.at(c + p * a, foot + up(p), 0)); }
    fill?.(f, e);
  } };
};
/** A row of chimney pots on a brick stack. */
const chimney = (x, y, w, d, y0, y1) => {
  const plan = box(x - w / 2, x + w / 2, y - d / 2, y + d / 2), n = max(1, round(max(w, d) / 0.6));
  prism(BRICK, plan, y0, y1 - 0.45); band(STONE, plan, y1 - 0.65, 0.12, 0.22); prism(STONE, box(x - w / 2 + 0.05, x + w / 2 - 0.05, y - d / 2 + 0.05, y + d / 2 - 0.05), y1 - 0.45, y1 - 0.35);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; k.turned(STONE, x + (w > d ? t * w : 0), y + (w > d ? 0 : t * d), [[0.15, y1 - 0.35], [0.12, y1]], 6); }
};
/** A roof over a rectangle with its ridge along y, sloping at an end where `hips` says how far. */
const roof = (m, [x0, x1, y0, y1], eave, ridge, hips = [0, 0], at = (x0 + x1) / 2) => {
  const a = P(at, y0 + hips[0], ridge), b = P(at, y1 - hips[1], ridge), [sw, se, ne, nw] = [P(x0, y0, eave), P(x1, y0, eave), P(x1, y1, eave), P(x0, y1, eave)];
  s.quad(m, nw, sw, a, b); s.quad(m, se, ne, b, a); if (hips[0]) s.tri(m, sw, se, a); if (hips[1]) s.tri(m, ne, nw, b);
};

// ---------- The two train sheds ----------
/** Middle of each shed, its half width and the height of its ridge. The roofs are round below, with a long glazed ridge on top. */
const SHEDS = [{ c: -16.15, ridge: 39.35 }, { c: 16.55, ridge: 38.85 }], HALF = 15.75, SPRING = 21.9, NORTH = 242.4, BARE = 238.2, BACK = 1.5, SPINE = [-0.55, 0.95], SIDES = [-33.4, 33.9];
{
  const outer = (top) => [[0, top], [0.75, top - 0.08], [2.2, top - 0.75], [5.2, 37.15], [7, 36.75], [7.9, 36.7], [9, 36], [11, 34.45], [13, 33], [14.2, 32.3], [15.2, 31], [16, 29.2]], skin = [[LEAD, 0, 0.75], [PALE, 0.75, 2.2], [PANEL, 2.2, 5.2], [PALE, 5.2, 7], [LEAD, 7, 7.9], [GLAZED, 7.9, 13], [LEAD, 13, 16]];
  const arch = (r, a) => [r * cos(a), SPRING + r * sin(a)];
  for (const { c, ridge } of SHEDS) {
    const line = outer(ridge);
    for (const j of [-1, 1]) {
      const at = (u, y) => P(c + j * u, y, along(line, u)), face = (m, ...q) => s.quad(m, ...(j > 0 ? q : q.reverse()));
      for (const [m, a, b] of skin) { const cuts = [a, ...line.map(([u]) => u).filter((u) => u > a && u < b), b]; for (let i = 1; i < cuts.length; i++) face(m, at(cuts[i], BACK - 0.5), at(cuts[i], BARE), at(cuts[i - 1], BARE), at(cuts[i - 1], BACK - 0.5)); }
      // Frames of the panels and the panes, from the front to the back.
      const lift = ([x, y, z]) => [x, y + 0.05, z];
      for (let y = 4; y < BARE - 1; y += 2.03) { bar(PALE, lift(at(2.2, y)), lift(at(5.2, y)), 0.12, 0.08); for (const [a, b] of [[7.9, 9], [9, 11], [11, 13]]) bar(PALE, lift(at(a, y)), lift(at(b, y)), 0.1, 0.08); }
      for (const u of [3.7, 9, 11]) bar(PALE, lift(at(u, 2)), lift(at(u, BARE)), 0.1, 0.08);
    }
    // The last bays show the round roof itself. Its end faces north, over a screen of milky glass.
    const bow = (r, y, n = 36, from = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((PI - 2 * from) * i) / n, [x, z] = arch(r, a); return P(c + x, y, z); }), low = (29.2 - SPRING) / 16.1, foot = Math.asin(low);
    const top = bow(16.1, BARE - 0.3, 32, foot), end = bow(16.1, NORTH, 32, foot), rim = bow(15.35, NORTH, 32, foot), inside = bow(15.35, NORTH - 1.2, 32, foot);
    for (let i = 0; i < 32; i++) { s.quad(LEAD, top[i], end[i], end[i + 1], top[i + 1]); s.quad(STEEL, end[i], rim[i], rim[i + 1], end[i + 1]); s.quad(STEEL, rim[i], inside[i], inside[i + 1], rim[i + 1]); }
    // Closes the step between the glazed ridge and the round roof.
    { const g = [...line.map(([u, z]) => [-u, z]).reverse(), ...line.slice(1)].map(([u, z]) => [u, z, max(29.2, SPRING + sqrt(max(0, 16.1 ** 2 - u * u)))]); for (let i = 1; i < g.length; i++) s.quad(LEAD, P(c + g[i][0], BARE, g[i][2]), P(c + g[i - 1][0], BARE, g[i - 1][2]), P(c + g[i - 1][0], BARE, g[i - 1][1]), P(c + g[i][0], BARE, g[i][1])); }
    {
      const y = NORTH - 0.7, bed = 28.4, wide = sqrt(15.35 ** 2 - (bed - SPRING) ** 2), up = (u) => SPRING + sqrt(max(0, 15.35 ** 2 - u * u)), f = { at: (u, z, d) => P(c - u, y + d, z) };
      for (let i = 0; i < 28; i++) { const [p, q] = [i, i + 1].map((v) => -wide + (2 * wide * v) / 28); for (const [d, a, b] of [[0, p, q], [-0.05, q, p]]) s.quad(SCREEN, f.at(a, bed, d), f.at(b, bed, d), f.at(b, up(b), d), f.at(a, up(a), d)); }
      for (let i = -9; i <= 9; i++) { const u = i * 1.5, big = i % 2 === 0; bar(STEEL, f.at(u, bed, 0.08), f.at(u, up(u), 0.08), big ? 0.2 : 0.06, big ? 0.2 : 0.06); if (big && abs(u) < 13) for (const v of [0.5, 1, 1.5, 2, 2.5]) bar(PALE, f.at(u + v, bed, 0.04), f.at(u + v, up(u + v), 0.04), 0.04); }
      for (const z of [31.6, 34.8]) { const w = sqrt(15.35 ** 2 - (z - SPRING) ** 2); bar(STEEL, f.at(-w, z, 0.1), f.at(w, z, 0.1), 0.12); }
      // A truss carries the screen over the tracks.
      for (const z of [bed, bed - 2.4]) bar(STEEL, f.at(-HALF, z, 0.1), f.at(HALF, z, 0.1), 0.3);
      for (let i = 0; i < 20; i++) { const u = -HALF + (i * 2 * HALF) / 20, w = u + HALF / 10; bar(STEEL, f.at(u, i % 2 ? bed : bed - 2.4, 0.1), f.at(w, i % 2 ? bed - 2.4 : bed, 0.1), 0.14); }
    }
    // Inside: iron ribs under a bright roof, which is also what shows through the great windows.
    const under = bow(15.6, 0, 16).map(([x, z]) => [x, z]), rings = [[15.55, 0.2], [14.95, 0.2]];
    for (let i = 0; i < 16; i++) { const m = i >= 4 && i < 12 ? SKY : LEAD, [a, b] = [under[i], under[i + 1]]; s.quad(m, [a[0], a[1], -BACK], [b[0], b[1], -BACK], [b[0], b[1], -NORTH + 0.8], [a[0], a[1], -NORTH + 0.8]); }
    for (let y = 5; y < 238; y += 6.1) for (let i = 0; i < 16; i++) {
      const at = ([r, h], v, side) => { const [x, z] = arch(r, (v * PI) / 16); return P(c + x, y + side * h, z); }, [o, q] = rings;
      s.quad(STEEL, at(q, i, 1), at(q, i, -1), at(q, i + 1, -1), at(q, i + 1, 1)); s.quad(STEEL, at(q, i, -1), at(o, i, -1), at(o, i + 1, -1), at(q, i + 1, -1)); s.quad(STEEL, at(o, i, 1), at(q, i, 1), at(q, i + 1, 1), at(o, i + 1, 1));
    }
    // Platforms, lit after dark so the great windows glow, with darker beds for the tracks between them.
    k.lid(FLOOR, box(c - 16, c + 16, BACK, NORTH + 1), STREET + 0.12); for (const u of [-11.6, -7.6, 0.4, 4.4, 12.2]) { k.lid(STEEL, box(c + u - 1.5, c + u + 1.5, 24, NORTH + 1), STREET + 0.16); for (const r of [-0.72, 0.72]) bar(PALE, P(c + u + r, 24, STREET + 0.22), P(c + u + r, NORTH + 1, STREET + 0.22), 0.08); }
  }
  // Gutters over the walls, the arcade between the sheds and the walls along their outer sides.
  k.lid(LEAD, box(SPINE[0], SPINE[1] + 0.1, BACK - 0.5, NORTH), 29); k.lid(LEAD, box(SIDES[0], -31.7, BACK - 0.5, NORTH), 29.1); k.lid(LEAD, box(32.2, SIDES[1], BACK - 0.5, NORTH), 29.2);
  const spine = box(...SPINE, BACK, NORTH), bays = Array.from({ length: 38 }, (_, i) => 5 + 3.05 + i * 6.1), mid = (BACK + NORTH) / 2;
  walls(BRICK, spine, LOW, 29, { [E]: bays.map((y) => arched(y - mid, STREET + 0.1, 4.3, 23, 2.15, { deep: 0.75, n: 8 })), [W]: bays.map((y) => arched(mid - y, STREET + 0.1, 4.3, 23, 2.15, { deep: 0.75, n: 8 })) }, [S, N]);
  for (const y of bays) for (const [f, j] of [[sides(spine)[E], 1], [sides(spine)[W], -1]]) k.block(STONE, f, j * (y + 3.05 - mid) - 0.5, j * (y + 3.05 - mid) + 0.5, 21.4, 21.9, 0, 0.35);
  const blind = (y, sign) => arched(sign * (y - mid), STREET + 4.6, 4.3, 23, 2.15, { deep: 0.4, n: 8, fill: (f, e) => k.pane(SHADE, f, sign * (y - mid) - 2.15, sign * (y - mid) + 2.15, STREET + 4.6, 25.15, e) });
  { const west = box(-34, -31.75, BACK, NORTH), east = box(32.25, 34.2, BACK, NORTH); walls(BRICK, west, LOW, 29.1, { [E]: bays.map((y) => blind(y, 1)) }, [S, N, W]); walls(BRICK, east, LOW, 29.2, { [W]: bays.map((y) => blind(y, -1)) }, [S, N, E]); }
  // Piers of darker brick stand at the north ends.
  for (const [x0, x1, top] of [[-34, -31.4, 29.6], [-1.3, 1.7, 29.9], [32, 34.2, 29.8]]) { const p = box(x0, x1, NORTH - 2, NORTH + 1.4); prism(SHADE, p, LOW, top, COPING); band(COPING, p, top - 0.45, 0.12, 0.45); prism(STONE, box(x0 - 0.15, x1 + 0.15, NORTH - 1.8, NORTH + 1.55), LOW, 21.2); }
}

// ---------- The front: two arches between two square towers, with the clock tower in the middle ----------
const ARCHES = [-16.5, 16.75], RISE = 23.65, WALL = -0.3, PARAPET = 24.35, CORNICE = 39.02, OUT = -4.03;
/** Bands and coping along the top of the front's walls. */
const crown = (plan, only, top = CORNICE) => { band(COPING, plan, top - 1.4, 0.1, 0.16, only); band(COPING, plan, top - 1.12, 0.06, 0.1, only); band(COPING, plan, top - 0.24, 0.2, 0.24, only); };
/** A slit window under a small stone hood. */
const slit = (u, y0 = 27.75, y1 = 32.2) => (f) => {
  k.block(STONE, f, u - 0.6, u + 0.6, y0 - 0.32, y0, 0, 0.16); for (const j of [-1, 1]) k.block(STONE, f, u + j * 0.62 - 0.26, u + j * 0.62 + 0.26, y1 - 0.5, y1 - 0.3, 0, 0.1);
  k.hoop(STONE, f, [u, y1 - 0.4], [[0.78, 0], [0.78, 0.09], [0.46, 0.09], [0.46, 0]], 12, 0, 0.5); k.block(STONE, f, u - 0.13, u + 0.13, y1 + 0.2, y1 + 0.75, 0, 0.14);
  return { u0: u - 0.38, u1: u + 0.38, y0, y1, deep: 0.4, arch: true, fill(_, e) { k.pane(GLASS, f, u - 0.38, u + 0.38, y0, y1, e); for (let y = y0 + 0.25; y < y1 - 0.4; y += 0.3) k.block(STEEL, f, u - 0.38, u + 0.38, y, y + 0.07, e, e + 0.12); } };
};
const LEFT = [-33.3, -29.2], RIGHT = [29.1, 33.7], REAR = [-3.7, 4.2], FRONT = [-2.35, 3];
{
  const f = { at: (u, y, d = 0) => P(u, WALL - d, y) }, back = { at: (u, y, d = 0) => P(-u, BACK + d, y) };
  for (const [c, x0, x1] of [[ARCHES[0], LEFT[1] - 0.2, REAR[0] + 0.2], [ARCHES[1], REAR[1] - 0.2, RIGHT[0] + 0.2]]) {
    const R = 12.4, r = 10.8, over = (R, x) => RISE + sqrt(max(0, R * R - (x - c) ** 2));
    // Both faces of the wall around the arch, in columns.
    for (const [g, q, j] of [[f, R, 1], [back, r, -1]]) {
      const cuts = [x0, x1, ...Array.from({ length: 49 }, (_, i) => c - q * cos((i / 48) * PI))].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i++) { const [a, b] = [cuts[i - 1], cuts[i]], inside = abs((a + b) / 2 - c) < q, [u, v] = j > 0 ? [a, b] : [b, a], z = (x) => (inside ? over(q, x) : RISE - 0.6); s.quad(BRICK, g.at(j * u, z(u)), g.at(j * v, z(v)), g.at(j * v, CORNICE), g.at(j * u, CORNICE)); }
    }
    // Three rings of brick step back to the glass.
    k.hoop(BRICK, f, [c, RISE], [[12.4, 0], [12.4, -0.4], [11.85, -0.4], [11.85, -0.8], [11.32, -0.8], [11.32, -1.2], [10.8, -1.2], [10.8, -1.8]], 64, 0, 0.5);
    k.hoop(STONE, f, [c, RISE], [[12.52, 0], [12.52, 0.05], [12.4, 0.05], [12.4, 0]], 64, 0, 0.5);
    for (const j of [-1, 1]) for (const [a, b, d] of [[12.4, 11.85, -0.4], [11.85, 11.32, -0.8], [11.32, 10.8, -1.2]]) { const u = [c + j * a, c + j * b].sort((p, q) => p - q); k.pane(BRICK, f, ...u, RISE - 0.6, RISE, d); }
    // Iron bars of the window: five strong ones, six panes between them.
    k.hoop(STEEL, f, [c, RISE], [[10.82, -1.2], [10.5, -1.2], [10.5, -1.6]], 64, 0, 0.5); k.block(STEEL, f, c - 10.8, c + 10.8, RISE - 0.25, RISE + 0.12, -1.6, -1.2);
    for (let i = -16; i <= 16; i++) { const u = i * 0.645, big = i % 6 === 0, w = big ? 0.13 : 0.03, h = sqrt(max(0, 10.55 ** 2 - u * u)); if (h > 0.3) k.block(STEEL, f, c + u - w, c + u + w, RISE, RISE + h, big ? -1.7 : -1.5, big ? -1.2 : -1.42); }
    for (let i = 1; i <= 10; i++) { const y = i * 1.03, w = sqrt(max(0, 10.55 ** 2 - y * y)), t = i % 3 === 0 ? 0.05 : 0.03; k.block(STEEL, f, c - w, c + w, RISE + y - t, RISE + y + t, -1.5, -1.4); }
  }
  k.lid(LEAD, box(LEFT[1], RIGHT[0], WALL, BACK), CORNICE); crown(box(LEFT[1], REAR[0], WALL, BACK), [S]); crown(box(REAR[1], RIGHT[0], WALL, BACK), [S]); band(COPING, box(LEFT[1], RIGHT[0], WALL, BACK), CORNICE - 0.24, 0.2, 0.24, [N]);
  // The arcade at its foot, with three openings on each side and a flat roof behind its parapet.
  const low = box(LEFT[1], RIGHT[0], OUT, WALL), mid = (LEFT[1] + RIGHT[0]) / 2, doors = [-24.15, -16.5, -8.85, 9, 16.7, 24.3];
  walls(BRICK, low, LOW, PARAPET, { [S]: doors.map((c) => arched(c - mid, STREET, 6, 21.35, 1.65, { deep: 1.1, fill(g, e) {
    const u = c - mid; k.pane(GLASS, g, u - 3, u + 3, STREET, 21.35, e); head(GLASS, g, u, 3, 21.35, 21.36, e, (x) => 1.65 * sqrt(max(0, 1 - x * x)));
    k.block(STEEL, g, u - 3, u + 3, 20.5, 21.3, e, e + 0.12); for (const v of [-2.9, -1.5, 0, 1.5, 2.9]) k.block(STEEL, g, u + v - 0.05, u + v + 0.05, STREET, 22.6 - abs(v) * 0.3, e, e + 0.1);
  } })) }, [N, E, W]);
  band(COPING, low, PARAPET - 0.22, 0.18, 0.22, [S]); band(STONE, low, PARAPET - 0.75, 0.08, 0.14, [S]); k.lid(LEAD, box(LEFT[1], RIGHT[0], OUT + 0.45, WALL + 1.3), 23.42); k.pane(BRICK, { at: (u, y) => P(-u, OUT + 0.45, y) }, -RIGHT[0], -LEFT[1], 23.42, PARAPET); k.lid(COPING, box(LEFT[1], RIGHT[0], OUT, OUT + 0.45), PARAPET);
  // Square towers at both ends, each with a flagpole.
  for (const [x, j, side] of [[LEFT, 1, E], [RIGHT, -1, W]]) {
    const plan = box(...x, OUT, BACK + 0.6), c = (x[0] + x[1]) / 2;
    walls(BRICK, plan, LOW, 39.2, { [side]: [slit((OUT + BACK + 0.6) / -2 * j - j * 2.15)] }); courses(BRICK, plan, STREET + 0.2, 24.3, [S, side === E ? W : E]); band(STONE, plan, 24.3, 0.16, 0.26); crown(plan, [0, 1, 2, 3], 39.3);
    const top = box(x[0] + 0.05, x[1] - 0.05, OUT + 0.05, BACK + 0.55); prism(COPING, top, 39.2, 40.08); k.turned(WHITE, c, -1, [[0.09, 40], [0.05, 47.5]], 8); k.turned(GOLD, c, -1, [[0.02, 47.45], [0.13, 47.6], [0.02, 47.75]], 8);
  }
}

// ---------- The clock tower ----------
{
  const rear = box(...REAR, -4.1, BACK), front = box(...FRONT, -4.8, -4), c = 0.3, SHAFT = [c - 2.38, c + 2.38], Y = [-3.75, 1.0], my = (Y[0] + Y[1]) / 2;
  const u = c - (FRONT[0] + FRONT[1]) / 2, l = (FRONT[1] - FRONT[0]) / 2, yard = (-4.1 + BACK) / 2;
  walls(BRICK, rear, LOW, CORNICE + 0.05, { [W]: [slit(-(-2.15 - yard))], [E]: [slit(-2.15 - yard)] });
  walls(BRICK, front, LOW, CORNICE + 0.3, { [S]: [slit(u), (f) => ({ u0: u - 0.06, u1: u + 0.06, y0: 34.9, y1: 36.4, deep: 0.3, fill: (_, e) => k.pane(GLASS, f, u - 0.06, u + 0.06, 34.9, 36.4, e) }), arched(u, STREET, 2.3, 21.3, 1.15, { deep: 0.7, fill(f, e) { k.pane(GLASS, f, u - 1.15, u + 1.15, STREET, 21.3, e); head(GLASS, f, u, 1.15, 21.3, 21.31, e, (x) => 1.15 * sqrt(max(0, 1 - x * x))); k.block(STEEL, f, u - 1.15, u + 1.15, 21.2, 21.35, e, e + 0.1); k.block(STEEL, f, u - 0.05, u + 0.05, STREET, 21.3, e, e + 0.1); } })] }, [N]);
  courses(BRICK, front, STREET + 0.2, 23.9, [S, E, W], 0.78, { side: S, u0: u - 1.3, u1: u + 1.3, top: 22.4 }); courses(BRICK, rear, STREET + 0.2, 23.9, [S, E, W]);
  { const f = sides(front)[S]; for (let i = -3; i <= 3; i++) { const a = PI / 2 + i * 0.36, w = 0.17, at = (r, v) => [u + r * cos(a + v), 21.3 + r * sin(a + v)]; k.slab(STONE, f, [at(1.2, -w), at(i ? 2 : 2.45, -w * 0.8), at(i ? 2 : 2.45, w * 0.8), at(1.2, w)], 0, i ? 0.13 : 0.2); } }
  for (const p of [rear, front]) { band(STONE, p, 24.1, 0.2, 0.3, [S, E, W]); band(COPING, p, 25.1, 0.05, 0.16, [S, E, W]); }
  crown(rear, [0, 1, 2, 3], CORNICE + 0.05); crown(front, [S, E, W], CORNICE + 0.3); k.lid(COPING, rear, CORNICE + 0.05); k.lid(COPING, front, CORNICE + 0.3);
  // Scrolls of stone at the corners of its foot.
  const plan = box(...SHAFT, ...Y), all = sides(plan), foot = CORNICE + 0.05;
  all.forEach((f) => { for (const j of [-1, 1]) { const e = f.long / 2, q = [[e - 1.15, foot], [e + 0.75, foot], [e + 0.75, foot + 0.35], [e + 0.55, foot + 0.75], [e + 0.2, foot + 0.95], [e - 0.05, foot + 1.3], [e - 0.4, foot + 1.4], [e - 0.8, foot + 1.2], [e - 1.15, foot + 0.75]].map(([a, b]) => [j * a, b]); k.slab(COPING, f, j > 0 ? q : q.reverse(), 0, 0.38); } });
  prism(BRICK, plan, foot, 45.7); band(COPING, plan, foot, 0.12, 0.45); band(COPING, plan, 44.85, 0.05, 0.12);
  // A deep cornice on brackets, a low slate roof and a golden weather vane.
  const EAVE = 47.13, reach = 1.03, wide = (o) => box(SHAFT[0] - o, SHAFT[1] + o, Y[0] - o, Y[1] + o);
  band(CREAM, plan, 45.45, 0.1, 0.25); band(CREAM, plan, 45.7, 0.16, 0.95);
  all.forEach((f) => { for (let i = 0; i < 6; i++) { const v = -f.long / 2 + 0.2 + (i * (f.long - 0.4)) / 5; k.block(CREAM, f, v - 0.2, v + 0.2, 46.12, 46.5, 0.1, 0.68); k.block(CREAM, f, v - 0.17, v + 0.17, 45.85, 46.12, 0.1, 0.42); } });
  k.lid(CREAM, wide(0.88), 46.5, true); walls(CREAM, wide(0.88), 46.5, 46.85); k.lid(STEEL, wide(reach), 46.85, true); walls(STEEL, wide(reach), 46.85, EAVE);
  const tip = P(c, my, 49.1), rim = wide(reach).map(([x, y]) => P(x, y, EAVE)); rim.forEach((p, i) => { const q = rim[(i + 1) % 4]; s.tri(SLATE, p, q, tip); bar(LEAD, p, tip, 0.14); for (let j = 1; j < 9; j++) { const t = j / 9, a = p.map((v, n) => v + (q[n] - v) * t), h = 1 - abs(2 * t - 1), e = P(c, my, 49.1), m = p.map((v, n) => (v + q[n]) / 2), w = a.map((v, n) => v + (e[n] - m[n]) * h); bar(LEAD, a, w, 0.05); } });
  k.turned(STEEL, c, my, [[0.3, 48.9], [0.16, 49.25], [0.045, 49.6], [0.045, 53.35], [0.01, 53.55]], 8);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2, at = (r, z) => P(c + r * cos(a), my + r * sin(a), z), curl = (r0, z0, r) => { let p = null; for (let j = 0; j <= 10; j++) { const v = (j / 10) * 1.6 * PI - PI / 2, q = at(r0 + r * cos(v), z0 + r * sin(v)); if (p) bar(STEEL, p, q, 0.05); p = q; } };
    curl(0.45, 49.35, 0.24); curl(0.32, 49.95, 0.2); curl(0.22, 50.5, 0.14); bar(STEEL, at(0.75, 48.95), at(0.1, 51), 0.05); bar(STEEL, at(0, 51.55), at(0.62, 51.55), 0.05);
    // The letters of the four winds, each square to its arm.
    const flat = (x, z) => { const b = a + PI / 2; return P(c + 0.84 * cos(a) + x * cos(b), my + 0.84 * sin(a) + x * sin(b), 51.55 + z); }, H = 0.24, w = 0.16, strokes = [[[w, H], [-w, H], [-w, -H], [w, -H]], [[-w, -H], [-w, H], [w, -H], [w, H]], [[-w, H], [-w / 2, -H], [0, H / 2], [w / 2, -H], [w, H]], [[w, H], [-w, H], [-w, 0], [w, 0], [w, -H], [-w, -H]]][i];
    for (let j = 1; j < strokes.length; j++) bar(GOLD, flat(...strokes[j - 1]), flat(...strokes[j]), 0.07); if (i === 0) bar(GOLD, flat(-w, 0), flat(w * 0.6, 0), 0.07);
  }
  bar(GOLD, P(c - 0.75, my, 52.75), P(c + 0.7, my, 52.75), 0.07); for (const [m, p] of [[GOLD, [[0.7, -0.22], [1.15, 0], [0.7, 0.22]]], [GOLD, [[-1, -0.24], [-0.5, 0], [-1, 0.24]]]]) { const q = p.map(([x, z]) => P(c + x, my, 52.75 + z)); s.tri(m, ...q); s.tri(m, ...[...q].reverse()); }
  // The clock: a picture that is lit after dark, and hands that show ten past ten.
  const R = 1.31, numerals = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].map((n, i) => {
    const wide = { I: 0.085, V: 0.17, X: 0.17 }, tall = 0.36, stroke = { I: (x) => `M${x} 0V${tall}`, V: (x) => `M${x - 0.06} 0L${x} ${tall}L${x + 0.06} 0`, X: (x) => `M${x - 0.06} 0L${x + 0.06} ${tall}M${x + 0.06} 0L${x - 0.06} ${tall}` };
    let x = -[...n].reduce((t, l) => t + wide[l], 0) / 2; return `<path transform="rotate(${i * 30}) translate(0 -1.12)" d="${[...n].map((l) => { const d = stroke[l](x + wide[l] / 2); x += wide[l]; return d; }).join("")}" fill="none" stroke="#17181a" stroke-width=".048"/>`;
  }).join(""), picture = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  const dial = k.addPicture(await picture(`<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="${-R} ${-R} ${2 * R} ${2 * R}"><circle r="${R}" fill="#f2f1ec"/>${numerals}<g fill="none" stroke="#8a5f3c"><circle r="1.15" stroke-width=".022"/><circle r=".7" stroke-width=".022"/></g>${Array.from({ length: 60 }, (_, i) => `<path transform="rotate(${i * 6})" d="M0 -1.17V-1.28" stroke="#17181a" stroke-width="${i % 5 ? 0.03 : 0.055}"/>`).join("")}</svg>`), "lamp");
  const black = k.addPicture(await picture(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#1b1c1f"/></svg>`));
  for (const f of all) {
    const at = [0, 43.55]; k.picture(dial, f, at, 0.09, Array.from({ length: 48 }, (_, i) => [R * 0.998 * cos((i / 48) * 2 * PI), R * 0.998 * sin((i / 48) * 2 * PI)]), [2 * R, 2 * R]);
    k.hoop(CREAM, f, at, [[1.56, 0], [1.56, 0.1], [1.47, 0.2], [1.38, 0.2], [1.3, 0.08]], 48);
    const hand = (turns, far, w, d) => k.picture(black, f, at, d, [[-w, -0.3], [w, -0.3], [w * 0.8, far * 0.6], [w * 1.7, far * 0.68], [0, far], [-w * 1.7, far * 0.68], [-w * 0.8, far * 0.6]], [4, 4], turns * 2 * PI);
    hand(10 / 60, 1.12, 0.045, 0.16); hand((10 + 1 / 6) / 12, 0.74, 0.065, 0.13);
  }
}

// ---------- The offices along York Way ----------
{
  const X = [33.7, 45.25], Y = [1.6, 246.4], plan = box(...X, ...Y), all = sides(plan), my = (Y[0] + Y[1]) / 2, EAVE = 34.9, north = (X[0] + X[1]) / 2;
  const rows = Array.from({ length: 58 }, (_, i) => 9 + i * 4.06), upper = (c, w = 1.35) => [sash(c, 31.6, w, 2.1, { cols: 3, curved: 0.15 }), sash(c, 26.6, w, 2.5, { cols: 3, curved: 0.2 })];
  walls(BRICK, plan, LOW, EAVE - 0.4, {
    [E]: rows.flatMap((y) => [...upper(y - my), sash(y - my, 20.6, 1.35, 2, { cols: 3 })]),
    // The cab arch and one wide window face the square.
    [S]: [arched(-0.05, STREET, 8.4, 22.9, 4.2, { deep: 1.2, n: 24, fill(f, e) { k.pane(GLASS, f, -4.25, 4.15, STREET, 22.9, e); head(GLASS, f, -0.05, 4.2, 22.9, 22.91, e, (x) => 4.2 * sqrt(max(0, 1 - x * x))); for (const v of [-2.8, -1.4, 0, 1.4, 2.8]) k.block(STEEL, f, v - 0.1, v, STREET, 22.9 + sqrt(4.2 ** 2 - v * v), e, e + 0.12); k.block(STEEL, f, -4.25, 4.15, 22.7, 22.95, e, e + 0.14); } }), sash(4.1, 31.6, 1.7, 2, { cols: 4, curved: 0.15 }), sash(0, 31.6, 1.7, 2, { cols: 4, curved: 0.15 }), sash(-4.1, 31.6, 1.7, 2, { cols: 4, curved: 0.15 })],
    [N]: [sash(0.2, 30.9, 3.2, 2.8, { cols: 6, curved: 0.45 }), sash(0.2, 25.7, 3.2, 3.4, { cols: 6, curved: 0.45 }), sash(0.2, 21.9, 1.4, 1.9, { cols: 3 }), (f) => ({ u0: -2.3, u1: 2.6, y0: 17.8, y1: 20.8, deep: 1.5, fill: (_, e) => k.pane(SHADE, f, -2.3, 2.6, 17.8, 20.8, e) })],
  }, [W]);
  k.pane(BRICK, all[W], -all[W].long / 2, all[W].long / 2, 29, EAVE - 0.4, 0);
  band(STONE, plan, EAVE - 0.4, 0.32, 0.4); band(STONE, plan, EAVE - 0.7, 0.12, 0.3); band(STONE, plan, 30.35, 0.28, 0.3, [S, E]); band(STONE, plan, 30.1, 0.12, 0.25, [S, E]); band(STONE, plan, 24.9, 0.12, 0.25, [N, E]);
  // Darker brick at the foot of the north end, as in the photos, and corner stones on the south.
  { const f = all[N]; for (const [a, b] of [[-5.75, -3.6], [3.9, 5.75]]) k.block(BRICK, f, a, b, LOW, EAVE - 0.7, 0, 0.3); }
  { const f = all[S]; for (let y = STREET + 0.3, i = 0; y < EAVE - 1; y += 0.62, i++) { const w = i % 2 ? 0.55 : 0.9; k.block(STONE, f, f.long / 2 - w, f.long / 2 + 0.06, y, y + 0.54, 0, 0.06); k.block(STONE, all[E], -all[E].long / 2 - 0.06, -all[E].long / 2 + w, y, y + 0.54, 0, 0.06); } for (let i = 0; i <= 14; i++) { const a = (i / 14) * PI, w = 0.09, at = (r, v) => [-0.05 + r * cos(a + v), 22.9 + r * sin(a + v)]; k.slab(STONE, f, [at(4.25, -w), at(i % 2 ? 5.1 : 5.5, -w), at(i % 2 ? 5.1 : 5.5, w), at(4.25, w)], 0, 0.1); } }
  roof(SLATE, [X[0] + 0.2, X[1] + 0.2, Y[0], Y[1]], EAVE, 37.45, [7, 7], north - 0.1);
  // Flat lead stretches stand on the side toward the trains.
  for (const [a, b] of [[14.5, 52], [112, 131], [203, 241]]) prism(LEAD, box(34.4, north - 0.1, a, b), 33.4, 37.5);
  for (const [y, x, top] of [[51, 39.8, 39.6], [81, 41, 39.4], [138, 40, 39.2], [162, 40.5, 39], [180, 39.9, 39.9], [210, 41.4, 39.2], [222, 41, 39.4]]) chimney(x, y, 1.9, 0.9, 35.6, top);
}

// ---------- The offices along the concourse ----------
{
  // The south wing: three windows wide toward the square.
  const X = [-48.4, -33.4], Y = [2.8, 52], plan = box(...X, ...Y), EAVE = 32.95, mx = (X[0] + X[1]) / 2, my = (Y[0] + Y[1]) / 2;
  const venice = (c) => [(f) => {
    for (const j of [-1, 1]) for (const v of [0.62, 1.42]) k.block(STONE, f, c + j * v - 0.13, c + j * v + 0.13, 23.9, 26.2, 0, 0.14);
    for (const j of [-1, 1]) k.block(STONE, f, c + j * 1.02 - 0.62, c + j * 1.02 + 0.62, 26.2, 26.55, 0, 0.22); k.block(STONE, f, c - 1.65, c + 1.65, 23.65, 23.9, 0, 0.2); k.hoop(STONE, f, [c, 26.75], [[0.78, 0], [0.78, 0.1], [0.55, 0.1], [0.55, 0]], 14, 0, 0.5);
    return { u0: c - 0.52, u1: c + 0.52, y0: 23.9, y1: 27.27, deep: 0.25, arch: true, fill(_, e) { k.pane(GLASS, f, c - 0.52, c + 0.52, 23.9, 27.27, e); for (const v of [-0.48, 0, 0.48]) k.pane(WHITE, f, c + v - 0.04, c + v + 0.04, 23.9, v ? 26.8 : 27.27, e + 0.05); for (const y of [24.7, 25.5, 26.6]) k.pane(WHITE, f, c - 0.52, c + 0.52, y, y + 0.08, e + 0.05); } };
  }, ...[-1, 1].map((j) => sash(c + j * 1.02, 23.9, 0.44, 2.3, { cols: 1, sill: false }))];
  const front = [-44.5, -39.9, -35.4].map((x) => x - mx), long = Array.from({ length: 18 }, (_, i) => 4.2 + i * 2.65);
  walls(BRICK, plan, LOW, EAVE - 0.5, { [S]: front.flatMap((c) => [sash(c, 29, 1.7, 2.15, { cols: 4, curved: 0.2 }), ...venice(c), arched(c, STREET, 2.4, 20.4, 1.2, { deep: 0.4, fill: (f, e) => { k.pane(GLASS, f, c - 1.2, c + 1.2, STREET, 20.4, e); head(GLASS, f, c, 1.2, 20.4, 20.41, e, (x) => 1.2 * sqrt(max(0, 1 - x * x))); } })]), [W]: long.flatMap((y) => [sash(my - y, 28.95, 0.85, 2.05), sash(my - y, 24.3, 0.85, 2.3)]) }, [N, E]);
  k.pane(BRICK, sides(plan)[E], -my, my, 29, EAVE - 0.5, 0); band(STONE, plan, EAVE - 0.5, 0.25, 0.5); band(STONE, plan, 32.05, 0.08, 0.12, [S, W]); band(STONE, plan, 27.72, 0.3, 0.3, [S, W]); band(STONE, plan, 27.5, 0.12, 0.22, [S, W]);
  roof(SLATE, [X[0], X[1], Y[0], Y[1]], EAVE, 35.65, [7, 0]);
  for (const [x, y, w, d, top] of [[-41.8, 46.2, 1, 1.4, 36.7], [-36.4, 39.7, 0.9, 1, 36.9], [-42.4, 33.3, 2.4, 1, 37.6], [-39.2, 33.3, 2, 1, 37.5], [-44.4, 23.7, 2, 1.1, 37.5], [-36.7, 23.8, 2, 1, 37], [-40.4, 15.4, 3.9, 1.1, 37.5], [-44.4, 9.2, 1.9, 0.9, 36.9], [-37, 9.5, 2.1, 0.9, 37]]) chimney(x, y, w, d, 33.2, top);
}
{
  // The middle, with a flat roof and machines on it. The machines are plain boxes.
  const mid = box(-52.7, -33.4, 52, 82.6); prism(BRICK, mid, LOW, 36.2, LEAD); band(STONE, mid, 35.75, 0.25, 0.45); band(STONE, mid, 34.6, 0.1, 0.2);
  for (const [a, b, c, d, z] of [[-38.2, -34.4, 63.4, 70.9, 40.05], [-49.2, -46.6, 55, 80, 37.6], [-44.5, -40.6, 56, 80, 37], [-38.5, -34.4, 53.5, 60, 38.3], [-38.5, -34.4, 74, 81.5, 38.6]]) prism(PALE, box(a, b, c, d), 36.2, z);
  // The north wing is a floor higher, and its end lower and narrower.
  for (const [X, Y, EAVE, RIDGE, hips, list] of [[[-49, -33.5], [82.6, 131.3], 37.1, 40.15, [6.5, 6.5], [[-44.6, 124.3, 2, 1.2, 42.8], [-37, 124.2, 1.7, 1.2, 42.7], [-40.5, 109.5, 4.4, 1.5, 43.6]]], [[-48, -33.6], [131.3, 150.3], 36.9, 39.9, [6, 0], [[-44.5, 141.7, 1.9, 0.9, 41.7], [-35.7, 143, 1.6, 1.3, 41.5], [-44.4, 137.1, 1.4, 1.2, 41.2], [-36, 137.4, 1.4, 1.2, 40.6]]]]) {
    const plan = box(...X, ...Y), my = (Y[0] + Y[1]) / 2, n = round((Y[1] - Y[0] - 2) / 3.25), at = Array.from({ length: n }, (_, i) => -(Y[1] - Y[0]) / 2 + 1 + ((i + 0.5) * (Y[1] - Y[0] - 2)) / n), end = Y[1] > 140;
    walls(BRICK, plan, LOW, EAVE - 0.6, { [W]: at.flatMap((c) => [sash(c, 33, 1.05, 2.2), sash(c, 28.4, 1.05, 2.4), sash(c, 24, 1.05, 2.6)]), ...(end && { [N]: [-4.6, -1.6, 1.6, 4.6].flatMap((c) => [sash(c, 33, 0.95, 2.1)]) }) }, [S, E, ...(end ? [] : [N])]);
    k.pane(BRICK, sides(plan)[E], -(Y[1] - Y[0]) / 2, (Y[1] - Y[0]) / 2, 29, EAVE - 0.6, 0); k.pane(BRICK, sides(plan)[S], X[0] - (X[0] + X[1]) / 2, X[1] - (X[0] + X[1]) / 2, 30, EAVE - 0.6, 0); if (!end) k.pane(BRICK, sides(plan)[N], (X[0] - X[1]) / 2, (X[1] - X[0]) / 2, 30, EAVE - 0.6, 0);
    band(STONE, plan, EAVE - 0.6, 0.3, 0.6); for (const z of [31.5, 27.1]) { band(STONE, plan, z, 0.28, 0.28, end ? [W, N] : [W]); band(STONE, plan, z - 0.25, 0.1, 0.25, end ? [W, N] : [W]); }
    roof(SLATE, [X[0], X[1], Y[0], Y[1]], EAVE, RIDGE, hips); if (end) { const g = sides(plan)[N], a = (X[1] - X[0]) / 2; k.slab(BRICK, g, [[-a, EAVE - 0.1], [a, EAVE - 0.1], [0, RIDGE + 0.15]], -0.45, 0); for (const j of [-1, 1]) bar(STONE, g.at(j * a, EAVE, -0.2), g.at(0, RIDGE + 0.25, -0.2), 0.55, 0.18); }
    for (const [x, y, w, d, top] of list) chimney(x, y, w, d, EAVE + 0.2, top);
  }
  k.block(PALE, sides(box(-39.4, -34, 91.5, 101.2))[W], -4.8, 4.8, 37.3, 40.2, -5.2, 0);
  // Low buildings between the offices and the suburban platforms.
  prism(BRICK, [[-57.8, 150.3], [-34, 150.3], [-34, 239.5], [-36.2, 239.5], [-52.8, 172], [-58, 158]], LOW, 29, LEAD); prism(BRICK, box(-52, -39, 154, 170.5), 28.5, 33.3, LEAD);
}

// ---------- The suburban platforms: a row of hipped slate roofs, square to Pancras Road ----------
{
  const A = [-80.6, 150], B = [-58, 244.5], long = hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / long, (B[1] - A[1]) / long], n = [t[1], -t[0]], at = (u, v, z) => P(A[0] + t[0] * u + n[0] * v, A[1] + t[1] * u + n[1] * v, z), DEEP = 24.6, COUNT = 10, step = long / COUNT, plan = [[0, 0], [0, DEEP], [long, DEEP], [long, 0]].map(([u, v]) => [A[0] + t[0] * u + n[0] * v, A[1] + t[1] * u + n[1] * v]);
  walls(SHADE, plan, LOW, 25.8); sides(plan).forEach((f, i) => { if (i === 3) for (let j = 0; j < COUNT; j++) { const c = -f.long / 2 + (j + 0.5) * step; k.block(BRICK, f, c - step / 2 - 0.45, c - step / 2 + 0.45, LOW, 25.8, 0, 0.2); head(BRICK, f, c, 3.3, 22, 22.01, 0.06, (x) => 2 * sqrt(max(0, 1 - x * x))); k.pane(BRICK, f, c - 3.3, c + 3.3, STREET, 22, 0.06); } }); band(STONE, plan, 25.6, 0.15, 0.25);
  for (let j = 0; j < COUNT; j++) { const u = j * step, m = u + step / 2, a = at(m, 4, 27.9), b = at(m, DEEP - 4, 27.9), [p, q, r, o] = [at(u, 0, 25.8), at(u, DEEP, 25.8), at(u + step, DEEP, 25.8), at(u + step, 0, 25.8)]; s.quad(SLATE, p, q, b, a); s.quad(SLATE, r, o, a, b); s.tri(SLATE, o, p, a); s.tri(SLATE, q, r, b); for (const [x, y] of [[a, b], [p, a], [o, a], [q, b], [r, b]]) bar(LEAD, x, y, 0.16); }
}

// ---------- The western concourse and the canopy, on purpose without any detail ----------
{
  const C = [-49.6, 68], n = 40, profile = [[66.5, 23.9], [62, 23.75], [58, 23.85], [54, 25.1], [50, 26.9], [46, 28.75], [42, 30.45], [38, 31.9], [34, 33], [28, 34.35], [22, 35.05], [18, 35.3]], at = (r, z, i) => { const a = PI / 2 + (PI * i) / n; return P(C[0] + r * cos(a), C[1] + r * sin(a), z); };
  for (let i = 0; i < n; i++) {
    for (let j = 1; j < profile.length; j++) s.quad(profile[j][0] >= 53 ? GLAZED : DOME, at(...profile[j - 1], i), at(...profile[j - 1], i + 1), at(...profile[j], i + 1), at(...profile[j], i));
    s.quad(PALE, at(66.5, 23.5, i), at(66.5, 23.5, i + 1), at(66.5, 23.9, i + 1), at(66.5, 23.9, i)); s.quad(PALE, at(66.5, 23.5, i + 1), at(66.5, 23.5, i), at(60.5, 23.5, i), at(60.5, 23.5, i + 1));
    s.quad(GLASS, at(60.5, LOW, i), at(60.5, LOW, i + 1), at(60.5, 22.2, i + 1), at(60.5, 22.2, i)); s.quad(PALE, at(60.5, 22.2, i), at(60.5, 22.2, i + 1), at(60.5, 23.5, i + 1), at(60.5, 23.5, i));
    s.quad(LEAD, at(17.2, 35, i), at(17.2, 35, i + 1), at(17.2, 36.5, i + 1), at(17.2, 36.5, i)); s.tri(GLAZED, at(17.2, 36.5, i), at(17.2, 36.5, i + 1), P(...C, 36.6));
  }
  // The flat roof between the concourse and the platforms.
  prism(BRICK, [[-81, 141], [-49, 132], [-49, 150.3], [-58, 150.3], [-58, 144.6], [-80.6, 150]], LOW, 24, LEAD);
  const plan = box(-34, 36, -9, OUT - 0.1); prism(STEEL, plan, 21.05, 21.35); k.lid(STEEL, plan, 21.05, true); for (let x = -31; x <= 35; x += 6.6) k.block(STEEL, { at: (u, y, d) => P(x + u, OUT - 0.4 - d, y) }, -0.15, 0.15, STREET - 1, 21.05, 0, 0.3);
}

k.lower(STREET); k.turn(TURN);
const file = await k.save();
if (process.argv[2] === "--save") writeFileSync(process.argv[3], file);
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "kings-cross-")), glb = join(dir, "model.glb");
  writeFileSync(glb, file);
  await addLandmark(process.argv[2], glb, {
    building: "r7216547", id: "kings-cross", name: "King's Cross station", replaces: ["w260720558"], by: "jasoncartwright", at: SPOT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/kings-cross.mjs. Walls, roofs and the clock tower measured from the Environment Agency's 1 m laser scan of 12 December 2020. Arches, windows, the clock and colors read from open photos, so parts under about 1 m are estimated, and the windows along York Way are typical. The western concourse and the canopy are recent work, so they are plain shapes.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
