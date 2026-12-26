// Four landmarks of Koh Samui: the Big Buddha, the Guanyin and the laughing Buddha of Wat Plai Laem, and the pagoda at Laem Sor.
// Drawn by eye from openly licensed photos on Wikimedia Commons, so the poses, the colors and most sizes are estimates. In meters, y up.
//   node site/scripts/art/samui.mjs buddha buddha.glb      (or guanyin, budai, pagoda)
import { writeFileSync } from "node:fs";
import { abs, ball, cos, egg, hypot, join, lighten, max, mesh, min, PI, rod, sin } from "./sculpt.mjs";
import { cross, glb, plus, rect, round, shape, unit } from "./tools.mjs";

const GOLD = "gold #cfa444", s = shape(), smooth = new Map();
/** A thick line through points, each [x, y, z, half its thickness]. */
const tube = (points, k = 0.4) => (x, y, z) => { let d = 99; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; d = join(d, rod(x, y, z, a, b, a[3], b[3]), k); } return d; };
/** Adds a sculpted part, with smooth shading. Gives back its corners and directions. */
async function part(m, f, bounds, cell, error = cell * 0.12) {
  const raw = mesh(f, bounds, cell), light = await lighten({ ...raw, name: "part", color: Array.from({ length: raw.position.length / 3 }, () => [1, 1, 1]) }, error);
  if (!s.sets.has(m)) s.sets.set(m, []);
  if (!smooth.has(m)) smooth.set(m, []);
  const p = s.sets.get(m), n = smooth.get(m);
  for (const i of light.index) for (let k = 0; k < 3; k++) { p.push(light.position[i * 3 + k]); n.push(light.normal[i * 3 + k]); }
  return raw;
}
/** An egg-shaped bead, with a flat-shaded skin. */
const bead = (m, [x, y, z], [a, b, c], n = 12, rows = 6) => s.skin(m, Array.from({ length: rows + 1 }, (_, i) => { const t = -PI / 2 + (i / rows) * PI, r = max(cos(t), 0.02); return round(1, 0, n).map(([u, , w]) => [x + u * r * a, y + sin(t) * b, z + w * r * c]); }), { base: true });
/** Gold leaves printed on a robe: one small diamond in each cell of a grid that wraps around the figure. */
function print(m, raw, { row, size, from = -9, to = 99, lift = 0.03 }) {
  const best = new Map();
  for (let i = 0; i < raw.position.length; i += 3) {
    const p = raw.position.slice(i, i + 3), n = raw.normal.slice(i, i + 3);
    if (p[1] < from || p[1] > to || n[1] < -0.6) continue;
    const j = Math.round(p[1] / row), flat = abs(n[1]) > 0.8, u = (flat ? p[0] : (Math.atan2(p[0], p[2]) * hypot(p[0], p[2])) || 0) / row + (j % 2) / 2, w = flat ? Math.round(p[2] / row) : 0, k = Math.round(u), off = hypot(u - k, p[1] / row - j), key = `${j},${k},${w},${flat},${p[2] > 0}`;
    if (!best.has(key) || best.get(key)[0] > off) best.set(key, [off, p, n]);
  }
  for (const [, p, n] of best.values()) {
    const c = plus(p, n, lift), side = unit(cross(abs(n[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], n)), up = cross(n, side);
    s.quad(m, plus(c, up, -size), plus(c, side, size * 0.62), plus(c, up, size), plus(c, side, -size * 0.62));
  }
}
/** A ring of lotus petals. */
const petals = (colors, r, y, h, n, lean = 0.15) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, w = (PI * r) / n, d = [cos(a), 0, sin(a)], t = [-sin(a), 0, cos(a)], at = (o, u, v) => plus(plus([0, y + v * h, 0], d, r + o), t, u * w); const m = colors[i % colors.length], k = [at(0.05, -0.8, 0), at(0.05, 0.8, 0), at(lean + 0.12, 1, 0.45), at(lean, 0.55, 0.8), at(lean - 0.05, 0, 1), at(lean, -0.55, 0.8), at(lean + 0.12, -1, 0.45)], mid = at(lean + 0.3, 0, 0.4); k.forEach((p, j) => s.tri(m, mid, k[(j + 1) % k.length], p)); } };
const drum = (m, list, n = 40, x = 0, z = 0) => s.skin(m, list.map(([y, r]) => round(r, y, n, x, z)));
const both = (f) => (x, y, z) => f(abs(x), y, z);
const tall = () => { let h = -99, n = 0; for (const p of s.sets.values()) { n += p.length / 9; for (let i = 1; i < p.length; i += 3) h = max(h, p[i]); } return [n, h]; };
/** Turns the figure and its smooth directions together, facing a compass bearing. */
let normals;
const face = (bearing) => { s.turn(180 - bearing); const n = shape(); for (const [m, list] of smooth) n.sets.set(m, list); n.turn(180 - bearing); normals = n.sets; };
/** Flat parts that share a material with a smooth one need their own directions. */
const finish = () => { for (const [m, n] of normals ?? []) { const p = s.sets.get(m); for (let i = n.length; i < p.length; i += 9) { const a = p.slice(i, i + 3), b = p.slice(i + 3, i + 6), c = p.slice(i + 6, i + 9), d = unit(cross(plus(b, a, -1), plus(c, a, -1))); n.push(...d, ...d, ...d); } } return { sets: s.sets, normals }; };

async function buddha() {
  // The figure is 12 m tall. It sits on a lotus, on a terrace inside a gallery that is open to the east.
  const DECK = 3.5, FOOT = DECK + 2.1, B = FOOT + 1.9;
  const at = (f) => (x, y, z) => f(x, y - B, z);
  const body = (x, y, z) => {
    const u = abs(x);
    let d = join(egg(x, y - 0.85, z - 0.7, 4.7, 0.95, 2.5), egg(u - 3.6, y - 0.9, z - 0.9, 1.5, 0.85, 1.5), 0.5);
    d = join(d, rod(x, y, z, [-2.6, 1.45, 2.3], [2.4, 1.5, 2.5], 0.6, 0.5), 0.35);
    d = join(d, egg(x, y - 2.6, z + 0.35, 1.75, 2.3, 1.25), 0.6);
    d = join(d, egg(x, y - 4.3, z + 0.35, 2.25, 1.5, 1.3), 0.6);
    d = join(d, rod(u, y, z, [0, 5.05, -0.4], [2.1, 4.75, -0.35], 0.75, 0.72), 0.4);
    // His right hand reaches down over the knee, and the left rests in his lap.
    const right = tube([[-2.5, 4.7, -0.3, 0.68], [-3.0, 2.7, 0.2, 0.52], [-2.75, 1.75, 2.2, 0.38], [-2.7, 0.7, 3.2, 0.24]], 0.25), left = tube([[2.5, 4.7, -0.3, 0.68], [2.95, 2.6, 0.2, 0.52], [1.6, 2.05, 2.2, 0.38], [-0.3, 2.0, 2.6, 0.26]], 0.25);
    d = join(d, min(right(x, y, z), left(x, y, z)), 0.25);
    // The robe's edge, from the left shoulder across the chest.
    d = join(d, tube([[1.9, 5.2, 0.35, 0.16], [1, 4.7, 0.88, 0.16], [0, 4, 0.97, 0.16], [-1, 3.2, 0.7, 0.16], [-1.6, 2.6, 0.3, 0.16]], 0.1)(x, y, z), 0.12);
    d = join(d, rod(x, y, z, [0, 5.2, -0.3], [0, 6.8, -0.15], 0.72, 0.66), 0.3);
    let head = join(egg(x, y - 7.75, z, 1.02, 1.35, 1.1), egg(x, y - 7.1, z - 0.1, 0.78, 0.65, 0.8), 0.3);
    head = join(head, rod(x, y, z, [0, 7.95, 1.02], [0, 7.45, 1.2], 0.1, 0.17), 0.12);
    head = join(head, rod(u, y, z, [0.06, 7.12, 1.0], [0.24, 7.16, 0.94], 0.09, 0.05), 0.06);
    head = join(head, egg(u - 0.4, y - 7.85, z - 0.93, 0.25, 0.08, 0.12), 0.06);
    head = min(head, rod(u, y, z, [1.06, 8.15, -0.05], [1.12, 6.85, 0], 0.13, 0.17));
    // Rows of small curls, the bump on top and the flame above it.
    const curls = 0.045 * sin(x * 16) * sin(y * 16) * cos(z * 16);
    head = join(head, max(egg(x, y - 8.15, z + 0.12, 1.12, 1.2, 1.14), 0.25 * (z - 0.62) + 8.15 - y - 0.1) - curls, 0.05);
    head = join(head, egg(x, y - 9.3, z, 0.62, 0.55, 0.62) - curls, 0.2);
    return join(join(d, head, 0.15), rod(x, y, z, [0, 9.7, 0], [0, 11.95, 0], 0.32, 0.05), 0.2);
  };
  await part(GOLD, at(body), [-5.8, B - 0.4, -2.6, 5.8, B + 12.3, 4.2], 0.1, 0.008);
  // The lotus, in rings of petals.
  drum("paint #2f7f6a", [[FOOT, 5.4], [FOOT + 0.35, 5.45], [FOOT + 0.7, 4.9], [FOOT + 1.1, 4.9], [B, 5.3], [B + 0.12, 5.2]], 48);
  petals(["paint #b03a78", "paint #cf6f9f"], 4.95, FOOT + 1.05, 0.9, 30, 0.45); petals([GOLD, "paint #b03a78"], 5.35, FOOT + 0.15, 0.6, 34, 0.1);
  drum("stone #e6e0d2", [[DECK, 6.3], [DECK + 1.8, 6.1], [DECK + 1.85, 6.3], [FOOT, 6.3]], 48);
  // The wheel of the law behind his head, with 16 spokes, and two serpents rising beside him.
  const W = "metal #7a5a2a", Y = B + 8.3, Z = -1.75, ring = (m, r0, r1, z0, z1, n = 56) => { const c = (r, z) => Array.from({ length: n + 1 }, (_, i) => [r * cos((i / n) * 2 * PI), Y + r * sin((i / n) * 2 * PI), z]); const a = c(r0, z1), b = c(r1, z1), d = c(r1, z0), e = c(r0, z0); for (let i = 0; i < n; i++) { s.quad(m, a[i], b[i], b[i + 1], a[i + 1]); s.quad(m, b[i], d[i], d[i + 1], b[i + 1]); s.quad(m, d[i], e[i], e[i + 1], d[i + 1]); s.quad(m, e[i], a[i], a[i + 1], e[i + 1]); } };
  ring(W, 3.15, 3.75, Z - 0.14, Z + 0.14); ring(GOLD, 3.3, 3.6, Z + 0.1, Z + 0.2); ring(W, 1.0, 1.5, Z - 0.12, Z + 0.12, 32);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * PI, p = (r) => [r * cos(a), Y + r * sin(a), Z]; s.bar(W, p(1.4), p(3.2), 0.2, 0.2); bead(W, p(2.35), [0.24, 0.24, 0.15], 8, 4); }
  for (let i = 0; i < 28; i++) { const a = ((i + 0.5) / 28) * 2 * PI; bead(W, [3.82 * cos(a), Y + 3.82 * sin(a), Z], [0.14, 0.14, 0.1], 6, 3); }
  s.bar(W, [0, B, Z], [0, Y - 3.2, Z], 0.5, 0.4);
  await part(W, both(at(tube([[2.4, 3.4, -1.6, 0.3], [4.0, 3.5, -1.5, 0.34], [5.3, 4.4, -1.4, 0.3], [5.9, 5.6, -1.4, 0.2], [6.3, 6.2, -1.4, 0.05]], 0.3))), [-6.8, B + 2.6, -2.3, 6.8, B + 6.7, -0.8], 0.12);
  face(90);
  // The gallery follows its outline on the map: east, up, south.
  const WALL = "paint #eee6d6", ROOF = "tile #a8432c", DARK = "paint #7d2b22";
  s.box("stone #d8d1c2", -4.9, 0.4, 35, 36.4, -1.5, DECK);
  const wing = (x0, x1, z0, z1, inner) => {
    const long = x1 - x0 > z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, E = DECK + 2.8, T = DECK + 4.4, o = 0.7;
    // A back wall outside, and posts toward the court.
    if (long) s.box(WALL, cx, inner > 0 ? z0 + 0.15 : z1 - 0.15, w, 0.3, DECK, E); else s.box(WALL, inner > 0 ? x0 + 0.15 : x1 - 0.15, cz, 0.3, d, DECK, E);
    const n = Math.round((long ? w : d) / 3);
    for (let i = 0; i <= n; i++) { const t = i / n; if (long) s.box(WALL, x0 + 0.2 + (w - 0.4) * t, inner > 0 ? z1 - 0.2 : z0 + 0.2, 0.3, 0.3, DECK, E); else s.box(WALL, inner > 0 ? x1 - 0.2 : x0 + 0.2, z0 + 0.2 + (d - 0.4) * t, 0.3, 0.3, DECK, E); }
    const base = rect(cx, cz, w + 2 * o, d + 2 * o, E), low = base.map(([x, y, z]) => [x, y - 0.18, z]), a = long ? [x0 - o, T, cz] : [cx, T, z1 + o], b = long ? [x1 + o, T, cz] : [cx, T, z0 - o];
    s.skin(DARK, [low, base], { base: true });
    if (long) { s.quad(ROOF, base[0], base[1], b, a); s.quad(ROOF, base[2], base[3], a, b); s.tri(WALL, base[1], base[2], b); s.tri(WALL, base[3], base[0], a); }
    else { s.quad(ROOF, base[1], base[2], b, a); s.quad(ROOF, base[3], base[0], a, b); s.tri(WALL, base[0], base[1], a); s.tri(WALL, base[2], base[3], b); }
    s.bar(GOLD, a, b, 0.22); for (const [p, k] of [[a, -1], [b, 1]]) s.bar(GOLD, p, plus(p, long ? [k * 0.3, 1.1, 0] : [0, 1.1, -k * 0.3]), 0.16);
  };
  wing(-22, 12.4, 13, 17.7, -1); wing(-22, 12.4, -17.6, -12.6, 1); wing(-22, -17, -12.6, 13, 1);
  // The stairs down to the east, between two serpents.
  const STEPS = 22, RUN = 9; for (let i = 0; i < STEPS; i++) { const top = DECK * (1 - i / STEPS); s.box("stone #cfc7b6", 12.6 + ((i + 0.5) * RUN) / STEPS, 0, RUN / STEPS, 6, -1.5, top); }
  for (const k of [-3.3, 3.3]) { const p = Array.from({ length: 25 }, (_, i) => [12.4 + (i * (RUN + 0.6)) / 24, DECK * (1 - i / 25) + 0.75 + 0.28 * sin(i * 0.95), k]); p.slice(1).forEach((q, i) => s.bar(i % 2 ? "paint #2f8a63" : "paint #3b9a74", p[i], q, 0.5, 0.6)); const h = p.at(-1); for (let j = -2; j <= 2; j++) s.bar(j % 2 ? GOLD : "paint #2f8a63", h, plus(h, [0.5, 1.7 - abs(j) * 0.25, j * 0.34]), 0.3); s.box("stone #e6e0d2", 12.5 + RUN / 2, k, RUN, 0.4, -1.5, 0.3); }
}

async function guanyin() {
  // About 20 m tall with her crown. She sits on a lotus above a blue drum, with one leg down and a green dragon at her feet.
  const SKIN = "paint #efe6dd", ROBE = "paint #ece3cb", HAIR = "paint #22252b", NAVY = "paint #1f2f6b", GREEN = "paint #3f9a4a", PINK = "paint #d9748c";
  const lap = (x, y, z) => {
    const u = abs(x);
    let d = join(egg(x, y - 6.3, z - 0.7, 5.6, 1.25, 3.0), egg(u - 4.4, y - 6.4, z - 0.9, 1.8, 1.15, 1.9), 0.6);
    d = join(d, egg(x, y - 9.4, z + 0.4, 2.35, 3.6, 1.6), 0.8);
    d = join(d, egg(x, y - 12.0, z + 0.4, 2.9, 1.8, 1.65), 0.7);
    d = join(d, rod(u, y, z, [0, 13.1, -0.4], [2.7, 12.7, -0.4], 0.8, 1.05), 0.5);
    // Her left leg hangs down under the robe.
    return join(d, tube([[3.4, 6.2, 1.2, 1.3], [4.6, 5.6, 2.9, 1.35], [4.5, 3.4, 3.7, 1.5], [4.7, 1.9, 3.9, 1.45]], 0.9)(x, y, z), 0.8);
  };
  const robe = await part(ROBE, lap, [-7, 0.2, -3.2, 7, 14.6, 6], 0.13, 0.012);
  print(GOLD, robe, { row: 0.42, size: 0.17 });
  let flesh = both(tube([[2.95, 12.4, 0.1, 0.72], [3.0, 9.7, 1.3, 0.55], [0.3, 11.0, 2.7, 0.33]], 0.25));
  const parts = [flesh, tube([[0, 10.9, 2.7, 0.36], [0, 12.4, 2.55, 0.14]]), both(tube([[2.8, 11.2, 0.2, 0.62], [2.75, 8.4, 1.6, 0.5], [0.8, 7.5, 3.1, 0.36], [0.2, 7.5, 3.3, 0.24]], 0.25)), both(tube([[2.5, 13.3, -0.7, 0.68], [3.6, 17.0, -0.7, 0.5], [1.5, 18.6, -0.5, 0.33], [0.6, 18.5, -0.3, 0.2]], 0.25))];
  // Six more hands on each side, spread like a fan.
  const HANDS = [[5.6, 16.9], [7.0, 15.0], [7.7, 12.8], [7.8, 10.6], [7.3, 9.2], [6.5, 8.3]], fan = HANDS.map(([x, y], i) => { const from = [2.3, 12.6 - i * 0.62, -1.0 - (i % 2) * 0.35], elbow = [2.3 + (x - 2.3) * 0.55, (from[1] + y) / 2 - 0.75, -0.9]; return [[...from, 0.62], [...elbow, 0.48], [x * 0.93, y - 0.35, -0.3, 0.3], [x, y, -0.1, 0.34]]; });
  parts.push(...fan.map((p) => both(tube(p, 0.25))));
  const head = (x, y, z) => { const u = abs(x); let d = join(egg(x, y - 15.7, z - 0.1, 1.08, 1.5, 1.12), egg(x, y - 14.9, z - 0.3, 0.75, 0.6, 0.75), 0.3); d = join(d, rod(x, y, z, [0, 16.0, 1.15], [0, 15.4, 1.35], 0.09, 0.17), 0.12); d = join(d, rod(x, y, z, [0, 13.2, -0.2], [0, 14.9, 0], 0.85, 0.7), 0.3); return min(d, rod(u, y, z, [1.12, 16, -0.1], [1.15, 14.7, -0.05], 0.13, 0.17)); };
  parts.push(head, tube([[4.7, 0.7, 4.0, 0.6], [4.8, 0.35, 5.7, 0.32]]), tube([[-0.2, 6.6, 3.5, 0.45], [1.7, 6.7, 4.1, 0.38]]));
  await part(SKIN, (x, y, z) => { let d = 99; for (const f of parts) d = min(d, f(x, y, z)); return d; }, [-8.6, 0, -2.2, 8.6, 19.3, 6.3], 0.11, 0.01);
  await part(HAIR, (x, y, z) => join(max(egg(x, y - 16.0, z + 0.25, 1.28, 1.6, 1.2), 0.5 * (z - 0.55) + (15.9 - y) * 0.6), egg(x, y - 17.8, z, 0.72, 0.95, 0.72), 0.2), [-1.6, 14, -1.8, 1.6, 19.1, 1.6], 0.1, 0.01);
  await part(ROBE, both(tube([[1.25, 16.2, -0.5, 0.2], [1.45, 14.6, -0.35, 0.3], [1.8, 13.4, 0.1, 0.4]])), [-2.5, 12.6, -1.4, 2.5, 16.8, 0.9], 0.12);
  // Face, crown, bracelets, vase and what the hands hold.
  for (const k of [-1, 1]) { bead(HAIR, [k * 0.42, 15.95, 1.08], [0.24, 0.07, 0.1], 8, 4); s.bar(HAIR, [k * 0.18, 16.25, 1.13], [k * 0.7, 16.32, 0.92], 0.07); }
  bead("paint #b3262e", [0, 15.0, 1.12], [0.3, 0.12, 0.12], 10, 4); bead("paint #b3262e", [0, 16.45, 1.13], [0.07, 0.07, 0.06], 6, 3);
  drum(GOLD, [[18.3, 0.75], [18.55, 0.95], [18.7, 0.7], [18.95, 0.78], [19.1, 0.5], [19.35, 0.42], [19.6, 0.16], [20, 0.02]], 20); bead(GOLD, [0, 17.4, 0.75], [0.4, 0.55, 0.15], 10, 5);
  drum(GOLD, [[7.1, 0.5], [7.6, 0.75], [8.3, 0.72], [9, 0.35], [9.5, 0.3], [9.75, 0.48]].map(([y, r]) => [y, r]), 20, 0, 3.4);
  const band = (a, b, r) => { for (const k of [-1, 1]) for (const t of [0.7, 0.8]) { const p = a.map((v, i) => v + (b[i] - v) * t), d = unit(plus(b, a, -1)); s.bar(GOLD, [k * p[0], p[1], p[2]], [k * (p[0] + d[0] * 0.14), p[1] + d[1] * 0.14, p[2] + d[2] * 0.14], r); } };
  for (const p of fan) band(p[1].slice(0, 3), p[2].slice(0, 3), 0.82); band([3.6, 17.0, -0.7], [1.5, 18.6, -0.5], 0.86); band([3.0, 9.7, 1.3], [0.3, 11, 2.7], 0.9); band([2.75, 8.4, 1.6], [0.8, 7.5, 3.1], 0.92);
  HANDS.forEach(([x, y], i) => { for (const k of [-1, 1]) { const m = [["paint #8c2430", 0.42], [GOLD, 0.6], [GOLD, 0.5], [PINK, 0.4], [GOLD, 0.45], ["paint #8c2430", 0.32]][(i + (k > 0 ? 1 : 0)) % 6]; bead(m[0], [k * (x + 0.25), y + 0.6, 0], [m[1], m[1], 0.14 + (m[1] < 0.45 ? 0.2 : 0)], 14, 6); } });
  drum(PINK, [[4.1, 4.9], [4.5, 5.15], [5.3, 5.0]], 48); petals([PINK, "paint #c04f6e"], 5.1, 4.15, 1.1, 30, 0.2);
  drum(NAVY, [[0.2, 4.9], [1.4, 4.5], [3.2, 4.5], [4.1, 4.8]], 48); drum("stone #8f8c86", [[-0.2, 9.4], [0.3, 9.4], [0.32, 9.2]], 8);
  // The dragon: a long body around the drum, and an open mouth.
  await part(GREEN, (x, y, z) => { let d = tube([[5.6, 0.9, -2.6, 0.5], [6.1, 1.5, 0.4, 0.75], [4.4, 0.9, 4.9, 0.8], [2.2, 1.0, 5.2, 0.85], [0.4, 2.0, 5.3, 0.85], [-0.6, 3.1, 5.6, 0.95], [-2.4, 3.5, 6.3, 0.6]], 0.5)(x, y, z); d = join(d, rod(x, y, z, [-0.6, 2.3, 5.9], [-2.3, 2.1, 6.5], 0.5, 0.3), 0.2); d = min(d, tube([[-5.4, 0.8, -2, 0.6], [-5.7, 1.4, 1, 0.7], [-4.6, 0.8, 3.9, 0.6], [-3, 0.7, 5.2, 0.3]])(x, y, z)); return d - 0.03 * sin(x * 9) * sin(y * 9) * sin(z * 9); }, [-6.8, -0.1, -3.4, 7.2, 4.8, 7.2], 0.13);
  for (const k of [-0.45, 0.45]) { bead("paint #f1e9c9", [-1.2, 3.95, 5.9 + k * 1.3], [0.2, 0.22, 0.14], 8, 4); s.bar("paint #2c3a30", [-0.4, 3.8, 5.5 + k], [1.7, 4.0, 5.4 + k * 1.6], 0.2); }
  for (let i = 0; i < 6; i++) s.bar("paint #f1e9c9", [-1.3 - i * 0.2, 2.98, 6.55], [-1.3 - i * 0.2, 2.68, 6.6], 0.1);
  // Two attendants in green on small lotuses.
  for (const k of [-1, 1]) { const x = k * 4.9, z = 6.2; drum(PINK, [[0.3, 0.9], [0.7, 1]], 16, x, z); drum(k < 0 ? GREEN : "paint #9a9a3c", [[0.7, 0.75], [2, 0.55], [2.9, 0.5], [3.7, 0.62], [4, 0.3]], 16, x, z); bead(SKIN, [x, 4.45, z], [0.36, 0.48, 0.38], 12, 6); bead(HAIR, [x, 4.75, z - 0.1], [0.38, 0.35, 0.38], 12, 6); bead(SKIN, [x, 3.4, z + 0.55], [0.2, 0.4, 0.25], 8, 4); }
  face(297);
}

async function budai() {
  // The laughing Buddha, about 20 m tall with the fan behind his head. One knee is up, and he holds a jar and a string of beads.
  const SKIN = "paint #ece0cf", RED = "paint #c0432f", LOTUS = "paint #f0dfe0", F = 4.2;
  const robe = await part(RED, (x, y, z) => {
    let d = join(egg(x, y - 5.6, z - 0.6, 5.3, 1.7, 3.6), egg(x + 4, y - 5.7, z - 1.6, 1.9, 1.5, 2.1), 0.7);
    d = join(d, egg(x, y - 9.2, z + 1.6, 4.3, 5.4, 1.9), 0.8);
    d = join(d, tube([[2.6, 5.6, 0.6, 1.5], [3.3, 9.0, 3.1, 1.25], [2.9, 5.0, 4.1, 1.15]], 0.5)(x, y, z), 0.6);
    d = join(d, tube([[4.1, 12.2, -0.5, 1.35], [4.4, 9.6, 0.6, 1.5], [4.6, 6.4, -0.3, 1.5]], 0.6)(x, y, z), 0.6);
    return join(d, tube([[-4.0, 11.6, -0.8, 1.0], [-4.3, 8, -0.6, 1.3]], 0.6)(x, y, z), 0.6);
  }, [-6.8, 3.6, -4.2, 6.8, 15.2, 6], 0.13, 0.012);
  print(GOLD, robe, { row: 0.62, size: 0.2 });
  const flesh = (x, y, z) => {
    const u = abs(x);
    let d = join(egg(x, y - 8.9, z - 0.7, 3.75, 3.3, 3.2), egg(x, y - 12.1, z - 0.1, 3.7, 2.1, 2.4), 0.7);
    d = join(d, egg(u - 1.6, y - 11.7, z - 1.7, 1.5, 0.95, 0.9), 0.4);
    d = join(d, rod(u, y, z, [0, 13.4, -0.4], [3.2, 12.9, -0.4], 1.1, 1.3), 0.6);
    d = max(d, 0.35 - hypot(x, y - 8.1, (z - 3.95) * 0.7));
    d = join(d, tube([[-3.9, 12.4, -0.2, 1.1], [-4.7, 9.6, 1.0, 0.95], [-4.3, 7.8, 3.3, 0.7], [-4.2, 7.7, 4.0, 0.6]], 0.4)(x, y, z), 0.3);
    d = join(d, tube([[4.6, 10.2, 1.2, 0.8], [3.4, 10.7, 3.4, 0.65], [3.3, 10.4, 4.2, 0.55]], 0.4)(x, y, z), 0.2);
    let h = join(egg(x, y - 15.8, z - 0.4, 1.7, 1.75, 1.7), egg(x, y - 14.9, z - 0.7, 1.65, 1.05, 1.45), 0.4);
    h = join(h, egg(u - 0.85, y - 15.2, z - 1.7, 0.55, 0.5, 0.5), 0.3); h = join(h, egg(x, y - 15.5, z - 2.15, 0.35, 0.32, 0.35), 0.15);
    h = join(h, rod(u, y, z, [1.75, 16.2, 0.1], [1.95, 13.9, 0.4], 0.28, 0.36), 0.1);
    d = min(join(d, h, 0.25), rod(x, y, z, [2.9, 4.65, 4.6], [2.5, 4.55, 6.2], 0.65, 0.42));
    return min(d, rod(x, y, z, [-0.6, 4.9, 4.2], [-0.9, 5.9, 4.9], 0.75, 0.55));
  };
  await part(SKIN, flesh, [-6.2, 3.9, -3, 6.2, 18, 7], 0.12, 0.011);
  for (const k of [-1, 1]) { bead("paint #2a2a30", [k * 0.62, 16.0, 2.0], [0.3, 0.09, 0.12], 10, 4); s.bar("paint #3b4a63", [k * 0.3, 16.38, 2.02], [k * 1.05, 16.42, 1.72], 0.1); }
  bead("paint #a51f28", [0, 14.75, 2.1], [0.62, 0.22, 0.14], 14, 5); bead("paint #f6f2ea", [0, 14.86, 2.18], [0.45, 0.07, 0.1], 10, 4);
  drum("paint #31508f", [[8.3, 0.5], [8.7, 1.05], [9.4, 1.1], [9.9, 0.6], [10.3, 0.5]], 20, -4.2, 4.0); drum("paint #a03040", [[10.3, 0.5], [10.8, 0.85], [10.85, 0.6]], 20, -4.2, 4.0);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 2 * PI; bead("paint #2d3044", [3.4 + 0.75 * sin(a), 8.8 + 1.6 * cos(a), 4.75], [0.2, 0.2, 0.2], 8, 4); }
  // The fan.
  const Y = 16.9, R = 3.0, Z = -1.3, n = 40, at = (r, i, z) => { const a = (i / n) * 2 * PI; return [r * cos(a), Y + r * sin(a), z]; };
  for (let i = 0; i < n; i++) { const dip = (j) => (j % 1 ? 0.2 : 0); s.tri(GOLD, [0, Y, Z + 0.25], at(R, i, Z + dip(i)), at(R, i + 1, Z)); s.tri(GOLD, [0, Y, Z - 0.1], at(R, i + 1, Z - 0.12), at(R, i, Z - 0.12)); s.quad("paint #9c3a26", at(R, i, Z - 0.12), at(R, i + 1, Z - 0.12), at(R, i + 1, Z), at(R, i, Z)); s.bar("paint #9c3a26", [0, Y, Z + 0.27], at(R, i, Z + 0.03), 0.06); bead(GOLD, at(R, i + 0.5, Z - 0.05), [0.24, 0.24, 0.07], 8, 3); }
  s.bar("paint #9c3a26", [0, 9, -1.6], [0, Y, Z - 0.15], 0.35);
  drum("paint #5fae6b", [[F - 0.35, 5.6], [F, 5.9], [F + 0.2, 5.6]], 48); petals([LOTUS, "paint #e2b6bf"], 5.45, 2.3, 1.75, 26, 0.6); drum(LOTUS, [[2.2, 5.3], [F - 0.35, 5.6]], 48);
  drum("paint #efe9da", [[-0.2, 5.9], [0.3, 5.9], [0.35, 5.4], [1.9, 5.4], [1.95, 5.8], [2.2, 5.8]], 48); for (const y of [0.3, 1.2, 1.95]) drum(GOLD, [[y, 5.86], [y + 0.14, 5.92], [y + 0.16, 5.8]], 48);
  face(297);
}

function pagoda() {
  // About 24 m tall, covered in small yellow tiles, by the sea. Every size here was measured on a photo, from the width of its foot on the map.
  const T = "paint #c4973a", D = "paint #a87d2b", G = 1.4;
  /** A square with two steps in every corner. */
  const redent = (h, y, k = 0.1) => { const a = h * (1 - 2 * k), b = h * (1 - k), q = [[a, h], [b, b], [h, a]], pts = []; for (let i = 0; i < 4; i++) { const c = [1, 0, -1, 0][i], e = [0, 1, 0, -1][i], corner = [[q[2][0], q[2][1]], [q[1][0], q[2][1]], [q[1][0], q[1][1]], [q[0][0], q[1][1]], [q[0][0], q[0][1]]]; for (const [u, v] of corner) pts.push([u * c - v * e, y + G, -(u * e + v * c)]); } return pts; };
  const tier = (m, list, k) => s.skin(m, list.map(([y, h]) => redent(h, y, k)));
  s.box("stone #7f7d78", 0, 0, 15, 15, -0.6, 0.7); s.box("stone #8f8d87", 0, 0, 11.6, 11.6, 0.7, G);
  tier(T, [[0, 4.65], [0.35, 4.65], [0.4, 4.45], [0.75, 4.4], [0.8, 4.65], [1.03, 4.65]], 0.06);
  tier(T, [[1.03, 3.75], [1.3, 3.7], [1.35, 3.44], [2.9, 3.4], [3.0, 3.6], [3.12, 3.62], [3.2, 3.84], [3.55, 3.86], [3.6, 3.7], [3.83, 3.7]]);
  tier(T, [[3.83, 3.2], [4.05, 3.18], [4.11, 2.96], [6.1, 2.9], [6.2, 3.05], [6.35, 3.06], [6.45, 3.16], [6.8, 3.18], [6.85, 3.0], [7.05, 3.0]]);
  // The upper body has eight sides, then a ribbed bulge, a cone and the spire.
  drum(T, [[7.05, 2.3], [7.4, 2.25], [7.5, 1.9], [7.91, 1.6], [8.3, 1.62], [9.2, 1.75], [9.35, 2.02], [9.6, 2.05], [9.7, 1.8], [10.1, 1.75]].map(([y, r]) => [y + G, r * 1.04]), 8);
  const ribs = 32; for (let i = 0; i < ribs; i++) { const a = (i / ribs) * 2 * PI, list = [[10.05, 1.62], [10.45, 1.9], [10.95, 1.95], [11.5, 1.86], [11.9, 1.6]], w = (r) => (PI * r) / ribs, p = (y, r, u, o) => [(r + o) * cos(a) - u * sin(a), y + G, -((r + o) * sin(a) + u * cos(a))]; for (let j = 1; j < list.length; j++) { const [y0, r0] = list[j - 1], [y1, r1] = list[j]; s.quad(T, p(y0, r0, -w(r0), 0), p(y0, r0, 0, 0.12), p(y1, r1, 0, 0.12), p(y1, r1, -w(r1), 0)); s.quad(D, p(y0, r0, 0, 0.12), p(y0, r0, w(r0), 0), p(y1, r1, w(r1), 0), p(y1, r1, 0, 0.12)); } }
  drum(T, [[11.85, 1.8], [12.1, 1.72], [12.2, 1.6], [12.7, 1.65], [12.8, 1.98], [13.05, 2.0], [13.1, 1.8], [13.64, 1.75], [14.6, 1.38], [15.8, 1.0], [16.81, 0.75], [16.9, 0.8], [17.05, 0.55]].map(([y, r]) => [y + G, r]), 8);
  drum(GOLD, [[17.0, 0.5], [17.3, 0.6], [17.45, 0.36], [17.7, 0.46], [17.9, 0.3], [18.2, 0.36], [18.4, 0.24], [19.24, 0.22], [21, 0.12], [22.4, 0.05], [22.5, 0.12], [22.62, 0.04], [22.89, 0.01]].map(([y, r]) => [y + G, r]), 16);
  /** A small pagoda on a corner, from `y0` to `y1`. */
  const small = (x, z, y0, y1, r) => { const h = y1 - y0; drum(T, [[0, 1], [0.08, 1], [0.1, 0.8], [0.2, 0.75], [0.23, 0.95], [0.34, 1], [0.42, 0.72], [0.46, 0.5], [0.5, 0.62], [0.54, 0.45], [0.62, 0.42], [0.8, 0.25], [0.84, 0.32], [0.87, 0.18], [1, 0.02]].map(([t, k]) => [y0 + G + t * h, r * k]), 14, x, z); };
  for (const [i, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { small(i * 4.1, k * 4.1, 1.03, 4.9, 0.52); small(i * 3.3, k * 3.3, 3.83, 6.75, 0.42); small(i * 2.6, k * 2.6, 7.05, 10.1, 0.42); }
  // A porch on each side: two posts, a pointed gable, a dark door and a small pagoda on top.
  const DOOR = "metal #2c241a", bay = (a, y0, y1, w, z0, z1) => {
    const c = cos(a), e = sin(a), p = (x, y, z) => [x * c + z * e, y + G, z * c - x * e], block = (m, xa, xb, ya, yb, za, zb) => s.skin(m, [ya, yb].map((y) => [p(xa, y, zb), p(xb, y, zb), p(xb, y, za), p(xa, y, za)]), { base: true }), top = y1 - (y1 - y0) * 0.3;
    for (const k of [-1, 1]) block(T, k > 0 ? w * 0.62 : -w, k > 0 ? w : -w * 0.62, y0, top, z0, z1);
    block(DOOR, -w * 0.62, w * 0.62, y0, top, z0, z0 + 0.08); block(T, -w * 1.12, w * 1.12, top, top + 0.22, z0, z1 + 0.12);
    const arch = [[-1.1, 0], [-0.95, 0.25], [-0.6, 0.5], [-0.25, 0.72], [0, 1], [0.25, 0.72], [0.6, 0.5], [0.95, 0.25], [1.1, 0]].map(([x, t]) => [x * w, top + 0.22 + t * (y1 - top - 0.22)]);
    for (let i = 1; i < arch.length; i++) { const [x0, h0] = arch[i - 1], [x1, h1] = arch[i]; s.tri(D, p(0, top + 0.22, z1 + 0.05), p(x1, h1, z1 + 0.05), p(x0, h0, z1 + 0.05)); s.quad(T, p(x0, h0, z1 + 0.05), p(x1, h1, z1 + 0.05), p(x1, h1, z0), p(x0, h0, z0)); }
    const [x, , z] = p(0, 0, (z0 + z1) / 2); small(x, z, y1 - 0.35, y1 + 1.5, 0.3);
  };
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; bay(a, 1.03, 4.66, 1.29, 3.4, 4.2); bay(a, 3.83, 8.0, 1.09, 2.9, 3.5); for (const k of [-1, 1]) { const x = k * 2.05, z = 3.35, p = (dx, y, dz) => [(x + dx) * cos(a) + (z + dz) * sin(a), y + G, (z + dz) * cos(a) - (x + dx) * sin(a)]; s.bar(GOLD, p(0, 4.1, 0), p(0, 5.35, 0), 0.4, 0.3); bead(GOLD, p(0, 5.55, 0), [0.17, 0.22, 0.17], 8, 4); s.bar(GOLD, p(0, 5.7, 0), p(0, 5.95, 0), 0.07); } }
}

const [, , which = "buddha", file = `${which}.glb`] = process.argv;
await { buddha, guanyin, budai, pagoda }[which]();
if (which === "pagoda") s.turn(-4.5);
writeFileSync(file, glb(finish()));
const [n, h] = tall();
console.log(`${file}: ${n} triangles, ${h.toFixed(2)} m tall`);
