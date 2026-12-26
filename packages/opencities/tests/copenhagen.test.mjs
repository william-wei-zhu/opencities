import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { fromTwin, roofOf, toTwin, unpack } from "../src/builder/copenhagen.mjs";
import { EMPTY, fitRoofs } from "../src/builder/prague.mjs";

test("the twin's meters land on Copenhagen and come back", () => {
  const [lon, lat] = fromTwin(1733, 135);
  assert.ok(Math.abs(lat - 55.6804) < 0.001 && Math.abs(lon - 12.5897) < 0.001);
  const [x, z] = toTwin(lat, lon);
  assert.ok(Math.hypot(x - 1733, z - 135) < 0.05);
});

test("a pack opens its files by name, and anything else is refused", () => {
  const piece = gzipSync('{"a":1}'), header = (offset) => Buffer.from(JSON.stringify({ entries: [{ name: "t/buildings", type: "json", enc: "gzip", offset, length: piece.length }] }).padEnd(200));
  const size = Buffer.alloc(4); size.writeUInt32LE(200);
  assert.deepEqual(unpack(Buffer.concat([Buffer.from("CPHPACK1"), size, header(212), piece])).get("t/buildings")(), { a: 1 });
  assert.throws(() => unpack(Buffer.from("<html>not a pack</html>")));
});

test("only the roof of a building is read, not its walls", () => {
  const b = Buffer.alloc(18 + 3 * 6 + 2 * 6 + 2);
  b.writeFloatLE(100, 0); b.writeFloatLE(50, 8); b.writeUInt16LE(3, 12); b.writeUInt16LE(2, 14);
  [[0, 900, 0], [1000, 900, 0], [0, 1200, 500]].flat().forEach((v, i) => b.writeInt16LE(v, 18 + i * 2));
  [0, 1, 2, 0, 2, 1].forEach((v, i) => b.writeUInt16LE(v, 36 + i * 2));
  b[48] = 0; b[49] = 1;
  assert.deepEqual(roofOf(b, 0), [[[100, 9, 50], [110, 9, 50], [100, 12, 55]]]);
});

test("a measured flat roof gives its building a height", () => {
  const half = 30, n = 60, up = new Int16Array(n * n).fill(EMPTY), photo = new Uint8Array(n * n * 3).fill(120), center = [55.679, 12.579], m = 1 / 111320, k = m / Math.cos((55.679 * Math.PI) / 180);
  for (let r = 20; r < 40; r++) for (let c = 20; c < 40; c++) up[r * n + c] = 150;
  const b = { type: "way", id: 1, tags: { building: "yes" }, geometry: [[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]].map(([x, y]) => ({ lat: center[0] + y * m, lon: center[1] + x * k })) };
  assert.equal(fitRoofs([b], { up, n, half, photo }, { center }).added, 1);
  assert.equal(b.tags.height, "15.0");
});
