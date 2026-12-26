// Esplanada Lina Bo Bardi. Only the terrace on the valley side of the MASP.
// The main building already has the paving beneath the span and its two pools.
// Cárdenas, pp. 54–55, 62–63, 98–99 and 106–109. The benches are the protective
// edge, backed by planters. The stair leads to the lower floor at -9.50 m.
// https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=28
// https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=32
// https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=50
// https://www.caubr.gov.br/wp-content/uploads/2017/04/livro-masp.pdf#page=55
// https://assets.masp.org.br/uploads/about-governance-items/xQaW8MkXhXG1zVkmowwghoxNJARJiuNE.pdf#page=92
// https://www.openstreetmap.org/way/1370081498
// https://www.openstreetmap.org/way/1370081492
// https://www.openstreetmap.org/way/405770561
import { rectangle, ring, studio } from "./architecture.mjs";
import { fromStreet, slope } from "./street.mjs";
import { lift } from "../masonry.mjs";

const masp = [-23.5615, -46.655962], at = [-23.561102, -46.655586], angle = -43.9, level = 815;
const stone = "stone #a6a49c", cement = "concrete #bdb5a7", base = "concrete #827d74";
const frame = "metal #555955", glass = "glass #758589";
const rim = [[-33.71, 18.01], [32.55, 18.01], [32.55, 31], [14, 31], [14, 45.5], [-19.55, 45.5], [-19.55, 31.74], [-33.71, 31.74]];

/** Low, hanging greenery. Paired clumps with different lengths and some
 * higher shoots break up the silhouette without using a picture of leaves. */
function garden(k, f, u, next) {
  const plant = (m, x, d, y, wide, drop) => {
    const [a, , z] = f.at(x, 0, d);
    const layer = (r, b) => lift(ring(a, -z, r * wide, 5), b);
    k.s.skin(m, [layer(0.17, y - drop), layer(0.86, y - drop * 0.32), layer(1, y), layer(0.38, y + wide * 0.59)], { cap: true });
  };
  plant(next() > 0.6 ? "paint #687044" : "paint #516339", u, 0.11, 0.88, 0.28 + next() * 0.17, 0.4 + next() * 1.23);
  plant(next() > 0.6 ? "paint #697e46" : "paint #77834c", u + 0.16, -0.2, 0.9, 0.21 + next() * 0.16, 0.3);
}

function edge(k, f, next, entrance) {
  const half = f.long / 2;
  // Board-formed concrete on the projecting floor edges, dark glazing behind.
  k.block(cement, f, -half, half, -1.06, 0.09, -0.2, 0.15);
  k.block(cement, f, -half, half, -5.24, -4.05, -0.11, 0.24);
  k.block(base, f, -half, half, -10.08, -9.52, -0.11, 0.21);
  k.pane(glass, f, -half, half, -9.52, -1.05, 0.03);
  const panes = Math.ceil(f.long / 1.32);
  for (let i = 0; i <= panes; i++) {
    const u = f.long * i / panes - half;
    k.block(frame, f, u - 0.044, u + 0.044, -9.52, -1.05, 0.01, 0.1);
  }
  if (entrance) {
    for (const u of [-2.96, -1.36, 0.24, 1.84, 3.44]) k.block(frame, f, u - 0.07, u + 0.07, -9.5, -6.43, 0.1, 0.2);
    k.block(frame, f, -3.03, 3.51, -6.6, -6.43, 0.08, 0.24);
  }
  // The seat is on the plaza side. From the street the plants hang over the face.
  k.block(base, f, -half, half, 0.07, 0.84, -0.71, 0.12);
  k.block(cement, f, -half, half, 0.75, 0.92, -0.79, 0.17);
  k.block(cement, f, -half + 0.68, half - 0.68, 0.42, 0.56, -1.21, -0.69);
  const supports = Math.floor((f.long - 1.5) / 2);
  for (let i = 0; i <= supports; i++) {
    const x = (f.long - 1.82) * (i / supports - 0.5);
    k.block(base, f, x - 0.12, x + 0.12, 0.08, 0.45, -1.09, -0.67);
  }
  for (let u = -half + 0.3; u < half - 0.2; u += 0.32 + next() * 0.14) garden(k, f, u, next);
}

function staircase(k, up) {
  const x = -3, length = 11.8, count = 14, first = 46.32, last = first + length;
  // The height of the lower landing follows the map, so the last riser
  // meets the pavement even where the street bends off the grid.
  const high = (n) => Math.max(...[-2.98, 0, 2.98].map((u) => up(x + u, n)));
  const bottom = high(last - length / count) + 0.13, top = -9.5, rise = (top - bottom) / count;
  const step = (n, d, y) => k.mass(base, rectangle(x, n, 5.96, d), bottom - 0.8, y, stone);
  step(45.91, 0.88, top);
  for (let i = 0; i < count; i++) step(first + (i + 0.5) * length / count, length / count, top - rise * (i + 1));
  const rail = "metal #686b66";
  for (const u of [x - 2.84, x, x + 2.84]) {
    for (let i = 0; i <= 6; i++) {
      const n = first + i * length / 6, y = top + i * (bottom - top) / 6;
      k.rail(rail, [u, y - 0.21, -n], [u, y + 0.9, -n], 0.055);
    }
    k.rail(rail, [u, top + 0.9, -first], [u, bottom + 0.9, -last], 0.065);
  }
}

export function esplanada() {
  const k = studio(), up = slope(masp, angle, level);
  let seed = 1957;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sides = k.mass(base, rim, -10.2, 0.09, stone);
  for (let i = 1; i < sides.length; i++) edge(k, sides[i], next, i === 4);
  staircase(k, up);
  k.turn(angle);
  fromStreet(k, masp, at, level);
  const estimate = {
    name: "Esplanada Lina Bo Bardi",
    by: "Iucarassi",
    notes: "The terrace over the valley, from the mapped square and the MASP study by Cárdenas. The outdoor stair reaches the Hall Cívico level 9.5 m below Paulista. The benches, planters, vegetation, glazing, colors, stair count and terrain between street levels are approximate. See site/scripts/art/sao-paulo/esplanada.mjs for the plans and museum report.",
  };
  return { k, at, adapted: "terrace palette", estimate };
}
