import test from "node:test";
import assert from "node:assert/strict";
import { Vector2 } from "three";
import { chainsOf, colorOf, cover, cutFree, dug, flatTop, intervalOf, layRails, netOf, raise, refit, surveyed, unpacked } from "../src/builder/trains.mjs";
import { checkRailGround, checkRails } from "../src/check.mjs";
import { project } from "../src/builder/geo.mjs";
import { gatesOf } from "../src/engine/gates.ts";
import { buildRails, lineOf } from "../src/engine/rails.ts";
import { timeline } from "../src/engine/timetable.ts";
import { moveCars } from "../src/engine/traffic.ts";

// A small place on the equator, where a degree is as long in both directions.
const M = 111320, center = [0, 0], reach = 1500, at = ([x, y]) => ({ lat: y / M, lon: x / M });
const way = (id, tags, line) => ({ type: "way", id, tags, nodes: line.map((p) => p[2] ?? Number(`${id}${Math.abs(Math.round(p[0]))}${Math.abs(Math.round(p[1]))}`)), geometry: line.map(at) });
const stop = (id, x, y = 0) => ({ type: "node", id, tags: { railway: "stop" }, ...at([x, y]) });
const line = (tags, ways, stops) => ({ type: "relation", id: 1, tags: { type: "route", route: "train", ...tags }, members: [...stops.map((ref) => ({ type: "node", ref, role: "stop" })), ...ways.map((ref) => ({ type: "way", ref, role: "" }))] });
const scene = (more = {}) => ({ roads: [], decks: [], water: [], ...more });
const rail = { railway: "rail", electrified: "contact_line" };
const lay = (ways, relations = [], spots = [], more, bridges = []) => layRails([ways, relations, spots, [], bridges], { center, reach }, scene(more));
const highest = (rails) => Math.max(...rails.tracks.flatMap((t) => lineOf(t, 1).map((p) => p.y)));

test("colors and intervals are read as people write them, and nothing is made up from the rest", () => {
  assert.deepEqual(["#E32017", "00782a", "#abc", "red", "pinkish", undefined].map(colorOf), ["#e32017", "#00782a", "#aabbcc", "#c8102e", null, null]);
  assert.deepEqual(["10", "00:10", "01:30:00", "4-6", "", "often"].map((interval) => intervalOf({ interval })), [600, 600, 5400, 240, null, null]);
});
test("tracks lie on the ground, and a place without any above it has no file", () => {
  assert.ok(highest(lay([way(1, rail, [[-900, 0], [900, 0]])])) < 0.5);
  assert.equal(lay([way(1, { ...rail, tunnel: "yes" }, [[-900, 0], [900, 0]])]), null);
  assert.equal(lay([]), null);
});
test("a train on a railway for tourists is slow, unless the map says how fast it goes", () => {
  const tour = { railway: "rail", usage: "tourism" }, speed = (tags) => lay([way(1, tags, [[-900, 0, 1], [900, 0, 2]])], [line({ name: "Beach Train" }, [1], [])]).routes[0].speed;
  assert.deepEqual([{ railway: "rail" }, tour, { ...tour, maxspeed: "50" }].map(speed), [24, 9, 13.9]);
});
test("a bridge clears the road it crosses, and the tracks climb to it no faster than a train can", () => {
  const net = netOf([way(1, rail, [[-900, 0, 1], [-20, 0, 2]]), way(2, { ...rail, bridge: "yes", layer: "1" }, [[-20, 0, 2], [20, 0, 3]]), way(3, rail, [[20, 0, 3], [900, 0, 4]])], ({ lat, lon }) => [lon * M, lat * M], reach);
  const rails = lay([way(1, rail, [[-900, 0, 1], [-20, 0, 2]]), way(2, { ...rail, bridge: "yes", layer: "1" }, [[-20, 0, 2], [20, 0, 3]]), way(3, rail, [[20, 0, 3], [900, 0, 4]])], [], [], { roads: [[10, 0, -400, 0, 400]] });
  assert.equal(net.parts.size, 3);
  const all = rails.tracks.flatMap((t) => lineOf(t, 1)), over = all.filter((p) => Math.abs(p.x) <= 20);
  assert.ok(over.length && over.every((p) => p.y > 5.5 && p.y < 8), `${over.map((p) => p.y)}`);
  for (const t of rails.tracks) { const l = lineOf(t, 1); for (let i = 1; i < l.length; i++) assert.ok(Math.abs(l[i].y - l[i - 1].y) <= Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z) * 0.05 + 0.11); }
});
test("a rack railway follows its mountain, where other tracks need a bank", () => {
  // The ground climbs 1 in 6 toward the east.
  const across = 101, up = Array.from({ length: across * across }, (_, k) => Math.round((((k % across) * 32) / 6) * 10)), hills = { half: 1600, across, low: 0, steps: up.map((v, i) => v - (up[i - 1] ?? 0)) };
  const above = (tags) => Math.max(...lay([way(1, { railway: "narrow_gauge", ...tags }, [[-900, 0, 1], [900, 0, 2]])], [], [], { hills }).tracks.flatMap((l) => lineOf(l, 1).map((p) => p.y - (p.x + 1600) / 6)));
  assert.ok(above({ rack: "abt" }) < 1, `${above({ rack: "abt" })}`);
  assert.ok(above({ rack: "no" }) > 5);
});
test("a track under a road bridge stays on the ground", () => assert.ok(highest(lay([way(1, rail, [[-900, 0], [900, 0]])], [], [], { decks: [[10, 0, -400, 14, 0, 400, 14]] })) < 0.5));
test("tracks lie on their own bridge where the map has its height, even under a road bridge beside them", () => {
  const over = { ...rail, bridge: "yes", layer: "1" }, own = [3.5, -600, 0, 4, 600, 0, 4], road = way(9, { highway: "primary", bridge: "yes", layer: "2" }, [[-300, 6], [300, 6]]);
  const rails = lay([way(1, rail, [[-900, 0, 1], [-300, 0, 2]]), way(2, over, [[-300, 0, 2], [300, 0, 3]]), way(3, rail, [[300, 0, 3], [900, 0, 4]])], [], [], { decks: [own] }, [road]);
  const ups = rails.tracks.flatMap((t) => lineOf(t, 1)).filter((p) => Math.abs(p.x) <= 300).map((p) => p.y);
  assert.ok(ups.length && ups.every((y) => Math.abs(y - 2.35) < 0.3), `${ups}`);
});
test("a line follows its tracks in the map's order, whichever way each was drawn", () => {
  const net = netOf([way(1, rail, [[-900, 0, 1], [0, 0, 2]]), way(2, rail, [[900, 0, 3], [0, 0, 2]])], ({ lat, lon }) => [lon * M, lat * M], reach);
  const chains = (ids) => chainsOf(ids, net).map((l) => [net.nodes[l[0]].x, net.nodes[l.at(-1)].x].map(Math.round));
  assert.deepEqual(chains([1, 2]), [[-900, 900]]); assert.deepEqual(chains([2, 1]), [[900, -900]]);
});
test("trains run on the line's tracks in its color, and no two are ever in one place", () => {
  const tracks = [way(1, rail, [[-1700, 0], [1700, 0]]), way(2, rail, [[1700, 4], [-1700, 4]])], spots = [stop(11, 0), stop(12, 0, 4)];
  const rails = lay(tracks, [line({ ref: "S1", colour: "#00aa55" }, [1], [11]), line({ ref: "S1", colour: "#00aa55" }, [2], [12]), { ...line({ ref: "S2", interval: "5" }, [1], [11]), id: 3 }], spots);
  assert.deepEqual(checkRails(rails), []);
  assert.deepEqual([...new Set(rails.routes.map((r) => r.name))].sort(), ["S1", "S2"]);
  assert.ok(Object.values(rails.cars).some((c) => c.paint.includes("#00aa55")));
  assert.ok(rails.routes.every((r) => r.stops.length === 1));
  // Every 5 s, trains on the same track are more than a train apart.
  const running = rails.trips.map(([r, name, start]) => { const cars = rails.trains[name].cars, long = cars.reduce((s, c) => s + rails.cars[c.replace(/^-/, "")].long + 0.6, 0) - 0.6; return { r, start, long, time: timeline(rails.routes[r], long, rails.trains[name].speed) }; });
  for (let t = 0; t < rails.period; t += 5) {
    const here = running.flatMap((q) => { const s = (((t - q.start) % rails.period) + rails.period) % rails.period; return s < q.time.total ? [{ track: rails.routes[q.r].line[1] > 20, front: q.time.at(s), long: q.long }] : []; });
    here.forEach((a, i) => here.slice(i + 1).forEach((b) => { if (a.track === b.track) assert.ok(a.front < b.front ? b.front - b.long > a.front : a.front - a.long > b.front, `two trains meet at ${t} s`); }));
  }
});
const subway = { railway: "subway", electrified: "rail" };
const flushing = { route: "subway", network: "NYC Subway", operator: "New York City Transit", ref: "7", colour: "#9a38a1" };
const southIsland = { route: "subway", network: "港鐵 MTR", operator: "香港鐵路有限公司 MTR Corporation", ref: "SIL", wikidata: "Q2041013", colour: "#b6bd00" };
const carOf = (rails, key) => rails.cars[key.replace(/^-/, "")];
const trainLength = (rails, train) => train.cars.reduce((sum, key) => sum + carOf(rails, key).long + 0.6, 0) - 0.6;

test("Flushing local and express share R188s, not the generic trains of a conflicting operator", () => {
  const track = way(1, subway, [[-1700, 0], [1700, 0]]);
  const services = [flushing, { ...flushing, ref: "<7>" }, { ...flushing, operator: "PATH" }];
  const rails = lay([track], services.map((tags, i) => ({ ...line(tags, [1], []), id: i + 1 })));
  assert.deepEqual(checkRails(rails), []);
  const byStock = new Map();
  for (const [r, name] of rails.trips) {
    if (!byStock.has(name)) byStock.set(name, new Set());
    byStock.get(name).add(rails.routes[r].name);
  }
  assert.deepEqual(byStock, new Map([["NYCT R188", new Set(["7", "<7>"])], ["metro #9a38a1", new Set(["7"])]]));
  const train = rails.trains["NYCT R188"];
  assert.equal(train.cars.length, 11);
  assert.deepEqual(train.cars.flatMap((key, i) => carOf(rails, key).nose ? [[i, key.startsWith("-")]] : []), [[0, false], [4, true], [5, false], [10, true]]);
  assert.equal(Number(trainLength(rails, train).toFixed(2)), 172.11);
  assert.deepEqual(carOf(rails, train.cars[0]), { fleet: "NYCT R188", long: 15.101, paint: ["#bfc2c4", "#b6babc", "#383b40", "#a2a7ac"], doors: "#adb1b4", middleDoor: true, nose: 0.35, front: "#25272e" });
  assert.ok(train.cars.every((key) => carOf(rails, key).fleet === "NYCT R188"));
  assert.equal(rails.trains["metro #9a38a1"].cars.length, 6);
  assert.ok(carOf(rails, rails.trains["metro #9a38a1"].cars[0]).paint.includes(flushing.colour));
  const running = rails.trips.map(([r, name, start]) => {
    const train = rails.trains[name], long = trainLength(rails, train);
    return { start, long, time: timeline(rails.routes[r], long, train.speed) };
  });
  for (let t = 0; t < rails.period; t++) {
    const here = running.flatMap(({ start, long, time }) => {
      const age = (t - start + rails.period) % rails.period;
      return age < time.total ? [[time.at(age) - long, time.at(age)]] : [];
    }).sort((a, b) => a[0] - b[0]);
    assert.ok(here.every(([tail], i) => i === 0 || tail >= here[i - 1][1]), `trains overlap at ${t} s`);
  }
});

test("South Island Line uses its three-car stock and its length when placing stops", () => {
  const track = way(1, subway, [[-900, 0], [1700, 0]]), spots = [stop(11, -750), stop(12, 0)];
  const forTags = (tags) => lay([track], [line(tags, [1], [11, 12])], spots);
  const rails = forTags(southIsland), generic = forTags({ ...southIsland, operator: "Other operator" });
  assert.deepEqual(checkRails(rails), []);
  assert.deepEqual(generic, forTags({ route: "subway", ref: "SIL", colour: southIsland.colour }));
  assert.ok(rails.trips.length);
  assert.ok(rails.trips.every(([r, key]) => rails.routes[r].name === "SIL" && key.startsWith("MTR S-Train")));
  const train = rails.trains["MTR S-Train"];
  assert.deepEqual(train.cars, ["MTR S-Train cab", "MTR S-Train mid", "-MTR S-Train cab"]);
  assert.deepEqual(train.cars.map((key) => carOf(rails, key).long), [22.37, 21.2, 22.37]);
  assert.equal(Number(trainLength(rails, train).toFixed(2)), 67.14);
  assert.deepEqual(carOf(rails, train.cars[0]), { fleet: "MTR S-Train", long: 22.37, paint: ["#e7e6e1", "#bd3440", "#c4c7c7", "#b8babb"], doors: "#42464b", middleDoor: true, nose: 1.4, front: "#e7e6e1" });
  assert.ok(train.cars.every((key) => carOf(rails, key).fleet === "MTR S-Train"));
  assert.ok(rails.routes.find((r) => r.starts).long < generic.routes.find((r) => r.starts).long, "shorter stock needs less track before the first platform");
});
test("Caltrain shares one seven-car electric fleet across Peninsula services, not the Gilroy diesel or other operators", () => {
  const route = { network: "Caltrain", from: "San Francisco", to: "Tamien", name: "Local", ref: "1XX" };
  const build = (tags) => lay([way(1, rail, [[-1700, 0], [1700, 0]])], [line(tags, [1], [])]);
  for (const tags of [route, { ...route, from: "San Jose Diridon", to: "San Francisco", name: "Express", ref: "5XX" }, { ...route, via: "Stanford", ref: undefined, name: "Weekend Pre-Game" }]) {
    const data = build(tags), train = data.trains[data.trips[0][1]], cars = train.cars.map((c) => data.cars[c.replace(/^-/, "")]);
    assert.deepEqual(checkRails(data), []);
    assert.equal(data.routes[0].name, `Caltrain ${tags.name}`);
    assert.equal(cars.length, 7);
    assert.ok(cars.every((c) => c.bilevel) && cars[0].nose && train.cars.at(-1).startsWith("-"));
    assert.ok(Math.abs(cars.reduce((s, c) => s + c.long + 0.6, -0.6) - 182.56) < 0.01);
    cars[1].look = "wagon";
    assert.ok(checkRails(data).some((m) => m.includes("bilevel")));
  }
  for (const tags of [{ ...route, ref: "8XX" }, { ...route, network: "Amtrak" }, { ...route, to: undefined }, { ...route, ref: undefined }]) {
    assert.ok(Object.values(build(tags).cars).every((c) => !c.bilevel));
  }
});
test("transposed Caltrain ways neither create a mid-track terminus nor move a call near the map edge", () => {
  const tags = { network: "Caltrain", from: "San Francisco", to: "Tamien", name: "Local", ref: "1XX" };
  for (const [gap, call] of [[-300, -700], [-1450, -1420]]) {
    const points = [-1700, gap, gap + 40, gap + 170, 1700].map((x, i) => [x, 0, i + 1]);
    const tracks = points.slice(1).map((p, i) => way(i + 1, rail, [points[i], p]));
    const routes = (ids) => lay(tracks, [line(tags, ids, [11])], [stop(11, call)]).routes;
    const through = routes([1, 3, 2, 4]);
    assert.deepEqual(through, routes([1, 2, 3, 4]));
    assert.equal(through.length, 1);
    assert.equal(through[0].stops.length, 1);
    assert.ok(!through[0].starts && !through[0].ends);
  }
});
test("the South County Connector uses a locomotive both ways even under Diridon's wires", () => {
  for (const [from, to] of [["San Jose Diridon", "Gilroy"], ["Gilroy", "San Jose Diridon"]]) {
    const data = lay([way(1, rail, [[-1700, 0], [1700, 0]])], [line({ network: "Caltrain", ref: "8XX", from, to }, [1], [])]);
    const cars = data.trains[data.trips[0][1]].cars.map((c) => data.cars[c.replace(/^-/, "")]);
    assert.equal(cars.filter((c) => c.look === "loco").length, 1);
    assert.ok(cars.every((c) => !c.bilevel));
  }
});

test("Skyline centers on a terminal stop, opens twelve doors once and reverses without disappearing or jumping", async (t) => {
  const center = [21.298, -157.84], point = (x, y) => project(center).from([2 * x, 2 * y]);
  const track = (id, a, b, x, y = 0) => ({ type: "way", id, nodes: [a, b], tags: { railway: "subway" }, geometry: [point(a === 1 ? -1700 : 0, 0), point(x, y)] });
  const platform = { type: "way", id: 3, tags: { railway: "platform" }, geometry: [point(-45, 2), point(45, 2), point(45, 6), point(-45, 6), point(-45, 2)] };
  const lay = (wikidata, extra = []) => layRails([[track(1, 1, 2, 0), track(2, 2, 3, 120), ...extra], [line({ route: "subway", wikidata }, [1], [2])], [{ ...stop(2, 0), ...point(0, 0) }], [platform], []], { center, reach }, scene());
  const data = lay("Q113001571"), [[inbound, name, start], [outbound, , turn]] = data.trips;
  assert.deepEqual(checkRails(data), []);
  assert.equal(data.trains[name].cars.length, 4);
  assert.equal(lay("Q113001571", [track(4, 2, 4, 50, 15)]).routes[0].line.at(-3), lay("other").routes[0].line.at(-3), "never follow a switch past the stop");
  assert.equal(data.routes[inbound].stops.length, 1);
  assert.deepEqual(data.routes[outbound].stops, []);
  const time = timeline(data.routes[inbound], 78.2, data.trains[name].speed);
  assert.ok(Math.abs(turn - start - time.total) < 1e-6);
  const rails = await buildRails(data, () => 0, { defines: {}, uniforms: {} }, async () => {});
  t.after(() => rails.dispose());
  const positions = (clock) => {
    rails.clock(clock);
    return rails.movers.filter((m) => m.y > -100).map((m) => m.x).sort((a, b) => a - b);
  };
  const waiting = positions(turn - 10);
  assert.equal(waiting.length, 4);
  assert.ok(Math.abs(waiting[0] + waiting[3]) < 0.1);
  assert.ok(Math.abs(waiting[3] - waiting[0] + 19.1 - 78.2) < 0.01);
  const opened = () => rails.group.children.flatMap((m) => ["aDoors", "aInnerDoors"].flatMap((key) => Array.from(m.geometry?.attributes[key]?.array ?? []))).filter(Boolean);
  assert.equal(opened().length, 12);
  for (const clock of [turn - 0.01, turn, turn + 0.01, turn + data.period]) {
    const here = positions(clock);
    assert.equal(here.length, 4);
    assert.ok(here.every((x, i) => Math.abs(x - waiting[i]) < 0.01));
    assert.equal(opened().length, 0);
  }
  assert.ok(positions(turn + 3)[0] < waiting[0] - 1);
});
test("a railway without a line on the map gets a train each way, for passengers where there is a station", () => {
  const track = [way(1, { railway: "rail" }, [[-1700, 0], [1700, 0]])], looks = (rails) => { assert.deepEqual(checkRails(rails), []); assert.equal(rails.trips.length, 2); return [...new Set(Object.values(rails.cars).map((c) => c.look))]; };
  assert.ok(looks(lay(track)).includes("wagon"));
  assert.ok(!looks(lay(track, [], [{ ...stop(5, 0), tags: { railway: "station" } }])).includes("wagon"));
  assert.equal(lay([way(1, { railway: "rail", service: "yard" }, [[-1700, 0], [1700, 0]])]).trips.length, 0);
});
test("a platform is cut back from the tracks along its whole side, and falls in two around one", () => {
  const ring = [[0, 0], [100, 0], [100, 10], [0, 10]], sizes = (ways) => cutFree(ring, ways, 1.7).map((r) => [0, 1].map((k) => [Math.min(...r.map((p) => p[k])), Math.max(...r.map((p) => p[k]))].map(Math.round)));
  assert.deepEqual(sizes([]), [[[0, 100], [0, 10]]]);
  assert.deepEqual(sizes([[-20, 0, 50, 0], [50, 0, 120, 0]]), [[[0, 100], [2, 10]]]);
  assert.deepEqual(sizes([[-20, 5, 50, 5], [50, 5, 120, 5]]).sort((a, b) => a[1][0] - b[1][0]), [[[0, 100], [0, 3]], [[0, 100], [7, 10]]]);
  assert.deepEqual(sizes([[-20, 1.8, 120, 1.8], [-20, 5.5, 120, 5.5], [-20, 9, 120, 9]]), [], "nothing is left that is too narrow to stand on");
});
test("a platform beside light rail or a metro is drawn, also where the map calls it a tram's or counts its level from the street", () => {
  const box = [[-60, 2], [60, 2], [60, 8], [-60, 8], [-60, 2]], drawn = (track, tags) => layRails([[way(1, { electrified: "contact_line", ...track }, [[-900, 0], [900, 0]]), way(2, { railway: "rail" }, [[-900, 400], [900, 400]])], [], [], [way(7, { railway: "platform", ...tags }, box)], []], { center, reach }, scene()).platforms.length;
  const LIGHT = { railway: "light_rail" }, METRO = { railway: "subway" }, RAIL = { railway: "rail" };
  assert.equal(drawn(LIGHT, { tram: "yes" }), 1, "light rail that the map calls a tram");
  assert.equal(drawn(METRO, { tram: "yes", subway: "yes" }), 1, "shared with a metro");
  assert.equal(drawn(RAIL, { tram: "yes" }), 0, "a tram stop that happens to lie beside a railway");
  assert.equal(drawn(RAIL, { bus: "yes" }), 0, "a bus stop beside a railway");
  assert.equal(drawn(METRO, { level: "-1" }), 1, "open tracks below the street");
  assert.equal(drawn({ ...METRO, tunnel: "yes" }, { level: "-1" }), 0, "a station in a tunnel");
  assert.equal(drawn(METRO, { level: "-1", tunnel: "yes" }), 0, "a platform in a tunnel under open tracks");
});
test("a station hall that a city names is open, though the map calls the tracks under its roof a tunnel", () => {
  const under = [[-100, 0, 2], [100, 0, 3]], ways = [way(1, rail, [[-900, 0, 1], under[0]]), way(2, { ...rail, tunnel: "yes" }, under), way(3, { ...rail, tunnel: "yes" }, [under[1], [900, 0, 4]])], stand = way(7, { railway: "platform", tunnel: "yes", layer: "-1" }, [[-60, 2], [60, 2], [60, 8], [-60, 8], [-60, 2]]);
  const lay = (halls) => layRails([ways, [], [], [stand], []], { center, reach }, scene(), undefined, { halls }), farthest = (rails) => Math.max(...rails.tracks.flatMap((t) => lineOf(t, 1).map((p) => p.x)));
  const outline = [[-101, -20], [101, -20], [101, 20], [-101, 20]].map((p) => { const { lat, lon } = at(p); return [lat, lon]; }), without = lay([]), named = lay([outline]);
  assert.equal(without.platforms.length, 0); assert.ok(farthest(without) < -99);
  assert.equal(named.platforms.length, 1); assert.ok(Math.abs(farthest(named) - 100) < 1, "the tunnel beyond the hall stays one");
});
test("a platform that the map draws over a track is kept, with room for the trains", () => {
  const stand = way(7, { railway: "platform" }, [[-60, 0.5], [60, 0.5], [60, 8], [-60, 8], [-60, 0.5]]), rails = layRails([[way(1, rail, [[-900, 0], [900, 0]])], [], [], [stand], []], { center, reach }, scene());
  assert.equal(rails.platforms.length, 1);
  assert.ok(lineOf(rails.platforms[0]).every((p) => -p.z > 1.6 && Math.abs(p.y - 1.1) < 0.11), `${JSON.stringify(lineOf(rails.platforms[0]))}`);
});
test("at a stacked station, the crossing railway neither splits a platform nor pulls it onto the other deck", () => {
  const bridge = { ...rail, bridge: "yes" };
  const tracks = [
    way(1, { ...bridge, layer: "4" }, [[-900, 0, 1], [900, 0, 2]]),
    way(2, { ...bridge, layer: "1" }, [[0, -900, 3], [0, 900, 4]]),
  ];
  const upper = way(3, { railway: "platform", layer: "4" }, [[-60, 2], [0, 2], [60, 2], [60, 7], [-60, 7], [-60, 2]]);
  const lower = way(4, { railway: "platform", layer: "1" }, [[2, -60], [7, -60], [7, 60], [2, 60], [2, 0], [2, -60]]);
  const { platforms } = layRails([tracks, [], [], [upper, lower], []], { center, reach }, scene());
  assert.equal(platforms.length, 2);
  assert.ok(lineOf(platforms[0]).every((p) => p.y > 11));
  assert.ok(lineOf(platforms[1]).every((p) => p.y < 9));
});
test("light rail in a street has its rails in the paving, and on a bed of its own beside it", () => {
  const tram = { ...rail, railway: "light_rail" }, kinds = (roads, line = [[-900, 0, 1], [900, 0, 2]]) => lay([way(1, tram, line)], [], [], { roads }).tracks.map((t) => t[0]);
  assert.deepEqual(kinds([[12, -2000, 0, 2000, 0]]), [7]);
  assert.deepEqual(kinds([[12, 0, -2000, 0, 2000]]), [0], "a street that only crosses it changes nothing");
  assert.deepEqual(kinds([[12, -2000, 0, -100, 0], [12, 100, 0, 2000, 0]]), [7], "a short gap between two pieces in the street is in the street too");
  assert.deepEqual(kinds([[12, -2000, 0, 0, 0]]).sort(), [0, 7]);
});
test("tracks keep what the map says about them, also where it says nothing at a switch", () => {
  const bart = { railway: "subway", gauge: "1676", electrified: "rail", operator: "BART" }, laid = layRails([[way(1, bart, [[-900, 0, 1], [0, 0, 2]]), way(2, { railway: "subway" }, [[0, 0, 2], [100, 0, 3]]), way(3, bart, [[100, 0, 3], [900, 0, 4]]), way(4, rail, [[-900, 50, 5], [900, 50, 6]])], [], [], [], []], { center, reach, id: "us/test" }, { roads: [] });
  assert.deepEqual(laid.systems.map((s) => [s.kind, s.gauge, s.power, s.sort]).sort(), [["rail", undefined, "wire", undefined], ["subway", 1676, "rail", "concrete"]]);
  assert.equal(laid.tracks.length, 2); assert.equal(laid.of.length, 2); assert.deepEqual(checkRails(laid), []);
});
test("reading only the kinds of tracks again keeps the trains and heights, and moves light rail into its street", () => {
  const tram = { railway: "light_rail", gauge: "1435", electrified: "contact_line" }, old = { period: 1200, cars: {}, trains: {}, tracks: [[0, -9000, 0, 30, 18000, 0, 0]], platforms: [], masts: [], routes: [], trips: [] };
  const next = refit(old, [[way(1, tram, [[-900, 0, 1], [900, 0, 2]])], [], [], [], []], { center, reach, id: "us/test" }, { roads: [[12, -2000, 0, 0, 0]] });
  assert.deepEqual(next.tracks.map((t) => t[0]).sort(), [0, 7]); assert.equal(next.tracks.find((t) => t[0] === 0)[3], 30);
  assert.deepEqual(next.systems, [{ kind: "light_rail", gauge: 1435, power: "wire" }]); assert.deepEqual(next.of, [0, 0]);
  assert.deepEqual(refit(next, [[way(1, tram, [[-900, 0, 1], [900, 0, 2]])], [], [], [], []], { center, reach, id: "us/test" }, { roads: [[12, -2000, 0, 0, 0]] }), next, "a second time changes nothing");
});
test("a street that crosses tracks at their height has gates, and a bridge over them has none", () => {
  const street = (heights) => ({ points: [new Vector2(0, -100), new Vector2(0, 100)], heights }), track = { line: [{ x: -100, y: 0.4, z: 0 }, { x: 100, y: 0.4, z: 0 }], at: [0, 200] };
  const { gates, crossings } = gatesOf([street(), street([7, 7])], [track, { ...track, line: track.line.map((p) => ({ ...p, z: -4 })) }], () => 0);
  assert.equal(crossings.length, 1, "two tracks side by side share a crossing");
  assert.deepEqual(gates[0].map((g) => [Math.round(g.at), g.way]), [[92, 1], [112, -1]]); assert.deepEqual(gates[1], []);
});
test("cars wait at a shut crossing with or without rules, and go on when it opens", () => {
  for (const rules of [null, { stops: [[]], round: { value: 0 } }]) {
    const car = { at: 20, speed: 10, now: 10, route: 0, total: 200, lengths: [200] }, crossing = { shut: true, trains: [] }, gates = [[{ at: 92, way: 1, crossing }, { at: 112, way: -1, crossing }]];
    const drive = (s) => { for (let t = 0; t < s; t += 0.05) moveCars([car], 0.05, rules, [[car]], gates); };
    drive(30); assert.ok(car.at > 85 && car.at <= 92.5, `${car.at}`); assert.ok(car.now < 0.2);
    crossing.shut = false; drive(5); assert.ok(car.at > 100, `${car.at}`);
  }
});
test("a crossing is shut while a train comes and passes, and open after", async () => {
  const rails = await buildRails({ period: 300, cars: { end: { long: 20, paint: ["#ffffff", "#2b8fd0", "#1f4f9e", "#c9ced2"] } }, trains: { short: { cars: ["end", "-end"], speed: 20 } }, tracks: [[0, 0, 0, 0, 10000, 0, 0]], platforms: [], routes: [{ name: "a", line: [0, 0, 0, 10000, 0, 0], long: 1000, speed: 20, stops: [], hidden: [] }], trips: [[0, "short", 0]] }, () => 0, { defines: {}, uniforms: {} }, async () => {});
  const [[gate]] = rails.cross([{ points: [new Vector2(500, -100), new Vector2(500, 100)] }]), shut = (t) => { rails.clock(t); return gate.crossing.shut; };
  assert.deepEqual([10, 22, 26, 40, 200].map(shut), [false, true, true, false, false]);
  assert.equal(rails.cross([{ points: [new Vector2(500, 50), new Vector2(500, 100)] }]), null);
});
test("a laser scan's height of a bridge counts more than an estimate, and carries the tracks on until the ground is as high", () => {
  const net = [way(1, rail, [[-900, 0, 1], [-100, 0, 2]]), way(2, { ...rail, bridge: "viaduct" }, [[-100, 0, 2], [100, 0, 3]]), way(3, rail, [[100, 0, 3], [900, 0, 4]])];
  // The deck is 20 m up, also for 48 m past the end that the map gives. One spot reads a post beside the track.
  const measured = (x) => (x > -101 && x < 149 ? (Math.abs(x) < 2 ? 27 : 20) : 0), rails = layRails([net, [], [], [], []], { center, reach }, scene(), () => {}, { measured });
  const up = (from, to) => rails.tracks.flatMap((t) => lineOf(t, 1)).filter((p) => p.x >= from && p.x <= to).map((p) => p.y);
  assert.ok(up(-100, 145).every((y) => Math.abs(y - 20.35) < 0.2), `${up(-100, 145)}`);
  assert.ok(up(860, 900).every((y) => y < 1));
});
test("no posts stand under a railway bridge that has a model of its own", () => {
  const net = [way(1, rail, [[-900, 0, 1], [-100, 0, 2]]), way(2, { ...rail, bridge: "yes" }, [[-100, 0, 2], [100, 0, 3]]), way(3, rail, [[100, 0, 3], [900, 0, 4]])], kinds = (models) => new Set(layRails([net, [], [], [], []], { center, reach }, scene(), () => {}, { models }).tracks.map((t) => t[0]));
  assert.ok(kinds([]).has(2)); assert.ok(!kinds([{ road: { along: [[0, -100 / M, 9], [0, 100 / M, 9]] } }]).has(2));
  // A station that holds up the tracks with columns of its own. Its two blocks leave the hall between them open.
  const station = { at: [0, 0], corners: [-1200, 0, -200, 400, 0, 0, 0, 0, 400, 1600, 0, -400, 400, 0, 0, 0, 0, 400], faces: [["#a9a69e", "plain", 0, 1, 2, 3, 4, 5]] };
  assert.ok(kinds([station]).has(2)); assert.ok(!kinds([{ ...station, carries: true }]).has(2)); assert.ok(kinds([{ ...station, carries: true, at: [1000 / M, 0] }]).has(2));
});
/** How high the rails are at x. */
const railAt = (rails, x) => { const all = rails.tracks.map((t) => lineOf(t, 1)); for (const l of all) for (let i = 1; i < l.length; i++) { const [p, q] = [l[i - 1], l[i]]; if ((p.x - x) * (q.x - x) <= 0 && p.x !== q.x) return p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x); } return null; };
/** Low ground in the west, and a hill 12 m high from x = 120 on. A bridge crosses a road at `road` and ends in the hill at x = 70. */
const intoHill = (road) => {
  const across = 51, half = 1500, up = Array.from({ length: across * across }, (_, i) => ((i % across) * 60 - half >= 120 ? 120 : 0)), steps = up.map((v, i) => v - (up[i - 1] ?? 0));
  return lay([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-900, 0], [-300, 0], [70, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[70, 0, 7], [140, 0], [700, 0]])], [], [], { hills: { half, across, low: 0, steps }, roads: [[14, road * 2, -400, road * 2, 400]] });
};
test("a bridge that ends in a hillside goes in under it, and keeps its height over a road where the slope leaves room", () => {
  for (const road of [-150, -90, -41, -33, -27]) { const rails = intoHill(road); assert.ok(railAt(rails, 69) < 3.5, `at the hill ${railAt(rails, 69)}`); assert.ok(railAt(rails, road) > 5.9, `over a road at ${road} m: ${railAt(rails, road)}`); }
});
test("a road close to the hill gets the room that is left, because the hill wins", () => {
  const rails = intoHill(20), mouth = railAt(rails, 69.5), over = railAt(rails, 20);
  assert.ok(mouth < 3.5, `at the hill ${mouth}`); assert.ok(over > mouth + 49 * 0.045 - 0.3 && over < 6, `over the road ${over}`);
});
test("the tracks in a long tunnel go from one mouth to the other in one gentle slope, even when the mouths are at different heights", () => {
  // Low ground, a hill 40 m high with a valley in it, and ground at 12 m behind it.
  const ground = (x) => (x > 590 ? 12 : x < -590 ? 0 : Math.abs(x) < 60 ? 6 : 40), ways = [way(1, rail, [[-1200, 0], [-600, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[-600, 0, 7], [600, 0, 8]]), way(3, rail, [[600, 0, 8], [1200, 0]])];
  const net = netOf(ways, ({ lat, lon }) => [lon * M, lat * M], reach), none = { near: () => [] }; raise(net, { ground, roads: none, bridges: none, wet: () => false });
  for (const l of net.links) { const [a, b] = [net.nodes[l.a], net.nodes[l.b]], climb = Math.abs(a.up - b.up) / l.long; assert.ok(climb < 0.07, `it climbs ${climb.toFixed(2)} at ${a.x.toFixed(0)}`); }
  for (const n of net.nodes) if (n.tunnel && Math.abs(n.x) < 540) assert.ok(n.up < n.under - 3, `it comes out of the ground at ${n.x.toFixed(0)}`);
});
/** The heights of a net on this ground, with nothing else around it. */
const raised = (ways, ground, more) => { const net = netOf(ways, ({ lat, lon }) => [lon * M, lat * M], reach), none = { near: () => [] }; raise(net, { ground, roads: none, bridges: none, wet: () => false, ...more }); return net; };
const steepest = ({ nodes, links }) => Math.max(...links.map((l) => Math.abs(nodes[l.a].up - nodes[l.b].up) / l.long));
test("a tunnel goes down from its only mouth no steeper than a track can, also where the ground above it falls faster", () => {
  for (const fall of [0.03, 0.05, 0.08, 0.15]) { const net = raised([way(1, rail, [[-300, 0], [0, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[0, 0, 7], [240, 0]])], (x) => 10 - Math.max(0, x) * fall); assert.ok(steepest(net) < 0.06, `ground that falls ${fall}: ${steepest(net).toFixed(2)}`); }
});
test("a bridge whose height is known goes down to a hill close by in one even slope", () => {
  // It is 8.35 m up until 60 m before the hill, and goes in about 3.5 m up.
  const net = raised([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-600, 0], [0, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[0, 0, 7], [400, 0]])], (x) => (x > 5 ? 8 : 0), { measured: (x) => (x < -60 ? 8 : null) });
  for (const l of net.links) { const [a, b] = [net.nodes[l.a], net.nodes[l.b]]; if (l.bridge) assert.ok(Math.abs(a.up - b.up) / l.long < 0.09, `a step of ${Math.abs(a.up - b.up).toFixed(1)} m at ${a.x.toFixed(0)}`); }
});
test("where three tunnels meet, the height doesn't depend on the order of the map's tracks", () => {
  const under = { ...rail, tunnel: "yes" }, ways = [way(1, rail, [[-900, 0], [-300, 0, 7]]), way(2, under, [[-300, 0, 7], [0, 0, 6]]), way(3, rail, [[900, 0], [300, 0, 8]]), way(4, under, [[300, 0, 8], [0, 0, 6]]), way(5, rail, [[0, 900, 50], [0, 300, 9]]), way(6, under, [[0, 300, 9], [0, 0, 6]])];
  const ground = (x, y) => (Math.hypot(x, y) < 270 ? 40 : x < -10 ? 0 : x > 10 ? 6 : 14), middle = [[0, 1, 2, 3, 4, 5], [4, 5, 2, 3, 0, 1], [2, 3, 4, 5, 0, 1]].map((order) => raised(order.map((i) => ways[i]), ground).nodes.find((n) => Math.hypot(n.x, n.y) < 1).up);
  for (const up of middle) assert.ok(Math.abs(up - middle[0]) < 0.05, middle.map((v) => v.toFixed(2)).join(", "));
});
test("a short bridge between two hills, whose height is known only in the middle, goes down evenly to both", () => {
  const under = { ...rail, tunnel: "yes" }, over = { ...rail, bridge: "yes", layer: "1" }, ways = [way(1, under, [[-400, 0], [-72, 0, 7]]), way(2, over, [[-72, 0, 7], [0, 0, 6]]), way(3, over, [[0, 0, 6], [72, 0, 8]]), way(4, under, [[72, 0, 8], [400, 0]])];
  for (const order of [[0, 1, 2, 3], [3, 2, 1, 0]]) {
    const net = raised(order.map((i) => ways[i]), (x) => (Math.abs(x) > 77 ? 8 : 0), { measured: (x) => (Math.abs(x) < 6 ? 8 : null) });
    for (const l of net.links) { const [a, b] = [net.nodes[l.a], net.nodes[l.b]]; if (l.bridge) assert.ok(Math.abs(a.up - b.up) / l.long < 0.09, `a step of ${Math.abs(a.up - b.up).toFixed(1)} m at ${a.x.toFixed(0)}`); }
  }
});
test("two tracks that part on a bridge and join again go down to a hill equally evenly", () => {
  const over = { ...rail, bridge: "yes", layer: "1" }, ways = [way(1, over, [[-600, 0], [-60, 0, 5]]), way(2, over, [[-60, 0, 5], [-48, 4], [-24, 4], [-12, 0, 6]]), way(3, over, [[-60, 0, 5], [-48, -4], [-24, -4], [-12, 0, 6]]), way(4, over, [[-12, 0, 6], [0, 0, 7]]), way(5, { ...rail, tunnel: "yes" }, [[0, 0, 7], [400, 0]])];
  for (const order of [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]]) {
    const net = raised(order.map((i) => ways[i]), (x) => (x > 5 ? 8 : 0), { measured: (x) => (x < -59 ? 8 : null) });
    for (const l of net.links) { const [a, b] = [net.nodes[l.a], net.nodes[l.b]], climb = Math.abs(a.up - b.up) / l.long; if (l.bridge) assert.ok(climb < 0.1, `it climbs ${climb.toFixed(2)} at ${a.x.toFixed(0)}, ${a.y.toFixed(0)}`); }
  }
});
test("the slope to one hill leaves the mouth of another tunnel where a train fits", () => {
  // A tunnel into a second hill, 6 m high, starts on the bridge itself.
  const over = { ...rail, bridge: "yes", layer: "1" }, under = { ...rail, tunnel: "yes" }, ways = [way(1, over, [[-600, 0], [-36, 0, 5]]), way(2, under, [[-36, 0, 5], [-36, 300]]), way(3, over, [[-36, 0, 5], [0, 0, 7]]), way(4, under, [[0, 0, 7], [400, 0]])];
  const net = raised(ways, (x, y) => (x > 5 ? 8 : y > 5 ? 6 : 0), { measured: (x) => (x < -71 ? 8 : null) }), mouth = net.nodes.find((n) => Math.abs(n.x + 36) < 1 && Math.abs(n.y) < 1);
  assert.ok(mouth.up < 1.5, `the mouth is ${mouth.up.toFixed(1)} m up`);
});
test("where a bridge branches to a second hill, each branch goes down as gently as it can", () => {
  const over = { ...rail, bridge: "yes", layer: "1" }, under = { ...rail, tunnel: "yes" };
  const ways = [way(1, under, [[-400, 0], [0, 0, 7]]), way(2, over, [[0, 0, 7], [48, 0, 5]]), way(3, over, [[48, 0, 5], [250, 0, 6]]), way(4, over, [[48, 0, 5], [96, -4, 9]]), way(5, under, [[96, -4, 9], [396, -104]]), way(6, over, [[250, 0, 6], [600, 0]])];
  for (const order of [ways, [...ways].reverse()]) {
    const net = raised(order, (x, y) => (x < -3 || (x > 100 && y < -5) ? 6 : 0), { measured: (x, y) => (x >= 249 && y > -2 ? 8 : null) });
    for (const l of net.links) { const [a, b] = [net.nodes[l.a], net.nodes[l.b]], climb = Math.abs(a.up - b.up) / l.long; if (l.bridge) assert.ok(climb < 0.06, `it climbs ${climb.toFixed(2)} at ${a.x.toFixed(0)}, ${a.y.toFixed(0)}`); }
  }
});
test("where two tunnels start at one mouth, the lower ground counts, in any order of the map's tracks", () => {
  const under = { ...rail, tunnel: "yes" }, ways = [way(1, { ...rail, bridge: "yes", layer: "1" }, [[-360, 0], [0, 0, 7]]), way(2, under, [[0, 0, 7], [200, 20]]), way(3, under, [[0, 0, 7], [200, -20]])];
  for (const order of [[0, 1, 2], [2, 1, 0]]) {
    const mouth = raised(order.map((i) => ways[i]), (x, y) => (x < 3 ? 0 : y > 0 ? 8.6 : 5.5)).nodes.find((n) => Math.hypot(n.x, n.y) < 1);
    assert.ok(mouth.up < 1.5, `the mouth is ${mouth.up.toFixed(1)} m up`);
  }
});

test("a track that goes under a road stays under it on its way to a hillside", () => {
  const over = { a: -150, b: -50, c: -150, d: 50, up: 7, to: 7, width: 8 }, bridge = { ...rail, bridge: "yes", layer: "1" };
  const net = raised([way(1, bridge, [[-360, 0], [0, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[0, 0, 7], [300, 0]])], (x) => (x > 5 ? 6 : 0), { roads: { near: (ax, ay, bx, by) => (Math.min(ax, bx) <= -150 && Math.max(ax, bx) >= -150 ? [over] : []) }, bridges: { near: () => [{ layer: 2, a: -150, b: -50, c: -150, d: 50 }] } });
  const under = net.nodes.filter((n) => Math.abs(n.x + 150) < 12);
  assert.ok(under.length && under.every((n) => n.up < 1.5), under.map((n) => n.up.toFixed(1)).join(" "));
});

// The steepest piece of a net's tracks above the ground.
const climbOf = ({ nodes, links }) => Math.max(...links.filter((l) => !l.tunnel).map((l) => Math.abs(nodes[l.a].up - nodes[l.b].up) / l.long));
const roadsNear = (list) => ({ near: (ax, ay, bx, by) => list.filter((r) => Math.min(ax, bx) - 8 <= Math.max(r.a, r.c) && Math.max(ax, bx) + 8 >= Math.min(r.a, r.c) && Math.min(ay, by) - 8 <= Math.max(r.b, r.d) && Math.max(ay, by) + 8 >= Math.min(r.b, r.d)) });

test("a high bridge over a valley is as high in the middle as at its ends, however long it is", () => {
  // The banks are 30 m high, and the valley between them is at 0. A train may climb 4.5%.
  for (const turned of [false, true]) {
    const line = [[-700, 0, 7], [700, 0, 8]], net = raised([way(1, rail, [[-1200, 0], [-700, 0, 7]]), way(2, { ...rail, bridge: "yes", layer: "1" }, turned ? line.reverse() : line), way(3, rail, [[700, 0, 8], [1200, 0]])], (x) => (Math.abs(x) < 690 ? 0 : 30));
    assert.ok(climbOf(net) < 0.05, `${climbOf(net)}`);
    assert.ok(Math.min(...net.nodes.map((n) => n.up)) > 29);
  }
});

test("a viaduct starts from a road bridge that it shares at that bridge's height", () => {
  const deck = { a: -300, b: 0, c: 0, d: 0, up: 4, to: 4, width: 10 };
  const net = raised([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-300, 0], [0, 0, 7], [400, 0]])], () => 0, { roads: roadsNear([deck]) });
  assert.ok(climbOf(net) < 0.05, `${climbOf(net)}`);
  assert.ok(Math.max(...net.nodes.map((n) => n.up)) > 6.9);
});

test("tracks take the height of the nearest of two roads side by side, in any order, and go evenly from one bridge onto the next", () => {
  const own = { a: -300, b: 1, c: 0, d: 1, up: 10, to: 10, width: 10 }, ramp = { a: -300, b: 5, c: 0, d: 5, up: 14, to: 14, width: 10 }, next = { a: 0, b: 1, c: 300, d: 1, up: 13, to: 13, width: 10 };
  for (const list of [[own, ramp, next], [next, ramp, own]]) {
    const net = raised([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-300, 0], [300, 0]])], () => 0, { roads: roadsNear(list) }), at = (x) => net.nodes.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).up;
    assert.ok(Math.abs(at(-200) - 10.35) < 0.1 && Math.abs(at(200) - 13.35) < 0.1, `${at(-200)} ${at(200)}`);
    assert.ok(climbOf(net) < 0.05, `${climbOf(net)}`);
  }
});

test("tracks on the lower deck of a road bridge stay under the road, also where it starts from a steep bank", () => {
  const deck = { a: -300, b: 0, c: 300, d: 0, up: 16, to: 16, width: 10 };
  const net = raised([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-280, 0], [280, 0]])], (x) => (x < -270 ? 14 : 0), { roads: roadsNear([deck]), bridges: { near: () => [{ layer: 2, a: -300, b: 0, c: 300, d: 0 }] } });
  const under = net.nodes.filter((n) => n.x > -250);
  assert.ok(under.length && under.every((n) => n.up < 16 - 5.5), under.map((n) => n.up.toFixed(1)).join(" "));
});

test("tracks that leave the lower deck of one bridge for the road of the next climb evenly, and the lower deck stays", () => {
  const over = { a: -300, b: 0, c: 0, d: 0, up: 16, to: 16, width: 10 }, next = { a: 0, b: 0, c: 300, d: 0, up: 16, to: 16, width: 10 };
  for (const list of [[over, next], [next, over]]) {
    const net = raised([way(1, { ...rail, bridge: "yes", layer: "1" }, [[-280, 0], [280, 0]])], () => 0, { roads: roadsNear(list), bridges: { near: (x) => [{ layer: x < 0 ? 2 : 1, a: -300, b: 0, c: 300, d: 0 }] } });
    assert.ok(climbOf(net) < 0.05, `${climbOf(net)}`);
    assert.ok(net.nodes.filter((n) => n.x < -20).every((n) => n.up < 10.5) && net.nodes.some((n) => n.x > 200 && n.up > 15));
  }
});

test("tunnels that part and meet again give one mouth, whichever the map lists first", () => {
  const tunnel = { ...rail, tunnel: "yes" }, ground = (x, y) => (x < 2 ? 0 : x > 5 && x < 15 && y > 0.5 ? 6 : 10);
  const ways = [way(1, { ...rail, bridge: "yes", layer: "1" }, [[-300, 0], [0, 0, 7]]), way(2, tunnel, [[0, 0, 7], [10, 1], [20, 0, 8]]), way(3, tunnel, [[0, 0, 7], [10, -1], [20, 0, 8]]), way(4, tunnel, [[20, 0, 8], [300, 0]])];
  const mouth = (w) => raised(w, ground).nodes.find((n) => Math.hypot(n.x, n.y) < 0.1).up;
  assert.ok(Math.abs(mouth(ways) - mouth([ways[0], ways[2], ways[1], ways[3]])) < 0.01, `${mouth(ways)} ${mouth([ways[0], ways[2], ways[1], ways[3]])}`);
});

test("the check finds tracks that were left behind when the ground was read again", () => {
  const on = (up) => ({ tracks: [[1, -10000, 0, up * 10 + 3, 20000, 0, 0]] }), hills = (h) => ({ half: 1500, across: 2, low: 0, steps: [h * 10, 0, 0, 0] });
  assert.deepEqual(checkRailGround(on(20), hills(20)), []);
  assert.match(checkRailGround(on(20), hills(120))[0], /100 m under the ground.*npm run trains/);
  assert.match(checkRailGround(on(20), hills(0))[0], /20 m over the ground/);
  assert.deepEqual(checkRailGround({ tracks: [[1, 0, 0, 0, 500, 0, 0]] }, hills(120)), []);
});
test("the check lets tracks cross deep valleys on banks, as long as they touch the hills between them", () => {
  // Ridges at 20 m every 400 m, with the ground at 0 between them. The tracks run level from ridge to ridge.
  const across = 31, row = Array.from({ length: across }, (_, i) => (i % 4 < 2 ? 200 : 0)), up = Array.from({ length: across }, () => row).flat();
  const hills = { half: 1500, across, low: 0, steps: up.map((h, i) => h - (i ? up[i - 1] : 0)) }, level = (h) => ({ tracks: [[1, -10000, 0, h * 10 + 3, 20000, 0, 0]] });
  assert.deepEqual(checkRailGround(level(20), hills), []);
  assert.match(checkRailGround(level(24), hills)[0], /at least 4 m over the ground.*npm run trains/);
  assert.match(checkRailGround(level(-5), hills)[0], /under the ground/);
});
test("tracks side by side lie at one height, and so do the two sides of a platform", () => {
  // The ground is 2 m higher a little north of the first track.
  const hill = (x, y) => (y > 3 ? 2 : 0), ways = (off) => [way(1, rail, [[-900, 0], [900, 0]]), way(2, rail, [[-900, off], [900, off]])];
  const apart = (off, order = [0, 1], platforms) => { const net = raised(order.map((i) => ways(off)[i]), hill, { platforms }), up = (y) => net.nodes.filter((n) => Math.abs(n.y - y) < 0.1 && Math.abs(n.x) < 50).map((n) => n.up); return Math.max(...up(off)) - Math.min(...up(0)); };
  for (const order of [[0, 1], [1, 0]]) assert.ok(Math.abs(apart(5, order)) < 0.3, `${apart(5, order)}`);
  assert.ok(apart(14) > 1.8, "with nothing between them each stays on its own ground");
  assert.ok(Math.abs(apart(14, [0, 1], [[[-200, 2], [200, 2], [200, 12], [-200, 12]]])) < 0.3);
  assert.ok(raised(ways(5), (x, y) => (y > 3 ? 7 : 0)).nodes.some((n) => n.up < 1), "a track far below is on another level");
});
test("a platform is level from side to side, and one corner near a track on another level doesn't bend it", () => {
  const line = [0, 10, 20, 30, 40, 50, 60].flatMap((x) => [[x, 0], [x, 4]]), by = line.map(([x, y]) => [1.7, x === 60 && y === 4 ? 9 : 2 + x * 0.01]), up = flatTop(line, by);
  assert.ok(up.every((v, i) => Math.abs(v - (2 + line[i][0] * 0.01)) < 0.15), `${up.map((v) => v.toFixed(2))}`);
  line.forEach(([x], i) => { if (i % 2) assert.equal(up[i], up[i - 1], `level at ${x}`); });
  // Trains stop on one side only, and the track behind the platform lies higher.
  assert.ok(flatTop(line, line.map(([, y]) => (y ? [5, 8] : [1.7, 3]))).every((v) => v === 3), "the track at the edge decides");
  assert.deepEqual(flatTop([[0, 0], [30, 0]], [[2, 5], [9, 40]]).map(Math.round), [5, 5], "a spot with no track beside it follows the nearest one that has");
});
test("a platform between two levels of a station lies on one of them", () => {
  // Most of it lies beside the upper track, and a lower track crosses under its end.
  const line = [0, 10, 20, 30, 40].flatMap((x) => [[x, 0], [x, 6]]), by = line.map(([x, y]) => (y ? [1.7, 7] : x < 20 ? [2, 0.3, true] : [2, 0.3]));
  assert.deepEqual(flatTop(line, by.map(([d, up, across]) => (up < 1 ? [d, up, true] : [d, up, across]))), line.map(() => 7));
  const half = line.map(([x]) => (x < 20 ? [2, 0.3] : [2, 7]));
  assert.ok(new Set(flatTop(line, half)).size === 1 && [0.3, 7].includes(flatTop(line, half)[0]), "never halfway between them");
});
test("a platform lies on the level that the map gives it, when enough of it lies beside tracks there", () => {
  const line = [0, 10, 20, 30, 40, 50].flatMap((x) => [[x, 0], [x, 6]]), by = (n) => line.map((_, i) => (i < n ? [2, 9, false, 2] : [2, 1, false, 1]));
  assert.ok(flatTop(line, by(5)).every((v) => v === 1), "most corners decide without a layer");
  assert.ok(flatTop(line, by(5), 2).every((v) => v === 9), "the map's layer decides");
  assert.ok(flatTop(line, by(2), 2).every((v) => v === 1), "two corners are too few");
  assert.ok(flatTop(line, by(5), NaN).every((v) => v === 1));
});
test("a scan that sees a station's roof, or the street, for a while doesn't put the tracks up or down there", () => {
  for (const odd of [20, 2]) {
    const ways = [way(1, { ...rail, bridge: "yes", layer: "1" }, [[-400, 0], [400, 0]])], measured = (x) => (Math.abs(x) < 50 ? odd : 9), { nodes } = raised(ways, () => 0, { measured });
    const up = nodes.filter((n) => Math.abs(n.x) < 300).sort((a, b) => a.x - b.x).map((n) => n.up);
    assert.ok(up.length > 20 && up.every((v) => Math.abs(v - 9.35) < 0.6), `${up.map((v) => v.toFixed(1))}`);
  }
});
test("tracks that cross on the ground without a switch cross at one height, and a bridge over others keeps its room", () => {
  const at = (net, y) => net.nodes.filter((n) => Math.abs(n.y - y) < 1 && Math.hypot(n.x, n.y) < 8), ground = (x, y) => (Math.abs(y) < 3 && Math.abs(x) > 14 ? 1.5 : 0);
  const net = raised([way(1, rail, [[-600, 0], [600, 0]]), way(2, rail, [[-250, -120], [250, 120]])], ground), cross = net.nodes.filter((n) => Math.hypot(n.x, n.y) < 13).map((n) => n.up);
  assert.ok(cross.length > 2 && Math.max(...cross) - Math.min(...cross) < 0.5, `${cross}`);
  const over = raised([way(1, rail, [[-600, 0], [600, 0]]), way(2, { ...rail, bridge: "yes", layer: "1" }, [[0, -60], [0, 60]]), way(3, rail, [[0, -600], [0, -60]]), way(4, rail, [[0, 60], [0, 600]])], () => 0);
  assert.ok(Math.min(...over.nodes.filter((n) => n.bridge && Math.abs(n.y) < 6).map((n) => n.up)) - Math.max(...at(over, 0).filter((n) => !n.bridge).map((n) => n.up)) > 5.5);
});

// Ground with a cutting 6 m deep and 8 m wide along the x axis, up to a tunnel's mouth at x = 0. Behind it the hill lies over the tracks.
const cutting = (x, y) => (x < 0 && Math.abs(y) < 4 ? 0 : 6);
test("tracks in a cutting with steep walls stay on its floor all the way into the tunnel", () => {
  const { nodes, links } = raised([way(1, rail, [[-600, 0], [0, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[0, 0, 7], [500, 0]])], cutting), open = nodes.filter((n) => n.links.some((l) => !links[l].tunnel));
  assert.ok(open.length > 5 && open.every((n) => n.up < 1), `${Math.max(...open.map((n) => n.up))} m`);
});
test("two tracks with a wall between them keep their own heights, and two on one bed share theirs", () => {
  const ways = [way(1, rail, [[-600, 0], [600, 0]]), way(2, rail, [[-600, 5], [600, 5]])], gap = (high) => { const { nodes } = raised(ways, (x, y) => (y > 2.4 ? high : 0)), mean = (y) => { const l = nodes.filter((n) => Math.abs(n.y - y) < 1); return l.reduce((a, n) => a + n.up, 0) / l.length; }; return mean(5) - mean(0); };
  assert.ok(gap(3) > 2.6, `${gap(3)}`); assert.ok(gap(0.8) < 0.4, `${gap(0.8)}`);
});
test("tracks on a lower deck go straight into the hill, though the street on the hill is higher", () => {
  const road = { a: -600, b: 0, c: 100, d: 0, up: 20, to: 20, width: 12 }, rows = [way(1, { ...rail, bridge: "yes", layer: "1" }, [[-300, 0], [0, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[0, 0, 7], [400, 0]])], ground = (x) => (x < -4 ? 0 : 20);
  const { nodes, links } = raised(rows, ground, { roads: roadsNear([road]), bridges: { near: () => [{ a: -600, b: 0, c: 100, d: 0, layer: 2 }] } }), mouth = nodes.find((n) => n.links.some((l) => links[l].tunnel) && n.links.some((l) => !links[l].tunnel));
  assert.ok(mouth.up < 16, `${mouth.up} m`);
});
const net = (ways) => netOf(ways, ({ lat, lon }) => [lon * M, lat * M], reach), slope = ({ nodes, links }) => Math.max(...links.filter((l) => !l.tunnel && l.long > 1).map((l) => Math.abs(nodes[l.a].up - nodes[l.b].up) / l.long));
test("where a city has a survey of its rail beds, the tracks lie on it, and a street that dips under them doesn't pull them down", () => {
  const beds = (x) => (Math.abs(x) < 12 ? 4 : 10 + x / 100), rows = net([way(1, rail, [[-600, 0, 1], [600, 0, 2]])]), up = surveyed(rows, beds);
  assert.ok(up.size > 20);
  for (const [i, v] of up) assert.ok(Math.abs(v - 0.4 - 10 - rows.nodes[i].x / 100) < 0.5, `${v} m at ${rows.nodes[i].x}`);
});
test("tracks cross a short bridge straight between the surveyed banks, and no steeper than a train can climb", () => {
  const ways = [way(1, rail, [[-500, 0], [-20, 0, 7]]), way(2, { ...rail, bridge: "yes", layer: "1" }, [[-20, 0, 7], [20, 0, 8]]), way(3, rail, [[20, 0, 8], [500, 0]])], beds = (x) => (Math.abs(x) < 18 ? 4 : 10);
  const rows = raised(ways, beds, { beds });
  for (const n of rows.nodes) assert.ok(Math.abs(n.up - 10.4) < 0.6, `${n.up} m at ${n.x}`);
  assert.ok(slope(rows) < 0.045, `${slope(rows)}`);
});
test("a short tunnel stays one where the survey shows a lid over it, and is open where it shows the tracks", () => {
  const make = (lid) => { const rows = net([way(1, rail, [[-400, 0], [-30, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[-30, 0, 7], [30, 0, 8]]), way(3, rail, [[30, 0, 8], [400, 0]])]); for (const l of rows.links) if (l.tunnel) { l.tunnel = false; l.short = true; } cover(rows, (x) => (Math.abs(x) < 30 ? lid : 0)); return rows.links.filter((l) => l.tunnel).length; };
  assert.ok(make(6) > 0); assert.equal(make(0.5), 0);
});
test("cuttings keep a surveyed short opening or station hall open, but still draw tunnel leads", () => {
  const ways = [way(1, rail, [[-400, 0], [-30, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[-30, 0, 7], [30, 0, 8]]), way(3, rail, [[30, 0, 8], [400, 0]])];
  const elements = [ways, [], [], [], []], place = { center, reach }, map = scene(), build = (options) => dug(layRails(elements, place, map, undefined, options), elements, place, map, options);
  const halls = [[[-31, -10], [31, -10], [31, 10], [-31, 10]].map((p) => { const { lat, lon } = at(p); return [lat, lon]; })];
  const enclosed = (r) => r.tracks.filter(([kind]) => kind >= 8).flatMap(([, ...row]) => unpacked(row));
  assert.ok(enclosed(build()).some((p) => p.up < -4), "without a survey or hall this is a cutting");
  assert.ok(enclosed(build({ beds: (x) => (Math.abs(x) < 30 ? 6 : 0) })).some((p) => Math.abs(p.x) < 20), "a surveyed lid still gets tunnel leads");
  for (const options of [{ beds: () => 0 }, { halls, beds: (x) => (Math.abs(x) < 30 ? 6 : 0) }]) {
    const { tracks } = build(options), open = tracks.filter(([kind]) => kind < 8).map(([, ...row]) => unpacked(row));
    assert.equal(enclosed({ tracks }).length, 0);
    assert.ok(open.some((l) => l[0].x < -30 && l.at(-1).x > 30 && l.every((p) => Math.abs(p.up - 0.4) < 0.15)));
  }
});
test("many short pieces at a tunnel's mouth don't outvote the long one under the hill", () => {
  const rows = net([way(1, rail, [[-400, 0], [-30, 0, 7]]), way(2, { ...rail, tunnel: "yes" }, [[-30, 0, 7], [-28, 0], [-26, 0], [-24, 0], [-22, 0], [30, 0, 8]]), way(3, rail, [[30, 0, 8], [400, 0]])]);
  for (const l of rows.links) if (l.tunnel) { l.tunnel = false; l.short = true; }
  cover(rows, (x) => (x > -21 && x < 30 ? 8 : 0));
  assert.ok(rows.links.some((l) => l.tunnel));
});
test("a place without a survey of its rail beds keeps the heights it had", () => {
  const ways = [way(1, rail, [[-600, 0, 1], [600, 0, 2]])], ground = (x) => x / 100, a = raised(ways, ground), b = raised(ways, ground, { beds: undefined });
  assert.deepEqual(a.nodes.map((n) => n.up), b.nodes.map((n) => n.up));
});
