import { overturePieces } from "../overture.mjs";
import { unmapped } from "../rio.mjs";

// Outlines that computers found where the teak hall of Wat Chom Sawan is drawn by hand, and inside the two temples on the hills, are left out. Each box is [south, west, north, east], and the first corner of an outline decides.
const DRAWN = [[18.1502, 100.15105, 18.1506, 100.1514], [18.0754, 100.1917, 18.0767, 100.1928], [18.0856, 100.2039, 18.0869, 100.205]];

// Phrae, a walled town on the Yom River, and the temple hills southeast of it. The map lacks most of its houses.
export default {
  box: [18.05, 100.1, 18.18, 100.24], outlines: overturePieces,
  houses: (pieces, taken) => unmapped(pieces.filter(({ ring: [[x, y]] }) => !DRAWN.some(([s, w, n, e]) => y > s && y < n && x > w && x < e)), taken),
  source: { name: "Overture Maps Foundation, from Microsoft Global ML Building Footprints and Google Open Buildings", license: "ODbL-1.0 (Microsoft); CC BY 4.0, also offered under ODbL-1.0 (Google)", url: "https://docs.overturemaps.org/attribution/", used: "Houses that OpenStreetMap doesn't have" },
};
