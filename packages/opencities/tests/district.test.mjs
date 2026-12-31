import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, PlaneGeometry, Scene } from "three";
import { addTraveler, isTraveler } from "../src/engine/beside.ts";
import { districtVisibility } from "../src/engine/district.ts";
import { districtWalk } from "../src/engine/district-walk.ts";

test("the complete district owns the transformed surface only within its cut", () => {
  const mask = districtVisibility();
  const frame = { elevated: ["bridge"], floors: { bridge: { deck: {} } }, origin: [100,8,90], linear: [0,-1,1,0], rings: [[[96,85],[104,85],[104,95],[96,95]]] };
  const walk = districtWalk(frame, mask.visible);
  const scene = new Group();
  const mesh = new Mesh(new PlaneGeometry(30,30).rotateX(-Math.PI/2));
  mesh.name = "deck";
  mesh.position.y = 3;
  scene.name = "bridge";
  scene.add(mesh);
  walk.add("bridge", scene);
  assert.equal(walk.floor(101, Infinity, 93), undefined);
  mask.uniform.value = 1;
  assert.equal(walk.floor(101, Infinity, 93), 11);
  assert.equal(walk.floor(108, Infinity, 93), undefined);
  mask.suspend();
  assert.equal(mask.uniform.value, 0);
  assert.equal(walk.floor(101, Infinity, 93), undefined);
  mask.uniform.value = 1;
  assert.equal(walk.floor(101, Infinity, 93), 11);
  walk.clear();
  assert.equal(walk.floor(101, Infinity, 93), undefined);
});

test("exclude the whole traveler from geographic masks", () => {
  const scene = new Scene(), car = new Group(), wheel = new Mesh();
  car.add(wheel);
  addTraveler(scene, car);
  assert.equal(isTraveler(wheel), true);
  assert.equal(isTraveler(scene), false);
});
