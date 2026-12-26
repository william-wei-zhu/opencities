import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import * as THREE from "three";
import { buildDetail, leavesOf, treeGeometry, treeGroups } from "../src/engine/detail.ts";
import { sceneryStream } from "../src/engine/scenery.ts";

test("tree groups keep the original row numbers and split correctly on both axes", () => {
  const list = new Int16Array([0, 0, 140, -2, 1, 165, 20, -20, 130, -2, -1, 200, 5, 1, 110, 11111, 4422, 192]);
  const inner = [
    { cx: 400, cz: 400, rows: [0, 6] },
    { cx: -400, cz: -400, rows: [3] },
    { cx: -400, cz: 400, rows: [9] },
    { cx: 400, cz: -400, rows: [12] },
  ];
  assert.deepEqual(treeGroups(list, [[0, 0]]), inner);
  assert.deepEqual(treeGroups(list), [...inner, { cx: 5200, cz: -2000, rows: [15] }]);
  assert.deepEqual(treeGroups(list, [[5600, -2200]]), treeGroups(list).slice(-1));
});

test("a phone keeps distant trees when asked and can leave a place between batches", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => { delete globalThis.matchMedia; });
  const list = new Int16Array(20001 * 3);
  list.set([13700, 20, 150], 20000 * 3);
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, arrayBuffer: () => list.buffer }));
  const renderer = { xr: {}, capabilities: { maxTextureSize: 128 }, getRenderTarget() {}, setRenderTarget() {}, clear() {}, render() {} };
  for (const mode of ["limited", "leave", "stay"]) {
    const scene = new THREE.Scene(), light = { uSun: { value: new THREE.Vector3(0.1, 1, 0) } };
    const forest = buildDetail({ base: "", photos: null, allTrees: mode !== "limited" }, scene, () => [], light,
      () => 0, false, (_, g) => new THREE.Mesh(g));
    let ready = 0;
    forest.load(renderer, () => { ready++; });
    await setImmediate();
    if (mode === "limited") assert.equal(ready, 1);
    else {
      assert.equal(ready, 0);
      forest.follow(new THREE.Vector3());
      assert.ok(scene.children.every((tree) => !tree.visible));
      if (mode === "leave") forest.dispose();
      t.mock.timers.tick(1);
      await setImmediate();
    }
    forest.follow(new THREE.Vector3(6850, 0, -10));
    assert.equal(scene.children.some((tree) => tree.visible), mode === "stay");
    assert.equal(ready, mode === "leave" ? 0 : 1);
    if (mode === "leave") assert.equal(forest.trees(), null);
    else forest.dispose();
  }
});

test("spreading crowns have forks without adding triangles and a trunk in the distant shadow", () => {
  const broad = treeGeometry(true, false, true), round = treeGeometry(true), simple = treeGeometry(false, false, true);
  assert.ok(broad.attributes.position.count <= round.attributes.position.count);
  assert.ok(broad.attributes.position.count - leavesOf(broad) > round.attributes.position.count - leavesOf(round));
  for (const tree of [broad, simple]) {
    tree.computeBoundingBox();
    const { min, max } = tree.boundingBox;
    assert.ok(min.y <= 0 && min.y > -0.02 && max.y > 0.97 && max.y < 1.04);
    assert.ok(max.x - min.x > 0.75 && max.z - min.z > 0.70);
    assert.ok(tree.attributes.normal.array.every(Number.isFinite));
  }
  const end = leavesOf(simple), { aLeaf } = simple.attributes;
  assert.ok(aLeaf.count > end && aLeaf.array.slice(0, end).every(Boolean));
  assert.ok(aLeaf.array.slice(end).every((n) => n === 0));
});

test("a long walk moves just the close shadows, reuses both maps and skips blocks outside the light", (t) => {
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => { delete globalThis.matchMedia; });
  t.mock.method(globalThis, "fetch", async () => new Response(new Int16Array()));
  const blocks = [0, 3000].map((x) => {
    const box = new THREE.BoxGeometry(10, 10, 10).translate(x, 5, 0);
    box.computeBoundingBox();
    return box;
  });
  const seen = [], renderer = {
    xr: {}, capabilities: { maxTextureSize: 128 }, getRenderTarget() {}, setRenderTarget() {}, clear() {},
    render(only, camera) { seen.push([camera.right, camera.position.x, only.children.map((c) => blocks.indexOf(c.geometry))]); },
  };
  const detail = buildDetail({ base: "", photos: null }, new THREE.Scene(), () => blocks,
    { uSun: { value: new THREE.Vector3(0, 1, 0) } }, () => 0, true, (_, g) => new THREE.Mesh(g));
  detail.load(renderer, () => {});
  const near = [1100, 0, [0]], wide = [6300, 0, [0, 1]], away = [1100, 3000, [1]];
  const { uSunMap, uWideMap, uWideView } = detail.uniforms;
  const local = uSunMap.value, city = uWideMap.value, view = uWideView.value.clone();
  const here = new THREE.Vector3(3080, 0, 0);
  detail.follow(here);
  detail.follow(here, here, 1300, 0, true);
  assert.deepEqual(seen, [near, wide]);
  detail.follow(here, here, 20, 0, true);
  here.x += 250;
  detail.follow(here, here, 20, 0, true);
  assert.deepEqual(seen, [near, wide, away]);
  detail.shade();
  assert.equal(uSunMap.value, local);
  assert.equal(uWideMap.value, city);
  assert.ok(uWideView.value.equals(view));
  detail.dispose();
  detail.follow(new THREE.Vector3(), undefined, 0, 0, true);
  assert.deepEqual(seen, [near, wide, away, away, wide]);
});

test("scenery pins a destination without releasing live trees, retries failed cells, and cleans up on close", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const near = "tree_0_0", far = "tree_10_0", pending = "tree_20_0";
  const calls = new Map(), removed = [];
  let cancelled = false;
  t.mock.method(globalThis, "fetch", async (url, { signal }) => {
    const key = url.slice(url.lastIndexOf("/") + 1, -4);
    const count = (calls.get(key) ?? 0) + 1;
    calls.set(key, count);
    if (key === pending) return new Promise((_, reject) => signal.addEventListener("abort", () => {
      cancelled = true;
      reject(signal.reason);
    }, { once: true }));
    if (key === far && count <= 3) return new Response(null, { status: 503 });
    const x = Number(key.split("_")[1]);
    return new Response(new Int16Array([800 * x + 2, -2, 100]));
  });
  const scenery = sceneryStream("/place", { made: "test", trees: { [near]: 6, [far]: 6, [pending]: 6 }, photos: null }, null, true,
    (rows) => () => removed.push(rows[0]), () => {});
  let wake = () => {};
  const until = (ready) => new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error("Scenery did not reach the expected state")), 3000);
    wake = () => { if (ready()) { clearTimeout(deadline); resolve(); } };
    wake();
  });
  try {
    const home = { x: 200, z: 200 }, elsewhere = { x: 4200, z: 200 };
    scenery.follow(home, home, 60);
    scenery.start(() => wake());
    await until(() => scenery.status().active.includes(near));
    const original = scenery.trees();
    assert.equal(scenery.trees(), original);
    assert.equal(scenery.treesReady(elsewhere.x, elsewhere.z), false);
    await setImmediate();
    for (const wait of [1000, 3000]) {
      assert.equal(scenery.treesFailed(elsewhere.x, elsewhere.z), false);
      t.mock.timers.tick(wait);
      await setImmediate();
    }
    assert.equal(scenery.treesFailed(elsewhere.x, elsewhere.z), true);
    assert.equal(calls.get(far), 3);
    assert.equal(scenery.trees(), original);
    assert.deepEqual(scenery.status().active, [near]);
    scenery.cancelTreesPrep();
    assert.deepEqual(scenery.status().failed, []);
    assert.equal(scenery.retry(), true);
    await setImmediate();
    assert.equal(calls.get(far), 3);
    assert.equal(scenery.treesReady(elsewhere.x, elsewhere.z), false);
    await until(() => scenery.status().active.includes(far));
    assert.equal(scenery.treesReady(elsewhere.x, elsewhere.z), true);
    assert.notEqual(scenery.trees(), original);
    scenery.cancelTreesPrep();
    scenery.cancelTreesPrep();
    assert.deepEqual(removed, [8002]);
    assert.equal(scenery.treesReady(8200, 200), false);
    await until(() => scenery.status().pending.includes(pending));
    await Promise.resolve();
    scenery.dispose();
    assert.equal(cancelled, true);
    assert.deepEqual(removed, [8002, 2]);
    assert.equal(scenery.trees().length, 0);
  } finally {
    scenery.dispose();
  }
});

test("aerial scenery requests tiny coverage and local tiles, reuses its atlas, and releases textures", async (t) => {
  const requests = [], draws = [], wide = new Map();
  let closed = 0, wake = () => {};
  globalThis.document = { createElement() { return { getContext: () => ({ drawImage: (_image, ...args) => draws.push(args) }) }; } };
  globalThis.createImageBitmap = async (blob) => {
    const size = (await blob.text()).includes("-first") ? 512 : 260;
    return { width: size, height: size, close() { closed++; } };
  };
  t.after(() => { delete globalThis.document; delete globalThis.createImageBitmap; });
  t.mock.method(globalThis, "fetch", async (url) => { requests.push(url); return new Response(url); });
  const scenery = sceneryStream("/place", { made: "test", trees: {}, photos: [8, 4, 8] }, [600, 1380, 3150], true,
    () => () => {}, (band, texture) => { if (texture) wide.set(band, texture); else wide.delete(band); });
  const untilLocal = () => new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error("Aerial tiles did not settle")), 3000);
    wake = () => {
      const status = scenery.status();
      if (!status.pending.length && status.active.some((key) => key.startsWith("photo_"))) {
        clearTimeout(deadline);
        resolve();
      }
    };
    wake();
  });
  try {
    const atlas = scenery.uniforms.uPhotoAtlas.value, lookup = scenery.uniforms.uPhotoLookup.value;
    let released = 0;
    atlas.addEventListener("dispose", () => released++);
    lookup.addEventListener("dispose", () => released++);
    scenery.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
    scenery.start(() => wake());
    await untilLocal();
    const first = [...scenery.status().active];
    assert.equal(wide.size, 3);
    assert.ok(first.length < 20);
    assert.ok(requests.every((url) => /-first\.webp$|\/scenery-test\/photo_\d+_\d+_\d+\.webp$/.test(url)));
    scenery.follow({ x: 2200, z: 2200 }, { x: 2200, z: 2200 }, 60);
    await untilLocal();
    assert.ok(first.some((key) => !scenery.status().active.includes(key)));
    assert.equal(scenery.uniforms.uPhotoAtlas.value, atlas);
    assert.equal(draws.length, closed);
    const version = atlas.version;
    scenery.restore();
    assert.ok(atlas.version > version);
    scenery.dispose();
    assert.equal(released, 2);
    assert.equal(wide.size, 0);
  } finally {
    if (scenery.status().active.length || scenery.status().pending.length) scenery.dispose();
  }
});
