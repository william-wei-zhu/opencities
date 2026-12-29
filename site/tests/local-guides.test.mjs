import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MOST, noRoom, readGuide, readList, reportLink, TERMS, WORDS, wrongWords } from "../src/lib/local-guides.ts";
import { OUTFITS, PEOPLE } from "opencities-live/rules";
import { GEAR, RIDES } from "../../packages/opencities/src/engine/explore/kit.ts";
import { guidePrompt } from "../src/lib/prompts.ts";
import { askAccount, block, listsOf, wrongAccount } from "../scripts/local-guides.mjs";

const good = { id: "octocat", place: "us/san-francisco", at: [37.7955, -122.3937], facing: 90, avatar: "a+aviator", says: "The clock tower rings every hour.", language: "en" };
const text = (more = {}) => JSON.stringify({ ...good, ...more }), file = (id, more = {}) => [`${id}.json`, text({ id, ...more })];
const says = (words) => wrongWords(words);

test("a good guide is read, and nothing else in it passes", () => {
  const { place, guide } = readGuide(good, "octocat");
  assert.equal(place, "us/san-francisco");
  assert.deepEqual(guide, { id: "octocat", at: good.at, facing: 90, avatar: "a+aviator", says: good.says, language: "en" });
  assert.match(readGuide({ ...good, name: "Mayor" }).wrong[0], /"name" isn't a field/);
});
test("the only name is the GitHub username, and it is the file's", () => {
  assert.match(readGuide(good, "hubot").wrong[0], /same as the file/);
  for (const id of ["The Mayor", "-a", "a--b", "a".repeat(40), "", "<b>", undefined]) assert.ok(readGuide({ ...good, id }).wrong, String(id));
});
test("a guide only stands there, with nothing to ride, fly or carry", () => {
  for (const way of [...RIDES, ...GEAR, "jetpack", "ski"]) {
    assert.ok(readGuide({ ...good, avatar: `a+${way}` }).wrong, way);
    for (const field of ["way", "ride", "vehicle", "gear"]) assert.match(readGuide({ ...good, [field]: way }).wrong[0], /isn't a field/);
  }
});
test("broken fields are named", () => {
  for (const more of [{ place: "Boston" }, { place: "../x" }, { at: [1] }, { at: ["1", 2] }, { at: [NaN, 2] }, { facing: 400 }, { avatar: "z" }, { avatar: "a+king" }, { language: "English" }, { height: -1 }]) assert.equal(readGuide({ ...good, ...more }).wrong?.length, 1, JSON.stringify(more));
  for (const x of [null, [], "x", 3]) assert.ok(readGuide(x).wrong);
});
test("words are short plain text in any language", () => {
  for (const ok of ["Look up!", "这座塔建于1898年。", "नमस्ते, यहाँ से दृश्य सुंदर है।", "می‌خواهم", "Family 👨‍👩‍👧 spot 🏳️‍🌈", "Built 1933-1937. Worth it.", "Mr. Smith's bench, St. Mary's", "x".repeat(100), "🌉".repeat(100)]) assert.equal(says(ok), null, ok);
  assert.match(says("x".repeat(101)), /at most 100/);
  for (const [bad, why] of [["", /few words/], [" hi", /spaces/], ["a\nb", /invisible/], ["a\u200Bb", /invisible/], ["a\u202Eb", /invisible/], ["see example.com", /link/], ["https://a", /link/], ["me@x", /email/], ["call 415-555-0134", /phone/], ["call 555-0134", /phone/], ["+1 415 555 0134", /phone/], ["a" + "\u0335".repeat(9), /marks/]]) assert.match(says(bad) ?? "fine", why, JSON.stringify(bad));
});
test("one guide for each person, room between them, and a full city", () => {
  const { cities, wrong } = listsOf([file("a", { at: [10, 10] }), file("b", { at: [10, 10.00001] }), file("c", { at: [10, 10.0001] }), file("A", { at: [20, 20] }), file("bad", { at: [10, 11] }), ["x.json", "{"]], [{ id: "BAD", until: "2027-01-10" }], "2026-12-29");
  assert.deepEqual(cities["us/san-francisco"].map((g) => g.id), ["a", "c"]);
  assert.deepEqual(wrong, ["b.json: stands closer than 3 m to a", "A.json: already has a guide", "bad.json: is blocked until 2027-01-10", "x.json: can't be read"]);
  const row = Array.from({ length: 11 }, (_, i) => file(`g${i}`, { at: [0, i * 0.00004] }));
  assert.equal(listsOf(row).cities["us/san-francisco"].length, 10, "ten within 50 m");
  const full = Array.from({ length: MOST }, (_, i) => ({ id: `g${i}`, at: [0, i] }));
  assert.match(noRoom({ id: "z", at: [5, 5] }, full), /already has 200/);
});
test("a city's list from outside is never trusted", () => {
  assert.deepEqual(readList({}), []);
  assert.equal(readList([{ ...good, place: undefined, says: "see example.com" }, good, { ...good, id: "OctoCat" }, null]).length, 1);
  assert.equal(readList(Array.from({ length: 500 }, (_, i) => ({ ...good, id: `g${i}` }))).length, MOST);
});
test("a report opens an issue with its words in it", () => {
  const link = new URL(reportLink("owner/guides", good, good.place));
  assert.equal(link.origin + link.pathname, "https://github.com/owner/guides/issues/new");
  assert.match(link.searchParams.get("body"), /guides\/octocat\.json/);
});

test("a blocked account stays out for 30 days, and then may leave a guide again", () => {
  const now = Date.parse("2026-12-29T18:00:00Z"), list = block([{ id: "old", until: "2026-12-01" }, { id: "other", until: "2027-01-05" }], "OctoCat", now), on = (day) => listsOf([file("octocat")], list, day).wrong;
  assert.deepEqual(list, [{ id: "other", until: "2027-01-05" }, { id: "OctoCat", until: "2027-01-28" }], "one that is over is gone");
  assert.deepEqual(block(list, "octocat", now).length, 2, "blocked twice counts once");
  assert.deepEqual(on("2027-01-27"), ["octocat.json: is blocked until 2027-01-28"]);
  assert.deepEqual(on("2027-01-28"), []);
});

test("a new or empty account can't leave a guide, and the fork that a guide needs doesn't count", async () => {
  const now = Date.parse("2026-12-29T18:00:00Z"), ago = (days) => new Date(now - days * 86_400_000).toISOString();
  const old = { type: "User", created_at: ago(30) }, own = { full_name: "octocat/hello", fork: false, private: false, size: 3 }, fork = { ...own, full_name: "Octocat/guides", fork: true }, push = (name, days = 1) => ({ type: "PushEvent", public: true, created_at: ago(days), repo: { name } });
  const says = (account, repos = [], events = []) => wrongAccount(account, repos, events, now);
  assert.equal(says(old, [own]), null);
  assert.equal(says(old, [fork], [push("someone/project")]), null, "commits to a project of others");
  assert.match(says({ ...old, created_at: ago(29.9) }, [own]), /30 days/);
  for (const account of [{ type: "User" }, { type: "User", created_at: "?" }]) assert.match(says(account, [own]), /30 days/);
  for (const account of [null, { ...old, type: "Organization" }]) assert.match(says(account, [own]), /person/);
  for (const [repos, events] of [[[], []], [[fork], [push("octocat/guides")]], [[{ ...own, size: 0 }], []], [[], [push("someone/project", 31)]], [[], [{ ...push("someone/project"), type: "WatchEvent" }]]]) assert.match(says(old, repos, events), /no public project/);
  await assert.rejects(askAccount("octocat", async () => new Response("", { status: 403 })), /403/);
});

test("the page for coding agents has the site's own rules, three questions and every avatar", () => {
  const page = readFileSync(new URL("../../docs/leave-a-guide.md", import.meta.url), "utf8"), part = (name) => page.split(`## ${name}\n`)[1].split("\n## ")[0];
  assert.deepEqual(part("The rules").trim().split("\n"), TERMS.map((t) => `- ${t}`));
  assert.equal(part("Ask only three questions").match(/^\d\. \*\*.*?\?\*\*/gm).length, 3);
  assert.match(part("Ask only three questions"), new RegExp(`At most ${WORDS} letters`));
  assert.deepEqual([...part("How the avatars look").matchAll(/^\| ([a-z]) \|/gm)].map((m) => m[1]), PEOPLE);
  for (const o of OUTFITS.filter((x) => x !== "hoodie")) assert.ok(part("How the avatars look").includes(`+${o}`), o);
});

test("the prompt is short, leads to that page, and holds the guide just as the person stands", () => {
  const prompt = guidePrompt({ place: { id: "us/san-francisco", name: "San Francisco, California" }, avatar: "c+hero", at: [37.7955, -122.3937], facing: 90, height: 4.5 });
  assert.ok(prompt.length < 900, String(prompt.length));
  assert.ok(prompt.includes("docs/leave-a-guide.md in https://github.com/william-wei-zhu/opencities,"));
  const mine = JSON.parse(prompt.split("\n").find((l) => l.startsWith("{")));
  assert.deepEqual(readGuide({ ...mine, id: "octocat" }, "octocat").guide, { id: "octocat", at: [37.7955, -122.3937], height: 4.5, facing: 90, avatar: "c+hero", says: "MY WORDS", language: "en" });
});
