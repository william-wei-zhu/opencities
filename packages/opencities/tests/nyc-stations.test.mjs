import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { flatten } from "../src/engine/data.ts";
import { groundOf } from "../src/engine/hills.ts";
import { nycStations } from "../src/engine/nyc-stations.ts";
import { lineOf } from "../src/engine/rails.ts";

const read = (file) => JSON.parse(readFileSync(new URL(`../../../places/us/new-york/${file}.json`, import.meta.url), "utf8"));
const rails = read("rails"), { center } = read("place"), project = flatten(center);
const expected = [
  ["Court Sq", "Manhattan", "elevated", [77], [[2, 2, "<7>"], [6, 8, "7"]]],
  ["Court Sq", "Flushing", "elevated", [78], [[3, 6, "<7>"], [7, 6, "7"]]],
  ["Queensboro Plaza", "Manhattan", "lower", [79, 80], [[2, 1, "<7>"], [6, 7, "7"]]],
  ["Queensboro Plaza", "Flushing", "upper", [79, 80], [[3, 7, "<7>"], [7, 7, "7"]]],
];

test("7 local and express calls use the mapped faces even after routes and platforms move in their lists", () => {
  for (const data of [rails, { ...rails, routes: rails.routes.toReversed(), platforms: rails.platforms.toReversed() }]) {
    const stations = nycStations(data, center);
    assert.equal(stations.length, 2);
    for (const [name, direction, level, decks, calls] of expected) {
      const { faces } = stations.find((s) => s.name === name);
      assert.equal(faces.length, 2);
      const face = faces.find((f) => f.direction === direction);
      assert.equal(face.level, level);
      assert.deepEqual(face.calls.map(({ route, stop, service }) => [rails.routes.indexOf(data.routes[route]), stop, service]).sort(), calls);
      assert.deepEqual(face.decks.map(({ index }) => rails.platforms.indexOf(data.platforms[index])).sort(), decks);
    }
  }
});

test("entrances match street signs and each elevated platform faces out over its edge", () => {
  const signs = read("signs").stations, ground = groundOf(read("scene").hills);
  for (const { name, entrances, faces, streetToDeck } of nycStations(rails, center)) {
    assert.equal(streetToDeck, null, "signs alone do not establish a walkable connection");
    const court = name === "Court Sq";
    const doors = signs.filter(([lat, , , label]) => court ? label === "Court Square" && lat < 40.74623 : label === name);
    assert.equal(entrances.length, court ? 3 : 2);
    assert.deepEqual(entrances.map(({ at, facing }) => [...at, facing]).sort(), doors.map(([lat, lon, , , angle]) => [lat, lon, angle]).sort());
    for (const { at, x, z } of entrances) {
      const [east, north] = project(at);
      assert.ok(Math.hypot(x - east / 2, z + north / 2) < 0.1);
    }
    for (const { decks } of faces) for (const { index, x, y, z, dx, dz } of decks) {
      assert.ok(y > ground(x, z) + 2);
      assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 1e-6);
      const ring = lineOf(rails.platforms[index]);
      assert.ok(ring.reduce((sum, p) => sum + (x - p.x) * dx + (z - p.z) * dz, 0) > 0);
    }
  }
});

test("a coincident platform one level above the train is not a boarding candidate", () => {
  const higher = rails.platforms[79].slice();
  higher[2] += 50;
  const platforms = rails.platforms.with(79, higher);
  const plaza = nycStations({ ...rails, platforms }, center).find((s) => s.name === "Queensboro Plaza");
  assert.deepEqual(plaza.faces.map((f) => f.decks.map((d) => d.index)), [[80], [80]]);
});

test("missing platforms, services or stops never create substitute calls", () => {
  assert.deepEqual(nycStations({ ...rails, platforms: [] }, center), []);
  assert.deepEqual(nycStations({ ...rails, routes: [] }, center), []);
  const routes = rails.routes.map((r, i) => i === 6 ? { ...r, stops: [r.stops[8]] } : { ...r, name: "N" });
  const stations = nycStations({ ...rails, routes }, center);
  assert.deepEqual(stations.map((s) => s.name), ["Court Sq"]);
  assert.deepEqual(stations[0].faces.flatMap((f) => f.calls), [{ route: 6, stop: 0, service: "7" }]);
});
