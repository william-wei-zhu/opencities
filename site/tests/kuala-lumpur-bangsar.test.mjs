import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { groundOf } from "../../packages/opencities/src/engine/hills.ts";
import { fingerprint } from "../../packages/opencities/src/engine/road-facts.ts";
import { evenBangsar } from "../scripts/art/kuala-lumpur-bangsar.mjs";

const read = (f) => JSON.parse(readFileSync(new URL(`../../places/my/kuala-lumpur/${f}`, import.meta.url), "utf8")), scene = read("scene.json"), ground = groundOf(scene.hills);
const pointsOf = ([, ...d]) => Array.from({ length: d.length / 3 }, (_, i) => d.slice(3 * i, 3 * i + 3).map((v) => v / 2));
/** The raised road with a point here, in meters, and another there. */
const raised = (...ends) => { const found = scene.decks.filter((d) => ends.every(([x, y]) => pointsOf(d).some((p) => Math.hypot(p[0] - x, p[1] - y) < 1))); assert.equal(found.length, 1); return found[0]; };
const RAMPS = [[[-2934, -2713], [-2960, -2684.5]], [[-2949.5, -2682], [-2926, -2707]], [[-3089, -2565.5], [-3073, -2578]], [[-3064.5, -2585], [-3039.5, -2604.5]], [[-3071, -2571], [-3061.5, -2577.5]], [[-3059, -2601.5], [-3153, -2526.5]], [[-3056.5, -2617.5], [-3153, -2533.5]]];

test("the map has the even junction, and evening it out again changes nothing", () => {
  assert.equal(JSON.stringify(evenBangsar(scene)), JSON.stringify(scene));
  assert.equal(read("road-facts.json").fits, fingerprint(scene));
});
test("no ramp at Bangsar is steeper than 12%, and the ground doesn't come through one", () => {
  for (const [a, b] of RAMPS) {
    const deck = raised(a, b), points = pointsOf(deck).filter(([x, y]) => Math.hypot(x + 3020, y + 2610) < 160);
    // The engine draws a road 0.8 m wider on each side, and turns its edge at a point halfway between the pieces that meet there.
    const edge = points.map((_, i) => { const [p, q] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]], k = (deck[0] / 2 + 0.8) / Math.hypot(q[0] - p[0], q[1] - p[1]); return [(p[1] - q[1]) * k, (q[0] - p[0]) * k, 0]; });
    for (let i = 1; i < points.length; i++) {
      const [p, q] = [points[i - 1], points[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      assert.ok(Math.abs(q[2] - p[2]) / long < 0.12, `${p} to ${q}`);
      for (let n = 0; n <= 40; n++) for (const o of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) { const t = n / 40, [x, y, h] = p.map((v, k) => (v + edge[i - 1][k] * o) * (1 - t) + (q[k] + edge[i][k] * o) * t), over = ground(x, -y) - h; assert.ok(over < 0.25, `the ground is ${over.toFixed(2)} m above the road at ${x}, ${y}`); }
    }
  }
});
test("it stops when the map's roads have changed there", () => {
  const gone = raised(...RAMPS[3]), long = raised(...RAMPS[0]);
  assert.throws(() => evenBangsar({ ...scene, decks: scene.decks.filter((d) => d !== gone) }), /Look at the junction/);
  // A longer road would lose its new part, and a shorter one would get its old part back.
  const instead = (d) => ({ ...scene, decks: scene.decks.map((o) => (o === long ? d : o)) });
  assert.throws(() => evenBangsar(instead([...long, -5960, -5300, 115])), /now runs to -5960,-5300/);
  assert.throws(() => evenBangsar(instead(long.slice(0, -6))), /now runs to -5900,-5387/);
});
