import assert from "node:assert/strict";
import test from "node:test";
import { Ray, Scene, Vector3 } from "three";
import { spanChannels } from "../src/builder/bare.mjs";
import { lowBridges } from "../src/builder/low-bridges.mjs";
import { channelsOf, SLAB_DEPTH, trimStreets } from "../src/engine/channels.ts";
import { railings } from "../src/engine/explore/railings.ts";
import { decksOf } from "../src/engine/hills.ts";
import { terrainGrid } from "../src/engine/terrain.ts";
import { worldOf } from "../src/engine/explore/collide.ts";

const box = (x, z, u, v) => [x * 2, -z * 2, x * 2, -v * 2, u * 2, -v * 2, u * 2, -z * 2];
const river = (x, z, u, v) => ({ edge: box(x, z, u, v), level: 4, east: 0, south: 0.25, wall: true });
const banks = [river(-3, -42, 3, -7), river(-3, -7, 3, 39)];
const crossing = box(-18, 1, 20, 7);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} instead of ${b}`);

test("lowering the water does not drag down a road or a level field on the bank", () => {
  const field = 199, low = 220, up = Array(21 ** 2).fill(9);
  up[field] = 7.5;
  up[low] = 1;
  const next = spanChannels(up, 21, 100, banks, [field]);
  assert.equal(up[low], 1);
  assert.ok(next[low] > 7);
  assert.equal(next[field], 7.5);
  assert.equal(next[0], 9);
});

test("a low bridge includes its sidewalks and a pier includes its access path", () => {
  const road = [12, -60, 0, 70, 0], path = [0, 2, 15, 60, 1, 60], pier = box(-2, -33, 1, -27);
  const crossings = lowBridges({ channels: banks }, [road, [6, 20, -80, 20, 80]], [], [path], [pier]);
  assert.equal(crossings.length, 3);
  const water = channelsOf(banks, 2, crossings);
  assert.ok(water.covered(1, 12.9));
  assert.ok(!water.covered(1, 13.1));
  assert.ok(water.covered(2.9, -30));
  assert.ok(water.covered(-1, -32));
  assert.ok(!water.covered(1, -15));
});

test("a narrow channel and its overlapping bridge sections stay whole at both scales", () => {
  const half = 160, across = 33, height = () => 10;
  const grid = terrainGrid({ half, across, channels: banks, crossings: [crossing, box(-14, 5, 11, 9)] }, new Float32Array(across ** 2).fill(10));
  const bounds = { x0: 0, z0: 0, x1: across - 1, z1: across - 1 };
  for (const g of [grid.exact(bounds), grid.coarse(bounds, height)]) {
    const { position: p, aChannel: k } = g.attributes;
    const area = Array(8).fill(0);
    let projected = 0, rim = 0;
    for (let i = 0; i < g.index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((off) => g.index.getX(i + off));
      const kind = k.getX(a);
      assert.equal(k.getX(b), kind);
      assert.equal(k.getX(c), kind);
      const [o, u, v] = [a, b, c].map((n) => new Vector3().fromBufferAttribute(p, n));
      if (kind === 1 || kind === 7) close(o.y, 4 + o.z * 0.00025);
      if (kind === 2 && k.getZ(b) === 0 && k.getZ(c) === 0) rim += Math.hypot(v.x - u.x, v.z - u.z);
      const cross = u.sub(o).cross(v.sub(o));
      if (kind === 2) projected += Math.abs(cross.y) / 2;
      area[kind] += cross.length() / 2;
    }
    const slope = Math.hypot(1, 0.00025);
    close(area[0], 4 * half ** 2 - 6 * 81);
    close(area[1] + area[7], 6 * 81 * slope);
    close(projected, 6 * 81 - (6 - 3.1) * (81 - 3.1));
    close(rim, 2 * 81 + 2 * 6);
    assert.ok(area[2] > rim * 6, "the inclined middle section adds surface");
    close(area[4], 6 * 8);
    close(area[5], 2 * 6 * SLAB_DEPTH);
    close(area[6], area[4]);
    close(area[7], area[4] * slope);
    g.dispose();
  }
});

test("walking or driving onto a low bridge, walking below it and reaching the channel wall", () => {
  const grid = terrainGrid({ half: 160, across: 33, channels: banks, crossings: [crossing] }, new Float32Array(33 * 33).fill(10));
  const water = grid.rivers;
  const patch = grid.exact({ x0: 0, z0: 0, x1: 32, z1: 32 });
  const city = worldOf([], () => 10, [], undefined, [], [], [], water);
  close(city.ground(0, 5), 4.00125);
  assert.equal(city.landing(0, 5), 10);
  assert.equal(city.landing(0, -7), 4 - 0.00025 * 7);
  for (const radius of [0.35, 0.95]) {
    let y = 10;
    for (let x = -5; x <= 5; x += 0.25) {
      assert.equal(city.push({ x, y, z: 4 }, radius, 1.8, x - 0.25, 4), false);
      y = city.floor(x, y, 4);
      assert.equal(y, 10);
    }
    y = 4;
    for (let z = -10; z <= 11; z += 0.25) {
      assert.equal(city.push({ x: 0, y, z }, radius, 1.8, 0, z - 0.25), false);
      y = city.floor(0, y, z);
      close(y, 4 + 0.00025 * z);
    }
    const p = { x: 1.45 - radius + 0.14, y: 4, z: 4 };
    assert.equal(city.push(p, radius, 1.8, p.x - 0.15, 4), true);
    assert.ok(p.x <= 1.451 - radius && p.x > 1.43 - radius);
  }
  const eye = new Vector3(0, 6, 3);
  const wall = new Ray(eye, new Vector3(1, 0, 0)), soffit = new Ray(eye, new Vector3(0, 1, 0));
  assert.ok(city.modelRoom(wall, [], 5) < 3);
  assert.ok(city.modelRoom(soffit, [], 5) < 3);
  assert.equal(city.modelRoom(new Ray(eye, new Vector3(0, 0, -1)), [], 5), 5);
  assert.ok(city.ground(2.85, 4) > 6);
  patch.dispose();
  close(city.ground(2.85, 4), 4.001);
});

test("a patch wholly inside a wide channel is wet even with no edges nearby", () => {
  const water = channelsOf([river(-700, -700, 700, 700)], 6);
  assert.ok(!water.nearby(0, 0));
  assert.ok(water.reaches(-4, -4, 4, 4));
  assert.ok(!water.reaches(-900, 0, -880, 10));
  assert.equal(water.height(88, -100), 3.975);
});

test("the sidewalk ends at the bank except over a supported crossing", () => {
  const rivers = channelsOf(banks, 10, [crossing]);
  const street = {
    position: [-6, 10, -4, -6, 10, 10, 6, 10, 10, 6, 10, -4],
    road: [-6, -4, 4, 2, -6, 10, 4, 2, 6, 10, 4, 2, 6, -4, 4, 2],
    index: [0, 1, 2, 2, 3, 0],
  };
  trimStreets(street, rivers);
  let area = 0;
  for (let k = 0; k < street.index.length; k += 3) {
    const [a, b, c] = street.index.slice(k, k + 3).map((i) => {
      const p = new Vector3().fromArray(street.position, i * 3);
      close(street.road[i * 4], p.x);
      close(street.road[i * 4 + 1], p.z);
      return p;
    });
    const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3;
    assert.ok(!rivers.at(x, z) || rivers.covered(x, z));
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  close(area, 12 * 14 - 6 * (14 - 6));
});

test("rails guard a channel and bridge, leaving the roadway and a viaduct approach open", () => {
  const ground = () => 10;
  const grid = terrainGrid({ half: 160, across: 33, channels: banks, crossings: [crossing] }, new Float32Array(33 * 33).fill(10));
  const patch = grid.exact({ x0: 0, z0: 0, x1: 32, z1: 32 });
  const decks = decksOf([[8, -30, 40, 22, 30, 40, 22]], "#888888", [], { ground, banks: [] });
  const scene = new Scene(), rivers = { ...grid.rivers, roadAbove: decks.roadAbove };
  const rails = railings(scene, ground, { defines: {}, uniforms: {} }, rivers);
  rails.follow(0, 0);
  const stop = (x, z, y = 10) => rails.push({ x, y, z }, 0.35, 1.8);
  assert.ok(scene.children[0].geometry.index.count > 100);
  assert.ok(stop(-3.25, 14), "the river bank");
  assert.ok(stop(0, 6.8), "the parapet");
  assert.ok(!stop(0, 6.8, 4), "below the parapet");
  assert.ok(!stop(0, 6.8, 12), "a jump over the rail");
  for (let x = -8; x <= 8; x += 0.2) {
    assert.ok(!stop(x, 4), "the bridge");
    assert.ok(!stop(x, -20), "the raised road");
  }
  rails.follow(2300, 100);
  assert.ok(!scene.children[0].visible);
  assert.ok(!stop(-3.25, 14));
  patch.dispose();
  assert.equal(rivers.edges.size, 0);
  rails.dispose();
  assert.equal(scene.children.length, 0);
});

test("a floating deck sits above the water with an unbroken ramp, guard and clear walkway", () => {
  const ground = () => 10, half = 160, across = 33;
  const channel = { ...river(-17, -70, 40, 67), wall: false, south: 0, landing: [-34, 0, -14, 0, 8, 9, 0.58] };
  const crossings = [box(-20, -1, -6, 1), box(-7, -4.5, 1, 4.5)];
  const grid = terrainGrid({ half, across, channels: [channel], crossings }, new Float32Array(across ** 2).fill(10));
  const bounds = { x0: 0, z0: 0, x1: 32, z1: 32 };
  const rivers = grid.rivers, city = worldOf([], ground, [], undefined, [], [], [], rivers);
  const scene = new Scene(), rails = railings(scene, ground, { defines: {}, uniforms: {} }, rivers);
  for (const patch of [grid.exact(bounds), grid.coarse(bounds, ground)]) {
    const { aChannel: k, position: p } = patch.attributes;
    let area = 0;
    for (let j = 0; j < patch.index.count; j += 3) {
      if (k.getX(patch.index.getX(j)) !== 8) continue;
      const [a, b, c] = [0, 1, 2].map((i) => new Vector3().fromBufferAttribute(p, patch.index.getX(j + i)));
      for (const corner of [a, b, c]) close(corner.y, 4.58 + 5.42 * Math.max(0, -7 - corner.x) / 10);
      area += Math.abs(b.sub(a).cross(c.sub(a)).y) / 2;
    }
    close(area, 2 * 10 + 8 * 9);
    rails.follow(0, 0);
    const [frame, shade] = scene.children;
    assert.ok(shade.visible);
    assert.equal(shade.geometry, frame.geometry);
    const lamp = frame.geometry.attributes.aPaint;
    assert.ok(lamp.array.some((v, i) => i % 4 === 3 && v === 255), "light strips under the charging panels");
    const clip = shade.material.uniforms.uPlatform.value;
    assert.ok(Math.abs(new Vector3(-3, 0, 1).applyMatrix3(clip).x) < 1e-4);
    assert.ok(new Vector3(1.1, 0, 1).applyMatrix3(clip).x > 1, "no shadow over the edge");
    const bump = (x, z) => rails.push({ x, y: city.landing(x, z), z }, 0.35, 1.8);
    assert.ok(bump(-13, 0.85), "the ramp rail");
    assert.ok(bump(0.8, -1.2), "the far rail");
    assert.ok(bump(-3, 0.8), "the seat");
    assert.ok(bump(0.15, 3.6), "the pots");
    for (let x = -18, y = 10; x < -5; x += 0.05) {
      const next = city.floor(x, y, 0);
      assert.ok(Math.abs(next - y) < 0.03, "no sudden change at the hinge");
      assert.ok(!bump(x, 0), "no crossbar blocking the ramp");
      close(next, city.landing(x, 0));
      y = next;
    }
    for (const z of [-2, 2]) for (let x = -6; x < 0; x += 0.1) {
      assert.ok(!bump(x, z), "a way around the seat");
      close(city.landing(x, z), 4.58);
    }
    close(city.landing(2, 0), 4);
    rails.follow(1000, 0);
    assert.ok(!shade.visible);
    patch.dispose();
  }
  rails.dispose();
});
