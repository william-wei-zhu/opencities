import test from "node:test";
import assert from "node:assert/strict";
import { BufferGeometry, Group, Matrix4 } from "three";
import { boardingOf } from "../src/engine/train-boarding.ts";
import { topOf } from "../src/engine/footing.ts";
import { timeline } from "../src/engine/timetable.ts";
import { doorOpening, trainDoors } from "../src/engine/train-doors.ts";

const wait = { start: 20, end: 40 };
const platform = (from, to, side = -1, height = 0.76) => [
  { x: from, y: height, z: side * 1.7 }, { x: to, y: height, z: side * 1.7 },
  { x: to, y: height, z: side * 5 }, { x: from, y: height, z: side * 5 },
];
const facing = (east, x = 0) => new Matrix4().makeRotationY(east ? Math.PI / 2 : -Math.PI / 2).setPosition(x, 0.12, 0);
function cars(platforms, count = 1) {
  const doors = trainDoors(platforms), shape = new BufferGeometry();
  doors.add("cab", shape, count, 18);
  assert.equal(shape.hasAttribute("aInnerDoors"), false);
  return { doors, openings: shape.getAttribute("aDoors") };
}

test("doors open smoothly after arrival, dwell and close before departure, not at a signal", () => {
  const at = (t) => doorOpening(t, wait);
  assert.equal(at(20.1), 0);
  assert.ok(0 < at(20.8) && at(20.8) < at(21.3) && at(21.3) < 1);
  assert.equal(at(30), 1);
  assert.ok(1 > at(38) && at(38) > at(39) && at(39) > 0);
  assert.equal(at(39.8), 0);
  assert.equal(doorOpening(30), 0);
  assert.equal(doorOpening(30, { start: 29, end: 31 }), 0);
});

test("each pilot doorway can open alone, reversed or not, with the same signed slot and landing", () => {
  for (const [pairs, long, step] of [[3, 15.101, 15.101 * 0.26], [5, 22.37, 22.37 * 0.18], [5, 21.2, 21.2 * 0.18]]) {
    const half = (pairs - 1) / 2;
    for (let slot = -half; slot <= half; slot++) {
      const x = slot * step, shape = new BufferGeometry(), doors = trainDoors([platform(x - 0.8, x + 0.8)]);
      doors.add("pilot", shape, 2, long, { pairs, step });
      const { aDoors, aInnerDoors } = shape.attributes;
      const amounts = (i) => [aDoors.getX(i), ...aInnerDoors.array.slice(i * (pairs - 2), (i + 1) * (pairs - 2)), aDoors.getY(i)];
      for (const i of [0, 1]) {
        const sign = i ? -1 : 1, pose = facing(!i);
        const expected = Array(pairs).fill(0);
        expected[half + sign * slot] = sign;
        assert.equal(doors.set("pilot", i, pose, 21, wait), undefined);
        assert.deepEqual(amounts(i), expected.map((v) => v * Math.fround(doorOpening(21, wait))));
        const entries = doors.set("pilot", i, pose, 30, wait);
        assert.deepEqual(amounts(i), expected);
        assert.equal(entries.length, 1);
        assert.ok(Math.abs(entries[0].ahead - sign * x) < 1e-6);
        assert.equal(entries[0].side, sign);
        assert.ok(Math.abs(entries[0].landing.x - x) < 1e-6);
        doors.set("pilot", i, pose, 45);
        assert.deepEqual(amounts(i), Array(pairs).fill(0));
      }
    }
  }
});

test("a partial jamb, split platform or missing landing keeps the center leaves shut", () => {
  const narrow = platform(-1, 1);
  narrow[2].z = narrow[3].z = -2;
  for (const stands of [[platform(-1, 0.6)], [platform(-1, -0.1), platform(0.1, 1)], [narrow]]) {
    const shape = new BufferGeometry(), doors = trainDoors(stands);
    doors.add("pilot", shape, 1, 21.2, { pairs: 5, step: 21.2 * 0.18 });
    assert.deepEqual(doors.set("pilot", 0, facing(true), 30, wait), []);
    assert.deepEqual([...shape.attributes.aInnerDoors.array], [0, 0, 0]);
  }
});

test("a sloped platform uses the height underfoot, but both jambs must still be within half a meter", () => {
  const ring = platform(-10, 10);
  for (const p of ring) p.y += p.x * 0.09;
  const { doors } = cars([ring]);
  const entries = doors.set("cab", 0, facing(true), 30, wait);
  assert.equal(entries.length, 2);
  const car = { x: 0, y: 0.12, z: 0, sin: 1, cos: 0, pitch: 0, wide: 1.43, long: 9, doors: entries };
  const boarding = boardingOf(new Group(), [car]);
  const door = entries[1], p = { x: door.ahead + 0.25, z: -1.85 };
  p.y = topOf(door.platform, p.x, p.z);
  assert.ok(p.y - (car.y + 0.66) > 0.3);
  const edge = boarding.threshold(p, door.platform, 0, 0.2, 0.35);
  assert.equal(edge.door, door);
  assert.equal(boarding.near({ ...p, y: p.y + 0.31 }, 50, () => true), null);
  const ride = boarding.board(p, 50, () => true, edge.door);
  assert.equal(ride.car, car);
  ride.leave();
  const steeper = ring.map((p) => ({ ...p, y: p.y + 0.03 }));
  assert.deepEqual(cars([steeper]).doors.set("cab", 0, facing(true), 30, wait).map((d) => d.ahead), [entries[0].ahead]);
});

test("a train starting at the platform stays still for its whole first stop", () => {
  const { at, waitAt } = timeline({ starts: true, long: 1000, stops: [[0, 20], [585.4, 20]] }, 111.6, 17);
  assert.equal(doorOpening(10, waitAt(10)), 1);
  for (const t of [0, 0.1, 10, 19.9, 20]) assert.equal(at(t), 111.6);
  assert.equal(waitAt(20), undefined);
  assert.ok(at(21) > at(20));
});

test("oppositely facing cabs open toward the same platform, even after seeking to another stop", () => {
  const { doors, openings } = cars([platform(-25, 25), platform(75, 125, 1)], 2);
  for (const [x, stop, sign] of [[0, wait, 1], [100, { start: 60, end: 80 }, -1], [0, wait, 1]]) {
    doors.set("cab", 0, facing(true, x - 9), stop.start + 5, stop);
    doors.set("cab", 1, facing(false, x + 9), stop.start + 5, stop);
    assert.deepEqual([...openings.array], [sign, sign, -sign, -sign]);
  }
  doors.set("cab", 0, facing(true), 45);
  assert.deepEqual([...openings.array], [0, 0, -1, -1]);
});

test("each doorway needs a platform at its level, beside both jambs, on the actual car", () => {
  const { doors, openings } = cars([platform(-4.8, 8), platform(-12, -1, 1, 7.76)], 3);
  doors.set("cab", 0, facing(true), 30, wait);
  doors.set("cab", 1, facing(false), 30, wait);
  doors.set("cab", 2, facing(true, 18.6), 30, wait);
  assert.deepEqual([...openings.array], [0, 1, -1, 0, 0, 0]);
});

test("a third doorway checks both jambs independently of the outer pair", () => {
  const doors = trainDoors([platform(-1, 1), platform(3, 6), platform(15, 18), platform(19.5, 24)]), shape = new BufferGeometry();
  doors.add("metro", shape, 2, 19.1, { pairs: 3, step: 19.1 * 0.26 });
  const { aDoors, aInnerDoors } = shape.attributes;
  doors.set("metro", 0, facing(true), 30, wait);
  doors.set("metro", 1, facing(false, 20), 30, wait);
  assert.deepEqual([...aDoors.array], [0, 1, 0, 0]);
  assert.deepEqual([...aInnerDoors.array], [1, 0]);
  doors.set("metro", 0, facing(true), 40);
  assert.ok([...aDoors.array, ...aInnerDoors.array].every((v) => v === 0));
});
