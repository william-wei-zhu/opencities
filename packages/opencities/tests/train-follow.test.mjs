import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { masked } from "../src/engine/beside.ts";
import { letGo } from "../src/engine/corners.ts";
import { blocksOf } from "../src/engine/pick.ts";
import { buildRails, carShape, carTop, withLifts } from "../src/engine/rails.ts";
import { followTrain, pickTrain, railOccluder, trainInView } from "../src/engine/train-follow.ts";
import { wallCache } from "../src/engine/view.ts";

const coach = { long: 18, nose: 0.9 }, shape = carShape(coach).attributes.position;
const car = (at = {}) => ({
  name: "Green", shape,
  mover: { x: 0, y: 0, z: 0, sin: 0, cos: 1, pitch: 0, long: 9, wide: 1.43, top: (ahead, side) => carTop(coach, ahead, side), ...at },
});
const ray = (from, direction) => new THREE.Ray(new THREE.Vector3(...from), new THREE.Vector3(...direction).normalize());

test("a tap hits the nearest visible coach, not a train with the same name or the gap between cars", () => {
  const near = car({ y: 8 }), away = car({ y: -1e4 }), cars = [car(), away, near];
  const hit = pickTrain(ray([0, 30, 0], [0, -1, 0]), cars);
  assert.equal(hit.mover, near.mover);
  assert.ok(Math.abs(hit.distance - 18.1) < 0.01);
  assert.equal(pickTrain(ray([0, 30, 0], [0, -1, 0]), [away]), null);
  assert.equal(pickTrain(ray([0, 30, 9.25], [0, -1, 0]), cars), null);
  assert.equal(pickTrain(ray([1.42, 30, 8.98], [0, -1, 0]), cars), null, "beside the narrowing nose");
});

test("the ends and sides follow the drawn coach up a slope and around a turn", () => {
  const pitch = 0.14, train = car({ sin: 1, cos: 0, pitch });
  const side = ray([7, 3, -8], [0, 0, 1]);
  assert.ok(Math.abs(pickTrain(side, [train]).distance - 6.57) < 0.01);
  assert.equal(pickTrain(ray([7, 0.8, -8], [0, 0, 1]), [train]), null, "below the high end");
  assert.equal(pickTrain(ray([-15, 0.8, 0], [1, 0, 0]), [train]).mover, train.mover);
});

test("a coach is clipped only where one loaded neighbor covers the map, not in the shared seam", () => {
  const data = new Uint8Array([0, 0, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 128, 0, 0, 0, 128, 0, 0, 0, 128]);
  const mask = new THREE.DataTexture(data, 3, 2), grid = { x0: 0, z0: 0, dx: 1, dz: 1, cols: 3, rows: 1 };
  const hidden = (u) => masked(mask, grid, 0, u, 0.5);
  assert.equal(hidden(0.5), false);
  assert.equal(hidden(1.02), false);
  assert.equal(hidden(1.04), true);
  assert.equal(hidden(1.4), true);
  assert.equal(hidden(2), false);
  assert.equal(hidden(3), true);
  assert.equal(hidden(3.1), false);
  // The lower map draws a wider strip where the two grounds do not meet.
  data[15] = data[19] = 255;
  assert.equal(hidden(1.1), false);
  assert.equal(hidden(1.2), true);
});

test("train picking follows whole houses on either side of a padded border mask", () => {
  const grid = { x0: 10, z0: -4, dx: 2, dz: 4, cols: 2, rows: 2 };
  const data = new Uint8Array(4 * 8 * 4), mask = new THREE.DataTexture(data, 4, 8);
  const hidden = (u, v) => masked(mask, grid, 1, 10 + 2 * u, -4 + 4 * v);
  const pixel = (x, y) => 4 * (y * 4 + x);
  data.set([255, 0, 0, 255], pixel(1, 1));
  data.set([1, 1, 1, 128], pixel(1, 3));
  assert.equal(hidden(1.5, 1.5), true, "the neighbor covers the square");
  for (const y of [6, 7]) data[pixel(3, y) + 3] = 255;
  assert.equal(hidden(1.45, 1.5), true);
  assert.equal(hidden(1.5, 1.5), false, "the open map draws the wall whole");
  assert.equal(hidden(2, 2), false, "the last dot belongs to this tile");
  data[pixel(1, 1)] = 0;
  for (const y of [6, 7]) data[pixel(2, y) + 2] = 255;
  assert.equal(hidden(1.25, 1.5), true, "the neighbor draws its wall over the open map");
  assert.equal(hidden(1.5, 1.5), false, "the open map keeps a tie");
});

test("a neighboring map can hide the tapped part of a coach and end a follow", async (t) => {
  const rails = await railway(timetable);
  t.after(() => rails.dispose());
  rails.clock(10);
  const [{ x, z }] = rails.trains, hidden = (east, south) => east > x + 3 && Math.abs(south - z) < 2;
  assert.equal(rails.pickTrain(ray([x + 5, 30, z], [0, -1, 0]), hidden), null);
  const hit = rails.pickTrain(ray([x, 30, z], [0, -1, 0]), hidden);
  const step = followTrain(hit.mover, 0, rails.footing, hidden);
  assert.equal(step().x, x);
  rails.update(1, 1);
  assert.equal(step(), null);
  assert.equal(rails.pickTrain(ray([hit.mover.x, 30, z], [0, -1, 0]), hidden), null);
});

test("a coach still drawn at a tunnel mouth can only be tapped above the ground", () => {
  const down = ray([0, 30, 0], [0, -1, 0]);
  const visible = (y) => trainInView(down, pickTrain(down, [car({ y })]).distance, [], () => 0, []);
  assert.equal(visible(-5), false);
  assert.equal(visible(-3), true);
});

test("a tap reaches a coach below street level only in an open cutting", async (t) => {
  const ground = () => 0;
  const data = { tracks: [[1, -400, 0, -60, 400, 0, 0], [9, 0, 0, -60, 400, 0, 0]], platforms: [], cars: {}, trains: {}, trips: [], routes: [], period: 120 };
  const rails = await buildRails(data, ground, { defines: {}, uniforms: {} }, async () => {}, "", { flat: true, color: "#aaaaaa" });
  t.after(() => rails.dispose());
  const visible = (x, y) => trainInView(ray([x, 30, 0], [0, -1, 0]), 30 - y, [], ground, rails.occluders, rails.footing.cut);
  assert.equal(visible(-20, -2), true);
  assert.equal(visible(-20, -7), false);
  assert.equal(visible(20, -2), false);
});

test("taps don't pass through buildings or platform roofs, even after the rendering buffers are released", () => {
  const down = ray([0, 50, 0], [0, -1, 0]), covers = [];
  const inView = (distance, walls) => trainInView(down, distance, walls, () => 0, covers);
  const walls = blocksOf([{ id: "tower", shape: [{ ends: [[-10, 0], [10, 0]], width: 12, low: 0, high: 20 }] }], (p) => p);
  assert.equal(inView(40, walls), false);
  assert.equal(inView(25, walls), true);
  const roof = letGo(new THREE.BoxGeometry(10, 1, 20).translate(0, 20, 0)), paint = new THREE.MeshBasicMaterial();
  const cover = railOccluder(roof, paint);
  covers.push(cover);
  assert.equal(cover.geometry.attributes.position.array, roof.attributes.position.array, "there is no second copy of the vertices");
  for (const attr of [...Object.values(roof.attributes), roof.index]) attr.onUploadCallback();
  assert.deepEqual(Object.keys(cover.geometry.attributes), ["position"]);
  assert.equal(inView(40, []), false);
  assert.equal(inView(25, []), true);
  roof.dispose(); paint.dispose();
});

const line = [0, 0, 0, 1000, 0, 0], track = [1, ...line];
const timetable = {
  tracks: [track], period: 60,
  cars: { coach: { ...coach, paint: ["#637481", "#9a4444", "#303030", "#909090"] } },
  trains: { express: { cars: ["coach"], speed: 10 } },
  routes: [{ line, long: 100, stops: [] }],
  trips: [[0, "express", 5]],
};
const railway = (data) => buildRails(data, () => 0, { defines: {}, uniforms: {} }, async () => {});

test("a custom map with an older timetable has train controls even between trips", async (t) => {
  const rails = await railway(timetable);
  t.after(() => rails.dispose());
  assert.equal(rails.hasTrainService, true);
  assert.equal(rails.trains.length, 0);
  assert.equal(rails.pickTrain(ray([40, 30, 0], [0, -1, 0])), null);
  rails.clock(10);
  const [at] = rails.trains, down = ray([at.x, 30, at.z], [0, -1, 0]);
  const hit = rails.pickTrain(down);
  assert.equal(hit.mover, rails.movers[0]);
  assert.equal(hit.name, "", "route labels are optional");
  assert.equal(trainInView(down, hit.distance, [], () => 0, rails.occluders), true);
  rails.update(1, 0);
  assert.equal(rails.clock(), 10);
  assert.equal(rails.pickTrain(down).mover, hit.mover);
  rails.update(1, 2);
  assert.equal(rails.clock(), 12);
  assert.ok(hit.mover.x > at.x);
});

test("a railway keeps its opaque roof available for taps but releases the ordinary track bank", async (t) => {
  const roof = [200, -40, 100, 400, 0, 0, 0, 80, 0, -400, 0, 0];
  const rails = await railway({ ...timetable, roofs: [roof] });
  t.after(() => rails.dispose());
  rails.clock(10);
  const [{ x, z }] = rails.trains, down = ray([x, 30, z], [0, -1, 0]), hit = rails.pickTrain(down);
  const beds = rails.group.children.filter((o) => o.geometry?.attributes.aAbout && o.material.depthWrite);
  assert.ok(beds.some((o) => !rails.occluders.some((cover) => cover.geometry.attributes.position.array === o.geometry.attributes.position.array)));
  for (const { geometry } of beds) for (const attr of [...Object.values(geometry.attributes), geometry.index]) attr.onUploadCallback();
  assert.equal(trainInView(down, hit.distance, [], () => 0, rails.occluders), false);
  const below = ray([x, 6, z], [0, -1, 0]);
  assert.equal(trainInView(below, rails.pickTrain(below).distance, [], () => 0, rails.occluders), true);
});

test("tracks, lifts and trips without runnable coaches don't advertise train controls", async () => {
  const lifts = withLifts(null, { lifts: [{ id: 1, points: [[0, 0, 1], [0, 0.003, 1]] }] }, [0, 0]);
  for (const file of [{ tracks: [track] }, lifts, { ...timetable, trips: [] }, { ...timetable, cars: {} }, { ...timetable, period: 0 }]) {
    const rails = await railway(file);
    assert.equal(rails.hasTrainService, false);
    assert.equal(rails.pickTrain(ray([40, 30, 0], [0, -1, 0])), null);
    rails.dispose();
  }
});

test("a train tap before the next square arrives does not leave walking with missing walls", () => {
  const block = (id) => blocksOf([{ id, shape: [{ ends: [[-10, 0], [10, 0]], width: 12, low: 0, high: 20 }] }], (p) => p);
  const squares = [block("opening")], walls = wallCache(squares, (square) => square);
  assert.deepEqual(walls.read().map((wall) => wall.id), ["opening"]);
  squares.push(block("late"));
  assert.equal(walls.ready(), false, "walking must still prepare its walls");
  assert.deepEqual(walls.read().map((wall) => wall.id), ["opening", "late"]);
});

test("following takes the short turn across north and ends when the selected coach vanishes or restarts", () => {
  const { mover } = car({ sin: 0.01, cos: -1 }), step = followTrain(mover, Math.PI);
  const start = step();
  Object.assign(mover, { x: 1, z: -3, sin: -0.01 });
  const next = step();
  assert.deepEqual([next.x, next.z, next.dx, next.dz], [1, -3, 1, -3]);
  assert.ok(Math.abs(next.angle - start.angle) < 0.03);
  assert.equal(step().dz, 0, "waits at the station");
  const other = followTrain(mover, next.angle);
  mover.y = -1e4;
  assert.equal(step(), null);
  mover.y = 0; mover.x = 1000;
  assert.equal(other(), null);
});
