// node site/scripts/art/forest-lake-shopping.mjs [places/au/forest-lake]
// The centre's single storey and clocktower are confirmed by the owner:
// https://www.qic.com/Investment-Capabilities/Real-Estate/Real-Estate-Assets/Forest-Lake-Shopping-Centre
// Proportions, materials and details estimated from Shiftchange's CC0 photograph:
// https://commons.wikimedia.org/wiki/File:Forest_Lake_Shopping_Centre.JPG
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { masonry, sides } from "./masonry.mjs";

const folder = process.argv[2] ?? fileURLToPath(new URL("../../../places/au/forest-lake", import.meta.url));
const read = name => JSON.parse(readFileSync(join(folder, name), "utf8"));
const at = [-27.6251625, 152.968435];
// OSM way 13914944 v10, counterclockwise in metres east and north of at.
// Retain the recesses on the service side and the stepped outlines of the shops.
const outline = [
  [-19.7, 32.6], [-17.6, 33.2], [-17.3, 30.8], [-7.4, 32.5], [-6.7, 29.7], [-12.6, 27.7],
  [-9.5, 13.7], [-38.6, 18.1], [-40.6, 5.1], [-57.4, 7.8], [-67, -43.7], [-39.9, -48.9],
  [-41.5, -58.4], [-62.3, -54.3], [-63.1, -59.4], [-54.1, -61], [-62.2, -111.7], [-60.3, -112.5],
  [-61.2, -121.4], [-61.6, -125.8], [-10.4, -136.3], [-8.4, -136.5], [-4.7, -115.1], [8.1, -112.9],
  [7.9, -110.6], [25.3, -107.1], [27.9, -101.3], [23.3, -72.1], [23.8, -68.8], [28, -46.1],
  [30.2, -33.3], [35.8, 0.8], [31.5, 8.8], [29.8, 8.8], [29.5, 15], [47.1, 18],
  [50.9, 18.6], [53.5, 20.6], [46, 33], [32.4, 31.3], [29.8, 46], [45.1, 56.2],
  [54.4, 42.6], [49.3, 35.9], [59, 24.1], [73.3, 33.7], [74.8, 43.6], [71.9, 47.8],
  [55.6, 71.4], [46.2, 72.3], [22.7, 103.3], [28.8, 112], [27.9, 116.8], [33.6, 117.9],
  [49.8, 102.1], [63.2, 118.4], [40.6, 136.5], [27.1, 134], [26.9, 135.6], [2, 131.6],
  [2.3, 128.8], [-3.4, 127.7], [-10, 126.4], [-53, 119.1], [-48.8, 95.6], [-69.2, 91.7],
  [-65.8, 78.2], [-74.8, 76.1], [-71.4, 58], [-64.1, 59.6], [-56.3, 26.5], [-20, 33.8],
];

const k = masonry(), walls = sides(outline);
const cream = "paint #ddd5c2", trim = "metal #e9e5d9", red = "metal #a03732";
const fascia = "metal #743533", frame = "metal #414748", glass = "glass #526974";
const roof = "metal #babbb4", grille = "metal #737c7a";
const plan = project(read("place.json").center);
const [east, north] = plan.exact({ lat: at[0], lon: at[1] });
const grade = groundFrom(read("scene.json").hills, true);
const datum = grade([east, north]);
const ground = ([x, y]) => grade([east + 2 * x, north + 2 * y]) - datum;
const levels = outline.map(ground);
const bottom = Math.min(...levels) - 1;
// Align the entrance with the paved apron of OSM way 1071649331. The site
// slopes across the long footprint, so let the walls run down into the hill.
const entry = walls[29];
const floor = ground(entry.mid);
const eaves = Math.max(floor + 8.2, Math.max(...levels) + 4.5);

function shopfront(wall) {
  const half = wall.long / 2;
  const high = ground(wall.mid) + 3.5;
  const bays = Math.max(1, Math.round(wall.long / 4.8));
  const width = wall.long / bays;
  for (let i = 0; i < bays; i++) {
    const left = i * width - half, right = left + width;
    k.pane(glass, wall, left + 0.18, right - 0.18, bottom, high - 0.1, 0.06);
    k.row(frame, wall, left, right, 1.55, 0.085, bottom, high - 0.1, 0.06, 0.15);
    k.block(frame, wall, left, right, high - 0.95, high - 0.85, 0, 0.16);
    k.s.bar(trim, wall.at(left + 0.12, bottom, 2), wall.at(left + 0.12, high, 2), 0.16);
  }
  k.mould(red, wall, -half, half, [[0, high], [2.3, high], [2.3, high + 0.16], [0, high + 0.63]]);
  k.block(fascia, wall, -half, half, high - 0.08, high + 0.16, 2.27, 2.35);
}

// The glazed arcades face the car parks and pedestrian courts on the north
// and east. Keep the service walls and loading recesses plain.
const arcades = new Set([26, 28, 30, 34, 44, 47, 49, 54, 55, 58, 60, 61, 62]);
for (const [i, wall] of walls.entries()) {
  const half = wall.long / 2;
  k.pane(cream, wall, -half, half, bottom, eaves, 0);
  k.block(fascia, wall, -half, half, eaves - 0.08, eaves + 0.09, -0.24, 0.08);
  if (arcades.has(i)) shopfront(wall);
}
k.lid(roof, outline, eaves - 0.38);
k.ledge(cream, outline, [[-0.2, eaves], [-0.2, eaves - 0.4]]);

// A raised curve in the parapet above the row of high windows beside the entrance.
const wing = walls[28];
const crest = Array.from({ length: 17 }, (_, i) => {
  const u = (i / 16 - 0.5) * wing.long;
  return [u, eaves + 1.35 * (1 - (2 * u / wing.long) ** 2)];
});
k.slab(cream, wing, crest.reverse(), -0.3, 0.05);
for (let i = 1; i < crest.length; i++) {
  k.s.bar(fascia, wing.at(...crest[i - 1]), wing.at(...crest[i]), 0.32, 0.15);
}
for (let i = -3; i <= 3; i++) {
  const u = i * 3;
  k.block(frame, wing, u - 1, u + 1, eaves - 3.45, eaves - 1.45, 0, 0.09);
  k.pane(glass, wing, u - 0.9, u + 0.9, eaves - 3.35, eaves - 1.55, 0.12);
  k.block(frame, wing, u - 0.05, u + 0.05, eaves - 3.35, eaves - 1.55, 0.12, 0.17);
  k.block(frame, wing, u - 0.9, u + 0.9, eaves - 2.15, eaves - 2.05, 0.12, 0.17);
}

// The louvred gable projects over a shaded glass entry. The red roof runs
// back along the mall, over the low metal roof between the parapets.
const shoulder = eaves + 1.25, ridge = shoulder + 3.4;
k.pane(glass, entry, -5.2, 5.2, bottom, floor + 6.35, 0.09);
k.row(frame, entry, -5.2, 5.2, 1.35, 0.12, bottom, floor + 6.35, 0.1, 0.22);
k.block(frame, entry, -5.2, 5.2, floor + 3.2, floor + 3.4, 0, 0.22);
k.slab(cream, entry, [[-5.45, eaves - 0.4], [5.45, eaves - 0.4], [5.45, shoulder], [0, ridge], [-5.45, shoulder]], -17, 2.05);
k.slab(grille, entry, [[-5, floor + 6.3], [5, floor + 6.3], [5, shoulder], [0, ridge - 0.3], [-5, shoulder]], 0, 2.12);
k.block(trim, entry, -5.45, 5.45, floor + 6.2, floor + 6.38, 0, 2.22);
for (let y = floor + 6.42; y < ridge - 0.42; y += 0.23) {
  const half = 5 * Math.min(1, (ridge - 0.3 - y) / (ridge - 0.3 - shoulder));
  k.block(trim, entry, -half, half, y, y + 0.14, 2.12, 2.22);
}
for (const sign of [-1, 1]) {
  const post = sign * 5.25;
  k.s.bar(cream, entry.at(post, bottom, 1.9), entry.at(post, shoulder, 1.9), 0.44);
  const edge = sign * 5.95;
  const slope = [[0, ridge], [edge, shoulder - 0.32], [edge, shoulder - 0.06], [0, ridge + 0.26]];
  k.slab(red, entry, sign < 0 ? slope.reverse() : slope, -17.45, 2.6);
  k.s.bar(trim, entry.at(0, ridge - 0.1, 2.42), entry.at(edge, shoulder - 0.42, 2.42), 0.2);
}

// Plant visible above the curved parapet, to the left of the tower.
k.block(grille, wing, -1.8, 2.4, eaves - 0.4, eaves + 2.25, -9, -6);
k.pane(grille, wing, 2.4, -1.8, eaves - 0.4, eaves + 2.25, -9);
k.block(roof, wing, -1.86, 2.46, eaves + 2.25, eaves + 2.4, -9.05, -5.95);
for (let row = 0; row < 6; row++) {
  const y = eaves + 1 + row * 0.19;
  k.block(roof, wing, -1.6, 2.2, y, y + 0.1, -6, -5.94);
}

// All four faces use the same dial, with plain baton markers like the photo.
const ticks = Array.from({ length: 12 }, (_, i) =>
  `<path transform="rotate(${i * 30})" d="M0 -119v${i % 3 ? 20 : 31}" stroke-width="${i % 3 ? 6 : 10}"/>`).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
  <rect width="256" height="256" fill="#f1eee2"/>
  <g transform="translate(128 128)" stroke="#202425">${ticks}
    <path d="M0 16V-72M18 0H-104" stroke-width="10"/><circle r="10"/>
  </g></svg>`;
const dial = k.addPicture(await sharp(Buffer.from(svg)).png().toBuffer(), "paint");
const circle = Array.from({ length: 40 }, (_, i) => [1.13 * Math.cos(i * Math.PI / 20), 1.13 * Math.sin(i * Math.PI / 20)]);
const towerRight = -7.8, towerOut = -12;
const [x, , z] = entry.at(towerRight, 0, towerOut);
const turn = Math.atan2(entry.out[1], entry.out[0]) * 180 / Math.PI;
const cap = floor + 20.6;
k.square(cream, x, -z, [[2.05, eaves - 0.42], [2.05, cap - 3.2], [2.16, cap - 3.1], [2.16, cap]], turn);
const shaft = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, d]) => {
  const [e, , south] = entry.at(towerRight + u * 2.05, 0, towerOut + d * 2.05);
  return [e, -south];
});
for (const wall of sides(shaft)) {
  k.hoop(trim, wall, [0, cap - 5.1], [[1.22, 0], [1.22, 0.09], [1.11, 0.09]], 40);
  k.picture(dial, wall, [0, cap - 5.1], 0.07, circle, [2.26, 2.26]);
}
k.square(trim, x, -z, [[2.15, cap - 0.25], [2.48, cap - 0.1], [2.48, cap]], turn);
k.square(red, x, -z, [[2.57, cap], [2.57, cap + 0.14], [0.04, cap + 2.2]], turn);
k.turned(frame, x, -z, [[0.055, cap + 2.1], [0.055, cap + 3.3], [0.13, cap + 3.4], [0, cap + 3.55]], 8);

const temp = mkdtempSync(join(tmpdir(), "forest-lake-shopping-"));
try {
  const file = join(temp, "centre.glb");
  writeFileSync(file, k.save());
  await addLandmark(folder, file, {
    building: "w13914944", name: "Forest Lake Shopping Centre", by: "djhampson", at,
    source: "https://www.openstreetmap.org/way/13914944", license: "ODbL-1.0", credit: "OpenStreetMap contributors",
    terrainFit: true,
    // Stop at the shopfronts, leaving the covered walk and recessed courts open.
    houses: [{ building: "w13914944", outline: outline.map(([x, y]) => {
      const { lat, lon } = plan.from([east + 2 * x, north + 2 * y]);
      return [lat, lon].map(n => Math.round(n * 1e6) / 1e6);
    }) }],
    notes: "Drawn in site/scripts/art/forest-lake-shopping.mjs from the OpenStreetMap footprint and Shiftchange’s CC0 photograph. The entrance placement, clocktower position and height (about 24 m including the finial), roofline, colours and shopfront spacing are estimates. See SOURCES.md.",
  }, console.log);
} finally {
  rmSync(temp, { recursive: true });
}
