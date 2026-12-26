// Four landmarks of Samut Prakan, Thailand, drawn in code: the three-headed elephant of the Erawan Museum, the observation tower, Phra Samut Chedi and the Sanphet Prasat palace of the Ancient City.
// The heights of the first three are published (see `notes`). The outlines come from OpenStreetMap. Everything else is estimated from photos.
// Run with: node site/scripts/art/samut-prakan.mjs places/th/samut-prakan GITHUB_USERNAME [erawan|tower|chedi|palace]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { abs, ball, cos, egg, join, lighten, max, mesh, min, PI, rod, sin } from "./sculpt.mjs";
import { glb, mix, round, shape } from "./tools.mjs";

/** A thick line through points, each [x, y, z, half its thickness]. */
const tube = (points, k = 0.6) => (x, y, z) => { let d = 99; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; d = join(d, rod(x, y, z, a, b, a[3], b[3]), k); } return d; };
const square = (w, y, x = 0, z = 0) => [[x - w, y, z + w], [x + w, y, z + w], [x + w, y, z - w], [x - w, y, z - w]];
/** Stacks round or square rings from [height, half width] pairs. */
const lathe = (g, m, list, n = 40, x = 0, z = 0) => g.skin(m, list.map(([h, r]) => (n === 4 ? square(r, h, x, z) : round(r, h, n, x, z))), { base: true });

/** The museum: an elephant with three heads on a round pink building. The elephant is sculpted facing +x with its feet at 0. */
function erawan() {
  const SKIN = "copper #46514e", PINK = "stone #b9857a", PALE = "stone #cdb0a6", GRAY = "stone #8f9395", FOOT = 14.6, TOP = 43.6;
  // One head, looking along +u: a domed skull, two ears, a trunk and four tusks. The outer two raise their trunks.
  const middle = tube([[2.6, -0.4, 0, 2.1], [4.2, -3, 0, 1.75], [4.9, -6.4, 0, 1.4], [4.8, -9.6, 0, 1.15], [5.5, -11.9, 0, 0.95], [7.3, -12.3, 0, 0.75], [8.4, -11, 0, 0.6]]);
  const raised = tube([[2.6, -0.6, 0, 2], [5, -2.6, 0, 1.65], [7.6, -4.2, 0, 1.35], [10.2, -4.3, 0, 1.15], [12, -2.6, 0, 1], [12.4, -0.2, 0, 0.85], [11.8, 1.8, 0, 0.72], [12.2, 3, 0, 0.62]]);
  const tusk = [tube([[2.6, -2.6, 1.7, 0.62], [5, -3.7, 2.4, 0.5], [7.4, -3.7, 2.9, 0.36], [9.4, -2.7, 3.1, 0.14]], 0.2), tube([[2.2, -3.6, 1.6, 0.58], [4.4, -5.1, 2.4, 0.46], [6.8, -5.4, 2.9, 0.32], [8.8, -4.6, 3.1, 0.14]], 0.2)];
  const head = (u, v, w, up) => {
    const s = abs(w);
    let d = join(egg(u, v, w, 3.7, 4.1, 3.2), egg(u + 0.5, v - 2.6, s - 1.2, 2.3, 2.2, 1.7), 1.2);
    d = join(d, (up ? raised : middle)(u, v, w), 1.1);
    d = join(d, ball(u - 2, v - 0.9, s - 2.5, 0.75), 0.6);
    // The ears hang back and out, like flat leaves.
    const a = 0.5, eu = (u + 1.6) * cos(a) + (s - 3.6) * sin(a), ew = -(u + 1.6) * sin(a) + (s - 3.6) * cos(a);
    d = join(d, egg(eu, v + 0.6, ew, 3.3, 4.7, 0.5), 0.5);
    return min(d, tusk[0](u, v, s), tusk[1](u, v, s));
  };
  const turned = (x, y, z, at, a, up) => { const p = x - at[0], q = z - at[2]; return head(p * cos(a) + q * sin(a), y - at[1], -p * sin(a) + q * cos(a), up); };
  const tail = tube([[-12.8, 19.5, 0, 0.75], [-14.2, 16.5, 0, 0.6], [-14.3, 12, 0, 0.45], [-13.8, 8.5, 0, 0.5], [-13.8, 6.8, 0, 0.8]]);
  const body = (x, y, z) => {
    const s = abs(z);
    let d = join(egg(x + 4, y - 16.6, z, 10.2, 6.7, 5.7), egg(x - 3, y - 17.6, z, 5.6, 6.8, 5.3), 2.5);
    d = join(d, egg(x + 9, y - 15.8, z, 5, 6.4, 5.1), 1.5);
    // Four legs, with wide feet.
    for (const [at, r] of [[4.2, 2.25], [-9.4, 2.3]]) d = join(d, join(rod(x, y, s, [at, 14, 3], [at, 1.9, 3.1], r + 0.5, r), rod(x, y, s, [at + 0.2, 1.6, 3.1], [at + 0.2, 0.9, 3.1], r + 0.2, r + 0.35), 0.5), 1.6);
    // The cloth on its back, with bands across it.
    d -= 0.28 * max(0, min(1, (3.2 - abs(x + 4.6)) * 2)) * max(0, min(1, (y - 12) * 2)) + 0.16 * max(0, min(1, (0.5 - abs(abs(x + 4.6) - 5.4)) * 4)) * max(0, min(1, (y - 9) * 2));
    d = join(d, tail(x, y, z), 0.5);
    let heads = turned(x, y, z, [10.8, 24.2, 0], 0, false);
    for (const side of [-1, 1]) heads = join(heads, turned(x, y, z, [5.6, 20.9, side * 6.2], side * 1.25, true), 0.8);
    return max(join(d, join(heads, egg(x - 5.6, y - 20.6, z, 5.4, 5, 5.6), 1.4), 1.6), -y);
  };
  const m = mesh(body, [-16, -0.4, -21, 21, 31, 21], 0.27, 0.1);
  // It stands exactly as tall as the museum says.
  let high = 0; for (let i = 1; i < m.position.length; i += 3) high = max(high, m.position[i]);
  return lighten({ ...m, name: "skin", color: Array.from({ length: m.position.length / 3 }, () => [1, 1, 1]) }, 0.035).then((light) => {
    const g = shape(), pos = [], nor = [], k = (TOP - FOOT) / high;
    // West is -x here, and it faces the road there.
    for (const i of light.index) { const [x, y, z] = [0, 1, 2].map((j) => light.position[i * 3 + j]), [a, b, c] = [0, 1, 2].map((j) => light.normal[i * 3 + j]); pos.push(-(x + 1.5), y * k + FOOT, -z); nor.push(-a, b, -c); }
    g.sets.set(SKIN, pos);
    lathe(g, GRAY, [[-0.5, 18], [0.8, 18], [0.8, 16.6], [1.7, 16.6], [1.7, 15.2], [2.6, 15.2]], 48);
    lathe(g, PINK, [[2.6, 11], [9.4, 11], [10, 11.6], [10.6, 11.6], [11.4, 12.6], [12.6, 13.2]], 48);
    lathe(g, PALE, [[12.6, 14], [14.2, 14.3], [14.2, 13.7], [FOOT, 13.6]], 48);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * 2 * PI, at = (r, y) => [r * cos(a), y, -r * sin(a)];
      g.bar(PINK, at(14.25, 12.8), at(14.5, 14), 0.75, 0.4);
      if (i % 3 === 0) { g.bar(PALE, at(12.4, 2.6), at(12.4, 9.2), 0.8); g.bar(PINK, at(12.4, 9.2), at(12.2, 10.4), 1.3); }
      else if (i % 3 === 1) { const b = a + PI / 48; g.bar("glass #3d4a55", [11.05 * cos(b), 3.6, -11.05 * sin(b)], [11.05 * cos(b), 7.8, -11.05 * sin(b)], 1.2, 0.3); }
    }
    g.normals = new Map([[SKIN, nor]]);
    return g;
  });
}

/** The observation tower: a round base, an eight-sided shaft, a flared lookout and a mast. */
function tower() {
  // Heights and widths are read from one openly licensed photo (see `notes`), with the published height as its scale.
  const g = shape(), WHITE = "paint #e9e8e3", GRAY = "paint #b9bcbc", GLASS = "glass #4d5c60", METAL = "metal #a9adad", TOP = 179.55;
  const ring = (n, f) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; f((r, y, by = 0) => [r * cos(a + by), y, -r * sin(a + by)]); } };
  // The wide base, as the map draws it, with a smaller floor on it.
  lathe(g, WHITE, [[-0.5, 34], [8.2, 34], [8.2, 34.6], [9, 34.6]], 64);
  lathe(g, GLASS, [[2, 34.08], [6.4, 34.08]], 64);
  lathe(g, WHITE, [[9, 19.4], [13, 19.4], [13, 16.5], [15.4, 16.5]], 64);
  lathe(g, GLASS, [[10, 19.48], [12.2, 19.48]], 64);
  // The round drum, with two bands of windows, a gallery and a wide rim.
  lathe(g, WHITE, [[15.4, 14.8], [26.5, 14.8], [26.5, 14.3], [30.6, 14.3]], 64);
  lathe(g, GRAY, [[30.6, 16], [31, 16.3], [31.7, 16.3]], 64);
  for (const [r, y0, y1] of [[14.88, 16.3, 18.9], [14.88, 21.3, 24.3], [14.38, 27.1, 29.8]]) lathe(g, GLASS, [[y0, r], [y1, r]], 64);
  ring(48, (at) => { for (const [y0, y1] of [[16.3, 18.9], [21.3, 24.3]]) g.bar(WHITE, at(14.92, y0), at(14.92, y1), 0.16); });
  ring(24, (at) => g.bar(WHITE, at(14.5, 26.5), at(14.5, 30.6), 0.6));
  const eight = (r, y) => round(r / cos(PI / 8), y, 8).map(([x, h, z]) => [x * cos(PI / 8) - z * sin(PI / 8), h, x * sin(PI / 8) + z * cos(PI / 8)]);
  g.skin(WHITE, [eight(6.7, 31.6), eight(6.7, 96)]);
  // The lookout widens upward: a row of single windows, then two bands of glass.
  const wall = (y) => mix(11.5, 16.3, (y - 93.8) / 19.1);
  lathe(g, WHITE, [[95.4, 6.6], [95.4, wall(93.8) - 0.4], [93.8, wall(93.8)], [112.9, 16.3], [113.4, 16.3], [113.4, 13.2]], 48);
  ring(8, (at) => g.bar(GRAY, at(6.6, 94.9), at(11.2, 94.4), 0.5));
  for (const [y0, y1] of [[101.8, 106.4], [107.6, 112.3]]) lathe(g, GLASS, [[y0, wall(y0) + 0.08], [y1, wall(y1) + 0.08]], 48);
  ring(48, (at) => { for (const [y0, y1] of [[101.8, 106.4], [107.6, 112.3]]) g.bar(WHITE, at(wall(y0) + 0.1, y0), at(wall(y1) + 0.1, y1), 0.16); });
  ring(20, (at) => g.bar(GLASS, at(wall(96.2) + 0.02, 96.2), at(wall(100.6) + 0.02, 100.6), 1.7, 0.2));
  // An open ring on slanted posts around the upper floors.
  ring(24, (at) => { g.bar(GRAY, at(16, 113.2), at(17.3, 116.4), 0.4); g.bar(GRAY, at(13, 115.6), at(17.3, 116.5), 0.35); });
  lathe(g, GRAY, [[116.2, 16.9], [116.2, 17.6], [117, 17.6], [117, 16.9], [116.2, 16.9]], 48);
  lathe(g, WHITE, [[113.4, 13.1], [124, 13.1], [124, 13.4], [125, 13.4], [125, 6.6]], 48);
  for (const [y0, y1] of [[114, 119.4], [120.4, 123.8]]) lathe(g, GLASS, [[y0, 13.18], [y1, 13.18]], 48);
  ring(40, (at) => { for (const [y0, y1] of [[114, 119.4], [120.4, 123.8]]) g.bar(WHITE, at(13.22, y0), at(13.22, y1), 0.15); });
  // The open lantern under a round roof, then the mast.
  g.skin(WHITE, [eight(6.6, 125), eight(6.6, 134)]);
  g.skin(WHITE, [eight(6.6, 134), eight(0.1, 134.05)]);
  ring(8, (at) => g.bar(WHITE, at(7.1, 129.7), at(7.1, 138.3), 0.7));
  lathe(g, WHITE, [[134, 2.6], [138.3, 2.6]], 16);
  lathe(g, WHITE, [[138.2, 0.1], [138.2, 7.6], [139.5, 7.6], [140, 3]], 32);
  lathe(g, GRAY, [[139.9, 3], [144.3, 3]], 24);
  for (let y = 140.4; y < 144.4; y += 0.75) lathe(g, WHITE, [[y, 3], [y, 3.3], [y + 0.35, 3.3], [y + 0.35, 3]], 24);
  lathe(g, WHITE, [[144.3, 2.2], [151.5, 2.2]], 20);
  ring(8, (at) => g.bar(METAL, at(1.9, 151.5), at(1.1, 154.6), 0.18));
  lathe(g, METAL, [[151.5, 0.6], [156, 0.5], [161, 0.45], [161, 0.35], [168, 0.3], [173, 0.2], [TOP, 0.08]], 8);
  return g;
}

/** The chedi: white terraces and rings, a bell wrapped in red cloth, and a ringed spire. */
function chedi() {
  const g = shape(), WHITE = "stone #ebe9e3", SHADE = "stone #c9c6bd", RED = "paint #c2414a", TOP = 38;
  lathe(g, WHITE, [[-0.5, 14.4], [1.9, 14.4], [1.9, 14.8], [2.2, 14.8]], 4);
  lathe(g, WHITE, [[2.2, 12.2], [4.3, 12.2], [4.3, 12.5], [4.6, 12.5]], 4);
  lathe(g, WHITE, [[4.6, 10.6], [5.8, 10.6], [5.8, 10.9], [6.1, 10.9]], 4);
  // Low walls with openings around each terrace, and stairs on four sides.
  for (const [w, y] of [[14.3, 2.2], [12, 4.6], [10.5, 6.1]]) for (const s of [-1, 1]) {
    for (const x of [-1, 1]) { const mid = (x * (w + 2)) / 2; g.box(WHITE, mid, s * w, w - 2, 0.35, y + 0.75, y + 1); g.box(WHITE, s * w, mid, 0.35, w - 2, y + 0.75, y + 1); g.box(SHADE, mid, s * w, w - 2, 0.2, y, y + 0.75); g.box(SHADE, s * w, mid, 0.2, w - 2, y, y + 0.75); }
  }
  for (let i = 0; i < 12; i++) { const y = 0.5 * (i + 1), at = 18.6 - i * 0.66, deep = at - 9.8; for (const s of [-1, 1]) { g.box(SHADE, 0, s * (9.8 + deep / 2), 3.4, deep, -0.4, y); g.box(SHADE, s * (9.8 + deep / 2), 0, deep, 3.4, -0.4, y); } }
  lathe(g, WHITE, [[6.1, 9.3], [8, 9.3], [8, 9.6], [8.5, 9.6], [8.5, 9], [9.4, 8.7]], 48);
  // Six rounded rings, each smaller than the last.
  for (let i = 0; i < 6; i++) { const y = 9.4 + i * 1.02, r = 8.3 - i * 0.62; lathe(g, WHITE, [[y, r - 0.35], [y + 0.25, r], [y + 0.75, r - 0.05], [y + 1.02, r - 0.5]], 48); }
  lathe(g, WHITE, [[15.5, 5], [16.4, 4.75], [17.6, 4.5]], 40);
  lathe(g, RED, [[17.6, 4.55], [19, 4.25], [20.6, 3.75], [21.6, 3.2], [22.2, 2.5]], 40);
  lathe(g, WHITE, [[22.2, 1.95], [22.9, 1.95], [22.9, 2.2], [23.2, 2.2]], 4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; g.bar(WHITE, [1.3 * cos(a), 23.2, -1.3 * sin(a)], [1.3 * cos(a), 24.2, -1.3 * sin(a)], 0.25); }
  lathe(g, "gold #c9a040", [[23.2, 0.95], [24.2, 0.95]], 12);
  for (let i = 0; i < 16; i++) { const y = 24.2 + i * 0.44, r = 1.6 - i * 0.062; lathe(g, SHADE, [[y, r - 0.15], [y + 0.12, r], [y + 0.32, r], [y + 0.44, r - 0.2]], 20); }
  lathe(g, WHITE, [[31.2, 0.62], [34.5, 0.34], [TOP, 0.05]], 12);
  // A small chedi on each corner of the terrace.
  for (const x of [-1, 1]) for (const z of [-1, 1]) lathe(g, WHITE, [[6.1, 1.4], [7, 1.4], [7, 1.15], [7.8, 1.05], [8.4, 0.8], [9.2, 0.65], [9.8, 0.3], [12.8, 0.03]], 16, x * 9, z * 9);
  return g;
}

/** The Sanphet Prasat palace: a long white hall under layered gray roofs, crossed by a taller one with a spire. `u` runs along it, `v` across. */
function palace() {
  const g = shape(), WHITE = "paint #ecebe6", ROOF = "slate #62676b", EDGE = "slate #3f4448", GOLD = "gold #b8923f", DARK = "glass #2b2a28", STONE = "stone #cfcac0";
  const a = (22.07 * PI) / 180, p = (u, h, v) => [u * cos(a) - v * sin(a), h, -(u * sin(a) + v * cos(a))];
  /** A flat piece whose corners may come in either order: `out` is a point it faces away from. */
  const flat = (m, from, ...q) => {
    const [x, y, z] = q, e = y.map((c, i) => c - x[i]), f = z.map((c, i) => c - x[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], way = n.reduce((t, c, i) => t + c * (x[i] - from[i]), 0);
    if (way < 0) q.reverse();
    for (let i = 1; i + 1 < q.length; i++) g.tri(m, q[0], q[i], q[i + 1]);
  };
  const block = (m, u, v, w, d, y0, y1) => { const c = p(u, (y0 + y1) / 2, v), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [u + (i * w) / 2, v + (j * d) / 2]); k.forEach(([x, z], i) => { const [s, t] = k[(i + 1) % 4]; flat(m, c, p(x, y0, z), p(s, y0, t), p(s, y1, t), p(x, y1, z)); }); flat(m, c, ...k.map(([x, z]) => p(x, y1, z))); };
  // The hall stands on a base of three steps. The last numbers follow the outline on the map.
  block(STONE, 0, 0, 64.6, 13.4, -0.4, 0.5); block(WHITE, 0, 0, 63.6, 11.8, 0.5, 1.2);
  block(WHITE, 0, 0, 56.6, 10.1, 1.2, 7.2); block(WHITE, 0, 0, 62.8, 5.2, 1.2, 6);
  block(STONE, 0.6, -0.75, 12, 22, -0.4, 0.6); block(WHITE, 0.6, -0.6, 10.6, 14.2, 0.6, 10); block(WHITE, 0.6, -0.75, 7.8, 18.5, 0.6, 1.2);
  for (const v of [-9.6, 8.1]) for (const u of [-3, -1.2, 2.4, 4.2]) block(WHITE, u, v, 0.6, 0.6, 1.2, 8.6);
  // Windows with gold frames that end in a point, and a door in each porch.
  for (const s of [-1, 1]) for (const u of [-26, -22.4, -18.8, -15.2, -11.6, -8, 9.2, 12.8, 16.4, 20, 23.6, 27]) { block(GOLD, u, s * 5.08, 1.35, 0.14, 2.4, 5.3); block(GOLD, u, s * 5.08, 0.6, 0.14, 5.3, 6); block(DARK, u, s * 5.16, 0.8, 0.1, 2.7, 4.9); }
  for (const v of [-7.75, 6.55]) { block(GOLD, 0.6, v, 2.8, 0.2, 1.2, 6.2); block(GOLD, 0.6, v, 1.3, 0.2, 6.2, 7.4); block(DARK, 0.6, v + Math.sign(v) * 0.08, 1.7, 0.2, 1.4, 5.4); }
  /** A layered roof from `from` to `to`: `half` wide at the eaves, `low` high there, and `high` at the ridge. `cross` turns it across the hall. */
  const roof = (mid, from, to, half, low, high, cross) => {
    const at = (s, h, w) => (cross ? p(mid + w, h, s) : p(s, h, mid + w)), up = (t) => low + (high - low) * t, side = [[half, up(0)], [half * 0.74, up(0.17)], [half * 0.7, up(0.27)], [half * 0.43, up(0.49)], [half * 0.4, up(0.57)], [0.12, high]], inner = at((from + to) / 2, low, 0);
    for (const s of [-1, 1]) side.slice(1).forEach(([w, h], i) => {
      const [x, y] = side[i];
      flat(i % 2 ? EDGE : ROOF, inner, at(from, y, s * x), at(to, y, s * x), at(to, h, s * w), at(from, h, s * w));
      if (i % 2 === 0) g.bar(EDGE, at(from, y, s * x), at(to, y, s * x), 0.3);
    });
    for (const s of [from, to]) {
      const face = [...side.map(([w, h]) => at(s, h, -w)), ...side.toReversed().map(([w, h]) => at(s, h, w))], foot = at(s, low, 0);
      for (let i = 0; i + 1 < face.length; i++) flat(GOLD, inner, foot, face[i], face[i + 1]);
      const out = s === to ? 1 : -1;
      for (const w of [-1, 1]) for (let i = 0; i + 1 < side.length; i++) g.bar(EDGE, at(s + out * 0.15, side[i][1], w * side[i][0]), at(s + out * 0.15, side[i + 1][1], w * side[i + 1][0]), 0.4);
      // The curved horn at the end of the ridge, and one at each eave.
      g.bar(EDGE, at(s, high, 0), at(s + out * 0.7, high + 1, 0), 0.3); g.bar(EDGE, at(s + out * 0.7, high + 1, 0), at(s + out * 0.45, high + 2.1, 0), 0.18);
      for (const w of [-1, 1]) g.bar(EDGE, at(s, low, w * half), at(s + out * 0.4, low + 1, w * (half + 0.5)), 0.22);
    }
    for (let s = from + 0.8; s < to - 0.4; s += 1.4) g.bar(EDGE, at(s, high, 0), at(s, high + 0.75, 0), 0.13);
  };
  roof(0, -22, 22, 6.7, 6, 14.6); roof(0, -27.6, 27.6, 6.4, 5.7, 13.4); roof(0, -32, 32, 5.6, 5.2, 11.9);
  roof(0.6, -6.6, 5.4, 6.8, 9, 18.6, true); roof(0.6, -8.8, 7.4, 6, 8.2, 16.4, true); roof(0.6, -10.8, 9.2, 5.1, 7.4, 14.2, true);
  roof(0.6, -8.4, 9.6, 6, 8.4, 16.6);
  // The spire: square roofs that shrink as they rise, then a thin point.
  const ring = (w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p(0.6 + i * w, h, -0.6 + j * w));
  for (let i = 0; i < 7; i++) { const h = 16.8 + i * 1.05, w = 4.1 - i * 0.52; g.skin(ROOF, [ring(w, h), ring(w * 0.8, h + 0.7), ring(w * 0.74, h + 1.05)], { base: true }); for (const [i2, j2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.bar(EDGE, p(0.6 + i2 * w, h, -0.6 + j2 * w), p(0.6 + i2 * w * 1.08, h + 0.7, -0.6 + j2 * w * 1.08), 0.18); }
  g.skin(EDGE, [ring(0.62, 24.1), ring(0.62, 25), ring(0.36, 25.4), ring(0.3, 27.4), ring(0.04, 32.6)]);
  return g;
}

const COMMONS = "https://commons.wikimedia.org/wiki/File:", MAP = { credit: "OpenStreetMap contributors", license: "ODbL-1.0" };
const ALL = {
  erawan: [erawan, { id: "erawan-museum", name: "Erawan Museum", building: "w303953587", source: "https://www.openstreetmap.org/way/303953587", notes: `The museum says it is 43.6 m tall with the elephant (https://www.muangboranmuseum.com/en/?p=1562). The place is the map's. The elephant's pose, the height of the building under it, the colors and the direction it faces are estimated from ${COMMONS}Erawanmuseum2003.jpg, ${COMMONS}Erawan_Museum.jpg and ${COMMONS}Erawan_Elphant_Monument_-_panoramio.jpg.` }],
  tower: [tower, { id: "samut-prakan-observation-tower", name: "Samut Prakan Observation Tower", building: "w544931901", source: "https://www.openstreetmap.org/way/544931901", notes: "It is 179.55 m tall, with a round base, an eight-sided core and a round glass lookout (https://www.thaipr.net/?p=3229617). The base follows the map's outline. The height and width of each part above it, the windows and the colors are measured from Supanut Arunoprayote's photo (CC BY 4.0) at https://commons.wikimedia.org/wiki/File:Gulf_of_Thailand_Learning_Tower.jpg, with that height as its scale. Trees and houses hide the base in it, so the base's height and windows are estimated." }],
  chedi: [chedi, { id: "phra-samut-chedi", name: "Phra Samut Chedi", building: "w29976964", source: "https://www.openstreetmap.org/way/29976964", notes: `It is 38 m tall (https://travel.trueid.net/detail/2YvxyjnWJdGz). The map has the temple's grounds but not the chedi, so its spot and its width of about 29 m come from its outline in the Overture Maps Foundation's buildings. The terraces, rings and colors are estimated from ${COMMONS}(2023)_วัดพระสมุทรเจดีย์_อ.พระสมุทรเจดีย์_จ.สมุทรปราการ_(16).jpg and photo (1) of the same set.` }],
  palace: [palace, { id: "sanphet-prasat", name: "Ancient City", building: "w857734146", source: "https://www.openstreetmap.org/way/857734146", notes: `The Sanphet Prasat palace in the Ancient City. The outline is the map's. No height was found, so about 33 m to the tip of its spire is measured from the photo against the outline's length. The roofs, windows and colors are estimated from ${COMMONS}Sanphet_Prasat_Palace_replica_at_Ancient_Siam,_Muang_Boran_2.jpg.` }],
};
// The middle of the palace's outline on the map, and of the chedi's outline in Overture's.
ALL.palace[1].at = [13.5460256, 100.6285146]; ALL.chedi[1].at = [13.600298, 100.586808];
const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "samut-prakan-"));
try {
  for (const [key, [draw, about]] of Object.entries(ALL)) {
    if (only && only !== key) continue;
    const file = path(out, `${key}.glb`);
    writeFileSync(file, glb(await draw()));
    await addLandmark(folder, file, { ...MAP, ...about, by }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
