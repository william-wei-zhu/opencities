import { ROUND } from "../../engine/tree-shapes.mjs";
import { crownsIn, SAO_PAULO_CROWNS } from "../crowns.mjs";
import { METERS } from "../geo.mjs";
import { shaped } from "../jinguashi.mjs";
import { TAIWAN_GROUND, taiwanGround } from "../taiwan.mjs";

/** Where people look from: the old street, the shrine, the smelter, the waterfall, the peak, Houtong and the town of Ruifang. Woods are full there and thin out from there. */
const EYES = [[25.1087, 121.8436], [25.1049, 121.8587], [25.1203, 121.8633], [25.1171, 121.8614], [25.1189, 121.8492], [25.0871, 121.8266], [25.1085, 121.8061]];
const MOST = 100000;

/** Treetops from the open canopy height map. The hills are one closed forest with few separate peaks, so points between the peaks count too. The whole map has far more, so each square of 9 m keeps its tallest one, and squares far from where people look are left out by chance. */
async function trees([south, west, north, east]) {
  const kx = METERS * Math.cos((((south + north) / 2) * Math.PI) / 180), APART = 9, STRIPS = 10, across = Math.ceil(((east - west) * kx) / APART), tallest = new Map();
  for (let i = 0; i < STRIPS; i++) {
    const strip = (k) => south + ((north - south) * k) / STRIPS;
    for (const { lat, lon, tall } of await crownsIn([strip(i), west, strip(i + 1), east], ["1321231230"])) {
      const k = Math.floor(((lat - south) * METERS) / APART) * across + Math.floor(((lon - west) * kx) / APART);
      if (tall > (tallest.get(k)?.tall ?? 0)) tallest.set(k, { lat, lon, tall, shape: ROUND });
    }
  }
  const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  return [...tallest].map(([k, t]) => {
    const far = Math.min(...EYES.map(([a, b]) => Math.hypot((t.lat - a) * METERS, (t.lon - b) * kx)));
    return [-Math.log(1 - roll(k + 0.53)) * (1 + (far / 700) ** 2), t];
  }).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(([, t]) => t);
}

const kx = METERS * Math.cos((25.1085 * Math.PI) / 180);
/** A line of [lat, lon] corners as meters east and north of its first one, with how far along it and how far beside it a spot is. */
function follow(line) {
  const [a, b] = line[0], flat = line.map(([lat, lon]) => [(lon - b) * kx, (lat - a) * METERS]), at = [0];
  for (let i = 1; i < flat.length; i++) at.push(at[i - 1] + Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]));
  const beside = (lat, lon) => {
    const x = (lon - b) * kx, y = (lat - a) * METERS;
    let best = { off: Infinity, s: 0 };
    for (let i = 0; i + 1 < flat.length; i++) { const [[c, d], [e, f]] = [flat[i], flat[i + 1]], long = at[i + 1] - at[i], t = Math.max(0, Math.min(1, ((x - c) * (e - c) + (y - d) * (f - d)) / long ** 2)), off = Math.hypot(x - c - t * (e - c), y - d - t * (f - d)); if (off < best.off) best = { off, s: at[i] + t * long }; }
    return best;
  };
  const spot = (s) => { let i = 0; while (i + 2 < at.length && s > at[i + 1]) i++; const t = (s - at[i]) / (at[i + 1] - at[i]), k = (n) => line[i][n] + (line[i + 1][n] - line[i][n]) * t; return [k(0), k(1)]; };
  return { long: at.at(-1), beside, spot };
}
/** Shuqi Road, the stepped lane that climbs through the old town, from OpenStreetMap's ways 217815406 and 1420860589. */
export const STEPS = [[25.1096469, 121.8430435], [25.1096187, 121.8430641], [25.1094148, 121.8432134], [25.1091393, 121.8433142], [25.1088975, 121.8434199], [25.1087666, 121.8434879], [25.1087447, 121.843497], [25.1086218, 121.8435481], [25.1086152, 121.8435509], [25.1084957, 121.8435891], [25.1084028, 121.8436334], [25.1083755, 121.8436575], [25.1082891, 121.8436902], [25.1081342, 121.8437018], [25.107856, 121.8437566], [25.1077212, 121.8437427], [25.1077004, 121.8437405], [25.1076022, 121.8437246]];
/** Jishan Street, the lane of shops that crosses them, from ways 72525047 and 467866399. */
export const SHOPS = [[25.1097919, 121.8452365], [25.1097445, 121.8452372], [25.1095621, 121.8453093], [25.1093852, 121.8453759], [25.1092043, 121.8454516], [25.109177, 121.845463], [25.1091012, 121.8454667], [25.1090336, 121.8454903], [25.1089239, 121.8454536], [25.1087883, 121.8453773], [25.1086475, 121.8452507], [25.1085354, 121.845126], [25.1083114, 121.8449033], [25.1084126, 121.8447907], [25.1085148, 121.844714], [25.1085504, 121.8446124], [25.1085904, 121.8444758], [25.1086848, 121.8442863], [25.1084594, 121.8439988], [25.1084245, 121.8439771], [25.1083124, 121.8439074], [25.1082738, 121.8438834], [25.1082204, 121.8438998], [25.108151, 121.8438778], [25.1081342, 121.8437018], [25.1081083, 121.8433966], [25.1081006, 121.8432738], [25.1080032, 121.8432603], [25.1079055, 121.843282], [25.1077987, 121.8431573], [25.1076554, 121.8430547], [25.1075327, 121.8428474], [25.1074784, 121.8427876], [25.1073292, 121.8425275], [25.1072991, 121.8424751], [25.1071854, 121.8423765]];
/** The terrace of the old shrine above Jinguashi: its gate, the way it faces, its height in meters above the sea, and how far it reaches along the path and to the valley's side. The map's path, gate and retaining wall give the shape. Its even height is estimated from the ground around it. */
export const TERRACE = { gate: [25.10475, 121.858765], facing: -25.3, up: 387.6, from: -3, to: 37, hill: -5.5, valley: (u) => 6.6 - 0.085 * Math.max(0, u) };
/** Meters along the terrace from its gate, and to the right, which is the valley's side. */
export function onTerrace(lat, lon) { const a = (TERRACE.facing * Math.PI) / 180, e = (lon - TERRACE.gate[1]) * kx, n = (lat - TERRACE.gate[0]) * METERS; return [e * Math.sin(a) + n * Math.cos(a), e * Math.cos(a) - n * Math.sin(a)]; }
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The shrine's paving, from its gate: how far along each piece starts and ends, and half its width. */
export const PAVING = [[-1.5, 14.4, 0.9], [14.4, 24.2, 3.95]];
const UNDER = 0.3, steps = follow(STEPS);
/** How far the ground lies under the paving of the stepped lane and the shrine, so that no bare ground shows through. It comes up again a few meters beside them. */
export function sunk(lat, lon) {
  if (Math.abs(lat - 25.1085) < 0.0018 && Math.abs(lon - 121.8439) < 0.002) return UNDER * (1 - smooth(4.6, 7.5, steps.beside(lat, lon).off));
  if (Math.abs(lat - TERRACE.gate[0]) > 0.001 || Math.abs(lon - TERRACE.gate[1]) > 0.001) return 0;
  const [u, v] = onTerrace(lat, lon);
  return UNDER * (1 - smooth(2.6, 5, Math.min(...PAVING.map(([from, to, half]) => Math.hypot(Math.max(0, from - u, u - to), Math.max(0, Math.abs(v) - half))))));
}
/** The ministry's ground with level lanes where the old streets run, an even terrace at the shrine, and the smelter's terraces and the waterfall's steps. Heights 20 m apart show none of them. */
function cut(ground) {
  const every = 5, lanes = [STEPS, SHOPS].map((line, k) => {
    const lane = follow(line), at = (s) => ground(...lane.spot(Math.max(0, Math.min(lane.long, s)))), up = Array.from({ length: Math.ceil(lane.long / every) + 2 }, (_, i) => (at(i * every - every) + 2 * at(i * every) + at(i * every + every)) / 4);
    // The steps never go down again on their way up.
    if (!k) for (let i = 1; i < up.length; i++) up[i] = Math.max(up[i], up[i - 1]);
    return { ...lane, climb: (s) => { const i = Math.min(up.length - 2, Math.floor(s / every)), t = s / every - i; return up[i] * (1 - t) + up[i + 1] * t; } };
  });
  return (lat, lon) => {
    const z = ground(lat, lon);
    if (Math.abs(lat - 25.1085) < 0.0018 && Math.abs(lon - 121.8439) < 0.002) {
      // Where two lanes meet, the nearer one counts more.
      const near = lanes.map((l) => { const { off, s } = l.beside(lat, lon); return { off, up: l.climb(s), much: 1 / (off + 0.3) ** 2 }; }), own = smooth(2.5, 9, Math.min(...near.map((l) => l.off)));
      return (near.reduce((t, l) => t + l.up * l.much, 0) / near.reduce((t, l) => t + l.much, 0)) * (1 - own) + z * own - sunk(lat, lon);
    }
    if (Math.abs(lat - TERRACE.gate[0]) < 0.001 && Math.abs(lon - TERRACE.gate[1]) < 0.001) {
      const [u, v] = onTerrace(lat, lon), out = Math.max(TERRACE.from - u, u - TERRACE.to, TERRACE.hill - v, v - TERRACE.valley(u)), own = smooth(0, 5, out);
      return TERRACE.up * (1 - own) + z * own - sunk(lat, lon);
    }
    return shaped(lat, lon, z);
  };
}
let bed;

// Jiufen, an old mining town on a hillside above the sea, with the mines of Jinguashi over the ridge, the valley of Houtong and the town of Ruifang, which all of it belongs to.
export default {
  box: [25.05, 121.77, 25.17, 121.92],
  ground: async (box, say) => (bed = cut(await taiwanGround(box, say))), groundSource: TAIWAN_GROUND,
  finer: { spots: [[25.1085, 121.8438, 215], [25.10492, 121.85868, 42], [25.1171, 121.8615, 85], [25.11967, 121.86379, 195]], read: async ([lat, lon]) => (x, y) => bed(lat + y / METERS, lon + x / (METERS * Math.cos((lat * Math.PI) / 180))) },
  // Small false pits in the sea would lift the whole land.
  fromSea: true, settle: (up) => up.map((v) => Math.max(v, 0)),
  mountains: true, step: 20, hilly: true,
  mostTrees: MOST,
  trees: { read: trees, every: true, measured: true, source: { ...SAO_PAULO_CROWNS.source, used: "Where trees stand and how tall they are, estimated from canopy peaks" } },
};
