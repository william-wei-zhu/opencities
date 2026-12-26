import { WORLDCOVER, woodsFrom } from "../landcover.mjs";
import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Koh Samui, a whole island with granite hills up to 635 m in the middle. The map lacks many of the houses, and most of the forest and coconut groves around them, which `woods` adds.
export default {
  box: [9.37, 99.87, 9.64, 100.13], outlines: overturePieces, houses: unmapped, mountains: true, woods: woodsFrom, woodsSource: WORLDCOVER,
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
