// Five sights of Sukhothai, in Thailand: Wat Mahathat, Wat Si Chum, Wat Sa Si and the monument of King Ramkhamhaeng as sections, and the three towers of Wat Si Sawai as a light 3D model.
// Outlines and places are from OpenStreetMap. Shapes and colors are estimated from openly licensed photos on Wikimedia Commons, named in each file.
// Run with: node site/scripts/art/sukhothai.mjs GITHUB_USERNAME
import { mkdirSync, writeFileSync } from "node:fs";

const by = process.argv[2], out = new URL("../../../places/th/sukhothai/buildings/", import.meta.url), TODAY = "2026-12-26";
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

const LATERITE = "#7d5a48", BRICK = "#96694f", STUCCO = "#b9a98c", PALE = "#cfc4ab", GRAY = "#8d8577", DARK = "#5f554a";
/** A row of old laterite columns, some broken off. */
const columns = (d, us, vs, tall, r = 0.45, base = 0) => { let k = 0; for (const v of vs) for (const u of us) d.ring(r, base, base + tall * [1, 0.86, 0.95, 0.7, 1, 0.8, 0.9][k++ % 7], k % 3 ? LATERITE : GRAY, { n: 6, u, v }); };
/** A square block with its middle at a spot. */
const block = (d, half, base, top, wall, { u = 0, v = 0, deep = half, ...more } = {}) => d.box(u - half, v - deep, u + half, v + deep, base, top, wall, more);
/** A seated Buddha that faces along u. */
const seated = (d, u, v, base, tall, color) => {
  const s = tall / 15, part = (long, wide, a, b, back = 0) => d.add(Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * 2 * PI; return [u + back * s + long * s * cos(t), v + wide * s * sin(t)]; }), base + a * s, base + b * s, color);
  part(3.6, 5.6, 0, 1.4); part(3.3, 5.3, 1.4, 2.5); part(2.6, 3.4, 2.5, 3.2, -0.6); part(1.7, 2.3, 3.2, 5.5, -1); part(1.8, 2.7, 5.5, 7.4, -1); part(1.7, 3.2, 7.4, 8.8, -1); part(1.2, 2.2, 8.8, 9.4, -1);
  part(0.8, 0.9, 9.4, 10, -0.9); part(1.3, 1.25, 10, 11.2, -0.7); part(1.45, 1.4, 11.2, 12.4, -0.7); part(1.1, 1.1, 12.4, 13, -0.8); part(0.6, 0.6, 13, 13.7, -0.8); part(0.35, 0.35, 13.7, 15, -0.8);
  for (const k of [-1, 1]) { d.box(u - 1.8 * s, v + k * 3.1 * s - 0.6 * s, u - 0.4 * s, v + k * 3.1 * s + 0.6 * s, base + 3 * s, base + 8 * s, color); }
};

// Wat Mahathat: the lotus-bud chedi with eight smaller towers around it, on one high base. It looks east, where the columns of its great hall stand.
{
  const d = draw([17.016881, 99.703697], 8.7);
  for (const [half, deep, a, b, c] of [[10.8, 10.2, 0, 1.1, LATERITE], [10.2, 9.7, 1.1, 2.1, STUCCO], [9.6, 9.1, 2.1, 2.8, BRICK]]) block(d, half, a, b, c, { deep });
  const T = 2.8;
  // The middle tower: a stepped block with a deep niche on each side, a narrowing neck, the bud and its spire.
  for (const [half, a, b, c] of [[4.4, 0, 1.6, BRICK], [3.9, 1.6, 3, STUCCO], [3.3, 3, 9.4, STUCCO], [3.8, 9.4, 10, PALE], [3.4, 10, 10.6, GRAY], [2.9, 10.6, 12, STUCCO], [3.2, 12, 12.5, PALE], [2.5, 12.5, 13.6, GRAY], [2.1, 13.6, 14.7, STUCCO], [1.7, 14.7, 15.7, GRAY]]) block(d, half, T + a, T + b, c);
  for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = 1.5, at = 3.6; d.box(du * at - (du ? 0.7 : w), dv * at - (dv ? 0.7 : w), du * at + (du ? 0.7 : w), dv * at + (dv ? 0.7 : w), T + 3, T + 8.8, PALE); d.box(du * (at + 0.72) - (du ? 0.08 : 0.8), dv * (at + 0.72) - (dv ? 0.08 : 0.8), du * (at + 0.72) + (du ? 0.08 : 0.8), dv * (at + 0.72) + (dv ? 0.08 : 0.8), T + 4, T + 7.6, DARK); }
  d.turned([[T + 15.7, 1.25], [T + 16.6, 1.05], [T + 17.4, 1.35], [T + 18.6, 1.5], [T + 19.8, 1.3], [T + 21, 0.85], [T + 21.6, 0.7], [T + 24.4, 0.3]], PALE, { n: 10, step: 0.4 }); d.ring(0.28, T + 24.4, 29, GRAY, { n: 6, roof: "pointed", roofHeight: 1.6 });
  // Four towers with spires at the corners, and four rounded ones between them.
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const o = { u: i * 6.9, v: j * 6.5 }, whole = i * j > 0; for (const [half, a, b, c] of [[2.3, 0, 1.2, BRICK], [2, 1.2, 2.2, STUCCO], [1.6, 2.2, 6, STUCCO], [1.9, 6, 6.5, PALE], [1.4, 6.5, 7.8, BRICK], [1.6, 7.8, 8.2, PALE]]) block(d, half, T + a, T + b, c, o); d.turned(whole ? [[T + 8.2, 1.15], [T + 9.6, 0.95], [T + 13.6, 0.25]] : [[T + 8.2, 1.15], [T + 9.4, 1], [T + 10.4, 0.6]], BRICK, { ...o, n: 8, step: 0.6 }); }
  for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = { u: i * 7.4, v: j * 7 }; for (const [half, a, b, c] of [[2, 0, 1.2, BRICK], [1.7, 1.2, 5, STUCCO], [2, 5, 5.5, PALE]]) block(d, half, T + a, T + b, c, o); d.turned([[T + 5.5, 1.6], [T + 7.5, 1.5], [T + 8.8, 1.1], [T + 9.5, 0.6]], GRAY, { ...o, n: 8, step: 0.65 }); }
  // The first columns of the great hall, and the two standing Buddhas between their walls.
  d.box(11.6, -9, 25, 9, 0, 0.9, BRICK); columns(d, [13.5, 17, 20.5, 24], [-3, 3], 8, 0.55, 0.9); columns(d, [13.5, 17, 20.5, 24], [-7, 7], 5.6, 0.45, 0.9);
  for (const v of [-15.5, 15.5]) { d.box(-3, v - 3.2, 4, v + 3.2, 0, 1, BRICK); for (const k of [-1, 1]) d.box(-2.4, v + k * 2.1 - 0.6, 2.4, v + k * 2.1 + 0.6, 1, 7.4, STUCCO); d.box(-2.4, v - 1.5, -1.6, v + 1.5, 1, 6.6, BRICK); d.turned([[1, 0.95], [5, 0.75], [6.6, 1.1], [7.3, 0.9], [7.6, 0.4], [8.6, 0.55], [9.2, 0.3], [9.6, 0.1]], "#a7a095", { u: 0.2, v, n: 8, step: 0.7 }); }
  save("w1230262156", "Wat Mahathat", d, { height: { value: 29, source: "https://th.wikipedia.org/wiki/%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%98%E0%B8%B2%E0%B8%95%E0%B8%B8_(%E0%B8%88%E0%B8%B1%E0%B8%87%E0%B8%AB%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%AA%E0%B8%B8%E0%B9%82%E0%B8%82%E0%B8%97%E0%B8%B1%E0%B8%A2)" }, shapeSources: [osm(1230262156), photo("Wat Mahathat (Sukhothai) 20231225.jpg"), photo("Central temple of Wat Mahathat from the east.jpg"), photo("Central part of Wat Mahathat from the northeast.jpg")], notes: "The height of the main chedi is published, and its base is from OpenStreetMap. The sizes of the eight smaller towers, the columns and the shrines of the two standing Buddhas are estimated from photos, and so are their colors. The shrines stand north and south of the chedi, but their exact places are estimated. Only the nearest columns of the great hall are drawn." });
}
// Wat Si Chum: a roofless square hall with thick walls. A tall slit in its east wall shows the great seated Buddha inside.
{
  const d = draw([17.0268265, 99.6931344], 15.2), WALL = "#a89f8d", W = 12, H = 15, IN = 9;
  d.box(-W - 0.6, -W - 0.6, W + 0.6, W + 0.6, 0, 0.8, BRICK);
  const wall = (u0, v0, u1, v1) => { d.box(u0, v0, u1, v1, 0.8, 13.6, WALL); };
  wall(-W, -W, -IN, W); wall(-IN, -W, W, -IN); wall(-IN, IN, W, W); wall(IN, -IN, W, -1.7); wall(IN, 1.7, W, IN);
  // The slit narrows to a point near the top.
  for (const [k, y] of [8, 9.1, 10.2, 11.3, 12.4].entries()) for (const s of [-1, 1]) { const w = 1.7 - (k + 1) * 0.3; d.box(IN, Math.min(s * w, s * 1.7), W, Math.max(s * w, s * 1.7), y, k === 4 ? 13.6 : y + 1.1, WALL); }
  // A band of small niches and a cornice along the top.
  for (const [u0, v0, u1, v1] of [[-W - 0.3, -W - 0.3, -IN, W + 0.3], [IN, -W - 0.3, W + 0.3, W + 0.3], [-IN, -W - 0.3, IN, -IN], [-IN, IN, IN, W + 0.3]]) { d.box(u0, v0, u1, v1, 13.6, 14.1, DARK); d.box(u0, v0, u1, v1, 14.1, 14.6, GRAY); d.box(u0, v0, u1, v1, 14.6, H, DARK); }
  for (const [a, b, c, e] of [[-9, 3, 1, 6], [4, 10, 0.8, 4], [-4, 1, 5, 8]]) { d.box(a, -W - 0.08, b, -W, c, e, BRICK); d.box(a, W, b, W + 0.08, c, e, BRICK); }
  seated(d, 0.6, 0, 0.8, 13.9, "#d2cdc2");
  save("w242172353", "Wat Si Chum", d, { height: { value: 15, source: "https://de.wikipedia.org/wiki/Wat_Si_Chum" }, shapeSources: [osm(242172353), photo("Wat Si Chum, Sukhothai 20231225.jpg"), photo("Sukhothai, Wat Si Chum, Thailand.jpg"), photo("Sukhothai - Wat Si Chum วัดศรีชุม สุโขทัย (2025) - img 13.jpg")], notes: "The height, the 3 m walls and the 11 m wide Buddha are published. The outline is from OpenStreetMap, where each side is 24 m long. Wikipedia says 32 m, perhaps with the base. The slit, the band along the top, the Buddha's shape and the colors are estimated from photos." });
}
// The hall in front of it: a low brick floor with broken columns.
{
  const d = draw([17.0268976, 99.6933632], 15.6);
  d.box(-10.2, -6, 10.2, 6, 0, 1.1, BRICK); for (const v of [-6, 5.6]) d.box(-10.2, v, 10.2, v + 0.4, 1.1, 2, LATERITE);
  columns(d, [-7.5, -3.7, 0.1, 3.9, 7.7], [-2.4, 2.4], 5, 0.5, 1.1); columns(d, [-9, -4.5, 0, 4.5, 9], [-5.2, 5.2], 2.8, 0.45, 1.1);
  save("w392863496", "Front hall of Wat Si Chum", d, { shapeSources: [osm(392863496), photo("Wat Si Chum, Sukhothai 20231225.jpg")], notes: "The heights of the floor and columns, their number and the colors are estimated from a photo." });
}
// Wat Sa Si: a bell-shaped chedi on an island, with the columns of its hall to the east and a small chedi to the south.
{
  const d = draw([17.01966, 99.70145], 7.8), C = { u: -11.2, v: 9 };
  d.box(-28, -8, 5.6, 25.5, 0, 0.8, BRICK); d.box(-16, -24, -2, -8, 0, 0.6, BRICK);
  for (const [half, a, b, c] of [[8.6, 0.8, 2, LATERITE], [8, 2, 3, BRICK], [8.3, 3, 3.5, STUCCO], [7.4, 3.5, 4.6, BRICK]]) block(d, half, a, b, c, C);
  for (const [r, a, b, c] of [[6.9, 4.6, 5.8, BRICK], [6.4, 5.8, 6.9, LATERITE], [6, 6.9, 7.8, BRICK], [5.6, 7.8, 8.5, DARK], [5.3, 8.5, 9.2, BRICK], [5, 9.2, 9.8, DARK]]) d.ring(r, a, b, c, { ...C, n: 16 });
  d.turned([[9.8, 4.8], [11, 4.4], [13, 3.9], [14.6, 3.4], [15.4, 2.6], [15.9, 1.9]], BRICK, { ...C, n: 16, step: 0.45 }); block(d, 1.9, 15.9, 17.1, STUCCO, C); block(d, 2.2, 17.1, 17.5, GRAY, C);
  d.turned([[17.5, 1.9], [18.4, 1.5], [22, 0.75], [26, 0.3]], GRAY, { ...C, n: 10, step: 0.5 }); d.ring(0.28, 26, 28, GRAY, { ...C, n: 6, roof: "pointed", roofHeight: 1.8 });
  d.box(6, -0.6, 31.4, 19.4, 0, 1.4, BRICK); columns(d, [10, 13.8, 17.6, 21.4, 25.2, 29], [6.2, 12.8], 6.4, 0.5, 1.4); columns(d, [10, 13.8, 17.6, 21.4, 25.2, 29], [2, 17], 4.4, 0.42, 1.4);
  d.box(6.6, 7, 10.4, 12, 1.4, 2.3, STUCCO); seated(d, 8.6, 9.5, 2.3, 4.2, "#dcd8ce");
  { const o = { u: -9.1, v: -16.4 }; for (const [half, a, b, c] of [[2, 0.6, 1.8, BRICK], [1.7, 1.8, 5, STUCCO], [2, 5, 5.5, BRICK]]) block(d, half, a, b, c, o); d.turned([[5.5, 1.5], [7, 1.2], [7.6, 0.7], [10.5, 0.15]], BRICK, { ...o, n: 10, step: 0.5 }); }
  save("w242167791", "Wat Sa Si", d, { shapeSources: [osm(242167791), photo("View of Wat Sa Si from the southeast.jpg"), photo("Sukhothai, Wat Sa Si 2, Thailand.jpg"), photo("Sukhothai - Wat Sa Si วัดสระศรี (2026) - img 03.jpg")], notes: "The outline is from OpenStreetMap. Thai Wikipedia gives the chedi's base as 17.2 m wide, and its height of about 28 m is estimated from that width in photos. The columns, the Buddha, the small chedi and the colors are estimated from photos too." });
}
// The monument of King Ramkhamhaeng: the bronze king on his stone throne.
{
  const d = draw([17.02, 99.70467], 7.6), STONE = "#a79f92", BRONZE = "#3b3936", o = { v: 1.2 };
  d.box(-7, -1.6, 7.2, 4, 0, 0.7, STONE); d.box(-3.6, -5, 4.6, -1.6, 0, 0.7, STONE);
  for (const [half, a, b, c] of [[2.75, 0.7, 1.2, STONE], [2.6, 1.2, 1.5, GRAY], [2.2, 1.5, 2.5, STONE], [2.55, 2.5, 2.8, GRAY], [2.7, 2.8, 3.2, STONE]]) block(d, half, a, b, c, o);
  for (const u of [-1.6, 1.6]) for (const v of [1.2, 2.6]) d.box(u - 0.35, v - 0.35, u + 0.35, v + 0.35, 3.2, 4.2, "#4a4742"); d.box(-2, 0.5, 2, 3.3, 4.2, 4.7, "#55514a");
  // Legs, lap, body, arms with the book, head and crown. The king looks south.
  for (const k of [-1, 1]) { d.box(k * 0.5 - 0.3, -0.9, k * 0.5 + 0.3, 0, 3.2, 3.5, BRONZE); d.box(k * 0.5 - 0.27, -0.5, k * 0.5 + 0.27, 0.1, 3.5, 5, BRONZE); d.box(k * 0.5 - 0.35, -0.5, k * 0.5 + 0.35, 1.9, 4.7, 5.4, BRONZE); d.box(k * 1 - 0.25, 0.9, k * 1 + 0.25, 1.7, 5.7, 7.2, BRONZE); d.box(k * 0.8 - 0.2, -0.3, k * 0.8 + 0.2, 1.2, 5.6, 6, BRONZE); }
  d.box(-0.7, -0.9, 0.7, -0.2, 5.9, 6.05, BRONZE); d.ring(0.7, 5.4, 6.2, BRONZE, { n: 10, v: 1.4, long: 1.1 }); d.ring(0.75, 6.2, 7.2, BRONZE, { n: 10, v: 1.4, long: 1.35 }); d.turned([[7.2, 0.35], [7.5, 0.3], [7.7, 0.45], [8.3, 0.5], [8.6, 0.48], [8.9, 0.3], [9.4, 0.1]], BRONZE, { n: 10, v: 1.3, step: 0.25 });
  save("w242167786", "King Ramkhamhaeng Monument", d, { shapeSources: [osm(242167786), photo("201312131041a HL ps Sukothai, King Ramkhamhaeng Monument.jpg")], notes: "The outline is from OpenStreetMap, and Thai Wikipedia gives the throne as 4 by 2.88 m. The height of about 9 m, the shape and the colors are estimated from a photo with that throne as a measure. That the king looks south is an assumption." });
}
// The smaller ruins: a brick floor with columns where the outline is long, or a stepped stump of a chedi where it is about square. Only their outlines are known.
const RUINS = [
  [242167788,"Temple ruin",17.018804,99.703879,17.018486,99.703946,17.018426,99.703637,17.018745,99.70357],
  [242167789,"Temple ruin",17.01956,99.70578,17.019598,99.706139,17.019345,99.706168,17.019307,99.705809],
  [242167793,"Temple ruin",17.022047,99.70585,17.022085,99.706082,17.021957,99.706105,17.021919,99.705872],
  [242167794,"Main Chedi",17.017641,99.709021,17.017643,99.709161,17.017504,99.709164,17.017502,99.709023],
  [242167797,"Temple ruin",17.01845,99.703126,17.018494,99.703294,17.018399,99.703321,17.018356,99.703153],
  [242167798,"Temple ruin",17.019905,99.702092,17.019917,99.702181,17.019794,99.7022,17.019782,99.70211],
  [242169142,"Temple ruin",17.016356,99.704324,17.016374,99.704453,17.01624,99.704472,17.016223,99.704343],
  [242169144,"Chedi Hayod",17.016305,99.703681,17.016322,99.703838,17.016162,99.703857,17.016144,99.703701],
  [242169145,"Temple ruin",17.016507,99.704312,17.016518,99.704418,17.016414,99.70443,17.016403,99.704324],
  [242169146,"Temple ruin",17.017252,99.702751,17.017273,99.702865,17.017163,99.702887,17.017142,99.702774],
  [242169234,"Temple ruin",17.016934,99.701216,17.016983,99.701402,17.016818,99.701449,17.016769,99.701264],
  [242169342,"Temple ruin",17.016468,99.699755,17.016531,99.700105,17.016419,99.700127,17.016356,99.699777],
  [242169343,"Temple ruin",17.016547,99.699101,17.016566,99.699198,17.016489,99.699214,17.01647,99.699116],
  [242171927,"Temple ruin",17.024235,99.704494,17.024262,99.704701,17.024143,99.704718,17.024116,99.704511],
  [242171929,"Temple ruin",17.023009,99.704551,17.023013,99.704635,17.022933,99.704639,17.022929,99.704555],
  [242171930,"Temple ruin",17.024202,99.704273,17.02422,99.70439,17.024102,99.704409,17.024085,99.704293],
  [242172356,"Temple ruin",17.015435,99.68744,17.015442,99.687694,17.015336,99.687697,17.015329,99.687443],
  [242172359,"Temple ruin",17.019984,99.720832,17.020007,99.721022,17.019889,99.721038,17.019866,99.720848],
  [243732344,"Temple ruin",17.026499,99.702752,17.026569,99.703062,17.026508,99.703078,17.02644,99.703096,17.026379,99.702777],
  [243732350,"Temple ruin",17.015022,99.700102,17.015052,99.700251,17.014976,99.700269,17.014946,99.700119],
  [243732351,"Temple ruin",17.026327,99.703967,17.026336,99.704049,17.02623,99.704057,17.02623,99.703973],
  [243732353,"Temple ruin",17.016783,99.699765,17.016799,99.699833,17.016715,99.699855,17.016699,99.699787],
  [243740396,"Temple ruin",17.013178,99.70551,17.013013,99.705557,17.012941,99.705281,17.013105,99.705234],
  [248363528,"Temple ruin",17.016164,99.718762,17.016167,99.718865,17.016067,99.718868,17.016067,99.718764],
  [248369704,"Temple ruin",17.011556,99.706281,17.011462,99.706293,17.01148,99.70645,17.011574,99.706438],
  [320585120,"Temple ruin",17.016644,99.704179,17.016683,99.704174,17.016728,99.70421,17.016734,99.704253,17.0167,99.704301,17.016661,99.704307,17.016616,99.704271,17.01661,99.704228],
  [392860147,"Temple ruin",17.015089,99.693501,17.015146,99.693981,17.015002,99.694,17.014944,99.69352],
  [392863498,"Wihan Noi",17.026983,99.692994,17.027008,99.693104,17.026956,99.693117,17.026931,99.693006],
  [393192646,"Temple ruin",17.026358,99.704211,17.026377,99.704426,17.026285,99.704436,17.026263,99.704222],
  [393193739,"pra Ubosot",17.01718,99.703596,17.017193,99.703669,17.017122,99.703683,17.017109,99.70361],
  [1230262145,"Temple ruin",17.013815,99.702002,17.013659,99.702045,17.013672,99.702096,17.013828,99.702053],
  [1230262153,"Temple ruin",17.016563,99.704135,17.016496,99.704145,17.016508,99.704228,17.016575,99.704218],
  [1230262159,"Temple ruin",17.01682,99.702939,17.016741,99.702944,17.016749,99.703093,17.016828,99.703088],
  [1348652741,"Temple ruin",17.02009,99.719329,17.020113,99.719494,17.019969,99.719515,17.019944,99.719348],
  [1348652742,"Temple ruin",17.020111,99.719541,17.020149,99.719794,17.020024,99.719813,17.019985,99.71956],
  [1348652744,"Temple ruin",17.015841,99.72299,17.015827,99.723101,17.015731,99.723085,17.015748,99.722975],
  [1348652762,"Temple ruin",17.008908,99.714681,17.00892,99.714913,17.008802,99.714923,17.008792,99.714687],
  [1348652763,"Temple ruin",17.007713,99.712805,17.00776,99.713009,17.007659,99.71303,17.007615,99.712828],
  [1348652764,"Temple ruin",17.007624,99.712669,17.007641,99.712663,17.007658,99.712664,17.007674,99.71267,17.007688,99.712681,17.007697,99.712696,17.007702,99.712714,17.007701,99.712733,17.007693,99.712751,17.007681,99.712765,17.007664,99.712774,17.007646,99.712777,17.007628,99.712773,17.007612,99.712762,17.0076,99.712747,17.007594,99.712729,17.007594,99.712711,17.007599,99.712694,17.00761,99.712679],
  [1348652765,"Temple ruin",17.006003,99.713292,17.00605,99.71355,17.005933,99.713576,17.005884,99.713312],
  [1348652766,"Temple ruin",17.005971,99.713062,17.005993,99.713194,17.005867,99.713219,17.005842,99.713087],
  [1348652773,"Temple ruin",17.00161,99.714112,17.0015,99.714156,17.001445,99.714002,17.001555,99.713959],
  [1348652774,"Temple ruin",17.001545,99.713803,17.001404,99.713853,17.001357,99.713707,17.001498,99.713657],
  [1541260111,"Temple ruin",17.018765,99.704033,17.018822,99.704319,17.018644,99.704358,17.018587,99.704072]
];
for (const [id, name, ...l] of RUINS) {
  const ring = l.flatMap((n, i) => (i % 2 ? [] : [[n, l[i + 1]]])), mid = [0, 1].map((k) => ring.reduce((t, q) => t + q[k], 0) / ring.length), kx = KY * cos((mid[0] * PI) / 180), flat = ring.map(([a, b]) => [(b - mid[1]) * kx, (a - mid[0]) * KY]);
  // The longest side tells how the ruin is turned.
  const [turn] = flat.map(([x, y], i) => { const [a, b] = flat[(i + 1) % flat.length]; return [(Math.atan2(b - y, a - x) * 180) / PI, Math.hypot(a - x, b - y)]; }).sort((a, b) => b[1] - a[1])[0], c = cos((turn * PI) / 180), s = sin((turn * PI) / 180), own = flat.map(([x, y]) => [x * c + y * s, y * c - x * s]);
  const long = Math.max(...own.map(([u]) => Math.abs(u))), wide = Math.max(...own.map(([, v]) => Math.abs(v))), d = draw(mid, turn), grown = (k) => own.map(([u, v]) => [u * k, v * k]), hall = long > wide * 1.25 && wide > 3;
  d.add(own, 0, hall ? 0.9 : Math.min(1.2, wide * 0.25), BRICK);
  if (hall) { const n = Math.max(3, Math.round((long * 1.5) / 3.6)); columns(d, Array.from({ length: n }, (_, i) => long * (-0.8 + (1.6 * i) / (n - 1))), [-wide * 0.45, wide * 0.45], Math.min(4.5, wide * 0.6), 0.42, 0.9); }
  else { const y = Math.min(1.2, wide * 0.25), t = Math.min(6, wide * 0.9); for (const [k, a, b, color] of [[0.82, 0, 0.3, LATERITE], [0.62, 0.3, 0.62, BRICK], [0.42, 0.62, 1, STUCCO]]) d.add(grown(k), y + t * a, y + t * b, color); }
  save(`w${id}`, name, d, { shapeSources: [osm(id)], notes: "Only the outline is from OpenStreetMap. The height, the columns or steps and the colors are typical of the ruins around it, so that it doesn't look like a house." });
}
// Wat Si Sawai: three towers shaped like corncobs side by side, with their brick hall to the south. OpenStreetMap has the walls around them but not the towers, so this is a model at the spot where people take their pictures.
{
  const corners = [], faces = new Map(), TURN = (9 * PI) / 180, X = "#a2937a", DEEP = "#7c6c59";
  const put = ([u, v], up) => corners.push([u * cos(TURN) - v * sin(TURN), up, u * sin(TURN) + v * cos(TURN)].map((n) => Math.round(n * 10))) - 1;
  /** A solid between two rings of the same length, counterclockwise from above, with a flat top. */
  const solid = (low, a, high, b, color) => { if (!faces.has(color)) faces.set(color, []); const f = faces.get(color), p = low.map((q) => put(q, a)), t = high.map((q) => put(q, b)), n = p.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push(p[i], p[j], t[j], p[i], t[j], t[i]); } for (let i = 1; i + 1 < n; i++) f.push(t[0], t[i], t[i + 1]); };
  const box = (u0, v0, u1, v1, a, b, color) => { const r = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; solid(r, a, r, b, color); };
  /** A square with stepped corners, as the towers have. */
  const cross = (u, v, r) => { const q = r * 0.62, m = r * 0.82; return [[r, -q], [r, q], [m, q], [m, m], [q, m], [q, r], [-q, r], [-q, m], [-m, m], [-m, q], [-r, q], [-r, -q], [-m, -q], [-m, -m], [-q, -m], [-q, -r], [q, -r], [q, -m], [m, -m], [m, -q]].map(([x, y]) => [u + x, v + y]); };
  const tower = (u, r, H, body) => {
    const F = 1.2; solid(cross(u, 0, r * 1.12), F, cross(u, 0, r * 1.05), F + 0.8, DEEP); solid(cross(u, 0, r * 0.95), F + 0.8, cross(u, 0, r * 0.93), F + H * 0.24, body); solid(cross(u, 0, r * 1.06), F + H * 0.24, cross(u, 0, r * 1.04), F + H * 0.27, PALE);
    // Seven rings of small leaves, each a little narrower, up to the round top.
    const k = 7, y0 = F + H * 0.27, step = (H - F - H * 0.27 - 0.9) / k, wide = (t) => r * (0.98 - 0.12 * t - 0.42 * t ** 3);
    for (let i = 0; i < k; i++) { const y = y0 + i * step, w = wide(i / k), x = wide((i + 1) / k); solid(cross(u, 0, w), y, cross(u, 0, (w + x) / 2), y + step * 0.72, body); solid(cross(u, 0, (w + x) / 2 + 0.12), y + step * 0.72, cross(u, 0, x + 0.05), y + step, i % 2 ? DEEP : X); for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = w + 0.02, s = w * 0.22; box(u + du * c - (du ? 0.12 : s), dv * c - (dv ? 0.12 : s), u + du * c + (du ? 0.12 : s), dv * c + (dv ? 0.12 : s), y, y + step * 0.66, PALE); } }
    solid(cross(u, 0, r * 0.4), H - 0.9, cross(u, 0, r * 0.22), H - 0.35, DEEP); solid(cross(u, 0, r * 0.2), H - 0.35, cross(u, 0, r * 0.08), H, DEEP);
  };
  box(-10, -4.2, 10, 4.2, 0, 1.2, LATERITE); tower(0, 3.3, 15, STUCCO); for (const u of [-6.6, 6.6]) tower(u, 2.6, 11.5, "#a5876b");
  // The hall: brick walls, a front with three doors, and columns before it.
  box(-4.6, -16.5, 4.6, -4.2, 0, 0.7, GRAY); for (const u of [-4.6, 3.8]) box(u, -16.5, u + 0.8, -4.2, 0.7, 4.4, BRICK);
  for (const [a, b] of [[-5.4, -3.4], [-2.2, -1.1], [1.1, 2.2], [3.4, 5.4]]) box(a, -17.3, b, -16.5, 0, 3.7, STUCCO); box(-5.4, -17.3, 5.4, -16.5, 3.7, 4.6, BRICK); box(-3, -17.2, 3, -16.6, 4.6, 5.5, BRICK); box(-1.5, -17.1, 1.5, -16.7, 5.5, 6.2, BRICK);
  let k = 0; for (const v of [-19.5, -22.5, -25.5]) for (const u of [-3.4, 3.4]) { const t = [4.6, 4, 3.4, 4.2, 2.6, 3.6][k++], r = Array.from({ length: 6 }, (_, i) => [u + 0.45 * cos((i * PI) / 3), v + 0.45 * sin((i * PI) / 3)]); solid(r, 0, r, t, k % 2 ? LATERITE : GRAY); }
  const models = new URL("../models/", out); mkdirSync(models, { recursive: true });
  writeFileSync(new URL("w242171821.json", models), JSON.stringify({ id: "w242171821", name: "Wat Si Sawai", building: "w242171821", by, at: [17.0138208, 99.7022473], corners: corners.flatMap((c, i) => c.map((n, k) => n - (corners[i - 1]?.[k] ?? 0))), faces: [...faces].map(([color, list]) => [color, "plain", ...list]), source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", near: false, replaces: [], notes: `Drawn in code by site/scripts/art/sukhothai.mjs. OpenStreetMap has the temple's walls, gates and paths, but not its three towers, so their place, in the middle of the inner path, is estimated from those and from where open photos were taken. The middle tower is about 15 m tall (https://renown-travel.com/historicalsites/sukhothai/wat-si-sawai.html). The other sizes and the colors are estimated from ${photo("Wat Si Sawai, Sukhothai Historical Park.jpg")}` }) + "\n");
  console.log("Wat Si Sawai", corners.length, "corners");
}
