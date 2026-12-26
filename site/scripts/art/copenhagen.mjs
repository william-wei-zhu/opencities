// Draws five houses on the sunny side of Nyhavn, and the Church of Our Saviour with its spiral stair, written to places/dk/copenhagen/buildings.
// The houses: fronts, windows, roof windows and chimneys were measured for the Copenhagen Twin (https://github.com/martincollignon/copenhagen-twin, MIT),
// from Denmark's national laser scan (CC BY 4.0) and two openly licensed photos. Every number is in meters along the front from its left corner, and up from the quay.
// Run with: node site/scripts/art/copenhagen.mjs, after every `npm run new` for Copenhagen.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fromGrid } from "../../../packages/opencities/src/builder/copenhagen.mjs";

const PLACE = "places/dk/copenhagen", BY = "martincollignon", DAY = "2026-12-26", { cos, sin, PI, hypot, round, max } = Math;
const [LAT, LON] = JSON.parse(readFileSync(`${PLACE}/place.json`, "utf8")).center, KX = 111320 * cos((LAT * PI) / 180);
const spot = ([x, y]) => [round((LAT + y / 111320) * 1e7) / 1e7, round((LON + x / KX) * 1e7) / 1e7], cm = (v) => round(v * 100) / 100;
const meters = ([x, z]) => { const [lon, lat] = fromGrid(723900 + x, 6176500 - z); return [(lon - LON) * KX, (lat - LAT) * 111320]; };
const section = ({ ring, base, top, wall, roofColor = wall, windows = "none", ...more }) => ({ outline: ring.map(spot), ...(base !== undefined && { base: cm(base) }), top: cm(top), ...more, wall, roofColor, windows });
const save = (id, name, facts, shapeSources, notes, sections) => { writeFileSync(`${PLACE}/buildings/${id}.json`, JSON.stringify({ id, name, by: BY, facts, shapeSources, notes, sections: sections.map(section) }, null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n"); console.log(`${id} ${name}: ${sections.length} sections`); };
mkdirSync(`${PLACE}/buildings`, { recursive: true });

const WHITE = "#ece9e1", PANE = "#46525c", TILE = "#b9603f", LEAD = "#4a4d50", BRICK = "#7b675a";
/** The two ends of each front, in the twin's meters. `body` lists the roofs as [from, to, front, back, gutter, ridge, which way the ridge runs]. `rows` are [bottom, top, [left, right], ...]. */
const HOUSES = {
  9: { id: "w133913937", ends: [[1696.11, 124.68], [1703.77, 127.71]], wall: "#7583ab", sash: WHITE,
    body: [[0, 7.6, 0, 6.5, 7.4, 14.5, "in"], [0, 8.22, 5, 11.4, 9.4, 14.3, "along"]], wing: [6.25, 8.22, 0, 6, 9.35],
    rows: [[4.75, 6.5, [1.29, 2.63], [3.04, 4.35], [4.74, 6.03], [6.39, 7.65]], [7.55, 9.05, [1.7, 2.73], [3.2, 4.29], [4.88, 5.94], [6.43, 7.83]], [9.96, 11.55, [3.46, 4.53]]],
    round: [3.94, 12.5, 0.42], shops: [[0.05, 2.3, 1.5, 2.43], [0.6, 2.65, 2.88, 4.01], [0.6, 2.45, 4.88, 6.13]], chimneys: [[1703.56, 120.41, 1.2, 11, 17.9]] },
  11: { id: "w133913917", ends: [[1703.77, 127.71], [1713.3, 131.56]], wall: "#8f4038", sash: WHITE, foot: ["#cbb5aa", 4.3], gutter: 13.5, bare: true,
    body: [[0, 10.25, 0, 11.3, 14.3, 19.9, "along"], [4, 8.4, 11, 23, 14, 17.6, "in"]],
    rows: [[4.87, 6.88, [0.79, 1.9], [2.78, 3.94], [4.67, 5.87], [6.57, 7.79], [8.65, 9.89]], [8.14, 10.2, [0.81, 1.9], [2.84, 3.93], [4.7, 5.86], [6.62, 7.82], [8.67, 9.91]], [11.43, 13.35, [0.85, 1.95], [2.85, 3.93], [4.72, 5.88], [6.65, 7.82], [8.73, 9.91]]],
    shops: [[0.7, 3.3, 0.33, 1.85], [0.7, 3.3, 2.75, 3.97], [0.7, 3.3, 4.52, 5.75]], arch: [6.89, 9.94, 3.78], dormers: [14.58, 16.5, LEAD, [1.09, 2.41], [3.33, 4.69], [5.57, 6.97], [7.94, 9.33]], chimneys: [[1714.66, 127.1, 1.03, 18.5, 20.9]] },
  13: { id: "w133913912", ends: [[1713.3, 131.56], [1720.93, 134.64]], wall: "#e8dcab", sash: WHITE, gutter: 15.0, bands: [5.43, 8.95, 12.4],
    body: [[0, 8.21, 0, 10.6, 15.35, 20.3, "along"]], flat: [5.5, 9.4, 10.6, 15.8, 13.8],
    rows: [[5.72, 8.21, [0.48, 1.75], [2.16, 3.59], [3.91, 5.36], [5.73, 7.21]], [9.2, 11.8, [0.49, 1.76], [2.18, 3.6], [3.92, 5.37], [5.75, 7.23]], [12.83, 15.0, [0.51, 1.77], [2.19, 3.62], [3.94, 5.39], [5.77, 7.25]]],
    shops: [[1.2, 4.64, 0.46, 1.73], [1.2, 4.64, 2.14, 3.57], [1.2, 4.64, 3.88, 5.34]], doors: [[0.05, 4.64, 5.7, 7.19]], dormers: [15.85, 17.05, TILE, [0.97, 2.16], [3.5, 4.73], [6.06, 7.27]], chimneys: [[1719.89, 129.31, 1.03, 19.4, 21.5]] },
  // The twin measures this house from ground that is 1.1 m higher, in its yard.
  15: { id: "w133913938", lift: 1.1, ends: [[1720.93, 134.64], [1727.52, 137.41]], wall: "#6d9176", sash: WHITE, gutter: 8.87, bands: [6.75],
    body: [[0, 7.14, 0, 8.9, 9.2, 12.9, "along"]],
    rows: [[4.05, 6.15, [0.47, 1.48], [1.9, 3.01], [3.38, 4.51], [4.86, 5.86], [6.06, 6.97]], [7.12, 8.8, [0.47, 1.48], [1.9, 2.95], [3.38, 4.45], [4.87, 5.87], [6.07, 6.98]]],
    shops: [[0.1, 2.95, 0.42, 1.5], [0.1, 2.95, 3.35, 4.52], [0.1, 2.95, 4.84, 5.85], [0.1, 2.95, 6.08, 7.0]], doors: [[-1, 2.95, 1.83, 3.01]], dormers: [9.65, 11.3, LEAD, [1.27, 2.88], [4.12, 5.75]], chimneys: [] },
  17: { id: "w133913944", ends: [[1727.52, 137.41], [1737.38, 141.52]], wall: "#e6b94a", sash: "#4c5a52", gutter: 10.47,
    body: [[0, 10.66, 0, 9, 10.7, 15.3, "along"], [7.2, 13.2, 8, 13.9, 11.8, 15, "in"]],
    rows: [[5.08, 7.5, [0.4, 1.73], [2.17, 3.4], [3.97, 5.31], [5.67, 6.94], [7.4, 8.71], [9.12, 10.34]], [8.42, 10.4, [0.41, 1.69], [2.21, 3.33], [3.99, 5.28], [5.68, 6.92], [7.45, 8.69], [9.14, 10.32]]],
    shops: [[0.7, 3.5, 0.26, 1.46], [0.7, 3.5, 1.98, 3.13], [0.7, 3.5, 3.38, 4.49], [0.7, 3.5, 4.96, 6.31], [0.7, 3.5, 9.02, 10.35]], doors: [[0.05, 3.48, 6.7, 8.15]], dormers: [11.3, 13.08, LEAD, [1.24, 3.03], [4.49, 6.41], [7.73, 9.79]], chimneys: [[1733.91, 135.41, 1.4, 14, 17.4]] },
};

for (const [number, h] of Object.entries(HOUSES)) {
  const [a, b] = h.ends.map(meters), W = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / W, (b[1] - a[1]) / W], back = [-t[1], t[0]], up = h.lift ?? 0, out = [];
  const at = (u, d) => [a[0] + t[0] * u + back[0] * d, a[1] + t[1] * u + back[1] * d];
  const block = (u0, u1, d0, d1, base, top, wall, more = {}) => out.push({ ring: [at(u0, d0), at(u1, d0), at(u1, d1), at(u0, d1)], ...(base !== null && { base: base + up }), top: top + up, wall, ...more });
  /** A flat piece of the front that stands out by `far`. */
  const piece = (u0, u1, y0, y1, far, wall, more) => block(u0, u1, -far, 0.4, y0, y1, wall, more);
  for (const [u0, u1, d0, d1, eave, ridge, way] of h.body) {
    const wide = u1 - u0 > d1 - d0, along = way === "along";
    block(u0, u1, d0, d1, null, ridge, h.wall, { roof: "gable", roofHeight: cm(ridge - eave), ...(wide !== along && { ridge: "short" }), roofColor: TILE });
  }
  // The end wall of number 11 stands bare above the lower house beside it.
  if (h.bare) { const [, , d0, d1, eave, ridge] = h.body[0]; block(-0.06, 0.2, d0 + 0.3, d1, 9, ridge + 0.05, BRICK, { roof: "gable", roofHeight: cm(ridge - eave) }); }
  if (h.wing) { const [u0, u1, d0, d1, top] = h.wing; block(u0, u1, d0, d1, null, top, h.wall, { roofColor: TILE }); }
  if (h.flat) { const [u0, u1, d0, d1, top] = h.flat; block(u0, u1, d0, d1, null, top, h.wall, { roofColor: LEAD }); }
  if (h.foot) piece(0, W, 0, h.foot[1], 0.04, h.foot[0]);
  const pane = (u0, u1, y0, y1, far) => piece(u0, u1, y0, y1, far, PANE, { windows: "glass" });
  /** A wooden frame with two tall panes under two small ones. */
  const window = (u0, u1, y0, y1, far = 0.05) => {
    const m = (u0 + u1) / 2, bar = y0 + (y1 - y0) * 0.66;
    piece(u0, u1, y0, y1, far, h.sash);
    for (const [p, q] of [[u0 + 0.09, m - 0.05], [m + 0.05, u1 - 0.09]]) { pane(p, q, y0 + 0.09, bar - 0.04, far + 0.03); pane(p, q, bar + 0.04, y1 - 0.09, far + 0.03); }
  };
  for (const [y0, y1, ...cols] of h.rows) for (const [u0, u1] of cols) window(u0, u1, y0, y1);
  for (const [y0, y1, u0, u1] of h.shops) window(u0, u1, y0, y1, 0.09);
  for (const [y0, y1, u0, u1] of h.doors ?? []) { piece(u0, u1, y0, y1, 0.09, h.sash); piece(u0 + 0.15, u1 - 0.15, y0, y1 - 0.7, 0.12, "#33403a"); pane(u0 + 0.15, u1 - 0.15, y1 - 0.6, y1 - 0.12, 0.12); }
  if (h.arch) for (const [grow, far, color] of [[0.3, 0.1, "#d8c9bd"], [0, 0.14, "#3a322e"]]) {
    const [u0, u1, top] = h.arch, r = (u1 - u0) / 2 + grow, m = (u0 + u1) / 2, foot = top - (u1 - u0) / 2;
    piece(m - r, m + r, 0.02, foot, far, color);
    for (let i = 0; i < 7; i++) { const q = r * Math.sqrt(1 - ((i + 0.5) / 7) ** 2); piece(m - q, m + q, foot + (r * i) / 7, foot + (r * (i + 1)) / 7, far, color); }
  }
  if (h.round) for (const [r, far, color, more] of [[h.round[2] + 0.13, 0.06, WHITE], [h.round[2], 0.09, PANE, { windows: "glass" }]]) for (let i = 0; i < 8; i++) { const v = -r + (r * (2 * i + 1)) / 8, q = Math.sqrt(r * r - v * v); piece(h.round[0] - q, h.round[0] + q, h.round[1] + v - r / 8, h.round[1] + v + r / 8, far, color, more); }
  for (const y of h.bands ?? []) piece(0, W, y - 0.1, y + 0.1, 0.07, WHITE);
  if (h.gutter) { piece(0, W, h.gutter - 0.02, h.gutter + 0.34, 0.2, WHITE); }
  if (h.dormers) {
    const [y0, y1, color, ...cols] = h.dormers, [, , , depth, eave, ridge] = h.body[0], d = ((y0 - eave) / (ridge - eave)) * (depth / 2);
    for (const [u0, u1] of cols) {
      const m = (u0 + u1) / 2, front = max(0.05, d);
      block(u0, u1, front, front + 2.4, y0 - 0.5, y1, color);
      block(u0 - 0.08, u1 + 0.08, front - 0.12, front + 2.4, y1, y1 + 0.1, LEAD);
      block(u0 + 0.14, u1 - 0.14, front - 0.04, front + 0.2, y0 + 0.12, y1 - 0.12, h.sash);
      for (const [p, q] of [[u0 + 0.22, m - 0.04], [m + 0.04, u1 - 0.22]]) block(p, q, front - 0.07, front + 0.2, y0 + 0.2, y1 - 0.2, PANE, { windows: "glass" });
    }
  }
  for (const [x, z, wide, y0, y1] of h.chimneys) { const c = meters([x, z]), k = wide / 2, ring = (q) => [[-q, -q], [q, -q], [q, q], [-q, q]].map(([u, d]) => [c[0] + t[0] * u + back[0] * d, c[1] + t[1] * u + back[1] * d]); out.push({ ring: ring(k), base: y0 + up, top: y1 - 0.2 + up, wall: BRICK }, { ring: ring(k + 0.08), base: y1 - 0.2 + up, top: y1 + up, wall: "#6a5a50" }); }
  save(h.id, `Nyhavn ${number}`, {}, ["https://github.com/martincollignon/copenhagen-twin", "https://commons.wikimedia.org/wiki/File:Nyhavn_9-17_(Copenhagen)_01.jpg", "https://commons.wikimedia.org/wiki/File:Nyhavn_9,11,13,15_and_17_with_boats,_K%C3%B8benhavn.jpg"],
    "Roofs are simplified from planes fitted to the 2019 national laser scan. Windows, doors, roof windows, chimneys and wall colors are measured from the 2022 photo by Jenny Andersson / News Øresund (CC BY 2.0) and the 2018 photo by Liberaler Humanist (CC BY-SA 3.0). The yard side is estimated.", out);
}

// The Church of Our Saviour. The map's own sections are kept up to the tower, and the spire is drawn again.
{
  const id = "w25607908", kept = JSON.parse(readFileSync(new URL("./copenhagen-church.json", import.meta.url), "utf8")), out = [], C = [945.1, -691.6];
  for (const { ring, ...q } of kept) out.push({ ring, ...q });
  const SLATE = "#33363a", GOLD = "#c9a24a", STAIR = "#5a4c3c", turned = (r, n, from = PI / 8) => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * 2 * PI; return [C[0] + r * cos(a), C[1] + r * sin(a)]; });
  // The lantern: an eight-sided stage with tall openings, and gilded ledges.
  out.push({ ring: turned(5.1, 8), base: 46, top: 56, wall: SLATE }, { ring: turned(5.5, 8), base: 46, top: 46.5, wall: GOLD }, { ring: turned(5.6, 8), base: 55.6, top: 56.1, wall: GOLD });
  for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, r = 5.1 * cos(PI / 8), p = (q, s) => [C[0] + q * cos(a) - s * sin(a), C[1] + q * sin(a) + s * cos(a)]; out.push({ ring: [p(r - 0.3, -0.8), p(r + 0.07, -0.8), p(r + 0.07, 0.8), p(r - 0.3, 0.8)], base: 47.8, top: 54, wall: "#1f2225" }); }
  // The stair winds four times counterclockwise around a cone, going up. Each step of the drawing is a sixteenth of a turn.
  const FOOT = 56, TOP = 84.5, TURNS = 4, STEPS = TURNS * 16, wide = (y) => 0.55 + 3.75 * ((TOP - y) / (TOP - FOOT)) ** 0.95;
  for (let i = 0; i < STEPS / 2; i++) { const y = FOOT + ((TOP - FOOT) * i) / (STEPS / 2), z = FOOT + ((TOP - FOOT) * (i + 1)) / (STEPS / 2); out.push({ ring: turned(wide((y + z) / 2), 12), base: y, top: z, wall: SLATE }); }
  for (let i = 0; i < STEPS; i++) {
    const a0 = (i / 16) * 2 * PI, a1 = ((i + 1.08) / 16) * 2 * PI, y = FOOT + ((TOP - FOOT) * i) / STEPS, r = wide(y), ledge = 0.35 + 0.75 * (r / 4.3);
    const wedge = (from, to) => [[from, a0], [to, a0], [to, a1], [from, a1]].map(([q, a]) => [C[0] + q * cos(a), C[1] + q * sin(a)]);
    out.push({ ring: wedge(r * 0.6, r + ledge), base: y - 0.25, top: y + 0.2, wall: STAIR }, { ring: wedge(r + ledge - 0.12, r + ledge), base: y + 0.2, top: y + 1.1, wall: GOLD });
  }
  // The gilded globe, and the figure that stands on it.
  for (const [y0, y1, r] of [[84.4, 84.8, 0.5], [84.8, 85.2, 0.95], [85.2, 85.9, 1.25], [85.9, 86.3, 0.95], [86.3, 86.6, 0.5], [86.6, 88.6, 0.36], [88.6, 89.1, 0.5], [89.1, 89.6, 0.22]]) out.push({ ring: turned(r, 10), base: y0, top: y1, wall: GOLD });
  out.push({ ring: turned(0.12, 6).map(([x, y]) => [x + 0.6, y]), base: 87, top: 90, wall: GOLD });
  save(id, "Church of Our Saviour", { height: { value: 90, source: "https://en.wikipedia.org/wiki/Church_of_Our_Saviour,_Copenhagen", checked: DAY } }, ["https://en.wikipedia.org/wiki/Church_of_Our_Saviour,_Copenhagen", "https://vorfrelserskirke.dk/taarnet/", "https://www.openstreetmap.org/way/25607908"],
    "The church's own page puts the end of the outside stair, 150 of 400 steps, at 86 m. The body and the tower follow OpenStreetMap's sections. The width of the spire, the lantern and the figure are estimated.", out);
}

// Rosenborg Castle. The map's own sections, which have the colors of sand, in their red brick and green copper.
save("w25524592", "Rosenborg Castle", {}, ["https://www.openstreetmap.org/way/25524592", "https://commons.wikimedia.org/wiki/File:Rosenborg_Castle_01.jpg"],
  "The shape follows OpenStreetMap's sections. The colors are estimated from a photo, and the pale sandstone bands are left out.", JSON.parse(readFileSync(new URL("./copenhagen-rosenborg.json", import.meta.url), "utf8")));

// The squares script installs all standalone models, including the Tivoli rides.
await import("./copenhagen-palace.mjs");
await import("./copenhagen-kastellet.mjs");
await import("./copenhagen-tivoli.mjs");
await import("./copenhagen-amalienborg.mjs");
await import("./copenhagen-marmorkirken.mjs");
await import("./copenhagen-borsen.mjs");
await import("./copenhagen-squares.mjs");
