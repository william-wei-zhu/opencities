// Plants the trees of Castelo de São Jorge in Lisbon where the national laser scan of 2024 shows them, with their measured heights, and those in the streets and gardens around it, in place of the map's own.
//   node site/scripts/art/lisbon-castle-trees.mjs places/pt/lisbon
// Running it twice changes nothing. Run it again after `npm run new` for Lisbon.
// No list says which tree is which. The castle's own page names stone pines, cork oaks, carob and olive trees (https://castelodesaojorge.pt/en/?p=4174). Which of them stands where is estimated from its height.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVERGREEN, OLIVE, PARASOL, USUAL, withShape } from "../../../packages/opencities/src/engine/tree-shapes.mjs";
import { AT } from "./lisbon-castle-plan.mjs";

const folder = process.argv[2] ?? "places/pt/lisbon", file = join(folder, "trees.bin"), at = join(folder, "place.json"), place = readFileSync(at, "utf8"), { center } = JSON.parse(place);
const { area, evergreen, parasol, olive, round, shrub } = JSON.parse(readFileSync(new URL("./lisbon-castle-trees.json", import.meta.url), "utf8"));
const east = (AT[1] - center[1]) * 111320 * Math.cos((center[0] * Math.PI) / 180), north = (AT[0] - center[0]) * 111320;
const inside = ([x, y]) => area.reduce((odd, [a, b], i) => { const [c, d] = area[(i + 1) % area.length]; return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !odd : odd; }, false);
const planted = [[evergreen, EVERGREEN], [parasol, PARASOL], [olive, OLIVE], [round, USUAL], [shrub, USUAL]].flatMap(([list, shape]) => list.map(([x, y, tall]) => [Math.round((x + east) * 2), Math.round((y + north) * 2), withShape(Math.round(tall * 10), shape)]));
const bytes = readFileSync(file), old = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), mine = new Set(planted.map((t) => `${t[0]},${t[1]}`)), kept = [];
for (let i = 0; i < old.length; i += 3) if (!mine.has(`${old[i]},${old[i + 1]}`) && !inside([old[i] / 2 - east, old[i + 1] / 2 - north])) kept.push(old[i], old[i + 1], old[i + 2]);
const all = Int16Array.from([...kept, ...planted.flat()]);
writeFileSync(file, Buffer.from(all.buffer));
writeFileSync(at, place.replace(/("trees": )\d+/, `$1${all.length / 3}`));
console.log(`${planted.length} trees stand on the hill and around it, in place of ${(old.length - kept.length) / 3}.`);
