// Allegiant Stadium: a black glass shell that leans out as it rises, a clear roof over the field, and white lines of light that run all the way around.
// The outline and every height of the roof are read from the public 2022 laser scan. The lines, doors, video wall and names follow openly licensed photos on Wikimedia Commons.
//   node site/scripts/art/las-vegas-stadium.mjs OUT.glb
import { readFileSync, writeFileSync } from "node:fs";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { sign } from "./letters.mjs";
import { PLACE, reach, rim, roofAt, round as spot, TOP, wall } from "./stadium.mjs";
import { glb, shape } from "./tools.mjs";

const [out] = process.argv.slice(2), { PI, cos, sin, hypot, abs, max } = Math, s = shape();
if (!out) throw new Error("Say where to save it: node site/scripts/art/las-vegas-stadium.mjs OUT.glb");
// ---- The roof ----

const N = 144, ring = (f, lift = 0) => Array.from({ length: N }, (_, i) => { const a = (i / N) * 360; return spot(a, reach(a) * f, roofAt(a, f) + lift); });
const CLEAR = "paint #a9b4bd", CLOTH = "paint #9ba7b1", CABLE = "metal #626d77", BLACK = "neon #12161f", DARK = "metal #0d0f13", LINE = "neon #f6f9ff", GLASS = "metal #1b2530";
const F = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.68];
for (let i = 1; i + 1 < F.length; i++) { const a = ring(F[i]), b = ring(F[i + 1]); a.forEach((p, k) => { const n = (k + 1) % N; s.quad((Math.floor(k / 3) + i) % 2 ? CLEAR : CLOTH, p, b[k], b[n], a[n]); }); }
{ const r = ring(F[1]); r.forEach((p, k) => s.tri(CLEAR, [0, TOP, 0], p, r[(k + 1) % N])); }
// Cables run both ways under the clear roof, like the strings of a racket.
for (const across of [0, 1]) for (let d = -96; d <= 96; d += 8) { let last = null; for (let t = -104; t <= 104; t += 5.2) { const [x, y] = across ? [t, d] : [d, t], a = ((Math.atan2(y, x) * 180) / PI + 360) % 360, f = hypot(x, y) / reach(a), p = f < 0.68 ? [x, roofAt(a, f) + 0.18, -y] : null; if (p && last) s.bar(CABLE, last, p, 0.28, 0.2); last = p; } }
{ const e = ring(0.68, 0.3); e.forEach((p, k) => s.bar(DARK, p, e[(k + 1) % N], 1.6, 0.9)); }
const G = [0.68, 0.76, 0.84, 0.91, 0.96, 0.985];
for (let i = 0; i + 1 < G.length; i++) { const a = ring(G[i]), b = ring(G[i + 1]); a.forEach((p, k) => { const n = (k + 1) % N; s.quad((Math.floor(k / 2) + i) % 2 ? BLACK : "neon #171c27", p, b[k], b[n], a[n]); }); }

// ---- The shell ----

const H = [-0.09, 0.05, 0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97, 1];
for (let i = 0; i + 1 < H.length; i++) for (let k = 0; k < N; k++) { const [a, b] = [k, k + 1].map((v) => (v / N) * 360), shade = ((k * 7 + i * 13) % 5) / 5; s.quad(i ? (shade > 0.6 ? "neon #1d2431" : shade > 0.2 ? BLACK : "neon #0e1119") : "metal #2a2f37", wall(a, H[i]), wall(b, H[i]), wall(b, H[i + 1]), wall(a, H[i + 1])); }
{ const top = Array.from({ length: N }, (_, k) => wall((k / N) * 360, 1)), r = ring(0.985); top.forEach((p, k) => { const n = (k + 1) % N; s.quad(BLACK, p, top[n], r[n], r[k]); }); }

// ---- The lines of light ----

/** The four sides that a line rises over: the doors to the Strip, the video wall by the freeway, and their opposites. */
const SIDES = [[60, 25, 16], [-14, 22, 16], [-120, 25, 16], [166, 24, 16]];
const run = (pts, wide = 0.95) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, h] = pts[i], [b, g] = pts[i + 1], n = max(1, Math.ceil(abs(b - a) / 2.5), Math.ceil(abs(g - h) / 0.08)); for (let k = 0; k < n; k++) { const [t, u] = [k / n, (k + 1) / n]; s.bar(LINE, wall(a + (b - a) * t, h + (g - h) * t, 0.35), wall(a + (b - a) * u, h + (g - h) * u, 0.35), 0.5, wide); } } };
/** Rounds the corners of a line. */
const bend = (p) => { for (let r = 0; r < 2; r++) p = p.flatMap((q, i) => (i && i + 1 < p.length ? [[-0.25, p[i - 1]], [0.25, p[i + 1]]].map(([t, o]) => [q[0] + (o[0] - q[0]) * abs(t), q[1] + (o[1] - q[1]) * abs(t)]) : [q])); return p; };
const UP = 0.86, DOWN = 0.2, order = [...SIDES].sort((a, b) => b[0] - a[0]).map(([m, ...r]) => [m, ...r]);
order.forEach(([m, half, slope], i) => {
  const [next, h2, s2] = i + 1 < order.length ? order[i + 1] : [order[0][0] - 360, order[0][1], order[0][2]], from = m - half, to = next + h2, low = [from - slope, to + s2], mid = (low[0] + low[1]) / 2;
  // Over one side, down to a low point, and up to the next.
  run(bend([[m, UP], [from, UP], [low[0] > low[1] ? low[0] : mid, DOWN], [low[0] > low[1] ? low[1] : mid, DOWN], [to, UP], [next, UP]]));
  // A second line inside each side, and the short one that closes the triangle between two sides.
  if (i % 2 === 0 || m === -14) run(bend([[m + half - 1, 0.14], [m + half - 3, 0.17], [m + 15.5, 0.73], [m - 15.5, 0.73], [m - half + 3, 0.17], [m - half + 1, 0.14]]), 0.6);
  if (from - to > 14) run([[from - 6, 0.88], [to + 6, 0.88]], 0.6);
});
run(Array.from({ length: 73 }, (_, i) => [i * 5, 0.075 + 0.012 * sin((i / 72) * PI * 8)]), 0.7);
// The open concourse at street level is bright all evening.
for (let k = 0; k < N; k++) { const [a, b] = [k, k + 1].map((v) => (v / N) * 360); if (k % 6 < 5) s.quad("neon #ffdca6", wall(a, 0.005, 0.12), wall(b, 0.005, 0.12), wall(b, 0.05, 0.12), wall(a, 0.05, 0.12)); }

// ---- The tall doors that open to the Strip ----

const DOOR = SIDES[0][0];
for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((v) => DOOR + 21 - (v * 42) / 8 - 0.35 * (v === i ? 1 : -1)); for (const [h, g] of [[0.33, 0.5], [0.5, 0.67], [0.67, 0.8]]) s.quad(GLASS, wall(b, h, 0.18), wall(a, h, 0.18), wall(a, g, 0.18), wall(b, g, 0.18)); s.bar(DARK, wall(a, 0.32, 0.4), wall(a, 0.81, 0.4), 0.8, 0.5); }
for (const h of [0.32, 0.81]) for (let i = 0; i < 16; i++) s.bar(DARK, wall(DOOR - 21 + i * 2.625, h, 0.4), wall(DOOR - 21 + (i + 1) * 2.625, h, 0.4), 0.8, 0.7);

// ---- Names, on the roof for people who fly over it, and on the wall ----

const NAME = { face: LINE, deep: 0.5 };
for (const [m, high] of [[-20, 13.5], [160, 13.5]]) sign(s, "stadium", high, (x, up, o) => { const r0 = reach(m) * 0.77, a = m + ((x / r0) * 180) / PI, r = r0 - 0 + (up - high / 2) * -1, f = r / reach(a); return spot(a, r, roofAt(a, f) + 0.35 + o); }, NAME);
for (const [m, high, h] of [[-14, 4.6, 0.755], [DOOR + 14, 2.8, 0.235], [-120, 5, 0.6]]) sign(s, "stadium", high, (x, up, o) => { const r0 = reach(m), a = m + ((x / r0) * 180) / PI, g = h + up / rim(a); return wall(a, g, 0.35 + o); }, NAME);
// Four slim masts on the roof.
for (const a of [20, 110, 200, 290]) s.bar(CABLE, spot(a, reach(a) * 0.86, roofAt(a, 0.86)), spot(a, reach(a) * 0.86, roofAt(a, 0.86) + 9), 0.3);

// ---- The plaza around it, with its lights and palms ----

const { center } = JSON.parse(readFileSync(new URL("../../../places/us/las-vegas/place.json", import.meta.url), "utf8")), hills = groundFrom(JSON.parse(readFileSync(new URL("../../../places/us/las-vegas/scene.json", import.meta.url), "utf8")).hills);
const X = (PLACE[1] - center[1]) * 111_320 * cos((center[0] * PI) / 180), Y = (PLACE[0] - center[0]) * 111_320, level = hills([X * 2, Y * 2]), low = (a, r, lift = 0.95) => { const [x, , z] = spot(a, r, 0); return [x, hills([(X + x) * 2, (Y - z) * 2]) - level + lift, z]; };
const RINGS = [[-14, "neon #5c4a33"], [2, "neon #54432f"], [9, "neon #42362a"], [16, "neon #2f2822"], [23, "neon #1f1c1b"]];
for (let i = 0; i + 1 < RINGS.length; i++) for (let k = 0; k < N; k++) { const [a, b] = [k, k + 1].map((v) => (v / N) * 360), [p, m] = RINGS[i], q = RINGS[i + 1][0]; s.quad(m, low(a, reach(a) + p), low(a, reach(a) + q), low(b, reach(b) + q), low(b, reach(b) + p)); }
for (let k = 0; k < 60; k++) {
  const a = k * 6 + 2, r = reach(a) + (k % 2 ? 7 : 15), foot = low(a, r, 0), up = (v) => [foot[0], foot[1] + v, foot[2]];
  if (k % 3) { const tall = 8 + ((k * 7) % 5) * 0.5; s.bar("neon #6e5438", up(0), up(tall), 0.34); for (let f = 0; f < 8; f++) { const w = (f / 8) * 2 * PI + k, tip = (d, h) => [foot[0] + d * cos(w), foot[1] + tall + h, foot[2] + d * sin(w)], side = [-sin(w) * 0.42, 0, cos(w) * 0.42], add = (p, j) => p.map((v, c) => v + side[c] * j), [c, m, e] = [tip(0, 0), tip(1.5, 0.75), tip(2.9, -0.35)]; for (const flip of [0, 1]) { const g = "neon #2f5128", A = [add(c, -0.3), add(c, 0.3), add(m, 1), add(m, -1)]; s.quad(g, ...(flip ? [...A].reverse() : A)); const T = [add(m, -1), add(m, 1), e]; s.tri(g, ...(flip ? [...T].reverse() : T)); } } }
  else { s.bar(CABLE, up(0), up(9), 0.2); s.bar("neon #fff0cf", up(9), up(9.7), 0.7); }
}

writeFileSync(out, glb(s));
console.log(`${[...s.sets.values()].reduce((n, p) => n + p.length / 9, 0)} triangles, ${TOP} m above the street.`);
