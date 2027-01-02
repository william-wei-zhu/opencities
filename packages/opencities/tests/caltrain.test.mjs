import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Vector2 } from "three";
import { platformOf, topOf } from "../src/engine/footing.ts";
import { groundOf } from "../src/engine/hills.ts";
import { platformMounts } from "../src/engine/platform-signs.ts";
import { buildRails, lineOf } from "../src/engine/rails.ts";
import { timeline } from "../src/engine/timetable.ts";
import { joined } from "../src/engine/traffic.ts";

const LENGTH = 182.56;
const read = (town, file) => JSON.parse(readFileSync(new URL(`../../../places/us/${town}/${file}.json`, import.meta.url)));

for (const [town, station, labels, calls] of [
  ["redwood-city", "Redwood City", ["Belmont", "Menlo Park", "Palo Alto", "Redwood City", "San Carlos"], [
    ["Caltrain Local", true, 7863.1, 9], ["Caltrain Local", false, 8870.6, 9],
  ]],
  ["stanford", "Palo Alto", ["California Avenue", "Menlo Park", "Palo Alto", "Stanford"], [
    ["Caltrain Local", true, 4111.6, 9], ["Caltrain Local", false, 3034.9, 8],
    ["Caltrain Weekend Post-Game", true, 3172.3, 14, 1, "Stanford"],
    ["Caltrain Weekend Pre-Game", true, 3172.3, 14, 1, "Stanford"],
  ]],
]) {
  test(`${town} runs seven-car Caltrain trips and opens doors onto its named platforms`, async (t) => {
    const data = read(town, "rails"), scene = read(town, "scene"), { center } = read(town, "place");
    assert.deepEqual([...new Set(data.platformNames.map(([, , name]) => name))].sort(), labels);
    assert.deepEqual(data.platformNames.map(([index]) => index), data.platforms.map((_, i) => i));
    for (const [index] of data.platformNames) assert.ok([...platformMounts(platformOf(data.platforms[index]))].length);

    assert.equal(data.period, 1200);
    const [fleet] = Object.values(data.trains);
    assert.equal(Object.keys(data.trains).length, 1);
    assert.equal(fleet.cars.length, 7);
    assert.equal(fleet.cars.at(-1), `-${fleet.cars[0]}`);
    assert.ok(fleet.cars.slice(1, -1).every((car) => car === fleet.cars[1]));
    const coaches = fleet.cars.map((car) => data.cars[car.replace(/^-/, "")]);
    assert.ok(coaches[0].nose && coaches.every((car) => car.bilevel && !car.look));
    assert.ok(Math.abs(coaches.reduce((sum, car) => sum + car.long, 6 * 0.6) - LENGTH) < 1e-8);

    const network = await buildRails(data, groundOf(scene.hills), { defines: {}, uniforms: {} }, async () => {},
      "us", undefined, { id: `us/${town}`, center, roads: scene.roads });
    t.after(() => network.dispose());
    assert.equal(network.movers.length, data.trips.length * fleet.cars.length);
    const [cab, mid] = network.group.children.filter((mesh) => mesh.geometry?.hasAttribute("aDoors"))
      .map((mesh) => mesh.geometry.getAttribute("aDoors").array);
    const doors = (i) => [...cab.slice(i * 4, i * 4 + 2), ...mid.slice(i * 10, i * 10 + 10),
      ...cab.slice(i * 4 + 2, i * 4 + 4).map((door) => -door)];
    for (const [service, north, distance, opened, face = -1, platform = station] of calls) {
      const i = data.trips.findIndex(([index]) => {
        const route = data.routes[index], line = lineOf(route.line);
        return route.name === service && (line.at(-1).z < line[0].z) === north;
      });
      assert.ok(i >= 0, `${service} ${north ? "northbound" : "southbound"}`);
      const [index, , departure] = data.trips[i], route = data.routes[index];
      if (town === "redwood-city") assert.ok(!route.starts && !route.ends, "locals run through Hillsdale");
      const schedule = timeline(route, LENGTH, fleet.speed);
      let wait;
      for (let second = 0; second < schedule.total; second++) {
        const next = schedule.waitAt(second);
        if (next && Math.abs(schedule.at(second) - LENGTH / 2 - distance) < 0.01) { wait = next; break; }
      }
      assert.ok(wait, `${service} calls at ${platform}`);
      assert.ok(Math.abs(wait.end - wait.start - 35) < 1e-8);
      network.clock(departure + wait.start);
      assert.ok(doors(i).every((door) => door === 0), "doors stay shut on arrival");
      network.clock(departure + wait.start + 5);
      const cars = network.movers.slice(i * 7, (i + 1) * 7), middle = cars[3];
      assert.ok(cars.every((car) => car.y > -100));
      assert.equal(middle.cos < 0, north);
      assert.ok(cars[0].sin * cars[6].sin + cars[0].cos * cars[6].cos < -0.95, "rear cab faces away from the train");
      const closest = data.platformNames.map(([p, , name]) => [name, Math.min(...platformOf(data.platforms[p]).ring
        .map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z)))])
        .sort((a, b) => a[1] - b[1])[0];
      assert.equal(closest[0], platform);
      const opening = doors(i).filter(Boolean);
      assert.equal(opening.length, opened);
      assert.ok(opening.every((door) => door === face), "only the platform-facing doors open");
      const entries = cars.flatMap((car) => car.doors);
      assert.equal(entries.length, opened);
      for (const { landing } of entries) {
        const { x, y, z } = landing;
        assert.ok(data.platformNames.some(([p, , name]) => name === platform && topOf(network.footing.platform(p), x, z) === y));
        assert.ok(network.boarding.near(landing, scene.reach, () => true), `can board at ${platform}`);
      }
      network.clock(departure + wait.end);
      assert.ok(doors(i).every((door) => door === 0), "doors shut by departure");
      assert.ok(cars.every((car) => !car.doors), "no stale boarding spot after departure");
    }

    const streets = joined(scene.roads).map(([, ...road]) => ({
      points: Array.from({ length: road.length / 2 }, (_, i) => new Vector2(road[2 * i] / 2, road[2 * i + 1] / 2)),
    }));
    const gates = new Set(network.cross(streets).flat().map((gate) => gate.crossing));
    assert.ok(gates.size > 0);
    const shut = new Set(), clear = new Set();
    for (let second = 0; second < data.period; second++) {
      network.clock(second);
      for (const gate of gates) (gate.shut ? shut : clear).add(gate);
    }
    assert.equal(shut.size, gates.size, "trains activate all the crossings on these streets");
    assert.equal(clear.size, gates.size, "the crossings clear again");
  });
}
