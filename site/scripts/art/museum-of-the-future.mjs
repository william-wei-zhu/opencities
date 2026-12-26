// The Museum of the Future: a silver ring with dark windows on a green hill. Its slim end faces southwest, and its broad end northeast.
// The upper side is made of sloping facets, and the rest of thin layers, because sections can slope only at the top.
// Run with: node site/scripts/art/museum-of-the-future.mjs
import { drawing, mix, save } from "./dubai-shapes.mjs";

const { sqrt, abs, max, min, sin, cos, PI, hypot, round } = Math;
const mean = (a, b) => (a + b) / 2;
const DARK = "#1d2730", GRASS = "#62834a", WHITE = "#eceeed";
// The ring seen from the side: an outer oval and an oval hole nearer to the slim end. All in meters, and `v` is its middle.
const O = { u: 1, h: 45.8, a: 53, b: 32 }, H = { u: -8, h: 45, a: 29, b: 14.8 }, MID = -1.5;
const thick = (u) => mix(13.5, 19, min(1, max(0, (u + 45) / 90)));
/** Half the thickness of the ring at a spot seen from the side, or 0 outside it. */
function half(u, h) {
  const o = hypot((u - O.u) / O.a, (h - O.h) / O.b), i = hypot((u - H.u) / H.a, (h - H.h) / H.b);
  if (o >= 1 || i <= 1) return 0;
  const f = (1 - o) * 40, g = (i - 1) * 21, s = (g - f) / (g + f);
  return thick(u) * (1 - abs(s) ** 2.3) ** (1 / 2.1);
}
const reach = (e, h) => { const k = 1 - ((h - e.h) / e.b) ** 2; return k <= 0 ? null : [e.u - e.a * sqrt(k), e.u + e.a * sqrt(k)]; };
/** The outlines of the ring between two heights. They stay just inside its skin. */
function loops(low, high, many, whole) {
  const at = [low, high + 0.45], o = at.map((h) => reach(O, h)), i = at.map((h) => reach(H, h)).filter(Boolean);
  if (o.some((x) => !x)) return [];
  const from = max(...o.map((x) => x[0])), to = min(...o.map((x) => x[1])), spans = i.length ? [[from, min(...i.map((x) => x[0]))], [max(...i.map((x) => x[1])), to]] : [[from, to]];
  return spans.filter(([a, b]) => b - a > 1.2).map(([a, b]) => {
    const n = i.length ? many : whole, us = Array.from({ length: n + 1 }, (_, k) => (a + b) / 2 - (cos((k / n) * PI) * (b - a)) / 2), D = us.map((u) => max(0.12, min(...at.map((h) => half(u, h)))));
    return [...us.map((u, k) => [u, MID - D[k]]), ...us.map((u, k) => [u, MID + D[k]]).reverse()];
  });
}

// Made-up strokes in the spirit of the building's writing, but not its words. X runs along the ring, and Y around the tube, both in meters.
let seed = 71; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ROUND = 216, TUBE = 13.5;
const strokes = [], marks = [];
/** A stroke through some spots. It is widest a third of the way along, and thin at both ends, like a reed pen's. */
const line = (points, w, flat = false) => strokes.push(points.map(([x, y], k) => { const t = k / (points.length - 1); return [x, y, flat ? w : w * (t < 0.35 ? mix(0.55, 1, t / 0.35) : mix(1, 0.22, (t - 0.35) / 0.65))]; }));
const curve = (many, at) => Array.from({ length: many + 1 }, (_, k) => at(k / many)), dot = (x, y, r = 1.05) => strokes.push([[x - r, y, 0.08], [x, y, r * 0.92], [x + r, y, 0.08]]);
const ROWS = [-15.4, -3.2, 9, 21.2, 33.4, 45.6, 57.8], BIG = 1.18;
for (const [row, Y] of ROWS.entries()) for (let x = row * 4; x < ROUND / BIG + row * 4 - 6; ) {
  if (marks.at(-1)?.[1] !== Y) marks.push([strokes.length, Y]);
  const y = chance() * 1.4 - 0.7, kind = chance(), t = 0.86 + chance() * 0.3;
  if (kind < 0.3) { const w = 7 + chance() * 5, deep = 3.6 + chance() * 1.8; line(curve(6, (k) => { const a = PI * (0.02 + k * 0.94); return [x + w / 2 - (w / 2) * cos(a), y + 2 - deep * sin(a)]; }), t); dot(x + w / 2, y + 2.3); if (chance() < 0.5) dot(x + w / 2 + 2.4, y + 2.6); x += w + 1.7; }
  else if (kind < 0.52) { const tall = 6.4 + chance() * 2; line(curve(3, (k) => [x + 1.2 - 0.6 * sin(k * PI), y + tall / 2 - k * tall]), t * 1.05); x += 3.5; }
  else if (kind < 0.8) { const w = 8 + chance() * 4; line(curve(7, (k) => [x + k * w, y - 1.6 + 1.5 * sin(k * PI * 3) * (1 - k * 0.5)]), t); if (chance() < 0.6) line([[x + w * 0.25, y + 3.4], [x + w * 0.5, y + 3.2], [x + w * 0.85, y + 1.9]], t * 0.8); else { dot(x + w * 0.4, y + 3.1); dot(x + w * 0.66, y + 2.9); } x += w + 1.5; }
  else { const r = 1.7 + chance() * 0.7; line(curve(6, (k) => [x + r - r * cos(k * 2 * PI), y + 0.8 + r * sin(k * 2 * PI)]), t * 0.72, true); line(curve(3, (k) => [x + 2 * r + k * 4, y + 0.6 - 3.4 * k ** 1.5]), t * 0.85); x += 2 * r + 4.6; }
}
// The rows lie next to each other around the tube, so each stroke moves to its own row and grows.
{ let at = 0; for (const s of strokes) { while (marks[at + 1]?.[0] <= strokes.indexOf(s)) at++; for (const q of s) { q[0] *= BIG; q[1] = marks[at][1] + q[1] * BIG; q[2] *= BIG; } } }
/** The spot on the skin at (X, Y), moved out by `off`. Y is 0 in the middle of the northwest side, and 42.4 in the middle of the southeast side. */
function spot(x, y, off = 0.14) {
  const turn = TUBE * PI, Y = ((y + turn / 2) % (2 * turn) + 2 * turn) % (2 * turn) - turn / 2, side = Y > turn / 2 ? 1 : -1, want = sin(min(PI / 2 - 0.02, max(-PI / 2 + 0.02, (side > 0 ? turn - Y : Y) / TUBE))), a = (x / ROUND) * 2 * PI;
  const o = [O.u + O.a * cos(a), O.h + O.b * sin(a)], i = [H.u + H.a * cos(a), H.h + H.b * sin(a)]; let low = 0, high = 1, u, h;
  for (let k = 0; k < 22; k++) { const t = (low + high) / 2; u = mix(i[0], o[0], t); h = mix(i[1], o[1], t); const f = (1 - hypot((u - O.u) / O.a, (h - O.h) / O.b)) * 40, g = (hypot((u - H.u) / H.a, (h - H.h) / H.b) - 1) * 21; if ((g - f) / (g + f) < want) low = t; else high = t; }
  const D = max(0.05, half(u, h)), e = 0.3, n = [-(half(u + e, h) - half(u - e, h)) / (2 * e), side, -(half(u, h + e) - half(u, h - e)) / (2 * e)], l = hypot(...n) || 1;
  return { p: [u + (n[0] / l) * off, MID + side * D + (n[1] / l) * off, h + (n[2] / l) * off], up: n[2] / l, n };
}

const d = drawing([25.21907, 55.28182], 40, [DARK, "#3d4750", WHITE]), { put, facet } = d;
// The body in thin layers. The lower side mirrors the ground, so it is darker and warmer.
const shade = (h) => { const t = min(1, max(0, (h - 14) / 52)), c = [[150, 150, 146], [188, 196, 204]], p = [0, 1, 2].map((k) => Math.round(mix(c[0][k], c[1][k], t ** 0.8))); return `#${p.map((n) => n.toString(16).padStart(2, "0")).join("")}`; };
const cuts = [14.2]; while (cuts.at(-1) < 77) { const h = cuts.at(-1), near = min(abs(h - (H.h + H.b)), 9); cuts.push(min(77, h + (h > 46 && h < 60 ? max(0.3, 0.3 + near * 0.09) : 1))); }
for (let k = 0; k < cuts.length - 1; k++) for (const ring of loops(cuts[k], cuts[k + 1], 13, 26)) put(ring, cuts[k], cuts[k + 1], shade(cuts[k]));

// The top of the ring, and the floor of its hole, as facets.
const highest = (u, v, top) => { let h = top; for (; h > 10 && half(u, h) < v; h -= 0.25); let a = h, b = h + 0.25; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (half(u, m) < v) b = m; else a = m; } return a; };
function skin(from, to, top, nu, nv, lowest) {
  const us = Array.from({ length: nu + 1 }, (_, k) => (from + to) / 2 - (cos((k / nu) * PI) * (to - from)) / 2), grid = us.map((u) => {
    const ceiling = top(u); let best = 0, where = ceiling; for (let h = ceiling; h > lowest; h -= 0.25) { const D = half(u, h); if (D > best) { best = D; where = h; } }
    return Array.from({ length: nv + 1 }, (_, j) => { const t = -cos((j / nv) * PI); return [u, MID + t * best, best < 0.2 ? where : abs(t) > 0.999 ? where : highest(u, abs(t) * best, ceiling)]; });
  });
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]], low = min(...q.map((p) => p[2])); facet(q, low - 0.5, shade(q[0][2] + 8)); }
}
skin(O.u - O.a + 0.2, O.u + O.a - 0.2, (u) => O.h + O.b * sqrt(1 - ((u - O.u) / O.a) ** 2), 26, 12, 40);
skin(H.u - H.a * 0.97, H.u + H.a * 0.97, (u) => H.h - H.b * sqrt(1 - ((u - H.u) / H.a) ** 2), 14, 8, 14);
// Beside the hole, the lower half of the ring still looks up a little.
for (const [from, to, many] of [[H.u + H.a, H.u + H.a + 20, 7], [H.u - H.a, H.u - H.a - 9, 4]]) for (const s of [-1, 1]) {
  const rail = (k) => { const u = mix(from, to, (k / many) ** 1.4), waist = half(u, H.h); let best = waist, where = H.h; for (let h = H.h; h > 14; h -= 0.25) { const D = half(u, h); if (D > best) { best = D; where = h; } } return Array.from({ length: 5 }, (_, j) => { const v = mix(waist, best, sin((j / 4) * (PI / 2))); return [u, MID + s * v, j === 4 ? where : j ? highest(u, v, H.h) : H.h]; }); };
  for (let k = 0; k < many; k++) { const [a, b] = [rail(k), rail(k + 1)]; for (let j = 0; j < 4; j++) { const q = [a[j], b[j], b[j + 1], a[j + 1]]; for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const low = min(...t.map((p) => p[2])); facet(t, low - 0.5, shade(t[0][2] + 8)); } } }
}

// The dark windows: sloping pieces where the skin looks up, and short upright ones where it is steep or looks down.
for (const pen of strokes) {
  for (let k = 0; k < pen.length - 1; k++) {
  const [a, b] = [pen[k], pen[k + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], corner = ([x, y, w], way) => spot(x - t[1] * w * way, y + t[0] * w * way);
  const c = [corner(a, -1), corner(b, -1), corner(b, 1), corner(a, 1)], hs = c.map((q) => q.p[2]), m = spot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  // The underside is hardly seen, and flat pieces would stick out of it.
  if (min(...hs) < 15.5 || m.up < -0.62) continue;
  if (m.up > 0.07) { facet(c.map((q) => q.p), min(...hs) - 0.4, DARK); continue; }
  // An upright piece: cut into strips across, each as tall as the stroke is there.
  const flat = c.map((q) => q.p), across = [flat[2][0] + flat[1][0] - flat[0][0] - flat[3][0], flat[2][1] + flat[1][1] - flat[0][1] - flat[3][1]], up = abs(flat[2][2] + flat[1][2] - flat[0][2] - flat[3][2]), long = hypot(...across), side = [flat[3][0] - flat[0][0], flat[3][1] - flat[0][1]];
  const n = [m.n[0], m.n[1]], nl = hypot(...n) || 1, into = [(-n[0] / nl) * 0.5, (-n[1] / nl) * 0.5], steep = up > long;
  // Which two edges run up and which run along: a steep stroke is cut by height, and a flat one along its length.
  const rails = steep ? [[flat[0], flat[1]], [flat[3], flat[2]]] : [[flat[0], flat[1]], [flat[3], flat[2]]], parts = steep ? max(1, Math.round(abs(rails[0][1][2] - rails[0][0][2]) / 0.62)) : max(1, Math.round(long / 2 / 1.3));
  for (let i = 0; i < parts; i++) {
    const at = (r, q) => r[0].map((v, j) => mix(v, r[1][j], q)), q = [at(rails[0], i / parts), at(rails[0], (i + 1) / parts), at(rails[1], (i + 1) / parts), at(rails[1], i / parts)];
    if (steep) { const [e, f] = [0, 1].map((j) => at(rails[j], (i + (m.up > -0.1 ? 0.5 : rails[j][0][2] < rails[j][1][2] ? 0.2 : 0.8)) / parts)), zs = [mean(q[0][2], q[3][2]), mean(q[1][2], q[2][2])]; put([[e[0], e[1]], [f[0], f[1]], [f[0] + into[0], f[1] + into[1]], [e[0] + into[0], e[1] + into[1]]], min(...zs), max(...zs), DARK); }
    else { const above = q[0][2] + q[1][2] > q[2][2] + q[3][2] ? [q[0], q[1]] : [q[3], q[2]], below = above[0] === q[0] ? [q[3], q[2]] : [q[0], q[1]], base = mean(below[0][2], below[1][2]), k = m.up > -0.1 ? 0 : 0.8; for (const j of [0, 1]) above[j] = [mix(above[j][0], below[j][0], k), mix(above[j][1], below[j][1], k), above[j][2]]; facet([[above[0][0], above[0][1], above[0][2]], [above[1][0], above[1][1], above[1][2]], [above[1][0] + into[0], above[1][1] + into[1], above[1][2]], [above[0][0] + into[0], above[0][1] + into[1], above[0][2]]], min(base, min(above[0][2], above[1][2]) - 0.1), DARK); }
  }
}
}

// The green hill.
const HILL = { u: 0, v: 0, a: 76, b: 29, top: 17.6 }, hill = (r) => HILL.top * (1 - r ** 3.4) ** 0.85, RINGS = [0, 0.45, 0.65, 0.79, 0.9, 0.965, 1], AROUND = 28;
for (let k = 0; k < AROUND; k++) for (let j = 1; j < RINGS.length; j++) {
  const at = (r, n) => { const a = (n / AROUND) * 2 * PI, c = cos(a), s = sin(a), e = (abs(c) ** 2.6 + abs(s) ** 2.6) ** (-1 / 2.6); return [HILL.u + HILL.a * r * e * c, HILL.v + HILL.b * r * e * s, max(0.05, hill(r))]; };
  const q = [at(RINGS[j], k), at(RINGS[j], k + 1), at(RINGS[j - 1], k + 1), at(RINGS[j - 1], k)]; facet(j === 1 ? q.slice(0, 3) : q, 0, GRASS);
}
// The entrance on the southeast side: a white wave over a wall of glass.
const wave = (x) => 1.6 + 8.4 * cos(min(1, abs(x) / 17) * (PI / 2)) ** 2, FRONT = 30;
for (let x = -20; x < 20; x += 2) { const wide = 2, [a, b] = [wave(x), wave(x + wide)], u = x - 2.3; facet([[u, 12, a + 0.6], [u + wide, 12, b + 0.6], [u + wide, FRONT, b], [u, FRONT, a]], max(0, min(a, b) - 0.75), WHITE); if (min(a, b) > 3) put([[u, 17], [u + wide, 17], [u + wide, FRONT - 2.4], [u, FRONT - 2.4]], 0, min(a, b) - 0.6, "#7f97a3", { windows: "glass" }); }

save("r23154417", d.list, "The direction, the broad and the slim end and the main entrance follow OpenStreetMap. The height of 77.8 m is published. The ring's length, its hole, its thickness, the hill and the colors are estimated from photos. The dark windows are made-up strokes, not the building's real writing.", ["https://www.openstreetmap.org/relation/23154417", "https://en.wikipedia.org/wiki/Museum_of_the_Future", "https://commons.wikimedia.org/wiki/File:Museum_of_the_Future_8.jpg", "https://commons.wikimedia.org/wiki/File:Museum_of_the_Future_9.jpg", "https://commons.wikimedia.org/wiki/File:Museum_of_the_Future_11.jpg", "https://commons.wikimedia.org/wiki/File:Museum_of_the_Future.jpg", "https://commons.wikimedia.org/wiki/File:5034_entering_World_Trade_Centre_Station,_Dubai_Metro_20240426.jpg"]);
