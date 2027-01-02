// Gives the buildings of Parque das Nações the heights that the national laser scan measured, in place of estimates and of numbers of floors that are wrong on the map.
//   node examples/parque-das-nacoes/heights.mjs
// Run it again after every build. It changes only heights. A building where the scan of 2024 shows bare ground or a building site is newer than the scan, so it isn't in data/heights.json and keeps its estimate.
import { readFileSync, writeFileSync } from "node:fs";

const at = (path) => new URL(path, import.meta.url), read = (path) => JSON.parse(readFileSync(at(path), "utf8")), scene = read("map/scene.json"), facts = read("map/facts.json"), { heights } = read("data/heights.json");
const pieces = new Map(); for (const p of scene.parts) pieces.set(p[9], (pieces.get(p[9]) ?? 0) + 1);
let changed = 0, wrong = 0;
// The map counts in half meters. A building of several pieces keeps the shape that somebody mapped.
const set = (b, i, id) => { const high = heights[id] * 2; if (!high || b[i] === high) return; b[i] = high; changed++; };
for (const b of scene.buildings) set(b, 1, b[0]);
for (const p of scene.parts) if (pieces.get(p[9]) === 1 && !p[1]) set(p, 0, p[9]);
// A page shouldn't give a height that the scan contradicts.
for (const [id, f] of Object.entries(facts)) if (f.height && heights[id] && Math.abs(f.height - heights[id]) > Math.max(4, heights[id] * 0.2)) { delete f.height; wrong++; }
writeFileSync(at("map/scene.json"), JSON.stringify(scene));
writeFileSync(at("map/facts.json"), `{\n${Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
console.log(`${changed} buildings have a new height, and ${wrong} pages no longer show a wrong one.`);
