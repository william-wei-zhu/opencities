import { crownsIn, SAO_PAULO_CROWNS } from "../crowns.mjs";
import { METERS } from "../geo.mjs";
import { TAIWAN_GROUND, taiwanGround } from "../taiwan.mjs";

/** Where people look from: the tour's five stops and the middle of the map. Trees are close there and thin out from there. */
const EYES = [[22.99755, 120.20257], [22.9903, 120.2041], [22.9966, 120.2018], [23.0015, 120.1609], [22.9875, 120.1587], [22.995, 120.187]];
const MOST = 70000;

/** Treetops from the open canopy height map. `scanned` keeps them off roofs, landmarks and water, and `curb` off the streets. Each square of 9 m keeps its tallest one, and squares far from where people look are left out by chance. */
async function trees([south, west, north, east]) {
  const kx = METERS * Math.cos((((south + north) / 2) * Math.PI) / 180), APART = 9, across = Math.ceil(((east - west) * kx) / APART), tallest = new Map();
  for (const { lat, lon, tall, extra } of await crownsIn([south, west, north, east], ["1321232301", "1321232310"])) {
    if (extra) continue;
    const k = Math.floor(((lat - south) * METERS) / APART) * across + Math.floor(((lon - west) * kx) / APART);
    if (tall > (tallest.get(k)?.tall ?? 0)) tallest.set(k, { lat, lon, tall, scanned: true });
  }
  const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  return [...tallest].map(([k, t]) => {
    const far = Math.min(...EYES.map(([a, b]) => Math.hypot((t.lat - a) * METERS, (t.lon - b) * kx)));
    return [-Math.log(1 - roll(k + 0.53)) * (1 + (far / 1200) ** 2), t];
  }).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, t]) => t);
}

/** Anping, the lagoons and the harbor lie between the sea and 3.5 m over it. Drawn as one even level, their canals, quays and streets are as sharp as on a flat map. The old city's low plateau rises from there to 23 m in the east, and keeps its measured height. */
const LEVEL = 3.5;
/** Where landmarks bring their own terraces, courts and steps, the ground is even: south, west, north, east and height. First Anping Old Fort and the Eternal Golden Castle, which the measured ground has as mounds. Then Chihkan Tower, the Grand Matsu Temple with the State Temple of the Martial God, and the Confucius Temple with the martial arts hall, each at about its measured middle height. */
const EVEN = [[23.0002, 120.1594, 23.0029, 120.1623, LEVEL], [22.9858, 120.1569, 22.9891, 120.1604, LEVEL], [22.9972, 120.2022, 22.9980, 120.2029, 6.9], [22.9961, 120.2012, 22.9970, 120.2025, 5.8], [22.9898, 120.2031, 22.9909, 120.2048, 10.4]];
/** Meters over which an even place runs out into the measured ground. */
const BLEND = 45;
/** The ground as the map draws it. */
async function ground(box, say) {
  const at = await taiwanGround(box, say);
  return (lat, lon) => {
    const kx = METERS * Math.cos((lat * Math.PI) / 180);
    let sum = 0, high = 0, most = 0;
    for (const [s, w, n, e, h] of EVEN) {
      const far = Math.hypot(Math.max(s - lat, lat - n, 0) * METERS, Math.max(w - lon, lon - e, 0) * kx), t = Math.max(0, 1 - far / BLEND), k = t * t * (3 - 2 * t);
      sum += k; high += k * h; most = Math.max(most, k);
    }
    const measured = Math.max(LEVEL, at(lat, lon));
    return sum ? measured + (high / sum - measured) * most : measured;
  };
}

// Tainan: the old city on its low rise in the east, and Anping by the sea in the west, with canals, lagoons and the harbor between them.
export default {
  box: [22.93, 120.1, 23.06, 120.26], ground, groundSource: { ...TAIWAN_GROUND, used: "Bare ground" }, level: true, hilly: true,
  joins: true, square: true, mostTrees: MOST,
  trees: { read: trees, every: true, measured: true, neat: true, curb: true, source: { ...SAO_PAULO_CROWNS.source, used: "Where trees stand and how tall they are, estimated from canopy peaks" } },
  // On December 29, 2026, the map gave these heights that don't fit their floors, such as 199 m for 24, though no roof in the city is higher than the 140 m of its tallest hotel. The first list keeps the map's floors.
  // The second has 25 floors from the outline around its three towers, and 24 from https://www.leju.com.tw/page_search_result?oid=Lc4310648528da1. The third says 130 or 150 m for plain blocks without floors, and nothing supports it.
  trueFloors: {
    w254099037: 10, w254099038: 10, w254099039: 10, w254099040: 10, w254106337: 10, w254106339: 20, w254106340: 10, w254106342: 10, w254106477: 10, w254108509: 15, w254108515: 15, w254111873: 10, w254111874: 10, w254111875: 10,
    w254111876: 10, w254111877: 10, w254111879: 10, w254111880: 10, w254111882: 10, w254111887: 10, w299496166: 14, w334541113: 21, w346686821: 15, w346686822: 14, w346686823: 14, w346686826: 12, w346686827: 15, w346686828: 15,
    w364739625: 26, w369495905: 20, w471047050: 19, w471047051: 19, w477645211: 25, w477645212: 25, w484874312: 14, w484874313: 19, w484874315: 14, w498327904: 24, w498327905: 24, w498327906: 24, w498327907: 24, w498327908: 24,
    w498327909: 24, w498327910: 24, w498395230: 22, w498396333: 26, w498396334: 26, w498396335: 26, w498614977: 21, w498682849: 22, w498687499: 21, w498687501: 21, w498753111: 20, w498753114: 20, w498753116: 20, w498781170: 20,
    w498781171: 22, w499191730: 18, w499256453: 15, w499448907: 25, w499523563: 15, w499523564: 14, w499523565: 15, w499523570: 14, w499523571: 15, w499523575: 14, w499523576: 15, w682855130: 27, w692373475: 15, w692373476: 15,
    w692373477: 17, w692373478: 15, w692373479: 21, w692420235: 13, w692420236: 13, w692420237: 13, w692529532: 10, w692529534: 15, w692530992: 20, w692530993: 20, w692530994: 10, w692530996: 10, w692533320: 26, w692533323: 26,
    w692533325: 26, w692533326: 20, w692582603: 29, w692582604: 20, w958581635: 35, w958581636: 35, w1008720854: 18, w1493879488: 14,
    w498401694: 25, w498401695: 25, w498401696: 25, w721052492: 24,
    w720925671: null, w720925672: null, w720925673: null, w720925674: null, w720925675: null, w720925676: null, w720925677: null,
  },
  // December 30, 2025, had almost no clouds (0.4%) over tile 51QTF, which covers the whole map.
  greenery: {
    day: "S2C_MSIL2A_20251230T023121_R046_T51QTF_20251230T054509", cover: "ESA_WorldCover_10m_2021_v200_N21E120",
    source: { name: "Contains modified Copernicus Sentinel data 2025; ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium", license: "CC BY 4.0", url: "https://esa-worldcover.org/en/data-access", used: "Where the ground is green and trees stand, and where there is farmland" },
  },
};
