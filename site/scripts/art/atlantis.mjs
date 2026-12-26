// Atlantis, The Palm: pink wings and towers with green copper spires, around a tall pointed arch.
// Most pieces reach through the whole building, so one piece draws its front and its back.
// Run with: node site/scripts/art/atlantis.mjs
import { circle, drawing, grown, mix, save } from "./dubai-shapes.mjs";

const { abs, max, min, sin, cos, PI, hypot, atan2, round } = Math;
// u runs along the main building toward the northeast, and v toward the city, where the front is.
const PINK = "#e2a488", LIGHT = "#ecbca2", CREAM = "#ecd8c4", GREEN = "#5d9a85", PALE = "#9fb8a2", GLASS = "#5c8a8c", SHADE = "#54474a";
const d = drawing([25.1304, 55.117], 39.5, [CREAM, LIGHT, GREEN]), { put, box, facet, disc } = d;
const MID = 4.5, BACK = -6.8, FRONT = 20.5;

/** A place inside four corners: t runs from the first side to the last one, and s across. Both are 0 to 1, and `more` widens in meters. */
const frame = ([a, b, c, e]) => { // a and b at t = 0, c and e at t = 1, on the sides of b and a
  const long = hypot(mix(c[0], e[0], 0.5) - mix(a[0], b[0], 0.5), mix(c[1], e[1], 0.5) - mix(a[1], b[1], 0.5)), wide = hypot(a[0] - b[0], a[1] - b[1]);
  const at = (t, s) => [0, 1].map((k) => mix(mix(a[k], b[k], s), mix(e[k], c[k], s), t));
  return { long, wide, at, slab: (t0, t1, more = 0, ends = 0) => [at(t0 - ends / long, -more / wide), at(t1 + ends / long, -more / wide), at(t1 + ends / long, 1 + more / wide), at(t0 - ends / long, 1 + more / wide)] };
};
/** A stretch of hotel: glass between piers, with a balcony on every floor, tall arched windows on top and a cornice. */
function wing(f, t0, t1, top, bays, { crown = 9.6, floor = 3.25, foot = 5.6 } = {}) {
  const shelf = top - crown, floors = max(1, round((shelf - foot) / floor)), each = (shelf - foot) / floors, bay = (t1 - t0) / bays;
  put(f.slab(t0, t1, -0.9), 0, shelf + 1, GLASS, { windows: "glass" });
  put(f.slab(t0, t1), 0, foot, PINK); for (const t of [t0, t1 - 0.7 / f.long]) put(f.slab(t, t + 0.7 / f.long, -0.05), foot, shelf, PINK);
  for (let k = 0; k < floors; k++) put(f.slab(t0, t1, -0.1), foot + k * each, foot + k * each + 0.95, LIGHT);
  for (let k = 0; k <= bays; k++) { const w = (k % bays ? 0.62 : 1) / f.long, t = min(t1 - w, max(t0 + w, t0 + k * bay)); put(f.slab(t - w, t + w, 0.35), foot, shelf, k % 2 ? LIGHT : PINK); }
  put(f.slab(t0, t1, 0.7), shelf, shelf + 0.7, CREAM);
  put(f.slab(t0, t1, 0.05), shelf + 0.7, top - 1, PINK, { roofColor: "#cbb7a6" });
  for (let k = 0; k < bays; k++) { const t = t0 + (k + 0.5) * bay, w = (bay * f.long * 0.3) / f.long, high = min(top - 2.6, shelf + 5.2); put(f.slab(t - w, t + w, 0.14), shelf + 1.5, high + 1.3, GLASS, { roof: "gable", roofHeight: 1.3, ...(f.wide < 2 * w * f.long && { ridge: "short" }) }); }
  put(f.slab(t0, t1, 0.65, 0.3), top - 1, top - 0.45, CREAM); put(f.slab(t0, t1, 1, 0.6), top - 0.45, top, LIGHT, { roofColor: "#cbb7a6" });
}
const turned = (u, v, a, b, angle) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [u + x * cos(angle) - y * sin(angle), v + x * sin(angle) + y * cos(angle)]);
/** The top of a tower: a cornice, a smaller lantern with a window on each side, and a green spire that flares at its foot. */
function crown(u, v, a, b, low, lantern, tip, angle = 0) {
  const ring = turned(u, v, a, b, angle), small = min(a, b) * 0.72, r = small * 0.94, tall = lantern - low, h = tip - lantern;
  put(grown(ring, 0.5), low - 0.9, low - 0.35, CREAM); put(grown(ring, 1), low - 0.35, low + 0.35, LIGHT, { roofColor: CREAM });
  put(grown(turned(u, v, small * 1.12, small * 1.12, angle), 0), low + 0.35, low + tall * 0.2, PINK);
  put(turned(u, v, small, small, angle), low + tall * 0.2, lantern - 0.5, PINK);
  for (const q of [0, PI / 2]) put(turned(u, v, small * 0.3, small + 0.1, angle + q), low + tall * 0.3, low + tall * 0.78, SHADE, { roof: "gable", roofHeight: round(tall * 18) / 100 });
  put(grown(turned(u, v, small, small, angle), 0.55), lantern - 0.5, lantern, CREAM);
  for (const [low2, high, w] of [[0, 0.3, 1], [0.12, 0.52, 0.66], [0.3, 0.78, 0.38], [0.5, 1, 0.17]]) put(circle(u, v, r * w * 1.18, 8, angle + PI / 8), lantern + h * low2, lantern + h * high, GREEN, { roof: "pointed", roofHeight: round(h * (high - low2) * 96) / 100 });
}
/** A tower with a tall strip of balconies in the middle of its front and back. */
function tower(u, half, back, front, low, lantern, tip, { strip, setback = low - 11, ornament = true }) {
  const m = (back + front) / 2, deep = (front - back) / 2;
  box(u - half, u + half, back, front, 0, setback, PINK); box(u - half - 0.35, u + half + 0.35, back - 0.35, front + 0.35, 6, 6.8, CREAM);
  box(u - half + 0.25, u + half - 0.25, back + 0.6, front - 0.6, setback, low, PINK);
  for (const s of [-1, 1]) box(u + s * (half - 0.5) - 0.5, u + s * (half - 0.5) + 0.5, back - 0.25, front + 0.25, 6.8, low - 0.9, LIGHT);
  // The strip, with a pointed top, a pale frame around it and a balcony on every floor.
  const w = half * 0.42, end = strip;
  box(u - w - 0.55, u + w + 0.55, back - 0.2, front + 0.2, 8, end + 3.4, CREAM, { roof: "gable", roofHeight: 3 });
  box(u - w, u + w, back - 0.3, front + 0.3, 8.5, end + 2.6, SHADE, { roof: "gable", roofHeight: 2.6 });
  for (let h = 9; h < end - 1; h += 3.25) { box(u - w, u + w, back - 0.55, front + 0.55, h, h + 1.05, LIGHT); }
  for (const s of [-1, 1]) box(u + s * w * 0.42 - 0.18, u + s * w * 0.42 + 0.18, back - 0.45, front + 0.45, 8.5, end - 1, PINK);
  if (ornament) for (const [r, h, c] of [[2, 0, CREAM], [1.3, 0.12, "#d8bda4"]]) { const y = end + 7.4; box(u - r, u + r, back - 0.2 - h, front + 0.2 + h, y, y + r, c, { roof: "gable", roofHeight: r - 0.05 }); box(u - r, u + r, back - 0.2 - h, front + 0.2 + h, y - r * 0.9, y, c); }
  crown(u, m, half, min(deep, half * 1.15), low, lantern, tip);
}

// The main building: a wing on each side, and a tower at both ends of each.
const INNER = 27, HALF = 6.8, OUTER = [-77.5, 85.5];
for (const s of [-1, 1]) {
  const from = MID + s * (INNER + HALF), to = OUTER[s < 0 ? 0 : 1] - s * 6, [a, b] = [min(from, to), max(from, to)];
  wing(frame([[a, BACK], [a, FRONT], [b, FRONT], [b, BACK]]), 0, 1, 58.7, 11);
  tower(MID + s * INNER, HALF, BACK - 1.4, FRONT + 1.6, 75.4, 84, 93, { strip: 61 });
  tower(OUTER[s < 0 ? 0 : 1], 6.2, BACK - 0.2, FRONT + 1, 62.9, 68.6, 77, { strip: 52, ornament: false });
}

// The arch: wide in the middle, pinched near its foot and pointed on top.
const OPEN = 16.9, WAIST = 27, APEX = 48.2, over = (x) => WAIST + (APEX - WAIST) * (1 - min(1, abs(x) / OPEN) ** 1.08) ** 0.6, under = (x) => 12.5 + 14.5 * max(0, (abs(x) - 13.2) / (OPEN - 13.2)) ** 1.7, EDGE = INNER - HALF;
const A0 = -3, A1 = 17.4, MANY = 56, steps = Array.from({ length: MANY + 1 }, (_, k) => { const x = (2 * k) / MANY - 1; return OPEN * (0.25 * x + 0.75 * sin((x * PI) / 2)); });
for (let k = 0; k < MANY; k++) {
  const [a, b] = [steps[k], steps[k + 1]], [p, q] = [over(a), over(b)], x = MID + a, y = MID + b;
  box(x, y, A0, A1, min(max(p, q), 56), 57, PINK);
  // A pale edge follows the curve on both faces.
  for (const [v0, v1] of [[A0 - 0.3, A0 + 0.5], [A1 - 0.5, A1 + 0.3]]) facet([[x, v0, p + 1.9], [y, v0, q + 1.9], [y, v1, q + 1.9], [x, v1, p + 1.9]], min(p, q), CREAM);
}
for (const s of [-1, 1]) {
  box(MID + s * OPEN, MID + s * EDGE, A0, A1, 0, 57, PINK);
  for (let k = 0; k < 7; k++) { const [a, b] = [k, k + 1].map((i) => mix(13.2, OPEN, i / 7)); facet([[MID + s * a, A0, under(a)], [MID + s * b, A0, under(b)], [MID + s * b, A1, under(b)], [MID + s * a, A1, under(a)]], 0, PINK); }
  for (const h of [13, 14.2]) box(MID + s * 12.7, MID + s * 14.4, A0 - 0.4, A1 + 0.4, h - 0.9, h - 0.3, CREAM);
  // Panels beside the arch.
  box(MID + s * 9.6, MID + s * 19, A0 - 0.12, A1 + 0.12, 50.2, 54.6, LIGHT);
}
// The bridge over it, with arched windows, and a pavilion under a green dome.
box(MID - EDGE, MID + EDGE, A0 - 1.5, A1 + 1.5, 56.4, 57.3, CREAM); box(MID - EDGE, MID + EDGE, A0 - 1, A1 + 1, 55.7, 56.4, LIGHT);
for (let u = -18.6; u < 19; u += 3.1) box(MID + u - 0.3, MID + u + 0.3, A0 - 1.1, A1 + 1.1, 54.9, 55.7, CREAM);
box(MID - EDGE, MID + EDGE, A0 + 0.9, A1 - 0.9, 57.3, 64.2, GLASS, { windows: "none" });
for (const s of [-1, 1]) for (let k = 0; k < 5; k++) box(MID + s * (7.6 + k * 3.1) - 0.55, MID + s * (7.6 + k * 3.1) + 0.55, A0, A1, 57.3, 62.6, k % 2 ? CREAM : LIGHT);
box(MID - EDGE, MID + EDGE, A0 - 0.2, A1 + 0.2, 62.2, 63.7, PINK); box(MID - EDGE, MID + EDGE, A0 - 0.8, A1 + 0.8, 63.7, 64.4, CREAM, { roofColor: "#cbb7a6" });
box(MID - 6.6, MID + 6.6, A0 - 1.6, A1 + 1.6, 57.3, 66, PINK); box(MID - 7.3, MID + 7.3, A0 - 2.2, A1 + 2.2, 66, 66.8, CREAM);
box(MID - 2.6, MID + 2.6, A0 - 1.8, A1 + 1.8, 58, 64.2, GLASS, { roof: "gable", roofHeight: 2.2 });
for (const s of [-1, 1]) box(MID + s * 5.7 - 0.5, MID + s * 5.7 + 0.5, A0 - 1.95, A1 + 1.95, 57.3, 66, LIGHT);
{ const v = (A0 + A1) / 2; for (const [r, low, high] of [[8.6, 66.8, 69.4], [6.4, 68, 71.2], [4.2, 70, 72.8]]) disc(MID, v, r, low, high, PALE, { roof: "pointed", roofHeight: round((high - low) * 95) / 100 }, 16); disc(MID, v, 1.5, 71.5, 74, GREEN, { roof: "dome", roofHeight: 1.7 }, 10); disc(MID, v, 0.4, 74, 76.4, GREEN, { roof: "pointed", roofHeight: 2.2 }, 6); }

// The lobby under the arch: a round hall with columns and a green dome, and a canopy in front of it.
box(MID - 13.4, MID + 13.4, A0, FRONT + 2, 0, 10.6, PINK); box(MID - 14, MID + 14, A0 - 0.6, FRONT + 2.6, 10.6, 11.5, CREAM, { roofColor: PALE });
{ const v = 21.5; disc(MID, v, 9.6, 0, 11.6, GLASS, { windows: "glass" }, 24); for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; disc(MID + 10.2 * cos(a), v + 10.2 * sin(a), 0.6, 0, 11.4, CREAM, {}, 6); }
  disc(MID, v, 11.2, 11.4, 12.5, CREAM, {}, 24); disc(MID, v, 10, 12.5, 17.6, GREEN, { roof: "dome", roofHeight: 4.7 }, 20); disc(MID, v, 1.6, 17, 19.4, CREAM, {}, 8); disc(MID, v, 2, 19.4, 22, GREEN, { roof: "pointed", roofHeight: 2.5 }, 8);
  box(MID - 7.5, MID + 7.5, 27, 34, 5.6, 7.8, PALE, { roof: "gable", roofHeight: 1.6 }); for (const s of [-1, 1]) for (const y of [29, 33]) box(MID + s * 6.4 - 0.5, MID + s * 6.4 + 0.5, y - 0.5, y + 0.5, 0, 5.7, CREAM); }
// Low halls along the foot of both wings.
for (const s of [-1, 1]) { const [a, b] = [MID + s * 15, MID + s * 66].sort((x, y) => x - y); box(a, b, FRONT, FRONT + 6.5, 0, 6.6, PINK, { windows: "separate" }); box(a - 0.5, b + 0.5, FRONT, FRONT + 7, 6.6, 7.3, CREAM, { roofColor: PALE }); }

/** An arm at the end of the building: it steps down twice, and ends in a block with three turrets. */
function arm(corners, bays) {
  const f = frame(corners), [p, q] = [f.at(0, 0.5), f.at(1, 0.5)], angle = atan2(q[1] - p[1], q[0] - p[0]), last = 1 - 13 / f.long, first = 0.38;
  wing(f, 0, first, 47, max(2, round(bays * 0.4)), { crown: 7 });
  wing(f, first, last, 38, max(3, round(bays * 0.6)), { crown: 5.4 });
  // The end: three blocks side by side, the middle one taller.
  for (const [s0, s1, top, lantern, tip] of [[-0.02, 0.36, 35, 38.4, 43.4], [0.64, 1.02, 35, 38.4, 43.4], [0.33, 0.67, 39.6, 43, 48.4]]) {
    const middle = s0 > 0.1 && s1 < 0.9, out = (middle ? 1.6 : 0.4) / f.long, ring = [f.at(last, s0), f.at(1 + out, s0), f.at(1 + out, s1), f.at(last, s1)], c = [0, 1].map((k) => ring.reduce((n, x) => n + x[k], 0) / 4), a = ((1 - last + out) * f.long) / 2, b = ((s1 - s0) * f.wide) / 2;
    put(ring, 0, top, PINK, { windows: "separate" });
    if (middle) { const g = f.at(1 + out, 0.5), wide = 1.9; put(turned(g[0], g[1], 0.35, wide, angle), 6, top - 4, CREAM); for (let h = 8; h < top - 7; h += 3.4) put(turned(g[0], g[1], 0.5, wide * 0.6, angle), h, h + 2, GLASS); }
    crown(c[0], c[1], a, b, top, lantern, tip, angle);
  }
}
arm([[116.1, -6.6], [86.1, -6.5], [119.7, -64.8], [139.2, -48.8]], 9);
arm([[91, 20.2], [116.6, 15.6], [133.7, 45.2], [112.7, 58.9]], 6);
arm([[-100.9, 5], [-81.1, 20.9], [-105.3, 61.3], [-126.3, 48]], 7);
arm([[-78.9, -7.4], [-100.9, 5], [-116.9, -25.4], [-94.9, -36.6]], 5);
arm([[-94.9, -36.6], [-86.2, -20], [-61.2, -34], [-70.5, -50.2]], 4);
// The joints between the main building and its arms.
put([[86.1, -6.5], [116.1, -6.6], [116.6, 15.6], [91, 20.2]], 0, 47, PINK, { windows: "separate", roofColor: "#cbb7a6" }); put([[-78.9, -7.4], [-81.1, 20.9], [-100.9, 5]], 0, 47, PINK, { windows: "separate", roofColor: "#cbb7a6" });

save("w89790675", d.list, "The outline follows OpenStreetMap, and the height of 93 m is published. The towers, the arch, the lobby, the arms' steps and the colors are estimated from a photo of the front. The back is drawn like the front.", ["https://www.openstreetmap.org/way/89790675", "https://en.wikipedia.org/wiki/Atlantis,_The_Palm", "https://commons.wikimedia.org/wiki/File:Atlantis_Hotel_@_On_the_Palm_Jumeirah_Monorail_@_Dubai_-_15689952998.jpg"]);
