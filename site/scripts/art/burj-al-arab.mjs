// The Burj Al Arab: two wings in a V behind a sail of white fabric, between two bowed steel ribs that meet at the top of the mast.
// Run with: node site/scripts/art/burj-al-arab.mjs
import { circle, drawing, mix, save } from "./dubai-shapes.mjs";

const { min, sin, PI, hypot, abs } = Math;
// u is 0 at the mast, on the side of the sea, and grows toward the sail, on the side of the land.
const WHITE = "#f1f2f1", STEEL = "#e0e2e3", BAND = "#eef0f1", FABRIC = "#f6f4ee", BLUE = "#2a63ad", DARK = "#3b4650", SIDE = 0.4195, ROOF = 200;
const d = drawing([25.1416842, 55.1848037], 128.4, [WHITE, STEEL, BAND, FABRIC, "#f4f5f5", "#dfe2e1"]), { put, box, beam, disc } = d;

/** Where the bowed ribs are at a height, and how far they stand from the middle. */
const rib = (h) => (h < 60 ? 103.4 - 8 * ((60 - h) / 60) ** 2 : 103.4 - 89.4 * ((h - 60) / 212) ** 2.15), out = (u) => 5.4 + 0.59 * (u - 14) - 0.00172 * (u - 14) ** 2;
/** The front corner of a wing, and the curve between the two. */
const corner = (h) => rib(h) - 8.4, front = (h, v) => { const c = corner(h), w = c * SIDE; return c + 0.36 * w * (1 - (v / w) ** 2); };
const body = (h, by = 0) => {
  const c = corner(h), w = c * SIDE + by, arc = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1].map((k) => [front(h, k * c * SIDE) + (abs(k) === 1 ? 0 : by), k * w]);
  return [[12, -5 - by], ...arc, [12, 5 + by]];
};

// The base, with its entrance, then 28 tall floors of blue glass between white bands.
put(body(30, 1.2), 0, 3.2, "#d8d2c5"); put(body(30, 0.4), 3.2, 6, BAND);
for (let i = 0; i < 28; i++) {
  const low = 6 + i * 6.93, h = low + 3;
  put(body(h), low, low + 3.75, BLUE, { windows: "glass" });
  put(body(h, 0.3), low + 3.75, low + 6.93, BAND);
}
put(body(ROOF, 0.45), ROOF, ROOF + 1.3, WHITE, { roofColor: "#c9ccca" });
// Where a wing meets the mast there is a dark strip of windows.
for (const s of [-1, 1]) for (let i = 0; i < 28; i++) box(12.5, 17, s * 5.3, s * 7.9, 6.6 + i * 6.93, 10.6 + i * 6.93, DARK, { windows: "glass" });

// The sail: twelve panels of fabric, each blown out a little.
const PANELS = 12, FOOT = 13, HEAD = 187, PARTS = 7;
for (let i = 0; i < PANELS * PARTS; i++) {
  const [low, high] = [i, i + 1].map((k) => mix(FOOT, HEAD, k / (PANELS * PARTS))), h = (low + high) / 2, t = ((i % PARTS) + 0.5) / PARTS, w = corner(h) * SIDE * 0.64, puff = 0.5 + 2.1 * sin(PI * t) ** 0.75;
  const arc = [-1, -0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8, 1].map((k) => [front(h, k * w) + (abs(k) === 1 ? 0.45 : puff * (1 - 0.35 * k * k)), k * w]);
  put([...arc, [front(h, w) - 3, w], [front(h, w) - 3, -w]], low, high, FABRIC);
}
// Blue glass above the sail, under the helipad.
{ const w = corner(193) * SIDE * 0.62; put([...[-1, -0.5, 0, 0.5, 1].map((k) => [front(193, k * w) + 0.7, k * w]), [front(193, w) - 6, w], [front(193, w) - 6, -w]], HEAD, ROOF + 2.4, "#1f4a8c", { windows: "glass", roofColor: "#8c969c" }); }

// The two ribs, from the ground to the top of the mast.
const TOP = 272;
for (const s of [-1, 1]) for (let h = 0; h < TOP; ) {
  const next = min(TOP, h + (h < 60 ? 2.2 : h < 110 ? 1.4 : h < 170 ? 0.8 : 0.5)), m = (h + next) / 2, u = rib(m), slope = abs(rib(m + 0.5) - rib(m - 0.5)), long = 2.5 * hypot(1, slope), v = out(u), t = out(u + 0.5) - out(u - 0.5), l = hypot(1, t);
  const [tu, tv] = [1 / l, t / l], [nu, nv] = [-tv, tu];
  put([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [u + a * long * tu + b * 1.15 * nu, s * (v + a * long * tv + b * 1.15 * nv)]), h, next, STEEL);
  h = next;
}
// Trusses between the mast and the ribs, and short ties from each rib to its wing.
for (const s of [-1, 1]) {
  for (const [low, high] of [[14, 62], [112, 66], [118, 158], [196, 162]]) { const u = rib(high) - 2; beam([9, s * 6.4, low], [u, s * (out(u) - 0.2), high], 1.5, 2.6, STEEL, 3); }
  for (let h = 27; h < ROOF; h += 13.86) { const u = rib(h), c = corner(h); beam([c - 1, s * (c * SIDE - 0.5), h], [u, s * out(u), h], 0.7, 0.9, STEEL, 9); }
}

// The mast: two tall white plates with a ladder of rungs, and the spire between them.
for (const s of [-1, 1]) { box(0, 13.5, s * 3.4, s * 5.4, 0, ROOF + 40, WHITE); put([[0, s * 3.4], [13.5, s * 3.4], [13.5, s * 5.4], [0, s * 5.4]], ROOF + 40, TOP + 2, WHITE, { roof: "slope", roofHeight: 11, slopeToward: d.toward(1, 0) }); }
box(2.5, 13, -3.4, 3.4, 0, ROOF + 1.3, "#a9b2b9");
for (let h = 6; h < ROOF; h += 6.93) box(1.6, 3, -3.4, 3.4, h, h + 1.1, WHITE);
for (let h = 212; h < 262; h += 12.4) box(4, 9.5, -3.4, 3.4, h, h + 1.2, WHITE);
for (const [low, high, r] of [[ROOF, 262, 1.9], [262, 290, 1.65], [290, 312, 1.4]]) disc(6.5, 0, r, low, high, "#f4f5f5", {}, 10);
put(circle(6.5, 0, 1.2, 10), 312, 321, "#f4f5f5", { roof: "slope", roofHeight: 6.5, slopeToward: d.toward(1, 0) });

// The restaurant tube across the mast, shaped like a lens, with glass at both ends.
const LENS = [[0, 1.2], [0.5, 2.9], [1.2, 4.1], [2, 4.9], [2.9, 5.3], [3.8, 5.2], [4.7, 4.6], [5.4, 3.6], [6, 2.2]];
LENS.forEach(([up, half], i) => {
  const top = 193.5 + (LENS[i + 1]?.[0] ?? 6.4), low = 193.5 + up;
  box(-0.4 - half, -0.4 + half, -12.6, 12.6, low, top, "#e9ebea");
  if (i > 0 && i < LENS.length - 1) for (const s of [-1, 1]) box(-0.4 - half * 0.82, -0.4 + half * 0.82, s * 12.3, s * 12.9, low, top, "#24415f");
});

// The helipad: a dish on a cone, held by two struts in front of the roof.
const PU = front(ROOF, 0) - 1.5;
const DISH = [[199.4, 0.5], [200.4, 1.3], [201.4, 2.1], [202.4, 2.9], [203.4, 3.7], [204.4, 4.5], [205.4, 5.3], [206.2, 7], [206.9, 8.8], [207.6, 10.3], [208.2, 11.4]];
DISH.forEach(([low, r], i) => disc(PU, 0, r, low, DISH[i + 1]?.[0] ?? 208.9, "#dfe2e1", {}, 20));
disc(PU, 0, 11.9, 208.9, 210, WHITE, { roofColor: "#64867a" }, 28);
for (const [r, c] of [[8.4, "#eef0ec"], [7.7, "#64867a"]]) disc(PU, 0, r, 210, r > 8 ? 210.06 : 210.1, c, {}, 28);
for (const v of [-1.7, 1.7]) box(PU - 2.4, PU + 2.4, v - 0.35, v + 0.35, 210.1, 210.16, "#eef0ec");
box(PU - 0.35, PU + 0.35, -1.7, 1.7, 210.1, 210.16, "#eef0ec");
// The safety net's rail around the dish.
for (let i = 0; i < 28; i++) { const [a, b] = [i, i + 1].map((k) => (k / 28) * 2 * PI), at = (r, k) => [PU + r * Math.cos(k), r * sin(k)]; put([at(12.7, a), at(12.95, a), at(12.95, b), at(12.7, b)], 209.9, 210.2, WHITE); if (i % 2) beam([...at(11.8, a), 209.4], [...at(12.8, a), 210.1], 0.2, 0.25, WHITE, 3); }
for (const s of [-1, 1]) beam([PU - 9, s * 7.5, ROOF], [PU - 1.5, s * 2, 205.2], 0.9, 1.1, WHITE, 1.2);
for (const s of [-1, 1]) box(30, 46, s * 5, s * 11, ROOF + 1.3, ROOF + 4.2, "#d5d9da");

save("w12700546", d.list, "The outline follows OpenStreetMap. The height of 321 m and the helipad at 210 m are published. The curve of the ribs, the sail's twelve panels, the trusses, the mast, the colors and the restaurant tube are estimated from photos. The tube reaches farther out in reality.", ["https://www.openstreetmap.org/way/12700546", "https://en.wikipedia.org/wiki/Burj_Al_Arab", "https://commons.wikimedia.org/wiki/File:Madinat_Jumeirah-Dubai3303.JPG", "https://commons.wikimedia.org/wiki/File:Burj_al_Arab_in_Minimundus.jpg", "https://commons.wikimedia.org/wiki/File:Agusta_A-109E_Power,_Heli_Dubai_AN1311979.jpg"]);
