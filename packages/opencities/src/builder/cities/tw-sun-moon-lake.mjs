import { ROUND } from "../../engine/tree-shapes.mjs";
import { crownsIn, SAO_PAULO_CROWNS } from "../crowns.mjs";
import { METERS } from "../geo.mjs";
import { TAIWAN_GROUND, taiwanGround } from "../taiwan.mjs";

/** Where people look from: Wenwu Temple, Ci'en Pagoda, Xuanzang Temple and Xuanguang Temple below it, Shuishe and its pier, Ita Thao, the ropeway's station, Xiangshan and Yuchi. Woods are full there and thin out from there. */
const EYES = [[23.8699, 120.9277], [23.842, 120.9208], [23.8473, 120.9171], [23.852, 120.9136], [23.865, 120.912], [23.8485, 120.9315], [23.8517, 120.9345], [23.852, 120.902], [23.896, 120.936]];
const MOST = 110000;

/** Treetops from the open canopy height map. The whole map has millions, so each square of 11 m keeps its tallest one, and squares far from where people look are left out by chance. */
async function trees([south, west, north, east]) {
  const kx = METERS * Math.cos((((south + north) / 2) * Math.PI) / 180), APART = 11, STRIPS = 16, across = Math.ceil(((east - west) * kx) / APART), tallest = new Map();
  for (let i = 0; i < STRIPS; i++) {
    const strip = (k) => south + ((north - south) * k) / STRIPS;
    for (const { lat, lon, tall, extra } of await crownsIn([strip(i), west, strip(i + 1), east], ["1321232113", "1321232131", "1321233002", "1321233020"])) {
      if (extra) continue;
      const k = Math.floor(((lat - south) * METERS) / APART) * across + Math.floor(((lon - west) * kx) / APART);
      if (tall > (tallest.get(k)?.tall ?? 0)) tallest.set(k, { lat, lon, tall, shape: ROUND });
    }
  }
  const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  return [...tallest].map(([k, t]) => {
    const far = Math.min(...EYES.map(([a, b]) => Math.hypot((t.lat - a) * METERS, (t.lon - b) * kx)));
    return [-Math.log(1 - roll(k + 0.53)) * (1 + (far / 1300) ** 2), t];
  }).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, t]) => t);
}

// Sun Moon Lake, 747 m above the sea in the hills of Nantou, with Yuchi, the town it belongs to, in the north.
export default {
  box: [23.78, 120.84, 23.94, 121.01],
  ground: (box, say) => taiwanGround(box, say), groundSource: TAIWAN_GROUND,
  mountains: true, step: 20, hilly: true, levelLakes: true,
  joins: true, square: true,
  mostTrees: MOST,
  trees: { read: trees, every: true, measured: true, source: { ...SAO_PAULO_CROWNS.source, used: "Where trees stand and how tall they are, estimated from canopy peaks" } },
};
