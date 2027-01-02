// Where people can walk and sit in a city's parks, for the "Street life" switch. `npm run new` runs this, and `npm run parks` reads it again. It writes only parks.json, and nothing in it is drawn, so a place looks the same with and without it.
// The parks, their paths and what lies on their lawns are OpenStreetMap's, read by way of Overture Maps, like the footpaths.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FROM } from "../engine/footpath-kinds.mjs";
import { pack, unpack } from "../engine/garden-kinds.mjs";
import { COLUMNS, pathsFrom, SQUARES, squaresFrom } from "./footpaths.mjs";
import { area, boxOf, inside, project, simplify } from "./geo.mjs";
import { overtureRows } from "./overture.mjs";

const PATHS = /^(footway|path|cycleway|track|pedestrian)$/, PARK = /^(park|village_green|common)$/;
/** Inside a park, nobody has a picnic on these. */
const OFF = /^(pitch|playground|track|flowerbed|dog_park|cemetery|grave_yard|allotments|golf_course|green|fairway|bunker|stadium|marina|construction|zoo|water_park)$/;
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
    return (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []).flatMap(([outer]) => {
      const ring = simplify(outer.map(([lon, lat]) => to({ lat, lon }).map((v) => v / 2)), 0.5).slice(0, -1);
      // `area` takes half meters.
      return ring.length > 2 && Math.abs(area(ring)) * 4 >= least && ring.every((p) => Math.max(...p.map(Math.abs)) <= reach) ? [{ id, ring, box: boxOf(ring) }] : [];
    });
  }).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.ring[0][0] - b.ring[0][0]));
  const within = (list) => ([x, y]) => list.some(({ ring, box: [w, s, e, n] }) => x >= w && x <= e && y >= s && y <= n && inside([x, y], ring));
  const parks = outlines(PARK, LEAST), inPark = within(parks), off = outlines(OFF, SPOT).filter(({ ring }) => ring.some(inPark)), graves = within(outlines(/^(cemetery|grave_yard)$/, 0)), paths = [];
  for (const [id, kind, line, wide] of pathsFrom(lines.filter((r) => PATHS.test(r.class)), { center, reach }, roads, skip)) {
    if (kind === "steps") continue;
    const points = local(unpack(line)), spots = [points[0]];
    for (const [i, q] of points.slice(1).entries()) { const p = points[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / STEP)); for (let k = 1; k <= n; k++) spots.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); }
    for (let i = 0; i < spots.length; i++) {
      const ok = (p) => inPark(p) && !graves(p);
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
  return { parks: rows(parks), off: rows(off), paths: numbered(paths), squares: numbered(squares) };
}

/** Writes `parks.json`. `read` gives Overture's rows of a kind in a box, for tests and for reading many places at once. */
export async function addParks(folder, say, { read } = {}) {
  const place = JSON.parse(readFileSync(join(folder, "place.json"), "utf8")), file = join(folder, "parks.json"), [lat, lon] = place.center;
  if (place.kind === "park") return say(`Parks: ${place.name} is a park, whose map has its paths already.`);
  const scene = JSON.parse(readFileSync(join(folder, "scene.json"), "utf8")), dLat = place.reach / 111320, dLon = dLat / Math.cos((lat * Math.PI) / 180), box = [lat - dLat, lon - dLon, lat + dLat, lon + dLon];
  const rowsOf = read ?? (async (kind) => { const rows = [], line = kind === "transportation/segment"; await overtureRows(kind, line ? "park paths" : "parks", box, line ? COLUMNS : SQUARES, (r) => { if (line ? PATHS.test(r.class) : PARK.test(r.class) || OFF.test(r.class) || r.class === "pedestrian") rows.push(r); }, say); return rows; });
  const [lines, areas] = [await rowsOf("transportation/segment", box), await rowsOf("base/land_use", box)];
  const drawn = new Set((scene.models ?? []).flatMap((m) => [m.id, m.building, ...(m.replaces ?? [])]).filter(Boolean)), made = parksFrom(lines, areas, place, scene.roads, drawn);
  if (!made.parks.length && !made.squares.length) { if (existsSync(file)) rmSync(file); return say(`Parks: the map has none in ${place.name}.`); }
  const list = (name) => `"${name}":[\n${made[name].map((p) => JSON.stringify(p)).join(",\n")}\n]`;
  writeFileSync(file, `{"source":"${FROM.source}","license":"${FROM.license}","read":"${new Date().toISOString().slice(0, 10)}",${["parks", "off", "paths", "squares"].map(list).join(",")}}\n`);
  say(`Parks: ${made.parks.length} parks with ${made.paths.length} paths, and ${made.squares.length} squares, in ${place.name}.`);
}
