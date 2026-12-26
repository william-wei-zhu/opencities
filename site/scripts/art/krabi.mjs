// The temples of Krabi, in Thailand, as sections: the white hall of Wat Kaew Korawaram, and the summit and the great chedi of the Tiger Cave Temple.
// The outlines are from OpenStreetMap. Everything else is estimated from openly licensed photos on Wikimedia Commons, apart from the heights named in `facts`.
// Run with: node site/scripts/art/krabi.mjs GITHUB_USERNAME
import { mkdirSync, writeFileSync } from "node:fs";

const by = process.argv[2], out = new URL("../../../places/th/krabi/buildings/", import.meta.url), TODAY = "2026-12-26";
if (!by) throw new Error("Give your GitHub username.");
const { cos, sin, PI } = Math, KY = 111320, osm = (id) => `https://www.openstreetmap.org/way/${id}`, photo = (name) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replaceAll(" ", "_"))}`;

/** Sections around a spot. `turn` is how far the building's long side is turned from east, counterclockwise in degrees. */
function draw([lat, lon], turn = 0) {
  const list = [], c = cos((turn * PI) / 180), s = sin((turn * PI) / 180), kx = KY * cos((lat * PI) / 180);
  const at = ([u, v]) => [lat + (u * s + v * c) / KY, lon + (u * c - v * s) / kx].map((n) => Math.round(n * 1e7) / 1e7);
  const add = (ring, base, top, wall, more = {}) => list.push({ outline: ring.map(at), ...(base > 0 && { base: r2(base) }), top: r2(top), windows: "none", wall, roofColor: wall, ...more });
  const d = {
    list, add,
    box: (u0, v0, u1, v1, base, top, wall, more) => add([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], base, top, wall, more),
    ring: (r, base, top, wall, { n = 8, u = 0, v = 0, off = 0, long = 1, ...more } = {}) => add(Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * 2 * PI; return [u + r * long * cos(a), v + r * sin(a)]; }), base, top, wall, more),
    /** A round body from [height, radius] pairs, in thin steps. */
    turned(pairs, wall, { step = 0.4, ...more } = {}) {
      for (let i = 0; i + 1 < pairs.length; i++) { const [a, p] = pairs[i], [b, q] = pairs[i + 1], n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) d.ring(p + ((q - p) * (k + 0.5)) / n, a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, wall, more); }
    },
  };
  return d;
}
const r2 = (n) => Math.round(n * 100) / 100;
mkdirSync(out, { recursive: true });
const save = (id, name, d, { height, ...more }) => writeFileSync(new URL(`${id}.json`, out), JSON.stringify({ id, name, by, ...(height && { facts: { height: { ...height, checked: TODAY } } }), ...more, sections: d.list }, null, 1) + "\n");

const WHITE = "#eceae4", SHADE = "#d9d7d0", TILE = "#3d4a72", GOLD = "#d2a63f", DEEP = "#b88a2f", GRAY = "#c9c4b8";

// Wat Kaew Korawaram. `u` runs along the hall, and `v` across it.
{
  const d = draw([8.0632110, 98.9141030], -17.3), roof = (u0, v0, u1, v1, eave, ridge, more = {}) => { d.box(u0, v0, u1, v1, eave, ridge, WHITE, { roof: "gable", roofHeight: r2(ridge - eave - 0.35), roofColor: TILE, ...more }); };
  const M = 0.35;
  d.box(-12.2, M - 8, 11.4, M + 8, 0, 2.2, WHITE);
  d.box(-16.2, M - 3.4, 14.8, M + 3.4, 0, 2.2, WHITE);
  // The steps at both ends, between low walls.
  for (const end of [-1, 1]) for (let k = 0; k < 6; k++) { const a = end > 0 ? 14.8 : -16.2, from = a + end * k * 0.38, to = a + end * (k + 1) * 0.38; d.box(Math.min(from, to), M - 2.3, Math.max(from, to), M + 2.3, 0, 1.9 - k * 0.32, SHADE); }
  // The walls behind the columns, with dark windows.
  d.box(-9.4, M - 4.4, 8.6, M + 4.4, 2.2, 9.4, WHITE);
  for (let k = 0; k < 6; k++) for (const side of [-1, 1]) { const u = -7.9 + k * 3; d.box(u - 0.55, M + side * 4.42 - 0.06, u + 0.55, M + side * 4.42 + 0.06, 3.6, 6.4, "#4a4038"); }
  for (const u of [-9.42, 8.62]) d.box(u - 0.06, M - 0.9, u + 0.06, M + 0.9, 2.2, 5.8, "#5a3a2c");
  const column = (u, v, top) => { d.ring(0.62, 2.2, 2.8, WHITE, { u, v }); d.ring(0.46, 2.8, top - 0.7, WHITE, { u, v }); d.ring(0.64, top - 0.7, top, WHITE, { u, v }); };
  for (let k = 0; k < 8; k++) for (const side of [-1, 1]) column(-11.3 + k * 3.11, M + side * 7.1, 7.6);
  for (const u of [-11.3, 10.47]) for (const v of [-3.1, 3.1]) column(u, M + v, 7.6);
  for (const u of [-15.4, 14]) for (const v of [-2.4, 2.4]) column(u, M + v, 8.4);
  // A beam over the columns, then roofs in tiers, the highest over the middle.
  for (const side of [-1, 1]) d.box(-11.9, M + side * 7.1 - 0.35, 11.1, M + side * 7.1 + 0.35, 7.3, 7.9, WHITE);
  roof(-12.4, M - 8.3, 11.6, M + 8.3, 7.7, 12.6);
  roof(-11.2, M - 5.9, 10.4, M + 5.9, 9.9, 14.4);
  roof(-9.6, M - 4.1, 8.8, M + 4.1, 11.6, 17);
  for (const [a, b] of [[-16.6, -11], [10.2, 15.2]]) { roof(a, M - 3.7, b, M + 3.7, 8.3, 12.9, { ridge: "short" }); d.box(a, M - 0.14, b, M + 0.14, 12.6, 13.15, WHITE); }
  d.box(-9.8, M - 0.16, 9, M + 0.16, 16.6, 17.3, WHITE);
  d.box(-11.4, M - 0.14, 10.6, M + 0.14, 14, 14.6, WHITE);
  // The curved horns at the ends of each ridge.
  for (const [u, h] of [[-16.6, 13.1], [15.2, 13.1], [-11.4, 14.5], [10.6, 14.5], [-9.8, 17.2], [9, 17.2]]) for (const [k, w] of [[0, 0.22], [0.5, 0.17], [1, 0.12]]) d.box(u - w, M - w, u + w, M + w, h + k - 0.1, h + k + 0.5, WHITE, k === 1 ? { roof: "pointed", roofHeight: 0.5 } : {});
  save("w472497393", "Wat Kaew Korawaram", d, {
    shapeSources: [osm(472497393), photo("Kaewkorawaram temple 3.JPG"), photo("2016-04-09 Wat Kaew Korawaram temple 2.jpg"), photo("Wat Kaew Korawaram 03.jpg"), photo("Krabi - Wat Kaeo Korawaram - 0015-Pano.jpg")],
    notes: "No published height was found, so the hall is drawn 18.6 m tall to the tips of its horns, measured from photos with the length of its outline as the scale. The tiers of the roof, the columns, the windows and the colors are estimated from the same photos. The stairs on the long side are left out.",
  });
}
// The four open pavilions at its corners.
for (const [id, at] of [[472497389, [8.063043, 98.914246]], [472497390, [8.063254, 98.914309]], [472497391, [8.063379, 98.913891]], [472497392, [8.063168, 98.913832]]]) {
  const d = draw(at, -17.3);
  d.box(-4.9, -2.6, 4.9, 2.6, 0, 1, WHITE);
  for (const u of [-4.2, -1.4, 1.4, 4.2]) for (const v of [-1.95, 1.95]) d.ring(0.26, 1, 4.2, WHITE, { u, v });
  d.box(-5.2, -2.9, 5.2, 2.9, 4.1, 6.4, WHITE, { roof: "gable", roofHeight: 2, roofColor: TILE });
  d.box(-3.6, -1.9, 3.6, 1.9, 5.2, 7.6, WHITE, { roof: "gable", roofHeight: 2.1, roofColor: TILE });
  for (const u of [-3.6, 3.6]) d.box(u - 0.12, -0.12, u + 0.12, 0.12, 7.5, 8.4, WHITE, { roof: "pointed", roofHeight: 0.6 });
  save(`w${id}`, "Pavilion at Wat Kaew Korawaram", d, { shapeSources: [osm(id), photo("Krabi - Wat Kaeo Korawaram - 0015-Pano.jpg"), photo("2016-04-09 Wat Kaew Korawaram temple 2.jpg")], notes: "The height, the columns, the roof and the colors are estimated from photos." });
}

// The golden chedi on the summit. Its widths were read from a photo, with the outline on the map as the scale.
{
  const d = draw([8.126011, 98.922778]), round = { n: 20 };
  d.turned([[0, 2.5], [0.75, 2.5]], GOLD, { ...round, step: 1 });
  d.turned([[0.75, 2.3], [1.65, 2.25]], GOLD, { ...round, step: 1 });
  d.turned([[1.65, 2.35], [1.95, 2.35]], DEEP, { ...round, step: 1 });
  d.turned([[1.95, 2.15], [2.5, 2.15]], GOLD, { ...round, step: 1 });
  d.turned([[2.5, 2.2], [2.9, 2.2]], DEEP, { ...round, step: 1 });
  d.turned([[2.9, 2.0], [3.6, 1.86], [4.3, 1.7], [5, 1.55], [5.7, 1.36], [6.1, 1.1], [6.35, 0.65]], GOLD, { ...round, step: 0.2 });
  d.box(-0.6, -0.6, 0.6, 0.6, 6.35, 6.95, "#a5472f");
  d.box(-0.68, -0.68, 0.68, 0.68, 6.95, 7.1, GOLD);
  for (let k = 0; k < 12; k++) { const h = 7.1 + k * 0.27, r = 0.36 - k * 0.017; d.ring(r, h, h + 0.17, GOLD, { n: 12 }); d.ring(r * 0.78, h + 0.17, h + 0.27, DEEP, { n: 12 }); }
  d.ring(0.3, 10.34, 10.5, GOLD, { n: 12 }); d.ring(0.12, 10.5, 10.7, GOLD); d.ring(0.22, 10.7, 10.82, GOLD, { n: 12 });
  d.ring(0.12, 10.82, 12.1, GOLD, { roof: "pointed", roofHeight: 1.1 });
  save("w581600226", "Golden Chedi of the Tiger Cave Temple", d, {
    shapeSources: [osm(581600226), photo("Krabi, Stupa of Tiger Cave Temple, Thailand.jpg")],
    notes: "Drawn 12.1 m tall, which is estimated: the proportions were read from a photo, with the 5 m wide outline on the map as the scale. The ground under it is raised to 278 m above the sea, the height of the summit on Wikipedia.",
  });
}
// The terrace on the summit, with the large seated Buddha at its northern end.
{
  const d = draw([8.126243, 98.922775]), edge = [[7.3, -32.9], [-3.6, -33], [-2.4, -12.4], [-7, -12.8], [-6.8, -5.3], [-3.3, -4.8], [-4.5, 0], [-7, 5.6], [-3.1, 6.2], [-5.3, 18], [-5.3, 27.6], [-3.3, 28.3], [-3.6, 33.8], [2.2, 33.4], [5.6, 4.7], [9.5, 4.7], [9.8, -7.5], [6.6, -8.9], [6.9, -12]];
  d.add(edge, 0, 0.35, "#b5673f");
  // The white railing with its orange wheels.
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length], [x, y] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(x, y), [e, n] = [x / long, y / long], strip = (from, to, half, base, top, wall) => d.add([[from, -half], [to, -half], [to, half], [from, half]].map(([p, q]) => [a[0] + e * p - n * q, a[1] + n * p + e * q]), base, top, wall);
    strip(0, long, 0.1, 0.35, 0.55, WHITE); strip(0, long, 0.05, 0.55, 1.15, "#c9793f"); strip(0, long, 0.12, 1.15, 1.3, WHITE);
    for (let p = 0; p < long - 0.5; p += 2.4) strip(p, p + 0.3, 0.16, 0.35, 1.6, WHITE);
  });
  const v = 22.5, u = -1.2, B = 3.1;
  d.box(u - 3.1, v - 3, u + 3.1, v + 3, 0.35, B - 0.5, WHITE); d.box(u - 3.2, v - 3.1, u + 3.2, v + 3.1, B - 0.5, B, "#c9793f");
  const gold = (r, a, b, more = {}) => d.ring(r, B + a, B + b, GOLD, { n: 16, u, v, ...more });
  d.ring(2.4, B, B + 0.6, WHITE, { n: 16, u, v });
  // Crossed legs, body, shoulders, arms, neck and head, from the bottom up.
  for (const [a, b, r, long] of [[0.6, 0.95, 1.75, 1.42], [0.95, 1.3, 1.72, 1.4], [1.3, 1.55, 1.5, 1.38], [1.55, 1.9, 1.05, 1.3], [1.9, 2.4, 0.92, 1.3], [2.4, 2.9, 0.95, 1.38], [2.9, 3.4, 1, 1.5], [3.4, 3.8, 0.98, 1.62], [3.8, 4.05, 0.86, 1.55], [4.05, 4.2, 0.62, 1.3], [4.2, 4.5, 0.4, 1], [4.5, 4.75, 0.58, 1], [4.75, 5.3, 0.7, 1], [5.3, 5.65, 0.64, 1], [5.65, 5.9, 0.46, 1], [5.9, 6.15, 0.28, 1]]) gold(r, a, b, { long });
  for (const side of [-1, 1]) for (const [a, b, out, r] of [[1.5, 2.1, 1.75, 0.34], [2.1, 2.8, 1.68, 0.32], [2.8, 3.5, 1.56, 0.34]]) d.ring(r, B + a, B + b, GOLD, { n: 10, u: u + side * out, v });
  gold(0.16, 6.15, 6.9, { roof: "pointed", roofHeight: 0.7 });
  // The tiered parasol over its head.
  for (const [h, r] of [[7, 0.62], [7.45, 0.48], [7.85, 0.34], [8.2, 0.22]]) d.ring(r, B + h, B + h + 0.12, DEEP, { n: 14, u, v });
  gold(0.1, 6.8, 9.2, { n: 6, roof: "pointed", roofHeight: 0.9 });
  save("w581600225", "Tiger Cave Temple", d, {
    shapeSources: [osm(581600225), photo("Krabi, Buddha of Tiger Cave Temple, Thailand.jpg"), photo("Wat Tham Suea 06.jpg"), photo("Tigercave Temple.jpg")],
    notes: "The terrace is OpenStreetMap's outline. No size was found for the Buddha, so it is estimated from photos, 6 m tall on its base with a parasol above, and so are its spot at the northern end and its colors. Smaller statues, the rocks and the radio masts are left out.",
  });
}

// The great chedi at the foot of the mountain.
{
  const d = draw([8.124268, 98.925469]), plan = [[-31.2, -0.2], [-24.2, -17.5], [4.9, -29.8], [20.3, -24.9], [32.2, 5.1], [28.2, 18.8], [-5, 32.5], [-20.6, 25.2]], C = [0.6, 0.6];
  const wide = (k) => plan.map(([u, v]) => [C[0] + (u - C[0]) * k, C[1] + (v - C[1]) * k]), eight = { n: 8, off: 0.5, u: C[0], v: C[1] };
  d.add(wide(0.95), 0, 5.4, WHITE, { windows: "separate" }); d.add(wide(1), 5.4, 5.9, GOLD); d.add(wide(0.95), 5.9, 11, WHITE, { windows: "separate" }); d.add(wide(1), 11, 11.6, GOLD, { roofColor: GRAY });
  d.add(wide(0.98), 11.6, 12.5, WHITE, { roofColor: GRAY });
  const tier = (r, a, b, wall = WHITE, more = {}) => d.ring(r, a, b, wall, { ...eight, ...more });
  // Open galleries, one above the other, with a ledge over each.
  let h = 12.5;
  for (const [r, tall] of [[16.5, 5.2], [15.6, 4.8], [14.7, 4.6]]) {
    tier(r - 2.4, h, h + tall, "#a8a297");
    for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * 2 * PI, near = r * cos(PI / 8) / cos((((a - PI / 8) % (PI / 4)) + PI / 4) % (PI / 4) - PI / 8) - 0.7; d.ring(0.5, h, h + tall - 0.7, WHITE, { n: 6, u: C[0] + near * cos(a), v: C[1] + near * sin(a) }); }
    tier(r, h + tall - 0.7, h + tall, GRAY, { roofColor: SHADE }); h += tall;
  }
  const spire = (r, a, b, u, v, wall = GRAY) => { d.ring(r, a, a + (b - a) * 0.4, wall, { n: 8, u, v }); d.ring(r * 1.25, a + (b - a) * 0.4, a + (b - a) * 0.45, GOLD, { n: 8, u, v }); d.ring(r * 0.8, a + (b - a) * 0.45, b, wall, { n: 8, u, v, roof: "pointed", roofHeight: r2((b - a) * 0.5) }); };
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI; spire(0.7, h, h + 7.5, C[0] + 13.2 * cos(a), C[1] + 13.2 * sin(a)); }
  // Steps up to the bell.
  for (const [r, tall] of [[12.2, 2.2], [11.2, 2], [10.2, 1.9]]) { tier(r, h, h + tall - 0.4, WHITE); tier(r + 0.35, h + tall - 0.4, h + tall, SHADE); h += tall; }
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI; spire(0.5, h, h + 5.5, C[0] + 9.2 * cos(a), C[1] + 9.2 * sin(a)); }
  tier(8.4, h, h + 1, GOLD); h += 1;
  // The bell, white with gold bands.
  const bell = [[0, 7.6], [2, 7.1], [5, 6.4], [8, 5.8], [10.5, 5.2], [11.6, 4.4]];
  for (let i = 0; i + 1 < bell.length; i++) { const [a, p] = bell[i], [b, q] = bell[i + 1], n = Math.round((b - a) / 0.5); for (let k = 0; k < n; k++) tier(p + ((q - p) * (k + 0.5)) / n, h + a + ((b - a) * k) / n, h + a + ((b - a) * (k + 1)) / n, WHITE); }
  h += 11.6;
  tier(5, h, h + 0.8, GOLD); tier(4.1, h + 0.8, h + 2.4, GOLD); tier(3.2, h + 2.4, h + 5, WHITE); tier(3.7, h + 5, h + 5.6, GOLD); tier(2.6, h + 5.6, h + 8, WHITE); tier(3, h + 8, h + 8.5, GOLD);
  h += 8.5;
  const TOP = 90.9, rings = 14, end = 80;
  for (let k = 0; k < rings; k++) { const a = h + ((end - h) * k) / rings, b = h + ((end - h) * (k + 1)) / rings, r = 2.2 - (1.3 * k) / rings; tier(r, a, a + (b - a) * 0.6, WHITE, { n: 12 }); tier(r * 0.86, a + (b - a) * 0.6, b, GOLD, { n: 12 }); }
  tier(0.95, end, TOP, GOLD, { n: 12, roof: "pointed", roofHeight: 10.4 });
  // Turrets at the corners of the lower floors.
  plan.forEach(([u, v]) => { const x = C[0] + (u - C[0]) * 0.86, y = C[1] + (v - C[1]) * 0.86; for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI; d.ring(0.28, 12.5, 16.5, WHITE, { n: 6, u: x + 1.6 * cos(a), v: y + 1.6 * sin(a) }); } for (const [r, a, b, wall] of [[2.3, 16.5, 17.1, GOLD], [1.8, 17.1, 18.3, GOLD], [1.4, 18.3, 19.8, WHITE], [1.1, 19.8, 20.3, GOLD]]) d.ring(r, a, b, wall, { n: 8, u: x, v: y }); d.ring(0.8, 20.3, 26.5, GOLD, { n: 8, u: x, v: y, roof: "pointed", roofHeight: 6 }); });
  save("w500680454", "Great Chedi of the Tiger Cave Temple", d, {
    height: { value: TOP, source: "https://th.wikipedia.org/wiki/%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%96%E0%B9%89%E0%B8%B3%E0%B9%80%E0%B8%AA%E0%B8%B7%E0%B8%AD_(%E0%B8%88%E0%B8%B1%E0%B8%87%E0%B8%AB%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%B5%E0%B9%88)" },
    shapeSources: [osm(500680454), photo("Wat Tham Suea 09.jpg"), photo("2016-04-08 Tiger Cave Temple 17.jpg"), photo("Krabi - Wat Tham Suea - 0015.jpg")],
    notes: "The 90.90 m height is from Thai Wikipedia, the only source found. A photo from the summit, with the camera's data, gives about 93 m. The heights and widths of the floors, the bell and the spire are estimated from photos. Some photos show it unfinished, so it is drawn in the white and gold of its finished parts.",
  });
}
