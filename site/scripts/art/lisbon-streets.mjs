// The two carriageways of Avenida Almirante Reis in Lisbon where the national aerial photo of 2025 shows them, with the trees between them. On the map their lines run along the edges of the median, and each was drawn 13 m wide, so asphalt covered the median. Lanes that are narrower between their houses than the 5 or 6 m that the map gives such a street are as wide as fits.
//   node site/scripts/art/lisbon-streets.mjs
// Run it again after `npm run roads` for Lisbon, before lisbon-trees.mjs and lisbon-ground.mjs. It moves points of `roads` in scene.json and makes some roads narrower. road-facts.json stays about the same streets, so only its fingerprint changes. A second run changes nothing.
// Where the positions come from is in places/pt/lisbon/SOURCES.md.
import { readFileSync, writeFileSync } from "node:fs";
import { fingerprint } from "../../../packages/opencities/src/engine/road-facts.ts";

const at = (path) => new URL(path, import.meta.url), read = (path) => JSON.parse(readFileSync(at(path), "utf8"));
const scenePath = "../../../places/pt/lisbon/scene.json", factsPath = "../../../places/pt/lisbon/road-facts.json";
const { moved, widths } = read("./lisbon-streets.json"), scene = read(scenePath), facts = read(factsPath);
const to = new Map(moved.map(([x, y, ...spot]) => [`${x},${y}`, spot])), wide = new Map(widths.map(([x0, y0, x1, y1, width]) => [`${x0},${y0},${x1},${y1}`, width]));
let points = 0, roads = 0;
const before = fingerprint(scene);
for (const road of scene.roads) {
  // A side street that starts at the avenue moves its end along, so the two still meet.
  for (let k = 1; k < road.length; k += 2) { const spot = to.get(`${road[k]},${road[k + 1]}`); if (spot) { [road[k], road[k + 1]] = spot; points++; } }
  const width = wide.get(`${road[1]},${road[2]},${road.at(-2)},${road.at(-1)}`);
  if (width && road[0] !== width) { road[0] = width; roads++; }
}
const after = fingerprint(scene);
if (facts.fits !== before && facts.fits !== after) throw new Error("road-facts.json was made for other roads. Run npm run road-facts -- places/pt/lisbon first.");
facts.fits = after;
writeFileSync(at(scenePath), JSON.stringify(scene));
writeFileSync(at(factsPath), JSON.stringify(facts));
console.log(`${points} points of roads moved and ${roads} roads are narrower.`);
