import assert from "node:assert/strict";
import { test } from "node:test";
import { MOST, noRoom, readGuide, readList, reportLink, wrongWords } from "../src/lib/local-guides.ts";
import { askAccount, block, listsOf, wrongAccount } from "../scripts/local-guides.mjs";
import { memory, receive } from "../src/lib/guide-reports.ts";

const good = { id: "octocat", place: "us/san-francisco", at: [37.7955, -122.3937], facing: 90, avatar: "a+aviator", says: "The clock tower rings every hour.", language: "en", wander: 4 };
const text = (more = {}) => JSON.stringify({ ...good, ...more }), file = (id, more = {}) => [`${id}.json`, text({ id, ...more })];
const says = (words) => wrongWords(words);

test("a good guide is read, and nothing else in it passes", () => {
  const { place, guide } = readGuide(good, "octocat");
  assert.equal(place, "us/san-francisco");
  assert.deepEqual(guide, { id: "octocat", at: good.at, facing: 90, avatar: "a+aviator", says: good.says, language: "en", wander: 4 });
  assert.match(readGuide({ ...good, name: "Mayor" }).wrong[0], /"name" isn't a field/);
});
test("the only name is the GitHub username, and it is the file's", () => {
  assert.match(readGuide(good, "hubot").wrong[0], /same as the file/);
  for (const id of ["The Mayor", "-a", "a--b", "a".repeat(40), "", "<b>", undefined]) assert.ok(readGuide({ ...good, id }).wrong, String(id));
});
test("broken fields are named", () => {
  for (const more of [{ place: "Boston" }, { place: "../x" }, { at: [1] }, { at: ["1", 2] }, { at: [NaN, 2] }, { facing: 400 }, { avatar: "z" }, { avatar: "a+king" }, { language: "English" }, { wander: 9 }, { height: -1 }]) assert.equal(readGuide({ ...good, ...more }).wrong?.length, 1, JSON.stringify(more));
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

const reportId = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, words = { id: reportId(1), place: "us/san-francisco", guide: "octocat", why: "offensive" };
const store = () => { const s = memory(), b = { store: s, secret: "s", now: () => 1_800_000_000_000 }; return b; };
const send = (b, body, { site = "same-origin", from = "1.2.3.4", guides = [good] } = {}) => receive(new Request("https://x.test/api/guides/report", { method: "POST", headers: { "Sec-Fetch-Site": site, "x-real-ip": from }, body: typeof body === "string" ? body : JSON.stringify(body) }), b, async (place) => (place === good.place ? guides : null));
const kept = async (b) => (await b.store.find("guide-reports", "at", "GREATER_THAN", 0, 50)).map((r) => r.data);

test("a report about a guide holds a reason and the guide's own words, and nothing that someone typed", async () => {
  const b = store();
  assert.equal(await send(b, { ...words, says: "typed by someone", note: "typed" }), 202);
  assert.deepEqual(await kept(b), [{ place: good.place, guide: "octocat", why: "offensive", said: good.says, at: b.now() }]);
  for (const [why, x] of Object.entries({ text: "hi", "a bad id": { ...words, id: "../x" }, "an unknown reason": { ...words, why: "ugly" }, "a name that can't be": { ...words, guide: "a/b" }, "no place": { ...words, place: "" } })) assert.equal(await send(store(), x), 400, why);
  assert.equal(await send(b, { ...words, id: reportId(2), guide: "nobody" }), 404);
  assert.equal(await send(b, { ...words, id: reportId(3), place: "us/nowhere" }), 404);
  assert.equal(await send(b, words, { site: "cross-site" }), 403);
  assert.equal(await receive(new Request("https://x.test", { method: "POST" }), null, async () => []), 503);
});
test("one connection counts once a day for a guide, and only so often", async () => {
  const b = store(), guides = Array.from({ length: 12 }, (_, i) => ({ ...good, id: `cat-${i}` })), nth = (i, from) => send(b, { ...words, id: reportId(100 + i), guide: `cat-${i}` }, { guides, from });
  assert.equal(await nth(0), 202);
  assert.equal(await nth(0), 202, "the same one again is kept once");
  assert.equal(await send(b, { ...words, id: reportId(50), guide: "cat-0" }, { guides }), 409);
  assert.equal(await send(b, { ...words, id: reportId(51), guide: "cat-0" }, { guides, from: "5.6.7.8" }), 202);
  for (let i = 1; i < 10; i++) assert.equal(await nth(i), 202, String(i));
  assert.equal(await nth(10), 429);
  assert.equal((await kept(b)).length, 11);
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
