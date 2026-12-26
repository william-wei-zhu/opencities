// The Las Vegas Nevada Temple in Sunrise Manor: a long copper roof that comes to a point at both ends, white fins with tall windows, and six stepped spires.
// The plan, the roof's curve and the height and place of every spire are read from the public 2022 laser scan. Windows, fins and the statue follow openly licensed photos on Wikimedia Commons.
//   node site/scripts/art/las-vegas-temple.mjs OUT.glb
import { writeFileSync } from "node:fs";
import { along, glb, shape } from "./tools.mjs";

const [out] = process.argv.slice(2), { PI, cos, sin, hypot, min, max, abs, sign } = Math;
if (!out) throw new Error("Say where to save it: node site/scripts/art/las-vegas-temple.mjs OUT.glb");
const s = shape();
// The spires and fins are lit all night, so they are called lamps. By day they are plain white. The walls catch the light from below.
const WHITE = "stone #efeae0", FIN = "lamp #f6f2ea", SHADE = "stone #d9d2c4", ROOF = "copper #3c4649", SEAM = "copper #4a5659", BROWN = "copper #4b3228", GLASS = "glass #6f929c", FRAME = "paint #f4f1ea", GOLD = "gold #e6b43c", PALM = "paint #5d8440", TRUNK = "paint #8a705a";
/** East, north and up, as the tools want them. */
const at = (x, y, up) => [x, up, -y], LOW = -7;

// ---- The roof: from the ridge out to the eaves it falls in a slowly flattening curve ----

const FALL = [[0, 22.4], [4, 19.5], [8, 16.4], [12, 13.4], [14.5, 11.3], [17, 9.4], [19, 8.1]], roofAt = (x) => along(FALL, abs(x));
/** How far north or south the roof reaches at a distance from the ridge. */
const reach = (x) => (abs(x) <= 13.4 ? 39.4 - abs(x) * 0.93 : 26.9 - (abs(x) - 13.4) * 0.75);
const STEPS = [0, 1.4, 3, 5, 7, 9, 11, 13.4, 15, 17, 19];
for (const side of [-1, 1]) {
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const [a, b] = [STEPS[i], STEPS[i + 1]], [ya, yb] = [reach(a), reach(b)], [za, zb] = [roofAt(a), roofAt(b)], q = [at(side * a, -ya, za), at(side * b, -yb, zb), at(side * b, yb, zb), at(side * a, ya, za)];
    if (side > 0) s.quad(ROOF, ...q); else s.quad(ROOF, ...[...q].reverse());
    // Its brown underside, and the deep brown edge at the pointed ends.
    const under = q.map(([x, y, z]) => [x, y - 0.75, z]);
    if (side > 0) s.quad(BROWN, ...[...under].reverse()); else s.quad(BROWN, ...under);
    for (const end of [-1, 1]) { const e = [at(side * a, end * ya, za), at(side * b, end * yb, zb)], f = e.map(([x, y, z]) => [x, y - 1.05, z]); const face = [f[0], f[1], e[1], e[0]]; if (side * end < 0) s.quad(BROWN, ...face); else s.quad(BROWN, ...[...face].reverse()); }
  }
  // Standing seams every meter and a bit.
  for (let y = -37.8; y <= 37.8; y += 1.18) for (let i = 0; i + 1 < STEPS.length; i++) { const a = STEPS[i], b = min(STEPS[i + 1], 19); if (abs(y) > reach(b) - 0.1) { if (abs(y) > reach(a) - 0.4) continue; const m = a + ((b - a) * (reach(a) - abs(y))) / (reach(a) - reach(b)); s.bar(SEAM, at(side * a, y, roofAt(a) + 0.07), at(side * m, y, roofAt(m) + 0.07), 0.09, 0.16); continue; } s.bar(SEAM, at(side * a, y, roofAt(a) + 0.07), at(side * b, y, roofAt(b) + 0.07), 0.09, 0.16); }
  // The gutter along the eaves.
  s.bar(BROWN, at(side * 19, -reach(19), 7.85), at(side * 19, reach(19), 7.85), 0.35, 0.5);
}
s.bar(BROWN, at(0, -38.6, 22.5), at(0, 38.6, 22.5), 0.55, 0.35);

// ---- The walls ----

const CORNER = [12.6, 27.1], PROW = 40.4, SIDE = 17.2;
/** One wall between two spots, from the ground to a height that may differ at its ends, seen from its right side. */
const wall = (m, a, b, za, zb, low = LOW) => s.quad(m, at(...a, low), at(...b, low), at(...b, zb), at(...a, za));
/** A box that stands on a line: its middle, half its length along the line, how deep it is, and its top at both ends. */
function slab(m, mid, dir, half, deep, low, topA, topB) {
  const n = [dir[1], -dir[0]], p = (i, j) => [mid[0] + dir[0] * half * i + n[0] * deep * j, mid[1] + dir[1] * half * i + n[1] * deep * j], ring = [p(-1, 1), p(1, 1), p(1, 0), p(-1, 0)], tops = [topA, topB, topB, topA];
  for (let k = 0; k < 4; k++) { const o = (k + 1) % 4; s.quad(m, at(...ring[k], low), at(...ring[o], low), at(...ring[o], tops[o]), at(...ring[k], tops[k])); }
  s.quad(m, ...ring.map((q, k) => at(...q, tops[k])));
}
/** A tall window in a wall: glass set back, white bars, and near its top the oval that every one of them has. */
function pane(mid, dir, half, low, high) {
  const n = [dir[1], -dir[0]], p = (i, d, up) => at(mid[0] + dir[0] * i + n[0] * d, mid[1] + dir[1] * i + n[1] * d, up);
  s.quad(GLASS, p(-half, 0.05, low), p(half, 0.05, low), p(half, 0.05, high), p(-half, 0.05, high));
  for (const i of [-half, 0, half]) s.bar(FRAME, p(i, 0.12, low), p(i, 0.12, high), 0.11);
  for (let up = low; up <= high + 0.01; up += (high - low) / max(2, Math.round((high - low) / 1.5))) s.bar(FRAME, p(-half, 0.12, up), p(half, 0.12, up), 0.1);
  if (high - low > 4) { const c = high - 1.55, r = [half * 0.62, 0.72]; for (let k = 0; k < 14; k++) { const [a, b] = [k, k + 1].map((v) => (v / 14) * 2 * PI); s.bar(GOLD, p(cos(a) * r[0], 0.2, c + sin(a) * r[1]), p(cos(b) * r[0], 0.2, c + sin(b) * r[1]), 0.07); } }
}
for (const [ex, ny] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
  // A pointed end has two walls. Both run from the prow back to a corner spire, and are full of fins.
  const a = [0, ny * (PROW - 1.6)], b = [ex * CORNER[0], ny * (CORNER[1] - 0.4)], flip = ex * ny > 0, [from, to] = flip ? [b, a] : [a, b], long = hypot(to[0] - from[0], to[1] - from[1]), dir = [(to[0] - from[0]) / long, (to[1] - from[1]) / long], on = (t) => [from[0] + dir[0] * t, from[1] + dir[1] * t], top = (p) => roofAt(p[0]) - 0.9;
  wall(SHADE, from, to, top(from), top(to));
  const BAYS = 7, first = 3.3, last = long - 2.6, wide = (last - first) / BAYS, t = (v) => (flip ? long - v : v);
  for (let i = 0; i <= BAYS; i++) { const p = on(t(first + i * wide)); slab(FIN, p, dir, 0.24, 1.35, LOW, top(p) + 0.05, top(p) + 0.05); slab(FIN, p, dir, 0.4, 0.6, LOW, top(p), top(p)); }
  for (let i = 0; i < BAYS; i++) {
    const p = on(t(first + (i + 0.5) * wide)), high = top(p) - 1.15;
    pane(p, dir, wide * 0.27, 5.2, high); pane(p, dir, wide * 0.27, 0.6, 3.6);
    slab(WHITE, p, dir, wide * 0.5, 0.34, 3.9, 4.9, 4.9); slab(WHITE, p, dir, wide * 0.5, 0.34, LOW, 0.3, 0.3);
    slab(FIN, p, dir, wide * 0.5, 0.42, high + 0.2, high + 0.85, high + 0.85);
  }
  // The long sides are low, with a quieter row of windows on both sides of the middle spire.
  const c = [ex * SIDE, ny * 22.6], d = [ex * SIDE, 0], [e, f] = flip ? [d, c] : [c, d], run = [0, sign(f[1] - e[1])];
  wall(WHITE, ...(flip ? [c, b, 8.3, 10.4] : [b, c, 10.4, 8.3])); wall(WHITE, e, f, 8.2, 8.2);
  for (let i = 0; i < 6; i++) { const y = ny * (5.2 + i * 3.05); pane([ex * SIDE, y], run, 0.62, 1.6, 6.6); slab(FIN, [ex * SIDE, y + ny * 1.52], run, 0.26, 0.8, LOW, 7.9, 7.9); }
  slab(WHITE, [ex * SIDE, ny * 12.6], run, 9.8, 0.3, 7, 7.7, 7.7);
}
// The prow: a white folded pier, higher than the roof, with a line of small carved blooms down each side.
for (const ny of [1, -1]) {
  const tip = [0, ny * (PROW + 1.2)], back = [3.5, ny * (PROW - 2.2)], ends = [[-back[0], back[1]], back], z = [23.6, 20.7];
  for (const [i, e] of ends.entries()) {
    const flip = (i === 1) === (ny > 0), [p, q, zp, zq] = flip ? [e, tip, z[1], z[0]] : [tip, e, z[0], z[1]];
    wall(FIN, p, q, zp, zq);
    s.quad(FIN, at(...p, zp), at(...q, zq), at(q[0], q[1] - ny * 1.1, zq), at(p[0], p[1] - ny * 1.1, zp));
    s.quad(FIN, at(q[0], q[1] - ny * 1.1, zq), at(q[0], q[1] - ny * 1.1, 12), at(p[0], p[1] - ny * 1.1, 12), at(p[0], p[1] - ny * 1.1, zp));
    const long = hypot(e[0] - tip[0], e[1] - tip[1]), dir = [(e[0] - tip[0]) / long, (e[1] - tip[1]) / long], n = [ (i ? 1 : -1) * abs(dir[1]), ny * abs(dir[0])];
    for (let up = 0.8; up < 20.2; up += 0.62) { const m = [tip[0] + dir[0] * long * 0.86 + n[0] * 0.06, tip[1] + dir[1] * long * 0.86 + n[1] * 0.06], r = 0.2, k = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([u, v]) => at(m[0] + dir[0] * u * r, m[1] + dir[1] * u * r, up + v * r)), c = at(m[0] + n[0] * 0.13, m[1] + n[1] * 0.13, up); for (let j = 0; j < 4; j++) { const [u, v] = [k[j], k[(j + 1) % 4]]; if (dir[0] * n[1] - dir[1] * n[0] > 0) s.tri(SHADE, c, v, u); else s.tri(SHADE, c, u, v); } }
    // A joint between the blocks of the wall, every few meters.
    for (const up of [4.4, 8.8, 13.2, 17.6]) s.bar(SHADE, at(tip[0] + n[0] * 0.02, tip[1] + n[1] * 0.02, up), at(e[0] + n[0] * 0.02, e[1] + n[1] * 0.02, up), 0.05);
  }
}

// ---- The six spires ----

/** A ring with ridges and grooves, like a bundle of pillars. */
const star = (x, y, r, up, ridges = 8, deep = 0.78, turn = 0) => Array.from({ length: ridges * 4 }, (_, i) => { const a = turn + (i / (ridges * 4)) * 2 * PI, q = i % 4 === 0 || i % 4 === 1 ? r : r * deep; return at(x + q * cos(a - (PI / ridges) * 0.25), y + q * sin(a - (PI / ridges) * 0.25), up); });
function spire(x, y, tall, statue) {
  // A square pier set cornerwise, with a groove down each corner and a sloping shoulder.
  const square = (r, up) => [0, 1, 2, 3].flatMap((k) => { const a = (k * PI) / 2, c = [cos(a), sin(a)], d = [-c[1], c[0]]; return [[-0.13, 0.9], [0, 0.98], [0.13, 0.9]].map(([u, v]) => at(x + r * (c[0] * v + d[0] * u), y + r * (c[1] * v + d[1] * u), up)); });
  s.skin(WHITE, [square(3.75, LOW), square(3.75, 15.6), square(3.3, 16.9)]);
  s.skin(FIN, [square(3.86, 12.6), square(3.86, 13)], { base: true });
  // Four tiers, each narrower than the last, with pointed blades that reach up past the next one's foot.
  const top = tall - 17, tier = [[0, 1.95, 0.24], [0.21, 1.36, 0.45], [0.42, 0.9, 0.65], [0.62, 0.54, 0.85]];
  for (const [i, [from, r, to]] of tier.entries()) {
    const [a, b] = [16.6 + top * from, 16.9 + top * to];
    s.skin(FIN, [star(x, y, r, a), star(x, y, r * 0.95, b), star(x, y, r * 0.66, b + r * 0.62)]);
    for (let k = 0; k < 8; k++) {
      const g = (k * PI) / 4 + PI / 8, c = [cos(g), sin(g)], d = [-c[1], c[0]], w = r * (k % 2 ? 0.3 : 0.24), out = r * (k % 2 ? 1.1 : 1.02), high = b + (k % 2 ? r * 1.35 : r * 0.55), p = (u, v, up) => at(x + c[0] * v + d[0] * u, y + c[1] * v + d[1] * u, up), low = a - (i ? 0.6 : 0.2);
      // A blade: a narrow slab whose top slopes in toward the shaft.
      s.quad(FIN, p(-w, out, low), p(w, out, low), p(w, out * 0.97, high - w * 2.2), p(-w, out * 0.97, high - w * 2.2));
      s.tri(FIN, p(-w, out * 0.97, high - w * 2.2), p(w, out * 0.97, high - w * 2.2), p(0, out * 0.8, high));
      for (const u of [-w, w]) { const q = [p(u, out, low), p(u, r * 0.5, low), p(u, r * 0.5, high - w * 2.2), p(u, out * 0.97, high - w * 2.2)]; if (u > 0) s.quad(FIN, ...q); else s.quad(FIN, ...[...q].reverse()); }
      s.tri(FIN, p(w, out * 0.97, high - w * 2.2), p(w, r * 0.5, high - w * 2.2), p(0, out * 0.8, high)); s.tri(FIN, p(-w, r * 0.5, high - w * 2.2), p(-w, out * 0.97, high - w * 2.2), p(0, out * 0.8, high));
    }
  }
  const neck = 16.9 + top * 0.82;
  if (!statue) { s.skin(FIN, [star(x, y, 0.42, neck), star(x, y, 0.3, tall - 1.7), star(x, y, 0.2, tall - 1.4)]); s.skin(GOLD, [star(x, y, 0.17, tall - 1.5, 4), star(x, y, 0.11, tall - 0.6, 4), star(x, y, 0.015, tall, 4)]); return; }
  s.skin(FIN, [star(x, y, 0.44, neck), star(x, y, 0.36, tall - 0.75), star(x, y, 0.24, tall - 0.6)]);
  angel(x, y, tall - 0.75);
}
/** The golden angel on a ball, who faces east and blows a long horn. */
function angel(x, y, foot) {
  const oval = (e, n, rx, ry, up, folds = 0) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * PI, k = 1 + folds * cos(a * 8); return at(x + e + rx * k * cos(a), y + n + ry * k * sin(a), foot + up); });
  const ball = 0.36; s.skin(GOLD, Array.from({ length: 11 }, (_, i) => { const a = -PI / 2 + ((i + 0.2) / 10.4) * PI; return oval(0, 0, ball * cos(a), ball * cos(a), ball + ball * sin(a)); }), { base: true });
  // A long robe with folds, a belt, shoulders, neck and head.
  s.skin(GOLD, [[0.7, 0.34, 0.3, 0.11, -0.05], [0.8, 0.37, 0.33, 0.12, -0.05], [1.3, 0.3, 0.29, 0.1, -0.02], [1.75, 0.24, 0.25, 0.07, 0], [1.95, 0.2, 0.22, 0.02, 0.01], [2.2, 0.23, 0.29, 0.03, 0.03], [2.5, 0.22, 0.36, 0.02, 0.05], [2.66, 0.16, 0.27, 0, 0.06], [2.74, 0.08, 0.09, 0, 0.08]].map(([up, rx, ry, folds, e]) => oval(e, 0, rx, ry, up, folds)), { base: true });
  s.skin(GOLD, Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + ((i + 0.3) / 8.6) * PI; return oval(0.11, 0, 0.15 * cos(a), 0.135 * cos(a), 2.93 + 0.185 * sin(a)); }), { base: true });
  const limb = (list, m = GOLD) => { for (let i = 0; i + 1 < list.length; i++) { const [a, b] = [list[i], list[i + 1]]; s.bar(m, at(x + a[0], y + a[1], foot + a[2]), at(x + b[0], y + b[1], foot + b[2]), a[3]); } };
  // The right arm holds the horn up, and the left hangs by the side.
  limb([[0.05, -0.33, 2.5, 0.17], [0.38, -0.32, 2.52, 0.14], [0.62, -0.12, 2.92, 0.11], [0.68, -0.08, 2.98, 0.1]]); limb([[0.03, 0.35, 2.5, 0.17], [0.0, 0.47, 2.1, 0.14], [0.18, 0.42, 1.78, 0.11], [0.22, 0.4, 1.7, 0.1]]);
  const HORN = [0.26, -0.03, 2.94], AIM = [cos(0.42), 0, sin(0.42)], horn = (t, r) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI, u = [-AIM[2], 0, AIM[0]]; return at(x + HORN[0] + AIM[0] * t + u[0] * r * cos(a), y + HORN[1] + r * sin(a), foot + HORN[2] + AIM[2] * t + u[2] * r * cos(a)); });
  s.skin(GOLD, [[0, 0.035], [0.9, 0.04], [1.35, 0.055], [1.58, 0.1], [1.7, 0.19], [1.72, 0.2]].map(([t, r]) => horn(t, r)), { base: true });
}
// Where the scan has them, and as high.
for (const [x, y, tall, statue] of [[-13.1, -26.4, 37.4], [12.6, -26.4, 37.4], [-12.8, 27.4, 37.4], [12.6, 27.4, 38.2], [-19.4, 0.6, 39.8], [18.6, 0.4, 38.9, true]]) spire(x, y, tall, statue);

// ---- The low wing on the east with its round skylight, and the porch on the west ----

const wing = (m, ring, low, high) => { const r = ring.map(([x, y]) => [x, y]); s.skin(m, [low, high].map((up) => r.map(([x, y]) => at(x, y, up)))); };
// Its outline is a star, with arms that point southeast and northeast.
const STAR = [[16.8, -20.5], [20, -19.5], [24, -15.5], [25.5, -17], [30.5, -12], [34.5, -16], [39, -12], [35, -7.5], [38.5, -4], [38.7, 0], [38.5, 4.5], [35, 9], [39.5, 13.5], [35, 18.5], [30.5, 13.5], [25.5, 18.5], [24, 17.5], [20, 21], [16.8, 21.5]], grown = (k) => STAR.map(([x, y]) => [28 + (x - 28) * k, 1 + (y - 1) * k]);
wing(WHITE, STAR, LOW, 7.9); wing(FIN, grown(1.025), 7.9, 8.6); wing("stone #bdb5a6", grown(0.975), 8.6, 8.64);
const disc = (x, y, r, up, k = 32) => Array.from({ length: k }, (_, i) => at(x + r * cos((i / k) * 2 * PI), y + r * sin((i / k) * 2 * PI), up));
s.skin(FIN, [disc(33, 0, 5.2, 8.6), disc(33, 0, 5.2, 9.3), disc(33, 0, 4.8, 9.4)]); s.skin(GLASS, [disc(33, 0, 4.7, 9.4), disc(33, 0, 4.1, 10.2), disc(33, 0, 2.6, 10.9), disc(33, 0, 0.8, 11.2)]);
for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; s.bar(FRAME, at(33 + 4.75 * cos(a), 4.75 * sin(a), 9.45), at(33 + 2.6 * cos(a), 2.6 * sin(a), 10.95), 0.09); }
for (const [i, a] of STAR.entries()) { const b = STAR[(i + 1) % STAR.length], l = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (l < 4.4 || i > 17 || i === 8 || i === 9) continue; const many = max(1, Math.floor(l / 2.9)); for (let k = 0; k < many; k++) { const t = ((k + 0.5) / many) * l; pane([a[0] + d[0] * t, a[1] + d[1] * t], d, 0.62, 2.4, 6.9); } }
// The entrance, with bronze doors under a canopy.
s.box("metal #7a5a34", 38.8, 0, 0.3, 3.4, LOW, 6.6); s.bar(FRAME, at(39, 0, 3.4), at(39, 0, 6.6), 0.12); s.box(FIN, 41.2, 0, 5.4, 7.4, 7, 7.6); for (const y of [-3.2, 3.2]) s.skin(FIN, [disc(43.3, y, 0.35, LOW, 14), disc(43.3, y, 0.35, 7, 14)]);
// On the west a curved white wall stands before the spire, in a bed of flowers.
const curve = (r, up) => Array.from({ length: 17 }, (_, i) => { const a = PI / 2 + (i / 16) * PI; return at(-19.4 + r * cos(a) * 0.72, 0.6 + r * sin(a), up); });
s.skin(WHITE, [curve(7.6, LOW), curve(7.6, 4.2)]); s.skin(FIN, [curve(7.9, 4.2), curve(7.9, 4.8)]); s.skin(SHADE, [curve(6.4, 4.8), curve(6.4, 5.1)]);
s.box("gold #c9a14a", -24.98, -0.6, 0.12, 4.4, 1.9, 2.1); s.box("gold #c9a14a", -24.98, -0.6, 0.12, 5.4, 1.2, 1.4);
/** A desert fan palm: a ringed trunk, a skirt and a round head of leaves. */
function palm(x, y, tall, luck) {
  const R = 0.3; s.skin(TRUNK, [LOW, tall * 0.4, tall].map((up, i) => disc(x + luck * 0.25 * i, y, R - i * 0.06, up, 8)));
  const cx = x + luck * 0.5; s.skin("paint #a08a5c", [disc(cx, y, 0.45, tall - 1.5, 8), disc(cx, y, 0.75, tall - 0.5, 8), disc(cx, y, 0.3, tall + 0.1, 8)]);
  for (let k = 0; k < 22; k++) {
    const a = k * 2.4 + luck * 6, lift = 1.05 - (k / 22) * 1.75, c = [cos(a), sin(a)], d = [-c[1], c[0]], L = 1.9, p = (t, w, sag) => at(cx + c[0] * t + d[0] * w, y + c[1] * t + d[1] * w, tall + t * lift * 0.8 - sag);
    const leaf = [[p(0.2, 0, 0), p(L * 0.6, 0.55, 0.08), p(L, 0, 0.5)], [p(0.2, 0, 0), p(L, 0, 0.5), p(L * 0.6, -0.55, 0.08)]];
    for (const [u, v, w] of leaf) { s.tri(PALM, u, v, w); s.tri(PALM, u, w, v); }
  }
}
for (const [x, y] of [[-6, 40], [-9.6, 36.4], [6, 40], [9.6, 36.4], [-6, -39.6], [-9.6, -36], [6, -39.6], [9.6, -36], [-4.4, 43], [4.4, 43], [-4.4, -42.6], [4.4, -42.6]]) palm(x, y, 8.5 + 3.2 * abs(sin(x * 3.1 + y)), sin(x * 1.7 + y * 2.3));

writeFileSync(out, glb(s));
let many = 0; for (const p of s.sets.values()) many += p.length / 9;
console.log(`${out}: ${many.toLocaleString("en")} triangles.`);
