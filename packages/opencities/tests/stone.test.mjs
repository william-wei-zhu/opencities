import assert from "node:assert/strict";
import { test } from "node:test";
import { oldStone } from "../src/builder/cities/gb-glasgow.mjs";
import { folds, roofRow } from "../src/builder/mansard.mjs";
import { paintStone, stonesOf } from "../src/builder/stone.mjs";

const CENTER = [55.86, -4.26], KX = 111320 * Math.cos((CENTER[0] * Math.PI) / 180), spot = (x, y) => [CENTER[0] + y / 111320, CENTER[1] + x / KX];
/** A tenement of 14 by 14 m whose southwest corner is at x and y meters. */
const house = (id, x, y, { size = 14, ...tags } = {}, official = { eaves: 14, rise: 3 }) => ({ id, tags: { building: "apartments", ...tags }, official: { ...official }, geometry: [[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]].map(([a, b]) => { const [lat, lon] = spot(a, b); return { lat, lon }; }) });
const stones = (buildings, listed, known) => stonesOf(buildings, listed, CENTER, oldStone, ["blond", "red"], known);

test("a listed building has its own stone, and passes it to the row it stands in", () => {
  const row = [house(1, 0, 0), house(2, 14, 0), house(3, 28, 0)], got = stones(row, [["red", true, [spot(7, -4)]], ["blond", true, [spot(200, 7)]]]);
  assert.deepEqual(row.map((b) => got.get(b)), ["red", "red", "red"]);
});

test("a tenement by itself follows the listed ones close by, and a new block doesn't", () => {
  const old = house(1, 60, 0), flats = house(2, 100, 0, { "building:levels": "5" }), dated = house(3, 140, 0, { start_date: "1998" }), got = stones([old, flats, dated], [["red", true, [spot(30, 0)]]]);
  assert.equal(got.get(old), "red");
  assert.equal(got.has(flats) || got.has(dated), false);
});

test("painted stone stays on the listed building", () => {
  const row = [house(1, 0, 0), house(2, 14, 0)], got = stones(row, [["painted", true, [spot(7, 7)]]]);
  assert.deepEqual(row.map((b) => got.get(b)), ["painted", undefined]);
});

test("a photo wins over the guess", () => {
  const one = house(1, 60, 0), got = stones([one], [["red", true, [spot(30, 0)]]], { 1: "blond" });
  assert.equal(got.get(one), "blond");
});

test("walls get their stone and roofs get slate, but the map's own colors stay", () => {
  const plain = house(1, 0, 0), own = house(2, 14, 0, { "building:colour": "#123456" }), wing = { id: 100, tags: {} }, stone = new Map([[plain, "red"], [own, "red"]]);
  assert.equal(paintStone([plain, own], stone, { red: ["#a06252"] }, ["#575d63"], [wing]), 1);
  assert.deepEqual([plain.tags["building:colour"], plain.tags["roof:colour"], plain.official.walls, plain.official.color], ["#a06252", "#575d63", "#a06252", "#575d63"]);
  assert.equal(own.tags["building:colour"], "#123456");
  assert.equal(wing.tags["building:colour"], "#a06252");
});

test("a measured roof is lower where its slopes would run into each other", () => {
  const plain = [[0, 0], [60, 0], [60, 60], [0, 60]], bays = [...Array(6)].flatMap((_, i) => [[i * 10, 0], [i * 10 + 5, 0], [i * 10 + 5, 6], [i * 10 + 10, 6]]), wavy = [...bays, [60, 60], [0, 60]];
  assert.deepEqual([folds(plain, 0, 9), folds(wavy, 0, 9), folds(wavy, 0, 1)], [false, true, false]);
  const roof = (ring) => roofRow({ ring, box: [0, 0, 60, 60], size: 900, typical: true, how: 2, height: 20, official: { eaves: 20, rise: 9, shape: 5, color: "" } }, () => 0, 0.5);
  assert.deepEqual(roof(plain).slice(0, 4), [58, 0, 5, 18]);
  assert.ok(roof(wavy)[0] < 58);
});
