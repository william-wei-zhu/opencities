import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { GLINT_BIT, KEEPS_GLINTS, marksGlints } from "../src/engine/glint-shader.ts";
import { UNOPENED } from "../src/engine/paved.ts";

const stencil = (m) => [m.stencilWrite, m.stencilRef, m.stencilWriteMask, m.stencilZPass, m.stencilFunc, m.stencilFuncMask];

test("a surface marks its glints only while the bright layer is up, and keeps its own stencil", () => {
  const plate = { value: 0 }, changes = [];
  const street = new THREE.ShaderMaterial({ ...UNOPENED }), before = stencil(street);
  marksGlints(street, plate, (on) => changes.push(on));
  street.onBeforeRender();
  assert.deepEqual(stencil(street), before);
  plate.value = 1;
  street.onBeforeRender();
  assert.deepEqual(stencil(street), [true, 1 | GLINT_BIT, GLINT_BIT, THREE.ReplaceStencilOp, THREE.NotEqualStencilFunc, 1], "only the glint bit is written, and the test is unchanged");
  plate.value = 0;
  street.onBeforeRender();
  assert.deepEqual(stencil(street), before);
  assert.deepEqual(changes, [false, true, false]);
});

test("a surface without a stencil writes only the glint bit", () => {
  const plate = { value: 1 }, building = new THREE.ShaderMaterial();
  marksGlints(building, plate);
  building.onBeforeRender();
  assert.deepEqual(stencil(building).slice(0, 4), [true, GLINT_BIT, GLINT_BIT, THREE.ReplaceStencilOp]);
  plate.value = 0;
  building.onBeforeRender();
  assert.equal(building.stencilWrite, false);
});

test("a stencil that replaces the whole byte leaves the glint bit", () => {
  assert.equal(KEEPS_GLINTS & GLINT_BIT, 0);
  assert.equal(KEEPS_GLINTS | GLINT_BIT, 255);
});
