import { GEDTM, townGround } from "../gedtm.mjs";
import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Phetchaburi is a low, flat town around a few steep limestone hills, one with a palace on its three peaks. The map lacks most of its houses.
export default {
  box: [13.03, 99.86, 13.18, 100.03], hilly: true, ground: townGround, groundSource: GEDTM, outlines: overturePieces, houses: unmapped,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
