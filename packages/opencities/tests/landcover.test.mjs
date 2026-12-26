import assert from "node:assert/strict";
import test from "node:test";
import { TOWERS, wall } from "../src/builder/krabi.mjs";
import { outlinesOf } from "../src/builder/landcover.mjs";

const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0)) / 2;
/** A patch 9 squares wide with a clearing 3 squares wide, inside a grid of 20. */
const patch = [];
for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (!(x > 2 && x < 6 && y > 2 && y < 6)) patch.push((y + 1) * 20 + x + 1);

test("a wood around a large clearing is cut in two, and a small clearing is filled", () => {
  const cut = outlinesOf(patch, 20, 20, { least: 1, clearing: 5 }), filled = outlinesOf(patch, 20, 20, { least: 1, clearing: 10 });
  assert.equal(cut.length, 2);
  assert.equal(filled.length, 1);
  // The corners are cut by half a square each.
  assert.ok(Math.abs(area(filled[0]) - 81) < 1);
  // The middle of the clearing stays outside: the halves share only the row they are cut along.
  assert.ok(cut.every((r) => area(r) < 45));
});

test("small woods are left out", () => assert.equal(outlinesOf([21, 22, 23], 20, 20, { least: 4 }).length, 0));

test("a limestone tower is flat on top and gone at its foot", () => {
  for (const t of TOWERS) {
    assert.equal(wall(t, 0), t.top);
    assert.equal(wall(t, t.flat), t.top);
    assert.equal(wall(t, t.foot), 0);
    assert.ok(wall(t, (t.flat + t.foot) / 2) < t.top);
  }
});
