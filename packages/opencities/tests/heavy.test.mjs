import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { applyEdits } from "../src/engine/data.ts";
import { checkBuilding } from "../src/check.mjs";
import { HEAVY, lighten, simpler, trianglesOf } from "../src/engine/heavy.ts";
import { makeRoom, ROOM } from "../src/engine/near.ts";
import { partGeometry } from "../src/engine/parts.ts";
import { FACADE } from "../src/engine/shaders.ts";
import { cut } from "../src/engine/squares.ts";

const places = new URL("../../../places/", import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, places), "utf8"));
const partsOf = (place, id) => applyEdits({ buildings: [], parts: [] }, { buildings: { [id]: json(`${place}/buildings/${id}.json`) }, businesses: [] }, json(`${place}/place.json`).center).parts;
const drawn = (parts) => partGeometry(parts, () => 0, () => 0), sum = (parts) => parts.reduce((n, p) => n + trianglesOf(p), 0);
const boxOf = (parts) => { const b = drawn(parts); b.computeBoundingBox(); return b.boundingBox; };
const heaviest = readdirSync(new URL("au/sydney/buildings/", places)).map((f) => f.slice(0, -5)).find((id) => json(`au/sydney/buildings/${id}.json`).name === "Queen Victoria Building");
const HEAVIES = [["au/sydney", "r9596872"], ["us/philadelphia", "r4720912"], ["us/seattle", "w12903132"], ["mx/mexico-city", "w862852010"]];

test("a slab has a ceiling and both ends of a leaning post fit in the square", () => {
  const d = 0.5 / 111320, outline = [[-d, -d], [-d, d], [d, d], [d, -d]];
  const sections = [{ outline, base: 1, top: 4, roof: "slab", shift: [-2, 3] }];
  const data = applyEdits({ buildings: [] }, { buildings: { w1: { id: "w1", sections } } }, [0, 0]);
  const { spots } = cut(data, [0, 0]), g = drawn(data.parts);
  const { position, normal } = g.attributes;
  assert.deepEqual(spots[0].box, [-5, -1, 1, 7]);
  assert.equal(g.index.count / 3, 12);
  assert.ok(sum(data.parts) >= 12);
  const ends = [0, 0];
  for (let i = 0; i < position.count; i++) {
    const y = normal.getY(i);
    if (Math.abs(y) === 1) {
      ends[+(y > 0)]++;
      assert.equal(position.getY(i), y > 0 ? 4 : 1);
      assert.equal(Math.abs(position.getX(i) + (y > 0 ? 2 : 0)), 0.5);
      assert.equal(Math.abs(position.getZ(i) + (y > 0 ? 3 : 0)), 0.5);
    } else assert.ok(Math.abs(-2 * normal.getX(i) + 3 * y - 3 * normal.getZ(i)) < 1e-6);
  }
  assert.deepEqual(ends, [4, 4]);
});

test("a ceiling and the pavement below share a lighting grid without moving the building", () => {
  const d = 3 / 111320, outline = [[0, 0], [0, d], [d, d], [d, 0]], lights = [6, 270];
  const sections = [{ outline, top: 0.2, roof: "slab", lights }, { outline, base: 4, top: 5, roof: "slab", lights }];
  const data = applyEdits({ buildings: [] }, { buildings: { w1: { id: "w1", sections } } }, [0, 0]);
  const batched = drawn(data.parts);
  assert.ok(batched.userData.downlights);
  assert.ok(!drawn(data.parts.map((p) => [...p.slice(0, 3), 0, 0, 3, ...p.slice(6)])).userData.downlights);
  const { position, normal, aBuild, aWall } = batched.attributes;
  const lit = [], sides = [];
  for (let i = 0; i < position.count; i++) if (aBuild.getZ(i) === FACADE.downlights) {
    const side = normal.getY(i);
    if (side === 0) {
      sides.push(aWall.getY(i));
      continue;
    }
    assert.equal(position.getY(i), side === 1 ? Math.fround(0.2) : 4);
    assert.ok(Math.abs(aWall.getX(i) + position.getZ(i) / 6) < 1e-6);
    assert.ok(Math.abs(aWall.getY(i) + position.getX(i) / 6) < 1e-6);
    lit.push(side);
  }
  assert.deepEqual(lit, [1, 1, 1, 1, -1, -1, -1, -1]);
  assert.deepEqual(new Set(sides), new Set([0, 1]));
  assert.deepEqual(cut(data, [0, 0]).spots[0].box, [0, 0, 6, 6]);
});

test("a low circular shell keeps the sphere's curvature and a smooth normal across each ring", () => {
  const outline = Array.from({ length: 36 }, (_, i) => [Math.cos(i * Math.PI / 18) * 12 / 111320, Math.sin(i * Math.PI / 18) * 12 / 111320]);
  const sections = [{ outline, top: 10, roof: "cap", roofHeight: 6, windows: "lit" }];
  const { parts } = applyEdits({ buildings: [] }, { buildings: { w1: { id: "w1", sections } } }, [0, 0]);
  const g = drawn(parts);
  const { position, normal, aWall, aBuild } = g.attributes;
  let peak = 0, rim = 0;
  for (let i = 0; i < position.count; i++) {
    assert.equal(aBuild.getZ(i), FACADE.lit);
    assert.ok(Number.isFinite(aWall.getX(i)));
    if (aWall.getY(i) >= 0) continue;
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // A 6 m rise on a 12 m circle lies on a sphere of radius 15.
    assert.ok(Math.abs(Math.hypot(x, y + 5, z) - 15) < 0.004);
    assert.ok(Math.abs(normal.getY(i) - (y + 5) / 15) < 0.001);
    if (y === 10) peak++;
    // The flat map rounds each coordinate to 5 mm.
    if (Math.abs(y - 4) < 0.01) rim++;
  }
  assert.equal(peak, 1);
  assert.equal(rim, 36);
  assert.ok(sum(parts) >= g.index.count / 3);
  // Clip one bay 20% inside the circle. Its wall is now taller,
  // but the other three quadrants and the crown stay where they were.
  outline[4] = outline[4].map((v) => 0.8 * v);
  const clipped = drawn(applyEdits({ buildings: [] }, { buildings: { w1: { id: "w1", sections } } }, [0, 0]).parts);
  const { position: p, aWall: w } = clipped.attributes;
  const walls = Array.from({ length: p.count }, (_, i) => w.getY(i) >= 0 ? p.getY(i) : 0);
  assert.ok(Math.abs(Math.max(...walls) - (Math.sqrt(15 ** 2 - 9.6 ** 2) - 5)) < 0.01);
  clipped.computeBoundingBox();
  assert.equal(clipped.boundingBox.max.y, 10);
});

test("a simple version keeps the height and the outline, and is much lighter", () => {
  for (const [place, id] of HEAVIES) {
    const parts = partsOf(place, id), few = simpler(parts, 1500), a = boxOf(parts), b = boxOf(few);
    assert.ok(sum(few) <= 1500, `${id} has ${sum(few)}`);
    assert.equal(b.max.y, a.max.y, id);
    for (const k of ["x", "z"]) assert.ok(Math.abs(a.min[k] - b.min[k]) < 6 && Math.abs(a.max[k] - b.max[k]) < 6, `${id} ${k}`);
  }
});
test("the estimate of triangles is close to what is drawn", () => {
  for (const [place, id] of HEAVIES) { const parts = partsOf(place, id), real = drawn(parts).index.count / 3; assert.ok(Math.abs(sum(parts) - real) < real * 0.35, `${id}: ${sum(parts)} and ${real}`); }
});
test("light buildings, and those from the open map, stay whole", () => {
  const ring = [0, 0, 40, 0, 40, 40, 0, 40], light = [[60, 0, 0, 0, 0, 0, "", "", 1_000_005, "w5", ...ring]], many = Array.from({ length: 500 }, () => [60, 0, 0, 0, 0, 0, "", "", 7, "w6", ...ring]);
  assert.ok(sum(many) > HEAVY);
  assert.deepEqual(lighten([...light, ...many]).parts, [...light, ...many]);
});
test("a square holds the simple version, and the details hold every section", () => {
  const place = json("au/sydney/place.json"), id = heaviest, scene = json("au/sydney/scene.json"), data = applyEdits(scene, { buildings: { [id]: json(`au/sydney/buildings/${id}.json`) }, businesses: [] }, place.center);
  const { rows, details } = cut(data, place.center), square = [...rows.values()].find((r) => r.x), full = data.parts.filter((p) => p[9] === id);
  assert.deepEqual(details.get(id), full);
  assert.deepEqual(square.x[0].slice(0, 2), [full[0][8], id]);
  const here = square.p.filter((p) => p[9] === id);
  assert.ok(here.length && sum(here) < sum(full));
});
test("close-up detail stays within its room, nearest first", () => {
  const thing = (far, triangles = 100_000) => ({ far, cost: { triangles, bytes: 1e6 } }), most = { triangles: 250_000, bytes: 10e6 }, [a, b] = [thing(50), thing(400)];
  assert.deepEqual(makeRoom([a], thing(100), most), []);
  assert.deepEqual(makeRoom([a, b], thing(100), most), [b]);
  assert.equal(makeRoom([a, b], thing(380), most), null);
  assert.deepEqual(makeRoom([a, b], thing(500, 10_000), most), []);
  // One building always fits, however detailed the checks let it be.
  for (const [k, triangles] of [["small", 130_000], ["large", 260_000]]) assert.deepEqual(makeRoom([], thing(10, triangles), ROOM[k]), []);
});
test("a building with far too many triangles is told to become a 3D model", () => {
  const at = (k, r) => [40 + r * Math.sin(k), -75 + r * Math.cos(k)], outline = Array.from({ length: 200 }, (_, k) => at((k / 200) * 2 * Math.PI, 0.0002)), scene = { center: [40, -75], outlines: new Map([["w1", [outline.map(([a, b]) => [(b + 75) * 111320 * Math.cos((40 * Math.PI) / 180) * 2, (a - 40) * 222640])]]]) };
  const b = { id: "w1", name: "A", by: "someone", shapeSources: ["https://example.com/a"], sections: Array.from({ length: 20 }, () => ({ outline, top: 20, roof: "dome", roofHeight: 5 })) };
  assert.match(checkBuilding(b, "w1.json", scene).join("\n"), /over the limit of 45,000/);
});
