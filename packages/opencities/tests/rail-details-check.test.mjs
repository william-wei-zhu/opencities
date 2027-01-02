import test from "node:test";
import assert from "node:assert/strict";
import { checkRails } from "../src/check.mjs";

const deck = [0, 0, 0, 100, 0, 0, 0, 50, 0];
const rails = { tracks: [[1, 0, 0, 0, 100, 0, 0]], platforms: [deck, deck, deck, deck] };
const check = (fields) => checkRails({ ...rails, ...fields }).join("\n");

test("rail details are optional, including on maps without a timetable", () => {
  assert.deepEqual(checkRails({ tracks: [] }), []);
  assert.equal(check({ platformNames: [], equipment: {} }), "");
  assert.equal(check({
    platformNames: [[0, "w20", "東京"], [2, "w20", "東京"], [3, "r20", "東京"]],
    equipment: {
      buffers: [["n20", -20, 100, -3, 0]],
      signals: [["n21", 0, 0, 3, 359, -1], ["n22", 20, 0, 3, 90, 1]],
      crossings: [["n23", 10, 0, 3, 8.5, 1], ["n24", 10, 10, 3, 6, 2], ["n25", 10, 20, 3, 5, 3]],
    },
  }), "");
});

test("platform names need unique indices into the platforms and consistent source ids", () => {
  for (const platformNames of [null, {}, "Central", [null], [[0, "w20"]], [[0, "w20", "Central", "extra"]]]) {
    assert.match(check({ platformNames }), /platformNames/);
  }
  for (const index of [-1, 0.5, "0", 4]) assert.match(check({ platformNames: [[index, "w20", "Central"]] }), /index in "platforms"/);
  for (const platforms of [null, { 0: deck }, Array(1)]) assert.match(check({ platforms, platformNames: [[0, "w20", "Central"]] }), /index in "platforms"/);
  for (const id of [20, ["w20"], "n20", "w0", "w020", "r20-1", "w20\n", "w9007199254740992"]) {
    assert.match(check({ platformNames: [[0, id, "Central"]] }), /way or relation id/);
  }
  assert.match(check({ platformNames: [[0, "w20", "Central"], [0, "w21", "Central"]] }), /same platform twice/);
  assert.match(check({ platformNames: [[0, "w20", "Central"], [1, "w20", "West"]] }), /another name to the same map id/);
});

test("platform names must be safe single-line text", () => {
  for (const name of [null, ["Central"], "", " ", " Central", "Central\nStation", "Central\u202e", "<b>Central</b>", "a".repeat(256)]) {
    assert.match(check({ platformNames: [[0, "w20", name]] }), /plain, single-line name/);
  }
  for (const name of ["Central rail@example.org", "Central +1 234 567 8900"]) {
    const issue = check({ platformNames: [[0, "w20", name]] });
    assert.match(issue, /phone number or an email address/);
    assert.ok(!issue.includes(name));
  }
});

test("equipment needs correctly shaped lists with distinct map nodes across all kinds", () => {
  for (const equipment of [null, [], "buffers", { unknown: [] }, { signals: null }, { buffers: {} }]) {
    assert.match(check({ equipment }), /equipment/);
  }
  for (const [kind, row] of [["signals", null], ["buffers", ["n20", 0, 0, 0, 90, 1]], ["crossings", ["n20", 0, 0, 0, 7]]]) {
    assert.match(check({ equipment: { [kind]: [row] } }), /needs a map node id, three coordinates/);
  }
  for (const id of [20, ["n20"], "w20", "n0", "n020", "n9007199254740992"]) {
    assert.match(check({ equipment: { buffers: [[id, 0, 0, 0, 90]] } }), /needs its own OpenStreetMap node id/);
  }
  const buffer = ["n20", 0, 0, 0, 90];
  assert.match(check({ equipment: { buffers: [buffer, buffer] } }), /equipment\.buffers row 2 needs its own/);
  assert.match(check({ equipment: { buffers: [buffer], signals: [[...buffer, 1]] } }), /equipment\.signals row 1 needs its own/);
});

test("equipment rejects bad coordinates, bearings, sides, widths and flags", () => {
  for (const value of [0.5, "0", Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.match(check({ equipment: { buffers: [["n20", 0, 0, value, 90]] } }), /coordinates in decimeters/);
  }
  for (const value of [-1, 360, 90.5, "90"]) {
    const issues = check({ equipment: { buffers: [["n20", 0, 0, 0, value]], signals: [["n21", 0, 0, 0, value, 1]] } });
    assert.match(issues, /equipment\.buffers.*bearing/);
    assert.match(issues, /equipment\.signals.*bearing/);
  }
  for (const side of [0, 2, "-1", true]) {
    assert.match(check({ equipment: { signals: [["n20", 0, 0, 0, 90, side]] } }), /needs a side/);
  }
  for (const width of [0, -1, 101, Infinity, "8.5"]) {
    assert.match(check({ equipment: { crossings: [["n20", 0, 0, 0, width, 1]] } }), /needs a street width/);
  }
  for (const flags of [0, 4, "3", true]) {
    assert.match(check({ equipment: { crossings: [["n20", 0, 0, 0, 8.5, flags]] } }), /needs flags/);
  }
});
