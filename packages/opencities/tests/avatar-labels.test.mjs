import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";

globalThis.matchMedia = () => ({ matches: true });
globalThis.document = {
  fonts: { load: async () => [], ready: Promise.resolve() },
  createElement() {
    const canvas = { style: {} };
    const pen = new Proxy({
      measureText: (text) => ({ width: text.length * 24 }),
      fillText(text) { canvas.text = text; canvas.direction = this.direction; },
    }, { get: (o, key) => o[key] ?? (() => {}) });
    canvas.getContext = () => pen;
    return canvas;
  },
};
const { othersOf, tagOf } = await import("../src/engine/explore/others.ts");
const { bubbleOf, fits, labelOf } = await import("../src/engine/explore/bubble.ts");

function view(aspect = 1.6) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(aspect < 0.8 ? 68 : 55, aspect, 0.1, 1000);
  let names = true;
  const others = othersOf({ scene, light: {}, renderer: {}, ground: () => 0, folder: "", car: "", named: () => names });
  const add = (text, x, z = 0) => {
    others.set(text, "a", { x, y: 0, z, turn: 0, air: false, hover: false, way: "coupe", coat: "red" }, text, 0);
    return scene.children.find((s) => s.material.map?.image.text === text);
  };
  const look = (height, back) => {
    camera.position.set(0, 1.9 + height, back);
    camera.up.set(0, back ? 1 : 0, back ? 0 : -1);
    camera.lookAt(0, 1.9, 0);
    camera.updateMatrixWorld();
  };
  const bounds = (s) => {
    assert.ok(s.visible);
    const p = s.position.clone().applyMatrix4(camera.matrixWorldInverse), unit = -p.z / camera.projectionMatrix.elements[5];
    const bottom = (p.y - s.center.y * s.scale.y) / unit;
    return { left: (p.x - s.scale.x / 2) / unit, right: (p.x + s.scale.x / 2) / unit, bottom, top: bottom + s.scale.y / unit };
  };
  return { scene, camera, others, add, look, bounds, hide() { names = false; } };
}

test("Telescope drives and the local Falcon rides along: above, behind and beyond the pull distance", () => {
  for (const aspect of [1.6, 0.45]) {
    const { camera, others, add, look, bounds } = view(aspect);
    const driver = add("Telescope", 0.36), label = labelOf(), bubble = bubbleOf(), self = tagOf(label, bubble);
    label.name("Falcon");
    for (const [height, back] of [[8, 0], [1, 7], [50, 500]]) {
      look(height, back);
      label.step(new THREE.Vector3(-0.36, 1.9, 0), camera.position, true, fits(camera));
      others.point(1 / 60, camera, self, { id: "Telescope", seat: 1 });
      const a = bounds(driver), b = bounds(label.sprite);
      assert.ok(a.right > b.left && b.right > a.left, "their horizontal spans overlap");
      assert.ok(a.top < b.bottom && b.top <= 1, "driver stays below passenger");
    }
    others.dispose(); label.dispose(); bubble.dispose();
  }
});

test("the painted width of a long RTL name counts, even beside a short one", () => {
  const { camera, others, add, look, bounds } = view();
  look(0, 10);
  const long = add("التلسكوب الكبير", 0), short = add("Ox", 2.5);
  others.point(1 / 60, camera);
  assert.equal(long.material.map.image.direction, "rtl");
  const a = bounds(long), b = bounds(short);
  assert.ok(a.right > b.left && a.top < b.bottom);
  others.dispose();
});

test("emoji stay over the correct name from above, and stay apart with names off", () => {
  const { scene, camera, others, add, look, bounds, hide } = view();
  look(12, 0);
  const first = add("A", 0), second = add("B", 0.1);
  others.ride("B", "A", 1);
  others.say("A", "😀");
  others.point(0.5, camera);
  const emoji = scene.children.find((s) => s.material.map?.image.text === "😀");
  assert.ok(bounds(first).top < bounds(emoji).bottom && bounds(emoji).top < bounds(second).bottom);
  hide();
  others.say("B", "👍");
  others.point(0.5, camera);
  assert.ok(!first.visible && !second.visible);
  assert.ok(bounds(emoji).top < bounds(scene.children.find((s) => s.material.map?.image.text === "👍")).bottom);
  others.dispose();
});

test("edge arrows and their names move together out of the way of a person in view", () => {
  const { scene, camera, others, add, look, bounds } = view();
  look(0, 10);
  const near = add("Near", 7), a = add("Outside", 15), b = add("Farther", 25);
  others.point(1 / 60, camera);
  const arrows = scene.children.filter((s) => s.visible && !s.material.map.image.text);
  assert.equal(arrows.length, 2);
  for (const [i, label] of [a, b].entries()) {
    assert.equal(label.position.y, arrows[i].position.y);
    assert.ok(bounds(label).right < bounds(arrows[i]).left);
    assert.ok(bounds(label).bottom > bounds(near).top || bounds(label).top < bounds(near).bottom);
  }
  assert.ok(bounds(a).top < bounds(b).bottom || bounds(b).top < bounds(a).bottom);
  others.dispose();
});
