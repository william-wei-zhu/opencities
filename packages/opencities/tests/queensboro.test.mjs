import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { queensboroEvidence } from "../src/engine/queensboro.ts";

const rails = JSON.parse(readFileSync(new URL("../../../places/us/new-york/rails.json", import.meta.url), "utf8"));
const audit = queensboroEvidence(rails);
const mm = (n) => +n.toFixed(3);

test("local and express share the south paths; both N variants and W share the north paths", () => {
  for (const data of [rails, { ...rails, tracks: rails.tracks.toReversed(), routes: rails.routes.toReversed(),
    platforms: rails.platforms.toReversed() }]) {
    const { sections } = queensboroEvidence(data);
    for (const [i, section] of sections.entries()) {
      assert.deepEqual(section.incomplete, []);
      assert.equal(section.rails.length, 4);
      assert.deepEqual(section.decks.map((d) => rails.platforms.indexOf(data.platforms[d.index])).sort(), [79, 80]);
      for (const p of section.paths) {
        const route = rails.routes.indexOf(data.routes[p.route]);
        const east = [0, 3, 7, 27, 29].includes(route);
        const south = [2, 3, 6, 7].includes(route);
        assert.equal(p.east, east);
        assert.deepEqual([p.expectedWay, p.expectedLevel], east ? ["w426103254", 3] : ["w426103255", 2]);
        assert.equal(p.relation, ({ 2: "r9720367", 3: "r9720366", 6: "r9699138", 7: "r9699137" })[route] ?? null);
        const track = south ? (east ? [2825, 2828, 2828] : [2568, 2568, 1798])[i] : east ? 1340 : 1634;
        assert.deepEqual(p.tracks.map((t) => rails.tracks.indexOf(data.tracks[t])), [track]);
        assert.equal(p.z > section.z, south);
      }
    }
  }
});

test("same-section heights contradict the stack and neither island provides a unique landing", () => {
  assert.deepEqual(audit.sections.map((s) => s.reversed), [[], ["7", "<7>", "N", "W"], ["7", "<7>", "N", "W"]]);
  const middle = audit.sections[1];
  assert.deepEqual([middle.x, middle.z], [3780, 1013]);
  assert.deepEqual(middle.rails.map((r) => [r.index, mm(r.y)]), [[1340, 25.725], [1634, 26.569], [2568, 32.212], [2828, 26.541]]);
  assert.deepEqual(middle.decks.map((d) => [d.index, mm(d.y), ...d.edges.map((e) => mm(e.y))]),
    [[79, 26.027, 26.57, 27.316], [80, 24.927, 26.57, 27.326]]);
  for (const p of middle.paths) assert.deepEqual(p.decks, p.east ? [79, 80] : []);
  assert.ok(audit.blockers.includes("inverted route heights"));
  assert.ok(audit.blockers.includes("missing or ambiguous geometry"));
});

test("missing evidence, one apparent island or duplicate tracks never enable signs or access", () => {
  const duplicate = queensboroEvidence({ ...rails, tracks: [...rails.tracks, rails.tracks[1340]] });
  assert.equal(duplicate.sections[1].paths.find((p) => p.route === 0).tracks.length, 2);
  const missing = queensboroEvidence({ ...rails, routes: rails.routes.filter((r) => r.name !== "W") });
  assert.deepEqual(missing.sections[1].incomplete, ["W"]);
  for (const result of [audit, duplicate, missing, queensboroEvidence({ ...rails, platforms: [rails.platforms[79]] }),
    queensboroEvidence({ ...rails, tracks: [], platforms: [], routes: [] })]) {
    assert.equal(result.deckAssignment, null);
    assert.deepEqual(result.signs, []);
    assert.equal(result.streetToDeck, null);
    assert.ok(result.blockers.includes("unverified landings"));
  }
});
