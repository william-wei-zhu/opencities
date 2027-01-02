import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flatten } from "../src/engine/data.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { platformOf, topOf } from "../src/engine/footing.ts";
import { groundOf } from "../src/engine/hills.ts";
import { mtrStations } from "../src/engine/mtr-stations.ts";
import { holds, solidsOf } from "../src/engine/pick.ts";

const read = (file) => JSON.parse(readFileSync(new URL(`../../../places/hk/hong-kong/${file}.json`, import.meta.url), "utf8"));
const rails = read("rails"), { center } = read("place");
const stations = mtrStations(rails, center);

test("SIL directions call at distinct elevated decks, including the two halves at Wong Chuk Hang", () => {
  assert.deepEqual(stations.map((s) => s.name), ["海洋公園 Ocean Park", "黃竹坑 Wong Chuk Hang"]);
  assert.deepEqual(stations.map((s) => s.calls.map(({ route, stop, deck }) => [route, stop, deck])), [
    [[6, 1, 19], [7, 3, 18]], [[6, 2, 21], [7, 2, 20]],
  ]);
  for (const station of stations) {
    assert.equal(station.service, "SIL");
    for (const { route, stop, deck, x, y, z, dx, dz } of station.calls) {
      const way = rails.routes[route];
      assert.equal(way.name, station.service);
      assert.ok(way.stops[stop][1] > 0);
      assert.ok(route === 6 ? dx < 0 && dz > 0 : dx > 0 && dz < 0);
      assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 1e-6);
      assert.equal(topOf(platformOf(rails.platforms[deck]), x, z), y);
    }
  }
});

test("mapped MTR entrance positions and bearings are preserved, not turned into street landings", () => {
  const signs = read("signs"), project = flatten(center);
  assert.deepEqual(stations.map((s) => s.entrances.length), [3, 4]);
  for (const { name, entrances } of stations) {
    assert.deepEqual(entrances, signs.stations.filter((s) => s[2] === "mtr" && s[3] === name).map(([lat, lon, , , facing]) => {
      const [east, north] = project([lat, lon]);
      return { lat, lon, facing, x: east / 2, z: -north / 2 };
    }));
  }
});

test("matching follows geometry after reordering and rejects hidden, foreign and wrong-level calls", () => {
  const reversed = rails.platforms.toReversed();
  const matched = mtrStations({ ...rails, platforms: reversed, routes: rails.routes.toReversed() }, center);
  assert.deepEqual(matched.map((s) => s.calls.map((c) => rails.platforms.indexOf(reversed[c.deck]))), [[18, 19], [20, 21]]);
  const west = rails.routes[6], east = rails.routes[7];
  const routes = [{ ...west, hidden: [[3900, 4000]] }, { ...east, name: "KTL" }];
  assert.deepEqual(mtrStations({ ...rails, routes }, center).flatMap((s) => s.calls.map((c) => c.deck)), [21]);
  const platforms = rails.platforms.map(([x, z, y, ...rest]) => [x, z, y + 80, ...rest]);
  assert.deepEqual(mtrStations({ ...rails, platforms }, center), []);
  assert.deepEqual(mtrStations({ ...rails, tracks: [] }, center), []);
  assert.deepEqual(mtrStations(rails, [0, 0]), []);
});

test("street approaches meet solid station shells; neither a raised road nor a roof is the platform", () => {
  const scene = read("scene"), ground = groundOf(scene.hills);
  const buildings = scene.buildings.filter(([id]) => stations.some((s) => s.building === id));
  const solids = solidsOf({ buildings }, ground), world = worldOf(solids, ground, scene.decks);
  for (const [station, entrance, road, offset] of [[stations[0], 2, 10124, 5], [stations[1], 1, 7923, 1]]) {
    const { x, z } = station.entrances[entrance];
    const sx = scene.roads[road][offset] / 2, sz = -scene.roads[road][offset + 1] / 2;
    assert.ok(Math.hypot(x - sx, z - sz) < 12);
    assert.ok(world.fits(sx, ground(sx, sz), sz, 0.3, 1.8));
    assert.ok(!world.fits(x, ground(x, z), z, 0.3, 1.8));
    const shell = solids.find((s) => s.id === station.building);
    for (const p of station.calls) {
      assert.ok(holds(shell.ring, p.x, -p.z));
      assert.ok(p.y - ground(p.x, p.z) > 7);
      assert.equal(p.y < shell.high, station === stations[1]);
    }
  }
  const [east, north, up] = scene.decks[567].slice(10, 13);
  assert.ok(up / 2 - ground(east / 2, -north / 2) > 10);
  assert.ok(stations[0].calls.every((p) => p.y > up / 2 + 3));
});

test("nearby Wong Chuk Hang steps have no exposed street endpoint in the station model", () => {
  const scene = read("scene"), project = flatten(center);
  const [shell] = solidsOf({ buildings: scene.buildings.filter(([id]) => id === stations[1].building) }, groundOf(scene.hills));
  const { flights } = read("stairs");
  for (const way of ["w454129801", "w454129802"]) {
    const [, kind, [lat, lon, dLat, dLon]] = flights.find(([id]) => id === way);
    assert.equal(kind, "steps");
    for (const [a, b] of [[lat, lon], [lat + dLat, lon + dLon]]) {
      const [east, north] = project([a / 1e6, b / 1e6]);
      assert.ok(holds(shell.ring, east / 2, north / 2));
    }
  }
});
