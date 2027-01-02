import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Raycaster, Vector3 } from "three";
import { flushingLine } from "../src/engine/flushing-line.ts";
import { topped, topOf } from "../src/engine/footing.ts";
import { groundOf } from "../src/engine/hills.ts";
import { buildRails, deltas, FINE, GAP, lineOf } from "../src/engine/rails.ts";
import { boardingStripe, distances, extendTunnel } from "../src/engine/subway.ts";
import { timeline } from "../src/engine/timetable.ts";
import { followTrain } from "../src/engine/train-follow.ts";

const read = (id, file = "rails") => JSON.parse(readFileSync(new URL(`../../../places/${id}/${file}.json`, import.meta.url)));
const p = (x, z, y) => ({ x, z, y });
// Exact scene vertices from the roofed leads and route lines in rails.json.
// Limit the trials to the Queens approach and the Ocean Park side of the hill.
const queens = [
  { lines: ["7", "<7>"], mouth: p(3157, 1926.6, 7.1), join: p(3062.9, 1955.7, 7.1), limit: p(2589.5, 1886.7, 1.1) },
  { lines: ["7", "<7>"], mouth: p(3158.3, 1930.7, 7.1), join: p(3105.8, 1947, 5.6), limit: p(2587.6, 1890.6, 1.1) },
];
const ocean = [
  { lines: ["SIL"], mouth: p(912.9, 3941.9, 27.5), join: p(873.9, 3864.3, 25.4), limit: p(609.6, 3431.3, 45.7) },
  { lines: ["SIL"], mouth: p(918, 3940.1, 27.9), join: p(891.2, 3879.2, 25.2), limit: p(631, 3452.8, 45.2) },
];

// The S-Train rebuild no longer contains the two trial endpoints. Keep just
// the surveyed bends from the earlier OSM routes for the positive test.
function oceanTrial(data) {
  const paths = [
    [ocean[0].mouth, p(905.5, 3923.4, 26.4), p(897.6, 3906.6, 26.4), p(896, 3903.3, 25),
      p(892.1, 3896.2, 24.5), p(889, 3890.5, 24.3), p(884.4, 3882, 24.6), ocean[0].join,
      p(738.7, 3642.7, 35.8), p(732.5, 3632.7, 36.3), p(720.3, 3612.5, 37.2), p(714.1, 3602.5, 37.7),
      p(640.4, 3481.6, 43.4), ocean[0].limit],
    [ocean[1].mouth, p(911.5, 3921.3, 26.7), p(904.2, 3904.5, 26.7), p(902.7, 3901.2, 25.3),
      p(899.4, 3894.9, 24.9), p(897.8, 3891.8, 24.9), p(894.5, 3885.5, 24.9), ocean[1].join,
      p(873.8, 3850.4, 26.6), p(842.6, 3799.5, 29), p(662.2, 3503.7, 42.8), ocean[1].limit],
  ];
  return { ...data, routes: data.routes.map((route) => {
    if (route.name !== "SIL") return route;
    const line = lineOf(route.line), reverse = route.hidden[0][1] > 3000;
    if (reverse) line.reverse();
    const path = paths[reverse ? 1 : 0], start = line.findIndex((q) => q.x === path[0].x && q.z === path[0].z);
    const end = line.findIndex((q, i) => i > start && q.z < path.at(-1).z);
    assert.ok(start >= 0 && end > start);
    line.splice(start, end - start, ...path);
    return { ...route, line: deltas(reverse ? line.reverse() : line) };
  }) };
}

test("the rebuilt South Island Line does not open a tunnel from an obsolete survey", () => {
  const data = read("hk/hong-kong");
  for (const section of ocean) assert.equal(extendTunnel(data, section), data);
});

test("a route beside two disconnected lips or both sides cannot pick a boarding edge", () => {
  const route = deltas([p(0, 0, 0), p(40, 0, 0)]);
  for (const ring of [
    [[0, 2], [10, 2], [10, 4], [30, 4], [30, 2], [40, 2], [40, 6], [0, 6]],
    [[0, 1.5], [40, 1.5], [40, 2.4], [0, 2.4]],
  ]) assert.equal(boardingStripe(topped(ring.map(([x, z]) => p(x, z, 1))), route, -1), undefined);
});

test("the 7 local and express center on the boarding edges at Court Sq and Hunters Point in both directions", () => {
  const id = "us/new-york", { data, calls } = flushingLine(read(id), read(id, "place").center);
  assert.equal(calls.length, 4);
  for (const { deck } of calls) {
    const services = [];
    for (const route of data.routes) {
      if (route.name !== "7" && route.name !== "<7>") continue;
      const { at, nearest } = distances(lineOf(route.line));
      const lip = lineOf(data.platforms[deck]).map(nearest).filter((p) => p.far < 2.5).map((p) => p.along);
      if (lip.length < 2) continue;
      const center = (Math.min(...lip) + Math.max(...lip)) / 2;
      assert.ok(route.stops.some(([s]) => Math.abs(s * at.at(-1) / route.long - center) < 0.05), `${route.name} at deck ${deck}`);
      services.push(route.name);
    }
    assert.deepEqual(services.sort(), ["7", "<7>"]);
  }
});

test("the Flushing Line ceiling meets at one height with the same lamps over both tracks", async (t) => {
  const id = "us/new-york", original = read(id), { center } = read(id, "place");
  const tracks = original.tracks.filter((v) => queens.some(({ mouth }) => v[1] === mouth.x * 10));
  const car = { ...Object.values(original.cars)[0], fleet: "NYCT R188", middleDoor: true };
  const rails = await buildRails({ ...original, tracks, platforms: original.platforms.slice(77, 79),
    of: undefined, masts: [], trips: [], cars: { car } },
    () => 20, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id, center, roads: [] });
  t.after(() => rails.dispose());
  const surfaces = rails.group.children.filter((m) => m.material?.defines?.RAIL_LAMPS && m.material.depthWrite);
  for (const [x, z] of [[2910, 1968.8], [2860, 1956.4], [2800, 1941.525]]) {
    const cast = (dy) => new Raycaster(new Vector3(x, 3, z), new Vector3(0, dy, 0)).intersectObjects(surfaces, false);
    const roof = cast(1), bed = cast(-1);
    assert.equal(roof.length, 2);
    assert.equal(bed.length, 2);
    const step = roof[1].distance - roof[0].distance;
    assert.ok(step < 0.005, `ceiling step at ${x}, ${z}: ${step} m`);
    const phases = [...roof, ...bed].map(({ object, face, barycoord }) => {
      const { aAlong, aLamp } = object.geometry.attributes;
      const a = object.material.defines.PAIRED_LAMPS ? aLamp : aAlong;
      return barycoord.dot(new Vector3(a.getX(face.a), a.getX(face.b), a.getX(face.c)));
    });
    assert.ok(Math.max(...phases) - Math.min(...phases) < 0.02, `lamp distances at ${x}, ${z}: ${phases}`);
  }
});

for (const [id, sections] of [["us/new-york", queens], ["hk/hong-kong", ocean]]) {
  test(`${id}: one continuous warning stripe follows each boarding edge, including changes of grade`, async (t) => {
    const original = read(id), { center } = read(id, "place"), hk = id === "hk/hong-kong";
    const tracks = original.tracks.filter((v) => hk ? v[0] >= 2 && v[0] <= 5 : queens.some(({ mouth }) => v[1] === mouth.x * 10));
    const platforms = hk ? original.platforms.slice(18, 22) : original.platforms.slice(77, 79);
    // A separate, unmatched platform should still have both long edges painted.
    platforms.unshift(deltas([p(0, 0, 1), p(20, 0, 1), p(20, 5, 1), p(0, 5, 1)]));
    const car = { ...Object.values(original.cars)[0], fleet: hk ? "MTR S-Train" : "NYCT R188", middleDoor: true };
    const made = await buildRails({ ...original, platforms, tracks, of: undefined, masts: [], trips: [], cars: { car } },
      () => 0, { defines: {}, uniforms: {} }, async () => {}, id.slice(0, 2), undefined, { id, center, roads: [] });
    t.after(() => made.dispose());
    const decks = (hk ? [7, 6, 7, 6] : [2, 3, 2, 3]).map((route, i) => ({
      platform: made.footing.platform(i + 1), ...distances(lineOf(original.routes[route].line)), spans: [],
    }));
    const ordinary = new Set();
    made.group.traverse(({ geometry, renderOrder }) => {
      if (renderOrder !== 8 || !geometry?.attributes.aAbout) return;
      const { position, aAbout } = geometry.attributes, indices = geometry.index.array;
      for (let i = 0; i < indices.length; i += 3) {
        if (aAbout.getY(indices[i]) !== 5 * FINE.what) continue;
        const triangle = Array.from(indices.subarray(i, i + 3), (k) => p(position.getX(k), position.getZ(k), position.getY(k)));
        const mean = (key) => triangle.reduce((sum, q) => sum + q[key], 0) / 3;
        const x = mean("x"), z = mean("z");
        if (z < 10) { ordinary.add(Math.round(z)); continue; }
        const deck = decks.find(({ platform }) => topOf(platform, x, z) !== null);
        assert.ok(deck);
        assert.ok(Math.abs(mean("y") - topOf(deck.platform, x, z) - 0.02) < 0.001);
        const samples = triangle.map(deck.nearest);
        assert.ok(samples.every(({ far }) => far > 2.4 && far < 3.7), "stripe on the wall or island seam");
        const along = samples.map((s) => s.along);
        deck.spans.push([Math.min(...along), Math.max(...along)]);
      }
    });
    assert.deepEqual(ordinary, new Set([1, 4]));
    for (const { spans } of decks) {
      spans.sort(([a], [b]) => a - b);
      assert.ok(spans.length);
      let end = spans[0][0];
      for (const [a, b] of spans) {
        assert.ok(a <= end + 0.01, "gap between painted sections");
        end = Math.max(end, b);
      }
      assert.ok(end - spans[0][0] > (hk ? 75 : 165));
    }
  });

  test(`${id}${sections === ocean ? " (original survey)" : ""}: one continuous graded bed per mouth in either direction`, async (t) => {
    const trial = () => sections === ocean ? oceanTrial(read(id)) : read(id);
    const original = trial(), data = sections.reduce(extendTunnel, original);
    const ground = groundOf(read(id, "scene").hills);
    assert.deepEqual(original, trial());
    assert.equal(data.of, original.of);
    assert.equal(data.platforms, original.platforms);
    assert.equal(data.tracks.length, original.tracks.length);
    const tubes = data.tracks.filter((track, i) => track !== original.tracks[i]);
    assert.equal(tubes.length, 2);
    for (const [i, route] of data.routes.entries()) {
      const old = original.routes[i];
      if (!sections[0].lines.includes(route.name)) {
        assert.equal(route, old);
        continue;
      }
      const gap = old.hidden.findIndex(([a, b]) => b - a > 3000);
      const [a, b] = old.hidden[gap], [from, to] = route.hidden[gap];
      const spec = sections[a ? 0 : 1];
      assert.equal(route.stops, old.stops);
      assert.equal(route.hidden.length, old.hidden.length);
      assert.equal(a ? to : from, a ? b : a);
      assert.ok((a ? from - a : b - to) > 500 && to - from > 2000);
      old.hidden.forEach((h, j) => { if (j !== gap) assert.equal(route.hidden[j], h); });
      const line = lineOf(route.line), at = line.findIndex((q) => q.x === spec.mouth.x && q.z === spec.mouth.z);
      const track = tubes.find((v) => v[1] === spec.mouth.x * 10);
      const bed = lineOf(track, 1), lead = original.tracks[data.tracks.indexOf(track)];
      assert.deepEqual(track.slice(0, lead.length), lead);
      assert.deepEqual(bed.at(-1), spec.limit);
      bed.forEach((q, j) => {
        const s = line[at + (a ? j : -j)];
        assert.ok(Math.hypot(q.x - s.x, q.y - s.y, q.z - s.z) < 1e-6);
        if (!j) return;
        const prev = bed[j - 1], run = Math.hypot(q.x - prev.x, q.z - prev.z);
        assert.ok(run > 0 && Math.abs(q.y - prev.y) <= 0.07 * run + 0.1);
      });

      // Isolate the actual trip on its two beds, without any city adapter.
      const [, name] = data.trips.find(([r]) => r === i), train = data.trains[name];
      const lengths = train.cars.map((c) => data.cars[c.replace(/^-/, "")].long);
      const time = timeline(route, lengths.reduce((n, l) => n + l + GAP, -GAP), train.speed);
      const scene = await buildRails({ ...data, tracks: tubes, of: tubes.map((v) => data.of[data.tracks.indexOf(v)]),
        platforms: [], routes: [route], trips: [[0, name, 0]], period: 3600 },
        ground, { defines: {}, uniforms: {} }, async () => {}, id.slice(0, 2), { color: "#aaa", flat: true },
        { id, center: [0, 0], roads: [] });
      t.after(() => scene.dispose());
      const car = scene.movers[0];
      let follow, previous;
      let inside = false, outside = false, hidden = false;
      for (let sec = 0; sec < time.total; sec++) {
        const s = time.at(sec) - lengths[0] / 2, depth = a ? s - a : b - s;
        if (depth < -40 || depth > 700) continue;
        scene.clock(sec);
        if (depth > 650) hidden ||= car.y === -1e4;
        if (depth > 500) continue;
        follow ??= followTrain(car, 0, scene.footing);
        const step = follow();
        assert.ok(step && Math.abs(step.y - (previous ?? step.y)) < 2, `${route.name} at ${depth} m`);
        previous = step.y;
        if (depth > 10) assert.ok(step.frame, `${route.name} lost the tunnel at ${depth} m`);
        if (depth > 450) inside = true;
        if (depth < -10) outside ||= !step.frame;
      }
      assert.ok(inside && outside && hidden);
    }
  });
}

test("SIL southern leads lack a continuous grade: over 3 m of rise within 4 m of each tip", () => {
  const data = read("hk/hong-kong");
  for (const [x, next, end] of [[-926.8, -967.1, -1249.7], [-929.2, -966.3, -1258.9]]) {
    const track = data.tracks.find((v) => v[0] === 8 && v[1] === x * 10);
    const lead = lineOf(track, 1), tip = lead.at(-1);
    const path = data.routes.filter((r) => r.name === "SIL").flatMap((r) => lineOf(r.line));
    const q = path.find((v) => v.x === next);
    assert.ok(q.y - tip.y > 3 && Math.hypot(q.x - tip.x, q.z - tip.z) < 4);
    assert.equal(extendTunnel(data, { lines: ["SIL"], mouth: lead[0], join: q, limit: path.find((v) => v.x === end) }), data);
  }
});

test("missing, conflicting or unbounded surveys leave the original data alone", () => {
  const mouth = p(0, 0, -5), join = p(70, 0, -6), limit = p(300, 0, -8);
  const spec = { lines: ["L", "X"], mouth, join, limit };
  const track = [9, ...deltas([mouth, p(45, 0, -6)])];
  const route = { name: "L", long: 900, hidden: [[100, 900]], stops: [],
    line: deltas([p(-100, 0, -5), mouth, join, limit, p(800, 0, -8)]) };
  const data = { tracks: [track], cars: {}, routes: [route, { ...route, name: "X" }] };
  const opened = extendTunnel(data, spec);
  assert.deepEqual(opened.routes[0].hidden, [[364, 900]]);
  assert.equal(extendTunnel(opened, spec), opened);
  for (const change of [{ tracks: [] }, { tracks: [track, track] }, { routes: [route] },
    { routes: [route, { ...route, name: "X", line: deltas([p(-100, 0, -5), mouth, join, p(150, 2, -6), limit, p(800, 0, -8)]) }] },
    { routes: data.routes.map((r) => ({ ...r, hidden: [[100, 700]] })) }]) {
    const input = { ...data, ...change };
    assert.equal(extendTunnel(input, spec), input);
  }
  for (const change of [{ limit: p(800, 0, -8) }, { limit: p(300, 0, -9) }, { join: mouth }]) {
    assert.equal(extendTunnel(data, { ...spec, ...change }), data);
  }
});
