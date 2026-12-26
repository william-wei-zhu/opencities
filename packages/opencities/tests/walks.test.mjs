import assert from "node:assert/strict";
import test from "node:test";
import { project } from "../src/builder/geo.mjs";
import { hasWalks } from "../src/builder/records.mjs";
import { buildScene } from "../src/builder/scene.mjs";
import { walksIn } from "../src/builder/walks.mjs";
import { worldOf } from "../src/engine/explore/collide.ts";
import { streetNear } from "../src/engine/explore/street-near.ts";
import { deckGeometry } from "../src/engine/hills.ts";

const center = [-23.5615, -46.66], p = project(center);
const way = (line, tags = {}) => ({ type: "way", tags: { highway: "footway", ...tags }, geometry: line.map(p.from) });
const node = (point, tags = {}) => ({ type: "node", tags: { highway: "crossing", ...tags }, ...p.from(point) });
const street = way([[-100, 0], [0, 0], [100, 0]], { highway: "secondary" });
const make = (walks, ground = [], kind = "city") => buildScene({ center, reach: 1000, kind, map: { buildings: [], parts: [], ground, walks } }).scene;

const crossing = (tags = {}) => [
  way([[-95, 0], [-35, 0]]), way([[-35, 0], [11, 0], [35, 0]], { bridge: "yes", layer: "1", ...tags }), way([[35, 0], [95, 0]]),
];
const lake = { ...way([[-25, -50], [25, -50], [25, 50], [-25, 50], [-25, -50]]), tags: { natural: "water", water: "pond" } };

test("both approaches and open water are required for a separate footbridge", () => {
  const span = make(crossing({ width: "3" }), [lake]);
  assert.equal(span.walks.length, 2);
  assert.deepEqual(span.roads, []);
  assert.deepEqual(span.footbridges, [0]);
  assert.equal(span.decks[0][0], 3);
  assert.equal(span.deckColors.length, span.decks.length);
  for (const tags of [{ name: "A" }, { bridge: "viaduct" }, { footway: "sidewalk" }, { footway: "crossing" }, { foot: "no" }, { access: "private" }]) {
    assert.equal(make(crossing(tags), [lake]).footbridges, undefined);
  }
  assert.equal(make(crossing().slice(1), [lake]).decks, undefined);
  assert.equal(make(crossing()).decks, undefined);
});

test("Ibirapuera's arch carries a walker in both directions, with no car lane or invisible shoulder", () => {
  const links = crossing({ "bridge:structure": "humpback" });
  links[1].id = 86286533;
  const { decks, deckColors, footbridges } = make(links, [lake]);
  const [width, ...line] = decks[0], top = Math.max(...line.filter((_, i) => i % 3 === 2)) / 2;
  assert.equal(width, 4.5);
  assert.equal(top - line[2] / 2, 3.5);
  const geo = deckGeometry(decks, "#333333", deckColors, { footbridges });
  geo.computeBoundingBox();
  assert.ok(Math.abs(geo.boundingBox.max.y - top - 1.085) < 0.01);
  assert.equal(geo.boundingBox.max.z, width / 2);
  assert.ok(geo.attributes.normal.array.every(Number.isFinite));
  geo.dispose();
  assert.equal(streetNear([], decks, 0, 0, undefined, footbridges).y, top);
  assert.equal(streetNear([], decks, 0, 0, { left: false, facing: 0 }, footbridges), null);
  const world = worldOf([], () => 0, decks, undefined, [], [], footbridges);
  for (const dir of [-1, 1]) {
    let y = 0;
    for (let i = -180; i <= 180; i++) {
      const z = world.floor(i * dir / 10, y, 0);
      assert.ok(Math.abs(z - y) < 0.2);
      if (i === 0) assert.equal(z, top);
      y = z;
    }
    assert.equal(y, 0);
  }
  assert.equal(world.floor(0, top, width / 2 + 0.05), 0);
});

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

test("a sidewalk across a lawn can be the only path to a pavilion", () => {
  const park = way([[-110, -60], [110, -60], [110, 60], [-110, 60], [-110, -60]], { leisure: "park" });
  const walk = (line, tags) => way(line, { footway: "sidewalk", width: "3", ...tags });
  const links = [
    walk([[-99, 10], [99, 10]]), walk([[-99, 40], [99, 40]]), walk([[-99, 70], [99, 70]]),
    walk([[92, -40], [93, -40]]), walk([[-99, -32], [99, -32]], { access: "private" }),
    walk([[-99, -44], [99, -44]], { layer: "1" }), walk([[0, -12], [0, -52]]),
  ];
  assert.deepEqual(make(links, [street, park]).walks, [[0, 3, -99, 40, 99, 40], [0, 3, 0, -12, 0, -52]]);
  assert.equal(make(links, [street]).walks, undefined);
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
