// Warkworth, in the north of the Auckland region, from Auckland's open surveys of 2024, which Land Information New Zealand keeps as public files (CC BY 4.0): bare ground, roofs and treetops from the part 2 laser scan, and the region's aerial photos.
import sharp from "sharp";
import { topsOf } from "./bavaria.mjs";
import { METERS } from "./geo.mjs";
import { nztm, openSurvey } from "./newzealand.mjs";
import { EMPTY, fitRoofs } from "./prague.mjs";
import { solemn } from "./sections.mjs";

const HEIGHTS = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/auckland/auckland-part-2_2024";
const IMAGES = "https://nz-imagery.s3-ap-southeast-2.amazonaws.com/auckland/auckland_2024_0.075m/rgb/2193";
/** The surveys themselves. `openSurvey` takes one of these in place of a name. */
const SURVEY = {
  ground: { from: `${HEIGHTS}/dem_1m/2193`, scale: 10000, cell: 1, whole: true },
  surface: { from: `${HEIGHTS}/dsm_1m/2193`, scale: 10000, cell: 1, whole: true },
  photo: { from: IMAGES, scale: 1000, cell: 0.075, photo: true, whole: true },
};

/** The part around Warkworth that these surveys were checked for, [south, west, north, east]. It stays north of Auckland's own map. */
export const WARKWORTH = [-36.45, 174.6, -36.35, 174.74];
/** Where every tree is kept, as [lat, lon, meters around it]: the town by the river, and Parry Kauri Park. */
const SIGHTS = [[-36.398, 174.663, 700], [-36.4055, 174.655, 280]];
/** Whom to credit. Each survey has its own page, because `npm run tree-shapes` finds a credit by its address. */
const credit = (name, page) => ({ license: "CC BY 4.0", url: `https://github.com/linz/${page}`, name: `${name}, edited by OpenCities` });
export const SURFACE = credit("Woolpert, Auckland Council and Toitū Te Whenua LINZ, Auckland Part 2 LiDAR 1m DSM (2024)", "elevation/blob/master/stac/auckland/auckland-part-2_2024/dsm_1m/2193/collection.json");
export const GROUND = credit("Woolpert, Regional Software Holdings Limited and Toitū Te Whenua LINZ, Auckland Part 2 LiDAR 1m DEM (2024)", "elevation/blob/master/stac/auckland/auckland-part-2_2024/dem_1m/2193/collection.json");

const around = ([s, w, n, e]) => ({ center: [(s + n) / 2, (w + e) / 2], half: Math.ceil(((n - s) * METERS) / 2) });

/** Calls `on(column, row, east, north)` for each cell of a square grid, row by row from the northwest. Between spots 40 cells apart, a straight line onto the national grid is off by less than a millimeter. */
function across([w, s, e, n], size, on) {
  const STEP = 40, wide = Math.ceil(size / STEP) + 1, net = Array.from({ length: wide * wide }, (_, k) => nztm(n - ((Math.floor(k / wide) * STEP) / size) * (n - s), w + (((k % wide) * STEP) / size) * (e - w)));
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    const x = (c + 0.5) / STEP, y = (r + 0.5) / STEP, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * wide + i;
    const at = (q) => (net[k][q] * (1 - a) + net[k + 1][q] * a) * (1 - b) + (net[k + wide][q] * (1 - a) + net[k + wide + 1][q] * a) * b;
    on(c, r, at(0), at(1));
  }
}
const cornersOf = ([lat0, lon0], half) => { const y = half / METERS, x = y / Math.cos((lat0 * Math.PI) / 180); return [lon0 - x, lat0 - y, lon0 + x, lat0 + y]; };

const kept = new Map(), spotOf = (center, half) => `${center.map((v) => v.toFixed(6))} ${half}`;
/** Heights above the sea on a square grid of 1 m around the center, in decimeters, row by row from the northwest. */
export function heights(kind, center, half) {
  const key = `${kind} ${spotOf(center, half)}`;
  if (!kept.has(key)) kept.set(key, (async () => {
    const [w, s, e, n] = cornersOf(center, half), size = half * 2, out = new Int16Array(size * size).fill(EMPTY), at = await openSurvey(SURVEY[kind], [s, w, n, e], 1);
    across([w, s, e, n], size, (c, r, x, y) => { const v = at(x, y); if (v) out[r * size + c] = Math.round(v[0] * 10); });
    return out;
  })());
  return kept.get(key);
}

/** The bare ground, as the middle of nearby spots. The scan leaves the sea empty, so a missing height is the water. */
export async function warkworthGround(box, say = () => {}) {
  say("Reading bare ground from Auckland's laser scan of 2024...");
  const { center, half } = around(box), n = half * 2, up = await heights("ground", center, half), kx = METERS * Math.cos((center[0] * Math.PI) / 180);
  return (lat, lon) => {
    const at = (v) => (v > -30 && v < n + 30 ? Math.min(n - 1, Math.max(0, Math.floor(v))) : NaN), c = at((lon - center[1]) * kx + half), r = at(half - (lat - center[0]) * METERS), seen = [];
    for (let j = Math.max(0, r - 2); j <= Math.min(n - 1, r + 2); j += 2) for (let i = Math.max(0, c - 2); i <= Math.min(n - 1, c + 2); i += 2) if (up[j * n + i] !== EMPTY) seen.push(up[j * n + i]);
    return seen.length ? seen.sort((a, b) => a - b)[seen.length >> 1] / 10 : undefined;
  };
}

/** How far roofs and treetops stand above the ground, on a grid of 1 m in decimeters. */
async function standing(center, half) {
  const [top, floor] = await Promise.all(["surface", "ground"].map((k) => heights(k, center, half)));
  return top.map((v, k) => (v === EMPTY || floor[k] === EMPTY ? EMPTY : v - floor[k]));
}

/** How high the roads on bridges are, from the surface model. Uneven spots, such as treetops, give null. */
export async function warkworthBridges(box, say = () => {}) {
  say("Reading the heights of bridges from Auckland's laser scan of 2024...");
  const { center, half } = around(box), n = half * 2, up = await heights("surface", center, half), kx = METERS * Math.cos((center[0] * Math.PI) / 180);
  return (lat, lon) => {
    const c = Math.floor((lon - center[1]) * kx + half), r = Math.floor(half - (lat - center[0]) * METERS), all = [-2, 0, 2].flatMap((j) => [-2, 0, 2].map((i) => (c + i >= 0 && c + i < n ? up[(r + j) * n + c + i] : undefined))).filter((v) => v !== undefined && v !== EMPTY).sort((a, b) => a - b);
    return all.length < 9 || all[6] - all[2] > 5 ? null : all[4] / 10;
  };
}

/** One square photo between two corners, [west, south, east, north]. Where the photo has a gap it is the green of a paddock. */
export async function warkworthPhoto([w, s, e, n], size) {
  const out = Buffer.alloc(size * size * 3), at = await openSurvey(SURVEY.photo, [s, w, n, e], Math.max(0.075, ((n - s) * METERS) / size));
  across([w, s, e, n], size, (c, r, x, y) => { out.set((at(x, y) ?? [104, 112, 78]).map((v) => Math.round(v)), (r * size + c) * 3); });
  return sharp(out, { raw: { width: size, height: size, channels: 3 } }).png({ compressionLevel: 1 }).toBuffer();
}
/** Roads are painted in, because trees and a coarse pixel hide them in the wider photos. */
export const WARKWORTH_PHOTO = { country: "nz", area: WARKWORTH, fine: true, read: warkworthPhoto, roads: { color: "#626568", strength: 0.8 }, source: credit("Auckland Council, Aerial Surveys and Toitū Te Whenua LINZ, Auckland 0.075m Urban Aerial Photos (2024-2025)", "imagery/blob/master/stac/auckland/auckland_2024_0.075m/rgb/2193/collection.json") };

/** The photo on the same grid of 1 m. */
async function photoOver(center, half) {
  const n = half * 2, out = new Uint8Array(n * n * 3), [w, s, e, north] = cornersOf(center, half), at = await openSurvey(SURVEY.photo, [s, w, north, e], 1);
  across([w, s, e, north], n, (c, r, x, y) => { const v = at(x, y); if (v) out.set(v, (r * n + c) * 3); });
  return out;
}
/** The same, read once. */
const photoOnce = (center, half) => { const key = `photo ${spotOf(center, half)}`; if (!kept.has(key)) kept.set(key, photoOver(center, half)); return kept.get(key); };

/** The paint of a roof, from its color in the photo. Most roofs here are painted steel, in grays, dull reds and greens. */
export function paintOf([r, g, b]) {
  const light = (r + g + b) / 3, step = (list, low, high) => list[Math.min(list.length - 1, Math.max(0, Math.floor(((light - low) / (high - low)) * list.length)))];
  if (g > r * 1.06 && g > b * 1.02) return step(["#4f5f54", "#66786a", "#84968a"], 60, 170);
  if (r > g * 1.22 && r > b * 1.3) return step(["#6b3f34", "#84503f", "#9c6450"], 70, 160);
  if (r > g * 1.07 && r > b * 1.12) return step(["#51453e", "#6d5e54", "#8a786b", "#a3917f"], 60, 170);
  if (b > r * 1.12) return step(["#434d58", "#5d6a76", "#8091a0"], 60, 170);
  return step(["#46494c", "#5d6063", "#7b7d7e", "#9c9d9b", "#bdbdb8", "#d6d6d1"], 55, 215);
}

/** Gives every building the roof that the scan measured, in the color of the photo. */
export async function warkworthRoofs(buildings, box, { center, drawn = [], say = () => {} } = {}) {
  say("Reading roofs from Auckland's laser scan of 2024 and its photo. The first time takes a few minutes...");
  const { half } = around(box), n = half * 2, [up, photo] = await Promise.all([standing(center, half), photoOnce(center, half)]);
  // The sunny half of a roof has its real color.
  const paint = (spots) => { const seen = spots.map(([c, r]) => { const k = (r * n + c) * 3; return [photo[k], photo[k + 1], photo[k + 2]]; }).sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]), sunny = seen.slice(seen.length >> 1); return paintOf([0, 1, 2].map((k) => sunny.reduce((t, q) => t + q[k], 0) / sunny.length)); };
  const got = fitRoofs(buildings, { up, n, half, center, drawn, say, paint, whose: "scan", newer: true }), churches = new Set(buildings.filter((b) => solemn(b.tags)).map((b) => b.id));
  // Only a church has a spire. Anything else that thin and tall is a mast.
  got.sections = got.sections.filter(({ id, tags }) => churches.has(Math.floor(id / 100)) || !(Number(tags.height) - Number(tags.min_height) > 14));
  return got;
}

/** Every treetop that the scan saw and the photo shows green, with its real height. The builder leaves out any on a roof or in the water. Kauri in the park can stand taller than 45 m, so the cut is 60 m. */
export const warkworthTrees = (most) => async (box, say = () => {}) => {
  const { center: [lat0, lon0], half } = around(box), n = half * 2, center = [lat0, lon0], [up, photo] = await Promise.all([standing(center, half), photoOnce(center, half)]), kx = METERS * Math.cos((lat0 * Math.PI) / 180);
  const high = new Float32Array(up.length);
  up.forEach((v, k) => { if (v > 0) high[k] = v / 10; });
  // The color of nine spots together, because a gray roof has single green ones.
  const green = (x, y) => { const c = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (let q = 0; q < 3; q++) c[q] += photo[((y + j) * n + x + i) * 3 + q]; return c[1] > c[0] * 1.01 && c[1] > c[2] * 1.05; };
  const all = topsOf(high, n, n, green).filter((t) => t[2] <= 60), eyes = SIGHTS.map(([lat, lon, r]) => [(lon - lon0) * kx + half, half - (lat - lat0) * METERS, r]), near = all.filter(([x, y]) => eyes.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)), close = new Set(near);
  // Every tree near what people come to see. Elsewhere the tallest in each square stay, and the squares grow until the trees fit.
  let rest = all.filter((t) => !close.has(t));
  for (let side = 5; near.length + rest.length > most && side < 40; side++) { const best = new Map(); for (const t of rest) { const k = Math.floor(t[1] / side) * 1e5 + Math.floor(t[0] / side); if (!(best.get(k)?.[2] >= t[2])) best.set(k, t); } rest = [...best.values()]; }
  const tops = [...near, ...rest];
  say(`The scan shows ${all.length} treetops, and ${tops.length} are kept.`);
  return tops.map(([x, y, m]) => ({ lat: lat0 + (half - y - 0.5) / METERS, lon: lon0 + (x + 0.5 - half) / kx, tall: Math.round(m * 10) / 10, scanned: true }));
};
