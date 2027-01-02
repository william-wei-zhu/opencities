// After building the terrain, run node site/scripts/art/forest-lake-park.mjs from the repository root.
// The Lake Parklands, Brisbane City Council booking sites B-RE-2099-N007 and B-RE-2099-N018.
// John Robert McPherson's CC0 photographs P1360021 and P1360025 show the seating.
// Chris Olszewski's 2026 views 02 and 04 (CC BY-SA 4.0) show the covered stage and shades.
// The photographs are visual references only. See the place's SOURCES.md for the links.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { glb, mix, round, shape } from "./tools.mjs";

const folder = "places/au/forest-lake";
const source = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/forest-lake-park.mjs";
const place = JSON.parse(readFileSync(join(folder, "place.json"), "utf8"));
const { center } = place;
const { hills } = JSON.parse(readFileSync(join(folder, "scene.json"), "utf8"));
const surface = groundFrom(hills, true);
const radians = Math.PI / 180;
const stageAt = [-27.620325, 152.96637], stageAngle = -16.65;
const seatsAt = [-27.622302, 152.96649], seatsAngle = 50.72;

// Canopy detection put two tree trunks through the green shades and stairway.
// Keep the mapped trees and the trees along the edges of the seating.
function clearShades() {
  const file = join(folder, "trees.bin"), trees = readFileSync(file);
  const [east, north] = project(center).exact({ lat: seatsAt[0], lon: seatsAt[1] });
  const cos = Math.cos(seatsAngle * radians), sin = Math.sin(seatsAngle * radians);
  let end = 0;
  for (let i = 0; i < trees.length; i += 6) {
    const dx = (trees.readInt16LE(i) - east) / 2, dy = (trees.readInt16LE(i + 2) - north) / 2;
    const x = dx * cos + dy * sin, z = dx * sin - dy * cos + 22;
    const r = Math.hypot(x, z);
    if (i >= place.counts.mappedTrees * 6 && r >= 10.8 && r <= 25.4 && Math.abs(Math.atan2(x, z)) <= 41 * radians) continue;
    trees.copy(trees, end, i, i + 6);
    end += 6;
  }
  writeFileSync(file, trees.subarray(0, end));
  const meta = join(folder, "place.json");
  const updated = JSON.parse(readFileSync(meta, "utf8"));
  updated.counts.trees = end / 6;
  writeFileSync(meta, JSON.stringify(updated, null, 2) + "\n");
}

// Local coordinates are metres right and back from the middle of each structure.
// Sample the same ground triangles as the viewer, relative to the model's rounded base height.
function terrain([lat, lon], angle) {
  const [east, north] = project(center).exact({ lat, lon });
  const foot = Math.round(groundFrom(hills)([east, north]) * 10) / 10;
  const cos = Math.cos(angle * radians), sin = Math.sin(angle * radians);
  return (x, z) => surface([east + 2 * (x * cos + z * sin), north + 2 * (x * sin - z * cos)]) - foot;
}

// The corners of neighbouring shade sails share poles. Their curved edges meet
// only at the poles, and the alternating high corners tension each fabric panel.
function shades(s, ground, far, colour, post, plan) {
  const posts = plan.map((row, j) => row.map(([x, z], i) => {
    const base = ground(x, z), top = base + ((i + j) % 2 ? 6.4 : 3.85);
    s.bar(post, [x, base - 0.25, z], [x, top + 0.11, z], 0.17);
    return [x, top, z];
  }));
  const n = far ? 3 : 8;
  for (let row = 1; row < posts.length; row++) {
    for (let col = 1; col < posts[row].length; col++) {
      const [a, b] = posts[row - 1].slice(col - 1, col + 1);
      const [c, d] = posts[row].slice(col - 1, col + 1);
      function point(i, j) {
        const u = i / n, v = j / n;
        const x = u + (0.5 - u) * 0.48 * v * (1 - v);
        const z = v + (0.5 - v) * 0.48 * u * (1 - u);
        const p = a.map((value, k) => mix(mix(value, b[k], x), mix(c[k], d[k], x), z));
        p[1] -= 0.8 * (u * (1 - u) + v * (1 - v));
        return p;
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const panel = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)];
        s.quad(colour, ...panel);
        s.quad(colour, ...panel.reverse());
      }
    }
  }
}

// The steps (w113683463) head uphill to the south-east, through the middle of the tiers.
// The paved walk behind them (w113683467) curves at a radius of 27–28 m.
function amphitheatre(ground, far) {
  const s = shape();
  const wall = "concrete #bd9667", coping = "brick #ae6842";
  const ochre = "paint #d4ae6c", trim = "concrete #e4c792", iron = "metal #383e3c";
  const first = 16.4, spacing = 1.04, centre = 22;
  for (const side of [-1, 1]) {
    // Separate banks leave a four-metre aisle and space for the mapped stairs.
    for (let row = 0; row < 9; row++) {
      const radius = first + spacing * row;
      const start = Math.asin(2.32 / radius), end = 51 * radians;
      const count = far ? 8 : 30;
      function section(i, depth, up) {
        const a = side * (start + (end - start) * i / count);
        const x = Math.sin(a), z = Math.cos(a);
        const y = ground(x * radius, z * radius - centre);
        return [x * (radius + depth), y + up, z * (radius + depth) - centre];
      }
      for (let i = 0; i < count; i++) {
        const left = side > 0 ? i : i + 1, right = side > 0 ? i + 1 : i;
        function ring(front, back, up) {
          return [section(left, back, up), section(right, back, up),
            section(right, front, up), section(left, front, up)];
        }
        s.skin(wall, [ring(0, 0.34, -0.28), ring(0, 0.34, far ? 0.41 : 0.32)], { cap: far });
        if (!far) s.skin(coping, [ring(-0.025, 0.365, 0.32), ring(-0.025, 0.365, 0.42)]);
      }
    }
    // The yellow side walls have a capped post at each landing.
    const x = 2.18 * side;
    for (let i = 0; i <= 3; i++) {
      const z = first - centre + i * 3 * spacing;
      const y = ground(x, z);
      s.box(ochre, x, z, 0.38, 0.38, y - 0.22, y + 0.79);
      if (!far) s.box(trim, x, z, 0.46, 0.46, y + 0.79, y + 0.87);
      if (i === 3) continue;
      const end = z + 3 * spacing;
      const next = ground(x, end);
      const edge = (depth, level) => [
        [x - 0.13, level, depth], [x + 0.13, level, depth],
      ];
      const band = (h) => [...edge(end, next + h), ...edge(z, y + h).reverse()];
      s.skin(ochre, [band(-0.23), band(0.63)]);
      if (!far) s.bar(trim, [x, y + 0.66, z], [x, next + 0.66, end], 0.31, 0.07);
    }
  }
  // The green sails fan out with the seating. No post falls in the central aisle.
  const plan = [10.8, 16, 25.4].map((r) => [-41, -13, 13, 41].map((a) =>
    [r * Math.sin(a * radians), r * Math.cos(a * radians) - centre]));
  shades(s, ground, far, "paint #23735d", iron, plan);

  // Curved lamp arm beside the top landing, clear of the footway.
  const x = 3.1, z = 3.25, y = ground(x, z);
  s.bar(iron, [x, y - 0.25, z], [x, y + 3.45, z], 0.12);
  if (!far) {
    const arm = (i) => [x + 0.42 * Math.sin(i * Math.PI / 12), y + 3.87 - 0.42 * Math.cos(i * Math.PI / 12), z];
    for (let i = 0; i < 12; i++) s.bar(iron, arm(i), arm(i + 1), 0.045);
    s.skin("lamp #e4d7ae", [round(0.09, y + 4.04, 12, x, z), round(0.29, y + 4.19, 12, x, z)], { base: true });
    s.skin(iron, [round(0.32, y + 4.19, 12, x, z), round(0.06, y + 4.29, 12, x, z)]);
  }
  return s;
}

// The two outer ways of r2717198 enclose a 22.6 × 9.4 m timber pier. Its long
// lakeward edge runs 16.65 degrees south of east. The shore side stays open.
function deckHeight(ground) {
  const edge = [-11, -5.5, 0, 5.5, 11].map((x) => ground(x, -4.7));
  return Math.max(0, ...edge) + 0.12;
}

function stage(ground, far) {
  const s = shape();
  const boards = ["paint #988676", "paint #a09181", "paint #91806e"];
  const rail = "metal #5a6263", timber = "paint #695647", frame = "metal #323838";
  const top = deckHeight(ground);
  s.box(timber, 0, 0, 22.6, 9.4, top - 0.42, top - (far ? 0 : 0.055));
  if (!far) {
    const width = 9.4 / 68;
    for (let i = 0; i < 68; i++) {
      s.box(boards[i % boards.length], 0, (i - 33.5) * width, 22.6, width - 0.009, top - 0.06, top);
    }
    for (const y of [-0.13, -0.23, -0.33]) {
      for (const x of [-11.3, 11.3]) s.box(boards[1], x, 0, 0.035, 9.4, top + y, top + y + 0.06);
    }
  }

  // The shallow cream roof projects beyond the deck over the water. Its dark
  // metal posts stand in two rows, with diagonal braces at the ends.
  const roof = (z) => top + 4.55 - z * 0.055;
  const sheet = "paint #e0d8b3";
  for (const x of [-10.6, -5.3, 0, 5.3, 10.6]) {
    for (const z of [-3.85, 3.85]) {
      s.box(frame, x, z, 0.23, 0.23, -1.2, roof(z));
      if (!far) s.box(rail, x, z, 0.28, 0.28, top, top + 0.14);
    }
    s.bar(frame, [x, roof(-4.2) - 0.14, -4.2], [x, roof(4.2) - 0.14, 4.2], 0.2, 0.23);
  }
  for (const x of [-10.6, 10.6]) {
    for (const side of [-1, 1]) {
      const z = side * 3.85;
      s.bar(rail, [x, top + 1.22, z], [x, top + 2.9, z / 2], 0.09);
      s.bar(rail, [x, top + 2.9, z / 2], [x, top + 3.75, z], 0.09);
      s.bar(rail, [x, top, z / 2], [x, top + 2.9, z / 2], 0.1);
    }
    s.bar(rail, [x, top + 1.08, -3.85], [x, top + 1.08, 3.85], 0.085);
    if (!far) for (let i = 1; i < 6; i++) {
      const y = top + i * 0.18;
      s.bar(rail, [x, y, -3.85], [x, y, 3.85], 0.024);
    }
  }
  for (const z of [-3.85, 3.85]) s.bar(frame, [-10.7, roof(z) - 0.14, z], [10.7, roof(z) - 0.14, z], 0.19);
  for (const h of far ? [1.08] : [0.18, 0.36, 0.54, 0.72, 0.9, 1.08]) {
    s.bar(rail, [-10.6, top + h, 3.85], [10.6, top + h, 3.85], h > 1 ? 0.09 : 0.024);
  }
  const lip = (h) => [[-11.7, 5.65], [11.7, 5.65], [11.7, -4.9], [-11.7, -4.9]]
    .map(([x, z]) => [x, roof(z) + h, z]);
  s.skin(sheet, [lip(0), lip(0.15)], { base: true });
  if (!far) for (let i = -10; i <= 10; i++) {
    const x = i * 1.08;
    s.bar("metal #cfc7ab", [x, roof(-4.9) + 0.16, -4.9], [x, roof(5.65) + 0.16, 5.65], 0.035);
  }

  // The blue shade goes over the grass across the path. The western edge
  // extends a little further inland. Keep the path and toilet block clear.
  const plan = [-24, -16.8, -9.4].map((z) => [-13, -4.4, 4.4, 13].map((x) => [x, z]));
  plan[0][0][1] = -27.5;
  shades(s, ground, far, "paint #29659a", "metal #aebcbf", plan);
  return s;
}

// Hold walkers on the deck, including where the terrain drops to the lake.
// Each two-metre strip gets a further 0.8 m on each side from the viewer.
function deckFloor() {
  const file = join(folder, "scene.json");
  const scene = JSON.parse(readFileSync(file, "utf8"));
  const model = scene.models.find((m) => m.id === "r2717198");
  const [east, north] = project(center).exact({ lat: stageAt[0], lon: stageAt[1] });
  const top = model.foot / 10 + deckHeight(terrain(stageAt, stageAngle));
  const cos = Math.cos(stageAngle * radians), sin = Math.sin(stageAngle * radians);
  const rows = [-2.9, 0, 2.9].map((z) => [2, ...[-9.55, 9.55].flatMap((x) => [
    east + 2 * (x * cos + z * sin), north + 2 * (x * sin - z * cos), top * 2,
  ].map((v) => Math.round(v * 100) / 100))]);
  const mine = (f) => rows.some((r) => f[1] === r[1] && f[2] === r[2] && f[4] === r[4] && f[5] === r[5]);
  scene.floors = [...(scene.floors ?? []).filter((f) => !mine(f)), ...rows];
  writeFileSync(file, JSON.stringify(scene));
}

const temp = mkdtempSync(join(tmpdir(), "forest-lake-park-"));
async function install(draw, angle, options) {
  const ground = terrain(options.at, angle);
  const full = join(temp, "full.glb"), plain = join(temp, "plain.glb");
  writeFileSync(full, glb(draw(ground, false).turn(angle)));
  writeFileSync(plain, glb(draw(ground, true).turn(angle)));
  await addLandmark(folder, full, {
    ...options, plain, open: true, terrainFit: true, by: "djhampson", license: "MIT", source,
  }, console.log);
}

try {
  await install(amphitheatre, seatsAngle, {
    name: "Forest Lake Amphitheatre", building: "w113683463", at: seatsAt,
    notes: "Nine rows and side walls from John Robert McPherson’s photos. Green sails from Chris Olszewski’s 2026 view. OpenStreetMap steps give the axis, the curved path behind them the radius. Tier widths, heights, post positions, colours and lamp dimensions are estimates fitted to the terrain.",
  });
  await install(stage, stageAngle, {
    name: "Forest Lake Stage", building: "r2717198", at: stageAt,
    notes: "Timber deck sized and oriented from OpenStreetMap pier r2717198. Shallow roof, dark supports, bracing and blue shades from Chris Olszewski’s 2026 photograph. The lawn shades follow the approximate mapped canopy extent. Heights, panel shapes, post spacing and colours are estimates.",
  });
  deckFloor();
  clearShades();
} finally {
  rmSync(temp, { recursive: true });
}
