import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { railFurniture } from "../src/engine/rail-furniture.ts";

const east = { line: [-1500, 0, 70, 1500, 0, 0, 2500, 0, 0], long: 400, hidden: [] };
const west = { line: [2500, 0, 70, -4000, 0, 0], long: 400, hidden: [] };
const signal = ["n1", 0, 0, 70, 90, -1];
const meshes = ({ group }) => {
  const all = [];
  group.traverse((m) => { if (m.isInstancedMesh) all.push(m); });
  return all;
};
const lamps = (furniture) => meshes(furniture).find((m) => m.geometry.type === "CircleGeometry");
const aspects = (lights) => Array.from({ length: lights.count }, (_, i) => {
  const color = new THREE.Color();
  lights.getColorAt(i, color);
  return color.g > color.r ? "G" : "R";
}).join("");
const matrixAt = (mesh, i) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return matrix;
};
const near = (matrix, x, y, z) => assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(new THREE.Vector3(x, y, z)) < 0.01);

test("a route end or mapped crossing alone never creates a buffer or signal", () => {
  for (const equipment of [undefined, { crossings: [["n1", 0, 0, 70, 6, 3]] }]) {
    const furniture = railFurniture({ equipment, routes: [{ ...east, ends: true }], tracks: [[1, ...east.line]] });
    furniture.update([[[0, 200]]]);
    assert.equal(furniture.group.children.length, 0);
    furniture.dispose();
  }
});

test("mapped equipment uses absolute decimeters, outward beams and a single lamp facing the driver on the specified side", () => {
  const data = { routes: [], equipment: {
    buffers: [["n2", -120, 300, 50, 0], ["n3", 580, -80, 10, 90]],
    signals: [signal, ["n4", 210, 320, 120, 180, 1]],
  } };
  const before = structuredClone(data), furniture = railFurniture(data), lights = lamps(furniture);
  assert.equal(lights.count, 2);
  const first = matrixAt(lights, 0), second = matrixAt(lights, 1);
  near(first, -0.27, 9.53, -2.08);
  near(second, 21 - 2.08, 14.53, -32.27);
  assert.ok(first.elements[8] < -0.99 && second.elements[10] < -0.99);
  const steel = meshes(furniture).find((m) => m.count === 10);
  near(matrixAt(steel, 0), -12, 6.06, -30.91);
  near(matrixAt(steel, 5), 58.91, 2.06, 8);
  assert.equal(aspects(lights), "RR");
  const parts = new Set(meshes(furniture).flatMap((m) => [m, m.geometry, m.material]));
  let disposed = 0;
  for (const part of parts) part.addEventListener("dispose", () => disposed++);
  new THREE.Group().add(furniture.group);
  furniture.dispose();
  assert.equal(furniture.group.parent, null);
  assert.equal(disposed, parts.size);
  assert.deepEqual(data, before);
});

test("only an unoccupied approach clears, including at a packed vertex, after a seek, or with a scaled route", () => {
  const equipment = { signals: [["n2", 1500, 0, 70, 90, 1], signal, ["n3", -1200, 0, 70, 90, 1]] };
  const furniture = railFurniture({ equipment, routes: [{ ...east, long: 200 }, west] }), lights = lamps(furniture);
  const coming = [-50, 230]; // On the drawn line the front is at 50 m; the 90 m lead spans 180 m.
  furniture.update([[coming], []]);
  assert.equal(aspects(lights), "RGR");
  const version = lights.instanceColor.version;
  furniture.update([[coming], []]);
  assert.equal(lights.instanceColor.version, version);
  furniture.update([[coming, [170, 500]], []]);
  assert.equal(aspects(lights), "RRR", "the previous train has not cleared the stretch ahead");
  furniture.update([[coming], [[150, 270]]]);
  assert.equal(aspects(lights), "RRR", "a train coming the other way occupies that stretch");
  furniture.update([[[100, 400]], []]);
  assert.equal(aspects(lights), "GRR");
  furniture.update([[coming], []]);
  assert.equal(aspects(lights), "RGR");
  furniture.update([[], []]);
  assert.equal(aspects(lights), "RRR");
  furniture.dispose();
});

test("unmatched, hidden, opposite, different-level and ambiguous paths never clear a light", () => {
  const loop = { ...east, long: 1200, line: [...east.line, -4000, 0, 0, 4000, 0, 0] };
  for (const routes of [
    [west], [east, east], [loop], [{ ...east, hidden: [[145, 155]] }],
    [{ ...east, line: [-1500, 30, 70, 4000, 0, 0] }], [{ ...east, line: [-1500, 0, 0, 4000, 0, 0] }],
  ]) {
    const furniture = railFurniture({ equipment: { signals: [signal] }, routes });
    furniture.update(routes.map((route) => [[0, route === west ? 290 : 200]]));
    assert.equal(aspects(lamps(furniture)), "R");
    furniture.dispose();
  }
});
