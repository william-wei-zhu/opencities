import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { Raycaster, Vector2, Vector3 } from "three";
import { buildRails, GAP } from "../src/engine/rails.ts";
import { timeline } from "../src/engine/timetable.ts";
import { carryOf } from "../src/engine/explore/carry.ts";
import { thingsOf } from "../src/engine/explore/things.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";

// Two opposing cabs turn a corner, descending to a platform on the other side.
const kind = "metro #c60c30 cab", route = {
  name: "Red", long: 500, stops: [[120, 20], [340, 20]], hidden: [],
  line: [0, 0, 0, 1600, 0, 0, 600, 0, -30, 0, -600, -30, 0, -2200, 0],
};
const train = { cars: [kind, `-${kind}`], speed: 17 };
const time = timeline(route, 36.6, train.speed);
const arrival = (from) => { for (let t = from; t < time.total; t++) if (time.waitAt(t)) return time.waitAt(t); };
const first = arrival(0), next = arrival(first.end + 1);
const railway = async (t, chicago = true, start = 0, following = false) => {
  const rails = await buildRails({
    period: 200, cars: { [kind]: { long: 18, nose: 0.9, paint: ["#bfc4c7", "#c60c30", "#3b4147", "#9da3a7"] } },
    trains: { red: train }, routes: [route], tracks: [], trips: following ? [[0, "red", start], [0, "red", start + 40]] : [[0, "red", start]],
    platforms: [[900, 17, 8, 600, 0, 0, 0, 33, 0, -600, 0, 0], [2183, -900, -52, 0, -600, 0, -33, 0, 0, 0, 600, 0],
      [900, -30, 8, 600, 0, 0, 0, -33, 0, -600, 0, 0]],
  }, () => -8, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id: chicago ? "us/chicago" : "other", center: [41.88, -87.62], roads: [] });
  t.after(() => rails.dispose());
  return rails;
};
const DOOR_PAIRS = { "NYCT R188": [3, 0.26], "MTR S-Train": [5, 0.18] };
const typedRailway = async (t, map, fleet, middleDoor = true) => {
  const coach = {
    fleet, middleDoor, long: fleet === "NYCT R188" ? 15.101 : 22.37,
    paint: ["#bfc4c7", "#c60c30", "#3b4147", "#9da3a7"],
  };
  const rails = await buildRails({
    period: 200, cars: { coach }, trains: { train: { cars: ["coach"], speed: 17 } },
    routes: [route], tracks: [], trips: [[0, "train", 0]],
    platforms: [[900, 17, 8, 600, 0, 0, 0, 33, 0, -600, 0, 0]],
  }, () => -8, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id: map, center: [41.88, -87.62], roads: [] });
  t.after(() => rails.dispose());
  return rails;
};
const spot = () => new Vector3(115, 0.8, -2.4);
const clear = () => true;

const terminal = async (t, gap = 0, through = false, hidden = false) => {
  const incoming = { name: "Local", ends: true, long: 320, stops: [[120, 20], [320, 40]], line: [0, 0, 0, 3200, 0, 0] };
  const outgoing = { name: "Local", starts: true, long: 320, stops: [[0, 20], [200, 20]], line: [3200, gap, 0, through ? 3200 : -3200, 0, 0] };
  if (hidden) { incoming.hidden = [[220, 320]]; outgoing.hidden = [[0, 100]]; }
  const cars = { a: { long: 18, paint: ["#aaa", "#bbb", "#ccc", "#ddd"] }, b: { long: 18, paint: ["#eee", "#bbb", "#ccc", "#ddd"] } };
  const end = timeline(incoming, 36.6, 17).waits[1], start = 160;
  const rails = await buildRails({
    period: 200, cars, trains: { in: { cars: ["a", "-b"], speed: 17 }, out: { cars: through ? ["a", "-b"] : ["b", "-a"], speed: 17 } },
    tracks: [], routes: [incoming, outgoing], trips: [[0, "in", start], [1, "out", (start + end.end) % 200]],
    platforms: [[900, 17, 8, 4800, 0, 0, 0, 33, 0, -4800, 0, 0]],
  }, () => 0, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { center: [0, 0], reach: 700, roads: [] });
  t.after(() => rails.dispose());
  return { rails, start, end };
};

test("a rider stays inside when the returning coach starts under a covered station", async (t) => {
  const { rails, start } = await terminal(t, 0, false, true);
  rails.clock(start + first.start + 3);
  const ride = rails.boarding.board(spot(), 700, clear);
  for (let i = 0; i < 1200 && !ride.car.lastStop; i++) {
    rails.update(0.1, 2);
    assert.notEqual(ride.along(rails.boarding.coaches), null);
  }
  assert.equal(ride.car, rails.trainCars[2]);
  assert.ok(ride.car.lastStop);
  ride.leave();
});

test("when every later exit is behind a wall, the last usable platform is exit only", async (t) => {
  const { rails, start } = await terminal(t, 136);
  rails.clock(start + first.start + 3);
  assert.ok(rails.boarding.near(spot(), 700, clear));
  rails.checkPlatforms((p) => p.x < 200);
  assert.ok(rails.boarding.beside(spot()).lastStop);
  assert.equal(rails.boarding.board(spot(), 700, clear), null);
});

test("a matching return or through trip carries the rider in the same physical coach across a timetable wrap", async (t) => {
  for (const through of [false, true]) for (const rate of [0.5, 1, 2]) {
    const { rails, start, end } = await terminal(t, 0, through);
    rails.clock(start + end.start + 3);
    const p = new Vector3().copy(rails.trainCars[0].doors[0].landing), ride = rails.boarding.board(p, 700, clear);
    assert.ok(ride);
    const incoming = ride.car;
    ride.pull("door");
    const was = p.clone();
    for (let i = 0; i < 3000 && !ride.car.lastStop; i++) {
      const before = p.clone();
      rails.update(0.1, rate);
      assert.notEqual(ride.along(rails.boarding.coaches), null);
      assert.ok(before.distanceTo(p) < 3.5);
      if (rails.clock() < start + end.end) assert.ok(p.distanceTo(was) < 0.01);
    }
    assert.equal(ride.car, rails.trainCars[through ? 2 : 3]);
    assert.ok(ride.doorsOpen);
    assert.equal(rails.boarding.controls.opening(incoming), undefined);
    assert.ok(ride.car.lastStop);
    rails.update(3 / rate, rate);
    assert.ok(ride.exit());
    ride.leave(ride.exit());
    assert.ok(rails.footing.standingOn(p));
  }
});

test("a different track is not a return; the final platform is exit-only even through manual controls", async (t) => {
  const { rails, start, end } = await terminal(t, 136);
  const { boarding } = rails;
  rails.clock(start + first.start + 3);
  const p = spot(), ride = boarding.board(p, 700, clear);
  while (rails.clock() < start + end.start + 3) {
    rails.update(0.1, 2);
    assert.notEqual(ride.along(boarding.coaches), null);
  }
  const exit = ride.exit();
  assert.ok(exit && ride.car.lastStop);
  assert.equal(boarding.board({ ...exit.landing }, 700, clear), null);
  assert.equal(boarding.board({ ...exit.landing }, 700, clear, exit), null);
  rails.update((ride.car.stop.left - 3.95) / 2, 2);
  const stopped = rails.clock();
  assert.ok(ride.pull("brake"));
  rails.update(2, 2);
  assert.equal(rails.clock(), stopped);
  assert.ok(ride.exit(), "the last Metra exit must remain fully open at 2x");
  assert.ok(ride.pull("door"));
  rails.update(60, 2);
  assert.equal(rails.clock(), stopped);
  assert.notEqual(ride.along(boarding.coaches), null);
  ride.pull("brake");
  while (ride.along(boarding.coaches) !== null && rails.clock() < start + end.end) rails.update(0.05, 2);
  assert.ok(ride.car.doors?.length, "step off before the doors close");
  ride.leave();
  assert.deepEqual({ ...p }, exit.landing);
  assert.ok(rails.footing.standingOn(p));
});

test("the first platform gets an approaching train, its full stop, then ordinary service", async (t) => {
  const rails = await railway(t, true, 150);
  const p = spot();
  rails.firstTrain(p.clone().setY(8), 1);
  rails.firstTrain(p.clone().setZ(4), 1);
  rails.firstTrain(p, 0);
  assert.equal(rails.clock(), 0, "the street above, an unserved platform opposite and a paused clock do not dispatch");
  rails.firstTrain(p, 1);
  const approaching = rails.movers[1].x;
  assert.equal(rails.boarding.near(p, 500, clear), null);
  rails.update(10);
  assert.ok(rails.movers[1].x > approaching && rails.movers[1].x < 110.7);
  rails.firstTrain(p, 1);
  rails.update(2);
  assert.ok(Math.abs(rails.movers[1].x - 110.7) < 0.001);
  assert.equal(rails.boarding.near(p, 500, clear), null, "doors have not opened yet");
  rails.update(2);
  const ride = rails.boarding.board(p, 500, clear);
  assert.equal(ride.car, rails.movers[1]);
  rails.update(15);
  assert.ok(ride.exit(), "the full boarding window remains");
  rails.update(4);
  assert.ok(ride.car.x > 110.7);
  assert.equal(ride.exit(), null);
  ride.leave();
  const before = rails.clock();
  rails.firstTrain(p, 1);
  assert.equal(rails.clock(), before, "no second skip after leaving a train");
});

test("the approach takes twelve seconds at either selected speed, without shortening the stop", async (t) => {
  for (const rate of [0.5, 2]) {
    const rails = await railway(t, true, 150);
    rails.firstTrain(spot(), rate);
    rails.update(11, rate);
    assert.ok(rails.movers[1].x < 110.7);
    rails.update(1, rate);
    assert.ok(Math.abs(rails.clock() - 150 - first.start) < 1e-6);
    rails.update(2 / rate, rate);
    assert.ok(rails.boarding.near(spot(), 500, clear));
    rails.update(15 / rate, rate);
    assert.ok(rails.boarding.near(spot(), 500, clear));
  }
});

test("the next stop must serve this deck, even across a timetable wrap", async (t) => {
  const rails = await railway(t);
  rails.update(198);
  const p = new Vector3(217.5, -5.2, 120);
  rails.firstTrain(p, 1);
  rails.update(14);
  assert.ok(rails.movers.every((car) => car.doors?.length && car.z > 90));
  assert.equal(rails.boarding.near(spot(), 500, clear), null);
});

test("a close arrival, a train already waiting and an explicit film seek keep their times", async (t) => {
  for (const seconds of [first.start - 5, first.start + 3]) {
    const rails = await railway(t);
    rails.update(seconds);
    rails.firstTrain(spot(), 1);
    assert.equal(rails.clock(), seconds);
    rails.update(first.end + 5 - seconds);
    rails.firstTrain(spot(), 1);
    assert.equal(rails.clock(), first.end + 5);
  }
  const film = await railway(t, true, 150);
  film.clock(0);
  film.firstTrain(spot(), 1);
  assert.equal(film.clock(), 0);
});

test("a fleet or city can change the door spacing, not the right to board", async (t) => {
  for (const args of [["us/new-york"], ["hk/hong-kong", "NYCT R188"], ["other", "MTR S-Train"], ["us/new-york", "NYCT R188", false]]) {
    const { boarding, group, clock } = await typedRailway(t, ...args);
    clock(first.start + 5);
    const car = boarding.coaches[0];
    const count = args[2] === false ? 2 : args[1] === "MTR S-Train" ? 5 : 3;
    assert.equal(car.doors.length, count);
    const ride = boarding.board(new Vector3().copy(car.doors[0].landing), 500, clear);
    assert.equal(ride.car, car);
    ride.leave();
    const mesh = group.children.find((m) => m.geometry?.attributes?.aDoors);
    const { aDoors, aInnerDoors } = mesh.geometry.attributes;
    assert.equal(Math.abs(aDoors.getX(0)), 1);
    assert.equal(aDoors.getY(0), aDoors.getX(0));
    if (args[2] === false) assert.equal(aInnerDoors, undefined);
    else assert.deepEqual([...aInnerDoors.array], Array(count - 2).fill(aDoors.getX(0)));
  }
});

for (const [map, fleet] of [["us/new-york", "NYCT R188"], ["hk/hong-kong", "MTR S-Train"]]) {
  test(`${fleet} leaves every open vestibule clear on ${map}`, async (t) => {
    const { group, boarding, clock } = await typedRailway(t, map, fleet);
    const mesh = group.children.find((m) => m.geometry?.attributes?.aDoors);
    assert.ok(mesh);
    const [pairs, spacing] = DOOR_PAIRS[fleet];
    assert.equal(mesh.geometry.attributes.aDoors.itemSize, 2);
    assert.equal(mesh.geometry.attributes.aInnerDoors?.itemSize, pairs - 2);
    assert.equal(mesh.material.defines.DOOR_PAIRS, pairs);
    assert.equal(mesh.material.defines.CTA, undefined);
    const step = mesh.material.uniforms.uDoorStep.value;
    assert.equal(step, boarding.coaches[0].long * 2 * spacing);
    clock(first.start + 5);
    assert.equal(boarding.board(new Vector3(120, 0.8, -2.4), 500, () => false), null);
    const ride = boarding.board(new Vector3(120, 0.8, -2.4), 500, clear), room = group.children.at(-1);
    assert.equal(ride.exit().ahead, 0);
    const angle = ride.yaw - Math.atan2(ride.car.sin, ride.car.cos);
    assert.ok(Math.abs(Math.cos(angle)) > 0.7, "the center-door view looks down the aisle, not straight at the doors");
    assert.ok(-Math.sin(angle) * ride.exit().side > 0, "the platform is in view");
    assert.equal(ride.car.doors.length, pairs);
    for (const [i, door] of ride.car.doors.entries()) {
      assert.equal(door.ahead, (i - (pairs - 1) / 2) * step);
      for (const side of [-1, 1]) {
        const origin = room.localToWorld(new Vector3(0, 1.1, door.ahead));
        const direction = new Vector3(side, 0, 0).transformDirection(room.matrixWorld);
        assert.equal(new Raycaster(origin, direction).intersectObject(room).length, 0);
      }
    }
    ride.leave();
  });
}

test("boarding needs the actual open leaves, correct platform, height and doorway of that instance", async (t) => {
  const { boarding, clock, group, movers } = await railway(t);
  const mesh = group.children.find((m) => m.material?.defines?.CTA);
  for (const sec of [first.start - 1, first.start + 1, first.end - 1.5, first.end + 3]) {
    clock(sec);
    assert.ok(Math.abs(mesh.geometry.attributes.aDoors.getX(1)) < 1);
    assert.equal(boarding.board(spot(), 500, clear), null);
  }
  clock(first.start + 5);
  assert.equal(mesh.geometry.attributes.aDoors.getX(1), -1, "reversed cab");
  assert.equal(boarding.near(spot(), 500, clear).car, movers[1]);
  assert.equal(boarding.near(new Vector3(134, 0.8, -2), 500, clear).car, movers[0]);
  for (const [x, y, z] of [[115, 0.8, 2], [115, 0.8, -1.6], [115, 3.99, -2], [115, 0, -2], [110, 0.8, -2], [115, 0.8, -5.1]]) {
    assert.equal(boarding.board(new Vector3(x, y, z), 500, clear), null);
  }
});

test("every map's cars are solid, and every passenger doorway admits a walker", async () => {
  const places = new URL("../../../places/", import.meta.url), things = thingsOf(() => 0, roadsOf([]));
  // Give each map's actual rolling stock the same unobstructed platform, including
  // cars whose own timetable has no stop, or whose platform is outside the map.
  async function check(id, cars, stopped = true) {
    const kinds = Object.keys(cars);
    if (!kinds.length) return;
    const length = kinds.reduce((sum, k) => sum + cars[k].long + GAP, -GAP);
    const center = Math.max(1000, Math.ceil(length)), span = center * 20;
    const line = { name: "Test", long: center * 2, stops: stopped ? [[center, 30]] : [], hidden: [], line: [0, 0, 0, span, 0, 0] };
    const rails = await buildRails({
      period: 400, cars, trains: { test: { cars: kinds, speed: 20 } }, routes: [line], tracks: [], trips: [[0, "test", 0]],
      platforms: stopped ? [[0, 17, 8, span, 0, 0, 0, 33, 0, -span, 0, 0]] : [],
    }, () => 0, { defines: {}, uniforms: {} }, async () => {}, "", undefined, { id, center: [0, 0], roads: [] });
    try {
      const bodies = rails.group.children.filter((m) => m.material?.uniforms?.uCar);
      const arrival = stopped ? arrivalAt(line, length) : center / 20;
      for (const open of [false, true]) {
        rails.clock(open ? arrival + 5 : arrival - 2);
        for (const [i, kind] of kinds.entries()) {
          const car = rails.movers[i], label = `${id}: ${kind}`;
          const p = new Vector3(car.x, 0.8, -car.wide);
          things.drive([], p, rails.trainCars);
          assert.ok(things.push(p, 0.35, 1.8) && p.z < -car.wide - 0.34, label);
          const { aDoors, aInnerDoors } = bodies[i].geometry.attributes;
          const opened = aDoors && (aDoors.getX(0) || aDoors.getY(0) || aInnerDoors?.getX(0));
          if (!stopped || !open || cars[kind].look) {
            assert.ok(!opened && !car.doors?.length, label);
            continue;
          }
          assert.ok(opened && car.doors?.length, label);
          for (const door of car.doors) {
            p.copy(door.landing);
            assert.equal(rails.boarding?.near(p, line.long, clear)?.door, door, label);
            p.z = -car.wide - 0.4;
            const edge = rails.boarding.threshold(p, rails.footing.standingOn(p), 0, 0.2, 0.35);
            assert.equal(edge?.door, door, label);
          }
        }
      }
    } finally { rails.dispose(); }
  }
  function arrivalAt(line, length) {
    const time = timeline(line, length, 20);
    for (let t = 0; t < time.total; t++) if (time.waitAt(t)) return time.waitAt(t).start;
    assert.fail("Missing test stop");
  }
  const paint = ["#aaa", "#bbb", "#ccc", "#ddd"];
  await check("new/place", { unknown: { long: 16, paint, middleDoor: true }, engine: { long: 17, paint, look: "loco" } });
  await check("new/freight", { goods: { long: 12, paint, look: "wagon" } }, false);
  for (const country of readdirSync(places, { withFileTypes: true })) {
    if (!country.isDirectory()) continue;
    for (const place of readdirSync(new URL(`${country.name}/`, places))) {
      const id = `${country.name}/${place}`, file = new URL(`${id}/rails.json`, places);
      if (existsSync(file)) await check(id, JSON.parse(readFileSync(file)).cars ?? {});
    }
  }
});

test("the brake stays on until released; following trains and the crossing wait with it", async (t) => {
  const rails = await railway(t, false, 0, true), other = await railway(t);
  const [[gate]] = rails.cross([{ points: [new Vector2(50, -30), new Vector2(50, 30)], heights: [0, 0] }]);
  rails.clock(first.start + 3);
  const ride = rails.boarding.board(spot(), 500, clear);
  rails.clock(first.end + 4);
  assert.notEqual(ride.along(rails.boarding.coaches), null);
  other.clock(rails.clock());
  const start = rails.clock();
  assert.ok(ride.pull("brake"));
  let stopped;
  for (const [dt, elapsed] of [[1, 1.5], [1, 2], [40, 2], [1, 2.5], [1, 4], [1, 6]]) {
    rails.update(dt, 2);
    other.update(dt, 2);
    assert.ok(Math.abs(rails.clock() - start - elapsed) < 1e-6);
    assert.notEqual(ride.along(rails.boarding.coaches), null);
    assert.equal(ride.exit(), null);
    if (elapsed === 2) {
      const positions = rails.movers.map((car) => car.x);
      assert.ok(positions[2] > 0 && positions[2] + 18 < positions[1]);
      if (stopped) assert.deepEqual(positions, stopped);
      stopped = positions;
      assert.ok(gate.crossing.shut);
      if (dt === 40) ride.pull("brake");
    }
  }
  assert.ok(rails.movers[2].x > stopped[2]);
  assert.equal(gate.crossing.shut, false);
  assert.equal(other.clock(), start + 90);
  assert.ok(!rails.boarding.controls.braking);
  ride.pull("brake");
  rails.clock(first.start);
  rails.update(3);
  assert.equal(rails.clock(), first.start + 3, "a film seek cancels a previous brake");
  ride.pull("brake");
  rails.update(5);
  const time = rails.clock();
  ride.leave();
  rails.update(2);
  assert.equal(rails.clock(), time + 2, "no abandoned emergency stop");
});

test("one center panel turns under the pointer, opens both sides of only this car and closes again", async (t) => {
  const { boarding, clock, update, group } = await railway(t);
  clock(first.start + 3);
  let blocked = false;
  const p = spot(), ride = boarding.board(p, 500, () => !blocked), room = group.children.at(-1);
  const { ahead, side, landing } = ride.exit(), yaw = Math.atan2(ride.car.sin, ride.car.cos);
  const pick = (across, y, z = 0) => {
    const origin = room.localToWorld(new Vector3(0, 2.17, z));
    const target = room.localToWorld(new Vector3(across * 0.7, y, z));
    return ride.handle(new Raycaster(origin, target.sub(origin).normalize()).ray);
  };
  const brake = pick(1, 2.27);
  assert.equal(brake.kind, "brake");
  assert.equal(pick(-1, 1.87), undefined);
  assert.equal(pick(1, 2.27, ahead + 0.8), undefined);
  ride.pull(brake);
  const start = ride.animate(0.1, true), middle = ride.animate(0.24, true);
  assert.ok(start.reach < middle.reach && middle.turn > 0 && middle.turn < Math.PI / 2);
  assert.equal(ride.animate(0.6, true), undefined);
  ride.pull(brake);
  const grip = pick(1, 1.87);
  assert.equal(grip.kind, "door");
  blocked = true;
  assert.ok(ride.pull(grip));
  update(0.6, 0);
  const { aBothDoors: both } = group.children.find((m) => m.geometry?.attributes.aDoors).geometry.attributes;
  assert.equal(both.getX(1), 0.5);
  update(0.6);
  assert.equal(both.getX(1), 1);
  assert.equal(both.getX(0), 0);
  assert.equal(ride.exit(), null);
  blocked = false;
  ride.pull(grip);
  update(1.3);
  assert.equal(both.getX(1), 0);
  assert.equal(ride.exit(), null, "the timetable cannot immediately undo a manual close");
  ride.pull(grip);
  update(1.3);
  assert.equal(ride.walk(yaw, 0, -side, 0.5), undefined);
  const door = ride.walk(yaw, 0, side, 0.5);
  assert.equal(door.landing, landing);
  let disposed = 0;
  for (const mesh of room.children) mesh.geometry.addEventListener("dispose", () => disposed++);
  ride.leave(door);
  assert.equal(disposed, room.children.length);
  assert.deepEqual({ ...p }, landing);
  update(0.1);
  assert.equal(both.getX(1), 0);
});

test("wall buttons open the facing ends, wait for a crossing and close behind a rider in a reversed car", async (t) => {
  const { boarding, clock, update, group, trainCars } = await railway(t);
  clock(first.start + 3);
  const p = spot(), ride = boarding.board(p, 500, clear), room = group.children.at(-1);
  const ends = group.children.find((m) => m.geometry?.attributes.aBothDoors).geometry.attributes.aBothDoors;
  const face = Math.atan2(ride.car.sin, ride.car.cos);
  const pick = (end) => {
    const eye = room.localToWorld(new Vector3(0, 2.17, end * 6));
    const aim = room.localToWorld(new Vector3(-end * 0.79, 1.92, end * 8.78));
    return ride.handle(new Raycaster(eye, aim.sub(eye).normalize()).ray);
  };
  assert.equal(pick(1), undefined, "no passage off the rear cab");
  const button = pick(-1);
  assert.deepEqual(button, { kind: "passage", end: -1 });
  ride.pull("brake");
  ride.pull("door");
  ride.walk(face, 1, 0, 3);
  const blocked = p.clone();
  assert.ok(ride.pull(button));
  assert.deepEqual([ends.getY(0), ends.getY(1)], [-1, -1]);
  ride.animate(0.25, true);
  ride.walk(face, 1, 0, 1);
  assert.deepEqual(p, blocked);
  ride.animate(0.4, true);
  ride.walk(face, 1, 0, 0.7);
  ride.animate(10, true);
  assert.equal(ride.behind(face, 0), 0);
  assert.ok(p.distanceTo(blocked) > 1);
  ride.walk(face, 1, 0, 1);
  assert.equal(ride.car, trainCars[0]);
  assert.ok(!ride.doorsOpen && boarding.controls.opening(trainCars[1]).open);
  assert.ok(boarding.controls.braking);
  ride.pull("brake");
  update(1);
  assert.ok(!boarding.controls.braking && clock() > first.start + 3);
  ride.animate(1, false);
  assert.deepEqual([ends.getY(0), ends.getY(1)], [0, 0]);
  assert.ok(!trainCars[1].occupied);
  assert.equal(ride.pull({ kind: "passage", end: 1 }), false);
  ride.leave();
  assert.ok(!trainCars.some((c) => c.occupied));
});

test("both ends of a middle coach work but neither a locomotive nor the back of the train is a passage", async (t) => {
  const paint = ["#aaa", "#bbb", "#ccc", "#ddd"];
  const line = { name: "Local", long: 500, stops: [[200, 30]], line: [0, 0, 0, 5000, 0, 0] };
  const rails = await buildRails({
    period: 200, cars: { engine: { long: 18, paint, look: "loco" }, coach: { long: 18, paint } },
    trains: { local: { cars: ["engine", "coach", "coach", "-coach"], speed: 17 } },
    routes: [line], trips: [[0, "local", 0]], tracks: [], platforms: [[900, 17, 8, 2200, 0, 0, 0, 33, 0, -2200, 0, 0]],
  }, () => 0, { defines: {}, uniforms: {} }, async () => {}, "us");
  t.after(() => rails.dispose());
  rails.clock(timeline(line, 72 + 3 * GAP, 17).waits[0].start + 3);
  const { group, boarding, trainCars } = rails, before = group.children.length;
  const ends = group.children.find((m) => m.geometry?.attributes.aBothDoors).geometry.attributes.aBothDoors;
  for (const [i, end, neighbor] of [[1, 1], [2, 1, 1], [2, -1, 3], [3, 1]]) {
    const p = new Vector3().copy(trainCars[i].doors[0].landing), ride = boarding.board(p, 500, clear);
    const room = group.children.at(-1), eye = room.localToWorld(new Vector3(0, 2.17, end * 6));
    const aim = room.localToWorld(new Vector3(-end * 0.79, 1.92, end * 8.78));
    const button = ride.handle(new Raycaster(eye, aim.sub(eye).normalize()).ray);
    if (neighbor) {
      assert.deepEqual(button, { kind: "passage", end });
      assert.ok(ride.pull(button));
      assert.equal(ends.getY(i - 1), end);
      assert.equal(ends.getY(neighbor - 1), -1);
      ride.animate(0.6, true);
      ride.walk(Math.PI / 2, -end, 0, 8);
      assert.equal(ride.car, trainCars[neighbor]);
    } else {
      assert.equal(button, undefined);
      assert.equal(ride.pull({ kind: "passage", end }), false);
    }
    ride.leave();
    assert.equal(group.children.length, before);
    assert.ok(!trainCars.some((c) => c.occupied));
    assert.ok(!ends.array.some(Boolean));
  }
});

test("a passenger can open a covered gangway and finish crossing during a terminal reversal", async (t) => {
  const { rails, start, end } = await terminal(t, 0, false, true);
  const { boarding, trainCars, group } = rails;
  rails.clock(start + first.start + 3);
  const p = spot(), ride = boarding.board(p, 700, clear);
  // The joined trip also waits out the return train's 20-second initial stop.
  while (rails.clock() < start + end.end + 20 - 0.5) {
    rails.update(0.1, 2);
    assert.notEqual(ride.along(boarding.coaches), null);
  }
  assert.ok(ride.pull({ kind: "passage", end: -1 }));
  ride.animate(0.6, true);
  const yaw = Math.atan2(ride.car.sin, ride.car.cos);
  ride.walk(yaw, 1, 0, 2);
  const before = p.clone();
  rails.update(0.4, 2);
  assert.notEqual(ride.along(boarding.coaches), null);
  assert.ok(before.distanceTo(p) < 0.2);
  assert.equal(ride.car, trainCars[2]);
  ride.walk(yaw, 1, 0, 2);
  assert.equal(ride.car, trainCars[3]);
  ride.leave();
  assert.ok(!trainCars.some((c) => c.occupied || c.onward));
  for (const m of group.children) assert.ok(!m.geometry?.attributes.aBothDoors?.array.some(Boolean));
});

test("crossing a moving coupling follows both cars on a bend and a grade, including backing out", async (t) => {
  const { boarding, clock, update, trainCars } = await railway(t);
  clock(first.start + 3);
  const p = spot(), ride = boarding.board(p, 500, clear);
  while (trainCars[0].pitch === 0 && clock() < next.start) {
    update(0.04, 2);
    assert.notEqual(ride.along(boarding.coaches), null);
  }
  assert.notEqual(trainCars[0].pitch, 0);
  let face = Math.atan2(ride.car.sin, ride.car.cos);
  ride.walk(face, 1, 0, 4);
  ride.pull({ kind: "passage", end: -1 });
  ride.animate(0.6, true);
  const start = p.clone();
  ride.walk(face, 1, 0, 0.4);
  ride.walk(face, -1, 0, 0.5);
  assert.ok(p.distanceTo(start) < 0.01);
  for (let i = 0; i < 250 && ride.car !== trainCars[0]; i++) {
    const before = p.clone();
    update(0.02, 2);
    const bend = ride.along(boarding.coaches);
    assert.notEqual(bend, null);
    face += bend;
    ride.walk(face, 1, 0, 0.02);
    ride.animate(0.02, true);
    assert.ok(p.distanceTo(before) < 1);
  }
  assert.equal(ride.car, trainCars[0]);
  ride.leave();
  assert.ok(!trainCars.some((c) => c.occupied));
});

test("between stops walk only through a fully open doorway onto supported ground on the chosen side", async (t) => {
  const { boarding, clock, update } = await railway(t);
  clock(first.start + 3);
  let safe = false;
  const p = spot(), ride = boarding.board(p, 500, clear, undefined, (at) => safe ? at.y - 0.8 : undefined);
  clock(first.end + 1);
  const yaw = Math.atan2(ride.car.sin, ride.car.cos);
  ride.pull("door");
  update(0.6);
  ride.along(boarding.coaches);
  assert.equal(ride.walk(yaw, 0, 1, 0.3), undefined);
  update(0.7);
  ride.along(boarding.coaches);
  assert.ok(ride.doorsOpen && !ride.exit(), "Enter is still only for platforms");
  assert.equal(ride.walk(yaw, 0, 1, 0.3), undefined);
  safe = true;
  const exit = ride.walk(yaw, 0, 1, 0.3);
  assert.ok(exit && exit.side === 1);
  const { car } = ride;
  ride.leave(exit);
  assert.ok((p.x - car.x) * car.cos - (p.z - car.z) * car.sin > car.wide + 0.35);
  assert.ok(!boarding.controls.manual);
});

test("a blocked landing is not offered, and losing the train keeps the last clear exit", async (t) => {
  const { boarding, clock, update } = await railway(t);
  clock(first.start + 4);
  const p = spot();
  let open = false;
  const available = () => open;
  assert.equal(boarding.near(p, 500, available), null);
  open = true;
  assert.ok(boarding.near(p, 500, available));
  open = false;
  assert.equal(boarding.board(p, 500, available), null);
  open = true;
  const ride = boarding.board(p, 500, available);
  while (clock() < next.start + 3) {
    update(0.25, 1);
    assert.notEqual(ride.along(boarding.coaches), null);
  }
  const stop = ride.exit().landing;
  ride.walk(Math.atan2(ride.car.sin, ride.car.cos), -1, 0, 4);
  open = false;
  assert.equal(ride.exit(), null);
  assert.equal(ride.along(undefined), null);
  ride.leave();
  assert.deepEqual({ ...p }, stop);
});

test("a passenger stays inside the chosen coach through a pause, bend and grade, then leaves on the new platform", async (t) => {
  const { boarding, clock, update, group, movers } = await railway(t);
  clock(first.start + 4);
  const p = spot(), before = group.children.length, ride = boarding.board(p, 500, clear), room = group.children.at(-1);
  assert.equal(ride.car, movers[1]);
  assert.equal(group.children.length, before + 1);
  const initial = p.clone();
  update(100, 0);
  assert.equal(ride.along(boarding.coaches), 0);
  assert.deepEqual(p, initial);
  assert.equal(ride.exit().side, -1);
  let yaw = ride.yaw, grade = false;
  for (let n = 0; n < 1500 && clock() < next.start + 3; n++) {
    update(0.05, 2);
    const bend = ride.along(boarding.coaches);
    assert.notEqual(bend, null);
    yaw += bend;
    const local = room.worldToLocal(p.clone());
    assert.ok(Math.abs(local.x) < 1e-6 && Math.abs(local.y - 0.66) < 1e-6 && Math.abs(local.z + 4.68) < 1e-6);
    if (Math.abs(ride.car.pitch) > 0.01) grade = true;
    if (clock() > first.end - 1 && clock() < next.start + 0.5) assert.equal(ride.exit(), null);
  }
  assert.ok(grade);
  assert.ok(Math.abs(yaw - ride.yaw + Math.PI / 2) < 1e-6);
  for (const angle of [0, 1, 2, 3, 4, 5]) {
    ride.walk(angle, 1, -1, 12);
    const at = room.worldToLocal(p.clone()), d = ride.behind(angle, 0.1);
    assert.ok(Math.abs(at.x) <= 0.481 && Math.abs(at.z) <= 7.601);
    const eye = room.worldToLocal(p.clone().add(new Vector3(Math.sin(angle) * d * Math.cos(0.1), 1.51 + d * Math.sin(0.1), Math.cos(angle) * d * Math.cos(0.1))));
    assert.ok(Math.abs(eye.x) < 0.74 && Math.abs(eye.z) < 8 && eye.y < 2.95);
  }
  const exit = ride.exit();
  assert.equal(exit.side, 1);
  ride.leave(exit);
  assert.ok(p.x < 218.3 && p.x > 215 && p.z > 90 && p.z < 150 && Math.abs(p.y + 5.2) < 1e-6);
  assert.equal(group.children.length, before);
});

test("loss, replacement, map edge or clock jump returns the rider to the last opening, never another car", async (t) => {
  const { boarding, clock, update, movers } = await railway(t);
  for (const end of ["missing", "replaced", "hidden", "jump", "edge"]) {
    clock(first.start + 3);
    const p = spot(), ride = boarding.board(p, 150, clear), home = ride.exit().landing;
    if (end === "hidden") clock(time.total + 1);
    if (end === "jump") { clock(next.start + 3); assert.equal(ride.exit(), null); }
    if (end === "edge") {
      for (let n = 0; n < 500 && movers[1].x < 143; n++) { update(0.05, 2); assert.notEqual(ride.along(boarding.coaches), null); }
      update(0.25, 2);
    }
    assert.equal(ride.along(end === "missing" ? undefined : end === "replaced" ? [...boarding.coaches] : boarding.coaches), null, end);
    ride.leave();
    assert.deepEqual({ ...p }, home);
  }
});

test("the platform edge holds at a closed door, solid panel or coupling, without boarding a passerby", async (t) => {
  const { boarding, clock, footing } = await railway(t);
  clock(first.start + 4);
  const { car, door } = boarding.near(spot(), 500, clear);
  const p = new Vector3(door.landing.x, 0.8, -1.85);
  const step = (dx, dz) => boarding.threshold(p, footing.standingOn(p), dx, dz, 0.35);
  assert.equal(step(0, 0.2).door, door);
  assert.equal(boarding.board(p, 500, () => false, door), null);
  assert.equal(step(0, -0.2), undefined);
  assert.deepEqual(step(0.2, 0.1), { door: undefined, dx: 0.2, dz: 0 });
  for (p.x of [car.x, car.x + car.long + 0.3]) {
    const edge = step(0, 0.2);
    assert.ok(edge && !edge.door && !edge.dx && !edge.dz);
  }
  p.x = door.landing.x;
  for (const sec of [first.start + 0.8, first.end - 0.5]) {
    clock(sec);
    const blocked = step(0, 0.2);
    assert.ok(blocked && !blocked.door && !blocked.dz);
    assert.equal(boarding.board(p, 500, clear, door), null);
  }
});

test("the stopped coach blocks a walk through the wall without blocking a roof landing", async (t) => {
  const { trainCars, clock, movers } = await railway(t), things = thingsOf(() => 0, roadsOf([])), roof = carryOf();
  clock(first.end - 0.1);
  const p = new Vector3(115, 0.8, -1.45);
  things.drive([], p, trainCars);
  assert.equal(things.push(p, 0.35, 1.8), true);
  assert.ok(p.z < -1.7);
  p.set(115, 8, 0);
  roof.look(p, movers);
  p.y = roof.floor(p.x, p.y, p.z, 0);
  roof.stand(p, false);
  assert.equal(roof.riding, true);
  assert.equal(things.push(p, 0.35, 1.8), false);
});
