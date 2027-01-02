import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector2 } from "three";
import { curvesOf } from "../src/engine/explore/bends.ts";

const { PI, abs, cos, sin } = Math, V = (x, y) => new Vector2(x, y);
const turn = (a, b) => abs(Math.atan2(a.cross(b), a.dot(b)));
/** Everything drawn along a line: its points, and the curve's in between. */
const drawn = (line, curves = curvesOf(line, 3)) => line.flatMap((p, i) => [p, ...(curves[i] ? Array.from({ length: curves[i].pieces - 1 }, (_, k) => curves[i]((k + 1) / curves[i].pieces).p) : [])]);

test("a hairpin with a point every 27 degrees is drawn round", () => {
  const R = 20, line = Array.from({ length: 8 }, (_, i) => V(R * cos((i * 27 * PI) / 180), R * sin((i * 27 * PI) / 180))), all = drawn(line).slice(8, -8);
  for (const p of all) assert.ok(abs(p.length() - R) < 0.05, `${p.length()} m from the middle`);
  for (let i = 2; i < all.length; i++) assert.ok(turn(all[i - 1].clone().sub(all[i - 2]), all[i].clone().sub(all[i - 1])) < PI / 25);
});

test("the curve goes through the map's own points, and its two sides meet there without a wedge", () => {
  const line = [V(0, 0), V(12, 0), V(20, 4), V(26, 12), V(26, 60)], curves = curvesOf(line, 3);
  line.slice(0, -1).forEach((p, i) => { assert.ok(curves[i](0).p.distanceTo(p) < 1e-9); assert.ok(curves[i](1).p.distanceTo(line[i + 1]) < 1e-9); });
  for (let i = 1; i < curves.length; i++) assert.ok(curves[i - 1](1).side.distanceTo(curves[i](0).side) < 1e-9);
  for (const c of curves) for (let t = 0; t <= 1; t += 0.1) assert.ok(abs(c(t).side.length() - 1) < 1e-9);
});

test("a long straight street beside a bend hardly leaves its line", () => {
  const curve = curvesOf([V(0, 0), V(200, 0), V(210, 4)], 3)[0];
  for (let t = 0; t <= 1; t += 0.05) { const { p } = curve(t); assert.ok(abs(p.y) < 0.6, `${p.y} m off`); assert.ok(p.x >= 0 && p.x <= 200); }
});

test("straight streets, street corners and pieces that are held stay as they are", () => {
  assert.deepEqual(curvesOf([V(0, 0), V(50, 0), V(100, 0)], 3), [undefined, undefined]);
  assert.deepEqual(curvesOf([V(0, 0), V(50, 0), V(50, 50)], 3), [undefined, undefined]);
  assert.deepEqual(curvesOf([V(0, 0), V(0, 0), V(9, 0)], 3), [undefined, undefined]);
  const bend = [V(0, 0), V(10, 0), V(19, 4), V(26, 11)], held = curvesOf(bend, 3, (from, to) => from < 12 && to > 11);
  assert.deepEqual(held.map(Boolean), [true, false, true]);
});

test("a curve never leaves the map's line by more than 0.6 m, however sharp the bend", () => {
  for (const degrees of [10, 27, 45, 59]) for (const long of [4, 10, 40]) for (const second of [1, 0, -1]) {
    const a = (degrees * PI) / 180, line = [V(0, 0)];
    let way = 0; for (const t of [0, a, second * a, 0]) { way += t; const p = line.at(-1); line.push(V(p.x + long * cos(way), p.y + long * sin(way))); }
    curvesOf(line, 3).forEach((c, i) => { if (!c) return; const d = line[i + 1].clone().sub(line[i]).normalize(); for (let t = 0; t <= 1; t += 0.05) { const off = abs(d.cross(c(t).p.sub(line[i]))); assert.ok(off < 0.6, `${off} m at ${degrees} degrees`); } });
  }
});
