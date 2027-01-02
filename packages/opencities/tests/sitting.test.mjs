import assert from "node:assert/strict";
import test from "node:test";
import { pack } from "../src/engine/garden-kinds.mjs";
import { parksOf } from "../src/engine/explore/parks.ts";
import { leanOf, onBench, onLawn, seatedAround } from "../src/engine/explore/sitting.ts";
import { settled } from "../src/engine/explore/walkers.ts";
import { parksFrom } from "../src/builder/parks.mjs";
import { project } from "../src/builder/geo.mjs";

const flat = () => 0, open = () => true, all = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };
const benches = Array.from({ length: 200 }, (_, i) => ({ kind: "bench", x: (i % 20) * 7 - 70, y: 0, z: Math.floor(i / 20) * 7 - 35, turn: i, posts: [] }));

test("people sit on the seat of a bench and look away from its back", () => {
  let one = 0, two = 0;
  for (const b of benches) {
    const on = onBench(b, 14);
    if (on.length === 1) one++; else if (on.length) two++;
    for (const p of on) {
      // Back to the bench's own directions: along the seat, and none in front of it.
      const dx = p.x - b.x, dz = p.z - b.z;
      assert.ok(Math.abs(Math.abs(dx * Math.cos(b.turn) - dz * Math.sin(b.turn)) - 0.42) < 1e-9 && Math.abs(dx * Math.sin(b.turn) + dz * Math.cos(b.turn)) < 1e-9);
      assert.ok(Math.cos(p.yaw - b.turn) > 0.9);
    }
    if (on.length > 1) assert.notEqual(on[0].who, on[1].who);
  }
  assert.ok(one > 15 && two > 15 && one + two < 130, `${one} alone and ${two} pairs`);
});

test("a circle on the grass looks to its middle, and on a slope people lean with it and look down", () => {
  const slope = (x) => -0.2 * x, seeds = Array.from({ length: 300 }, (_, i) => i / 300);
  for (const seed of seeds) {
    const group = onLawn(5, 5, seed, 14, flat, open);
    assert.ok(group.length >= 1 && group.length <= 4);
    if (group.length > 2) for (const p of group) assert.ok((5 - p.x) * -Math.sin(p.yaw) + (5 - p.z) * -Math.cos(p.yaw) > 0.9);
    for (const [i, p] of group.entries()) for (const q of group.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1);
    for (const p of onLawn(0, 0, seed, 14, slope, open)) assert.ok(p.up[0] > 0.19 && p.up[1] > 0.97);
    const [alone, ...others] = onLawn(0, 0, seed, 14, slope, open);
    if (!others.length) assert.ok(-Math.sin(alone.yaw) > 0.9);
  }
  assert.equal(leanOf((x) => 0.5 * x, 0, 0), null);
  assert.equal(leanOf((x) => (x > 0.3 ? 0.4 : 0), 0, 0), null);
  assert.deepEqual(onLawn(0, 0, 0.1, 14, flat, () => false), []);
});

test("lawns fill only inside a park and by day, the same people every time, and nobody sits in the rain", () => {
  const ask = (o) => all(seatedAround(0, 0, { benches, count: 14, ground: flat, park: (x) => x > 0, free: open, wet: false, dark: false, ...o }));
  const day = ask({}), grass = day.filter((p) => p.up);
  assert.ok(grass.length > 10 && grass.every((p) => p.x > -1.5));
  assert.deepEqual(day, ask({}));
  assert.ok(ask({ dark: true }).length < day.length / 2);
  assert.ok(ask({ park: null }).every((p) => !p.up));
  assert.deepEqual(ask({ wet: true }), []);
  const moved = all(seatedAround(10, 0, { benches, count: 14, ground: flat, park: (x) => x > 0, free: open, wet: false, dark: false })), near = (p) => Math.hypot(p.x - 5, p.z) < 50;
  assert.deepEqual(moved.filter(near).map((p) => p.seed).sort(), day.filter(near).map((p) => p.seed).sort());
  assert.equal(settled(day[0]).speed, 0);
});

const center = [42.36, -71.06], { from } = project(center), ll = ([x, y]) => { const p = from([x * 2, y * 2]); return [p.lon, p.lat]; };
const row = (id, cls, points, line = false) => ({ class: cls, sources: [{ dataset: "OpenStreetMap", record_id: `${id}@1` }], geometry: line ? { type: "LineString", coordinates: points.map(ll) } : { type: "Polygon", coordinates: [[...points, points[0]].map(ll)] } });
const box = (x, y, r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];

test("a park keeps its own part of a path, and leaves out graves, steps and driveways", () => {
  const areas = [row("w1", "park", box(0, 0, 50)), row("w2", "pitch", box(20, 20, 8)), row("w3", "pitch", box(300, 300, 8)), row("w4", "cemetery", box(-30, 0, 10)), row("w5", "pedestrian", box(100, 100, 12)), row("w6", "park", box(200, 0, 5))];
  const lines = [row("w10", "footway", [[-90, 0], [90, 0]], true), row("w11", "steps", [[0, -40], [0, 40]], true), row("w12", "service", [[10, -40], [10, 40]], true)];
  const made = parksFrom(lines, areas, { center, reach: 1000 });
  assert.deepEqual([made.parks, made.off, made.squares].map((l) => l.map(([id]) => id)), [["w1"], ["w2", "w4"], ["w5"]]);
  assert.deepEqual(made.paths.map(([id]) => id), ["w10", "w10-2"]);
  const spot = ([lat, lon]) => { const [x, y] = project(center).exact({ lat, lon }); return [x / 2, -y / 2]; };
  const { walks } = parksOf(made, null, spot);
  for (const [wide, ...l] of walks) { assert.equal(wide, 2.4); for (let i = 0; i < l.length; i += 2) assert.ok(Math.abs(l[i] / 2) <= 51 && !(l[i] / 2 > -38 && l[i] / 2 < -22)); }
});

test("where footpaths are drawn, people walk on those, but not up the steps", () => {
  const line = pack([[42.36, -71.06], [42.361, -71.06]]), drawn = { paths: [["w1", "stone", line, 3], ["w2", "steps", line, 2]], squares: [["w3", "stone", line, line], ["w4", "stone", line]] };
  const made = parksOf({ parks: [["w9", line]], off: [], paths: [["w8", line, 2]], squares: [] }, drawn, ([lat, lon]) => [lon, lat]);
  assert.deepEqual([made.walks.map(([w]) => w), made.squares.length, made.parks.length], [[3], 1, 1]);
});
