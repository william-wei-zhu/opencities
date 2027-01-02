import test from "node:test";
import assert from "node:assert/strict";
import { nycSubway } from "../src/builder/nyc-subway.mjs";

const local = { route: "subway", network: "NYC Subway", operator: "New York City Transit", ref: "7", colour: "#9a38a1" };

test("Flushing local and express share cars without replacing the route name or wearing its color", () => {
  const stock = nycSubway(local);
  assert.ok(stock?.fleet);
  assert.deepEqual(nycSubway({ ...local, ref: "<7>", colour: "#123456" }), stock);
  assert.deepEqual(nycSubway({ route: "subway", ref: "7", "network:wikidata": "Q7733" }), stock);
  assert.deepEqual(nycSubway({ ...local, operator: "Metropolitan Transportation Authority", "operator:wikidata": "Q1146109", "network:wikidata": "Q7733" }), stock);
  assert.ok(!("name" in stock));
  assert.ok(![...stock.coach.paint, stock.coach.doors, stock.coach.low, stock.front].includes(local.colour));
});

test("a route number or color cannot identify the subway on its own or override conflicting tags", () => {
  for (const change of [
    { route: "train" }, { ref: "1" }, { ref: "7;N" }, { ref: undefined },
    { network: undefined, operator: undefined }, { network: "MTA", operator: "MTA" },
    { network: "PATH" }, { network: "NYC Subway;PATH" }, { network: "Hudson-Bergen Light Rail", operator: "NJ Transit" },
    { operator: "PATH" }, { operator: "Long Island Rail Road" }, { operator: "New York City Transit;NJ Transit" },
    { "network:wikidata": "Q1" }, { "operator:wikidata": "Q1" },
  ]) assert.equal(nycSubway({ ...local, ...change }), null, JSON.stringify(change));
});

test("an R188 has two coupled units, eleven three-door cars and room at both ends for the sliding doors", () => {
  const { cars, long, nose, coach } = nycSubway(local);
  assert.equal(cars.length, 11);
  assert.deepEqual(cars.flatMap((car, i) => car === "mid" ? [] : [[i, car]]), [[0, "cab"], [4, "-cab"], [5, "cab"], [10, "-cab"]]);
  assert.equal(coach.middleDoor, true);
  const lengths = cars.map((car) => car === "mid" ? long[1] : long[0]);
  assert.ok(lengths.every((m) => m * 0.24 >= Math.max(1.2, nose) + 0.72));
  assert.ok(Math.abs(lengths.reduce((sum, m) => sum + m + 0.6, -0.6) - 172.11) < 0.01);
});
