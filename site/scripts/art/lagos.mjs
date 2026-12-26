// The Lekki-Ikoyi Link Bridge in Lagos, drawn in code as a simple shape. It has one tower, and a bridge in `bridges/` needs two.
// The tower's height and the number of cables are published (see `notes`). Its line comes from OpenStreetMap. Everything else is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/lagos.mjs places/ng/lagos GITHUB_USERNAME, then: npm run roads -- places/ng/lagos
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { glb, mix, shape } from "./tools.mjs";

const { cos, hypot, PI } = Math, KY = 111320;
// The middle of the straight part, between its two roads, and the tower's distance from its west end, measured on Sentinel-2 images.
const WEST = [6.4496815, 3.4496315], EAST = [6.4502165, 3.455409], KX = KY * cos((WEST[0] * PI) / 180), TOWER = 325;
const TOP = 90, ROAD = 12, WIDE = 21.4, HALF = 125;
const go = [(EAST[1] - WEST[1]) * KX, (EAST[0] - WEST[0]) * KY], long = hypot(...go), [e, n] = go.map((v) => v / long);
const spot = (s) => [WEST[0] + (n * (TOWER + s)) / KY, WEST[1] + (e * (TOWER + s)) / KX].map((v) => Math.round(v * 1e6) / 1e6);
const gray = "concrete #b3a996", pale = "concrete #bfb9ad", cable = "paint #e4e2dc";

const g = shape();
/** `s` meters from the tower toward the east, `m` across, `h` above the map's zero. The model's zero is the road. */
const p = (s, m, h) => [e * s - n * m, h - ROAD, -(n * s + e * m)];
const ring = (h, m, along, across) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p((a * along) / 2, m + (b * across) / 2, h));
// Two legs that lean together to the first crossbar, then apart again to the tips.
const LINE = [[1, 16], [ROAD, 13.6], [56, 3.7], [76, 3.5], [TOP, 5.2]];
const leg = (h) => { for (let i = 1; i < LINE.length; i++) if (h <= LINE[i][0]) return mix(LINE[i - 1][1], LINE[i][1], (h - LINE[i - 1][0]) / (LINE[i][0] - LINE[i - 1][0])); return LINE.at(-1)[1]; };
for (const side of [-1, 1]) {
  g.skin(gray, [1, ROAD, 34, 56, 76, 86].map((h) => ring(h, side * leg(h), mix(6, 3.4, h / TOP), mix(3.6, 2.4, h / TOP))), { cap: false });
  // The tips are cut at a slant.
  const [a, b, c, d] = ring(86, side * leg(86), 3.5, 2.45), tip = ring(TOP, side * leg(TOP), 3.4, 2.4), out = side > 0 ? [2, 3] : [0, 1], low = tip.map((q, k) => (out.includes(k) ? q : [q[0], 87.4 - ROAD, q[2]]));
  g.skin(gray, [[a, b, c, d], low]);
}
for (const h of [56, 62.7, 69.3, 76]) g.bar(gray, p(0, -leg(h), h), p(0, leg(h), h), 2.6, 2);
g.bar(gray, p(0, -leg(ROAD - 3.4), ROAD - 3.4), p(0, leg(ROAD - 3.4), ROAD - 3.4), 4, 2.4);
g.skin(pale, [ring(-2, 0, 17, 42), ring(2.2, 0, 17, 42)]);
// The deck's girder hangs under the road.
const deck = (s) => [p(s, -WIDE / 2, ROAD - 0.35), p(s, WIDE / 2, ROAD - 0.35), p(s, WIDE / 2 - 4.5, ROAD - 2.6), p(s, -WIDE / 2 + 4.5, ROAD - 2.6)];
const [a, b] = [deck(-HALF), deck(HALF)];
for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; g.quad(pale, a[k], b[k], b[j], a[j]); g.quad(pale, a[j], b[j], b[k], a[k]); }
g.quad(pale, ...a); g.quad(pale, ...b.toReversed());
for (const side of [-1, 1]) g.bar(pale, p(-HALF, side * (WIDE / 2 - 0.2), ROAD + 0.5), p(HALF, side * (WIDE / 2 - 0.2), ROAD + 0.5), 0.3, 1);
for (const s of [-110, 110]) { g.skin(pale, [ring(-2, 0, 9, 20), ring(1.8, 0, 9, 20)]); }
// Seven cables on each side of the tower, in two planes: 28 in all.
for (let k = 0; k < 7; k++) {
  const t = k / 6, high = mix(56, 82, t), away = mix(33, 95, t);
  for (const s of [-1, 1]) for (const side of [-1, 1]) g.bar(cable, p(s * away, side * (WIDE / 2 - 0.7), ROAD), p(s * 1.4, side * (leg(high) + 0.6), high), 0.32);
}

const [folder, by] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(join(tmpdir(), "lekki-ikoyi-")), file = join(out, "bridge.glb");
try {
  writeFileSync(file, glb(g));
  await addLandmark(folder, file, {
    id: "lekki-ikoyi-link-bridge", name: "Lekki-Ikoyi Link Bridge", building: "w499678924", at: spot(0), by, credit: "OpenStreetMap contributors", source: "https://www.openstreetmap.org/way/499678924", license: "ODbL-1.0",
    road: { height: ROAD, width: 19, ends: [spot(-HALF), spot(HALF)], along: [[-312, 2.5], [-260, 5.5], [-200, 8.8], [-160, 10.8], [-HALF, ROAD], [0, ROAD], [HALF, ROAD], [200, ROAD]].map(([s, h]) => [...spot(s), h]) },
    notes: "Drawn in code by site/scripts/art/lagos.mjs. The 90 m tower and the 28 cables are from https://www.as-p.com/projects/lekki-ikoyi-link-bridge-291, and the line from OpenStreetMap. The tower's spot was measured on Sentinel-2 images. The deck's width, the road's height, the legs, crossbars, the cables' spots and the colors are estimated from openly licensed photos.",
  }, console.log);
} finally { rmSync(out, { recursive: true }); }
