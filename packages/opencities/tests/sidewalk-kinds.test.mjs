import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { checkSidewalks } from "../src/check.mjs";
import { streetsOf } from "../src/engine/explore/streets.ts";
import { streetFragment, streetFragmentOf } from "../src/engine/shaders.ts";
import { KINDS, sidewalksOf, USUAL } from "../src/engine/sidewalk-kinds.mjs";
import { sidewalkGlsl } from "../src/engine/sidewalk-shaders.ts";

test("a place's own paving comes first, then its city's, then its country's", () => {
  assert.deepEqual(sidewalksOf({ id: "kr/seoul" }), ["granite", "blocks"]);
  assert.deepEqual(sidewalksOf({ id: "kr/songpa" }), ["blocks", "blocks"]);
  assert.deepEqual(sidewalksOf({ id: "us/boston", sidewalks: "bricks" }), ["bricks", "bricks"]);
  assert.deepEqual(sidewalksOf({ id: "us/boston", sidewalks: ["concrete", "bricks"] }), ["concrete", "bricks"]);
  assert.deepEqual(sidewalksOf({ id: "xx/nowhere" }), ["slabs", "slabs"]);
});

test("every usual paving is a kind we can draw, for a place we have", () => {
  for (const [id, kinds] of Object.entries(USUAL)) {
    assert.deepEqual(checkSidewalks(kinds), [], id);
    assert.ok(existsSync(new URL(`../../../places/${id}`, import.meta.url)) && readdirSync(new URL(`../../../places/${id}`, import.meta.url)).length, id);
  }
  for (const wrong of ["marble", "toString", ["bricks"], ["bricks", 3], {}, null]) assert.equal(checkSidewalks(wrong).length, 1);
});

test("only the kinds that a place needs are compiled, and plain slabs add nothing", () => {
  assert.equal(sidewalkGlsl(["slabs", "slabs"]), "");
  assert.equal(streetFragmentOf(""), streetFragment);
  for (const id of Object.keys(KINDS).filter((k) => KINDS[k])) {
    const one = sidewalkGlsl([id, id]), two = sidewalkGlsl([id, "slabs"]);
    assert.ok(one.includes("vec3 mainWalk(") && !one.includes("vec3 sideWalk("), id);
    assert.ok(two.includes("laid = false"), id);
    assert.doesNotMatch(one, /undefined|NaN/, id);
  }
});

test("paving follows the through street around a corner and leaves the median and asphalt alone", () => {
  const scene = new THREE.Scene(), roads = [[9, -400, 0, 400, 0], [9, -400, 40, 400, 40], [6, 0, 0, 0, -160]];
  const streets = streetsOf(scene, roads, [], () => 0, { defines: {}, uniforms: {}, localPaving: true }, false, [], undefined, false, undefined, undefined, undefined, undefined, false, { median: "#64834a" }, ["granite", "blocks"]);
  try {
    streets.follow(0, 0, []);
    const [sides, asphalt] = scene.children, { aRoad, aWay } = sides.geometry.attributes;
    const widths = new Set(), corners = new Set();
    let median = false;
    for (let i = 0; i < aRoad.count; i++) {
      const width = 2 * aRoad.getY(i) / 512;
      widths.add(width);
      if (aWay.getZ(i) === 0) corners.add(width);
      if (aRoad.getZ(i) / 128 < -1.5) median = true;
    }
    assert.deepEqual(widths, new Set([9, 6]));
    assert.deepEqual(corners, new Set([9]));
    assert.ok(median);
    assert.equal(sides.material.defines.LOCAL_STREET, 1);
    assert.ok(asphalt.material.uniforms.uAggregate.value.isDataTexture);
    assert.ok(sides.material.fragmentShader.includes("mainWalk") && !asphalt.material.fragmentShader.includes("mainWalk"));
  } finally { streets.dispose(); }
});
