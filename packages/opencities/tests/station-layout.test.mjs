import assert from "node:assert/strict";
import test from "node:test";
import { elevatedLayout } from "../src/engine/station-layout.ts";
import { footingOf } from "../src/engine/footing.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { stationStairs } from "../src/engine/station-stairs.ts";
import { deltas } from "../src/engine/rails.ts";

const point = (x, y, z) => ({ x, y, z });
const ring = (y = 6.8, width = 5) => [
  point(-20, y, -width / 2), point(20, y, -width / 2),
  point(20, y, width / 2), point(-20, y, width / 2),
];
const line = (z, y = 6.04) => [point(-20, y, z), point(20, y, z)];
const side = { ring: ring(), street: point(-35, 0, 0), dx: 1, dz: 0, tracks: [line(4)] };
const island = { ring: ring(18.8).reverse(), street: point(35, 12, 0), dx: -1, dz: 0, tracks: [line(-4, 18.04), line(4, 18.04)] };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

for (const [name, approach] of Object.entries({ side, island })) {
  test(`walk from street onto the ${name} deck and back without changing levels below it`, () => {
    const layout = elevatedLayout(approach);
    assert.ok(layout);
    const { street, dx, tracks, ring } = approach, land = () => street.y;
    const data = { tracks: tracks.map((t) => [2, ...deltas(t)]), platforms: [deltas(ring)] };
    const footing = footingOf(data, land, stationStairs([layout]));
    const world = worldOf([], land, [], undefined, [], [], undefined, () => footing);
    const p = { ...street, x: street.x - dx };
    for (const direction of [dx, -dx]) {
      for (let i = 0; i < 88; i++) {
        p.x += direction / 4;
        world.push(p, 0.35, 1.8);
        const y = world.floor(p.x, p.y, p.z);
        assert.ok(Math.abs(y - p.y) < 0.18);
        p.y = y;
      }
      close(p.y, direction === dx ? ring[0].y : street.y);
    }
    for (const d of [8, 14, 18]) close(world.floor(street.x + dx * d, street.y, 0), street.y);
    assert.equal(footing.stairs.floor(street.x + dx * 8, ring[0].y, 0), undefined);
    assert.equal(footing.stairs.floor(street.x + dx * 8, street.y + 4.6, 1), undefined);
  });
}

test("a rotated approach uses the local street datum without opening a tunnel", () => {
  const rotate = ({ x, y, z }) => point(100 + 0.6 * x - 0.8 * z, y - 12, 80 + 0.8 * x + 0.6 * z);
  const layout = elevatedLayout({
    street: rotate(side.street), dx: 3, dz: 4, ring: side.ring.map(rotate), tracks: side.tracks.map((line) => line.map(rotate)),
  });
  assert.ok(layout);
  const access = stationStairs([layout]), walking = access.walking();
  assert.deepEqual(access.openings, []);
  assert.deepEqual(access.wells, []);
  const { x, y, z } = rotate(point(-20, 6.8, 0));
  close(walking.floor(x, y, z), y);
  assert.equal(walking.ceiling(x, y, z), undefined);
});

test("drawn treads and apron are walkable at their own heights and signs clear the exit", () => {
  const layout = elevatedLayout(side);
  assert.ok(layout);
  const access = stationStairs([layout]);
  const walking = access.walking();
  let slabs = 0, risers = 0;
  access.draw(() => ({
    quad(a, b, c, d, normal, u, v, kind) {
      if (kind === 3) { risers++; return; }
      assert.equal(kind, 4);
      slabs++;
      close(walking.floor((a.x + c.x) / 2, a.y, (a.z + c.z) / 2), a.y);
    },
  }));
  assert.equal(slabs, 41);
  assert.equal(risers, 40);
  assert.deepEqual(layout.exclusions[1], [point(-23, 6.8, -1), point(-23, 6.8, 1), point(-14, 6.8, 1), point(-14, 6.8, -1)]);
});

test("the stairs reject the wrong level, a track across the approach, and bad geometry", () => {
  const notch = ring();
  notch.splice(1, 0, point(-18, 6.8, -2.5), point(-17, 6.8, -0.8), point(-16, 6.8, -2.5));
  for (const change of [
    { tracks: [] }, { tracks: [line(4, 5.2)] }, { tracks: [line(2.8)] },
    { tracks: [line(4), [point(-28, 6, -20), point(-28, 6, 20)]] },
    { ring: [] }, { ring: ring(6.8, 1.4) }, { ring: notch }, { ring: ring(-6) },
    { dx: -1 }, { dx: 0 }, { dz: NaN }, { street: point(-30, 0, 0) }, { street: point(-60, 0, 0) },
  ]) assert.equal(elevatedLayout({ ...side, ...change }), undefined);
});
