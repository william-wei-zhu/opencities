// St Pancras in London, drawn in code, as two landmarks: George Gilbert Scott's Midland Grand Hotel of 1868 to 1876, and the station behind it with William Barlow's arched roof.
// Walls, roofs, gables and chimneys are measured from the Environment Agency's laser scan of 12 December 2020 (National LIDAR Programme, first return, 1 m), and the station's outline comes from OpenStreetMap.
// Floors, windows, spires and colors are read from openly licensed photos on Wikimedia Commons, by fitting their cameras to corners known from the scan. Parts smaller than about a meter are estimated.
// The station's newer parts, from 2007 and later, are plain shapes on purpose.
// Run with: node site/scripts/art/st-pancras.mjs places/gb/london
// Or save one as a file: node site/scripts/art/st-pancras.mjs --save out.glb [hotel|station]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, grow, lift, masonry, sides } from "./masonry.mjs";

const { PI, cos, sin, hypot, abs, min, max, round, sqrt, atan2 } = Math;
/** x runs along the hotel's front, away from the west tower, and y toward the platforms. Both count from 530110, 182890 on Britain's National Grid, and x points TURN degrees north of the grid's east.
 *  The grid itself is turned GRID degrees here. Heights are meters above the sea. */
const TURN = 28.1, GRID = 1.468;
/** The two spots the models hang on: [x, y], the same as latitude and longitude (turned with OSTN15), and the height of the map's ground there. */
const HOTEL = { spot: [20, -12], at: [51.529923, -0.125343], street: 17.36 }, STATION = { spot: [41, 110], at: [51.530988, -0.125861], street: 16.51 };

// The far-away version keeps 18 colors, so each model uses no more than that.
const BRICK = "brick #a05a45", DARK = "brick #864a3b", STONE = "stone #b7a07a", PALE = "stone #d3c19b", GRANITE = "stone #8f8580", SLATE = "slate #5f625f", LEAD = "lead #7c868c", BLUE = "paint #8397a6", IRON = "paint #5b2d30", BLACK = "paint #26262a", GLASS = "glass #39424a", SHADE = "paint #2d2523", LAMP = "lamp #f0c98a", PAVING = "stone #a9a298", GOLD = "gold #c9a04a", WHITE = "metal #c8d0d6", PANES = "metal #a9b9c3", STEEL = "metal #9aa3aa";
const S = 0, E = 1, N = 2, W = 3, LOW = 15.5;
const octagon = (x, y, r, n = 8) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * 2 * PI - PI / 2; return [x + (r / cos(PI / n)) * cos(a), y + (r / cos(PI / n)) * sin(a)]; });

function kit() {
  const k = masonry(), s = k.s, { quad, bar } = s;
  // The shared bar has its faces turned inward, which would light it from the wrong side.
  s.bar = (...all) => { s.quad = (m, ...p) => quad(m, ...p.reverse()); bar(...all); s.quad = quad; };
  const t = {
    k, s,
    /** A block on a side with a back too, so it can be seen from behind. */
    solid(m, f, u0, u1, z0, z1, d0, d1) { k.block(m, f, u0, u1, z0, z1, d0, d1); s.quad(m, f.at(u1, z0, d0), f.at(u0, z0, d0), f.at(u0, z1, d0), f.at(u1, z1, d0)); },
    prism(m, plan, z0, z1, lid = m) { s.skin(m, [lift(plan, z0), lift(plan, z1)], { cap: false }); if (lid) k.lid(lid, plan, z1); },
    /** Rings around a middle, from [radius, height] steps. */
    rings(m, x, y, steps, n = 8) { s.skin(m, steps.map(([r, z]) => lift(octagon(x, y, max(r, 0.02), n), z)), { cap: steps.at(-1)[0] > 0.05 }); },
    band(m, plan, z, out = 0.12, high = 0.28, only) { sides(plan).forEach((f, i) => { if (!only || only.includes(i)) k.block(m, f, -f.long / 2 - out, f.long / 2 + out, z, z + high, -0.02, out); }); },
    shaft(m, f, u, z0, z1, r = 0.13, d = 0.12) { const [x, , y] = f.at(u, 0, d); s.skin(m, [z0, z1].map((z) => lift(octagon(x, -y, r, 6), z)), { cap: false }); },
    /** A wall with holes. Each hole is a function of the side and the wall's material. */
    wall(m, f, z0, z1, holes = [], u0 = -f.long / 2, u1 = f.long / 2) { k.wall(m, f, u0, u1, z0, z1, 0, holes.map((h) => h(f, m))); },
    walls(m, plan, z0, z1, holes = {}, skip = []) { sides(plan).forEach((f, i) => { if (!skip.includes(i)) t.wall(m, f, z0, z1, holes[i] ?? []); }); },

    /** An arched window or doorway, with a ring of pale and red stones. `rise` over half of `w` gives a pointed arch.
     *  `lights` is 2 for a pair under a round eye. `shafts` stand at both sides. */
    arch(c, sill, spring, w, { rise = w / 2, lights = 1, shafts = true, ring = 0.42, deep = 0.4, fill = GLASS, bars = true, hood = true, n = 8, stones = 9, sillOut = 0.14 } = {}) {
      const a = w / 2, R = (a * a + rise * rise) / (2 * a), curve = (x) => sqrt(max(0, R * R - (abs(x) * a + R - a) ** 2)), top = spring + rise;
      const points = (m) => Array.from({ length: m + 1 }, (_, i) => { const x = -cos((i / m) * PI); return [c + x * a, spring + curve(x)]; });
      const around = (r, o) => r.map(([u, z], i) => { const p = r[max(0, i - 1)], q = r[min(r.length - 1, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return i === 0 ? [u - o, z] : i === r.length - 1 ? [u + o, z] : [u - ((q[1] - p[1]) / l) * o, z + ((q[0] - p[0]) / l) * o]; });
      return (f, wall) => {
        const inner = points(n), u0 = c - a, u1 = c + a;
        for (let i = 0; i < n; i++) s.quad(wall, f.at(...inner[i]), f.at(...inner[i + 1]), f.at(inner[i + 1][0], top), f.at(inner[i][0], top));
        if (ring) {
          const r = points(stones), o = around(r, ring);
          for (let i = 0; i < stones; i += 2) s.quad(PALE, f.at(...r[i], 0.05), f.at(...r[i + 1], 0.05), f.at(...o[i + 1], 0.05), f.at(...o[i], 0.05));
          if (hood) { const p = around(inner, ring), q = around(inner, ring + 0.14); for (let i = 0; i < n; i++) { s.quad(STONE, f.at(...p[i], 0.1), f.at(...p[i + 1], 0.1), f.at(...q[i + 1], 0.1), f.at(...q[i], 0.1)); s.quad(STONE, f.at(...q[i], 0.1), f.at(...q[i + 1], 0.1), f.at(...q[i + 1], 0), f.at(...q[i], 0)); } }
        }
        if (sillOut) k.block(STONE, f, u0 - 0.25, u1 + 0.25, sill - 0.2, sill, 0, sillOut);
        if (shafts) for (const j of [-1, 1]) { const u = c + j * (a + 0.24); t.shaft(GRANITE, f, u, sill, spring - 0.32); k.block(STONE, f, u - 0.24, u + 0.24, spring - 0.32, spring, 0, 0.3); }
        return { u0, u1, y0: sill, y1: top, deep, side: wall, fill(_, e) {
          for (let i = 0; i < n; i++) s.quad(wall, f.at(...inner[i + 1]), f.at(...inner[i]), f.at(...inner[i], e), f.at(...inner[i + 1], e));
          k.pane(fill, f, u0, u1, sill, spring, e);
          const head = lights === 2 ? STONE : fill, g = lights === 2 ? e + 0.12 : e;
          for (let i = 0; i < n; i++) s.quad(head, f.at(inner[i][0], spring, g), f.at(inner[i + 1][0], spring, g), f.at(...inner[i + 1], g), f.at(...inner[i], g));
          if (lights === 2) {
            // Two small arches with a shaft between them, and the eye above.
            t.shaft(GRANITE, f, c, sill, spring - 0.1, 0.1, e + 0.14); const r = rise * 0.27, z = spring + rise * 0.42; for (let i = 0; i < 8; i++) { const p = (j) => f.at(c + r * cos((j / 8) * 2 * PI), z + r * sin((j / 8) * 2 * PI), g + 0.03); s.tri(fill, f.at(c, z, g + 0.03), p(i), p(i + 1)); }
            for (const j of [-1, 1]) for (const i of [-1, 1]) { const m = c + (j * a) / 2; s.tri(STONE, f.at(m + (i * a) / 2, spring - 0.5, g), f.at(m + (i > 0 ? (i * a) / 2 : 0), spring, g), f.at(m + (i > 0 ? 0 : (i * a) / 2), spring, g)); }
          } else if (bars) { k.pane(IRON, f, c - 0.05, c + 0.05, sill, top - 0.12, e + 0.05); k.pane(IRON, f, u0, u1, spring - 0.25, spring - 0.15, e + 0.05); }
        } };
      };
    },
    /** Two or three small pointed lights side by side under a wavy ring of stones, with a patterned panel under them. */
    row(c, sill, spring, w, n = 3, { panel = true, ring = true } = {}) {
      const p = w / n, rise = p * 0.55, top = spring + rise;
      return (f, wall) => {
        const tip = (i, h) => [c - w / 2 + (i + 0.5) * p, spring + h];
        for (let i = 0; i < n; i++) {
          const l = c - w / 2 + i * p, r = l + p, m = (l + r) / 2, q = [[l, spring], [l + p * 0.16, spring + rise * 0.6], [m, top], [r - p * 0.16, spring + rise * 0.6], [r, spring]];
          s.tri(wall, f.at(l, spring), f.at(...q[1]), f.at(l, top)); s.tri(wall, f.at(l, top), f.at(...q[1]), f.at(m, top)); s.tri(wall, f.at(m, top), f.at(...q[3]), f.at(r, top)); s.tri(wall, f.at(r, top), f.at(...q[3]), f.at(r, spring));
          if (ring) { const o = [[l - 0.05, spring + 0.1], [l + p * 0.08, spring + rise * 0.8], tip(i, rise + 0.36), [r - p * 0.08, spring + rise * 0.8], [r + 0.05, spring + 0.1]]; for (let j = 0; j < 4; j++) s.quad(j % 3 ? PALE : STONE, f.at(...q[j], 0.06), f.at(...q[j + 1], 0.06), f.at(...o[j + 1], 0.06), f.at(...o[j], 0.06)); }
        }
        if (panel) { k.block(STONE, f, c - w / 2 - 0.15, c + w / 2 + 0.15, sill - 0.75, sill, 0, 0.07); for (let i = 0; i < n; i++) { const u = c - w / 2 + (i + 0.5) * p; s.quad(DARK, f.at(u - 0.27, sill - 0.38, 0.1), f.at(u, sill - 0.62, 0.1), f.at(u + 0.27, sill - 0.38, 0.1), f.at(u, sill - 0.14, 0.1)); } }
        return { u0: c - w / 2, u1: c + w / 2, y0: sill, y1: top, deep: 0.35, side: wall, fill(_, e) { k.pane(GLASS, f, c - w / 2, c + w / 2, sill, top, e); for (let i = 0; i <= n; i++) { const u = c - w / 2 + i * p + (i === 0 ? 0.08 : i === n ? -0.08 : 0); t.shaft(GRANITE, f, u, sill, spring - 0.2, 0.1, -0.12); k.block(STONE, f, u - 0.17, u + 0.17, spring - 0.2, spring + 0.05, -0.3, 0.03); } } };
      };
    },
    /** A plain window in a stone frame, with `n` lights. */
    square(c, sill, w, h, n = 2) {
      return (f) => {
        k.block(STONE, f, c - w / 2 - 0.35, c + w / 2 + 0.35, sill + h, sill + h + 0.32, 0, 0.05); k.block(STONE, f, c - w / 2 - 0.3, c + w / 2 + 0.3, sill - 0.24, sill, 0, 0.1);
        return { u0: c - w / 2, u1: c + w / 2, y0: sill, y1: sill + h, deep: 0.3, side: STONE, fill(_, e) { k.pane(GLASS, f, c - w / 2, c + w / 2, sill, sill + h, e); for (let i = 1; i < n; i++) { const u = c - w / 2 + (i * w) / n; k.block(STONE, f, u - 0.08, u + 0.08, sill, sill + h, e, e + 0.18); } if (h > 2) k.pane(STONE, f, c - w / 2, c + w / 2, sill + h * 0.62, sill + h * 0.62 + 0.12, e + 0.1); } };
      };
    },
    /** A balcony: a stone floor on brackets with an iron rail. */
    balcony(f, u0, u1, z, d = 0.95, every = 2.1) {
      t.solid(STONE, f, u0, u1, z - 0.22, z, 0, d); k.row(STONE, f, u0, u1, every, 0.3, z - 0.75, z - 0.22, 0, d * 0.75);
      k.block(IRON, f, u0, u1, z + 0.98, z + 1.05, d - 0.08, d - 0.02); k.block(IRON, f, u0, u1, z + 0.12, z + 0.17, d - 0.08, d - 0.02);
      const n = max(1, round((u1 - u0) / 0.42)); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; s.quad(IRON, f.at(u - 0.025, z, d - 0.05), f.at(u + 0.025, z, d - 0.05), f.at(u + 0.025, z + 1, d - 0.05), f.at(u - 0.025, z + 1, d - 0.05)); }
    },
    /** The cornice on its brackets, with the open parapet on top. `z` is where the brackets start. */
    crown(f, u0, u1, z = 44.55, { posts = true, high = 3.1 } = {}) {
      const g = z + high - 1.25; k.block(STONE, f, u0, u1, z - 0.25, z, 0, 0.1); k.row(STONE, f, u0, u1, 0.72, 0.32, z, g - 0.65, 0, 0.42); k.block(STONE, f, u0, u1, g - 0.65, g - 0.32, 0, 0.55); k.block(PALE, f, u0, u1, g - 0.32, g, -0.35, 0.72);
      if (!posts) return;
      t.solid(STONE, f, u0, u1, g, g + 0.14, 0.02, 0.4); t.solid(STONE, f, u0, u1, g + 1.02, g + 1.25, 0, 0.42); k.row(BRICK, f, u0, u1, 0.44, 0.19, g + 0.14, g + 1.02, 0.12, 0.3);
      const n = max(1, round((u1 - u0) / 4)); for (let i = 0; i <= n; i++) { const u = min(u1 - 0.22, max(u0 + 0.22, u0 + ((u1 - u0) * i) / n)); t.solid(BRICK, f, u - 0.22, u + 0.22, g + 0.14, g + 1.02, 0.03, 0.39); }
    },
    /** A steep roof up to a flat top, inside the parapet. */
    mansard(plan, { z0 = 46.4, z1 = 54.1, out = 0.95, run = 5.9 } = {}) { const top = grow(plan, -run); s.skin(SLATE, [lift(grow(plan, -out), z0), lift(top, z1)], { cap: false }); k.lid(LEAD, top, z1); s.skin(LEAD, [lift(grow(plan, 0.02), z0 - 0.05), lift(grow(plan, -out - 0.1), z0 + 0.03)], { cap: false }); },
    /** A pointed attic window that stands on the roof. `d` is how far its front is behind the wall below. */
    dormer(f, u, d, z, { w = 2, eave = 0.6, rise = 1.9, deep = 2.4 } = {}) {
      const a = w / 2, P = (x, h, e = 0) => f.at(u + x, z + h, -d - e), top = eave + rise;
      s.quad(BLUE, P(-a, 0), P(a, 0), P(a, eave), P(-a, eave)); s.tri(BLUE, P(-a, eave), P(a, eave), P(0, top));
      const g = a * 0.58, y = (h) => h; s.quad(GLASS, P(-g, y(0.1), -0.03), P(g, y(0.1), -0.03), P(g, eave + rise * 0.18, -0.03), P(-g, eave + rise * 0.18, -0.03)); s.tri(GLASS, P(-g, eave + rise * 0.18, -0.03), P(g, eave + rise * 0.18, -0.03), P(0, eave + rise * 0.62, -0.03)); s.quad(BLUE, P(-0.06, 0.1, -0.06), P(0.06, 0.1, -0.06), P(0.06, eave + rise * 0.6, -0.06), P(-0.06, eave + rise * 0.6, -0.06));
      for (const j of [-1, 1]) {
        const q = [P(j * a, 0), P(j * a, 0, deep), P(j * a, eave, deep), P(j * a, eave)]; s.quad(BLUE, ...(j > 0 ? q : q.reverse()));
        const r = [P(j * (a + 0.14), eave - 0.18, -0.2), P(j * (a + 0.14), eave - 0.18, deep), P(0, top + 0.08, deep), P(0, top + 0.08, -0.2)]; s.quad(SLATE, ...(j > 0 ? r : r.reverse()));
        s.bar(BLUE, P(j * (a + 0.1), eave - 0.16, -0.14), P(0, top + 0.06, -0.14), 0.2, 0.16);
      }
      s.bar(LEAD, P(0, top, -0.1), P(0, top + 0.6, -0.1), 0.09); s.bar(LEAD, P(-0.16, top + 0.4, -0.1), P(0.16, top + 0.4, -0.1), 0.09);
    },
    /** A tall brick chimney: a flat middle between round shafts. `along` turns it, in radians from x. */
    chimney(x, y, z0, z1, long = 2.9, along = PI / 2, wide = 1.15) {
      const c = cos(along), e = sin(along), P = (a, b) => [x + a * c - b * e, y + a * e + b * c], slab = (l, w) => [P(-l, -w), P(l, -w), P(l, w), P(-l, w)], a = long / 2, b = wide / 2, foot = z0 + (z1 - z0) * 0.38;
      t.prism(BRICK, slab(a + 0.15, b + 0.12), z0, foot, null); s.skin(STONE, [lift(slab(a + 0.2, b + 0.18), foot), lift(slab(a - 0.1, b - 0.1), foot + 0.45)], { cap: false });
      t.prism(BRICK, slab(a - 0.35, b - 0.12), foot, z1 - 0.6, null); for (const j of [-1, 1]) t.rings(BRICK, ...P(j * (a - 0.35), 0), [[b - 0.02, foot + 0.2], [b - 0.02, z1 - 1.15], [b + 0.12, z1 - 0.95], [b + 0.12, z1 - 0.45]]);
      s.skin(STONE, [lift(slab(a + 0.12, b + 0.1), z1 - 1.05), lift(slab(a + 0.12, b + 0.1), z1 - 0.88)], { cap: true, base: true }); s.skin(STONE, [lift(slab(a + 0.2, b + 0.2), z1 - 0.45), lift(slab(a + 0.1, b + 0.1), z1)], { cap: true, base: true });
    },
    /** A flat gable with steps or slopes. `points` lists its outline from the lower right corner around to the lower left. */
    gable(m, f, points, d0, d1, cap = STONE) { k.slab(m, f, points, d0, d1); for (let i = 1; i + 2 < points.length; i++) { const [a, b] = [points[i], points[i + 1]]; if (abs(a[0] - b[0]) < 0.05) continue; const o = 0.12; k.slab(cap, f, [[min(a[0], b[0]) - o, (a[0] < b[0] ? a : b)[1] - 0.05], [max(a[0], b[0]) + o, (a[0] < b[0] ? b : a)[1] - 0.05], [max(a[0], b[0]) + o, (a[0] < b[0] ? b : a)[1] + 0.25], [min(a[0], b[0]) - o, (a[0] < b[0] ? a : b)[1] + 0.25]], d0 - 0.08, d1 + 0.12); } },
    /** A round window: a stone ring with stones around it. */
    eye(f, u, z, r, d = 0, fill = GLASS) { const n = 12, p = (q, i) => { const a = (i / n) * 2 * PI; return f.at(u + q * cos(a), z + q * sin(a), d + 0.06); }; for (let i = 0; i < n; i++) { s.tri(fill, f.at(u, z, d + 0.06), p(r * 0.72, i), p(r * 0.72, i + 1)); s.quad(i % 2 ? STONE : PALE, p(r * 0.72, i), p(r, i), p(r, i + 1), p(r * 0.72, i + 1)); } },
    /** An iron vane or finial on a tip. */
    vane(x, y, z0, z1, arms = 0.7, m = BLACK) { const P = (a, b, z) => [x + a, z, -(y + b)], h = z1 - z0, c = z0 + h * 0.68; s.bar(m, P(0, 0, z0), P(0, 0, z1), 0.1); t.rings(m, x, y, [[0.03, z0 + h * 0.16], [0.2, z0 + h * 0.22], [0.03, z0 + h * 0.28]], 6); if (arms) { s.bar(m, P(-arms, 0, c), P(arms, 0, c), 0.08); s.bar(m, P(0, -arms, c), P(0, arms, c), 0.08); } },
  };
  return t;
}

// The floors of the hotel. The yard in front lies at 22, about 5 meters over the road.
const GROUND = 20.8, F0 = [22.4, 25.2], B1 = 28.6, F1 = [28.95, 31.7], B2 = 35.2, F2 = [35.4, 37.9], F3 = [41.4, 42.95], CROWN = 44.55;
/** What a bay has on each floor. `w` is the width of its windows. */
const bay = (t, u, w = 2.1, { ground = true, first = true, second = true, top = 3, g = u } = {}) => [
  ...(ground ? [t.arch(g, F0[0], F0[1], w + 0.1, { deep: 0.55 })] : []), ...(first ? [t.arch(u, F1[0], F1[1], w, { rise: w * 0.78, lights: 2 })] : []), ...(second ? [t.arch(u, F2[0], F2[1], w * 0.88, { rise: w * 0.62 })] : []), ...(top ? [t.row(u, F3[0], F3[1], w * (top === 3 ? 1.12 : 0.86), top)] : []),
];
/** The lines of stone between the floors. */
const courses = (t, f, u0 = -f.long / 2, u1 = f.long / 2, skip = []) => { for (const [z, h, d] of [[27.55, 0.22, 0.1], [34.3, 0.2, 0.09], [40.15, 0.26, 0.14]]) if (!skip.includes(z)) t.k.block(STONE, f, u0, u1, z, z + h, 0, d); };

function hotel() {
  const t = kit(), { k, s } = t, X = [-15.2, 87], FRONT = -13.6, BACK = 5.2, PITCH = 3.76, ORIELS = [2.3, 32.4], ARCH = 54;

  // ---------- The long front between the two towers ----------
  {
    const f = sides(box(-15.2, 77.7, FRONT, BACK))[S], mid = (-15.2 + 77.7) / 2, at = (x) => x - mid, holes = [];
    const left = [-12.9, -9.55, -6.2, -2.85], middle = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((i) => ORIELS[0] + PITCH * (i + 1)), right = [1.5, 2.5, 3.5, 4.5].map((i) => ORIELS[1] + PITCH * i), far = [59.4, 63.25, 67.1, 70.95, 74.8];
    for (const x of [...left, ...middle, ...far]) holes.push(...bay(t, at(x))); for (const x of right) holes.push(...bay(t, at(x), 2.1, { ground: x < 49 }));
    // Under the two bay windows the arches go on, and a pair of windows stands over the way to the platforms.
    for (const x of [0.45, ORIELS[0] + PITCH / 2, ORIELS[1] - PITCH / 2, ORIELS[1] + PITCH / 2]) holes.push(t.arch(at(x), ...F0, 2.2, { deep: 0.55 }));
    for (const x of [ARCH - 1.75, ARCH + 1.75]) holes.push(t.arch(at(x), 35.4, 38.2, 1.7, { rise: 1.25 }), t.row(at(x), ...F3, 1.7, 2));
    holes.push(t.arch(at(ARCH), GROUND, 27.4, 6.2, { rise: 5, deep: 3.6, fill: SHADE, bars: false, ring: 1.05, stones: 19, n: 14, shafts: false, sillOut: 0 }));
    const clear = middle.filter((x) => abs(x - ORIELS[1]) > 4.4); if (clear.length !== 6) throw new Error("The bays between the oriels don't fit");
    t.wall(BRICK, f, LOW, CROWN, holes);
    courses(t, f, at(-15.2), at(ARCH - 4.4)); courses(t, f, at(ARCH + 4.4), at(77.7));
    for (const j of [-1, 1]) { for (const i of [0, 1, 2]) t.shaft(GRANITE, f, at(ARCH + j * (3.35 + i * 0.42)), GROUND, 26.7, 0.2, 0.25); k.block(STONE, f, at(ARCH + j * 3.8) - 0.75, at(ARCH + j * 3.8) + 0.75, 26.7, 27.4, 0, 0.55); }
    k.pane(LAMP, f, at(ARCH) - 0.3, at(ARCH) + 0.3, 26.2, 27, -3.5);
    // Balconies: one along the whole first floor, and a small one for each window above it.
    t.balcony(f, at(-14.6), at(ARCH - 4.6), B1); t.balcony(f, at(ARCH + 4.6), at(77.4), B1); t.balcony(f, at(ARCH - 3.4), at(ARCH + 3.4), B2, 1);
    for (const x of [...left, ...middle, ...right, ...far]) t.balcony(f, at(x) - 1.45, at(x) + 1.45, B2, 0.7);
    const edge = 3.55; t.crown(f, at(-15.2), at(ORIELS[0] - edge)); t.crown(f, at(ORIELS[0] + edge), at(ORIELS[1] - edge)); t.crown(f, at(ORIELS[1] + edge), at(77.7));
    // Rain pipes.
    for (const x of [-11.2, -4.5, 9.8, 24.9, 39.9, 47.4, 61.3, 69]) { k.block(IRON, f, at(x) - 0.09, at(x) + 0.09, 22, CROWN - 0.9, 0.02, 0.2); k.block(IRON, f, at(x) - 0.26, at(x) + 0.26, CROWN - 0.9, CROWN - 0.3, 0, 0.35); }
    // Attic windows in two rows, the upper ones between the lower ones.
    const low = [...left, ...middle, ...right.slice(0, 3), ...far], high = [-11.2, -7.9, -4.5, 9.8, 13.5, 17.3, 21, 24.8, 39.9, 43.7, 47.4, 61.3, 65.2, 69, 72.9];
    for (const x of low) t.dormer(f, at(x), 1.15, 46.75, { w: 2.2, eave: 0.55, rise: 2.35, deep: 2.2 }); for (const x of high) t.dormer(f, at(x), 3.45, 50.2, { w: 1.6, eave: 1.05, rise: 1.5, deep: 1.9 });

    // ---------- The two bay windows, five sided, on a fan of stone ----------
    for (const x of ORIELS) {
      const plan = [[x - 3.4, FRONT + 0.1], [x - 1.75, FRONT - 1.75], [x + 1.75, FRONT - 1.75], [x + 3.4, FRONT + 0.1]], b = sides(plan), ring = (e, z) => plan.map(([p, q]) => [x + (p - x) * e, z, -(FRONT + 0.1 + (q - FRONT - 0.1) * e)]);
      s.skin(STONE, [ring(0.12, 25.6), ring(0.3, 26.6), ring(0.62, 27.5), ring(1.03, 28.3), ring(1.12, B1)], { cap: true });
      for (const i of [0, 1, 2]) {
        const w = i === 1 ? 2.2 : 1.35; t.wall(BRICK, b[i], B1, CROWN, [t.arch(0, ...F1, w, { rise: i === 1 ? 1.65 : 1.5, lights: i === 1 ? 2 : 1 }), t.row(0, 35.7, 38.1, w * 0.95, 2, { panel: false }), t.row(0, ...F3, w * 0.95, 2)]);
        courses(t, b[i]); t.balcony(b[i], -b[i].long / 2 - 0.3, b[i].long / 2 + 0.3, B1, 0.8); t.balcony(b[i], -b[i].long / 2 - 0.2, b[i].long / 2 + 0.2, B2, 0.55); t.crown(b[i], -b[i].long / 2 - 0.12, b[i].long / 2 + 0.12);
        for (const j of [-1, 1]) t.shaft(GRANITE, b[i], j * (b[i].long / 2 - 0.05), B2 + 0.1, CROWN - 0.4, 0.14, 0.08);
      }
      k.lid(LEAD, plan, 46.4);
    }
    // ---------- Three stepped gables over the front ----------
    for (const x of [...ORIELS, ARCH]) {
      const d = x === ARCH ? -0.35 : 0.2, u = at(x), outline = [[u - 3, 45.5], [u + 3, 45.5], [u + 3, 50.6], [u + 2.2, 51.9], [u + 2.2, 53], [u + 1.5, 54], [u + 1.5, 55], [u + 0.75, 56], [u + 0.75, 56.9], [u - 0.75, 56.9], [u - 0.75, 56], [u - 1.5, 55], [u - 1.5, 54], [u - 2.2, 53], [u - 2.2, 51.9], [u - 3, 50.6]];
      t.gable(BRICK, f, outline, d - 0.6, d); t.eye(f, u, 51.6, 1.25, d); k.pane(GLASS, f, u - 1.2, u + 1.2, 47.5, 49.3, d + 0.02); for (let i = 0; i <= 4; i++) t.shaft(GRANITE, f, u - 1.2 + i * 0.6, 47.4, 49.2, 0.09, d + 0.08); k.block(STONE, f, u - 1.45, u + 1.45, 49.2, 49.65, d, d + 0.14); k.block(STONE, f, u - 3.05, u + 3.05, 49.9, 50.15, d, d + 0.08);
      for (const j of [-1, 1]) k.pane(STONE, f, u + j * 1.85 - 0.18, u + j * 1.85 + 0.18, 50.8, 52.2, d + 0.03);
      // The roof behind it runs back into the main one.
      const P = (a, y, z) => [x + a, z, -y], y0 = FRONT + 0.1; for (const j of [-1, 1]) { const q = [P(j * 2.95, y0, 49.5), P(j * 2.95, -6, 49.5), P(0, -6, 54.6), P(0, y0, 54.6)]; s.quad(SLATE, ...(j > 0 ? q : q.reverse())); const c = [P(j * 2.95, y0, 46), P(j * 2.95, -6, 46), P(j * 2.95, -6, 49.5), P(j * 2.95, y0, 49.5)]; s.quad(SLATE, ...(j > 0 ? c : c.reverse())); }
      t.vane(x, FRONT - d + 0.3, 56.9, 61.2, 0.6);
    }
  }
  // The roof, its chimneys and the plain back, of which only the top shows over the station's roofs.
  {
    const body = box(-15.4, 86.8, FRONT, BACK), f = sides(body)[N], mid = (-15.4 + 86.8) / 2, xs = Array.from({ length: 19 }, (_, i) => 7 + i * 4.1);
    t.wall(BRICK, f, LOW, CROWN, xs.flatMap((x) => [t.row(mid - x, 41.4, 43, 1.7, 2, { panel: false }), t.arch(mid - x, 37, 38.6, 1.4, { shafts: false, hood: false, rise: 0.9, stones: 5, n: 6 })])); k.block(STONE, f, -f.long / 2, f.long / 2, 40.2, 40.5, 0, 0.12); t.crown(f, -f.long / 2, f.long / 2, CROWN, { posts: false });
    t.mansard(body); for (const x of xs.filter((_, i) => i % 2 === 0)) t.dormer(f, mid - x, 3.2, 50, { w: 1.5, eave: 1, rise: 1.4, deep: 1.9 });
    for (const x of [-9, -1.2, 6, 13.8, 21.3, 27.8, 37.2, 43.8, 61.8, 66, 74]) t.chimney(x, -7.6, 51.6, 58.9); for (const x of [5.8, 13.6, 21.2, 28, 37, 47.3, 62, 65.6, 74, 78]) t.chimney(x, -0.6, 52, 58.9);
    // A shorter block stands behind, beside the west tower.
    const back = box(-15.2, 3.4, 1, 10.3), b = sides(back); t.walls(BRICK, back, LOW, CROWN, { [N]: [-6, -2, 2, 6].map((u) => t.row(u, 41.4, 43, 1.7, 2, { panel: false })), [E]: [t.row(2.4, 41.4, 43, 1.5, 2, { panel: false })] }, [S, W]); for (const i of [E, N]) t.crown(b[i], -b[i].long / 2, b[i].long / 2, CROWN, { posts: false }); t.mansard(box(-22, 3.4, -9, 10.3)); t.chimney(-1.4, 8.8, 48, 58.5, 2.2, 0); t.chimney(2.4, 5.6, 47, 58, 2.2);
  }

  // ---------- The east end: a stepped gable toward King's Cross, with a turret at its corner ----------
  {
    const f = sides(box(77.7, X[1], -5.9, BACK))[E], us = [-3.35, 0, 3.35];
    t.wall(BRICK, f, LOW, CROWN, [...us.flatMap((u) => bay(t, u, 1.9, { top: 2 })), ...us.map((u) => t.square(u, 17.4, 1.2, 2.2, 1))]); courses(t, f); k.block(STONE, f, -f.long / 2, f.long / 2, 20.9, 21.7, 0, 0.18); k.block(STONE, f, -f.long / 2, f.long / 2, CROWN - 0.2, CROWN + 0.15, 0, 0.2); t.balcony(f, -5, 4, B1); t.balcony(f, -5, 4, B2, 0.7);
    const steps = [[-5.55, CROWN], [5.55, CROWN], [5.55, 47.4], [4.4, 47.4], [4.4, 49.2], [3.4, 49.2], [3.4, 51], [2.4, 51], [2.4, 52.7], [1.4, 52.7], [1.4, 54.4], [-1.4, 54.4], [-1.4, 52.7], [-2.4, 52.7], [-2.4, 51], [-3.4, 51], [-3.4, 49.2], [-4.4, 49.2], [-4.4, 47.4], [-5.55, 47.4]];
    t.gable(BRICK, f, steps, -0.7, 0); t.arch(0, 45.6, 48.4, 2, { rise: 1.6, lights: 2, deep: -0.05 })(f, BRICK).fill(null, 0.05); t.balcony(f, -1.6, 1.6, 45.3, 0.7);
    // Britannia on her pedestal, as a plain shape.
    { const [x, , y] = f.at(0, 0, -0.35); t.rings(STONE, x, -y, [[0.6, 54.5], [0.45, 55.2], [0.45, 56.6], [0.65, 56.8], [0.65, 57.1]], 4); t.rings(BLACK, x, -y, [[0.42, 57.1], [0.36, 58], [0.42, 58.7], [0.16, 59.1], [0.2, 59.4], [0.05, 59.7]], 8); s.bar(BLACK, [x, 57.1, y - 0.6], [x, 60.2, y - 0.6], 0.08); }
    t.chimney(80.5, 3.4, 47, 58.4, 2.2); t.chimney(83.5, 3.8, 46, 58, 1.8, 0);
    const q = [86.4, 5.2]; t.rings(BRICK, ...q, [[2, LOW], [2, 21], [1.75, 21.6], [1.75, 45]]); for (const z of [21.2, 28.3, 34.3, 40.15]) t.rings(STONE, ...q, [[1.88, z], [1.88, z + 0.26]]); t.rings(STONE, ...q, [[1.75, 44.3], [1.95, 44.7], [1.6, 45]]); t.rings(BRICK, ...q, [[1.55, 45], [1.55, 48.6]]); t.rings(STONE, ...q, [[1.55, 48.3], [1.9, 48.9], [1.9, 49.2]]); t.rings(BRICK, ...q, [[1.75, 49.2], [1.75, 50.6]]); t.rings(STONE, ...q, [[1.85, 50.4], [1.85, 50.7]]);
    octagon(...q, 1.6).forEach(([x, y]) => s.skin(GRANITE, [45.1, 48.3].map((z) => lift(octagon(x, y, 0.13, 6), z)), { cap: false })); t.rings(SLATE, ...q, [[1.55, 50.7], [0.12, 59]]); t.vane(...q, 59, 61, 0);
  }
  westTower(t); clockTower(t); westWing(t); yards(t);
  return t;
}

/** The great tower over the hotel's own entrance. */
function westTower(t) {
  const { k, s } = t, plan = box(-34.5, -15.1, -14.1, 6.9), all = sides(plan), cx = -24.8, cy = -3.6, f = all[S];
  const three = [-4.05, 0, 4.05], pairs = (z, h) => [-7.75, 7.75].map((u) => t.square(u, z, 0.95, h, 1));
  const lower = [
    t.arch(0, GROUND, 27, 7.4, { rise: 5.2, deep: 4, fill: SHADE, bars: false, ring: 0, shafts: false, n: 16, sillOut: 0 }), ...[-6.6, 6.6].map((u) => t.arch(u, GROUND, 24.6, 2, { rise: 1.4, deep: 2.5, fill: SHADE, bars: false, shafts: false, sillOut: 0 })),
    ...[-7.4, 7.4].map((u) => t.square(u, 30, 1.7, 2, 2)), ...pairs(36.4, 2), ...pairs(41, 2), ...pairs(47.6, 2.1),
    ...three.flatMap((u) => [t.row(u, 35.7, 37.9, 2.7, 2, { panel: false }), t.arch(u, 40, 41.7, 3, { rise: 1.9, lights: 2 }), t.arch(u, 46.7, 49.2, 3, { rise: 1.75, lights: 2 })]),
  ];
  const upper = (n) => [...three.map((u) => t.arch(u, 56, 59.7, 2.9, { rise: 2, lights: 2 })), ...(n ? [-7, 7].map((u) => t.arch(u, 55.2, 59.6, 1.3, { rise: 1.1, fill: BRICK, bars: false, deep: 0.25 })) : [])];
  t.wall(BRICK, f, LOW, 52.2, lower); for (const i of [E, W, N]) t.wall(BRICK, all[i], LOW, 52.2, i === N ? [...pairs(47.6, 2.1), ...three.map((u) => t.arch(u, 46.7, 49.2, 2.6, { rise: 1.6, lights: 2 }))] : [t.square(-6.4, 47.6, 1, 2.1, 1), t.square(6.4, 47.6, 1, 2.1, 1)]);
  // The stone ring around the great arch, with round bosses, on granite piers.
  {
    const n = 18, a = 3.7, rise = 5.2, R = (a * a + rise * rise) / (2 * a), at = (i, o) => { const x = -cos((i / n) * PI), u = x * a, z = 27 + sqrt(max(0, R * R - (abs(x) * a + R - a) ** 2)), c = x < 0 ? R - a : a - R, l = hypot(u - c, z - 27) || 1; return i === n / 2 ? [0, z + o * 1.25] : [u + ((u - c) / l) * o, z + ((z - 27) / l) * o]; };
    for (let i = 0; i < n; i++) { for (const [o, q, d, m] of [[0, 0.35, 0.12, PALE], [0.35, 1.35, 0.2, "stone #bd9f83"], [1.35, 1.6, 0.3, STONE]]) s.quad(m, f.at(...at(i, o), d), f.at(...at(i + 1, o), d), f.at(...at(i + 1, q), d), f.at(...at(i, q), d)); s.quad(STONE, f.at(...at(i, 1.6), 0.3), f.at(...at(i + 1, 1.6), 0.3), f.at(...at(i + 1, 1.6), 0), f.at(...at(i, 1.6), 0)); if (i % 2) t.eye(f, ...at(i, 0.85), 0.3, 0.2, DARK); }
    for (const j of [-1, 1]) { t.solid(GRANITE, f, j * 4.6 - 0.95, j * 4.6 + 0.95, GROUND, 26.3, -1.5, 0.5); k.block(STONE, f, j * 4.6 - 1.15, j * 4.6 + 1.15, 26.3, 27.05, 0, 0.65); }
    k.pane(LAMP, f, -0.3, 0.3, 26.2, 27, -3.9); k.pane(GLASS, f, -2.8, 2.8, 21.4, 24.4, -3.92);
  }
  for (const i of [S, E, W, N]) { const g = all[i], l = g.long / 2; for (const [z, h, d] of [[27.55, 0.5, 0.1], [34.4, 0.35, 0.14], [46.1, 0.3, 0.14]]) { if (i === S && z < 30) { k.block(STONE, g, -l, -5.8, z, z + h, 0, d); k.block(STONE, g, 5.8, l, z, z + h, 0, d); } else k.block(STONE, g, -l, l, z, z + h, 0, d); } }
  t.balcony(f, -6.2, 6.2, B2, 1.2, 4); k.block(STONE, f, -6, 6, 43.9, 45.4, 0, 0.16); k.row(STONE, f, -6, 6, 0.8, 0.4, 45.4, 46.1, 0, 0.8); t.balcony(f, -6.2, 6.2, 46.6, 1.1, 20);
  for (const u of [-6.05, -2.03, 2.03, 6.05]) { t.shaft(GRANITE, f, u, 35.5, 41.3, 0.26, 0.25); k.block(STONE, f, u - 0.42, u + 0.42, 41.3, 41.8, 0, 0.55); }
  // A gallery on brackets, then the top floor, a little wider than the shaft.
  for (const g of all) t.crown(g, -g.long / 2, g.long / 2, 51.6, { high: 3 });
  const high = grow(plan, 0.15), top = sides(high); for (const i of [S, N, E, W]) { t.wall(BRICK, top[i], 52.2, 64.6, i === S || i === N ? upper(true) : [t.arch(-6, 56, 59.7, 1.7, { rise: 1.4 }), t.arch(6, 56, 59.7, 1.7, { rise: 1.4 })]); t.crown(top[i], -top[i].long / 2, top[i].long / 2, 64.4, { high: 3.2 }); k.block(STONE, top[i], -top[i].long / 2, top[i].long / 2, 59.25, 59.55, 0, 0.1); }
  k.lid(LEAD, high, 66.3);
  // Turrets on the four corners, each with an open lantern and a lead spire.
  for (const [x, y] of high) {
    const q = [x + (x < cx ? 0.75 : -0.75), y + (y < cy ? 0.75 : -0.75)];
    t.rings(STONE, ...q, [[0.3, 50.1], [1, 51.2], [2.15, 52.3], [2.15, 53.2]]); t.rings(BRICK, ...q, [[1.95, 53.2], [1.95, 66.2]]); for (const z of [56.2, 57.7, 60.2, 61.6]) t.rings(PALE, ...q, [[2, z], [2, z + 0.28]]); t.rings(STONE, ...q, [[2, 65.4], [2.15, 65.8], [2.15, 66.9], [1.7, 67.2]]);
    t.rings(BRICK, ...q, [[1.2, 67.2], [1.2, 71]]); octagon(...q, 1.4).forEach(([a, b]) => s.skin(PALE, [67.2, 70.9].map((z) => lift(octagon(a, b, 0.2, 6), z)), { cap: false })); t.rings(STONE, ...q, [[1.5, 70.8], [1.95, 71.5], [1.95, 71.9], [1.75, 72], [1.75, 72.7]]);
    t.rings(LEAD, ...q, [[1.5, 72.3], [0.1, 82]]); octagon(...q, 1.5).forEach(([a, b]) => s.bar(BLUE, [a, 72.4, -b], [q[0] + (a - q[0]) * 0.08, 81.8, -(q[1] + (b - q[1]) * 0.08)], 0.14)); t.vane(...q, 82, 85.5, 0.6);
    // A gargoyle or two under the spire.
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + PI / 4; s.bar(STONE, [q[0] + 1.7 * cos(a), 71.6, -(q[1] + 1.7 * sin(a))], [q[0] + 2.6 * cos(a), 71.75, -(q[1] + 2.6 * sin(a))], 0.24); }
  }
  // Round piers at the foot of the front, with banded stone cones.
  for (const u of [-9.7, 9.7]) { const [x, , y] = f.at(u, 0, 0.35), q = [x, -y]; t.rings(BRICK, ...q, [[1.35, LOW], [1.35, 34.2]]); t.rings(STONE, ...q, [[1.4, 27.4], [1.45, 27.5], [1.45, 28.3]]); t.rings(STONE, ...q, [[1.35, 34.1], [1.65, 34.7], [1.65, 35], [1.25, 35.2], [1, 36.4]]); for (let i = 0; i < 5; i++) t.rings(i % 2 ? DARK : PALE, ...q, [[1 - i * 0.14, 36.4 + i * 0.55], [0.86 - i * 0.14, 36.95 + i * 0.55]]); t.rings(STONE, ...q, [[0.4, 39.1], [0.42, 39.4], [0.2, 40], [0.3, 40.4], [0.05, 41]]); }
  // The steep roof, its attic windows, railings and four finials.
  {
    const foot = box(-33, -16.6, -12.7, 5.5), peak = box(cx - 3.7, cx + 3.7, cy - 3.6, cy + 3.8), a = lift(foot, 66.3), b = lift(peak, 78.2);
    s.skin(SLATE, [a, b], { cap: false }); k.lid(LEAD, peak, 78.25); a.forEach((p, i) => s.bar(LEAD, p, b[i], 0.42)); b.forEach((p, i) => { const q = b[(i + 1) % 4]; s.bar(LEAD, p, q, 0.4); s.bar(BLACK, [p[0], 79.1, p[2]], [q[0], 79.1, q[2]], 0.07); for (let j = 0; j < 9; j++) { const v = j / 9, x = p[0] + (q[0] - p[0]) * v, y = p[2] + (q[2] - p[2]) * v; s.bar(BLACK, [x, 78.3, y], [x, 79.3, y], 0.06); } t.rings(LEAD, p[0], -p[2], [[0.5, 78], [0.12, 79.8]], 6); t.vane(p[0], -p[2], 79.8, 82.8, 0.35); });
    const r = sides(foot); for (const i of [S, N]) { for (const u of [-3.4, 3.4]) t.dormer(r[i], u, 1, 67.6, { w: 1.7, eave: 1, rise: 1.8, deep: 1.8 }); t.dormer(r[i], 0, 3.4, 71.6, { w: 1.4, eave: 1, rise: 1.5, deep: 1.6 }); }
  }
  // On the east and west sides a gable carries two chimneys and a tall stack like a lantern.
  for (const i of [E, W]) {
    const g = top[i]; t.gable(BRICK, g, [[-6, 66], [6, 66], [6, 68.6], [1.3, 74], [-1.3, 74], [-6, 68.6]], -1.1, 0.02); for (const u of [-4, -2.3, 2.3, 4]) k.pane(STONE, g, u - 0.35, u + 0.35, 67.4, 69.3, 0.06);
    const at = (u) => { const [x, , y] = g.at(u, 0, -0.75); return [x, -y]; }; for (const u of [-4.3, 4.3]) t.chimney(...at(u), 67, 77.6, 2.2, PI / 2, 1.3);
    const q = at(0); t.rings(BRICK, ...q, [[1.15, 66], [1.15, 77]]); t.rings(STONE, ...q, [[1.2, 76.8], [1.4, 77.1], [1.4, 77.3], [1.05, 77.5]]); t.rings(BRICK, ...q, [[0.95, 77.5], [0.95, 78.8]]); t.rings(STONE, ...q, [[1.1, 78.7], [1.15, 79], [0.95, 79.3], [0.85, 80.4], [0.55, 80.9]]);
  }
}

/** The clock tower at the east end. */
function clockTower(t) {
  const { k, s } = t, plan = box(77.7, 87, -15.2, -5.9), all = sides(plan), cx = 82.35, cy = -10.55, two = [-1.75, 1.75];
  const shaft = (i) => (i === N ? [] : [
    ...(i === W ? [] : [...two.map((u) => t.arch(u, ...F0, 1.5, { rise: 0.95 })), ...two.map((u) => t.arch(u, 29.3, 31.9, 1.75, { rise: 1.45, lights: 2 })), ...two.flatMap((u) => [t.row(u, 35.7, 38.2, 1.75, 2, { panel: false }), t.row(u, 40.9, 42.9, 1.75, 2, { panel: false })])]),
    ...(i === W ? [] : two.map((u) => t.arch(u, 46.3, 52.4, 1.8, { rise: 1.7, lights: 2 }))), ...(i === E ? two.map((u) => t.square(u, 17.4, 0.9, 2.2, 1)) : []),
  ]);
  all.forEach((f, i) => {
    t.wall(BRICK, f, LOW, 57.3, shaft(i)); const l = f.long / 2;
    for (const [z, h, d] of [[20.9, 0.8, 0.2], [27.55, 0.25, 0.12], [34.4, 0.25, 0.12], [40.1, 0.25, 0.12], [44.6, 0.4, 0.2], [52.1, 0.3, 0.12]]) if (i !== N && (i !== W || z > 45) && !(z === 52.1 && i !== W)) k.block(STONE, f, -l - d, l + d, z, z + h, 0, d);
    if (i === S || i === E) { t.balcony(f, -3.6, 3.6, B1 + 0.4, 0.8); k.block(STONE, f, -3.7, 3.7, 45, 45.4, 0, 0.85); k.row(STONE, f, -3.7, 3.7, 0.75, 0.36, 44.3, 45, 0, 0.7); k.row(STONE, f, -3.6, 3.6, 0.5, 0.2, 45.4, 46.2, 0.5, 0.7); k.block(STONE, f, -3.7, 3.7, 46.2, 46.4, 0.4, 0.85); }
    if (i === W) t.eye(f, 0, 49.9, 1.6, 0, STONE); for (const u of [-3.6, 3.6]) t.shaft(GRANITE, f, u, 46.4, 52.2, 0.16, 0.1);
    // Brackets under the clock's floor.
    k.row(STONE, f, -l + 0.6, l - 0.6, 0.86, 0.36, 56.6, 58.1, 0, 0.5); k.block(STONE, f, -l - 0.3, l + 0.3, 58.1, 58.7, 0, 0.62); t.solid(STONE, f, -l + 0.9, l - 0.9, 58.7, 58.9, 0.3, 0.6); k.row(STONE, f, -l + 0.9, l - 0.9, 0.6, 0.24, 58.9, 59.5, 0.35, 0.55); t.solid(STONE, f, -l + 0.9, l - 0.9, 59.5, 59.75, 0.28, 0.62);
  });
  const clock = grow(plan, 0.25), c = sides(clock), h = c[0].long / 2; k.lid(LEAD, clock, 65);
  c.forEach((f) => {
    t.wall(BRICK, f, 57.3, 65.2, []); const a = h - 1.05, apex = 70.6;
    k.slab(BRICK, f, [[-a, 65], [a, 65], [0, apex - 0.35]], -0.55, 0.02); for (const j of [-1, 1]) { s.bar(LEAD, f.at(j * (a + 0.15), 65, -0.1), f.at(0, apex, -0.1), 0.85, 0.24); for (let i = 1; i < 9; i++) { const v = i / 9.5; k.pane(PALE, f, j * (a - 0.55) * (1 - v) - 0.18, j * (a - 0.55) * (1 - v) + 0.18, 65 + (apex - 66.4) * v, 65.28 + (apex - 66.4) * v, 0.06); } }
    // The gable's own roof runs back into the spire.
    const p = (u, z, d) => f.at(u, z, d); for (const j of [-1, 1]) { const q = [p(j * a, 65, -0.3), p(j * a, 65, -3.2), p(0, apex - 0.2, -3.2), p(0, apex - 0.2, -0.3)]; s.quad(SLATE, ...(j > 0 ? q : q.reverse())); }
    { const [x, , y] = f.at(0, 0, -0.1); t.rings(LEAD, x, -y, [[0.16, apex], [0.1, apex + 1], [0.34, apex + 1.3], [0.1, apex + 1.6], [0.26, apex + 1.95], [0.03, apex + 2.4]], 6); }
    t.eye(f, 0, 67.1, 0.7, 0.02, STONE); k.pane(PALE, f, -a, -2.3, 64.3, 64.7, 0.05); k.pane(PALE, f, 2.3, a, 64.3, 64.7, 0.05); k.pane(PALE, f, -a + 0.3, -2.4, 62.2, 62.9, 0.05); k.pane(PALE, f, 2.4, a - 0.3, 62.2, 62.9, 0.05);
    k.hoop(STONE, f, [0, 62.55], [[2.3, 0], [2.3, 0.22], [2.05, 0.34], [1.86, 0.16]], 32); dial(t, f, 0, 62.55, 1.88);
  });
  // The four corner turrets, with spirelets of pale and dark stone.
  for (const [x, y] of clock) {
    const q = [x + (x < cx ? 0.8 : -0.8), y + (y < cy ? 0.8 : -0.8)]; t.rings(STONE, ...q, [[0.25, 54.6], [0.5, 55.4], [0.9, 56.6], [1.6, 58.1], [1.6, 58.8]]); t.rings(BRICK, ...q, [[1.35, 58.7], [1.35, 64.9]]); t.rings(STONE, ...q, [[1.4, 64.6], [1.55, 65], [1.55, 65.3], [1.2, 65.5]]); t.rings(BRICK, ...q, [[0.85, 65.4], [0.85, 68]]);
    octagon(...q, 1.05).forEach(([a, b]) => s.skin(GRANITE, [65.4, 67.7].map((z) => lift(octagon(a, b, 0.13, 6), z)), { cap: false })); t.rings(STONE, ...q, [[1.15, 67.6], [1.35, 68.1], [1.35, 68.3], [1.05, 69.1]]); const n = 9; for (let i = 0; i < n; i++) { const r = (v) => 0.98 * (1 - v / (n + 1.2)); t.rings(i % 2 ? DARK : PALE, ...q, [[r(i), 69.1 + i * 0.5], [r(i + 1), 69.6 + i * 0.5]]); } t.rings(STONE, ...q, [[0.16, 73.6], [0.3, 73.9], [0.12, 74.2], [0.2, 74.4], [0.03, 74.7]], 6);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + PI / 4; s.bar(STONE, [q[0] + 1.2 * cos(a), 68, -(q[1] + 1.2 * sin(a))], [q[0] + 1.85 * cos(a), 68.15, -(q[1] + 1.85 * sin(a))], 0.2); }
  }
  // The slate roof, the open lantern and the spire.
  const sq = (r) => box(cx - r, cx + r, cy - r, cy + r), hips = (r0, z0, r1, z1, w) => { const a = lift(sq(r0), z0), b = lift(sq(r1), z1); a.forEach((p, i) => s.bar(LEAD, p, b[i], w)); };
  s.skin(SLATE, [lift(sq(4.15), 65), lift(sq(1.95), 78.3)], { cap: false }); hips(4.15, 65, 1.95, 78.3, 0.4); t.prism(LEAD, sq(2.15), 78.2, 78.6); t.prism(LEAD, sq(1.75), 78.6, 79.2); t.prism(SHADE, sq(1.2), 79.2, 82.3);
  for (const f of sides(sq(1.65))) { for (const u of [-0.55, 0.55]) s.bar(LEAD, f.at(u, 79.2, 0), f.at(u, 81.4, 0), 0.18); k.block(LEAD, f, -1.65, 1.65, 81.4, 82.4, -0.2, 0.08); for (const u of [-1.1, 0, 1.1]) k.slab(LEAD, f, [[u - 0.55, 82.4], [u + 0.55, 82.4], [u, 83.5]], -0.12, 0.1); }
  for (const [x, y] of sq(1.65)) { s.bar(LEAD, [x, 79, -y], [x, 82.5, -y], 0.42); t.rings(LEAD, x, y, [[0.3, 82.5], [0.34, 83], [0.05, 83.9]], 6); }
  s.skin(SLATE, [lift(sq(1.55), 82.4), lift(sq(0.42), 90.3)], { cap: false }); hips(1.55, 82.4, 0.42, 90.3, 0.24); s.skin(LEAD, [lift(sq(0.5), 90.2), lift(sq(0.1), 93.8)]); t.vane(cx, cy, 93.8, 98.3, 0.8);
}

/** A clock face with its hands at ten past ten. The face is a picture that glows after dark. */
let face;
function dial(t, f, u, z, r) {
  if (t.dial === undefined) t.dial = t.k.addPicture(face);
  // A picture isn't moved with the rest in `placed`, so it is put at its final spot here.
  const moved = { at: (...p) => { const [x, y, q] = f.at(...p); return [x - HOTEL.spot[0], y, q + HOTEL.spot[1]]; } };
  t.k.picture(t.dial, moved, [u, z], 0.17, Array.from({ length: 28 }, (_, i) => [r * cos((i / 28) * 2 * PI), r * sin((i / 28) * 2 * PI)]), [2 * r, 2 * r]);
  for (const [angle, long, wide] of [[305, 0.52, 0.17], [60, 0.8, 0.11]]) { const a = (angle * PI) / 180, c = sin(a), e = cos(a), p = (l, w) => [u + (l * c + w * e) * r, z + (l * e - w * c) * r]; t.k.slab(BLACK, f, [p(-0.16, -wide / 2), p(-0.16, wide / 2), p(long * 0.8, wide / 2), p(long, 0), p(long * 0.8, -wide / 2)], 0.21, 0.27); }
}
async function drawFace() {
  const c = 256, on = (q, r) => [c + r * sin(q), c - r * cos(q)], petals = Array.from({ length: 8 }, (_, i) => { const [x, y] = on((i / 8) * 2 * PI, 62); return `<circle cx="${x}" cy="${y}" r="62" fill="none" stroke="#4a4a4c" stroke-width="4"/>`; }).join(""), names = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  // Numerals are drawn as strokes, so no font is needed. Each stands with its foot toward the middle.
  const wide = { I: 9, V: 24, X: 24 }, numerals = names.map((n, i) => { const all = [...n].reduce((q, l) => q + wide[l], 0); let x = -all / 2; const d = [...n].map((l) => { const a = x + 2, b = x + wide[l] - 2, m = (a + b) / 2; x += wide[l]; return l === "I" ? `M${m} -22V22` : l === "V" ? `M${a} -22L${m} 22L${b} -22` : `M${a} -22L${b} 22M${b} -22L${a} 22`; }).join(""), [px, py] = on((i / 12) * 2 * PI, 186); return `<path d="${d}" transform="translate(${px} ${py}) rotate(${i * 30})" fill="none" stroke="#1d1d20" stroke-width="7"/>`; }).join("");
  const ticks = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * 2 * PI, [x, y] = on(a, 224), [p, q] = on(a, 238); return `<path d="M${x} ${y}L${p} ${q}" stroke="#1d1d20" stroke-width="${i % 5 ? 3 : 8}"/>`; }).join("");
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#b99b52"/><circle cx="256" cy="256" r="246" fill="#efeadb"/><circle cx="256" cy="256" r="222" fill="none" stroke="#1d1d20" stroke-width="3"/><circle cx="256" cy="256" r="150" fill="none" stroke="#1d1d20" stroke-width="4"/>${petals}${numerals}${ticks}</svg>`)).png().toBuffer();
}

/** The curved wing down to Euston Road, with two spired towers at its far end. */
function westWing(t) {
  const { k, s } = t;
  // The curve is part of a circle through three spots on the scan.
  const [A, B, C] = [[-43.9, -37.6], [-41.4, -23.6], [-34.2, -14]], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const [m, n] = [mid(A, B), mid(B, C)], u = [B[0] - A[0], B[1] - A[1]], v = [C[0] - B[0], C[1] - B[1]], det = u[0] * v[1] - u[1] * v[0], p = u[0] * m[0] + u[1] * m[1], q = v[0] * n[0] + v[1] * n[1], O = [(p * v[1] - q * u[1]) / det, (u[0] * q - v[0] * p) / det], R = hypot(A[0] - O[0], A[1] - O[1]);
  let [a0, a1] = [A, C].map(([x, y]) => atan2(y - O[1], x - O[0])); if (a1 - a0 > PI) a1 -= 2 * PI; if (a0 - a1 > PI) a1 += 2 * PI;
  const BAYS = 9, curve = Array.from({ length: BAYS + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / BAYS; return [O[0] + R * cos(a), O[1] + R * sin(a)]; });
  const plan = [[-65.4, -44.6], [-43.9, -44.2], ...curve, [-34.2, 9.2], [-36, 11.8], [-51.4, 11.8], [-66, -33.8]], all = sides(plan), last = all.length - 1;
  all.forEach((f, i) => {
    const l = f.long / 2, curved = i >= 2 && i < 2 + BAYS;
    if (curved) {
      t.wall(BRICK, f, LOW, CROWN, bay(t, 0, 1.55, { top: 2 })); courses(t, f); t.balcony(f, -l, l, B1, 0.9, 1.6); t.balcony(f, -1.15, 1.15, B2, 0.65); t.crown(f, -l - 0.05, l + 0.05);
      t.dormer(f, 0, 1.1, 46.75, { w: 1.95, eave: 0.5, rise: 2.2, deep: 2.2 }); if (i > 2) t.dormer(f, -l + 0.1, 3.3, 50.2, { w: 1.4, eave: 1, rise: 1.4, deep: 1.9 });
    } else if (i === 0) {
      // The end toward Euston Road, between its towers.
      t.wall(BRICK, f, LOW, CROWN, [-2.6, 0, 2.6].flatMap((x) => bay(t, x, 1.45, { top: 2 }))); courses(t, f); t.balcony(f, -4.2, 4.2, B1); t.crown(f, -4.8, 4.8);
    } else if (i === last - 1 || i === last) {
      // The side on Midland Road is plainer: stone frames on four floors, and small arches under the cornice.
      const w = i === last ? 5.2 : f.long, c = max(1, round(w / 3.6)), xs = Array.from({ length: c }, (_, j) => (i === last ? [-2.6, 0.9][j] : -l + ((j + 0.5) * f.long) / c));
      t.wall(BRICK, f, LOW, CROWN, xs.filter((x) => x !== undefined).flatMap((x) => (i === last ? bay(t, x, 1.7, { top: 2 }) : [t.square(x, 18.8, 1.5, 2, 2), t.square(x, 24, 1.7, 3, 2), t.square(x, 30, 1.7, 3, 2), t.square(x, 36, 1.7, 2.6, 2), t.row(x, ...F3, 1.6, 2)]))); courses(t, f); t.crown(f, -l, l);
      if (i !== last) xs.forEach((x, j) => { t.dormer(f, x, 1.1, 46.75, { w: 1.95, eave: 0.5, rise: 2.2, deep: 2.2 }); if (j) t.dormer(f, x - f.long / c / 2, 3.3, 50.2, { w: 1.4, eave: 1, rise: 1.4, deep: 1.9 }); });
    } else if (i !== 1) { const c = max(1, round(f.long / 4)); t.wall(BRICK, f, LOW, CROWN, f.long < 5 ? [] : Array.from({ length: c }, (_, j) => t.row(-l + ((j + 0.5) * f.long) / c, 42, 43.2, 1.6, 2, { panel: false }))); t.crown(f, -l, l, CROWN, { posts: false }); }
  });
  t.mansard(plan);
  // The higher roof between the two towers.
  { const P = (x, y, z) => [x, z, -y], r = [-60, -49.4, -43.6, -35.5], e = 47, h = 57.8, g = [-56.8, -52.6, -41.2, -38]; const a = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([x, y]) => P(x, y, e)), b = [[g[0], g[2]], [g[1], g[2]], [g[1], g[3]], [g[0], g[3]]].map(([x, y]) => P(x, y, h)); s.skin(SLATE, [a, b], { cap: false }); k.lid(LEAD, box(...g), h); a.forEach((p, i) => s.bar(LEAD, p, b[i], 0.25)); }
  for (const [x, y, turn] of [[-60, -33.8, 0.15], [-52.2, -32.9, 0.15], [-57.4, -27.9, -0.3], [-48.8, -23.8, -0.35], [-56.2, -21.8, -0.3], [-48, -20, -0.35], [-44, -13.4, -0.6], [-55.6, -13.4, -0.3], [-41, -10.8, -0.7], [-40.6, 5.7, 0]]) t.chimney(x, y, 51.6, 58.6, 2.8, turn);
  // Crow-stepped gables over Midland Road and at the north end.
  {
    const f = all[last - 1], step = (c, w, z) => [[c - w, 45.6], [c + w, 45.6], [c + w, z - 4.6], [c + w * 0.66, z - 4.6], [c + w * 0.66, z - 2.3], [c + w * 0.33, z - 2.3], [c + w * 0.33, z], [c - w * 0.33, z], [c - w * 0.33, z - 2.3], [c - w * 0.66, z - 2.3], [c - w * 0.66, z - 4.6], [c - w, z - 4.6]];
    for (const c of [-8.2, -16.8]) { t.gable(BRICK, f, step(c, 3.2, 56.4), -0.8, 0.1); t.eye(f, c, 51.4, 1.1, 0.1); const P = (u, z, d) => f.at(u, z, d); for (const j of [-1, 1]) { const q = [P(c + j * 3, 49.6, -0.5), P(c + j * 3, 49.6, -6.5), P(c, 54.6, -6.5), P(c, 54.6, -0.5)]; s.quad(SLATE, ...(j > 0 ? q : q.reverse())); const w = [P(c + j * 3, 46, -0.5), P(c + j * 3, 46, -6.5), P(c + j * 3, 49.6, -6.5), P(c + j * 3, 49.6, -0.5)]; s.quad(BRICK, ...(j > 0 ? w : w.reverse())); } }
  }
  for (const [x, y] of [[-62.1, -41.4], [-46.9, -41]]) spired(t, x, y);
}
/** One of the two square towers at the end of the wing, open at the top under a steep spire. */
function spired(t, x, y) {
  const { k, s } = t, r = 3.2, base = box(x - r - 0.1, x + r + 0.1, y - r - 0.1, y + r + 0.1), top = box(x - 2.55, x + 2.55, y - 2.55, y + 2.55);
  sides(base).forEach((f) => { t.wall(BRICK, f, LOW, CROWN, [t.arch(0, ...F0, 1.5, { rise: 1 }), t.arch(0, 29.6, 32, 1.3, { rise: 1.15 }), t.arch(0, 36, 38.2, 1.25, { rise: 1 }), t.arch(0, 41.3, 42.9, 1.1, { rise: 0.75 })]); courses(t, f); k.block(STONE, f, -r - 0.2, r + 0.2, 28.4, 28.8, 0, 0.2); t.balcony(f, -1.1, 1.1, B2 + 0.5, 0.6); t.crown(f, -r - 0.1, r + 0.1); }); k.lid(LEAD, base, 46.4);
  sides(top).forEach((f) => {
    t.wall(BRICK, f, 46.4, 57.6, [t.arch(0, 48, 49.6, 1.5, { rise: 0.5, shafts: false }), t.arch(0, 51.6, 55.4, 1.6, { rise: 1.4, lights: 2, fill: SHADE })]); k.block(STONE, f, -2.65, 2.65, 51, 51.25, 0, 0.14); k.block(STONE, f, -2.65, -1.25, 55.1, 55.45, 0, 0.16); k.block(STONE, f, 1.25, 2.65, 55.1, 55.45, 0, 0.16);
    for (const u of [-2.35, -1.75, 1.75, 2.35]) { t.shaft(GRANITE, f, u, 47.2, 51, 0.13, 0.1); t.shaft(GRANITE, f, u, 51.3, 55.1, 0.13, 0.1); }
    k.slab(BRICK, f, [[-2.1, 57.4], [2.1, 57.4], [0, 61.3]], -0.4, 0.05); t.eye(f, 0, 58.8, 0.6, 0.05, STONE); for (const j of [-1, 1]) { s.bar(LEAD, f.at(j * 2.3, 57.3, -0.05), f.at(0, 61.7, -0.05), 0.6, 0.2); for (let i = 1; i < 6; i++) { const v = i / 6.5; k.pane(PALE, f, j * 1.75 * (1 - v) - 0.17, j * 1.75 * (1 - v) + 0.17, 57.5 + 3.5 * v, 57.75 + 3.5 * v, 0.08); } const P = (u, z, d) => f.at(u, z, d), q = [P(j * 2.2, 57.4, -0.1), P(j * 2.2, 57.4, -2.2), P(0, 61.6, -2.2), P(0, 61.6, -0.1)]; s.quad(SLATE, ...(j > 0 ? q : q.reverse())); }
  });
  t.band(STONE, top, 57.3, 0.18, 0.3); const sq = (w) => box(x - w, x + w, y - w, y + w); s.skin(SLATE, [lift(sq(2.5), 57.5), lift(sq(0.16), 67.6)]); lift(sq(2.5), 57.5).forEach((p, i) => s.bar(LEAD, p, lift(sq(0.16), 67.6)[i], 0.32)); t.rings(LEAD, x, y, [[0.2, 67.4], [0.14, 67.9], [0.42, 68.3], [0.2, 68.6], [0.34, 69], [0.05, 69.5]], 6);
}

/** The raised yard in front, the low porch on Euston Road and the plain newer buildings behind the wing. */
function yards(t) {
  const { k, s } = t, P = ([x, y], z) => [x, z, -y];
  // The yard rises from the road's level at its west end. Its height along the front and along the road is read from the scan.
  const xs = [-36, -30, -24, -15, 0, 15, 30, 45, 60, 72, 87.4], near = [20.4, 20.8, 21, 21.3, 21.7, 21.9, 22, 22.1, 22.2, 22.3, 22.6], far = [19.2, 19.2, 19.3, 19.8, 20.3, 20.9, 21.4, 21.7, 22, 22.3, 22.6], edge = [-43, -43, -44, -44, -43.6, -42.6, -41.4, -40, -38.7, -37.8, -36.6];
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = [xs[i], -13.9], b = [xs[i + 1], -13.9], c = [xs[i + 1], edge[i + 1]], d = [xs[i], edge[i]], m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], z = (n, f) => (n + f) / 2 + 0.25, e = m(a, d), g = m(b, c), ze = z(near[i], far[i]), zg = z(near[i + 1], far[i + 1]);
    s.quad(PAVING, P(e, ze), P(g, zg), P(b, near[i + 1]), P(a, near[i])); s.quad(PAVING, P(d, far[i]), P(c, far[i + 1]), P(g, zg), P(e, ze));
    // The brick wall that holds it up, with a stone parapet.
    s.quad(BRICK, P(d, LOW), P(c, LOW), P(c, far[i + 1]), P(d, far[i])); if (xs[i] >= -15) { const f = sides([d, c, b, a])[0]; const l = f.long / 2, w = (u) => far[i] + ((far[i + 1] - far[i]) * (u + l)) / f.long; s.bar(STONE, f.at(-l, w(-l) + 0.45, -0.2), f.at(l, w(l) + 0.45, -0.2), 0.36, 1.1); }
  }
  { const m = 20.05, y = -28.45; s.quad(PAVING, P([-45.2, -43], 19.2), P([-36, -43], 19.2), P([-36, y], m), P([-45.2, y], m)); s.quad(PAVING, P([-45.2, y], m), P([-36, y], m), P([-36, -13.9], 20.4), P([-38, -13.9], 20.4)); s.quad(BRICK, P([-45.2, -43], LOW), P([-36, -43], LOW), P([-36, -43], 19.2), P([-45.2, -43], 19.2)); }
  s.quad(BRICK, P([87.4, -36.6], LOW), P([87.4, -13.9], LOW), P([87.4, -13.9], 22.6), P([87.4, -36.6], 22.6));
  // The porch toward the road, with a terrace on top.
  { const plan = box(-61.2, -47.6, -50.8, -44.4), f = sides(plan); t.walls(BRICK, plan, LOW, 26.6, { [S]: [-4.3, 0, 4.3].map((u) => t.arch(u, 19.4, 22.6, 3, { rise: 2, fill: SHADE, bars: false, deep: 1.2, stones: 11, sillOut: 0 })), [E]: [t.arch(0, 19.4, 22.6, 3, { rise: 2, fill: SHADE, bars: false, deep: 1.2, stones: 11, sillOut: 0 })], [W]: [t.arch(0, 19.4, 22.6, 3, { rise: 2, fill: SHADE, bars: false, deep: 1.2, stones: 11, sillOut: 0 })] }, [N]); for (const i of [S, E, W]) t.crown(f[i], -f[i].long / 2, f[i].long / 2, 25.4, { high: 2.9 }); k.lid(LEAD, plan, 27); }
  // Plain blocks: the newer wing on Midland Road, and the low roofs between it and the platforms.
  const flat = (m, plan, z, rows = [], lid = LEAD) => { t.walls(m, plan, LOW, z, Object.fromEntries(rows)); k.lid(lid, plan, z); };
  const wing = [[-50.9, 11.8], [-33.2, 11.8], [-33.2, 36.6], [-43.2, 37.4]]; flat(BRICK, wing, 41.2, [[3, [-10.5, -7, -3.5, 0, 3.5, 7, 10.5].flatMap((u) => [18.8, 23.6, 28.4, 33.2, 37].map((z) => t.square(u, z, 1.5, 2.2, 2)))]]);
  flat(BRICK, [[-43.2, 37.4], [-33.2, 36.6], [-18, 66.8], [-35, 70.3]], 31.5); t.prism(BRICK, box(-33.2, -16, 6.5, 66.5), LOW, 32.8, LEAD); { const a = [[-16, 6.5], [0.3, 6.5], [0.3, 66.5], [-16, 66.5]]; s.skin(BRICK, [lift(a, LOW), [P(a[0], 32.5), P(a[1], 36), P(a[2], 36), P(a[3], 32.5)]], { cap: false }); s.quad(SLATE, P(a[0], 32.5), P(a[1], 36), P(a[2], 36), P(a[3], 32.5)); }
}

/** Barlow's roof: half its section, as [meters from the ridge, height], from the scan. */
const RIDGE = 41.2, SPAN = [[0, 54.4], [4, 54], [8, 53.05], [12, 51.65], [16, 49.9], [20, 47.6], [23.5, 45.3], [27, 42.7], [30, 40.3], [33, 37.6], [35, 35.8], [36.8, 34]];
const vault = (d) => { const x = abs(d); for (let i = 1; i < SPAN.length; i++) if (x <= SPAN[i][0]) { const [a, b] = [SPAN[i - 1], SPAN[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return SPAN.at(-1)[1]; };
function station() {
  const t = kit(), { k, s } = t, P = (x, y, z) => [x, z, -y], Y = [11.6, 212], xs = [...SPAN.slice(1).map(([d]) => -d).reverse(), 0, ...SPAN.slice(1).map(([d]) => d)], GLAZED = 23.5;
  // Slate on the lower slopes, and glass in ridges and furrows on the upper ones, three to each of the iron ribs.
  const n = 67, step = (Y[1] - Y[0]) / n;
  for (let i = 0; i + 1 < xs.length; i++) {
    const [a, b] = [xs[i], xs[i + 1]], [p, q] = [RIDGE + a, RIDGE + b], [za, zb] = [vault(a), vault(b)];
    if (min(abs(a), abs(b)) >= GLAZED) { for (let j = 0; j < 8; j++) { const y0 = Y[0] + ((Y[1] - Y[0]) * j) / 8, y1 = Y[0] + ((Y[1] - Y[0]) * (j + 1)) / 8; s.quad(SLATE, P(p, y0, za), P(q, y0, zb), P(q, y1, zb), P(p, y1, za)); } continue; }
    for (let j = 0; j < n; j++) { const y0 = Y[0] + j * step, m = y0 + step / 2, y1 = y0 + step, up = 0.62; s.quad(PANES, P(p, y0, za), P(q, y0, zb), P(q, m, zb + up), P(p, m, za + up)); s.quad(PANES, P(p, m, za + up), P(q, m, zb + up), P(q, y1, zb), P(p, y1, za)); s.bar(WHITE, P(p, m, za + up + 0.03), P(q, m, zb + up + 0.03), 0.16); }
  }
  for (const d of [-GLAZED, 0, GLAZED]) { const z = vault(d) + 0.45; s.bar(LEAD, P(RIDGE + d, Y[0], z), P(RIDGE + d, Y[1], z), d ? 0.5 : 1.1, 0.5); }
  // The two glazed ends. The iron frame stands in front of the glass, under a white lattice arch.
  for (const [y, out] of [[Y[0], -1], [Y[1], 1]]) {
    const at = (d, z, e) => [RIDGE + d, z, -(y + out * e)], quad = (m, a, b, c, d) => s.quad(m, ...(out < 0 ? [a, b, c, d] : [d, c, b, a])), inner = (d) => max(34, vault(min(36.8, abs(d) * 1.055)) - 2.1), LOWER = 34, half = 33.6;
    const cuts = Array.from({ length: 13 }, (_, i) => -half + (i * 2 * half) / 12);
    for (let i = 0; i < 12; i++) { const [a, b] = [cuts[i], cuts[i + 1]]; for (let j = 0; j < 2; j++) { const p = a + ((b - a) * j) / 2, q = a + ((b - a) * (j + 1)) / 2; quad(GLASS, at(p, LOWER, 0), at(q, LOWER, 0), at(q, inner(q), 0), at(p, inner(p), 0)); } }
    const edges = [...new Set([...xs, ...xs.slice(1).map((v, i) => (v + xs[i]) / 2)])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < edges.length; i++) { const [a, b] = [edges[i], edges[i + 1]], g = (d) => min(vault(d), inner(d)); quad(WHITE, at(a, g(a), 0.55), at(b, g(b), 0.55), at(b, vault(b) + 0.4, 0.55), at(a, vault(a) + 0.4, 0.55)); quad(WHITE, at(a, vault(a) + 0.4, 0.55), at(b, vault(b) + 0.4, 0.55), at(b, vault(b) + 0.4, -0.5), at(a, vault(a) + 0.4, -0.5)); quad(WHITE, at(a, g(a), 0), at(b, g(b), 0), at(b, g(b), 0.55), at(a, g(a), 0.55)); s.bar(STEEL, at(a, g(a) + 0.35, 0.6), at(b, vault(b), 0.6), 0.12); s.bar(STEEL, at(b, g(b) + 0.35, 0.6), at(a, vault(a), 0.6), 0.12); }
    for (const c of cuts.slice(1, -1)) if (inner(c) > LOWER + 0.5) s.bar(BLUE, at(c, LOWER, 0.25), at(c, inner(c), 0.25), 0.55, 0.4);
    for (const z of [35.2, 40, 44.6, 49]) { let d = half; while (d > 0 && inner(d) < z) d -= 0.25; s.bar(BLUE, at(-d, z, 0.25), at(d, z, 0.25), 0.45, 0.45); }
    for (let c = -half + 1.4; c < half; c += 1.4) if (inner(c) > LOWER + 1) s.bar(BLUE, at(c, LOWER, 0.1), at(c, inner(c), 0.1), 0.11);
  }
  // ---------- The long side on Pancras Road: brick with pointed arches under a slate slope ----------
  {
    const wall = [[83.8, 5.4], [84.1, 33.6], [86.4, 103.5], [85.7, 139.6], [85.2, 181.1], [85.4, 193.1], [86.6, 215.8]], TOP = 28.9;
    for (let i = 0; i + 1 < wall.length; i++) {
      const [a, b] = [wall[i], wall[i + 1]], f = sides([a, b, [60, b[1]], [60, a[1]]])[0], c = max(1, round(f.long / 7.45)), l = f.long / 2, at = (j) => -l + ((j + 0.5) * f.long) / c;
      t.wall(BRICK, f, LOW, TOP, Array.from({ length: c }, (_, j) => t.arch(at(j), 16.6, 22.3, 4.5, { rise: 3.4, fill: j % 3 ? GLASS : SHADE, deep: 0.8, ring: 0.7, stones: 15, n: 12, sillOut: 0 }))); k.block(STONE, f, -l, l, 21.9, 22.2, 0, 0.12); k.block(STONE, f, -l, l, TOP - 0.55, TOP, 0, 0.4); k.row(STONE, f, -l, l, 1.2, 0.35, TOP - 1, TOP - 0.55, 0, 0.3); for (let j = 0; j <= c; j++) k.block(BRICK, f, max(-l, -l + (j * f.long) / c - 0.5), min(l, -l + (j * f.long) / c + 0.5), LOW, TOP - 1, 0, 0.35);
      const hi = RIDGE + 36.6; s.quad(SLATE, P(a[0], a[1], TOP), P(b[0], b[1], TOP), P(hi, b[1], 34.8), P(hi, a[1], 34.8)); s.quad(LEAD, P(hi, a[1], 34.8), P(hi, b[1], 34.8), P(hi - 0.8, b[1], 34.9), P(hi - 0.8, a[1], 34.9));
    }
    s.skin(BRICK, [[P(1, 5.4, LOW), P(83.8, 5.4, LOW), P(83.8, 5.6, LOW), P(1, 5.6, LOW)], [P(1, 5.4, 35.2), P(83.8, 5.4, 29.2), P(83.8, 5.6, 29.2), P(1, 5.6, 35.2)]]); s.quad(LEAD, P(1, 5.4, 35.2), P(77.8, 5.4, 35.2), P(77.8, Y[0] + 0.4, 35.2), P(1, Y[0] + 0.4, 35.2));
  }
  // The west side: a wall under a low roof, and plain newer buildings beside it.
  s.skin(BRICK, [LOW, 35.4].map((z) => lift(box(0.6, 6, 5.4, 212), z)), { cap: false }); k.lid(SLATE, box(0.6, 6, 5.4, 212), 35.4);
  { const plan = [[-23.6, 104], [-15, 103.4], [-15, 71], [0.6, 71], [0.6, 152.6], [-18, 152.6], [-21.2, 124]], f = sides(plan); t.walls(BRICK, plan, LOW, 46.8, Object.fromEntries([2, 5, 6].map((i) => [i, Array.from({ length: max(1, round(f[i].long / 5)) }, (_, j, all = max(1, round(f[i].long / 5))) => [19, 25, 31, 37, 42].map((z) => t.square(-f[i].long / 2 + ((j + 0.5) * f[i].long) / all, z, 1.1, 2.4, 1))).flat()]))); k.lid(LEAD, plan, 46.8); }
  { const plan = [[-17.8, 152.6], [0.6, 152.6], [0.6, 210], [-8.6, 210]]; t.prism(BRICK, plan, LOW, 30.5, LEAD); }
  // ---------- The flat roof of 2007 over the longer platforms, as a plain slab on columns ----------
  {
    const deck = [[-3.8, 213], [103.7, 216.3], [104.9, 273.2], [106.9, 350.6], [109.4, 447.4], [-0.5, 448], [-2.8, 229.1]], [z0, z1] = [33.1, 34.5], f = sides(deck);
    s.skin(WHITE, [lift(deck, z0), lift(deck, z1)], { cap: false }); k.lid(WHITE, deck, z1); k.lid(STEEL, deck, z0, true); for (let y = 221; y < 446; y += 4.5) { const l = max(-3.4 + (y - 213) * 0.012, -3.2), r = 103.8 + (y - 216) * 0.0245; s.quad(STEEL, P(l + 1.5, y, z1 + 0.05), P(r - 1.5, y, z1 + 0.05), P(r - 1.5, y + 1.7, z1 + 0.05), P(l + 1.5, y + 1.7, z1 + 0.05)); }
    const inside = grow(deck, -4.5); sides(inside).forEach((g, i) => { if (i === 0) return; k.pane("stone #bdb9b0", g, -g.long / 2, g.long / 2, LOW, 23.5, 0); k.pane(GLASS, g, -g.long / 2, g.long / 2, 23.5, z0, 0); const c = round(g.long / 6); for (let j = 0; j <= c; j++) k.block(STEEL, g, -g.long / 2 + (j * g.long) / c - 0.1, -g.long / 2 + (j * g.long) / c + 0.1, 23.5, z0, 0, 0.15); });
    f.forEach((g, i) => { if (i === 0) return; const c = max(1, round(g.long / 15)); for (let j = 0; j < c; j++) { const [x, , y] = g.at(-g.long / 2 + ((j + 0.5) * g.long) / c, 0, -1.3); t.rings(WHITE, x, -y, [[0.42, LOW], [0.42, z0]], 10); } });
  }
  return t;
}

/** Turns a drawing into meters east, up and south of its spot. */
function placed(t, { spot, street }) {
  for (const list of t.s.sets.values()) for (let i = 0; i < list.length; i += 3) { list[i] -= spot[0]; list[i + 2] += spot[1]; }
  t.k.lower(street); t.k.turn(TURN - GRID); return t.k.save();
}
export async function drawn(which) { face ??= await drawFace(); return which === "station" ? placed(station(), STATION) : placed(hotel(), HOTEL); }

if (process.argv[2] === "--save") writeFileSync(process.argv[3], await drawn(process.argv[4]));
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "st-pancras-")), file = join(dir, "model.glb"), shared = { by: "jasoncartwright", source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme" };
  writeFileSync(file, await drawn("hotel"));
  await addLandmark(process.argv[2], file, { ...shared, at: HOTEL.at, building: "w15694166", id: "st-pancras-hotel", name: "St Pancras Renaissance London Hotel", notes: "Drawn in site/scripts/art/st-pancras.mjs. Walls, roofs, gables and chimneys measured from the Environment Agency's 1 m laser scan of 12 December 2020. Floors, windows, spires and colors read from open photos, so parts under about 1 m are estimated. The newer blocks behind it are plain shapes. The clocks show ten past ten." }, console.log);
  writeFileSync(file, await drawn("station"));
  await addLandmark(process.argv[2], file, { ...shared, at: STATION.at, building: "w4256246", id: "st-pancras-station", name: "St Pancras International Station", notes: "Drawn in site/scripts/art/st-pancras.mjs. The arched roof's section and the heights measured from the Environment Agency's 1 m laser scan of 12 December 2020, and the outline from OpenStreetMap. The glazed ends and the arches on Pancras Road read from open photos. The parts from 2007 and later are plain shapes on purpose." }, console.log);
  rmSync(dir, { recursive: true });
}
