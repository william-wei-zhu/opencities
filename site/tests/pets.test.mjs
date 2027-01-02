import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { KINDS } from "../../packages/opencities/src/engine/explore/pet-rules.ts";
import { LANGUAGES } from "../src/lib/language.ts";
import { calmIn } from "../scripts/calm.mjs";
import { builtBy, choiceIn, formFor, MOST, petsFrom, readPets } from "../src/lib/pets.ts";

const people = Array.from({ length: 12 }, (_, i) => `maker-${i}`);
const known = {
  places: [{ id: "gb/bath", kind: "city" }, { id: "us/boston", kind: "city" }, { id: "us/yosemite", kind: "park" }],
  added: [{ user: "Adder", places: { "gb/bath": { added: 1 }, "us/yosemite": { added: 1 } } }, { user: "Second", places: { "gb/bath": { added: 1 } } }],
  works: {
    "gb/bath/buildings/w1": { name: "Shop", id: "w1", size: 0, by: "Builder" }, "gb/bath/models/shop": { name: "The Shop", id: "w1", size: 50, by: "builder" }, "gb/bath/buildings/w2": { name: "Hall", id: "w2", size: 90, by: "Builder" },
    "gb/bath/buildings/w3": { name: "Church", id: "w3", size: 9, by: "Builder", calm: true }, "gb/bath/buildings/w4": { name: "Brought", id: "w4", size: 9, by: "Builder", imported: true }, "gb/bath/bridges/b": { name: "Bridge", id: "w5", size: 1, by: "Builder" },
    "us/yosemite/buildings/w6": { name: "Lodge", id: "w6", size: 1, by: "Builder" }, "us/boston/buildings/w7": { name: "Tower", id: "w7", size: 1, by: "Builder" },
    ...Object.fromEntries(people.map((by, i) => [`us/boston/buildings/w${20 + i}`, { name: by, id: `w${20 + i}`, size: 1, by }])),
  },
};
const body = (kind, place, on) => `### Pet\n\n${kind}\n\n### City\n\n${place}\n\n### Beside\n\n${on}`;
let number = 0;
const leaves = (login, kind, place, on, more = {}) => ({ number: ++number, body: body(kind, place, on), state: "closed", state_reason: "completed", user: { login, type: "User" }, ...more });
const now = (...issues) => petsFrom(issues, known);

test("somebody sees their own buildings in cities, once each, and nothing that they only brought or where no pet can stay", () => {
  const built = builtBy("BUILDER", known);
  assert.deepEqual(built.find((b) => b.id === "gb/bath"), { id: "gb/bath", start: false, buildings: [{ id: "w2", name: "Hall" }, { id: "w1", name: "The Shop" }] });
  assert.deepEqual(built.map((b) => b.id), ["gb/bath", "us/boston"]);
  assert.deepEqual(builtBy("adder", known), [{ id: "gb/bath", start: true, buildings: [] }]); assert.deepEqual(builtBy("stranger", known), []);
});

test("only a contributor has a pet, and only beside their own work", () => {
  assert.deepEqual(now(leaves("Builder", "duck", "bath", "w1")), { "gb/bath": [{ by: "Builder", kind: "duck", on: "w1" }] });
  for (const no of [leaves("Stranger", "duck", "bath", "w1"), leaves("Builder", "duck", "bath", "start"), leaves("Builder", "duck", "bath", "w3"), leaves("Builder", "duck", "bath", "w4"), leaves("Builder", "duck", "yosemite", "w6"), leaves("Builder", "horse", "bath", "w1"), leaves("Builder", "duck", "atlantis", "w1"), leaves("Builder", "duck", "bath", "w1", { user: { login: "Builder", type: "Bot" } }), leaves("Builder", "duck", "bath", "w1", { user: null }), leaves("Builder", "duck", "bath", "w1", { pull_request: {} })]) assert.deepEqual(now(no), {}, no.body);
});

test("each person has one in a city, and a new choice moves it", () => {
  const first = leaves("Builder", "duck", "bath", "w1"), moved = leaves("builder", "cat", "bath", "w2"), other = leaves("Builder", "pig", "boston", "w7");
  // GitHub may list them in any order.
  assert.deepEqual(now(other, moved, first), { "gb/bath": [{ by: "builder", kind: "cat", on: "w2" }], "us/boston": [{ by: "Builder", kind: "pig", on: "w7" }] });
  // A wrong choice later changes nothing.
  assert.equal(now(first, leaves("Builder", "cat", "bath", "w3"))["gb/bath"][0].kind, "duck");
});

test("its owner takes it home, and a maintainer takes it away", () => {
  const first = leaves("Builder", "duck", "bath", "w1");
  assert.deepEqual(now(first, leaves("Builder", "none", "bath", "start")), {});
  assert.deepEqual(now({ ...first, state_reason: "not_planned" }), {}); assert.deepEqual(now({ ...first, state_reason: "duplicate" }), {});
  assert.deepEqual(now({ ...first, state: "open", state_reason: null })["gb/bath"].length, 1);
  // One that was taken away before doesn't come back, and a new one may.
  assert.deepEqual(now(first, leaves("Builder", "cat", "bath", "w2", { state_reason: "not_planned" })), {});
  assert.equal(now({ ...first, state_reason: "not_planned" }, leaves("Builder", "cat", "bath", "w2"))["gb/bath"][0].kind, "cat");
});

test("a city has room for ten, and one where people come in", () => {
  const all = people.map((by, i) => leaves(by, "duck", "boston", `w${20 + i}`)), pets = now(...all)["us/boston"];
  assert.equal(MOST, 10); assert.deepEqual(pets.map((p) => p.by), people.slice(0, 10));
  // Somebody who is there can still move, and a free place goes to the next one who asks.
  assert.equal(now(...all, leaves(people[0], "cat", "boston", "w20"))["us/boston"][0].kind, "cat");
  assert.ok(now(...all, leaves(people[0], "none", "boston", "start"), leaves(people[11], "pig", "boston", "w31"))["us/boston"].some((p) => p.by === people[11]));
  const start = now(leaves("Adder", "duck", "bath", "start"), leaves("Second", "pig", "bath", "start"))["gb/bath"];
  assert.deepEqual(start, [{ by: "Adder", kind: "duck", on: "start" }]);
});

test("what people type into the form does no harm", () => {
  for (const text of [null, "", "hello", body("duck", "../secrets", "w1"), body("duck", "bath", "w1); alert(1)"), body("<b>", "bath", "w1"), body("duck", "bath", "_No response_")]) assert.equal(choiceIn(text), null);
  assert.deepEqual(choiceIn(body("Duck ", " BATH", "W1").replaceAll("\n", "\r\n")), { kind: "duck", place: "bath", on: "w1" });
  assert.deepEqual(now(leaves("Builder", "constructor", "bath", "w1")), {});
});

test("the page fills in the form that is on GitHub, and never names a country", () => {
  const form = readFileSync(new URL("../../.github/ISSUE_TEMPLATE/pet.yml", import.meta.url), "utf8"), url = new URL(formFor({ kind: "duck", place: "gb/bath", on: "w1", name: "Bath" })), q = url.searchParams;
  assert.match(form, /labels: \[pet\]/); for (const id of ["pet", "place", "beside"]) assert.match(form, new RegExp(`id: ${id}\\n`));
  const labels = [...form.matchAll(/label: (\w+)/g)].map((m) => m[1]); assert.deepEqual(labels, ["Pet", "City", "Beside"]);
  assert.deepEqual(choiceIn(labels.map((l, i) => `### ${l}\n\n${q.get(["pet", "place", "beside"][i])}`).join("\n\n")), { kind: "duck", place: "bath", on: "w1" });
  assert.equal(q.get("title"), "Pet: a duck in Bath"); assert.ok(!url.href.includes("gb"));
  const home = new URL(formFor({ kind: null, place: "gb/bath", on: "", name: "Bath" })).searchParams; assert.equal(home.get("pet"), "none"); assert.ok(home.get("beside"));
  for (const kind of KINDS) assert.ok(form.includes(kind), kind);
});

test("it reads every page of GitHub's list", async () => {
  const asked = [], all = Array.from({ length: 130 }, () => leaves("Stranger", "duck", "bath", "w1")); all.push(leaves("Builder", "duck", "bath", "w1"));
  const pets = await readPets(async (path) => { asked.push(path); const page = Number(new URLSearchParams(path.split("?")[1]).get("page")); return all.slice((page - 1) * 100, page * 100); }, known);
  assert.equal(asked.length, 2); assert.match(asked[0], /labels=pet&state=all/); assert.equal(pets["gb/bath"].length, 1);
  await assert.rejects(readPets(async () => all.slice(0, 100), known), /too many/, "half a list never replaces a whole one");
});

test("no pet stays at a private home, a bridge or where people pray, whichever of a building's files says so", () => {
  const place = { private: ["w1"], landmarks: [{ id: "w2", shape: [] }, { id: "w3" }] }, facts = { w4: { use: "church" }, w6: { name: "Tower" } };
  const files = [["buildings", { id: "w3", name: "Town Hall" }], ["buildings", { id: "w4", name: "St Mary" }], ["buildings", { id: "w5", name: "Hall" }], ["models", { building: "w5", name: "Wuhou Shrine" }], ["models", { building: "w6", name: "Canopy", open: true }], ["models", { building: "w7", name: "Old Crossing", road: {} }], ["businesses", { id: "chapel-cafe", name: "Chapel Cafe", building: "w8" }]].map(([kind, x]) => ({ kind, x }));
  assert.deepEqual([...calmIn(place, facts, files)].sort(), ["w1", "w2", "w4", "w5", "w6", "w7"]);
});

test("an issue gets its label even before the repository has one", () => {
  const work = readFileSync(new URL("../../.github/workflows/pets.yml", import.meta.url), "utf8"), title = new URL(formFor({ kind: "duck", place: "gb/bath", on: "w1", name: "Bath" })).searchParams.get("title");
  assert.ok(title.startsWith("Pet: ") && work.includes("startsWith(github.event.issue.title, 'Pet: ')")); assert.match(work, /gh label create pet/); assert.match(work, /--add-label pet/);
  // Nothing that somebody wrote ever gets into a command.
  assert.ok(!/run:[\s\S]*\$\{\{/.test(work.split("env:")[0].split("steps:")[1]));
});

test("a pet has ten different lines in every language, short enough for a phone", () => {
  for (const l of Object.keys(LANGUAGES)) { const lines = JSON.parse(readFileSync(new URL(`../src/i18n/${l}.json`, import.meta.url), "utf8"))["pets.lines"].split("|"); assert.equal(new Set(lines.map((x) => x.trim()).filter((x) => x && x.length <= 60)).size, 10, l); }
});

test("the tower of a bridge has no pet, because it mostly stands in the water, but a building with such a name does", () => {
  const file = (id, name) => ({ kind: "buildings", x: { id, name } });
  assert.deepEqual([...calmIn({}, {}, [file("w1", "Longfellow Bridge tower"), file("w2", "Bridgestone Tower"), file("w3", "Tower Bridge"), file("w4", "Benjamin Franklin Bridge west tower")])].sort(), ["w1", "w4"]);
});
