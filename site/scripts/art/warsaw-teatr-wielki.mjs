// Teatr Wielki, the Grand Theatre in Warsaw, with its quadriga, the statues of Bogusławski and Moniuszko, and the south side of Theatre Square.
// Outlines and columns come from OpenStreetMap (warsaw-teatr-wielki.json). Heights are measured on GUGiK's open surface model, and the rest is drawn by eye from openly licensed photos.
// Run with: node site/scripts/art/warsaw-teatr-wielki.mjs, after warsaw-teatr-ground.mjs. It follows the map's ground, so run it again after the ground changes.
import { writeFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { lightShape, packNear, sheetOf } from "../../../packages/opencities/src/builder/detail.mjs";
import { surfaceOf } from "../../../packages/opencities/src/builder/glb.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { CENTER, KX, KY, folder, hills, model, read, turning } from "./map-kit.mjs";
import { grow, sides } from "./masonry.mjs";
import { cut, egg, join, lighten, mesh, noise, rod } from "./sculpt.mjs";

const { PI, cos, sin, hypot, max, min, floor, round, abs, sqrt, atan2 } = Math, D = read(new URL("warsaw-teatr-wielki.json", import.meta.url));
let seed = 5;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, between = (a, b) => a + (b - a) * chance(), pick = (list) => list[floor(chance() * list.length)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), up = (r) => (turning(r) < 0 ? [...r].reverse() : r);

// ---------------------------------------------------------------- the theatre's own frame
// `u` runs along the front toward the northeast and `v` into the building. Heights count from the pavement at the entrance, 109.8 m above the sea.
const O = [-68.84, 441.75], E = [0.82256, 0.56867], F = [E[1], -E[0]], ZERO = 109.8;
const P = ([u, v]) => [O[0] + u * E[0] + v * F[0], O[1] + u * E[1] + v * F[1]], plan = (ring) => up(ring.map(P)), W = ([u, v, h]) => { const [x, y] = P([u, v]); return [x, h, -y]; };
const box = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
/** A wall between two spots, seen from the side away from `within`. `u(p)` says how far right of its middle a spot is. */
function face(a, b, within) {
  let [p, q] = [P(a), P(b)]; const c = P(within);
  const out = () => { const l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; };
  if (out()[0] * (c[0] - p[0]) + out()[1] * (c[1] - p[1]) > 0) [p, q] = [q, p];
  const o = out(), t = [-o[1], o[0]], mid = mix(p, q, 0.5);
  return { long: hypot(q[0] - p[0], q[1] - p[1]), at: (u, y, d = 0) => [mid[0] + t[0] * u + o[0] * d, y, -(mid[1] + t[1] * u + o[1] * d)], u: (s) => { const [x, y] = P(s); return (x - mid[0]) * t[0] + (y - mid[1]) * t[1]; } };
}

// ---------------------------------------------------------------- materials
const WHITE = "paint #f3ead4", SAND = "stone #d9ccb1", BLOCK = "stone #d3c5a9", PALE = "stone #e6dcc6", COPPER = "copper #8ca084", SEAM = "copper #7c9076", FLAT = "stone #85837c", GLASS = "glass #3b4954", FRAME = "paint #573630", LEAFY = "stone #57503f", BRONZE = "metal #42544a", IRON = "metal #2a2c2e", GRANITE = "stone #8f5c50", DARK = "stone #3b3a37";
const SLABS = "block #b9b1a2", SETT = "block #6b6864", LINE = "stone #a9a59a", LEAF = ["leaves #4d6e33", "leaves #577a3a", "leaves #456430"];

// ---------------------------------------------------------------- figures
const paint = (p) => ({ ...p, color: Array.from({ length: p.position.length / 3 }, () => [1, 1, 1]) }), simple = (p, error) => lighten(paint(p), error);
const chain = (x, y, z, list, k) => { let d = 9; for (let i = 0; i + 1 < list.length; i++) d = join(d, rod(x, y, z, list[i].slice(0, 3), list[i + 1].slice(0, 3), list[i][3], list[i + 1][3]), k); return d; };
/** A rearing horse, 3 m tall, facing +x, with its hind hooves near the middle. */
const horse = () => mesh((x, y, z) => {
  let d = join(egg(x + 0.1, y - 1.05, z, 0.42, 0.46, 0.36), rod(x, y, z, [-0.05, 1.1, 0], [0.62, 1.78, 0], 0.36, 0.38), 0.15);
  d = join(d, egg(x - 0.68, y - 1.82, z, 0.36, 0.42, 0.33), 0.12);
  // The neck, arched, with a cropped mane.
  let neck = chain(x, y, z * 1.4, [[0.68, 1.98, 0, 0.32], [0.86, 2.42, 0, 0.22], [1.04, 2.72, 0, 0.15]], 0.1);
  neck = join(neck, chain(x, y, z, [[0.4, 2.2, 0, 0.07], [0.62, 2.62, 0, 0.09], [0.86, 2.9, 0, 0.07], [1.02, 2.94, 0, 0.04]], 0.05) + 0.02 * sin(y * 24 - x * 14), 0.05);
  d = join(d, neck, 0.1);
  let head = chain(x, y, z, [[1.04, 2.78, 0, 0.145], [1.26, 2.58, 0, 0.115], [1.42, 2.36, 0, 0.08]], 0.05); head = join(head, egg(x - 1.43, y - 2.33, z, 0.08, 0.09, 0.075), 0.03);
  for (const s of [-1, 1]) head = min(head, rod(x, y, z, [1.0, 2.88, s * 0.07], [1.0, 3.06, s * 0.09], 0.045, 0.012));
  d = join(d, head, 0.05);
  const leg = (list, k) => { d = join(d, chain(x, y, z, list, 0.04), k); };
  for (const s of [-1, 1]) {
    leg([[-0.1, 1.0, s * 0.18, 0.28], [0.22, 0.66, s * 0.22, 0.15], [-0.12, 0.42, s * 0.22, 0.085], [-0.02, 0.1, s * 0.22, 0.06], [0.08, 0.04, s * 0.22, 0.09]], 0.08);
    leg([[0.78, 1.62, s * 0.2, 0.17], [1.24, 1.62 + s * 0.12, s * 0.22, 0.095], [1.3, 1.58 + s * 0.12, s * 0.22, 0.09], [1.2, 1.18 + s * 0.14, s * 0.22, 0.055], [1.1, 1.08 + s * 0.14, s * 0.22, 0.075]], 0.07);
  }
  d = join(d, chain(x, y, z, [[-0.42, 1.22, 0, 0.08], [-0.68, 1.1, 0, 0.1], [-0.82, 0.7, 0, 0.12], [-0.92, 0.25, 0, 0.04]], 0.05) + 0.014 * sin((x + z) * 40), 0.05);
  return d;
}, [-1.15, -0.06, -0.6, 1.6, 3.15, 0.6], 0.036, 0.012);
/** Someone about 1.8 m tall, facing +x. */
function person(o) {
  const { elbowL, handL, elbowR, handR, coat, bare, knees = 0.05 } = o;
  return mesh((x, y, z) => {
    let d = join(egg(x, y - 1.28, z, 0.15, 0.29, 0.22), egg(x, y - 0.95, z, 0.15, 0.17, 0.18), 0.1);
    d = join(d, rod(x, y, z, [0, 1.46, -0.17], [0, 1.46, 0.17], 0.085), 0.06); d = join(d, rod(x, y, z, [0, 1.5, 0], [0.03, 1.68, 0], 0.062), 0.03);
    for (const s of [-1, 1]) { const k = s * knees; d = join(d, chain(x, y, z, [[0, 0.92, s * 0.1, 0.12], [0.05 + k, 0.5, s * 0.12, 0.085], [k * 0.6, 0.08, s * 0.13, 0.06], [0.13 + k * 0.6, 0.04, s * 0.15, 0.05]], 0.03), 0.04); }
    for (const [s, e, h] of [[-1, elbowL, handL], [1, elbowR, handR]]) { d = join(d, chain(x, y, z, [[0, 1.45, s * 0.2, 0.085], [...e, 0.065], [...h, 0.045]], 0.03), 0.04); d = join(d, egg(x - h[0], y - h[1], z - h[2], 0.06, 0.055, 0.045), 0.02); }
    if (coat) { const w = 0.2 + 0.1 * max(0, 1.2 - y); let c = join(egg(x + 0.02, y - 1.22, z, 0.2, 0.36, 0.27), rod(x, y, z, [-0.02, 1.15, 0], [-0.05, coat, 0], w, w + 0.06), 0.1); c = cut(c, max(abs(z) - 0.07 - 0.05 * (1.5 - y), 0.02 - x), 0.03); c += 0.014 * sin(atan2(z, x) * 11 + y * 2); d = join(d, max(c, coat - y), 0.02); }
    else if (!bare) d = join(d, rod(x, y, z, [0, 1.1, 0], [0, 0.62, 0], 0.17, 0.25) + 0.02 * sin(atan2(z, x) * 10), 0.05);
    d += 0.008 * noise(x * 14, y * 9, z * 14);
    d = join(d, egg(x - 0.03, y - 1.79, z, 0.105, 0.135, 0.088), 0.02); d = join(d, egg(x - 0.13, y - 1.77, z, 0.028, 0.03, 0.018), 0.012);
    if (o.lyre) { d = min(d, rod(x, y, z, [0.1, 1.72, -0.5], [0.06, 2.16, -0.62], 0.03)); d = min(d, rod(x, y, z, [0.1, 1.72, -0.34], [0.06, 2.16, -0.24], 0.03)); d = min(d, rod(x, y, z, [0.06, 2.1, -0.64], [0.06, 2.1, -0.22], 0.025)); d = join(d, egg(x - 0.1, y - 1.7, z + 0.42, 0.05, 0.07, 0.12), 0.02); }
    if (o.wreath) d = join(d, egg(x, y - 1.86, z, 0.13, 0.07, 0.115), 0.02);
    if (o.stand) d = min(d, max(egg(x + 0.02, y - 0.62, z - 0.42, 0.13, 0.5, 0.2) + 0.012 * sin(y * 20), 0.02 - y));
    return d;
  }, [-0.5, -0.03, -0.82, 0.62, 2.3, 0.72], 0.034, 0.011);
}
const shapes = {
  horse: horse(),
  apollo: person({ elbowL: [0.06, 1.62, -0.46], handL: [0.1, 1.72, -0.42], elbowR: [0.1, 1.18, 0.4], handR: [0.4, 1.12, 0.3], bare: true, wreath: true, lyre: true }),
  // The actor holds his hat and script; the composer has a hand at his lapel and his scores beside him.
  actor: person({ elbowL: [0, 1.14, -0.32], handL: [0.1, 0.86, -0.36], elbowR: [0.06, 1.16, 0.32], handR: [0.24, 1.3, 0.1], coat: 0.42 }),
  composer: person({ elbowL: [0.04, 1.16, -0.32], handL: [0.24, 1.34, -0.12], elbowR: [0, 1.14, 0.32], handR: [0.05, 0.86, 0.38], coat: 0.4, stand: true }),
};
/** The model's triangles, with its figures in place. */
function soupOf({ m, bodies }) {
  const out = m.soup(), x0 = (m.at[1] - CENTER[1]) * KX, y0 = (m.at[0] - CENTER[0]) * KY;
  for (const { name, part, spot: [x, n], y, facing, size, flip } of bodies) {
    const [what, hex] = name.split(" "), kind = surfaceOf({ name: what }), color = parseInt(hex.slice(1), 16), c = cos(facing), d = sin(facing), g = flip ? -1 : 1, turn = ([a, b, e]) => [a * c + e * g * d, b, e * g * c - a * d];
    for (let i = 0; i < part.index.length; i += 3) {
      const three = part.index.slice(i, i + 3); if (flip) three.reverse();
      for (const j of three) { const w = turn(part.position.slice(j * 3, j * 3 + 3)); out.position.push(x + w[0] * size - x0, y + w[1] * size, -n + w[2] * size + y0); out.normal.push(...turn(part.normal.slice(j * 3, j * 3 + 3))); out.uv.push(0, 0); out.color.push(color); }
      out.kind.push(kind); out.under.push(kind); out.picture.push(0); out.flat.push(0);
    }
  }
  return out;
}

// ---------------------------------------------------------------- carved reliefs, as heights over a wall
const blob = (x, y, cx, cy, a, b, h) => { const q = ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2; return q < 1 ? h * sqrt(1 - q) : 0; };
const limb = (x, y, [ax, ay], [bx, by], r, h) => { const dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), q = hypot(x - ax - dx * t, y - ay - dy * t) / r; return q < 1 ? h * sqrt(1 - q * q) : 0; };
/** A standing figure 1 tall, and one lying on an elbow. `k` changes the pose. */
const stands = (x, y, k) => { const s = k % 2 ? 1 : -1, a = 0.1 + 0.05 * sin(k * 7), r = 0.6 + 0.25 * sin(k * 3); return max(blob(x, y, 0, 0.9, 0.065, 0.085, 0.14), limb(x, y, [0, 0.76], [0.02 * s, 0.48], 0.1, 0.17), limb(x, y, [0.02 * s, 0.5], [a * s, 0.02], 0.085, 0.13), limb(x, y, [0, 0.5], [-0.07 * s, 0.02], 0.075, 0.11), limb(x, y, [0.06 * s, 0.76], [0.21 * s, r], 0.045, 0.12), limb(x, y, [0.21 * s, r], [0.3 * s, r + 0.17 * sin(k * 5)], 0.035, 0.1), limb(x, y, [-0.07 * s, 0.75], [-0.17 * s, 0.52], 0.045, 0.1)); };
const lies = (x, y, s) => max(blob(x, y, -0.36 * s, 0.62, 0.08, 0.1, 0.13), limb(x, y, [-0.32 * s, 0.46], [-0.02 * s, 0.17], 0.12, 0.16), limb(x, y, [0, 0.17], [0.4 * s, 0.26], 0.1, 0.13), limb(x, y, [0.4 * s, 0.26], [0.68 * s, 0.05], 0.075, 0.11), limb(x, y, [-0.36 * s, 0.44], [-0.48 * s, 0.05], 0.05, 0.1));
const scroll = (x, y, wide, high) => { const t = x / wide, i = floor(t), a = (t - i - 0.5) * wide, s = i % 2 ? 1 : -1, r = hypot(a, y - high / 2), g = atan2((y - high / 2) * s, a); return max(0, 0.06 * cos(r * 28 - g) * (r < high * 0.5 ? 1 : 0)) + max(0, 0.05 - abs(y - high / 2 - s * high * 0.3 * cos((a / wide) * PI * 2)) * 0.6) + blob(a, y, 0, high / 2, 0.08, 0.08, 0.08); };
const swags = (x, y, wide, high) => { const a = (((x % wide) + wide) % wide) - wide / 2, sag = high * (0.2 + 0.6 * (abs(a) / (wide / 2) - 0.5) ** 2 * 4); return max(blob(a, y, 0, high * 0.6, high * 0.19, high * 0.28, 0.1), abs(a) > high * 0.2 ? max(0, 0.1 - abs(y - sag) * 0.75) : 0); };
const parade = (x, y, wide, high) => { const i = floor(x / wide); return high * stands((x / wide - i - 0.5) * (wide / high), y / high, i + 2) * 1.1; };

// ---------------------------------------------------------------- the building
const FRONT_SCENE = [[-6.6, 0.24, "l", 1.45, 1], [-4.75, 0.24, "l", 1.7, -1], [-3.5, 0.24, "s", 2.25, 3], [-2.35, 0.24, "s", 2.6, 4], [-1.3, 0.24, "s", 2.75, 5], [-0.2, 0.24, "s", 3, 7], [0.85, 0.24, "s", 3, 2], [1.95, 0.24, "s", 2.8, 8], [3.15, 0.24, "s", 2.4, 6], [4.85, 0.24, "l", 1.75, 1], [6.8, 0.24, "l", 1.4, -1], [-8.6, 0.24, "s", 0.85, 1], [8.7, 0.24, "s", 0.8, 2]];
function theatre(far, parts) {
  const m = model(P([0, 70])), { s, k } = m, bodies = [], phone = !!parts.phone, B = ZERO - hills.low - m.foot, low = (p) => m.low(...p) - B;
  const block = (name, ring, y0, y1, o) => m.block(name, plan(ring), y0, y1, o);
  /** Flat pieces given by their corners, turned to face the sky. */
  const sky = (name, ...q) => { for (let i = 1; i + 1 < q.length; i++) { const [a, b, c] = [q[0], q[i], q[i + 1]].map(W), n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); s.tri(name, ...(n > 0 ? [a, b, c] : [a, c, b])); } };
  /** A roof between two lines of spots, with its seams. */
  const slope = (name, a, b, seams = 0) => { for (let i = 0; i + 1 < a.length; i++) { sky(name, a[i], a[i + 1], b[i + 1], b[i]); if (far || !seams) continue; const n = round(hypot(...mix(a[i + 1], a[i], 0).map((v, j) => v - a[i][j])) / (phone ? seams * 2 : seams)); for (let j = 1; j < n; j++) { const p = W(mix(a[i], a[i + 1], j / n)), q = W(mix(b[i], b[i + 1], j / n)); s.bar(SEAM, [p[0], p[1] + 0.03, p[2]], [q[0], q[1] + 0.03, q[2]], 0.07, -0.08); } } };
  /** A flat roof with a rim around it, and deeper wells. */
  const deck = (ring, top, drop = 0.6, name = FLAT, wells = []) => {
    if (far) { k.lid(name, plan(ring), top); for (const [w] of wells) k.lid(DARK, plan(w), top + 0.03); return; }
    const r = plan(ring), q = grow(r, -0.45); r.forEach((p, i) => { const j = (i + 1) % r.length, at = ([x, y], h) => [x, h, -y]; s.quad(SAND, at(p, top), at(r[j], top), at(q[j], top), at(q[i], top)); s.quad(WHITE, at(q[j], top - drop), at(q[i], top - drop), at(q[i], top), at(q[j], top)); });
    const holes = wells.map(([w]) => plan(w).reverse()), all = [...q, ...holes.flat()];
    for (const t of ShapeUtils.triangulateShape(q.map((p) => new Vector2(...p)), holes.map((h) => h.map((p) => new Vector2(...p))))) { let c = t.map((i) => all[i]); if (turning(c) < 0) c = c.reverse(); s.tri(name, ...c.map(([x, y]) => [x, top - drop, -y])); }
    for (const [w, deep] of wells) { const e = plan(w); e.forEach((p, i) => { const g = e[(i + 1) % e.length]; s.quad(WHITE, [g[0], deep, -g[1]], [p[0], deep, -p[1]], [p[0], top - drop, -p[1]], [g[0], top - drop, -g[1]]); }); k.lid(name, e, deep); }
  };
  const ledge = (name, ring, steps) => k.ledge(name, plan(ring), far ? [steps[0], ...steps.filter(([d], i) => i && d === max(...steps.map((q) => q[0]))).slice(0, 2), steps.at(-1)] : steps);
  const cornice = (name, ring, y0, y1, out) => ledge(name, ring, [[0, y0], [out * 0.18, y0 + 0.02], [out * 0.3, y0 + (y1 - y0) * 0.45], [out * 0.92, y0 + (y1 - y0) * 0.55], [out, y1 - 0.08], [out, y1], [0, y1 + 0.05]]);
  const dentils = (f, u0, u1, y0, y1, d0, d1, pitch = 0.62) => { if (!far) k.row(SAND, f, u0, u1, phone ? pitch * 2.5 : pitch, pitch * 0.48, y0, y1, d0, d1); };
  const frame = (name, f, u0, u1, y0, y1, d, w = 0.14) => { if (far) return; for (const [a, b, c, e] of [[u0 - w, u1 + w, y1, y1 + w], [u0 - w, u1 + w, y0 - w, y0], [u0 - w, u0, y0, y1], [u1, u1 + w, y0, y1]]) k.pane(name, f, a, b, c, e, d); };
  /** A window: its hole in the wall, glass and wooden bars. */
  const window = (u, w, y0, y1, o = {}) => ({ u0: u - w / 2, u1: u + w / 2, y0, y1, deep: 0.24, ...o });
  const wall = (name, f, u0, u1, y0, y1, d, holes = []) => {
    if (far) { k.pane(name, f, u0, u1, y0, y1, d); for (const h of holes) if (h.far !== false) k.pane(h.dull ?? GLASS, f, h.u0, h.u1, h.y0, h.y1, d + 0.05); return; }
    k.wall(name, f, u0, u1, y0, y1, d, holes.map((h) => ({ ...h, fill: h.fill ?? ((q, e) => {
      const f2 = h.from ?? f, c = (q.u0 + q.u1) / 2, t = q.y0 + (q.y1 - q.y0) * 0.62;
      k.pane(GLASS, f2, q.u0, q.u1, q.y0, q.y1, e);
      if (!phone) { for (const a of [q.u0, q.u1 - 0.09]) k.pane(FRAME, f2, a, a + 0.09, q.y0, q.y1, e + 0.05); for (const y of [q.y0, q.y1 - 0.09]) k.pane(FRAME, f2, q.u0, q.u1, y, y + 0.09, e + 0.05); }
      k.pane(FRAME, f2, c - 0.05, c + 0.05, q.y0, q.y1, e + 0.055); k.pane(FRAME, f2, q.u0, q.u1, t - 0.045, t + 0.045, e + 0.055);
    }) })));
  };
  /** A carved panel: `f2(x, y)` is how far it stands out. */
  const relief = (name, f, u0, u1, y0, y1, d, carve, cell, loose = false) => {
    if (far) return loose ? null : k.pane(name, f, u0, u1, y0, y1, d);
    const c = phone ? cell * 2.6 : cell, nu = max(1, round((u1 - u0) / c)), nv = max(2, round((y1 - y0) / c)), at = (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, y = y0 + ((y1 - y0) * j) / nv; return f.at(u, y, d + (i && j && i < nu && j < nv ? carve(u - u0, y - y0) : 0)); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (!loose || carve(((i + 0.5) * (u1 - u0)) / nu, ((j + 0.5) * (y1 - y0)) / nv)) s.quad(name, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  };
  const N = far ? 5 : phone ? 7 : 14;
  /** A column with leafy, scrolled or plain top. */
  const column = ([u, v], r, y0, y1, kind, name = SAND, leafy = LEAFY) => {
    const [x, y] = P([u, v]), h = y1 - y0, turn = (atan2(E[1], E[0]) * 180) / PI;
    if (far) { k.turned(name, x, y, [[r, y0], [r * 0.86, y1]], N); if (kind === "leaf") k.square(leafy, x, y, [[r * 0.9, y1 - r * 2.1], [r * 1.35, y1]], turn); return; }
    const cap = kind === "leaf" ? r * 2.3 : kind === "ionic" ? r * 0.9 : r * 0.75;
    k.square(name, x, y, [[r * 1.32, y0], [r * 1.32, y0 + r * 0.3]], turn);
    k.turned(name, x, y, [[r * 1.28, y0 + r * 0.3], [r * 1.3, y0 + r * 0.45], [r * 1.1, y0 + r * 0.6], [r, y0 + r * 0.75], [r, y0 + h * 0.35], [r * 0.86, y1 - cap - 0.05], [r * 0.94, y1 - cap]], N);
    if (kind === "leaf") {
      k.turned(leafy, x, y, [[r * 0.84, y1 - cap], [r * 0.92, y1 - cap * 0.4], [r * 1.2, y1 - r * 0.3]], N);
      for (const [n, a0, q0, q1] of phone ? [[6, 0, 0.02, 0.75]] : [[8, 0, 0, 0.45], [8, 0.5, 0.05, 0.8]]) for (let i = 0; i < n; i++) {
        const a = ((i + a0) / n) * 2 * PI, w = 0.3, ring = (rr, yy, ww) => [-1, 1].map((g) => [x + rr * cos(a + g * ww), y1 - cap + cap * yy, -(y + rr * sin(a + g * ww))]), A = ring(r * 0.92, q0, w), M = ring(r * 1.16, q0 + (q1 - q0) * 0.75, w * 0.9), T = ring(r * 1.42, q1, w * 0.5), T2 = ring(r * 1.36, q1 - 0.1, w * 0.4);
        s.quad(leafy, A[0], A[1], M[1], M[0]); s.quad(leafy, M[0], M[1], T[1], T[0]); s.quad(leafy, T[0], T[1], T2[1], T2[0]); s.quad(leafy, M[1], M[0], T2[0], T2[1]);
      }
      k.square(leafy, x, y, [[r * 1.3, y1 - r * 0.3], [r * 1.42, y1 - r * 0.2], [r * 1.42, y1]], turn);
    } else if (kind === "ionic") {
      k.turned(name, x, y, [[r * 0.94, y1 - cap], [r * 1.1, y1 - cap * 0.5]], N); k.square(name, x, y, [[r * 1.18, y1 - cap * 0.3], [r * 1.22, y1]], turn);
      for (const g of [-1, 1]) for (const e of [-1, 1]) { const c = P([u + g * r * 1.05, v + e * r * 0.75]); k.square(name, ...c, [[r * 0.3, y1 - cap * 1.05], [r * 0.36, y1 - cap * 0.6], [r * 0.3, y1 - cap * 0.25]], turn); }
    } else { k.turned(name, x, y, [[r * 0.94, y1 - cap], [r * 1.2, y1 - cap * 0.45]], N); k.square(name, x, y, [[r * 1.28, y1 - cap * 0.45], [r * 1.28, y1]], turn); }
  };
  const pilaster = (name, f, u, w, y0, y1, d0, d1) => { k.block(name, f, u - w / 2, u + w / 2, y0, y1, d0, d1); if (!far) { k.block(name, f, u - w * 0.66, u + w * 0.66, y1 - 0.32, y1, d0, d1 + 0.07); k.block(name, f, u - w * 0.6, u + w * 0.6, y0, y0 + 0.25, d0, d1 + 0.06); } };
  const triglyphs = (f, u0, u1, y0, y1, d, pitch) => { if (far) return; const n = max(1, round((u1 - u0) / pitch)); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; if (phone) { if (i % 2) k.pane(PALE, f, u - 0.25, u + 0.25, y0, y1, d + 0.03); continue; } for (const g of [-0.2, 0, 0.2]) k.block(PALE, f, u + g - 0.065, u + g + 0.065, y0, y1, d, d + 0.06); } };

  // ------------------------------ the entrance and the ground floor of the front
  const MID = [0, 60], front = face([-21.2, 0], [21.2, 0], MID), fu = (u) => front.u([u, 0]);
  const span = (a, b) => [min(fu(a), fu(b)), max(fu(a), fu(b))];
  {
    const [c0, c1] = span(-13.35, 13.35), door = (u) => window(fu(u), 2.3, 0, 5.4, { arch: true, deep: 0.55, dull: DARK });
    const hollow = (u, y) => { if (far) return; k.hoop(SAND, front, [fu(u), y], [[0.5, 0.03], [0.4, 0.05]], phone ? 8 : 18); k.hoop(PALE, front, [fu(u), y], [[0.4, 0.05], [0.25, 0.03], [0.01, 0.025]], phone ? 8 : 18); };
    wall(BLOCK, front, c0, c1, 0, 7.7, 0, [...[-5.25, -0.1, 5.05].map(door), ...[-10.4, 10.4].map((u) => window(fu(u), 1.25, 0.95, 2.95))]);
    for (const u of [-5.25, -0.1, 5.05]) if (!far) k.hoop(SAND, front, [fu(u), 4.25], [[1.42, 0], [1.42, 0.09], [1.18, 0.09]], phone ? 8 : 20, 0, 0.5);
    for (const u of [-2.7, 2.5, -10.4, 10.4]) hollow(u, 4.75);
    for (const u of [-10.4, 10.4]) { frame(SAND, front, fu(u) - 0.65, fu(u) + 0.65, 0.95, 2.95, 0.05, 0.2); relief(SAND, front, fu(u) - 2.1, fu(u) + 2.1, 6.0, 6.75, 0.04, (x, y) => 1.8 * scroll(x, y, 1.05, 0.75), 0.09); }
    if (!far) for (const u of [-2.7, 2.5]) k.block(BRONZE, front, fu(u) - 0.38, fu(u) + 0.38, 1.7, 2.9, 0, 0.05);
    for (const g of [-1, 1]) {
      const [a, b] = span(g * 13.35, g * 20.5), [e0, e1] = span(g * 20.5, g * 21.2), back = -1;
      const [i0, i1] = span(g * 14.2, g * 19.65), third = (i1 - i0) / 3;
      // In three parts, since a wall whose corners are buried in its neighbors is drawn dark.
      for (let i = 0; i < 3; i++) for (const [y0, y1] of [[0, 3.35], [3.35, 5.75]]) wall(BLOCK, front, i0 + third * i, i0 + third * (i + 1), y0, y1, back, [window(i0 + third * (i + 0.5), 1.15, 0.7, 2.75), window(i0 + third * (i + 0.5), 1.15, 3.95, 5.3)].filter((h) => h.y0 >= y0 && h.y1 <= y1));
      wall(BLOCK, front, e0, e1, 0, 7.7, 0);
      for (const u of [13.77, 20.08]) { block(BLOCK, box(g * u - 0.43, g * u + 0.43, -0.2, 1), 0, 5.75); block(SAND, box(g * u - 0.5, g * u + 0.5, -0.27, 1), 5.45, 5.75, { base: true }); }
      k.block(SAND, front, a, b, 5.75, 7.1, back, 0.12); triglyphs(front, a + 0.4, b - 0.4, 6.35, 6.95, 0.12, 1.06);
      for (const [cu, cv, r] of D.low) if (cu * g > 13 && cu * g < 21 && cv < 1) column([cu, cv], r * 1.45, 0, 5.75, "plain", SAND);
    }
    // The sides, each with an arched doorway for carriages.
    for (const g of [-1, 1]) { const f = face([g * 21.2, 0], [g * 21.2, 18], MID), c = f.u([g * 21.2, 9.7]); wall(BLOCK, f, -9, 9, 0, 7.7, 0, [window(c, 4, 0, 5.7, { arch: true, deep: 0.8, dull: DARK })]); if (!far) { k.hoop(SAND, f, [c, 3.7], [[2.5, 0], [2.5, 0.12], [2.05, 0.12]], phone ? 10 : 24, 0, 0.5); k.pane(SAND, f, -9, 9, 3.4, 3.6, 0.04); for (const e of [-1, 1]) for (const [x, y, a, b] of [[2.35, 5.75, 0.5, 0.35], [2.75, 5.3, 0.3, 0.45], [1.7, 6.2, 0.45, 0.25]]) relief(SAND, f, c + e * x - a, c + e * x + a, y - b, y + b, 0.02, (p, q) => blob(p, q, a, b, a, b, 0.16), 0.12, true); } }
    cornice(SAND, box(-21.2, 21.2, 0, 18), 7.05, 7.7, 0.55); k.lid(FLAT, plan(box(-21.2, 21.2, 0, 18)), 7.72);
    dentils(front, -20.8, 20.8, 7.12, 7.28, 0.1, 0.3, 0.34);
    // The porch where carriages stop, with a balcony on top.
    const porch = box(-7.6, 7.3, -5.9, 0.1), pf = face([-7.6, -5.9], [7.3, -5.9], [0, 0]);
    for (const [u, v] of [[-7.08, -5.35], [6.8, -5.35]]) { block(BLOCK, box(u - 0.52, u + 0.52, v - 0.55, v + 0.52), 0, 6.3); block(BLOCK, box(u - 0.6, u + 0.6, v - 0.62, v + 0.6), 0, 0.35); }
    for (const [cu, cv, r] of D.low) if (cv < -4) column([cu, cv], r, 0, 6.3, "plain", SAND);
    block(SAND, porch, 6.3, 7.5, { base: true }); relief(SAND, pf, -7.2, 7.2, 6.45, 7.12, 0.03, (x, y) => parade(x, y, 0.42, 0.67), 0.055); cornice(SAND, porch, 7.12, 7.72, 0.5); k.lid(PALE, plan(porch), 7.73);
    if (!far) { dentils(pf, -7.4, 7.4, 7.18, 7.3, 0.08, 0.25, 0.3); for (const u of [-5.25, -0.1, 5.05]) { const [x, y] = P([u, -2.6]); k.turned(IRON, x, y, [[0.03, 5.6], [0.03, 6.3]], 4); k.turned("lamp #f6e3b4", x, y, [[0.1, 4.95], [0.2, 5.5]], 6); k.turned(IRON, x, y, [[0.24, 5.5], [0.05, 5.72]], 6); } }
    for (const [a, b] of [[[-7.6, -5.9], [7.3, -5.9]], [[-7.6, -5.9], [-7.6, 0]], [[7.3, -5.9], [7.3, 0]]]) {
      const f = face(a, b, [0, -1]), n = max(1, round(f.long / 2.45)), step = f.long / n;
      if (far) { k.block(SAND, f, -f.long / 2, f.long / 2, 7.7, 8.7, -0.3, 0); continue; }
      k.block(SAND, f, -f.long / 2, f.long / 2, 7.7, 7.88, -0.32, 0); k.block(SAND, f, -f.long / 2, f.long / 2, 8.58, 8.75, -0.36, 0.04);
      for (let i = 0; i <= n; i++) { const u = -f.long / 2 + step * i; k.block(SAND, f, max(-f.long / 2, u - 0.3), min(f.long / 2, u + 0.3), 7.88, 8.58, -0.3, -0.02); if (i < n) for (let j = 0; j < (phone ? 4 : 7); j++) { const p = f.at(u + 0.3 + ((step - 0.6) * (j + 0.5)) / (phone ? 4 : 7), 0, -0.16); k.turned(SAND, p[0], -p[2], [[0.07, 7.88], [0.095, 8.08], [0.045, 8.38], [0.075, 8.58]], phone ? 4 : 6); } }
    }
  }
  // ------------------------------ the great portico
  {
    const top = 19.6, body = box(-12.75, 12.55, -0.3, 3.9), w = face([-13.3, 3.8], [13.3, 3.8], MID), u = (q) => w.u([q, 3.8]), f = face([-12.75, -0.3], [12.55, -0.3], MID);
    block(BLOCK, box(-13.2, 13, 0.02, 3.9), 7.7, 8.6, { top: PALE });
    for (const [cu, cv, r] of D.high) if (abs(cu) < 12.5 && cv < 4) column([cu, cv], r * 1.12, 8.6, 17.7, "leaf", SAND);
    const niche = (q) => ({ ...window(u(q), 3.3, 8.7, 17), deep: 0.01, dull: PALE, fill: (h) => { const n = phone ? 5 : 10, c = (h.u0 + h.u1) / 2, at = (i, y) => { const a = PI - (i / n) * PI; return w.at(c + 1.65 * cos(a), y, -0.01 - 1.35 * sin(a)); }; for (let i = 0; i < n; i++) { s.quad(WHITE, at(i, h.y0), at(i + 1, h.y0), at(i + 1, h.y1), at(i, h.y1)); s.quad(SAND, at(i, 13.6), at(i + 1, 13.6), at(i + 1, 13.85), at(i, 13.85)); s.tri(PALE, w.at(c, h.y0, 0), at(i + 1, h.y0), at(i, h.y0)); s.tri(WHITE, w.at(c, h.y1, 0), at(i, h.y1), at(i + 1, h.y1)); } } });
    wall(WHITE, w, -w.long / 2, w.long / 2, 8.6, 17.8, 0, [...[-4.95, -2.5, -0.05, 2.4, 4.85].map((q) => window(u(q), 1.35, 8.7, 11.3, { deep: 0.4 })), niche(-9), niche(8.9)]);
    for (const q of [-11.5, -6.35, -3.72, -1.27, 1.18, 3.63, 6.25, 11.4]) pilaster(SAND, w, u(q), abs(q) > 6 ? 0.75 : 0.55, 8.6, 17.7, 0, 0.3);
    if (!far) for (const q of [-4.95, -2.5, -0.05, 2.4, 4.85]) { frame(SAND, w, u(q) - 0.68, u(q) + 0.68, 11.35, 13.1, 0.05, 0.1); k.block(SAND, w, u(q) - 0.95, u(q) + 0.95, 13.25, 13.55, 0, 0.18); }
    block(SAND, body, 17.7, 18.9, { base: true }); relief(SAND, f, -f.long / 2 + 0.2, f.long / 2 - 0.2, 18.12, 18.72, 0.03, (x, y) => 2 * scroll(x, y, 0.9, 0.6), 0.075);
    cornice(SAND, body, 18.85, top, 0.95); dentils(f, -f.long / 2, f.long / 2, 18.95, 19.2, 0.2, 0.62); k.lid(COPPER, plan(grow(plan(body), 0).map((p) => { const d = [p[0] - O[0], p[1] - O[1]]; return [d[0] * E[0] + d[1] * E[1], d[0] * F[0] + d[1] * F[1]]; })), top + 0.05);
    for (const g of [-1, 1]) { const e = face([g > 0 ? 12.55 : -12.75, -0.3], [g > 0 ? 12.55 : -12.75, 3.9], MID); dentils(e, -2, 2, 18.95, 19.2, 0.2, 0.62); }
    // A low white wall hides the roof and carries the quadriga.
    const line = [[-12.4, top], [12.4, top], [12.4, 19.95], [10.6, 19.95], [5.1, 21.25], [-5.1, 21.25], [-10.6, 19.95], [-12.4, 19.95]], g = face([-12.75, 0], [12.55, 0], MID);
    k.slab(WHITE, g, line, -3.4, -0.35); block(WHITE, box(-5, 4.8, 0.3, 3.5), top, 22.1); block(SAND, box(-5.2, 5, 0.12, 3.6), 22.1, 22.42, { base: true });
    const out = atan2(-F[1], -F[0]), y = 22.42;
    if (far) { for (const q of [-3.4, -1.5, 1.4, 3.3]) { const p = P([q, 0.9]); k.square(BRONZE, ...p, [[0.35, y], [0.5, y + 1.2], [0.25, y + 2.9]]); } k.square(BRONZE, ...P([-0.1, 2]), [[0.7, y], [0.4, y + 1.6], [0.2, y + 4.3]]); }
    else {
      for (const [q, v, a, size, flip] of [[-3.05, 1.55, -0.72, 1.04, false], [-1.35, 1.35, -0.3, 1.08, true], [1.15, 1.35, 0.3, 1.08, false], [2.85, 1.55, 0.72, 1.04, true]]) bodies.push({ name: BRONZE, part: parts.horse, spot: P([q, v]), y: y + 0.02, facing: out - a, size, flip });
      const c = P([-0.1, 2.1]); bodies.push({ name: BRONZE, part: parts.apollo, spot: c, y: y + 0.85, facing: out, size: 1.62 });
      // The chariot: a curved front between two wheels, and reins.
      for (let i = 0; i < 8; i++) { const a = [i, i + 1].map((j) => out - 1.7 + (j / 8) * 3.4), p = a.map((t) => [c[0] + 0.72 * cos(t), c[1] + 0.72 * sin(t)]), q = a.map((t) => [c[0] + 0.62 * cos(t), c[1] + 0.62 * sin(t)]), h = [i, i + 1].map((j) => y + 1.75 - 0.75 * abs(j / 4 - 1)), at = ([x, n], z) => [x, z, -n]; s.quad(BRONZE, at(p[0], y + 0.35), at(p[1], y + 0.35), at(p[1], h[1]), at(p[0], h[0])); s.quad(BRONZE, at(q[1], y + 0.35), at(q[0], y + 0.35), at(q[0], h[0]), at(q[1], h[1])); s.quad(BRONZE, at(p[0], h[0]), at(p[1], h[1]), at(q[1], h[1]), at(q[0], h[0])); }
      k.turned(BRONZE, ...c, [[0.6, y + 0.4], [0.62, y + 0.85]], 12);
      for (const e of [-1, 1]) { const f = face([-0.1 + e * 0.95, 1.4], [-0.1 + e * 0.95, 3], [-0.1, 2.1]); k.hoop(BRONZE, f, [0, y + 0.6], [[0.6, -0.05], [0.6, 0.05], [0.48, 0.05], [0.48, -0.05]], 16); for (let i = 0; i < 4; i++) { const a = (i / 4) * PI, t = [cos(a) * 0.55, sin(a) * 0.55]; s.bar(BRONZE, f.at(t[0], y + 0.6 + t[1]), f.at(-t[0], y + 0.6 - t[1]), 0.06, -0.06); } }
      for (const q of [-3.4, -1.55, 1.35, 3.2]) s.bar(BRONZE, W([q * 1.05, 0.2, y + 2.55]), W([-0.1 + q * 0.06, 1.6, y + 2.6]), 0.035, -0.035);
    }
  }
  // ------------------------------ the blocks on both sides of the portico
  for (const g of [-1, 1]) {
    const ring = box(g * 13.2, g * 21.2, 3.8, 30.3), f = face([g * 13.2, 3.8], [g * 21.2, 3.8], MID), e = face([g * 21.2, 3.8], [g * 21.2, 30.3], MID), at = f.u([g * 16.8, 3.8]), se = e.u([g * 21.2, 9.8]);
    const bay = (h, d) => { k.pane(WHITE, f, h.u0, h.u1, h.y0, h.y1, d); };
    wall(WHITE, f, -4, 4, 7.7, 22.4, 0, [{ ...window(at, 5.9, 8.4, 13.3), deep: 0.85, dull: PALE, fill: bay }]);
    const three = [-1.95, 0, 1.95].flatMap((q) => [window(se + q, 1.25, 8.75, 11), window(se + q, 1.25, 11.6, 13.05)]);
    if (far) wall(WHITE, e, -e.long / 2, e.long / 2, 7.7, 22.4, 0, three);
    else wall(WHITE, e, -e.long / 2, e.long / 2, 7.7, 22.4, 0, [{ ...window(se, 5.9, 8.4, 13.3), deep: 0.75, fill: (h, d) => wall(WHITE, e, h.u0, h.u1, h.y0, h.y1, d, three) }]);
    for (const [cu, cv, r] of D.high) if (cu * g > 15 && cv < 12) column([cu, cv], r * 1.35, 8.4, 13.3, "ionic", SAND);
    for (const [w, c] of [[f, at], [e, se]]) {
      for (const q of [-3.2, 3.2]) pilaster(SAND, w, c + q, 0.55, 8.4, 13.3, 0, 0.1);
      k.block(SAND, w, c - 3.6, c + 3.6, 13.3, 13.95, 0, 0.16); k.block(SAND, w, c - 3.85, c + 3.85, 13.95, 14.2, 0, 0.42); dentils(w, c - 3.6, c + 3.6, 13.75, 13.95, 0.16, 0.32, 0.36);
      relief(SAND, w, c - 2.95, c + 2.95, 14.75, 16.35, 0.05, (x, y) => 2.2 * scroll(x, y, 1.48, 1.6), 0.1); frame(SAND, w, c - 2.95, c + 2.95, 14.75, 16.35, 0.08, 0.16); k.block(SAND, w, c - 3.6, c + 3.6, 7.7, 8.4, 0, 0.14);
    }
    ledge(SAND, ring, [[0, 17.3], [0.1, 17.32], [0.12, 18.2], [0, 18.22]]); cornice(SAND, ring, 18.5, 19.5, 0.85); dentils(f, -4.2, 4.2, 18.6, 18.85, 0.15, 0.5); dentils(e, -e.long / 2, e.long / 2, 18.6, 18.85, 0.15, 0.5);
    ledge(SAND, ring, [[0, 21.95], [0.16, 22], [0.18, 22.4], [0, 22.41]]); deck(ring, 22.4, 0.5);
  }
  // ------------------------------ the gabled hall behind the portico
  {
    const nose = box(-13.6, 13.4, 3.6, 11), hall = box(-15.1, 17, 11, 36.4), f = face([-13.6, 3.6], [13.4, 3.6], MID), H = f.long / 2;
    wall(WHITE, f, -H, H, 19.6, 26.2, 0, [-3, -2, -1, 0, 1, 2, 3].map((i) => window(i * 2.38, 1.3, 22.7, 25.8)));
    for (let i = -4; i < 4; i++) pilaster(SAND, f, (i + 0.5) * 2.38, 0.5, 22.4, 26.2, 0, 0.14);
    if (!far) k.pane(SAND, f, -9, 9, 22.35, 22.6, 0.06);
    for (const g of [-1, 1]) { const u = g > 0 ? 13.4 : -13.6; wall(WHITE, face([u, 3.6], [u, 11], MID), -3.7, 3.7, 19.6, 28, 0); const h = g > 0 ? 17 : -15.1, e = face([h, 11], [h, 36.4], MID), n = 6; for (const [y0, y1] of [[22, 24], [24, 26], [26, 28]]) wall(WHITE, face([u, 11], [h, 11], [0, 20]), -abs(h - u) / 2, abs(h - u) / 2, y0, y1, 0); wall(WHITE, e, -e.long / 2, e.long / 2, 19.6, 28, 0, Array.from({ length: n }, (_, i) => window(e.u([h, 14.2 + i * 3.9]), 1.45, 23.3, 25.7))); dentils(e, -e.long / 2, e.long / 2, 27.55, 27.8, 0.12, 0.42); }
    block(SAND, box(-13.68, 13.48, 3.52, 11), 26.2, 27.5, { cap: false }); relief(SAND, f, -H, H, 26.4, 27.25, 0.1, (x, y) => 1.7 * swags(x, y, 1.59, 0.85), 0.085);
    cornice(SAND, nose, 27.5, 28.4, 0.85); cornice(SAND, hall, 27.3, 28.2, 0.7); ledge(SAND, hall, [[0, 26.4], [0.1, 26.42], [0.1, 27.2], [0, 27.22]]); dentils(f, -H, H, 27.6, 27.86, 0.15, 0.55);
    // The pediment.
    const rise = (32.75 - 28.45) / (H + 0.9), y = (u) => 32.75 - abs(u) * rise;
    k.slab(SAND, f, [[-H, 28.4], [H, 28.4], [0, y(0) - 0.3]], -0.6, 0.02);
    for (const g of [-1, 1]) { const q = [[g * (H + 0.9), 28.42], [0, y(0)], [0, y(0) - 0.42], [g * (H - 0.55), 28.42]], w = [[g * H, 28.42], [0, y(0) - 0.4], [0, y(0) - 0.8], [g * (H - 1.9), 28.42]]; k.slab(SAND, f, g > 0 ? q : [...q].reverse(), -0.6, 0.9); if (!far) { k.slab(SAND, f, g > 0 ? w : [...w].reverse(), -0.6, 0.3); for (let i = 0; i < (phone ? 9 : 20); i++) { const u = g * (0.35 + ((H - 1) * i) / (phone ? 9 : 20)); k.slab(SAND, f, [[u - 0.15, y(u) - 0.66], [u + 0.15, y(u) - 0.66], [u + 0.15, y(u) - 0.4], [u - 0.15, y(u) - 0.4]], 0.02, 0.72); } } }
    if (!far) {
      const c = phone ? 0.26 : 0.095, carve = (u, h) => FRONT_SCENE.reduce((d, [x, base, how, size, way]) => { const a = (u - x) / size, b = (h - base) / size; return abs(a) > 0.8 || b < 0 || b > 1.05 ? d : max(d, size * (how === "s" ? stands(a, b, way) : lies(a, b, way)) * 0.8); }, 0), top = (u) => y(u) - 0.86 - 28.42;
      const nu = round((2 * (H - 2.2)) / c), nv = round(3.5 / c), at = (i, j) => { const u = -H + 2.2 + (i * 2 * (H - 2.2)) / nu, h = min((j * 3.5) / nv, max(0, top(u))); return f.at(u, 28.42 + h, 0.05 + carve(u, h)); };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if ((j * 3.5) / nv > max(top(-H + 2.2 + (i * 2 * (H - 2.2)) / nu), top(-H + 2.2 + ((i + 1) * 2 * (H - 2.2)) / nu))) continue; s.quad(PALE, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
    }
    slope(COPPER, [[-14.6, 2.7, 28.45], [-14.6, 11, 28.45]], [[-0.1, 2.7, 32.78], [-0.1, 11, 32.78]], 0.85); slope(COPPER, [[14.4, 2.7, 28.45], [14.4, 11, 28.45]], [[-0.1, 2.7, 32.78], [-0.1, 11, 32.78]], 0.85);
    slope(COPPER, [[-15.9, 10.3, 28.2], [-15.9, 36.4, 28.2]], [[0.3, 10.3, 32.74], [0.3, 36.4, 32.74]], 0.85); slope(COPPER, [[17.8, 10.3, 28.2], [17.8, 36.4, 28.2]], [[0.3, 10.3, 32.74], [0.3, 36.4, 32.74]], 0.85);
    if (!far) { const p = W([-0.1, 4.2, 32.5]), q = [p[0], 37.6, p[2]]; s.bar("metal #d8d8d4", p, q, 0.09, -0.09); for (const [c, z] of [["fabric #f3f2ee", 36.9], ["fabric #cf2b3a", 36.3]]) for (const b of [0, 1]) { const w = [[0, z], [1.9, z - 0.15], [1.9, z + 0.45], [0, z + 0.6]].map(([a, h]) => [p[0] + a * E[0], h, p[2] - a * E[1]]); s.quad(c, ...(b ? w.reverse() : w)); } }
  }
  // ------------------------------ the foyer's tower, the auditorium, its dome and the stage
  {
    const r = D.foyer.filter((_, i) => i !== 1), foyer = [r[0], r[3], r[2], r[1]], e = plan(foyer);
    block(WHITE, D.foyer, 22, 33.2); cornice(SAND, D.foyer, 32.9, 34, 0.75); for (const f of sides(e)) dentils(f, -f.long / 2, f.long / 2, 33.15, 33.4, 0.14, 0.45);
    const rim = grow(e, 0.6), box4 = plan(box(-4.6, 6.7, 41.4, 45.8)), near = rim.map((p) => box4.reduce((b, q) => (hypot(q[0] - p[0], q[1] - p[1]) < hypot(b[0] - p[0], b[1] - p[1]) ? q : b)));
    rim.forEach((p, i) => { const j = (i + 1) % 4, at = ([x, y], h) => [x, h, -y]; s.quad(COPPER, at(p, 34.02), at(rim[j], 34.02), at(near[j], 37.3), at(near[i], 37.3)); if (!far) { const n = round(hypot(p[0] - rim[j][0], p[1] - rim[j][1]) / (phone ? 2 : 1)); for (let q = 0; q <= n; q++) { const a = at(mix(p, rim[j], q / n), 34.05), b = at(mix(near[i], near[j], q / n), 37.33); s.bar(SEAM, a, b, 0.07, -0.08); } } });
    const L = box(-4.5, 6.6, 41.5, 45.7); block(SAND, L, 36.8, 38.6); ledge(SAND, L, [[0, 38.5], [0.25, 38.6], [0.25, 38.8], [0, 38.82]]); k.lid(FLAT, plan(L), 38.8);
    if (far) block(SAND, L, 38.8, 40.4); else { for (const f of sides(plan(L))) { k.block(SAND, f, -f.long / 2, f.long / 2, 40.1, 40.4, -0.35, 0.1); k.row(SAND, f, -f.long / 2, f.long / 2, phone ? 1.1 : 0.5, phone ? 0.4 : 0.22, 38.8, 40.1, -0.28, 0); for (const g of [-1, 1]) k.block(SAND, f, g * f.long / 2 - 0.3, g * f.long / 2 + 0.3, 38.8, 40.5, -0.6, 0); } }
    const hall = D.hall; block(WHITE, hall, 21.5, 33.3, { cap: false }); ledge(SAND, hall, [[0, 28.3], [0.12, 28.35], [0.12, 29], [0, 29.05]]); ledge(SAND, hall, [[0, 32.5], [0.2, 32.6], [0.28, 33.25], [0, 33.3]]); deck(hall, 33.3, 4.8);
    for (const [a, b] of [[hall[2], hall[3]], [hall[4], hall[6]]]) { const f = face(a, b, [2, 70]), n = 11; if (!far) for (let i = 0; i < n; i++) { const u = -f.long / 2 + (f.long * (i + 0.5)) / n; k.pane(GLASS, f, u - 0.7, u + 0.7, 23.6, 24.9, 0.05); frame(WHITE, f, u - 0.7, u + 0.7, 23.6, 24.9, 0.07, 0.1); } }
    // The dome over the auditorium: a shallow cap of copper with ribs.
    const c = P([2.3, 69.4]), R = 17, rise = 8.1, q = (R * R + rise * rise) / (2 * rise), h = (r) => 28.5 + rise - q + sqrt(q * q - r * r), n = far ? 16 : phone ? 32 : 64, steps = far ? [R, 11, 5, 0.01] : [R, 14.5, 12, 9.5, 7, 4.5, 2, 0.01];
    k.turned(COPPER, ...c, [[R + 0.4, 28], [R + 0.4, 28.5], ...steps.map((r) => [r, h(r)])], n);
    if (!far) for (let i = 0; i < n; i += phone ? 2 : 1) { const a = (i / n) * 2 * PI, at = (r) => [c[0] + r * cos(a), h(r) + 0.04, -(c[1] + r * sin(a))]; for (let j = 0; j + 2 < steps.length; j++) s.bar(SEAM, at(steps[j]), at(steps[j + 1]), 0.09, -0.1); }
    k.turned(FLAT, ...c, [[0.9, h(0) - 0.1], [0.9, h(0) + 0.35], [0.2, h(0) + 0.6]], far ? 5 : 12);
    // The stage: a white tower with tall panels.
    const st = D.stage; block(WHITE, st, 27, 47.6, { cap: false }); deck(st, 47.6, 1.4);
    ledge(SAND, st, [[0, 35.2], [0.14, 35.25], [0.14, 35.7], [0, 35.75]]); ledge(SAND, st, [[0, 45], [0.15, 45.05], [0.18, 45.7], [0.55, 45.9], [0.6, 46.4], [0.2, 46.5], [0.2, 47.55], [0, 47.6]]);
    if (!far) for (const f of sides(plan(st))) { const n = round(f.long / 4.1); for (let i = 0; i <= n; i++) { const u = -f.long / 2 + (f.long * i) / n; k.block(PALE, f, max(-f.long / 2, u - 0.22), min(f.long / 2, u + 0.22), 35.75, 45, 0, 0.12); } dentils(f, -f.long / 2, f.long / 2, 45.72, 45.9, 0.18, 0.42, 0.8); }
    // The tall back, bowed inward toward Trębacka Street.
    const rear = D.rear; block(WHITE, rear, 21, 33.7, { cap: false }); deck(rear, 33.7, 0.7, FLAT, [[box(26.5, 36.5, 91, 121), 28.5], [box(-22.6, -18.6, 91.5, 118), 28.5]]);
    ledge(SAND, rear, [[0, 32.6], [0.12, 32.65], [0.14, 33.2], [0.3, 33.3], [0.3, 33.68], [0, 33.7]]); if (!far) ledge(PALE, rear, [[0, 24.6], [0.08, 24.62], [0.08, 25], [0, 25.02]]);
    for (const [a, b] of [[rear[14], rear[15]], [rear[18], rear[19]]]) { const f = face(a, b, [2, 110]), n = 14; if (!far) for (let i = 0; i < n; i++) { const u = -f.long / 2 + (f.long * (i + 0.5)) / n; k.pane(GLASS, f, u - 0.45, u + 0.45, 25.6, 28.6, 0.04); } }
    block(WHITE, D.westBox, 21, 28, { cap: false }); deck(D.westBox, 28, 0.5); ledge(SAND, D.westBox, [[0, 27.4], [0.15, 27.5], [0.15, 27.98], [0, 28]]);
    block(WHITE, box(-44, -24, 78, 88.5), 21, 26.9, { top: FLAT }); block(WHITE, box(30, 36, 78.6, 87), 21, 25.5, { top: FLAT }); block(WHITE, box(25.3, 32, 38, 45), 21.5, 24.2, { top: FLAT });
  }

  // ------------------------------ the wings
  /** A wing's outer wall: two floors below, a belt, two floors above, a cornice and an attic. `mid` names the bays between half-columns. */
  const palace = (a, b, within, n, mid = null, ground = true) => {
    const f = face(a, b, within), L = f.long, step = L / n, at = (i) => -L / 2 + step * (i + 0.5), bays = Array.from({ length: n }, (_, i) => at(i)), w = min(1.3, step * 0.5), z = { lo: 8.65, hi: 11 };
    wall(WHITE, f, -L / 2, L / 2, 0, 6.5, 0, bays.flatMap((u) => [window(u, w, ground ? 0.8 : 0.3, 2.9), window(u, w * 0.92, 4.55, 5.6)]));
    k.pane(SAND, f, -L / 2, L / 2, 6.5, 7.9, 0.1); if (!far) { k.mould(SAND, f, -L / 2, L / 2, [[0, 6.45], [0.1, 6.5]]); k.mould(SAND, f, -L / 2, L / 2, [[0.1, 7.6], [0.34, 7.75], [0.38, 7.95], [0, 8]]); }
    wall(WHITE, f, -L / 2, L / 2, 7.9, 17.5, 0, bays.flatMap((u) => [window(u, w, z.lo, z.hi), window(u, w, 12.3, 13.5)]));
    if (!far) bays.forEach((u) => { for (const [y0, y1] of [[z.lo, z.hi], [12.3, 13.5]]) if (!phone) frame(PALE, f, u - w / 2, u + w / 2, y0, y1, 0.05, 0.13); k.block(PALE, f, u - w * 0.72, u + w * 0.72, 11.4, 11.58, 0, 0.2); if (!phone) k.pane(PALE, f, u - w * 0.62, u + w * 0.62, 11.2, 11.4, 0.08); });
    if (mid) {
      const [i0, i1] = mid, u0 = at(i0) - step / 2, u1 = at(i1) + step / 2;
      for (let i = i0; i <= i1 + 1; i++) { const u = at(i) - step / 2, p = f.at(u, 0, 0.1), r = 0.33; if (far) { k.block(PALE, f, u - 0.3, u + 0.3, 8, 14, 0, 0.3); continue; } k.turned(WHITE, p[0], -p[2], [[r * 1.25, 8.05], [r * 1.25, 8.4], [r, 8.55], [r, 10.5], [r * 0.88, 13.7]], phone ? 6 : 10); k.block(PALE, f, u - 0.4, u + 0.4, 13.7, 14.02, 0, 0.5); for (const g of [-1, 1]) k.hoop(PALE, f, [u + g * 0.34, 13.68], [[0.17, 0.42], [0.17, 0.52], [0.01, 0.52]], phone ? 5 : 8); }
      k.block(WHITE, f, u0 - 0.4, u1 + 0.4, 14.02, 17.55, 0, 0.3);
      if (!far) for (let i = i0; i <= i1; i++) {
        const u = at(i), y = 16.35, d = 0.34; if (!phone) k.pane(PALE, f, u + step / 2 - 0.04, u + step / 2 + 0.04, 15.4, 17.4, d - 0.02);
        if ((i - i0) % 2 === 0) { for (const g of [-1, 1]) { const p = [[0.1, -0.42], [0.3, -0.2], [0.2, 0.15], [0.32, 0.45]].map(([a, b]) => f.at(u + g * a, y + b, d)); for (let j = 0; j < 3; j++) s.bar(LEAFY, p[j], p[j + 1], 0.1, -0.1); s.bar(LEAFY, f.at(u + g * 0.35, y - 0.35, d), f.at(u + g * 1.0, y - 0.15, d), 0.08, -0.08); } s.bar(LEAFY, f.at(u - 0.3, y + 0.28, d), f.at(u + 0.3, y + 0.28, d), 0.07, -0.07); for (const g of [-0.08, 0.08]) s.bar(LEAFY, f.at(u + g, y - 0.4, d), f.at(u + g, y + 0.28, d), 0.035, -0.035); }
        else relief(LEAFY, f, u - 0.36, u + 0.36, y - 0.48, y + 0.48, d - 0.03, (p, q) => max(blob(p, q, 0.36, 0.5, 0.27, 0.42, 0.16), blob(p, q, 0.36, 0.78, 0.36, 0.2, 0.14)), 0.09, true);
      }
    }
    const o = mid ? 0.3 : 0, [m0, m1] = mid ? [at(mid[0]) - step / 2 - 0.4, at(mid[1]) + step / 2 + 0.4] : [0, 0];
    for (const [u0, u1, d] of mid ? [[-L / 2, m0, 0], [m0, m1, o], [m1, L / 2, 0]] : [[-L / 2, L / 2, 0]]) { k.mould(PALE, f, u0, u1, [[d, 14.1], [d + 0.08, 14.12], [d + 0.08, 14.5], [d, 14.52]]); k.mould(PALE, f, u0, u1, [[d, 14.85], [d + 0.16, 14.9], [d + 0.24, 15.1], [d + 0.55, 15.15], [d + 0.6, 15.35], [d, 15.45]]); k.mould(PALE, f, u0, u1, [[d, 17.2], [d + 0.14, 17.25], [d + 0.16, 17.5], [d - 0.3, 17.56]]); dentils(f, u0, u1, 14.93, 15.1, d + 0.1, d + 0.4, 0.5); if (d && !far) for (const [u, g] of [[u0, -1], [u1, 1]]) k.block(PALE, f, min(u, u + g * 0.12), max(u, u + g * 0.12), 15.12, 15.35, 0, d + 0.58); }
    return f;
  };
  const plain = (a, b, within, y0, y1, rows = [], pitch = 3.1) => { const f = face(a, b, within), n = max(1, round(f.long / pitch)); wall(WHITE, f, -f.long / 2, f.long / 2, y0, y1, 0, rows.flatMap(([p, q, w = 1.15]) => Array.from({ length: n }, (_, i) => window(-f.long / 2 + (f.long * (i + 0.5)) / n, w, p, q)))); };
  {
    const e = D.east, w = D.west, es = D.eastSide;
    palace(e[5], e[6], [50, 30], 21, [8, 14]); palace(w[1], w[0], [-50, 32], 21, [6, 12]);
    palace(e[6], e[7], [70, 30], 5, null); palace(w[0], w[9], [-60, 32], 3);
    // Along Moliera and Wierzbowa streets.
    palace([84.5, 37.2], [82.4, 46.4], [70, 40], 3); palace([82.4, 46.4], [78, 65.4], [70, 50], 7, [1, 5]); palace([78, 65.4], [71.9, 91.8], [60, 70], 9);
    palace([71.9, 91.8], [54, 92.5], [62, 80], 5, [1, 3]); palace([-85.8, 34.2], [-65.5, 97], [-50, 60], 21, [7, 13]); palace([-65.5, 97], [-47.6, 96.5], [-55, 80], 5, [1, 3]); plain([-84.2, 33.7], [-85.8, 34.2], [-80, 40], 0, 17.5);
    // Roofs of green copper.
    const er = [[79, 28.6, 19.15], [79.5, 37.3, 19.6], [77.6, 45.5, 19.7], [73.3, 64.5, 19.7], [69, 80, 19.4]];
    slope(COPPER, [[21.2, 19.4, 17.55], [84.7, 20.4, 17.55]], [[21.2, 28.2, 19.15], er[0]], 0.8); slope(COPPER, [[21.2, 37.2, 17.5], [75.4, 37.5, 17.5]], [[21.2, 28.2, 19.15], er[0]], 0.8);
    slope(COPPER, [[84.8, 20.4, 17.55], [84.6, 37.2, 17.55], [82.5, 46.4, 17.55], [78.1, 65.4, 17.55], [72, 91.9, 17.55]], er, 0.8); slope(COPPER, [[75.4, 37.4, 17.5], [75.4, 37.4, 17.5], [73.9, 44.5, 17.5], [69.6, 63.5, 17.5], [66.5, 77.6, 17.6]], er, 0.8);
    slope(COPPER, [[72, 91.9, 17.55], [54, 92.6, 17.55]], [[69, 80, 19.4], [53.4, 77.8, 19.4]], 0.8); sky(COPPER, [66.5, 77.6, 17.6], [69, 80, 19.4], [53.4, 77.8, 19.4]);
    const wr = [[-20.9, 28.5, 19.1], [-79, 32, 19.1]];
    slope(COPPER, [[-20.9, 19.7, 17.55], [-84.8, 24.1, 17.55]], wr, 0.8); slope(COPPER, [[-20.2, 38.1, 17.1], [-75.5, 42.1, 17.1]], wr, 0.8);
    slope(COPPER, [[-84.8, 24.1, 17.55], [-84.3, 33.8, 17.55], [-85.9, 34.2, 17.55], [-65.6, 97.1, 17.55]], [wr[1], [-78, 35, 19.2], [-75.5, 42, 19.4], [-61.7, 87.2, 19.4]], 0.8); sky(COPPER, [-75.5, 42.1, 17.1], [-79, 32, 19.1], [-78, 35, 19.2], [-75.5, 42, 19.4]);
    slope(COPPER, [[-65.6, 97.1, 17.55], [-47.6, 96.6, 17.55]], [[-61.7, 87.2, 19.4], [-48.1, 87, 19.4]], 0.8);
    // Chimneys and roof windows along the ridges.
    if (!far) { for (const [a, b, n] of [[[26, 28.3], [76, 28.6], 9], [[-26, 28.8], [-75, 31.8], 8], [[78, 42], [70, 77], 6], [[-78, 44], [-65, 84], 6]]) for (let i = 0; i < n; i++) { const [u, v] = mix(a, b, (i + 0.5) / n); block(WHITE, box(u - 0.8, u + 0.8, v - 0.4, v + 0.4), 18.5, 20, { top: COPPER }); block("stone #8d8a80", box(u - 0.95, u + 0.95, v - 0.55, v + 0.55), 20, 20.2, { base: true }); } for (const [u, v] of [[34, 24.4], [48, 24.6], [63, 24.8]]) { const h = 17.55 + ((v - 19.8) / 8.6) * 1.6; sky(GLASS, [u - 0.7, v - 1, h + 0.05], [u + 0.7, v - 1, h + 0.05], [u + 0.7, v + 1, h + 0.45], [u - 0.7, v + 1, h + 0.45]); } }
    // The yard with its garden wall, and the lower houses inside.
    const y = D.yard, rows = [[1, 3], [4.8, 6.6], [8.6, 10.6], [12.4, 14]];
    plain(e[0], e[1], [60, 30], -0.6, 17.5, rows); for (let i = 0; i < 3; i++) plain(y[i], y[i + 1], [mix(y[i], y[i + 1], 0.5)[0] + 6, 52], -0.6, 17.5, rows);
    plain(y[3], y[4], [57, 74], -0.6, 15.5, rows); plain(y[4], y[5], [38, 50], -0.6, 18.9, rows);
    const house = [[32.4, 36.8], [33.8, 78.6], [46, 78.2], [46.3, 69.8], [45.5, 37]]; block(WHITE, house, 14, 18.9, { cap: false }); deck(house, 18.9, 0.3, "stone #a09b8f"); const link = [[46.3, 69.8], [68.4, 69], [66.5, 77.7], [46, 78.2]]; k.lid("grass #7d9150", plan(link), 15.5); block(WHITE, [[53.4, 77.9], [66.5, 77.7], [66.5, 77.4], [53.4, 77.6]], 15.5, 19.4);
  }
  // The colonnades, with a balcony on top.
  for (const [row, east] of [[D.eastRow, true], [D.westRow, false]]) {
    const pts = row.filter((p) => abs(p[0] - 83.2) > 0.3).map(([u, v]) => [u, v]), mid = east ? [50, 25] : [-50, 27], a = east ? [21.2, 16.4] : [-21, 16.8], b = east ? [84.8, 17.5] : [-84.9, 21.2], f = face(a, b, mid), cols = D.low.filter(([u, v]) => v > 14 && v < 30 && u > 0 === east).sort((p, q) => p[0] - q[0]), end = face(b, east ? [84.7, 20.5] : [-84.7, 24.2], mid);
    block(PALE, pts, 6.5, 7.6, { base: true }); cornice(PALE, pts, 7.4, 8, 0.45); k.lid(FLAT, plan(pts), 8.02);
    for (const [u, v, r] of cols) column([u, v], r * 1.02, 0.12, 6.5, "plain", WHITE);
    for (const p of [f, end]) { triglyphs(p, -p.long / 2 + 0.4, p.long / 2 - 0.4, 6.85, 7.35, 0, 1.0); dentils(p, -p.long / 2, p.long / 2, 7.47, 7.6, 0.08, 0.26, 0.3); }
    { const r = pts.map(P), c = up(r), n = c.map((p) => low(p)); k.lid(SLABS, c, max(...n) + 0.1); for (const p of [f, end]) { k.pane(SAND, p, -p.long / 2, p.long / 2, min(...n) - 0.3, max(...n) + 0.1, 0); } }
    const rail = (p, us) => {
      us.forEach((u, i) => {
        k.block(PALE, p, u - 0.42, u + 0.42, 8, 8.95, -0.5, 0.05); if (i + 1 === us.length) return;
        const [q0, q1] = [u + 0.42, us[i + 1] - 0.42]; if (q1 < q0 + 0.3) return;
        if (far) return;
        for (const y of [8.1, 8.86]) s.bar(IRON, p.at(q0, y, -0.2), p.at(q1, y, -0.2), 0.045, -0.045);
        const n = phone ? 5 : max(3, round((q1 - q0) / 0.24)); for (let j = 1; j < n; j++) { const x = q0 + ((q1 - q0) * j) / n; s.quad(IRON, p.at(x - 0.014, 8.1, -0.2), p.at(x + 0.014, 8.1, -0.2), p.at(x + 0.014, 8.86, -0.2), p.at(x - 0.014, 8.86, -0.2)); s.quad(IRON, p.at(x + 0.014, 8.1, -0.21), p.at(x - 0.014, 8.1, -0.21), p.at(x - 0.014, 8.86, -0.21), p.at(x + 0.014, 8.86, -0.21)); }
        if (!phone) for (const x of [0.3, 0.7]) k.hoop(IRON, p, [q0 + (q1 - q0) * x, 8.48], [[0.2, -0.17], [0.15, -0.17]], 10);
      });
    };
    rail(f, cols.map(([u, v]) => f.u([u, v])).sort((p, q) => p - q)); rail(end, [-end.long / 2 + 0.42, end.long / 2 - 0.42]);
    if (!east && !far) m.sign("gold #a98a4a", "TEATR NARODOWY", (u, y) => f.at(u, 6.78 + y, 0.09), 0.62, 0.08);
  }

  // ------------------------------ the back: Trębacka Street, and the sides toward Moliera and Wierzbowa
  {
    const r = D.back, near = (u, v) => r.reduce((b, p) => (hypot(p[0] - u, p[1] - v) < hypot(b[0] - u, b[1] - v) ? p : b)), SW = near(-42.9, 152.3), SE = near(54, 148.8), IN = [5, 110];
    // Walls above the wings and around the inner roofs.
    k.lid(FLAT, plan(r), 21.6);
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], mid = mix(p, q, 0.5); if (hypot(q[0] - p[0], q[1] - p[1]) < 0.3) return; if (mid[1] > 92) return; const e = plan(r), f = face(p, q, mid[1] < 40 ? [mid[0], mid[1] + 9] : [mid[0] > 0 ? mid[0] - 6 : mid[0] + 6, mid[1] + (abs(p[1] - q[1]) < 3 ? 9 : 0)]); k.pane(WHITE, f, -f.long / 2, f.long / 2, 14, 22.4, 0); k.block(SAND, f, -f.long / 2, f.long / 2, 22.1, 22.4, -0.4, 0.12); if (!far && f.long > 9 && mid[1] > 40) { const n = round(f.long / 3.2); for (let j = 0; j < n; j++) { const u = -f.long / 2 + (f.long * (j + 0.5)) / n; k.pane(GLASS, f, u - 0.55, u + 0.55, 20, 21.4, 0.04); } } });
    // The outer walls. Bands and cornices run around the rounded corners.
    const outer = r.slice(r.indexOf(near(-47.6, 96.5)), r.indexOf(near(54, 92.5)) + 1).filter(([u, v], i, l) => !(u > -42.5 && u < 53.4 && v > 148) || i === 0 || i === l.length - 1), ring = [...outer, [48, 92.7], [48, 100], [-41, 100], [-41, 96.4]];
    for (const f of outer.slice(0, -1).map((p, i) => face(p, outer[i + 1], IN))) if (f.long < 5) { k.pane(BLOCK, f, -f.long / 2, f.long / 2, -0.3, 7.6, 0); k.pane(WHITE, f, -f.long / 2, f.long / 2, 7.6, 22.4, 0); }
    ledge(SAND, ring, [[0, 7.3], [0.12, 7.35], [0.12, 7.6], [0.34, 7.75], [0.38, 8], [0.12, 8.1], [0.1, 8.6], [0, 8.65]]); ledge(SAND, ring, [[0, 14.5], [0.1, 14.55], [0.14, 15], [0.24, 15.1], [0.24, 15.25], [0, 15.3]]); ledge(SAND, ring, [[0, 17.5], [0.1, 17.55], [0.12, 18.05], [0, 18.1]]);
    cornice(SAND, ring, 18.95, 20, 0.95); ledge(SAND, ring, [[0, 21.7], [0.18, 21.8], [0.24, 22.35], [0, 22.42]]);
    { const inner = grow(plan(ring), -0.4), o = plan(ring); o.forEach((p, i) => { const j = (i + 1) % o.length, at = ([x, y], h) => [x, h, -y]; s.quad(SAND, at(p, 22.42), at(o[j], 22.42), at(inner[j], 22.42), at(inner[i], 22.42)); if (!far) s.quad(WHITE, at(inner[j], 21.6), at(inner[i], 21.6), at(inner[i], 22.42), at(inner[j], 22.42)); }); }
    if (!far) for (const [q, d] of [[box(-46, -41, 100, 107.5), 0], [box(-45.4, -40.5, 125.5, 131), 0], [box(-45, -37, 138.5, 144), 0], [box(47, 52, 96, 100), 0], [box(48, 53, 111, 116), 0], [box(2, 9, 142.5, 149), 0], [box(22, 26, 142, 147.5), 0]]) { k.lid(DARK, plan(q), 21.64 + d); for (const f of sides(plan(q))) k.block(WHITE, f, -f.long / 2, f.long / 2, 21.6, 21.95, -0.25, 0); }
    // The sides: groups of three windows under a common ledge, with single ones between.
    for (const [a, b] of [[near(56.1, 145.3), near(54, 92.5)], [near(-45.4, 150.4), near(-47.6, 96.5)]]) {
      const f = face(a, b, IN), G = 7.2, S = (f.long - 4 * G) / 5, items = Array.from({ length: 9 }, (_, i) => [-f.long / 2 + floor((i + 1) / 2) * S + floor(i / 2) * G + (i % 2 ? G : S) / 2, i % 2]);
      wall(BLOCK, f, -f.long / 2, f.long / 2, -0.3, 7.6, 0, items.flatMap(([u, g]) => [window(u, g ? 2.4 : 1.6, 0.5, 3.5), window(u, 1.35, 4.8, 6.1)]));
      wall(WHITE, f, -f.long / 2, f.long / 2, 7.6, 22.4, 0, items.flatMap(([u, g]) => (g ? [-1.75, 0, 1.75] : [0]).flatMap((q) => [window(u + q, 1.15, 8.9, 11.5), window(u + q, 1.15, 12.5, 13.9)])));
      for (const [u, g] of items) if (g) { for (const q of [-2.63, -0.875, 0.875, 2.63]) pilaster(SAND, f, u + q, 0.42, 8.65, 14.1, 0, 0.14); k.block(SAND, f, u - 2.95, u + 2.95, 14.1, 14.75, 0, 0.18); k.block(SAND, f, u - 3.2, u + 3.2, 14.75, 15.1, 0, 0.55); dentils(f, u - 3, u + 3, 14.58, 14.75, 0.18, 0.4, 0.36); frame(PALE, f, u - 2.7, u + 2.7, 15.75, 17.1, 0.04, 0.12); if (!far) k.block("fabric #7e2a33", f, u - 1.4, u + 1.4, 3.3, 3.5, 0, 0.9); }
      dentils(f, -f.long / 2, f.long / 2, 19.1, 19.38, 0.18, 0.62);
    }
    // Trębacka Street: six porches of giant columns above arched doorways, and five recesses with small columns between them.
    const f = face([-42.9, 152.3], [53.6, 148.8], IN), porches = [[-42.9, -34], [-25.3, -16.3], [-7.9, 1], [9.6, 18.5], [27.1, 35.9], [44.7, 53.6]], v = (u) => 152.3 - ((u + 42.9) * 3.5) / 96.5, at = (u) => f.u([u, v(u)]);
    const gaps = porches.slice(0, -1).map((p, i) => [p[1], porches[i + 1][0]]), three = gaps.map(([a, b]) => [0.2, 0.5, 0.8].map((t) => at(a + (b - a) * t)));
    wall(WHITE, f, -f.long / 2, f.long / 2, 7.6, 22.4, 0, three.flat().flatMap((u) => [window(u, 1.3, 8.7, 11.5), window(u, 1.3, 12.5, 13.9)]));
    wall(BLOCK, f, -f.long / 2, f.long / 2, -0.3, 7.6, 0, three.flat().map((u) => window(u, 1.5, 0.3, 4.4)));
    const D1 = 1.3;
    for (const [a, b] of porches) {
      const [u0, u1] = [at(a), at(b)].sort((p, q) => p - q), c = (u0 + u1) / 2;
      wall(BLOCK, f, u0, u1, -0.3, 7.6, D1, [window(c, 3, 0, 5.3, { arch: true, deep: 0.9, dull: DARK })]);
      for (const [u, w] of [[u0, -1], [u1, 1]]) { const q = [f.at(u, -0.3, 0), f.at(u, -0.3, D1), f.at(u, 7.6, D1), f.at(u, 7.6, 0)]; s.quad(BLOCK, ...(w < 0 ? q : q.reverse())); }
      k.block(SAND, f, u0 - 0.1, u1 + 0.1, 7.6, 8, 0, D1 + 0.3); k.block(SAND, f, u0, u1, 8, 8.6, 0, D1); if (!far) k.hoop(SAND, f, [c, 3.8], [[1.85, D1], [1.85, D1 + 0.08], [1.55, D1 + 0.08]], phone ? 8 : 18, 0, 0.5);
      for (const q of [-1.1, 1.1]) if (!far) k.pane(GLASS, f, c + q - 0.35, c + q + 0.35, 9, 13, 0.04);
      k.block(SAND, f, u0 + 0.1, u1 - 0.1, 17.4, 18.95, 0, D1 - 0.1); k.block(SAND, f, u0 - 0.35, u1 + 0.35, 19.45, 19.9, 0, D1 + 0.75); k.block(SAND, f, u0, u1, 18.95, 19.45, 0, D1 + 0.1); dentils(f, u0, u1, 19.2, 19.45, D1 + 0.1, D1 + 0.5); if (!far) k.pane(PALE, f, u0 + 0.1, u1 - 0.1, 18, 18.08, D1 - 0.07);
    }
    for (const [u, w, r] of D.high) if (w > 140) column([u, w], r, 8.6, 17.4, "leaf", SAND, PALE);
    for (const [a, b] of gaps) {
      const [u0, u1] = [at(a), at(b)].sort((p, q) => p - q);
      k.block(SAND, f, u0, u1, 5.9, 7.3, 0, 1.05); k.block(SAND, f, u0, u1, 7.3, 7.6, 0, 1.3); triglyphs(f, u0 + 0.4, u1 - 0.4, 6.4, 7, 1.05, 1.1);
      if (far) continue;
      for (const y of [7.7, 8.5]) s.bar(IRON, f.at(u0, y, 1.1), f.at(u1, y, 1.1), 0.05, -0.05);
      const n = phone ? 9 : 34; for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; s.bar(IRON, f.at(u, 7.6, 1.1), f.at(u, 8.5, 1.1), 0.03, -0.03); }
      for (const t of [0.34, 0.66]) k.block(SAND, f, u0 + (u1 - u0) * t - 0.25, u0 + (u1 - u0) * t + 0.25, 7.6, 8.6, 0.9, 1.25);
      frame(PALE, f, u0 + 1.2, u1 - 1.2, 15.75, 17.1, 0.04, 0.12); dentils(f, u0, u1, 19.1, 19.38, 0.18, 0.62);
    }
    for (const [u, w, r] of D.low) if (w > 140) column([u, w], r * 0.95, 0, 5.9, "plain");
  }

  // ------------------------------ the square in front
  const zero = B, drape = (name, ring, lift) => { for (const t of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(...P(p))), [])) for (const q of cells(t.map((i) => P(ring[i])))) for (let i = 1; i + 1 < q.length; i++) { let c = [q[0], q[i], q[i + 1]]; const w = turning(c); if (abs(w) < 2e-4) continue; if (w < 0) c = [c[0], c[2], c[1]]; s.tri(name, ...c.map(([x, y]) => [x, low([x, y]) + lift, -y])); } };
  const statue = (u, v, part, size, facing) => {
    const p = P([u, v]), g = low(p), a = (atan2(E[1], E[0]) * 180) / PI;
    k.square(GRANITE, ...p, [[1.15, g - 0.3], [1.15, g + 0.22]], a); k.square(GRANITE, ...p, [[0.82, g + 0.22], [0.76, g + 1.5]], a); k.square(GRANITE, ...p, [[0.72, g + 1.5], [0.7, g + 3.05]], a);
    if (far) { k.square(BRONZE, ...p, [[0.45, g + 3.5], [0.5, g + 5.6], [0.18, g + 6.7]], a); } k.square(GRANITE, ...p, [[0.6, g + 3.05], [0.58, g + 3.5]], a);
    if (far) return;
    for (const f of sides(plan(box(u - 0.76, u + 0.76, v - 0.76, v + 0.76)))) relief(GRANITE, f, -0.32, 0.32, g + 1.6, g + 2.9, -0.04, (x, y) => 1.1 * stands(x - 0.32, y / 1.3, 3), 0.08);
    k.square(BRONZE, ...p, [[0.52, g + 3.5], [0.52, g + 3.6]], a); bodies.push({ name: BRONZE, part, spot: p, y: g + 3.58, facing, size });
  };
  const toward = atan2(-F[1], -F[0]);
  statue(-54, 5.1, parts.actor, 1.72, toward); statue(52.2, 4.2, parts.composer, 1.72, toward);
  drape(SLABS, D.paved, 0.05); drape(SLABS, D.yard, 0.05);
  if (!far) {
    drape(SETT, D.cars, 0.05); for (const r of D.ends) drape(SLABS, r, 0.05);
    // Pale lines of stone between the parking places.
    for (let u = -82; u < 84; u += 2.6) for (const [a, b] of [[-13, -18], [-19, -24.6], [-26.6, -32]]) if (!(u > -50 && u < -40)) drape(LINE, box(u - 0.12, u + 0.12, a, b), 0.075);
    for (const v of [-18.5, -25.1, -26.2]) drape(LINE, box(-83.5, 83.5, v - 0.12, v + 0.12), 0.075);
    // Clipped hedges in blocks, in two rows with gaps between them.
    for (const bed of D.beds) {
      const us = bed.map((p) => p[0]), vs = bed.map((p) => p[1]), [a, b, c, d] = [min(...us), max(...us), min(...vs) + 0.3, max(...vs) - 0.3]; drape("grass #7d8f4c", box(a, b, c - 0.2, d + 0.2), 0.07);
      const n = round((b - a) / 6.4); for (let i = 0; i < n; i++) for (const [q0, q1, r0, r1] of [[0.02, 0.98, c, c + (d - c) * 0.42], [0.02, 0.4, c + (d - c) * 0.42, d], [0.52, 0.98, c + (d - c) * 0.56, d]]) {
        const L = (b - a) / n, u0 = a + L * (i + q0), u1 = a + L * (i + q1), nu = max(1, round((u1 - u0) / (phone ? 2 : 0.7))), nv = max(1, round((r1 - r0) / (phone ? 2 : 0.7))), top = Array.from({ length: nu + 1 }, (_, x) => Array.from({ length: nv + 1 }, (_, y) => { const p = [u0 + ((u1 - u0) * x) / nu, r0 + ((r1 - r0) * y) / nv]; return [...p, low(P(p)) + between(0.85, 1.05)]; }));
        for (let x = 0; x < nu; x++) for (let y = 0; y < nv; y++) sky(pick(LEAF), top[x][y], top[x + 1][y], top[x + 1][y + 1], top[x][y + 1]);
        block(LEAF[2], box(u0, u1, r0, r1), low(P([u0, r0])) - 0.2, low(P([u0, r0])) + 0.88, { cap: false });
      }
    }
    // Bollards, and small cypresses in stone tubs by the entrance.
    for (const line of D.posts) for (let i = 0; i + 1 < line.length; i++) { const l = hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), n = max(1, round(l / (phone ? 3.4 : 1.7))); for (let j = 0; j < n; j++) { const p = P(mix(line[i], line[i + 1], j / n)), z = low(p); k.turned(IRON, ...p, [[0.09, z], [0.06, z + 0.3], [0.055, z + 0.8], [0.08, z + 0.86], [0.02, z + 0.98]], phone ? 4 : 6); } }
    for (const u of [-19.6, -16.9, -14.2, -11.9, -9, 8.7, 11.7, 14, 16.7, 19.4]) { const p = P([u, -1.6]), z = low(p); k.square("stone #b7b0a2", ...p, [[0.34, z], [0.4, z + 0.62]], 34.7); k.turned(LEAF[2], ...p, [[0.2, z + 0.62], [0.36, z + 1], [0.28, z + 1.7], [0.05, z + 2.6]], phone ? 5 : 8); }
  }
  k.lower(-zero); for (const b of bodies) b.y += zero;
  return { m, bodies };
}

// ---------------------------------------------------------------- the ground's own cells
const clip = (ring, f) => { const out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = f(p), b = f(q); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.map((v, j) => v + ((q[j] - v) * a) / (a - b))); }); return out; };
const CELL = (2 * hills.half) / (hills.across - 1) / (hills.fine?.across ?? 1);
/** Cuts a flat shape along the ground's cells, so what lies on the ground bends where it does. */
function cells(three) {
  const cx = ([x]) => (x + hills.half) / CELL, cy = ([, y]) => (hills.half - y) / CELL, c = three.map(cx), r = three.map(cy), out = [];
  for (let i = floor(min(...c)); i <= floor(max(...c)); i++) for (let j = floor(min(...r)); j <= floor(max(...r)); j++) {
    let ring = three;
    for (const f of [(p) => cx(p) - i, (p) => i + 1 - cx(p), (p) => cy(p) - j, (p) => j + 1 - cy(p)]) if (ring.length) ring = clip(ring, f);
    if (ring.length < 3) continue;
    const across = (p) => cx(p) - i + cy(p) - j - 1;
    for (const f of [across, (p) => -across(p)]) { const piece = clip(ring, f); if (piece.length > 2) out.push(piece); }
  }
  return out;
}

// ---------------------------------------------------------------- on the map
const figures = async (error) => Object.fromEntries(await Promise.all(Object.entries(shapes).map(async ([n, p]) => [n, await simple(p, error)])));
const fine = await figures(0.006), coarse = { ...(await figures(0.03)), phone: true };
console.log("Figures:", Object.entries(fine).map(([n, p]) => `${n} ${p.index.length / 3}/${coarse[n].index.length / 3}`).join(", "));
const id = "teatr-wielki-warsaw", building = "r3860382", json = (f) => read(`${folder}${f}`), place = json("place.json");
const draw = (...a) => { seed = 5; return theatre(...a); }, drawn = draw(false, fine), full = soupOf(drawn), { corners, faces } = await lightShape(soupOf(draw(true, coarse))), scene = json("scene.json"), outlines = outlinesOf(scene);
if (!outlines.has(building)) outlines.set(building, []);
const made = {
  id, name: "Teatr Wielki", building, by: "pablo-mano", at: drawn.m.at, source: "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/warsaw-teatr-wielki.mjs", license: "ODbL-1.0", near: true, replaces: ["r14107848"].filter((r) => outlines.has(r)),
  notes: "Designed by Antonio Corazzi and rebuilt after the war by Bohdan Pniewski. The quadriga is by Adam Myjak and Antoni Pastwa, and the statues of Wojciech Bogusławski and Stanisław Moniuszko are by Jan Szczepkowski. Outlines and columns are from OpenStreetMap in December 2026, and the heights of the roofs from GUGiK's surface model of 2025. Windows, reliefs, figures, hedges and paving are drawn by eye from openly licensed photos on Wikimedia Commons, so their sizes and poses are estimated.",
  corners, faces,
};
const bad = checkModel(made, `${id}.json`, { center: place.center, reach: scene.reach, outlines });
if (bad.length) throw new Error(bad.join("\n"));
const near = await packNear(full, await sheetOf([])), small = soupOf(draw(false, coarse)), phone = await packNear(small, await sheetOf([]));
writeFileSync(`${folder}near/${id}.bin`, near.full); writeFileSync(`${folder}near/${id}-small.bin`, phone.small);
saveModel(folder, made);
writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, made, place.center)));
console.log(`${made.name}: ${full.kind.length} triangles drawn, ${near.faces} kept, ${round(near.full.length / 1024)} KB, on a phone ${small.kind.length} drawn, ${phone.smallFaces} kept and ${round(phone.small.length / 1024)} KB, from far away ${faces.reduce((n, f) => n + (f.length - 2) / 3, 0)}`);
