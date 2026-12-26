// Run node site/scripts/art/copenhagen-tivoli.mjs before copenhagen-squares.mjs.
// Layouts follow the Copenhagen OpenStreetMap extract, in meters east and north from place.center.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { shape, round } from "./tools.mjs";

const folder = "places/dk/copenhagen", by = "martincollignon", { cos, sin, PI, sqrt } = Math;
const [lat, lon] = JSON.parse(readFileSync(`${folder}/place.json`)).center, kx = 111320 * cos(lat * PI / 180);
const osm = (id) => "https://www.openstreetmap.org/" + ({ n: "node", w: "way", r: "relation" })[id[0]] + "/" + id.slice(1);
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i * 2 * PI / n));
mkdirSync(`${folder}/models`, { recursive: true });
mkdirSync(`${folder}/buildings`, { recursive: true });

// These small objects stand on their own, without a building beneath. Index the faces directly
// so the slender rods of the two rides survive the map's usual mesh simplification.
function save(s, id, name, building, at, notes) {
  const vertices = new Map(), corners = [], faces = [];
  for (const [color, points] of s.sets) {
    const group = [color, color === bulb ? "lit" : "plain"];
    for (let i = 0; i < points.length; i += 9) {
      const t = [i, i + 3, i + 6].map((j) => {
        const p = [points[j], points[j + 1], -points[j + 2]].map((v) => Math.round(v * 10));
        const key = p.join();
        if (!vertices.has(key)) { vertices.set(key, corners.length); corners.push(p); }
        return vertices.get(key);
      });
      if (new Set(t).size === 3) group.push(...t);
    }
    if (group.length > 2) faces.push(group);
  }
  saveModel(folder, { id, name, by, building, source: osm(building), license: "ODbL-1.0", notes, at,
    corners: corners.flatMap((p, i) => i ? p.map((v, j) => v - corners[i - 1][j]) : p), faces });
}

const gold = "#d8aa4e", bulb = "#ffe4a3", iron = "#343635", copper = "#659386", bronze = "#42645b";
const radial = (a, r, h) => [r * cos(a), h, -r * sin(a)];
const turned = (s, color, profile, n = 12, x = 0, z = 0) => s.skin(color, profile.map(([h, r]) => round(r, h, n, x, z)), { base: true });

// Lattice masts with diagonal braces. Each rides at a fixed point in its travel.
for (const flyer of [true, false]) {
  const s = shape(), color = flyer ? "#418c8b" : gold, top = flyer ? 74 : 62, r = flyer ? 1.3 : 1.65;
  turned(s, iron, [[-0.2, 4], [0.45, 4], [0.6, 3.8]], 16);
  series(4, (i, a) => {
    s.bar(color, radial(a, r, 0), radial(a, r, top), 0.39);
    for (let h = 2; h < top; h += 3) {
      const b = a + PI / 2, t = Math.min(h + 3, top);
      s.bar(color, radial(a, r, h), radial(b, r, h), 0.18);
      s.bar(flyer ? "#b5c7bf" : gold, radial(a, r, h), radial(b, r, t), 0.18);
    }
  });
  if (flyer) {
    turned(s, gold, [[72, 1.5], [73, 2.2], [75, 2.2], [76.5, 0.7], [77, 0.5], [80, 0.09]]);
    turned(s, bulb, [[73.8, 2.25], [74.2, 2.25]]);
    turned(s, iron, [[62, 2.4], [65, 2.4]]);
    s.bar(gold, [-6, 73, 0], [6, 75, 0], 0.23);
    for (const sign of [-1, 1]) turned(s, bronze, [[73 + sign, 0.4], [74 + sign, 1], [75 + sign, 0.4]], 8, sign * 5, 0);
    series(12, (i, a) => {
      const p = radial(a, 8, 64), q = radial(a, 13, 57);
      for (const h of [62.5, 65]) s.bar(color, radial(a, 2, h), p, 0.2);
      s.bar(color, p, radial(a + PI / 6, 8, 64), 0.12);
      s.bar("#a7b5b4", p, q, 0.13);
      s.bar(iron, radial(a - 0.055, 13, 57), radial(a + 0.055, 13, 57), 0.65);
      s.box(gold, q[0], q[2], 0.7, 0.7, 57.1, 57.7);
    });
    save(s, "himmelskibet", "Himmelskibet", "w89694236", [55.6726996, 12.5679029],
      "Position from OpenStreetMap. The 80 m ride is drawn in motion with the swings out, with colors, widths and ornaments estimated from https://www.tivoli.dk/en/rides/the-star-flyer");
  } else {
    turned(s, gold, [[60, 2.4], [62.5, 2.4], [63, 1]], 8);
    turned(s, bulb, [[61.7, 2.45], [62, 2.45]], 8);
    turned(s, gold, [[47, 2.6], [48, 2.6], [50, 2.1]], 8);
    series(12, (i, a) => {
      s.bar(iron, radial(a, 2.3, 47), radial(a, 2.8, 45.4), 0.85);
      s.bar(gold, radial(a, 2.8, 45.4), radial(a, 3.5, 45.4), 0.78);
    });
    save(s, "det-gyldne-taarn", "Det Gyldne Tårn", "n2922024387", [55.6733074, 12.5707277],
      "Position from OpenStreetMap. Height follows Tivoli's 63 m at https://www.tivoli.dk/en/rides/the-golden-tower over the 70 m on the map. Carriage, braces and colors estimated from the photos.");
  }
}

{
  const s = shape(), granite = "#a19a91";
  turned(s, granite, [[-0.35, 6.7], [0.42, 6.7], [0.5, 6.5]], 36);
  turned(s, "#73a9ae", [[0.49, 6.1], [0.52, 6.1]], 36);
  turned(s, bronze, [[0.45, 1.4], [1, 1], [1.32, 2.7], [1.65, 2.9], [1.8, 2.95]], 24);
  turned(s, "#80b3b0", [[1.79, 2.75], [1.82, 2.75]], 24);
  series(12, (i, a) => {
    const [x, , z] = radial(a, 6.5, 0);
    s.box(granite, x, z, 0.9, 0.9, 0, 0.63);
    if (i % 2 === 0) turned(s, bronze, [[0.62, 0.3], [0.9, 0.45], [1.1, 0.2]], 8, x, z);
    if (i % 4) return;
    s.bar(bronze, radial(a, 2.25, 1.7), radial(a, 2.7, 2.55), 0.48);
    s.bar(bronze, radial(a, 2.7, 2.55), radial(a, 3.35, 2.3), 0.44);
    for (const side of [-1, 1]) s.bar(bronze, radial(a, 2.5, 1.85), radial(a + side * 0.25, 2, 2.9), 0.25);
    for (let j = 0; j < 5; j++) {
      const jet = (t) => radial(a, 3.35 + t * 0.39, 2.25 - 0.07 * t * t);
      s.bar("#abcad0", jet(j), jet(j + 1), 0.12);
    }
  });
  // Silhouettes of the bull and the curling dragon above the bowl.
  turned(s, bronze, [[1.8, 1], [2.4, 0.82], [2.9, 0.55]]);
  s.bar(bronze, [-0.85, 3.85, 0], [0.65, 3.44, 0], 0.95);
  for (const z of [-0.3, 0.3]) {
    for (const x of [-0.7, 0.6]) s.bar(bronze, [x, 3.7, z], [0.55 * x, 2.48, z], 0.26);
    s.bar(bronze, [1, 3.32, z], [1.36, 3.9, z * 2], 0.2);
  }
  s.bar(bronze, [0.58, 3.58, 0], [1.2, 3.06, 0], 0.63);
  series(14, (i) => {
    const tail = (t) => radial(t * 0.46, 1.15, 2.1 + 0.14 * t);
    s.bar(bronze, tail(i), tail(i + 1), 0.36);
  });
  save(s, "dragespringvandet", "Dragespringvandet", "w625771792", [55.6761035, 12.5686298],
    "Outer basin from OpenStreetMap. Bronze bowl, three spouting dragons, six fruit baskets and central animals simplified from https://www.visitcopenhagen.com/copenhagen/planning/dragon-fountain-gdk410602. Heights and colors estimated.");
}

// Building sections. x runs along the front, d points into the building.
const cm = (n) => Math.round(n * 100) / 100;
const brick = "#99543f", slate = "#3e454d", pane = "#35404a", limestone = "#e3d4b8", ivory = "#f3eee1", red = "#b33e32";
const roof = (roof, roofHeight, roofColor) => ({ roof, roofHeight, roofColor });
function building(id, name, x0, y0, degrees) {
  const sections = [], a = degrees * PI / 180;
  const at = ([x, d]) => [lat + (y0 + x * sin(a) + d * cos(a)) / 111320, lon + (x0 + x * cos(a) - d * sin(a)) / kx].map((v) => Math.round(v * 1e7) / 1e7);
  const piece = (ring, base, top, wall, more) => sections.push({ outline: ring.map(at), ...(base && { base: cm(base) }), top: cm(top), wall, roofColor: wall, windows: "none", ...more });
  const box = (x, d, w, l, ...args) => piece([[x - w / 2, d - l / 2], [x + w / 2, d - l / 2], [x + w / 2, d + l / 2], [x - w / 2, d + l / 2]], ...args);
  const drum = (x, d, r, ...args) => piece(series(12, (_, t) => [x + r * cos(t), d + r * sin(t)]), ...args);
  const arch = (x, d, w, bottom, spring, color, height = w / 2) => {
    box(x, d, w, 0.35, bottom, spring, color);
    for (let i = 0; i < 6; i++) box(x, d, w * sqrt(1 - ((i + 0.5) / 6) ** 2), 0.35, spring + i * height / 6, spring + (i + 1) * height / 6, color);
  };
  const write = (source, notes) => {
    const data = { id, name, by, shapeSources: [osm(id), ...[source].flat()], notes, sections };
    writeFileSync(`${folder}/buildings/${id}.json`, JSON.stringify(data, null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
    console.log(id, name, sections.length);
  };
  return { box, drum, arch, piece, write };
}

{
  const { box, drum, arch, write } = building("r52142", "Copenhagen City Hall", -593, -373, -131.6);
  // Open courtyard behind the glass-roofed assembly hall.
  const wing = (x, d, w, l, top, color) => box(x, d, w, l, 0, top, brick, { windows: "separate", ...roof("gable", 7, color) });
  wing(-0.2, 114.5, 74, 27, 30, slate);
  wing(-1, 62, 49, 14, 29, slate);
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? 28.5 : -30.2;
    wing(x, 82.5, sign === 1 ? 17 : 14.5, 63, 31, slate);
    wing(31.3 * sign, 31, 11.6, 48, 35, slate);
    drum(x - sign * 10, 72, 3.8, 0, 34, brick, { windows: "separate", ...roof("pointed", 9, slate) });
    for (let i = 0; i < 8; i++) {
      const d = 59 + 6.7 * i;
      box(35 * sign, d, 4.5, 2.4, 23, 27.1, brick, roof("gable", 1.4, slate));
      box(37.24 * sign, d, 0.26, 1, 23.8, 25.5, pane);
    }
    const tx = sign === 1 ? 25 : -29;
    for (const d of [14.5, 120]) {
      const y = d === 120 ? 32 : 40;
      box(tx, d, 2.5, 2.5, y - 10, y + 3, brick);
      box(tx, d, 2.9, 2.9, y + 2.8, y + 9.5, copper, roof("pointed", 6.3, copper));
      box(tx, d - 1.25, 1, 0.18, y + 0.3, y + 2.4, iron);
      drum(tx, d, 0.17, y + 8.8, y + 10.2, gold);
    }
  }
  box(-1, 34, 55, 42, 0, 37, brick, roof("gable", 11, copper));
  for (let i = 0; i < 9; i++) box(-25 + i * 6, 34, 0.55, 42, 25, 37.25, bronze, { ...roof("gable", 11, "#92b6a7"), ridge: "short" });
  box(-2, 14, 55, 1.5, 30, 39, brick);
  for (let i = 0; i < 12; i++) box(-26 + i * 4.4, 14, 2.1, 1.5, 39, 40.2, brick);
  box(0, 7, 74.4, 14.6, 0, 33, brick, roof("gable", 8, slate));
  box(0, 0, 74.7, 1.05, 0, 3, "#76675d");
  for (const h of [3, 12.5, 20.8, 24.5]) box(0, -0.3, 74.9, 1.1, h, h + 0.37, h === 24.5 ? slate : "#784735");
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const x = sign * (4.6 + j * 4.5);
      for (const h of [4, 8.5, 13.2]) {
        const height = h > 10 ? 3.9 : 2.55, width = h > 10 ? 2.85 : 2.05;
        box(x, -0.4, width + 0.3, 0.35, h - 0.15, h + height + 0.15, h > 10 ? iron : limestone);
        box(x, -0.55, width, 0.25, h, h + height, pane, { windows: "glass" });
        box(x, -0.68, 0.13, 0.3, h, h + height, limestone);
        box(x, -0.68, width, 0.3, h + height * 0.62, h + height * 0.62 + 0.13, limestone);
      }
    }
    const x = 31.4 * sign;
    drum(x, -0.7, 2, 11.1, 20.4, "#684936", roof("pointed", 2.9, copper));
    for (let i = -1; i <= 1; i++) box(x + i * 0.96, -2.35 + Math.abs(i) * 0.22, 0.8, 0.75, 12.9, 16.9, pane);
    drum(x, -0.7, 1.25, 10.1, 11.1, "#734634");
  }
  for (let j = -14; j <= 14; j++) box(j * 2.45, -0.36, 0.85, 0.3, 21.8, 23.3, pane);
  arch(0, -0.84, 6.7, 0, 5, "#643e33");
  arch(0, -1.02, 5.85, 0, 5, "#2c2927");
  box(0, -1.1, 8.8, 2.5, 9.9, 10.6, slate);
  drum(0, -1.2, 0.91, 10.6, 15.1, gold);
  drum(0, -1.2, 0.64, 15.1, 16.4, gold);
  drum(0, -1.2, 1.6, 16.7, 19.4, gold, roof("pointed", 2.3, copper));
  drum(0, 13.2, 0.17, 36, 52, "#7e5d47");
  // Four clock faces and the open belfry above them.
  const tx = -34, td = 50;
  box(tx, td, 10.2, 10.2, 0, 59, brick);
  box(tx, td, 11.6, 11.6, 59, 71.8, brick);
  for (const h of [58.7, 61.6, 67, 70.7, 71.6]) box(tx, td, 12.3, 12.3, h, h + 0.45, h === 70.7 ? limestone : "#654438");
  for (const k of [-1, 1]) for (const sideways of [false, true]) {
    const face = (u, w, d, y, h, color) => box(tx + (sideways ? k * d : u), td + (sideways ? u : k * d), sideways ? 0.34 : w, sideways ? w : 0.34, y, y + h, color);
    face(0, 5.2, 5.84, 62, 5.1, gold);
    for (let i = 0; i < 16; i++) face(0, 4.68 * sqrt(1 - ((i - 7.5) / 8) ** 2), 6, 62.22 + i * 0.29, 0.29, iron);
    series(12, (_, a) => face(2 * cos(a), 0.26, 6.12, 64.35 + 2 * sin(a), 0.36, gold));
    face(0, 0.19, 6.21, 64.55, 1.65, gold);
    face(0.66, 1.46, 6.21, 64.47, 0.21, gold);
    for (const x of [-1.6, 0, 1.6]) face(x, 1.1, 5.84, 59.4, 2.1, iron);
    for (let j = 0; j < 5; j++) face(0, 0.68, 5.08, 32 + j * 5, 1.65, pane);
    face(0, 1.8, 3.26, 77.3, 4.1, iron);
  }
  box(tx, td, 12.8, 12.8, 72, 83, copper, roof("pointed", 10.7, copper));
  box(tx, td, 6.5, 6.5, 76.8, 83.6, bronze);
  box(tx, td, 7.2, 7.2, 83.4, 101.5, copper, roof("pointed", 17.5, copper));
  drum(tx, td, 0.23, 99.8, 105.6, bronze);
  drum(tx, td, 0.6, 102, 103.1, gold);
  write(["https://commons.wikimedia.org/wiki/File:Copenhagen_City_Hall.jpg", "https://commons.wikimedia.org/wiki/File:Town_Hall_of_Copenhagen_%28aerial_view%29.jpg", "https://commons.wikimedia.org/wiki/File:Copenhagen_City_Hall_Tower.jpg"],
    "Courtyard, wings, tower position and 105.6 m tip follow the OpenStreetMap plan and heights. The balcony, gilded figure, window bays, clocks and copper roof are simplified from the front, aerial and tower photographs. Small dimensions, colors and the positions of the clock hands are illustrative.");
}

// Tivoli's entrance on Vesterbrogade. Keep the three gates open at street level.
{
  const { box, arch, write } = building("w28463477", "Tivoli", -839, -477, -149);
  const clay = "#c48159", trim = "#dfac7b";
  for (const sign of [-1, 1]) {
    const x = 2.2 + 16.8 * sign;
    box(x, 2.6, 11.6, 13.6, 0, 13, clay, roof("pointed", 3.8, slate));
    for (const h of [0.1, 4.3, 8.7]) box(x, 2.6, 12, 14, h, h + 0.42, trim);
    for (const dx of [-5, -2.35, 2.35, 5]) box(x + dx, -4.25, 0.53, 0.7, 0, 9.2, trim);
    for (const dx of [-3.7, 0, 3.7]) {
      arch(x + dx, -4.26, dx ? 1.3 : 2.5, 0.2, 2.85, pane);
      arch(x + dx, -4.26, dx ? 1.25 : 2.8, 5.3, 7, pane);
    }
    box(2.2 + sign * 8, 6.7, 6.3, 3.8, 5.2, 6.3, clay);
    for (const d of [4.8, 8.4]) {
      box(2.2 + sign * 4.1, d, 1.6, 1.65, 0, 10.1, clay);
      box(2.2 + sign * 4.1, d, 2, 2, 5, 5.5, trim);
    }
  }
  for (let i = 0; i < 10; i++) {
    const w = 3.3 * sqrt(1 - ((i + 0.5) / 10) ** 2);
    for (const sign of [-1, 1]) box(2.2 + sign * (w + 4.9) / 2, 6.6, 4.9 - w, 5.3, 5.2 + i * 0.38, 5.58 + i * 0.38, clay);
  }
  box(2.2, 6.6, 9.8, 5.3, 9, 10.4, trim);
  box(2.2, 6.6, 9.5, 5.3, 10.3, 14.5, iron, roof("dome", 3.9, slate));
  write("https://commons.wikimedia.org/wiki/File:Tivoli_Gardens_4.jpg", "Main entrance aligned to OpenStreetMap. Gate openings, roof slopes, pier spacing and warm stone colors estimated from the photo of the entrance.");
}

// Pantomime Theatre. The peacock's eyes form four concentric fans.
{
  const { box, drum, arch, write } = building("w28463692", "Pantomimeteatret", -778.5, -497.5, 141);
  const yellow = "#e7b554", ink = "#29253f", jade = "#307477";
  box(0, 6.8, 18.5, 8.6, 0, 12.5, ink, roof("gable", 3.5, slate));
  box(0, 12, 8.2, 4, 0, 8, red);
  box(0, 3.5, 27.5, 6.8, 0, 8.8, ink);
  box(0, 2, 29, 6.8, 8.7, 10.4, red, roof("gable", 1.45, yellow));
  box(0, 2, 16.8, 7.3, 9, 13, red, roof("gable", 3.6, yellow));
  box(0, 2, 15, 0.4, 12.9, 13.4, yellow);
  arch(0, -0.02, 12.6, 0.4, 3.6, yellow, 5.1);
  arch(0, -0.16, 11.8, 0.5, 3.6, jade, 4.8);
  box(0, -0.9, 12.8, 2.1, 0, 2.3, red);
  box(0, -0.95, 13.3, 2.2, 2.2, 2.5, yellow);
  for (let row = 1; row <= 4; row++) {
    const count = 4 * row + 2;
    for (let j = 0; j < count; j++) {
      const t = PI * (j + 0.5) / count, x = row * 1.31 * cos(t), h = 2.6 + row * 1.31 * sin(t);
      box(x, -0.37, 0.56, 0.26, h - 0.3, h + 0.35, yellow);
      box(x, -0.44, 0.32, 0.26, h - 0.15, h + 0.2, ink);
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 12.3;
    drum(x, 0.5, 1.85, 0, 8.5, red);
    for (const h of [2.4, 5, 8]) drum(x, 0.5, 1.98, h, h + 0.2, yellow);
    drum(x, 0.5, 2.48, 8.3, 9.7, yellow, roof("pointed", 1.3, yellow));
    series(6, (_, a) => drum(x + 1.37 * cos(a), 0.5 + 1.37 * sin(a), 0.16, 8.5, 12.5, red));
    drum(x, 0.5, 2.3, 12.2, 14.4, yellow, roof("pointed", 1.9, yellow));
    drum(x, 0.5, 0.13, 14, 15.9, gold);
    for (const dx of [-1, 1]) box(x + dx, -1.02, 0.2, 0.53, 2.4, 8.2, yellow);
    box(sign * 8.3, -0.07, 3.9, 0.48, 2.7, 7.8, "#59778b");
  }
  write("https://commons.wikimedia.org/wiki/File:TivoliChinese.jpg", "Plan from OpenStreetMap. Colors, peacock curtain, twin lanterns and projecting stage estimated from the frontal photograph. The backstage structure is simplified.");
}

{
  const { box, drum, write } = building("w28463481", "Det japanske Tårn", -580, -659, -49);
  box(-4, 0, 19, 8.1, 0, 5.3, red, { windows: "separate", ...roof("gable", 2, slate) });
  box(0, 0, 12.8, 13.2, 0, 4.5, "#754136", { windows: "separate" });
  for (const [h, r, rise] of [[4.4, 7.9, 3.2], [9, 6.1, 2.7], [13.5, 5.15, 2.35], [18, 4.8, 4.5]]) {
    const w = r * 2;
    box(0, 0, w, w, h, h + 0.3, red);
    box(0, 0, w + 0.3, w + 0.3, h + 0.22, h + rise, slate, roof("pointed", rise - 0.3, slate));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const x = sx * r, d = sy * r;
      for (let i = 0; i < 4; i++) box(x - sx * (1.3 - i * 0.5), d - sy * (1.3 - i * 0.5), 1.1, 1.1, h + i * 0.17, h + 0.57 + i * 0.32, slate);
      drum(x, d, 0.13, h + 1.41, h + 1.88, gold);
    }
    if (h === 18) continue;
    const a = r * 0.45;
    box(0, 0, a * 2, a * 2, h + 0.5, h + 4.6, "#342d2a");
    for (const sign of [-1, 1]) {
      for (const p of [-a, 0, a]) {
        box(sign * a, p, 0.35, 0.35, h + 1, h + 4.6, red);
        box(p, sign * a, 0.35, 0.35, h + 1.1, h + 4.5, red);
      }
    }
    box(0, 0, 2 * a + 1.4, 2 * a + 1.4, h + 1.85, h + 2.25, red);
  }
  drum(0, 0, 0.22, 21.5, 26, gold);
  for (let i = 0; i < 6; i++) drum(0, 0, 0.66 - i * 0.07, 22 + i * 0.58, 22.26 + i * 0.58, slate);
  write("https://www.tivoli.dk/en/food-and-drinks/the-japanese-pagoda", "Base plan from OpenStreetMap. Four tiled roofs, lifted eaves, balconies and spire proportioned from Tivoli's photograph. The upper tower was missing from the measured roof. All heights and colors are estimates.");
}

// Nimb's garden side turns out into two wings, either side of the onion dome.
{
  const { box, drum, arch, piece, write } = building("w27169240", "Nimb Hotel", -790, -595, 153);
  const zinc = "#889691", plaster = "#e9dec9";
  piece([[-29, 14], [-42, -8], [-26, -19], [-24, -14], [-22, -15], [-12, 1], [12, 1], [12, 6], [16, 6], [16, 3], [26, -3], [37, 11], [-13, 42]], 0, 12.5, plaster, { windows: "separate", roofColor: "#666361" });
  box(0, 5, 25, 10, 0, 13.5, ivory);
  box(0, 4, 10.3, 11.6, 0, 15.8, plaster);
  for (const sign of [-1, 1]) {
    const x = sign * 8.6;
    for (const j of [-1, 0, 1]) {
      arch(x + j * 2.45, -0.02, 2.13, 1, 4.2, pane, 1.65);
      for (const side of [-1, 1]) arch(x + j * 2.45 + side * 0.49, -0.04, 0.78, 8.2, 10.2, pane);
    }
    arch(sign * 1.86, -1.86, 3.2, 1, 4.2, pane, 1.95);
    arch(sign * 1.22, -1.86, 0.92, 8.1, 9.9, pane);
    for (const x of [sign * 5, sign * 12.3]) {
      const d = Math.abs(x) === 5 ? -1.72 : -0.07, y = Math.abs(x) === 5 ? 19.7 : 17.1;
      drum(x, d, 0.52, 0, y, ivory);
      for (const h of [6.8, 11.8, y - 0.6]) drum(x, d, 0.69, h, h + 0.33, limestone);
      drum(x, d, 0.3, y, y + 1.3, zinc, roof("pointed", 0.66, zinc));
      drum(x, d, 0.12, y + 1, y + 2.3, gold);
    }
  }
  arch(0, -1.86, 0.92, 8.1, 9.9, pane);
  for (let i = -10; i <= 10; i++) {
    const center = Math.abs(i) < 5, y = center ? 15.8 : 13.5;
    box(i * 1.18, center ? -1.45 : 0.32, 0.55, 0.7, y, y + 0.73, ivory);
  }
  for (const [x, d, w, h] of [[0, -1.8, 10, 15.5], [8.8, 0, 7.3, 13], [-8.8, 0, 7.3, 13]]) {
    for (const y of [6.9, 11.7, h]) box(x, d, w, 0.56, y, y + 0.32, limestone);
  }
  // The roof rises above a short, arcaded drum.
  drum(0, 3, 3.1, 15.7, 18.1, ivory);
  series(12, (_, a) => drum(3 * cos(a), 3 + 3 * sin(a), 0.37, 16, 17.8, pane));
  for (const [bottom, top, radius] of [[18, 19, 3.12], [19, 20, 3.45], [20, 21, 3.7], [21, 21.8, 3.54], [21.8, 22.5, 3.1], [22.5, 23, 2.43]]) drum(0, 3, radius, bottom, top, zinc);
  drum(0, 3, 2.1, 23, 25.3, zinc, roof("pointed", 2.2, zinc));
  drum(0, 3, 0.14, 25, 28.5, gold);
  for (let i = 0; i < 4; i++) drum(0, 3, 0.51 - 0.09 * i, 25 + i * 0.8, 25.4 + i * 0.8, gold);
  for (const [x, d] of [[-25, -13], [24, 1]]) {
    drum(x, d, 2.1, 12, 16.8, ivory, roof("dome", 2.8, zinc));
    drum(x, d, 0.15, 16.4, 18.3, gold);
  }
  write("https://commons.wikimedia.org/wiki/File:The_Nimb%2C_Copenhagen.jpg", "Plan simplified from OpenStreetMap. Central dome, arcades, corner spires and parapets estimated from the garden view. The side wings and street side are simplified, and the colors and heights are estimates.");
}

// Small ride roofs are buildings on the map. Leave open space under their canopies.
for (const [id, name, x, y, ride, h] of [
  ["w1249464871", "Svingkarrusellen", -685.7, -648, "swing", 7.6],
  ["w1249464872", "Musikkarrusellen", -623.7, -621.3, "music", 5.2],
  ["w42123632", "Dyrekarrusellen", -495.2, -632.3, "classic", 3.9],
]) {
  const { box, drum, write } = building(id, name, x, y, 0), swing = ride === "swing";
  drum(0, 0, 5.6, 0, 0.3, "#855542");
  drum(0, 0, swing ? 1.15 : 1.9, 0.3, h, swing ? copper : red);
  drum(0, 0, 5.8, h, h + 0.85, gold);
  drum(0, 0, 5.7, h + 0.85, h + 2.7, red, roof("pointed", 1.76, red));
  drum(0, 0, 1, h + 2.25, h + 3.65, ivory, roof("pointed", 1.12, ivory));
  drum(0, 0, 0.14, h + 3.4, h + 4.5, gold);
  if (ride === "music") drum(0, 0, 4.3, 2.52, 2.89, gold);
  series(16, (i, a) => {
    const u = cos(a), v = sin(a);
    drum(u * 5.55, v * 5.55, 0.52, h + 0.12, h + 0.77, i % 2 ? ivory : copper);
    if (swing) {
      box(u * 4.85, v * 4.85, 0.17, 0.18, 1, h, "#92877b");
      box(u * 4.85, v * 4.85, 0.74, 0.74, 0.86, 1.21, "#32445b");
    } else {
      const r = i % 2 ? 3.3 : 4.65;
      drum(u * r, v * r, 0.12, 0.28, h, ride === "music" ? gold : red);
      const color = i % 3 ? ivory : "#91543c";
      box(u * r, v * r, 0.73, 0.73, 0.85, 1.34, color);
      box(u * r - v * 0.37, v * r + u * 0.37, 0.42, 0.42, 1.1, 1.85, color);
    }
  });
  write(`https://www.tivoli.dk/en/rides/the-${ride}-carousel`, "Footprint from OpenStreetMap. Canopy, center support and seats estimated from Tivoli's photos. The ride is shown at rest with simplified decorations.");
}
