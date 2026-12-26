// Run from the repository root with node site/scripts/art/copenhagen-marmorkirken.mjs.
// Metres in the church's axes, facing the portico from Frederiksgade.
// The footprint and upper stages follow OpenStreetMap's ways 25524833 and 382667653–707.
// The museum's elevation and site plan give the cross and the positions of the statues.
import { writeFileSync } from "node:fs";

const { sin, cos, atan2, PI, round, sqrt } = Math;
const marble = "#c5bdb1", edge = "#ded5c4", shadow = "#998f81", pedestal = "#aaa192", zinc = "#c9c6bc";
const bronze = "#659482", copper = "#659184", rib = "#477565", dark = "#38372f", pane = "#37444c", gold = "#cca354";
const id = "w25524833", sections = [], angle = atan2(0.9, 0.426), halves = [-1, 1], step = PI / 6;
const cm = (n) => round(n * 100) / 100;
const spot = ([x, y]) => [
  +(55.679 + (664.9 + x * sin(angle) + y * cos(angle)) / 111320).toFixed(7),
  +(12.579 + (662.26 + x * cos(angle) - y * sin(angle)) / (111320 * cos(55.679 * PI / 180))).toFixed(7),
];
function add(points, base, top, wall, more) {
  sections.push({ outline: points.map(spot), ...(base && { base: cm(base) }), top: cm(top), wall, roofColor: wall, windows: "none", ...more });
}
// a = 0 looks towards the portico. Positive angles go round to the right.
const polar = (a, r, t = 0) => [r * sin(a) + t * cos(a), -r * cos(a) + t * sin(a)];
function block(a, r, t, w, d, base, top, wall, more) {
  add([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) => polar(a, r - v * d / 2, t + u * w / 2)), base, top, wall, more);
}
function roundel([x, y], radius, base, top, wall, sides = 8, more) {
  add(Array.from({ length: sides }, (_, i) => {
    const a = i * 2 * PI / sides;
    return [x + radius * sin(a), y - radius * cos(a)];
  }), base, top, wall, more);
}
const drum = (r, base, top, color, more) => roundel([0, 0], r, base, top, color, 48, more);
const gable = (roofHeight, roofColor) => ({ roof: "gable", ridge: "short", roofHeight, roofColor });
function column(a, r, x, radius, bottom, top) {
  const c = polar(a, r, x);
  block(a, r, x, radius * 2.64, radius * 2.64, bottom, bottom + 0.42, pedestal);
  roundel(c, radius * 1.24, bottom + 0.41, bottom + 0.72, edge, 12);
  roundel(c, radius, bottom + 0.71, top - 1.02, marble, 12);
  roundel(c, radius * 1.13, top - 1.07, top - 0.58, edge, 12);
  roundel(c, radius * 1.35, top - 0.59, top - 0.26, pedestal, 12);
  block(a, r, x, radius * 2.95, radius * 2.95, top - 0.28, top, edge);
}
function head(a, r, x, width, foot, height, color, slices = 6) {
  for (let j = 0; j < slices; j++) {
    const w = width * sqrt(1 - ((j + 0.5) / slices) ** 2);
    block(a, r, x, w, 0.26, foot + height * j / slices, foot + height * (j + 1) / slices, color);
  }
}

// The cylindrical ring wall and the two flat-ended projections.
drum(21.54, 0, 18.19, marble);
for (const [low, high, radius, color] of [
  [0, 1.36, 21.82, pedestal], [14.2, 14.56, 22, edge], [14.56, 14.99, 21.88, shadow],
  [17.12, 17.45, 21.8, edge], [17.46, 17.83, 22.09, shadow], [17.83, 18.29, 22.42, edge],
  [18.29, 18.54, 21.88, pedestal],
]) drum(radius, low, high, color);

function opening(a, r, t, door, triangle) {
  const low = door ? 1.45 : 3.64;
  block(a, r, t, 3.52, 0.45, low, 10.1, shadow);
  block(a, r + 0.24, t, 2.94, 0.19, low, 9.43, door ? dark : pane);
  block(a, r + 0.32, t, 0.14, 0.21, low, 9.42, door ? shadow : dark);
  block(a, r + 0.31, t, 3.23, 0.22, 7.47, 7.69, door ? marble : dark);
  if (!door) block(a, r + 0.22, t, 3.78, 0.73, 3.37, 3.78, edge);
  for (const s of halves) block(a, r + 0.21, t + s * 1.67, 0.35, 0.46, low, 10.92, edge);
  block(a, r + 0.25, t, 4.26, 0.74, 10.75, 11.07, edge);
  if (triangle) block(a, r + 0.22, t, 4.54, 0.86, 11.05, 12.26, pedestal, gable(1.19, edge));
  else head(a, r + 0.33, t, 4.37, 11.06, 0.83, pedestal, 5);
}
for (const a of [0, PI]) {
  const front = !a;
  block(a, 16, 0, 26.1, 16.56, 0, 18.24, marble);
  for (const [y, h, color] of [[0, 1.35, pedestal], [14.22, 0.61, edge], [17.28, 0.58, shadow], [17.85, 0.53, edge]]) {
    block(a, 20.25, 0, 26.84, 8.67, y, y + h, color);
  }
  for (const s of halves) column(a, 24.05, s * 12.52, 0.78, 0, 14.25);
  for (let i = -1; i <= 1; i++) {
    opening(a, 24.26, i * 5.84, front || i === 0, i === 0);
    if (!front) block(a, 24.31, i * 5.84, 3.66, 0.22, 15.41, 16.66, "#514f4d");
  }
  for (let i = 0; i < 9; i++) block(a, front ? 26.72 : 24.48, 0, (front ? 21 : 11) - 0.29 * i, (front ? 10 : 6) - i * 0.48, i * 0.17, (i + 1) * 0.17, pedestal);
  block(a, 24.11, 0, 26.27, 0.78, 19.46, 19.85, edge);
  for (let i = -20; i <= 20; i++) block(a, 24.11, i * 0.63, 0.27, 0.34, 18.32, 19.47, pedestal);
}
for (const a of [PI / 2, -PI / 2]) {
  opening(a, 21.57, 0, true, true);
  for (const s of halves) {
    column(a, 21.7, s * 2.82, 0.77, 1.31, 14.24);
    block(a, 12.96, s * 20.86, 6.43, 0.59, 19.46, 19.84, edge);
    for (let j = 0; j < 8; j++) block(a, 12.96, s * (18.51 + j * 0.69), 0.26, 0.34, 18.21, 19.48, pedestal);
    for (const turn of [0.27, 0.69]) {
      const vase = polar(a + turn * s, 21.56);
      roundel(vase, 0.48, 19.8, 20.37, pedestal);
      roundel(vase, 0.7, 20.31, 21.36, zinc, 8, { roof: "pointed", roofHeight: 0.48 });
      roundel(vase, 0.19, 21.25, 21.73, edge);
    }
    for (let i = 1; i <= 3; i++) {
      const t = a + s * i * 0.267;
      opening(t, 21.49, 0, false, i % 2);
      block(t, 21.51, 0, 2.1, 0.23, 15.52, 16.55, pane);
    }
  }
  for (let i = 0; i < 8; i++) block(a, 22, 0, 7.41, 5 - i * 0.44, i * 0.19, (i + 1) * 0.19, pedestal);
  for (let i = -6; i <= 6; i++) block(a + i * 0.14, 21.57, 0, 3.18, 0.61, 19.45, 19.84, edge);
  for (let i = -27; i <= 27; i++) block(a + i * 0.032, 21.57, 0, 0.27, 0.36, 18.47, 19.46, pedestal);
}

// Free-standing portico. Keep the three doors and the stair visible between the shafts.
for (const t of [-8.27, -3.1, 3.1, 8.27]) column(0, 28.78, t, 0.9, 1.52, 14.29);
block(0, 26.69, 0, 19.44, 6.93, 14.26, 17.64, marble);
block(0, 26.67, 0, 19.91, 7.33, 14.27, 14.75, edge);
block(0, 26.75, 0, 20.36, 7.42, 17.31, 17.94, edge);
block(0, 25.71, 0, 20.81, 9.85, 17.93, 22.89, edge, gable(4.79, copper));
block(0, 30.68, 0, 18.64, 0.21, 18.16, 22.29, shadow, gable(4.03, shadow));
block(0, 30.81, 0, 16.66, 0.18, 18.33, 21.92, marble, gable(3.55, edge));
for (let i = -16; i <= 16; i++) block(0, 30.51, i * 0.53, 0.26, 0.31, 17.05, 17.46, pedestal);

// Diagram 211 in Danmarks Kirker, page 706. A–R are zinc figures above the
// balustrade. The 13 bronzes stand on individual plinths at the street fence.
function figure(a, r, x, street, pose) {
  const foot = street ? 0 : 18.35, base = street ? 2.09 : 20.18, patina = street ? bronze : zinc;
  const side = pose % 2 ? 1 : -1;
  block(a, r, x, 1.32, 1.36, foot, base, pedestal);
  block(a, r, x, 1.57, 1.52, base - 0.28, base, edge);
  roundel(polar(a, r, x), 0.62, base, base + 1.04, patina);
  roundel(polar(a, r, x + side * 0.07), 0.5, base + 1, base + 2.19, patina);
  block(a, r, x, 1.15, 0.73, base + 1.84, base + 2.48, patina);
  roundel(polar(a, r + 0.07, x + side * 0.08), 0.33, base + 2.44, base + 3.08, patina, 8, { roof: "dome", roofHeight: 0.24 });
  block(a, r + 0.34, x + side * 0.48, 0.37, 0.53, base + 1.45, base + 2.18, patina);
  block(a, r + 0.47, x - side * 0.48, 0.38, 0.78, base + 1.88, base + (pose % 3 ? 2.32 : 2.61), patina);
}
for (const s of halves) {
  for (const x of [8.14, 12.46]) figure(0, 24.07, x * s, false, round(x) + s);
  for (const x of [2.78, 7.95, 12.46]) figure(PI, 24.07, x * s, false, round(x));
  for (const y of halves) {
    figure(s * PI / 2, 13.16, 17.71 * y, false, s + y);
    figure(s * PI / 2, 21.51, 2.8 * y, false, s + 2 * y);
    figure(s * PI / 2, 25.6, 4 * y, true, s + y);
    figure(s * PI / 2, 25.6, 14.97 * y, true, s);
    figure(s * PI / 2, 15.89, 24.34 * y, true, y);
  }
}
figure(PI, 25.96, -11.05, true, 0);

// Twelve arched recesses, each between two pairs of Corinthian half-columns.
drum(17.54, 18.12, 35, marble);
for (const [low, high, radius, color] of [
  [18.38, 19.27, 18.21, shadow], [19.25, 20.25, 18.04, edge], [20.24, 20.62, 18.26, pedestal],
  [30.59, 31.12, 18.47, edge], [31.11, 32.57, 18.08, pedestal], [32.55, 33.02, 18.56, marble],
  [32.98, 33.34, 18.89, shadow], [33.32, 33.8, 19.11, edge], [33.78, 35.67, 17.99, shadow],
  [35.34, 35.85, 18.78, edge], [35.84, 36.49, 18.2, rib],
]) drum(radius, low, high, color);

for (let i = 0; i < 12; i++) {
  const a = i * step, between = a + step / 2;
  block(a, 17.49, 0, 5.36, 0.39, 20.57, 27.42, shadow);
  head(a, 17.72, 0, 5.76, 27.38, 2.98, edge);
  head(a, 17.86, 0, 5.06, 27.38, 2.51, shadow);
  block(a, 17.72, 0, 3.43, 0.3, 21.39, 27.28, edge);
  block(a, 17.88, 0, 2.76, 0.22, 21.87, 26.84, pane);
  block(a, 18.02, 0, 0.13, 0.21, 21.88, 26.83, dark);
  block(a, 17.88, 0, 4.12, 0.69, 27.14, 27.49, pedestal);
  block(a, 17.93, 0, 1.16, 0.14, 27.71, 28.77, marble);
  for (const s of halves) {
    column(between, 17.73, 1.28 * s, 0.59, 20.55, 30.72);
    const vase = polar(between, 18.22, s * 1.3);
    block(between, 18.23, s * 1.3, 1.12, 1.05, 33.56, 35.96, marble);
    roundel(vase, 0.29, 35.92, 36.45, pedestal);
    roundel(vase, 0.54, 36.33, 37.27, marble, 8, { roof: "pointed", roofHeight: 0.36 });
    roundel(vase, 0.19, 37.12, 37.56, edge);
  }
  for (let j = -5; j <= 5; j++) block(a + j * 0.03, 18.36, 0, 0.22, 0.31, 33.77, 35.4, edge);
}

// Match the renderer's seven arcs so the paired ribs sit on the copper throughout.
// Each slope descends outwards along its radial axis.
const spring = 36.43, radius = 18.13, rise = 17.73;
drum(radius, 36.26, spring + rise, copper, { roof: "dome", roofHeight: rise });
for (let i = 0; i < 12; i++) {
  const a = i * step;
  for (const s of halves) {
    const bearing = a + step / 2 + s * 0.069;
    const slopeToward = (180 - (bearing + angle) * 180 / PI + 360) % 360;
    for (let j = 0; j < 6; j++) {
      const t0 = j * PI / 14, t1 = (j + 1) * PI / 14;
      const r0 = radius * cos(t0), r1 = radius * cos(t1);
      const h0 = spring + rise * sin(t0), h1 = spring + rise * sin(t1);
      block(bearing, (r0 + r1) / 2, 0, j < 4 ? 0.49 : 0.31, r0 - r1, h0 - 0.29, h1 + 0.36, rib,
        { roof: "slope", slopeToward: round(slopeToward), roofHeight: cm(h1 - h0), roofColor: "#a7af86" });
    }
  }
  // Three concentric rows of dormers. The largest sit just above the balustrade.
  block(a, 17.98, 0, 3.29, 1.1, 35.94, 37.39, rib);
  head(a, 18.38, 0, 3.34, 37.31, 1.64, rib, 5);
  block(a, 18.55, 0, 1.8, 0.23, 36.5, 37.98, gold);
  block(a, 18.69, 0, 1.44, 0.17, 36.64, 37.84, dark);
  block(a, 18.17, 0, 0.28, 0.93, 38.41, 39.46, gold);
  block(a, 14.06, 0, 1.92, 2.83, 45.63, 47.86, rib, { ...gable(0.61, gold), ridge: "long" });
  block(a, 15.47, 0, 1.22, 0.21, 45.97, 47.08, dark);
  block(a, 10.1, 0, 1.17, 2.34, 50.46, 51.91, rib, { ...gable(0.55, gold), ridge: "long" });
  block(a, 11.28, 0, 0.63, 0.19, 50.68, 51.35, pane);
}

// Open copper lantern, gilded capitals and a tapering roof above the belfry.
for (const [low, high, r, color] of [
  [52.72, 54.41, 5.83, rib], [54.4, 54.65, 5.92, gold], [54.64, 55.43, 5.25, copper],
  [55.41, 55.73, 4.52, gold], [60.91, 61.31, 4.09, rib], [61.29, 61.52, 4.32, gold],
  [61.51, 61.98, 4.5, rib], [61.96, 62.14, 4.49, gold],
]) roundel([0, 0], r, low, high, color, 24);
for (let i = 0; i < 12; i++) {
  const a = (i + 0.5) * step;
  block(a, 3.54, 0, 0.94, 0.86, 55.69, 60.52, copper);
  block(a, 3.54, 0, 1.23, 1.07, 60.21, 60.61, gold);
  block(a, 3.54, 0, 1.52, 1.17, 60.6, 60.98, rib);
  block(a, 5.08, 0, 0.83, 1.42, 54.32, 55.55, copper);
}
roundel([0, 0], 4.01, 62.1, 65.81, copper, 24, { roof: "dome", roofHeight: 3.65 });
roundel([0, 0], 2.13, 65.27, 65.56, gold, 16);
roundel([0, 0], 1.97, 65.51, 69.85, rib, 16, { roof: "pointed", roofHeight: 4.25 });
roundel([0, 0], 0.58, 69.42, 70.53, gold, 12, { roof: "dome", roofHeight: 0.55 });
roundel([0, 0], 0.16, 70.31, 79, dark);
block(0, 0, 0, 1.58, 0.21, 72.81, 73.06, gold);
block(0, 0, 0, 4.08, 0.19, 76.59, 76.81, dark);
roundel([0, 0], 0.59, 76.12, 77.32, gold, 12, { roof: "dome", roofHeight: 0.55 });

const survey = "https://nmdanmarkskirkerprod.blob.core.windows.net/files/KobenhavnBy5_461-776b.pdf";
const data = {
  id, name: "Marble Church", by: "martincollignon",
  facts: { height: { value: 79, source: survey + "#page=242", checked: "2026-12-26" } },
  shapeSources: [
    "https://www.openstreetmap.org/way/25524833",
    survey + "#page=242", survey + "#page=246",
    "https://commons.wikimedia.org/wiki/File:Marble_church_facade_Copenhagen.jpg",
    "https://commons.wikimedia.org/wiki/File:Marmorkirken_Copenhagen_back.jpg",
    "https://commons.wikimedia.org/wiki/File:Marmorkirken_Copenhagen_side_entrance.jpg",
    "https://commons.wikimedia.org/wiki/File:Marmorkirken_Copenhagen_lantern_close_up.jpg",
  ],
  notes: "The National Museum's Danmarks Kirker, p. 702, puts the tip of the cross about 79 m above the street. OpenStreetMap's dome and lantern stages are retained approximately. The positions of the 18 figures on the balustrade and 13 bronzes around the church follow figure 211 on p. 706. Their forms, rib profiles, dormers, columns and colors are estimated from photographs.",
  sections,
};
writeFileSync("places/dk/copenhagen/buildings/" + id + ".json", JSON.stringify(data, null, 1)
  .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
console.log(id, sections.length, "sections");
