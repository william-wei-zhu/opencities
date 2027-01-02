import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { checkAnimals } from "../src/check.mjs";
import { DOWN, stride, SWING } from "../src/engine/explore/beast-gait.ts";
import { shapeFrom, shapeIn } from "../src/engine/explore/beast-shape.ts";
import { FEW, MOST, WAYS } from "../src/engine/explore/beast-ways.ts";
import { APART, beastsOf, CLOSE, TURNS } from "../src/engine/explore/beasts.ts";
import { KINDS } from "../../../site/scripts/art/beast-kinds.mjs";
import { aboutOf } from "../../../site/scripts/art/beast-pack.mjs";

// The same chances in every run.
let seed = Number(process.env.SEED ?? 7);
Math.random = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const root = new URL("../../../", import.meta.url).pathname, folder = `${root}site/public/drive/beasts/`, read = (kind) => { const b = gunzipSync(readFileSync(`${folder}${kind}.bin`)); return shapeIn(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const parks = readdirSync(`${root}places`).flatMap((c) => readdirSync(`${root}places/${c}`).map((p) => `${c}/${p}`)).filter((id) => existsSync(`${root}places/${id}/place.json`)).map((id) => [id, JSON.parse(readFileSync(`${root}places/${id}/place.json`, "utf8"))]).filter(([, p]) => p.animals);

// A valley of 3 km with a gentle hill, a street along x = 0, a house, a wood in the west and a lake in the south-east.
const square = (x, z, r) => [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r].map((v, i) => (i % 2 ? -v * 2 : v * 2));
const ground = (x, z) => 14 * Math.sin(x / 130) * Math.cos(z / 170) + 0.12 * Math.abs(x), house = (x, z, r = 0) => x > 30 - r && x < 60 + r && z > -90 - r && z < -60 + r, lake = (x, z) => Math.abs(x - 170) < 90 && Math.abs(z - 170) < 90;
let lifted = 0;
const world = { ground: (x, z) => ground(x, z) + lifted, bridge: () => -Infinity, fits: (x, y, z, r) => !house(x, z, r) };
const trees = Array.from({ length: 160 }, (_, i) => ({ x: -320 + (i % 16) * 14, z: -160 + Math.floor(i / 16) * 30 }));
const things = { clear: (x, z, half = 0) => trees.every((t) => Math.hypot(t.x - x, t.z - z) > 1.2 + half), treesNear: (x, z, far) => trees.filter((t) => Math.hypot(t.x - x, t.z - z) < far) };
const land = { green: [], water: [square(170, 170, 90)], land: [], islands: [], inland: true };
const uniforms = (night) => Object.fromEntries(["uSun", "uBeam", "uShade", "uHorizon", "uStorm", "uFar", "uNight"].map((k) => [k, { value: k === "uNight" ? night : 1 }]));
async function here(kinds, { night = 0, small = false, light = uniforms(night), /** Seconds until the files arrive. */ late = 0 } = {}) {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000), scene = new THREE.Scene(), asked = []; let bring; const arrived = new Promise((r) => { bring = r; }), life = beastsOf(scene, world, { edge: (x) => Math.abs(x) - 4 }, things, light, land, 1500, small, kinds, "", async (url) => { asked.push(url); await arrived; return read(url.slice(0, -4)); });
  const me = { x: 12, y: ground(12, 0), z: 0 }, on = () => life.herds.filter((h) => h.on);
  const run = (seconds, each, { speed = 0, others } = {}) => { for (let i = 0; i < seconds * 20; i++) { camera.position.set(me.x, me.y + 2, me.z); camera.updateMatrixWorld(); life.follow(1 / 20, me, speed, camera, others); each?.(on(), i); } return on(); };
  run(0.1 + late); bring();
  // Each file asks for the next.
  for (let i = 0; i < kinds.length * 4 + 4; i++) await new Promise((r) => setImmediate(r));
  return { life, scene, me, run, asked };
}
/** How many animals are drawn when somebody looks in each of the four directions. Their shadows don't count. */
function looks(life, me, scene) {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000); camera.position.set(me.x, me.y + 2, me.z);
  return [0, 1, 2, 3].map((i) => { camera.rotation.set(0, (i * Math.PI) / 2, 0); camera.updateMatrixWorld(); life.follow(0.001, me, 0, camera); let n = 0; scene.traverse((o) => { if (o.isInstancedMesh && o.visible && o.geometry.type !== "PlaneGeometry") n += o.count; }); return n; });
}
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), nearest = (h, p) => Math.min(...h.all.map((b) => gap(b, p)));

test("every animal has a small file that fits what the engine knows", () => {
  const files = readdirSync(folder).map((f) => f.replace(".bin", ""));
  assert.deepEqual(files.sort(), Object.keys(WAYS).sort());
  for (const kind of files) {
    const { build: b, near, far } = read(kind), { position, aMove } = near.attributes;
    // Smaller ones are hard to find. A monitor is low, but longer than a person.
    assert.ok((b.high >= 0.4 || kind === "water-monitor") && b.high < 2.8, `${kind} is too small to find`); assert.ok(readFileSync(`${folder}${kind}.bin`).length < 60_000, `${kind} is too large`);
    assert.ok(far.index.count < 700 * 3 && near.index.count < 4100 * 3, kind);
    for (const g of [near, far]) { let top = 0; for (const i of g.index.array) top = Math.max(top, i); assert.ok(top < g.attributes.position.count, kind); }
    // A long tail may hang lower, and the shader keeps it above the ground.
    let low = Infinity; for (let i = 0; i < position.count; i++) { const limb = aMove.array[i * 4 + 3]; assert.ok(limb <= 8, kind); if (limb !== 6) low = Math.min(low, position.getY(i) * b.unit); }
    assert.ok(Math.abs(low) < 0.06 * b.high + 0.01, `${kind} doesn't stand on the ground: ${low}`);
  }
});
test("every file was made again after the last change to how animals are built", () => {
  // 51 files once kept older numbers, and those animals grazed with their mouths in the air.
  for (const kind of Object.keys(WAYS)) {
    const now = JSON.parse(JSON.stringify(aboutOf(KINDS[kind]()))), { build: b } = read(kind);
    for (const [k, v] of Object.entries(now)) assert.deepEqual(b[k], v, `${kind} has an old ${k}. Run "node site/scripts/art/beasts.mjs ${kind}"`);
    assert.equal(b.graze.length, 3, kind);
  }
});
test("each park lists kinds that we draw, with a page for each", () => {
  assert.ok(parks.length);
  for (const [id, p] of parks) { assert.deepEqual(checkAnimals(p.animals), [], id); }
  // Besides bears and cats, a park shows something that people meet at once, if it lists any.
  for (const [id, p] of parks) if (p.animals.some((a) => !WAYS[a.kind].hunter)) assert.ok(p.animals.slice(0, 3).some((a) => !WAYS[a.kind].hunter), id);
});
test("the check names what is wrong with a park's animals", () => {
  const good = { kind: "elk", source: "https://www.nps.gov/yose/", checked: "2026-12-31" };
  const five = ["elk", "moose", "wolf", "bighorn", "lynx"].map((kind) => ({ ...good, kind })), others = five.filter((a) => a.kind !== good.kind).slice(0, 4);
  assert.deepEqual(checkAnimals(five), []); assert.deepEqual(checkAnimals([good]), [], "one kind is enough");
  for (const bad of [null, [], [...others, { ...good, kind: "unicorn" }], [...others, { ...good, kind: "toString" }], [...others, good, good], [...others, { ...good, source: "a book" }], [...others, { ...good, checked: "soon" }]]) assert.ok(checkAnimals(bad).length, JSON.stringify(bad));
});
test("cats and bears live alone, wolves in packs and gaurs in herds", () => {
  for (const k of ["tiger", "mountain-lion", "snow-leopard", "lynx", "bobcat", "grizzly"]) assert.deepEqual(WAYS[k].many, [1, 1], k);
  for (const k of ["wolf", "dhole"]) assert.ok(WAYS[k].way === "pack" && WAYS[k].many[0] >= 4, k);
  for (const k of ["elk", "gaur", "chital", "reindeer", "chamois"]) assert.ok(WAYS[k].way === "herd" && WAYS[k].many[0] >= 5, k);
});
test("a foot that stands doesn't slide", () => {
  for (const run of [0, 1]) { const back = 2 * Math.sin(SWING[run]) * 0.8; assert.ok(Math.abs(back - stride(0.8, run) * DOWN[run]) < 1e-9); }
});
test("steps fit the way, also when a small animal runs", async () => {
  // Foxes and gazelles take seven steps a second or more, and once they were held at five.
  for (const kind of ["red-fox", "dorcas-gazelle", "coyote", "elk"]) {
    const { build } = read(kind); let way = 0, steps = 0;
    for (let k = 0; k < 40 && way < 30; k++) {
      const { run, me } = await here([kind]), h = run(20).find((h) => h.kind === kind), b = h?.all[0]; if (!b) continue;
      const long = stride(build.legs[1][0][0] * build.high * b.size, 1), a = Math.random() * 6.3; let last = { x: b.x, z: b.z, step: b.step };
      Object.assign(me, { x: b.x + Math.cos(a) * 4, z: b.z + Math.sin(a) * 4 }); me.y = ground(me.x, me.z);
      run(8, () => { if (b.speed > h.way.run * 0.6) { way += gap(b, last); steps += (b.step - last.step) * long; } last = { x: b.x, z: b.z, step: b.step }; }, { speed: 6 });
    }
    assert.ok(way >= 30, `${kind} ran only ${way} m`); assert.ok(Math.abs(steps - way) < way * 0.06, `${kind}: its steps cover ${steps} m of ${way}`);
  }
});
test("a park whose animals this viewer doesn't know stays empty", async () => {
  for (const kinds of [["unicorn"], []]) { const { run } = await here(kinds); assert.deepEqual(run(3), []); }
});
test("resting animals follow the ground when it changes", async () => {
  const { run } = await here(["elk", "gaur"]); run(20);
  try { lifted = 6; for (const h of run(5)) for (const b of h.all) assert.ok(Math.abs(b.y - ground(b.x, b.z) - 6) < 0.3, `${h.kind} at ${b.y}`); } finally { lifted = 0; }
});
for (const [id, kinds] of [...parks.map(([id, p]) => [id, p.animals.map((a) => a.kind)]), ["a cold valley", ["elk", "bighorn", "grizzly", "black-bear", "moose", "wolf"]], ["a coast", ["fur-seal", "tawaki", "takahe", "red-deer", "chamois"]], ["a jungle", ["elephant", "sambar", "macaque", "dhole", "gaur", "muntjac", "asian-black-bear"]], ["a moor", ["exmoor-pony", "red-deer", "roe-deer", "red-fox", "muntjac"]]]) {
  test(`${id}: groups of the right size, never more than ${MOST}, on open ground and away from each other`, async () => {
    const { run, life, me, scene } = await here(kinds), seen = new Set();
    let most = 0;
    run(150, (on, i) => {
      if (i % 5) return;
      const n = on.reduce((s, h) => s + h.all.length, 0); most = Math.max(most, n); assert.ok(n <= MOST, `${n} animals`);
      for (const h of on) {
        seen.add(h.kind); assert.ok(h.all.length <= h.way.many[1], h.kind);
        for (const b of h.all) {
          assert.ok([b.x, b.y, b.z, b.yaw, b.step, b.down, b.look, b.lie, b.sit, b.speed].every(Number.isFinite), h.kind);
          assert.ok(Math.abs(b.x) > 5, `${h.kind} on the street`); assert.ok(!house(b.x, b.z), `${h.kind} in the house`); assert.ok(!lake(b.x, b.z), `${h.kind} in the lake`); assert.ok(Math.abs(b.y - ground(b.x, b.z)) < 0.01);
        }
      }
      for (const h of on) if (h.way.hunter) for (const b of h.all) assert.ok(!house(b.x, b.z, 20), `${h.kind} beside the house`);
      for (const h of on) if (h.way.hunter) for (const o of on) if (!o.way.hunter) for (const b of h.all) assert.ok(nearest(o, b) > 25, `${h.kind} among ${o.kind}`);
    });
    assert.deepEqual([...seen].sort(), [...kinds].sort(), "some kinds never came");
    assert.ok(most > 12);
    assert.ok(looks(life, me, scene).some((n) => n > 0), "none is drawn");
  });
}
test("one kind is enough, also when it is a hunter", async () => {
  for (const kind of ["elk", "tiger"]) {
    const { run, life, me, scene } = await here([kind]), seen = new Set(); run(150, (on) => { for (const h of on) seen.add(h.kind); });
    assert.deepEqual([...seen], [kind]); assert.ok(looks(life, me, scene).some((n) => n > 0), `no ${kind} is drawn`);
  }
});
test("the first group stands close by, where no ridge hides it", async () => {
  for (let k = 0; k < 6; k++) {
    const { run, me } = await here(["elk"]); let first; for (let i = 0; i < 40 && !first; i++) first = run(0.5)[0];
    const b = first.all[0], eye = me.y + 1.7; assert.ok(gap(first, me) < 110, `${gap(first, me)} m away`);
    for (let t = 0.1; t < 0.95; t += 0.08) assert.ok(ground(me.x + (b.x - me.x) * t, me.z + (b.z - me.z) * t) < eye + (b.y + 1 - eye) * t, "behind a ridge");
  }
});
test("the first group is close by, also when its file comes late", async () => {
  // The time to choose a place close by once ran out before a slow connection had brought the file.
  for (const late of [0, 60]) {
    let met = 0;
    for (let i = 0; i < 24; i++) { const { run, me } = await here(["tiger", "elk", "moose"], { late }); if (run(12).some((h) => !h.way.hunter && nearest(h, me) < 60 && h.all.some((b) => b.z < 0))) met++; }
    assert.ok(met >= 23, `${late} s: only ${met} of 24`);
  }
});
test("a phone gets fewer", async () => { const { run } = await here(["elk", "chital", "reindeer", "chamois", "gaur"], { small: true }); run(60, (on) => assert.ok(on.reduce((s, h) => s + h.all.length, 0) <= FEW)); });
test("a herd runs from somebody who walks up to it, looks back and eats again", async () => {
  const { run, me } = await here(["elk"]), h = run(20)[0], b = h.all[0];
  Object.assign(me, { x: b.x + 15, z: b.z }); me.y = ground(me.x, me.z);
  let fastest = 0; run(12, () => { for (const o of h.all) fastest = Math.max(fastest, o.speed); }, { speed: 1.5 });
  assert.ok(fastest > 5, `only ${fastest} m/s`); assert.ok(nearest(h, me) > WAYS.elk.shy * 0.8, "still there");
  let eats = false; run(50, () => { eats ||= h.on && h.all.some((o) => o.does === "eat" && o.down > 0.9); }); assert.ok(eats, "nobody eats");
});
test("nobody hunts: a tiger never runs at others, and goes away from them", async () => {
  const { run } = await here(["chital", "tiger"]); let met = false;
  run(400, (on) => { const cat = on.find((h) => h.way.hunter), prey = on.filter((h) => !h.way.hunter); if (!cat) return; assert.ok(cat.all[0].speed <= WAYS.tiger.walk * 1.7, "it runs"); for (const p of prey) { met = true; assert.ok(gap(cat, p) > CLOSE * 0.55); } });
  assert.ok(met && APART > CLOSE);
});
test("a few come to the water to drink, and most stay where they graze", async () => {
  const came = new Set(), left = new Set(); let shares = [], faces = 0;
  for (let k = 0; k < 2; k++) {
    const { run, me } = await here(["elk", "gaur", "sambar", "sika-deer", "tiger"]); Object.assign(me, { x: 70, y: ground(70, 40), z: 40 });
    let now = 0, all = 0;
    run(420, (on, i) => {
      if (i % 20) return;
      const there = on.filter((h) => h.drink); now += there.length; all += on.length;
      assert.ok(there.length <= Math.max(1, Math.ceil(on.length / TURNS)), `${there.length} of ${on.length} groups at the water`);
      assert.equal(new Set(there.map((h) => h.drink)).size, there.length, "two groups at one spot");
      for (const h of came) if (h.on && !h.drink) left.add(h);
      for (const h of there) for (const b of h.all) {
        assert.ok(!lake(b.x, b.z), `${h.kind} in the lake`);
        // The mouth is in front of the feet, at the water, and no longer over the meadow.
        if (b.does === "drink" && b.down > 0.95) { came.add(h); const reach = 1.3 * read(h.kind).build.high * b.size; assert.ok(lake(b.x - Math.sin(b.yaw) * reach, b.z - Math.cos(b.yaw) * reach), `${h.kind} drinks on dry land`); faces++; }
      }
    });
    shares.push(now / all);
  }
  assert.ok(came.size, "nobody drinks"); assert.ok(left.size, "nobody goes back");
  assert.ok(faces > 50 && shares.every((s) => s < 0.35), `${shares}`);
});
test("when it gets dark, those at the water leave it before they sleep", async () => {
  const light = uniforms(0), { run, me, life } = await here(["rhea", "guanaco"], { light }); Object.assign(me, { x: 70, y: ground(70, 40), z: 40 });
  let at; for (let i = 0; i < 400 && !at; i++) { run(1); if (i % 60 === 20) for (const h of life.herds) h.thirst = 0; at = life.herds.find((h) => h.on && h.drink && h.mood === "calm" && h.way.out === "day"); }
  assert.ok(at, "nobody came"); light.uNight.value = 1; run(150); assert.ok(!at.on || !at.drink, "it sleeps at the water");
});
test("without water, nobody looks for it", async () => {
  const dry = land.water; land.water = [];
  try { const { life, run } = await here(["elk", "chamois"]); run(60, (on) => assert.ok(on.every((h) => !h.drink))); assert.equal(life.banks.length, 0); } finally { land.water = dry; }
});
test("animals of the night sleep by day, and the others by night", async () => {
  for (const night of [0, 1]) { const { run } = await here(["macaque", "wild-boar"], { night }); run(140); const on = run(1), rest = (k) => on.filter((h) => h.kind === k).flatMap((h) => h.all).filter((b) => b.does === "rest").length; const [up, down] = night ? ["wild-boar", "macaque"] : ["macaque", "wild-boar"]; assert.ok(rest(down) > 0, `${down} are up`); const all = on.filter((h) => h.kind === up).flatMap((h) => h.all).length; assert.ok(rest(up) < all, `all ${up} sleep`); }
});
test("groups that are left behind turn up farther on", async () => {
  const { run, me } = await here(["elk", "mule-deer", "red-fox"]); run(30);
  Object.assign(me, { x: -800, z: 600 }); me.y = ground(me.x, me.z);
  assert.ok(run(60).length && run(1).every((h) => gap(h, me) < 800));
});
test("nothing is asked for before somebody roams in a park, and switching off hides and frees them all", async () => {
  const before = []; beastsOf(new THREE.Scene(), world, { edge: () => 99 }, things, uniforms(0), land, 1500, false, ["elk"], "", async (url) => { before.push(url); return read("elk"); });
  assert.deepEqual(before, []);
  const { life, scene, run, asked } = await here(["elk", "wolf"]); run(20); assert.deepEqual(asked, ["elk.bin", "wolf.bin"]);
  life.clear(); assert.ok(life.herds.every((h) => !h.on)); scene.traverse((o) => { if (o.isInstancedMesh) assert.ok(!o.visible); });
  const parts = new Set(); scene.traverse((o) => { if (o.isInstancedMesh) parts.add(o.geometry).add(o.material); });
  const all = parts.size; for (const p of parts) p.addEventListener("dispose", () => parts.delete(p));
  life.dispose(); assert.equal(scene.children.length, 0); assert.ok(all >= 7); assert.equal(parts.size, 0, "something stays in memory");
});
test("switching off while the files load stops the rest", async () => {
  const asked = [], life = beastsOf(new THREE.Scene(), world, { edge: () => 99 }, things, uniforms(0), land, 1500, false, ["elk", "gaur", "moose"], "", async (url) => { asked.push(url); return read("elk"); });
  life.follow(0.05, { x: 0, y: 0, z: 0 }, 0, new THREE.PerspectiveCamera()); life.dispose();
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.deepEqual(asked, ["elk.bin"]);
});
test("an animal's file is compressed, and read while it arrives", async () => {
  const kept = globalThis.fetch, file = readFileSync(`${folder}elk.bin`);
  try {
    globalThis.fetch = async () => new Response(file); const { build, near } = await shapeFrom("elk.bin"); assert.equal(build.high, read("elk").build.high); assert.ok(near.index.count > 3000);
    globalThis.fetch = async () => new Response("", { status: 404 }); await assert.rejects(shapeFrom("unicorn.bin"), /404/);
  } finally { globalThis.fetch = kept; }
});
test("only the animals in view are drawn", async () => {
  const { life, scene, me, run } = await here(["elk", "chital", "chamois"]); run(40);
  const views = looks(life, me, scene), alive = life.herds.filter((h) => h.on).flatMap((h) => h.all).length;
  assert.ok(views.some((n) => n > 0) && views.every((n) => n < alive), `${views} of ${alive}`);
});
