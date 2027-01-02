import { readFileSync } from "node:fs";
import { crownsIn, SAO_PAULO_CROWNS } from "../crowns.mjs";
import { METERS } from "../geo.mjs";
import { TAIWAN_GROUND, taiwanGround } from "../taiwan.mjs";
import { FLOOR } from "../taichung.mjs";

/** The edges of the naval base on OpenStreetMap, as [latitude, longitude]. No trees are added there. */
const BASE = JSON.parse(readFileSync(new URL("./data/tw-kaohsiung.json", import.meta.url), "utf8")).base;
const within = (lat, lon, ring) => {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][0] > lat !== ring[j][0] > lat && lon < ((ring[j][1] - ring[i][1]) * (lat - ring[i][0])) / (ring[j][0] - ring[i][0]) + ring[i][1]) on = !on;
  return on;
};

/** Where people look from: Lotus Pond, Cijin's lighthouse, the former consulate, Pier-2, the 85 Sky Tower, the Museum of History, the old station and the middle of the map. Trees thin out from there. */
const EYES = [[22.6812, 120.2925], [22.6153, 120.2648], [22.6189, 120.2669], [22.6206, 120.2805], [22.6117, 120.3001], [22.6268, 120.2869], [22.6382, 120.3025], [22.6465, 120.287]];
const MOST = 70000;

/** The slopes of the hill under Cijin's lighthouse. Photos show them covered in low woods, which the survey mostly misses. Low trees stand there where it has none, but not on the open top between the houses: south, west, north, east. */
const SLOPES = [[22.6158, 120.2649], [22.6158, 120.2655], [22.6154, 120.26575], [22.615, 120.26575], [22.6144, 120.2655], [22.6139, 120.2652], [22.6132, 120.2649], [22.6124, 120.2645], [22.6124, 120.2636], [22.6133, 120.2639], [22.6142, 120.2641], [22.6151, 120.2643], [22.6154, 120.2645]];
const TOP = [22.6149, 120.26452, 22.6157, 120.26522];

/** Treetops from the open canopy height map. `scanned` keeps them off roofs, landmarks and water, and `curb` off the streets, because crowns there hang over from beside. The naval base gets none. Photos show the hills covered in woods, so the points inside unbroken canopy count too. Each square of 9 m keeps its tallest one, and squares far from where people look are left out by chance. */
async function trees([south, west, north, east]) {
  const kx = METERS * Math.cos((((south + north) / 2) * Math.PI) / 180), APART = 9, across = Math.ceil(((east - west) * kx) / APART), tallest = new Map();
  for (const { lat, lon, tall } of await crownsIn([south, west, north, east], ["1321232312"])) {
    const k = Math.floor(((lat - south) * METERS) / APART) * across + Math.floor(((lon - west) * kx) / APART);
    if (tall > (tallest.get(k)?.tall ?? 0) && !within(lat, lon, BASE)) tallest.set(k, { lat, lon, tall, scanned: true });
  }
  const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  for (let j = Math.floor(((22.6124 - south) * METERS) / APART); j < ((22.6158 - south) * METERS) / APART; j++) for (let i = Math.floor(((120.2636 - west) * kx) / APART); i < ((120.2658 - west) * kx) / APART; i++) {
    const k = j * across + i, lat = south + ((j + 0.15 + 0.7 * roll(k + 0.11)) * APART) / METERS, lon = west + ((i + 0.15 + 0.7 * roll(k + 0.37)) * APART) / kx;
    if (!tallest.has(k) && within(lat, lon, SLOPES) && !(lat > TOP[0] && lon > TOP[1] && lat < TOP[2] && lon < TOP[3])) tallest.set(k, { lat, lon, tall: 4 + Math.round(30 * roll(k + 0.71)) / 10, scanned: true });
  }
  return [...tallest].map(([k, t]) => {
    const far = Math.min(...EYES.map(([a, b]) => Math.hypot((t.lat - a) * METERS, (t.lon - b) * kx)));
    return [-Math.log(1 - roll(k + 0.53)) * (1 + (far / 1200) ** 2), t];
  }).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, t]) => t);
}

// Kaohsiung, from its harbor and Cijin island up to Lotus Pond. The ground is low between steep hills of coral limestone, and at sea it is 0. The houses are OpenStreetMap's alone. It has most big buildings, but not most small houses. Don't add the East Asian buildings dataset (Shi et al.) that Overture carries: its authors found the houses in Google Earth pictures.
export default {
  box: [22.55, 120.2, 22.74, 120.4],
  floors: FLOOR,
  mountains: true, fromSea: true, step: 10,
  ground: (box, say) => taiwanGround(box, say), groundSource: TAIWAN_GROUND,
  settle: (up) => up.map((v) => Math.max(v, 0)),
  mostTrees: MOST,
  trees: {
    read: trees, every: true, measured: true, neat: true, curb: true,
    source: { ...SAO_PAULO_CROWNS.source, used: "Where trees stand and how tall they are, estimated from canopy peaks" },
  },
  // December 30, 2025, had almost no clouds.
  greenery: {
    day: "S2C_MSIL2A_20251230T023121_R046_T51QTF_20251230T054509",
    cover: "ESA_WorldCover_10m_2021_v200_N21E120",
    source: {
      name: "Contains modified Copernicus Sentinel data 2025; ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium",
      license: "CC BY 4.0",
      url: "https://esa-worldcover.org/en/data-access",
      used: "Where the ground is green and trees stand, and where there is farmland",
    },
  },
};
