import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// The golden chedi, the hall of Wat Phra Yuen and the station's long roof are drawn by hand, so their outlines are left out. Each box is [south, west, north, east], and the first corner of an outline decides.
const DRAWN = [[18.57703, 99.00752, 18.57752, 99.00798], [18.57585, 99.02, 18.57608, 99.02035], [18.59345, 99.0208, 18.5944, 99.021]];

// Lamphun, a town on the Kuang River. The map lacks most houses outside its old moat.
export default {
  box: [18.53, 98.95, 18.64, 99.07], outlines: overturePieces,
  houses: (pieces, taken) => unmapped(pieces.filter(({ ring: [[x, y]] }) => !DRAWN.some(([s, w, n, e]) => y > s && y < n && x > w && x < e)), taken),
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
