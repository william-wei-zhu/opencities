import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyEdits } from "../src/engine/data.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { roofsOf } from "../src/engine/explore/roofs.ts";
import { footingOf } from "../src/engine/footing.ts";
import { groundOf } from "../src/engine/hills.ts";
import { shellContact } from "../src/engine/mtr-access.ts";
import { mtrStations } from "../src/engine/mtr-stations.ts";
import { partGeometry } from "../src/engine/parts.ts";
import { holds, solidsOf } from "../src/engine/pick.ts";
import { lineOf } from "../src/engine/rails.ts";

const read = (file) => JSON.parse(readFileSync(new URL(`../../../places/hk/hong-kong/${file}.json`, import.meta.url)));
const rails = read("rails"), { center } = read("place");
const [ocean, wong] = mtrStations(rails, center);
const edit = read(`buildings/${wong.building}`);
const scene = applyEdits(read("scene"), { buildings: { [edit.id]: edit }, businesses: [] }, center);
const ground = groundOf(scene.hills);
const solids = solidsOf(scene, ground, true), world = worldOf(solids, ground, scene.decks);
const shell = (station) => solids.find((s) => s.id === station.building);
const fits = ({ x, z }) => world.fits(x, ground(x, z), z, 0.3, 1.8);

test("first shell contact on each street probe agrees with full scene building collisions", () => {
  for (const [station, road, offset, facing, distance, east, south] of [
    [ocean, 10124, 5, 263, 6.858, 719.411, 4352.904],
    [wong, 7923, 1, 210, 7.180, -39.317, 4439.150],
  ]) {
    const from = { x: scene.roads[road][offset] / 2, z: -scene.roads[road][offset + 1] / 2 };
    const to = station.entrances.find((e) => e.facing === facing);
    const hit = shellContact(shell(station), from, to, 0.3);
    assert.deepEqual([hit.distance, hit.x, hit.z].map((v) => Number(v.toFixed(3))), [distance, east, south]);
    const at = (d) => ({ x: from.x + (hit.x - from.x) * d / hit.distance, z: from.z + (hit.z - from.z) * d / hit.distance });
    assert.ok(fits(from) && fits(at(hit.distance - 0.01)));
    assert.ok(!fits(at(hit.distance + 0.01)));
    assert.equal(shellContact(shell(station), from, at(hit.distance - 0.01), 0.3), null);
  }
});

test("two clear endpoints cannot skip Ocean Park's narrow southern wing", () => {
  const a = { x: 650, z: 4430 }, b = { x: 690, z: 4430 };
  assert.ok(fits(a) && fits(b));
  const left = shellContact(shell(ocean), a, b, 0.3), right = shellContact(shell(ocean), b, a, 0.3);
  assert.ok(a.x < left.x && left.x < right.x && right.x < b.x);
  assert.ok(!fits({ x: (left.x + right.x) / 2, z: a.z }));
});

test("only one sign clears the ground shell; neither direction has a clear ground approach from it", () => {
  for (const station of [ocean, wong]) {
    assert.equal(shell(station).gates, undefined);
    assert.deepEqual(station.entrances.filter(fits).map((e) => e.facing), station === ocean ? [162] : []);
    for (const call of station.calls) {
      assert.ok(world.fits(call.x, call.y, call.z, 0.3, 1.8));
      for (const entrance of station.entrances) {
        const hit = shellContact(shell(station), entrance, call, 0.3);
        assert.ok(hit);
        if (fits(entrance)) assert.ok(hit.distance > 1 && hit.distance < 2);
        else assert.equal(hit.distance, 0);
      }
    }
  }
});

test("Wong Chuk Hang keeps its street walls but clears the island and both trains under its roof", () => {
  const parts = scene.parts.filter((p) => p[9] === wong.building);
  const mesh = partGeometry(parts, () => 3, ground).toNonIndexed();
  const roof = roofsOf([mesh.attributes.position.array]), tracks = footingOf(rails, ground);
  const walk = worldOf(solids, ground, scene.decks, roof, [], [], undefined, () => tracks);
  const ring = shell(wong).ring, up = { x: 0, y: 1, z: 0 };
  for (const { x, z } of wong.entrances) assert.ok(walk.push({ x, y: ground(x, z), z }, 0.3, 1.8));
  for (const call of wong.calls) {
    for (const p of [call, ...tracks.platform(call.deck).ring]) {
      assert.ok(!walk.push({ ...p }, 0.35, 1.8));
      assert.ok(Math.abs(walk.floor(p.x, p.y, p.z) - p.y) < 0.001);
      const headroom = roof.reach(p, up, 30);
      assert.ok(headroom > 1.8 && Number.isFinite(headroom));
    }
    // Sweep a little more than a car's 1.43 m half-width and 3.9 m height.
    const line = lineOf(rails.routes[call.route].line);
    let samples = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z;
      const steps = Math.ceil(Math.hypot(dx, dz));
      for (let j = 0; j < steps; j++) {
        const t = j / steps, x = a.x + dx * t, z = a.z + dz * t;
        if (!holds(ring, x, -z)) continue;
        const p = { x, y: a.y + (b.y - a.y) * t, z };
        assert.ok(!walk.push({ ...p }, 1.5, 4.2));
        assert.ok(roof.reach(p, up, 30) > 4.2);
        samples++;
      }
    }
    assert.ok(samples > 200);
  }
});
