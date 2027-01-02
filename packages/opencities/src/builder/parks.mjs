// Where people walk, sit and play, for the "Street life" switch. `npm run new` runs this, and `npm run parks` reads it again.
// The parks, their paths and what lies on their lawns are OpenStreetMap's, read by way of Overture Maps, like the footpaths.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FROM, WIDE } from "../engine/footpath-kinds.mjs";
import { pack, unpack } from "../engine/garden-kinds.mjs";
import { COLUMNS, pathsFrom, SQUARES, squaresFrom } from "./footpaths.mjs";
import { area, boxOf, inside, middle, project, simplify } from "./geo.mjs";
import { overpass, RECENT } from "./net.mjs";
import { overtureRows } from "./overture.mjs";
import { onGround, withHoles } from "./paved.mjs";

const PATHS = /^(footway|path|cycleway|track|pedestrian)$/, PARK = /^(park|village_green|common)$/;
/** Inside a park, nobody has a picnic on these. */
const OFF = /^(pitch|playground|track|flowerbed|dog_park|cemetery|grave_yard|allotments|golf_course|green|fairway|bunker|stadium|marina|construction|zoo|water_park)$/;
const YARD = /^(school|schoolyard|playground)$/;
const outdoors = (tags = {}) => onGround(tags) && !Number(tags.level) && !/^(roof|indoor|underground)$/.test(tags.location ?? "");
const EQUIPMENT = /^(swing|slide|seesaw)$/;
const FILTERS = ["node", "way"].map((type) => `${type}["playground"~"${EQUIPMENT.source}"]`);
const SOURCE = "OpenStreetMap contributors, directly and by way of Overture Maps";
/** Square meters of the smallest park and the smallest spot to keep off, meters between the spots of a path that are looked at, and the shortest walk worth keeping. */
const LEAST = 800, SPOT = 20, STEP = 4, SHORT = 6;

const idOf = (r) => r.sources?.find((s) => s.dataset === "OpenStreetMap")?.record_id?.match(/^[wr]\d+/)?.[0];
/** Numbers the second and later pieces of one map id. */
function numbered(list) { const count = new Map(); for (const p of list) { const id = p[0].split("-")[0], n = (count.get(id) ?? 0) + 1; count.set(id, n); p[0] = n > 1 ? `${id}-${n}` : id; } return list; }

/** What `parks.json` holds besides where it comes from. `lines` are Overture's rows of paths, and `areas` its rows of land use. */
export function parksFrom(lines, areas, { center, reach }, roads = [], skip = new Set()) {
  const { exact: to, from } = project(center), local = (points) => points.map(([lat, lon]) => to({ lat, lon }).map((v) => v / 2)), packed = (points) => pack(points.map(([x, y]) => { const p = from([x * 2, y * 2]); return [p.lat, p.lon]; }));
  const outlines = (test, least) => areas.flatMap((r) => {
    const id = idOf(r), g = r.geometry;
    if (!id || !test.test(r.class ?? "")) return [];
    if (YARD.test(r.class)) {
      // A playground that can't host a game must still keep picnics off it.
      const usable = !r.level && !skip.has(id) && !r.source_tags?.building && outdoors(r.source_tags ?? {});
      if ((test === YARD) !== usable) return [];
    }
    return (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []).flatMap(([outer, ...holes]) => {
      const outline = (line) => simplify(line.map(([lon, lat]) => to({ lat, lon }).map((v) => v / 2)), 0.5).slice(0, -1);
      let ring = outline(outer);
      if (test === YARD && holes.length) {
        const cut = withHoles(ring.flat(), holes.map((h) => outline(h).flat()));
        ring = Array.from({ length: cut.length / 2 }, (_, i) => cut.slice(2 * i, 2 * i + 2));
      }
      // `area` takes half meters.
      return ring.length > 2 && Math.abs(area(ring)) * 4 >= least && ring.every((p) => Math.max(...p.map(Math.abs)) <= reach) ? [{ id, ring, box: boxOf(ring) }] : [];
    });
  }).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.ring[0][0] - b.ring[0][0]));
  const within = (list) => ([x, y]) => list.some(({ ring, box: [w, s, e, n] }) => x >= w && x <= e && y >= s && y <= n && inside([x, y], ring));
  const parks = outlines(PARK, LEAST), inPark = within(parks), yards = outlines(YARD, SPOT), inYard = within(yards);
  const off = outlines(OFF, SPOT).filter(({ ring }) => ring.some(inPark) || ring.some(inYard)), graves = within(outlines(/^(cemetery|grave_yard)$/, 0)), paths = [];
  for (const [id, kind, line, wide] of pathsFrom(lines.filter((r) => PATHS.test(r.class)), { center, reach }, roads, skip)) {
    if (kind === "steps") continue;
    const points = local(unpack(line)), spots = [points[0]];
    for (const [i, q] of points.slice(1).entries()) { const p = points[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / STEP)); for (let k = 1; k <= n; k++) spots.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); }
    for (let i = 0; i < spots.length; i++) {
      const ok = (p) => (inPark(p) || inYard(p)) && !graves(p);
      if (!ok(spots[i])) continue;
      let j = i;
      while (j + 1 < spots.length && ok(spots[j + 1])) j++;
      const kept = simplify(spots.slice(i, j + 1), 0.3), long = kept.slice(1).reduce((t, p, k) => t + Math.hypot(p[0] - kept[k][0], p[1] - kept[k][1]), 0);
      i = j;
      if (long >= SHORT) paths.push([id, packed(kept), wide]);
    }
  }
  const rows = (list) => numbered(list.map(({ id, ring }) => [id, packed(ring)]));
  // A fountain or a flower bed in the middle of a square has nobody walking through it, so only squares without holes count.
  const squares = squaresFrom(areas, { center, reach }, skip).filter((s) => s.length === 3).map(([id, , ring]) => [id, ring]);
  return { parks: rows(parks), off: rows(off), paths: numbered(paths), squares: numbered(squares), yards: rows(yards) };
}

/** Only equipment the map locates inside a yard. An open way gives its axis, a node only its spot. */
function playthingsFrom(elements, yards, center) {
  const { exact, from } = project(center), rings = yards.map(([, line]) => unpack(line)), out = [];
  for (const { type, id, tags = {}, geometry, lat, lon } of elements) {
    if (!EQUIPMENT.test(tags.playground) || !outdoors(tags)) continue;
    const points = type === "node" ? [{ lat, lon }] : geometry;
    if (!points?.length || !points.every(Boolean)) continue;
    const line = points.map(exact), [a, b] = line[0], [x, y] = line.at(-1);
    const p = from(middle(line.length > 1 && x === a && y === b ? line.slice(1) : line)), at = [+p.lat.toFixed(6), +p.lon.toFixed(6)];
    if (!rings.some((ring) => inside(at, ring))) continue;
    const turn = x === a && y === b ? 0 : Math.round(Math.atan2(y - b, x - a) * 180 / Math.PI);
    out.push([`${type[0]}${id}`, tags.playground, ...at, turn]);
  }
  return out.sort(([a], [b]) => a.localeCompare(b));
}

/** `read` supplies Overture rows or, for `playground`, OpenStreetMap nodes and ways. */
export async function addParks(folder, say, { read, extract, quick } = {}) {
  const place = JSON.parse(readFileSync(join(folder, "place.json"), "utf8")), file = join(folder, "parks.json"), [lat, lon] = place.center;
  if (place.kind === "park") return say(`Parks: ${place.name} is a park, whose map has its paths already.`);
  const scene = JSON.parse(readFileSync(join(folder, "scene.json"), "utf8")), dLat = place.reach / 111320, dLon = dLat / Math.cos((lat * Math.PI) / 180), box = [lat - dLat, lon - dLon, lat + dLat, lon + dLon];
  const rowsOf = read ?? (async (kind) => { const rows = [], line = kind === "transportation/segment"; await overtureRows(kind, line ? "park paths" : "parks", box, line ? COLUMNS : [...SQUARES, "source_tags"], (r) => { if (line ? PATHS.test(r.class) : PARK.test(r.class) || OFF.test(r.class) || YARD.test(r.class) || r.class === "pedestrian") rows.push(r); }, say); return rows; });
  const [lines, areas] = [await rowsOf("transportation/segment", box), await rowsOf("base/land_use", box)];
  const drawn = new Set((scene.models ?? []).flatMap((m) => [m.id, m.building, ...(m.replaces ?? [])]).filter(Boolean)), made = parksFrom(lines, areas, place, scene.roads, drawn);
  if (!made.parks.length && !made.squares.length && !made.yards.length) { if (existsSync(file)) rmSync(file); return say(`Parks: the map has none in ${place.name}.`); }
  if (made.yards.length) {
    const found = read ? await read("playground", box)
      : extract ? (await import("./extract.mjs")).readExtract(extract, [FILTERS], box)[0]
      : await overpass(`[out:json][timeout:180];(${FILTERS.map((f) => `${f}(${box.join(",")});`).join("")});out geom;`, { maxAge: RECENT, rounds: quick ? 1 : undefined });
    made.equipment = playthingsFrom(found, made.yards, place.center);
  }
  const list = (name) => `"${name}":[\n${made[name].map((p) => JSON.stringify(p)).join(",\n")}\n]`;
  writeFileSync(file, `{"source":"${made.equipment?.length ? SOURCE : FROM.source}","license":"${FROM.license}","read":"${new Date().toISOString().slice(0, 10)}",${Object.keys(made).map(list).join(",")}}\n`);
  say(`Parks: ${made.parks.length} parks with ${made.paths.length} paths, ${made.squares.length} squares and ${made.yards.length} school grounds and playgrounds in ${place.name}.`);
}

/** `parks.json`: outlines, paths with their widths and play equipment at mapped spots. */
export function checkParks({ source, license, read, parks, off, paths, squares, yards = [], equipment = [], ...more }, { center, reach }) {
  if (![parks, off, paths, squares, yards, equipment].every(Array.isArray) || source !== (equipment.length ? SOURCE : FROM.source) || license !== FROM.license || Object.keys(more).length || !/^\d{4}-\d{2}-\d{2}$/.test(read ?? "")) return ["must be made with npm run parks"];
  const bad = [], { exact } = project(center);
  for (const [list, least] of [[parks, 3], [off, 3], [paths, 2], [squares, 3], [yards, 3]]) {
    const ids = new Set();
    for (const [id, line, wide, ...rest] of list) {
      if (!/^[wr]\d{1,15}(-\d{1,4})?$/.test(id ?? "") || ids.has(id)) bad.push(`${id}: needs its own map id`);
      ids.add(id);
      if (rest.length || (list === paths ? !(wide >= WIDE.least && wide <= WIDE.most) : wide !== undefined)) bad.push(`${id}: has a width we don't use`);
      if (!Array.isArray(line) || line.length % 2 || line.length < least * 2 || !line.every(Number.isInteger)) bad.push(`${id}: needs a line of ${least} or more corners`);
      else if (unpack(line).some(([lat, lon]) => !(Math.max(...exact({ lat, lon }).map(Math.abs)) / 2 <= reach + 5))) bad.push(`${id}: is outside this map`);
    }
  }
  if (!bad.length && equipment.length) {
    const rings = yards.map(([, line]) => unpack(line)), seen = new Set();
    for (const row of equipment) {
      if (!Array.isArray(row) || row.length !== 5) { bad.push("invalid play equipment"); continue; }
      const [id, kind, lat, lon, turn] = row;
      if (typeof id !== "string" || !/^[nw]\d{1,15}$/.test(id) || seen.has(id) || typeof kind !== "string" || !EQUIPMENT.test(kind) || !Number.isInteger(turn) || Math.abs(turn) > 180) bad.push(`${id}: invalid play equipment`);
      if (![lat, lon].every(Number.isFinite) || !rings.some((ring) => inside([lat, lon], ring))) bad.push(`${id}: must be in a school ground or playground`);
      seen.add(id);
    }
  }
  return bad;
}
