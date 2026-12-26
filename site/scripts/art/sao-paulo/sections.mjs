// Regenerate the simple shapes with: node site/scripts/art/sao-paulo/sections.mjs [map ids]
// The building files keep each measurement, the open sources and what was estimated.
// These are basic volumes with the map's own windows. Reserve detailed models for older buildings.
import { readFileSync, writeFileSync } from "node:fs";
import { estacoes } from "./estacoes.mjs";
import { ibirapuera } from "./ibirapuera.mjs";
import { aboveStreet } from "./street.mjs";

const { cos, sin, PI } = Math;
const two = (x) => Math.round(100 * x) / 100;

function plan([lat, lon], degrees) {
  const a = degrees * PI / 180, k = 111320 * cos(lat * PI / 180), sections = [];
  const spot = ([x, n]) => [lat + (x * sin(a) + n * cos(a)) / 111320, lon + (x * cos(a) - n * sin(a)) / k].map((v) => Math.round(v * 1e7) / 1e7);
  function part(outline, base, top, wall, windows = "none", roofColor = wall, roof) {
    sections.push({ outline: outline.map(spot), ...(base ? { base: two(base) } : {}), top: two(top), wall, roofColor, windows, ...roof });
  }
  const box = (x, n, w, d, ...rest) => part([[x - w / 2, n - d / 2], [x + w / 2, n - d / 2], [x + w / 2, n + d / 2], [x - w / 2, n + d / 2]], ...rest);
  const round = (x, n, r, count, ...rest) => part(Array.from({ length: count }, (_, i) => {
    const angle = (i + 0.5) * 2 * PI / count;
    return [x + r * cos(angle), n + r * sin(angle)];
  }), ...rest);
  return { part, box, round, sections };
}

const clipped = (x, n, w, d, cut) => {
  const a = w / 2, b = d / 2;
  return [[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]].map(([u, v]) => [x + u, n + v]);
};

/** The flag in the sampa.world skyline. Give the thirteen stripes a single shared fold.
 * The canton is five stripes high. At this scale only its colors and roundel show. */
function paulista(k, x, n, top) {
  const unit = 3.62 / 13, tip = top - 0.45;
  const knot = (u, offset) => [x - 0.14 - unit * u, n + 0.36 * sin(u * 0.43) + offset];
  const cloth = (a, b, y, h, color, thick) => {
    const count = Math.ceil((b - a) * 0.6), edge = (e) => Array.from({ length: count + 1 }, (_, i) => knot(a + (b - a) * i / count, e));
    k.part([...edge(-thick), ...edge(thick).reverse()], tip - (y + h) * unit, tip - y * unit, color);
  };
  for (let i = 0; i < 13; i++) cloth(i < 5 ? 7.5 : 0, 19.5, i, 1, i % 2 ? "#fcf6eb" : "#232328", 0.052);
  cloth(0, 7.5, 0, 5, "#ba2d2d", 0.057);
  for (let i = -2; i <= 2; i++) {
    const r = Math.sqrt(4 - (i * 0.8) ** 2);
    cloth(3.75 - r, 3.75 + r, 2.1 + i * 0.8, 0.8, "#f6f3ec", 0.112);
  }
  cloth(2.69, 4.93, 1.43, 1.51, "#3a558d", 0.16);
  cloth(3.42, 4.47, 2.94, 0.86, "#3a558d", 0.16);
  for (const u of [1, 6.5]) for (const y of [1, 4]) cloth(u - 0.62, u + 0.62, y - 0.48, 0.96, "#f2cb55", 0.135);
}

/** The west face of the former Banespa looks straight along Avenida São João.
 * Use its mapped penthouse, granite band, terrace, lantern and flag as the skyline cues. */
function altino(height) {
  const k = plan([-23.5458084, -46.6341226], 47);
  const tile = "#e7e5d9", rim = "#efebe0", granite = "#74615a", metal = "#555246", roof = "#aba896";
  const base = [[-23.33, 3.95], [-19.55, 8.03], [23.33, 8.32], [17.73, -8.26], [15.86, -8.32], [14.63, -6.8],
    [-10.62, -7.17], [-13.32, -4.23], [-13.29, -2.4], [-15.94, -2.29], [-15.99, 1.86], [-17.16, 1.94], [-19.39, -0.01]];
  k.part(base, 0, 12.65, granite, "separate", roof);
  k.part(base, 12.65, 47.47, tile, "separate", roof);
  k.box(1.84, 8.24, 41.84, 0.5, 12.39, 12.89, "#ab9284");
  k.box(1.9, 8.71, 12.7, 2.2, 6.13, 6.62, metal);
  for (const x of [-2.1, 1.9, 5.9]) k.box(x, 8.3, 2.96, 0.47, 0, 6.14, "#564e47", "glass");

  // The street wings step back before the tall central slab. The unbroken run of
  // windows looks over the plaza and ends at the projecting observation deck.
  k.part([[-16.97, 7.97], [21.12, 8.21], [18.97, -4.68], [12.72, -6.75], [-10.63, -7.07], [-16.97, 1.86]], 46.46, 64.3, tile, "separate", roof);
  k.part(clipped(1.8, -0.06, 30.67, 12.9, 2.75), 63.28, 111.39, tile, "separate", roof);
  k.part([[16.78, 2.12], [19.63, 2.22], [19.58, -1.91], [16.84, -2.02]], 63.28, 111.39, "#d6d3c7", "separate", roof);
  k.box(1.86, 6.85, 21.85, 3.37, 12.88, 104.34, "#e4decc", "separate", roof);
  k.box(1.98, -6.05, 12.12, 1.88, 63.28, 107.14, tile, "separate");
  for (const [low, high, wide] of [[93.69, 94.73, 22.74], [103.11, 104.46, 23.51]]) k.box(1.86, 8.48, wide, 2.68, low, high, rim);
  for (let i = 0; i <= 9; i++) k.box(1.86 + (i - 4.5) * 2.34, 8.77, 0.48, 0.86, 94.68, 103.23, rim);

  // The mapped core ends at 130.37 m. The final receding blocks stop at the
  // base of the lantern, leaving room within the published height for both tips.
  const x = 1.81, n = -0.32, mast = height - 9, beacon = mast - 11.7;
  k.part([[-9.1, -3.43], [-6.95, -5.34], [-4.11, -5.52], [8.1, -5.41], [10.63, -4.95], [12.67, -2.86],
    [12.49, 2.66], [10.51, 4.82], [-7.33, 4.59], [-9.03, 2.69]], 110.38, 130.37, tile, "separate", roof);
  k.box(x, 5.19, 12.65, 2.68, 110.32, 130.29, "#e2dccf", "separate", roof);
  for (let i = -2; i <= 2; i++) k.box(x + i * 2.36, 6.48, 0.47, 0.83, 123.79, 130.48, rim);
  k.box(x, 5.46, 13.18, 3.31, 129.67, 130.59, rim, "none", roof);
  k.part(clipped(x, n, 16.5, 10.03, 1.08), 129.34, 135.17, tile, "separate", roof);
  k.part(clipped(x, n, 12.15, 7.42, 0.69), 135.17, 138.16, tile, "separate");
  k.part(clipped(x, n, 9.46, 6.19, 0.65), 138.16, beacon, rim);
  k.round(x, n, 2.65, 12, beacon, beacon + 1.25, "#bbb9a7");
  k.round(x, n, 2.18, 10, beacon + 1.25, mast - 0.9, "#7c8a87", "glass");
  for (let i = 0; i < 10; i++) {
    const a = (i + 0.5) * PI / 5;
    k.box(x + 2.15 * cos(a), n + 2.15 * sin(a), 0.31, 0.31, beacon + 1.21, mast - 1.01, rim);
  }
  for (const h of [1.3, 4.46, 7.61, 10.7]) k.round(x, n, 2.39, 10, beacon + h - 0.43, beacon + h, rim);
  k.round(x, n, 2.18, 10, mast - 1.03, mast, "#655f4c", "none", metal, { roof: "pointed", roofHeight: 0.87 });
  k.round(x, n, 0.186, 7, mast - 0.45, height, metal);
  paulista(k, x, n, height);
  return k.sections;
}

/** Move each wall of a clockwise plan out by d. The corner goes where the two
 * offset lines meet. Use on buildings with fairly square corners. */
function walls(ring) {
  if (ring.reduce((s, [x, n], i) => s + x * ring.at(i - 1)[1] - n * ring.at(i - 1)[0], 0) <= 0) throw new Error("Expected a clockwise plan");
  const normals = ring.map(([x, n], i) => {
    const [u, v] = ring[(i + 1) % ring.length], l = Math.hypot(u - x, v - n);
    return [(n - v) / l, (u - x) / l];
  });
  const offset = (d) => ring.map(([x, n], i) => {
    const [a, b] = normals[i], [u, v] = normals.at(i - 1);
    const t = d / (1 + a * u + b * v);
    return [x + (a + u) * t, n + (b + v) * t];
  });
  return { normals, offset };
}

/** Edifício Martinelli. sampa.world's granite plinth, pink wings, false mansard
 * and stepped penthouse, on the mapped outline facing Avenida São João. */
function martinelli(height) {
  const angle = -30.4, k = plan([-23.5455261, -46.6352446], angle);
  const pink = "#c69c8f", trim = "#d3b8aa", stone = "#d8c6b7", slate = "#666b6b", granite = "#937d72";
  const tower = [[-22.93, 15.88], [-23.08, 10.06], [-14.66, 9.82], [-14.51, 15.86], [-4.51, 15.85],
    [-4.67, 10.01], [3.91, 9.76], [4.06, 15.84], [13.78, 15.83], [13.62, 9.5], [22, 9.26], [22.16, 15.83],
    [33, 15.82], [34.97, 13.51], [36.5, -14.26], [22.27, -14.71], [22.2, -6.33], [14.14, -6.34],
    [14.2, -14.96], [4, -15.29], [3.95, -6.62], [-4.17, -6.62], [-4.09, -15.55], [-14.55, -15.88],
    [-14.62, -3.72], [-35.33, -3.75], [-36.5, 13.17], [-33.74, 15.88]];
  const foot = tower.slice(12), { normals, offset } = walls(tower);
  k.part(foot, 0, 6.84, "#76695e", "glass");
  k.part(foot, 6.84, 20.94, granite, "separate");
  for (let i = -10; i <= 10; i++) k.box(i * 3.12 - 0.37, 15.9, 0.61, 0.52, 0, 16.2, "#ad9381");
  for (const [y, h, d] of [[6.73, 0.31, 0.23], [16.1, 0.34, 0.31], [20.38, 0.72, 0.68]]) {
    k.part(walls(foot).offset(d), y, y + h, "#b39c88");
  }
  k.part(tower, 20.94, 71.5, pink, "separate");
  k.part(tower, 71.5, 80.6, "#d7b298", "separate");
  for (const [y, h, d] of [[54.07, 0.35, 0.31], [57.41, 0.43, 0.42], [67.2, 0.46, 0.39], [71.12, 0.77, 0.75], [79.42, 1.19, 0.62]]) {
    k.part(offset(d), y, y + h, trim);
  }

  // A strip of slate on each edge, sloping up to a level terrace.
  const roof = offset(-1.03), terrace = 87.2;
  k.part(roof, 80.52, terrace, slate, "none", "#a69885");
  for (const [i, [x, n]] of normals.entries()) {
    const j = (i + 1) % tower.length;
    const slopeToward = (Math.atan2(x, n) * 180 / PI - angle + 360) % 360;
    k.part([tower[i], tower[j], roof[j], roof[i]], 80.41, 86.98, slate, "none", slate, { roof: "slope", slopeToward: two(slopeToward), roofHeight: 6.46 });
  }
  k.part(offset(-0.72), 86.75, 87.32, "#af9a8a", "none", "#aa9582");
  const dormer = (x, n, turn) => {
    const [a, b] = normals[turn], tab = (d, w, h, low, high, color) => {
      k.part([[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + b * u + (v + d) * a, n - a * u + (v + d) * b]), low, high, color);
    };
    tab(-0.27, 0.83, 0.57, 80.46, 83.52, stone);
    tab(0.27, 0.54, 0.12, 80.8, 83.08, "#51565b");
  };
  for (const i of [13, 14, 18, 22, 25]) {
    const [x, n] = tower[i], [a, b] = tower[i + 1];
    const count = Math.round(Math.hypot(x - a, n - b) / 3.13);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      dormer(x + (a - x) * t, n + (b - n) * t, i);
    }
  }
  for (const x of [-28.28, -9.53, 8.92, 27.54]) {
    const w = Math.abs(x) > 20 ? 10.74 : 9.74;
    for (const side of [-1, 1]) {
      const col = x + side * (w / 2 - 0.21);
      k.box(col, 15.85, 0.56, 0.47, 21.04, 79.81, trim);
      k.box(col - side * 0.53, 14.91, 0.58, 0.59, 86.92, 89.95, stone, "none", granite, { roof: "pointed", roofHeight: 1.88 });
    }
    for (const dx of [-3.09, 0, 3.09]) dormer(x + dx, 15.85, 3);
  }

  // End pavilions, the owner's house and its raised middle. The west pavilion
  // sits on the shorter wing on Rua Líbero Badaró.
  for (const [x, n, w, d] of [[-28.1, 5.78, 6.3, 9.0], [28, 0.28, 7.6, 15.4]]) {
    k.box(x, n, w, d, terrace, 89.92, "#c9b3a1", "separate");
    k.box(x, n, w + 0.49, d + 0.49, 89.91, 90.38, "#958c85");
  }
  const x = 0.53, n = -0.21;
  k.box(x, n, 29.2, 10.18, terrace, 93.62, "#d6c1ae", "separate");
  k.box(x, n, 30.01, 10.97, 93.54, 94.11, "#b7ab9b");
  k.box(x, n, 13.36, 8.17, 94, 96.61, "#c7af9f");
  k.box(x, n, 8.93, 6.89, 96.5, 102.07, "#cab39e", "separate");
  k.box(x, n, 9.57, 7.5, 101.93, 102.66, "#b6a395");
  k.box(x, n, 7.7, 6.15, 102.58, 103.35, "#d0b8a6");
  for (const dx of [-3.65, 3.65]) for (const dn of [-3, 3]) {
    k.box(x + dx, n + dn, 0.68, 0.65, 102.62, height, trim, "none", "#b8a898", { roof: "pointed", roofHeight: 2.02 });
  }
  return k.sections;
}

/** The Copan. Two cubic arcs estimated from Instituto Pedra's plan on p. 35,
 * with the ends checked against the INPE photograph. The opening curve looks
 * toward Avenida Ipiranga. No coordinates from the traced outline. */
function copan(height) {
  const k = plan([-23.54658, -46.64451], 0);
  const ivory = "#dedbcf", concrete = "#b2afa5", glass = "#455253", roof = "#938f83";
  const courses = [[[-46, -37], [-35, -2], [-31, 9], [0, 4]], [[0, 4], [31, -1], [34, 4], [58, 31]]];
  // Average the outward directions on both sides of each point as in
  // sampa.world. The common tangent keeps consecutive strips together.
  const path = [];
  const steps = 12;
  for (const [i, arc] of courses.entries()) for (let j = i; j <= steps; j++) {
    const t = j / steps, a = 1 - t, weights = [a ** 3, 3 * t * a ** 2, 3 * t ** 2 * a, t ** 3];
    path.push([0, 1].map((axis) => weights.reduce((v, w, n) => v + arc[n][axis] * w, 0)));
  }
  const normals = path.slice(1).map(([x, n], i) => {
    const dx = x - path[i][0], dn = n - path[i][1], length = Math.hypot(dx, dn);
    return [-dn / length, dx / length];
  });
  const offset = (i, d, u = 0) => {
    const [a, b] = normals[Math.max(0, i - 1)], [c, e] = normals[Math.min(i, normals.length - 1)];
    return [path[i][0] + ((a + c) * d + (b + e) * u) / 2, path[i][1] + ((b + e) * d - (a + c) * u) / 2];
  };
  const end = path.length - 1, edge = (d) => path.map((_, i) => offset(i, d));
  const band = (a, b, ...rest) => k.part([...edge(a), ...edge(b).reverse()], ...rest);
  const cap = (l, r, a, b, ...rest) => k.part([...edge(a).slice(l, r + 1), ...edge(b).slice(l, r + 1).reverse()], ...rest);
  const upright = (i, a, b, r, ...rest) => k.part([offset(i, a, -r), offset(i, a, r), offset(i, b, r), offset(i, b, -r)], ...rest);

  // Approximate pitch from the sampa.world drawing. The top of the wall
  // and the lift enclosure over it are separate heights.
  const first = 15.7, floors = 32, pitch = 3.03, last = first + floors * pitch;
  band(-8.01, 8.12, 0, first - 3, "#a89e8d", "separate");
  for (const base of [4.32, 8.32, 12.25]) band(-8.28, 8.48, base, base + 0.46, ivory);
  band(-7.14, 7.42, first - 3, first, "#89877f");
  band(-7.81, 7.81, first, last, "#bcb8ac", "bands");
  band(7.55, 7.98, first + 0.08, last - 0.07, glass, "glass");
  for (const i of [0, end]) upright(i, -7.9, 8.04, 0.21, first - 3, last, ivory);
  band(-7.97, 8.14, last, last + 0.44, ivory, "none", roof);
  // The broad service core on the rear face and the three smaller stairs.
  upright(13, -13.93, -7.3, 1.95, 11.82, height, "#ada79b", "separate", roof);
  upright(13, -15.9, -12.47, 6.91, 11.7, height - 0.2, concrete, "separate", roof);
  for (const i of [2, 18, 23]) {
    const [x, n] = offset(i, -8.71);
    k.round(x, n, 1.77, 10, 11.39, last + 1.14, concrete, "bands", roof);
  }
  // Low service rooms and the projecting concrete lip around the roof.
  band(-8.26, 8.75, last + 0.44, last + 0.71, "#e0dccd", "none", "#8d8a80");
  for (const [l, r, top] of [[0, 2, 115], [4, 6, 114.91], [8, 11, 114.54], [13, 15, 114.62], [17, 19, 114.87], [21, 24, 115]]) {
    cap(l, r, -4.34, 3.07, last + 0.7, Math.min(height, top), "#b5b0a4", "none", "#777872");
  }

  // Floor-level shades and two intermediate ones, apart from the two gaps
  // on the north side documented by Instituto Pedra (p. 37). The two
  // interruptions leave 92 bands. The service elevations are unshaded.
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < 3; i++) {
      if (i && (j === 14 || j === 22)) continue;
      const y = first + 0.27 + (j + i / 3) * pitch;
      band(8.42, 9.46, y, y + 0.13, "#e6e0d0", "none", "#c2bcae");
    }
  }
  const points = edge(8.52);
  let at = 1.23;
  for (let i = 1; i <= end; i++) {
    const [x, n] = points[i - 1], dx = points[i][0] - x, dn = points[i][1] - n, span = Math.hypot(dx, dn);
    while (at < span) {
      const point = (u, v) => [x + (dx * (at + u) - dn * v) / span, n + (dn * (at + u) + dx * v) / span];
      k.part([point(-0.117, -0.64), point(0.117, -0.64), point(0.117, 0.54), point(-0.117, 0.54)], first, last, "#9e988e");
      at += 3.43;
    }
    at -= span;
  }
  return k.sections;
}

/** A narrow upright at regular intervals around an office block.
 * Follow the actual perimeter, including the rounded ends. */
function mullions(k, ring, low, high, spacing, depth, width, color) {
  const { normals } = walls(ring);
  for (const [i, [x, n]] of ring.entries()) {
    const [u, v] = ring[(i + 1) % ring.length], [a, b] = normals[i], length = Math.hypot(x - u, n - v);
    const count = Math.max(1, Math.round(length / spacing));
    for (let j = 0; j < count; j++) {
      const at = j * length / count;
      const p = (d, w) => [x + d * a + (at + w) * b, n + d * b - (at + w) * a];
      const r = width / 2;
      k.part([p(-0.13, -r), p(depth, -r), p(depth, r), p(-0.13, r)], low, high, color);
    }
  }
}

/** Edifício Itália. The named tower, the Circolo's low block and the
 * restaurant on the roof are all parts of one unnamed map outline. */
function italia(height) {
  const k = plan([-23.5455266, -46.6435747], 1.6);
  const stone = "#c3b8a5", cream = "#d8ccba", bronze = "#514d48", glass = "#625e55", gray = "#878376";
  const podium = [[-27.8, 4.2], [-18.6, -6.2], [-13.2, -6.1], [-13.2, -21.5], [-12.1, -24.2],
    [-9.9, -26.1], [-7, -26.8], [-4.2, -26], [-0.2, -21], [4.9, -23.9], [21.8, -20.7], [14, 24.5],
    [12.3, 27.6], [9.5, 29.9], [5.2, 30.9], [0.4, 29.6]].reverse();
  const tower = [[-0.2, -21], [-3, -25.1], [-4.2, -26], [-5.6, -26.5], [-7.8, -26.7], [-9.2, -26.4],
    [-10.5, -25.8], [-12.1, -24.2], [-13.1, -22.2], [-13.2, -20.8], [-13, -0.3], [-12.3, 3.3],
    [-10.6, 7.4], [0, 24], [1, 25.2], [2.8, 26.4], [4.3, 26.7], [5.8, 26.7], [7.9, 26], [9, 25.1],
    [9.9, 23.9], [10.5, 22.5], [10.9, 6.6], [10.6, 0.9], [8.3, -7.3]];
  const foot = walls(podium).offset, edge = walls(tower).offset;
  k.part(foot(-0.81), 0, 14.2, "#69635b", "glass", gray);
  k.part(foot(0), 5.38, 6.14, stone);
  k.part(foot(-0.12), 9.18, 13.74, "#a79e91");
  k.part(foot(0.19), 13.59, 14.24, cream, "none", gray);
  mullions(k, foot(-0.57), 0, 6.11, 4.92, 0.43, 0.63, stone);

  // Between the club and the offices, the tower stands on pillars.
  const start = 21.23, deck = 151;
  k.part(edge(-2.71), 14, start, "#56524c", "glass");
  for (const [x, n] of edge(-1.29).filter((_, j) => j % 3 === 0)) k.round(x, n, 0.62, 8, 14.12, start, stone);
  k.part(edge(0.22), start - 0.68, start + 1.39, stone);
  k.part(tower, start + 1.38, deck - 0.03, glass, "glass");
  const band = edge(0.24);
  for (let i = 1; i < 38; i++) {
    const y = start + 1.4 + (deck - 1.4 - start) * i / 38;
    k.part(band, y - 0.19, y + 0.12, stone);
  }
  mullions(k, tower, start + 1.28, deck, 1.84, 0.31, 0.25, cream);
  k.box(11.56, -3.25, 3.25, 7.52, 14, deck + 2.34, "#c2baad", "none", gray);
  k.part(edge(0.29), deck - 1.23, deck, cream, "none", gray);

  // Keep the outdoor viewing deck clear around the glass restaurant.
  const room = [[-10.7, -21.4], [-4.7, -23.2], [5.5, -5.2], [7.3, 1], [8.5, 21.1], [2.5, 22.9], [-7.7, 5.5], [-9.6, -0.8]].reverse();
  const ledge = walls(room).offset;
  k.part(room, deck, 158.78, "#4d5351", "glass");
  k.part(ledge(0.38), 154.57, 154.92, stone);
  k.part(ledge(0.45), 158.76, 159.23, bronze, "none", "#66645e");
  k.part([[-13.2, -9.9], [-13.1, -1.1], [-11.8, 4.7], [-2.6, 20], [0.1, 18.9], [-7.7, 5.5], [-9.6, -0.8], [-10.1, -10.2]], deck, 156.14, stone);
  k.box(-0.94, 0.06, 8.17, 4.29, 159.11, 160.21, gray);
  k.round(-0.82, 0, 1.56, 10, 160.19, 162.54, bronze);
  for (const x of [-1.89, -0.82, 0.25]) k.box(x, 0.07, 0.32, 0.32, 162.49, x === -0.82 ? height : height - 0.5, bronze);
  return k.sections;
}

/** MASP. +x runs southeast along Paulista. Use the broad planes, red portals
 * and cool glass of sampa.world with the floor levels from the section.
 * The glass has two tiers, about three bays to each transverse girder. */
function masp(height) {
  const k = plan([-23.5615, -46.6559624], -43.9);
  const red = "#d8322b", slab = "#b1a99b", edge = "#959084", steel = "#333438", tint = "#656866";
  const y = 0.1, x = -0.25, n = -0.4;
  const span = (width, depth, low, high, ...colors) => k.box(x, n, width, depth, low + y, high + y, ...colors);

  // The esplanade and the two reflecting pools. Keep the middle of the span
  // open at street level, including the view through to the valley.
  k.box(x, 0.65, 70.2, 34.96, 0, y, edge, "none", "#a6a49c");
  for (const side of [-1, 1]) {
    const pool = x + side * 39.06;
    k.box(pool, 1, 7.99, 32.4, 0, y, edge);
    k.box(pool, 1, 7.28, 31.8, y, y + 0.04, "#567a76");
    for (const center of [-9.4, 8.4]) {
      k.box(x + side * 37, center, 4.55, 3.09, y, y + 0.37, "#797268");
      k.box(x + side * 37, center, 4, 2.5, 0, 21.92 + y, red);
    }
  }
  for (const center of [-9.4, 8.4]) k.box(x, center, 78, 2.5, 21.92 + y, height, red);
  span(70.48, 30.2, 7.9, 7.98, slab, "none", "#7b746c");
  span(70.46, 30.18, 7.98, 8.4, slab);
  span(69.98, 29.91, 8.4, 20.47, tint, "glass");
  span(70.3, 30.12, 14.31, 14.49, steel);
  for (const side of [-1, 1]) {
    for (let i = -30; i <= 30; i++) k.box(x + i * 35 / 30, n + side * 14.63, 0.108, 0.89, 8.38 + y, 20.5 + y, steel);
    for (let i = -12; i <= 12; i++) k.box(x + side * 34.66, n + i * 1.15, 0.9, 0.108, 8.38 + y, 20.5 + y, steel);
  }
  span(70.45, 30.19, 20.47, 21.91, edge, "none", "#a19f91");
  for (let i = -10; i <= 10; i++) k.box(x + i * 3.5, n, 0.37, 30, 21.86 + y, 22 + y, "#c4bfb3");

  // Lift and dogleg stair at the Trianon-MASP station end. The first
  // flight climbs toward the end wall and the second turns to the valley.
  k.box(29.24, 5.09, 5.4, 2.82, 0, y + 7.95, "#4f5553", "glass");
  for (const u of [26.5, 29.24, 31.98]) for (const v of [3.74, 6.45]) k.box(u, v, 0.31, 0.33, 0, y + 7.94, steel);
  const stair = "#989183", landing = y + 4.91;
  for (let i = 0; i < 26; i++) {
    const top = y + 4.91 * (i + 1) / 26;
    k.box(19.72 + i * 0.343, -5.54, 0.354, 3.1, Math.max(0, top - 0.53), top, stair);
  }
  k.box(30.04, -5.54, 3.18, 3.1, landing - 0.52, landing, slab);
  for (let i = 0; i < 16; i++) {
    const top = landing + 3.06 * (i + 1) / 16;
    k.box(30.04, -3.83 + i * 0.316, 3.17, 0.327, top - 0.53, top, stair);
  }
  return aboveStreet(k.sections, 815);
}

/** The MASP annex. In the same frame as the old building, the long face
 * looks across Otávio Mendes at the red portals. Only the low wing fills
 * the back of the lot. Use a few folds to suggest the dark screen. */
function bardi() {
  const k = plan([-23.5615, -46.6559624], -43.9);
  const x = 63.25, n = 9.64, w = 15.3, d = 30.46, front = n - d / 2;
  const ledge = 5.95;
  const frame = "#b6b1a8", lobby = "#65808b", graphite = "#242934", lip = "#555a62";
  const core = (lo, hi, color, extra = 0) => k.box(x, n, w + extra, d + extra, lo, hi, color);

  // Recessed glazing, concrete piers and the lower entrance on the slope.
  k.box(x + 0.19, n + 0.28, 14.22, 28.88, 0, ledge, lobby, "glass");
  for (const u of [-7.1, -1.5, 3.3, 7.1]) k.box(x + u, front + 0.71, 0.6, 1.15, 0, ledge, frame);
  for (let i = 1; i < 6; i++) k.box(x - 7.13, front + i * 5.8, 0.96, 0.62, 0, ledge, frame);
  k.box(x - 7.25, n + 0.7, 0.84, 28.8, -0.28, 0, frame);
  k.part([[55.8, 24.15], [71, 24.15], [71, -0.2], [73.2, -0.2], [73.2, 10.9], [76.2, 10.9], [79.3, 38.55], [55.9, 38.55]], 0, ledge + 0.15, "#777983", "none", "#838286");
  k.box(56.01, 31.4, 0.72, 12.6, 0, ledge - 0.27, "#576c70", "glass");
  k.box(65, 32, 18.9, 13.6, ledge + 0.14, ledge + 0.61, graphite);

  core(5.95, 69.65, graphite);
  // A few glimpses of glass show through the metal. The rest stays dark at night.
  for (const level of [6.6, 11.9, 23.9, 35.9, 47.9, 53.9, 59.9]) {
    k.box(x + 5.12, front + 0.05, 2.6, 0.27, level, level + 2.35, "#4d6268", "glass");
  }
  for (const level of [6.48, 12.1, 18, 23.9, 29.8, 35.7, 48, 54]) {
    k.box(x - 7.58, n - 1.5, 0.28, level < 10 ? 21.6 : 10, level, level + 3.65, "#38434e", "glass");
  }
  for (const side of [-1, 1]) {
    const face = (length, count, at) => {
      const strip = [];
      for (let i = 0; i <= count * 2; i++) strip.push(at(length * (i / (2 * count) - 0.5), i % 2 ? 0.19 : -0.26));
      strip.push(at(length / 2, -0.38), at(-length / 2, -0.38));
      k.part(strip, ledge, 69.6, "#414755");
    };
    face(w - 0.12, 23, (u, j) => [x + u, n + side * (d / 2 + j)]);
    face(d - 0.12, 46, (u, j) => [x + side * (w / 2 + j), n + u]);
  }
  for (const v of [5.95, 10.94, 16.9, 22.85, 28.8, 34.75, 40.7, 46.65, 52.6, 58.55, 64.5, 69.62]) core(v - 0.13, v, lip, 0.49);
  core(69.65, 69.75, "#646770", 0.16);
  k.box(x + 2.46, n - 4.77, 5.5, 10.35, 69.75, 70.5, "#777978");
  return aboveStreet(k.sections, 815);
}

const builders = { w191607149: altino, w191607150: martinelli, w8100248: copan, w421215442: italia, w1370081491: masp, r18874084: bardi, ...ibirapuera(plan), ...estacoes(plan) };
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : Object.keys(builders)) {
  const file = `places/br/sao-paulo/buildings/${id}.json`;
  const { sections: previous, ...record } = JSON.parse(readFileSync(file, "utf8"));
  const sections = builders[id](record.facts?.height?.value);
  writeFileSync(file, JSON.stringify(record, null, 2).slice(0, -2) + ',\n  "sections": [\n    ' + sections.map((s) => JSON.stringify(s)).join(",\n    ") + "\n  ]\n}\n");
  console.log(record.name, sections.length, "sections");
}
