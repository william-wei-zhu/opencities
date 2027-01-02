import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { rowsOf } from "../src/engine/explore/bubble.ts";
import { ACTS } from "../src/engine/explore/pet-acts.ts";
import { KINDS, petsHere, quiet } from "../src/engine/explore/pet-rules.ts";
import { petIn, petOf } from "../src/engine/explore/pet-shape.ts";
import { dryOf, spotsOf } from "../src/engine/explore/pet-spots.ts";
import { HEARS, MEET, petsOf, RANGE, REST, SEEN, SHOWN, TALK } from "../src/engine/explore/pets.ts";

const fileOf = (kind) => { const b = readFileSync(new URL(`../../../site/public/drive/pets/${kind}.glb`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
/** A name's picture needs a page. */
globalThis.document ??= { createElement: () => ({ getContext: () => ({ measureText: (t) => ({ width: t.length * 20 }), beginPath() {}, roundRect() {}, moveTo() {}, lineTo() {}, fill() {}, fillText() {} }) }) };
globalThis.matchMedia ??= () => ({ matches: false });

/** A block between two corners, in meters to the east and the south. */
const block = (id, x0, z0, x1, z1) => ({ id, ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z)), box: new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 9, z1)) });
// A street from west to east, a shop north of it, a church farther east and another shop beyond that. In the west is water.
const blocks = [block("w1", -10, -30, 10, -10), block("w2", 100, -30, 120, -10), block("w3", 125, -30, 145, -10)], uses = { w1: "retail", w2: "church", w3: "retail" };
const town = (o = {}) => ({ walls: () => blocks, edge: (x, z) => Math.abs(z) - 4, dry: dryOf({ water: [[-200, 20, -100, 20, -100, 200, -200, 200]], inland: true }), quiet: (id) => quiet({ use: uses[id] }), start: { x: 0, z: 0, facing: 0 }, reach: 500, ...o });

test("the page, the jokes and the files know the same pets", () => {
  assert.deepEqual(Object.keys(ACTS).sort(), [...KINDS].sort());
  for (const kind of KINDS) {
    const file = fileOf(kind), { geometry, picture } = petIn(file), { bones } = petOf(petIn(file), {}, 1).mesh.skeleton;
    assert.ok(file.byteLength < 300_000, `${kind} has ${file.byteLength} bytes`); assert.ok(geometry.index.count / 3 < 7000 && picture.size > 1000);
    // A joke that turns a joint by a name that isn't there would do nothing, so each has all of them.
    for (const name of ["Hips", "Neck", "Head", "Jaw", "Tail1", "Tail2", "Tail3", ...["Left", "Right"].flatMap((s) => [`${s}Shoulder`, `${s}Arm`, `${s}UpLeg`])]) assert.ok(bones.some((b) => b.name === name), `${kind} has no ${name}`);
  }
});

test("every joke runs from start to end, stays close, doesn't sink into the ground, and ends as it began", () => {
  for (const kind of KINDS) {
    const b = petOf(petIn(fileOf(kind)), {}, ACTS[kind].high), { long, act } = ACTS[kind], { bones } = b.mesh.skeleton, p = new THREE.Vector3(), n = b.mesh.geometry.attributes.position.count;
    const low = (every) => { b.mesh.updateMatrixWorld(true); b.mesh.skeleton.update(); let y = Infinity; for (let i = 0; i < n; i += every) y = Math.min(y, b.mesh.getVertexPosition(i, p).y); return y; };
    act(b.parts, 5, null); assert.ok(Math.abs(low(1)) < 0.03, `${kind} stands on the ground`); const pose = bones.map((o) => o.matrixWorld.clone());
    for (let t = 0; t < long; t += 1 / 15) {
      act(b.parts, 5 + t, t); const y = low(23);
      for (const o of bones) assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${kind} at ${t.toFixed(2)}`);
      assert.ok(y > -0.07, `${kind} is ${y.toFixed(2)} m in the ground at ${t.toFixed(2)}`);
      const at = bones[0].getWorldPosition(p); assert.ok(Math.hypot(at.x, at.z) <= 0.95, `${kind} goes ${Math.hypot(at.x, at.z)} m`);
    }
    // Its body is back where it was, so nobody sees it jump. Breathing and looking around may go on.
    act(b.parts, 5, long - 1e-4); b.mesh.updateMatrixWorld(true);
    assert.ok(pose[0].elements.slice(12, 15).every((v, i) => Math.abs(v - bones[0].matrixWorld.elements[12 + i]) < 0.03), kind);
    b.dispose();
  }
});

test("two of one kind move by themselves, and share one shape", () => {
  const file = petIn(fileOf("duck")), a = petOf(file, {}, 1), b = petOf(file, {}, 1), head = (o) => o.mesh.skeleton.bones.find((q) => q.name === "Head").quaternion.toArray(), was = head(b);
  ACTS.duck.act(a.parts, 0, 3); assert.notDeepEqual(head(a), was); assert.deepEqual(head(b), was); assert.equal(a.mesh.geometry, b.mesh.geometry);
});

test("a pet stands outside of its own building, off the street, and looks away from the wall", () => {
  const spots = spotsOf("w1", town());
  assert.ok(spots.length > 1 && spots.length <= 5);
  for (const [x, z] of spots) { assert.ok(!(Math.abs(x) < 10 && z < -10 && z > -30), "inside"); assert.ok(Math.abs(z) > 4.5, "on the street"); }
  const [x, z, turn] = spots[0];
  assert.ok(Math.abs(z + 7.5) < 0.05 && Math.abs(x) < 10, "in front of the shop"); assert.ok(Math.cos(turn) > 0.99);
});

test("the pet of whoever added the city waits ahead of whoever comes in, and looks at them", () => {
  const start = { x: 0, z: -6, facing: Math.PI }, [x, z, turn] = spotsOf("start", town({ start }))[0];
  assert.ok(Math.hypot(x, z + 6) < 45); assert.ok(z > -6, "ahead"); assert.ok(Math.sin(turn) * -x + Math.cos(turn) * (-6 - z) > 0);
});

test("a building that isn't loaded yet has no spot yet, and one without room has none", () => {
  assert.equal(spotsOf("w1", town({ walls: () => [blocks[1]] })), null);
  assert.deepEqual(spotsOf("w1", town({ edge: () => 0 })), []); assert.deepEqual(spotsOf("w1", town({ reach: 20 })), []);
  assert.deepEqual(spotsOf("w1", town({ walls: () => [blocks[0], block("w9", -80, -100, 80, 60)] })), [], "deep inside another one");
  // One inside a fort waits outside of it.
  const spots = spotsOf("w1", town({ walls: () => [blocks[0], block("w9", -14, -34, 14, -6)] })); assert.ok(spots.length); for (const [x, z] of spots) assert.ok(Math.abs(x) > 15.9 || z > -4.1 || z < -35.9);
});

test("nobody jokes beside a church or in the water", () => {
  const spots = spotsOf("w3", town()); assert.ok(spots.length); for (const [x] of spots) assert.ok(x > 145, "within 25 m of the church");
  assert.deepEqual(spotsOf("w2", town()), []);
  // The map counts in half meters, with the north up.
  const dry = town().dry; assert.ok(!dry(-75, -50) && dry(-75, 50) && dry(0, 0));
  const isle = dryOf({ water: [[0, 0, 100, 0, 100, 100, 0, 100]], islands: [[40, 40, 60, 40, 60, 60, 40, 60]], land: [[-500, -500, 500, -500, 500, 500, -500, 500]] });
  assert.ok(isle(25, -25) && !isle(5, -5) && isle(-50, 0) && !isle(400, 0));
  assert.ok(quiet({ use: "place_of_worship" }) && quiet({ use: "hospital" }) && quiet({ name: "Holocaust Memorial" }) && quiet({ use: "cemetery_chapel" }) && !quiet({ use: "retail", name: "Chapel Street Shops" }) && !quiet());
  // The map often doesn't say what a building is for.
  for (const name of ["St. Stephen's Basilica", "Goharshad Mosque", "Atomic Bomb Dome", "Shrine of Remembrance", "Christ Church Cathedral", "Akbar's Tomb", "Wat Mahathat", "Taj Mahal", "Haji Ali Dargah", "Iglesia del Carmen", "Église Saint-Paul", "清水寺", "Храм Христа Спасителя"]) assert.ok(quiet({ name }), name);
  assert.ok(quiet({ use: "basilica" }) && quiet({ use: "attraction", name: " / Tomb of Nader Shah" }));
  for (const name of ["Oregon Convention Center", "Palace of Westminster", "Churchill House", "Estadio Monumental", "Tombstone Saloon", "Church Street Station", "Waterloo Station", "Frost Bank Tower"]) assert.ok(!quiet({ name }), name);
});

/** Someone who stands at 0, 0 of an empty square, with animals around. */
async function square(list, { still = false, fits = () => true, edge = () => 9, welcome = "", lines = [], find = (pet) => pet.spots, known, people } = {}) {
  const added = [], stage = { add: (...o) => added.push(...o) }, calls = [], camera = new THREE.PerspectiveCamera(50, 1.6), world = { ground: () => 0, floor: () => 0, push: (p, radius) => !fits(p.x, p.z, radius) };
  const g = petsOf(stage, world, { edge }, { clear: () => true }, {}, list, "", () => true, () => still, find, { welcome, lines }, known, people, async (url) => { calls.push(url); return petIn(fileOf(url.slice(0, -4))); });
  const walk = async (seconds, me = { x: 0, y: 0, z: 0 }, speed = 0, seen = () => {}) => { for (let t = 0; t < seconds; t += 0.1) { g.follow(0.1, me, speed, camera); seen(g.shown()); if (t < 1) await new Promise((r) => setImmediate(r)); } };
  return { g, walk, calls, added };
}
const at = (x, z, by = `b${x}`, kind = "duck") => ({ by, kind, on: "w1", spots: [[x, z, 0]] });

test("two never stand in one place, also when the best spot of one is blocked", async () => {
  const { g, walk } = await square([{ by: "a", kind: "duck", spots: [[3, 3, 0], [8, 3, 0]] }, { by: "b", kind: "duck", spots: [[8, 3, 0], [13, 3, 0]] }], { fits: (x) => x !== 3 });
  await walk(2); assert.deepEqual([8, 13].map((x) => g.shown().filter((o) => Math.hypot(o.x - x, o.z - 3) <= RANGE + 0.01).length), [1, 1]); g.dispose();
});

test("only the nearest few are loaded, and a file only once", async () => {
  const { g, walk, calls } = await square([at(20, 0), at(30, 0), at(40, 0), at(50, 0), at(SEEN + 30, 0, "far", "cat")]);
  await walk(2);
  assert.deepEqual(g.shown().map((o) => o.by), ["b20", "b30", "b40"]); assert.equal(SHOWN, 3); assert.deepEqual(calls, ["duck.glb"]);
  await walk(2, { x: 60, y: 0, z: 0 }); assert.ok(g.shown().some((o) => o.by === "b50") && !g.shown().some((o) => o.by === "b20"));
  g.clear(); assert.deepEqual(g.shown(), []); g.dispose();
});

test("they joke one after another for whoever comes close, and then rest", async () => {
  const { g, walk } = await square([at(3, 3, "near"), at(-4, 3, "next", "cat"), at(0, 30, "away")]), began = [], was = {};
  let most = 0;
  await walk(38, undefined, 0, (all) => { most = Math.max(most, all.filter((o) => o.joke !== null).length); for (const o of all) { if (o.joke !== null && was[o.by] == null) began.push(o.by); was[o.by] = o.joke; } });
  assert.equal(most, 1); assert.deepEqual(began.slice(0, 3), ["near", "next", "near"]); assert.ok(REST >= 15 && MEET < 10);
  g.dispose();
});

test("nobody gets a joke who drives past, or who asked for less motion", async () => {
  const fast = await square([at(3, 3)]); let joked = false;
  await fast.walk(6, undefined, 12, (all) => { joked ||= all.some((o) => o.joke !== null); }); assert.equal(joked, false);
  const calm = await square([at(3, 3)], { still: true });
  await calm.walk(6, undefined, 0, (all) => { joked ||= all.some((o) => o.joke !== null); }); assert.equal(joked, false); assert.equal(calm.g.shown().length, 1);
});

test("one without a free spot stays away", async () => {
  const none = await square([at(3, 3)], { fits: () => false }); await none.walk(2); assert.deepEqual(none.g.shown(), []);
});

test("the pet at the start welcomes people once, and only then tells its joke", async () => {
  const added = [], { g, walk, added: all } = await square([{ ...at(3, 3, "host"), on: "start" }, at(-3, 3, "other", "cat")], { welcome: "Welcome to Bath!" }), texts = () => all.filter((o) => o.isSprite);
  await walk(2); assert.equal(texts().length, 3, "two names and one welcome"); const said = texts().find((o) => o.visible && o.parent === null && o.scale.x > 0 && o.center.y > 0);
  assert.ok(said); assert.ok(g.shown().every((o) => o.joke === null), "nobody jokes meanwhile");
  await walk(8, undefined, 0, (o) => added.push(...o)); assert.ok(added.some((o) => o.joke !== null), "then they do");
  const before = all.length; await walk(2, { x: 300, y: 0, z: 0 }); assert.deepEqual(g.shown(), []); await walk(2); assert.equal(all.slice(before).filter((o) => o.isSprite).length, 2, "it doesn't say it twice"); g.dispose();
});

test("a pet waits until its building is there, and looks for a spot only a few times a second", async () => {
  let asked = 0, here = false; const { g, walk } = await square([at(3, 3)], { find: (p) => { asked++; return here ? p.spots : null; } });
  await walk(4); assert.deepEqual(g.shown(), []); assert.ok(asked >= 5 && asked <= 12, `${asked} times`);
  here = true; await walk(2); assert.equal(g.shown().length, 1); const was = asked; await walk(2); assert.equal(asked, was); g.dispose();
});

test("every pet hops about near its spot, and looks at the visitor all the time, except in its joke", async () => {
  for (const kind of KINDS) {
    const { g, walk, added } = await square([at(0, 20, "a", kind)]), been = [], me = { x: 0, y: 0, z: 0 }; let high = 0;
    await walk(1, me);
    const body = added.find((o) => o.isSkinnedMesh);
    for (let t = 0; t < 30; t += 0.1) {
      // The visitor walks around it, too far away for a joke.
      me.x = Math.sin(t / 8) * 20; me.z = 20 - Math.cos(t / 8) * 20; await walk(0.1, me);
      const [o] = g.shown(), to = Math.atan2(me.x - o.x, me.z - o.z); been.push(o); high = Math.max(high, body.position.y);
      assert.ok(Math.hypot(o.x, o.z - 20) <= RANGE + 0.01, kind); assert.ok(Math.cos(body.rotation.y - to) > 0.97, `${kind} looks away at ${t.toFixed(1)}`); assert.equal(o.joke, null);
    }
    assert.ok(Math.max(...been.map((o) => o.x)) - Math.min(...been.map((o) => o.x)) > 0.4, `${kind} stays where it is`); assert.ok(high > 0.1); g.dispose();
  }
});

test("a pet never hops onto a street, into a wall, into the visitor or while it jokes", async () => {
  const me = { x: 3, y: 0, z: 1 }, { g, walk } = await square([at(3, 3)], { edge: (x) => x - 2, fits: (x, z) => z < 3.6 }); let was = null, jokes = 0;
  await walk(90, me, 0, ([o]) => { if (!o) return; assert.ok(o.x > 2.7 && o.z < 3.6); assert.ok(Math.hypot(o.x - me.x, o.z - me.z) > 1.4); if (o.joke !== null && was?.joke != null) { jokes++; assert.ok(o.x === was.x && o.z === was.z); } was = o; });
  assert.ok(jokes > 50); g.dispose();
  const calm = await square([at(3, 3)], { still: true }); await calm.walk(20); assert.deepEqual([calm.g.shown()[0].x, calm.g.shown()[0].z], [3, 3]); calm.g.dispose();
});

test("in a city that loads in squares, a pet is settled only once everything around it is there", async () => {
  let here = false, asked = 0; const { g, walk } = await square([at(3, 3)], { find: (p) => { asked++; return here ? [[20, 3, 0]] : p.spots; }, known: () => here });
  await walk(3); assert.deepEqual(g.shown(), []); assert.equal(asked, 1, "nothing to look at yet");
  // Now a church is there, and it goes to the other side.
  here = true; await walk(2); const [o] = g.shown(); assert.ok(Math.hypot(o.x - 20, o.z - 3) <= RANGE + 0.01); assert.equal(asked, 2); g.dispose();
});

test("the second map of a city shows the city's pets, without the one that welcomes people", async () => {
  const asked = [], read = async (city) => { asked.push(city); return { list: [{ by: "a", kind: "duck", on: "start" }, { by: "b", kind: "cat", on: "w1" }], welcome: "Hello" }; };
  assert.deepEqual((await petsHere({ id: "us/san-francisco-ocean-beach", part: "us/san-francisco" }, read)).list.map((p) => p.by), ["b"]);
  assert.equal((await petsHere({ id: "gb/bath" }, read)).list.length, 2); assert.deepEqual(asked, ["us/san-francisco", "gb/bath"]);
});

test("a click makes a pet talk, and then it jokes, but only for somebody within ten meters", async () => {
  const lines = ["One", "Two", "Three"], { g, walk, added } = await square([at(0, 8, "a", "cat")], { lines }), to = (x, y, z) => new THREE.Ray(new THREE.Vector3(0, 2, 0), new THREE.Vector3(x, y - 2, z).normalize());
  await walk(1); const aim = () => { const [o] = g.shown(); return to(o.x, 0.5, o.z); };
  assert.equal(g.tap(to(10, 0.5, 10)), false, "nobody is there"); assert.ok(!g.under(to(10, 0.5, 10)) && g.under(aim()) && !g.shown()[0].talks, "looking isn't clicking"); assert.equal(g.shown()[0].talks, false);
  const before = added.length; assert.equal(g.tap(aim()), true); assert.equal(added.length, before + 1); assert.ok(g.shown()[0].talks);
  await walk(TALK - 0.3, undefined, 0, ([o]) => assert.equal(o.joke, null, "it talks first")); await walk(1.5);
  assert.ok(g.shown()[0].joke !== null && !g.shown()[0].talks); const now = added.length; assert.equal(g.tap(aim()), true); assert.equal(added.length, now, "it isn't interrupted"); g.dispose();
  const far = await square([at(0, HEARS + RANGE + 1)], { lines }); await far.walk(1); const [o] = far.g.shown(); assert.equal(far.g.tap(to(o.x, 0.5, o.z)), false); assert.equal(far.g.shown()[0].talks, false); far.g.dispose();
});

test("a click doesn't go through a wall, and somebody who asked for less motion only gets the words", async () => {
  const wall = await square([at(0, 8)], { lines: ["One"], fits: (x, z) => z < 3 || z > 5 }); await wall.walk(1); const [o] = wall.g.shown();
  assert.equal(wall.g.tap(new THREE.Ray(new THREE.Vector3(0, 1, 0), new THREE.Vector3(o.x, -0.5, o.z).normalize())), false); wall.g.dispose();
  const calm = await square([at(0, 8)], { lines: ["One"], still: true }); await calm.walk(1); assert.ok(calm.g.tap(new THREE.Ray(new THREE.Vector3(0, 1, 0), new THREE.Vector3(calm.g.shown()[0].x, -0.5, calm.g.shown()[0].z).normalize())));
  await calm.walk(1); assert.ok(calm.g.shown()[0].talks); await calm.walk(TALK); assert.deepEqual([calm.g.shown()[0].talks, calm.g.shown()[0].joke], [false, null]); calm.g.dispose();
});

test("long words go into rows, also without spaces, and no row begins with a comma", () => {
  const wide = (t) => t.length * 20;
  assert.deepEqual(rowsOf("Hello!", wide, 520), ["Hello!"]); assert.deepEqual(rowsOf("I run this city. Nobody knows yet.", wide, 520), ["I run this city. Nobody", "knows yet."]);
  const own = Intl.Segmenter; try { Intl.Segmenter = undefined; assert.deepEqual(rowsOf("I run this city. Nobody knows yet.", wide, 520), ["I run this city. Nobody", "knows yet."]); } finally { Intl.Segmenter = own; }
  for (const r of rowsOf("这座城市归我管，只是还没人知道。", wide, 140)) assert.ok(r.length <= 9 && !/^[，。]/.test(r), r);
});

test("a pet stops hopping only where its joke has room, and stands on the ground at each landing", async () => {
  const { g, walk, added } = await square([at(0, 8, "a", "frog")], { fits: (x, z, radius) => z + radius < 10.5 }); let most = 0, was = null, stood = 0;
  await walk(1); const body = added.find((o) => o.isSkinnedMesh);
  for (let i = 0; i < 900; i++) { await walk(0.1, { x: 30, y: 0, z: 8 }); const [o] = g.shown(); if (was && o.x === was.x && o.z === was.z) { stood++; most = Math.max(most, o.z); assert.ok(Math.abs(body.position.y) < 0.25); } was = o; }
  assert.ok(stood > 300 && most <= 8.6 + 0.01, `it stops ${most}`); g.dispose();
});

test("simulated people and pets keep out of each other's way", async () => {
  const who = [{ x: 1, z: 20 }], { g, walk } = await square([at(0, 20)], { people: () => who }); let was = null, hops = 0;
  await walk(2); assert.ok(g.lives(0.5, 20, 0.35) && !g.lives(4, 20, 0.35));
  for (let i = 0; i < 600; i++) { await walk(0.1); const [o] = g.shown(); if (was && (o.x !== was.x || o.z !== was.z)) { hops++; if (i > 50) assert.ok(Math.hypot(o.x - 1, o.z - 20) > 0.9); } was = o; }
  assert.ok(hops > 20); g.dispose();
});

test("the map knows where somebody's pet lives once it has settled, whatever the case of their name", async () => {
  const { g, walk } = await square([at(3, 3, "Ada"), { ...at(40, 0, "lost"), spots: [] }, at(SEEN + 50, 0, "far")]);
  assert.equal(g.home("ada"), undefined); await walk(3);
  assert.deepEqual(g.home("ada"), { x: 3, y: 0, z: 3, out: 0, settled: true }); assert.equal(g.home("far").settled, false); assert.equal(g.home("far").x, SEEN + 50); assert.equal(g.home("lost"), null); assert.equal(g.home("nobody"), null); g.dispose();
});
