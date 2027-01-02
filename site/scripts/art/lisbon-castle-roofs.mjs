// Gives the houses around Lisbon's Castelo de São Jorge the roofs that the national laser scan measured.
//   node site/scripts/art/lisbon-castle-roofs.mjs
// Run it after lisbon-castle-heights.mjs, on a map whose houses don't have these roofs yet: after `npm run new` or `npm run houses`. It changes only buildings in scene.json, and leaves a roof alone that is already drawn.
// The list also holds houses that a smaller map doesn't draw. They wait until `npm run houses` adds them. Where the shapes and colors come from is in places/pt/lisbon/SOURCES.md.
import { readFileSync, writeFileSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")), file = "../../../places/pt/lisbon/scene.json";
const { colors, roofs } = read("./lisbon-castle-roofs.json"), scene = read(file);

/** Above the numbers that the map gives to buildings with sections, as `withoutWindows` in builder/windowless.mjs does it. */
const OWN = 100_000;
/** The middle of an outline, in meters. */
const middle = (ring) => [0, 1].map((k) => ring.filter((_, i) => i % 2 === k).reduce((a, b) => a + b, 0) / ring.length);
const gone = [...(scene.gone ?? [])], old = new Set(gone), buildings = [], parts = [...(scene.parts ?? [])];
let at = -1, filled = 0, drawn = 0;
scene.buildings.forEach((b, i) => {
  do at++; while (old.has(at));
  const [x, y] = middle(b.slice(2)), roof = roofs.find(([id, east, north]) => id === b[0] && Math.hypot(east - x, north - y) < 0.5);
  if (!roof) return void buildings.push(b);
  // Its number stays taken, so no other building changes its look.
  gone.push(at); drawn++;
  if (i < scene.filled) filled++;
  for (const [top, kind, rise, turn, color, ...ring] of roof[3]) parts.push([top, 0, kind, rise, turn, 0, "", colors[color], OWN + at, b[0], ...ring]);
});
if (scene.filled !== undefined) scene.filled -= filled;
if (drawn) writeFileSync(new URL(file, import.meta.url), JSON.stringify({ ...scene, buildings, parts, gone: gone.sort((a, b) => a - b) }));
console.log(`${drawn} houses around the castle have their measured roof.`);
