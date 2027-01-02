import assert from "node:assert/strict";
import test from "node:test";
import { LATE, nearestOf, trackOf, edgeOf } from "../src/engine/explore/track.ts";
import { boxOf, layoutOf } from "../src/engine/explore/labels.ts";

const step = (x, more = {}) => ({ x, y: 0, z: 0, turn: 0, air: false, hover: false, ...more });

test("steps 4 times a second become smooth movement", () => {
  const t = trackOf(step(0), 0);
  let last = -Infinity, sent = 1;
  for (let now = 0; now < 4; now += 1 / 60) {
    while (sent * 0.25 <= now) { t.add(step(sent * 2.5), sent * 0.25); sent++; }
    const p = t.at(now);
    assert.ok(p.x >= last - 1e-9, "never backward");
    if (now > 1) assert.ok(p.x - last > 0.1 && p.x - last < 0.25, `even steps, not ${p.x - last}`), assert.ok(Math.abs(p.speed - 10) < 0.5, `${p.speed}`);
    last = p.x;
  }
  assert.equal(t.at(10).x, (sent - 1) * 2.5, "stops where they stopped");
  assert.equal(t.at(10).speed, 0);
});
test("someone who stood still doesn't slide when they go on", () => {
  const t = trackOf(step(0), 0);
  t.add(step(3), 60);
  assert.equal(t.at(59.9).x, 0);
  assert.ok(t.at(60 + LATE - 0.125).x > 1 && t.at(60 + LATE - 0.125).x < 2);
  assert.equal(t.at(61).x, 3);
});
test("someone who went far at once is simply there", () => {
  const t = trackOf(step(0), 0);
  t.add(step(5000), 0.25);
  assert.equal(t.at(0.26).x, 5000);
});
test("turning takes the short way", () => {
  const t = trackOf(step(0, { turn: 3.1 }), 0);
  t.add(step(0, { turn: 3.1 }), 1); t.add(step(0, { turn: -3.1 }), 1.25);
  const p = t.at(1.125 + LATE);
  assert.ok(Math.abs(Math.abs(p.turn) - Math.PI) < 0.02, `${p.turn}`);
});
test("the nearest people are drawn, and only a few cars", () => {
  const one = (who, far, shown = false, car = false) => ({ who, far, shown, car });
  assert.deepEqual(nearestOf([one("a", 30), one("b", 10), one("c", 20), one("d", 500)], 2, 400, 4), ["b", "c"]);
  assert.deepEqual(nearestOf([one("a", 20, true), one("b", 19)], 1, 400, 4), ["a"], "nobody flickers");
  assert.deepEqual(nearestOf([one("a", 1, false, true), one("b", 2, false, true), one("c", 3)], 3, 400, 1), ["a", "c"]);
  assert.deepEqual(nearestOf([one("a", 430, true), one("b", 430)], 3, 400, 1), ["a"]);
});
test("an arrow points to whoever is out of view", () => {
  const see = (x, y, z) => edgeOf(x, y, z, 0.6, 0.34);
  assert.equal(see(0, 0, -50), null);
  assert.equal(see(0, 0, -5000), null);
  const right = see(100, 0, -10), left = see(-100, 0, -10), behind = see(5, 0, 50), exact = see(0, 0, 50);
  assert.ok(right.x > 0.9 && Math.abs(right.turn) < 0.01);
  assert.ok(left.x < -0.9 && Math.abs(Math.abs(left.turn) - Math.PI) < 0.01);
  assert.ok(behind.x > 0.9 && exact.x > 0.9);
  assert.ok(see(0, -100, -10).turn < -1.5);
  for (let a = 0; a < 6.3; a += 0.1) for (const y of [-300, 0, 300]) { const e = see(Math.sin(a) * 100, y, Math.cos(a) * 100); if (e) assert.ok(Math.abs(e.x) < 0.97 && e.y > -0.43 && e.y < 0.31, `${a} ${y}`); }
});
const name = (far, more) => ({ ...boxOf(), far, half: 0.23, height: 0.16, ...more });
const bottom = (a) => a.y + a.lift;
const stack = (rows, still = false) => {
  const layout = layoutOf();
  for (const row of rows) layout.add(row);
  layout.place(1 / 60, still, () => {});
  for (const a of rows) if (a.shown) {
    assert.ok(bottom(a) + a.height <= 1.00001);
    for (const b of rows) if (b.shown && a !== b && Math.abs(a.x - b.x) < a.half + b.half) {
      assert.ok(bottom(a) > bottom(b) + b.height || bottom(b) > bottom(a) + a.height, "visible names have a gap");
    }
  }
};
test("four people on a ride keep seat order through a turn, even with the back row lower", () => {
  const driver = name(8), riders = [driver, ...[1, 2, 3].map((seat) => name(8, { seat, driver }))];
  for (let angle = 0; angle < 6.3; angle += 0.1) {
    for (const r of riders) {
      r.x = (r.seat % 2 ? -1 : 1) * Math.sin(angle) * 0.09;
      r.y = (r.seat < 2 ? 0.1 : -0.1) * Math.cos(angle);
      r.far = 8 - 2 * r.y;
    }
    stack([riders[3], riders[1], driver, riders[2]]);
    assert.ok(riders.every((a, i) => a.shown && (!i || bottom(a) > bottom(riders[i - 1]))));
  }
});
test("a dense crowd leaves the nearest names whole and omits overflow", () => {
  const rows = Array.from({ length: 50 }, (_, i) => name(2 + i, { y: 0.25 }));
  stack([...rows].reverse());
  const count = rows.filter((a) => a.shown).length;
  assert.ok(count >= 3 && count < rows.length);
  assert.ok(rows.every((a, i) => a.shown === (i < count) && a.half === 0.23 && a.height === 0.16));
});
test("turning the camera toward the top clears any lift that would hide the nearest name", () => {
  const a = name(5), b = name(7);
  stack([a, b]);
  assert.ok(b.lift > 0);
  b.far = 3;
  a.y = b.y = 0.84;
  stack([a, b]);
  assert.ok(b.shown && !a.shown);
  assert.equal(b.lift, 0);
});
test("a name passing behind another rises before touching, holds its order and eases back", () => {
  const near = name(6), other = name(6.1, { x: -0.52 });
  stack([near, other]);
  assert.ok(other.lift > 0 && other.lift < near.height);
  for (const x of [-0.45, -0.1, 0, 0.1, 0.45]) {
    other.x = x;
    other.far = 6 + x / 2;
    stack([other, near]);
    assert.ok(other.lift > near.height && !near.lift);
  }
  other.x = 1;
  stack([near, other]);
  assert.ok(other.lift > 0 && other.lift < near.height);
  stack([near, other], true);
  assert.equal(other.lift, 0, "reduced motion doesn't animate the release");
  other.x = 0;
  stack([near, other], true);
  assert.ok(other.lift > near.height);
});
test("when two walkers meet vertically at similar depth, the upper name rises without jumping past the lower", () => {
  const upper = name(6), lower = name(6.1, { y: -0.2 });
  let previous = bottom(upper);
  for (let i = -20; i <= 8; i++) {
    lower.y = i / 100;
    stack([upper, lower]);
    assert.ok(upper.shown && lower.shown && bottom(upper) > bottom(lower));
    assert.ok(Math.abs(bottom(upper) - previous) < 0.011);
    previous = bottom(upper);
  }
});
test("names and arrows share space with the view, even at the top of the edge strip", () => {
  const person = name(2, { x: 0.7, y: 0.22 });
  const arrows = [4, 5, 6].map((d) => name(d, { x: 0.8, y: 0.26, height: 0.08, edge: true }));
  stack([person, ...arrows]);
  assert.ok(arrows.every((a) => a.shown && bottom(a) + 0.04 >= -0.42 && bottom(a) + 0.04 <= 0.3));
});
test("isolated names stay at their heads without a sprite update", () => {
  const layout = layoutOf();
  for (const x of [-0.9, 0, 0.9]) layout.add(name(10, { x }));
  layout.place(0.1, false, () => assert.fail("nothing to move"));
});
