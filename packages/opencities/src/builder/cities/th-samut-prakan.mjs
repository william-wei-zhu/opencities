import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Samut Prakan stands on the flat mouth of the Chao Phraya. The map lacks most houses in the old town and along the river, and the world's heights read its roofs as ground.
export default {
  box: [13.5, 100.45, 13.66, 100.7], bare: true, flat: true, outlines: overturePieces,
  // Phra Samut Chedi is a 3D model without a building on the map, so its outline here would be drawn as a house inside it.
  houses: (pieces, taken) => unmapped(pieces, [...taken, [[100.58666, 13.60015], [100.58696, 13.60015], [100.58696, 13.60045], [100.58666, 13.60045]]]),
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
