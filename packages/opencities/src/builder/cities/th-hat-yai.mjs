import { GEDTM, townGround } from "../gedtm.mjs";
import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Hat Yai is a flat town below the wooded Kho Hong hills, which carry its giant Buddha and steel chedi. The map lacks most of its houses.
export default {
  box: [6.93, 100.38, 7.14, 100.6], mountains: true, ground: townGround, groundSource: GEDTM, outlines: overturePieces, houses: unmapped,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
