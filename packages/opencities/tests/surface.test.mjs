import assert from "node:assert/strict";
import test from "node:test";
import { limitTarget, replaceSurface } from "../src/engine/surface.ts";

test("orbit targets stay inside an off-centre layer, with north at smaller z", () => {
  const layer = { bounds: [-350, 100, 50, 750] };
  const target = { x: 12, z: 230 };
  limitTarget(layer, target);
  assert.deepEqual(target, { x: 12, z: 230 });
  for (const [x, z, expected] of [[-400, 50, [-350, 100]], [400, 900, [50, 750]]]) {
    const point = { x, z };
    limitTarget(layer, point);
    assert.deepEqual([point.x, point.z], expected);
  }
});

test("replacing and clearing the orbit layer release only the outgoing geometry", () => {
  const released = [];
  const a = { dispose: () => released.push("a") }, b = { dispose: () => released.push("b") };
  let layer = replaceSurface(undefined, a, false);
  assert.equal(replaceSurface(layer, a, false), a);
  assert.deepEqual(released, []);
  layer = replaceSurface(layer, b, false);
  assert.equal(layer, b);
  assert.deepEqual(released, ["a"]);
  assert.equal(replaceSurface(layer, undefined, false), undefined);
  assert.deepEqual(released, ["a", "b"]);
});

test("closing the view releases the current layer and rejects a late load", () => {
  let count = 0;
  const make = () => ({ dispose: () => count++ });
  const layer = replaceSurface(make(), undefined, true);
  assert.equal(layer, undefined);
  assert.equal(replaceSurface(layer, make(), true), undefined);
  assert.equal(count, 2);
});
