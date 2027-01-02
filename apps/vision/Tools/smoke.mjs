// Manual integration check. No map checkout or headset required.
import assert from "node:assert/strict";
import { Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bake } from "../../../packages/opencities/spatial/bake.ts";
import * as engine from "../../../packages/opencities/headless/engine.mjs";

const rails = {
  tracks: [[1, 9, -86, 90, -4, 48, 0, -7, 96, -4], [2, -200, 200, 80, 400, 0, 0],
    [1, -600, -400, -40, 1200, 0, 0]],
  platforms: [[-50, -200, 15, 100, 0, 0, 0, -40, 0, -100, 0, 0]],
  period: 600, cars: {}, trains: {}, routes: [], trips: [],
};
const files = new Map();
const manifest = await bake({
  place: { id: "us/test", center: [0, 0], reach: 80, style: "city", sources: [] },
  scene: {
    hills: { half: 80, across: 9, low: 13, steps: Array.from({ length: 81 }, (_, i) => !i ? 0 : i % 9 ? 2 : -16) },
    buildings: [["w1", 20, 0, -10, 1, -10, 1, 10, 0, 10]],
    stadiums: [], roads: [[14, -130, 60, 130, 60]], green: [], water: [], land: [],
  },
  edits: { buildings: {}, businesses: [] }, facts: {}, trees: new Int16Array(), assets: new Map(),
  engineInput: name => name === "rails.json" ? JSON.stringify(rails) : undefined,
}, (file, data) => files.set(file, data), ["district", "street"]);

for (const tier of ["district", "street"]) {
  const meshes = [];
  for (const tile of manifest.tiles.filter(t => t.tier === tier)) {
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(files.get(tile.file)).buffer, "");
    scene.updateMatrixWorld();
    scene.traverse(m => { if (m.isMesh) meshes.push(m); });
  }
  // The cutting crosses the tile boundary at x = 0. Terrain rises 1 m per 100 m.
  for (const x of [-13, 0, 13]) {
    const down = z => new Raycaster(new Vector3(x, 10, z), new Vector3(0, -1, 0)).intersectObjects(meshes)[0];
    const bed = down(40), beside = down(47);
    assert.equal(bed.object.name, "bridges", `${tier}: terrain hides the bed`);
    assert.ok(Math.abs(bed.point.y + 4.2) < .05);
    assert.equal(beside.object.name, "ground");
    assert.ok(Math.abs(beside.point.y - (.8 + .01 * x)) < .01);
  }
  const wall = new Raycaster(new Vector3(13, -2, 40), new Vector3(0, 0, 1)).intersectObjects(meshes)[0];
  assert.equal(wall.object.name, "bridges");
}
const assets = new Map(manifest.engine.map(({ path, file }) => [path, files.get(file).toString()]));
globalThis.asset = path => assets.get(path);
try {
  const first = await engine.start(manifest.place, "movers-static");
  assert.equal(first.mode, "movers-static");
  assert.ok(first.spawn.some(item => item.kind === "car"));
  assert.notDeepEqual(engine.step(.05).poses, first.poses);
  assert.ok(engine.sweep({ x: -5, y: 2, z: 0 }, { x: 5, y: 2, z: 0 }).hit);
} finally {
  engine.dispose();
  delete globalThis.asset;
}
