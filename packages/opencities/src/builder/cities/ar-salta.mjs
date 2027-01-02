import { insideOf } from "../geo.mjs";
import { GEDTM, townGround } from "../gedtm.mjs";
import { addTops, openTops, withTops } from "../openbuildings.mjs";
import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

const lineOf = (b) => (b.geometry ?? b.members?.filter((m) => m.role === "outer").flatMap((m) => m.geometry ?? []) ?? []).filter(Boolean).map((q) => [q.lon, q.lat]);

const K = 111320;

/** Shapes that a satellite saw in water, where the map has no building: all in the long basin of a water treatment plant, 830326144, by its corners, and two more by one corner of each, in a round basin and in a pond. */
const inBasin = insideOf([[-24.84658, -65.37758], [-24.84626, -65.3804], [-24.846838, -65.380479], [-24.847145, -65.377659]].map(([lat, lon]) => [lon, lat])), IN_WATER = [[-24.847004, -65.377275], [-24.713529, -65.34882]];
export const afloat = (p) => Boolean(p.ring?.every((q) => inBasin(q)) || p.ring?.some(([lon, lat]) => IN_WATER.some(([a, b]) => Math.hypot((lat - a) * K, (lon - b) * K * Math.cos((a * Math.PI) / 180)) < 8)));

/** Houses that the map lacks, and Google's satellite heights of 2023 for every building without a height or floors on the map. */
async function roofs(buildings, box, { say }) {
  const pieces = unmapped(await overturePieces(box, say), buildings.map(lineOf).filter((l) => l.length > 3));
  say("Reading building heights from Google's Open Buildings 2.5D Temporal...");
  const at = await openTops({ manifest: "95_EPSG_32720_2023_06_30.json", zone: 20, south: true }, box);
  return { added: addTops(buildings, at), houses: withTops(pieces.filter((p) => !afloat(p)), at) };
}

/** Wide roofs that the world's heights took for ground, which put false hills under them, by their way on OpenStreetMap. Each is a box: its middle, the angle of its long side in degrees from the east, and its length and width in meters. */
const WIDE_ROOFS = [
  [-24.824537, -65.425967, 84, 94, 198], // 196556994, a shop
  [-24.828963, -65.434534, 14, 124, 115], // 198245871, the convention center
];
/** How far around a roof its hill is taken off whole, and where the land's own height begins again, in meters. */
const FLAT = 25, EDGE = 90;
/** A row of houses on a steep hillside that only the satellite outlines have, as the same kind of box. Its higher side came through their roofs, so it is cut down to the middle height of the box's own edge, and the hillside begins again within 50 m. */
const ROW = [-24.798789, -65.392614, 153, 105, 36];
/** Two places on a slope that stand on one level platform, cut into the higher side and filled on the lower one. The platform ends 15 m outside them: a wider one buried the neighbor to the west of the club. */
const PLATFORMS = [
  [-24.765426, -65.389224, 0, 86, 42], // 720026291, a sports club, much wider than it is tall
  [-24.791428, -65.454664, 90, 113, 94], // 1021529923, a sports ground, whose pitch rose 5 m from one side to the other
];

/** Lays the ground under those roofs on the slope of the land around them, and the row and the two places on a slope level. */
export const leveled = (ground) => {
  const wide = WIDE_ROOFS.reduce((under, box) => lowered(under, box, { flat: FLAT, edge: EDGE, past: EDGE }), ground);
  return PLATFORMS.reduce((under, box) => lowered(under, box, { flat: 15, edge: 55, past: 0, level: true, fill: true }), lowered(wide, ROW, { flat: 0, edge: 50, past: 0, level: true }));
};

/** Lowers the ground in one box to the plane closest to 32 spots `past` meters outside it, or to their middle height if it should be `level`. With `fill`, lower ground also comes up to it. It moves whole up to `flat` meters around the box, and not at all from `edge`. */
function lowered(under, [lat0, lon0, angle, long, wide], { flat, edge, past, level: even, fill }) {
  const kx = K * Math.cos((lat0 * Math.PI) / 180), c = Math.cos((angle * Math.PI) / 180), s = Math.sin((angle * Math.PI) / 180);
  const around = Array.from({ length: 32 }, (_, i) => (i * Math.PI) / 16 + 0.05).map((a) => {
    const u = Math.sign(Math.cos(a)) * (long / 2) + past * Math.cos(a), v = Math.sign(Math.sin(a)) * (wide / 2) + past * Math.sin(a);
    return [u, v, under(lat0 + (u * s + v * c) / K, lon0 + (u * c - v * s) / kx)];
  }).filter(([, , z]) => z !== null);
  if (around.length < 32) return under;
  // The spots lie evenly on both sides, so each slope can be found alone.
  const sum = (f) => around.reduce((n, q) => n + f(q), 0), level = sum(([, , z]) => z) / 32, along = even ? 0 : sum(([u, , z]) => u * z) / sum(([u]) => u * u), aside = even ? 0 : sum(([, v, z]) => v * z) / sum(([, v]) => v * v);
  return (lat, lon) => {
    const z = under(lat, lon), x = (lon - lon0) * kx, y = (lat - lat0) * K, u = x * c + y * s, v = y * c - x * s;
    const far = Math.hypot(Math.max(0, Math.abs(u) - long / 2), Math.max(0, Math.abs(v) - wide / 2));
    if (z === null || far >= edge) return z;
    const t = Math.min(1, (edge - far) / (edge - flat));
    return z + Math.min(fill ? Infinity : 0, level + along * u + aside * v - z) * t * t * (3 - 2 * t);
  };
}

// Salta lies in the Lerma Valley at about 1,200 m, with San Bernardo Hill inside the map and the first range of the Andes to the west. No open laser scan covers it.
export default {
  box: [-24.915, -65.545, -24.685, -65.295], roofs, lighter: { stray: 6, least: 40 }, step: 50, mountains: true,
  ground: async (box, say, ways, options) => leveled(await townGround(box, say, ways, options)), groundSource: { ...GEDTM, used: "Ground heights, with the land under two wide roofs laid on the slope around them, and under a row of houses, a sports club and a sports ground on slopes made level" },
  // Street trees, gardens and groves that nobody has mapped. December 25, 2026 had almost no clouds, early in a green summer.
  // The size of the plots is typical, not measured.
  greenery: { plot: [150, 90], tile: 15, day: "S2C_MSIL2A_20261225T142751_R053_T20JKT_20261225T174958", cover: "ESA_WorldCover_10m_2021_v200_S27W066",
    source: { name: "Contains modified Copernicus Sentinel data 2026; ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium", license: "CC BY 4.0", url: "https://esa-worldcover.org/en/data-access", used: "Where the ground is green, how close trees stand, and where there is farmland" } },
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings, with heights from Google Open Buildings 2.5D Temporal (2023)", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have, and heights that nobody recorded" },
};
