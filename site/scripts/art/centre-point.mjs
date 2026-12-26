// Centre Point in London, as sections: the tower of 1966, the bridge beside it and Centre Point House. It is a recent building, so this is a simple version and not a replica.
// Outlines, roofs and heights come from the Environment Agency's laser scans of 2012 (0.5 m) and December 2020 (1 m), and the levels between them from openly licensed photos.
// Run with: node site/scripts/art/centre-point.mjs
import { writeFileSync } from "node:fs";

const LAT = 51.5158, LON = -0.1299, KY = 111320, KX = KY * Math.cos((LAT * Math.PI) / 180), round = (n) => +n.toFixed(2);
/** Meters east and north of one spot, as latitude and longitude. */
const spot = ([x, y]) => [+(LAT + y / KY).toFixed(7), +(LON + x / KX).toFixed(7)];
/** A grid of its own for each building: `u` to the right and `v` ahead, turned by some degrees and standing at `from`. */
const grid = (from, degrees) => { const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return ([u, v]) => [from[0] + u * c - v * s, from[1] + u * s + v * c]; };
const CONCRETE = "#cbbfa8", SHADE = "#a79c88", GRANITE = "#33383b", DARK = "#24292c", GLAZING = "#7b949b", ROOF = "#8b8a86", PAVING = "#a9a59b";
const concrete = { wall: CONCRETE, roofColor: "#b5aa96", windows: "none" }, granite = { wall: GRANITE, roofColor: GRANITE, windows: "none" }, dark = { wall: DARK, roofColor: DARK, windows: "none" };
const glass = { wall: GLAZING, roofColor: DARK, windows: "glass" }, metal = { wall: "#8f979a", roofColor: "#8f979a", windows: "none" };

const drawing = (place, sections = []) => {
  const poly = (ring, base, top, look = concrete, more = {}) => sections.push({ outline: ring.map((p) => spot(place(p))), ...(base ? { base: round(base) } : {}), top: round(top), ...look, ...more });
  const box = (u0, u1, v0, v1, base, top, look, more) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], base, top, look, more);
  return { sections, poly, box };
};

/** Moves each corner of a closed outline inward by its own distance. The outline runs counterclockwise. */
const inset = (ring, by) => ring.map((p, i) => {
  const n = ring.length, a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], left = (s, t) => { const l = Math.hypot(t[0] - s[0], t[1] - s[1]); return [-(t[1] - s[1]) / l, (t[0] - s[0]) / l]; };
  const m = left(a, p), k = left(p, b), d = typeof by === "function" ? by(i) : by, c = 1 + m[0] * k[0] + m[1] * k[1];
  return [p[0] + ((m[0] + k[0]) * d) / c, p[1] + ((m[1] + k[1]) * d) / c];
});

// --- The tower. It is the same seen from both ends and both sides, so a quarter of its outline is enough.
// Its concrete is made of cross-shaped pieces, 2.6 m wide. Each has a post in the middle and meets the next one halfway across a window.
const tower = drawing(grid([11.1, 43.08], 13.12));
const PITCH = 3.04, FIRST = 12.5, LEVELS = 33, TOP = FIRST + PITCH * (LEVELS - 1), BASE = 7.5, PEAK = 113;
const HALF = 19.4, side = (v) => 8.62 - 1.62 * (v / HALF) ** 2;
/** Corners from the middle of the south end to the middle of the north end, on the east side. `post` marks a post, and `bend` a window that turns around a corner. */
const quarter = [[0.65, -18.95, "wall"], [0.8, -19.5, "post"], [1.85, -20.55, "bend"], ...[0.25, 0.5, 0.75].map((t, i) => [1.85 + 5.15 * t, -20.55 + 1.15 * t, i % 2 ? "joint" : "post"])];
const long = Array.from({ length: 31 }, (_, i) => { const v = -HALF + (i / 30) * 2 * HALF; return [side(v), v, i % 30 ? (i % 2 ? "post" : "joint") : "bend"]; });
const east = [...quarter, ...long, ...quarter.map(([u, v, k]) => [u, -v, k]).reverse()], nodes = [...east, ...east.map(([u, v, k]) => [-u, -v, k])];
const outline = nodes.map(([u, v]) => [u, v]), kind = (i) => nodes[(i + nodes.length) % nodes.length][2];
const edge = inset(outline, (i) => ({ joint: 0.45, wall: 0.1 })[kind(i)] ?? 0), sill = inset(outline, (i) => (kind(i) === "wall" ? 0.15 : 0.7)), pane = inset(outline, (i) => (kind(i) === "wall" ? 0 : 0.88)), core = inset(outline, (i) => (kind(i) === "wall" ? 0.2 : 1.03));
/** From far away the site joins small pieces of one color that stand close together. Five shades that look the same keep the posts apart, or the tower would turn into a blank wall. */
const shade = (n) => ({ ...concrete, wall: `#cb${(0xbc + (n % 5)).toString(16)}a8` });
const N = nodes.length, posts = nodes.flatMap((n, i) => (n[2] === "post" ? [i] : []));

for (let i = 0; i < LEVELS; i++) { const at = FIRST + i * PITCH; tower.poly(edge, at - 0.5, at); tower.poly(sill, at - 0.62, at + 0.14, { ...concrete, wall: SHADE, roofColor: SHADE }); }
const toward = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]; };
const nose = inset(outline, 0.12), splayed = (i) => kind(i - 1) === "wall" || kind(i + 1) === "wall";
posts.forEach((i, n) => {
  const before = (i + N - 1) % N, after = (i + 1) % N, w = splayed(i) ? 0.3 : 0.23, back = 0.36;
  const [a, b] = [before, after].map((j) => (kind(j) === "wall" ? core[j] : toward(pane[i], pane[j], back)));
  tower.poly([toward(nose[i], edge[before], w), toward(nose[i], edge[after], w), b, core[i], a], BASE - 0.2, TOP, shade(n));
});
// All windows are one glass body behind the posts. A pane for each window looks finer up close, but far away the site then joins them and the tower loses its shape.
tower.poly(inset(outline, (i) => ({ wall: 0.25, joint: 0.9 })[kind(i)] ?? 0.88).filter((_, i) => kind(i) !== "post" || splayed(i)), BASE - 1, TOP, glass);

// The folded band under the lowest windows, in two layers.
tower.poly(edge, 6.1, BASE); tower.poly(sill, 5.9, 6.1, dark); tower.poly(inset(outline, (i) => ({ joint: 0.5, wall: 0.1 })[kind(i)] ?? 0.1), 5.45, 5.9);
// The ground floor stands back behind four kinked columns.
tower.poly([[-5, -17], [5, -17], [5.6, 0], [5, 17], [-5, 17], [-5.6, 0]], 0, 5.5, granite);
for (const s of [1, -1]) for (const v of [-12.6, 12.6]) {
  const steps = 20, waist = 0.42;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps, wide = t < waist ? 1.75 - 0.35 * (t / waist) : 1.4 + 1.7 * ((t - waist) / (1 - waist)), out = t < waist ? 6.5 - 0.4 * (t / waist) : 6.1 + 1.5 * ((t - waist) / (1 - waist));
    const u = [s * 4.6, s * out].sort((a, b) => a - b);
    tower.box(u[0], u[1], v - wide, v + wide, (i / steps) * 5.45, ((i + 1) / steps) * 5.45, { ...concrete, wall: SHADE });
  }
}
// The fins in front of the lowest windows, along nine windows of the west side.
const west = (t) => { const v = HALF - t * (2 * HALF / 15), d = (2 * 1.62 * v) / HALF ** 2, l = Math.hypot(1, d); return (out) => [-side(v) - out / l, v + (out * d) / l]; }, FINS = 30, from = 0.5, to = 9.5;
const fin = (i) => from + ((to - from) * i) / FINS, comb = (low, high) => tower.poly([...Array.from({ length: FINS + 1 }, (_, i) => [...(i ? [west(fin(i - 0.5))(0.95)] : []), west(fin(i))(1.3)]).flat(), west(to)(-0.9), west(from)(-0.9)], low, high);
for (let i = 0; i <= FINS; i++) { const a = west(fin(i) - 0.055), b = west(fin(i) + 0.055); tower.poly([a(1.2), b(1.2), b(0.45), a(0.45)], 5.8, 12.6); }
comb(12.55, 13); comb(5.4, 5.85);

// The top floor stands back behind dark glass, under a folded roof.
tower.poly(inset(outline, (i) => (kind(i) === "wall" ? 0.3 : 1.5)), TOP, PEAK - 0.6, { wall: "#3b4146", roofColor: DARK, windows: "glass" });
tower.poly(inset(edge, 0.05), PEAK - 0.65, PEAK, { ...concrete, roofColor: ROOF });
// The plant on the roof, behind its screens, and two masts.
const screen = { wall: "#6f757a", roofColor: "#a3a5a4", windows: "none" };
tower.box(-3.2, 3.2, -9.5, 5, PEAK, 115.2, screen); tower.box(-4.4, 2.2, 5, 12, PEAK, 115.1, screen); tower.box(1.6, 4, -4, 6.5, PEAK, 114.6, metal);
for (const [u, v] of [[4.6, 1.4], [5.1, -3.1]]) tower.box(u - 0.12, u + 0.12, v - 0.12, v + 0.12, PEAK, 116.4, metal);

// --- The bridge between the two buildings, over the way through to the square. This and Centre Point House share one map id.
const low = drawing((p) => p), WHITE = { wall: "#d8d8d2", roofColor: "#c9c9c4", windows: "none" }, SPANDREL = { wall: "#5d666b", roofColor: "#5d666b", windows: "none" }, green = { wall: "#5c6b40", roofColor: "#64744a", windows: "none" };
const clear = { wall: "#6f8c88", roofColor: "#9a9a94", windows: "glass" }, shop = { wall: "#56696b", roofColor: "#77756f", windows: "glass" };
const DECK = 12.6;
const span = [[21.4, 41.6], [24.8, 42.4], [50.3, 48.4], [67.8, 58.4], [63.8, 75.9], [14.4, 63.4], [18.2, 52.4]];
const within = [[21.7, 42], [24.8, 42.8], [51, 49], [67.4, 58.7], [63.5, 75.4], [14.9, 63.1], [18.6, 52.4]];
low.poly(span, 5.3, 5.95); low.poly(within, 5.95, 12.1, clear); low.poly(span, 12.1, DECK, { ...concrete, roofColor: PAVING });
low.poly([[25.8, 44.6], [50, 50.4], [66.4, 58.8], [62.4, 73.4], [21.2, 63.2]], 0, 5.3, shop);
low.poly([[20.7, 46.6], [52, 54.4], [64.8, 58], [62, 70.4], [16.4, 59.2], [18.4, 52.4]], DECK, 15.5, clear);
low.poly([[20.2, 45.2], [52.5, 53.2], [66, 57.2], [62.6, 72], [15.5, 60.6], [18.2, 52.4]], 15.5, 16, { wall: "#8d8a83", roofColor: "#8a6f5a", windows: "none" });
low.poly([[23.6, 42.9], [49.5, 49], [49.2, 50.3], [23.2, 44.2]], DECK, 13.6, green); low.poly([[16.6, 63.2], [60, 73.7], [59.7, 74.9], [16.3, 64.4]], DECK, 13.6, green);
// The plain concrete end wall on Earnshaw Street.
low.poly([[67.95, 58.2], [68.05, 58.25], [64, 76.05], [63.3, 75.85], [67.2, 58.4]], 5.3, DECK);

// --- Centre Point House, along Earnshaw Street: `u` runs east and `v` north.
const house = drawing(grid([67.3, 0.9], 19.69), low.sections);
const LONG = 50.4, EAST = 20;
house.box(1.9, 17.6, 0.6, LONG, 0, 5.4, shop); house.box(0, EAST, 0, LONG, 5.4, 6.1); house.box(0.45, EAST - 0.45, 0.2, LONG, 6.1, 12.1, clear); house.box(0, EAST, 0, LONG, 12, DECK, { ...concrete, roofColor: PAVING });
// The concrete grid of the two lower floors. Its crossbars change height at every other window.
const BAYS = 23, STEP = LONG / BAYS;
for (const [u0, u1] of [[0, 0.5], [EAST - 0.5, EAST]]) for (let i = 0; i <= BAYS; i++) {
  const v = Math.min(LONG - 0.15, Math.max(0.15, i * STEP));
  house.box(u0, u1, v - 0.15, v + 0.15, 6, 12.1, shade(i));
  if (i < BAYS) for (const z of i % 2 ? [8, 10] : [6.85, 9, 11.2]) house.box(u0 + 0.05, u1 - 0.05, v + 0.1, v + STEP, z - 0.17, z + 0.17, shade(i));
}
// Six floors of flats above, on a dark recess, with balconies in white frames on both sides.
const FOOT = 14, FLOOR = 2.82, CROWN = 30.9, W = 2.74, E = 14.6, S = 0.5, NORTH = 49.6;
house.box(3.8, 13.8, 1, NORTH - 0.6, DECK, FOOT, dark); house.box(13.8, 18.2, 0.4, LONG, DECK, 13.8, { ...SPANDREL, roofColor: ROOF });
house.box(W, E, S, NORTH, FOOT, CROWN, { ...clear, roofColor: "#b4b3ae" }); house.box(W - 0.12, E + 0.12, S - 0.1, NORTH + 0.1, CROWN - 0.35, CROWN, { ...WHITE, roofColor: "#b4b3ae" }); house.box(W - 0.12, E + 0.12, S - 0.1, NORTH + 0.1, FOOT - 0.15, FOOT + 0.15, WHITE);
house.box(5.8, 8.2, 3, NORTH - 2, CROWN, 31.3, WHITE);
for (let f = 0; f < 6; f++) house.box(W - 0.07, E + 0.07, S, NORTH, FOOT + f * FLOOR + 0.2, FOOT + f * FLOOR + 1.1, SPANDREL);
for (let i = 0; i <= BAYS; i += 1) { const v = S + (i * (NORTH - S)) / BAYS; house.box(W - 0.1, E + 0.1, v - 0.06, v + 0.06, FOOT, CROWN - 0.3, WHITE); }
const DEEP = 0.95;
for (const [face, out] of [[W, -1], [E, 1]]) for (const at of [4.6, 22, 39.4]) for (let k = 0; k < 3; k++) {
  const z = FOOT + k * 2 * FLOOR, v0 = at, v1 = at + 8.6, side = (a, b) => [face + out * a, face + out * b].sort((p, q) => p - q), [a, b] = side(-0.05, DEEP), [c, d] = side(0.02, 0.14), [e, g] = side(DEEP - 0.08, DEEP - 0.02);
  house.box(a, b, v0, v1, z, z + 0.4, WHITE); house.box(a, b, v0, v1, z + 2.7, z + 3.15, WHITE);
  for (const v of [v0, (v0 + v1) / 2 - 0.1, v1 - 0.2]) house.box(a, b, v, v + 0.2, z + 0.4, z + 2.7, WHITE);
  house.box(c, d, v0 + 0.1, v1 - 0.1, z + 0.4, z + 2.7, { wall: "#59666a", roofColor: DARK, windows: "glass" });
  house.box(e, g, v0, v1, z + 0.9, z + 1.4, { wall: "#9fb0b2", roofColor: "#d8d8d2", windows: "none" }); house.box(e, g, v0, v1, z + 3.15, z + 3.75, { wall: "#c3cac9", roofColor: "#d8d8d2", windows: "none" });
}
// The glass stair tower at the north end, beside a plain wall.
house.box(8, 14.4, LONG - 0.7, LONG + 2.6, DECK, 31.4, { ...clear, wall: "#8ea6a8" }); for (const u of [8.1, 10.2, 12.2, 14.3]) house.box(u - 0.07, u + 0.07, LONG + 2.5, LONG + 2.7, DECK, 31.4, WHITE);
for (let z = 15.4; z < 32; z += 3.2) house.box(7.92, 14.48, LONG - 0.6, LONG + 2.68, z - 0.1, z + 0.1, WHITE);
// The newer flats at the south end: pale walls with a dark slot, and balconies at the corner.
const flats = { wall: "#b7b8b5", roofColor: "#aeada8", windows: "none" };
house.box(2.9, 14.2, -1.4, S, 0, 31.9, { ...clear, wall: "#66787c" });
house.poly([[2.6, -7.3], [6.4, -12.2], [8.6, -13.6], [8.6, -1.4], [2.6, -1.4]], 0, 32.7, flats); house.poly([[8.6, -12.6], [10, -13], [10, -1.4], [8.6, -1.4]], 0, 32.3, { ...glass, wall: "#3c474b" });
house.poly([[10, -14.6], [14.8, -16.1], [14.8, -1.4], [10, -1.4]], 0, 33.4, flats); house.poly([[14.8, -14.4], [16.2, -14.2], [16.1, -3.8], [14.8, -1.4]], 0, 32.7, { ...clear, wall: "#708386" });
for (let f = 0; f < 9; f++) house.poly([[14.8, -16.1], [16.9, -15.4], [16.8, -4], [14.8, -1.4]], 5.4 + f * 3.05, 5.4 + f * 3.05 + (f ? 1 : 0.4), WHITE);
house.box(14.2, EAST, -3.6, 0.1, 5.4, DECK, { ...clear, roofColor: PAVING }); house.box(4.5, 8, -8, -3, 32.7, 33.9, metal);

const SCAN = "https://environment.data.gov.uk/survey", photo = (name) => `https://commons.wikimedia.org/wiki/File:${encodeURI(name.replaceAll(" ", "_"))}`;
const kept = "It is kept simple on purpose, because the building is recent.";
const save = ({ sections }, about) => {
  writeFileSync(new URL(`../../../places/gb/london/buildings/${about.id}.json`, import.meta.url), `${JSON.stringify({ ...about, sections }, null, 1)}\n`);
  console.log(`${about.name}: ${sections.length} sections, ${Math.max(...sections.map((s) => s.top))} m`);
};
save(tower, {
  id: "w41117907", name: "Centre Point", by: "jasoncartwright",
  facts: { height: { value: 117.3, source: "https://www.skyscrapercenter.com/building/centre-point/4820", checked: "2026-12-26" } },
  shapeSources: [SCAN, "https://www.openstreetmap.org/way/41117907", ...["Centre Point and St Giles 2026-07-08.jpg", "Centre Point from Oxford Street, July 2025.jpg", "At London 2025 157.jpg", "At London 2026 0166 - Centre Point.jpg", "Centre Point tower and St Giles Square - geograph.org.uk - 8393050.jpg"].map(photo)],
  notes: `The outline, the roof (113 m) and the two masts (116.4 m) come from the Environment Agency's laser scans of 2012 and 12 December 2020, under the Open Government Licence. The 33 floor edges are 3.04 m apart, measured from a photo between the ground and the scanned roof. The depth of the concrete, the columns, the colors and the 31 fins are estimated from photos. The sign on the top floor is left out. ${kept}`,
});
save(low, {
  id: "w41117906", name: "Centre Point House", by: "jasoncartwright",
  shapeSources: [SCAN, "https://www.openstreetmap.org/way/41117906", ...["Centre Point House, St Giles Square - geograph.org.uk - 7319348.jpg", "Centre Point House, St Giles High Street - geograph.org.uk - 2659038.jpg", "The base of Centre Point, Earnshaw St, London - geograph.org.uk - 4398623.jpg", "Centre Point and St Giles 2026-07-08.jpg"].map(photo)],
  notes: `The bridge, Centre Point House and the newer flats at its south end share one map id. Roof heights and outlines come from the Environment Agency's laser scan of 12 December 2020, under the Open Government Licence. Windows, the concrete grid, balconies and colors are estimated from photos, and the flats at the south end are the least exact. ${kept}`,
});
