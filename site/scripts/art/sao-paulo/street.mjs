// Sidewalks, steps and gardens meet the same terrain as the viewer. Keep the
// building level and sample the slope only for the street furniture around it.
import { readFileSync } from "node:fs";
import { groundFrom } from "../../../../packages/opencities/src/builder/bridges.mjs";

let terrain;
export function slope([lat, lon], degrees) {
  if (!terrain) {
    const read = (file) => JSON.parse(readFileSync("places/br/sao-paulo/" + file + ".json", "utf8"));
    terrain = { ground: groundFrom(read("scene").hills), center: read("place").center };
  }
  const { ground, center: [la, lo] } = terrain;
  const x = (lon - lo) * 222640 * Math.cos(la * Math.PI / 180), y = (lat - la) * 222640;
  const zero = Math.round(ground([x, y]) * 10) / 10, turn = degrees * Math.PI / 180;
  const a = Math.cos(turn) * 2, b = Math.sin(turn) * 2;
  return (u, n) => ground([x + a * u - b * n, y + b * u + a * n]) - zero;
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
