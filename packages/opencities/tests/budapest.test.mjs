import assert from "node:assert/strict";
import { test } from "node:test";
import { clayOver, flatten } from "../src/builder/budapest.mjs";

const PEST = [[19.06, 47.5], [19.0602, 47.5], [19.0602, 47.5002], [19.06, 47.5]], KISPEST = PEST.map(([x, y]) => [x + 0.08, y - 0.05]);

test("flatten takes a tall block off a plain and leaves a wide rise alone", () => {
  const n = 41, block = Array.from({ length: n * n }, (_, k) => { const x = k % n, y = Math.floor(k / n); return x > 17 && x < 23 && y > 17 && y < 23 ? 20 : 5; });
  assert.ok(Math.max(...flatten(block, n, 5)) < 5.01);
  const slope = Array.from({ length: n * n }, (_, k) => (k % n) * 0.5), flat = flatten(slope, n, 5);
  assert.ok(Math.abs(flat[20 * n + 20] - 10) < 0.6);
  assert.ok(flat.every((v, k) => v <= slope[k]));
});

test("only ordinary old houses in the inner city get a tiled roof", () => {
  const roof = clayOver({ building: "apartments", "building:levels": "5" }, PEST, 7);
  assert.match(roof.color, /^#[0-9a-f]{6}$/);
  assert.equal(roof.whole, true);
  assert.equal(clayOver({ building: "apartments", "building:levels": "10" }, PEST), null);
  assert.equal(clayOver({ building: "apartments", start_date: "1972" }, PEST), null);
  assert.equal(clayOver({ building: "yes", "roof:shape": "flat" }, PEST), null);
  assert.equal(clayOver({ building: "yes", "roof:shape": "gabled", "roof:colour": "gray" }, PEST), null);
  assert.equal(clayOver({ building: "yes", "roof:shape": "gabled" }, PEST).whole, false);
  assert.equal(clayOver({ building: "office" }, PEST).whole, false);
  assert.equal(clayOver({ building: "apartments" }, KISPEST), null);
});
