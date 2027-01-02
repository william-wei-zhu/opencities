import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/builder/geo.mjs";
import { railEquipment } from "../src/builder/rail-equipment.mjs";

const place = { center: [52.24, 21.011], reach: 100 };
const at = (x, y) => project(place.center).from([2 * x, 2 * y]);
const node = (id, x, y, tags) => ({ type: "node", id, ...at(x, y), tags });
const way = (points, tags) => ({ type: "way", tags: { railway: "rail", ...tags }, nodes: points.map((p) => p.id), geometry: points.map(({ lat, lon }) => ({ lat, lon })) });
const left = node(1, -40, 10), right = node(2, 40, 10);
const light = { railway: "signal", "railway:signal:main:form": "light", "railway:signal:position": "left", "railway:signal:direction": "backward" };
const crossing = { railway: "level_crossing", "crossing:light": "yes" };
const end = { railway: "buffer_stop" };
const track = [1, 400, 100, 7, -800, 0, -4];
const road = [8.5, 0, -60, 0, 80];
const read = (s, { ways = [way([left, s, right])], tracks = [track], roads = [road] } = {}) => railEquipment({ tracks }, ways, [s], place, { roads });

test("signals follow the OSM way even on a reversed custom track, with its interpolated height and the driver's side", () => {
  const a = node(12345678901, -20, 10, light), b = node(8, 20, 10, { ...light, "railway:signal:direction": "forward" });
  const rails = { tracks: [track], equipment: { buffers: [] } }, before = structuredClone(rails);
  assert.deepEqual(railEquipment(rails, [way([left, a, b, right])], [a, b, a], place, { roads: [] }), {
    signals: [["n8", 200, 100, 6, 90, -1], ["n12345678901", -200, 100, 4, 270, 1]],
  });
  assert.deepEqual(rails, before);
});

test("no unverified direction, side, light, node membership, or way continuation", () => {
  const s = node(3, 0, 10, light);
  for (const tags of [{ "railway:signal:position": "overhead" }, { "railway:signal:direction": "both" }, { "railway:signal:main:form": "sign" }]) {
    assert.equal(read({ ...s, tags: { ...light, ...tags } }), undefined);
  }
  assert.equal(read(s, { ways: [way([left, right])] }), undefined);
  assert.equal(read(s, { ways: [way([left, s]), way([right, s])] }), undefined);
  assert.equal(read(s, { ways: [way([left, s, right]), way([s, node(4, 30, 25)])] }), undefined);
  const broken = way([left, s, right]);
  broken.geometry[2] = null;
  assert.equal(read(s, { ways: [broken] }), undefined);
  assert.deepEqual(read(s, { ways: [way([left, s]), way([s, right])] }).signals, [["n3", 0, 100, 5, 270, 1]]);
});

test("a real buffer needs one matching end, not a through track, switch, or clipped edge", () => {
  const a = node(3, -40, 10, end), b = node(4, 40, 10, end);
  assert.deepEqual(railEquipment({ tracks: [track] }, [way([a, b])], [b, a], place, {}), {
    buffers: [["n3", -400, 100, 3, 270], ["n4", 400, 100, 7, 90]],
  });
  assert.equal(read(a, { ways: [way([a, b]), way([a, node(7, -70, 20)])] }), undefined);
  assert.equal(read(a, { ways: [way([a, b])], tracks: [track, [1, -400, -100, 3, 0, 400, 0]] }), undefined);
  assert.equal(read(a, { ways: [way([a, b])], tracks: [[1, -407, 100, 3, 807, 0, 0]] }), undefined);
  const middle = node(5, 0, 10, end), edge = node(6, 100, 10, end);
  assert.equal(read(middle, { ways: [way([left, middle])] }), undefined);
  assert.equal(read(middle, { tracks: [[1, -400, 100, 3, 400, 0, 0]] }), undefined);
  assert.equal(read(edge, { ways: [way([left, edge])], tracks: [[1, -400, 100, 3, 1400, 0, 0]] }), undefined);
});

test("don't jump a gap or pick between nearby tracks or grades, or set a signal in a neighboring train", () => {
  const s = node(3, 0, 10, light);
  assert.equal(read(s, { ways: [way([left, s, right], { tunnel: "yes" })] }), undefined);
  assert.equal(read(s, { tracks: [[1, -400, 100, 3, 398, 0, 0], [1, 2, 100, 3, 398, 0, 0]] }), undefined);
  for (const other of [[1, 400, 105, 5, -800, 0, 0], [3, 400, 100, 75, -800, 0, 0], [1, 400, 135, 5, -800, 0, 0]]) {
    assert.equal(read(s, { tracks: [track, other] }), undefined);
  }
  const bridge = [3, -400, 100, 75, 400, 0, 1, 400, 0, -1];
  assert.equal(read(s, { tracks: [bridge] }), undefined);
  assert.deepEqual(read(s, { tracks: [bridge], ways: [way([left, s, right], { bridge: "yes" })] }).signals, [["n3", 0, 100, 76, 270, 1]]);
});

test("crossings record only the explicitly mapped equipment on a matching at-grade street", () => {
  const s = node(3, 0, 10, crossing);
  for (const [lights, barrier, flags] of [["yes", "no", 1], ["no", "half", 2], ["yes", "double_half", 3]]) {
    const tags = { ...crossing, "crossing:light": lights, "crossing:barrier": barrier };
    assert.deepEqual(read({ ...s, tags }), { crossings: [["n3", 0, 100, 5, 8.5, flags]] });
  }
  assert.equal(read({ ...s, tags: { railway: "level_crossing", "crossing:barrier": "unknown" } }), undefined);
  assert.equal(read(s, { tracks: [[1, -400, 100, 40, 800, 0, 0]] }), undefined);
  assert.equal(read(s, { tracks: [[7, -400, 100, 0, 800, 0, 0]] }), undefined);
  for (const roads of [[], [[5, -80, 20, 80, 20]], [[5, 0, 20, 0, 100]], [road, [5, -80, -60, 80, 100]]]) assert.equal(read(s, { roads }), undefined);
  const hills = { half: 100, across: 2, steps: [100, 0, 0, 0] };
  assert.deepEqual(railEquipment({ tracks: [[1, -400, 100, 103, 800, 0, 0]] }, [way([left, s, right])], [s], place, { roads: [road], hills }),
    { crossings: [["n3", 0, 100, 103, 8.5, 1]] });
});
