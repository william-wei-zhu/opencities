import assert from "node:assert/strict";
import test from "node:test";
import { Scene } from "three";
import { streetsOf, streetView } from "../src/engine/explore/streets.ts";
import { STYLES } from "../src/engine/styles.ts";

const skin = { uniforms: {}, defines: {} }, ground = (x, z) => x * 0.01 + z * 0.03;
const roads = [[9, -960, 0, 960, 0], [6, -130, 240, 0, 240], [6, 0, 320, 0, 240, 0, 50], [9, 2400, 0, 3200, 0]];

test("close streets keep the walking geometry, including a road with both ends outside the view", () => {
  const map = new Scene(), walking = new Scene(), lawns = [[-200, 180, 50, 180, 50, 380, -200, 380]];
  const patch = streetView(map, roads, lawns, ground, skin), local = streetsOf(walking, roads, lawns, ground, skin);
  patch.follow(0, -25, 130);
  local.follow(0, -25);
  const [side, road] = map.children;
  assert.ok(road.geometry.index.count > 0);
  assert.ok(side.geometry.index.count > 0);
  for (const [i, m] of map.children.entries()) {
    for (const key of ["position", "aRoad"]) assert.deepEqual(m.geometry.attributes[key].array, walking.children[i].geometry.attributes[key].array);
    assert.deepEqual(m.geometry.index.array, walking.children[i].geometry.index.array);
  }
  assert.equal(road.material.uniforms.uPaving.value.z, 1);
  assert.equal(walking.children[1].material.uniforms.uPaving, undefined);
  assert.equal(skin.uniforms.uPaving, undefined);
  local.dispose();
  patch.dispose();
  assert.equal(map.children.length + walking.children.length, 0);
});

test("street detail is opt-in, fades at a distance and releases the old geometry on a long pan", () => {
  assert.ok(STYLES["sao-paulo"].paving);
  assert.ok(!STYLES.city.paving);
  const map = new Scene(), patch = streetView(map, roads, [], ground, skin);
  patch.follow(0, 0, 90);
  const road = map.children[1], before = road.geometry;
  let dropped = 0;
  before.addEventListener("dispose", () => dropped++);
  patch.follow(10, 0, 307);
  assert.equal(road.geometry, before);
  const fade = road.material.uniforms.uPaving.value.z;
  assert.ok(fade > 0 && fade < 1);
  patch.follow(10, 0, 600);
  assert.ok(map.children.every((mesh) => !mesh.visible));
  patch.follow(1400, 0, 90);
  assert.equal(dropped, 1);
  assert.ok(road.visible && road.geometry.attributes.position.getX(0) > 1100);
  patch.dispose();
});
