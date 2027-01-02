import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mtr } from "../src/builder/mtr.mjs";
import { footingOf, platformOf, topOf } from "../src/engine/footing.ts";
import { alignMtrPlatforms } from "../src/engine/mtr-platforms.ts";
import { mtrPiers, mtrPlatforms, mtrStations } from "../src/engine/mtr-stations.ts";
import { buildRails, deltas, lineOf } from "../src/engine/rails.ts";

const read = (file) => JSON.parse(readFileSync(new URL(`../../../places/hk/hong-kong/${file}.json`, import.meta.url), "utf8"));
const rails = read("rails"), { center } = read("place");
const aligned = alignMtrPlatforms(rails, center);

async function railway(t, id = "hk/hong-kong", sTrain = true) {
  // Use the builder's three-car stock even on the older map with generic six-car trains.
  const { fleet: stock, cars, long, coach, nose } = mtr({
    route: "subway", network: "港鐵 MTR", operator: "香港鐵路有限公司 MTR Corporation", ref: "SIL", wikidata: "Q2041013",
  });
  const fleet = sTrain ? stock : undefined;
  const west = { cars, speed: 17 }, east = { cars: ["cab", "-mid", "-cab"], speed: 17 };
  const tracks = rails.tracks.filter((t) => lineOf(t, 1).some((p) => Math.hypot(p.x + 50, p.z - 4466) < 90));
  const made = await buildRails({
    ...rails, tracks, of: undefined, masts: [],
    cars: { cab: { ...coach, fleet, long: long[0], nose }, mid: { ...coach, fleet, long: long[1] } },
    trains: { west, east }, trips: [[6, "west", 190], [7, "east", 41]],
  }, () => 0, { defines: {}, uniforms: {} }, async () => {}, "hk", undefined, { id, center, roads: [] });
  t.after(() => made.dispose());
  return { made, west, east };
}

test("buildRails refits the island only for S-Trains in Hong Kong", async (t) => {
  for (const [id, stock] of [["other", true], ["hk/hong-kong", false]]) {
    const { made } = await railway(t, id, stock);
    for (const deck of [20, 21]) assert.deepEqual(made.footing.platform(deck).ring, lineOf(rails.platforms[deck]));
  }
});

test("every S-Train doorway at Wong Chuk Hang lands on its own half of the island", async (t) => {
  const { made, west, east } = await railway(t);
  const { boarding, footing } = made;
  const piers = mtrPiers(aligned, center, footing);
  t.after(piers.dispose);
  const clear = (p) => !piers.push({ ...p }, 0.35, 1.8);
  // Mid-dwell on the rebuilt timetable; the eastbound middle car runs backwards.
  for (const [clock, deck, first, train] of [[560, 21, 0, west], [272, 20, 3, east]]) {
    made.clock(clock);
    for (const [i, kind] of train.cars.entries()) {
      const car = boarding.coaches[first + i];
      // Westbound the remaining stations are hidden. Eastbound riders can reach Ocean Park.
      assert.equal(car.lastStop, train === west);
      assert.equal(car.doors.length, 5);
      for (const [j, door] of car.doors.entries()) {
        assert.equal(door.side, kind.startsWith("-") ? 1 : -1);
        assert.equal(door.ahead, (j - 2) * (2 * car.long * 0.18));
        const { x, y, z } = door.landing;
        assert.equal(topOf(footing.platform(deck), x, z), y);
        assert.equal(footing.deck(x, y, z), y);
        assert.ok(clear(door.landing));
        const entry = boarding.near(door.landing, 6000, clear);
        if (train === west) assert.equal(entry, null);
        else assert.equal(entry?.door, door);
      }
    }
  }
});

test("westbound riders can get off at Wong Chuk Hang before the subway disappears underground", async (t) => {
  const { made } = await railway(t);
  const { boarding, footing } = made;
  made.clock(473); // Ocean Park
  const p = { ...boarding.coaches[1].doors[0].landing };
  const ride = boarding.board(p, 6000, () => true);
  assert.ok(ride);
  while (made.clock() < 560) {
    made.update(0.25);
    assert.notEqual(ride.along(boarding.coaches), null);
  }
  const exit = ride.exit();
  assert.ok(exit);
  ride.leave(exit);
  assert.equal(footing.standingOn(p), footing.platform(21));
});

test("the two name piers stop walkers on the island but leave both sides and the center crossing clear", (t) => {
  const footing = footingOf(aligned), piers = mtrPiers(aligned, center, footing);
  t.after(piers.dispose);
  for (const [x, z] of [[-58.34, 4466.778], [-43.56, 4463.281]]) {
    const p = { x, z, y: footing.deck(x, 16, z) };
    assert.ok(piers.push(p, 0.35, 1.8));
    assert.ok(!piers.push(p, 0.35, 1.8));
    assert.ok(!piers.push({ x, y: 9, z }, 0.35, 1.8));
    assert.ok(!piers.push({ x, y: 25, z }, 0.35, 1.8));
    for (const sign of [-1, 1]) {
      const deck = footing.platform(sign < 0 ? 20 : 21);
      for (let u = -2; u <= 2; u += 0.25) {
        const along = x + u, across = z - 0.235 * u + 1.25 * sign;
        const y = topOf(deck, along, across);
        assert.notEqual(y, null);
        assert.ok(!piers.push({ x: along, y, z: across }, 0.35, 1.8));
      }
    }
  }
  for (let z = 4462; z <= 4468; z += 0.25) {
    const y = footing.deck(-51, 16, z);
    assert.ok(Number.isFinite(y) && !piers.push({ x: -51, y, z }, 0.35, 1.8));
  }
  const ring = lineOf(aligned.platforms[20]);
  ring[1].y += 0.1;
  for (const input of [
    { ...aligned, routes: aligned.routes.filter((_, i) => i !== 6) },
    { ...aligned, routes: [...aligned.routes, aligned.routes[7]] },
    { ...aligned, platforms: aligned.platforms.with(20, deltas(ring)) },
  ]) assert.equal(mtrPiers(input, center, footingOf(input)), undefined);
});

test("Ocean Park puts both name boards over the back of their own decks, away from the doors", (t) => {
  const labels = [], ctx = {
    save() {}, restore() {}, scale() {}, translate() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {},
    measureText: (text) => ({ width: text.length * 16 }),
    fillText(text) { labels.push(text); },
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const footing = footingOf(aligned), signs = mtrPlatforms(aligned, center, footing);
  t.after(signs.dispose);
  assert.deepEqual(labels, ["海洋公園", "Ocean Park"]);
  const [{ calls }] = mtrStations(aligned, center, footing);
  const { position } = signs.group.children[0].geometry.attributes;
  const decks = new Set();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const call = calls.find(({ deck }) => topOf(footing.platform(deck), x, z) !== null);
    assert.ok(call);
    assert.ok((x - call.x) * call.dz - (z - call.z) * call.dx > 2, "clear of the walking lane");
    const above = position.getY(i) - topOf(footing.platform(call.deck), x, z);
    assert.ok(above > -0.01);
    if (above < 0.01) decks.add(call.deck);
  }
  assert.deepEqual(decks, new Set([18, 19]));
});

test("one cream MTR nameplate serves both piers and repaints with the local Chinese face", async (t) => {
  const fields = [], labels = [], fonts = new Set();
  const ctx = {
    save() {}, restore() {}, scale() {},
    measureText: (text) => ({ width: text.length * 16 }),
    fillRect() { fields.push(this.fillStyle); },
    fillText(text, x, y) { labels.push({ text, y, color: this.fillStyle, font: this.font }); },
  };
  globalThis.document = { fonts, createElement: () => ({ getContext: () => ctx }) };
  globalThis.FontFace = class {
    constructor(family, url) { this.url = url; }
    async load() { return this; }
  };
  t.after(() => { delete globalThis.document; delete globalThis.FontFace; });
  const piers = mtrPiers(aligned, center, footingOf(aligned), "https://example.org/local/");
  t.after(piers.dispose);
  assert.deepEqual(fields, ["#EFE9DB"]);
  assert.deepEqual(labels.map(({ text, color }) => [text, color]), [["黃竹坑", "#111"], ["Wong Chuk Hang", "#111"]]);
  assert.ok(labels[0].y < labels[1].y);
  assert.match(labels[0].font, /MetroSong TC/);
  const [mesh] = piers.group.children, texture = mesh.material.map, version = texture.version;
  assert.equal(mesh.count, 2);
  await new Promise(setImmediate);
  assert.deepEqual([...fonts].map((f) => f.url), ['url("https://example.org/local/MetroSongTC-Medium.woff2")']);
  assert.ok(texture.version > version);
  assert.deepEqual(labels.slice(2), labels.slice(0, 2));
});

test("the mapped seam stays continuous; tracks, stops and every other deck stay put", () => {
  assert.deepEqual(rails, read("rails"));
  assert.equal(aligned.tracks, rails.tracks);
  assert.equal(aligned.routes, rails.routes);
  assert.deepEqual(rails.platforms.flatMap((p, i) => aligned.platforms[i] === p ? [] : [i]), [20, 21]);
  const [north, south] = aligned.platforms.slice(20, 22).map(platformOf);
  const seam = lineOf(rails.platforms[20]).slice(0, 4);
  for (let i = 1; i < seam.length; i++) {
    const a = seam[i - 1], b = seam[i];
    for (let j = 0; j <= 10; j++) {
      const x = a.x + (b.x - a.x) * j / 10, z = a.z + (b.z - a.z) * j / 10;
      for (const half of [north, south]) assert.ok(Math.abs(topOf(half, x, z) - (a.y + (b.y - a.y) * j / 10)) < 1e-6);
    }
  }
  const reversed = { ...rails, platforms: rails.platforms.toReversed(), routes: rails.routes.toReversed() };
  assert.deepEqual(alignMtrPlatforms(reversed, center).platforms.toReversed(), aligned.platforms);
  assert.deepEqual(mtrStations(aligned, center).flatMap((s) => s.calls.map((c) => c.deck)), [19, 18, 21, 20]);
  assert.equal(alignMtrPlatforms(aligned, center), aligned);
});

test("unpaired, ambiguous, disconnected or wrong-level geometry leaves both halves alone", () => {
  const change = (i, y) => {
    const ring = lineOf(rails.platforms[20]);
    ring[i].y += y;
    return rails.platforms.with(20, deltas(ring));
  };
  for (const input of [
    { ...rails, routes: rails.routes.filter((_, i) => i !== 6) },
    { ...rails, routes: [...rails.routes, rails.routes[7]] },
    { ...rails, tracks: [...rails.tracks, ...rails.tracks] },
    { ...rails, platforms: [...rails.platforms, rails.platforms[21]] },
    { ...rails, platforms: change(1, 0.1) },
    { ...rails, platforms: change(4, 0.8) },
  ]) assert.equal(alignMtrPlatforms(input, center), input);
  assert.equal(alignMtrPlatforms(rails, [0, 0]), rails);
});
