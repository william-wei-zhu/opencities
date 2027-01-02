import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { groundsOf, withGrounds } from "../scripts/art/football-grounds.mjs";
import { freshGrounds, sunken, underDecks } from "../scripts/art/salta-fixes.mjs";

const scene = JSON.parse(readFileSync(new URL("../../places/ar/salta/scene.json", import.meta.url), "utf8"));
const heights = ({ steps }) => { let sum = 0; return steps.map((s) => (sum += s)); };
/** Flat ground of 5 m with one corner of 8 m, on squares of 16 m. */
const hill = () => { let before = 0; return { half: 80, across: 11, low: 0, steps: Array.from({ length: 121 }, (_, k) => { const v = k === 60 ? 80 : 50, s = v - before; before = v; return s; }) }; };

test("the ground goes down where it buried a bridge, and only there", () => {
  const old = { hills: hill(), decks: [[8, -60, 0, 12, 60, 0, 12]] };
  assert.equal(sunken(old).length, 1);
  const now = underDecks(old), was = heights(old.hills), up = heights(now.hills);
  assert.equal(sunken(now).length, 0);
  assert.deepEqual(up.flatMap((v, k) => (v === was[k] ? [] : [k])), [60]);
  assert.ok(up[60] < was[60] && up[60] > 50);
  assert.deepEqual(underDecks(now), now);
});
test("a bridge over the ground changes nothing", () => {
  const old = { hills: hill(), decks: [[8, -60, 0, 20, 60, 0, 20]] };
  assert.deepEqual(underDecks(old), old);
});
test("no ground in Salta covers a bridge", () => {
  assert.deepEqual(sunken(scene).map((d) => d.deck), []);
});

test("a ground that the map already has as a building doesn't keep the others off the map, and doing it again changes nothing", () => {
  const center = [-24.8, -65.42], grounds = groundsOf("./salta-grounds.json", "Salta", center), ids = grounds.map((g) => g.id), home = (x) => [`w${x}`, 6, x, 9000, x + 20, 9000, x + 20, 9020, x, 9020];
  const old = { buildings: [home(1), home(101), ["w905796272", 5, 0, 0, 9, 0, 9, 9], home(201), ["", 7, 300, 9000, 320, 9000, 320, 9020]], joinedFrom: 4, parts: [], stadiums: [] };
  const once = withGrounds(freshGrounds(old, ids), {}, center, grounds), again = withGrounds(freshGrounds(once.scene, ids), once.facts, center, grounds);
  for (const id of ids) assert.equal(once.scene.buildings.filter((b) => b[0] === id).length, 1, id);
  assert.deepEqual(once.scene.gone, [2]);
  assert.equal(once.scene.buildings[once.scene.joinedFrom - once.scene.gone.length][0], "");
  assert.deepEqual(again.scene, once.scene);
});
test("every sports ground of Salta is one building on the map", () => {
  const { grounds } = JSON.parse(readFileSync(new URL("../scripts/art/salta-grounds.json", import.meta.url), "utf8"));
  assert.deepEqual(grounds.map((g) => scene.buildings.filter((b) => b[0] === g.id).length), grounds.map(() => 1));
});
test("San Francisco Church isn't called a nunnery or another saint's church", () => {
  const { landmarks } = JSON.parse(readFileSync(new URL("../../places/ar/salta/place.json", import.meta.url), "utf8")), { names } = landmarks.find((l) => l.id === "w626789522");
  assert.equal(names.zh, "圣方济各教堂");
  assert.equal(names.id, "Gereja San Francisco");
});
