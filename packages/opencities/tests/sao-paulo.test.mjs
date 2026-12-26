import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { freeCrowns, peaksIn } from "../src/builder/crowns.mjs";
import { settle } from "../src/builder/gedtm.mjs";
import { project } from "../src/builder/geo.mjs";
import { photoKey, photosAt } from "../src/builder/ground.mjs";
import { channelsOf, cityPaths, gardensOf, hasCycleways } from "../src/builder/records.mjs";
import { buildScene } from "../src/builder/scene.mjs";
import { ibirapuera, ipiranga, mercado, paulista, SAO_PAULO_PHOTO, sampleCity, saoPauloHouses, sensorShift, utm23 } from "../src/builder/sao-paulo.mjs";

test("the Ibirapuera approaches follow their mapped walk only while it is open", () => {
  const center = [-23.56, -46.65], walk = { type: "way", id: 712333115, tags: { highway: "footway", footway: "sidewalk" } };
  const paths = cityPaths(center, [walk]);
  assert.equal(paths.length, 4);
  assert.equal(paths[0].tags.width, "8");
  assert.equal(walk.tags.width, undefined);
  assert.ok(paths.slice(1).every((e) => e.geometry.every(({ lat, lon }) => lat < -23.585 && lat > -23.588 && lon < -46.654 && lon > -46.657)));
  const measured = { ...walk, tags: { ...walk.tags, width: "7.4" } };
  assert.equal(cityPaths(center, [measured])[0].tags.width, "7.4");
  for (const tags of [{ access: "private" }, { foot: "no" }]) {
    const closed = [{ ...walk, tags: { ...walk.tags, ...tags } }];
    assert.equal(cityPaths(center, closed), closed);
  }
  assert.deepEqual(cityPaths(center, []), []);
  assert.deepEqual(cityPaths([-22.94, -43.2], [walk]), [walk]);
});

test("São Paulo keeps confident roofs off the streets, courts, pools and mapped buildings", () => {
  const center = [-23.56, -46.65], { from } = project(center);
  const square = (x, d = 12) => [[x - d, -d], [x + d, -d], [x + d, d], [x - d, d], [x - d, -d]].map(from);
  const home = (x, confidence = 0.801, found = "Google") => ({
    main: true, confidence, found, ring: square(x, 8).slice(0, -1).map(({ lat, lon }) => [lon, lat]),
  });
  const road = (x, tags = {}) => ({ type: "way", tags: { highway: "residential", ...tags }, geometry: [[x, -20], [x, 20]].map(from) });
  const lake = square(250);
  const ground = [
    road(60), road(300, { tunnel: "yes" }), road(450, { highway: "cycleway" }),
    { type: "way", tags: { leisure: "pitch" }, geometry: square(150) },
    { type: "way", tags: { leisure: "swimming_pool" }, geometry: square(200) },
    { type: "relation", tags: { natural: "water" }, members: [{ geometry: lake.slice(0, 3) }, { geometry: lake.slice(2) }] },
  ];
  const houses = [home(0), home(50), home(100, 0.8), home(150), home(200), home(250), home(300), home(350, 0.9, "Microsoft"), home(400, 0.84, "Microsoft")];
  const extra = saoPauloHouses([...houses, home(450)], [houses[0].ring], { center, ground });
  assert.deepEqual(extra, [houses[6], houses[7]]);
});

test("only Ipiranga's own drawings replace the trees and keep an extra house off the light well", () => {
  const center = [-23.5855774, -46.609716], { from } = project(center);
  const terrace = { id: "esplanada-do-museu-paulista" }, garden = { id: "jardim-frances-do-ipiranga" };
  assert.equal(gardensOf(center, [{ id: "museu-paulista" }]), null);
  assert.equal(gardensOf([-22.94, -43.2], [garden]), null);
  const tree = (id, x, y) => ({ type: "node", id, ...from([x, y]), tags: { natural: "tree", height: "5" } });
  const map = { buildings: [], parts: [], ground: [tree(1, 25, 33), tree(2, 0, 206), tree(3, -206, 210)] };
  const ring = [[-143, -24], [-134, -24], [-134, -14], [-143, -14]].map(from).map(({ lat, lon }) => [lon, lat]);
  const make = (...models) => {
    const { trees, counts, scene } = buildScene({ center, reach: 1000, kind: "city", map, garden: gardensOf(center, models), more: [{ ring }], crowns: [] });
    return [counts.trees, trees.length, scene.buildings.length];
  };
  assert.deepEqual(make(), [3, 18, 1]);
  assert.deepEqual(make(terrace), [2, 12, 0]);
  assert.deepEqual(make(garden), [2, 12, 1]);
  assert.deepEqual(make(terrace, garden), [1, 6, 0]);
});

test("a roof stays on the map when a contributor drew open spans underneath it", () => {
  const center = [-23.586, -46.658], { from } = project(center);
  const outline = [[-53, -31], [53, -31], [53, 31], [-53, 31], [-53, -31]].map(from);
  const roof = { type: "relation", id: 2738162, tags: { building: "roof", name: "Marquise", height: "5.284" },
    members: [{ type: "way", role: "outer", geometry: outline }] };
  const map = { buildings: [roof], parts: [], ground: [] };
  const draw = (...edits) => buildScene({ center, reach: 1000, kind: "city", map, edits });
  const id = "r2738162", edit = { id, sections: [{ base: 0, top: 0.15 }, { base: 4, top: 5 }] };
  assert.equal(draw().counts.drawn, 0);
  assert.equal(draw({ id, sections: [{ top: 5 }] }).counts.drawn, 0);
  assert.equal(draw({ ...edit, id: "w2738162" }).counts.drawn, 0);
  const { scene, facts } = draw(edit);
  assert.equal(facts[id].name, "Marquise");
  assert.equal(scene.buildings.length, 0);
  assert.equal(scene.parts[0][1], 8);
  assert.equal(scene.parts[0][9], id);
  assert.equal(roof.tags.min_height, undefined);
  roof.tags.min_height = "3";
  assert.equal(draw(edit).scene.parts[0][1], 6);
  roof.tags.location = "underground";
  assert.equal(draw(edit).counts.drawn, 0);
});

test("cycle tracks are clipped and kept separate from traffic, raised decks and park paths", () => {
  const center = [-23.5615, -46.65596], { from } = project(center);
  assert.ok(hasCycleways(center));
  assert.ok(!hasCycleways([-22.94, -43.2]));
  const track = (id, tags = {}, start = -50, end = 50) => ({
    type: "way", id, tags: { highway: "cycleway", ...tags }, geometry: [[start, id], [end, id]].map(from),
  });
  const ground = [
    track(1, { width: "4" }, -3000), track(2, { oneway: "yes" }), track(3, { width: "60", bridge: "no" }),
    track(4, { bridge: "yes" }), track(5, { tunnel: "building_passage" }), track(6, { access: "private" }),
    track(7, { area: "yes" }), track(8, {}, 10, 10), track(9, {}, 3000, 4000),
  ];
  const make = (kind, ground) => buildScene({ kind, center, reach: 1000, map: { buildings: [], parts: [], ground } }).scene;
  const city = make("city", ground);
  assert.deepEqual(city.cycleways, [[4, -2100, 1, 50, 1], [1.5, -50, 2, 50, 2], [2.5, -50, 3, 50, 3]]);
  assert.deepEqual(city.roads, []);
  assert.equal(city.decks, undefined);
  assert.equal(make("city", []).cycleways, undefined);
  const street = { ...track(11, { highway: "residential" }), geometry: [[50, 1], [25, 1], [-50, 1]].map(from) };
  const shared = { ...track(1), geometry: [[-60, 0], [-50, 1], [50, 1], [60, 0]].map(from) };
  assert.deepEqual(make("city", [shared, street]).cycleways, [[2.5, -60, 0, -50, 1], [2.5, 50, 1, 60, 0]]);
  assert.equal(make("city", [street, track(1)]).cycleways, undefined);
  const park = make("park", [track(1)]);
  assert.deepEqual(park.roads, [[2, -50, 1, 50, 1]]);
  assert.equal(park.cycleways, undefined);
});

test("São Paulo reads the CBERS pass without changing Rio or the rest of Brazil", () => {
  assert.equal(photosAt("br", [-23.557, -46.648]), SAO_PAULO_PHOTO);
  assert.equal(photoKey("br", [-22.94, -43.2]), "br");
  assert.equal(photosAt("br", [-23.95, -46.33]), null);
});

test("UTM zone 23S matches independent EPSG:32723 checks to a few centimeters", () => {
  for (const [lon, lat, east, north] of [
    [-46.648, -23.557, 331795.469, 7393851.341],
    [-46.635318, -23.535098, 333062.448, 7396291.561],
    [-46.6615, -23.58425, 330452.319, 7390817.774],
  ]) {
    const [x, y] = utm23(lon, lat);
    assert.ok(Math.hypot(x - east, y - north) < 0.03);
  }
  // The pass places downtown features east and north of their mapped positions.
  const [x, y] = sensorShift(-46.648, -23.557);
  assert.ok(x > 3 && x < 4 && y < -5 && y > -6);
});

test("crossing a CBERS tile edge reads the four neighbors and keeps north up", async () => {
  const seen = [];
  const tile = async (x, y) => { seen.push([x, y]); return Buffer.alloc(512 * 512 * 3, 50 + 40 * x + 80 * y); };
  const pixel = (lon, lat) => [lon + 511.5, 511.5 - lat];
  const photo = await sampleCity({ pixel, tile }, [-4, -4, 4, 4], 16);
  assert.deepEqual(seen, [[0, 0], [1, 0], [0, 1], [1, 1]]);
  const b = await sharp(photo).raw().toBuffer(), g = (x, y) => b[(y * 16 + x) * 3 + 1];
  assert.ok(g(0, 0) < g(15, 0) && g(15, 0) < g(0, 15) && g(0, 15) < g(15, 15));
  assert.ok(g(0, 0) < g(7, 0) && g(7, 0) < g(8, 0) && g(8, 0) < g(15, 0));
});

test("a canopy peak needs a shoulder and excludes missing pixels and low shrubs", () => {
  const grid = new Uint8Array(16 * 16).fill(3);
  grid[3] = 255;
  grid[7] = 18;
  assert.deepEqual(peaksIn(grid, 16), []);
  // The plateau straddles two cells. Keep one crown at its weighted pixel center.
  for (let j = 8; j < 12; j++) grid.fill(16, 16 * j + 4, 16 * j + 12);
  assert.deepEqual(peaksIn(grid, 16), [[6, 10, 16]]);
  grid[9 * 16 + 8] = 41;
  const [[x, y, height]] = peaksIn(grid, 16);
  assert.ok(x > 8 && x < 10 && y > 9 && y < 10);
  assert.equal(height, 30);
});

test("a continuous canopy keeps its high point and samples the wood between peaks", () => {
  const wood = new Uint8Array(16 * 16).fill(18);
  const points = peaksIn(wood, 16, true);
  assert.deepEqual(points, peaksIn(wood, 16, true));
  assert.deepEqual(points.filter((p) => !p[3]), [[2, 2, 18]]);
  assert.equal(points.length, 16);
  for (const [x, y, h, extra] of points) {
    assert.equal(h, 18);
    if (extra) assert.ok(x % 4 > 0 && x % 4 < 4 && y % 4 > 0 && y % 4 < 4);
  }
  // A bright pixel in an otherwise bare field isn't a wood.
  wood.fill(0);
  for (let y = 0; y < 4; y++) wood.fill(8, y * 16, y * 16 + 8);
  assert.deepEqual(peaksIn(wood, 16, true), [[2, 2, 8]]);
});

test("only mapped parks take the extra crowns and leave room for the pitch, path and water", () => {
  const rect = (x, half) => [[x - half, -half], [x + half, -half], [x + half, half], [x - half, half]];
  const points = [0, 14, 26, 50, 80, 120, 160, 200, 240, 280].map((x) => ({ x, y: 0, tall: x ? 13 : 30, extra: x !== 0 }));
  const { spots, groves } = freeCrowns(points, {
    h: 350, to: ({ x, y }) => [x, y], wetAt: ([x]) => x === 50, trees: [[160, 6, 12]],
    buildings: [{ ring: rect(200, 10) }], roads: [[4, 80, -50, 80, 40]], decks: [],
    green: [rect(100, 150), rect(100, 150)], pitches: [rect(120, 15)],
  });
  assert.deepEqual([...spots.values()], [[0, 0, 30]]);
  assert.deepEqual([...groves.values()], [[240, 0, 13]]);
});

test("estimated trees keep clear of a building, a road, water and mapped trees", () => {
  const center = [-23.55, -46.64], { from } = project(center);
  const square = (x) => [[x - 30, -30], [x + 30, -30], [x + 30, 30], [x - 30, 30], [x - 30, -30]].map(from);
  const map = {
    buildings: [{ type: "way", id: 1, tags: { building: "yes" }, geometry: square(0) }],
    parts: [],
    ground: [
      { type: "way", id: 2, tags: { highway: "primary" }, geometry: [[120, -100], [120, 100]].map(from) },
      { type: "way", id: 3, tags: { natural: "water" }, geometry: square(240) },
      { type: "node", id: 4, tags: { natural: "tree", height: "9" }, ...from([360, 0]) },
    ],
  };
  const crowns = [0, 120, 240, 360, 480, 481, 5000].map((x, i) => ({ ...from([x, 0]), tall: 10 + i }));
  const { trees, counts } = buildScene({ center, reach: 1000, kind: "city", map, crowns });
  assert.equal(counts.canopy, 1);
  assert.equal(counts.mappedTrees, 1);
  assert.deepEqual(Array.from(new Int16Array(trees.buffer, trees.byteOffset, trees.length / 2)), [360, 0, 90, 481, 0, 150]);
});

test("a diagonal wall leaves room on the sidewalk, a raised road does not", () => {
  const crowns = [[0, 0], [4, 0], [24, 0], [-26, 8], [-4, 24]].map(([x, y], i) => ({ x, y, tall: 12 - i }));
  const { spots } = freeCrowns(crowns, {
    h: 60, to: ({ x, y }) => [x, y], wetAt: () => false, trees: [],
    buildings: [{ ring: [[-24, 10], [10, -24], [-24, -24]] }],
    roads: [[6, -34, 24, 34, 24]], decks: [[10, 24, -40, 8, 24, 40, 10]],
  });
  assert.deepEqual([...spots.values()], [[0, 0, 12]]);
});

test("a tall trunk needs more room at the curb and a mapped tree cannot stand inside a house", () => {
  const crowns = [[-45, 7, 30], [-20, 7, 8], [10, -10, 30]].map(([x, y, tall]) => ({ x, y, tall }));
  const { standing, spots } = freeCrowns(crowns, {
    h: 100, to: ({ x, y }) => [x, y], wetAt: ([x]) => x > 70,
    trees: [[30, 0, 8], [45, 5, 8], [60, 24, 10], [75, 20, 12]],
    roads: [[5, -80, 0, 80, 0]], decks: [],
    buildings: [{ ring: [[50, 15], [65, 15], [65, 30], [50, 30]] }],
  });
  assert.deepEqual(standing, [[45, 5, 8]]);
  assert.deepEqual([...spots.values()], [[10, -10, 30], [-20, 7, 8]]);
});

test("only a plateau city lowers a rooftop bump at 800 m above sea level", () => {
  const at = (x) => ({ lat: -23.557, lon: -46.648 + x / 102000 });
  const road = [{ tags: { highway: "primary" }, geometry: [at(-300), at(300)] }];
  const tower = (lat, lon) => 800 + 30 * Math.exp(-(((lon + 46.648) / 0.0005) ** 2));
  const peak = (options) => settle(tower, road, options)(-23.557, -46.648);
  assert.equal(peak(), 830);
  const lower = peak({ near: 75, ceiling: 900 });
  assert.ok(lower >= 800 && lower < 810);
});

test("the two museum wings stand level above the pools of the Jardim Francês", () => {
  const lat = -23.5855774, lon = -46.609716, { from } = project([lat, lon]);
  const t = 5.1 * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  const before = (y, x) => 774 + (x - lon) * 6100 - (y - lat) * 2200;
  const after = ipiranga(before), at = (x, n, height = after) => {
    const q = from([2 * (x * c - n * s), 2 * (x * s + n * c)]);
    return height(q.lat, q.lon);
  };
  assert.equal(at(61, 0), at(-61, 0));
  assert.equal(at(-10, 54), at(10, 60));
  assert.equal(at(-22, 126), at(22, 140));
  assert.ok(at(0, 0) > at(0, 54) && at(0, 54) > at(0, 126));
  for (const [x, n] of [[-145, 60], [145, 50], [0, 246], [0, -90]]) assert.equal(at(x, n), at(x, n, before));
  assert.equal(ipiranga(() => null)(lat, lon), null);
});

test("the Ibirapuera canopy and pavilions share a floor without changing the lake", () => {
  const raw = (a, b) => 752 + 5 * Math.sin(a * 4500) + 4 * Math.sin(b * 4600);
  const park = ibirapuera(raw), middle = park(-23.5865, -46.6573);
  for (const at of [[-23.58857, -46.6545], [-23.58569, -46.65982], [-23.58389, -46.65919], [-23.58688, -46.65542]])
    assert.equal(park(...at), middle);
  for (const at of [[-23.5895, -46.6606], [-23.587, -46.661], [-23.564, -46.651]])
    assert.equal(park(...at), raw(...at));
  const empty = () => null;
  assert.equal(ibirapuera(empty), empty);
});

test("the two market entrances meet the same hall floor and the Tamanduateí keeps its level", () => {
  const lat = -23.5417394, lon = -46.6294214, { from } = project([lat, lon]);
  const a = 68 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const slope = (y, x) => 725 + (y - lat) * 6700 - (x - lon) * 8300, ground = mercado(slope);
  const point = (x, n) => from([2 * (x * c - n * s), 2 * (n * c + x * s)]);
  for (const x of [-77, -33, 0, 33, 77]) for (const n of [-52, 0, 52]) {
    const p = point(x, n);
    assert.equal(ground(p.lat, p.lon), 725);
  }
  for (const [x, n] of [[0, -90], [-240, 0], [230, 0], [0, 185]]) {
    const p = point(x, n);
    assert.equal(ground(p.lat, p.lon), slope(p.lat, p.lon));
  }
  assert.equal(mercado(() => null)(lat, lon), null);
});

test("the MASP span stays level with Paulista while the park and the streets descend", () => {
  const lat = -23.5615, lon = -46.6559624, { from } = project([lat, lon]);
  const a = 43.9 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const ground = paulista(() => 821);
  const at = (x, n) => {
    const p = from([2 * (x * c + n * s), 2 * (n * c - x * s)]);
    return ground(p.lat, p.lon);
  };
  for (const x of [-37, 0, 37]) for (const n of [-40, -24, -10, 10]) assert.equal(at(x, n), 815);
  assert.ok(Math.abs(at(0, -303) - 810) < 0.01);
  assert.ok(Math.abs(at(-3, 45.5) - 805.5) < 0.5);
  assert.ok(Math.abs(at(0, 72) - 802) < 0.01);
  assert.ok(at(50, 24) < at(50, -24));
  for (const [x, n] of [[250, 0], [-250, 0], [0, 190], [0, -430]]) assert.equal(at(x, n), 821);
  assert.equal(paulista(() => null)(lat, lon), null);
});

test("river heights follow the same datum when the São Paulo map moves", () => {
  const center = [-23.5615, -46.66], { from } = project(center);
  const geometry = [[-12, 130], [12, 130], [12, -140], [-12, -140], [-12, 130]].map(from);
  const way = { type: "way", tags: { natural: "water", water: "river" }, geometry, id: 423422691 };
  const main = channelsOf(center, 60, [way, { ...way, id: 1 }, { ...way, id: 6057358, type: "relation" }]);
  assert.equal(main.size, 1);
  const a = main.get(way.id);
  assert.equal(a.wall, true);
  assert.ok(Math.max(...a.edge.map(Math.abs)) <= 120);
  const south = from([0, -1000]);
  const b = channelsOf([south.lat, south.lon], 600, [way]).get(way.id);
  assert.ok(Math.abs(b.level - a.level - a.south / 2) < 0.001);
  assert.equal(channelsOf([-22.94, -43.2], 600, [way]), undefined);
});

test("the floating lookout requires the platform, its ramp and the upper canal", () => {
  const center = [-23.5615, -46.66], { from } = project(center);
  const pier = (id, path) => ({ id, geometry: path.map(from), tags: { man_made: "pier" }, type: "way" });
  const upper = { ...pier(4735146, [[0, -80], [0, 80], [90, 80], [90, -80], [0, -80]]), tags: { water: "river" } };
  const ramp = pier(1232030299, [[0, 0], [20, 0]]);
  const pad = pier(1232030300, [[20, 0], [20, 9], [36, 9], [36, -9], [20, -9], [20, 0]]);
  const at = (...ways) => channelsOf(center, 60, ways).get(upper.id)?.landing;
  assert.deepEqual(at(ramp, upper, pad), [0, 0, 20, 0, 8, 9, 0.58]);
  const backward = pier(1232030299, [[20, 0], [0, 0]]);
  assert.deepEqual(at(pad, backward, upper), at(ramp, upper, pad));
  assert.equal(at(pier(1232030299, [[1, 1], [1, 1]]), upper, pad), undefined);
  assert.equal(at(upper, pad), undefined);
  assert.equal(at(ramp, upper), undefined);
  assert.equal(at(ramp, pad), undefined);
});
