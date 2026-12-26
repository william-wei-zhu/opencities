// The upper and lower approaches to Museu Paulista. The axis is shared
// with ipiranga.mjs. From sampa.world's entry and site frame, with the
// outdoor stair replaced by the paired flights in the restoration section.
// https://hf.arq.br/projeto/museu-paulista/
// https://rpaa.com.br/arte-paisagem/jardim-frances-do-museu-do-ipiranga/
// https://www.openstreetmap.org/way/680090112
// https://www.openstreetmap.org/way/196544169
// https://www.openstreetmap.org/way/196544168
// https://www.openstreetmap.org/relation/9440227
// https://commons.wikimedia.org/wiki/File:Museu_do_Ipiranga_-_10.02.2026_(2).jpg
// https://commons.wikimedia.org/wiki/File:Museu_do_Ipiranga_-_fachada_-_17.06.2026.jpg
// https://commons.wikimedia.org/wiki/File:Edif%C3%ADcio-Monumento,20221021_125828.jpg
// https://commons.wikimedia.org/wiki/File:Museu_Paulista_-_S%C3%A3o_Paulo_-_20220902150544.jpg
// https://commons.wikimedia.org/wiki/File:Museu_Paulista_-_S%C3%A3o_Paulo_-_20220902150715.jpg
import { both, studio } from "./architecture.mjs";
import { repeat } from "./classical.mjs";
import { siteFrame } from "./frame.mjs";
import { museum, angle } from "./ipiranga.mjs";
import { arc, landscape, lamp, raised, tile } from "./landscape.mjs";
import { mosaic } from "./sampa.mjs";
import { fromStreet, slope } from "./street.mjs";

const at = [-23.585021, -46.609751], { PI, hypot } = Math;
// Levels relative to the museum. The visitor entrance is under the square.
const door = 1.78, middle = -0.31, square = -2.33, landing = -5.44, garden = -7.2;
const pave = "stone #96897b", stone = "stone #baa995", base = "stone #97877c", cap = "stone #dbcebb";
const lawn = "paint #6e843f", cover = "paint #60783a", path = "stone #c8baab", iron = "metal #4b4942";
const warm = "paint #e5be87", glass = "metal #384346", grate = "metal #63625e";

// x along the façade, n towards the fountain. The cap and shaft of each
// pillar stay out of the light drawing so walkers follow the steps.
function pillar(f, x, n, h, width, rise, color = stone) {
  for (const [a, height, scale, m] of [[0, 0.23, 1.17, base], [0.23, 0.14, 1.09, cap], [0.37, 0.45, 1, color],
    [0.82, 0.11, 1.13, stone], [0.93, 0.07, 1.23, cap]])
    f.box(m, x, h + a * rise, -n, scale * width, rise * height, scale * width);
}

// A rail along one side of a path. Heights follow the top of its paving.
function guard(k, a, b, h, width, m = stone) {
  const span = (y, depth, w, color) =>
    k.rail(color, ...[a, b].map(([x, n, z]) => [x, z + y, -n]), w, depth);
  span(h / 2, h, width, m);
  span(h, 0.16, width + 0.16, cap);
  span(0.09, 0.22, width + 0.19, base);
}

/** The front stair has a narrower first flight with square cheeks and
 * a second one returning around its sides like three sides of a box. */
function mainStairs(k, f, close) {
  f.box(path, 0, square - 0.3, -21.03, 20.98, door - square + 0.3, 5.06);
  for (let i = 0; i < 12; i++) {
    const h = door - (door - middle) * (i + 1) / 12, n = 23.54 + i * 0.36;
    f.box(stone, 0, square - 0.16, -n - 0.175, 18.9, h - square + 0.16, 0.38);
    if (close) f.box(cap, 0, h - 0.051, -n - 0.357, 18.92, 0.057, 0.081);
  }
  f.box(stone, 0, square - 0.11, -27.96, 23.34, middle - square + 0.11, 3.72);
  for (let i = 0; i < 12; i++) {
    const w = 23.34 + 0.706 * i, n = 29.8 + 0.374 * i, h = middle - (middle - square) * i / 12;
    // A continuous U, including each tread's two shorter returns.
    f.box(stone, 0, square - 0.09, -n - 0.18, w, h - square + 0.09, 0.4);
    for (const s of both) f.box(stone, s * (w / 2 - 0.18), square - 0.09, -(26.13 + n) / 2, 0.37, h - square + 0.09, n - 26.1);
    if (close) f.box(cap, 0, h - 0.048, -n - 0.376, w, 0.048, 0.062);
  }
  for (const s of both) {
    const x = s * 10.4;
    f.box(base, x, square, -24.99, 2.13, 4.93, 4.37);
    f.box(warm, x, 1.53, -25.01, 2.04, 1.48, 4.51);
    guard(k, [s * 11.74, 26.12, middle], [s * 15.94, 26.12, square], 0.31, 0.43);
    if (!close) continue;
    for (const [y, w, h, d] of [[-0.38, 2.49, 0.32, 4.88], [0.04, 2.36, 0.42, 4.67], [1.21, 2.39, 0.24, 4.75],
      [1.54, 2.31, 0.23, 4.62], [2.67, 2.25, 0.17, 4.68], [2.84, 2.45, 0.19, 4.84]]) f.box(y > 1.45 ? warm : stone, x, y, -25.01, w, h, d);
    guard(k, [x, 22.53, door], [x, 23.11, door], 0.92, 0.67, warm);
    pillar(f, x, 22.72, door, 0.91, 1.27, warm);
  }
}

/** Each path slopes outwards from the raised doorway. The bank in front
 * drops to the low square and the lawn behind meets the basement. */
function bank(k, s, close) {
  // Along the front, center of path, height, half-width at the turn.
  const line = [[10.31, 20.34, door, 2.26], [13.26, 20.34, door, 2.26], [13.73, 17.51, 1.77, 4.94],
    [15.4, 16.68, 1.65, 5.03], [16.91, 15.15, 1.55, 3.85], [18.57, 13.42, 1.37, 2.55], [20.5, 12.83, 1.19],
    [27, 12.97, 0.72], [34, 13.61, 0.24], [42, 15, -0.35], [51.5, 17.76, -1.12],
    [58, 19.18, -1.64], [62, 20.42, -1.96], [66, 22.05, square]];
  const row = ([x, n, h, w = 2.16]) => [[s * x, 0, 0.11], [s * x, 8.47, 0.12],
    [s * x, n - w - 0.07, h - 0.04], [s * x, n - w, h], [s * x, n + w, h],
    [s * x, n + w + 0.09, h - 0.04], [s * x, 26.05, square]];
  for (let i = 1; i < line.length; i++) {
    const a = row(line[i - 1]), b = row(line[i]);
    const colors = [lawn, lawn, stone, path, stone, cover];
    for (const [j, color] of colors.entries()) {
      const strip = [a[j], b[j], b[j + 1], a[j + 1]];
      raised(k, color, strip, garden - 0.1, base);
    }
    if (!close) continue;
    for (const j of [2, 5]) {
      const [x0, n0, y0] = a[j], [x1, n1, y1] = b[j];
      const bar = h => k.rail(iron, [x0, y0 + h, -n0], [x1, y1 + h, -n1], 0.056);
      bar(0.79); bar(1.02);
      const count = Math.ceil(hypot(x1 - x0, n1 - n0) / 2.5);
      for (let l = 0; l < count; l++) {
        const x = x0 + (x1 - x0) * l / count, n = n0 + (n1 - n0) * l / count, h = y0 + (y1 - y0) * l / count;
        k.rail(iron, [x, h, -n], [x, h + 1.02, -n], 0.064);
      }
    }
  }
  const up = slope(museum, angle);
  // Blend the rear path into the two ramps before the skylights.
  const start = [66, 71.4, 76.1, 82.64];
  for (let i = 1; i < start.length; i++) {
    const [a, b] = [s * start[i - 1], s * start[i]];
    raised(k, pave, [[a, -3.4, up(a, -3.4) + 0.048], [b, -3.4, up(b, -3.4) + 0.048],
      [b, 0, 0.11], [a, 0, 0.11]], garden - 0.37, base);
  }
  raised(k, pave, [[s * 66, 0, 0.11], [s * 82.64, 0, 0.11], [s * 83.32, 8.47, 0.12],
    [s * 66, 8.47, 0.12]], garden - 0.46, base);
  raised(k, pave, [[s * 66, 8.47, 0.12], [s * 83.32, 8.47, 0.12], [s * 84, 26.17, square],
    [s * 66, 26.17, square], [s * 66, 22.05, square]], garden - 0.46, base);
}

// A right angle at each landing joins the two directions of the steps.
function gardenStair(k, f, s, close) {
  for (let i = 0; i < 18; i++) {
    const x = 39 + (i + 0.5) * 0.42, y = square - (square - landing) * (i + 1) / 18;
    f.box(stone, x * s, garden - 0.28, -43.13, 0.437, y - garden + 0.28, 7.78);
    if (close) f.box(cap, s * (x + 0.201), y - 0.058, -43.13, 0.067, 0.059, 7.74);
  }
  f.box(path, 51.68 * s, garden - 0.21, -43.14, 10.29, landing - garden + 0.21, 7.82);
  for (let i = 0; i < (close ? 10 : 9); i++) {
    const n = 47.03 + 0.41 * i, y = landing - (landing - garden) * i / 10;
    const t = close ? y : Math.max(garden + 0.41, y);
    f.box(stone, s * 51.69, garden - 0.18, -n - 0.196, 10.28, t - garden + 0.18, 0.44);
    if (close) f.box(cap, s * 51.69, y - 0.058, -n - 0.41, 10.27, 0.054, 0.068);
  }
  if (!close) {
    // Only the bottom edge of the approach should settle into the soil.
    // A short slope there avoids a double-height first step.
    raised(k, stone, [[46.55 * s, 50.69, garden + 0.41], [56.85 * s, 50.69, garden + 0.41],
      [56.85 * s, 51.52, garden], [46.55 * s, 51.52, garden]], garden - 0.39);
  }
  guard(k, [s * 39, 47.04, square], [s * 46.59, 47.04, landing], 0.91, 0.52);
  guard(k, [s * 46.59, 47.04, landing], [s * 46.59, 51.21, garden], 0.91, 0.52);
  guard(k, [s * 56.83, 39.11, landing], [s * 56.83, 47.04, landing], 1.01, 0.49);
  guard(k, [s * 56.83, 47.04, landing], [s * 56.83, 51.21, garden], 1.01, 0.49);
  if (!close) return;
  for (const x of [46.59, 56.83]) {
    pillar(f, s * x, 47.02, landing, 0.87, 1.32);
    pillar(f, s * x, 51.31, garden, 0.91, 1.34);
  }
}

// One length of the retaining wall, from left to right seen in the plan.
// The front faces north. The opening across the pool is a single dark slot.
function front(k, site, a, b, pool, close) {
  const [x, n] = a, [u, v] = b, w = hypot(u - x, v - n);
  const f = site.side((x + u) / 2, -(n + v) / 2, PI - Math.atan2(v - n, u - x));
  guard(k, [x, n, square], [u, v, square], 0.98, 0.49);
  if (!close) return;
  f.box(base, 0, garden - 0.26, 0.14, w + 0.04, 0.91, 0.43);
  f.box(stone, 0, square - 1.91, 0.16, w + 0.07, 1.96, 0.48);
  f.box(cap, 0, square - 0.28, 0.34, w + 0.13, 0.19, 0.49);
  if (pool && w > 7) {
    f.box(stone, 0, garden + 0.36, 0.21, w, 2.91, 0.61);
    for (const x of [-2.1, 2.1])
      k.hoop(cap, f, [x, garden + 2.42], [[1.02, 0.5], [0.98, 0.63], [0.88, 0.66], [0.82, 0.48]], 24);
    f.box(base, 0, garden + 1.09, 0.55, 0.46, 2.57, 0.31);
  } else if (pool) {
    k.pane(glass, f, -w / 2, w / 2, garden + 0.65, square - 1.87, 0.04);
    f.box(cap, 0, garden + 0.56, 0.19, w + 0.05, 0.25, 0.55);
    for (const x of repeat(Math.ceil(w / 1.39), 1.36)) f.box(iron, x, garden + 0.66, 0.068, 0.06, 2.22, 0.11);
  } else {
    f.box(stone, 0, garden - 0.28, 0.23, w + 0.04, 3.24, 0.4);
    if (w < 1.35) return;
    const opening = w * 0.74;
    k.pane(glass, f, -opening / 2, opening / 2, garden, garden + 2.79, 0.452);
    for (const x of repeat(7, opening / 6)) f.box(iron, x, garden, 0.49, 0.079, 2.88, 0.15);
    f.box("lamp #f2cc89", 0, garden + 2.54, 0.52, opening, 0.083, 0.12);
  }
}

function plaza(k, f, close, paving) {
  // The two halves of the front return around the curved viewing platform.
  const rim = [[-39.05, 47.03], [-24, 47.03], [-15.6, 47.03], [-15.6, 49.04],
    ...arc(0, -3.25, 1.858, PI - 1.858, 54.31, 54.86, 16),
    [15.6, 49.04], [15.6, 47.03], [24, 47.03], [39.05, 47.03]];
  const edge = [[-84, 25.97], [84, 25.97], [84, 32.24], ...arc(77, 32.24, 0.125, PI / 2, 7, 7.05, 10),
    [39.05, 39.29], ...rim.toReversed(), [-39.05, 39.29], ...arc(-77, 32.24, PI / 2, PI, 7, 7.05, 11)];
  k.mass(stone, edge, garden - 0.76, square, pave);
  for (let i = 1; i < rim.length; i++) front(k, f, rim[i - 1], rim[i], i > 1 && i < rim.length - 1, close);
  for (const s of both) {
    const edge = [[39.05, 39.29], ...arc(77, 32.24, PI / 2, 0, 7, 7.05, 12), [84, 26.05]];
    for (let i = 1; i < edge.length; i++)
      guard(k, [s * edge[i - 1][0], edge[i - 1][1], square], [s * edge[i][0], edge[i][1], square], 0.95, 0.52);
    gardenStair(k, f, s, close);
    bank(k, s, close);
    if (!close) continue;
    for (const [x, n] of [[15.58, 49.12], [24.21, 47.04], [38.95, 47.04], [39.05, 39.29], [83.94, 26.11]]) {
      pillar(f, s * x, n, square, 1.29, 1.35);
      if (x !== 15.58 && x !== 38.95) lamp(k, s * x, n, square + 1.35, 5.8);
    }
    for (const x of [21.86, 31.6, 41.34, 51.08, 60.82]) {
      f.box(stone, s * x, square, -26.68, 8.36, 0.21, 0.51);
      f.box(cap, s * x, square + 0.21, -26.68, 8.41, 0.18, 0.64);
    }
    for (const d of [20, 36]) {
      f.box(stone, s * d, square, -45.71, 3.93, 0.43, 0.58);
      f.box(cap, s * d, square + 0.42, -45.71, 4.12, 0.12, 0.65);
    }
    const wall = f.side(s * 67, -39.29, PI);
    wall.box(base, 0, garden - 0.3, 0.08, 20.1, 1.06, 0.27);
    wall.box(stone, 0, garden + 0.76, 0.14, 20.12, 0.17, 0.42);
    for (const d of repeat(5, 4)) wall.box(base, d, garden + 0.87, 0.03, 0.061, 3.9, 0.11);
  }
  mainStairs(k, f, close);
  if (!close) return;
  if (!k.phone) tile(k, paving, edge, 2.92, square + 0.015);
  // Transverse drain beyond the bottom step.
  f.box(grate, 0, square, -36.17, 108.23, 0.029, 0.45);
  if (!k.phone) for (const x of repeat(271, 0.396)) f.box(iron, x, square + 0.028, -36.17, 0.039, 0.017, 0.43);
  // A glimpse of the lower level past the ends of the wings.
  for (const s of both) {
    const x = 68.41 * s;
    f.box(base, x, -4.62, 0.8, 6.7, 4.84, 16.9);
    f.box(glass, x, 0.2, 0.8, 5.88, 0.11, 15.82);
    for (const n of repeat(10, 1.74)) f.box(iron, x, 0.31, 0.8 + n, 5.94, 0.079, 0.091);
  }
}

/** The walk at the back of the museum wraps around a D-shaped lawn and
 * climbs past the two light wells. The outer edge follows the old paths. */
function promenade(k) {
  const { pave: lay } = landscape(k, museum, angle);
  const arcOf = (r) => [
    ...arc(-59, 0, PI, PI * 1.5, r, r, 13),
    [-31, -r], [-24, -r - 1.32], [-12, -r - 6.97], [-6, -r - 8.23], [0, -r - 8.7],
    [6, -r - 8.23], [12, -r - 6.97], [24, -r - 1.32], [31, -r],
    ...arc(59, 0, -PI / 2, 0, r, r, 13),
  ];
  lay(lawn, arcOf(16.72), 0.028);
  lay(pave, [...arcOf(23.9), ...arcOf(16.72).toReversed()], 0.041);
  lay(stone, [...arcOf(17.04), ...arcOf(16.64).toReversed()], 0.061);
  lay(path, [[-14.81, -17.96], [-14.81, -21.75], [14.81, -21.75], [14.81, -17.96]], 0.069);
}

export async function terrace() {
  const k = studio(), far = studio(), phone = studio();
  phone.phone = true;
  const paving = await mosaic(k, [153, 138, 122]);
  for (const layer of [far, phone, k]) {
    plaza(layer, siteFrame(layer), layer !== far, paving);
    if (layer !== far) promenade(layer);
    layer.turn(angle);
    fromStreet(layer, museum, at);
  }
  const estimate = {
    name: "Esplanada do Museu Paulista",
    by: "Iucarassi",
    notes: "Heights and stair counts estimated from the restoration plans and sections. The upper path climbs to the front doors. Stairs lead down from both ends of the square to the formal garden. Simplified retaining wall and lower entrance. See site/scripts/art/sao-paulo/ipiranga-terrace.mjs for sources.",
  };
  return { k, far, phone, at, estimate, adapted: "Ipiranga approach, steps and mosaic pavement" };
}
