// Every tree that OpenStreetMap has in Warsaw. The map was built with only the 40,000 that were mapped first, so whole streets and estates stood bare.
// Adds the missing ones to trees.bin, takes away the typical trees that stood in their place, and leaves the trees that were already there.
// Then the areas with trees measured one by one take theirs back: the Saxon Garden, Centrum, the Zoo, the Vistula Boulevards and Łazienki.
// Run with: node site/scripts/art/warsaw-trees.mjs, from the main folder. It asks OpenStreetMap's query service once.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { boxOf, insideOf, project } from "../../../packages/opencities/src/builder/geo.mjs";
import { overpass, RECENT } from "../../../packages/opencities/src/builder/net.mjs";
import { halfOf, treeHeight } from "../../../packages/opencities/src/builder/scene.mjs";

const folder = new URL("../../../places/pl/warsaw/", import.meta.url).pathname, json = (f) => JSON.parse(readFileSync(folder + f, "utf8"));
const place = json("place.json"), scene = json("scene.json"), p = project(place.center), h = halfOf(place.reach) * 2;
const [a, b] = [p.from([-h, -h]), p.from([h, h])], box = [a.lat, a.lon, b.lat, b.lon].map((n) => n.toFixed(5)).join(",");
const mapped = (await overpass(`[out:json][timeout:180][maxsize:1000000000];node["natural"="tree"](${box});out body;`, { maxAge: RECENT }))
  .map((e) => [...p.to(e), Math.round(treeHeight(e) * 10)]).filter((q) => Math.max(Math.abs(q[0]), Math.abs(q[1])) <= h);

const file = `${folder}trees.bin`, bytes = readFileSync(file), list = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
// Squares of 3 m, so a tree that was measured or moved a little isn't planted twice.
const near = ([x, y]) => `${Math.round(x / 6)},${Math.round(y / 6)}`, has = new Set(), onMap = new Set(mapped.map((q) => `${q[0]},${q[1]}`));
for (let i = 0; i < list.length; i += 3) if (onMap.has(`${list[i]},${list[i + 1]}`)) has.add(near([list[i], list[i + 1]]));

// The new trees by squares of 32 m, to find the few that the map has inside a building or on the lanes of a street.
const missing = mapped.filter((q) => !has.has(near(q))), squares = new Map(), wrong = new Set(), at = (x, y) => squares.get(`${x},${y}`) ?? [];
for (const q of missing) { const k = `${q[0] >> 6},${q[1] >> 6}`; squares.set(k, [...at(...k.split(",")), q]); }
const around = ([x0, y0, x1, y1], test) => { for (let x = x0 >> 6; x <= x1 >> 6; x++) for (let y = y0 >> 6; y <= y1 >> 6; y++) for (const q of at(x, y)) if (test(q)) wrong.add(q); };
const pairs = (l) => Array.from({ length: l.length >> 1 }, (_, i) => [l[i * 2], l[i * 2 + 1]]);
for (const [, , ...l] of scene.buildings) { const ring = pairs(l.filter(Number.isFinite)); if (ring.length > 2) around(boxOf(ring), insideOf(ring)); }
for (const [w, ...l] of scene.roads) if (w > 3) for (let i = 0; i + 3 < l.length; i += 2) {
  const [ax, ay, bx, by] = l.slice(i, i + 4), dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy || 1;
  around([Math.min(ax, bx) - w, Math.min(ay, by) - w, Math.max(ax, bx) + w, Math.max(ay, by) + w], ([x, y]) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)); return Math.hypot(x - ax - t * dx, y - ay - t * dy) < w - 1; });
}
const added = missing.filter((q) => !wrong.has(q));

// A typical tree gives way to a real one within the 6 m that npm run new keeps free around it.
const spot = (x, y) => `${Math.round(x / 12)},${Math.round(y / 12)}`, taken = new Set(added.map(([x, y]) => spot(x, y))), kept = [];
for (let i = 0; i < list.length; i += 3) if (onMap.has(`${list[i]},${list[i + 1]}`) || !taken.has(spot(list[i], list[i + 1]))) kept.push(list[i], list[i + 1], list[i + 2]);
writeFileSync(file, Buffer.from(Int16Array.from([...kept, ...added.flat()]).buffer));
console.log(`Trees: ${mapped.length} on the map, ${added.length} added, ${wrong.size} left out in buildings and on streets, ${list.length / 3 - kept.length / 3} typical ones taken away, ${kept.length / 3 + added.length} in all`);
for (const own of ["saski", "centrum", "zoo", "vistula-boulevards", "lazienki"]) { const f = new URL(`${own}.mjs`, import.meta.url).pathname; if (existsSync(f)) execFileSync(process.execPath, ["--no-warnings", f, "trees"], { stdio: "inherit" }); }

const total = readFileSync(file).length / 6;
const text = readFileSync(`${folder}place.json`, "utf8").replace(/"trees": \d+/, `"trees": ${total}`).replace(/"mappedTrees": \d+/, `"mappedTrees": ${mapped.length}`);
writeFileSync(`${folder}place.json`, text);
