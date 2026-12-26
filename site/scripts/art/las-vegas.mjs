// Las Vegas: the towers that the laser scan cut off, simple shapes for Luxor, Sphere and the Stratosphere, and the High Roller wheel as a model.
// The 2022 scan has nothing higher than about 153 m over the street, so a taller glass tower came out as its podium. See BUILDING.md.
// Luxor and Sphere are deliberately basic, because their owners may hold rights in the shapes.
//   BY=your-github-username node site/scripts/art/las-vegas.mjs            writes places/us/las-vegas/buildings/
//   node site/scripts/art/las-vegas.mjs --wheel OUT.glb                    writes the High Roller, for npm run landmark
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { glb, round, shape } from "./tools.mjs";

const { cos, sin, PI, sqrt, max, hypot } = Math;
const PLACE = new URL("../../../places/us/las-vegas/", import.meta.url);
const n = (v, k = 100) => Math.round(v * k) / k;
/** Meters east and north of a spot, as [latitude, longitude]. */
const from = ([lat, lon]) => ([x, y]) => [n(lat + y / 111320, 1e7), n(lon + x / (111320 * cos((lat * PI) / 180)), 1e7)];
const ring = (spot, r, sides, x = 0, y = 0) => Array.from({ length: sides }, (_, i) => spot([x + r * cos((i / sides) * 2 * PI), y + r * sin((i / sides) * 2 * PI)]));

if (process.argv[2] === "--wheel") { wheel(process.argv[3]); process.exit(); }

const by = process.env.BY;
if (!by) throw new Error("Say whose work this is: BY=your-github-username node site/scripts/art/las-vegas.mjs");
const scene = JSON.parse(readFileSync(new URL("scene.json", PLACE), "utf8")), { center } = JSON.parse(readFileSync(new URL("place.json", PLACE), "utf8")), onMap = from(center);
const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => onMap([flat[i * 2] / 2, flat[i * 2 + 1] / 2]));
const LOOKS = ["auto", "glass", "bands", "none", "separate"], ROOFS = ["flat", "pointed", "dome"];
/** The outline the map gives a building. After a scan it may be the largest of its sections. */
const area = (r) => Math.abs(r.reduce((t, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return t + (x * v - u * y); }, 0));
const outline = (id) => {
  const b = scene.buildings.find((x) => x[0] === id), found = b ? [b.slice(2)] : scene.parts.filter((p) => p[9] === id).map((p) => p.slice(10));
  if (!found.length) throw new Error(`${id} isn't on this map.`);
  return found.map(pairs).sort((p, q) => area(q) - area(p))[0];
};
/** The sections that the scan already gave a building. */
const measured = (id) => scene.parts.filter((p) => p[9] === id).map(([top, base, roof, rise, , look, wall, roofColor, , , ...r]) => ({ outline: pairs(r), ...(base && { base: base / 2 }), top: top / 2, ...(roof && ROOFS[roof] && { roof: ROOFS[roof], roofHeight: rise / 2 }), wall: wall || "#d3c4aa", roofColor: roofColor || "#cfc8bb", windows: LOOKS[look] ?? "auto" }));

const TODAY = "2026-12-25", CTBUH = "https://www.skyscrapercenter.com/building/", USGS = "https://www.usgs.gov/3d-elevation-program", OSM = (id) => `https://www.openstreetmap.org/${id[0] === "r" ? "relation" : "way"}/${id.slice(1)}`;
const CUT = "The 2022 laser scan has nothing higher than about 153 m over the street, so the top is the published height. ";
mkdirSync(new URL("buildings/", PLACE), { recursive: true });
function save(id, name, height, page, sections, notes, sources = []) {
  writeFileSync(new URL(`buildings/${id}.json`, PLACE), `${JSON.stringify({ id, name, by, facts: { height: { value: height, source: page.startsWith("http") ? page : CTBUH + page, checked: TODAY } }, shapeSources: [OSM(id), USGS, ...sources], notes, sections }, null, 1)}\n`);
  console.log(`${id} ${name}: ${sections.length} sections, ${height} m`);
}

// ---- The Paris balloon. Its neon is among the lights ----
{
  const spot = from(center), at = [-856, -2071];
  save("w364846544", "Paris Balloon", 53, USGS, [{ outline: ring(spot, 8, 24, ...at), top: 18, wall: "#8f98a8", roofColor: "#b9bdc4", windows: "none" }, { outline: ring(spot, 2.6, 16, ...at), base: 18, top: 31, wall: "#c9a24a", roofColor: "#c9a24a", windows: "none" },
    ...Array.from({ length: 24 }, (_, i) => ({ outline: ring(spot, Math.round(Math.sqrt(11 ** 2 - ((i + 0.5) * (22 / 24) - 11) ** 2) * 100) / 100, 24, ...at), base: Math.round((31 + (i * 22) / 24) * 100) / 100, top: Math.round((31 + ((i + 1) * 22) / 24) * 100) / 100, wall: i === 7 || i === 16 ? "#d9b64a" : "#2c55b8", roofColor: "#2c55b8", windows: "none" }))], "The scan sees the balloon's top at 53 m. Its width, base and colors are estimated from openly licensed photos.");
}

// ---- Towers above the cut ----

const BRONZE = "#8a6242", CREAM = "#d9c7a6";
save("w205501268", "Wynn Las Vegas", 187.2, "wynn-las-vegas/2074", [{ outline: outline("w205501268"), top: 187.2, wall: BRONZE, roofColor: "#b9ab97", windows: "bands" }], `${CUT}The outline follows the map and fits the walls in the scan. The bronze glass and its pale bands are estimated from photos.`);
save("w27910891", "Encore Las Vegas", 192.3, "encore/1901", [{ outline: outline("w27910891"), top: 192.3, wall: BRONZE, roofColor: "#b9ab97", windows: "bands" }], `${CUT}The outline follows the map and fits the walls in the scan. The bronze glass and its pale bands are estimated from photos.`);
{
  const podium = measured("w134795273").filter((s) => s.top < 100), whole = scene.parts.filter((p) => p[9] === "w134795273").sort((a, b) => b[0] - a[0])[0];
  const spot = from([36.11, -115.1752]);
  // The four walls, read from the scan.
  save("w134795273", "The Cosmopolitan of Las Vegas", 184, "cosmopolitan-boulevard-tower/2178", [...(whole ? podium : []), { outline: [[77, -6], [132, -4], [131, 41], [76, 41]].map(spot), top: 184, wall: "#7f8f9b", roofColor: "#a9a9a6", windows: "glass" }], `${CUT}The tower's walls are read from the scan. Colors are estimated from photos.`);
}
{
  const id = "w111380666";
  save(id, "Trump International Hotel Las Vegas", 189.6, "trump-international-hotel-tower-1/2003", measured(id).map((s) => (s.top > 150 ? { ...s, top: 189.6, wall: "#c39a4a", windows: "glass" } : s)), `${CUT}The map says 195 m. The gold glass is estimated from photos.`);
}
{
  const id = "w115661793", parts = measured(id), top = max(...parts.map((s) => s.top));
  save(id, "New York-New York Hotel and Casino", 161.2, "new-york-new-york-hotel-casino/3251", parts.map((s, i) => ({ ...s, wall: ["#cdbda3", "#a9705a", "#bfb6a6", "#8f9aa0", "#b98f72", "#d8cdb8"][i % 6], ...(s.top === top && { top: 161.2, wall: "#bfb6a6", windows: "none" }) })), `${CUT}Only the spire on the tallest tower reaches the cut. The other heights are measured. The colors of the towers are typical, not recorded.`);
}
{
  const id = "w25723909", parts = measured(id), top = max(...parts.map((s) => s.top)), roof = Math.min(...parts.map((s) => s.top));
  const smaller = (r, k) => { const mid = [0, 1].map((j) => r.reduce((t, p) => t + p[j], 0) / r.length); return r.map((p) => p.map((v, j) => n(mid[j] + (v - mid[j]) * k, 1e7))); };
  save(id, "Bellagio Las Vegas", 155.8, "bellagio-resort-casino/3696", parts.map((s) => (s.top === top ? { outline: smaller(s.outline, 0.55), base: roof, top: 155.8, roof: "pointed", roofHeight: 11, wall: CREAM, roofColor: "#8f8a7c", windows: "none" } : { ...s, wall: CREAM, windows: "separate" })), `${CUT}Only the lantern on the roof reaches the cut. The roof of the hotel, at 122.5 m, is measured. The lantern's width, its roof and the colors are estimated from photos.`);
}
{
  const id = "r5342155", spot = from([36.10874, -115.16885]), low = measured(id).filter((s) => s.top < 60);
  save(id, "Elara, a Hilton Grand Vacations Club", 182, "elara-by-hilton-grand-vacations/2237", [...low, { outline: [[-41, 8], [20, 6], [99, 8], [99, 33], [-27, 33]].map(spot), top: 182, wall: "#8ea3ae", roofColor: "#b5b7b6", windows: "glass" }], `${CUT}The tower's walls are read from the scan, because the map draws only the whole block. Colors are estimated from photos.`);
}
{
  // The map draws only the strip beside the tower, and a shape has to stay within 15 m of it. So only the tallest of its three curved slabs is drawn.
  const id = "r20214578", spot = from([36.10955, -115.17805]), edge = outline(id).map(([lat, lon]) => [(lon + 115.17805) * 111320 * cos((36.10955 * PI) / 180), (lat - 36.10955) * 111320]);
  const nearest = (p) => edge.map((a, i) => { const b = edge[(i + 1) % edge.length], d = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1))); return [a[0] + d[0] * t, a[1] + d[1] * t]; }).sort((a, b) => hypot(p[0] - a[0], p[1] - a[1]) - hypot(p[0] - b[0], p[1] - b[1]))[0];
  const pulled = (p) => { const q = nearest(p), d = hypot(p[0] - q[0], p[1] - q[1]); return d <= 14.5 ? p : [q[0] + ((p[0] - q[0]) * 14.5) / d, q[1] + ((p[1] - q[1]) * 14.5) / d]; };
  const slab = [[135, 225], [150, 212], [175, 203], [200, 198], [230, 198], [255, 201], [272, 208], [270, 220], [290, 232], [311, 244], [300, 253], [270, 240], [240, 234], [212, 233], [160, 243]].map(([x, y]) => pulled([x / 1.5 - 150, 150 - y / 1.5])).map(spot).reverse();
  save(id, "Vdara Hotel & Spa", 169.5, "vdara/2816", [{ outline: outline(id), top: 10, wall: "#8d959a", roofColor: "#b5b2aa", windows: "glass" }, { outline: slab, top: 169.5, wall: "#6f8390", roofColor: "#a6a8a7", windows: "bands" }], `${CUT}The walls are read from the scan. The real tower has three curved slabs side by side. Only the tallest is drawn, because the map's outline leaves the others out. Colors are estimated from photos.`);
}
// The scan saw the walls of the tower next door inside this podium's outline, and took them for a tower of its own.
save("w699020452", "The Cosmopolitan podium", 28.5, USGS, measured("w699020452").filter((s) => s.top < 100), "The height is measured in the 2022 laser scan. A thin false section, 150 m tall, is left out: it is the wall of the Chelsea Tower beside it.");

// ---- Luxor: one plain pyramid ----
{
  const spot = from([36.095469, -115.176004]);
  save("w27858544", "Luxor Las Vegas", 106.7, "luxor-pyramid/13708", [{ outline: [[-74, -91], [109.8, -91], [109.8, 91.2], [-74, 91.2]].map(spot), top: 106.7, roof: "pointed", roofHeight: 106.7, wall: "#2b2a2b", roofColor: "#2b2a2b", windows: "none" }], "Deliberately one plain pyramid without details. The base follows the map, and the slope and top fit the 2022 laser scan, which reads 107.1 m. The dark glass is estimated from photos.");
}

// ---- Sphere: a dome on rings that narrow toward the ground ----
{
  // A sphere fitted to 9,391 points of the scan: its middle is 33.2 m up and its radius is 78.64 m.
  const spot = from([36.121226, -115.162081]), R = 78.64, MID = 111.6 - R, X = 4.6, Y = 3.2, SIDES = 64, RINGS = 9, DARK = "#3b3d42";
  const rings = Array.from({ length: RINGS }, (_, i) => { const a = (i / RINGS) * MID, b = ((i + 1) / RINGS) * MID, r = sqrt(R * R - (MID - (a + b) / 2) ** 2); return { outline: ring(spot, r, SIDES, X, Y), ...(i && { base: n(a) }), top: n(b), wall: DARK, roofColor: DARK, windows: "none" }; });
  save("w976405284", "Sphere", 111.6, "sphere/46769", [...rings, { outline: ring(spot, R, SIDES, X, Y), base: n(MID), top: 111.6, roof: "dome", roofHeight: n(R) - 0.01, wall: DARK, roofColor: DARK, windows: "none" }], "A plain dark ball in the map's own shape. The faces on its screen are drawn with the lights, and they are made up for this map. Its middle and its radius of 78.64 m are fitted to the 2022 laser scan, which reads 111.9 m at the top. The color is the screen when it is off, estimated from photos.");
}

// ---- The Stratosphere ----
{
  // The middle and the direction of the three legs, and how far they reach out below 150 m, are measured. Above that they are estimated from photos.
  const spot = from([36.147412, -115.155499]), X = -1.2, Y = -0.9, LEGS = [75, 195, 315], STONE = "#d8cbae", GLASS = "#34383d", sections = [];
  const REACH = [[0, 27], [26, 24.5], [47, 22], [61, 20], [75, 18.3], [89, 16.8], [103, 15.2], [117, 13.8], [131, 12.7], [152, 11.2], [173, 10.8], [195, 11.6], [211, 13], [225, 15], [236, 16.5]];
  const reach = (h) => { const i = REACH.findIndex(([a]) => a >= h), [a, r] = REACH[i - 1] ?? REACH[0], [b, s] = REACH[i]; return b === a ? s : r + ((s - r) * (h - a)) / (b - a); };
  const add = (outline, base, top, wall, more = {}) => sections.push({ outline, ...(base && { base: n(base) }), top: n(top), wall, roofColor: wall, windows: "none", ...more });
  /** A leg between two distances from the middle, `wide` meters across. */
  const fin = (turn, r0, r1, wide) => { const a = (turn * PI) / 180, w = wide / 2; return [[r0, -w], [r1, -w], [r1, w], [r0, w]].map(([u, v]) => spot([X + u * cos(a) - v * sin(a), Y + u * sin(a) + v * cos(a)])); };
  // The round hall at its foot, and the core with the elevators.
  add(ring(spot, 21, 36, X, Y), 0, 22, "#8f9ba3", { windows: "glass" });
  add(ring(spot, 23.5, 36, X, Y), 22, 26, "#8c2f33");
  add(ring(spot, 5, 18, X, Y), 26, 236, "#c9bc9f");
  for (let h = 0; h < 236; h += 5) {
    const t = Math.min(236, h + 5), r = reach((h + t) / 2);
    // Up to about 80 m, and again under the pod, the legs stand apart from the core.
    for (const turn of LEGS) add(fin(turn, h < 80 ? max(3, r - 9) : h >= 215 ? r - 8 : 0, r, 8.5), h, t, STONE);
  }
  // The pod opens like a bowl, from 236 m to its rim at 262 m.
  add(ring(spot, 12.5, 36, X, Y), 233, 238, STONE);
  for (let i = 0; i < 12; i++) add(ring(spot, 13.5 + (i + 0.5) * 1, 36, X, Y), 238 + i * 2, 240 + i * 2, i === 6 ? "#b8ad98" : GLASS, i === 6 ? {} : { windows: "glass" });
  add(ring(spot, 25.5, 36, X, Y), 262, 264, "#c9c2b2");
  // The decks with the rides, in smaller steps, and the mast.
  add(ring(spot, 15, 30, X, Y), 264, 271, "#7d4a48");
  add(ring(spot, 10, 24, X, Y), 271, 277, "#d6cfbf");
  add(ring(spot, 5, 18, X, Y), 277, 286, "#d6cfbf");
  add(ring(spot, 1.7, 8, X, Y), 286, 316, "#a8423f");
  add(ring(spot, 1.2, 8, X, Y), 316, 340, "#e4e0d6");
  add(ring(spot, 0.6, 6, X, Y), 340, 350.2, "#e4e0d6");
  save("w135457469", "Stratosphere Tower", 350.2, "the-strat-tower/9401", sections, "The middle, the direction of the three legs and their reach up to 150 m are measured in the 2022 laser scan, which has nothing higher. Everything above, the hall at the foot and the colors are estimated from openly licensed photos, scaled to the published height. The rides are plain steps.", ["https://commons.wikimedia.org/wiki/File:Stratosphere_Tower_(40714248821).jpg", "https://commons.wikimedia.org/wiki/File:Stratosphere_Las_Vegas_-_November_2003.jpg"]);
}

// ---- The High Roller ----

/** Meters east, up and south of the point on the ground under its hub. It turns in the plane from north to south. */
function wheel(out) {
  const s = shape(), WHITE = "paint #e6e7e6", STEEL = "metal #c9cdd0", GLASS = "glass #6f8896", LIGHT = "lamp #b9a4ff";
  // Published: 550 ft tall, 520 ft across, 28 cabins of 22 ft, 112 cables. The hub at 88 m, its width and the lean of the legs are measured in the scan.
  const TALL = 167.6, ACROSS = 158.5, CABINS = 28, CABIN = 3.35, HUB = TALL - ACROSS / 2, RIM = ACROSS / 2 - CABIN * 2, SPAN = 18, PARTS = CABINS * 4;
  const on = (r, a, x) => [x, HUB + r * cos(a), r * sin(a)], turn = (i, k = PARTS) => (i / k) * 2 * PI;
  /** A round bar between two points, which may get thinner. */
  const tube = (m, a, b, r0, r1 = r0, sides = 10, ends = true) => {
    const d = b.map((v, i) => v - a[i]), l = hypot(...d), u = d.map((v) => v / l), e = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (p) => { const k = hypot(...p); return p.map((v) => v / k); }, v = unit(cross(e, u)), w = cross(u, v);
    const circle = (c, r) => Array.from({ length: sides }, (_, i) => c.map((k, j) => k + r * (v[j] * cos((i / sides) * 2 * PI) + w[j] * sin((i / sides) * 2 * PI))));
    s.skin(m, [circle(a, r0), circle(b, r1)], { cap: ends, base: ends });
  };
  // The rim, with a thin strip of light along each side.
  for (let i = 0; i < PARTS; i++) {
    const [a, b] = [turn(i), turn(i + 1)];
    tube(WHITE, on(RIM, a, 0), on(RIM, b, 0), 1.15, 1.15, 6, false);
    for (const x of [-1.25, 1.25]) s.quad(LIGHT, on(RIM - 0.45, a, x), on(RIM - 0.45, b, x), on(RIM + 0.45, b, x), on(RIM + 0.45, a, x));
  }
  for (let i = 0; i < CABINS; i++) {
    const a = turn(i, CABINS), c = on(RIM + CABIN, a, 0), RINGS = 3;
    // A round cabin: glass with a white band around it.
    s.skin(GLASS, Array.from({ length: RINGS + 1 }, (_, k) => { const t = -PI / 2 + ((k + 0.15) / (RINGS + 0.3)) * PI; return round(CABIN * 0.97 * cos(t), c[1] + CABIN * 0.97 * sin(t), 8, c[0], c[2]); }), { base: true });
    s.skin(WHITE, [round(CABIN, c[1] - 0.6, 8, c[0], c[2]), round(CABIN, c[1] + 0.6, 8, c[0], c[2])], { base: true });
    // Four cables hold each part of the rim, two on each side of the hub.
    for (const [x, k] of [[-5, -1], [-5, 1], [5, -1], [5, 1]]) s.bar(STEEL, on(RIM - 1, a + (k * PI) / CABINS / 2, 0), on(2.4, a + k * 0.9, x), 0.13);
  }
  tube(STEEL, [-SPAN - 2, HUB, 0], [SPAN + 2, HUB, 0], 2);
  for (const x of [-5, 5]) tube(WHITE, [x - 0.6, HUB, 0], [x + 0.6, HUB, 0], 3.1, 3.1, 20);
  // Two leaning legs on each side, and one long brace to the east.
  for (const x of [-1, 1]) for (const z of [-1, 1]) tube(WHITE, [x * 12, 0, z * 31], [x * SPAN, HUB, z * 0.6], 1.6, 1.25, 14);
  tube(WHITE, [84, 0, 0], [SPAN + 1, HUB, 0], 1.6, 1.25, 14);
  writeFileSync(out, glb(s));
  console.log(`${out}: ${[...s.sets.values()].reduce((t, p) => t + p.length / 9, 0)} triangles`);
}
