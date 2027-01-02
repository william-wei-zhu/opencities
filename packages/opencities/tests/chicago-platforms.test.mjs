import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { platformSigns, POST } from "../src/engine/chicago-stations.ts";
import { footingOf, platformOf } from "../src/engine/footing.ts";
import { chicagoPlatforms } from "../src/engine/chicago-platforms.ts";
import { stateStreet } from "../src/engine/chicago-subway.ts";
import { buildRails, GAP } from "../src/engine/rails.ts";
import { timeline } from "../src/engine/timetable.ts";

const chicago = (file) => JSON.parse(readFileSync(new URL(`../../../places/us/chicago/${file}.json`, import.meta.url)));
const rails = chicago("rails"), { center } = chicago("place");

test("Chicago draws the sign sheet in order across turns and stops if the city closes", async (t) => {
  const labels = [], turns = [];
  const ctx = {
    save() {}, restore() {}, translate() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {},
    measureText: () => ({ width: 100 }), fillText: (name) => labels.push(name),
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const signs = platformSigns(rails, center);
  const expected = new Map(signs.map((s) => [[s.name, ...s.lines].join("|"), s.name]));
  const destinations = new Set(signs.flatMap((s) => [...s.front, ...s.back]));
  const made = await chicagoPlatforms(rails, center, async () => { turns.push(labels.length); });
  t.after(() => made.dispose());
  assert.deepEqual(labels, [...expected.values(), ...destinations]);
  assert.equal(made.group.children.length, 1);
  assert.ok(new Set(turns.filter((n) => n > 0 && n < labels.length)).size >= 2);

  labels.length = 0;
  let closed = false;
  const rest = async () => { if (labels.length) closed = true; };
  const result = await buildRails({ ...rails, tracks: [] }, () => 0, { defines: {}, uniforms: {} }, rest, "us", undefined,
    { id: "us/chicago", center, roads: [], closed: () => closed });
  assert.ok(labels.length > 0 && labels.length < expected.size);
  assert.equal(result, null);
});

test("a closed city stops drawing the tunnel plates even without platform names", async (t) => {
  const addresses = [];
  const ctx = {
    save() {}, restore() {}, translate() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {},
    scale() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    fillText(name) { if (name.startsWith("Exit ")) addresses.push(name); },
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const exits = Array.from({ length: 4 }, (_, i) => ({ x: i, y: -5, z: 0, dx: 1, dz: 0, address: `Exit ${i}` }));
  let closed = false;
  const made = await chicagoPlatforms({ ...rails, platforms: [] }, center, async () => { closed = true; }, () => closed, exits);
  t.after(() => made.dispose());
  assert.ok(addresses.length > 0 && addresses.length <= exits.length);
  assert.equal(made.group.children.length, 0);
});

test("Green Line platforms repeat the services and directions on their side of the Loop", () => {
  const decks = Object.values(Object.groupBy(platformSigns(rails, center), (s) => s.deck));
  const signs = decks.map(([s]) => s), at = (name) => signs.filter((s) => s.name === name);
  for (const deck of decks) {
    assert.ok(deck.length > 1);
    for (const s of deck) {
      assert.deepEqual(s.front, deck[0].front);
      assert.deepEqual(s.back, deck[0].back);
    }
  }
  const green = signs.filter((s) => s.lines.includes("Green"));
  assert.deepEqual(green.map((s) => s.name).sort(), [
    "35th-Bronzeville-IIT", "Adams/Wabash", "Adams/Wabash", "Ashland", "Ashland", "Cermak-McCormick Place",
    "Clark/Lake", "Clark/Lake", "Clinton", "Clinton", "Damen", "Damen", "Morgan", "Morgan", "Roosevelt",
    "Washington/Wabash", "Washington/Wabash",
  ]);
  const inner = ["Green", "Orange", "Pink", "Purple"], outer = ["Green", "Brown"];
  for (const name of ["Washington/Wabash", "Adams/Wabash"]) {
    assert.deepEqual(at(name).sort((a, b) => a.x - b.x).map((s) => s.lines), [inner, outer]);
  }
  assert.deepEqual(at("Clark/Lake").sort((a, b) => a.z - b.z).map((s) => s.lines), [outer, inner]);
  assert.deepEqual(at("Roosevelt")[0].lines, ["Green", "Orange"]);
  assert.deepEqual(at("Clark/Lake").find((s) => s.lines.includes("Brown")).front, ["Green to Harlem/Lake", "Brown to Kimball"]);
  assert.deepEqual(new Set(at("Roosevelt").flatMap((s) => [...s.front, ...s.back])), new Set([
    "Green to Harlem/Lake", "Green to Ashland/63rd or Cottage Grove", "Orange to Midway", "Orange to Loop",
  ]));
  assert.deepEqual(at("State/Lake"), []);
  assert.deepEqual(at("Damen").map((s) => s.lines.join()).sort(), ["Blue", "Blue", "Green", "Green", "Pink"]);
});

test("commuter stops have names without CTA service tabs or destination rows", () => {
  const signs = platformSigns(rails, center).filter((s) => !s.lines.length);
  assert.deepEqual([...new Set(signs.map((s) => s.name))].sort(), [
    "18th St.", "27th St.", "35th St. - Lou Jones", "Clybourn", "Halsted Street", "LaSalle Street",
    "Museum Campus/11th St.", "Ogilvie Transportation Center", "Van Buren St.", "Western Ave", "Western Avenue",
  ]);
  assert.ok(signs.every((s) => !s.front.length && !s.back.length));
});

test("each open CTA door faces its own line nearby and lands clear of the posts", async (t) => {
  const { data, access } = stateStreet(rails, center);
  const signs = Object.groupBy(platformSigns(data, center, access.wells), (s) => s.deck);
  const decks = data.platforms.map(platformOf);
  const trips = data.routes.flatMap((_, i) => {
    const trip = data.trips.find(([route]) => route === i);
    return trip?.[1].startsWith("metro") ? [[i, trip[1], 0]] : [];
  });
  // Keep the two legs of Loop services apart. Joining their synthetic
  // simultaneous departures can create extra timetable copies at the next wrap.
  const models = new Map();
  for (const [starts, calls] of Map.groupBy(trips, ([i]) => !!data.routes[i].starts)) {
    const model = await buildRails({ ...rails, trips: calls, period: 6000 }, () => 0, { defines: {}, uniforms: {} },
      async () => {}, "us", undefined, { id: "us/chicago", center, roads: [] });
    t.after(() => model.dispose());
    const consists = model.trainCars.filter((car) => car.consist[0] === car).map((car) => car.consist);
    assert.equal(consists.length, calls.length);
    models.set(starts, { model, consists });
  }
  let landings = 0;
  for (const [i, kind] of trips) {
    const route = data.routes[i], train = data.trains[kind];
    const { model, consists } = models.get(!!route.starts), cars = consists.shift();
    assert.equal(cars[0].name, route.name);
    assert.equal(cars.length, train.cars.length);
    const length = train.cars.reduce((sum, car) => sum + data.cars[car.replace(/^-/, "")].long + GAP, -GAP);
    const time = timeline(route, length, train.speed);
    for (let second = 0; second < time.total; second++) {
      const wait = time.waitAt(second);
      if (!wait) continue;
      model.clock(wait.start + 3);
      second = Math.floor(wait.end);
      for (const car of cars) for (const { platform, landing } of car.doors ?? []) {
        landings++;
        const deck = decks.findIndex((p) => p.box.every((v, j) => v === platform.box[j]));
        const row = signs[deck];
        assert.ok(row?.some((s) => {
          const face = (car.z - s.z) * s.dx - (car.x - s.x) * s.dz > 0 ? s.front : s.back;
          return Math.hypot(landing.x - s.x, landing.z - s.z) < 9 && face.some((text) => text.startsWith(`${route.name} to `));
        }), `${route.name} on deck ${deck}`);
        for (const s of row) for (const u of [-POST, POST])
          assert.ok(Math.hypot(landing.x - s.x - u * s.dx, landing.z - s.z - u * s.dz) > 0.58, s.name);
      }
    }
  }
  assert.ok(landings > 1000);
});

test("both supports meet the platform, including on Clinton's slope", () => {
  const platforms = footingOf({ tracks: [], platforms: rails.platforms });
  for (const s of platformSigns(rails, center)) {
    for (const [offset, base] of [[-POST, s.left], [POST, s.right]]) {
      const deck = platforms.ground(s.x + s.dx * offset, s.z + s.dz * offset);
      assert.ok(Math.abs(deck - base) < 0.001, s.name);
    }
  }
});

test("Morgan needs a visible CTA call beside the platform, not a passing or crossing train", () => {
  const platform = [-600, 30, 78, 1200, 0, 0, 0, 35, 0, -1200, 0, 0];
  const call = { name: "Green", line: [-900, 0, 70, 1800, 0, 0], long: 180, stops: [[145, 20]], hidden: [] };
  const find = (...routes) => platformSigns({ platforms: [platform], routes }, [41.8856, -87.65153]);
  const back = { ...call, name: "Pink", line: [900, 0, 70, -1800, 0, 0] };
  const signs = find(call, back, call);
  assert.equal(signs.length, 10);
  assert.ok(signs.every((s) => s.name === "Morgan" && s.lines.join() === "Green,Pink" && s.front.length === 2));
  assert.deepEqual(find({ ...call, name: "UP-N" }, { ...call, stops: [] }, { ...call, hidden: [[100, 180]] },
    { ...call, line: [0, -900, 70, 0, 1800, 0] }, { ...call, line: [-900, 0, 0, 1800, 0, 0] }), []);
});
