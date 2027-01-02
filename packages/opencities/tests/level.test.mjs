import { terrainGrid } from "../src/engine/terrain.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { smoothPlace } from "../src/builder/smooth.mjs";
import { buildHills, groundOf } from "../src/engine/hills.ts";
import { withRoads } from "../src/engine/level.ts";

// Heights every 20 m on a square of 800 m, wide enough for two patches each way. The ground rises 4 m for every 10 m north.
const across = 41, half = 400;
const hillsOf = (up) => { let last = 0; return { half, across, steps: Array.from({ length: across ** 2 }, (_, k) => { const v = Math.round(10 * up((k % across) * 20 - half, half - Math.floor(k / across) * 20)), s = v - last; last = v; return s; }) }; };
const hillside = (x, y) => 200 + 0.4 * y;
/** A street 8 m wide from west to east, along the slope. Roads are in half meters. */
const street = [8, -700, 6, 700, 6];
const made = (roads, up = hillside, more = {}, place = {}) => { const scene = { hills: hillsOf(up), roads, ...more }; smoothPlace(scene, { center: [0, 0], ...place }, { groundOf }); return scene; };
/** The page reads the map from a file, and joins its roads again. */
const opened = ({ hills, roads }) => { const read = JSON.parse(JSON.stringify(hills)); return withRoads(read, roads); };
const lean = (ground, x, y) => Math.abs(ground(x, -y - 4) - ground(x, -y + 4)) / 8;

test("a street along a hillside is level from side to side, and the hill stays", () => {
  const scene = made([street]), ground = groundOf(opened(scene));
  assert.ok(lean(groundOf({ ...scene.hills, fine: undefined }), 5, 3) > 0.39);
  for (let x = -230; x < 230; x += 7) assert.ok(lean(ground, x, 3) < 0.01, `leans at ${x}`);
  assert.equal(ground(5, -103), groundOf({ ...scene.hills, fine: undefined })(5, -103));
  // The street keeps its height in the middle.
  assert.ok(Math.abs(ground(5, -3) - hillside(5, 3)) < 0.1);
});

test("only the squares are in the file, and no heights", () => {
  const { fine } = made([street]).hills;
  assert.deepEqual([fine.across, fine.squares, fine.steps], [5, [], []]);
  assert.ok(fine.level.length >= 34 && fine.level.length <= 80, `${fine.level.length} squares`);
});

test("a map whose roads aren't known keeps its natural ground", () => {
  const { hills } = made([street]), ground = groundOf(JSON.parse(JSON.stringify(hills)));
  assert.ok(lean(ground, 5, 3) > 0.39);
  assert.equal(ground.folds.fine(20, 19), false);
});

test("a street straight up a hill, a path and flat ground change nothing", () => {
  assert.equal(made([[8, 6, -700, 6, 700]]).hills.fine, undefined);
  assert.equal(made([[3, -700, 6, 700, 6]]).hills.fine, undefined);
  assert.equal(made([street], () => 5).hills.fine, undefined);
});

test("a landmark's own ground stays where its model stands", () => {
  // A model from 40 m west to 40 m east, over the street.
  const model = { corners: [-400, 0, -200, 800, 0, 400] }, ground = groundOf(opened(made([street], hillside, { models: [model] })));
  assert.ok(lean(ground, 5, 3) > 0.39);
  assert.ok(lean(ground, 150, 3) < 0.01);
});

test("the ground has no step where level squares end, also between two patches", () => {
  // A second street crosses at an angle, so squares end on all sides, and some streets stop just short of the next square.
  const ends = Array.from({ length: 40 }, (_, i) => { const x = (i * 97) % 640 - 320, y = (i * 61) % 600 - 300, turn = i * 0.7; return [8, x, y, Math.round(x + 90 * Math.cos(turn)), Math.round(y + 60 * Math.sin(turn))]; }), ground = groundOf(opened(made([street, [10, -300, -500, 500, 300], ...ends])));
  let most = 0;
  for (let line = -380; line <= 380; line += 20) for (let s = -390; s < 390; s += 1.7) {
    most = Math.max(most, Math.abs(ground(line - 0.001, s) - ground(line + 0.001, s)), Math.abs(ground(s, line - 0.001) - ground(s, line + 0.001)));
  }
  assert.ok(most < 0.003, `a step of ${most.toFixed(3)} m`);
});

/** The height of the drawn ground at a spot, from every triangle over it. */
const drawnAt = (meshes, x, z) => meshes.flatMap(({ geometry: { index, attributes: { position: p } } }) => {
  const out = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)), [ax, az, bx, bz, cx, cz] = [a, b, c].flatMap((v) => [p.getX(v), p.getZ(v)]), all = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (!all) continue;
    const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / all, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / all;
    if (u >= 0 && v >= 0 && u + v <= 1) out.push(p.getY(a) * (1 - u - v) + p.getY(b) * u + p.getY(c) * v);
  }
  return out;
});

test("level streets are drawn near the visitor, once, and the plain ground comes back behind them", (t) => {
  const hills = opened(made([street])), ground = groundOf(hills), natural = groundOf({ ...hills, fine: undefined }), terrain = buildHills(hills, [], {});
  t.after(terrain.dispose);
  const meshes = () => [terrain.mesh, ...terrain.mesh.children], spots = [[7.3, -6.1], [-211.7, -1.3], [303.1, -5.2], [90.3, 120.9]];
  const plain = Array.from(terrain.mesh.geometry.index.array);
  const seen = (height) => { for (const [x, z] of spots) { const ups = drawnAt(meshes(), x, z); assert.equal(ups.length, 1, `${ups.length} layers at ${x}, ${z}`); assert.ok(Math.abs(ups[0] - height(x, z)) < 0.01, `${ups[0]} at ${x}, ${z}`); } };
  seen(natural);
  // One patch for each frame.
  terrain.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
  assert.equal(terrain.mesh.children.length, 1);
  for (let i = 0; i < 9; i++) terrain.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
  seen(ground);
  terrain.follow({ x: 0, z: 9000 }, { x: 0, z: 9000 }, 9000);
  assert.equal(terrain.mesh.children.length, 0);
  assert.deepEqual(Array.from(terrain.mesh.geometry.index.array), plain);
  seen(natural);
});

test("no sky shows between level ground and the plain squares around it", (t) => {
  const terrain = buildHills(opened(made([street])), [], {});
  t.after(terrain.dispose);
  for (let i = 0; i < 9; i++) terrain.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
  // Every long side of a plain square has the very same two corners in the ground next to it, or in its lip.
  const sides = new Map();
  for (const { geometry: { index, attributes: { position: p } } } of [terrain.mesh, ...terrain.mesh.children]) for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => index.getX(i + k));
    if (new Set(v).size < 3) continue;
    v.forEach((a, k) => { const ends = [a, v[(k + 1) % 3]].map((c) => [p.getX(c), p.getY(c), p.getZ(c)].join()).sort().join(" "); sides.set(ends, (sides.get(ends) ?? 0) + 1); });
  }
  const long = [...sides].filter(([ends, count]) => { const [a, b] = ends.split(" ").map((c) => c.split(",").map(Number)), d = Math.hypot(a[0] - b[0], a[2] - b[2]); return count === 1 && d > 19 && Math.max(Math.abs(a[0]), Math.abs(a[2]), Math.abs(b[0]), Math.abs(b[2])) < half - 1; });
  // The inner edges of the lips are free, a little off the grid.
  assert.deepEqual(long.filter(([ends]) => ends.split(" ").every((c) => { const [x, , z] = c.split(",").map(Number); return x % 20 === 0 && z % 20 === 0; })), []);
});

test("measured squares stay as they are beside level ones", (t) => {
  // One square right on the street has heights of its own.
  const scene = { hills: hillsOf(hillside), roads: [street] }, n = 5, square = 19 * across + 22, steps = [];
  let last = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = Math.round(10 * (hillside(0, 20 - j * 4) + (i && j ? 1 : 0))); steps.push(v - last); last = v; }
  scene.hills.fine = { across: n, squares: [square], steps };
  const own = groundOf(structuredClone(scene.hills));
  smoothPlace(scene, { center: [0, 0] }, { groundOf });
  const hills = opened(scene), ground = groundOf(hills), terrain = buildHills(hills, [], {});
  t.after(terrain.dispose);
  assert.ok(Math.abs(ground(50, -10) - own(50, -10)) < 1e-6);
  assert.ok(lean(ground, 5, 3) < 0.01);
  for (let i = 0; i < 9; i++) terrain.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
  for (const [x, z] of [[50.3, -10.1], [31.7, -6.3], [71.2, -4.9]]) { const ups = drawnAt([terrain.mesh, ...terrain.mesh.children], x, z); assert.equal(ups.length, 1); assert.ok(Math.abs(ups[0] - ground(x, z)) < 0.01); }
});

test("the ground of the whole map says where each level square is, also beside a flat part drawn with fewer triangles", () => {
  const across = 41, half = 400, up = Float32Array.from({ length: across * across }, (_, k) => Math.max(0, (k % across) - 24) * 4), hills = { half, across, steps: [] };
  const exact = (places) => terrainGrid(hills, up).exact({ x0: 0, z0: 0, x1: across - 1, z1: across - 1 }, false, undefined, places).index.array;
  const places = new Map([5 * across + 5, 20 * across + 30, 39 * across + 39].map((k) => [k, -1])), index = exact(places);
  // Flat ground has fewer triangles, but a square that is named keeps its own two.
  assert.ok(index.length < (across - 1) ** 2 * 6);
  assert.ok(index.length > exact().length);
  for (const at of places.values()) {
    const [a, d, b, b2, d2, e] = index.slice(at, at + 6);
    assert.deepEqual([b, b2, d2, e], [a + 1, b, d, d + 1]);
  }
  assert.equal(new Set(places.values()).size, 3);
});

test("level patches replace and restore road squares across deferred ground pieces", (t) => {
  const across = 81, half = 800, n = 5, step = 20;
  const delta = (list) => list.map((v, i) => v - (list[i - 1] ?? 0));
  const height = (x, z) => 4000 - 4 * z + (x % step !== 0 && z % step !== 0 && z > 100 ? 20 : 0);
  const squares = Array.from({ length: across ** 2 }, (_, i) => i).filter((i) => {
    const x = i % across, z = Math.floor(i / across);
    return x < 80 && z < 80 && Math.abs(z - 40) > 4 && !(x === 39 && z === 46);
  });
  const corners = Array.from({ length: across ** 2 }, (_, i) => height(i % across * step - half, Math.floor(i / across) * step - half));
  const steps = squares.flatMap((i) => Array.from({ length: n ** 2 }, (_, k) =>
    height(i % across * step - half + k % n * 4, Math.floor(i / across) * step - half + Math.floor(k / n) * 4)));
  const scene = { hills: { across, half, steps: delta(corners), fine: { across: n, squares: delta(squares), steps: delta(steps) } }, roads: [[8, -1400, 6, 1400, 6]] };
  const natural = groundOf(structuredClone(scene.hills));
  smoothPlace(scene, { center: [0, 0] }, { groundOf });
  const hills = opened(scene), ground = groundOf(hills), terrain = buildHills(hills, [], {});
  t.after(terrain.dispose);
  assert.equal(terrain.pieces.length, 64);
  assert.equal(terrain.mesh.children.length, 0);
  for (const make of terrain.pieces) make();
  const bases = [...terrain.mesh.children], points = [[-1.3, -6.2], [1.3, -6.2]];
  const normals = bases.flatMap(({ geometry }) => {
    const { position: p, normal: n } = geometry.attributes;
    return Array.from({ length: p.count }, (_, i) => i)
      .filter((i) => p.getX(i) === 0 && p.getZ(i) === 120)
      .map((i) => [n.getX(i), n.getY(i), n.getZ(i)]);
  });
  assert.ok(normals.length >= 2);
  assert.ok(normals.every((normal) => normal.every((v, i) => Math.abs(v - normals[0][i]) < 0.02)));
  const seen = (height) => { for (const [x, z] of points) {
    const layers = drawnAt(terrain.mesh.children, x, z);
    assert.equal(layers.length, 1, `layers at ${x}, ${z}`);
    assert.ok(Math.abs(layers[0] - height(x, z)) < 0.01);
  } };
  assert.ok(points.every(([x, z]) => Math.abs(ground(x, z) - natural(x, z)) > 0.5));
  seen(natural);
  for (let i = 0; i < 9; i++) terrain.follow({ x: 0, z: 0 }, { x: 0, z: 0 }, 60);
  assert.ok(bases.filter(({ geometry }) => geometry.index.version > 0).length >= 2);
  seen(ground);
  terrain.follow({ x: 0, z: 9000 }, { x: 0, z: 9000 }, 9000);
  assert.equal(terrain.mesh.children.length, bases.length);
  seen(natural);
});
