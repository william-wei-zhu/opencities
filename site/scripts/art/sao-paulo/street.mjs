// Sidewalks, steps and gardens meet the same terrain as the viewer. Keep the
// building level and sample the slope only for the street furniture around it.
import { readFileSync } from "node:fs";
import { groundFrom } from "../../../../packages/opencities/src/builder/bridges.mjs";
import { groundOf } from "../../../../packages/opencities/src/engine/hills.ts";
import { zeroOf } from "../../../../packages/opencities/src/engine/sea.mjs";

let terrain;
function city() {
  if (!terrain) {
    const read = (file) => JSON.parse(readFileSync("places/br/sao-paulo/" + file + ".json", "utf8"));
    const { hills } = read("scene"), place = read("place");
    terrain = { foot: groundFrom(hills), surface: groundOf(hills), low: zeroOf(hills, place), center: place.center, hills };
  }
  return terrain;
}

/** Position on the drawn terrain grid. The diagonal of every cell runs
 * from its north-east to its south-west corner. */
export function grid([lat, lon], degrees) {
  const { center: [la, lo], hills: { half, across } } = city();
  const x = (lon - lo) * 111320 * Math.cos(la * Math.PI / 180), z = (la - lat) * 111320;
  const turn = degrees * Math.PI / 180, a = Math.cos(turn), b = Math.sin(turn), step = 2 * half / (across - 1);
  return (u, n) => [(x + half + a * u - b * n) / step, (z + half - b * u - a * n) / step];
}

export function slope([lat, lon], degrees, level) {
  const { foot, surface, low, center: [la, lo] } = city();
  const x = (lon - lo) * 222640 * Math.cos(la * Math.PI / 180), y = (lat - la) * 222640;
  // The importer anchors the whole model by bilinear interpolation, whereas
  // the actual pavement follows the two triangles in each terrain cell.
  const zero = level == null ? Math.round(foot([x, y]) * 10) / 10 : level - low, turn = degrees * Math.PI / 180;
  const a = Math.cos(turn), b = Math.sin(turn);
  return (u, n) => surface(x / 2 + a * u - b * n, -y / 2 - b * u - a * n) - zero;
}

/** Sections stand on the mean ground under their base corners. Put the
 * building's zero at a surveyed street level instead, even on a steep lot. */
export function aboveStreet(sections, level) {
  const { surface, low, center: [la, lo] } = city();
  const east = 111320 * Math.cos(la * Math.PI / 180);
  const points = sections.filter((s) => !s.base).flatMap((s) => s.outline);
  const y = points.reduce((sum, [a, b]) => sum + surface((b - lo) * east, (la - a) * 111320), 0) / points.length;
  const raise = (v) => Math.round(100 * (v + level - low - y)) / 100;
  for (const section of sections) {
    section.top = raise(section.top);
    if (section.base) section.base = raise(section.base);
  }
  return sections;
}

/** Give a drawing made from the top of a hill a street-level origin at its
 * foot. The light model stretches the lowest 30 cm down to the terrain.
 * On a terrace we want that to be the foundation, never the paving. */
export function fromStreet(k, from, at, level) {
  const { center: [lat, lon], foot, low } = city();
  const east = 111320 * Math.cos(lat * Math.PI / 180);
  const shift = ([a, b]) => {
    const x = (b - lon) * east, y = (a - lat) * 111320;
    return [x, Math.round(foot([x * 2, y * 2]) * 10) / 10, -y];
  };
  const start = shift(from), end = shift(at);
  if (level != null) start[1] = level - low;
  k.move(start[0] - end[0], start[1] - end[1], start[2] - end[2]);
}

/** Strip of paving across a slope. The curb follows the outer edge.
 * On a cross street, the first coordinate follows north and the second follows west. */
export function sidewalk(k, up, start, end, inner, outer, color = "concrete #ac9e8d", crossStreet = false) {
  const count = Math.ceil((end - start) / 3), sign = Math.sign(outer - inner);
  const corner = (u, v, h) => {
    const [x, n] = crossStreet ? [-v, u] : [u, v];
    return [x, up(x, n) + h, -n];
  };
  const tile = (m, a, b, u, v, h) => {
    const ring = [corner(a, u, h), corner(b, u, h), corner(b, v, h), corner(a, v, h)];
    k.s.quad(m, ...(sign > 0 ? ring : ring.reverse()));
  };
  for (let i = 0; i < count; i++) {
    const a = start + (end - start) * i / count, b = start + (end - start) * (i + 1) / count;
    const edge = outer - sign * 0.24;
    tile(color, a, b, inner, edge, 0.21);
    tile("stone #dbcdb8", a, b, edge, outer, 0.21);
    const lip = [corner(b, outer, 0.21), corner(a, outer, 0.21), corner(a, outer, -0.37), corner(b, outer, -0.37)];
    k.s.quad("stone #85786b", ...(sign > 0 ? lip.reverse() : lip));
  }
}
