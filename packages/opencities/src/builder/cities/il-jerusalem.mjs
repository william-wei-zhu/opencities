import { CANOPY, JERUSALEM, jerusalemTrees, LEVELS, newHouses, surveyedLevels } from "../jerusalem.mjs";
import { overturePieces } from "../overture.mjs";

// Jerusalem. No open survey has its building heights, and the map lacks about 8,600 houses, so Overture's outlines fill them in with the usual height for their size.
export default {
  box: JERUSALEM, bare: 40, step: 16, settle: surveyedLevels, groundSource: LEVELS, outlines: overturePieces, houses: newHouses, stony: true,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints", license: "ODbL-1.0", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
  trees: { source: CANOPY, read: jerusalemTrees, measured: true },
};
