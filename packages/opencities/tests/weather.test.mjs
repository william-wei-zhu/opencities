import assert from "node:assert/strict";
import { test } from "node:test";
import { BOX, coldAt, DRIES, fallBox, floorOf, MELT, snowLine, streetWetness, WIND } from "../src/engine/weather.ts";

/** How many seconds soaked streets take to dry. */
const drying = (gray, night, every = 1 / 60) => { let wet = streetWetness(0, 1, every), took = 0; while (wet > 0 && took < 1000) { wet = streetWetness(wet, 0, every, gray, night); took += every; } return took; };

test("rain soaks streets at once, and they dry slowly after it", () => {
  assert.equal(streetWetness(0, 1, 1 / 60), 1);
  assert.equal(streetWetness(0.3, 0.8, 1 / 60), 0.8);
  assert.ok(Math.abs(drying(0, 0) - DRIES) < 1);
  // Slow computers see the same.
  assert.ok(Math.abs(drying(0, 0, 0.05) - DRIES) < 1);
  assert.equal(streetWetness(1, 0, 0), 1);
});

test("streets dry faster in the sun than under clouds or at night", () => {
  assert.ok(drying(1, 0) > DRIES * 1.3 && drying(0, 1) > DRIES * 1.3);
  assert.ok(drying(1, 1) > drying(1, 0) && drying(1, 1) < 240);
});

test("a dry street stays dry, and nobody waits for one without motion", () => {
  assert.equal(streetWetness(0, 0, 1 / 60), 0);
  assert.equal(streetWetness(1, 0, Infinity, 1, 1), 0);
});

test("rain turns to snow lower toward the poles, and never below the sea", () => {
  assert.equal(coldAt(0), 5000);
  assert.equal(coldAt(23), 5000);
  assert.equal(coldAt(43), 3500);
  assert.equal(coldAt(-41), 3000);
  assert.equal(coldAt(-80), 0);
  assert.equal(coldAt(89.9), 0);
});

test("it snows on the top of Everest and rains in the streets of every town", () => {
  const everest = snowLine(27.985, 4335.9);
  assert.ok(everest + MELT < 8849 - 4335.9);
  assert.ok(everest - MELT > 0);
  assert.ok(snowLine(39.75, 1600) > 2000);
  assert.ok(snowLine(80, 0) - MELT > 0);
});

test("a drop falls straight past a box that moves, whatever its size", () => {
  // Where the shader puts one drop, without the edges it wraps around.
  const seed = [0.5, 0.5, 0.5], box = fallBox(10), place = (from, size) => ["x", "y", "z"].map((k, i) => {
    const wide = i === 1 ? BOX.high : BOX.wide, part = seed[i] - box.moved[k];
    return from[k] + (part - Math.floor(part) - (i === 1 ? 0 : 0.5)) * wide * size;
  });
  let from = { x: 0, y: 0, z: 0 };
  box.step(from, 1, 0);
  const start = place(from, 1);
  for (let i = 0; i < 20; i++) { from = { x: from.x + 3, y: from.y + 1, z: from.z - 2 }; box.step(from, 1, 0.1); }
  const end = place(from, 1);
  assert.ok(Math.abs(end[0] - start[0] - 20 * WIND) < 1e-6);
  assert.ok(Math.abs(end[1] - start[1] + 20) < 1e-6);
  assert.ok(Math.abs(end[2] - start[2]) < 1e-6);
});

test("the box stands on level ground, reaches past a summit, and follows someone up into the air", () => {
  const flat = () => 12, peak = (x, z) => 4000 - Math.hypot(x, z);
  assert.equal(floorOf(flat, 0, 0, 20, 1), 12);
  assert.equal(floorOf(flat, 0, 0, 900, 1), 900 - 0.6 * BOX.high);
  assert.ok(floorOf(peak, 0, 0, 4003, 1) < 3850);
});
