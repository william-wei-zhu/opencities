// The trees of Arroios and the old parish of Penha de França in Lisbon, each where it really stands. OpenStreetMap has few of them, so the long rows along Avenida Almirante Reis and other streets were missing.
//   node site/scripts/art/lisbon-trees.mjs
// Run it again after `npm run new` or `npm run houses`, and after lisbon-roofs.mjs and lisbon-streets.mjs. It changes only trees.bin and the numbers of trees in place.json, and a second run changes nothing.
// Where the trees come from, and what is estimated, is in places/pt/lisbon/SOURCES.md.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { keepOffRoads } from "../../../packages/opencities/src/builder/curbs.mjs";
import { boxOf, inside, project } from "../../../packages/opencities/src/builder/geo.mjs";
import { shapeOf } from "../../../packages/opencities/src/builder/plants.mjs";
import { withShape } from "../../../packages/opencities/src/engine/tree-shapes.mjs";

const folder = fileURLToPath(new URL("../../../places/pt/lisbon/", import.meta.url)), read = (f) => JSON.parse(readFileSync(f, "utf8"));
const { area, species, listed, seen } = read(fileURLToPath(new URL("./lisbon-trees.json", import.meta.url)));
const text = readFileSync(`${folder}place.json`, "utf8"), place = JSON.parse(text), { to } = project(place.center);
const edges = (r) => r.map((p, i) => [p, r[(i + 1) % r.length]]);
/** The nearest spot on a line from p to q. */
const nearest = ([x, y], [[ax, ay], [bx, by]]) => { const u = bx - ax, v = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); return [ax + t * u, ay + t * v]; };
const away = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

// The streets on the border have trees on both sides, so 12 m more than the parishes belong to it. Everything here counts in half meters.
const border = area.map(([lat, lon]) => to({ lat, lon })), rim = edges(border), [x0, y0, x1, y1] = boxOf(border);
const ours = (q) => q[0] > x0 - 24 && q[0] < x1 + 24 && q[1] > y0 - 24 && q[1] < y1 + 24 && (inside(q, border) || rim.some((e) => away(q, nearest(q, e)) < 24));

// The spots are the real ones, also where our streets or houses are drawn over them. The site moves those trees aside when it is prepared (`clearTrees` in builder/curbs.mjs).
const shapes = species.map((name) => (name ? shapeOf(name) : 0)), fresh = new Map();
for (const [lat, lon, tall, kind] of [...listed, ...seen]) { const q = to({ lat, lon }), key = q.join(); if (ours(q) && !fresh.has(key)) fresh.set(key, [...q, withShape(Math.round(tall * 10), shapes[kind])]); }

// The site looks for room among `buildings` only, and most houses here are drawn from `parts`. So a tree that would end up in a house goes to the nearest open ground beside it, or is left out when there is none within 10 m.
const { buildings, parts, roads, decks } = read(`${folder}scene.json`), pairs = (l) => Array.from({ length: l.length >> 1 }, (_, i) => [l[i * 2], l[i * 2 + 1]]), SIZE = 40, houses = new Map(), lanes = new Map();
const put = (grid, [a, b, c, d], item) => { for (let x = Math.floor(a / SIZE); x <= Math.floor(c / SIZE); x++) for (let y = Math.floor(b / SIZE); y <= Math.floor(d / SIZE); y++) { const k = `${x},${y}`; grid.has(k) ? grid.get(k).push(item) : grid.set(k, [item]); } }, at = (grid, [x, y]) => grid.get(`${Math.floor(x / SIZE)},${Math.floor(y / SIZE)}`) ?? [];
// A part that starts more than 3 m up is a bay or a roof, and a tree can stand below it.
const rings = [...buildings.map((b) => pairs(b.slice(2))), ...parts.filter((p) => p[1] <= 6).map((p) => pairs(p.slice(10)))].filter((r) => r.length > 2);
for (const r of rings) put(houses, boxOf(r), r);
for (const [list, step] of [[roads, 2], [decks, 3]]) for (const [w, ...l] of list) for (let i = 0; i + step + 1 < l.length; i += step) { const line = [[l[i], l[i + 1]], [l[i + step], l[i + step + 1]]], [a, b, c, d] = boxOf(line); put(lanes, [a - w, b - w, c + w, d + w], { w, line }); }
const housed = (q) => at(houses, q).some((r) => inside(q, r)), driven = (q) => at(lanes, q).some(({ w, line }) => away(q, nearest(q, line)) < w);
const near = ([a, b, c, d]) => c > x0 - 200 && a < x1 + 200 && d > y0 - 200 && b < y1 + 200, rows = [...fresh.values()];
const drawn = keepOffRoads(rows.map(([x, y, n], i) => [x, y, (n % 1000) / 10, i]), roads.filter((r) => near(boxOf(pairs(r.slice(1))))), decks, buildings.map((b) => ({ ring: pairs(b.slice(2)) })));
const around = []; for (let x = -20; x <= 20; x++) for (let y = -20; y <= 20; y++) if (x || y) around.push([x, y, Math.hypot(x, y)]);
around.sort((a, b) => a[2] - b[2]);
let moved = 0, left = 0;
for (const [x, y, , i] of drawn) {
  if (!housed([x, y])) continue;
  const [u, v, n] = rows[i], spot = around.map(([a, b, d]) => [u + a, v + b, d]).find((q) => q[2] <= 20 && !fresh.has(`${q[0]},${q[1]}`) && !housed(q) && !driven(q));
  fresh.delete(`${u},${v}`);
  if (spot) { fresh.set(`${spot[0]},${spot[1]}`, [spot[0], spot[1], n]); moved++; } else left++;
}

// Trees that the map knows come first in the file, and `mappedTrees` says how many they are.
const file = readFileSync(`${folder}trees.bin`), old = Array.from({ length: file.length / 6 }, (_, i) => [0, 2, 4].map((k) => file.readInt16LE(i * 6 + k))), { mappedTrees } = place.counts;
const stay = (list) => list.filter((t) => !ours(t)), known = [...stay(old.slice(0, mappedTrees)), ...fresh.values()], all = [...known, ...stay(old.slice(mappedTrees))], out = Buffer.alloc(all.length * 6);
all.forEach((t, i) => t.forEach((v, k) => out.writeInt16LE(v, i * 6 + k * 2)));
writeFileSync(`${folder}trees.bin`, out);
writeFileSync(`${folder}place.json`, text.replace(/"trees": \d+/, `"trees": ${all.length}`).replace(/"mappedTrees": \d+/, `"mappedTrees": ${known.length}`));
console.log(`${old.length} trees became ${all.length}. ${fresh.size} stand in Arroios and Penha de França now. ${moved} moved out of a house, and ${left} found no room.`);
