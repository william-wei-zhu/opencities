import test from "node:test";
import assert from "node:assert/strict";
import { Raycaster, Vector3 } from "three";
import { buildRails } from "../src/engine/rails.ts";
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
const time = timeline(route, 37.2, train.speed);
const arrival = (from) => { for (let t = from; t < time.total; t++) if (time.waitAt(t)) return time.waitAt(t); };
const first = arrival(0), next = arrival(first.end + 1);
const railway = async (t, chicago = true) => {
  const rails = await buildRails({
    period: 200, cars: { [kind]: { long: 18, nose: 0.9, paint: ["#bfc4c7", "#c60c30", "#3b4147", "#9da3a7"] } },
    trains: { red: train }, routes: [route], tracks: [], trips: [[0, "red", 0]],
    platforms: [[900, 17, 8, 600, 0, 0, 0, 33, 0, -600, 0, 0], [2183, -900, -52, 0, -600, 0, -33, 0, 0, 0, 600, 0]],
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

test("a middle door alone, mismatched fleet or unrelated map cannot enable boarding", async (t) => {
  for (const args of [["us/new-york"], ["hk/hong-kong", "NYCT R188"], ["other", "MTR S-Train"], ["us/new-york", "NYCT R188", false]]) {
    const { boarding, group } = await typedRailway(t, ...args);
    assert.equal(boarding, undefined);
    assert.ok(!group.children.some((m) => m.geometry?.attributes?.aDoors));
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
  assert.equal((await railway(t, false)).boarding, undefined);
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
  const { boarding, clock, movers } = await railway(t), things = thingsOf(() => 0, roadsOf([])), roof = carryOf();
  clock(first.end - 0.1);
  const p = new Vector3(115, 0.8, -1.45);
  things.drive([], p, boarding.coaches);
  assert.equal(things.push(p, 0.35, 1.8), true);
  assert.ok(p.z < -1.7);
  p.set(115, 8, 0);
  roof.look(p, movers);
  p.y = roof.floor(p.x, p.y, p.z, 0);
  roof.stand(p, false);
  assert.equal(roof.riding, true);
  assert.equal(things.push(p, 0.35, 1.8), false);
});
