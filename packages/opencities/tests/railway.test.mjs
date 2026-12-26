import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Scene, Vector3 } from "three";
import { platformOffset, railwayOf } from "../src/builder/railway.mjs";
import { worldOf } from "../src/engine/explore/collide.ts";
import { groundOf } from "../src/engine/hills.ts";
import { besideTrain, railwayOf as draw } from "../src/engine/trains.ts";
import { cars, carriage, GAP, serviceOf, trackOf, TRAIN, WIDTH } from "../src/engine/train-path.ts";

const { hills, railway } = JSON.parse(readFileSync(new URL("../../../places/br/sao-paulo/scene.json", import.meta.url)));
const ground = groundOf(hills), paths = railway.tracks.map(trackOf);

test("a missing track does not get replaced by a fictitious one", () => {
  const name = "Line", rail = (lon) => ({
    type: "way", tags: { railway: "rail", name }, geometry: [{ lon, lat: -0.006 }, { lon, lat: 0.006 }],
  });
  const make = (ways) => railwayOf(ways, [0, 0], 650, { name });
  assert.equal(make([rail(0)]), null);
  const { tracks } = make([rail(0), rail(0.000025)]);
  const [a, b] = tracks.map(trackOf);
  const p = a.point(500), q = b.at(500);
  assert.ok((q.x - p.x) * p.dz > WIDTH);
  assert.ok(p.dz * b.point(500).dz < 0);
});

test("the two services brake, stop with doors open on each island, then leave with them closed", () => {
  assert.equal(TRAIN, 168.52);
  assert.equal(cars.length, 8);
  for (let i = 1; i < cars.length; i++) {
    const a = cars[i - 1], b = cars[i];
    assert.ok(Math.abs(a.shift - b.shift - (a.length + b.length) / 2 - GAP) < 0.001);
  }
  for (const [i, path] of paths.entries()) {
    const service = serviceOf(path, railway.stations.map((s) => s[i + 1]));
    assert.equal(service.legs.length, 8);
    for (const leg of service.legs.slice(1)) {
      for (const t of [leg.from - 1, leg.depart + 1]) assert.equal(service.at(t).open, 0);
      assert.deepEqual(service.at(leg.from + 5), { distance: leg.a, open: 1 });
      assert.ok(Math.abs(service.at(leg.from - 0.1).distance - leg.a) < 0.01);
      assert.ok(Math.abs(service.at(leg.depart + 0.1).distance - leg.a) < 0.01);
    }
    for (let t = 0; t < service.duration - service.headway; t++) {
      assert.ok(service.at(t + service.headway).distance - service.at(t).distance > TRAIN);
    }
  }
});

test("all 14 platform edges clear the cars through bends and the floor stays level", () => {
  for (const [i, track] of paths.entries()) for (const st of railway.stations) {
    const stop = st[i + 1], p = track.at(stop), y = ground(p.x, p.z);
    for (let d = -90; d <= 90; d += 5) {
      const at = stop + d, point = track.point(at), offset = platformOffset(track, at);
      assert.ok(Math.abs(ground(point.x, point.z) - y) < 0.02);
      for (let end = -10.85; end <= 10.85; end += 0.25) {
        const q = carriage(track, at - end, ground);
        const sweep = (q.x + q.dx * end - point.x) * point.dz - (q.z + q.dz * end - point.z) * point.dx;
        assert.ok(offset - sweep - WIDTH / 2 > 0.06);
      }
    }
  }
});

test("people step clear of trains on the bed but can cross above", () => {
  const car = { ...carriage(paths[0], 2100, ground), half: 10 };
  const p = { x: car.x, z: car.z, y: car.y + 8.5 };
  assert.equal(besideTrain([car], p, 0.35, 1.8), false);
  p.y = car.y;
  assert.equal(besideTrain([car], p, 0.35, 1.8), true);
  assert.ok(Math.hypot(p.x - car.x, p.z - car.z) > WIDTH / 2 + 0.35);
});

test("an overlapping return is a continuous flight in both directions", () => {
  const steps = [[0, 0, 0], [0, 7, 3.5], [2, 7, 4.5], [2, 0, 8]];
  const deck = [2.3, ...steps.flat().map((n) => 2 * n)];
  const w = worldOf([], () => 0, [deck], undefined, [], [], [0]);
  for (const path of [steps, [...steps].reverse()]) {
    let y = path[0][2];
    for (let j = 1; j < path.length; j++) for (let k = 1; k <= 50; k++) {
      const [x, n, h] = path[j].map((b, i) => path[j - 1][i] + k / 50 * (b - path[j - 1][i]));
      y = w.floor(x, y, -n);
      assert.ok(Math.abs(y - h) < 0.001);
    }
  }
});

test("the fleet reuses its geometry and stays put at zero elapsed time", () => {
  const scene = new Scene();
  const fleet = draw(railway, ground, scene, { defines: {}, uniforms: { uFar: { value: 6000 } } });
  for (const step of fleet.first) step();
  fleet.follow(new Vector3(-3752, 20, 4810));
  fleet.update(0);
  const train = scene.children.filter((m) => m.isInstancedMesh);
  const snapshot = () => train.map((m) => Array.from(m.instanceMatrix.array.slice(0, 16 * m.count)));
  const initial = snapshot();
  assert.ok(initial.flat().length && initial.flat().every(Number.isFinite));
  fleet.update(0);
  assert.deepEqual(snapshot(), initial);
  fleet.update(1);
  assert.notDeepEqual(snapshot(), initial);
  fleet.dispose();
});
