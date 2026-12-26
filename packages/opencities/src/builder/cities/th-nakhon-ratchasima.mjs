import { GEDTM, townGround } from "../gedtm.mjs";
import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Nakhon Ratchasima stands on the low, rolling Khorat Plateau. The map lacks most of its houses.
export default {
  box: [14.86, 101.98, 15.09, 102.22], ground: townGround, groundSource: GEDTM, outlines: overturePieces, houses: unmapped,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
