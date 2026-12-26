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

/** Strip of paving across a slope. The curb follows the outer edge. */
export function sidewalk(k, up, start, end, inner, outer, color = "concrete #ac9e8d") {
  const count = Math.ceil((end - start) / 3), sign = Math.sign(outer - inner);
  const tile = (m, a, b, u, v, h) => {
    const q = (x, n) => [x, up(x, n) + h, -n];
    const ring = [q(a, u), q(b, u), q(b, v), q(a, v)];
    k.s.quad(m, ...(sign > 0 ? ring : ring.reverse()));
  };
  for (let i = 0; i < count; i++) {
    const a = start + (end - start) * i / count, b = start + (end - start) * (i + 1) / count;
    const edge = outer - sign * 0.24, p = up(a, outer) + 0.21, q = up(b, outer) + 0.21;
    tile(color, a, b, inner, edge, 0.21);
    tile("stone #dbcdb8", a, b, edge, outer, 0.21);
    const lip = [[b, q, -outer], [a, p, -outer], [a, p - 0.58, -outer], [b, q - 0.58, -outer]];
    k.s.quad("stone #85786b", ...(sign > 0 ? lip.reverse() : lip));
  }
}
