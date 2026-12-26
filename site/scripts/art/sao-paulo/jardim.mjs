// Jardim Francês do Ipiranga, adapted from sampa.world's ipiranga-garden.ts.
// Align its parterres to the long fountain axis. The stair, ramps and museum
// use this same frame. Individual plants and jets are estimates.
// https://rpaa.com.br/arte-paisagem/jardim-frances-do-museu-do-ipiranga/
// https://hf.arq.br/projeto/museu-paulista/
// https://www.openstreetmap.org/relation/2640643
// https://www.openstreetmap.org/relation/2640644
// https://www.openstreetmap.org/relation/9440340
// https://www.openstreetmap.org/relation/9440341
// https://www.openstreetmap.org/relation/9440050
// https://www.openstreetmap.org/relation/9440234
// https://www.openstreetmap.org/relation/9440235
// https://www.openstreetmap.org/way/680090151
// https://www.openstreetmap.org/way/680090166
// https://www.openstreetmap.org/way/1414632300
// https://www.openstreetmap.org/relation/9440227
// https://www.openstreetmap.org/relation/9440036
// https://www.openstreetmap.org/relation/9440042
// https://www.openstreetmap.org/way/196505899
// https://www.openstreetmap.org/way/655171289
// https://www.openstreetmap.org/node/6367658252
// https://commons.wikimedia.org/wiki/File:Museu_Paulista_-_S%C3%A3o_Paulo_-_20220902150544.jpg
// https://commons.wikimedia.org/wiki/File:Museu_Paulista_-_S%C3%A3o_Paulo_-_20220902150715.jpg
import { grow } from "../masonry.mjs";
import { both, rectangle, ring, studio } from "./architecture.mjs";
import { siteFrame } from "./frame.mjs";
import { angle, museum } from "./ipiranga.mjs";
import { arc, lamp, landscape, raised, reflection } from "./landscape.mjs";
import { cypress, palm, shrub, topiary } from "./plants.mjs";
import { mosaic, ripples } from "./sampa.mjs";
import { fromStreet } from "./street.mjs";

const { PI, cos, sin, hypot } = Math, axis = 1.9;
const at = [-23.583913, -46.609878];
const path = "stone #c9b891", edging = "stone #b9b4a4", curb = "stone #d7cdb8", basalt = "stone #776b5d";
const turf = "paint #7f9254", dark = "paint #47632e", leaves = "paint #567836", bright = "paint #68823e";
const ceramic = "stone #e5dece", face = "stone #acaaa0", pond = "metal #558d86", green = "metal #688e7d";
const spray = "paint #c4e1dd", pearl = "paint #e5eeeb", foam = "paint #a5d0ca";

// Distances to the center line. Mirror the plan, taking the height of
// each curb, tree and hedge independently on the two sides of the slope.
const beds = [
  [[61, 70], [68, 66], [71, 67], [71, 111], [60, 111], [58.9, 109], [58.9, 76]],
  [[23.2, 74.95], [27.39, 74.95], ...arc(34.8, 74.95, PI, 2 * PI, 7.1, 6.9, 15), [46.94, 74.95],
    [46.94, 110.5], [23.2, 110.5]],
  [[11, 74.1], [15, 73.26], [21, 69.59], [18.95, 83.3], [18.63, 107.6], [18.45, 112.41], [11.25, 114.79]],
  [[24.9, 118.13], [46.84, 118.13], [46.84, 136.63], [24.77, 136.63],
    ...arc(18.6, 127.44, 0.82, -0.82, 9.6, 10.97, 14)],
  [[59.3, 118.09], [70.92, 118.09], [70.92, 136.59], [59.3, 136.59]],
  [[59, 143.5], [70.92, 143.5], [70.92, 164.91], [65.82, 169.1], [60.46, 173.66], [57.28, 168.3], [59, 157.4]],
];
// The crescent wraps around the lower reflecting pool.
const crescent = [[47.2, 142.1], ...arc(0, 142.1, 0.067, PI - 0.067, 47.2, 37.51, 36), [-47.2, 142.1],
  [-24.1, 142.1], ...arc(0, 133.32, 2.731, 0.411, 24.59, 21.57, 25), [24.1, 142.1]];
const perimeter = [[-81.86, 39.29], [81.86, 39.29], [74.2, 58.59], [73.8, 162.91],
  [67, 170.21], [60.7, 175.34], [61.9, 181.7], [60.7, 186.78], [57.44, 190.4], [52.29, 191.9],
  [47.4, 189.6], [43.8, 184.81], [41.7, 181.54], [30.4, 187.8], [18, 190.97], [11.5, 192.14],
  [8.2, 196.01], [-8.2, 196.01], [-11.5, 192.14], [-18, 190.97], [-30.4, 187.8], [-41.7, 181.54],
  [-44.8, 186.31], [-49.7, 189.8], [-54.5, 189.3], [-58.23, 185.47], [-59.6, 180.96], [-58.1, 176.29],
  [-66.7, 170.21], [-73.8, 162.91], [-74.2, 58.59]];
const roundBeds = [[-48.79, 181.85], [55.16, 182.88]];

const move = (shape, s = 1) => (s > 0 ? shape : shape.toReversed()).map(([x, n]) => [axis + x * s, n]);
const level = (up, shape, h = 0) => Math.max(...shape.map(([x, n]) => up(x, n))) + h;

/** A low hedge on a slope. Short sections follow the grade and the
 * chamfered edges catch the light above either side of the walk. */
function hedge(k, up, shape, h, w) {
  const outside = grow(shape, w / 2), inside = grow(shape, -w / 2);
  const rim = (i, j, p, t) => [0, 1].map(a => p[i][a] + t * (p[j][a] - p[i][a]));
  const sides = [outside, grow(shape, w * 0.31), grow(shape, -w * 0.31), inside];
  for (let i = 0; i < shape.length; i++) {
    const j = (i + 1) % shape.length;
    const count = Math.max(1, Math.ceil(hypot(shape[j][0] - shape[i][0], shape[j][1] - shape[i][1]) / (k.phone ? 6 : 1.1)));
    const cross = q => {
      const [a, b] = rim(i, j, shape, q / count), y = up(a, b);
      const top = y + h + 0.044 * sin(a * 2.3 + b * 4.8);
      return [0, 0, 1, 2, 3, 3].map((p, idx) => {
        const [x, n] = rim(i, j, sides[p], q / count);
        return [x, [y - 0.14, top - 0.16, top, top, top - 0.16, y - 0.14][idx], -n];
      });
    };
    let a = cross(0);
    for (let q = 1; q <= count; q++) {
      const b = cross(q), tint = (i + q) % 7 ? leaves : bright;
      const rows = k.phone ? [0, 2, 3, 5] : [0, 1, 2, 3, 4, 5];
      for (let t = 1; t < rows.length; t++) {
        const v = rows[t - 1], j = rows[t];
        k.s.quad(v === 0 || j === 5 ? dark : tint, a[v], b[v], b[j], a[j]);
      }
      a = b;
    }
  }
}

function bed(k, land, shape, width, h, holes) {
  // Cut the path out under the lawn. On a small screen two simplified
  // surfaces can otherwise cross and leave pale patches of paving.
  holes.push(grow(shape, -0.29));
  land.pave(edging, grow(shape, 0.27), 0.071, [grow(shape, -0.17)]);
  land.pave(turf, shape, 0.105);
  hedge(k, land.up, grow(shape, -0.23 - width / 2), h, width);
}

/** Stone benches on the outer walk, facing the clipped trees. */
function seat(k, f, x, n, y, s) {
  const frame = f.side(x, -n, -s * PI / 2, y);
  for (const t of both) frame.box(face, 0.87 * t, -0.05, 0, 0.31, 0.46, 0.51);
  frame.box(curb, 0, 0.37, 0, 2.65, 0.18, 0.74);
  frame.box(face, 0, 0.53, -0.29, 2.61, 0.34, 0.14);
}

function planting(k, f, land, paving) {
  const { pave, up } = land, outer = move(perimeter), holes = [];
  pave(basalt, grow(outer, -0.39), 0.096, [grow(outer, -0.73)]);
  for (const s of both) {
    for (const [i, shape] of beds.entries()) bed(k, land, move(shape, s), i === 1 ? 1.28 : 0.82, i === 1 ? 0.94 : 0.65, holes);
    // Let the open lawns extend under the two ends of the terrace.
    bed(k, land, move([[59.97, 41.14], [77.8, 41.14], [73.68, 49.35], [69.11, 49.35],
      [69.11, 55.7], [59.71, 55.7]], s), 0.68, 0.51, holes);
    const u = a => axis + s * a;
    const plant = (a, n, width, h) => topiary(k, u(a), n, up(u(a), n) + 0.06, width, h, Math.round(n + a));
    for (const n of [74.2, 80.81, 87.47, 94.13, 100.79, 107.45, 120.41, 127.08, 133.75, 145.23, 152.1, 158.91, 165.36]) {
      plant(60.38, n, 2.78, 4.19 + sin(n) * 0.27);
      if (n < 141) plant(45.72, n, 2.45, 3.86 + cos(n) * 0.23);
    }
    for (const [x, n, r, h] of [[15.66, 85.81, 1.48, 10.2], [16.85, 103.2, 1.7, 12.4], [28.57, 129.5, 1.46, 9.1]])
      cypress(k, u(x), n, up(u(x), n) + 0.08, r, h);
    for (const [x, n] of [[25.41, 76.7], [28.1, 73.3], [34.83, 69.64], [40.22, 72.44], [43.1, 76.57],
      [25.07, 108.64], [43.85, 108.5], [24.17, 120.32], [24.34, 135.45]]) {
      shrub(k, u(x), n, up(u(x), n) + 0.06, 0.93, 1.49, dark, n);
    }
    for (const [x, n, h] of [[28.71, 53.83, 8.61], [41.61, 60.36, 12.77]])
      palm(k, u(x), n, up(u(x), n) + 0.06, h);
    for (const [x, n] of [[21.5, 67], [21.5, 88], [21.5, 110], [47.56, 67], [47.42, 92.92], [47.41, 118],
      [47.41, 134.91], [46.41, 148.72], [41.5, 164], [28.62, 175.29], [13.72, 179.97]]) {
      lamp(k, u(x), n, up(u(x), n) + 0.049, 4.98, 0);
    }
    for (const n of [81.44, 101, 124.13, 131.55, 148, 156]) seat(k, f, u(57.89), n, up(u(57.89), n) + 0.041, -s);
  }
  bed(k, land, move(crescent), 0.92, 0.64, holes);
  pave(paving, outer, 0.043, holes);
  for (const [x, n] of roundBeds) hedge(k, up, ring(x, n, 4.72, k.phone ? 18 : 32), 0.53, 0.6);
  for (const [i, [u, n]] of arc(axis, 142.1, 0.068, PI - 0.068, 46.08, 36.46, 19).entries())
    topiary(k, u, n, up(u, n) + 0.08, 2.8, 4.48, i);
}

// Two outer promenades with low stone walls, flights at the street and
// gaps at the transverse paths. The west side is wider than the east.
function terraces(k, land, paving) {
  const { pave, up } = land, small = k.phone;
  for (const s of both) {
    const u = x => s < 0 ? -77.62 - x * 1.1 : 82.48 + x;
    const map = loop => (s < 0 ? loop.toReversed() : loop).map(([x, n]) => [u(x), n]);
    const step = s < 0 ? 9.59 : 8.81;
    const platform = map([[-8.24, 51.14], [16.52, 51.14], [16.52, 59.85], [7.5, 59.85],
      [4.29, 63.61], [4.29, 66.62], [6.33, 66.62], [6.33, 76.97], [4.29, 76.97],
      [4.29, 120.71], [6.93, 122.26], [6.93, 131.63], [4.29, 133.56], [4.29, 178.73],
      [7.08, 178.73], [7.08, 190.61], [-6.41, 190.61], [-6.41, 179.01], [-4.26, 179.01],
      [-4.26, 133.27], [-6.83, 131.37], [-6.83, 122], [-4.34, 120.43], [-4.34, 75.81],
      [-6.56, 75.81], [-6.56, 65.42], [-4.41, 65.42], [-4.41, 62.61], [-8.24, 59.18]]);
    pave(paving, platform, 0.128);
    for (const n of [114.61, 140.03]) pave(paving, rectangle(u(-5.21), n, 8.77, 2.88), 0.18);
    pave(edging, rectangle(u(0), 196.99, step, 13.1), 0.093);
    if (!small) {
      pave(basalt, grow(platform, -0.32), 0.16, [grow(platform, -0.54)]);
      for (let i = 0; i < 12; i++) pave(curb, rectangle(u(0), 191.1 + i, step, 0.17), 0.143);
    }
    const guard = (edge, a, b) => {
      const count = Math.ceil((b - a) / (small ? 13 : 4));
      const x = u(edge);
      for (let j = 0; j < count; j++) {
        const n = a + (b - a) * j / count, v = a + (b - a) * (j + 1) / count;
        const z = up(x, n) + 0.73, h = up(x, v) + 0.73;
        raised(k, curb, [[x - 0.21, n, z], [x + 0.21, n, z], [x + 0.21, v, h], [x - 0.21, v, h]],
          Math.min(z, h) - 1.76, face);
        if (!small) k.rail(ceramic, [x, z, -n], [x, h, -v], 0.51, 0.12);
      }
    };
    for (const [a, b] of [[63.45, 112.91], [116.1, 138.47], [141.59, 179.38]]) guard(-4.24, a, b);
    for (const [a, b] of [[64.21, 120.38], [133.59, 178.47]]) guard(4.22, a, b);
    for (const n of [65.89, 76.28, 93.83, 108.48, 120.43, 133.27, 151, 163.36, 179.77, 190.19]) {
      const x = u(-4.24), y = up(x, n);
      k.square(face, x, n, [[0.38, y - 0.14], [0.38, y + 0.95], [0.44, y + 1.07]]);
      lamp(k, x, n, y + 1.04, 4.47, 0);
    }
  }
  // A narrow loop breaks up the crescent behind the largest fountain.
  const lane = [...arc(axis, 145.02, 0, PI, 42.03, 31.1, 31), [axis - 23.61, 145.02],
    ...arc(axis, 133.42, 2.61, 0.532, 25.83, 23.13, 24), [axis + 23.61, 145.02]];
  pave(paving, grow(lane, 0.64), 0.198, [grow(lane, -0.64)]);
  pave(paving, [[-9.2, 195.8], [13.13, 195.8], [9.1, 198.86], [3.88, 200.32], [3.11, 204.34],
    [-3.21, 204.34], [-3.1, 200.32], [-7.22, 198.86]], 0.108);
  for (const [x, n] of [[-42.32, 196.41], [-10.34, 196.99], [15.18, 197.39], [49.03, 197.64]])
    lamp(k, x, n, up(x, n) + 0.053, 5.19, 0);
}

// The broad pool sits against the curved wall of the esplanade. At the
// bottom, fit sampa.world's scalloped basin to both ends of the mapped lake.
const upper = [[-23.27, 56.8], [-23.42, 47.28], [-15.91, 47.28], [-15.9, 49.62],
  ...arc(0, -3.25, 1.862, PI - 1.862, 54.66, 55.19, 18),
  [15.96, 47.41], [25.77, 47.41], [26.12, 56.3], [25.02, 56.29], [24.1, 59.18],
  [21.13, 60.43], [21.16, 61.49], [16.35, 61.61], [15.04, 64.6], [12.98, 65.55],
  [8.45, 66.26], [3.65, 66.69], [-0.84, 66.71], [-5.56, 66.38], [-10.2, 65.61],
  [-12.41, 64.12], [-13.42, 61.56], [-18, 61.62], [-17.99, 60.78],
  [-20.62, 60.11], [-21.53, 59.16], [-22.23, 56.81]];
const lower = move([
  [-15.15, 119.7], [-17.85, 121.1], [-22.2, 120.8], [-24.25, 122.6], [-24.75, 125.2],
  [-24.15, 127.5], [-20.85, 129.2], [-19.85, 133.1], [-17.15, 136.4], [-12.85, 139],
  [-7.75, 140.8], [-2.35, 141.9], [2.35, 141.9], [7.75, 140.8], [12.85, 139],
  [17.15, 136.4], [19.85, 133.1], [20.85, 129.2], [24.15, 127.5], [24.75, 125.2],
  [24.25, 122.6], [22.2, 120.8], [17.85, 121.1], [15.15, 119.7], [9.85, 122],
  [4.55, 123], [0, 123.21], [-4.55, 123], [-9.85, 122],
].toReversed().map(([x, n]) => [x, 119.24 + 1.143 * (n - 119.7)]));

/** A circular spray of separate jets. Each stream leaves the nozzle,
 * rises in a parabola and widens as it falls. */
function jets(k, x, n, y, count, height, inner, outer, radius, from = 0, span = PI * 2) {
  if (k.phone) count = Math.ceil(count * 0.52);
  for (let i = 0; i < count; i++) {
    const angle = from + (i + 0.5) / count * span, a = cos(angle), b = sin(angle);
    const h = height * (1 + 0.078 * cos(i * 13.55 + inner)), end = outer + 0.073 * sin(angle * 47 + i);
    const cross = t => {
      const r = inner + t * (end - inner), u = x + a * r, v = n + b * r;
      const z = y + 4 * t * (1 - t) * h, w = radius * (0.79 + t ** 3 * 0.74);
      const rise = 4 * (1 - 2 * t) * h, reach = end - inner, d = hypot(rise, reach);
      // Right handed around the tangent, even at the top of the arc.
      return [[1, 0], [-0.5, 0.866], [-0.5, -0.866]].map(([l, m]) => [
        u + w * (l * b + m * a * rise / d), z - w * m * reach / d, -v + w * (l * a - m * b * rise / d),
      ]);
    };
    let last = cross(0);
    const steps = k.phone ? 6 : 12;
    for (let j = 1; j <= steps; j++) {
      const next = cross(j / steps);
      k.s.skin((j + i) % 4 ? spray : pearl, [last, next], { cap: false });
      last = next;
    }
    // A patch of turbulence where each jet meets the surface.
    if (!k.phone) k.lid(foam, ring(x + a * end, n + b * end, radius * (4.6 + 1.38 * sin(i)), 8), y + 0.018 + 0.007 * (i % 4));
  }
}

function spout(k, x, n, y, h) {
  const r = h * 0.031;
  k.turned(foam, x, n, [[r * 3, y], [r * 0.96, y + h * 0.05], [r * 0.54, y + h * 0.67],
    [r, y + h * 0.91], [r * 0.35, y + h]], 7);
  if (!k.phone) jets(k, x, n, y, 11, h * 0.94, r * 0.78, r * 5.96, r * 0.19);
  jets(k, x, n, y, 13, h * 0.51, r * 2.94, r * 9.67, r * 0.21);
  for (const q of k.phone ? [9.54] : [1.7, 5.81, 9.54, 11.08]) {
    const shape = ring(x, n, r * q, k.phone ? 16 : 36);
    k.ledge(q === 11.08 ? foam : spray, shape, [[r * 0.45, y + 0.007], [0, y + 0.048], [-r * 0.53, y + 0.004]]);
  }
}

/** Repeated white urns on the outer piers. Low finials instead of the
 * original sculpture groups on either side of the middle channel. */
function urn(k, x, n, y, outer) {
  const width = outer ? 0.61 : 0.41;
  k.square(face, x, n, [[width, y - 0.65], [width, y + 0.32], [width + 0.07, y + 0.42], [width + 0.07, y + 0.49]]);
  const profile = outer
    ? [[0.41, 0.48], [0.42, 0.62], [0.21, 0.69], [0.15, 0.9], [0.36, 1.01], [0.47, 1.27], [0.43, 1.59],
      [0.56, 1.71], [0.58, 1.81], [0.38, 1.83]]
    : [[0.32, 0.46], [0.32, 0.64], [0.19, 0.74], [0.37, 0.92], [0.31, 1.12], [0.12, 1.26]];
  if (!k.phone || outer) k.turned(ceramic, x, n, profile.map(([r, z]) => [r, y + z]), k.phone ? 6 : 12);
  if (outer) shrub(k, x, n, y + 1.68, 0.42, 0.66, dark, n);
}

/** Six landings in the fall, three channels per landing. The water is
 * level between the sills even where the ground slopes across the axis. */
function cascade(k, f, up, pool, close, water) {
  const start = 74.57, run = 6.84, ends = [-10.75, -5.06, 5.06, 10.75];
  const steps = Array.from({ length: 6 }, (_, i) => {
    const n = start + i * run;
    const plan = rectangle(axis, n + run / 2, 21.63, run);
    const y = Math.max(level(up, plan, 0.17), pool + 0.28 + (5 - i) * 0.34);
    return { n, plan, y };
  });
  const last = pool + 0.23;
  const lip = move([[-14.8, 115.51], [14.8, 115.51], [14.8, 119.41], [9.85, 122],
    [4.55, 123.26], [0, 123.47], [-4.55, 123.26], [-9.85, 122], [-14.8, 119.41]]);
  k.mass(face, lip, -12.14, last - (water ? 0.07 : 0), pond);
  if (water) reflection(k, water, lip, last);
  for (const [i, { n, plan, y }] of steps.entries()) {
    // In the walking mesh the sill stands for both the water and its urns.
    const crest = close ? y : level(up, plan, 0.78);
    k.mass(edging, plan, -12.14, crest - (water ? 0.07 : 0), i % 2 ? pond : green);
    if (water) reflection(k, water, plan, crest);
    if (!close) continue;
    const next = steps[i + 1]?.y ?? last;
    for (const [j, u] of ends.entries()) {
      const x = axis + u, outer = j === 0 || j === 3;
      const w = outer ? 0.59 : 0.43, z = -n - run / 2;
      f.box(face, x, y - 0.83, z, w, 0.93, run);
      f.box(curb, x, y + 0.087, z, w + 0.09, 0.12, run);
      urn(k, x, n + 0.21, y, outer);
      if (i === 5) urn(k, x, n + run - 0.15, y - 0.19, outer);
      if (j === 3) continue;
      const width = ends[j + 1] - u, center = x + width / 2;
      if (!i) f.box(curb, center, y - 0.67, -n, width, 0.88, 0.39);
      const spill = width - 1.45;
      for (const side of both)
        f.box(curb, center + side * (width / 2 - 0.41), y - 0.56, -n - run, 0.82, 0.69, 0.36);
      const edge = (d, h) => both.map(s => [center + s * spill / 2, h, -n - run - d]);
      const sill = [edge(-0.16, y + 0.009), edge(0.08, y - 0.011), edge(0.15, y - 0.072), edge(0.21, next + 0.01),
        edge(0.33, next + 0.041), edge(0.69, next + 0.017)];
      for (let l = 1; l < sill.length; l++) {
        const [a, b] = sill[l - 1], [d, c] = sill[l];
        k.s.quad(l % 2 ? foam : spray, a, b, c, d);
      }
    }
  }
  if (!close) return;
  for (const s of both) {
    f.box(curb, axis + 13.06 * s, last - 0.46, -115.61, 3.93, 0.74, 0.62);
    f.box(curb, axis + 14.83 * s, last - 0.47, -117.55, 0.63, 0.78, 4.4);
    urn(k, axis + 14.8 * s, 117.44, last + 0.01, true);
  }
  const fall = lip.slice(2);
  for (let i = 1; i < fall.length; i++) {
    const [a, b] = [fall[i - 1], fall[i]];
    const p = ([u, v], d, h) => [u, h, -v - d];
    for (const [d, e, y, z, tint] of [[-0.13, 0.1, last + 0.02, last - 0.02, foam],
      [0.1, 0.19, last - 0.02, pool + 0.01, spray], [0.19, 0.65, pool + 0.01, pool + 0.027, foam]]) {
      k.s.quad(tint, p(b, d, y), p(a, d, y), p(a, e, z), p(b, e, z));
    }
  }
}

function fountains(k, f, land, close, ripples) {
  const { up } = land;
  const pool = (plan, margin, h, water) => {
    const outer = grow(plan, margin), y = level(up, outer, 0.2);
    if (!close) {
      // Stay above a walking step even at the shallow end of each pool.
      k.mass(edging, outer, -12.14, y + 0.59, water);
      return y;
    }
    if (ripples) reflection(k, ripples, plan, y);
    else k.lid(water, plan, y);
    k.ledge(face, plan, [[margin - 0.08, -12.14], [margin - 0.08, y + h - 0.13]]);
    k.ledge(curb, plan, [[margin - 0.08, y + h - 0.13], [margin + 0.03, y + h - 0.12],
      [margin + 0.03, y + h - 0.026], [margin, y + h], [0, y + h], [-0.04, y + h - 0.061], [-0.04, y - 0.05]]);
    return y;
  };
  const high = pool(upper, 0.37, 0.19, green), low = pool(lower, 0.62, 0.24, pond);
  cascade(k, f, up, low, close, ripples);
  for (const [x, n] of roundBeds) {
    const y = pool(ring(x, n, 3.65, close ? 36 : 16), 0.53, 0.2, green);
    if (close) spout(k, x, n, y, 3.5);
  }
  if (!close) return;
  spout(k, 1.48, 56.92, high, 8.45);
  spout(k, 1.77, 131.77, low, 8.97);
  jets(k, axis, 127.62, low, 61, 1.74, 15.63, 10.78, 0.05, 0.29, PI - 0.58);
  for (const s of both) {
    spout(k, axis + 20.21 * s, 126.49, low, 3.51);
    spout(k, axis + 18.46 * s, 53.26, high, 3.63);
    spout(k, axis + 4.64 * s, 117.78, low + 0.23, 3.93);
  }
}

export async function jardim() {
  const k = studio(), phone = studio(), far = studio();
  phone.phone = true;
  const paving = { id: await mosaic(k, [193, 175, 146], 160, 39), span: 3.81 };
  const surface = await ripples(k);
  for (const layer of [far, phone, k]) {
    const f = siteFrame(layer), land = landscape(layer, museum, angle);
    if (layer !== far) {
      planting(layer, f, land, layer === k ? paving : path);
      terraces(layer, land, layer === k ? paving : path);
    }
    fountains(layer, f, land, layer !== far, layer === k && surface);
    layer.turn(angle);
    fromStreet(layer, museum, at);
  }
  const estimate = {
    name: "Jardim Francês do Ipiranga",
    by: "Iucarassi",
    notes: "Planting and jets estimated from the landscape and restoration studies. The pools follow the fall from the new entrance to the north walk in Parque da Independência. See site/scripts/art/sao-paulo/jardim.mjs for sources.",
  };
  return { k, far, phone, at, partly: true, estimate, adapted: "Ipiranga parterres, cascade, clipped hedges, cypresses and palms" };
}
