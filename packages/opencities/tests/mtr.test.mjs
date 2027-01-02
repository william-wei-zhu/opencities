import test from "node:test";
import assert from "node:assert/strict";
import { mtr } from "../src/builder/mtr.mjs";

const sil = {
  route: "subway", network: "港鐵 MTR", operator: "香港鐵路有限公司 MTR Corporation",
  ref: "SIL", wikidata: "Q2041013",
};

test("only the MTR South Island subway route gets the S-Train, without replacing its line label", () => {
  const stock = mtr({ ...sil, name: "South Island Line", colour: "#b6bd00" });
  assert.ok(stock);
  assert.equal(stock.fleet, "MTR S-Train");
  assert.ok(!("name" in stock));

  for (const tags of [
    null,
    { ...sil, route: "light_rail" },
    { ...sil, route: "train" },
    { ...sil, network: "Hong Kong Tramways" },
    { ...sil, operator: "Other operator" },
    { ...sil, wikidata: undefined },
    { ...sil, wikidata: "Q409036" },
    { ...sil, ref: "AEL", wikidata: "Q409036" },
    { ...sil, ref: "KTL", wikidata: "Q736412" },
    { ...sil, ref: "EAL", wikidata: undefined },
    { ...sil, ref: "TCL", wikidata: "Q989358" },
    { ...sil, ref: "TML", wikidata: "Q5329661" },
    { ...sil, ref: "SILX" },
  ]) assert.equal(mtr(tags), null, JSON.stringify(tags));
});

test("three-car S-Train fits its published formation with two 0.6 m gaps", () => {
  const { cars, long: [end, mid], nose, coach } = mtr(sil);
  assert.deepEqual(cars, ["cab", "mid", "-cab"]);
  assert.equal(Number((2 * end + mid + 2 * 0.6).toFixed(2)), 67.14);
  assert.ok(nose > 0 && nose < end * 0.24 - 0.72, "front taper leaves room for a doorway");
  assert.equal(coach.middleDoor, true, "render the most doors the engine currently supports");
  assert.equal(coach.paint.length, 4);
});
