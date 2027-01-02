import assert from "node:assert/strict";
import test from "node:test";
import { backOf, ORBIT, PITCH, pulled, spinFrom, tilted, turned, zoomed, roomy, skyward, standing } from "../src/engine/explore/views.ts";

test("a picture starts with what they were seeing", () => {
  const up = spinFrom("first", 1, -1.1, 4.6);
  assert.deepEqual([up.yaw, up.pitch, up.eyes], [1, -1.1, true]);
  assert.equal(spinFrom("behind", 1, 0.3, 7).far, 7);
  assert.equal(spinFrom("behind", 1, 0.3, 7).eyes, false);
});

test("a picture through their eyes stays there until they zoom out, and then circles them", () => {
  const eyes = spinFrom("first", 0, -1.1, 4.6), near = pulled(eyes, 0.5), out = pulled(eyes, 1.1);
  assert.equal(near.eyes, true);
  assert.equal(turned(eyes, 0, -1000).pitch, PITCH.first[0]);
  assert.equal(out.eyes, false);
  assert.ok(out.far >= ORBIT.near && out.pitch >= PITCH.orbit[0]);
  assert.equal(turned(out, 0, 1000).pitch, PITCH.orbit[1]);
});

test("outdoors they can look nearly straight up, and the camera stays low behind them", () => {
  for (const v of ["first", "behind"]) assert.ok(tilted(v, -5) <= -1.5 && tilted(v, -5) > -Math.PI / 2);
  // A guided flight tilts up by 0.35 at most, and looks as it did before.
  for (const pitch of [1.2, 0.12, -0.35]) { assert.equal(skyward(pitch), 0); assert.equal(standing(pitch, 4.6), pitch); }
  assert.equal(skyward(PITCH.behind[0]), 1);
  for (const far of [4.6, 8, 14]) for (let pitch = -0.35; pitch > -1.5; pitch -= 0.01) {
    assert.ok(Math.abs(standing(pitch, far) - standing(pitch - 0.01, far)) < 0.05);
    if (skyward(pitch) === 1) assert.ok(Math.abs(Math.sin(standing(pitch, far)) * far + 1.2) < 1e-9);
  }
  assert.equal(tilted("behind", 0.3), 0.3);
});

test("the circling camera comes no nearer and goes no farther than its limits", () => {
  assert.equal(zoomed(4, 0.01), ORBIT.near);
  assert.equal(zoomed(4, 1000), ORBIT.far);
  assert.equal(zoomed(4, 2), 8);
});

test("the camera is south of someone who looks north, and above them when they look down", () => {
  const [x, y, z] = backOf(0, 0.5);
  assert.ok(Math.abs(x) < 1e-9 && y > 0 && z > 0);
  assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
});

test("someone who arrives with their back to a wall turns until the camera fits behind them", () => {
  const near = (a, b) => assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1e-9, `${a} is not ${b}`);
  near(roomy(0.3, () => 4.6, 4.6), 0.3);
  // Half the room is enough to keep looking the same way.
  near(roomy(0.3, () => 2.5, 4.6), 0.3);
  // A lane that runs along x, with houses 1 m away on both sides.
  const lane = (yaw) => Math.min(4.6, 1 / Math.max(1e-6, Math.abs(Math.cos(yaw))));
  near(roomy(0, lane, 4.6), Math.PI / 2);
  // Closed in all around, the most room wins.
  near(roomy(0, (yaw) => 1 + Math.max(0, Math.cos(yaw - Math.PI)), 4.6), Math.PI);
});
