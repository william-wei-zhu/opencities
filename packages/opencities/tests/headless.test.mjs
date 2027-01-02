import assert from "node:assert/strict";
import test from "node:test";
import { mirror } from "../headless/mirror.mjs";

const mesh = { instanceMatrix: { array: new Float32Array([
  1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 4, 5, 1,
  0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, -6, 0, 7, 1,
]) } };

test("a native pose uses the selected slot and scales the axes, not the translation", () => {
  const stream = mirror();
  stream.bind("boat", "sail", "#ffffff", mesh, 1, undefined, undefined, [2, 3, 4]);
  const { spawn, poses } = stream.frame(0, 0);
  assert.equal(poses.byteLength, 52);
  assert.equal(new DataView(poses.buffer).getUint32(0, true), spawn[0].id);
  assert.deepEqual([...new Float32Array(poses.buffer, 4)], [0, 0, -2, 0, 3, 0, 4, 0, 0, -6, 0, 7]);
  assert.equal(stream.frame(0, .05).poses.byteLength, 0);
});

test("a train leaves and returns with the same ID and no stale pose", () => {
  const stream = mirror(), coach = { y: 0 };
  stream.bind("train", "coach", "#ffffff", mesh, 0, coach);
  const first = stream.frame(0, 0);
  coach.y = -1e4;
  const hidden = stream.frame(0, .05);
  assert.deepEqual(hidden.despawn, [first.spawn[0].id]);
  assert.equal(hidden.poses.byteLength, 0);
  coach.y = 0;
  assert.deepEqual(stream.frame(.05, .1).spawn, first.spawn);
});
