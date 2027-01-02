import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { groundFrom } from "../../packages/opencities/src/builder/bridges.mjs";
import { project } from "../../packages/opencities/src/builder/geo.mjs";

const folder = new URL("../../places/au/forest-lake/", import.meta.url);
const read = (name) => readFileSync(new URL(name, folder));
const place = JSON.parse(read("place.json"));
const scene = JSON.parse(read("scene.json"));
const plan = project(place.center);

test("Forest Lake stays level across the main basin and the stage has a floor", () => {
  const ground = groundFrom(scene.hills, true);
  for (const [lat, lon] of [[-27.621, 152.965], [-27.6225, 152.965], [-27.6234, 152.9646]]) {
    const height = ground(plan.exact({ lat, lon })) + scene.hills.low;
    assert.ok(Math.abs(height - 36.5) < 0.05, `water at ${lat}, ${lon} is ${height} m AHD`);
  }
  const [x, y] = plan.exact({ lat: -27.620325, lon: 152.96637 });
  assert.ok(scene.floors.some(([, a, b, , c, d]) => Math.hypot((a + c) / 2 - x, (b + d) / 2 - y) < 1));
});

test("the covered seating and central aisle are clear of tree trunks", () => {
  const trees = read("trees.bin");
  const [east, north] = plan.exact({ lat: -27.622302, lon: 152.96649 });
  const angle = 50.72 * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (let i = 0; i < trees.length; i += 6) {
    const x = (trees.readInt16LE(i) - east) / 2, y = (trees.readInt16LE(i + 2) - north) / 2;
    if (Math.abs(x) > 25 || Math.abs(y) > 25) continue;
    const across = x * cos + y * sin, back = 22 + x * sin - y * cos;
    const radius = Math.hypot(across, back);
    if (radius > 11 && radius < 25) assert.ok(Math.abs(Math.atan2(across, back)) > 40 * Math.PI / 180);
  }
  assert.equal(trees.length, place.counts.trees * 6);
});

test("the shopping centre has solid shopfronts while the park venues stay open", () => {
  const byId = (id) => scene.models.find((m) => m.id === id);
  const centre = byId("w13914944");
  assert.ok(!centre.open && centre.houses?.some(([id]) => id === centre.id));
  assert.ok(byId("w113683463").open && byId("r2717198").open);
});
