import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { Line3, Matrix4, Raycaster, Vector3 } from "three";
import { bluePlatforms } from "../src/builder/chicago-stations.mjs";
import { platformSigns } from "../src/engine/chicago-stations.ts";
import { nearPit } from "../src/engine/pit.ts";
import { exitBoards, stateStreet } from "../src/engine/chicago-subway.ts";
import { applyEdits, flatten } from "../src/engine/data.ts";
import { roofsOf } from "../src/engine/embedded-rails.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { carryOf, roofAt } from "../src/engine/explore/carry.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { thingsOf } from "../src/engine/explore/things.ts";
import { footingOf } from "../src/engine/footing.ts";
import { solidsOf } from "../src/engine/pick.ts";
import { buildRails, GAP, lineOf, ROOFED } from "../src/engine/rails.ts";
import { distances } from "../src/engine/subway.ts";
import { timeline } from "../src/engine/timetable.ts";

const chicago = (file) => JSON.parse(readFileSync(new URL(`../../../places/us/chicago/${file}.json`, import.meta.url)));
const original = chicago("rails"), { center, reach } = chicago("place"), flat = () => 0;
const stations = ["North/Clybourn", "Clark/Division", "Chicago", "Grand", "Lake", "Monroe", "Jackson", "Harrison", "Roosevelt"];
const side = ["North/Clybourn", "Chicago", "Grand"];
const { data, access, tubes } = stateStreet(original, center);

test("only the paired State Street subway opens, with Red boards separate from the elevated ones", () => {
  const signs = platformSigns(data, center, access.wells).filter((s) => s.left < 0);
  const decks = Object.values(Object.groupBy(signs, (s) => s.deck));
  assert.deepEqual(decks.map(([s]) => s.name).sort(), [...stations, ...side].sort());
  const blocked = nearPit(access.wells, 0.4);
  for (const deck of decks) {
    assert.ok(deck.length > 1);
    for (const s of deck) for (const u of [-0.9, 0, 0.9])
      assert.ok(!blocked(s.x + u * s.dx, s.z + u * s.dz), s.name);
  }
  assert.ok(signs.every((s) => s.lines.join() === "Red"));
  assert.equal(data.of.length, data.tracks.length);
  original.routes.forEach((r, i) => {
    if (r.name !== "Red") assert.equal(data.routes[i], r);
    else {
      assert.ok(r.hidden.length);
      assert.deepEqual(data.routes[i].hidden, []);
      assert.deepEqual(data.routes[i].stops.map((s) => s[1]), r.stops.map((s) => s[1]));
    }
  });
  const missing = { ...original, routes: original.routes.filter((r) => r.name !== "Red" || r === original.routes.find((q) => q.name === "Red")) };
  assert.equal(stateStreet(missing, center).data, missing);
  const gap = [30, 200];
  const mixed = original.routes.map((r) => r.name === "Red" ? { ...r, hidden: [gap, ...r.hidden] } : r);
  const through = stateStreet({ ...original, routes: mixed }, center).data;
  for (const r of through.routes.filter((r) => r.name === "Red")) assert.deepEqual(r.hidden, [gap]);
});

test("both Red Line directions lose the sky at the actual portals, including the separate short tunnel", () => {
  const project = roofsOf(data.tracks);
  for (const route of data.routes.filter((r) => r.name === "Red")) {
    const line = lineOf(route.line), { at, nearest } = distances(line), scale = at.at(-1) / route.long;
    const spans = project({ line, at, scale });
    const expected = data.tracks.filter(([kind]) => kind >= ROOFED).map((track) => {
      const path = lineOf(track, 1);
      return [nearest(path[0]), nearest(path.at(-1))];
    }).filter((ends) => ends.every((p) => p.far < 0.5));
    assert.equal(expected.length, 2);
    assert.equal(spans.length, expected.length);
    for (const ends of expected) {
      const [from, to] = ends.map((p) => p.along / scale).sort((a, b) => a - b);
      assert.ok(spans.some(([a, b]) => Math.abs(a - from) < 0.1 && Math.abs(b - to) < 0.1));
    }
  }
});

test("the two halves of the State Street ceiling and gravel agree on where the lamps are", async (t) => {
  const tracks = original.tracks.filter((r) => r[0] >= ROOFED);
  const pair = { ...original, tracks, of: tracks.map((r) => original.of[original.tracks.indexOf(r)]),
    routes: original.routes.filter((r) => r.name === "Red"), trips: [] };
  const rails = await buildRails(pair, flat, { defines: {}, uniforms: {} }, async () => {}, "us", { color: "#aaa", flat: true }, { id: "us/chicago", center, roads: [] });
  t.after(() => rails.dispose());
  const surfaces = rails.group.children.filter((m) => m.material?.defines?.RAIL_LAMPS && m.material.depthWrite);
  for (const [x, z] of [[-667.78, 0], [-667.08, 40], [-665.42, 80]]) {
    const at = (up) => new Raycaster(new Vector3(x, -6, z), new Vector3(0, up, 0)).intersectObjects(surfaces, false).map(({ object, face, barycoord }) => {
      const { aAlong, aLamp } = object.geometry.attributes;
      const sample = (a) => barycoord.dot(new Vector3(a.getX(face.a), a.getX(face.b), a.getX(face.c)));
      return { track: sample(aAlong), light: sample(aLamp ?? aAlong) };
    });
    const hits = [...at(1), ...at(-1)];
    assert.equal(hits.length, 4, "inside both overlapping strips");
    assert.ok(Math.abs(hits[0].track - hits[1].track) > 1, "tie coordinates remain independent");
    for (const hit of hits) assert.ok(Math.abs(hit.light - hits[0].light) < 0.02, `different light at ${x}, ${z}`);
  }
});

test("Red Line station wayfinding and emergency signs share one sheet", async (t) => {
  let x, y, plate;
  const stack = [], labelsAt = [];
  const plates = [], pen = {
    save() { stack.push([x, y]); }, restore() { [x, y] = stack.pop(); }, translate(a, b) { x = a; y = b; }, beginPath() {}, rect() {}, clip() {}, fillRect() {},
    createLinearGradient() { return { addColorStop() {} }; }, moveTo() {}, lineTo() {}, arc() {}, fill() {},
    measureText() { return { width: 100 }; },
    fillText(text, a, b) {
      labelsAt.push({ text, x: x + a, y: y + b });
      if (text === "EMERGENCY") plate = { x: x + a, y: y + b };
      else if (plate && text !== "EXIT") plate.address = text;
    },
    scale(direction) { if (plate) plates.push({ ...plate, direction }); plate = undefined; },
  };
  globalThis.Path2D = class { arc() {} };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  t.after(() => { delete globalThis.document; delete globalThis.Path2D; });
  const tracks = original.tracks.filter((r) => r[0] >= ROOFED);
  const pair = { ...original, tracks, of: tracks.map((r) => original.of[original.tracks.indexOf(r)]),
    routes: original.routes.filter((r) => r.name === "Red"), trips: [] };
  const rails = await buildRails(pair, flat, { defines: {}, uniforms: {} }, async () => {}, "us", { color: "#aaa", flat: true }, { id: "us/chicago", center, roads: [] });
  t.after(() => rails.dispose());
  const walls = rails.group.children.filter((m) => m.geometry?.hasAttribute("aRise"));
  assert.ok(walls.length && walls.every((m) => m.material.defines.CTA_WALL && m.material.uniforms.uRailLamp));
  const sheet = rails.group.children.flatMap((g) => g.children).find((m) => m.material?.map?.isCanvasTexture);
  const { position, uv, color } = sheet.geometry.attributes, { width, height } = sheet.material.map.image;
  await t.test("each stair gets one Red header and both faces point across the island toward the correct tracks", () => {
    const headers = [], guides = [];
    const tracks = tubes.map((tube) => {
      const path = lineOf(tube, 1).map(({ x, z }) => new Vector3(x, 0, z));
      return path.slice(1).map((p, i) => new Line3(path[i], p));
    });
    for (let i = 0; i < position.count; i += 4) {
      const from = uv.getX(i) * width, to = uv.getX(i + 1) * width;
      if (to <= from) continue;
      const words = labelsAt.filter(({ x, y }) => x > from && x < to && 1 - y / height < uv.getY(i) && 1 - y / height > uv.getY(i + 2));
      const corner = (j) => new Vector3().fromBufferAttribute(position, i + j);
      const mid = corner(0).lerp(corner(3), 0.5);
      if (words.some(({ text }) => text === "cta Red Line")) {
        const entry = access.entries.find(({ mouth }) => Math.hypot(mouth.x - mid.x, mouth.z - mid.z) < 0.1);
        assert.equal(words[0].text, entry.name);
        headers.push(entry.name);
      }
      if (words.some(({ text }) => text === "Board")) {
        const entry = access.entries.find(({ island }) => island && Math.hypot(island.x - mid.x, island.z - mid.z) < 0.1);
        const right = corner(1).sub(corner(0)).normalize();
        for (const [k, dest] of ["95th/Dan Ryan", "Howard"].entries()) {
          const label = words.find(({ text }) => text === dest);
          const at = mid.clone().setY(0).addScaledVector(right, label.x < (from + to) / 2 ? -3.5 : 3.5);
          assert.ok(tracks[k].some((track) => track.closestPointToPoint(at, true, new Vector3()).distanceTo(at) < 1), `${entry.name}: ${dest}`);
        }
        guides.push(entry.name);
      }
    }
    assert.deepEqual(headers.sort(), access.entries.flatMap(({ name }) => [name, name]).sort());
    assert.deepEqual(guides.sort(), stations.filter((s) => !side.includes(s)).flatMap((s) => [s, s]).sort());
  });
  const sites = [[41.90803, -87.64552], [41.90157, -87.62836], [41.88638, -87.62796], [41.86405, -87.62736]].map(flatten(center));
  const labels = [["CLYBOURN & OGDEN SW", "CLYBOURN & OGDEN SE"], ["BELLEVUE & STATE NE", "1034 N. STATE"],
    ["224 N. STATE", "223 N. STATE"], ["11 W. 14TH STREET", "1400 S. STATE"]];
  const faces = new Map(labels.flat().map((s) => [s, []]));
  for (let i = 0; i < position.count; i += 4) {
    const plate = plates.find(({ x, y }) => x / width > uv.getX(i) && x / width < uv.getX(i + 1)
      && 1 - y / height < uv.getY(i) && 1 - y / height > uv.getY(i + 2));
    if (!plate) continue;
    const corner = (j) => new Vector3().fromBufferAttribute(position, i + j);
    const p = corner(0).lerp(corner(3), 0.5);
    const site = sites.findIndex(([x, y]) => Math.hypot(p.x - x / 2, p.z + y / 2) < 9);
    assert.ok(site >= 0, "no markers at station stairs");
    const right = corner(1).sub(corner(0)).normalize();
    const normal = corner(2).sub(corner(0)).cross(right).normalize();
    assert.equal(plate.address, labels[site][normal.x > 0 ? 0 : 1]);
    const eye = p.clone().addScaledVector(normal, 2);
    eye.y += 0.05; // Miss the shared diagonal of the sign's triangles.
    const ray = new Raycaster(eye, normal.clone().negate(), 0, 2.1);
    const [hit, wall] = ray.intersectObjects([sheet, ...walls]);
    assert.equal(hit.object, sheet);
    assert.ok(walls.includes(wall.object));
    assert.ok(wall.distance > hit.distance && wall.distance - hit.distance < 0.05);
    faces.get(plate.address).push({ p, normal, arrow: right.multiplyScalar(plate.direction) });
  }
  for (const [address, pair] of faces) {
    assert.equal(pair.length, 2);
    const [a, b] = pair, across = b.p.clone().sub(a.p).normalize();
    assert.ok(a.arrow.dot(across) > 0.99 && b.arrow.dot(across) < -0.99, address);
    const eye = a.p.clone().lerp(b.p, 0.5).addScaledVector(a.normal, 1);
    eye.y -= 0.515;
    const [front] = new Raycaster(eye, a.normal.clone().negate()).intersectObject(sheet);
    assert.equal(front.distance < 0.93, /^22[34] /.test(address), "push bars only at State Street doors");
  }
  const bright = color.array.slice();
  rails.clock(0.75);
  assert.ok(bright.some((v, i) => v > color.array[i]));
  const dim = color.array.slice();
  rails.update(0.4, 0);
  assert.deepEqual(color.array, dim, "pause freezes the beacons");
  rails.update(0.4);
  assert.deepEqual(color.array, bright);
});

test("an exit never floats across a shared opening or a station taper", () => {
  const line = [-2, 2].map((x) => ({ x, y: -8, z: 0 })), wall = { wide: 2.3, up: 0, shared: false };
  const at = [41.88638, -87.62796];
  const signs = (edge, origin = at) => exitBoards(origin, line, [[0, 1], [0, 1]], [[wall, wall], [wall, edge]]);
  assert.equal(signs(wall).length, 1);
  assert.deepEqual(signs({ ...wall, shared: true }), []);
  assert.deepEqual(signs({ ...wall, station: true }), []);
  assert.deepEqual(signs(wall, center), []);
});

test("a walk down each street entrance reaches its platform and returns under the same sidewalk", () => {
  const feet = footingOf(data, flat, access), world = worldOf([], flat, [], undefined, [], [], undefined, () => feet);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  const past = (a, b, d) => {
    const k = d / Math.hypot(b.x - a.x, b.z - a.z);
    return { x: b.x + k * (b.x - a.x), z: b.z + k * (b.z - a.z) };
  };
  assert.ok(access.openings.length > 0);
  access.openings.forEach(([a, b, c, d], i) => {
    const [e, f, g, h] = access.wells[i].edge.map(([x, z]) => ({ x, z }));
    const mouth = mid(a, b), landing = mid(c, d), turn = past(mouth, landing, 1);
    const top = mid(e, f), foot = mid(g, h), along = past(foot, top, 1);
    const run = (turn.x - top.x) * (along.x - top.x) + (turn.z - top.z) * (along.z - top.z);
    const path = [past(landing, mouth, 1), turn, past(foot, top, run), past(top, foot, 1)];
    const p = { ...path[0], y: 0 };
    for (const q of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
      const dx = q.x - p.x, dz = q.z - p.z, n = Math.ceil(Math.hypot(dx, dz) / 0.22);
      for (let j = 0; j < n; j++) {
        p.x += dx / n; p.z += dz / n;
        world.push(p, 0.35, 1.8);
        const y = world.floor(p.x, p.y, p.z);
        assert.ok(Math.abs(y - p.y) < 0.4, `${i}: step at ${p.x}, ${p.z} from ${p.y} to ${y}`);
        assert.ok(world.ceiling(p.x, y, p.z) - y >= 1.8);
        p.y = y;
      }
      assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 0.05, `blocked at entrance ${i}`);
      if (q === path.at(-1)) {
        assert.ok(Math.abs(p.y + 7.24) < 0.001);
        assert.equal(world.floor(p.x, 0, p.z), 0);
      }
    }
    assert.equal(p.y, 0);
  });
});

test("after jumping off a moving roof, walk in before the platform gap at either train speed", async (t) => {
  const trips = original.trips.filter(([i]) => ["Green", "Red"].includes(original.routes[i].name));
  const rails = await buildRails({ ...original, trips }, flat, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id: "us/chicago", center, roads: [] });
  t.after(() => rails.dispose());
  const { boarding, footing } = rails;
  const clear = () => true;
  for (const [stop, time, x, z] of [["Ashland", 932, -3900, 116], ["Cermak-McCormick Place", 965, -542, 3817], ["Monroe", 1036, -654, 600]]) {
    for (const rate of [1, 2]) {
      rails.clock(time);
      const car = boarding.coaches.find((c) => Math.hypot(c.x - x, c.z - z) < 1);
      assert.ok(car?.doors?.length, stop);
      const ahead = car.doors[0].ahead;
      rails.clock(time - 7);
      const roof = carryOf(), p = new Vector3(car.x + car.sin * ahead, 0, car.z + car.cos * ahead);
      p.y = roofAt(car, p.x, p.z);
      const start = p.clone();
      roof.look(p, rails.movers);
      roof.stand(p, false);
      while (rails.clock() < time) {
        rails.update(0.1, rate);
        roof.along(p, 0.1);
        assert.ok(roof.riding);
      }
      assert.ok(start.distanceTo(p) > 5);
      const door = car.doors[0];
      roof.stand(p, true);
      p.copy(door.landing);
      roof.stand(p, false);
      assert.ok(!roof.riding);
      assert.equal(boarding.near(p, reach, clear).car, car);
      const dx = -0.2 * car.cos * door.side, dz = 0.2 * car.sin * door.side;
      let edge;
      for (let step = 0; step < 8; step++) {
        const deck = footing.standingOn(p);
        assert.ok(deck, `${stop} at ${rate}x: stepped into the gap`);
        edge = boarding.threshold(p, deck, dx, dz, 0.35);
        if (edge) break;
        p.x += dx; p.z += dz;
      }
      assert.equal(edge?.door, door);
      const ride = boarding.board(p, reach, clear, edge.door);
      assert.equal(ride.car, car);
      ride.leave();
      assert.ok(footing.standingOn(p));
    }
  }
});

test("Blue Line: both directions board under the shelters; hidden calls have solid street above them", async (t) => {
  const scene = chicago("scene"), map = chicago("rails");
  bluePlatforms(scene, map, center);
  const signs = platformSigns(map, center);
  const things = thingsOf(flat, roadsOf([]));
  const calls = [];
  for (const [index, route] of map.routes.entries()) {
    if (route.name !== "Blue") continue;
    const [, kind] = map.trips.find(([i]) => i === index), train = map.trains[kind];
    const length = train.cars.reduce((n, k) => n + map.cars[k.replace(/^-/, "")].long + GAP, -GAP);
    const rails = await buildRails({ ...map, trips: [[index, kind, 0]], period: 6000 }, flat, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id: "us/chicago", center, roads: scene.roads });
    t.after(() => rails.dispose());
    const { boarding, footing, trainCars } = rails;
    const world = worldOf(solidsOf(scene, flat, true), flat, scene.decks, undefined, scene.tunnels, scene.pits, scene.deckPaths, () => footing);
    const clear = (p) => !world.push({ ...p }, 0.35, 1.8) && !things.push({ ...p }, 0.35, 1.8);
    const line = lineOf(route.line), { at } = distances(line);
    const stops = [];
    for (const [i, wait] of timeline(route, length, train.speed).waits.entries()) {
      const [s] = route.stops[i];
      rails.clock(wait.start + 3);
      if (route.hidden.some(([a, b]) => a <= s && s <= b)) {
        const d = s * at.at(-1) / route.long, k = at.findIndex((v) => v >= d), a = line[k - 1], b = line[k];
        const f = (d - at[k - 1]) / (at[k] - at[k - 1]), x = a.x + f * (b.x - a.x), z = a.z + f * (b.z - a.z);
        assert.ok(trainCars.every((c) => c.y <= -1e4 && !c.doors?.length));
        assert.equal(world.floor(x, 0, z), 0);
        assert.equal(world.floor(x, -8, z), 0);
        continue;
      }
      const doors = trainCars.flatMap((car) => (car.doors ?? []).map((door) => ({ car, door })));
      assert.ok(doors.length, `no doors at ${s}`);
      const deck = footing.stands.findIndex((p) => p.ring === doors[0].door.platform.ring);
      stops.push(signs.find((sign) => sign.deck === deck)?.name);
      for (const { car, door } of doors) {
        const p = new Vector3().copy(door.landing);
        things.drive([], p, trainCars);
        assert.ok(clear(p), `${stops.at(-1)} blocked at ${p.toArray()}`);
        p.y = world.floor(p.x, p.y, p.z);
        const ride = boarding.board(p, reach, clear);
        assert.equal(ride?.car, car);
        ride.leave();
        const dx = -car.cos * door.side * 0.15, dz = car.sin * door.side * 0.15;
        let edge;
        for (let j = 0; j < 12; j++) {
          const platform = footing.standingOn(p);
          assert.ok(platform);
          edge = boarding.threshold(p, platform, dx, dz, 0.35);
          if (edge) break;
          p.x += dx; p.z += dz;
          assert.ok(clear(p));
        }
        assert.equal(edge?.door, door);
        const walk = boarding.board(p, reach, clear, edge.door);
        assert.equal(walk?.car, car);
        walk.leave();
      }
      for (const t of [wait.start + 3, wait.end - 0.1]) {
        rails.clock(t);
        for (const car of trainCars) {
          things.drive([], car, trainCars);
          for (const side of [-1, 1]) {
            const p = { x: car.x + car.cos * side * car.wide, z: car.z - car.sin * side * car.wide, y: car.y + 0.66 };
            assert.ok(things.push(p, 0.35, 1.8));
            assert.ok(((p.x - car.x) * car.cos - (p.z - car.z) * car.sin) * side >= car.wide + 0.349);
          }
          if (t > wait.end - 1) assert.ok(!car.doors);
        }
      }
    }
    calls.push(stops);
  }
  const served = ["Western", "Illinois Medical District", "Racine", "UIC-Halsted", "Damen", "Western"];
  assert.deepEqual(calls, [served, served.toReversed()]);
});

test("Museum Campus/11th St and Clybourn: electric and locomotive-hauled coaches board both ways", async (t) => {
  const calls = [["ME", 1326, 47], ["ME", 353, 46], ["SSL", 1086, 46], ["UP-N", 732, 136], ["UP-N", 1494, 59], ["UP-NW", 1528, 142]];
  const trips = original.trips.filter(([i]) => calls.some(([name]) => original.routes[i].name === name));
  const rails = await buildRails({ ...original, trips }, flat, { defines: {}, uniforms: {} }, async () => {}, "us", undefined, { id: "us/chicago", center, roads: [] });
  t.after(() => rails.dispose());
  const { boarding, footing } = rails;
  const world = worldOf(solidsOf(chicago("scene"), flat, true), flat, [], undefined, [], [], undefined, () => footing);
  const clear = (p) => !world.push({ ...p }, 0.35, 1.8);
  for (const [line, time, deck] of calls) {
    rails.clock(time);
    rails.update(8, 0.5);
    const cars = rails.trainCars.filter((c) => c.name === line && c.doors?.some((d) => d.platform.ring === footing.platform(deck).ring));
    assert.ok(cars.length, `${line} at ${time}`);
    for (const car of cars) for (const door of car.doors) {
      const p = new Vector3().copy(door.landing);
      const ride = boarding.board(p, reach, clear);
      assert.equal(ride?.car, car);
      ride.leave(ride.exit());
      const dx = -car.cos * door.side * 0.15, dz = car.sin * door.side * 0.15;
      let edge;
      for (let i = 0; i < 12; i++) {
        const platform = footing.standingOn(p);
        assert.ok(platform);
        edge = boarding.threshold(p, platform, dx, dz, 0.35);
        if (edge) break;
        p.x += dx; p.z += dz;
      }
      assert.equal(edge?.door, door);
      const walk = boarding.board(p, reach, clear, edge.door);
      assert.equal(walk?.car, car);
      assert.ok(walk.pull("door"));
      const through = walk.walk(Math.atan2(car.sin, car.cos), 0, door.side, 0.3);
      assert.equal(through, door);
      walk.leave(through);
      assert.deepEqual({ ...p }, door.landing);
    }
  }
});

test("at 35th-Bronzeville-IIT the northbound fifth coach lets riders out clear of the station building", async (t) => {
  const index = original.routes.findIndex((r) => r.name === "Green" && lineOf(r.line)[0].z > 0);
  const route = original.routes[index], [, name] = original.trips.find(([i]) => i === index);
  const line = { ...original, tracks: [], routes: [route], trips: [[0, name, 0]] };
  const rails = await buildRails(line, flat, { defines: {}, uniforms: {} }, async () => {}, "us", { color: "#aaa", flat: true }, { id: "us/chicago", center, roads: [] });
  t.after(() => rails.dispose());
  const world = worldOf(solidsOf(chicago("scene"), flat, true), flat, [], undefined, [], [], undefined, () => rails.footing);
  const clear = (p) => !world.push({ ...p }, 0.35, 1.8);
  rails.clock(34);
  const car = rails.movers[4], [rear, front] = car.doors;
  assert.ok(!clear(rear.landing) && clear(front.landing));
  assert.equal(rails.boarding.near(rear.landing, reach, clear), null);
  const p = new Vector3().copy(front.landing), ride = rails.boarding.board(p, reach, clear);
  assert.equal(ride.car, car);
  ride.walk(Math.atan2(car.sin, car.cos), 1, 0, 4);
  assert.ok(p.distanceTo(rear.landing) < 3);
  const exit = ride.exit();
  assert.equal(exit, front);
  ride.leave(exit);
  assert.equal(world.push(p, 0.35, 1.8), false);
  assert.equal(world.floor(p.x, p.y, p.z), p.y);
});

test("both Red trains stay on the same movers between elevated stops, opening at both jambs underground", async () => {
  // Keep only the tunnel leads and one real consist each way, not the whole Chicago railway.
  const routes = original.routes.filter((r) => r.name === "Red"), name = original.trips.find(([i]) => original.routes[i].name === "Red")[1];
  const tracks = original.tracks.filter((t) => t[0] >= ROOFED);
  const pair = { ...original, period: 2400, routes, tracks, of: tracks.map((t) => original.of[original.tracks.indexOf(t)]), trips: [[0, name, 0], [1, name, 0]] };
  const rails = await buildRails(pair, flat, { defines: {}, uniforms: {} }, async () => {}, "us", { color: "#aaa", flat: true }, { id: "us/chicago", center, roads: [] });
  try {
    const folder = new URL("../../../places/us/chicago/buildings/", import.meta.url);
    const buildings = Object.fromEntries((existsSync(folder) ? readdirSync(folder) : []).filter((f) => f.endsWith(".json")).map((f) => {
      const b = JSON.parse(readFileSync(new URL(f, folder)));
      return [b.id, b];
    }));
    const scene = applyEdits(chicago("scene"), { buildings }, center);
    const world = worldOf(solidsOf(scene, flat, true), flat, [], undefined, [], [], undefined, () => rails.footing);
    const cermak = platformSigns(data, center).find((s) => s.name === "Cermak-Chinatown");
    const cars = original.trains[name], count = cars.cars.length;
    const length = cars.cars.reduce((n, car) => n + original.cars[car.replace(/^-/, "")].long + GAP, -GAP);
    const bodies = rails.group.children.filter((m) => m.geometry?.attributes.aDoors);
    for (const [i, route] of data.routes.filter((r) => r.name === "Red").entries()) {
      const order = lineOf(route.line)[0].z < 0 ? stations : [...stations].reverse();
      const time = timeline(route, length, cars.speed), car = rails.movers[i * count + 2];
      let last, stop = 0, wait;
      for (let t = 0; t < time.total; t += 0.5) {
        const next = time.waitAt(t);
        if (next && next !== wait) { wait = next; stop++; }
        if (stop < 2) continue;
        rails.clock(t);
        if (last) assert.ok(Math.hypot(car.x - last.x, car.y - last.y, car.z - last.z) < 10, `lost train ${i} at ${t}`);
        last = { ...car };
        if (!next || t - next.start < 3 || t - next.start >= 3.5) continue;
        const station = order[stop - 3], opened = [];
        for (const mesh of bodies) {
          const doors = mesh.geometry.attributes.aDoors, matrix = new Matrix4();
          for (let j = i * mesh.count / 2; j < (i + 1) * mesh.count / 2; j++) {
            mesh.getMatrixAt(j, matrix);
            const m = matrix.elements, long = mesh.material.uniforms.uCar.value.x * 2;
            for (const [sign, ahead] of [[doors.getX(j), -0.26 * long], [doors.getY(j), 0.26 * long]]) {
              if (!sign) continue;
              opened.push(sign);
              if (!station) continue;
              for (const jamb of [ahead - 0.7, ahead + 0.7]) {
                const height = (off) => rails.footing.ground(m[12] + m[8] * jamb + m[0] * sign * off, m[14] + m[10] * jamb + m[2] * sign * off);
                assert.ok(height(1.4) < m[13], `${station}: platform inside the car`);
                assert.ok(Math.abs(height(2) - m[13] - 0.64) < 0.001, `${station}: no level platform at jamb`);
              }
            }
          }
        }
        if (!station) {
          assert.ok(car.y > 5 && opened.length, `elevated stop ${stop}, direction ${i}`);
          if (Math.abs(car.z - cermak.z) < 100) {
            const doors = rails.movers.slice(i * count, (i + 1) * count).flatMap((coach) => coach.doors ?? []);
            assert.equal(doors.length, count * 2);
            for (const { landing: { x, y, z } } of doors) {
              assert.ok(world.fits(x, y, z, 0.35, 1.8), `blocked exit under the Cermak canopy at ${x}, ${z}`);
              assert.ok(Math.abs(world.floor(x, y, z) - y) < 0.01);
            }
          }
          if (stop === 12) break;
        } else {
          assert.ok(car.y < -7 && rails.footing.cut(car.x, car.z)?.roofed, station);
          assert.equal(opened.length, count * 2, station);
          assert.equal(opened.filter((s) => s === (side.includes(station) ? -1 : 1)).length, (count - 1) * 2, station);
        }
      }
      assert.equal(stop, 12);
    }
  } finally { rails.dispose(); }
});
