import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BESIDE, reportLink, TERMS } from "../src/lib/local-guides.ts";
import { OUTFITS, PEOPLE } from "opencities-live/rules";
import { checkGuide, checkNewGuide, guidesIn, makersIn, REACH, WORDS, wrongWords } from "../../packages/opencities/src/guides.mjs";
import { GEAR, RIDES } from "../../packages/opencities/src/engine/explore/kit.ts";
import { guidePrompt } from "../src/lib/prompts.ts";
import { guideRules, rulesFor } from "../scripts/claude-review.mjs";

const good = { building: "w1", by: "OctoCat", at: [37.7955, -122.3937], facing: 90, avatar: "a+aviator", says: "The clock tower rings every hour.", language: "en" }, FILE = "w1-octocat.json";
const page = () => readFileSync(new URL("../../docs/leave-a-guide.md", import.meta.url), "utf8");

test("a good guide passes, and nothing else in it does", () => {
  assert.deepEqual(checkGuide(good, FILE), []);
  assert.deepEqual(checkGuide({ ...good, height: 4.5 }, FILE), []);
  assert.match(checkGuide({ ...good, name: "Mayor" }, FILE)[0], /"name" isn't a field/);
});
test("the only name is the GitHub username, and the file is named after it and the building", () => {
  assert.match(checkGuide(good, "w1-hubot.json")[0], /must be named w1-octocat\.json/);
  assert.match(checkGuide(good, "w2-octocat.json")[0], /must be named/);
  for (const by of ["The Mayor", "-a", "a--b", "a".repeat(40), "", "<b>", undefined]) assert.ok(checkGuide({ ...good, by }, FILE).length, String(by));
});
test("a guide only stands there, with nothing to ride, fly or carry", () => {
  for (const way of [...RIDES, ...GEAR, "jetpack", "ski"]) {
    assert.ok(checkGuide({ ...good, avatar: `a+${way}` }, FILE).length, way);
    for (const field of ["way", "ride", "vehicle", "gear"]) assert.match(checkGuide({ ...good, [field]: way }, FILE)[0], /isn't a field/);
  }
});
test("broken fields are named", () => {
  for (const more of [{ building: "Ferry" }, { at: [1] }, { at: ["1", 2] }, { at: [NaN, 2] }, { facing: 400 }, { avatar: "z" }, { avatar: "a+king" }, { language: "English" }, { height: -1 }]) assert.equal(checkGuide({ ...good, ...more }, FILE).length, 1, JSON.stringify(more));
  for (const x of [null, [], "x", 3]) assert.ok(checkGuide(x, FILE).length);
});
test("words are short plain text in any language", () => {
  for (const ok of ["Look up!", "这座塔建于1898年。", "नमस्ते, यहाँ से दृश्य सुंदर है।", "می‌خواهم", "Family 👨‍👩‍👧 spot 🏳️‍🌈", "Built 1933-1937. Worth it.", "Mr. Smith's bench, St. Mary's", "x".repeat(100), "🌉".repeat(100)]) assert.equal(wrongWords(ok), null, ok);
  assert.match(wrongWords("x".repeat(101)), /at most 100/);
  for (const [bad, why] of [["", /few words/], [" hi", /spaces/], ["a\nb", /invisible/], ["a\u200Bb", /invisible/], ["a\u202Eb", /invisible/], ["see example.com", /link/], ["https://a", /link/], ["me@x", /email/], ["call 415-555-0134", /phone/], ["call 555-0134", /phone/], ["+1 415 555 0134", /phone/], ["a" + "\u0335".repeat(9), /marks/]]) assert.match(wrongWords(bad) ?? "fine", why, JSON.stringify(bad));
});

const made = new Map([["w1", { name: "Tower", by: ["octocat", "hubot"] }]]), wrong = (more = {}, g = good) => checkNewGuide(g, { made, meters: 10, ...more });
test("only whoever made or improved a building leaves a guide there, in their own name", () => {
  assert.deepEqual(wrong({ author: "octocat" }), [], "capital letters make no difference");
  assert.match(wrong({ author: "mallory" })[0], /speaks only for whoever sends it/);
  assert.match(wrong({ author: "octocat", owners: ["boss"] }, { ...good, by: "boss" })[0], /speaks only for/, "nobody puts words into a maintainer's mouth");
  assert.deepEqual(wrong({ author: "boss", owners: ["boss"] }), [], "a maintainer may correct one");
  assert.match(wrong({}, { ...good, by: "stranger" })[0], /hasn't made or improved w1/);
  assert.match(wrong({}, { ...good, building: "w2" })[0], /hasn't made or improved w2/);
  assert.deepEqual(wrong({}, { ...good, by: "hubot" }), [], "everyone who had a part in it");
});
test("a guide stands beside its building, and never at a private home", () => {
  assert.deepEqual(wrong({ meters: REACH }), []);
  assert.match(wrong({ meters: REACH + 1 })[0], /from its building/);
  assert.match(wrong({ meters: null })[0], /isn't a building on this map/);
  assert.match(wrong({ homes: ["w1"] })[0], /private home/);
  assert.ok(BESIDE < REACH, "what the site offers always passes");
});
test("one person can have several guides, and one without a part in the building any more is left out", () => {
  const folder = mkdtempSync(join(tmpdir(), "guides-")), put = (path, x) => { mkdirSync(join(folder, path, ".."), { recursive: true }); writeFileSync(join(folder, path), JSON.stringify(x)); };
  try {
    put("buildings/w1.json", { id: "w1", name: "Tower", by: "octocat" });
    put("models/tower.json", { id: "tower", name: "The Tower", building: "w1", by: "hubot" });
    put("models/row.json", { id: "row", name: "Row", building: "w3", houses: [{ building: "w3" }, { building: "w4" }], by: "octocat" });
    put("interiors/w5.json", { id: "w5", name: "Dome", by: "octocat" });
    const all = makersIn(folder);
    assert.deepEqual([...all].map(([id, m]) => [id, m.name, ...m.by]), [["w1", "Tower", "octocat", "hubot"], ["w3", "Row", "octocat"], ["w4", "Row", "octocat"], ["w5", "Dome", "octocat"]]);
    for (const [building, by] of [["w1", "octocat"], ["w5", "octocat"], ["w1", "hubot"], ["w3", "hubot"]]) put(`guides/${building}-${by}.json`, { ...good, building, by });
    assert.deepEqual(guidesIn(folder).map((g) => [g.id, g.name]), [["w1-hubot", "Tower"], ["w1-octocat", "Tower"], ["w5-octocat", "Dome"]]);
  } finally { rmSync(folder, { recursive: true }); }
});
test("a report opens an issue with its words in it", () => {
  const link = new URL(reportLink({ ...good, id: "w1-octocat", name: "Tower" }, "us/san-francisco"));
  assert.equal(link.origin + link.pathname, "https://github.com/william-wei-zhu/opencities/issues/new");
  assert.match(link.searchParams.get("body"), /places\/us\/san-francisco\/guides\/w1-octocat\.json/);
});

test("the page for coding agents has the site's own rules, three questions and every avatar", () => {
  const part = (name) => page().split(`## ${name}\n`)[1].split("\n## ")[0];
  assert.deepEqual(part("The rules").trim().split("\n"), TERMS.map((t) => `- ${t}`));
  assert.equal(part("Ask only three questions").match(/^\d\. \*\*.*?\?\*\*/gm).length, 3);
  assert.match(part("Ask only three questions"), new RegExp(`At most ${WORDS} letters`));
  assert.deepEqual([...part("How the avatars look").matchAll(/^\| ([a-z]) \|/gm)].map((m) => m[1]), PEOPLE);
  for (const o of OUTFITS.filter((x) => x !== "hoodie")) assert.ok(part("How the avatars look").includes(`+${o}`), o);
});
test("the prompt is short, leads to that page, and holds the guide just as the person stands", () => {
  const prompt = guidePrompt({ place: { id: "us/san-francisco", name: "San Francisco, California" }, building: { id: "w1", name: "Tower" }, avatar: "c+hero", at: [37.7955, -122.3937], facing: 90, height: 4.5 });
  assert.ok(prompt.length < 950, String(prompt.length));
  assert.ok(prompt.includes("docs/leave-a-guide.md in https://github.com/william-wei-zhu/opencities,"));
  assert.ok(prompt.includes("places/us/san-francisco/guides/w1-my-github-username.json"));
  const mine = JSON.parse(prompt.split("\n").find((l) => l.startsWith("{")));
  assert.deepEqual(checkGuide({ ...mine, by: "octocat" }, FILE), []);
  assert.deepEqual([mine.at, mine.height, mine.facing, mine.avatar], [[37.7955, -122.3937], 4.5, 90, "c+hero"]);
});
test("Claude judges a guide by the same page, and reads it only when there is one", () => {
  const rules = readFileSync(new URL("../../.github/claude-review.md", import.meta.url), "utf8"), theirs = guideRules(["places/us/boston/guides/w1-octocat.json"], page);
  for (const name of ["The rules", "Check the words", "How the avatars look"]) assert.ok(theirs.includes(`### ${name}`), name);
  assert.match(rulesFor("city", rules, false, theirs), /## Guides[\s\S]*### Check the words/);
  assert.equal(guideRules(["places/us/boston/buildings/w1.json"], page), "");
  assert.doesNotMatch(rulesFor("city", rules), /## Guides/);
  assert.throws(() => guideRules(["places/us/boston/guides/w1-octocat.json"], () => "## The rules\n"), /missing/);
});
