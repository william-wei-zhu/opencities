import assert from "node:assert/strict";
import { test } from "node:test";
import { wholeWater } from "../src/builder/extract.mjs";

const shore = [{ lat: 0, lon: 0 }, { lat: 0, lon: 1 }];
const lake = (id, tags, far) => ({ type: "relation", id, tags, members: [{ type: "way", role: "outer", geometry: shore }, { type: "way", role: "outer", geometry: far }] });

test("a lake cut open by the edge of a map file is asked for whole, and nothing else is", async () => {
  const cut = lake(1, { natural: "water" }, []), closed = lake(2, { natural: "water" }, shore), wood = lake(3, { natural: "wood" }, []), whole = lake(1, { natural: "water" }, shore), asked = [];
  const out = await wholeWater([cut, closed, wood], async (ids) => { asked.push(...ids); return [whole]; });
  assert.deepEqual(asked, [1]);
  assert.deepEqual(out, [whole, closed, wood]);
  await wholeWater([closed, wood], () => assert.fail("nothing is cut, so nothing should be asked"));
});
