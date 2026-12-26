import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { entryOf, fromIsrael, newHouses, outlinesIn, PLAZA, surveyedLevels, treesUnder } from "../src/builder/jerusalem.mjs";
import { settles, stonyGraves } from "../src/builder/records.mjs";

const box = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], closed = (r) => [...r, r[0]];

test("the Israeli grid turns into longitude and latitude", () => {
  const [lon, lat] = fromIsrael(219529.584, 626907.39);
  assert.ok(Math.abs(lon - 35.2045169) < 1e-6 && Math.abs(lat - 31.7343936) < 1e-5, `${lon}, ${lat}`);
  const [, up] = fromIsrael(219529.584, 636907.39);
  assert.ok(Math.abs((up - lat) * 110_870 - 10_000) < 15);
});

/** One outline as a record of a shapefile. */
const record = (ring) => {
  const b = Buffer.alloc(8 + 44 + 4 + ring.length * 16), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  b.writeUInt32BE(1, 0); b.writeUInt32BE((b.length - 8) / 2, 4); b.writeInt32LE(5, 8);
  [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].forEach((v, i) => b.writeDoubleLE(v, 12 + i * 8));
  b.writeInt32LE(1, 44); b.writeInt32LE(ring.length, 48); b.writeInt32LE(0, 52);
  ring.forEach(([x, y], i) => { b.writeDoubleLE(x, 56 + i * 16); b.writeDoubleLE(y, 64 + i * 16); });
  return b;
};

test("outlines are found however the file is cut, and only near the city", async () => {
  const near = closed(box(10, 10, 5)), file = Buffer.concat([Buffer.alloc(100), record(near), record(closed(box(900, 900, 5))), record(closed(box(20, 20, 3)))]);
  for (const size of [1, 7, 150, file.length]) {
    const cut = function* () { for (let i = 0; i < file.length; i += size) yield file.subarray(i, i + size); }, found = [];
    for await (const rings of outlinesIn(cut(), [0, 0, 100, 100])) found.push(rings);
    assert.equal(found.length, 2);
    assert.deepEqual(found[0], [near]);
  }
});

test("a file is found inside a .zip", () => {
  const says = Buffer.from("treetops"), packed = deflateRawSync(says), name = Buffer.from("a/trees.shp"), head = Buffer.alloc(30), list = Buffer.alloc(46), end = Buffer.alloc(22);
  head.writeUInt16LE(name.length, 26);
  list.writeUInt16LE(8, 10); list.writeUInt32LE(packed.length, 20); list.writeUInt16LE(name.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + packed.length, 16);
  const zip = Buffer.concat([head, name, packed, list, name, end]);
  assert.deepEqual(entryOf(zip, ".shp"), { packed: 8, bytes: packed });
  assert.throws(() => entryOf(zip, ".dbf"), /no \.dbf/);
  assert.throws(() => entryOf(Buffer.alloc(40), ".shp"), /complete/);
});

test("a small treetop is one tree, and a wood is many that stay inside it", () => {
  assert.equal(treesUnder([closed(box(0, 0, 2))]).length, 0);
  const [one, ...none] = treesUnder([closed(box(0, 0, 6))]);
  assert.equal(none.length, 0);
  assert.ok(Math.abs(one[2] - 6.77) < 0.01, "as wide as its treetop");
  const wood = treesUnder([closed(box(0, 0, 70))]);
  assert.ok(wood.length > 80 && wood.length < 110, `${wood.length}`);
  assert.ok(wood.every(([x, y]) => x > 0 && x < 70 && y > 0 && y < 70));
});

test("the survey's levels shape the Haram and the plaza, and nothing farther away", () => {
  const across = 201, half = 1000, up = surveyedLevels(new Array(across * across).fill(735), across, half, [31.777, 35.2345]), at = (e, n) => up[((half - n) / 10) * across + (e + half) / 10];
  assert.equal(at(-40, -40), PLAZA);
  assert.equal(at(0, 0).toFixed(1), "737.0", "the court");
  assert.equal(at(100, 100).toFixed(1), "741.9", "the platform");
  assert.equal(at(-900, 900), 735);
  // Without heights around it, a map stays as it is.
  assert.deepEqual(surveyedLevels([1, 2, 3, 4], 2, 10, [31.777, 35.2345]), [1, 2, 3, 4]);
});

test("false houses on the plaza and by the Shrine are left out", () => {
  const house = (lat, lon) => ({ main: true, m: 6, ring: box(lon, lat, 0.00005) });
  assert.deepEqual(newHouses([house(31.7766, 35.2342), house(31.7736, 35.2027), house(31.79, 35.22)], []).map((q) => q.ring[0][1]), [31.79]);
});

test("only Jerusalem gets the survey's levels and bare cemeteries", () => {
  assert.ok(settles([31.778, 35.2245]) && stonyGraves([31.778, 35.2245]));
  for (const c of [[32.08, 34.78], [48.85, 2.35]]) assert.ok(!settles(c) && !stonyGraves(c));
});
