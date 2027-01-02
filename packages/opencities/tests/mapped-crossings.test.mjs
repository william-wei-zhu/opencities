import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, Vector2, Vector3 } from "three";
import { crossingLights } from "../src/engine/crossing-lights.ts";
import { KINDS } from "../src/engine/fleet-kinds.ts";
import { gatesOf } from "../src/engine/gates.ts";
import { mappedCrossings, mappedStreets } from "../src/engine/mapped-crossings.ts";
import { moveCars } from "../src/engine/traffic.ts";

const street = (north, up) => ({
  points: [new Vector2(-80, north), new Vector2(80, north)],
  heights: up === undefined ? undefined : [up, up],
});
const track = (east, skew = 0, y = 10.4) => ({
  line: [-50, 50].map((d) => ({ x: east + d * skew, z: d - 25, y })),
  at: [0, 100 * Math.hypot(1, skew)],
});
const gates = (streets, tracks = [track(-15)]) => gatesOf(streets, tracks, () => 10);
const row = ["n1", -150, 250, 104, 9, 1];

test("one installation on a skew double track, even when only one outside rail is mapped", () => {
  const { crossings, gates: [[gate]] } = gates([street(25)], [track(-15, -1.8), track(-5, -1.8)]);
  const arm = ["n2", -50, 250, 104, 9, 2], middle = ["n3", -100, 250, 104, 9, 3];
  for (const [rows, flags] of [[[row], 1], [[arm], 2], [[row, arm, row], 3], [[arm, row], 3], [[middle], 3]]) {
    const mapped = mappedCrossings(crossings, rows);
    assert.equal(mapped.size, 1);
    const { width, flags: fitted } = mapped.get(gate.crossing);
    assert.equal(width, 9);
    assert.equal(fitted, flags);
    assert.equal(gate.crossing.trains.length, 2);
  }
});

test("accept the same street reversed, but never choose between distinct streets or conflicting widths", () => {
  const reverse = street(25);
  reverse.points.reverse();
  const { crossings } = gates([street(25), reverse]);
  assert.deepEqual([...mappedCrossings(crossings, [row]).keys()], [crossings[0]]);
  const close = gates([street(24), street(26), street(25)]).crossings;
  assert.equal(mappedCrossings(close, [row]).size, 0);
  assert.equal(mappedCrossings(crossings, [row, ["n2", -150, 250, 104, 6, 1]]).size, 0);
  const boundary = gates([street(24.998), street(25.002)]).crossings;
  const west = ["n1", -150, 235, 104, 9, 1], east = ["n2", -150, 265, 104, 9, 2];
  const shared = mappedCrossings(boundary, [west, east]);
  assert.equal(shared.size, 1);
  assert.equal(shared.get(boundary[0]).flags, 3);
  assert.equal(mappedCrossings(boundary, [west, ["n2", -150, 265, 104, 6, 2]]).size, 0);
});

test("no hardware without a verified gate at the right height and angle", () => {
  const { crossings } = gates([street(25)]);
  for (const rows of [undefined, [], [["n1", -150, 250, 122, 9, 1]], [["n1", -150, 250, 104, 9, 4]], [["n1", -100, 250, 104, 9, 3]]]) {
    assert.equal(mappedCrossings(crossings, rows).size, 0);
  }
  for (const other of [[], gates([street(25)], [track(-15, 3)]).crossings, gates([street(25, 18)], [track(-15, 0, 18)]).crossings]) {
    assert.equal(mappedCrossings(other, [row]).size, 0);
  }
});

test("add only the missing street: a traffic route on a bridge doesn't cover the road below", () => {
  const roads = [[9, -400, 50, 400, 50], [9, -400, 64, 400, 64], [9, -400, 90, 400, 90], [6, -400, 90, 400, 90]];
  const rows = [row, ["n2", -150, 450, 104, 6, 2]];
  const traffic = [street(25), street(45, 18)];
  const extra = mappedStreets(roads, rows, traffic);
  assert.equal(extra.length, 1);
  const { crossings, gates: [[gate]] } = gates(traffic.concat(extra));
  const mapped = mappedCrossings(crossings, rows);
  assert.equal(mapped.size, 2);
  assert.equal(mapped.get(gate.crossing).flags, 1);
  assert.equal(mapped.get(crossings[1]).flags, 2);
  assert.deepEqual(mappedStreets(roads, undefined, traffic), []);
});

test("a street split between tracks still has one pair of approaches outside both", () => {
  const roads = [[9, -160, 50, -26, 50], [9, -26, 50, 160, 50]];
  const extra = mappedStreets(roads, [row]);
  const { crossings } = gates(extra, [track(-15), track(-11)]);
  assert.equal(mappedCrossings(crossings, [row]).size, 1);
  assert.equal(crossings[0].trains.length, 2);
});

const service = {
  period: 180,
  running: [{ index: 0, start: 0, way: { scale: 1 }, cars: [{ behind: 2, long: 4 }], time: { total: 150, at: (t) => t } }],
};

test("one mapped installation controls duplicate and reversed routes on every timetable seek", () => {
  const reverse = street(25);
  reverse.points.reverse();
  const { crossings } = gates([street(25), street(25), reverse, street(0)]);
  const sites = mappedCrossings(crossings, [["n1", -150, 250, 104, 9, 3]]);
  const lights = crossingLights(crossings, [0, 0], service, { sites, left: false });
  try {
    assert.deepEqual(lights.group.children.map((mesh) => mesh.count), [2]);
    for (const [clock, shut] of [[23, false], [25, true], [25, true], [50, true], [64, true], [68, false], [-116, true], [248, false]]) {
      // The ordinary train detector runs before the scheduled equipment each frame.
      for (const c of crossings) c.shut = !shut;
      lights.update(clock);
      assert.deepEqual(crossings.map((c) => c.shut), [shut, shut, shut, !shut], `clock ${clock}`);
    }
  } finally {
    lights.dispose();
  }
});

test("a returning bus on the reversed route uses both physical approaches' clearances", () => {
  const { crossings, gates: stops } = gates([
    street(25), { points: [new Vector2(1, 25), new Vector2(-160, 25)] },
  ], [track(-15, -1.5), track(-5, 1)]);
  const sites = mappedCrossings(crossings, [["n1", -150, 250, 104, 9, 3]]);
  const lights = crossingLights(crossings, [0, 0], service, { sites, left: false });
  try {
    const [mesh] = lights.group.children, seat = new Matrix4();
    assert.equal(mesh.count, 2);
    assert.deepEqual(stops[1].map((g) => g.way), [1, -1], "keep the stop before the short route's start");
    for (const { at, way } of stops[0]) {
      const reversed = stops[1].find((g) => g.way === -way);
      assert.ok(Math.abs(at - 80 - (1 - reversed.at)) < 1e-8, `same stop on physical approach ${way}`);
    }
    mesh.getMatrixAt(1, seat);
    const kind = 5, total = 161, bus = { at: total - 40, speed: 11, now: 11, total, kind, route: 1 };
    const drive = (steps) => { for (let i = 0; i < steps; i++) moveCars([bus], 0.05, null, [[bus]], stops); };
    lights.update(78);
    drive(200);
    const gap = 1 - bus.at - (seat.elements[12] + 0.45) - KINDS[kind].long;
    assert.equal(bus.now, 0);
    assert.ok(gap >= 1 && gap < 2, `waiting ${gap} m before the lowered arm`);
    lights.update(130);
    drive(100);
    assert.ok(1 - bus.at < -15, "the bus continues across both tracks after the arms rise");
  } finally {
    lights.dispose();
  }
});

test("same-width streets keep their own lights or arms, and both stop traffic", () => {
  const { crossings } = gates([street(25), street(55), street(0)]);
  const sites = mappedCrossings(crossings, [row, ["n2", -150, 550, 104, 9, 2]]);
  const lights = crossingLights(crossings, [0, 0], service, { sites, left: false });
  try {
    const meshes = lights.group.children;
    assert.deepEqual(meshes.map((m) => m.count), [2, 2]);
    const parts = meshes.map((m) => m.geometry.attributes);
    const lamp = parts.find((p) => !p.aArm.array.some(Boolean)), barrier = parts.find((p) => p.aArm.array.some(Boolean));
    assert.ok(lamp?.aLens.array.some((v) => v >= 0));
    assert.ok(barrier?.aLens.array.every((v) => v < 0));
    lights.update(-3);
    assert.ok(barrier.aState.getX(0) > 0.1, "no lights-only lead time on a bare barrier");
    lights.update(25);
    assert.deepEqual(crossings.map((c) => c.shut), [true, true, false]);
    assert.equal(barrier.aState.getX(0), 1);
    assert.equal(barrier.aState.getZ(0), -1);
    assert.equal(lamp.aState.getZ(0), 0);
    lights.update(25.5);
    assert.equal(lamp.aState.getZ(0), 1);
    lights.update(61);
    assert.equal(barrier.aState.getY(0), 1);
    assert.equal(lamp.aState.getZ(0), -1, "no wait for a nonexistent arm to rise");
    assert.ok(crossings.every((c) => !c.shut));
  } finally {
    lights.dispose();
  }
});

test("both approaches of a skew crossing have their arms on the driving side and swing up, not underground", () => {
  for (const left of [false, true]) {
    const { crossings, gates: [stops] } = gates([street(25)], [track(-15, 1)]);
    const sites = mappedCrossings(crossings, [["n1", -150, 250, 104, 9, 3]]);
    const lights = crossingLights(crossings, [0, 0], service, { sites, left });
    try {
      const [mesh] = lights.group.children, seat = new Matrix4();
      const { aArm, aState, position } = mesh.geometry.attributes;
      let tip = 0;
      for (let i = 0; i < aArm.count; i++) if (aArm.getX(i) && Math.abs(position.getX(i)) > Math.abs(tip)) tip = position.getX(i);
      for (const [i, { at, way }] of stops.entries()) {
        mesh.getMatrixAt(i, seat);
        const { x, z } = new Vector3().setFromMatrixPosition(seat);
        assert.ok((z + 25) * way * (left ? -1 : 1) > 4.5, "mast beyond the entering lane");
        assert.ok((-15 + (z + 25) - x) * way > 5.6, "mast clear of the diagonal rail");
        assert.ok((x - (at - 80)) * way > 3, "queue stops before the arm");
        lights.update(0);
        assert.ok(-tip * aState.getY(0) > 5, "raised above pivot");
        lights.update(70);
        const end = new Vector3(tip * aState.getX(0), 1.2, 0.45).applyMatrix4(seat);
        assert.ok(Math.abs(end.z + 25) < 0.01, "lowered to the road center, not over the sidewalk");
        assert.ok(aState.getZ(0) >= 0);
      }
    } finally {
      lights.dispose();
    }
  }
});

test("a supplied inventory never falls back to the Chicago survey", () => {
  const center = [41.888005, -87.641375];
  const { crossings } = gates([{ points: [new Vector2(0, -80), new Vector2(0, 80)] }], [
    { line: [{ x: -50, z: 0, y: 10 }, { x: 50, z: 0, y: 10 }], at: [0, 100] },
  ]);
  const mapped = crossingLights(crossings, center, service, { sites: new Map(), left: false });
  const chicago = crossingLights(crossings, center, service);
  try {
    assert.equal(mapped.group.children.length, 0);
    assert.equal(chicago.group.children[0].count, 2);
  } finally {
    mapped.dispose();
    chicago.dispose();
  }
});
