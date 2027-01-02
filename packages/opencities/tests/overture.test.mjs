import assert from "node:assert/strict";
import { test } from "node:test";
import { pieceOf } from "../src/builder/overture.mjs";

const square = [[-71.31, -41.13], [-71.309, -41.13], [-71.309, -41.129], [-71.31, -41.129], [-71.31, -41.13]];
const row = (datasets, more = {}) => ({ sources: datasets.map((dataset) => ({ dataset })), geometry: { type: "Polygon", coordinates: [square] }, ...more });

test("Overture's houses come from Microsoft or Google, never from the map itself", () => {
  const q = pieceOf(row(["Google Open Buildings"]));
  assert.equal(q.found, "Google");
  assert.equal(q.ring.length, 4);
  assert.equal(q.main, true);
  assert.equal("m" in q, false);
  assert.equal(pieceOf(row(["Microsoft ML Buildings"])).found, "Microsoft");
  assert.equal(pieceOf(row(["OpenStreetMap"])), null);
  assert.equal(pieceOf(row(["OpenStreetMap", "Microsoft ML Buildings"])), null);
  assert.equal(pieceOf(row(["Esri Community Maps"])), null);
  assert.equal(pieceOf(row(["Google Open Buildings"], { is_underground: true })), null);
});

test("the outline and its confidence come from the geometry source in either order", () => {
  const outline = { dataset: "Google Open Buildings", property: "/geometry", confidence: 0.8 };
  for (const property of ["/height", ""]) {
    const other = { dataset: "Microsoft ML Buildings", property, confidence: 0.9 };
    for (const sources of [[other, outline], [outline, other]]) {
      const q = pieceOf(row([], { sources }));
      assert.equal(q.found, "Google");
      assert.equal(q.confidence, 0.8);
    }
  }
});

test("only the whole building can stand in for a missing geometry source", () => {
  const whole = { dataset: "Microsoft ML Buildings", property: "" };
  const height = { dataset: "Google Open Buildings", property: "/height" };
  const piece = (...sources) => pieceOf(row([], { sources }));
  assert.equal(piece(height, whole).found, "Microsoft");
  assert.equal(piece(height), null);
  assert.equal(piece(whole, { dataset: "Unknown", property: "/geometry" }), null);
  assert.equal(piece(whole, { dataset: "OpenStreetMap", property: "/height" }), null);
});

test("two different sources for the same outline are not a single credit", () => {
  for (const property of ["/geometry", ""]) {
    const sources = ["Microsoft ML Buildings", "Google Open Buildings"].map((dataset) => ({ dataset, property }));
    assert.equal(pieceOf(row([], { sources })), null);
  }
});

test("a height is kept only when it is a likely one, and the largest part of a group is the outline", () => {
  assert.equal(pieceOf(row(["Google Open Buildings"], { height: 7.26 })).m, 7.3);
  for (const height of [0, 1, 900, null]) assert.equal("m" in pieceOf(row(["Google Open Buildings"], { height })), false);
  const small = [[-71.3, -41.1], [-71.2999, -41.1], [-71.2999, -41.0999], [-71.3, -41.1]];
  const q = pieceOf({ sources: [{ dataset: "Microsoft ML Buildings" }], geometry: { type: "MultiPolygon", coordinates: [[small], [square]] } });
  assert.equal(q.ring.length, 4);
  assert.deepEqual(q.ring[0], square[0]);
});
