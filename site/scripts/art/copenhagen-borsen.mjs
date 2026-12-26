// Historic Børsen. Run before copenhagen-squares.mjs to install the model.
// Dimensions, nine dormer gables per side, glazing, ramp and lead spire from
// the Danish heritage listing reproduced in Vision for Børsen, pp. 32–33.
// West portal, cornices, spire and the long roof seen from the canal:
// https://commons.wikimedia.org/wiki/File:B%C3%B8rsen_vest_2009.jpg
// https://commons.wikimedia.org/wiki/File:B%C3%B8rsen_from_Christiansborg_Palace_20180721-4.jpg
// https://commons.wikimedia.org/wiki/File:Roof_of_the_stock_exchange.jpg
// https://commons.wikimedia.org/wiki/File:B%C3%B8rsen_-_Dragespiret.jpg
// https://commons.wikimedia.org/wiki/File:Top_of_the_stock_exchange_tower.jpg
// https://commons.wikimedia.org/wiki/File:B%C3%B8rsen_on_18_June_2022_%28top%29%2C_and_B%C3%B8rsen_on_16_April_2024_%28bottom%29.jpg
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readGlb } from "../../../packages/opencities/src/builder/glb.mjs";
import { lightShape, packNear } from "../../../packages/opencities/src/builder/detail.mjs";
import { saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { masonry, sides, box } from "./masonry.mjs";
import { glb, round, plus, sub, unit, cross } from "./tools.mjs";

const { PI, cos, sin, abs } = Math, k = masonry(), { s } = k;
const brick = "brick #a54f38", stone = "stone #d9c3a1", gray = "stone #928275", glass = "glass #394754", oak = "paint #583c31";
const copper = "copper #7aaf99", seam = "copper #588979", lead = "metal #818689", dark = "metal #4e595e", gold = "gold #d9ab41";
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i * PI * 2 / n, i));
const plan = box(-64, 64, -10.5, 10.5);
const [south, east, north, west] = sides(plan);
const pitch = 128 / 41;
s.box(brick, 0, 0, 128, 21, -0.3, 10.4);
for (const [h, thick, color] of [[0, 0.62, gray], [2.4, 0.12, stone], [3.6, 0.12, stone], [4.8, 0.45, stone], [6.8, 0.12, stone], [8.2, 0.12, stone], [9.85, 0.38, stone]]) {
  k.ledge(color, plan, [[0, h], [0.11, h], [0.11, h + thick], [0, h + thick]]);
}

function window(f, x, y, w, h, rows, columns, depth) {
  const edge = x - w / 2;
  k.block(stone, f, edge - 0.095, edge + w + 0.095, y - 0.1, y + h + 0.1, depth, depth + 0.16);
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    k.pane(glass, f, edge + i * w / columns + 0.04, edge + (i + 1) * w / columns - 0.04, y + j * h / rows + 0.05, y + (j + 1) * h / rows - 0.05, depth + 0.18);
  }
  k.block(stone, f, edge - 0.18, edge + w + 0.18, y - 0.19, y - 0.06, depth, depth + 0.26);
}

function portal(f, x, h, w, base, depth) {
  k.block(oak, f, x - w, x + w, base, h, depth, depth + 0.22);
  k.hoop(oak, f, [x, h], [[w, depth + 0.22], [0.01, depth + 0.22]], 16, 0, 0.5);
  k.hoop(stone, f, [x, h], [[w + 0.28, depth + 0.18], [w + 0.2, depth + 0.43], [w, depth + 0.43]], 16, 0, 0.5);
  k.pane(gray, f, x - 0.05, x + 0.05, base, h + w, depth + 0.25);
  for (const sign of [-1, 1]) {
    const u = x + sign * (w + 0.16);
    k.block(stone, f, u - 0.15, u + 0.15, base, h, depth, depth + 0.43);
  }
}

function pilaster(f, x, y, h, d) {
  k.block(stone, f, x - 0.12, x + 0.12, y, h, d, d + 0.18);
  for (const level of [y, h - 0.33]) k.block(stone, f, x - 0.22, x + 0.22, level, level + 0.3, d, d + 0.27);
  k.block(gray, f, x - 0.16, x + 0.16, h - 0.76, h - 0.36, d + 0.1, d + 0.29);
}

// Scrolls on either side of the Dutch gables.
function volute(f, x, y, radius, depth) {
  k.hoop(stone, f, [x, y], [[radius, depth], [radius, depth + 0.1], [radius * 0.64, depth + 0.15], [radius * 0.49, depth + 0.04]], 12);
  k.hoop(gray, f, [x, y], [[radius * 0.54, depth + 0.05], [0.01, depth + 0.13]], 10);
}

function dormer(f, x, wide) {
  const r = wide ? 4.65 : 1.65, peak = wide ? 20.7 : 18.3;
  const half = [[r, 10.3], [r, 14.2], [r + 0.16, 14.65], [r * 0.86, 15.04], [r * 0.7, 15.12], [r * 0.6, 15.64],
    [r * 0.54, peak - 2], [r * 0.3, peak - 1.55], [r * 0.26, peak - 0.5], [0, peak]];
  const front = [...half.slice(0, -1).reverse().map(([u, y]) => [x - u, y]), ...half.map(([u, y]) => [x + u, y])];
  k.slab(brick, f, front, -0.5, 0.09);
  for (let i = 1; i < front.length; i++) {
    if (i === half.length - 1) continue;
    s.bar(stone, f.at(...front[i - 1], 0.14), f.at(...front[i], 0.14), 0.17);
  }
  for (const sign of [-1, 1]) {
    const u = x + sign * r;
    s.tri(copper, f.at(u, 10.4, -0.36), f.at(u, 14.35, -0.36), f.at(u, 14.35, -4.25));
    const a = f.at(u, 14.35, -0.4), b = f.at(x, peak - 0.3, -0.4);
    const c = f.at(x, peak - 0.3, 10.1 - peak), d = f.at(u, 14.35, -4.2);
    s.quad(copper, ...(sign > 0 ? [a, d, c, b] : [a, b, c, d]));
    volute(f, x + sign * r * 0.88, 14.65, 0.36, 0.21);
    pilaster(f, x + sign * (r - 0.2), 10.3, 14.2, 0.12);
  }
  k.block(stone, f, x - r - 0.17, x + r + 0.17, 14, 14.24, 0.08, 0.34);
  for (const u of wide ? [-pitch, 0, pitch] : [0]) window(f, x + u, 10.95, 1.44, 2.45, 3, 2, 0.1);
  volute(f, x, 15.52, 0.44, 0.2);
  if (wide) window(f, x, 16.4, 1.12, 1.65, 2, 2, 0.1);
  const [e, , z] = f.at(x, peak, 0);
  k.turned(gray, e, -z, [[0.18, peak - 0.15], [0.18, peak + 0.36], [0.27, peak + 0.5], [0.08, peak + 0.83]], 8);
}

for (const f of [south, north]) {
  s.quad(copper, f.at(-64, 10.4, 0.1), f.at(64, 10.4, 0.1), f.at(64, 20.9, -10.5), f.at(-64, 20.9, -10.5));
  for (let j = -80; j <= 80; j++) s.bar(seam, f.at(j * 0.795, 10.4, 0.1), f.at(j * 0.795, 20.92, -10.5), 0.058);
  for (let i = -20; i <= 20; i++) {
    const x = i * pitch;
    if (i % 2 === 0 && abs(i) < 20) portal(f, x, 3.05, 0.87, 0, 0);
    else {
      window(f, x, 1.14, 1.66, 2.42, 2, 2, 0);
      k.slab(stone, f, [[x - 1.16, 3.7], [x + 1.16, 3.7], [x, 4.47]], 0.12, 0.28);
      k.slab(brick, f, [[x - 0.75, 3.82], [x + 0.75, 3.82], [x, 4.26]], 0.28, 0.3);
    }
    window(f, x, 5.42, 1.75, 4.12, 3, 2, 0);
    for (const [h, top] of [[0.48, 4.8], [5.24, 9.91]]) pilaster(f, x - pitch / 2 + 0.1, h, top, 0.05);
    if (i % 4 === 0 && abs(i) < 18) dormer(f, x, i === 0);
    if (abs(i) % 4 === 2 && abs(i) < 16) {
      k.block(copper, f, x - 0.75, x + 0.75, 12.35, 14, -4, -2.43);
      window(f, x, 12.94, 1, 0.9, 1, 2, -2.42);
      const [e, , z] = f.at(x, 14, -3.2);
      k.square(copper, e, -z, [[0.92, 14], [0.2, 14.86], [0.05, 15.3]]);
    }
  }
}

for (const f of [west, east]) {
  for (const [h, top, w] of [[10.25, 13.95, 8.5], [13.95, 17.12, 5.05], [17.12, 20.2, 2.1], [20.2, 21.7, 1.55]]) {
    k.block(brick, f, -w, w, h, top, -0.6, 0.19);
    k.block(stone, f, -w - 0.21, w + 0.21, top - 0.2, top + 0.1, -0.65, 0.35);
    for (const sign of [-1, 1]) {
      pilaster(f, sign * (w - 0.15), h, top, 0.2);
      volute(f, sign * (w + 0.49), h + 0.48, 0.59, 0.2);
    }
  }
  // Fill the ends below the steps, against the steep copper ridge.
  k.slab(brick, f, [[-10.5, 10.4], [10.5, 10.4], [0, 20.9]], -0.8, 0);
  for (const sign of [-1, 1]) {
    for (const h of [0.52, 5.2]) for (const x of [3.7, 8.35]) pilaster(f, x * sign, h, h + 4.4, 0.1);
    window(f, 6.05 * sign, 1.2, 2.2, 2.48, 2, 3, 0);
    window(f, 6.05 * sign, 5.59, 2.2, 3.78, 3, 3, 0);
    volute(f, 6.05 * sign, 12.14, 0.79, 0.3);
    k.block(stone, f, 3.2 * sign - 0.75, 3.2 * sign + 0.75, 15, 16, 0.2, 0.34);
  }
  portal(f, 0, 7.7, 1.27, 4.92, 0.3);
  for (const sign of [-1, 1]) pilaster(f, sign * 2.45, 4.8, 10.2, 0.41);
  k.block(stone, f, -2.05, 2.05, 9.96, 13.44, 0.2, 0.57);
  k.pane(dark, f, -1.57, 1.57, 10.6, 12.85, 0.62);
  k.hoop(stone, f, [0, 13.44], [[1.46, 0.3], [1.32, 0.58], [1.1, 0.58]], 12, 0, 0.5);
  volute(f, 0, 18.6, 0.66, 0.27);
}

// Raised approach to the west portal.
s.skin(gray, [[-2.85, 2.85], [-2.85, 2.85]].map(([l, r], i) => [[-87, i ? 0.13 : -0.2, r], [-64, i ? 4.25 : -0.2, r], [-64, i ? 4.25 : -0.2, l], [-87, i ? 0.13 : -0.2, l]]), { cap: false });
s.quad(gray, [-87, 0.13, 2.85], [-64, 4.25, 2.85], [-64, 4.25, -2.85], [-87, 0.13, -2.85]);
for (const z of [-2.74, 2.74]) s.bar(stone, [-87, 0.45, z], [-64, 4.57, z], 0.32, 0.84);
for (let i = 0; i < 6; i++) s.box(stone, -66.05 + i * 0.36, 0, 0.37, 5, 3.6, 4 + i * 0.19);

// Octagonal base and the two open lights on each face of the lantern.
const polar = (a, r, h) => [r * cos(a), h, -r * sin(a)];
const stage = (m, steps) => s.skin(m, steps.map(([r, h]) => round(r, h, 8)));
stage(copper, [[3.52, 16.8], [3.52, 24.7], [3.9, 25.1], [3.94, 25.36]]);
stage(seam, [[3.96, 25.34], [3.96, 25.54], [3.66, 25.68]]);
stage(copper, [[3.73, 29.77], [3.83, 30.15], [4.08, 30.53]]);
stage(dark, [[4.13, 30.48], [4.13, 30.7]]);
stage(lead, [[3.95, 30.66], [2.4, 31.7], [1.71, 33.65], [1.31, 35.1]]);
k.turned(dark, 0, 0, [[0.38, 25.6], [0.38, 30]], 10);
for (const f of sides(ring(8, (a) => [3.48 * cos(a), 3.48 * sin(a)]))) {
  for (const x of [-f.long / 2, 0]) {
    const [e, , z] = f.at(x, 0, 0);
    k.turned(copper, e, -z, [[0.26, 25.6], [0.22, 26.1], [0.16, 26.5], [0.16, 29.1], [0.25, 29.55], [0.35, 29.97]], 8);
    k.hoop(copper, f, [x + f.long / 4, 29.2], [[0.76, 0.05], [0.61, 0.1], [0.5, 0.16]], 8, 0, 0.5);
    k.hoop(seam, f, [x + f.long / 4, 23.8], [[0.72, 0.09], [0.61, 0.14]], 8, 0, 0.5);
    s.bar(seam, f.at(x, 18.5, 0.1), f.at(x, 23.9, 0.1), 0.13);
  }
  s.bar(seam, f.at(-f.long / 2, 26.8, 0.21), f.at(f.long / 2, 26.8, 0.21), 0.12);
}

// Join cross-sections normal to the tangent. The same centerline bends a dragon's
// neck down over the cornice and winds its narrowing tail up the spire.
function tube(m, path, count) {
  let axis = [1, 0, 0];
  const rings = path.map(([p, radius], i) => {
    const tangent = unit(sub((path[i + 1] ?? path[i])[0], (path[i - 1] ?? path[i])[0]));
    if (i === 0 && abs(tangent[0]) > 0.9) axis = [0, 1, 0];
    const v = unit(cross(tangent, axis));
    axis = cross(v, tangent);
    return ring(count, (a) => plus(plus(p, axis, cos(a) * radius), v, sin(a) * radius));
  });
  s.skin(m, rings, { base: true });
}

for (const a of [0, PI / 2, PI, 1.5 * PI]) {
  const path = [[4.56, 30.87, 0.17], [4.05, 31.12, 0.46], [3.6, 31.25, 0.42], [3.08, 31.67, 0.49],
    [2.53, 32.43, 0.67], [2.01, 33.21, 0.81], [1.59, 34.21, 0.82]].map(([r, h, w]) => [polar(a, r, h), w]);
  for (let i = 0; i <= 96; i++) {
    const t = i / 96, angle = a + 2 * PI * (0.67 * t + 0.73 * t * t), r = 1.14 - t;
    path.push([polar(angle, r, 35.2 + t * 14.5), 0.74 * r]);
  }
  tube(lead, path, 12);
  for (const sign of [-1, 1]) {
    const leg = [[0.14, 2.4, 32.9, 0.34], [0.27, 2.75, 32.6, 0.29], [0.31, 3.2, 31.65, 0.2], [0.28, 4.1, 30.95, 0.14]];
    tube(lead, leg.map(([da, r, h, w]) => [polar(a + da * sign, r, h), w]), 8);
    const [e, , z] = polar(a + sign * 0.078, 4.16, 31.4);
    k.turned(dark, e, -z, [[0.06, 31.3], [0.12, 31.41], [0.04, 31.53]], 6);
  }
}

k.turned(dark, 0, 0, [[0.13, 49.35], [0.1, 55.47], [0.025, 56]], 8);
for (const h of [49.8, 50.8, 51.8, 52.8, 53.8]) {
  if (h === 50.8 || h === 52.8) {
    k.turned(gold, 0, 0, [[0.08, h - 0.26], [0.22, h - 0.15], [0.28, h], [0.22, h + 0.15], [0.08, h + 0.26]], 10);
  } else {
    k.turned(gold, 0, 0, [[0.28, h - 0.12], [0.35, h + 0.09]], 12);
    ring(8, (a) => s.bar(gold, polar(a, 0.29, h), polar(a, 0.36, h + 0.29), 0.09));
  }
}
s.box(gold, 0.62, 0, 1.25, 0.055, 54.45, 54.99);

const folder = "places/dk/copenhagen/", [lat, lon] = JSON.parse(readFileSync(folder + "place.json")).center;
// Long edges run 118 m east and 49 m south from the west end.
k.turn(-Math.atan2(49, 118) * 180 / PI);
const at = [lat - 387.5 / 111320, lon + 315.5 / (111320 * cos(lat * PI / 180))].map((v) => +v.toFixed(7));
const { soup, ...pictures } = await readGlb(glb(s));
const { full, small } = await packNear(soup, pictures);
const model = {
  id: "borsen", name: "Børsen", building: "w25466204", by: "martincollignon", at, near: true,
  source: "https://www.openstreetmap.org/way/25466204", license: "ODbL-1.0",
  notes: "Historic reconstruction before the fire of 16 April 2024. The intact roof and spire show the former skyline, not the construction site. Dimensions (128 × 21 m, 56 m to the tip), dormers, portal and ramp from the heritage description in https://historiskehuse.dk/wp-content/uploads/2025/03/vision-for-borsen.pdf#page=32. Colors, window spacing, ornament and the four twisting lead dragons estimated from Commons photos listed in copenhagen-borsen.mjs.",
  ...await lightShape(soup),
};
for (const dir of ["models", "near"]) mkdirSync(folder + dir, { recursive: true });
saveModel(folder, model);
writeFileSync(folder + "near/borsen.bin", full);
writeFileSync(folder + "near/borsen-small.bin", small);
console.log("Børsen", at, soup.kind.length, "triangles", full.length, small.length);
