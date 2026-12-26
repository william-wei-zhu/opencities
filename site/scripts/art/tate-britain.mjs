// Tate Britain in London, drawn in code: Sidney Smith's gallery of 1897 and its additions up to 1937 in detail, and the wings of 1979 and 1987 as plain shapes.
// Position, walls and roofs are measured from the Environment Agency's laser scan of 12 December 2020 (National LIDAR Programme, 1 m).
// The cameras of openly licensed photos were found from corners that the scan knows. They gave the portico, the windows, the corner pavilions and the statues.
// The north side of the front is drawn like the south side. The long side and the back are estimated from the scan. The flag and the two bronze groups on the terrace are left out.
// Run with: node site/scripts/art/tate-britain.mjs places/gb/london
// Or save it as a file: node site/scripts/art/tate-britain.mjs --save out.glb
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, lift, masonry } from "./masonry.mjs";
import { mix, round } from "./tools.mjs";

const { PI, cos, sin, hypot, max, min, abs, sqrt } = Math;
/** Under the middle of the glass dome. Plans are [u, v] in meters from here: u runs along the front, to the right as seen from the river, and v runs away from the river.
 *  The front is turned `TURN` degrees from east. Heights are meters above the sea, and `ZERO` is the ground there. Walls start at `FOOT`, because the ground drops toward the north. */
const AT = [51.490903, -0.127187], TURN = 62.73, ZERO = 3.85, FOOT = 1.2;

// The far-away version keeps 18 colors, so the whole gallery uses no more than that.
const STONE = "stone #d0c9ba", TRIM = "stone #c9c1b0", BASE = "ashlar #a59d8e", FIGURE = "stone #bdb5a5", GLASS = "glass #3b454c", FRAME = "paint #e4e2da", DARK = "metal #2d2f30", LEAD = "lead #a1a5a7", PANES = "metal #93a0a2", RIB = "metal #d2d5d3", SLATE = "slate #777d83", COPPER = "copper #6f9488", BRICK = "brick #a99672", STEEL = "metal #d4d3cc", MODERN = "stone #cfc3a6", RED = "brick #a5634a", ROOF = "lead #b4b8b7";

/** A wall from one corner to the next, with the outside on the right. `at(s, y, d)` is s meters along it as seen from outside, and d meters out. */
function side(a, b) {
  const long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return { long, at: (s, y, d = 0) => [a[0] + t[0] * s + t[1] * d, y, -(a[1] + t[1] * s - t[0] * d)] };
}

export function gallery() {
  const k = masonry(), { s } = k;
  const quad = (m, ...p) => s.quad(m, ...p.map(([u, v, z]) => [u, z, -v])), tri = (m, ...p) => s.tri(m, ...p.map(([u, v, z]) => [u, z, -v])), bar = (m, [u, v, z], [x, y, w], t, h = t) => s.bar(m, [u, z, -v], [x, w, -y], -t, h);
  const block = (m, u0, u1, v0, v1, z0, z1) => s.box(m, (u0 + u1) / 2, -(v0 + v1) / 2, abs(u1 - u0), abs(v1 - v0), z0, z1);
  /** Mirrors left and right. `w` is 1 or -1. */
  const span = (w, a, b) => (w > 0 ? [a, b] : [-b, -a]);
  /** A block along a wall, with a back that shows from above. */
  const curb = (m, f, a, b, y0, y1, d0, d1) => { k.block(m, f, a, b, y0, y1, d0, d1); s.quad(m, f.at(b, y0, d0), f.at(a, y0, d0), f.at(a, y1, d0), f.at(b, y1, d0)); };

  // ---------- Parts that repeat ----------
  /** A ledge with a sloping underside. */
  const ledge = (f, a, b, y0, y1, out, m = TRIM) => { k.mould(m, f, a, b, [[0, y0], [out * 0.55, mix(y0, y1, 0.45)], [out, mix(y0, y1, 0.5)], [out, y1], [0, y1 + 0.03]]); for (const [u, w] of [[a, 1], [b, -1]]) { const p = [f.at(u, y0, 0), f.at(u, mix(y0, y1, 0.45), out * 0.55), f.at(u, y1, out), f.at(u, y1, 0)]; s.quad(m, ...(w > 0 ? p : p.reverse())); } };
  /** The deep ledge under a roof: small teeth, then brackets, then the edge. */
  const cornice = (f, a, b, z, out, m = TRIM) => {
    k.pane(m, f, a, b, z - 1, z - 0.1, 0); k.block(m, f, a, b, z - 0.98, z - 0.85, 0, 0.1); k.row(m, f, a, b, 0.3, 0.17, z - 0.85, z - 0.66, 0, 0.2); k.block(m, f, a, b, z - 0.66, z - 0.55, 0, 0.26);
    k.row(m, f, a, b, 0.72, 0.26, z - 0.55, z - 0.32, 0.05, out - 0.12); k.block(m, f, a - out * 0.98, b + out * 0.98, z - 0.32, z - 0.14, 0, out - 0.05); k.block(m, f, a - out, b + out, z - 0.14, z, 0, out);
  };
  /** Balusters between a foot and a rail. */
  const rail = (f, a, b, y0, y1, d0 = -0.32, d1 = 0) => {
    const n = max(1, Math.round((b - a) / 0.31)), c = (d0 + d1) / 2, low = y0 + 0.12, high = y1 - 0.16;
    curb(TRIM, f, a, b, y0, low, d0, d1); curb(TRIM, f, a, b, high, y1, d0 - 0.04, d1 + 0.04);
    for (let i = 0; i < n; i++) { const u = a + ((i + 0.5) * (b - a)) / n, [x, , z] = f.at(u, 0, c); k.turned(TRIM, x, -z, [[0.09, low], [0.06, mix(low, high, 0.12)], [0.11, mix(low, high, 0.36)], [0.055, mix(low, high, 0.72)], [0.09, high]], 6); }
  };
  /** A pier in a balustrade, with a cap. */
  const pier = (u, v, r, z0, z1, m = TRIM, t = 0) => k.square(m, u, v, [[r, z0], [r, z1 - 0.28], [r + 0.08, z1 - 0.26], [r + 0.08, z1 - 0.14], [r * 0.7, z1]], t);
  /** A leafy Corinthian top for a round column or a flat one. `r` is the radius of the column. */
  const leaves = (u, v, r, z0, z1) => {
    const h = z1 - z0, y = (t) => z0 + h * t;
    k.turned(TRIM, u, v, [[r * 1.12, z0 - 0.05], [r * 1.14, y(0.02)], [r * 0.98, y(0.05)], [r * 1.02, y(0.5)], [r * 1.24, y(0.86)]], 12);
    for (const [n, t0, t1, d, w] of [[8, 0.05, 0.4, 0, 0.42], [8, 0.3, 0.68, 0.5, 0.4]]) for (let i = 0; i < n; i++) {
      const a = ((i + d) / n) * 2 * PI, c = cos(a), e = sin(a), at = (x, z, o) => [u + c * x - e * o, y(z), -(v + e * x + c * o)], q = r * w;
      s.quad(TRIM, at(r * 1.06, t0, -q), at(r * 1.06, t0, q), at(r * 1.3, t1 - 0.06, q * 0.8), at(r * 1.3, t1 - 0.06, -q * 0.8)); s.quad(TRIM, at(r * 1.3, t1 - 0.06, -q * 0.8), at(r * 1.3, t1 - 0.06, q * 0.8), at(r * 1.12, t1, q * 0.5), at(r * 1.12, t1, -q * 0.5));
    }
    for (const a of [45, 135, 225, 315]) { const c = cos((a * PI) / 180), e = sin((a * PI) / 180); bar(TRIM, [u + c * r * 1.05, v + e * r * 1.05, y(0.6)], [u + c * r * 1.62, v + e * r * 1.62, y(0.84)], r * 0.32); }
    k.square(TRIM, u, v, [[r * 1.2, y(0.86)], [r * 1.36, y(0.88)], [r * 1.36, z1]]);
  };
  const column = (u, v, r, z0, z1, cap) => {
    k.square(TRIM, u, v, [[r * 1.42, z0], [r * 1.42, z0 + r * 0.3]]); k.turned(TRIM, u, v, [[r * 1.4, z0 + r * 0.3], [r * 1.42, z0 + r * 0.45], [r * 1.2, z0 + r * 0.55], [r * 1.26, z0 + r * 0.72], [r * 1.05, z0 + r * 0.85]], 20);
    k.turned(STONE, u, v, [[r, z0 + r * 0.8], [r, mix(z0, z1, 0.33)], [r * 0.95, mix(z0, z1, 0.66)], [r * 0.87, z1 - cap]], 24); leaves(u, v, r * 0.87, z1 - cap, z1);
  };
  /** A small round column with scrolls at the top. */
  const slim = (f, u, d, r, z0, z1) => {
    const [x, , z] = f.at(u, 0, d); k.turned(TRIM, x, -z, [[r * 1.45, z0], [r * 1.45, z0 + 0.1], [r * 1.1, z0 + 0.2], [r, z0 + 0.24], [r * 0.88, z1 - 0.34], [r * 1.05, z1 - 0.3]], 12);
    k.block(TRIM, f, u - r * 1.5, u + r * 1.5, z1 - 0.1, z1, d - r * 1.3, d + r * 1.3); for (const e of [-1, 1]) k.block(TRIM, f, u + e * r * 1.25 - r * 0.42, u + e * r * 1.25 + r * 0.42, z1 - 0.34, z1 - 0.1, d - r * 1.2, d + r * 1.2);
  };
  /** A flat column on a wall. `cap` is the height of its leafy top. */
  const flat = (f, a, b, z0, z1, d, cap = 0.8, foot = 0.4) => {
    k.block(TRIM, f, a - 0.07, b + 0.07, z0, z0 + foot * 0.55, 0, d + 0.08); k.block(TRIM, f, a - 0.03, b + 0.03, z0 + foot * 0.55, z0 + foot, 0, d + 0.04); k.block(STONE, f, a, b, z0 + foot, z1 - cap, 0, d);
    const w = b - a, y = z1 - cap; k.block(TRIM, f, a, b, y, z1 - 0.1, 0, d + 0.03); k.block(TRIM, f, a - 0.1, b + 0.1, z1 - 0.12, z1, 0, d + 0.14);
    if (cap > 0.5) for (const [n, t0, t1, o] of [[3, 0.04, 0.42, 0], [2, 0.34, 0.72, 0.03]]) for (let i = 0; i < n; i++) { const c = a + (w * (i + 0.5)) / n, q = w / n / 2.5; k.pane(TRIM, f, c - q, c + q, y + cap * t0, y + cap * t1, d + 0.09 + o); s.quad(TRIM, f.at(c - q, y + cap * t1, d + 0.09 + o), f.at(c + q, y + cap * t1, d + 0.09 + o), f.at(c + q, y + cap * t1 + 0.03, d), f.at(c - q, y + cap * t1 + 0.03, d)); }
    if (cap > 0.5) for (const u of [a, b]) k.block(TRIM, f, u - 0.1, u + 0.1, z1 - 0.34, z1 - 0.12, 0, d + 0.16);
  };
  /** Glass behind pale bars. */
  const sash = (cols, rows, thick = 0.055) => (f) => (h, e) => {
    const r = (h.u1 - h.u0) / 2, c = (h.u0 + h.u1) / 2, top = h.arch ? h.y1 - r : h.y1; k.pane(GLASS, f, h.u0, h.u1, h.y0, h.y1, e + 0.01);
    for (let i = 1; i < cols; i++) { const u = mix(h.u0, h.u1, i / cols); k.pane(FRAME, f, u - thick / 2, u + thick / 2, h.y0, h.arch ? top + 0.95 * sqrt(max(0, r * r - (u - c) ** 2)) : top, e + 0.05); }
    for (let i = 0; i <= rows; i++) { const y = mix(h.y0, top, i / rows); k.pane(FRAME, f, h.u0, h.u1, max(h.y0, y - thick / 2), y + thick / 2, e + 0.05); }
    for (const u of [h.u0, h.u1 - 0.07]) k.pane(FRAME, f, u, u + 0.07, h.y0, top, e + 0.06);
  };
  const plain = (m) => (f) => (h, e) => k.pane(m, f, h.u0, h.u1, h.y0, h.y1, e);
  const arch = (f, mid, r, y0, y1, fill, deep = 0.35, more = {}) => ({ u0: mid - r, u1: mid + r, y0, y1, arch: true, deep, side: TRIM, fill: fill(f), ...more });
  /** The moulding around the top of an arch. */
  const crown = (f, mid, y, r, wide, d = 0.1, m = TRIM) => k.hoop(m, f, [mid, y], [[r + wide, 0], [r + wide, d], [r + wide * 0.45, d], [r + wide * 0.4, d * 0.5], [r, d * 0.5], [r, 0]], 18, 0, 0.5);

  /** The rough base under every old wall: courses of stone with joints between them, and low arched windows. */
  const foot = (f, a, b, windows = [], d = 0.12, top = 8.19) => {
    const holes = windows.map((u) => arch(f, u, 0.62, 5.1, 6.55, sash(4, 2, 0.06), 0.45, { side: BASE }));
    // It runs on a little at both ends, so corners close.
    k.wall(BASE, f, a - d, b + d, FOOT, top - 0.2, d, holes); for (const [u, w] of [[a - d, 1], [b + d, -1]]) { const p = [f.at(u, FOOT, 0), f.at(u, FOOT, d), f.at(u, top - 0.2, d), f.at(u, top - 0.2, 0)]; s.quad(BASE, ...(w > 0 ? p : p.reverse())); }
    for (let y = 3.0; y < top - 0.9; y += 0.79) {
      let u = a - d; const y1 = min(y + 0.7, top - 0.5), put = (p, q) => q - p > 0.05 && k.block(BASE, f, p, q, y, y1, d, d + 0.09);
      for (const w of [...windows].sort((p, q) => p - q)) if (y1 > 5.0 && y < 7.0) { put(u, w - 1.02); u = w + 1.02; }
      put(u, b + d);
    }
    for (const u of windows) { crown(f, u, 5.93, 0.62, 0.42, d + 0.14, BASE); for (const e of [-1, 1]) k.block(BASE, f, ...(e < 0 ? [u - 1.02, u - 0.62] : [u + 0.62, u + 1.02]), 4.9, 5.93, d, d + 0.12); }
    ledge(f, a - d - 0.22, b + d + 0.22, top - 0.42, top, d + 0.22, BASE);
  };
  /** The wall of a gallery: a plinth, a plain field, small tabs under a ledge, and a low parapet. */
  const wall = (f, a, b, { holes = [], strips = [], windows = [], top = 15.1 } = {}) => {
    foot(f, a, b, windows); k.block(STONE, f, a - 0.1, b + 0.1, 8.1, 9.6, 0, 0.1); ledge(f, a - 0.24, b + 0.24, 9.5, 9.85, 0.24);
    k.wall(STONE, f, a, b, 9.85, 13.95, 0, holes);
    for (const u of strips) { k.block(TRIM, f, u - 0.42, u + 0.42, 8.19, 9.85, 0, 0.26); flat(f, u - 0.33, u + 0.33, 9.85, 13.35, 0.12, 0.35, 0.3); }
    k.block(TRIM, f, a, b, 13.35, 13.45, 0, 0.06); k.row(TRIM, f, a, b, 0.86, 0.3, 13.55, 13.88, 0, 0.09); ledge(f, a - 0.42, b + 0.42, 13.88, 14.3, 0.42);
    curb(STONE, f, a, b, 14.3, top - 0.16, -0.4, 0); curb(TRIM, f, a, b, top - 0.16, top, -0.46, 0.06);
  };

  // ---------- Roofs ----------
  /** A pitched roof of glass and lead over a gallery. `along` is the direction of its ridge. The ends slope in by `hip` meters. */
  const pitched = (u0, u1, v0, v1, low, high, along = "u", { hip = 0, glass = 0.72, m = PANES, edge = LEAD, bars = 1.25, ridge = 0.12 } = {}) => {
    const turn = along === "v", [a0, a1, c0, c1] = turn ? [v0, v1, u0, u1] : [u0, u1, v0, v1], c = (c0 + c1) / 2, put = (mat, ...p) => { const q = p.map(([a, b, z]) => (turn ? [b, a, z] : [a, b, z])); quad(mat, ...(turn ? q.reverse() : q)); };
    for (const w of [-1, 1]) {
      const at = (t, a) => [a, mix(w < 0 ? c0 : c1, c, t), mix(low, high, t)], inset = (t) => hip * t, one = (mat, t0, t1) => { const p = [at(t0, a0 + inset(t0)), at(t0, a1 - inset(t0)), at(t1, a1 - inset(t1)), at(t1, a0 + inset(t1))]; put(mat, ...(w < 0 ? p : p.reverse())); };
      const g0 = (1 - glass) * 0.6, g1 = 1 - (1 - glass) * 0.4; one(edge, 0, g0); one(m, g0, g1); one(edge, g1, 1);
      const n = Math.round((a1 - a0 - 2 * hip) / bars);
      for (let i = 0; i <= n; i++) { const a = mix(a0 + hip, a1 - hip, i / n), p = at(g0, a), q = at(g1, a), v = ([x, y, z]) => (turn ? [y, x, z + 0.03] : [x, y, z + 0.03]); bar(RIB, v(p), v(q), 0.07); }
    }
    for (const [a, w] of [[a0, 1], [a1, -1]]) { const p = [[a, c0, low], [a, c1, low], [a + w * hip, c, high]], q = p.map(([x, y, z]) => (turn ? [y, x, z] : [x, y, z])); tri(hip ? m : STONE, ...((w > 0) === turn ? q : q.reverse())); }
    // Walls under the eaves, down to the flat roofs around it.
    if (low > 14.25) { const p = box(u0, u1, v0, v1); p.forEach((q, i) => { const f = side(q, p[(i + 1) % 4]); k.pane(STONE, f, 0, f.long, 14.1, low, 0); }); }
    const r = turn ? [c - ridge, c + ridge, a0 + hip, a1 - hip] : [a0 + hip, a1 - hip, c - ridge, c + ridge]; block(edge, ...r, high - 0.12, high + 0.08);
  };
  const deck = (u0, u1, v0, v1, z, m = LEAD) => k.lid(m, box(u0, u1, v0, v1), z);
  /** A block with a lead roof. */
  const flatTop = (m, u0, u1, v0, v1, z0, z1) => { block(m, u0, u1, v0, v1, z0, z1); deck(u0 + 0.3, u1 - 0.3, v0 + 0.3, v1 - 0.3, z1 + 0.03); };
  /** Four plain walls and a flat top. */
  const plainBox = (m, u0, u1, v0, v1, z, top = LEAD, z0 = FOOT) => { const p = box(u0, u1, v0, v1); p.forEach((a, i) => { const f = side(a, p[(i + 1) % 4]); k.pane(m, f, 0, f.long, z0, z, 0); }); k.lid(top, p, z); };
  /** Four roof slopes from one rectangle up to a smaller one. */
  const slopes = (m, a, z0, b, z1) => { const p = box(...a), q = box(...b); p.forEach((c, i) => { const n = (i + 1) % 4; quad(m, [...c, z0], [...p[n], z0], [...q[n], z1], [...q[i], z1]); }); };
  /** The sides of a rectangle, seen from outside: front, right, back, left. */
  const around = (u0, u1, v0, v1) => { const p = box(u0, u1, v0, v1); return p.map((a, i) => side(a, p[(i + 1) % 4])); };

  // ---------- The long walls ----------
  const TOP = 21.45, B0 = -13, B1 = 13.4, W = 42.15, FRONT = -5.3, BACK = 111.7, ends = 30.15, mid = 12.6;
  for (const w of [1, -1]) {
    // The front wings, each with a small temple front in the middle.
    const [a, b] = span(w, mid, ends), f = side([a, FRONT], [b, FRONT]), m = f.long / 2, X = 3.15;
    wall(f, 0, m - X); wall(f, m + X, f.long); foot(f, m - X, m + X, [m], 0.4); for (const u of [m - X, m + X - 0.1]) k.block(STONE, f, u, u + 0.1, 8.1, 13.4, 0, 0.35); k.pane(STONE, f, m - X, m + X, 8.19, 9.5, 0.4);
    for (const e of [-1, 1]) { const [p, q] = e < 0 ? [m - X, m - 1.35] : [m + 1.35, m + X]; k.block(TRIM, f, p, q, 8.19, 9.6, 0.3, 0.72); k.block(TRIM, f, p - 0.05, q + 0.05, 9.6, 9.85, 0.3, 0.8); for (const u of e < 0 ? [p + 0.1, q - 0.72] : [p + 0.1, q - 0.72]) flat(f, u, u + 0.62, 9.85, 13.35, 0.62, 0.4, 0.3); }
    k.wall(STONE, f, m - X, m + X, 9.5, 13.35, 0.35, [arch(f, m, 0.95, 9.5, 12.95, plain(STONE), 0.6)]); crown(f, m, 12.0, 0.95, 0.3, 0.45);
    for (const e of [-1, 1]) slim(f, m + e * 0.98, 0.32, 0.17, 9.85, 11.7); k.block(TRIM, f, m - X, m + X, 13.35, 13.9, 0, 0.7); ledge(f, m - X, m + X, 13.9, 14.35, 1.05);
    k.slab(TRIM, f, [[m - X - 0.1, 14.35], [m + X + 0.1, 14.35], [m, 15.75]], 0, 0.6); for (const e of [-1, 1]) for (const [d, t] of [[1.05, 0.2], [0.85, 0.42]]) { const p = [f.at(m + e * (X + 0.35), 14.45 - t * 0.5, d - 0.3), f.at(m, 15.95 - t * 0.5, d - 0.3)]; s.bar(TRIM, ...p, -0.6, 0.2); }
    curb(STONE, f, m - 2.2, m + 2.2, 14.3, 16.15, -0.7, 0.05); curb(TRIM, f, m - 2.3, m + 2.3, 16.15, 16.35, -0.8, 0.12);
    // The sides of the big middle block below the ledge, where it stands in front of the wings.
    const g = w > 0 ? side([mid, -13], [mid, FRONT]) : side([-mid, FRONT], [-mid, -13]), n = w > 0 ? 2.3 : g.long - 2.3;
    wall(g, 0, g.long, { holes: [arch(g, n, 0.42, 9.85, 12.45, plain(STONE), 0.4)] });
    const h = w > 0 ? side([8.7, -13], [mid, -13]) : side([-mid, -13], [-8.7, -13]); wall(h, 0, h.long);
  }
  // The south side, along Atterbury Street. The wing that stands forward was added in 1910.
  const reach = (f, from, to, step, more = {}) => { const n = max(1, Math.round((to - from) / step)), at = Array.from({ length: n + 1 }, (_, i) => mix(from + 0.45, to - 0.45, i / n)); wall(f, from, to, { strips: at, windows: at.slice(1).map((u, i) => (u + at[i]) / 2), ...more }); };
  const s1 = side([-W, 47], [-W, 6]), s2 = side([-45, 59.3], [-45, 47]), s3 = side([-W, BACK], [-W, 59.3]); reach(s1, 0, s1.long, 6.6); reach(s2, 0, s2.long, 4.1, { top: 16.4 }); reach(s3, 0, s3.long, 6.6);
  for (const [a, b] of [[[-45, 47], [-W, 47]], [[-W, 59.3], [-45, 59.3]]]) { const f = side(a, b); wall(f, 0, f.long, { top: 16.4 }); }
  const rear = side([-11.6, BACK], [-W, BACK]); reach(rear, 0, rear.long, 5.1);
  // The north side, up to the wing of 1987 and behind it.
  const n1 = side([W, 6], [W, 8.8]), n2 = side([41.8, 27.6], [41.8, 47]); wall(n1, 0, n1.long); reach(n2, 0, n2.long, 6.4);

  // ---------- The roofs over the galleries ----------
  for (const p of [[-W, -31, FRONT, BACK], [-31, -16, FRONT, 21], [-31, -16, 27.6, BACK], [-16, 14.8, B1 - 1, 97], [-16, -11, 97, BACK], [-16, -mid, FRONT, B1], [mid, W, FRONT, 47.4], [-45, -W, 47, 59.3]]) deck(...p, 14.33);
  { const well = around(-31, -16, 21, 27.6), p = box(-31, -16, 21, 27.6); p.forEach((a, i) => { const f = side(p[(i + 1) % 4], a); k.pane(STONE, f, 0, f.long, 3.3, 14.6, 0); }); deck(-31, -16, 21, 27.6, 3.3); well.forEach((f) => curb(TRIM, f, 0, f.long, 14.3, 14.75, 0, 0.3)); }
  pitched(-30, -mid - 0.3, -4.7, 5.6, 14.5, 16.8); pitched(-41.3, -mid - 0.3, 6.3, 14.9, 14.5, 16.8); block(LEAD, -30.5, -13.2, 15.4, 20.8, 14.3, 16.5);
  pitched(-41.2, -32, 15.3, 38, 14.5, 16.95, "v"); pitched(-41.2, -12.3, 38.2, 46, 14.4, 16.95); pitched(-31.3, -12.3, 28.2, 37.2, 14.6, 16.95);
  pitched(-44.6, -11.2, 47.4, 58.9, 16.1, 20.0, "u", { hip: 1.6 });
  pitched(-41.3, -32, 59.8, 101.5, 14.6, 17.15, "v"); [59.8, 70.1, 80.4, 90.7].forEach((v) => pitched(-31.4, -14.2, v, v + 10.1, 15.5, 17.5));
  for (const f of around(-41.4, -31.6, 101.6, 110.8)) k.pane(STONE, f, 0, f.long, 14.5, 16.9, 0); slopes(PANES, [-41.6, -31.4, 101.4, 111], 16.9, [-37.5, -35.5, 105.2, 107.2], 19.35); deck(-37.5, -35.5, 105.2, 107.2, 19.35);
  for (const [u, v] of [[-41.6, 101.4], [-31.4, 101.4], [-31.4, 111], [-41.6, 111]]) bar(RIB, [u, v, 16.95], [u < -36 ? -37.5 : -35.5, v < 106 ? 105.2 : 107.2, 19.4], 0.12);
  slopes(PANES, [-31.2, -11.6, 102, 110.2], 14.9, [-31.2, -11.6, 104, 108.4], 18.1); deck(-31.2, -11.6, 104, 108.4, 18.1); for (let u = -30; u < -12; u += 1.5) { bar(RIB, [u, 102, 14.95], [u, 104, 18.13], 0.07); bar(RIB, [u, 110.2, 14.95], [u, 108.4, 18.13], 0.07); }
  flatTop(STONE, -11.2, -5.5, 13.4, 45, 14.3, 16.65); flatTop(STONE, -13.8, -7.2, 59.3, 96.5, 14.3, 17.2); for (const [v0, v1, z] of [[60, 66, 19.3], [73, 78, 18.7], [83, 89, 19.5]]) block(LEAD, -13.4, -9.2, v0, v1, 17, z);
  pitched(mid + 0.3, 30, -4.7, 5.6, 14.6, 17.05); pitched(mid + 0.3, 31, 6.3, 15.2, 14.6, 17.05); flatTop(STONE, 5.4, 32.6, 16, 27.2, 14.4, 19.1); curb(TRIM, side([5.4, 16], [32.6, 16]), 0, 27.2, 18.9, 19.3, -0.3, 0.05); curb(TRIM, side([32.6, 27.2], [5.4, 27.2]), 0, 27.2, 18.9, 19.3, -0.3, 0.05); curb(TRIM, side([32.6, 16], [32.6, 27.2]), 0, 11.2, 18.9, 19.3, -0.3, 0.05);
  pitched(33, 41, 9, 46.4, 14.6, 17.0, "v"); pitched(12.2, 32.2, 27.8, 37.2, 14.8, 17.25); pitched(12.2, 32.2, 37.4, 46.6, 14.8, 17.05); flatTop(STONE, 5.4, 11.8, 27.2, 46.8, 14.4, 19.3);

  // ---------- The corner pavilions ----------
  const pavilion = (w) => {
    const c = w * 36.2, H = 6, V = -0.1, faces = around(c - H, c + H, V - H, V + H), outer = w > 0 ? 1 : 3;
    faces.forEach((f, i) => {
      const L = f.long, m = L / 2, shown = i === 0 || i === outer;
      if (shown) {
        const u0 = 0, u1 = L;
        foot(f, u0, m - 4.25); foot(f, m + 4.25, u1); foot(f, m - 4.25, m + 4.25, [m], 0.5);
        k.block(STONE, f, u0 - 0.1, u1 + 0.1, 8.1, 9.8, 0, 0.1); ledge(f, u0 - 0.26, m - 4.25, 9.7, 10.0, 0.26); ledge(f, m + 4.25, u1 + 0.26, 9.7, 10.0, 0.26);
        // A deep round-headed niche with a small balustrade at its foot.
        k.wall(STONE, f, u0, u1, 9.7, 16.6, 0, [arch(f, m, 1.3, 9.7, 15.75, plain(STONE), 1.0, { side: STONE })]); crown(f, m, 14.45, 1.3, 0.42, 0.16); k.block(TRIM, f, m - 0.2, m + 0.2, 15.65, 16.5, 0, 0.35);
        k.block(STONE, f, m - 2.05, m + 2.05, 8.19, 8.6, 0, 0.5); for (const [p, q] of [[m - 1.25, m - 0.18], [m + 0.18, m + 1.25]]) rail(f, p, q, 8.6, 9.75, 0.12, 0.42); for (const u of [m - 1.62, m, m + 1.62]) k.block(TRIM, f, u - (u === m ? 0.18 : 0.4), u + (u === m ? 0.18 : 0.4), 8.6, 9.8, 0, 0.46);
        k.block(TRIM, f, m - 2.05, m + 2.05, 13.4, 13.65, -0.95, 0.1); k.block(STONE, f, m - 2.05, m - 1.1, 13.65, 14.2, -0.9, 0.06); k.block(STONE, f, m + 1.1, m + 2.05, 13.65, 14.2, -0.9, 0.06); k.block(TRIM, f, m - 2.1, m - 1.0, 14.2, 14.45, -0.9, 0.24); k.block(TRIM, f, m + 1.0, m + 2.1, 14.2, 14.45, -0.9, 0.24);
        for (const e of [-1, 1]) {
          slim(f, m + e * 1.55, 0.18, 0.25, 9.85, 13.4);
          const [p, q] = e < 0 ? [m - 4.25, m - 2.05] : [m + 2.05, m + 4.25]; k.block(STONE, f, p, q, 8.19, 9.7, 0, 0.72); k.block(TRIM, f, p - 0.08, q + 0.08, 9.7, 10.0, 0, 0.84);
          for (const u of [p + 0.12, q - 0.92]) flat(f, u, u + 0.8, 10.0, 16.55, 0.42, 0.95, 0.42);
          // The ledge of the wings runs on around the corner, with a winged beast on a block above it.
          const [g, h] = e < 0 ? [u0, m - 4.35] : [m + 4.35, u1]; k.row(TRIM, f, g, h, 0.7, 0.28, 13.55, 13.88, 0, 0.09); ledge(f, g - 0.42, h + 0.42, 13.88, 14.3, 0.42);
        }
      } else k.pane(STONE, f, 0, L, FOOT, 16.6, 0);
      k.block(TRIM, f, 0, L, 16.6, 16.72, 0, 0.12); k.pane(STONE, f, 0, L, 16.6, 17.2, 0.05); cornice(f, 0, L, 18.05, 0.85);
      if (shown) {
        // A low gable over the middle.
        const g = 4.55, top = 19.4; k.block(STONE, f, m - g + 0.2, m + g - 0.2, 16.6, 17.2, 0, 0.5); cornice(f, m - g + 0.4, m + g - 0.4, 18.05, 1.3); k.slab(STONE, f, [[m - g, 18.05], [m + g, 18.05], [m, top - 0.2]], 0, 0.55);
        for (const e of [-1, 1]) { const at = (t, d, down) => f.at(m + e * mix(g + 0.95, 0, t), mix(18.05, top, t) - down, d), put = (...q) => s.quad(TRIM, ...(e < 0 ? q : q.reverse())); put(at(0, 1.35, 0.0), at(1, 1.35, 0.3), at(1, 1.35, 0), at(0.01, 1.35, -0.1)); put(at(0, 1.35, -0.1), at(1, 1.35, 0), at(1, 0, 0), at(0, 0, -0.1)); put(at(0, 0.5, 0), at(1, 0.5, 0.3), at(1, 1.35, 0.3), at(0, 1.35, 0)); for (let j = 1; j < 9; j++) { const [x, y, z] = at(j / 9, 0.85, 0.36); const [p, , q] = at(j / 9, 0.55, 0); s.bar(TRIM, [x, y, z], [p, y, q], -0.22, 0.2); } }
      }
      // The attic: a plain band, balusters, and a square pier at each corner.
      curb(STONE, f, 0.1, L - 0.1, 18.05, 19.15, -0.4, -0.12); for (const [p, q] of [[2.3, 4.6], [4.95, 7.05], [7.4, 9.7]]) rail(f, p, q, 19.15, 20.3, -0.46, -0.14); for (const u of [4.77, 7.23]) curb(TRIM, f, u - 0.17, u + 0.17, 19.15, 20.3, -0.48, -0.12);
      for (const u of [1.1, L - 1.1]) { k.block(TRIM, f, u - 0.75, u - 0.55, 18.15, 19.7, 0, 0.16); k.block(TRIM, f, u + 0.55, u + 0.75, 18.15, 19.7, 0, 0.16); k.block(TRIM, f, u - 0.92, u + 0.92, 19.7, 19.85, 0, 0.3); k.slab(TRIM, f, Array.from({ length: 11 }, (_, j) => { const a = PI * (0.16 + 0.068 * j); return [u + 1.0 * cos(a), 19.55 + 0.7 * sin(a) - 0.02]; }), 0, 0.28); k.hoop(FIGURE, f, [u, 18.95], [[0.42, 0], [0.4, 0.14], [0.2, 0.2], [0.01, 0.2]], 10); }
    });
    for (const u of [c - H, c + H]) for (const v of [V - H, V + H]) { const e = u < c ? 1 : -1, d = v < V ? 1 : -1; block(STONE, ...[u, u + e * 2.2].sort((p, q) => p - q), ...[v, v + d * 2.2].sort((p, q) => p - q), 18.05, 20.95); }
    // Winged beasts at the corners that show from the street.
    for (const [u, v] of [[c - H, V - H], [c + H, V - H], [c + w * H, V + H]]) { const e = u < c ? -1 : 1, d = v < V ? -1 : 1; block(TRIM, u - 0.32, u + 0.32, v - 0.32, v + 0.32, 14.3, 15.1); block(TRIM, u - 0.42, u + 0.42, v - 0.42, v + 0.42, 15.1, 15.22); beast(u + e * 0.05, v + d * 0.05, 15.22, 1.35, Math.atan2(d, e)); }
    deck(c - H + 0.3, c + H - 0.3, V - H + 0.3, V + H - 0.3, 18.9); slopes(PANES, [c - 4.6, c + 4.6, V - 4.6, V + 4.6], 18.95, [c - 0.8, c + 0.8, V - 0.8, V + 0.8], 21.1); deck(c - 0.8, c + 0.8, V - 0.8, V + 0.8, 21.1);
    for (const e of [-1, 1]) for (const d of [-1, 1]) { bar(RIB, [c + e * 4.6, V + d * 4.6, 18.98], [c + e * 0.8, V + d * 0.8, 21.13], 0.12); for (const t of [-0.6, -0.2, 0.2, 0.6]) { bar(RIB, [c + t * 4.6, V + d * 4.6, 18.98], [c + t * 0.8, V + d * 0.8, 21.13], 0.06); bar(RIB, [c + d * 4.6, V + t * 4.6, 18.98], [c + d * 0.8, V + t * 0.8, 21.13], 0.06); } }
  };

  // ---------- Statues, in simple rounded shapes ----------
  /** A rounded lump: a stretched ball between two points, `r` thick. */
  const lump = (m, a, b, r, q = r, n = 10) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), t = d.map((c) => c / l), up = abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], x = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], h = hypot(...x), e = x.map((c) => c / h), g = [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]];
    const ring = (o, k1) => Array.from({ length: n }, (_, i) => { const w = (i / n) * 2 * PI, c = cos(w) * k1, z = sin(w) * k1; return [0, 1, 2].map((j) => a[j] + t[j] * o + e[j] * r * c + g[j] * q * z); });
    const rings = [[-0.9 * r, 0.02], [-0.65 * r, 0.65], [-0.2 * r, 0.97], [l * 0.5, 1.02], [l + 0.2 * r, 0.97], [l + 0.65 * r, 0.65], [l + 0.9 * r, 0.02]].map(([o, w]) => ring(o, w).map(([u, v, z]) => [u, z, -v])); s.skin(m, rings.map((p) => [...p].reverse()), { cap: false });
  };
  /** A seated winged beast that looks along `turn`. */
  function beast(u, v, z, h, turn) { const c = cos(turn), d = sin(turn), at = (f, o, y) => [u + c * f * h - d * o * h, v + d * f * h + c * o * h, z + y * h], b = (p, q, r, t) => lump(FIGURE, at(...p), at(...q), r * h, (t ?? r) * h, 8); b([-0.1, 0, 0.2], [0.1, 0, 0.55], 0.2); b([0.14, 0, 0.6], [0.18, 0, 0.78], 0.13); b([0.26, 0, 0.84], [0.34, 0, 0.82], 0.09); for (const o of [-0.13, 0.13]) { b([0.24, o, 0.08], [0.18, o, 0.5], 0.06); b([-0.05, o * 1.6, 0.1], [0.12, o * 1.6, 0.08], 0.09); b([-0.12, o * 1.4, 0.55], [-0.3, o * 2.4, 0.85], 0.05, 0.16); } }

  // ---------- The big middle block ----------
  const walls = around(-mid, mid, B0, B1), faceOf = (i) => walls[i];
  walls.forEach((f, i) => {
    const L = f.long, low = i === 2 ? 14 : 15.1, from = i === 0 ? [[0, mid - 8.25], [mid + 8.25, L]] : [[0, L]], ends_ = [];
    // On each side, one tall round window faces the river end, and flat columns divide the rest.
    const win = i === 1 ? [2.3] : i === 3 ? [L - 2.3] : [], holes = win.map((u) => arch(f, u, 0.72, 15.55, 18.7, sash(3, 4), 0.35));
    for (const [a, b] of from) { k.wall(STONE, f, a, b, low, 19.2, 0, holes); k.block(TRIM, f, a, b, 15.1, 15.35, 0, 0.16); ends_.push([a, b]); }
    for (const u of win) { crown(f, u, 17.98, 0.72, 0.28, 0.12); for (const e of [-1, 1]) { slim(f, u + e * 1.05, 0.2, 0.15, 15.75, 17.9); k.block(TRIM, f, u + e * 1.05 - 0.28, u + e * 1.05 + 0.28, 17.9, 18.1, 0, 0.42); } }
    const strips = i === 1 || i === 3 ? [0.55, 4.05, 7.6, 11.6, 15.6, 19.6, 23.6, L - 0.55].map((u) => (i === 1 ? u : L - u)) : i === 0 ? [0.55, 3.2, L - 3.2, L - 0.55] : [0.55, 4, 8, L - 8, L - 4, L - 0.55]; for (const u of strips) flat(f, u - 0.42, u + 0.42, 15.35, 19.2, 0.12, 0.3, 0.3);
    for (const [a, b] of ends_) { k.block(TRIM, f, a, b, 19.2, 19.5, 0, 0.1); k.block(TRIM, f, a, b, 19.5, 20.1, 0, 0.16); k.pane(STONE, f, a, b, 20.1, 20.5, 0.05); }
    cornice(f, 0, L, TOP, 0.85);
    // Low square piers and balusters stand on it.
    const n = i % 2 ? 7 : 6, step = (L - 1.4) / n; curb(STONE, f, 0.1, L - 0.1, TOP, 21.95, -0.55, -0.12);
    for (let j = 0; j < n; j++) { const a = 0.7 + j * step; rail(f, a + 0.75, a + step - 0.75, 21.95, 22.75, -0.5, -0.18); }
    for (let j = 0; j <= n; j++) { const u = 0.7 + j * step, r = j % 2 ? 0.75 : 0.82; curb(TRIM, f, max(0.02, u - r), min(L - 0.02, u + r), 21.95, 22.95, -0.65, -0.08); }
  });
  deck(-mid, mid, B0, B1, 21.5); [1, -1].forEach(pavilion);

  // ---------- The glass dome ----------
  const R = 7.05, RISE = 8.0, Z = 21.9, ribs = 40, ring = (r, z, n = 80) => round(r, z, n); // The scan gives 26.7 m at 5 m from the middle, and 29.5 m at 1.5 m.
  s.skin(TRIM, [ring(7.35, 21.4), ring(7.35, 21.85), ring(7.05, 21.95)], { cap: false });
  const curve = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 1.36; return [R * cos(a), Z + RISE * sin(a)]; });
  s.skin(PANES, curve.map(([r, z]) => ring(r, z)), { cap: false });
  for (let i = 0; i < ribs; i++) { const a = (i / ribs) * 2 * PI, wide = i % 5 ? 0.09 : 0.2, last = i % 2 ? 10 : 12; for (let j = 0; j < last; j++) { const [p, z0] = curve[j], [q, z1] = curve[j + 1]; bar(RIB, [cos(a) * (p + 0.03), sin(a) * (p + 0.03), z0], [cos(a) * (q + 0.03), sin(a) * (q + 0.03), z1], wide, 0.1); } }
  for (const j of [2, 4, 6, 8]) { const [r, z] = curve[j]; s.skin(RIB, [ring(r + 0.02, z - 0.04), ring(r + 0.06, z), ring(r + 0.0, z + 0.05)], { cap: false }); }
  k.turned(LEAD, 0, 0, [[1.9, 29.45], [2.0, 29.65], [2.0, 29.8], [1.45, 29.85], [1.35, 30.5], [1.6, 30.55], [1.55, 30.7], [0.6, 31.05], [0.15, 31.2]], 24);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, b = ((i + 1) / 16) * 2 * PI, p = [2.15 * cos(a), 2.15 * sin(a)], q = [2.15 * cos(b), 2.15 * sin(b)]; if (i % 2 === 0) bar(DARK, [...p, 29.75], [...p, 30.8], 0.05); for (const z of [30.3, 30.8]) bar(DARK, [...p, z], [...q, z], 0.045); }
  k.turned(FRAME, -0.6, -12.6, [[0.09, 21.4], [0.08, 29], [0.045, 35.4]], 8); k.turned(FRAME, -0.6, -12.6, [[0.1, 35.4], [0.1, 35.55], [0.02, 35.62]], 8);

  // ---------- The long sculpture galleries of 1937 behind the dome ----------
  for (const w of [1, -1]) {
    const [a, b] = w > 0 ? [[6.1, 13.4], [6.1, 45]] : [[-6.1, 45], [-6.1, 13.4]], f = side(a, b); k.pane(STONE, f, 0, f.long, 14.3, 22.4, 0); ledge(f, 0, f.long, 22.0, 22.4, 0.3); k.block(TRIM, f, 0, f.long, 20.6, 20.8, 0, 0.08);
    const [c, d] = w > 0 ? [[8.1, 59], [8.1, 97]] : [[-8.1, 97], [-8.1, 59]], g = side(c, d); k.pane(STONE, g, 0, g.long, 14.3, 21.5, 0); ledge(g, 0, g.long, 21.1, 21.5, 0.25);
  }
  deck(-6.1, 6.1, 13.4, 45, 22.4); pitched(-5.6, 5.6, 14.2, 41.8, 22.45, 25.1, "v", { hip: 3.6, glass: 0.85 }); deck(-8.1, 8.1, 58, 97, 21.55); pitched(-7.6, 7.6, 62.6, 97, 21.6, 25.2, "v", { hip: 3, glass: 0.2, m: ROOF, bars: 3 });
  flatTop(BRICK, 8, 14.6, 57.2, 97.2, 14.3, 21.2); { const f = side([14.6, 57.2], [14.6, 97.2]); curb(TRIM, f, 0, f.long, 21.0, 21.4, -0.3, 0.08); for (let u = 5; u < 40; u += 6) k.block(LEAD, f, u - 0.06, u + 0.06, 18.4, 21, 0, 0.12); }
  // The square room in the middle, of brick, with a round-headed window on each side and a lantern on top.
  const mid1 = around(-8.6, 8.6, 44.4, 61.2); mid1.forEach((f, i) => {
    const m = f.long / 2; k.wall(i % 2 ? BRICK : STONE, f, 0, f.long, 14.3, 22.0, 0, i % 2 ? [arch(f, m, 2.9, 17.6, 20.5, sash(8, 1, 0.12), 0.3)] : []); if (i % 2) { crown(f, m, 17.6, 2.9, 0.4, 0.06, STONE); k.block(STONE, f, m - 0.35, m + 0.35, 20.5, 21.7, 0, 0.12); }
    ledge(f, 0, f.long, 21.7, 22.3, 0.35); curb(STONE, f, 0, f.long, 22.3, 22.75, -0.4, 0);
  });
  deck(-8.3, 8.3, 44.7, 60.9, 22.5); slopes(SLATE, [-7.6, 7.6, 45.4, 60.2], 22.7, [-3.4, 3.4, 49.6, 56], 25.75); for (const f of around(-3.4, 3.4, 49.6, 56)) { k.pane(BRICK, f, 0, f.long, 25.5, 27.45, 0); k.block(DARK, f, 0.3, f.long - 0.3, 26.1, 27.1, 0, 0.05); } slopes(COPPER, [-3.9, 3.9, 49.1, 56.5], 27.45, [-0.3, 0.3, 52.5, 53.1], 28.75); k.lid(COPPER, box(-3.9, 3.9, 49.1, 56.5), 27.45, true); deck(-0.3, 0.3, 52.5, 53.1, 28.75, COPPER);
  for (const f of around(-8.4, 8.4, 44.6, 61)) { const n = 9; for (let i = 0; i <= n; i++) { const u = (i * f.long) / n; curb(FRAME, f, max(0, u - 0.03), min(f.long, u + 0.03), 22.7, 23.7, -0.06, 0); } for (const y of [23.2, 23.7]) curb(FRAME, f, 0, f.long, y - 0.05, y, -0.06, 0); }
  // The room at the back, and its tall lantern.
  const b0 = [-11.4, 10.6, 96.4, 115.7]; around(...b0).forEach((f, i) => { if (i === 2) { foot(f, 0, f.long, [3, 8, 14, 19]); k.pane(STONE, f, 0, f.long, 8.19, 9.5, 0.1); ledge(f, -0.1, f.long + 0.1, 9.5, 9.85, 0.24); k.wall(STONE, f, 0, f.long, 9.85, 23, 0, [arch(f, f.long / 2, 1.6, 9.85, 15.2, plain(STONE), 0.6)]); crown(f, f.long / 2, 13.6, 1.6, 0.4, 0.14); for (const u of [0.7, 5.2, f.long - 5.2, f.long - 0.7]) flat(f, u - 0.55, u + 0.55, 9.85, 20.6, 0.25, 0.9, 0.5); ledge(f, 0, f.long, 13.88, 14.3, 0.3); } else k.pane(STONE, f, 0, f.long, 3, 23, 0); k.block(TRIM, f, 0, f.long, 20.6, 21, 0, 0.12); cornice(f, 0, f.long, 23, 0.5); curb(STONE, f, 0, f.long, 23, 23.6, -0.45, 0); });
  deck(-11, 10.2, 96.8, 115.3, 23.4); slopes(SLATE, [-10.8, 10, 98.4, 115.2], 23.6, [-5, 4.4, 102.1, 109.6], 26.5); for (const f of around(-5, 4.4, 102.1, 109.6)) { k.pane(BRICK, f, 0, f.long, 26, 29.3, 0); for (let i = 0; i < 4; i++) k.pane(GLASS, f, 0.5 + (i * (f.long - 1)) / 4 + 0.12, 0.5 + ((i + 1) * (f.long - 1)) / 4 - 0.12, 27.2, 28.9, 0.04); } slopes(COPPER, [-5.3, 4.7, 101.8, 109.9], 29.3, [-0.7, 0.1, 105.4, 106.2], 31); k.lid(COPPER, box(-5.3, 4.7, 101.8, 109.9), 29.3, true); k.turned(COPPER, -0.3, 105.8, [[0.55, 30.9], [0.5, 31.4], [0.1, 31.8]], 10);

  // ---------- The portico ----------
  const E = 8.3, F0 = -25.35, C = -24.8, FLOOR = 7.7, CAP = 9.72, NECK = 19.3, posts = [2.75, 6.42, 7.77];
  const front = side([-E, F0], [E, F0]), body = around(-8.7, 8.7, -21.4, B0);
  for (const w of [1, -1]) {
    for (const u of posts) column(w * u, C, 0.53, CAP, NECK, 1.05);
    const stand = (u0, u1, v0, v1) => { const [a, b] = span(w, u0, u1); block(STONE, a, b, v0, v1, 6.9, CAP - 0.25); block(TRIM, a - 0.12, b + 0.12, v0 - 0.12, v1 + 0.1, 6.9, 7.95); block(TRIM, a - 0.1, b + 0.1, v0 - 0.1, v1 + 0.1, CAP - 0.25, CAP); };
    stand(1.85, 3.65, -25.75, -21.6); stand(5.55, 8.68, -25.75, -21.6);
    // Square columns against the wall behind them.
    const wallAt = side([-8.7, -21.4], [8.7, -21.4]); for (const u of [2.75, 6.42, 7.77]) flat(wallAt, 8.7 + w * u - 0.52, 8.7 + w * u + 0.52, CAP, NECK, 0.62, 1.05, 0.5);
    const f = w > 0 ? side([8.7, -22.9], [8.7, B0]) : side([-8.7, B0], [-8.7, -22.9]), L = f.long, at = (v) => (w > 0 ? v + 22.9 : B0 - v), m = at(-18.6);
    block(STONE, ...span(w, 8.2, 8.69), -22.9, -21.3, 7.6, NECK + 0.1);
    // The side: a round window above a blind arch, between flat columns.
    foot(f, 0, L, [], 0.1, 7.6); k.wall(STONE, f, 0, L, 7.6, 14.2, 0.45, [arch(f, m, 1.0, 8.2, 12.9, sash(4, 6), 0.7)]); crown(f, m, 11.9, 1.0, 0.36, 0.6); k.pane(STONE, w > 0 ? side([8.7, -22.9], [9.15, -22.9]) : side([-9.15, -22.9], [-8.7, -22.9]), 0, 0.45, 7.6, 14.2, 0);
    for (const u of [at(-22.2), at(-20.6), at(-16.6), at(-15)]) { k.block(STONE, f, u - 0.5, u + 0.5, 7.6, 14.2, 0.4, 0.78); k.block(TRIM, f, u - 0.58, u + 0.58, 7.6, 9.3, 0.4, 0.92); }
    k.block(TRIM, f, 0, L, 13.4, 13.55, 0.4, 0.84); k.block(TRIM, f, 0, L, 13.8, 14.36, 0, 0.46); ledge({ long: L, at: (p, y, d) => f.at(p, y, d + 0.45) }, 0, L, 13.9, 14.35, 0.65); k.block(STONE, f, 0, L, 14.35, 15.3, 0, 0.5);
    k.wall(STONE, f, 0, L, 14.35, NECK, 0, [arch(f, m, 0.82, 15.4, 18.7, sash(3, 5), 0.35)]); crown(f, m, 17.88, 0.82, 0.3, 0.14); for (const e of [-1, 1]) { slim(f, m + e * 1.15, 0.26, 0.16, 15.5, 17.85); k.block(TRIM, f, m + e * 1.15 - 0.3, m + e * 1.15 + 0.3, 17.85, 18.05, 0, 0.5); }
    for (const v of [-22.2, -20.6, -16.6, -15, -13.6]) flat(f, at(v) - 0.42, at(v) + 0.42, 14.9, NECK, 0.14, 0.35, 0.4);
    for (const v of [-22.2, -20.6, -16.6, -15]) { const [x, , z] = f.at(at(v), 0, 0.55); beast(x, -z, 15.3, 1.5, w > 0 ? 0 : PI); }
  }
  // The floor, and the wall behind the columns with three doors and three round windows.
  block(TRIM, -8.7, 8.7, -26.2, -21.4, 6.8, FLOOR); block(TRIM, -8.7, 8.7, -26.6, -26.2, 6.8, 7.35);
  const door = side([-8.7, -21.4], [8.7, -21.4]), bays = [-4.6, 0, 4.6].map((u) => u + 8.7), over = (h, e) => { k.pane(DARK, door, h.u0, h.u1, h.y0, 11, e); k.pane(TRIM, door, h.u0, h.u1, 11, 11.35, e + 0.12); k.pane(GLASS, door, h.u0, h.u1, 11.35, h.y1, e); const c = (h.u0 + h.u1) / 2; for (const g of [-0.42, 0, 0.42]) k.pane(FRAME, door, c + g - 0.03, c + g + 0.03, 11.35, h.y1 - 0.12 - abs(g) * 0.3, e + 0.05); };
  k.wall(STONE, door, 0, door.long, FLOOR, 19.35, 0, bays.flatMap((u) => [arch(door, u, 1.12, FLOOR, 13.05, () => over, 0.9), arch(door, u, 0.78, 15.55, 18.85, sash(4, 5), 0.4)]));
  for (const u of bays) {
    crown(door, u, 11.93, 1.12, 0.42, 0.22); k.block(TRIM, door, u - 0.18, u + 0.18, 12.95, 13.7, 0, 0.42);
    for (const e of [-1, 1]) { slim(door, u + e * 1.42, 0.3, 0.24, FLOOR, 11.4); k.block(TRIM, door, u + e * 1.42 - 0.38, u + e * 1.42 + 0.38, 11.4, 11.93, 0, 0.56); lump(FIGURE, [u + 8.7 * 0 - 8.7 + e * 0.95, -21.55, 13.55], [u - 8.7 + e * 1.65, -21.55, 12.6], 0.17, 0.1); lump(FIGURE, [u - 8.7 + e * 0.6, -21.55, 13.72], [u - 8.7 + e * 0.72, -21.55, 13.74], 0.17); }
    ledge(door, u - 1.9, u + 1.9, 14.1, 14.45, 0.42); rail(door, u - 0.8, u + 0.8, 14.55, 15.45, 0.08, 0.34); for (const e of [-1, 1]) { k.block(TRIM, door, u + e * 1.2 - 0.38, u + e * 1.2 + 0.38, 14.45, 15.5, 0, 0.4); slim(door, u + e * 1.12, 0.22, 0.16, 15.5, 17.85); k.block(TRIM, door, u + e * 1.12 - 0.3, u + e * 1.12 + 0.3, 17.85, 18.07, 0, 0.42); } crown(door, u, 18.07, 0.78, 0.3, 0.14);
  }
  // Beams on the columns, a plain band, and the ledge.
  const beam = [side([-E, F0], [E, F0]), side([E, F0], [E, B0]), side([-E, B0], [-E, F0])];
  k.lid(STONE, box(-E, E, F0, -21.4), NECK + 0.05, true);
  for (const f of beam) { const L = f.long; k.pane(TRIM, f, 0, L, NECK, 19.6, 0); k.block(TRIM, f, 0, L, 19.6, 19.95, 0, 0.05); k.block(TRIM, f, 0, L, 19.95, 20.15, 0, 0.14); k.pane(STONE, f, 0, L, 20.15, 20.5, 0); }
  cornice(front, 0, 2 * E, TOP, 0.85); for (const f of beam.slice(1)) cornice(f, 0, f.long, TOP, 0.85);
  // The gable.
  const APEX = 24.34, HALF = E + 0.85, rake = (t) => mix(TOP - 0.1, APEX, t);
  k.slab(STONE, front, [[E - HALF + 0.6, TOP], [E + HALF - 0.6, TOP], [E, APEX - 0.35]], -0.5, -0.1);
  for (const e of [-1, 1]) {
    const at = (t, v, down) => [e * HALF * (1 - t), v, rake(t) - down], put = (m, ...q) => quad(m, ...(e < 0 ? q : q.reverse())), v1 = F0 - 0.85, v0 = F0 + 0.1;
    put(TRIM, at(0, v1, 0.26), at(1, v1, 0.26), at(1, v1, 0), at(0, v1, 0)); put(TRIM, at(0, v1 + 0.08, 0.42), at(1, v1 + 0.08, 0.42), at(1, v1 + 0.08, 0.2), at(0, v1 + 0.08, 0)); put(TRIM, at(0, v0, 0.42), at(1, v0, 0.42), at(1, v1 + 0.08, 0.42), at(0, v1 + 0.08, 0.42)); put(TRIM, at(0, v1, 0), at(1, v1, 0), at(1, F0 + 0.5, 0), at(0, F0 + 0.5, 0)); put(TRIM, at(0.05, F0 + 0.02, 0.95), at(1, F0 + 0.02, 0.95), at(1, F0 + 0.02, 0.4), at(0.05, F0 + 0.02, 0.4));
    for (let i = 1; i < 14; i++) { const t = 0.04 + i / 14.6, p = at(t, v1 + 0.2, 0.53); bar(TRIM, p, [p[0], F0, p[2]], 0.24, 0.22); } for (let i = 3; i < 32; i++) { const p = at(i / 32, F0 - 0.16, 0.78); bar(TRIM, p, [p[0], F0 + 0.05, p[2]], 0.15, 0.17); }
    // The roof behind it, of glass in the middle.
    const roof = (m, u0, z0, u1, z1) => put(m, [e * u0, F0 + 0.5, z0], [e * u1, F0 + 0.5, z1], [e * u1, B0, z1], [e * u0, B0, z0]); roof(LEAD, E + 0.2, 21.4, 7.2, 21.0); roof(PANES, 7.2, 21.0, 0.5, 23.65); roof(LEAD, 0.5, 23.65, 0, 23.85);
    for (let v = F0 + 1.6; v < B0; v += 0.9) bar(RIB, [e * 7.2, v, 21.03], [e * 0.5, v, 23.68], 0.07);
    { const f = w1(e), q = (t) => (e > 0 ? t : f.long - t); curb(STONE, f, 0, f.long, TOP, 21.85, -0.5, -0.1); for (const [a, b] of [[1.5, 3.3], [4.9, 6.9], [8.1, 9.9]]) rail(f, ...[q(a), q(b)].sort((x, y) => x - y), 21.85, 22.85, -0.45, -0.15); for (const [a, b] of [[0, 1.5], [3.3, 4.9], [6.9, 8.1], [9.9, 11]]) curb(TRIM, f, ...[q(a), q(b)].sort((x, y) => x - y), 21.85, 22.95, -0.55, -0.05); }
  }
  function w1(e) { return e > 0 ? side([E, -24], [E, B0]) : side([-E, B0], [-E, -24]); }
  // The lion on the left, the unicorn on the right, and Britannia between them with her shield and trident.
  for (const e of [-1, 1]) { const [a, b] = span(e, 5.95, 8.2); block(STONE, a, b, F0 + 0.1, F0 + 1.7, 21.4, 23.15); block(TRIM, a - 0.08, b + 0.08, F0 + 0.02, F0 + 1.78, 23.15, 23.4); }
  const V = F0 + 0.9, on = (a, b, r, q) => lump(FIGURE, a, b, r, q);
  { const x = -7.1, z = 23.4; on([x + 0.75, V, z + 0.42], [x + 0.1, V, z + 0.62], 0.38, 0.4); on([x - 0.2, V, z + 0.6], [x - 0.3, V, z + 1.0], 0.36, 0.4); on([x - 0.38, V, z + 1.2], [x - 0.46, V, z + 1.24], 0.3, 0.32); on([x - 0.68, V, z + 1.14], [x - 0.74, V, z + 1.12], 0.13); for (const o of [-0.24, 0.24]) { on([x - 0.42, V + o, z + 0.1], [x - 0.35, V + o, z + 0.75], 0.11); on([x + 0.85, V + o * 1.2, z + 0.2], [x + 0.5, V + o * 1.2, z + 0.16], 0.17); } on([x - 0.85, V, z + 0.12], [x - 0.82, V, z + 0.58], 0.2, 0.3); }
  { const x = 7.1, z = 23.4; on([x - 0.7, V, z + 0.45], [x + 0.05, V, z + 0.82], 0.3, 0.34); on([x + 0.2, V, z + 1.05], [x + 0.12, V, z + 1.45], 0.2, 0.22); on([x + 0.2, V, z + 1.6], [x + 0.42, V, z + 1.46], 0.12); bar(FIGURE, [x + 0.16, V, z + 1.68], [x + 0.2, V, z + 2.05], 0.05); on([x - 0.95, V, z + 0.15], [x - 0.88, V, z + 0.55], 0.1); for (const o of [-0.2, 0.2]) { on([x + 0.55, V + o, z + 0.1], [x + 0.15, V + o, z + 0.75], 0.09); on([x - 0.75, V + o, z + 0.12], [x - 0.45, V + o, z + 0.3], 0.13); } on([x + 0.85, V, z + 0.15], [x + 0.8, V, z + 0.75], 0.24, 0.32); }
  block(STONE, -0.88, 0.88, F0 + 0.0, F0 + 1.75, 23.4, 25.55); block(TRIM, -0.98, 0.98, F0 - 0.08, F0 + 1.83, 24.45, 24.6); block(TRIM, -0.75, 0.75, F0 + 0.12, F0 + 1.6, 25.55, 26.0);
  { const y = F0 + 0.8, z = 26.0; on([-0.25, y - 0.5, z + 0.12], [-0.25, y - 0.42, z + 0.85], 0.24); on([0.22, y - 0.48, z + 0.12], [0.22, y - 0.42, z + 0.85], 0.24); on([-0.05, y - 0.35, z + 0.9], [0, y + 0.2, z + 0.85], 0.46, 0.34); on([0, y + 0.18, z + 0.8], [0, y + 0.14, z + 1.65], 0.4, 0.32); on([0.02, y + 0.1, z + 2.12], [0.02, y + 0.08, z + 2.25], 0.19, 0.2); on([0.02, y + 0.2, z + 2.38], [0.02, y + 0.02, z + 2.5], 0.07, 0.2); block(FIGURE, -0.55, 0.55, y - 0.05, y + 0.7, z, z + 0.7);
    on([-0.4, y + 0.1, z + 1.6], [-0.66, y - 0.25, z + 1.42], 0.12); on([-0.66, y - 0.25, z + 1.42], [-0.72, y - 0.5, z + 1.75], 0.1); on([0.42, y + 0.1, z + 1.6], [0.62, y - 0.1, z + 1.1], 0.13); const f = { at: (a, h, d) => [0.75 + d, h, -(y - 0.1 + a)] }; k.hoop(FIGURE, f, [0, z + 0.72], [[0.6, 0], [0.58, 0.1], [0.3, 0.17], [0.01, 0.19]], 18); k.hoop(FIGURE, { at: (a, h, d) => f.at(-a, h, -d) }, [0, z + 0.72], [[0.6, -0.02], [0.01, 0]], 18);
    const t = [-0.74, y - 0.55]; bar(COPPER, [...t, z], [...t, z + 2.75], 0.06); bar(COPPER, [t[0] - 0.2, t[1], z + 2.75], [t[0] + 0.2, t[1], z + 2.75], 0.05); for (const o of [-0.2, 0, 0.2]) bar(COPPER, [t[0] + o, t[1], z + 2.73], [t[0] + o * 1.1, t[1], z + 3.25 + (o ? 0 : 0.08)], 0.05); }

  // ---------- The terrace and the steps ----------
  const T = 7.0, half = [[mid, -14.3], ...Array.from({ length: 9 }, (_, i) => { const a = -1.15 + (i / 8) * 2.3 - 0; return [mid + 0.35 + 3.15 * cos(a) - 0.0, -18.15 + 3.15 * -sin(a)]; }), [mid, -21.6], [mid, -24.4], ...Array.from({ length: 6 }, (_, i) => { const a = ((i + 1) / 7) * (PI / 2); return [mid - 4.1 + 4.1 * cos(a), -24.4 - 4.1 * sin(a)]; }), [8.5, -28.5], [7.3, -28.5]];
  for (const w of [1, -1]) {
    const line = (w > 0 ? [...half].reverse() : half.map(([u, v]) => [-u, v])).map(([u, v]) => [u, v]), floor = w > 0 ? [...line, [8.7, -14.3], [6.4, -21], [6.4, -28.5]] : [...line, [-6.4, -28.5], [-6.4, -21], [-8.7, -14.3]];
    k.lid(TRIM, floor, T);
    line.slice(1).forEach((q, i) => {
      const f = side(line[i], q), L = f.long; if (L < 0.05) return; k.pane(BASE, f, 0, L, FOOT, 6.55, 0); for (let y = 3; y < 6; y += 0.79) k.pane(BASE, f, 0.02, L - 0.02, y, y + 0.68, 0.07); k.mould(TRIM, f, -0.05, L + 0.05, [[0, 6.5], [0.22, 6.72], [0.26, 6.78], [0.26, 7.02], [0, 7.06]]);
      if (L > 0.8) rail(f, 0.05, L - 0.05, T, 8.05, -0.38, -0.05); else { curb(TRIM, f, 0, L, 7.9, 8.05, -0.4, 0); curb(TRIM, f, 0, L, T, 7.13, -0.4, 0); const [x, , z] = f.at(L / 2, 0, -0.2); k.turned(TRIM, x, -z, [[0.09, 7.13], [0.12, 7.4], [0.055, 7.75], [0.09, 7.9]], 6); }
    });
    for (const [u, v] of [[mid + 0.2, -15.0], [mid + 0.2, -21.45], [mid - 0.2, -24.3], [10.9, -27.4], [7.55, -28.35]]) pier(w * u, v, 0.42, T, 8.6);
    for (const v of [-16.9, -19.4]) pier(w * (mid + 3.15), v, 0.34, T, 8.45);
    // The walls beside the steps go down in two slopes, with a flat stretch between them.
    const a = w > 0 ? 6.35 : -7.25, b = w > 0 ? 7.25 : -6.35, sideOf = [side([b, -36.6], [b, -28.5]), side([a, -28.5], [a, -36.6])], top = [[-28.5, 7.0], [-31.2, 5.75], [-33.6, 5.75], [-36.6, 4.35]];
    sideOf.forEach((f, i) => { const at = (v) => (i ? -28.5 - v : v + 36.6), shape = top.map(([v, z]) => [at(v), z]), p = i ? [...shape].reverse() : shape; k.slab(i === (w > 0 ? 0 : 1) ? BASE : TRIM, f, [[0, FOOT], [f.long, FOOT], ...p], -0.02, 0); });
    top.slice(1).forEach(([v, z], i) => { const [v0, z0] = top[i], c = (a + b) / 2, r = (d, h) => [c + d, v0, z0 + h]; quad(TRIM, [a, v, z], [b, v, z], [b, v0, z0], [a, v0, z0]); bar(TRIM, r(0, 0.98), [c, v, z + 0.98], 0.46, 0.16); const n = Math.round(abs(v - v0) / 0.32); for (let j = 1; j < n; j++) { const t = j / n, y = mix(z0, z, t), q = mix(v0, v, t); k.turned(TRIM, c, q, [[0.09, y], [0.12, y + 0.35], [0.055, y + 0.72], [0.09, y + 0.92]], 6); } });
    pier(w * 6.8, -31.3, 0.45, 5.6, 7.45); pier(w * 6.8, -33.8, 0.45, 5.6, 7.4);
    k.square(BASE, w * 6.6, -37, [[1.05, FOOT], [1.05, 4.75], [0.95, 4.85]]); k.square(TRIM, w * 6.6, -37, [[0.95, 4.85], [0.85, 6.05], [0.98, 6.12], [0.98, 6.32], [0.6, 6.5]]);
  }
  for (let i = 0; i < 17; i++) block(TRIM, -6.4, 6.4, -36.7 + i * 0.5, -21, i ? 3.98 + i * 0.178 : FOOT, 4.16 + i * 0.178); // Seventeen steps.

  // ---------- The newer wings, as plain shapes ----------
  // The galleries of 1979: a wide steel box with a flat white roof.
  plainBox(STEEL, 14.7, 42.4, 47.2, 112, 18.3, ROOF); around(14.7, 42.4, 47.2, 112).forEach((f) => curb(STEEL, f, 0, f.long, 18.1, 18.5, -0.3, 0.06)); plainBox(MODERN, 10.6, 14.7, 97.2, 112, 15, LEAD);
  // The wing of 1987: walls and roofs at their measured heights, without its pattern or its windows.
  plainBox(MODERN, W, 73.5, 8.2, 28.4, 14.4, LEAD); plainBox(MODERN, 73.5, 96.5, -4.6, 28.4, 14.6, LEAD); plainBox(RED, 70.8, 97.6, -17.2, -4.6, 17.6, LEAD);
  pitched(43.4, 49.4, 9.4, 27, 14.5, 16.3, "v"); for (const [a, b, z] of [[9.2, 13.8, 16.1], [14.6, 19.6, 16.9], [21.4, 26.8, 16.15]]) pitched(50.4, 73, a, b, 14.6, z); pitched(75.2, 84.4, -4.2, 24, 14.8, 17.5, "v");
  flatTop(MODERN, 86.6, 95.6, 18.8, 27.6, 14.5, 16.4); flatTop(MODERN, 87.6, 95.6, 8.6, 15.4, 14.5, 16.4); block(LEAD, 86.8, 89.4, -2.6, 2.6, 14.5, 17.5); flatTop(RED, 87.4, 97, -16.8, -12.4, 17.4, 19.2); flatTop(RED, 71.4, 75, -16.8, -9, 17.4, 18.8);

  k.lower(ZERO); k.turn(TURN);
  return k.save();
}

if (process.argv[2] === "--save") writeFileSync(process.argv[3], gallery());
else if (process.argv[2]) {
  const dir = mkdtempSync(join(tmpdir(), "gallery-")), file = join(dir, "gallery.glb");
  writeFileSync(file, gallery());
  await addLandmark(process.argv[2], file, {
    building: "w24553580", id: "tate-britain", name: "Tate Britain", by: "jasoncartwright", at: AT,
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, National LIDAR Programme",
    notes: "Drawn in site/scripts/art/tate-britain.mjs. Position, walls and roofs measured from the Environment Agency's 1 m laser scan of 12 December 2020. The outline on the map is about 4 m too far southeast, toward the river. Portico, windows, pavilions and statues measured from open photos matched to the scan. The north half of the front is drawn like the south half, and the long side and the back are estimated. The wings of 1979 and 1987 are plain shapes. The flag and the bronze groups on the terrace are left out.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
