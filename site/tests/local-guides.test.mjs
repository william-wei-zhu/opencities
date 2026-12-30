import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { reportLink } from "../src/lib/local-guides.ts";
import { OUTFITS, PEOPLE } from "opencities-live/rules";
import { checkGuide, checkNewGuide, guidesIn, makersIn, REACH, startOf, WORDS, wrongWords } from "../../packages/opencities/src/guides.mjs";
import { PACE, ROUND, strollOf } from "../../packages/opencities/src/engine/explore/stroll.ts";
import { GEAR, RIDES } from "../../packages/opencities/src/engine/explore/kit.ts";
import { contributePrompt, guidePrompt, OWN } from "../src/lib/prompts.ts";
import { guideRules, rulesFor } from "../scripts/claude-review.mjs";

const good = { building: "w1", by: "OctoCat", at: [37.7955, -122.3937], facing: 90, avatar: "a+aviator", says: "The clock tower rings every hour.", language: "en" }, FILE = "octocat.json";
const page = () => readFileSync(new URL("../../docs/leave-a-guide.md", import.meta.url), "utf8");

test("a good guide passes, and nothing else in it does", () => {
  assert.deepEqual(checkGuide(good, FILE), []);
  const { building, ...start } = good;
  assert.deepEqual(checkGuide(start, FILE), [], "without a building, it stands at the start");
  assert.match(checkGuide({ ...good, name: "Mayor" }, FILE)[0], /"name" isn't a field/);
});
test("the only name is the GitHub username, and so is the file's, so everyone has one guide in a place", () => {
  for (const file of ["hubot.json", "octocat-2.json", "OctoCat.json"]) assert.match(checkGuide(good, file)[0], /must be named octocat\.json/, file);
  for (const by of ["The Mayor", "-a", "a--b", "a".repeat(40), "", "<b>", undefined]) assert.ok(checkGuide({ ...good, by }, FILE).length, String(by));
});
test("a guide only stands there, with nothing to ride, fly or carry", () => {
  for (const way of [...RIDES, ...GEAR, "jetpack", "ski"]) {
    assert.ok(checkGuide({ ...good, avatar: `a+${way}` }, FILE).length, way);
    for (const field of ["way", "ride", "vehicle", "gear"]) assert.match(checkGuide({ ...good, [field]: way }, FILE)[0], /isn't a field/);
  }
});
test("broken fields are named", () => {
  for (const more of [{ building: "Ferry" }, { at: [1] }, { at: ["1", 2] }, { at: [NaN, 2] }, { facing: 400 }, { avatar: "z" }, { avatar: "a+king" }, { language: "English" }, { height: 4 }]) assert.equal(checkGuide({ ...good, ...more }, FILE).length, 1, JSON.stringify(more));
  for (const x of [null, [], "x", 3]) assert.ok(checkGuide(x, FILE).length);
});
test("words are short plain text in any language", () => {
  for (const ok of ["Look up!", "这座塔建于1898年。", "नमस्ते, यहाँ से दृश्य सुंदर है।", "می‌خواهم", "Family 👨‍👩‍👧 spot 🏳️‍🌈", "Built 1933-1937. Worth it.", "Mr. Smith's bench, St. Mary's", "x".repeat(100), "🌉".repeat(100)]) assert.equal(wrongWords(ok), null, ok);
  assert.match(wrongWords("x".repeat(101)), /at most 100/);
  for (const [bad, why] of [["", /few words/], [" hi", /spaces/], ["a\nb", /invisible/], ["a\u200Bb", /invisible/], ["a\u202Eb", /invisible/], ["see example.com", /link/], ["https://a", /link/], ["me@x", /email/], ["call 415-555-0134", /phone/], ["call 555-0134", /phone/], ["+1 415 555 0134", /phone/], ["a" + "\u0335".repeat(9), /marks/]]) assert.match(wrongWords(bad) ?? "fine", why, JSON.stringify(bad));
});

const made = new Map([["w1", { name: "Tower", by: ["octocat", "hubot"] }]]), place = { name: "Springfield", maintainers: ["Founder"], center: [1, 1] }, { building: _, ...atStart } = good;
const wrong = (more = {}, g = good) => checkNewGuide(g, { made, place, meters: 10, ...more });
test("only whoever made or improved a building leaves a guide there, in their own name", () => {
  assert.deepEqual(wrong({ author: "octocat" }), [], "capital letters make no difference");
  assert.match(wrong({ author: "mallory" })[0], /speaks only for whoever sends it/);
  assert.match(wrong({ author: "octocat", owners: ["boss"] }, { ...good, by: "hubot" })[0], /speaks only for/);
  assert.deepEqual(wrong({ author: "boss", owners: ["boss"] }), [], "a maintainer may correct one");
  assert.match(wrong({}, { ...good, by: "stranger" })[0], /hasn't made or improved w1/);
  assert.match(wrong({}, { ...good, building: "w2" })[0], /hasn't made or improved w2/);
  assert.deepEqual(wrong({}, { ...good, by: "hubot" }), [], "everyone who had a part in it");
});
test("only whoever built the place stands where people start walking", () => {
  assert.deepEqual(wrong({ author: "founder" }, { ...atStart, by: "founder" }), []);
  assert.match(wrong({}, atStart)[0], /didn't build this place, so the guide needs a "building"/);
  assert.match(wrong({ meters: REACH + 1 }, { ...atStart, by: "founder" })[0], /from where people start walking/);
  assert.deepEqual([startOf(place), startOf({ ...place, view: { at: [2, 2] } }), startOf({ ...place, view: { at: [2, 2] }, walk: { at: [3, 3] } })], [[1, 1], [2, 2], [3, 3]]);
});
test("a guide stands beside its building, and never at a private home", () => {
  assert.deepEqual(wrong({ meters: REACH }), []);
  assert.match(wrong({ meters: REACH + 1 })[0], /from its building/);
  assert.match(wrong({ meters: null })[0], /isn't a building on this map/);
  assert.match(wrong({ place: { ...place, private: ["w1"] } })[0], /private home/);
});
test("the site shows what each of them built, and leaves out whoever has no part in it any more", () => {
  const folder = mkdtempSync(join(tmpdir(), "guides-")), put = (path, x) => { mkdirSync(join(folder, path, ".."), { recursive: true }); writeFileSync(join(folder, path), JSON.stringify(x)); };
  try {
    put("buildings/w1.json", { id: "w1", name: "Tower", by: "octocat" });
    put("models/tower.json", { id: "tower", name: "The Tower", building: "w1", by: "hubot" });
    put("models/row.json", { id: "row", name: "Row", building: "w3", houses: [{ building: "w3" }, { building: "w4" }], by: "octocat" });
    put("interiors/w5.json", { id: "w5", name: "Dome", by: "octocat" });
    assert.deepEqual([...makersIn(folder)].map(([id, m]) => [id, m.name, ...m.by]), [["w1", "Tower", "octocat", "hubot"], ["w3", "Row", "octocat"], ["w4", "Row", "octocat"], ["w5", "Dome", "octocat"]]);
    for (const [by, building] of [["octocat", "w5"], ["hubot", "w3"], ["founder"], ["stranger"]]) put(`guides/${by}.json`, { ...atStart, by, building });
    assert.deepEqual(guidesIn(folder, place).map((g) => [g.id, g.name]), [["founder", "Springfield"], ["octocat", "Dome"]]);
  } finally { rmSync(folder, { recursive: true }); }
});
test("a guide strolls slowly around its spot, and never goes where nobody may walk", () => {
  // The same random numbers each time. There is a wall at x = 3, and the ground slopes a little.
  let seed = 7, walked = 0, rested = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, home = { x: 0, y: 5, z: 0 }, at = { ...home }, walk = strollOf(home, (x, z, from) => (x > 3 ? null : (assert.ok(Math.abs(from.x - x) < 0.1), 5 + x * 0.01)), random);
  for (let i = 0; i < 60 * 600; i++) {
    const was = { ...at }, way = walk(at, 1 / 60), by = Math.hypot(at.x - was.x, at.z - was.z);
    if (way === null) { rested++; assert.equal(by, 0); } else walked++;
    assert.ok(by <= PACE / 60 + 1e-9 && at.x <= 3 && Math.hypot(at.x, at.z) <= ROUND + 1e-6);
  }
  assert.ok(walked > 6000 && rested > 6000, `${walked} ${rested}`);
  const before = { ...at };
  for (let i = 0; i < 50; i++) walk(at, 60);
  assert.ok(Math.hypot(at.x - before.x, at.z - before.z) < 50 * PACE * 0.1 + 1e-6, "no jump after a pause of the page");
});
test("a report opens an issue with its words in it", () => {
  const link = new URL(reportLink({ ...good, id: "octocat", name: "Tower" }, "us/san-francisco"));
  assert.equal(link.origin + link.pathname, "https://github.com/william-wei-zhu/opencities/issues/new");
  assert.match(link.searchParams.get("body"), /places\/us\/san-francisco\/guides\/octocat\.json/);
});

test("the page for coding agents has the rules, three questions and every avatar", () => {
  const part = (name) => page().split(`## ${name}\n`)[1].split("\n## ")[0];
  assert.match(part("The rules"), /^- .*No insults, hate.*politics/m);
  assert.equal(part("Ask only three questions").match(/^\d\. \*\*.*?\?\*\*/gm).length, 3);
  assert.match(part("Ask only three questions"), new RegExp(`At most ${WORDS} letters`));
  assert.deepEqual([...part("How the avatars look").matchAll(/^\| ([a-z]) \|/gm)].map((m) => m[1]), PEOPLE);
  for (const o of OUTFITS.filter((x) => x !== "hoodie")) assert.ok(part("How the avatars look").includes(`+${o}`), o);
});
test("the prompt is short, leads to that page, and names the place and the avatar", () => {
  const at = { id: "us/san-francisco", name: "San Francisco, California" }, prompt = guidePrompt(at, "c+hero");
  assert.ok(prompt.length < 600, String(prompt.length));
  for (const part of ["docs/leave-a-guide.md in https://github.com/william-wei-zhu/opencities,", "places/us/san-francisco", '"c+hero"']) assert.ok(prompt.includes(part), part);
  assert.doesNotMatch(guidePrompt(at), /avatar is/, "their agent asks");
});
test("the example on that page is a guide that passes", () => {
  const g = JSON.parse(page().match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.deepEqual(checkGuide(g, `${g.by.toLowerCase()}.json`), []);
});
test("while guides are off, the prompt for building says nothing about them", () => {
  assert.ok(!contributePrompt({ t: (k) => k, language: "en" }, {}).includes(OWN));
});
test("Claude judges a guide by the same page, and reads it only when there is one", () => {
  const rules = readFileSync(new URL("../../.github/claude-review.md", import.meta.url), "utf8"), theirs = guideRules(["places/us/boston/guides/octocat.json"], page);
  for (const name of ["The rules", "Check the words", "How the avatars look"]) assert.ok(theirs.includes(`### ${name}`), name);
  assert.match(rulesFor("city", rules, false, theirs), /## Guides[\s\S]*### Check the words/);
  assert.equal(guideRules(["places/us/boston/buildings/w1.json"], page), "");
  assert.doesNotMatch(rulesFor("city", rules), /## Guides/);
  assert.throws(() => guideRules(["places/us/boston/guides/octocat.json"], () => "## The rules\n"), /missing/);
});
