// Somerset House in London, drawn in code: the river front with its terrace, the great court between its wings, the block on the Strand and the New Wing on Lancaster Place.
// Walls follow OpenStreetMap's plan. Heights, roofs, the dome, the light wells and the terrace come from the Environment Agency's laser scans of 2012 (0.5 m) and 12 December 2020 (1 m).
// Windows, columns and arches are measured from openly licensed photos on Wikimedia Commons, scaled to the scan. Parts smaller than about half a meter are estimated, and so are the fronts that few photos show.
// Run with: node site/scripts/art/somerset-house.mjs places/gb/london
// Or save one part as a file: node site/scripts/art/somerset-house.mjs --save out.glb river (or court, strand, new)
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, masonry, sides } from "./masonry.mjs";
import { glb } from "./tools.mjs";

const { PI, cos, sin, abs, max, round, sqrt, sign } = Math;
/** Everything is drawn square to the river front: x runs along it toward the east, y away from the river, and 0, 0 is the middle of the dome. TURN is counterclockwise from true east.
 *  Heights are meters above the sea. ZERO is the height that stands on the map's ground at AT, chosen so that the Strand and the Embankment are both about right on the map's smoother ground. */
const AT = [51.510679, -0.116857], TURN = 24.753, ZERO = 6.2, LOW = 3;

// The far-away version keeps 18 colors.
const WALL = "ashlar #d8d2c4", STONE = "stone #e0dacd", RUST = "ashlar #bcb6a9", DARKSTONE = "stone #a8a296", BRICK = "brick #9d8c70", STACK = "brick #aa9a7f", POT = "brick #9a644a", SLATE = "slate #6c706f", LEAD = "lead #8d9294", COPPER = "copper #9fcdb0", GLASS = "glass #39424a", SASH = "paint #ece9df", DOOR = "paint #2e3a35", IRON = "metal #2b2e30", PAVE = "stone #b3ab9c", SETTS = "stone #8f887c", BRONZE = "metal #4a4f45", LAMP = "lamp #ffe9bd";

const P = (x, y, z) => [x, z, -y];
/** Heights of the main fronts, measured from photos and the scan. */
const F = { sill: 14.95, arch: 18.55, band: 19.35, floor: 19.9, w1: [20.75, 23.15], w2: [24.7, 25.95], cap: 26.8, cornice: 28.45, rail: 29.4 };

function kit() {
  const k = masonry(), s = k.s, { quad, bar } = s;
  // The shared bar has its faces turned inward, which would light it from the wrong side.
  s.bar = (...all) => { s.quad = (m, ...p) => quad(m, ...p.reverse()); bar(...all); s.quad = quad; };
  const t = {
    k, s,
    /** A block given by its edges east, north and up. */
    block(m, x0, x1, y0, y1, z0, z1) { s.skin(m, [z0, z1].map((z) => box(x0, x1, y0, y1).map(([x, y]) => P(x, y, z)))); },
    solid(m, f, u0, u1, y0, y1, d0, d1) { k.block(m, f, u0, u1, y0, y1, d0, d1); s.quad(m, f.at(u1, y0, d0), f.at(u0, y0, d0), f.at(u0, y1, d0), f.at(u1, y1, d0)); },
    /** Glass with a white sash: one bar up the middle, or two, and a rail where the halves meet. */
    sash(f, u0, u1, y0, y1, e, bars = 2, rows = 4) {
      k.pane(GLASS, f, u0, u1, y0, y1, e); const w = u1 - u0, h = y1 - y0, g = e + 0.03;
      for (const [a, b, c, d] of [[u0, u0 + 0.08, y0, y1], [u1 - 0.08, u1, y0, y1], [u0, u1, y0, y0 + 0.1], [u0, u1, y1 - 0.08, y1]]) k.pane(SASH, f, a, b, c, d, g);
      for (let i = 1; i <= bars; i++) { const u = u0 + (w * i) / (bars + 1); k.pane(SASH, f, u - 0.022, u + 0.022, y0, y1, g); }
      for (let i = 1; i < rows; i++) { const y = y0 + (h * i) / rows, q = i * 2 === rows ? 0.045 : 0.022; k.pane(SASH, f, u0, u1, y - q, y + q, g); }
    },
    /** A window. `ped` puts a pediment over it, "round" or "flat" a plainer head, and `frame` a stone frame around it. Without a frame it gets wedge stones over its head. */
    window(c, [y0, y1], { w = 1.3, frame = false, ped, deep = 0.32, bars = 2, rows = 4, stones = true, sill = true } = {}) {
      return (f, d) => {
        const u0 = c - w / 2, u1 = c + w / 2;
        if (sill) k.block(STONE, f, u0 - 0.12, u1 + 0.12, y0 - 0.16, y0, d, d + 0.12);
        if (frame) { for (const [a, b] of [[u0 - 0.2, u0], [u1, u1 + 0.2]]) k.block(STONE, f, a, b, y0, y1, d, d + 0.08); k.block(STONE, f, u0 - 0.2, u1 + 0.2, y1, y1 + 0.2, d, d + 0.08); }
        else if (stones) for (let i = -2; i <= 2; i++) { const a = w / 5, b = a * 1.35; k.slab(STONE, f, [[c + (i - 0.46) * a, y1], [c + (i + 0.46) * a, y1], [c + (i + 0.46) * b, y1 + 0.5], [c + (i - 0.46) * b, y1 + 0.5]], d, d + (i ? 0.04 : 0.09)); }
        if (ped) {
          const y = y1 + 0.42, a = w / 2 + 0.42, h = 0.42; k.block(STONE, f, u0 - 0.15, u1 + 0.15, y1 + 0.2, y, d, d + 0.12); k.block(STONE, f, c - a, c + a, y, y + 0.12, d, d + 0.3);
          if (ped !== "flat") { k.slab(STONE, f, [[c - a + 0.1, y + 0.12], [c + a - 0.1, y + 0.12], [c, y + h]], d, d + 0.14); for (const j of [-1, 1]) s.bar(STONE, f.at(c + j * a, y + 0.14, d + 0.15), f.at(c, y + h + 0.1, d + 0.15), 0.3, 0.12); }
        }
        return { u0, u1, y0, y1, deep, side: STONE, fill: (_, e) => t.sash(f, u0, u1, y0, y1, e, bars, rows) };
      };
    },
    /** A round-arched opening with wedge stones around its head. `fill` draws what is inside. */
    arch(c, [y0, y1], w, { deep = 0.45, ring = 0.5, rows = 5, fill, key = true, m = STONE, impost } = {}) {
      return (f, d) => {
        const r = w / 2, foot = y1 - r, u0 = c - r, u1 = c + r;
        if (ring) { k.hoop(m, f, [c, foot], [[r + ring, d], [r + ring, d + 0.05], [r, d + 0.05], [r, d]], 16, 0, 0.5); if (key) k.slab(m, f, [[c - 0.14 * w, y1 - 0.05], [c + 0.14 * w, y1 - 0.05], [c + 0.2 * w, y1 + ring + 0.12], [c - 0.2 * w, y1 + ring + 0.12]], d, d + 0.14); }
        if (impost) for (const [a, b] of [[u0 - impost, u0 + 0.06], [u1 - 0.06, u1 + impost]]) k.block(m, f, a, b, foot - 0.3, foot, d, d + 0.12);
        return { u0, u1, y0, y1, deep, arch: true, side: m, fill: (_, e) => {
          const n = 12, at = (i) => { const a = PI - (i / n) * PI; return [c + r * cos(a), foot + r * sin(a)]; }, glass = fill ? null : GLASS;
          if (fill) return fill(f, { u0, u1, y0, y1, foot, r, c, at, n }, e);
          t.sash(f, u0, u1, y0, foot, e, 2, rows); for (let i = 0; i < n; i++) s.tri(glass, f.at(c, foot, e), f.at(...at(i + 1), e), f.at(...at(i), e));
          for (const i of [3, 6, 9]) { const [x, y] = at(i); s.bar(SASH, f.at(c, foot, e + 0.02), f.at(x, y, e + 0.02), 0.05); }
        } };
      };
    },
    /** A half-round wall of one material, for the back of an arch. */
    half(m, f, a, e) { k.pane(m, f, a.u0, a.u1, a.y0, a.foot, e); for (let i = 0; i < a.n; i++) s.tri(m, f.at(a.c, a.foot, e), f.at(...a.at(i + 1), e), f.at(...a.at(i), e)); },
    walls(m, plan, y0, y1, holes = {}, skip = []) { sides(plan).forEach((f, i) => { if (!skip.includes(i)) k.wall(m, f, -f.long / 2, f.long / 2, y0, y1, 0, (holes[i] ?? []).map((h) => h(f, 0))); }); },
    /** A Corinthian capital, much simplified: a bell of leaves under a square top. */
    capital(m, f, u, y, d0, d1, half) { const g = 0.13; k.block(m, f, u - half - 0.03, u + half + 0.03, y - 0.95, y - 0.87, d0, d1 + 0.03); k.block(m, f, u - half, u + half, y - 0.87, y - 0.5, d0, d1 + 0.05); k.block(m, f, u - half - g * 0.6, u + half + g * 0.6, y - 0.5, y - 0.14, d0, d1 + 0.1); k.block(m, f, u - half - g, u + half + g, y - 0.14, y, d0, d1 + 0.16); },
    pilaster(f, u, y0, y1, d = 0, half = 0.42, deep = 0.2) { k.block(STONE, f, u - half - 0.1, u + half + 0.1, y0, y0 + 0.28, d, d + deep + 0.1); k.block(STONE, f, u - half, u + half, y0 + 0.28, y1 - 0.9, d, d + deep); t.capital(STONE, f, u, y1, d, d + deep, half); },
    column(f, u, y0, y1, d, r = 0.42) {
      const [x, , z] = f.at(u, 0, d); k.square(STONE, x, -z, [[r + 0.16, y0], [r + 0.16, y0 + 0.14]], 0);
      k.turned(STONE, x, -z, [[r + 0.13, y0 + 0.14], [r + 0.13, y0 + 0.26], [r, y0 + 0.36], [r, y0 + 2.4], [r * 0.86, y1 - 0.95], [r * 0.97, y1 - 0.93], [r * 0.97, y1 - 0.86], [r * 0.88, y1 - 0.84], [r * 1.02, y1 - 0.6], [r * 0.93, y1 - 0.56], [r * 1.14, y1 - 0.34], [r * 1.02, y1 - 0.3], [r * 1.24, y1 - 0.14]], 14); k.square(STONE, x, -z, [[r * 1.22, y1 - 0.14], [r * 1.22, y1]], 0);
    },
    /** Frieze, small blocks and cornice along a side. `ends` says how far it runs past each end, so corners meet. */
    cornice(f, u0, u1, y0, y1, d = 0, { teeth = true, out = 0.75, ends = [0, 0] } = {}) {
      const h = y1 - y0, a = (e) => [u0 - (ends[0] ? e : 0), u1 + (ends[1] ? e : 0)], ledge = (e, p, q) => k.block(STONE, f, ...a(e), p, q, d, d + e);
      ledge(0.06, y0, y0 + h * 0.3); ledge(0.12, y0 + h * 0.3, y0 + h * 0.36); ledge(0.05, y0 + h * 0.36, y0 + h * 0.64); ledge(out * 0.4, y0 + h * 0.64, y0 + h * 0.72);
      if (teeth) k.row(STONE, f, ...a(out * 0.4), 0.62, 0.3, y0 + h * 0.72, y0 + h * 0.8, d, d + out * 0.8);
      ledge(out * 0.42, y0 + h * 0.72, y0 + h * 0.8); ledge(out * 0.9, y0 + h * 0.8, y0 + h * 0.92); ledge(out, y0 + h * 0.92, y1);
    },
    /** A balustrade: foot, small turned posts, rail, and solid piers at the places in `piers`. Thick at `d` minus 0.35 to `d`. */
    rail(f, u0, u1, y0, y1, { d = 0, piers, every = 3.55, wide = 0.7, m = STONE, blind = 0 } = {}) {
      const n = max(1, round((u1 - u0) / every)), at = piers ?? Array.from({ length: n + 1 }, (_, i) => u0 + ((u1 - u0) * i) / n), h = y1 - y0, in0 = d - 0.36;
      t.solid(m, f, u0, u1, y0, y0 + h * 0.2, in0, d); t.solid(m, f, u0, u1, y1 - 0.16, y1, in0 - 0.05, d + 0.05);
      const stops = []; for (const u of at) { const a = max(u0, u - wide / 2), b = Math.min(u1, u + wide / 2); t.solid(m, f, a, b, y0, y1 + 0.04, in0 - 0.04, d + 0.04); stops.push([a, b]); }
      stops.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i + 1 < stops.length; i++) {
        const a = stops[i][1], b = stops[i + 1][0]; if (b - a < 0.4) continue;
        if (blind) { t.solid(m, f, a, b, y0 + h * 0.2, y1 - 0.16, in0 + 0.1, d - 0.08); continue; }
        const c = max(1, round((b - a) / 0.36)), w = (b - a) / c, p = y0 + h * 0.2, q = y1 - 0.16;
        for (let j = 0; j < c; j++) { const [x, , z] = f.at(a + (j + 0.5) * w, 0, d - 0.18); s.skin(m, [[0.05, p], [0.105, p + (q - p) * 0.35], [0.05, q]].map(([r, y]) => box(x - r, x + r, -z - r, -z + r).map(([e, g]) => P(e, g, y))), { cap: false }); }
      }
    },
    /** Two slopes over a rectangle. `along` is the way the ridge runs. */
    roof(m, [x0, x1, y0, y1], along, eave, ridge, at = 0.5, other = eave) {
      if (along === "y") { const r = x0 + (x1 - x0) * at; s.quad(m, P(x0, y1, eave), P(x0, y0, eave), P(r, y0, ridge), P(r, y1, ridge)); s.quad(m, P(x1, y0, other), P(x1, y1, other), P(r, y1, ridge), P(r, y0, ridge)); s.tri(m, P(x0, y0, eave), P(x1, y0, other), P(r, y0, ridge)); s.tri(m, P(x1, y1, other), P(x0, y1, eave), P(r, y1, ridge)); }
      else { const r = y0 + (y1 - y0) * at; s.quad(m, P(x0, y0, eave), P(x1, y0, eave), P(x1, r, ridge), P(x0, r, ridge)); s.quad(m, P(x1, y1, other), P(x0, y1, other), P(x0, r, ridge), P(x1, r, ridge)); s.tri(m, P(x1, y0, eave), P(x1, y1, other), P(x1, r, ridge)); s.tri(m, P(x0, y1, other), P(x0, y0, eave), P(x0, r, ridge)); }
    },
    /** A hipped roof, with its ridge along the longer side, or cut off flat at the top with `flat`. */
    hip(m, [x0, x1, y0, y1], eave, ridge, { inset, flat } = {}) {
      const a = inset ?? Math.min(x1 - x0, y1 - y0) / 2, r = flat ? box(x0 + a, x1 - a, y0 + a, y1 - a) : x1 - x0 > y1 - y0 ? box(x0 + a, x1 - a, (y0 + y1) / 2, (y0 + y1) / 2) : box((x0 + x1) / 2, (x0 + x1) / 2, y0 + a, y1 - a);
      const b = box(x0, x1, y0, y1); b.forEach((p, i) => { const n = (i + 1) % 4; s.quad(m, P(...p, eave), P(...b[n], eave), P(...r[n], ridge), P(...r[i], ridge)); }); if (flat) k.lid(m, r, ridge);
    },
    /** A chimney: a brick or stone block with a ledge and a row of pots. `long` is the way it is longer. */
    stack(x, y, y0, y1, w = 2.1, d = 0.95, long = "x", m = STACK) {
      const [a, b] = long === "x" ? [w / 2, d / 2] : [d / 2, w / 2]; t.block(m, x - a, x + a, y - b, y + b, y0, y1 - 0.75); t.block(STONE, x - a - 0.1, x + a + 0.1, y - b - 0.1, y + b + 0.1, y1 - 0.75, y1 - 0.55);
      const n = max(2, round(w / 0.42)); for (let i = 0; i < n; i++) { const q = -w / 2 + ((i + 0.5) * w) / n; k.turned(POT, long === "x" ? x + q : x, long === "x" ? y : y + q, [[0.15, y1 - 0.55], [0.11, y1]], 6); }
    },
    urn(x, y, z, h = 1.35, m = STONE) { const r = h * 0.36; k.square(m, x, y, [[r * 0.8, z], [r * 0.8, z + h * 0.16]]); k.turned(m, x, y, [[r * 0.4, z + h * 0.16], [r * 0.3, z + h * 0.3], [r, z + h * 0.62], [r * 0.95, z + h * 0.72], [r * 0.5, z + h * 0.8], [r * 0.75, z + h * 0.86], [r * 0.2, z + h]], 10); },
    /** A standing figure in a long robe, as small as statues look from the street. */
    figure(x, y, z, h, m = STONE) { k.turned(m, x, y, [[h * 0.17, z], [h * 0.15, z + h * 0.3], [h * 0.12, z + h * 0.52], [h * 0.16, z + h * 0.72], [h * 0.13, z + h * 0.8], [h * 0.05, z + h * 0.84], [h * 0.075, z + h * 0.9], [h * 0.07, z + h * 0.96], [0.02, z + h]], 9); },
    /** A coat of arms: a shield under a crown, with a figure on each side. `z` is its foot and `h` its height. */
    arms(f, u, z, h, d, { figures = true } = {}) {
      const w = h * 0.3, q = (list) => list.map(([a, b]) => [u + a * w, z + b * h]); k.slab(STONE, f, q([[-1.5, 0], [1.5, 0], [1.2, 0.16], [-1.2, 0.16]]), d, d + 0.35); k.slab(STONE, f, q([[0, 0.12], [0.7, 0.3], [0.8, 0.72], [-0.8, 0.72], [-0.7, 0.3]]), d + 0.05, d + 0.42); k.slab(STONE, f, q([[-0.45, 0.72], [0.45, 0.72], [0.6, 0.86], [0.2, 0.84], [0, 1], [-0.2, 0.84], [-0.6, 0.86]]), d + 0.05, d + 0.35);
      if (figures) for (const j of [-1, 1]) { k.slab(STONE, f, q([[0.75, 0.14], [1.9, 0.02], [1.75, 0.3], [1.3, 0.5], [1.35, 0.74], [1, 0.86], [0.75, 0.7]].map(([a, b]) => [a * j, b])).sort(() => 0)[j < 0 ? "reverse" : "slice"](), d + 0.05, d + 0.36); }
    },
    lamp(x, y, z, h = 4) { k.square(IRON, x, y, [[0.22, z], [0.22, z + 0.5], [0.1, z + 0.62]]); k.turned(IRON, x, y, [[0.075, z + 0.6], [0.05, z + h - 0.7]], 6); k.square(LAMP, x, y, [[0.13, z + h - 0.7], [0.2, z + h - 0.15]]); k.square(IRON, x, y, [[0.24, z + h - 0.15], [0.05, z + h + 0.12]]); },
    /** A gable with a deep edge, as over a portico. */
    pediment(f, u, half, y0, rise, d0, d1, { cut = STONE, relief = false } = {}) {
      k.slab(cut, f, [[u - half, y0], [u + half, y0], [u, y0 + rise]], d0, d1); k.block(STONE, f, u - half - 0.35, u + half + 0.35, y0 - 0.3, y0, d0, d1 + 0.4);
      for (const j of [-1, 1]) { s.bar(STONE, f.at(u + j * (half + 0.4), y0 + 0.02, (d0 + d1) / 2 + 0.2), f.at(u, y0 + rise + 0.16, (d0 + d1) / 2 + 0.2), d1 - d0 + 0.4, 0.34); }
      if (relief) for (let i = -3; i <= 3; i++) { const h = rise * (0.62 - abs(i) * 0.15); if (h > 0.2) { const [x, , z] = f.at(u + i * half * 0.17, 0, d1 + 0.02); k.turned(STONE, x, -z, [[0.32, y0 + 0.06], [0.28, y0 + h * 0.6], [0.05, y0 + h]], 7); } }
    },
  };
  return t;
}

/** A front of Chambers' main height. `bays` are the middles of its windows. With `order` it has pilasters between framed windows, and otherwise plain windows in cut stone. */
function front(t, f, u0, u1, bays, { order = false, d = 0, base = LOW, holes = [], pil, ends = [0, 0], rail = true, skipLow = [], piers, basement = true, m = WALL, top = 0, small = 1.3 } = {}) {
  const { k } = t, gap = bays.length > 1 ? bays[1] - bays[0] : u1 - u0;
  const low = bays.filter((c) => !skipLow.includes(c)).map((c) => t.arch(c, [F.sill, F.arch], 1.45)(f, d)), cellar = basement ? bays.filter((c) => !skipLow.includes(c)).map((c) => t.window(c, [10.6, 12.6], { w: 1.25, stones: false })(f, d)) : [];
  k.wall(m, f, u0, u1, base, F.band, d, [...cellar, ...low, ...holes.filter((h) => h.low).map((h) => h.low(f, d))]);
  k.wall(m, f, u0, u1, F.band, F.cornice, d, [...bays.flatMap((c) => [t.window(c, F.w1, { frame: order, ped: order && true, w: small })(f, d), t.window(c, F.w2, { frame: order, w: small, rows: 2 })(f, d)]), ...holes.filter((h) => h.high).map((h) => h.high(f, d))]);
  // The plain band between the rough ground floor and the smooth floors above, and a foot at the pavement.
  const a = (e) => [u0 - (ends[0] ? e : 0), u1 + (ends[1] ? e : 0)];
  k.block(STONE, f, ...a(0.1), F.band, F.band + 0.2, d, d + 0.1); k.block(STONE, f, ...a(0.16), F.floor - 0.18, F.floor, d, d + 0.16);
  if (order) for (const u of pil ?? [u0 + 0.55, ...bays.slice(1).map((c, i) => (c + bays[i]) / 2), u1 - 0.55]) t.pilaster(f, u, F.floor, F.cap, d);
  t.cornice(f, u0, u1, F.cap, F.cornice, d, { ends });
  if (rail) t.rail(f, ...a(0.1), F.cornice, F.rail + top, { d: d + 0.1, piers, every: gap });
  return t;
}
/** The open colonnade in the middle of a front: columns before a wall that stands back. */
function loggia(t, c, half, posts, windows, { deep = 2.4, r = 0.42 } = {}) {
  const { k } = t;
  return { high: (f, d) => ({ u0: c - half, u1: c + half, y0: F.floor + 0.35, y1: F.cap, deep, side: WALL, fill: (_, e) => {
    k.wall(WALL, f, c - half, c + half, F.floor + 0.35, F.cap, e, windows.flatMap((u) => [t.window(c + u, F.w1, { frame: true, ped: true })(f, e), t.window(c + u, F.w2, { frame: true, rows: 2 })(f, e)]));
    for (const u of posts) t.column(f, c + u, F.floor + 0.35, F.cap, d - 0.5, r);
    const p = [...posts].sort((a, b) => a - b).map((u) => c + u); t.rail(f, c - half, c + half, F.floor + 0.35, F.floor + 1.2, { d: d - 0.3, piers: p, wide: 0.8 });
  } }) };
}
const spread = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);

/** The range along the river, 167 m long, and the terrace in front of it. */
function river() {
  const t = kit(), { k, s } = t, V = -8.4, OUT = -9.65;
  const side = (y) => sides(box(-90, 90, y, y + 1))[0], f = side(V), g = side(OUT), short = (x0, x1, y0, y1, i) => sides(box(x0, x1, y0, y1))[i];
  // ---------- The middle: a colonnade of three bays between two closed ones, with a door below ----------
  front(t, g, -9.6, 9.6, [-7.25, 7.25], { order: true, pil: [-9.05, 9.05], ends: [1, 1], piers: [-9.2, -7.2, -5.3, -1.6, 1.6, 5.3, 7.2, 9.2], holes: [loggia(t, 0, 5.75, [-5.35, -4.25, -1.45, 1.45, 4.25, 5.35], [-2.85, 0, 2.85]), { low: t.arch(-3.6, [F.sill, F.arch], 1.45) }, { low: t.arch(3.6, [F.sill, F.arch], 1.45) }, { low: t.arch(0, [13.45, F.arch], 1.7, { fill: (q, a, e) => { t.half(DOOR, q, a, e); k.pane(GLASS, q, a.u0 + 0.2, a.u1 - 0.2, a.foot - 0.1, a.foot + 0.4, e + 0.03); } }) }] });
  for (const u of [-6, 0, 6]) if (u) { const [x, , z] = g.at(u * 0.92, 0, 0.12); k.turned(STONE, x, -z, [[0.05, 16.9], [0.45, 17.4], [0.05, 17.9]], 8); }
  for (const [x0, x1, i] of [[-9.6, -9, 3], [9, 9.6, 1]]) k.wall(WALL, short(x0, x1, OUT, V, i), -0.625, 0.625, LOW, F.cornice, 0);
  // ---------- Eight plain bays on each side, then three with pilasters, the open screen, three more, and two plain ones ----------
  for (const e of [-1, 1]) {
    const at = (a, b) => (e > 0 ? [a, b] : [-b, -a]), mid = (list) => list.map((u) => e * u).sort((a, b) => a - b), end = e > 0 ? [0, 1] : [1, 0];
    front(t, f, ...at(9.6, 38.5), mid(spread(9.4, 37.9, 8)));
    front(t, g, ...at(38.5, 49.9), mid([40.95, 44.2, 47.45]), { order: true, ends: [1, 1], pil: mid([39.1, 42.57, 45.82, 49.3]) });
    // The screen stands over the way through to the old water gates.
    front(t, f, ...at(49.9, 64.8), mid([51.15, 63.55]), { order: true, pil: [], basement: false, holes: [loggia(t, e * 57.35, 5.15, [-4.75, -3.75, -1.3, 1.3, 3.75, 4.75], [-2.5, 0, 2.5]), { low: t.arch(e * 57.35, [LOW, 18.7], 7.6, { deep: 5, ring: 0.7, fill: (q, a, d) => { t.half(RUST, q, a, d); const c = a.c; k.pane(DOOR, q, c - 1.1, c + 1.1, 13.4, 16.2, d + 0.03); k.hoop(STONE, q, [c, 16.2], [[1.5, d + 0.02], [1.5, d + 0.1], [1.1, d + 0.1], [1.1, d + 0.02]], 12, 0, 0.5); } }) }], rail: false });
    const u = e * 57.35, h = sides(box(-90, 90, V, V + 1))[0]; t.rail(h, ...at(49.9, 64.8), F.cornice, F.rail, { d: -0.3, every: 3.7 });
    t.pediment(h, u, 5.1, F.cornice + 0.05, 2.1, -0.5, 0.25); for (const q of [-6.6, -5.7, 5.7, 6.6]) { const [x, , z] = h.at(u + q, 0, -0.2); t.urn(x, -z, F.rail, 1.3); } { const [x, , z] = h.at(u, 0, -0.1); t.urn(x, -z, F.cornice + 2.3, 1.1); t.arms(h, u, 18.5, 2.5, 0.1); }
    front(t, g, ...at(64.8, 76.9), mid([67.4, 70.85, 74.3]), { order: true, ends: [1, 1], pil: mid([65.4, 69.1, 72.6, 76.3]) });
    front(t, f, ...at(76.9, 83.6), mid([78.9, 82]), { ends: end, basement: false });
    for (const [a, b] of [[38.5, 49.9], [64.8, 76.9]]) for (const [x, i] of [[a, 3], [b, 1]]) k.wall(WALL, short(e > 0 ? x : -x - 1, e > 0 ? x + 1 : -x, OUT, V, 0) && sides(box(...at(a, b), OUT, V))[e > 0 ? i : 4 - i], -0.625, 0.625, LOW, F.cornice, 0);
    // The end of the range. On the west it meets the New Wing, and on the east King's College.
    const [x0, x1] = at(76.9, 83.6), w = sides(box(x0, x1, V, e > 0 ? 0.4 : -5.4))[e > 0 ? 1 : 3], l = w.long / 2; front(t, w, -l, l, e > 0 ? [-2, 2] : [], { basement: false, ends: [0, 0] });
  }
  // ---------- The side toward the court ----------
  const b = sides(box(-90, 90, V, 8.5))[2], c = sides(box(-90, 90, V, 9.4))[2];
  for (const e of [-1, 1]) front(t, b, ...(e > 0 ? [9.9, 32.2] : [-32.2, -9.9]), spread(...(e > 0 ? [9.9, 32] : [-32, -9.9]), 6));
  front(t, c, -9.9, 9.9, [-7.4, 7.4], { order: true, ends: [1, 1], pil: [-9.3, 9.3], piers: [-9.5, -7.4, -5.4, -1.6, 1.6, 5.4, 7.4, 9.5], holes: [loggia(t, 0, 5.75, [-5.35, -4.25, -1.45, 1.45, 4.25, 5.35], [-2.85, 0, 2.85], { deep: 1.7 }), ...[-3.3, 0, 3.3].map((u) => ({ low: t.arch(u, [14, 18.55], 2, { fill: (q, a, e) => { t.half(DOOR, q, a, e); k.pane(GLASS, q, a.u0 + 0.15, a.u1 - 0.15, 14.9, a.foot, e + 0.03); } }) }))] });
  for (const [x0, x1, i] of [[-9.9, -9, 3], [9, 9.9, 1]]) k.wall(WALL, sides(box(x0, x1, 8.5, 9.4))[i], -0.45, 0.45, LOW, F.cornice, 0);
  // Behind the screens the backs look into the side courts, which are of plain brick.
  for (const e of [-1, 1]) { const q = sides(box(...(e > 0 ? [49.9, 83.6] : [-65.6, -48.8]), V, 0.4))[2], l = q.long / 2, n = round(q.long / 3.6); k.wall(BRICK, q, -l, l, LOW, 28.6, 0, spread(-l, l, n).flatMap((u) => [[14.9, 17.6], F.w1, F.w2].map((y) => t.window(u, y, { stones: false, rows: 4 })(q, 0)))); k.block(STONE, q, -l, l, 28.6, 29, -0.4, 0.15); }

  // ---------- Roofs: two long slates with a valley of chimneys between them ----------
  const slate = [28.7, 31.7]; k.lid(LEAD, box(-83.4, -48.8, V + 0.1, 0.3), 28.5); k.lid(LEAD, box(48.8, 83.4, V + 0.1, 0.3), 28.5); k.lid(LEAD, box(-48.8, 48.8, OUT + 0.2, 8.4), 28.5); k.lid(LEAD, box(-9.8, 9.8, 8.3, 9.3), 28.5);
  for (const g of [[-76.8, -64.9], [64.9, 76.8]]) k.lid(LEAD, box(...g, OUT + 0.2, V + 0.2), 28.5);
  for (const e of [-1, 1]) {
    const at = (a, b) => (e > 0 ? [a, b] : [-b, -a]); t.roof(SLATE, [...at(6.6, 48.5), -7.6, 0.4], "x", 29.1, slate[1], 0.5, 30.5); t.roof(SLATE, [...at(6.6, 33), 0.4, 7.7], "x", 30.5, slate[1], 0.45, 29.2); t.roof(SLATE, [...at(48.5, 83), -7.6, 0.2], "x", 29.1, slate[1], 0.48, 29.4);
    // Over the bays that stand forward, the slates come forward too.
    for (const [a, b] of [[38.8, 49.6], [65.1, 76.6]]) { const [p, q] = at(a, b), m = (p + q) / 2, r = -3.7; s.tri(SLATE, P(p, -8.9, 29.1), P(q, -8.9, 29.1), P(m, r, slate[1] + 0.05)); s.tri(SLATE, P(q, -8.9, 29.1), P(q + 1.6, r, slate[1]), P(m, r, slate[1] + 0.05)); s.tri(SLATE, P(p - 1.6, r, slate[1]), P(p, -8.9, 29.1), P(m, r, slate[1] + 0.05)); for (const w of [p, q]) s.bar(LEAD, P(w, -8.9, 29.15), P(m, r, slate[1] + 0.1), 0.35, 0.12); }
    s.bar(LEAD, P(e * 6.6, -3.6, slate[1]), P(e * 83, -3.7, slate[1]), 0.4, 0.14); s.bar(LEAD, P(e * 6.6, 3.68, slate[1]), P(e * 33, 3.68, slate[1]), 0.4, 0.14);
    [9.2, 13.1, 16.6, 19.6, 23, 26.6, 30].forEach((x, i) => { t.stack(e * x, -0.5, 30, 33.6 + (i % 3) * 0.15, i % 2 ? 1.6 : 2.2, 1); if (i % 3 !== 1) t.stack(e * (x + 0.3), 1.6, 30, 33.4, 1.9, 1); });
    for (const x of [51.5, 62.5, 80]) t.stack(e * x, -0.9, 28.6, 33, 2, 0.9);
  }

  // ---------- The dome, on a square attic with a gable toward the river and another toward the court ----------
  {
    const H = 5.55, plan = box(-H, H, -6.2, 6.7), q = sides(plan), w = [30, 31.7];
    t.walls(STONE, plan, 28.4, 32.6, { 0: [-2.9, 0, 2.9].map((u) => t.window(u, w, { w: 1.05, rows: 3, stones: false, sill: false, deep: 0.2 })), 2: [-2.9, 0, 2.9].map((u) => t.window(u, w, { w: 1.05, rows: 3, stones: false, sill: false, deep: 0.2 })) });
    q.forEach((h, i) => { if (i % 2) t.cornice(h, -h.long / 2, h.long / 2, 32.1, 32.75, 0, { teeth: false, out: 0.35 }); });
    for (const i of [0, 2]) t.pediment(q[i], 0, H - 0.2, 32.75, 1.95, -0.9, 0.05, { relief: true });
    s.quad(COPPER, P(H + 0.35, -6.2, 32.85), P(H + 0.35, 6.7, 32.85), P(0, 6.7, 34.95), P(0, -6.2, 34.95)); s.quad(COPPER, P(-H - 0.35, 6.7, 32.85), P(-H - 0.35, -6.2, 32.85), P(0, -6.2, 34.95), P(0, 6.7, 34.95));
    k.turned(STONE, 0, 0.2, [[4.75, 32.8], [4.75, 34.7], [4.95, 34.8], [4.95, 35], [4.6, 35.05]], 40);
    const ribs = 32, dome = [[4.6, 35.05], [4.5, 35.45], [4.22, 36.05], [3.78, 36.7], [3.15, 37.35], [2.35, 37.95], [1.5, 38.4], [0.85, 38.6]];
    k.turned(COPPER, 0, 0.2, dome, 40);
    for (let i = 0; i < ribs; i++) { const a = (i / ribs) * 2 * PI; for (let j = 0; j + 1 < dome.length; j++) { const [r, y] = dome[j], [o, z] = dome[j + 1]; s.bar(COPPER, P(r * cos(a), 0.2 + r * sin(a), y + 0.02), P(o * cos(a), 0.2 + o * sin(a), z + 0.02), 0.09, 0.07); } }
    k.turned(STONE, 0, 0.2, [[0.95, 38.4], [0.95, 39], [1.1, 39.05], [1.1, 39.2]], 16); for (const y of [39.7, 40.15]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI, b = ((i + 1) / 12) * 2 * PI; s.bar(SASH, P(cos(a), 0.2 + sin(a), y), P(cos(b), 0.2 + sin(b), y), 0.06); if (y < 40) s.bar(SASH, P(cos(a), 0.2 + sin(a), 39.2), P(cos(a), 0.2 + sin(a), 40.15), 0.05); }
    k.turned(SASH, 0, 0.2, [[0.11, 39.2], [0.06, 45.3]], 8); k.turned(STONE, 0, 0.2, [[0.05, 45.25], [0.14, 45.4], [0.03, 45.6]], 8);
    // Figures and urns on the balustrade.
    for (const e of [-1, 1]) for (const [y, m] of [[-8.6, 1], [8.5, 1]]) { t.block(STONE, e * 6.2 - 0.6, e * 6.2 + 0.6, y - 0.5, y + 0.5, 28.5, 30.3); t.figure(e * 6.2, y, 30.3, 2.2 * m); t.urn(e * 7.6, y - sign(y) * -0.6, F.rail, 1.2); }
    for (const u of [-1.6, 1.6, -4.4, 4.4]) t.urn(u, -9.4, F.rail, 1.15);
  }

  // ---------- The terrace: rough arches along the Embankment, a great low arch in the middle and two water gates ----------
  {
    const Y = -25.1, TOP = 12.85, FLOOR = 13.4, a = side(Y), GATE = [50.4, 64.3], CREST = 14.4;
    const bay = (u) => t.arch(u, [LOW, 11], 4, { deep: 3.3, ring: 1.05, m: RUST, impost: 0.9, fill: (q, h, e) => {
      t.half(DARKSTONE, q, h, e); k.pane(GLASS, q, h.c - 0.75, h.c + 0.75, 8.7, 10.4, e + 0.03); k.pane(SASH, q, h.c - 0.03, h.c + 0.03, 8.7, 10.4, e + 0.05); k.block(STONE, q, h.c - 0.95, h.c + 0.95, 8.4, 8.6, e, e + 0.25); k.pane(DOOR, q, h.c - 0.8, h.c + 0.8, 4.5, 6.7, e + 0.03); k.hoop(DOOR, q, [h.c, 6.7], [[0.8, e + 0.03], [0.01, e + 0.03]], 10, 0, 0.5); k.hoop(STONE, q, [h.c, 6.7], [[1.1, e + 0.02], [1.1, e + 0.1], [0.8, e + 0.1], [0.8, e + 0.02]], 10, 0, 0.5);
    } });
    const niche = (u) => t.arch(u, [9.4, 11.2], 1, { deep: 0.4, ring: 0, m: DARKSTONE, fill: (q, h, e) => t.half(DARKSTONE, q, h, e) }), door = (u) => t.arch(u, [LOW, 7.7], 1.1, { deep: 0.4, ring: 0, m: DARKSTONE, fill: (q, h, e) => t.half(DARKSTONE, q, h, e) });
    // The middle: three half-round windows over the low arch that once let barges in.
    const lunette = (u) => t.arch(u, [9.1, 11], 3.8, { deep: 0.6, ring: 0.9, m: RUST, fill: (q, h, e) => { t.half(GLASS, q, h, e); for (let i = -2; i <= 2; i++) k.pane(SASH, q, h.c + i * 0.65 - 0.04, h.c + i * 0.65 + 0.04, h.y0, h.foot + sqrt(max(0, 3.6 - i * i * 0.42)), e + 0.03); for (const y of [9.75, 10.3]) k.pane(SASH, q, h.c - 1.6, h.c + 1.6, y, y + 0.06, e + 0.03); } });
    k.wall(RUST, a, -11.2, 11.2, 9, TOP, 0, [-5.3, 0, 5.3].map((u) => lunette(u)(a, 0)).concat([-9.7, 9.7].map((u) => niche(u)(a, 0))));
    {
      const n = 24, w = 6.6, rise = (u) => 4.2 + 3.35 * sqrt(max(0, 1 - (u / w) ** 2)), xs = Array.from({ length: n + 1 }, (_, i) => -w * cos((i / n) * PI));
      k.wall(RUST, a, -11.2, -w, LOW, 9, 0, [door(-9.7)(a, 0)]); k.wall(RUST, a, w, 11.2, LOW, 9, 0, [door(9.7)(a, 0)]);
      for (let i = 0; i < n; i++) { const [u, v] = [xs[i], xs[i + 1]]; s.quad(RUST, a.at(u, rise(u)), a.at(v, rise(v)), a.at(v, 9), a.at(u, 9)); s.quad(DARKSTONE, a.at(v, rise(v), 0), a.at(u, rise(u), 0), a.at(u, rise(u), -6), a.at(v, rise(v), -6)); s.quad(GLASS, a.at(u, LOW, -5.9), a.at(v, LOW, -5.9), a.at(v, rise(v), -5.9), a.at(u, rise(u), -5.9)); }
      // Long wedge stones stand out around it, with a carved head on the keystone.
      for (let i = 0; i < 17; i++) { const c = PI - ((i + 0.5) / 17) * PI, h = (PI / 17) * 0.44, q = (x, o) => [(w + o) * cos(x), 4.2 + (3.35 + o) * sin(x)], o = i % 2 ? 1 : 1.35; k.slab(STONE, a, [q(c + h, 0), q(c + h, o), q(c - h, o), q(c - h, 0)].reverse(), 0, 0.12); }
      { const [x, , z] = a.at(0, 0, 0.2); k.turned(STONE, x, -z, [[0.2, 7.5], [0.5, 8], [0.45, 8.6], [0.1, 9]], 8); }
    }
    for (const e of [-1, 1]) {
      const at = (p, q) => (e > 0 ? [p, q] : [-q, -p]), arches = [14, 20.15, 26.3, 32.45, 38.6, 44.75], beyond = [69.8, 75.95, 82.1];
      k.wall(RUST, a, ...at(11.2, GATE[0]), LOW, TOP, 0, [...arches.map((u) => bay(e * u)(a, 0)), niche(e * 48.7)(a, 0), door(e * 48.7)(a, 0)]); k.wall(RUST, a, ...at(GATE[1], 89.5), LOW, TOP, 0, [...beyond.map((u) => bay(e * u)(a, 0)), niche(e * 66.2)(a, 0), door(e * 66.2)(a, 0), niche(e * 86.6)(a, 0)]);
      // A water gate: an arch between two pairs of banded columns, each pair carrying a lion.
      const g0 = e * 57.35, r = side(Y - 0.55);
      k.wall(RUST, r, g0 - 6.95, g0 + 6.95, LOW, 15.3, 0, [t.arch(g0, [LOW, 11.6], 4.6, { deep: 3.6, ring: 1.15, m: RUST, impost: 0.6, fill: (q, h, d) => t.half(DOOR, q, h, d) })(r, 0)]);
      for (const i of [1, 3]) k.wall(RUST, sides(box(g0 - 6.95, g0 + 6.95, Y - 0.55, -18.5))[i], -3.575, 3.575, LOW, 15.3, 0); k.wall(RUST, sides(box(g0 - 6.95, g0 + 6.95, Y - 0.55, -18.5))[2], -6.95, 6.95, FLOOR, 15.3, 0, [t.arch(0, [FLOOR, 15.1], 1.5, { ring: 0, m: DARKSTONE, fill: (q, h, d) => t.half(DOOR, q, h, d) })(sides(box(g0 - 6.95, g0 + 6.95, Y - 0.55, -18.5))[2], 0)]);
      k.ledge(STONE, box(g0 - 6.95, g0 + 6.95, Y - 0.55, -18.5), [[0, 15.2], [0.35, 15.45], [0.4, 15.7], [0, 15.75]]); t.hip(LEAD, [g0 - 6.95, g0 + 6.95, Y - 0.55, -18.5], 15.75, 16.4, { inset: 1.6, flat: true });
      for (const j of [-1, 1]) {
        const m = g0 + j * 4.85; for (const q of [-0.95, 0.95]) { const [x, , z] = r.at(m + q, 0, 0.85); k.turned(STONE, x, -z, [[0.72, LOW], [0.72, 5.2], [0.62, 5.3], [0.6, 11.1], [0.78, 11.35], [0.78, 11.5]], 14); for (const y of [5.6, 8.2]) k.turned(RUST, x, -z, [[0.6, y], [0.76, y + 0.02], [0.76, y + 1.7], [0.6, y + 1.72]], 14); }
        t.solid(RUST, r, m - 1.95, m + 1.95, 11.5, 12.4, 0, 1.65); t.solid(STONE, r, m - 2.15, m + 2.15, 12.4, 12.85, 0, 1.9); t.solid(RUST, r, m - 1.75, m + 1.75, 12.85, 13.5, 0, 1.6);
        const [x, , z] = r.at(m, 0, 0.8); t.block(STONE, x - 1.1, x + 0.7, -z - 0.4, -z + 0.4, 13.5, 14.3); k.turned(STONE, x + 1 * j, -z, [[0.35, 13.5], [0.5, 14.3], [0.48, 14.8], [0.1, 15.15]], 8);
      }
      // Cornice and balustrade over the arches.
      for (const [p, q] of [at(0, GATE[0]), at(GATE[1], 89.5)]) { k.block(STONE, a, p, q, TOP - 0.05, TOP + 0.2, -0.3, 0.3); k.block(STONE, a, p, q, TOP + 0.2, FLOOR + 0.05, -0.3, 0.42); t.rail(a, p, q, FLOOR + 0.05, CREST, { d: 0.2, every: 6.15, wide: 1.3 }); }
      // Beyond the light well a second balustrade guards the terrace.
      const well = side(-11.3); for (const [p, q] of [at(1.4, 51.2), at(63.5, 83.6)]) { t.rail({ ...well, at: (u, y, d) => well.at(-u, y, -d) , mid: well.mid }, ...(e > 0 ? [-q, -p] : [-q, -p]), FLOOR, FLOOR + 0.95, { every: 3.55 }); k.wall(RUST, { at: (u, y, d) => well.at(-u, y, -d) }, -q, -p, LOW, FLOOR, 0); }
      k.lid(PAVE, box(...at(0, 89.5), Y + 0.1, -11.3), FLOOR); k.lid(PAVE, box(...at(51.2, 63.5), -11.3, V + 0.1), FLOOR); k.lid(PAVE, box(...at(0, 1.4), -11.3, OUT + 0.05), FLOOR); k.lid(PAVE, box(...at(83.6, 89.5), -11.3, -5.4), FLOOR); k.lid(DARKSTONE, box(...at(1.4, 83.6), -11.3, V), 7.6);
      for (const x of [51.2, 63.5]) t.rail(sides(box(e * x - 0.18, e * x + 0.18, -11.3, V))[1], -1.45, 1.45, FLOOR, FLOOR + 0.95, { every: 2.5 });
      const last = sides(box(...at(0, 89.5), Y, -5.4))[e > 0 ? 1 : 3]; k.wall(RUST, last, -last.long / 2, last.long / 2, LOW, FLOOR, 0); t.rail(last, -last.long / 2, last.long / 2, FLOOR, CREST);
      // The low balustrade on the pavement of the Embankment.
      const low = side(-28.2); for (const [p, q] of [at(3.4, 49.5), at(65.2, 89.5)]) t.rail(low, p, q, 5.2, 6.7, { every: 3.1, wide: 0.9, m: DARKSTONE });
      for (const x of [8, 22, 36, 48.5, 66.5, 80]) t.lamp(e * x, -24.2, FLOOR, 3.6);
    }
    for (const x of [-1.4, 1.4]) t.rail(sides(box(x - 0.18, x + 0.18, -11.3, OUT))[1], -0.82, 0.82, FLOOR, FLOOR + 0.95, { every: 1.7 });
  }
  return t;
}

/** The great court with its paving and light wells, the wings on both sides, and the lower fronts at its north end. */
function court() {
  const t = kit(), { k, s } = t, M = 48.1;
  for (const e of [-1, 1]) {
    // `y` runs north. Seen from the court, right is south on the east wing and north on the west wing.
    const w = (x0, x1) => (e > 0 ? box(x0, x1, 8.5, 88) : box(-x1, -x0, 8.5, 88)), m = 48.25, U = e > 0 ? (y) => m - y : (y) => y - m, run = (a, b) => [U(a), U(b)].sort((p, q) => p - q), list = (a) => a.map(U).sort((p, q) => p - q);
    const f = sides(w(32.2, 48.8))[e > 0 ? 3 : 1], g = sides(w(31, 48.8))[e > 0 ? 3 : 1], END = e > 0 ? [1, 0] : [0, 1];
    // Toward the court: plain bays, with five in the middle that stand forward under a small tower.
    front(t, f, ...run(19.5, 41.7), list(spread(19.5, 41.7, 5))); front(t, f, ...run(54.6, 83), list(spread(54.6, 83, 7)));
    const q = sides(w(31.8, 48.8))[e > 0 ? 3 : 1]; front(t, q, ...run(8.5, 19.5), list(spread(8.8, 19.5, 3)), { order: true, pil: [], ends: END }); front(t, q, ...run(83, 88), list([85.5]), { order: true, pil: [], ends: [1, 1] });
    for (const y of [19.5, 83]) k.wall(WALL, sides(e > 0 ? box(31.8, 32.2, y - (y < 20 ? 1 : 0), y + (y < 20 ? 0 : 1)) : box(-32.2, -31.8, y - (y < 20 ? 1 : 0), y + (y < 20 ? 0 : 1)))[y < 20 ? 2 : 0], -0.2, 0.2, LOW, F.cornice, 0);
    front(t, g, ...run(41.7, 54.6), list([42.9, 53.4]), { order: true, ends: [1, 1], pil: [], holes: [loggia(t, U(M), 4.35, [-4, -3.1, -1.05, 1.05, 3.1, 4], [-2.05, 0, 2.05], { deep: 1.5, r: 0.4 }), ...[-2.4, 0, 2.4].map((q) => ({ low: t.arch(U(M) + q, [14, F.arch], 1.5, q ? {} : { fill: (h, a, d) => { t.half(DOOR, h, a, d); } }) }))], piers: list([42, 44, 47, 49.3, 52.3, 54.3]) });
    for (const y of [41.7, 54.6]) { const h = sides(e > 0 ? box(31, 32.2, y - 1, y) : box(-32.2, -31, y - 1, y)); k.wall(WALL, y > 50 ? h[2] : sides(e > 0 ? box(31, 32.2, y, y + 1) : box(-32.2, -31, y, y + 1))[0], -0.6, 0.6, LOW, F.cornice, 0); }
    for (const y of [42.3, 43.6, 46.4, 49.8, 52.6, 53.9]) t.urn(e * 31.2, y, F.rail, 1.25);
    { const z = F.rail - 0.7, h = sides(e > 0 ? box(32, 33.6, M - 2.4, M + 2.4) : box(-33.6, -32, M - 2.4, M + 2.4))[e > 0 ? 3 : 1]; k.wall(STONE, h, -2.4, 2.4, z, 31.4, 0, [t.arch(0, [z, 31], 1.7, { ring: 0.3, fill: (o, a, d) => t.half(DOOR, o, a, d) })(h, 0)]); t.pediment(h, 0, 2.3, 31.5, 0.9, -1.2, 0); }
    // The tower: a square foot with round windows, and a small dome of lead.
    {
      const x = e * 36.6, y = M, r = 2.05; k.square(STONE, x, y, [[r, 30], [r, 34.1], [r + 0.25, 34.2], [r + 0.25, 34.45], [r * 0.92, 34.5]]); for (const h of sides(box(x - r, x + r, y - r, y + r))) { k.hoop(STONE, h, [0, 32.6], [[0.85, 0], [0.85, 0.1], [0.62, 0.1], [0.62, 0.02]], 16); k.hoop(GLASS, h, [0, 32.6], [[0.62, 0.02], [0.01, 0.02]], 16); }
      k.turned(STONE, x, y, [[1.75, 34.45], [1.75, 35.6], [1.95, 35.7], [1.95, 35.9]], 20); k.turned(LEAD, x, y, [[1.72, 35.9], [1.6, 36.5], [1.25, 37.2], [0.7, 37.7], [0.2, 37.9], [0.1, 38.4], [0.02, 38.7]], 20);
    }
    // The north end, and the long outer side.
    const n = sides(w(32.2, 48.8))[2], l = n.long / 2; front(t, n, -l, l, spread(-l + 0.4, l - 0.4, 5), { ends: [1, 1], basement: false });
    const o = sides(e > 0 ? box(32.2, 48.8, 0.4, 88) : box(-48.8, -32.2, 0.4, 88))[e > 0 ? 1 : 3], L = o.long / 2;
    if (e > 0) front(t, o, -L, L, spread(-L, L, 24), { ends: [0, 1] });
    else { k.wall(BRICK, o, -L, L, LOW, 28.4, 0, spread(-L, L, 24).flatMap((u) => [[10.4, 12.6], [14.9, 17.7], F.w1, F.w2].map((y) => t.window(u, y, { stones: false })(o, 0)))); t.cornice(o, -L, L, 28, 28.9, 0, { teeth: false, out: 0.4 }); }
    // Roofs: a slate slope on each side, and between them skylights and chimneys.
    const a = (p, q) => (e > 0 ? [p, q] : [-q, -p]), pos = e > 0 ? 1 : 0; k.lid(LEAD, box(...a(31.2, 48.7), 0.4, 87.9), 28.5);
    t.roof(SLATE, [...a(33.1, 39.2), 3.7, 86.8], "y", pos ? 29.2 : 30.6, 31.75, pos ? 0.62 : 0.38, pos ? 30.6 : 29.2); t.roof(SLATE, [...a(41.6, 48), -3.7, 86.8], "y", pos ? 30.7 : 29.2, 31.85, pos ? 0.4 : 0.6, pos ? 29.2 : 30.7); k.lid(LEAD, box(...a(39.2, 41.6), 3.7, 86.8), 30.65);
    s.bar(LEAD, P(e * 36.9, 3.7, 31.75), P(e * 36.9, 86.8, 31.75), 0.4, 0.14); s.bar(LEAD, P(e * 44.15, -3.7, 31.85), P(e * 44.15, 86.8, 31.85), 0.4, 0.14);
    for (let i = 0; i < 12; i++) { const y = 10 + i * 6.5; if (abs(y - M) < 2.6) continue; if (i % 3 !== 2) { t.block(SASH, e * 40.4 - 1.25, e * 40.4 + 1.25, y - 1.7, y + 1.7, 30.6, 31.4); t.hip(GLASS, [e * 40.4 - 1.35, e * 40.4 + 1.35, y - 1.8, y + 1.8], 31.4, 32.5); } t.stack(e * 38.9, y + 3.2, 30.4, 33.7, 2.2, 0.95, "y"); t.stack(e * 42.2, y + 3.4, 30.4, 33.5, 2, 0.95, "y"); }
  }

  // ---------- The paving. Around it run light wells, so the cellars get daylight ----------
  {
    const X = 26.8, S = 13.1, N = 84.4, Z = (y) => (y < 60 ? 13.85 : 14.35), edge = box(-X, X, S, N), low = 9.6;
    s.quad(PAVE, P(-X, S, 13.85), P(X, S, 13.85), P(X, N, 14.3), P(-X, N, 14.3)); for (const [x0, x1, y0, y1] of [[-11, 11, 24, 66]]) s.quad(SETTS, P(x0, y0, 13.96), P(x1, y0, 13.96), P(x1, y1, 14.23), P(x0, y1, 14.23));
    for (const x of [-16, 16]) s.quad(SETTS, P(x - 0.6, 17, 13.92), P(x + 0.6, 17, 13.92), P(x + 0.6, 80, 14.31), P(x - 0.6, 80, 14.31));
    // Seen from above, the jets of the fountain are rows of small dark plates. The water itself isn't drawn.
    for (let i = 0; i < 5; i++) for (let j = 0; j < 11; j++) k.lid(IRON, box(-6.18 + i * 3, -5.82 + i * 3, 29.82 + j * 3, 30.18 + j * 3), 14.2 + j * 0.01);
    k.lid(DARKSTONE, box(-32.2, -X, 8.5, 87), low); k.lid(DARKSTONE, box(X, 32.2, 8.5, 87), low); k.lid(DARKSTONE, box(-X, X, 8.5, S), low); k.lid(DARKSTONE, box(-X, X, N, 87), 10.6);
    // Walls of the wells are arcades of the cellars.
    sides(edge).forEach((f, i) => {
      const l = f.long / 2, n = round(f.long / 5), gaps = i === 0 ? [[-2, 2]] : i === 2 ? [[-10.6, -5.6], [5.6, 10.6]] : [[48.1 - 48.75 - 1.6, 48.1 - 48.75 + 1.6]].map((g) => (i === 1 ? g : g.map((v) => -v).reverse()));
      k.wall(RUST, f, -l, l, LOW, Z(i === 0 ? 0 : 90) - (i % 2 ? 0.5 : 0), 0, spread(-l, l, n).map((u) => t.arch(u, [9.6, 12.7], 2.6, { ring: 0.35, m: DARKSTONE, fill: (q, a, e) => { t.half(DOOR, q, a, e); } })(f, 0))); if (i % 2) k.wall(RUST, f, -l, l, 13.35, 14.0, 0);
      let u = -l; for (const [a, b] of [...gaps, [l, l]]) { if (a - u > 0.5) t.rail(f, u, a, 13.8 + (i === 2 ? 0.4 : i % 2 ? 0.2 : 0), 14.95 + (i === 2 ? 0.45 : i % 2 ? 0.25 : 0), { every: 3.6, wide: 0.9 }); u = b; }
    });
    // Small bridges lead to the doors.
    for (const e of [-1, 1]) { t.block(PAVE, ...(e > 0 ? [X, 31.2] : [-31.2, -X]), 46.5, 49.7, 13.3, 14.1); for (const y of [46.5, 49.7]) t.rail(sides(box(...(e > 0 ? [X, 31] : [-31, -X]), y - 0.18, y + 0.18))[0], -2.1, 2.1, 14.1, 15, { every: 2.1 }); } t.block(PAVE, -2, 2, 9.4, S, 13.2, 13.9); for (const x of [-2, 2]) t.rail(sides(box(x - 0.18, x + 0.18, 9.4, S))[1], -1.85, 1.85, 13.9, 14.85, { every: 1.85 });
    // The cross road at the north end, a meter higher, with two ramps down past the statue.
    const R = 15.35; k.lid(SETTS, box(-52, 49, 87, 98.4), R); k.wall(RUST, sides(box(-52, 49, 87, 98.4))[0], -50.5, 50.5, LOW, R, 0); for (const i of [1, 3]) { const f = sides(box(-52, 49, 87, 98.4))[i]; k.wall(RUST, f, -5.7, 5.7, LOW, R, 0); }
    for (const e of [-1, 1]) { const [a, b] = e > 0 ? [5.6, 10.6] : [-10.6, -5.6]; s.quad(SETTS, P(a, 80, 14.32), P(b, 80, 14.32), P(b, 87, R), P(a, 87, R)); for (const x of [a, b]) { const f = sides(box(x - 0.18, x + 0.18, 80, 87))[1]; k.slab(RUST, { at: (u, y, d) => P(x + d, 83.5 + u, y) }, [[-3.5, 12], [3.5, 12], [3.5, R], [-3.5, 14.32]], -0.1, 0.1); if (x === (e > 0 ? b : a)) t.rail(f, 0.9, 3.5, 15.1, 16.2, { every: 2.6 }); } const g = sides(box(...(e > 0 ? [10.6, 31] : [-31, -10.6]), 87, 88))[0]; t.rail(g, -10.2, 10.2, R, 16.4, { every: 3.4, wide: 0.9 }); }
    t.rail(sides(box(-5.6, 5.6, 87, 88))[0], -5.6, 5.6, R, 16.4, { every: 2.8 });
    // King George the Third with Father Thames at his feet, in bronze, on a stone foot.
    k.square(STONE, 0, 81.6, [[2, 14.2], [2, 14.7], [1.5, 14.8], [1.35, 15], [1.35, 16.9], [1.55, 17], [1.55, 17.25]]); t.figure(-0.35, 81.7, 17.25, 2.9, BRONZE); s.bar(BRONZE, P(-0.2, 81.7, 19.3), P(0.75, 81.6, 18.7), 0.22); s.bar(BRONZE, P(0.8, 81.6, 17.25), P(0.7, 81.6, 19), 0.14); s.bar(BRONZE, P(0.35, 81.1, 17.6), P(1.1, 82.3, 17.75), 0.5, 0.65);
    t.block(STONE, -1.6, 1.6, 83, 84.1, 14.2, 15.1); s.bar(BRONZE, P(-1.3, 83.5, 15.35), P(0.5, 83.5, 15.55), 0.5); s.bar(BRONZE, P(0.4, 83.5, 15.5), P(0.75, 83.5, 16.4), 0.6, 0.5); k.turned(BRONZE, 0.8, 83.5, [[0.1, 16.3], [0.22, 16.55], [0.03, 16.85]], 8);
    for (const y of [18, 33, 48, 63, 78]) for (const e of [-1, 1]) t.lamp(e * 24.6, y, 13.85 + (y - 13) * 0.0063, 4.2); for (const x of [-13, 13]) t.lamp(x, 15.2, 13.86, 4.2); for (const x of [-34, -12.5, 12.5, 34]) t.lamp(x, 88.2, R, 4);
  }

  // ---------- The north end: the lower fronts beside the two pavilions of the Strand block ----------
  for (const [x0, x1, y1, n] of [[-51.4, -31.4, 104.2, 6], [32.4, 48.8, 112.7, 5]]) {
    const plan = box(x0, x1, 98.35, y1), all = sides(plan), rows = [[16.4, 18.9], [22.2, 24.5], [26.3, 27.5]], l = all[0].long / 2;
    t.walls(WALL, plan, LOW, 29.6, { 0: spread(-l, l, n).flatMap((u) => [t.arch(u, rows[0], 1.35), t.window(u, rows[1], { frame: x0 > 0 }), t.window(u, rows[2], { rows: 2 })]), [x0 > 0 ? 1 : 3]: x0 > 0 ? spread(-7, 7, 4).flatMap((u) => [t.window(u, rows[1]), t.window(u, rows[2], { rows: 2 })]) : [], 2: spread(-l, l, n).flatMap((u) => [t.window(u, rows[1], { stones: false }), t.window(u, rows[2], { rows: 2, stones: false })]) });
    for (const f of all) { k.block(STONE, f, -f.long / 2, f.long / 2, 20.3, 20.6, 0, 0.12); t.cornice(f, -f.long / 2, f.long / 2, 28.5, 29.6, 0, { ends: [1, 1], out: 0.55 }); } t.rail(all[0], -l, l, 29.6, 30.6, { every: 3.3, blind: 1 }); if (x0 > 0) t.rail(all[1], -7.1, 7.1, 29.6, 30.6, { every: 3.5, blind: 1 });
    k.lid(LEAD, plan, 29.5); if (x0 < 0) t.hip(SLATE, [x0 + 0.5, x1 - 0.2, 98.9, 103.9], 29.9, 32.4); else { t.hip(SLATE, [36, 48.3, 99, 107], 30, 32.5); t.hip(SLATE, [33, 48.3, 107, 112.4], 30, 31.8); t.stack(34, 105, 29.5, 33.6, 2.4, 1, "y"); }
  }
  // A brick house closes the corner on the west.
  { const plan = box(-61.1, -51.4, 98.9, 109.4), l = 4.85; t.walls(BRICK, plan, LOW, 27.6, { 0: spread(-l, l, 3).flatMap((u) => [[16.2, 18.4], [20.4, 22.8], [24.6, 26.4]].map((y) => t.window(u, y))) }); for (const f of sides(plan)) k.block(STONE, f, -f.long / 2 - 0.15, f.long / 2 + 0.15, 27.4, 27.9, -0.4, 0.18); k.lid(LEAD, plan, 27.5); t.hip(SLATE, [-60.7, -51.8, 99.3, 109], 27.8, 30.4); }
  return t;
}

/** The oldest part, on the Strand: nine bays over an arcade, with the way into the court through its three middle arches, and its two pavilions. */
function strand() {
  const t = kit(), { k, s } = t, G = 15.4, Z = { imp: 20.2, arch: 21.9, band: 22.8, floor: 24.25, cap: 30.7, cornice: 32.3, rail: 33.45 }, w1 = [24.9, 27.4], w2 = [28.95, 30.2], X = 20.5, Y0 = 110.95, Y1 = 130.3, FL = 15.4;
  /** One front of the block or of a pavilion. */
  const face = (f, u0, u1, bays, { pil, low, ends = [0, 0], round: cols = false, rail = true, ped = true } = {}) => {
    k.wall(WALL, f, u0, u1, LOW, Z.band, 0, low.map((h) => h(f, 0))); k.wall(WALL, f, u0, u1, Z.band, Z.cornice, 0, bays.flatMap((c) => [t.window(c, w1, { w: 1.5, frame: true, ped })(f, 0), t.window(c, w2, { w: 1.3, frame: true, rows: 2 })(f, 0)]));
    const a = (e) => [u0 - (ends[0] ? e : 0), u1 + (ends[1] ? e : 0)]; k.block(STONE, f, ...a(0.3), Z.band - 0.1, Z.band + 0.3, 0, 0.3); k.block(STONE, f, ...a(0.2), Z.floor - 0.2, Z.floor, 0, 0.2);
    for (const u of pil) if (cols) { t.block(STONE, ...[f.at(u - 0.6, 0, 0)[0], f.at(u + 0.6, 0, 0)[0]].sort((p, q) => p - q), ...[-f.at(u, 0, 0)[2], -f.at(u, 0, 0.75)[2]].sort((p, q) => p - q), Z.band + 0.3, Z.floor); t.column(f, u, Z.floor, Z.cap, 0.2, 0.46); } else t.pilaster(f, u, Z.floor, Z.cap, 0, 0.45);
    t.cornice(f, u0, u1, Z.cap, Z.cornice, 0, { ends, out: 0.9 }); if (rail) t.rail(f, ...a(0.1), Z.cornice, Z.rail, { d: 0.1, every: bays.length > 1 ? abs(bays[1] - bays[0]) : 4 });
  };
  const plan = box(-X, X, Y0, Y1), all = sides(plan), nine = spread(-X, X, 9), joints = Array.from({ length: 10 }, (_, i) => -X + 0.75 + (i * (2 * X - 1.5)) / 9);
  const open = (c, ys = [LOW, Z.arch], w = 3.1) => t.arch(c, ys, w, { deep: 0.6, ring: 0.7, impost: 0.6, fill: () => {} }), blind = (c) => t.arch(c, [G, Z.arch], 3.1, { deep: 0.55, ring: 0.7, impost: 0.6, fill: (f, a, e) => { t.half(WALL, f, a, e); t.sash(f, c - 0.75, c + 0.75, 16.6, 19.3, e + 0.05); for (const q of [-0.92, 0.75]) k.block(STONE, f, c + q, c + q + 0.17, 16.6, 19.3, e, e + 0.12); k.block(STONE, f, c - 1.1, c + 1.1, 16.35, 16.6, e, e + 0.2); k.block(STONE, f, c - 1.15, c + 1.15, 19.3, 19.6, e, e + 0.25); k.slab(STONE, f, [[c - 1.15, 19.6], [c + 1.15, 19.6], [c, 20.15]], e, e + 0.22); } });
  // Toward the Strand, and toward the court between the pavilions.
  face(all[2], -X, X, nine, { pil: joints, round: true, ends: [1, 1], low: nine.map((c, i) => (i > 2 && i < 6 ? open(c) : blind(c))) });
  { const seven = spread(-15, 15, 7); face(all[0], -15.2, 15.2, seven, { pil: Array.from({ length: 8 }, (_, i) => -14.6 + (i * 29.2) / 7), low: seven.flatMap((c, i) => (i > 1 && i < 5 ? [open(c)] : [t.arch(c, [16.2, 18.4], 1.4), t.window(c, [19.6, 21.2], { rows: 3 })])) }); }
  for (const i of [1, 3]) k.wall(BRICK, all[i], -all[i].long / 2, all[i].long / 2, LOW, Z.rail, 0);
  // The vaulted way through: a middle road and two paths, between pairs of columns.
  {
    const x = nine[5] + 2.27; for (const e of [-1, 1]) { const f = sides(box(-x, x, Y0, Y1))[e > 0 ? 1 : 3], g = { at: (u, y, d) => f.at(-u, y, -d) }; k.wall(WALL, g, -9.1, 9.1, FL - 0.4, 22.4, 0, spread(-9, 9, 4).map((u) => t.arch(u, [FL, 19.6], 2, { ring: 0.3, fill: (q, a, d) => t.half(DOOR, q, a, d) })(g, 0))); }
    k.lid(SETTS, box(-x, x, Y0 - 13, Y1 + 0.2), FL); k.lid(STONE, box(-x, x, Y0, Y1), 22.3, true);
    for (const [p, q] of [[-15.2, -x], [x, 15.2]]) k.wall(RUST, sides(box(p, q, 98.4, Y0))[p < 0 ? 1 : 3], -6.27, 6.27, LOW, FL, 0), t.rail(sides(box(p, q, 98.4, Y0))[p < 0 ? 1 : 3], -6.27, 6.27, FL, FL + 1.05, { every: 3.2 }), t.rail(sides(box(p, q, 98.4, Y0))[0], -(q - p) / 2, (q - p) / 2, FL, FL + 1.05, { every: 3.2 }), k.wall(RUST, sides(box(p, q, 98.4, Y0))[0], -(q - p) / 2, (q - p) / 2, LOW, FL, 0), k.lid(DARKSTONE, box(p, q, 98.4, Y0), 12.4);
    for (const c of [-4.555 / 2, 4.555 / 2]) for (let i = 0; i < 6; i++) for (const o of [-0.45, 0.45]) { const y = Y0 + 2 + i * 3.1; k.turned(STONE, c + o, y, [[0.4, FL], [0.4, FL + 0.25], [0.29, FL + 0.35], [0.25, 20], [0.4, 20.2], [0.4, 20.4]], 10); if (o > 0) t.block(STONE, c - 0.95, c + 0.95, y - 0.45, y + 0.45, 20.4, 22.3); }
    for (const y of [Y0 + 5, Y1 - 6]) { k.turned(IRON, 0, y, [[0.04, 20.8], [0.03, 22.3]], 5); k.square(LAMP, 0, y, [[0.2, 20.1], [0.32, 20.7]]); k.square(IRON, 0, y, [[0.36, 20.7], [0.06, 21]]); }
  }
  // The attic over the three middle bays, with statues and arms toward the Strand, and oval windows on both sides.
  for (const [f, y] of [[all[2], 0], [all[0], 1]]) {
    const h = 7; t.solid(STONE, f, -h, h, Z.cornice, 36, -1.7, -0.25); k.block(STONE, f, -h - 0.2, h + 0.2, 36, 36.35, -1.9, 0); for (const u of [-4.55, 4.55, ...(y ? [0] : [])]) { k.hoop(STONE, f, [u, 34.6], [[1, -0.25], [1, -0.1], [0.72, -0.1], [0.72, -0.22]], 18); k.hoop(GLASS, f, [u, 34.6], [[0.72, -0.22], [0.01, -0.22]], 18); }
    for (const u of [-6.6, -2.28, 2.28, 6.6]) { const [x, , z] = f.at(u, 0, 0.15); t.figure(x, -z, Z.rail, 2.5); }
    t.arms(f, 0, 36.35, 2.5, -0.9);
  }
  // Roofs, and the tall green roof over the old Great Room, lit by half-round windows.
  k.lid(LEAD, box(-X + 0.2, X - 0.2, Y0 + 0.1, Y1 - 0.1), 32.6); for (const [a, b] of [[-X + 0.8, -5.6], [6.1, X - 0.8]]) { t.roof(SLATE, [a, b, 112, 119.6], "x", 33.3, 35.5, 0.5, 34.4); t.roof(SLATE, [a, b, 119.6, 129.2], "x", 34.4, 36.4, 0.5, 33.4); t.stack(a < 0 ? a + 0.4 : b - 0.4, 121, 33, 38.6, 5, 1.2, "y"); }
  {
    const r = [-5.3, 5.8, 114.4, 126.6], c = box(...r), q = sides(c), moon = (f) => { const u = 0, n = 16, R = 3.6, at = (i) => { const a = PI - (i / n) * PI; return [u + R * cos(a), 36.55 + 2.2 * sin(a)]; }; for (let i = 0; i < n; i++) { s.tri(GLASS, f.at(u, 36.55, 0.03), f.at(...at(i + 1), 0.03), f.at(...at(i), 0.03)); s.bar(STONE, f.at(...at(i), 0.06), f.at(...at(i + 1), 0.06), 0.22); } for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) s.bar(SASH, f.at(x, 36.55, 0.06), f.at(x, 36.55 + 2.2 * sqrt(1 - (x / R) ** 2), 0.06), 0.09); };
    t.walls(STONE, c, 32.6, 39.1); q.forEach(moon); for (const f of q) k.block(STONE, f, -f.long / 2 - 0.3, f.long / 2 + 0.3, 39, 39.3, -0.3, 0.3); t.hip(COPPER, [r[0] - 0.3, r[1] + 0.3, r[2] - 0.3, r[3] + 0.3], 39.3, 41.4, { inset: 4.4, flat: true }); t.block(GLASS, -1, 1.5, 119, 122, 41.3, 42);
  }
  // The two pavilions at the corners of the court.
  for (const e of [-1, 1]) {
    const [x0, x1] = e > 0 ? [15.6, 29.3] : [-29.2, -15.2], [y0, y1] = [98.7, e > 0 ? 112.6 : 113], p = box(x0, x1, y0, y1), f = sides(p), three = [-4.15, 0, 4.15], l = f[0].long / 2, inner = e > 0 ? 3 : 1, outer = e > 0 ? 1 : 3, j = f[inner].long / 2, sideBays = spread(-j, j, 3);
    const lower = (list, door) => list.flatMap((c) => (door && !c ? [t.arch(c, [FL + 0.3, 20.1], 1.7, { ring: 0.6, fill: (q, a, d) => { t.half(DOOR, q, a, d); k.pane(GLASS, q, a.u0 + 0.15, a.u1 - 0.15, a.foot - 0.5, a.foot, d + 0.03); } })] : [t.window(c, [16.6, 18.9], { frame: true, ped: "flat", w: 1.4 }), t.window(c, [20.6, 21.7], { rows: 2 })]));
    face(f[0], -l, l, three, { pil: [-6.35, -2.1, 2.1, 6.35], ends: [1, 1], low: lower(three, true) }); face(f[inner], -j, j, sideBays, { pil: [], ends: e > 0 ? [0, 1] : [1, 0], low: lower(sideBays) }); face(f[outer], -j, j, [], { pil: [], ends: e > 0 ? [1, 0] : [0, 1], low: [] }); k.wall(WALL, f[2], -l, l, LOW, Z.cornice, 0);
    k.block(STONE, f[0], -1.6, 1.6, FL, FL + 0.3, 0, 1.5); k.lid(LEAD, p, 32.6); t.hip(SLATE, [x0 + 0.7, x1 - 0.7, y0 + 0.8, y1 - 0.3], 33.1, 36.7, { inset: 5.4, flat: true }); t.stack((x0 + x1) / 2, y0 + 5.4, 34, 39, 5.4, 1.5, "x", STONE); t.arms(f[0], 0, 33.45, 1.5, -0.25, { figures: false });
  }
  return t;
}

/** Sir James Pennethorne's New Wing of the 1850s, around a forecourt on Lancaster Place. Its long back is of brick. */
function newWing() {
  const t = kit(), { k, s } = t, X = -85.5, ATTIC = 32.45, up = [29.35, 30.75], GROUND = 14.35;
  const west = (x, y0, y1) => sides(box(x, x + 1, y0, y1))[3], mid = (y0, y1) => (y) => (y0 + y1) / 2 - y;
  const upper = (f, u0, u1, bays, ends = [0, 0], d = 0) => { k.wall(WALL, f, u0, u1, F.cornice, 32, d, bays.map((c) => t.window(c, up, { w: 1.05, rows: 2, frame: true })(f, d))); const a = (e) => [u0 - (ends[0] ? e : 0), u1 + (ends[1] ? e : 0)]; k.block(STONE, f, ...a(0.18), 32, 32.2, d, d + 0.18); k.block(STONE, f, ...a(0.35), 32.2, ATTIC, d - 0.3, d + 0.35); };
  // ---------- Six plain bays on each side of the middle, with an attic ----------
  for (const [y0, y1] of [[18.7, 36.9], [50.9, 68.4]]) { const f = west(X, y0, y1), l = f.long / 2, bays = spread(-l, l, 6); front(t, f, -l, l, bays, { rail: false, base: LOW }); upper(f, -l, l, bays); }
  // ---------- The middle: a colonnade, an attic of statues, a gable with the royal arms, and Britannia on top ----------
  {
    const f = west(-88.9, 36.9, 50.9), l = 7; front(t, f, -l, l, [], { order: true, pil: [], ends: [1, 1], rail: false, holes: [loggia(t, 0, 6.75, [-6.25, -4.85, -1.62, 1.62, 4.85, 6.25], [-3.23, 0, 3.23], { deep: 1.9, r: 0.46 }), { low: t.arch(-3.23, [15.3, 18.55], 1.45) }, { low: t.arch(3.23, [15.3, 18.55], 1.45) }, { low: (q, d) => ({ u0: -0.95, u1: 0.95, y0: 14.6, y1: 17.9, deep: 0.6, side: STONE, fill: (_, e) => { k.pane(DOOR, q, -0.95, 0.95, 14.6, 17.9, e); k.block(STONE, q, -2, 2, 18.25, 18.75, d, d + 0.6); for (const j of [-1.6, 1.25]) k.block(STONE, q, j, j + 0.35, 14.6, 18.25, d, d + 0.3); } }) }] });
    t.arms(f, 0, 18.75, 2.1, 0.12);
    const g = west(-88.4, 36.9, 50.9); k.wall(WALL, g, -l, l, F.cornice, 32.6, 0, [-3.23, 0, 3.23].map((c) => t.window(c, [29.7, 31.2], { w: 1.1, rows: 2, frame: true })(g, 0))); t.rail(f, -5, 5, F.cornice, F.rail, { d: 0.05, every: 3.3 }); for (const u of [-5.9, -4.75, -1.62, 1.62, 4.75, 5.9]) { const [x, , z] = g.at(u, 0, 0.42); k.square(STONE, x, -z, [[0.45, F.cornice], [0.45, F.rail]]); t.figure(x, -z, F.rail, 2.5); }
    k.row(STONE, g, -l, l, 0.9, 0.55, 32.6, 33.1, 0, 0.16); k.wall(STONE, g, -l, l, 32.6, 33.9, 0); t.pediment(g, 0, l - 0.1, 34.15, 3, -0.9, 0.1, { relief: true }); for (const [i, e] of [[0, 1], [2, -1]]) k.wall(WALL, sides(box(-88.9, X, 36.9, 50.9))[i], -1.7, 1.7, LOW, 34.1, 0);
    t.roof(SLATE, [-88.2, -73, 36.9, 50.9], "x", 34.1, 37.05); { const [x, , z] = g.at(0, 0, -0.3); k.square(STONE, x, -z, [[0.8, 36.9], [0.8, 37.7]]); k.turned(STONE, x, -z, [[1, 37.7], [0.85, 38.4], [0.5, 38.9], [0.55, 39.4], [0.15, 39.7], [0.25, 40], [0.05, 40.4]], 10); s.bar(STONE, P(x, -z + 0.75, 37.7), P(x, -z + 0.9, 40.9), 0.09); s.bar(STONE, P(x, -z + 0.65, 40.7), P(x, -z + 1.15, 40.7), 0.08); }
    for (const u of [-6.6, 6.6]) { const [x, , z] = g.at(u, 0, -0.2); k.turned(STONE, x, -z, [[0.9, 34.3], [0.8, 35.2], [0.3, 36]], 8); }
  }
  // ---------- The two pavilions that reach out to the street ----------
  for (const [x0, y0, y1] of [[-99.2, -2.4, 18.7], [-101.7, 68.4, 88.5]]) {
    const plan = box(x0, X, y0, y1), f = sides(plan), front3 = f[3].long / 2, south = y0 < 0, l = f[0].long / 2, wide = 3.9;
    // Toward the street: three bays under four half columns, between two plain ones.
    front(t, f[3], -front3, front3, [-wide * 2, -wide, 0, wide, wide * 2], { order: true, ends: [1, 1], pil: [-9.8, -5.85, -1.95, 1.95, 5.85, 9.8] });
    const three = [-l + 2.4, 0, l - 2.4];
    if (south) front(t, f[0], -l, l, [-l + 2.6, -l + 6.2, -l + 9.8], { order: true, ends: [1, 0], pil: [-l + 0.8, -l + 4.4, -l + 8, -l + 11.6] }); else front(t, f[0], -l, l, three.concat([(-l + 2.4) / 2, (l - 2.4) / 2]).sort((a, b) => a - b), { order: true, ends: [1, 0] });
    if (south) front(t, f[2], -l, l, three.concat([(-l + 2.4) / 2, (l - 2.4) / 2]).sort((a, b) => a - b), { order: true, ends: [0, 1] }); else front(t, f[2], -l, l, three, { ends: [0, 1], basement: false });
    // The attic stands back behind the balustrade.
    const a = box(x0 + 1.6, X, y0 + 1.6, y1 - 1.6), q = sides(a); q.forEach((h, i) => { if (i !== 1) upper(h, -h.long / 2, h.long / 2, spread(-h.long / 2, h.long / 2, 5), [1, 1]); }); k.lid(LEAD, plan, 28.5); k.lid(LEAD, a, 32.35); t.hip(GLASS, [x0 + 4.5, x0 + 8.5, (y0 + y1) / 2 - 2.2, (y0 + y1) / 2 + 2.2], 32.6, 33.7); for (const y of [y0 + 3, y1 - 3]) t.stack(x0 + 6.5, y, 32.3, 35.4, 2.6, 1.1, "x", STONE);
    for (const h of [-9.9, 9.9]) { const [x, , z] = f[3].at(h, 0, 0); t.urn(x, -z, F.rail, 1.3); }
  }
  // The link to the river range, set back from both, and the narrow end toward the Strand.
  { const f = sides(box(-87.4, -83.4, -5.4, -2.4)); front(t, f[0], -2, 2, [0], { basement: false }); front(t, f[3], -1.5, 1.5, [], { basement: false }); k.lid(LEAD, box(-87.4, -72, -5.4, -2.4), 28.6); }
  { const plan = box(-101.4, -72.3, 88.5, 95), f = sides(plan); front(t, f[3], -3.25, 3.25, [0], { basement: false, ends: [1, 0] }); k.wall(BRICK, f[2], -f[2].long / 2, f[2].long / 2, LOW, F.rail, 0); k.lid(LEAD, plan, 29); }
  // ---------- The long back: brick, with five rows of windows between stone bands ----------
  {
    const f = sides(box(X, -65.6, 0.4, 98.7))[1], l = f.long / 2, n = 27; k.wall(BRICK, f, -l, l - 14, LOW, 28.4, 0, spread(-l, l, n).filter((u) => u < l - 14.8).flatMap((u) => [[10.6, 12.8], [14.9, 17.7], F.w1, F.w2].map((y) => t.window(u, y, { stones: false })(f, 0)))); front(t, f, l - 14, l, spread(l - 14, l, 4), { rail: false, basement: false });
    for (const y of [13.6, 19.4]) k.block(STONE, f, -l, l - 14, y, y + 0.25, 0, 0.1); t.cornice(f, -l, l - 14, 27.9, 28.9, 0, { teeth: false, out: 0.4, ends: [0, 0] });
    const e = sides(box(-72.3, -65.6, 90, 98.7)); front(t, e[2], -3.35, 3.35, [-1.7, 1.7], { rail: false, ends: [1, 1], basement: false }); k.wall(WALL, sides(box(-72.3, -65.6, 95, 98.7))[3], -1.85, 1.85, LOW, F.cornice, 0);
    // Slates with a row of skylights and round dormers.
    k.lid(LEAD, box(X + 0.1, -65.8, -2.4, 98.6), 28.4); t.roof(SLATE, [-73.3, -66.3, 0.2, 98.4], "y", 30.9, 31.8, 0.4, 29); s.bar(LEAD, P(-70.5, 0.2, 31.8), P(-70.5, 98.4, 31.8), 0.4, 0.14);
    for (const u of spread(3, 97, 22)) { const x = -66.75, y = u; t.block(STONE, x - 1.1, x, y - 0.75, y + 0.75, 28.9, 30.1); const g = sides(box(x - 1, x, y - 0.75, y + 0.75))[1]; k.hoop(STONE, g, [0, 30.05], [[0.75, 0.01], [0.02, 0.01]], 10, 0, 0.5); k.hoop(GLASS, g, [0, 29.75], [[0.45, 0.03], [0.01, 0.03]], 12); }
  }
  // ---------- The roof in the middle: short hipped slates across the wing, between brick chimneys ----------
  k.walls; { const c = box(X + 0.3, -73.2, 0.5, 94.8); t.walls(LEAD, c, 28.4, 32.3, {}, [3]); k.lid(LEAD, c, 32.3); for (const [y, h] of [[13.5, 33.1], [23.8, 34], [31, 34.1], [55.5, 33.8], [63, 33.8], [70, 33.7], [77, 33.4]]) { t.hip(SLATE, [X + 1.2, -73.6, y - 2.8, y + 2.8], 32.35, h); t.hip(GLASS, [-78.8, -75.6, y - 1.5, y + 1.5], h - 0.7, h + 0.55); t.stack(-82, y + 3.4, 32.2, 35.6, 3.4, 1); t.stack(-76.5, y + 3.4, 32.2, 35.3, 3.8, 1); } t.block(LEAD, X + 1, -74, 86.5, 94, 32.3, 35.1); }
  // ---------- The forecourt, on arches over the lower street, with its balustrade and lamps ----------
  {
    const W = -100.6, a = box(W, -89.2, 18.7, 68.4), f = sides(a)[3], l = f.long / 2; k.lid(PAVE, a, GROUND); k.wall(RUST, f, -l, l, LOW, GROUND, 0); for (const [u0, u1] of [[-l + 3, -3], [3, l - 3]]) t.rail(f, u0, u1, GROUND, GROUND + 1.05, { every: 3.3 });
    for (const [y0, y1, x0, x1] of [[-2.4, 18.7, -103, -99.2], [68.4, 88.5, -104.6, -101.7]]) { const p = box(x0, x1, y0, y1), g = sides(p)[3], q = g.long / 2; k.lid(PAVE, p, GROUND - 0.05); for (const i of [0, 2, 3]) { const h = sides(p)[i]; k.wall(RUST, h, -h.long / 2, h.long / 2, LOW, GROUND - 0.05, 0); } t.rail(g, -q, q, GROUND - 0.05, GROUND + 1, { every: 3.3 }); }
    k.lid(PAVE, box(-89.2, X, 18.7, 68.4), GROUND); t.block(STONE, -90.4, -88.9, 42.3, 45.5, GROUND, 14.6); for (const y of [24, 36, 51.8, 63]) t.lamp(-96.5, y, GROUND, 4.6); for (const y of [40.6, 47.2]) t.lamp(-90.6, y, GROUND, 4.2);
  }
  return t;
}

const PARTS = { river, court, strand, new: newWing };
export function somersetHouse(part) { const t = PARTS[part](); t.k.lower(ZERO); t.k.turn(TURN); return t.s; }

/** The map's two footpaths across the court lie on the ground, far below its real paving, and the light of their street lamps would shine through it after dark. */
export function clearCourt(folder) {
  const file = join(folder, "scene.json"), scene = JSON.parse(readFileSync(file, "utf8")), [ox, oy] = scene.models.find((m) => m.name === "somerset-house").near, a = (TURN * PI) / 180;
  const inside = (x, y) => { const e = x / 2 - ox / 10, n = y / 2 - oy / 10, u = e * cos(a) + n * sin(a), v = n * cos(a) - e * sin(a); return abs(u) < 30 && v > 10 && v < 85; };
  scene.roads = scene.roads.filter(([, ...line]) => !line.every((_, i) => i % 2 || inside(line[i], line[i + 1])));
  writeFileSync(file, JSON.stringify(scene));
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], glb(somersetHouse(process.argv[4] ?? "river")));
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "somerset-")), file = join(dir, "model.glb");
  const how = "Drawn in site/scripts/art/somerset-house.mjs. Plan from OpenStreetMap. Heights and roofs measured from the Environment Agency's laser scans of 2012 and 12 December 2020. Windows, columns and arches measured from open photos scaled to the scan, so parts under about half a meter are estimated.";
  const shared = { building: "r23096607", by: "jasoncartwright", at: AT, source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme" };
  // The river range comes first, because it stands in for the plain blocks of the whole house. The others are its wings.
  for (const [part, o] of [
    ["river", { id: "somerset-house", name: "Somerset House", replaces: ["w60368357", "w115809012", "w533831574", "w372841787"], notes: `${how} The river range with its dome and terrace. It includes the east end, which belongs to King's College London.` }],
    ["court", { id: "somerset-house-court", name: "Somerset House", partly: true, notes: `${how} The court with its light wells, and the east and west wings. The brick house in the northwest corner and the outer side of the west wing are simplified.` }],
    ["strand", { id: "somerset-house-strand", name: "Somerset House", partly: true, notes: `${how} The block on the Strand with its two pavilions.` }],
    ["new", { id: "somerset-house-new-wing", name: "Somerset House", partly: true, notes: `${how} The New Wing on Lancaster Place. Its two small inner courts are roofed over here.` }],
  ]) { writeFileSync(file, glb(somersetHouse(part))); await addLandmark(process.argv[2], file, { ...shared, ...o }, (line) => console.log(`${part}: ${line}`)); }
  rmSync(dir, { recursive: true });
  clearCourt(process.argv[2]);
}
