// Gives the buildings around Castelo de São Jorge in Lisbon the heights that the national laser scan of 2024 measured, in place of estimates.
//   node site/scripts/art/lisbon-castle-heights.mjs places/pt/lisbon
// It changes only heights in scene.json, and takes out blocks that would stand inside the castle. Heights that the map records stay. Run it again after `npm run new` or `npm run houses` for Lisbon.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AT } from "./lisbon-castle-plan.mjs";

const folder = process.argv[2] ?? "places/pt/lisbon", file = join(folder, "scene.json"), scene = JSON.parse(readFileSync(file, "utf8")), { center } = JSON.parse(readFileSync(join(folder, "place.json"), "utf8"));
const { ids, blocks } = JSON.parse(readFileSync(new URL("./lisbon-castle-heights.json", import.meta.url), "utf8"));
const east = (AT[1] - center[1]) * 111320 * Math.cos((center[0] * Math.PI) / 180), north = (AT[0] - center[0]) * 111320;
const middle = (b) => [0, 1].map((k) => { let t = 0; for (let i = 2 + k; i < b.length; i += 2) t += b[i]; return t / ((b.length - 2) / 2) / 2 - [east, north][k]; });
let changed = 0;
const drop = new Set();
scene.buildings.forEach((b, i) => {
  let high = ids[b[0]];
  if (!b[0]) { const [x, y] = middle(b); high = blocks.find(([u, v]) => Math.hypot(u - x, v - y) < 1.5)?.[2]; if (high === 0) drop.add(i); }
  if (!high || b[1] === high) return;
  b[1] = high; changed++;
});
if (drop.size) {
  // `gone` counts places in the list as it was before anything was taken out, as builder/landmark.mjs writes it.
  const gone = scene.gone ?? [], old = new Set(gone);
  let at = -1;
  scene.buildings.forEach((_, i) => { do at++; while (old.has(at)); if (drop.has(i)) gone.push(at); });
  scene.gone = gone.sort((a, b) => a - b); scene.buildings = scene.buildings.filter((_, i) => !drop.has(i));
}
writeFileSync(file, JSON.stringify(scene));
console.log(`${changed} buildings around the castle have a new height.`);
