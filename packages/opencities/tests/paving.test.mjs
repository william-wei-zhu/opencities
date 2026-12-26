import assert from "node:assert/strict";
import test from "node:test";
import { Scene } from "three";
import { roadGeometry } from "../src/engine/build.ts";
import { smallMap } from "../src/engine/explore/map.ts";
import { postsOf } from "../src/engine/explore/posts.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { streetsOf, streetView } from "../src/engine/explore/streets.ts";
import { closeGround } from "../src/engine/neighborhood.ts";
import { LIGHT } from "../src/engine/shaders.ts";
import { pack, unpack } from "../src/engine/pack.ts";
import { STYLES } from "../src/engine/styles.ts";

const skin = { uniforms: {}, defines: {} }, ground = (x, z) => x * 0.01 + z * 0.03;
const roads = [[9, -960, 0, 960, 0], [6, -130, 240, 0, 240], [6, 0, 320, 0, 240, 0, 50], [9, 2400, 0, 3200, 0]];

test("the painted road joins bends in half-meter coordinates without an empty triangle at a repeated point", () => {
  const geometry = roadGeometry([[5, 10, -8, 10, -8, 20, -8, 20, -18], [3, -20, 20]]);
  const p = geometry.attributes.position;
  assert.equal(p.count, 12);
  assert.deepEqual([p.getX(0), p.getY(0), p.getZ(0)], [3.5, 0, 6.5]);
  assert.deepEqual([p.getX(2), p.getZ(2)], [11.5, 1.5]);
  assert.deepEqual([p.getX(6), p.getZ(6)], [7.5, 2.5]);
  assert.deepEqual([p.getX(8), p.getZ(8)], [12.5, 10.5]);
  assert.equal(roadGeometry([]).attributes.position.count, 0);
});

test("the close ground draws only once a block, snaps to pixels, keeps islands dry and never changes the whole map", (t) => {
  const before = globalThis.document, drawn = [], transforms = [];
  const pen = {
    resetTransform() {}, beginPath() {}, moveTo() {}, lineTo() {},
    setTransform(...values) { transforms.push(values); },
    fillRect() { drawn.push(this.fillStyle); }, fill() { drawn.push(this.fillStyle); }, stroke() { drawn.push(this.lineWidth); },
  };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  t.after(() => { if (before === undefined) delete globalThis.document; else globalThis.document = before; });
  const look = STYLES["sao-paulo"], water = [[-260, 100, -260, -80, 340, -80], [3000, 80, 3020, 105, 3040, 90]];
  const patch = closeGround({ water, green: [], islands: [[10, 20, 22, 20, 16, 26]], piers: [], roads, stadiums: [] }, [], look, true);
  const { uLocalMap, uLocalFocus, uLocalArea } = patch.uniforms;
  patch.follow(0, 0, 1600);
  assert.equal(uLocalMap.value, null);
  patch.follow(0, 0, 60);
  const tex = uLocalMap.value;
  assert.equal(tex.image.width, 768);
  assert.equal(tex.flipY, false);
  assert.deepEqual(drawn, [look.ground, LIGHT.water, look.green, 18, 12, 12]);
  patch.follow(30, 0, 490);
  assert.ok(uLocalFocus.value.z > 0 && uLocalFocus.value.z < 1);
  assert.equal(transforms.length, 1);
  patch.follow(124.64, -137.19, 90);
  assert.equal(tex, uLocalMap.value);
  assert.equal(transforms.length, 2);
  const [sx, , , sy, dx, dy] = transforms[1];
  assert.ok(sx > 0 && sy === -sx);
  for (const n of [dx, dy]) assert.ok(Math.abs(Math.round(n) - n) < 1e-7);
  assert.ok(Math.abs(uLocalArea.value.x - 124.64) < 0.5);
  patch.follow(500, 900, 1400);
  assert.equal(transforms.length, 2);
  let drops = 0;
  tex.addEventListener("dispose", () => drops++);
  patch.dispose();
  assert.equal(drops, 1);
  assert.equal(uLocalMap.value, null);

  // Without an extra canvas the regular ground must still show through.
  let tries = 0;
  globalThis.document = { createElement: () => ({ getContext() { tries++; return null; } }) };
  const plain = closeGround({}, [], look, false);
  plain.follow(50, 75, 65);
  plain.follow(250, 25, 340);
  assert.equal(tries, 1);
  assert.equal(plain.uniforms.uLocalFocus.value.z, 0);
  assert.equal(plain.uniforms.uLocalMap.value, null);
  plain.dispose();
});

test("the walking map shows a garden's paths and pools instead of a large building", (t) => {
  const blank = () => {}, drawn = [];
  let next, x, dashed;
  const pen = {
    setTransform: blank, fillRect: blank, beginPath: blank, lineTo: blank, closePath: blank,
    setLineDash(line) { dashed = line.length > 0; }, moveTo(at) { x = at; },
    stroke() { drawn.push([dashed ? "dashes" : "path", x]); }, fill() { drawn.push(["area", x]); },
  };
  const out = new Proxy({ createRadialGradient: () => ({ addColorStop: blank }) }, { get: (object, key) => object[key] ?? blank });
  const env = { document: { createElement: () => ({ getContext: () => pen }) }, devicePixelRatio: 1,
    requestAnimationFrame: (fn) => { next = fn; return 1; }, cancelAnimationFrame: blank };
  for (const [key, value] of Object.entries(env)) {
    const before = globalThis[key];
    globalThis[key] = value;
    t.after(() => { if (before === undefined) delete globalThis[key]; else globalThis[key] = before; });
  }
  const canvas = { style: {}, clientWidth: 130, clientHeight: 110, addEventListener: blank, removeEventListener: blank, getContext: () => out };
  const data = { land: [], water: [[2, 0, 6, 0, 6, 6]], roads: [], gardens: { ids: ["r1"], paths: [[3, 4, 0, 4, 30]] },
    walks: [[0, 2, 6, 0, 6, 90], [4, 3, 8, 0, 8, 12]], cycleways: [[2.5, 10, 0, 10, 25]] };
  const wall = (id, x) => ({ id, ring: [{ x, y: 0 }, { x: x + 2, y: 0 }, { x, y: 2 }], low: 0, high: 4 });
  const map = smallMap(canvas, data, [wall("r1", 7), wall("w2", 6)], () => ({}), 1000, { at: { x: 0, z: 0 }, facing: () => 0 });
  next(0);
  assert.deepEqual(drawn, [["area", 1], ["path", 2], ["path", 3], ["dashes", 4], ["path", 5], ["area", 6]]);
  drawn.length = 0;
  map.zoom(5);
  next(performance.now() + 1000);
  assert.deepEqual(drawn, [["area", 1]]);
  map.remove();
});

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

test("the same path and crosswalk follow the ground in orbit and on foot, clear of lane markings", () => {
  const walks = [[0, 2.6, -900, 42, 920, 42], [2, 1.5, -60, 70, 40, 44], [4, 3, 0, -10, 0, 10]];
  const data = pack({ walks, cycleways: [[3, -120, 50, 100, 50]] });
  assert.deepEqual(data.packed, ["cycleways", "walks"]);
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(data))).walks, walks);
  const map = new Scene(), walking = new Scene(), road = [[11, -120, 0, 120, 0]];
  const patch = streetView(map, road, [], ground, skin, undefined, walks, 720);
  const local = streetsOf(walking, road, [], ground, skin, false, undefined, walks);
  patch.follow(0, 0, 430);
  local.follow(0, 0);
  assert.equal(skin.defines.WALKS, undefined);
  const [, asphalt, path, zebra] = map.children;
  assert.ok(path.material.defines.WALKS);
  assert.ok(path.renderOrder < asphalt.renderOrder && asphalt.renderOrder < zebra.renderOrder);
  assert.equal(asphalt.material.uniforms.uWalk.value, 0);
  assert.equal(path.material.uniforms.uWalk.value, 3);
  assert.equal(zebra.material.uniforms.uWalk.value, 4);
  const gap = asphalt.geometry.attributes.aRoad;
  assert.ok(Array.from({ length: gap.count }, (_, i) => gap.getY(i)).some((n) => n < 0));
  assert.ok(gap.getY(0) > 7);
  const finish = path.geometry.attributes.aRoad;
  assert.equal(finish.getY(0), 0);
  assert.equal(finish.getY(finish.count - 1), 2);
  const marks = zebra.geometry.attributes.aRoad, pos = zebra.geometry.attributes.position;
  assert.equal(marks.getY(0), 10);
  assert.equal(marks.getZ(0), 1.5);
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getY(i) - ground(pos.getX(i), pos.getZ(i)) - 0.03) < 1e-6);
  assert.deepEqual(pos.array, walking.children[3].geometry.attributes.position.array);
  patch.follow(0, 0, 740);
  assert.ok(map.children.every((m) => !m.visible));
  patch.follow(1500, 0, 250);
  assert.equal(path.geometry.index.count + zebra.geometry.index.count, 0);
  for (const view of [patch, local]) view.dispose();
  assert.equal(map.children.length + walking.children.length, 0);
});
