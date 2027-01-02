import assert from "node:assert/strict";
import test from "node:test";
import { milestones, MOST, told, words } from "../scripts/milestones.mjs";
import { clean, LIMITS, loveOf, lovesOf, milestonesIn, receive } from "../src/lib/hearts.ts";
import { DAY } from "../src/lib/limits.ts";
import { firstToday, givenTo, parse, reachedBy, remember, shownOf } from "../src/lib/love.ts";

const places = new Set(["fi/turku", "us/boston"]), id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** A database in memory with the same rules: all of it or none. */
function base() {
  const docs = new Map(), b = { docs, secret: "s", clock: 1_800_000_000_000, now: () => b.clock };
  b.store = {
    async get(path) { return docs.get(path) ?? null; },
    async find(list, field, is, value, limit) { return [...docs].filter(([k, d]) => k.startsWith(`${list}/`) && (is === "EQUAL" ? d[field] === value : is === "LESS_THAN" ? d[field] < value : d[field] > value)).slice(0, limit).map(([k, data]) => ({ id: k.split("/")[1], data })); },
    async commit(writes) {
      assert.ok(writes.every((w) => (w.add ?? w.drop ?? w.count).split("/").length === 2), "a name with a slash would be another list");
      if (writes.some((w) => ("add" in w && docs.has(w.add)) || ("drop" in w && !docs.has(w.drop)))) return null;
      return writes.flatMap((w) => { if ("add" in w) docs.set(w.add, w.data); else if ("drop" in w) docs.delete(w.drop); else { const n = (docs.get(w.count)?.n ?? 0) + w.by; docs.set(w.count, { ...w.data, n }); return [n]; } return []; });
    },
  };
  return b;
}
const send = (b, body, { site = "same-origin", from = "1.2.3.4" } = {}) => receive(new Request("https://x.test/api/love", { method: "POST", headers: { "Sec-Fetch-Site": site, "x-real-ip": from }, body: typeof body === "string" ? body : JSON.stringify(body) }), b, async () => places);
const heart = (n, place = "fi/turku") => ({ what: "heart", place, id: id(n) }), back = (n, place = "fi/turku") => ({ what: "back", place, id: id(n) }), visit = { what: "visit", place: "fi/turku" };

test("a heart counts once, can be taken back once, and only for its own place", async () => {
  const b = base();
  await Promise.all([send(b, heart(1)), send(b, heart(1))]);
  assert.equal(await send(b, heart(1)), 202);
  assert.equal(await send(b, heart(2)), 202);
  assert.deepEqual(await loveOf(b, "fi/turku"), { hearts: 2, week: 0 });
  assert.equal(await send(b, back(1, "us/boston")), 202);
  assert.deepEqual([(await loveOf(b, "fi/turku")).hearts, (await loveOf(b, "us/boston")).hearts], [2, 0]);
  for (let i = 0; i < 3; i++) await send(b, back(1));
  assert.equal((await loveOf(b, "fi/turku")).hearts, 1);
  assert.ok(!JSON.stringify([...b.docs]).includes("1.2.3.4"));
});
test("one connection can't pile hearts or visitors on a place", async () => {
  const b = base();
  for (let i = 1; i <= LIMITS.place; i++) assert.equal(await send(b, heart(i)), 202);
  assert.equal(await send(b, heart(99)), 429);
  assert.equal(await send(b, heart(99), { from: "5.6.7.8" }), 202, "somebody else still can");
  assert.equal(await send(b, heart(98, "us/boston")), 202, "another place still can");
  for (let i = 0; i < LIMITS.visits + 5; i++) assert.equal(await send(b, visit), 202);
  assert.deepEqual(await loveOf(b, "fi/turku"), { hearts: LIMITS.place + 1, week: LIMITS.visits });
});
test("the week is the last seven days, and older days are deleted", async () => {
  const b = base();
  await send(b, visit);
  b.clock += 6 * DAY; await send(b, visit);
  assert.equal((await loveOf(b, "fi/turku")).week, 2);
  assert.equal(await clean(b), 0);
  b.clock += DAY;
  assert.equal((await loveOf(b, "fi/turku")).week, 1);
  assert.equal(await clean(b), 1);
  assert.equal([...b.docs.keys()].filter((k) => k.startsWith("visits/")).length, 1);
});
test("other sites and nonsense are refused, and without a database nothing is taken", async () => {
  const b = base();
  assert.equal(await send(b, heart(1), { site: "cross-site" }), 403);
  assert.equal(await send(b, "x".repeat(501)), 403);
  for (const x of ["hi", {}, { ...heart(1), id: "../limits/x" }, heart(1, "fi/nowhere"), { what: "love", place: "fi/turku" }]) assert.equal(await send(b, x), 400);
  assert.equal(await send(null, heart(1)), 503);
  assert.equal(b.docs.size, 0);
  assert.deepEqual(parse({ ...visit, id: "who", name: "me" }, places), visit, "whatever else is sent is left out");
});
test("a browser remembers its hearts, and each place once a day", () => {
  const kept = new Map(), store = () => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) }), blocked = () => { throw new Error("blocked"); };
  assert.equal(givenTo(store, "fi/turku"), null);
  assert.ok(remember(store, "fi/turku", id(1)) && remember(store, "us/boston", id(2)));
  assert.equal(givenTo(store, "fi/turku"), id(1));
  remember(store, "fi/turku", null);
  assert.deepEqual([givenTo(store, "fi/turku"), givenTo(store, "us/boston")], [null, id(2)]);
  assert.deepEqual([firstToday(store, "fi/turku", 0), firstToday(store, "fi/turku", 5), firstToday(store, "us/boston", 5), firstToday(store, "fi/turku", DAY)], [true, false, true, true]);
  assert.deepEqual([remember(blocked, "fi/turku", id(1)), firstToday(blocked, "fi/turku")], [false, false]);
});
test("small numbers stay off the map", () => {
  assert.deepEqual(shownOf({ hearts: 2, week: 9 }), { hearts: 0, week: 0 });
  assert.deepEqual(shownOf({ hearts: 3, week: 10 }), { hearts: 3, week: 10 });
});
test("a builder sees each place with a number the map would show, in the order given", async () => {
  const b = base();
  for (const [place, n] of [["fi/turku", 128], ["us/boston", 2], ["fr/paris", 3]]) b.docs.set(`hearts/${place.replace("/", "~")}`, { place, n });
  assert.deepEqual(await lovesOf(b, ["fr/paris", "us/boston", "fi/turku"]), [{ place: "fr/paris", hearts: 3, week: 0 }, { place: "fi/turku", hearts: 128, week: 0 }]);
  assert.equal((await lovesOf(b, ["fr/paris", "fi/turku"], 1)).length, 1);
  assert.deepEqual(await milestonesIn(b), [{ place: "fi/turku", hearts: 128 }]);
  assert.deepEqual([99, 100, 999, 1000, 250_000].map(reachedBy), [0, 100, 100, 1000, 10_000]);
});

const line = (number, more) => ({ name: "Turku", path: "/turku", hearts: 128, reached: 100, user: "ana", number, ...more });
/** GitHub with merged pull requests by ana, and the comments that were written. */
function hub(list, { pull = {}, comments = {}, status = 200 } = {}) {
  const posted = [], said = [];
  const get = async (path, ...more) => {
    const number = Number(/\/(\d+)/.exec(path)[1]);
    if (more.includes("POST")) { posted.push([number, more.at(-1).slice(5)]); return {}; }
    if (path.startsWith("pulls/")) return { merged_at: "2026-12-30T00:00:00Z", user: { login: "ana" }, labels: [], ...pull };
    if (comments[number] === "broken") throw new Error("GitHub is away");
    return /[?&]page=1$/.test(path) ? comments[number] ?? [] : [];
  };
  return { posted, said, run: (go = true) => milestones({ go, get, ask: async () => new Response(status === 200 ? JSON.stringify(list) : null, { status }), say: (s) => said.push(s) }) };
}
test("a milestone is told once, to whoever added the place", async () => {
  const mine = (body) => [{ user: { login: "github-actions[bot]" }, body }], first = hub([line(31)]);
  assert.equal(await first.run(), 0);
  assert.equal(first.posted.length, 1);
  assert.match(first.posted[0][1], /@ana, Turku just passed 100 hearts/);
  const again = hub([line(31)], { comments: { 31: mine(first.posted[0][1]) } });
  await again.run(); assert.equal(again.posted.length, 0);
  const next = hub([line(31, { reached: 1000 })], { comments: { 31: mine(first.posted[0][1]) } });
  await next.run(); assert.match(next.posted[0][1], /1,000 hearts/);
  assert.ok(told(mine(words(line(31, { reached: 1000 }))), 100), "a smaller one never comes after a bigger one");
  assert.ok(!told([{ user: { login: "eve" }, body: words(line(31)) }], 100), "nobody else can stop it");
});
test("nothing is written without --go, for work that was taken back, or from a broken line", async () => {
  for (const [list, more, go] of [[[line(31)], {}, false], [[line(31)], { pull: { labels: [{ name: "taken-back" }] } }], [[line(31)], { pull: { user: { login: "ben" } } }], [[line(31)], { pull: { merged_at: null } }], [[line(31, { user: "a b" }), line(31, { path: "//evil.test" }), line("31"), line(31, { reached: 0 }), null], {}], [[line(31)], { status: 404 }]]) {
    const h = hub(list, more);
    assert.equal(await h.run(go ?? true), 0);
    assert.equal(h.posted.length, 0);
  }
  await assert.rejects(hub([], { status: 503 }).run());
});
test("names can't mention anybody, one broken answer stops nobody else, and a run has a limit", async () => {
  assert.ok(!words(line(31, { name: "@all [x](y) <b>" })).includes("@all"));
  const some = hub([line(1), line(2)], { comments: { 1: "broken" } });
  assert.equal(await some.run(), 1);
  assert.deepEqual(some.posted.map(([n]) => n), [2]);
  const many = hub(Array.from({ length: MOST + 5 }, (_, i) => line(i + 1)));
  await many.run(); assert.equal(many.posted.length, MOST);
});
