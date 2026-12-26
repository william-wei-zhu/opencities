import assert from "node:assert/strict";
import test from "node:test";
import { Scene } from "three";
import { levelWater } from "../src/builder/bare.mjs";
import { project } from "../src/builder/geo.mjs";
import { levelCourts, openPaving, surfacesOf } from "../src/builder/surfaces.mjs";
import { COURT, FINISH } from "../src/engine/ground-finish.mjs";
import { byFinish } from "../src/engine/neighborhood.ts";
import { pack, unpack } from "../src/engine/pack.ts";
import { markedCourts } from "../src/engine/explore/courts.ts";

const center = [-23.56, -46.66], p = project(center);
const box = (x, y, w, h) => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]].map(p.from);
const way = (id, tags, ...size) => ({ type: "way", id, tags, geometry: box(...size) });
const pitch = (sport, surface) => ({ leisure: "pitch", sport, surface });

test("parking takes only surface lots and a square needs evidence of paving", () => {
  const lot = { amenity: "parking" };
  assert.equal(openPaving(lot), FINISH.asphalt);
  assert.equal(openPaving({ ...lot, access: "customers", surface: "concrete" }), FINISH.concrete);
  for (const tags of [{ level: "-1" }, { location: "roof" }, { covered: "yes" }, { indoor: "yes" }, { parking: "garage" }, { parking: "underground" }, { parking: "multi-storey" }, { building: "yes" }, { surface: "grass" }]) {
    assert.equal(openPaving({ ...lot, ...tags }), undefined);
  }
  assert.equal(openPaving({ place: "square" }), undefined);
  assert.equal(openPaving({ place: "square", surface: "sett" }), FINISH.stone);
  assert.equal(openPaving({ highway: "pedestrian" }), undefined);
  assert.equal(openPaving({ highway: "pedestrian", area: "yes" }), FINISH.stone);
});

test("only intact pitches get lines, and the site packs each outline once", () => {
  const court = way(1, pitch("tennis", "clay"), 50, 0, 16, 33);
  const off = way(2, pitch("basketball"), 0, 90, 28, 15);
  const hall = way(3, { ...pitch("tennis"), building: "roof" }, -50, -50, 15, 30);
  const many = way(4, pitch("tennis"), -40, -30, 40, 35);
  const path = way(5, { highway: "pedestrian", area: "yes" }, 0, 0, 30, 9);
  path.geometry.pop();
  const { courts, surfaces, pitches } = surfacesOf([court, off, hall, court, many, path], p, 100);
  assert.equal(surfaces.length, 3);
  assert.equal(pitches.length, 3);
  assert.ok(surfaces.flat().every((n) => Math.abs(n) <= 100));
  assert.deepEqual(courts, [[COURT.tennis, 50, 0, 90, 23.77, 10.97, FINISH.clay]]);
  const out = pack({ surfaces, courts });
  assert.deepEqual(out.packed, ["surfaces"]);
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(out))), { surfaces, courts });
  assert.equal(byFinish(surfaces).length, 2);
});

test("the field of play can be smaller than the whole lawn", () => {
  const field = way(207393700, pitch("soccer", "grass"), 20, 0, 111, 72);
  assert.deepEqual(surfacesOf([field], p, 300).courts, [[COURT.grass, 20, 0, 0, 105, 69.3, FINISH.turf]]);
  field.geometry[2].lon += 0.00024;
  assert.equal(surfacesOf([field], p, 300).courts.length, 0);
});

test("neighboring courts share level corners even along a gently sloping shore", () => {
  const across = 41, half = 400, up = Array.from({ length: across ** 2 }, (_, i) => 2 + (i % across) / 3);
  const courts = [[3, 130, 0, 32, 28, 15], [2, 172, 40, 78, 23.77, 10.97]];
  const { up: flat, flat: keys } = levelCourts(up, across, half, courts), pad = [...keys];
  assert.ok(pad.length > 4 && pad.length < 30);
  assert.equal(new Set(pad.map((k) => flat[k])).size, 1);
  const lake = box(-90, 0, 110, 143).map(({ lon, lat }) => [lon, lat]);
  const wet = levelWater(flat, across, half, center, [lake], true, pad);
  assert.equal(wet[across * 20 + 16], wet[across * 20 + 20]);
  assert.notEqual(flat[across * 20 + 16], flat[across * 20 + 20]);
  const slanted = levelWater(flat, across, half, center, [lake], true);
  assert.ok(pad.some((k) => slanted[k] !== flat[k]));
  assert.ok(pad.every((k) => wet[k] === flat[k]));
  assert.equal(wet[0], up[0]);
  assert.deepEqual(levelCourts(up, across, half, courts.toReversed()).up, flat);
});

test("a soccer pitch on a hillside has no sharp step down at the touchline", () => {
  const across = 41, cell = 24, half = (across - 1) * cell / 2;
  const up = Array.from({ length: across ** 2 }, (_, k) => 720 + k % across * cell * 0.075);
  const { up: slope, flat } = levelCourts(up, across, half, [[COURT.grass, 0, 0, 26, 105, 68]]);
  const heights = [...flat].map((k) => slope[k]);
  assert.ok(heights.length > 20);
  assert.equal(new Set(heights).size, 1);
  for (let k = 1; k < slope.length; k++) {
    if (k % across) assert.ok(Math.abs(slope[k] - slope[k - 1]) < cell * 0.125);
    if (k < across * 10) assert.equal(slope[k], up[k]);
  }
});

test("a close view batches courts and frees them when the view moves away", () => {
  const scene = new Scene(), courts = [[1, 0, 0, 0, 105, 68, 2], [2, 3000, 0, 90, 23.77, 8.23, 3]];
  const fields = markedCourts(scene, courts, () => 2, { uniforms: {}, defines: {} }), [mesh] = scene.children;
  fields.follow(0, 0);
  assert.equal(mesh.geometry.index.count, 6);
  assert.equal(mesh.geometry.attributes.aFinish.getW(0), COURT.synthetic);
  const first = mesh.geometry;
  fields.follow(-15, 26);
  assert.equal(mesh.geometry, first);
  fields.follow(1500, 0);
  assert.equal(mesh.geometry.attributes.aFinish.getW(0), COURT.tennis);
  fields.follow(650, 45);
  assert.equal(mesh.visible, false);
  fields.visible(true);
  assert.equal(mesh.visible, false);
  fields.dispose();
  assert.equal(scene.children.length, 0);
});
