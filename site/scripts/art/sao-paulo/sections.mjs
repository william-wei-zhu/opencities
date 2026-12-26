// Regenerate the simple shapes with: node site/scripts/art/sao-paulo/sections.mjs [map ids]
// The building files keep each measurement, the open sources and what was estimated.
// These are basic volumes with the map's own windows. Reserve detailed models for older buildings.
import { readFileSync, writeFileSync } from "node:fs";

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

const builders = { w191607149: altino };
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : Object.keys(builders)) {
  const file = `places/br/sao-paulo/buildings/${id}.json`;
  const { sections: previous, ...record } = JSON.parse(readFileSync(file, "utf8"));
  const sections = builders[id](record.facts?.height?.value);
  writeFileSync(file, JSON.stringify(record, null, 2).slice(0, -2) + ',\n  "sections": [\n    ' + sections.map((s) => JSON.stringify(s)).join(",\n    ") + "\n  ]\n}\n");
  console.log(record.name, sections.length, "sections");
}
