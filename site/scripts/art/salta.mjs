// The landmarks of Salta in simple shapes: the cathedral, San Francisco Church, the Cabildo, the San Bernardo Convent and the two stations of the cable car, and every open sports ground that the map calls a stadium in the same plain way.
//   node site/scripts/art/salta.mjs places/ar/salta
// Run it again after the place is built again.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { METERS } from "../../../packages/opencities/src/builder/geo.mjs";
import { drawGrounds } from "./football-grounds.mjs";
import { clearGrounds, fixSalta } from "./salta-fixes.mjs";

const folder = process.argv[2], BY = "gonzalolebron", CHECKED = "2026-12-29";
if (!folder) throw new Error("Say which place: node site/scripts/art/salta.mjs places/ar/salta");
const { cos, sin, PI } = Math, six = (n) => Math.round(n * 1e6) / 1e6, commons = (f) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replaceAll(" ", "_"))}`, way = (id) => `https://www.openstreetmap.org/way/${id}`;
/** Spots in meters along a building's own two sides, as [latitude, longitude]. `turn` says how many degrees its first side points away from east, toward north. */
const frame = ([lat, lon], turn) => { const a = cos((turn * PI) / 180), b = sin((turn * PI) / 180); return (u, v) => [six(lat + (u * b + v * a) / METERS), six(lon + (u * a - v * b) / (METERS * cos((lat * PI) / 180)))]; };
const box = (at, u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const square = (at, u, v, half) => box(at, u - half, u + half, v - half, v + half);
const circle = (at, u, v, r, n = 8) => Array.from({ length: n }, (_, i) => at(u + r * cos(((i + 0.5) / n) * 2 * PI), v + r * sin(((i + 0.5) / n) * 2 * PI)));
/** A square with its corners cut off. */
const cut = (at, u, v, half, off) => [[-half + off, -half], [half - off, -half], [half, -half + off], [half, half - off], [half - off, half], [-half + off, half], [-half, half - off], [-half, -half + off]].map(([a, b]) => at(u + a, v + b));
/** Rounding can make a roof a hair taller than its section, so it is cut to fit. */
const fits = (q) => (q.roofHeight ? { ...q, roofHeight: Math.min(q.roofHeight, Math.floor((q.top - (q.base ?? 0)) * 100) / 100) } : q);
const save = (b) => { mkdirSync(join(folder, "buildings"), { recursive: true }); writeFileSync(join(folder, "buildings", `${b.id}.json`), JSON.stringify({ ...b, sections: b.sections.map(fits) }, null, 1) + "\n"); };
const plain = (wall, roofColor = wall) => ({ wall, roofColor, windows: "none" });
const pair = (draw) => [-1, 1].flatMap(draw), DARK = plain("#3d3f45");
const round = (at, u, v, list, look, n = 16) => list.map(([base, top, r]) => ({ outline: circle(at, u, v, r, n), base, top, ...look }));
const line = (at, list) => list.map((p) => at(...p));
/** A thin dark opening on a wall. `x` and `y` say which way the wall looks, and `d` how far the opening is from its middle. */
const hole = (at, u, v, x, y, out, d, half, base, top, look = DARK) => ({ outline: box(at, u + x * out + y * d - (x ? 0.1 : half), u + x * out + y * d + (x ? 0.1 : half), v + y * out + x * d - (y ? 0.1 : half), v + y * out + x * d + (y ? 0.1 : half)), base, top, ...look });
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// The front looks south, over the main square. The first side runs along the front, to the east, and the second one points away from the square.
const cathedral = frame([-24.788134, -65.41041], -3.2), PINK = "#dba9a2", CREAM = "#efe6d3", TILE = "#b4644a", pink = plain(PINK, "#b9b1a6"), cream = plain(CREAM), nave = plain(CREAM, TILE), copper = plain("#b9c7b4"), M = -1.8;
save({
  id: "w110346974", name: "Catedral Basílica de Salta", by: BY,
  shapeSources: [way(110346974), commons("Catedral Basílica de Salta 01.jpg"), commons("Catedral de Salta fachada.JPG"), commons("Catedral de Salta la linda.JPG"), commons("CampanarioCatedralSalta-vistatrasera-nov2013.JPG")],
  notes: "The outline is the map's. No source we could open gives a height, so every height is estimated from photos of the front, with its width of 42 m as the measure. The spot of the dome is estimated too.",
  sections: [
    { outline: box(cathedral, -15.8, 20.6, -39, 42), top: 11, ...nave },
    { outline: box(cathedral, M - 6.5, M + 6.5, -39, 43.5), top: 18, roof: "gable", roofHeight: 3.5, ...nave },
    { outline: box(cathedral, M - 12.5, M + 12.5, 2, 14), top: 18, roof: "gable", roofHeight: 3.5, ...nave },
    ...pair((s) => [-32, -24, -16, -8].map((v) => ({ outline: box(cathedral, M + s * 6.6 - 0.12, M + s * 6.6 + 0.12, v - 0.8, v + 0.8), base: 11.8, top: 13.8, ...DARK }))),
    // The dome over the crossing.
    { outline: circle(cathedral, M, 8, 6, 16), base: 14.5, top: 19.5, ...cream },
    { outline: circle(cathedral, M, 8, 5.4, 16), base: 19.5, top: 26, ...cream },
    ...Array.from({ length: 8 }, (_, i) => ({ outline: square(cathedral, M + 5.4 * cos((i * PI) / 4), 8 + 5.4 * sin((i * PI) / 4), 0.55), base: 21, top: 24.6, ...DARK })),
    { outline: circle(cathedral, M, 8, 5.8, 16), base: 26, top: 26.7, ...cream },
    ...round(cathedral, M, 8, [[26.7, 28.6, 5.3], [28.6, 30.4, 4.8], [30.4, 31.9, 3.9], [31.9, 33, 2.6]], copper),
    { outline: circle(cathedral, M, 8, 1.3), base: 33, top: 36.2, ...cream },
    { outline: circle(cathedral, M, 8, 1.5), base: 36.2, top: 39.5, roof: "pointed", roofHeight: 3.3, ...copper },
    // The front: three doors between large columns, a gable over the middle one, and a balustrade.
    { outline: box(cathedral, -15, 11.4, -47.4, -39), top: 16.5, ...pink },
    { outline: box(cathedral, -15.2, 11.6, -47.7, -39), base: 14.2, top: 14.9, ...cream },
    { outline: box(cathedral, -15.2, 11.6, -47.9, -39), base: 16.2, top: 17, ...cream },
    ...Array.from({ length: 13 }, (_, i) => ({ outline: square(cathedral, -14.6 + i * 2.13, -47.5, 0.25), base: 17, top: 18, ...cream })),
    { outline: box(cathedral, -15, 11.4, -47.7, -47.3), base: 18, top: 18.3, ...cream },
    ...[-7.6, 0, 7.6].map((d) => ({ outline: box(cathedral, M + d - 1.7, M + d + 1.7, -47.6, -47.4), top: d ? 7.6 : 8.6, ...DARK })),
    ...[-7.6, 7.6].map((d) => ({ outline: box(cathedral, M + d - 1.2, M + d + 1.2, -47.6, -47.4), base: 10, top: 12.6, ...DARK })),
    ...[2.7, 4.6, 10.6, 12.2].flatMap((d) => pair((s) => ({ outline: circle(cathedral, M + s * d, -48.1, 0.6), top: 14.2, ...cream }))),
    { outline: box(cathedral, M - 5.6, M + 5.6, -48.8, -47.4), base: 14.2, top: 19.4, roof: "gable", roofHeight: 3.6, ridge: "short", ...cream },
    // The upper front, with its window and a round top.
    { outline: box(cathedral, M - 6.4, M + 6.4, -46.6, -41), base: 16.5, top: 26, ...pink },
    ...[4.2, 5.8].flatMap((d) => pair((s) => ({ outline: box(cathedral, M + s * d - 0.45, M + s * d + 0.45, -46.9, -46.6), base: 17, top: 25.4, ...cream }))),
    { outline: box(cathedral, M - 1.5, M + 1.5, -46.8, -46.6), base: 20.4, top: 23.4, ...DARK },
    { outline: box(cathedral, M - 6.8, M + 6.8, -47, -40.7), base: 25.4, top: 26.2, ...cream },
    ...[[4.6, 27.6], [3.7, 28.9], [2.5, 30], [1.1, 30.9]].map(([h, top], i) => ({ outline: box(cathedral, M - h, M + h, -46.7, -45.4), base: i ? [0, 27.6, 28.9, 30][i] : 26.2, top, ...cream })),
    ...pair((s) => ({ outline: box(cathedral, M + s * 8 - 1.6, M + s * 8 + 1.6, -46.4, -45.6), base: 16.5, top: 21, roof: "gable", roofHeight: 3, ridge: "short", ...cream })),
    // The two bell towers.
    ...[-19, 15.3].flatMap((u) => [
      { outline: square(cathedral, u, -43.4, 3.8), top: 18, ...pink },
      ...[0, 1, 3].map((i) => hole(cathedral, u, -43.4, ...SIDES[i], 3.82, 0, 0.9, 9.6, 12.4)),
      { outline: square(cathedral, u, -43.4, 4.1), base: 14.2, top: 14.9, ...cream },
      { outline: square(cathedral, u, -43.4, 4.1), base: 17.6, top: 18.5, ...cream },
      { outline: square(cathedral, u, -43.4, 3.2), base: 18.5, top: 26, ...pink },
      ...SIDES.map((q) => hole(cathedral, u, -43.4, ...q, 3.22, 0, 1.1, 19.8, 24.4)),
      { outline: square(cathedral, u, -43.4, 3.6), base: 26, top: 26.8, ...cream },
      { outline: cut(cathedral, u, -43.4, 2.4, 0.6), base: 26.8, top: 32, ...pink },
      ...SIDES.map((q) => hole(cathedral, u, -43.4, ...q, 2.42, 0, 0.8, 27.8, 30.8)),
      { outline: cut(cathedral, u, -43.4, 2.8, 0.7), base: 32, top: 32.6, ...cream },
      { outline: circle(cathedral, u, -43.4, 2.2), base: 32.6, top: 34.6, roof: "dome", roofHeight: 1.9, ...copper },
      { outline: circle(cathedral, u, -43.4, 0.7), base: 34.2, top: 37, roof: "pointed", roofHeight: 1.6, ...cream },
    ]),
  ],
});

// The front looks west, over Córdoba street. The first side runs along the church, to the east, and the second one points to the north.
const francis = frame([-24.79016, -65.407824], -4.3), RED = "#8f3236", OCHRE = "#d8b25c", red = plain(RED, "#8a7f78"), ochre = plain(OCHRE), pale = plain("#e4dad3"), F = 1.9, BU = -33.9, BV = -11.4;
save({
  id: "w626789522", name: "Iglesia San Francisco", by: BY,
  facts: { height: { value: 54, source: "https://www.interpatagonia.com/salta/basilica-de-san-francisco-y-su-campanario.html", checked: CHECKED } },
  shapeSources: [way(626789522), commons("SaltaIglesiaSanFrancisco.jpg"), commons("San Francisco Salta.JPG"), commons("Salta - Capital - Iglesia de San Francisco.JPG"), commons("Salta - Capital - Torre de la Iglesia de San Francisco.JPG")],
  notes: "The outline is the map's. The bell tower is 54 m tall and has four floors, as published. Other pages say 53 m, 57 m or almost 60 m. The height of each floor, of the church and of its dome is read from photos.",
  sections: [
    { outline: box(francis, -28, 38.6, -6.6, 10.8), top: 13, ...red },
    { outline: box(francis, -28, 38.6, F - 4.4, F + 4.4), top: 18, roof: "gable", roofHeight: 2.6, ...red },
    { outline: box(francis, -29, 24.5, -9, -6.6), top: 7, ...red },
    ...pair((s) => [-20, -11, -2, 7].map((u) => ({ outline: box(francis, u - 0.8, u + 0.8, F + s * 4.4 - 0.12, F + s * 4.4 + 0.12), base: 13.4, top: 15, ...DARK }))),
    // The dome.
    { outline: square(francis, 22, F, 5.6), base: 13, top: 18.6, ...red },
    { outline: square(francis, 22, F, 5.8), base: 18.6, top: 19.1, ...ochre },
    ...round(francis, 22, F, [[19.1, 21.2, 4.9], [21.2, 22.8, 4.3], [22.8, 24, 3.2], [24, 24.8, 1.8]], plain("#9c4340")),
    { outline: circle(francis, 22, F, 0.9), base: 24.8, top: 28.4, roof: "pointed", roofHeight: 1.6, ...red },
    // The front, in two floors with pale columns and a raised middle.
    { outline: box(francis, -31.2, -26, -7.1, 10.9), top: 19.4, ...red },
    ...[[8.6, 9.6], [10.4, 10.9], [18.6, 19.6]].map(([base, top]) => ({ outline: box(francis, -31.9, -25.8, -7.3, 11.1), base, top, ...ochre })),
    ...[1.9, 3.4, 7.4, 8.6].flatMap((d) => pair((s) => [[0, 8.6], [10.9, 18.6]].map(([base, top]) => ({ outline: circle(francis, -31.6, F + s * d, 0.45), base, top, ...pale })))),
    ...[-5.4, 0, 5.4].flatMap((d) => [
      { outline: box(francis, -31.45, -31.2, F + d - 1.35, F + d + 1.35), top: 6.4, ...DARK },
      { outline: box(francis, -31.4, -31.2, F + d - 1.55, F + d + 1.55), base: 11.6, top: 17.6, ...ochre },
      { outline: box(francis, -31.5, -31.4, F + d - 1.1, F + d + 1.1), base: 12.2, top: 17, ...plain("#5d6470") },
    ]),
    { outline: box(francis, -32.4, -31.2, F - 4.4, F + 4.4), base: 9.6, top: 12, roof: "gable", roofHeight: 2.2, ridge: "short", ...ochre },
    ...Array.from({ length: 9 }, (_, i) => ({ outline: square(francis, -31.4, F - 8.4 + i * 2.1, 0.25), base: 19.6, top: 20.8, ...ochre })),
    { outline: box(francis, -31.2, -28.6, F - 3.4, F + 3.4), base: 19.4, top: 25, ...ochre },
    { outline: box(francis, -31.35, -31.2, F - 2.1, F + 2.1), base: 20.6, top: 24.2, ...plain(RED) },
    { outline: box(francis, -31.5, -28.4, F - 3.8, F + 3.8), base: 24.6, top: 25.2, ...ochre },
    { outline: box(francis, -31.2, -28.8, F - 2.4, F + 2.4), base: 25.2, top: 26.6, roof: "gable", roofHeight: 1.3, ridge: "short", ...ochre },
    // The bell tower: two closed floors, two open ones and a cap in steps.
    ...[[0, 11.3, 4.2, 0], [12.6, 21.6, 3.5, 0], [22.8, 32, 2.9, 1.15], [33.1, 40.4, 2.2, 0.85]].flatMap(([base, top, half, open], n) => [
      { outline: square(francis, BU, BV, half), base, top, ...plain(RED) },
      { outline: square(francis, BU, BV, half + 0.45), base: top - 0.9, top: top + 0.2, ...ochre },
      ...(n < 3 ? [{ outline: square(francis, BU, BV, half + 0.25), base: top + 0.2, top: top + 1.3, ...plain(n ? RED : OCHRE) }] : []),
      ...SIDES.flatMap((q) => [
        ...pair((s) => [half - 0.4, half - 1.25].map((d) => hole(francis, BU, BV, ...q, half + 0.12, s * d, 0.24, base, top - 0.9, pale))),
        ...(open ? [hole(francis, BU, BV, ...q, half + 0.05, 0, open, base + 1, top - 2.2)] : [hole(francis, BU, BV, ...q, half + 0.05, 0, 1.1, base + 3, top - 2.6, plain(n ? OCHRE : "#7b2a2e"))]),
      ]),
    ]),
    ...round(francis, BU, BV, [[40.6, 43, 1.9], [43, 43.5, 2.1], [43.5, 45.2, 1.5], [45.2, 46.6, 1.1], [46.6, 47.1, 1.4], [47.1, 48.6, 0.8]], plain("#84343a"), 8),
    { outline: circle(francis, BU, BV, 0.6), base: 48.6, top: 51, roof: "pointed", roofHeight: 2, ...plain("#84343a") },
    { outline: square(francis, BU, BV, 0.13), base: 50.4, top: 54, ...DARK },
    { outline: box(francis, BU - 0.13, BU + 0.13, BV - 0.8, BV + 0.8), base: 52.4, top: 52.7, ...DARK },
  ],
});

// The front looks north, over the main square. The first side runs along it, to the east, and the second one points to the square.
const cabildo = frame([-24.790133, -65.410623], -4.4), WHITE = "#efece4", white = plain(WHITE, TILE), chalk = plain(WHITE), WOOD = plain("#6b4a36"), T = -1;
save({
  id: "w183042010", name: "Cabildo de Salta", by: BY,
  shapeSources: [way(183042010), commons("Cabildo de la ciudad de Salta.JPG"), commons("Cabildo-Salta.jpg"), commons("Cabildo en la ciudad de Salta.JPG"), commons("Cabildo de Salta - torre desde patio interno.JPG")],
  notes: "The outline is the map's. No source we could open gives a height, so every height is estimated from photos of the front, with its width of 53 m as the measure. The courts behind the front are a guess.",
  sections: [
    { outline: box(cabildo, -27.4, 25.9, 25, 31.6), top: 10, roof: "gable", roofHeight: 1.8, ...white },
    { outline: box(cabildo, -27.6, 26.1, 31.2, 32.3), base: 7.9, top: 8.4, ...plain(TILE) },
    { outline: box(cabildo, -27.6, 26.1, 31.4, 32), base: 3.9, top: 4.3, ...chalk },
    ...Array.from({ length: 14 }, (_, i) => -25 + i * 3.73).flatMap((u) => [[0.1, 3.3], [4.8, 7.2]].map(([base, top]) => ({ outline: box(cabildo, u - 1.25, u + 1.25, 31.6, 31.8), base, top, ...plain("#584a42") }))),
    // The long wooden balcony.
    { outline: box(cabildo, -9, 7, 31.8, 32.9), base: 4.2, top: 5.3, ...WOOD },
    // The houses around the courts.
    { outline: box(cabildo, -25.7, -18.5, -3, 25), top: 7, roof: "gable", roofHeight: 1.8, ...white },
    { outline: box(cabildo, -18.5, 1.2, -3, 3), top: 6, roof: "gable", roofHeight: 1.6, ...white },
    { outline: box(cabildo, -3.5, 2.5, 3, 25), top: 7, roof: "gable", roofHeight: 1.8, ...white },
    { outline: box(cabildo, 19, 25.9, -22.4, 25), top: 7, roof: "gable", roofHeight: 1.8, ...white },
    { outline: box(cabildo, 6.5, 19, -22.4, -16), top: 6, roof: "gable", roofHeight: 1.6, ...white },
    { outline: box(cabildo, 6.5, 10.4, -33.2, -22.4), top: 4.5, roof: "gable", roofHeight: 1.2, ...white },
    // The tower, a little off the middle.
    { outline: square(cabildo, T, 28.6, 2.7), base: 8, top: 12.4, ...chalk },
    { outline: square(cabildo, T, 28.6, 3), base: 12.4, top: 12.8, ...chalk },
    { outline: square(cabildo, T, 28.6, 2), base: 12.8, top: 16.8, ...chalk },
    ...SIDES.map((q) => hole(cabildo, T, 28.6, ...q, 2.02, 0, 0.75, 13.5, 16)),
    { outline: square(cabildo, T, 28.6, 2.3), base: 16.8, top: 17.2, ...chalk },
    { outline: cut(cabildo, T, 28.6, 1.9, 0.6), base: 17.2, top: 19.4, roof: "pointed", roofHeight: 2, ...plain(WHITE, "#d8d2c5") },
    { outline: square(cabildo, T, 28.6, 0.1), base: 19, top: 21, ...DARK },
  ],
});

// The church looks west and the long wall lies along Caseros street. The first side runs along the street, to the east, and the second one points to the north.
const convent = frame([-24.79056, -65.403515], -4), LIME = "#efe7d2", lime = plain(LIME, TILE), wing = (u0, u1, v0, v1, top = 6) => ({ outline: box(convent, u0, u1, v0, v1), top, roof: "gable", roofHeight: 1.7, ...lime });
save({
  id: "r2658140", name: "Convento San Bernardo", by: BY,
  shapeSources: ["https://www.openstreetmap.org/relation/2658140", commons("Convento San Bernardo, Salta 01.jpg"), commons("Convento San Bernardo, Salta 02.jpg"), commons("Convento San Bernardo, Salta 03.jpg"), commons("Iglesia del Convento San Bernardo, Salta, Argentina - panoramio.jpg")],
  notes: "The outline and the courts are the map's. Every height is estimated from photos, taken from the street. The convent is closed to visitors, so the roofs inside are a guess.",
  sections: [
    wing(-72.6, -3.8, 17.9, 24.4), { outline: box(convent, -72.6, -66.2, 13.4, 17.9), top: 5, ...lime },
    wing(-42.7, -34.4, -18, 18), wing(-34.4, -15.9, -18, -8.1), wing(-15.9, -1.9, -18.5, 17.9), wing(-1.9, 17, -18.8, -4.7), { outline: box(convent, -3.8, 17, 20.9, 24.5), top: 6, ...lime },
    wing(17, 31, -19, 24.5), wing(16, 31, -33.3, -19), wing(31, 51.5, -8.9, 1.3), { outline: box(convent, 31, 51.5, 11.9, 13), top: 4, ...lime }, wing(31, 55, -33.4, -23.9), wing(51.5, 72, -33.4, 0), wing(51.5, 57, 0, 31),
    // The carved door on the street, as a plain door.
    { outline: box(convent, -31, -28.6, 24.4, 24.55), top: 3.6, ...plain("#7a5337") },
    ...[-66, -58, -50, -42, -20, -12].map((u) => ({ outline: box(convent, u - 0.5, u + 0.5, 24.4, 24.52), base: 2, top: 3.6, ...DARK })),
    // The church, its front and its small belfry.
    { outline: box(convent, -2.6, 35, 25.4, 37.4), top: 11, roof: "gable", roofHeight: 3, ...lime },
    { outline: box(convent, -3.8, -2.6, 24.5, 38.3), top: 9, ...plain(LIME) },
    { outline: box(convent, -3.7, -2.7, 26.6, 33), base: 9, top: 12.2, roof: "gable", roofHeight: 2.6, ridge: "short", ...plain(LIME) },
    { outline: box(convent, -3.95, -3.8, 28.4, 31.2), top: 4.4, ...plain("#7a5337") },
    { outline: box(convent, -3.95, -3.8, 29, 30.6), base: 6, top: 7.8, ...DARK },
    { outline: square(convent, -1.6, 36, 2.2), top: 9, ...plain(LIME) },
    { outline: square(convent, -1.6, 36, 2.1), base: 9, top: 13, ...plain(LIME) },
    ...SIDES.map((q) => hole(convent, -1.6, 36, ...q, 2.12, 0, 0.7, 10, 12.2)),
    { outline: square(convent, -1.6, 36, 2.4), base: 13, top: 13.4, ...plain(LIME) },
    { outline: square(convent, -1.6, 36, 2), base: 13.4, top: 16.8, roof: "pointed", roofHeight: 3.2, ...plain(LIME, "#d9cdb4") },
  ],
});

// Both stations are open halls: a light roof on steel posts over the floor.
const STEEL = plain("#b9bec1"), ROOF = plain("#e8e9e4"), GREEN = plain("#3f7d5a"), GLASS = plain("#8fa7ad"), lower = frame([-24.793845, -65.401579], 26.3), upper = frame([-24.789695, -65.392572], 26.9);
const posts = (at, us, vs, top) => us.flatMap((u) => vs.map((v) => ({ outline: square(at, u, v, 0.25), base: 0.4, top, ...STEEL })));
save({
  id: "w197839559", name: "Estación Teleférico San Bernardo", by: BY,
  shapeSources: [way(197839559), way(1391193055), commons("Cable car terminal, Saint Bernard.jpg"), commons("Salta Tram (Teleferico) 2063.JPG"), commons("Teleférico de la ciudad de Salta 01.jpg")],
  notes: "The outline and the line of the cable are the map's. Every height is estimated from photos, and so are the rooms under the roof. The cable and the cabins move on their own and are a general shape, not this line's.",
  sections: [
    { outline: line(lower, [[-16.5, 18.2], [-16.6, -9.4], [20.9, -9.4], [20.9, 6.6], [11.7, 6.6], [11.7, 11.3], [5.2, 11.3], [5.2, 6.5], [-1.3, 6.5], [-1.3, 18.2]]), top: 0.4, ...plain("#b8b2a6") },
    ...posts(lower, [-16, -8.8, -1.6, 5.6, 12.8, 20.3], [-8.8, 6], 7.2), ...posts(lower, [-16, -1.8], [12, 17.6], 5.4),
    { outline: box(lower, -14, -6, -6.5, 3), base: 0.4, top: 4, ...GLASS },
    { outline: box(lower, -15.6, -2.2, 8, 17.2), base: 0.4, top: 4.6, ...plain("#e9e2cf") },
    { outline: box(lower, -17, -0.8, 6.6, 18.7), base: 5.2, top: 5.8, ...ROOF },
    { outline: box(lower, 5.2, 11.7, 6.6, 11.3), base: 4.4, top: 4.8, ...ROOF },
    { outline: box(lower, -17.1, 21.4, -9.9, 7.1), base: 7.2, top: 7.6, ...GREEN },
    { outline: box(lower, -16.8, 21.1, -9.6, 6.8), base: 7.6, top: 8.2, ...ROOF },
  ],
});
save({
  id: "w202961591", name: "Estación Teleférico San Bernardo", by: BY,
  shapeSources: [way(202961591), way(1391193055), commons("Cima del cerro San Benardo, Salta.jpg")],
  notes: "The outline is the map's. Every height is estimated from a photo, and the rooms under the roof are a guess.",
  sections: [
    { outline: box(upper, -18.3, 18.3, -6, 6), top: 0.4, ...plain("#b8b2a6") },
    ...posts(upper, [-17.7, -8.9, 0, 8.9, 17.7], [-5.4, 5.4], 6.2),
    { outline: box(upper, 2, 16, -4.4, 4.4), base: 0.4, top: 4, ...GLASS },
    { outline: box(upper, -18.7, 18.7, -6.4, 6.4), base: 6.2, top: 6.6, ...GREEN },
    { outline: box(upper, -18.4, 18.4, -6.1, 6.1), base: 6.6, top: 7.1, ...ROOF },
  ],
});

clearGrounds(folder, "./salta-grounds.json");
drawGrounds(folder, save, "salta-grounds.json", "Salta");

// The map has no name on the convent's own outline.
const known = join(folder, "facts.json"), facts = JSON.parse(readFileSync(known, "utf8"));
facts.r2658140 = { ...facts.r2658140, name: "Convento San Bernardo", use: "monastery", wikidata: "Q5785703" };
writeFileSync(known, JSON.stringify(facts));

// `npm run new` puts back the map's own count of people, from 2010, so the one of the 2022 census goes in again. It counts the whole Capital department: the city and San Lorenzo beside it.
const about = join(folder, "place.json"), people = 627704;
writeFileSync(about, readFileSync(about, "utf8").replace(/"population": \d+/, `"population": ${people}`).replace(/"populationSource": "[^"]*"/, '"populationSource": "https://censo.gob.ar/index.php/datos_definitivos_salta/"').replace(/"qualifies": "[^"]*"/, `"qualifies": "Salta and its neighbor San Lorenzo, together the Capital department, have about ${people.toLocaleString("en-US")} people."`));

// Wikidata calls San Francisco Church a nunnery in Chinese and another saint's church in Indonesian, so these two say its real name.
writeFileSync(about, readFileSync(about, "utf8").replace("圣方济各女修院", "圣方济各教堂").replace("Basilika Santo Yakobus dari Alcalá, Salta", "Gereja San Francisco"));

fixSalta(folder);
