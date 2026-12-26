import assert from "node:assert/strict";
import test from "node:test";
import { project } from "../src/builder/geo.mjs";
import { hasWalks } from "../src/builder/records.mjs";
import { buildScene } from "../src/builder/scene.mjs";
import { walksIn } from "../src/builder/walks.mjs";

const center = [-23.5615, -46.66], p = project(center);
const way = (line, tags = {}) => ({ type: "way", tags: { highway: "footway", ...tags }, geometry: line.map(p.from) });
const node = (point, tags = {}) => ({ type: "node", tags: { highway: "crossing", ...tags }, ...p.from(point) });
const street = way([[-100, 0], [0, 0], [100, 0]], { highway: "secondary" });
const make = (walks, ground = [], kind = "city") => buildScene({ center, reach: 1000, kind, map: { buildings: [], parts: [], ground, walks } }).scene;

test("walking paths draw no roads, sidewalks of their own or elevated passages", () => {
  assert.ok(hasWalks(center));
  assert.ok(!hasWalks([-22.94, -43.2]));
  const row = (y, tags) => way([[-30, y], [30, y]], tags);
  const walks = [
    way([[-3000, 0], [30, 0]], { width: "2,8" }), row(1, { surface: "asphalt" }),
    row(2, { highway: "path", surface: "earth", width: "77" }), row(3, { highway: "steps" }),
    row(4, { footway: "sidewalk" }), row(5, { footway: "traffic_island" }), row(6, { footway: "crossing" }),
    row(7, { level: "1" }), row(8, { layer: "-1" }), row(9, { indoor: "yes" }), row(10, { covered: "yes" }),
    row(11, { bridge: "boardwalk" }), row(12, { tunnel: "passage" }), row(13, { access: "private" }),
    row(14, { area: "yes" }), row(15, { foot: "no" }), way([[0, 1], [0, 1]]),
  ];
  const city = make(walks);
  assert.deepEqual(city.walks, [[0, 2.8, -2100, 0, 30, 0], [1, 2.5, -30, 1, 30, 1], [2, 1.6, -30, 2, 30, 2], [3, 2.5, -30, 3, 30, 3]]);
  assert.deepEqual(city.roads, []);
  assert.equal(city.decks, undefined);
  assert.equal(make(walks, [], "park").walks, undefined);
  assert.equal(make([]).walks, undefined);
});

test("a park path stops at a modeled garden, resumes and carries its width into the next section", () => {
  const first = way([[-40, 0], [40, 0]], { name: "Eixo", width: "6" });
  const next = way([[40, 0], [60, 0]], { name: "Eixo" });
  const { walks: paths, covered } = walksIn([next, first], [], [], p, 100, (q) => Math.abs(p.to(q)[0]) < 12);
  assert.deepEqual(covered, [[6, -12, 0, 12, 0]]);
  assert.deepEqual(paths, [[0, 6, 40, 0, 60, 0], [0, 6, -40, 0, -12, 0], [0, 6, 12, 0, 40, 0]]);
});

test("a marked midblock crossing follows the drawn road even when its node was simplified away", () => {
  const path = way([[-20, -20], [0, 0], [20, 20]], { footway: "crossing", width: "4" });
  const marked = node([0, 0], { crossing: "marked" });
  const city = make([path, marked], [street]);
  assert.deepEqual(city.roads, [[11, -100, 0, 100, 0]]);
  assert.deepEqual(city.walks, [[4, 4, -10, -10, 10, 10]]);
  assert.deepEqual(make([marked], [street]).walks, [[4, 3, 0, -10, 0, 10]]);
  const skew = way([[-20, -2], [0, 0], [20, 2]], { footway: "crossing" });
  assert.deepEqual(make([skew, marked], [street]).walks, [[4, 3, 0, -10, 0, 10]]);
  const bend = way([[-100, 0], [0, 1], [100, 0]], { highway: "secondary" });
  assert.deepEqual(make([node([0, 1], { "crossing:markings": "zebra" })], [bend]).walks, [[4, 3, 0, -10, 0, 10]]);
});

test("stripes require positive evidence of paint on a matching surface street", () => {
  const path = way([[0, -20], [0, 0], [0, 20]], { footway: "crossing", crossing: "uncontrolled" });
  const marked = node([0, 0], { crossing: "zebra" });
  for (const crossing of [{}, { crossing: "traffic_signals" }, { crossing: "unmarked" }, { crossing: "marked", "crossing:markings": "no" }]) {
    assert.equal(make([node([0, 0], crossing)], [street]).walks, undefined);
  }
  assert.equal(make([node([0, 0], { crossing: "unmarked" }), path], [street]).walks, undefined);
  assert.deepEqual(make([node([0, 0]), path], [street]).walks, [[4, 3, 0, -10, 0, 10]]);
  assert.equal(make([node([5, 0], { crossing: "marked" })], [street]).walks, undefined);
  for (const tags of [{ tunnel: "yes" }, { bridge: "yes" }, { highway: "motorway" }, { surface: "gravel" }]) {
    const actual = { ...street, tags: { ...street.tags, ...tags } };
    assert.deepEqual(walksIn([marked], [actual], [[11, -100, 0, 100, 0]], p, 200).walks, []);
  }
  assert.deepEqual(walksIn([marked], [street], [], p, 200).walks, []);
  assert.deepEqual(walksIn([marked], [street], [[11, -100, 4, 100, 4]], p, 200).walks, []);
});
