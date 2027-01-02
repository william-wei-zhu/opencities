import assert from "node:assert/strict";
import test from "node:test";
import { clean, LIMITS, loveOf, receive } from "../src/lib/hearts.ts";
import { DAY } from "../src/lib/limits.ts";
import { firstToday, givenTo, parse, remember, shownOf } from "../src/lib/love.ts";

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
