import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/builder/geo.mjs";
import { layViaducts } from "../src/builder/viaducts.mjs";

const center = [48.86, 2.32], lon = (m) => project(center).from([2 * m, 0]).lon;
const list = [{ name: "a", along: [[center[0], lon(0), 7], [center[0], lon(600), 7]], halls: [[center[0], lon(200), center[0], lon(275)]] }];
const lay = (data) => layViaducts({ tracks: [[1, 0, 0, 0, 7600, 0, 0]], platforms: [], routes: [], ...data }, list, { roads: [] }, center);
const platform = (x) => [x, 20, 8, 100, 0, 0, 0, 20, 0, -100, 0, 0];

test("names follow the surviving platforms, even when a ramp raises their outlines", () => {
  const input = {
    platforms: [platform(2100), platform(6400), platform(7100)],
    platformNames: [[0, "w1", "Hall"], [1, "w2", "Ramp"], [2, "r3", "East"], [3, "w4", "Missing"]],
  };
  const laid = lay(input);
  assert.equal(laid.platforms.length, 2);
  assert.ok(laid.platforms[0][2] > input.platforms[1][2]);
  assert.deepEqual(laid.platforms[1], input.platforms[2]);
  assert.deepEqual(laid.platformNames, [[0, "w2", "Ramp"], [1, "r3", "East"]]);
  assert.deepEqual(lay(laid).platformNames, laid.platformNames);
});

test("equipment follows the deck and approach, not a track crossing below; only level crossings at grade stay", () => {
  const input = {
    tracks: [[1, 0, 0, 0, 7600, 0, 0], [1, 3000, -500, -40, 0, 1000, 0]],
    equipment: {
      buffers: [["n1", 0, 0, 0, 270], ["n2", 7600, 0, 0, 90]],
      signals: [["n3", 3000, 0, 0, 90, -1], ["n4", 6400, 0, 0, 270, 1], ["n5", 3000, 0, -40, 0, 1]],
      crossings: [["n6", 1200, 0, 0, 8, 1], ["n7", 6200, 0, 0, 8, 2], ["n8", 7200, 0, 0, 8, 3]],
    },
  };
  const before = structuredClone(input), laid = lay(input);
  assert.deepEqual(laid.equipment, {
    buffers: [["n1", 0, 0, 70, 270], ["n2", 7600, 0, 0, 90]],
    signals: [["n3", 3000, 0, 70, 90, -1], ["n4", 6400, 0, 35, 270, 1], ["n5", 3000, 0, -40, 0, 1]],
    crossings: [["n8", 7200, 0, 0, 8, 3]],
  });
  assert.deepEqual(input, before);
  assert.deepEqual(lay(laid).equipment, laid.equipment);
});

test("unmatched details disappear without adding fields to older railways", () => {
  const plain = lay({});
  assert.ok(!("equipment" in plain) && !("platformNames" in plain));
  const cleaned = lay({
    platforms: [platform(2100)], platformNames: [[0, "w1", "Hall"]],
    equipment: { buffers: [["n1", 1000, 0, 0, 90]], signals: [["n2", 1000, 20, 0, 90, 1], ["n3", 1000, 0, 80, 90, 1]] },
  });
  assert.deepEqual(cleaned, plain);
});

test("a rounded position on an untouched slope keeps its original height, and ambiguous equipment is dropped", () => {
  // The signal at 4.99 m rounded to 5 m, but its 0.0499 m height rounded down.
  const signal = ["n1", 50, 400, 0, 90, 1];
  const laid = lay({
    tracks: [[1, 0, 400, 0, 1000, 0, 10], [1, 0, 0, 0, 7600, 0, 0], [1, 3000, -500, 0, 0, 1000, 0]],
    equipment: { signals: [signal, ["n2", 3000, 0, 0, 90, -1]] },
  });
  assert.deepEqual(laid.equipment, { signals: [signal] });
});
