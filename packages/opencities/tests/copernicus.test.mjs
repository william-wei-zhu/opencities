import assert from "node:assert/strict";
import test from "node:test";
import { addHeights, europe, lzw } from "../src/builder/copernicus.mjs";

test("Europe's grid matches the official example", () => {
  const [e, n] = europe(50, 5);
  assert.ok(Math.abs(e - 3962799.45) < 0.01 && Math.abs(n - 2999718.85) < 0.01);
});

test("LZW unpacks the example from the TIFF specification", () => {
  const bits = [256, 7, 258, 8, 8, 258, 6, 6, 257].map((c) => c.toString(2).padStart(9, "0")).join("").padEnd(88, "0");
  assert.deepEqual([...lzw(Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))), 9)], [7, 7, 7, 8, 8, 7, 7, 6, 6]);
});

test("satellite heights only fill in larger buildings that the map knows nothing about", () => {
  const block = (tags, m) => { const d = m / 111320, k = d / Math.cos((47.5 * Math.PI) / 180); return { type: "way", id: 1, tags: { building: "yes", ...tags }, geometry: [[0, 0], [0, k], [d, k], [d, 0], [0, 0]].map(([a, b]) => ({ lat: 47.5 + a, lon: 19 + b })) }; };
  const list = [block({}, 20), block({ height: "9" }, 20), block({ "building:levels": "3" }, 20), block({}, 8), block({ start_date: "2023" }, 20)];
  assert.equal(addHeights(list, () => 21), 1);
  assert.deepEqual(list.map((b) => b.tags.height), ["21", "9", undefined, undefined, undefined]);
  assert.equal(addHeights([block({}, 20)], () => 0), 0);
});
