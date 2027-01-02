import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Ray, Vector3 } from "three";
import { addExhibits, checkExhibits, exhibitsFrom, withExhibits } from "../src/builder/exhibits.mjs";
import { exhibitModel } from "../src/builder/exhibit-model.mjs";
import { project } from "../src/builder/geo.mjs";
import { fillLayers } from "../src/builder/layers.mjs";
import { cornersOf } from "../src/builder/models.mjs";
import { placeLandmarks } from "../src/builder/tour.mjs";
import { downloadOfPlace } from "../src/check.mjs";
import { applyEdits } from "../src/engine/data.ts";
import { modelGeometry } from "../src/engine/models.ts";
import { pick, solidsOf } from "../src/engine/pick.ts";

const place = { name: "Test", id: "xx/test", kind: "city", center: [51, 0], reach: 1000 };
const { from } = project(place.center), quiet = () => {};
const node = (id, historic, x = 0, tags = {}) => ({ type: "node", id, ...from([x * 2, 0]), tags: { historic, tourism: "attraction", ...tags } });
const hull = [[-10, -80], [10, -80], [10, 35], [0, 80], [-10, 35], [-10, -80]];
const ship = (id, type, x = 0) => ({ type: "way", id, tags: { building: "ship", historic: "ship", tourism: "museum", "ship:type": type }, geometry: hull.map(([a, b]) => from([a + 2 * x, b])) });
const hangar = { ...ship(9), tags: { building: "hangar" } };
const block = (id) => [id, 11, ...hull.slice(0, -1).flat()];
const water = [[-40, -110, 240, -110, 240, 110, -40, 110]];
const flat = () => 0;
function folder(t, scene = { buildings: [] }) {
  const dir = mkdtempSync(join(tmpdir(), "exhibits-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "place.json"), JSON.stringify(place));
  writeFileSync(join(dir, "scene.json"), JSON.stringify(scene));
  return dir;
}

test("a military area, a stand, a berth, private or indoor equipment and incomplete hulls never populate a base", () => {
  const vessel = ship(3, "submarine");
  const list = [node(1, "aircraft", 0, { tourism: undefined, aeroway: "parking_position" }), node(2, "tank", 0, { military: "base" }),
    { ...vessel, geometry: vessel.geometry.slice(1) }, node(4, "ship", 0, { "ship:type": "battleship" }), node(5, "vehicle", 0, { indoor: "yes" }),
    node(6, "aircraft", 0, { access: "private" }), ship(7, "ferry"), ship(8, "battleship", 1000), { ...hangar, tags: { landuse: "military" } },
    node(10, "tank", 0, { tourism: undefined }), node(11, "vehicle", 0, { level: "0" }), node(12, "aircraft", 0, { covered: "yes" }),
    node(13, "tank", 0, { access: "permit" }), node(14, "aircraft", 0, { access: "employees" }), node(15, "vehicle", 0, { tunnel: "yes" })];
  assert.deepEqual(exhibitsFrom(list, place), { exhibits: [], hangars: [] });
});

test("an aircraft uses its mapped compass heading and wingspan, and needs dry ground under both wings", async (t) => {
  const plane = node(1, "aircraft", 0, { direction: "E", wingspan: "16", length: "12" });
  assert.deepEqual(exhibitsFrom([plane], place).exhibits, [["n1", "aircraft", 0, 0, 900, 120, 160]]);
  const scene = { buildings: [], water: [[-20, 14, 20, 14, 20, 30, -20, 30]] }, dir = folder(t, scene);
  await addExhibits(dir, quiet, { read: () => [plane] });
  assert.equal(withExhibits(dir, place, scene), scene);
});

test("a hull split across ways joins once, and a tagged outer way keeps its own id", () => {
  const way = ship(1, "submarine"), { tags } = way;
  const geometry = hull.map(([x, y]) => from([x + 30, y + 20]));
  const outer = (ref, geometry) => ({ type: "way", ref, role: "outer", geometry });
  const relation = { type: "relation", id: 3, tags, members: [outer(1, way.geometry)] };
  assert.deepEqual(exhibitsFrom([relation, way], place), exhibitsFrom([way], place));
  relation.members = [outer(4, geometry.slice(0, 3)), outer(5, geometry.slice(2).reverse())];
  assert.deepEqual(exhibitsFrom([relation], place).exhibits, [["r3", "submarine", 150, 100, 0, 800, 100]]);
});

test("a layer refresh uses the mapped direction and hull, checks its source and preserves the last good file on failure", async (t) => {
  const dir = folder(t), file = join(dir, "exhibits.json"), empty = downloadOfPlace(dir);
  const read = () => [ship(1, "battleship"), node(2, "tank", 52, { direction: "87.5", length: "7.3 m", width: "10 ft" }), node(2, "tank", 60), hangar];
  assert.ok(await fillLayers([dir], quiet, { only: "exhibits", read }));
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "layers.json"))), { exhibits: 1 });
  const bytes = readFileSync(file), data = JSON.parse(bytes);
  assert.deepEqual(data.exhibits, [["n2", "tank", 520, 0, 875, 73, 31], ["w1", "ship", 0, 0, 0, 800, 100]]);
  assert.deepEqual(data.hangars, ["w9"]);
  assert.ok(downloadOfPlace(dir) > empty);
  for (const invalid of [{ read: "2025-02-30" }, { license: "unknown" }, { source: "" }, { hangars: ["w1"] }, { exhibits: [["n1", "ship", 0, 0, 0, 800, 100]] }, { exhibits: [["w1", "ship", 0, 0, 0, 200, 400]] }]) {
    assert.ok(checkExhibits({ ...data, ...invalid }, place).length);
  }
  await assert.rejects(addExhibits(dir, quiet, { read: () => null }), /OpenStreetMap/);
  const extract = join(dir, "empty.osm.pbf");
  writeFileSync(extract, "");
  await assert.rejects(addExhibits(dir, quiet, { extract }), /empty/);
  assert.deepEqual(readFileSync(file), bytes);
  await addExhibits(dir, quiet, { read: () => [] });
  assert.ok(!existsSync(file));
  const scene = { buildings: [] };
  assert.equal(withExhibits(dir, place, scene), scene);
});

test("a hull on dry ground keeps its block and a tank cannot stand in the harbor", async (t) => {
  const scene = { buildings: [block("w1")], water, islands: [block("w1").slice(2)] }, dir = folder(t, scene);
  await addExhibits(dir, quiet, { read: () => [ship(1, "battleship"), node(2, "tank", 60)] });
  assert.equal(withExhibits(dir, place, scene), scene);
});

test("a public ship and submarine replace only their own blocks, stay on the tour and receive ordinary taps", async (t) => {
  const scene = { water, buildings: [block("w1"), block("w3")], parts: [[11, 0, 0, 0, 0, 0, "", "", 2, "w2", ...block("w2").slice(2)]] };
  const dir = folder(t, scene), moorings = [];
  await addExhibits(dir, quiet, { read: () => [ship(1, "battleship"), ship(2, "submarine", 100)] });
  const out = withExhibits(dir, place, scene, { moorings });
  assert.deepEqual(out.gone, [0]);
  assert.deepEqual(out.buildings, [block("w3")]);
  assert.deepEqual(out.parts, []);
  assert.equal(moorings.length, 2);
  const landmarks = [{ id: "w1" }, { id: "w2" }], solids = solidsOf({ ...out, buildings: [] }, flat);
  assert.ok(placeLandmarks({ ...place, landmarks }, out).every((l) => l.at?.every(Number.isFinite)));
  for (const [i, { id }] of landmarks.entries()) {
    assert.equal(pick(new Ray(new Vector3(100 * i, 100, 0), new Vector3(0, -1, 0)), solids)?.id, id);
  }
  assert.ok(solids[0].high > solids[1].high);
  const edit = { id: "w1", sections: [{ top: 5, outline: [[51, 0], [51, 0.001], [51.001, 0]] }] };
  assert.deepEqual(applyEdits(out, { buildings: { w1: edit } }, place.center).models.map((m) => m.id), ["w2"]);
  mkdirSync(join(dir, "models"));
  writeFileSync(join(dir, "models/fleet.json"), JSON.stringify({ building: "w1", replaces: ["w2"] }));
  assert.equal(withExhibits(dir, place, scene), scene);
});

test("hangars keep their actual height and footprint; buildings, roads and earlier displays block overlapping objects", async (t) => {
  const scene = { buildings: [block("w9")], roads: [[4, 40, -100, 40, 100]] }, dir = folder(t, scene);
  await addExhibits(dir, quiet, { read: () => [hangar, node(1, "aircraft"), node(2, "tank", 20), node(3, "vehicle", 40), node(4, "tank", 40)] });
  const out = withExhibits(dir, place, scene);
  assert.deepEqual(out.parts[0].slice(9), ["w9", ...scene.buildings[0].slice(2)]);
  assert.equal(out.parts[0][0], 11);
  assert.deepEqual(out.models.map((m) => m.id), ["n3"]);
});

test("models stand on local ground or dock water and yield finite, lightweight geometry", () => {
  const ground = (x, z) => 5 + x / 50 + z / 60;
  for (const kind of ["aircraft", "helicopter", "tank", "vehicle", "ship", "submarine", "carrier"]) {
    const ship = ["ship", "submarine", "carrier"].includes(kind);
    const m = exhibitModel(["w1", kind, 0, 0, 285, ship ? 900 : 75, ship ? 150 : 35], ground);
    if (ship) assert.ok(m.foot < 50);
    else assert.ok(cornersOf(m).filter(([x, up, y]) => up / 10 < ground(x / 10, -y / 10)).length >= 8);
    const g = modelGeometry([m], () => 0);
    assert.ok(g.attributes.position.count > 0 && g.attributes.position.count <= 3 * 140);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.dispose();
  }
});
