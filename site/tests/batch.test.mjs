import assert from "node:assert/strict";
import test from "node:test";
import { ALL, backOf, boxOf, filtering, fits, goFor, goOff, partOf, stepped, unstepped, versionOf } from "../src/lib/batch.ts";
import { doesOf } from "../src/lib/decide.ts";
import { answers, barred, boardOf, keptOf, MARKER } from "../src/lib/decisions.ts";

const HEAD = "a".repeat(40), NEW = "b".repeat(40), PR = "https://github.com/william-wei-zhu/opencities/pull", FULL = ["andyszy", "william-wei-zhu"], ME = "william-wei-zhu";
const checks = (result = "pass") => ["places", "tests", "build"].map((name) => ({ name, result }));
const queued = (number, more = {}) => ({ number, head: HEAD, review: null, title: `Pull ${number}`, author: "ana", created: "2026-12-30T00:00:00Z", kind: "place", state: "reviewer", why: [], checks: checks(), claude: "pass", labels: [], assigned: [], draft: false, small: false, slow: false, helper: null, reach: "places", owners: [], ...more });
const cardWith = (options) => ({ nodes: [{ body: `${MARKER}\n\`\`\`json\n${JSON.stringify({ sha: HEAD, summary: "A choice.", options })}\n\`\`\``, url: `${PR}/1#issuecomment-1`, updatedAt: "2026-12-30T01:00:00Z", authorAssociation: "MEMBER", author: { login: "andyszy" }, editor: null }] });
const item = (number, more, comments = { nodes: [] }) => boardOf([{ number, isDraft: !!more?.draft, state: "OPEN", baseRefName: "main", headRefOid: more?.head ?? HEAD, body: "", comments }], [queued(number, more)], FULL, "").items[0];
const no = (me = ME) => (i) => barred(i, me, FULL), page = { at: "2026-12-30T12:00:00Z", queue: { tip: "c".repeat(40) } }, keep = (c) => keptOf(c, page), plain = () => "";
const mark = (items, choices = {}) => goFor(items, choices, plain, keep);

test("No go sends back, also where a Go isn't possible, unless the card has choices of its own", () => {
  assert.equal(doesOf(backOf(item(1))), "not yet");
  assert.equal(doesOf(backOf(item(1, { state: "hold" }))), "not yet");
  assert.equal(backOf(item(1, {}, cardWith(["Take the first", "Take the second"]))), null);
});

test("a tick marks a Go only where a Go can be sent", () => {
  const box = (more, me) => { const i = item(1, more); return boxOf(i, undefined, no(me)(i)); };
  assert.equal(box({}), "off");
  assert.equal(box({ state: "hold", labels: ["hold"] }), "no", "hold");
  assert.equal(box({ checks: checks("fail") }), "no", "a failed check");
  assert.equal(box({ claude: "fail" }), "no");
  assert.equal(box({ reach: "github" }), "no", ".github");
  assert.equal(box({ draft: true }), "no");
  assert.equal(box({ owners: ["szewong"] }), "no", "assigned to somebody else");
  assert.equal(box({ reach: "site" }, "szewong"), "no", "somebody who may not clear it");
  assert.equal(box({ author: "szewong" }, "szewong"), "no", "their own");
  const two = item(1, {}, cardWith(["Go: with the tram", "Go: without it", "No"]));
  assert.equal(boxOf(two, undefined, null), "which", "somebody has to read which Go");
});

test("a whole part marks what can get a Go, says how many can't, and leaves other answers alone", () => {
  const items = [item(1), item(2, { owners: ["szewong"] }), item(3), item(4), item(5)], back = { ...mark([items[2]])[0].after, choice: "Not yet", note: "Please move the tower" };
  const choices = { 3: back, 5: mark([items[4]])[0].after }, part = partOf(items, choices, no());
  assert.deepEqual([part.off.map((i) => i.number), part.on.map((i) => i.number), part.skipped], [[1, 4], [5], 2]);
  const after = stepped(choices, mark(part.off, choices));
  assert.deepEqual(Object.entries(after).map(([n, c]) => [+n, c.choice]), [[1, "Go"], [3, "Not yet"], [4, "Go"], [5, "Go"]]);
  assert.equal(after[3], back);
  assert.deepEqual(partOf([], {}, no()), { off: [], on: [], skipped: 0 });
});

test("a mark is for the commit and the card on the page, and drops out when somebody pushes", () => {
  const before = item(1), choices = stepped({}, mark([before])), c = choices[1];
  assert.deepEqual([c.sha, c.head, c.read, c.main], [HEAD, HEAD, page.at, page.queue.tip]);
  assert.equal(boxOf(before, c, null), "on");
  const pushed = item(1, { head: NEW });
  assert.ok(!answers(c, pushed));
  assert.equal(boxOf(pushed, c, null), "moved");
  const part = partOf([pushed], choices, no());
  assert.deepEqual([part.off, part.on, part.skipped], [[], [], 1], "marking the whole part again doesn't take it along: it has to be read first");
  assert.equal(boxOf(before, { ...c, card: "old" }, null), "moved", "as does a Go of long ago");
});

test("one that changed after somebody opened it can't be ticked until they open it again, also after an undo", () => {
  const read = item(1), pushed = item(1, { head: NEW }), seen = { 1: versionOf(read) };
  assert.equal(boxOf(read, undefined, null, seen[1]), "off");
  assert.equal(boxOf(pushed, undefined, null, seen[1]), "moved");
  assert.equal(partOf([pushed], {}, no(), seen).off.length, 0);
  assert.equal(partOf([pushed], {}, no(), { 1: versionOf(pushed) }).off.length, 1, "opened again");
  const step = mark([read]), undone = unstepped(stepped({}, step), step);
  assert.deepEqual([undone, partOf([pushed], undone, no(), seen).off], [{}, []]);
});

test("one undo takes back the whole step, but nothing that was chosen since", () => {
  const items = [item(1), item(2), item(3)], note = { sha: HEAD, card: "", head: HEAD, choice: "", note: "Look at the roof" }, start = { 2: note }, step = goFor(items, start, (i) => start[i.number]?.note ?? "", keep), marked = stepped(start, step);
  assert.equal(marked[2].note, "Look at the roof");
  assert.deepEqual(unstepped(marked, step), start);
  const closed = { ...marked[3], choice: "No", note: "Twice" };
  assert.deepEqual(unstepped({ ...marked, 3: closed }, step), { ...start, 3: closed });
  const { 1: _, ...sent } = marked;
  assert.deepEqual(unstepped(sent, step), start, "one that was sent meanwhile doesn't come back");
  const off = goOff(items, marked), none = stepped(marked, off);
  assert.deepEqual(Object.values(none).map((c) => c.choice), ["", "", ""]);
  assert.equal(none[2].note, "Look at the roof", "unticking keeps the note");
  assert.deepEqual(unstepped(none, off), marked, "and can be undone too");
});

test("the menus over the list work together, and show everything when nothing is chosen", () => {
  const city = item(1), site = item(2, { kind: "site", claude: "unsure" }), theirs = item(3, { owners: ["szewong"] }), some = (more) => [city, site, theirs].filter((i) => fits(i, { ...ALL, ...more }, no())).map((i) => i.number);
  assert.deepEqual(some({}), [1, 2, 3]);
  assert.deepEqual(some({ kind: "place" }), [1, 3]);
  assert.deepEqual(some({ claude: "unsure" }), [2]);
  assert.deepEqual(some({ go: true }), [1, 2]);
  assert.deepEqual(some({ kind: "place", go: true }), [1]);
  assert.deepEqual([filtering(ALL), filtering({ ...ALL, go: true })], [false, true]);
});
