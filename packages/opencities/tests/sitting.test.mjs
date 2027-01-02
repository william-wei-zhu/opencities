import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import * as THREE from "three";
import { pack } from "../src/engine/garden-kinds.mjs";
import { LIMIT } from "../src/engine/explore/crowd.ts";
import { parksOf } from "../src/engine/explore/parks.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { gamesAround, leanOf, onBench, onLawn, playing, seatedAround } from "../src/engine/explore/sitting.ts";
import { settled, walkers, withinRings } from "../src/engine/explore/walkers.ts";
import { addParks, checkParks, parksFrom } from "../src/builder/parks.mjs";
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

test("restricted grounds within a park are neither playgrounds nor picnic lawns", () => {
  const areas = [row("w1", "park", box(0, 0, 100)),
    { ...row("w2", "playground", box(50, 0, 10)), source_tags: { access: "private" } },
    { ...row("w3", "school", box(-40, 0, 10)), source_tags: { building: "school" } },
    { ...row("w4", "playground", box(0, 30, 10)), source_tags: { location: "roof" } },
    row("w5", "playground", box(0, 0, 10))];
  const { yards, off } = parksFrom([], areas, { center, reach: 1000 });
  assert.deepEqual(yards.map(([id]) => id), ["w5"]);
  assert.ok(off.some(([id]) => id === "w2"));
});

test("school grounds and standalone playgrounds keep only mapped outdoor play equipment, without names", async (t) => {
  const place = { center, reach: 1000 }, school = row("r1", "school", box(0, 0, 30));
  school.geometry.coordinates.push([...box(0, 0, 5), [-5, -5]].map(ll));
  const areas = [school, row("w2", "schoolyard", box(50, 0, 8)), row("w3", "playground", box(-50, 0, 9)), row("w4", "college", box(0, 100, 25)), { ...row("w5", "playground", box(0, -100, 8)), level: 1 }];
  const node = (id, x, tags = {}) => ({ type: "node", id, ...from([x * 2, 0]), tags: { playground: "swing", name: "ignored", ...tags } });
  const slide = { type: "way", id: 9, geometry: [from([100, -2]), from([100, 2])], tags: { playground: "slide" } };
  const folder = mkdtempSync(join(tmpdir(), "parks-"));
  t.after(() => rmSync(folder, { recursive: true }));
  writeFileSync(join(folder, "place.json"), JSON.stringify(place));
  writeFileSync(join(folder, "scene.json"), JSON.stringify({ roads: [] }));
  const rows = { "transportation/segment": [], "base/land_use": areas, playground: [node(1, 0), node(2, 20), node(3, -50), node(4, -50, { indoor: "yes" }), node(5, 200), node(6, 20, { location: "underground" }), slide] };
  await addParks(folder, () => {}, { read: (kind) => rows[kind] });
  const file = JSON.parse(readFileSync(join(folder, "parks.json"), "utf8")), { equipment } = file;
  assert.deepEqual(file.yards.map(([id]) => id), ["r1", "w2", "w3"]);
  assert.ok(!JSON.stringify(file).includes("ignored"));
  assert.deepEqual(equipment.map(([id, kind, , , turn]) => [id, kind, turn]), [["n2", "swing", 0], ["n3", "swing", 0], ["w9", "slide", 90]]);
  assert.deepEqual(checkParks(file, place), []);
  assert.ok(checkParks({ ...file, equipment: [["n1", "swing", ...center, 0]] }, place).length);
  assert.ok(checkParks({ ...file, equipment: [[...equipment[0], "ignored"]] }, place).length);
  const parks = parksOf(file, null, ([lat, lon]) => { const [x, y] = project(center).exact({ lat, lon }); return [x / 2, -y / 2]; });
  assert.equal(parks.equipment[2].turn, Math.PI / 2);
  const yard = withinRings(parks.yards), { games } = all(gamesAround(0, 0, parks.yards, parks.equipment, flat, yard));
  assert.ok(games.length >= 2);
  assert.deepEqual(all(gamesAround(0, 0, parks.yards, parks.equipment, flat, yard)).games, games);
  for (const game of games) for (let t = 0; t < 8; t += 0.1) for (let i = 0; i < 3; i++) {
    const { x, z } = playing(game, t, i);
    assert.ok(yard(x, z) && parks.equipment.every((p) => Math.hypot(p.x - x, p.z - z) > 2));
  }
  assert.deepEqual(all(gamesAround(0, 0, parks.yards, [], flat, () => false)), { games: [], lamps: [] });
  const narrow = [box(0, 0, 3).flat()];
  const small = all(gamesAround(0, 0, narrow, [], flat, withinRings(narrow)));
  assert.deepEqual(small, { games: [], lamps: [{ x: 0, z: 0 }] });
});

test("play shares the crowd limit, and dusk empties and lights a school and a playground without moving the camera", async (t) => {
  const fetch = globalThis.fetch, bitmap = globalThis.createImageBitmap;
  t.after(() => { globalThis.fetch = fetch; if (bitmap) globalThis.createImageBitmap = bitmap; else delete globalThis.createImageBitmap; });
  const file = readFileSync(new URL("../../../site/public/drive/people.bin", import.meta.url));
  globalThis.fetch = async () => new Response(file);
  globalThis.createImageBitmap = async () => ({ close() {} });
  const made = parksFrom([], [row("w1", "school", box(0, 0, 14)), row("w2", "playground", box(35, 0, 10))], { center, reach: 1000 });
  const slide = from([16, 0]);
  const parks = parksOf({ ...made, equipment: [["n3", "slide", slide.lat, slide.lon, 0]] }, null, ([lat, lon]) => {
    const [x, y] = project(center).exact({ lat, lon }); return [x / 2, -y / 2];
  });
  const { yards } = parks, yard = withinRings(yards), school = withinRings([yards[0]]);
  const map = { water: [], islands: [], land: [], green: yards, inland: true, reach: 1000 };
  const roads = roadsOf([[6, -300, 60, 300, 60], [6, -300, -60, 300, -60]]), at = new THREE.Vector3();
  for (const small of [true, false]) {
    let night = false;
    const scene = new THREE.Scene(), crowd = await walkers({ scene, map, parks, roads, small, benches: () => benches, signal: new AbortController().signal, uniforms: {}, clear: open, ground: flat, floor: flat, dark: () => night });
    const step = () => crowd.follow(at, 0.04, false, 0);
    for (let i = 0; i < 80; i++) step();
    const playing = () => crowd.who.filter((p) => yard(p.x, p.z));
    assert.equal(playing().length, small ? 3 : 6);
    assert.equal(playing().filter((p) => school(p.x, p.z)).length, 3);
    assert.equal(crowd.who.length, small ? LIMIT / 2 : LIMIT);
    const glow = scene.children[0].children.find((p) => p.material?.blending === THREE.AdditiveBlending);
    assert.equal(glow.visible, false);
    night = true; step();
    assert.deepEqual(playing(), []);
    assert.ok(glow.visible);
    const lit = glow.geometry.attributes.position;
    for (const ring of yards) {
      const inside = withinRings([ring]);
      assert.ok(Array.from({ length: lit.count / 3 }, (_, i) => i * 3).some((i) => inside(lit.getX(i), lit.getZ(i))));
    }
    night = false; step();
    assert.ok(playing().length >= 3 && !glow.visible);
    crowd.dispose();
    assert.equal(scene.children.length, 0);
  }
});
