import { sodermalmRoofs } from "../stockholm.mjs";
import { insideOf } from "../geo.mjs";
import { SWEDEN, swedenGround } from "../sweden.mjs";

// Stockholm. Its islands are real hills of 20 to 40 m, and the world's heights hold the tops of its buildings. The laser scan covers all of Sweden, and another town only needs a box of its own.
/** Places where the laser scan has open tracks and the map a tunnel: Gamla stan's metro station, a long box above the street, the tracks under Klarabergsviadukten, and the first meters of Tvärbanan's tunnel at Valla torg. */
const HALLS = [[[59.323942, 18.066277], [59.323484, 18.066489], [59.323075, 18.066914], [59.32278, 18.067277], [59.322896, 18.067748], [59.323692, 18.066931], [59.323959, 18.066708]], [[59.330368, 18.055506], [59.330368, 18.056316], [59.331024, 18.055611], [59.330871, 18.054907]], [[59.293160, 18.059696], [59.293034, 18.059696], [59.293034, 18.059362], [59.293169, 18.059362]]];

/** Centralbron at Riddarholmen, as [lat, lon, meters above the sea], read in the laser scan. The map calls all of it a bridge, but between the water on both sides it lies on the ground, below Riddarholmsbron. */
const CENTRALBRON = [[59.326416, 18.063588, 6], [59.326088, 18.064028, 4.3], [59.325787, 18.064504, 2.7], [59.325589, 18.064891, 2.3], [59.325113, 18.06549, 2.1], [59.324888, 18.065771, 2.8], [59.324655, 18.065983, 3.8], [59.324394, 18.066194, 5.3], [59.32373, 18.066581, 7.2], [59.323397, 18.066758, 7.4], [59.322724, 18.067163, 7.8]];
/** Two short bridges over railway cuttings, read the same way. The map ends them on the slope of the cutting, so they hung down to the trains. */
const LILLANGSVAGEN = [[59.305692, 18.158323, 31.9], [59.305862, 18.158341, 32.4]], BAGERSTAVAGEN = [[59.293016, 18.072533, 40.2], [59.293124, 18.072392, 40.2]];
/** Tomtebodavägen's two bridges from the hill at Karolinska over Klarastrandsleden, straight between the surveyed streets at both ends. The map ends them on the slope above Värtabanan's tunnel, 8 m too low. */
const TOMTEBODA_SOUTH = [[59.343942, 18.025571, 17.4], [59.343555, 18.026451, 19.8], [59.343475, 18.026874, 19.5]], TOMTEBODA_NORTH = [[59.343993, 18.025694, 16.4], [59.343636, 18.026557, 18.6], [59.343618, 18.02675, 19.3], [59.343618, 18.027137, 18.6]];
const SURVEYED = { 23000196: CENTRALBRON, 4802609: CENTRALBRON, 67997910: LILLANGSVAGEN, 84502299: BAGERSTAVAGEN, 1127380519: TOMTEBODA_SOUTH, 97785685: TOMTEBODA_SOUTH, 42182086: TOMTEBODA_SOUTH, 60049133: TOMTEBODA_SOUTH, 25112087: TOMTEBODA_NORTH, 1127380518: TOMTEBODA_NORTH, 15919940: TOMTEBODA_NORTH };
function roadSurvey(p, low) {
  const flat = (l) => l.map(([lat, lon, up]) => [...p.exact({ lat, lon }).map((v) => v / 2), up - low]);
  return (id, x, y) => {
    let best; if (!SURVEYED[id]) return best; const line = flat(SURVEYED[id]);
    line.slice(1).forEach(([bx, by, b], i) => { const [ax, ay, a] = line[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), off = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y); if (!(off >= best?.off)) best = { off, up: a + (b - a) * t }; });
    return best.up;
  };
}

/** Paths that share a bridge with a railway: Södra Järnvägsbron, Lilla Lidingöbron, and two that are only the tracks of Tvärbanan. */
const PATHS = { 24488823: 3, 913209616: 3, 320984941: 5, 1094574293: 3, 43157540: 0, 106454411: 0 };

/** Stations whose roofs the survey takes for ground, as an outline and the floor between their tracks in meters above the sea: Gamla stan. */
export const FLOORS = [{ ring: [[59.323936, 18.066141], [59.324026, 18.066740], [59.323343, 18.067444], [59.322858, 18.067973], [59.322733, 18.067973], [59.322670, 18.067444], [59.322759, 18.067198], [59.323263, 18.066670]], up: 2.5 }];
const floorAt = (at) => FLOORS.find(({ ring }) => insideOf(ring)(at))?.up;
/** The bare ground, with those floors under their roofs. */
export const stationGround = async (box, say) => { const ground = await swedenGround(box, say); return (lat, lon) => { const v = ground(lat, lon); return v === null || v === undefined ? v : floorAt([lat, lon]) ?? v; }; };
export default { box: [59.2, 17.8, 59.45, 18.3], ground: swedenGround, groundSource: SWEDEN, hilly: true, clay: sodermalmRoofs, halls: HALLS, beds: stationGround, roadSurvey, pathWidths: PATHS };
