import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { matcher } from "../src/builder/extract.mjs";
import { addGardens } from "../src/builder/gardens.mjs";
import { area, inside, project } from "../src/builder/geo.mjs";
import { GOLF, golfFrom } from "../src/builder/golf.mjs";
import { checkGolf } from "../src/check.mjs";
import { courseGround, flagAt } from "../src/engine/golf.ts";
import { modelGeometry } from "../src/engine/models.ts";
import { pack, unpack } from "../src/engine/pack.ts";

const place = { center: [21.3, -157.8], reach: 1000, wildGrass: false };
const { from } = project(place.center);
const way = (id, golf, line, tags = {}) => ({ type: "way", id, tags: { golf, ...tags }, geometry: line.map(from) });
const box = (x, y, n) => [[x, y], [x + n, y], [x + n, y + n], [x, y + n], [x, y]];
const green = way(1, "green", box(0, 0, 40)), hole = way(2, "hole", [[-200, -40], [10, 10]]);
const pin = { type: "node", id: 3, tags: { golf: "pin" }, ...from([20, 12]) };

test("a mapped pin takes precedence over a hole end, and a route alone can't plant a flag", () => {
  const flags = (items) => golfFrom(items, place).filter(([, k]) => k === "pin");
  assert.deepEqual(flags([hole, green, pin, { ...pin, id: 4, ...from([2050, 1]) }]), [["n3", "pin", 20, 12]]);
  assert.deepEqual(flags([green, hole]), [["w2", "pin", 10, 10]]);
  assert.deepEqual(flags([hole]), []);
  assert.deepEqual(flags([green]), []);
  assert.deepEqual(flags([pin]), [["n3", "pin", 20, 12]]);
  const tee = way(5, "tee", box(-210, -50, 20));
  const start = { ...pin, ...from([-200, -40]) };
  assert.deepEqual(flags([start, tee, hole, green]), [["w2", "pin", 10, 10]]);
  const geometry = modelGeometry([flagAt(20, 12, (x, z) => x + z)], () => 0);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  assert.ok(min.x < 10 && max.x > 10 && min.z < -6 && max.z > -6);
  assert.ok(Math.abs(min.y - 4) < 0.001 && Math.abs(max.y - 6.1) < 0.001);
  geometry.dispose();
});

test("fairways keep holes, join reversed members and stop at the map edge; incomplete rings stay out", () => {
  const ring = box(1950, 0, 100), member = (role, points) => ({ type: "way", role, geometry: points.map(from) });
  const members = [member("outer", ring.slice(0, 3)), member("outer", ring.slice(2).reverse()), member("inner", box(1960, 10, 20))];
  const fairway = { type: "relation", id: 8, tags: { golf: "fairway" }, members };
  const [[id, kind, ...line]] = golfFrom([fairway], place);
  const outline = Array.from({ length: line.length / 2 }, (_, i) => line.slice(i * 2, i * 2 + 2));
  assert.deepEqual([id, kind, area(outline)], ["r8", "fairway", 1150]);
  assert.equal(inside([1970, 20], outline), false);
  assert.ok(outline.every(([x]) => x <= 2000));
  assert.deepEqual(golfFrom([{ ...fairway, members: members.slice(1) }, { ...fairway, members: [...members, member("inner", [[1, 2], [3, 4]])] }], place), []);
  const around = [member("outer", box(-2200, -2200, 4400)), member("inner", box(-2100, -2100, 4200))];
  assert.deepEqual(golfFrom([{ ...fairway, members: around }], place), []);
});

test("the extract selects course features; only sand bunkers and permanent hazards join the shared ground", () => {
  const square = box(0, 0, 12), items = [pin, green, hole, way(4, "tee", square), way(5, "bunker", square),
    way(6, "lateral_water_hazard", square), way(7, "water_hazard", square, { intermittent: "yes" }),
    way(8, "bunker", square, { surface: "grass" }), way(9, "rough", square), way(10, "fairway", square, { area: "no" }),
    way(11, "water_hazard", square, { natural: "scrub" }), way(12, "water_hazard", square, { seasonal: "winter" })];
  const filters = GOLF.map(matcher);
  for (const e of [...items, { type: "relation", tags: { golf: "rough" } }]) assert.ok(filters.some((f) => f.type === e.type && f.test(e.tags)));
  const golf = golfFrom(items, place), scene = { reach: place.reach, golf, water: [], sand: [[1, 2, 3, 4, 5, 6]] };
  assert.deepEqual(checkGolf(scene), []);
  const base = courseGround(scene);
  assert.deepEqual(base.golf.map(([, k]) => k), ["pin", "green", "tee"]);
  assert.deepEqual(base.water, [[0, 0, 12, 0, 12, 12, 0, 12]]);
  assert.deepEqual(base.sand, [...scene.sand, ...base.water]);
  assert.deepEqual(courseGround({ ...scene, water: base.water }).water, base.water);
  assert.equal(courseGround(base), base);
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(base)))), base);
  assert.deepEqual([scene.water.length, scene.sand.length, scene.golf.length], [0, 1, 5]);
  assert.equal(checkGolf({ ...scene, golf: [golf[0], golf[0], ["n2", "pin", 2001, 0], ["w3", "green", 0, 0, 1, 1, 2, 2]] }).length, 3);
});

test("refreshing a course with no other gardens removes stale golf but keeps beaches, ponds and crops", async () => {
  const folder = mkdtempSync(join(tmpdir(), "golf-")), map = join(folder, "scene.json");
  try {
    const scene = { reach: place.reach, water: [[0, 0, 2, 0, 0, 2]], sand: [[0, 0, 3, 0, 0, 3]], fields: [[1, 0, 0, 4, 0, 0, 4]] };
    writeFileSync(join(folder, "place.json"), JSON.stringify(place));
    writeFileSync(map, JSON.stringify(scene));
    const refresh = (items) => addGardens(folder, () => {}, { read: () => items });
    await refresh([green, pin]);
    assert.deepEqual(JSON.parse(readFileSync(map, "utf8")), { ...scene, golf: golfFrom([green, pin], place) });
    assert.ok(!existsSync(join(folder, "gardens.json")));
    await assert.rejects(refresh(Promise.reject(new Error("offline"))), /offline/);
    assert.ok(JSON.parse(readFileSync(map, "utf8")).golf);
    await refresh([]);
    assert.deepEqual(JSON.parse(readFileSync(map, "utf8")), scene);
  } finally { rmSync(folder, { recursive: true }); }
});
