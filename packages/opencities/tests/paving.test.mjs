import assert from "node:assert/strict";
import test from "node:test";
import { Scene } from "three";
import { postsOf } from "../src/engine/explore/posts.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { streetsOf, streetView } from "../src/engine/explore/streets.ts";
import { pack, unpack } from "../src/engine/pack.ts";
import { STYLES } from "../src/engine/styles.ts";

const skin = { uniforms: {}, defines: {} }, ground = (x, z) => x * 0.01 + z * 0.03;
const roads = [[9, -960, 0, 960, 0], [6, -130, 240, 0, 240], [6, 0, 320, 0, 240, 0, 50], [9, 2400, 0, 3200, 0]];

test("lamps and traffic lights leave the cycle track clear without losing the opposite sidewalk", () => {
  const streets = roadsOf([[12, -400, 0, 400, 0], [12, 0, -400, 0, 400]]);
  const tracks = roadsOf([[4, -400, -15, 400, -15]]);
  const world = { ground: () => 0, floor: () => 0, push: () => false };
  const lamps = [[30, 8, 6, 12], [30, 8, -6, 12]];
  const test = (bikes) => {
    let solids, dark;
    const posts = postsOf(new Scene(), streets, world, {}, lamps, (d) => dark = d, false, (s) => solids = s, false, bikes);
    posts.follow(0, 0, 0);
    const result = { solids, dark };
    posts.dispose();
    return result;
  };
  const before = test(), after = test(tracks);
  assert.deepEqual(after.dark, new Set([0]));
  assert.ok(before.solids.some((s) => s.tall === 4.4 && tracks.edge(s.x, s.z) < 0));
  assert.ok(after.solids.some((s) => s.tall === 8 && s.z < 0));
  assert.deepEqual(after.solids, before.solids.filter((s) => tracks.edge(s.x, s.z) >= 0.35));
});

test("a separate cycle track keeps its width in the download, close view and walking view", () => {
  const cycleways = [[4, -110, 60, 0, 60], [1.5, 0, 60, 100, 50]];
  const data = pack({ cycleways });
  assert.deepEqual(data.packed, ["cycleways"]);
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(data))).cycleways, cycleways);
  const map = new Scene(), walking = new Scene(), none = new Scene();
  const patch = streetView(map, [], [], ground, skin, cycleways), local = streetsOf(walking, [], [], ground, skin, false, cycleways);
  const plain = streetView(none, [], [], ground, skin);
  patch.follow(0, 0, 90);
  local.follow(0, 0);
  assert.equal(none.children.length, 2);
  const [side, road, track] = map.children;
  assert.equal(road.geometry.index.count + side.geometry.index.count, 0);
  assert.ok(track.geometry.index.count > 0);
  assert.deepEqual(track.geometry.attributes.position.array, walking.children[2].geometry.attributes.position.array);
  const marks = track.geometry.attributes.aRoad;
  assert.equal(marks.getZ(0), 2);
  assert.equal(marks.getZ(marks.count - 1), 0.75);
  patch.follow(2000, 0, 95);
  assert.equal(track.geometry.index.count, 0);
  for (const view of [plain, patch, local]) view.dispose();
  for (const scene of [map, walking, none]) assert.equal(scene.children.length, 0);
});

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
