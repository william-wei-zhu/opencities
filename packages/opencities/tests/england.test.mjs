import assert from "node:assert/strict";
import { test } from "node:test";
import { squareOf, toGrid } from "../src/builder/england.mjs";
import { levelsOf } from "../src/builder/prague.mjs";
import { withinAny } from "../src/builder/scene.mjs";

const deg = (d, m, s) => d + m / 60 + s / 3600;

test("a spot on the National Grid is where Ordnance Survey's own example puts it", () => {
  // Caister Water Tower, from "A guide to coordinate systems in Great Britain".
  const [east, north] = toGrid(deg(52, 39, 27.2531), deg(1, 43, 4.5177));
  assert.ok(Math.abs(east - 651409.903) < 0.01 && Math.abs(north - 313177.27) < 0.01);
});

test("each 5 km square has its own name", () => {
  assert.equal(squareOf(334000, 390300), "SJ3090");
  assert.equal(squareOf(530991, 177771), "TQ3075");
  assert.equal(squareOf(383900, 398100), "SJ8095");
  assert.equal(squareOf(356400, 173100), "ST5570");
  assert.equal(squareOf(384000, 400500), "SD8000");
  assert.equal(squareOf(425000, 564000), "NZ2560");
});

const flat = (up) => { const n = 60, grid = new Int16Array(n * n), spots = [], at = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) grid[r * n + c] = up(c, r); for (let r = 10; r < 40; r++) for (let c = 10; c < 50; c++) { spots.push([r * n + c, [c, r]]); at.push([c * 2, -r * 2, grid[r * n + c]]); } return levelsOf(spots, grid, n, at); };

test("a tower on a wide base becomes a base and a tower, and not one tall block or a tent", () => {
  const r = flat((c) => (c < 40 ? 120 : 600));
  assert.equal(r.eaves, 12);
  assert.equal(r.rise, 0);
  assert.equal(r.raised.up, 60);
});

test("a flat roof with a small plant room stays one block, and a pitched roof is left to its slopes", () => {
  assert.deepEqual(flat((c, r) => (c === 20 && r === 20 ? 150 : 120)), { eaves: 12, rise: 0, raised: null });
  assert.equal(flat((c, r) => 100 + 6 * Math.abs(r - 25)), null);
});

test("a tree that only the scan saw is found on a roof, and not in the courtyard or beside the building", () => {
  // A ring around a courtyard, as the builder writes it, with a slit between the outside and the inside.
  const ring = [[0, 0], [900, 0], [900, 900], [0, 900], [0, 0], [300, 300], [300, 600], [600, 600], [600, 300], [300, 300]], on = withinAny([ring, [[5000, 0], [5100, 0], [5100, 100], [5000, 100]]]);
  assert.ok(on([100, 450]) && on([800, 100]) && on([5050, 50]));
  assert.ok(!on([450, 450]) && !on([950, 450]) && !on([5050, 150]) && !on([-9000, 0]));
});
