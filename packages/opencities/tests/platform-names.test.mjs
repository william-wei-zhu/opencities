import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { project } from "../src/builder/geo.mjs";
import { matchPlatformNames, platformName, stopAreaNames } from "../src/builder/platform-names.mjs";
import { addRailDetails, addTrains, layRails } from "../src/builder/trains.mjs";

const rect = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n]];
const stand = (type, id, tags, ...rings) => ({ type, id, tags: { railway: "platform", ...tags }, rings });
const outlines = (e) => e.rings;
const packed = (ring, up = 1) => {
  let last = [0, 0, 0];
  return ring.flatMap(([x, y], i) => {
    const at = [x, y, up + i / 10].map((v) => Math.round(v * 10));
    const by = at.map((v, k) => v - last[k]);
    last = at;
    return by;
  });
};

test("new platform pieces keep the named way or relation that produced them", () => {
  const way = stand("way", 123, { name: "  東京  " }), relation = stand("relation", 123, { name: "Waterloo" });
  assert.deepEqual([platformName(1, way), platformName(3, way), platformName(4, relation)], [
    [1, "w123", "東京"], [3, "w123", "東京"], [4, "r123", "Waterloo"],
  ]);
  assert.equal(platformName(0, stand("way", 5, { name: " ", ref: "2" })), null);
  assert.equal(platformName(0, { type: "relation", id: 5, tags: { route: "train", name: "Central" } }), null);
});

const area = (id, name, ...refs) => ({
  type: "relation", id, tags: { public_transport: "stop_area", name },
  members: refs.map((ref) => ({ type: "way", ref, role: "platform" })),
});

test("only an explicit, unique stop area names an unnamed platform; it never joins separate outlines", () => {
  const a = rect(0, 0, 60, 5), b = rect(0, 9, 60, 14);
  const platforms = [packed(a), packed(b)], first = stand("way", 1, {}, a), second = stand("way", 2, {}, b);
  const station = area(20, "강변", 1, 2);
  station.members.push({ type: "way", ref: 3, role: "stop" });
  const names = stopAreaNames([station]);
  assert.deepEqual(matchPlatformNames(platforms, [first, second], outlines, names), [[0, "r20", "강변"], [1, "r20", "강변"]]);
  assert.deepEqual(platformName(0, stand("way", 1, { name: "Eastbound" }), names), [0, "w1", "Eastbound"]);
  assert.equal(platformName(0, stand("relation", 1, {}), names), null);
  assert.equal(platformName(0, stand("way", 3, {}), names), null);
  assert.equal(platformName(0, first, stopAreaNames([station, area(21, "Other", 1), station])), null);
  assert.equal(platformName(0, first, stopAreaNames([area(22, "rail@example.org", 1)])), null);
  const below = area(23, "Underground", 1);
  below.tags.location = "underground";
  assert.equal(platformName(0, first, stopAreaNames([below])), null);
  assert.equal(platformName(0, first, stopAreaNames([below, station])), null);
  assert.deepEqual(matchPlatformNames([packed(a)], [first, stand("way", 2, {}, a)], outlines, names), []);
});

test("a long boarding edge counts even if most mapped corners are on the far side", () => {
  const place = { center: [0, 0], reach: 1000 }, point = ([x, y]) => project(place.center).from([x * 2, y * 2]);
  const track = { type: "way", id: 1, tags: { railway: "subway", bridge: "viaduct" }, nodes: [1, 2], geometry: [[-200, 0], [200, 0]].map(point) };
  const deck = [[-45, 2], [45, 2], [45, 6], [38, 6], [32, 6], [20, 6], [0, 6], [-21, 6], [-30, 6], [-45, 6], [-45, 2]];
  const stands = [0, 15].map((offset, i) => ({ ...stand("way", 2 + i, {}), geometry: deck.map(([x, y]) => point([x, y + offset])) }));
  const rails = layRails([[track], [area(4, "Kahauiki", 2, 3)], [], stands, []], place, { roads: [], decks: [], water: [] });
  assert.equal(rails.platforms.length, 1);
  assert.deepEqual(rails.platformNames, [[0, "r4", "Kahauiki"]]);
});

test("new and refreshed platform signs omit contact details and invalid text without losing ambiguous outlines", () => {
  const ring = rect(0, 0, 30, 6), platforms = [packed(ring)];
  const central = stand("way", 1, { name: "Central | rail@example.org" }, ring);
  assert.deepEqual(platformName(0, central), [0, "w1", "Central"]);
  assert.deepEqual(matchPlatformNames(platforms, [central], outlines), [[0, "w1", "Central"]]);
  for (const name of ["+1 234 567 8900", "۱۲۳۴۵۶۷۸", "rail@example.org", "Central\nStation", "A\u202eB", "<b>Central</b>", "a".repeat(256)]) {
    const invalid = stand("way", 2, { name }, ring);
    assert.equal(platformName(0, invalid), null);
    assert.deepEqual(matchPlatformNames(platforms, [invalid], outlines), []);
    assert.deepEqual(matchPlatformNames(platforms, [central, invalid], outlines), []);
  }
});

test("a details refresh preserves a scripted railway and removes stale equipment and names", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "rail-details-"));
  t.after(() => rmSync(folder, { recursive: true }));
  const place = { center: [0, 0], reach: 1000 }, file = join(folder, "rails.json");
  const point = ([x, y]) => project(place.center).from([x * 2, y * 2]);
  const ring = rect(-40, 2, 40, 6);
  const rails = { platforms: [packed(ring)], tracks: [[1, -500, 0, 3, 1000, 0, 0]], period: 600, trips: [[0, "custom", 30]], routes: [{ name: "Local", long: 100, line: [-500, 0, 3, 1000, 0, 0] }] };
  writeFileSync(join(folder, "place.json"), JSON.stringify(place));
  writeFileSync(join(folder, "scene.json"), JSON.stringify({ roads: [] }));
  writeFileSync(file, JSON.stringify(rails));
  const read = async (query) => {
    if (query.includes("platform")) return [{ type: "way", id: 3, tags: { railway: "platform", name: "Station" }, geometry: [...ring, ring[0]].map(point) }];
    if (query.includes("buffer_stop")) return [{ type: "node", id: 1, tags: { railway: "buffer_stop" }, ...point([-50, 0]) }];
    return [{ type: "way", id: 4, tags: { railway: "rail" }, nodes: [1, 2], geometry: [[-50, 0], [50, 0]].map(point) }];
  };
  const saved = () => JSON.parse(readFileSync(file, "utf8"));
  await addRailDetails(folder, () => {}, { read });
  assert.deepEqual(saved(), { ...rails, platformNames: [[0, "w3", "Station"]], equipment: { buffers: [["n1", -500, 0, 3, 270]] } });
  await addRailDetails(folder, () => {}, { read: async (query) => {
    if (query.includes("stop_area")) return [area(6, "Pico", 3)];
    if (query.includes("platform")) return [{ ...stand("way", 3, {}), geometry: [...ring, ring[0]].map(point) }];
    return [];
  } });
  assert.deepEqual(saved(), { ...rails, platformNames: [[0, "r6", "Pico"]] });
  await addRailDetails(folder, () => {}, { read: async () => [] });
  assert.deepEqual(saved(), rails);
});

test("building a new railway attaches equipment and names to its final geometry", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "new-rails-"));
  t.after(() => rmSync(folder, { recursive: true }));
  const place = { center: [0, 0], reach: 1000 }, point = ([x, y]) => project(place.center).from([x * 2, y * 2]);
  writeFileSync(join(folder, "place.json"), JSON.stringify(place));
  writeFileSync(join(folder, "scene.json"), JSON.stringify({ roads: [], decks: [], water: [] }));
  const ring = rect(-40, 2, 40, 6);
  await addTrains(folder, () => {}, { read: async (query) => {
    if (query.includes("platform")) return [{ type: "way", id: 3, tags: { railway: "platform", name: "Station" }, geometry: [...ring, ring[0]].map(point) }];
    if (query.includes("buffer_stop")) return [{ type: "node", id: 1, tags: { railway: "buffer_stop" }, ...point([-50, 0]) }];
    if (query.includes("narrow_gauge")) return [{ type: "way", id: 4, tags: { railway: "rail" }, nodes: [1, 2], geometry: [[-50, 0], [50, 0]].map(point) }];
    return [];
  } });
  const data = JSON.parse(readFileSync(join(folder, "rails.json"), "utf8"));
  assert.deepEqual(data.platformNames, [[0, "w3", "Station"]]);
  assert.deepEqual(data.equipment.buffers, [["n1", -500, 0, data.tracks[0][3], 270]]);
});

test("packed platforms match actual source rings after cutting, rounding and reversing", () => {
  const original = rect(-50.02, 20.04, 50.02, 30.04), first = rect(-50, 20, 50, 23.3).reverse(), second = rect(-50, 26.7, 50, 30);
  const stands = [stand("relation", 6, { name: "Warszawa Wschodnia" }, rect(100, 100, 160, 110), original)];
  const platforms = [packed(rect(-50, 31, 50, 34)), packed([...first, first[0]]), packed(second, 4)];
  assert.deepEqual(matchPlatformNames(platforms, stands, outlines), [
    [1, "r6", "Warszawa Wschodnia"], [2, "r6", "Warszawa Wschodnia"],
  ]);
});

test("a competing way or relation makes a match ambiguous even if it has the same name or none", () => {
  const ring = rect(10, 10, 110, 15), way = stand("way", 7, { name: "Central" }, ring);
  const platforms = [packed(ring)], competing = rect(10, 12, 110, 17);
  for (const name of ["West", "Central", undefined]) {
    const relation = stand("relation", 7, { name, ref: "3" }, competing);
    assert.deepEqual(matchPlatformNames(platforms, [way, relation], outlines), []);
    assert.deepEqual(matchPlatformNames(platforms, [relation, way], outlines), []);
  }
  assert.deepEqual(matchPlatformNames(platforms, [way, way], outlines), [[0, "w7", "Central"]]);
});

test("coincident packed decks cannot be identified from a flat OSM outline", () => {
  const ring = rect(0, 0, 70, 6), way = stand("way", 9, { name: "Central" }, ring);
  assert.deepEqual(matchPlatformNames([packed(ring), packed(ring, 9)], [way], outlines), []);
});

test("refs, nearby names, and weak outline overlap do not supply a reliable name", () => {
  const ring = [[0, 0], [70, 70], [68, 72], [-2, 2]];
  const candidates = [
    stand("way", 11, { ref: "3", local_ref: "4", "name:en": "Central" }, ring),
    stand("way", 12, { name: "Across the tracks" }, ring.map(([x, y]) => [x - 4, y + 4])),
    stand("way", 13, { name: "Crossing" }, [[-2, 70], [68, 0], [70, 2], [0, 72]]),
    stand("way", 14, { name: "Too broad" }, rect(-10, -10, 80, 90)),
    stand("way", 15, { name: "Underground", layer: "-1" }, ring),
    stand("way", 16, { name: "Bus platform", bus: "yes" }, ring),
    stand("way", 17, { name: "Missing outline" }),
  ];
  for (const candidate of candidates) assert.deepEqual(matchPlatformNames([packed(ring)], [candidate], outlines), [], `way ${candidate.id}`);
});

test("a relation whose supplied outer outline omits an inner ring is not enough to name an existing platform", () => {
  const ring = rect(0, 0, 90, 20), relation = {
    ...stand("relation", 12, { name: "Central" }, ring),
    members: [{ type: "way", role: "inner", ref: 13 }],
  };
  assert.deepEqual(matchPlatformNames([packed(rect(10, 1, 80, 19))], [relation], outlines), []);
});
