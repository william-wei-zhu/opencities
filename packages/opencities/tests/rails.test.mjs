import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRails, carShape, lineOf } from "../src/engine/rails.ts";
import { timeline } from "../src/engine/timetable.ts";
import { checkRails } from "../src/check.mjs";

const near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) < by, `${a} isn't ${b}`);
// A straight track 1 km to the east, with a tunnel in its middle and a stop at 300 m.
const small = () => ({
  period: 120, cars: { end: { long: 20, paint: ["#ffffff", "#2b8fd0", "#1f4f9e", "#c9ced2"], nose: 2 } }, trains: { short: { cars: ["end", "-end"], speed: 20 } },
  tracks: [[0, 0, 0, 0, 10000, 0, 0], [2, 0, 500, 100, 1000, 0, 0]], platforms: [[2500, 20, 8, 1000, 0, 0, 0, 40, 0, -1000, 0, 0]], roofs: [[2500, 20, 50, 1000, 0, 0, 0, 40, 0, -1000, 0, 0]], masts: [100, 30, 0, 0],
  routes: [{ name: "a", line: [0, 0, 0, 10000, 0, 0], long: 1000, speed: 20, stops: [[300, 30]], hidden: [[500, 700]] }], trips: [[0, "short", 0]],
});
const build = (data) => buildRails(data, () => 0, { defines: {}, uniforms: {} }, async () => {});

test("a train slows down for its stop, waits there with its middle at the platform's, and leaves the map", () => {
  const { total, at } = timeline({ long: 1000, stops: [[300, 30]] }, 40, 20);
  near(at(0), 0); near(at(total), 1040);
  let still = 0;
  for (let t = 0; t < total; t += 0.5) { const v = (at(t + 0.5) - at(t)) / 0.5; assert.ok(v >= -1e-6 && v <= 20.001); if (v < 1e-6) { still += 0.5; near(at(t), 320); } }
  near(still, 30, 1);
});
test("a train starts and ends at the buffers of a terminus", () => {
  const { total, at } = timeline({ long: 1000, stops: [], starts: true, ends: true }, 40, 20);
  near(at(0), 40); near(at(total), 1000); assert.ok(at(1) - at(0) < 1);
});
test("lines are read as changes in decimeters, with north toward -z", () => assert.deepEqual(lineOf([10, 20, 30, 10, 0, -10]).map(({ x, y, z }) => [x, y, z]), [[1, 3, -2], [2, 2, -2]]));
test("a car has its length, and its nose is in front", () => {
  const p = carShape({ long: 26, nose: 6, paint: [] }).attributes.position.array; let front = 0, back = 0, wide = 0;
  for (let i = 0; i < p.length; i += 3) { front = Math.max(front, p[i + 2]); back = Math.min(back, p[i + 2]); if (p[i + 2] > 12.99) wide = Math.max(wide, p[i]); }
  near(front, 13); near(back, -13); assert.ok(wide < 1);
});
test("trains move with the clock, and nothing shows inside a tunnel", async () => {
  const rails = await build(small()), where = (t) => { rails.clock(t); return rails.trains.map((q) => q.x); }, { at } = timeline(small().routes[0], 41.2, 20);
  near(where(30)[0], at(30) - 30.6);
  for (let t = 0; t < 120; t += 1) for (const x of where(t)) assert.ok(x < 514 || x > 686, `a car shows at ${x} m`);
  assert.deepEqual(where(10), where(10 + 120));
  rails.clock(0); rails.update(5); near(rails.clock(), 5);
  rails.dispose();
});
test("Warsaw's railways pass the check, and mistakes are named", () => {
  const warsaw = JSON.parse(readFileSync(new URL("../../../places/pl/warsaw/rails.json", import.meta.url), "utf8"));
  assert.deepEqual(checkRails(warsaw), []); assert.deepEqual(checkRails(small()), []);
  assert.match(checkRails({ tracks: [[7, 1, 2, 3]] })[0], /tracks must be/);
  assert.match(checkRails({ ...small(), trips: [[4, "short", 0]] })[0], /a trip needs/);
  assert.match(checkRails({ ...small(), trains: { short: { cars: ["none"], speed: 20 } } })[0], /train short/);
});
test("no two trains in Warsaw are ever in the same place", async () => {
  const rails = await build(JSON.parse(readFileSync(new URL("../../../places/pl/warsaw/rails.json", import.meta.url), "utf8")));
  for (let t = 0; t < 420; t += 3) { rails.clock(t); const all = rails.trains; for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const [a, b] = [all[i], all[j]], d = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(d > 2.5 || Math.abs(a.y - b.y) > 3, `${a.name} and ${b.name} meet at ${t} s, ${a.x}, ${a.z}`); } }
  rails.dispose();
});
