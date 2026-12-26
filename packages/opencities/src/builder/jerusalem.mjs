// Jerusalem's trees, from the Survey of Israel's national map of treetops. A model found them in its aerial photos of 2021, inside the built-up land of every city and town.
// The site refuses scripts, so the file is downloaded by hand and read from .cache/, never from the web. See "Heights" and "Ground, photos and trees" in BUILDING.md.
import fs from "node:fs";
import { join } from "node:path";
import { createInflateRaw } from "node:zlib";
import { fromMercator, inside, METERS } from "./geo.mjs";
import { cacheDir } from "./net.mjs";
import { unmapped } from "./rio.mjs";

/** [south, west, north, east], up to where the city's treetops end. */
export const JERUSALEM = [31.68, 35.08, 31.9, 35.32];
export const CANOPY = { name: "Survey of Israel, National Canopy Trees 2021, edited by OpenCities", license: "Open (data.gov.il: \"Other (Open)\")", url: "https://data.gov.il/dataset/nationalcanopytrees", used: "Positions of trees and how wide they are. Their heights are typical, not recorded" };

// The Israeli grid (EPSG:2039), on the same ellipsoid as Europe's grids. Its zero lies this far north of the equator along the middle line.
const MIDDLE = 35.2045169444444, SCALE = 1.0000067, EAST = 219529.584, NORTH = 626907.39, FOOT = 3512400.81;
/** [longitude, latitude] of a spot on the Israeli grid. */
export const fromIsrael = (e, n) => fromMercator(e - EAST, n - NORTH + FOOT * SCALE, MIDDLE, SCALE);

/** Where a file starts inside a .zip, and how it is packed. */
export function entryOf(zip, ends) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("The file of treetops isn't a complete .zip.");
  for (let i = 0, p = zip.readUInt32LE(end + 16); i < zip.readUInt16LE(end + 10); i++) {
    const name = zip.toString("utf8", p + 46, p + 46 + zip.readUInt16LE(p + 28)), at = zip.readUInt32LE(p + 42);
    if (name.endsWith(ends)) { const from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28); return { packed: zip.readUInt16LE(p + 10), bytes: zip.subarray(from, from + zip.readUInt32LE(p + 20)) }; }
    p += 46 + zip.readUInt16LE(p + 28) + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
  }
  throw new Error(`The .zip has no ${ends} in it.`);
}

/** The outlines in a shapefile that touch a box on its own grid, one at a time, so the whole country never has to fit in memory. */
export async function* outlinesIn(chunks, [w, s, e, n]) {
  let held = Buffer.alloc(0), head = true;
  for await (const chunk of chunks) {
    held = held.length ? Buffer.concat([held, chunk]) : chunk;
    let p = 0;
    if (head) { if (held.length < 100) continue; p = 100; head = false; }
    for (; p + 8 <= held.length; ) {
      const long = held.readUInt32BE(p + 4) * 2, at = p + 8;
      if (at + long > held.length) break;
      p = at + long;
      if (long < 44 || held.readInt32LE(at) !== 5) continue;
      const [x0, y0, x1, y1] = [4, 12, 20, 28].map((o) => held.readDoubleLE(at + o));
      if (x1 < w || x0 > e || y1 < s || y0 > n) continue;
      const parts = held.readInt32LE(at + 36), points = held.readInt32LE(at + 40), first = at + 44 + parts * 4, start = Array.from({ length: parts }, (_, i) => held.readInt32LE(at + 44 + i * 4)).concat(points);
      yield start.slice(0, -1).map((a, i) => Array.from({ length: start[i + 1] - a }, (_, k) => [held.readDoubleLE(first + (a + k) * 16), held.readDoubleLE(first + (a + k) * 16 + 8)]));
    }
    held = Buffer.from(held.subarray(p));
  }
}

const turned = (r) => r.reduce((t, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return t + (x - r[0][0]) * (b - r[0][1]) - (a - r[0][0]) * (y - r[0][1]); }, 0) / 2;
const within = ([x, y], rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; } return c; };
const roll = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Trees under one patch of treetops, as [x, y, crown in meters across]. A small patch is one tree. In a larger one, whose trees can't be told apart, they stand about 7 m from each other. */
export function treesUnder(rings, n = 0) {
  const size = Math.abs(rings.reduce((t, r) => t + turned(r), 0)), [r] = rings, APART = 7;
  if (size < 6) return [];
  if (size < 90) { const c = [0, 1].map((k) => r.reduce((t, q) => t + q[k], 0) / r.length); return [[...c, 2 * Math.sqrt(size / Math.PI)]]; }
  const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]), out = [];
  for (let x = Math.min(...xs), i = 0; x < Math.max(...xs); x += APART, i++) for (let y = Math.min(...ys), j = 0; y < Math.max(...ys); y += APART, j++) {
    const k = n + i * 97 + j, q = [x + (0.2 + 0.6 * roll(k, 1)) * APART, y + (0.2 + 0.6 * roll(k, 2)) * APART];
    if (within(q, rings)) out.push([...q, 6 + 3 * roll(k, 3)]);
  }
  return out;
}

/** How many trees to keep, before those over a roof are left out. */
const MOST = 90_000;
/** The city's trees inside a box of [south, west, north, east], thinned out little by little away from the middle. */
export async function jerusalemTrees([s, w, n, e]) {
  const file = fs.existsSync(cacheDir) && fs.readdirSync(cacheDir, { recursive: true }).map(String).find((f) => /nationalcanopytreesv2\.zip$/i.test(f));
  if (!file) throw new Error(`its file isn't in .cache/. Download it in a browser: ${CANOPY.url}`);
  const { packed, bytes } = entryOf(fs.readFileSync(join(cacheDir, file)), ".shp"), lat0 = (s + n) / 2, lon0 = (w + e) / 2, kx = METERS * Math.cos((lat0 * Math.PI) / 180);
  const x0 = EAST + (lon0 - MIDDLE) * kx, y0 = NORTH + (lat0 - 31.7343936111111) * 110_870, half = ((n - s) * METERS) / 2 + 60, stream = packed === 8 ? createInflateRaw() : null, all = [];
  stream?.end(bytes);
  let seen = 0;
  for await (const rings of outlinesIn(stream ?? [bytes], [x0 - half, y0 - half, x0 + half, y0 + half])) for (const t of treesUnder(rings, seen++ * 131)) all.push([-Math.log(1 - roll(all.length, 7)) * (1 + (Math.hypot(t[0] - x0, t[1] - y0) / 2600) ** 2) / Math.min(1.5, t[2] / 5), t]);
  // The survey took awnings on the paved plaza for treetops.
  return all.sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, [x, y, wide]]) => { const [lon, lat] = fromIsrael(x, y); return { lon, lat, tall: Math.min(15, Math.max(3, 2 + wide * 1.05)) }; }).filter((t) => !inside(near(t), PAVED));
}

/** The coarse heights of the world blur the Haram's walls into a slope. The Ordnance Survey of Jerusalem of 1864 and 1865 measured the court, its platform and the streets around it in feet, so those are used there. */
export const LEVELS = { name: "Ordnance Survey of Jerusalem, 1865 (Charles Wilson)", license: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Charles_William_Wilson._Ordnance_Survey_of_Jerusalem._1865._II.jpg", used: "Ground levels of the Haram, the Western Wall and the streets around them" };
// Its sheet lies turned by 8.46 degrees. Everything here is [east, north] in meters from this spot, by the Haram's outline on OpenStreetMap.
const FEET = 0.3048, SPOT = [31.777, 35.2345], sheet = ([x, y, feet]) => { const e = (x - 635) * 0.3115, n = (773 - y) * 0.3115, a = (8.46 * Math.PI) / 180; return [11.9 + e * Math.cos(a) - n * Math.sin(a), -149.8 + e * Math.sin(a) + n * Math.cos(a), feet * FEET]; };
const SPOTS = [[472.6, 545.7, 2396.2], [476, 582.5, 2401.1], [456.7, 589.7, 2402], [444.2, 1043.8, 2383.2], [584, 1047.4, 2376.9], [473, 1056.4, 2373.2], [507, 1056, 2364.1], [577.6, 1056, 2346.4], [167, 258, 2433.9], [221.4, 258.3, 2429.9], [287, 254.5, 2423.6], [357, 244, 2422.9], [215, 292.4, 2431.7], [240.6, 329.4, 2422], [242.3, 343.8, 2419.7], [287, 341, 2410.3], [321.5, 337, 2403.8], [341, 402, 2399.1], [386, 399, 2394.4], [415, 382, 2390], [424.5, 396, 2393.3], [481.8, 396.3, 2392], [418, 311, 2396.6], [383, 355, 2396.6],
  [750, 772, 2374], [1188, 765, 2378.8], [1447.5, 761, 2371.2], [1515, 760, 2361.9], [1537.7, 759.5, 2356.3], [1542.7, 674.4, 2364.9], [1565, 260, 2386.6], [940, 861, 2371.2], [938.8, 916.6, 2361.8], [938.2, 967, 2343.8], [938, 993, 2334.7], [937, 1013, 2325.7]].map(sheet);
/** The plaza was dug about 2 m lower than the pavement of 1865 (2394 feet), so the wall now shows two more rows of stones. */
export const PLAZA = 727.5;
const FLOORS = [
  { up: PLAZA, ring: [[-95, -31], [-60, -22], [-35, -17], [-15, -7], [-7, -43], [-3, -64], [-31, -61], [-51, -76], [-52, -100], [-86, -98]] },
  // The court. Beside the plaza it reaches 17 m past the wall, where a cut in place.json hides the slope down.
  { up: 2418 * FEET, ring: [[238.3, 361.5], [-73.3, 328.2], [-70.1, 309.9], [-43.1, 158.6], [-19, 26], [-35, 22], [-24, -45], [-20, -64], [-2.7, -64.5], [11.9, -149.7], [289.2, -102.2]] },
  // The platform reaches one step of the grid past its edge. Cuts in place.json give it its real walls and stairs.
  { up: 2434 * FEET, ring: [[176, 26], [14, 26], [4, 71], [-16, 166], [-16, 206], [-1, 226], [176, 242]] },
];
/** Puts the surveyed levels into a square grid of heights, from its north-west corner. */
export function surveyedLevels(up, across, half, [lat0, lon0]) {
  const cell = (2 * half) / (across - 1), kx = METERS * Math.cos((lat0 * Math.PI) / 180), dx = (lon0 - SPOT[1]) * kx, dy = (lat0 - SPOT[0]) * METERS, out = Array.from(up);
  const spots = SPOTS.map(([x, y, z]) => { const c = (x - dx + half) / cell, r = (half - y + dy) / cell, i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = j * across + i; return [x, y, z - ((up[k] * (1 - u) + up[k + 1] * u) * (1 - v) + (up[k + across] * (1 - u) + up[k + across + 1] * u) * v)]; });
  if (spots.some((s) => !Number.isFinite(s[2]))) return out;
  for (let k = 0; k < out.length; k++) {
    const x = (k % across) * cell - half + dx, y = half - Math.floor(k / across) * cell + dy;
    if (x < -350 || x > 480 || y < -420 || y > 460) continue;
    let sum = 0, all = 0.15;
    for (const [a, b, d] of spots) { const w = Math.exp(-(((x - a) ** 2 + (y - b) ** 2) / 2025)); sum += w * d; all += w; }
    out[k] += sum / all;
    for (const f of FLOORS) if (inside([x, y], f.ring)) out[k] = f.up;
  }
  return out;
}

/** Meters east and north of the spot above. */
const near = ({ lon, lat }) => [(lon - SPOT[1]) * METERS * Math.cos((SPOT[0] * Math.PI) / 180), (lat - SPOT[0]) * METERS];
const PAVED = [[-8, -2], [-2, -48], [-34, -50], [-62, -62], [-64, -14], [-34, 0]];
/** The Haram and the Western Wall Plaza, which the map knows in full. Overture has awnings and shadows there as houses. */
const KNOWN = [[260, 366], [-78, 330], [-48, 158], [-22, 24], [-66, -6], [-70, -90], [5, -100], [12, -152], [300, -104]];
/** [longitude, latitude] around the Shrine of the Book, where Overture has a house that isn't on OpenStreetMap. */
const SHRINE = [[35.2024, 31.7732], [35.2033, 31.7732], [35.2033, 31.7739], [35.2024, 31.7739]];
export const newHouses = (pieces, taken) => unmapped(pieces, taken).filter(({ ring }) => { const n = ring.length, [lon, lat] = ring.reduce(([a, b], [x, y]) => [a + x / n, b + y / n], [0, 0]); return !inside(near({ lon, lat }), KNOWN) && !inside([lon, lat], SHRINE); });
