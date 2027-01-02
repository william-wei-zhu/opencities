import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withoutBuildings } from "../engine/data.ts";
import { afloat, exhibitKind, SIZES } from "../engine/exhibit-kinds.mjs";
import { groundOf } from "../engine/hills.ts";
import { airportBox } from "./airports.mjs";
import { openWater } from "./boats.mjs";
import { exhibitModel, footprint } from "./exhibit-model.mjs";
import { readExtract } from "./extract.mjs";
import { metersIn } from "./gardens.mjs";
import { area, boxOf, direction, project } from "./geo.mjs";
import { replacedBy } from "./models.mjs";
import { overpass, RECENT } from "./net.mjs";
import { ringsOf } from "./piers.mjs";
import { vacant } from "./sites.mjs";
import { withoutWindows } from "./windowless.mjs";

const FILTERS = ['node["historic"~"^(tank|vehicle|aircraft)$"]', ...["way", "relation"].flatMap((type) => [
  `${type}["historic"~"^(tank|vehicle|aircraft|ship)$"]`, `${type}["building"="hangar"]`, `${type}["aeroway"="hangar"]["building"]`,
])];
const SOURCE = "OpenStreetMap contributors", LICENSE = "ODbL";
const turn = (angle) => (Math.round(angle * 10) % 3600 + 3600) % 3600;
const dm = (v) => Math.round(v * 10);

/** Fit the smallest enclosing rectangle aligned to an edge. The more tapered end of a hull is its bow. */
function fit(points, direction) {
  let best;
  for (const [i, [x, y]] of points.entries()) {
    const [a, b] = points.at(i - 1);
    if (x === a && y === b) continue;
    const angle = direction === undefined ? Math.atan2(y - b, x - a) : (90 - direction) * Math.PI / 180;
    const c = Math.cos(angle), s = Math.sin(angle);
    const line = points.map(([u, v]) => [u * c + v * s, v * c - u * s]);
    const [west, south, east, north] = boxOf(line), size = (east - west) * (north - south);
    if (best && best.size <= size) continue;
    const u = (west + east) / 2, v = (south + north) / 2;
    let long = east - west, wide = north - south, facing = 90 - angle * 180 / Math.PI;
    if (direction === undefined) {
      const side = wide > long ? 1 : 0;
      if (side) { [long, wide] = [wide, long]; facing -= 90; }
      const taper = (sign) => Math.max(0, ...line.filter((p) => (p[side] - (side ? v : u)) * sign > long * 0.35).map((p) => Math.abs(p[1 - side] - (side ? u : v))));
      if (taper(-1) < taper(1)) facing += 180;
    }
    best = { size, pose: [dm(u * c - v * s), dm(u * s + v * c), turn(facing), dm(long), dm(wide)] };
    if (direction !== undefined) break;
  }
  return best?.pose;
}

/** Spots and sizes in decimeters east and north, headings in tenths of a degree clockwise from north. */
function valid(row, reach) {
  if (!Array.isArray(row) || row.length !== 7) return false;
  const [id, kind, x, y, heading, long, wide] = row;
  if (typeof id !== "string" || typeof kind !== "string" || !/^[nwr][1-9]\d{0,14}$/.test(id) || !row.slice(2).every(Number.isInteger) || heading < 0 || heading >= 3600 || Math.max(Math.abs(x), Math.abs(y)) > reach * 10) return false;
  if (afloat(kind)) return id[0] !== "n" && long >= 100 && long <= 4000 && wide >= 20 && wide <= 950 && long >= 2 * wide;
  const max = kind === "aircraft" || kind === "helicopter" ? 900 : 160;
  return Object.hasOwn(SIZES, kind) && long >= 25 && long <= max && wide >= 12 && wide <= max;
}

export function checkExhibits({ source, license, read, exhibits, hangars, ...extra }, { reach }) {
  const ids = new Set();
  if (source !== SOURCE || license !== LICENSE || Object.keys(extra).length || !/^\d{4}-\d\d-\d\d$/.test(read) ||
    !Number.isFinite(Date.parse(read)) || new Date(read).toISOString().slice(0, 10) !== read ||
    !Array.isArray(exhibits) || !Array.isArray(hangars) || exhibits.length > 1000 || hangars.length > 5000) return ["must be made with npm run exhibits"];
  for (const id of hangars) {
    if (typeof id !== "string" || !/^[wr][1-9]\d{0,14}$/.test(id) || ids.has(id)) return ["invalid or duplicate hangar id"];
    ids.add(id);
  }
  for (const row of exhibits) {
    if (!valid(row, reach) || ids.has(row[0])) return ["invalid or duplicate exhibit, size or position"];
    ids.add(row[0]);
  }
  return [];
}

export function exhibitsFrom(elements, { center, reach }) {
  const exhibits = [], hangars = [], seen = new Set(), { exact } = project(center);
  // A closed way and the relation around it can both carry the display tags. Keep the way's building id.
  const ways = new Set(elements.filter((e) => e.type === "way" && exhibitKind(e.tags ?? {}) && ringsOf(e).length).map((e) => e.id));
  for (const e of elements) {
    const t = e.tags ?? {}, kind = exhibitKind(t), id = e.type[0] + e.id;
    if (!kind || seen.has(id)) continue;
    seen.add(id);
    const heading = direction(t.direction) ?? (+t.direction === 360 ? 0 : undefined);
    let pose;
    if (e.type === "node") {
      if (!Object.hasOwn(SIZES, kind)) continue;
      const [long, wide] = SIZES[kind];
      pose = [...exact(e).map((v) => dm(v / 2)), turn(heading ?? 0), dm(metersIn(t.length, [2.5, 90]) ?? long), dm(metersIn(t.wingspan ?? t.width, [1.2, 90]) ?? wide)];
    } else {
      if (e.type === "relation" && e.members?.some((m) => m.type === "way" && m.role !== "inner" && ways.has(m.ref))) continue;
      const rings = ringsOf(e);
      if (rings.length !== 1) continue;
      const points = rings[0].map(([lat, lon]) => exact({ lat, lon }));
      if (!points.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= 2 * reach) || Math.abs(area(points)) < 2) continue;
      if (kind === "hangar") { hangars.push(id); continue; }
      if (points.length > 256) continue;
      pose = fit(points.map(([x, y]) => [x / 2, y / 2]), heading);
    }
    if (pose && valid([id, kind, ...pose], reach)) exhibits.push([id, kind, ...pose]);
  }
  return { exhibits: exhibits.sort(([a], [b]) => a.localeCompare(b)), hangars: hangars.sort() };
}

export async function addExhibits(folder, say, { extract, read, quick } = {}) {
  const place = JSON.parse(readFileSync(join(folder, "place.json"), "utf8")), file = join(folder, "exhibits.json");
  const edges = airportBox(place), box = edges.map((n) => n.toFixed(6)).join(",");
  if (!read && extract && !statSync(extract).size) throw new Error("The exhibit map extract is empty.");
  const found = read ? await read(edges) : extract ? readExtract(extract, [FILTERS], edges)[0] :
    await overpass(`[out:json][timeout:90];(${FILTERS.map((f) => `${f}(${box});`).join("")});out body geom;`, { maxAge: RECENT, rounds: quick ? 1 : 6 });
  if (!Array.isArray(found)) throw new Error("OpenStreetMap didn't return a list of exhibits.");
  const data = { source: SOURCE, license: LICENSE, read: new Date().toISOString().slice(0, 10), ...exhibitsFrom(found, place) };
  const errors = checkExhibits(data, place);
  if (errors.length) throw new Error(errors.join("; "));
  if (data.exhibits.length || data.hangars.length) writeFileSync(file, JSON.stringify(data) + "\n");
  else rmSync(file, { force: true });
  say(`Exhibits: ${data.exhibits.length} historic objects and ${data.hangars.length} hangars in ${place.name}.`);
}

/** Keep the mapped hangar roof and footprint. A model or a contributor's sections always win. */
export function withExhibits(folder, place, scene, { moorings, models } = {}) {
  const file = join(folder, "exhibits.json");
  if (!existsSync(file)) return scene;
  const data = JSON.parse(readFileSync(file, "utf8")), errors = checkExhibits(data, place);
  if (errors.length) throw new Error(`exhibits.json: ${errors.join("; ")}`);
  const dir = join(folder, "models");
  const owned = replacedBy(models ?? (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8"))) : []));
  for (const m of scene.models ?? []) {
    owned.add(m.id);
    for (const [id] of m.houses ?? []) owned.add(id);
  }
  const hangars = data.hangars.filter((id) => !owned.has(id));
  let drawn = hangars.length ? withoutWindows(scene, hangars) : scene;
  if (!data.exhibits.length) return drawn;
  const ships = [], land = new Map(), wet = openWater(scene);
  for (const row of data.exhibits) {
    const ship = afloat(row[1]);
    if (ship !== wet([row[2] / 10, row[3] / 10])) continue;
    if (ship) moorings?.push(footprint(row).flat());
    if (owned.has(row[0])) continue;
    if (ship) ships.push(row);
    else {
      const ring = footprint(row);
      if (!ring.some(([x, y]) => wet([x / 2, y / 2]))) land.set(row[0], { row, ring });
    }
  }
  // A museum hall can contain hundreds of mapped objects. Never put them on its roof.
  const free = vacant(place, drawn, [...land].map(([id, { ring }]) => [id, ring]));
  const keep = [...ships, ...free.map(([id]) => land.get(id).row)];
  if (!keep.length) return drawn;
  if (ships.length) drawn = withoutBuildings(drawn, new Set(ships.map(([id]) => id)));
  const ground = groundOf(drawn.hills);
  return { ...drawn, models: [...(drawn.models ?? []), ...keep.map((row) => exhibitModel(row, ground))] };
}
