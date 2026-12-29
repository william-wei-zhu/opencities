import assert from "node:assert/strict";
import { test } from "node:test";
import { chanceOf, strollOf } from "../src/engine/explore/stroll.ts";

const day = 1_766_000_000;
test("a guide stays within the circle, walks smoothly and mostly stands on their own spot", () => {
  for (const id of ["octocat", "zhou-boxuan", "a"]) {
    const at = strollOf(id, 8, () => true);
    let last = at(day), home = 0, walked = 0;
    for (let t = 0; t < 3600; t += 0.25) {
      const p = at(day + t);
      assert.ok(Math.hypot(p.x, p.z) <= 8.001);
      assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.5, `jumped at ${t}`);
      if (!p.x && !p.z) home++;
      walked = Math.max(walked, Math.hypot(p.x, p.z));
      last = p;
    }
    assert.ok(home > 0.5 * 3600 * 4, `${id} is home ${home}`);
    assert.ok(walked > 3);
  }
});
test("everybody sees the same walk, and two guides don't walk alike", () => {
  const a = strollOf("octocat", 8, () => true), b = strollOf("octocat", 8, () => true), c = strollOf("hubot", 8, () => true);
  b(day + 5000);
  let other = 0;
  for (let t = 0; t < 600; t += 7) { assert.deepEqual(a(day + t), b(day + t)); if (JSON.stringify(a(day + t)) !== JSON.stringify(c(day + t))) other++; }
  assert.ok(other > 10);
  assert.equal(chanceOf("octocat"), chanceOf("octocat"));
});
test("nobody walks through a wall, and without room or without a wish they stay", () => {
  const walled = strollOf("octocat", 8, (x, z) => Math.hypot(x, z) < 3), stuck = strollOf("octocat", 8, () => false), stays = strollOf("octocat", 0, () => true);
  for (let t = 0; t < 2000; t += 0.5) {
    const p = walled(day + t);
    assert.ok(Math.hypot(p.x, p.z) < 3);
    for (const s of [stuck, stays]) { const q = s(day + t); assert.equal(q.x, 0); assert.equal(q.z, 0); }
  }
});
