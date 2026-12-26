import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Line3, Ray, Vector3 } from "three";
import { groundFrom, shapeBridge } from "../src/builder/bridges.mjs";
import { project } from "../src/builder/geo.mjs";
import { checkBridge } from "../src/check.mjs";
import { worldOf } from "../src/engine/explore/collide.ts";
import { driveOf } from "../src/engine/explore/drive.ts";
import { deckGeometry, groundOf } from "../src/engine/hills.ts";
import { landmarkGeometry } from "../src/engine/landmarks.ts";

const read = (name) => JSON.parse(readFileSync(new URL(`../../../places/br/sao-paulo/${name}.json`, import.meta.url)));
const { center } = read("place"), b = read("bridges/ponte-estaiada");
const { beams, stayed, decks, hills, cycleways } = read("scene"), ground = groundOf(hills);
const world = worldOf([], ground, decks, undefined, [], [], [], undefined, { beams, stayed });
const ends = b.towers.map(({ at: [lat, lon] }) => project(center).to({ lat, lon }));
const x = (ends[0][0] + ends[1][0]) / 4, z = -(ends[0][1] + ends[1][1]) / 4;
const roads = stayed.map((i) => decks[i]);

test("a crossed bridge needs both roads, their levels and enough room for every pair of stays", () => {
  const check = (edits) => checkBridge({ ...b, ...edits }, "ponte-estaiada.json");
  assert.deepEqual(check({}), []);
  for (const bad of [{ crossed: null }, { towers: b.towers.toReversed() }, { towers: [] }, { type: "arch" },
    { crossed: { ...b.crossed, land: 44 } }, { crossed: { ...b.crossed, tie: b.crossed.fork } }]) {
    assert.ok(check(bad).some((s) => s.includes("crossed")));
  }
  for (const road of roads) {
    const layout = { decks: [road.slice()], posts: [[x * 2, -z * 2, 55, 0, 10]], stayed: [] };
    const saved = structuredClone(layout);
    const made = shapeBridge(b, center, undefined, { ...layout, ground: groundFrom(hills) });
    assert.deepEqual(made, { beams: [], cables: [] });
    assert.deepEqual(layout, saved);
  }
});

// Closest pair between two finite stays. Check all four endpoints
// and also the common perpendicular when it meets both segments.
function separation(a, b) {
  const d = (line, p) => line.closestPointToPoint(p, true, new Vector3()).distanceTo(p);
  const outer = Math.min(d(a, b.start), d(a, b.end), d(b, a.start), d(b, a.end));
  const p = a.delta(new Vector3()), q = b.delta(new Vector3());
  const r = b.start.clone().sub(a.start), n = p.clone().cross(q);
  const den = n.lengthSq();
  if (!den) return outer;
  const t = r.clone().cross(q).dot(n) / den, u = r.cross(p).dot(n) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return outer;
  return Math.min(outer, a.at(t, new Vector3()).distanceTo(b.at(u, new Vector3())));
}

test("the 144 yellow stays pass one another without touching, even where the fans cross", () => {
  const cables = beams.filter((v) => v[0] === b.color && v[8]?.length === 4).map((v) => ({
    line: new Line3(new Vector3(...v.slice(2, 5)).multiplyScalar(0.5), new Vector3(...v.slice(5, 8)).multiplyScalar(0.5)),
    radius: v[1] * Math.SQRT2,
  }));
  assert.equal(cables.length, 144);
  for (const [i, a] of cables.entries()) for (let j = 0; j < i; j++) {
    const other = cables[j];
    assert.ok(separation(a.line, other.line) > a.radius + other.radius, `stays ${i} and ${j}`);
  }
});

test("both decks and the tapered shafts carry light, ordinary decks do not", () => {
  const frame = landmarkGeometry([], beams, ground);
  const deck = deckGeometry(roads, "#888888", [], { stayed: [0, 1] });
  const plain = deckGeometry([roads[0]], "#888888");
  assert.ok(!plain.userData.floodlights);
  for (const shape of [frame, deck]) {
    assert.equal(shape.userData.floodlights, true);
    assert.ok(shape.getAttribute("position").count > 0);
    for (const attr of Object.values(shape.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
});

test("two distinct road surfaces pass through the X while the bike path fits between its feet", () => {
  const levels = world.levels(x, z);
  assert.equal(levels.length, 2);
  for (const [i, height] of levels.entries()) {
    assert.ok(Math.abs(height - ground(x, z) - b.towers[i].deck) < 0.06);
    assert.equal(world.floor(x, height, z), height);
    assert.equal(roads[i][0] + 1.6, b.width);
  }
  let samples = 0;
  for (const way of cycleways) for (let i = 1; i < way.length - 2; i += 2) {
    const a = way[i] / 2, c = -way[i + 1] / 2;
    const dx = way[i + 2] / 2 - a, dz = -way[i + 3] / 2 - c, length = Math.hypot(dx, dz);
    const t = ((x - a) * dx + (z - c) * dz) / (length * length);
    if (t < 0 || t > 1 || Math.hypot(a + t * dx - x, c + t * dz - z) > 3) continue;
    for (let m = -50; m <= 50; m++) for (const off of [-1, 0, 1]) {
      const u = a + t * dx + (m * dx - off * dz) / length;
      const v = c + t * dz + (m * dz + off * dx) / length;
      assert.ok(!world.push({ x: u, y: ground(u, v), z: v }, 0.4, 1.85));
      samples++;
    }
  }
  assert.ok(samples >= 303);
  const leg = beams.find((v) => v[8]?.length === 8 && v[4] / 2 < ground(x, z));
  const p = new Vector3(leg[2] / 2, 0, -leg[3] / 2);
  p.y = ground(p.x, p.z);
  const dir = new Vector3(x - p.x, 0, z - p.z).normalize();
  const look = new Ray(p.clone().addScaledVector(dir, 8).setY(p.y + 1.6), dir.negate());
  assert.ok(world.modelRoom(look, [], 10) < 8);
  assert.ok(world.push(p, 0.4, 1.85));
});

function distance(road, p) {
  let gap = Infinity, height;
  for (let i = 1; i < road.length - 3; i += 3) {
    const a = p.x - road[i] / 2, c = p.z + road[i + 1] / 2;
    const dx = (road[i + 3] - road[i]) / 2, dz = (road[i + 1] - road[i + 4]) / 2;
    const t = Math.max(0, Math.min(1, (a * dx + c * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(a - dx * t, c - dz * t);
    if (d < gap) { gap = d; height = (road[i + 2] + (road[i + 5] - road[i + 2]) * t) / 2; }
  }
  return { gap, height };
}

test("steering along either curve keeps the whole car inside the barrier and on the correct level", () => {
  for (const road of roads) for (const fps of [25, 60, 144]) {
    const car = driveOf(world);
    let i = road.findIndex((v, j) => j % 3 === 1 && v === x * 2 && road[j + 1] === -z * 2);
    while (i > 3 && Math.hypot(road[i] / 2 - x, road[i + 1] / 2 + z) < 145) i -= 3;
    const p = { x: road[i] / 2, y: road[i + 2] / 2, z: -road[i + 1] / 2 };
    let dir = Math.atan2(road[i + 3] - road[i], road[i + 1] - road[i + 4]);
    let crossed = false;
    for (let j = 0; j < 8.8 * fps; j++) {
      dir = car.step(p, dir, 1 / fps, { gas: 1, steer: 0, air: false, boost: false });
      p.y = car.floor(p, dir);
      const { gap, height } = distance(road, p);
      assert.ok(gap + 0.95 < 5.25);
      assert.ok(Math.abs(height - p.y) < 0.05);
      if (Math.hypot(p.x - x, p.z - z) < 6) crossed = true;
    }
    assert.ok(crossed && Math.hypot(p.x - x, p.z - z) > 140);
  }
});
