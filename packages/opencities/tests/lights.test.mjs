import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { solidsOf } from "../src/engine/pick.ts";
import { checkLights, checkShow } from "../src/check.mjs";
import { FACES } from "../src/engine/faces.ts";
import { neon } from "../src/engine/neon.ts";
import { SHOWS } from "../src/engine/shows.ts";

const about = { center: [36.13, -115.163], reach: 5000 };
const lights = {
  by: "someone", sources: ["https://example.org/photo"], notes: "Typical.",
  washes: [{ outline: [[36.13, -115.163], [36.13, -115.1625], [36.1304, -115.1625], [36.1304, -115.163]], top: 60, color: "#ffa52a", crown: "#fff0cf" }],
  screens: [{ from: [36.1299, -115.163], to: [36.1299, -115.1628], low: 4, high: 14, colors: ["#ff2f9e", "#5a2bff"] }],
  streets: [{ line: [[36.129, -115.163], [36.132, -115.162]], wide: 60, colors: ["#6a4634"] }],
  beams: [{ at: [36.13, -115.163], base: 100, high: 2000, wide: 9, color: "#8fb2ff" }],
  balls: [{ at: [36.131, -115.163], middle: 33, radius: 79, colors: ["#1f3bff"] }],
  bulbs: [{ at: [[36.13, -115.163, 10]], colors: ["#ffffff"], size: 2 }], jets: [{ at: [36.1295, -115.163], high: 30 }],
};

test("lights are checked for their place, size and source", () => {
  assert.deepEqual(checkLights(lights, about), []);
  const says = (change, what) => assert.match(checkLights({ ...lights, ...change }, about).join(" "), what);
  says({ sources: [] }, /sources/);
  says({ notes: "" }, /notes/);
  says({ screens: [{ ...lights.screens[0], high: 2 }] }, /screens 1/);
  says({ jets: [{ at: [40, -100], high: 30 }] }, /jets 1/);
  says({ washes: [{ ...lights.washes[0], color: "gold" }] }, /washes 1/);
});

test("walls light up just outside themselves, whichever way their outline runs", () => {
  const value = (v) => ({ value: v }), shared = { uNight: value(1), uFar: value(6000), uTime: value(0), uScale: value(1) };
  for (const outline of [lights.washes[0].outline, [...lights.washes[0].outline].reverse()]) {
    const made = neon({ washes: [{ ...lights.washes[0], outline }] }, about.center, () => 0, shared, false), at = made.group.children[0].geometry;
    at.computeBoundingBox();
    const size = at.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.x > 45.2 && size.x < 46.2 && size.y === 60, `${size.x} by ${size.y}`);
    made.dispose();
  }
  const all = neon(lights, about.center, () => 0, shared, false), traffic = all.group.children.find((o) => o.name === "traffic");
  assert.ok(traffic.visible);
  all.close(true);
  assert.ok(!traffic.visible);
  all.dispose();
});

test("the Strip's lights are all on its map", () => {
  const strip = JSON.parse(readFileSync(new URL("../../../places/us/las-vegas/lights.json", import.meta.url), "utf8"));
  assert.deepEqual(checkLights(strip, about), []);
});

test("names and pictures in lights come from the place's own files", () => {
  const sign = { from: [36.13, -115.163], to: [36.13, -115.1625], low: 40, high: 48, cell: [0, 0, 0.5, 0.1] };
  assert.deepEqual(checkLights({ ...lights, board: "lights-signs.webp", signs: [sign], balls: [{ ...lights.balls[0], faces: ["smile", "jackpot"] }] }, about), []);
  assert.match(checkLights({ ...lights, board: "https://example.org/logo.png", signs: [sign] }, about).join(" "), /signs 1/);
  assert.match(checkLights({ ...lights, balls: [{ ...lights.balls[0], faces: ["frown"] }] }, about).join(" "), /balls 1/);
});

test("the check knows every face that the engine draws", () => {
  assert.deepEqual(checkLights({ ...lights, balls: [{ ...lights.balls[0], faces: [...FACES] }] }, about), []);
});

test("marquees, balloons, water and glitter are checked, and stay up by day", () => {
  const more = { pylons: [{ at: [36.13, -115.163], turn: 10, boxes: [{ w: 10, d: 4, low: 0, high: 40, color: "#101014", glow: 0.3 }] }], balloons: [{ at: [36.13, -115.162], middle: 42, radius: 11, skin: "#1c3fb8", seams: "#ffd65a" }], lakes: [{ outline: lights.washes[0].outline, colors: ["#ffb347"] }], glitter: { colors: ["#ffb866"], most: 500 } };
  assert.deepEqual(checkLights({ ...lights, ...more }, about), []);
  assert.match(checkLights({ ...lights, ...more, pylons: [{ ...more.pylons[0], boxes: [] }] }, about).join(" "), /pylons 1/);
  assert.match(checkLights({ ...lights, glitter: { colors: ["#ffb866"], most: 1e6 } }, about).join(" "), /glitter/);
  const value = (v) => ({ value: v }), shown = (o) => o.group.children.filter((c) => c.visible).length;
  const made = neon({ ...lights, ...more }, about.center, () => 0, { uNight: value(1), uFar: value(6000), uTime: value(0), uScale: value(1) }, false, "", { roads: [[0, -2000, 0, 2000, 0]] });
  made.night(false);
  assert.equal(shown(made), 3, "the marquee, the balloon and the round screen");
  made.night(true);
  assert.ok(shown(made) > 10);
  made.dispose();
});

test("a covered street has its screen, floor and people, and the check knows every show", () => {
  const at = (x, y, up) => [36.13 + y / 111320, -115.163 + x / 89914, up], screen = { points: [...[0, 40, 80].map((x) => at(x, 10, 20)), ...[0, 40, 80].map((x) => at(x, -10, 20))], cols: 3, wide: 80, high: 20, shows: [...SHOWS] };
  const mall = { from: at(0, 0).slice(0, 2), to: at(80, 0).slice(0, 2), half: 10, high: 20, panel: 0, left: ["#ff0000"], right: ["#00ff00"], people: 30, riders: 2 }, street = { ...lights, panels: [screen], mall, strings: [{ line: [at(0, 5, 4), at(80, 5, 4)], step: 0.5, size: 0.15, colors: ["#ffd98a"] }] };
  assert.deepEqual(checkLights(street, about), []);
  assert.match(checkLights({ ...street, panels: [{ ...screen, shows: ["a film"] }] }, about).join(" "), /panels 1/);
  assert.match(checkLights({ ...street, mall: { ...mall, panel: 3 } }, about).join(" "), /mall/);
  const value = (v) => ({ value: v }), made = neon(street, about.center, () => 0, { uNight: value(1), uFar: value(6000), uTime: value(0), uScale: value(1) }, false), people = made.group.children.find((o) => o.geometry.isInstancedBufferGeometry);
  assert.equal(people.geometry.instanceCount, 32);
  // From across the city nobody is drawn, and they are back when someone comes near.
  people.onBeforeRender(null, null, { position: new THREE.Vector3(5000, 0, 0) }); assert.equal(people.geometry.instanceCount, 0);
  people.onBeforeRender(null, null, { position: new THREE.Vector3(0, 2, 0) }); assert.equal(people.geometry.instanceCount, 32);
  made.dispose();
});

test("people walk under a model that is open, and not through one that isn't", () => {
  const model = (open) => ({ name: "roof", id: "w1", ...(open && { open: true }), foot: 0, corners: [0, 200, 0, 100, 0, 0, 0, 0, 100], faces: [["#ffffff", "plain", 0, 1, 2]] }), walls = (open) => solidsOf({ buildings: [], models: [model(open)] }, () => 0, true);
  assert.equal(walls(false).length, 1); assert.equal(walls(true).length, 0);
});

test("the band has a place for everyone in each picture", () => {
  const show = JSON.parse(readFileSync(new URL("../../../places/us/henderson/show.json", import.meta.url), "utf8")), henderson = { center: [36.045, -115.047], reach: 5900 };
  assert.deepEqual(checkShow(show, henderson), []);
  assert.deepEqual(show.formations.map((f) => f.name), ["a trumpet", "a film camera", "a tank", "T.B."]);
  assert.match(checkShow({ ...show, formations: [show.formations[0], { ...show.formations[1], at: show.formations[1].at.slice(1) }] }, henderson).join(" "), /239 people/);
  // Nobody stands on anybody else.
  for (const { name, at } of show.formations) for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.9, name);
});
