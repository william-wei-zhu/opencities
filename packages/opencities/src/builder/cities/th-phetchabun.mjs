import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// The halls of two temples, the city pillar shrine and two university buildings are drawn by hand, so their outlines are left out. So is a small one across the road, in front of the shrine. Each box is [south, west, north, east], and the first corner of an outline decides.
const DRAWN = [[16.42025, 101.15454, 16.42062, 101.15529], [16.42092, 101.15957, 16.42108, 101.16018], [16.41887, 101.1396, 16.41894, 101.1397], [16.45445, 101.147, 16.45454, 101.1472]];

// Phetchabun, a town in the valley of the Pa Sak River. The map lacks most of its houses.
export default {
  box: [16.38, 101.10, 16.48, 101.21], outlines: overturePieces,
  houses: (pieces, taken) => unmapped(pieces.filter(({ ring: [[x, y]] }) => !DRAWN.some(([s, w, n, e]) => y > s && y < n && x > w && x < e)), taken),
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
