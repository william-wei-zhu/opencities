// Run from the repository root with node site/scripts/art/copenhagen-kastellet.mjs.
// Dimensions in metres, from the Copenhagen OpenStreetMap extract and profiles across
// the 1 m DHM surface (Klimadatastyrelsen, CC BY 4.0). The photos guide the smaller details.
import { writeFileSync } from "node:fs";

const { sin, cos, PI, atan2, round } = Math;
const white = "#eee9df", brick = "#ad4938", tile = "#a9563e", pane = "#435463", ochre = "#dcae65";
const slate = "#41484d", dark = "#382f29", stone = "#b9a593", brass = "#c29c55";
const aerial = "Kastellet_aerial.jpg";
const hip = (roofColor, roofHeight) => ({ roof: "pointed", roofColor, roofHeight });
const gable = (roofColor, roofHeight) => ({ roof: "gable", roofColor, roofHeight });
const cm = (n) => round(100 * n) / 100;
const signs = [-1, 1];

// Each facade has its own axes. Facing the front, x runs right and y goes into the building.
function building(id, X, Y, angle) {
  const sections = [];
  const spot = ([x, y]) => [
    +(55.679 + (Y + x * sin(angle) + y * cos(angle)) / 111320).toFixed(7),
    +(12.579 + (X + x * cos(angle) - y * sin(angle)) / (111320 * cos(55.679 * PI / 180))).toFixed(7),
  ];
  function add(ring, base, top, wall, more) {
    sections.push({ outline: ring.map(spot), ...(base && { base: cm(base) }), top: cm(top), wall, roofColor: wall, windows: "none", ...more });
  }
  function box(x, y, w, d, base, top, wall, more, a = 0) {
    add([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) =>
      [x + (u * w * cos(a) - v * d * sin(a)) / 2, y + (u * w * sin(a) + v * d * cos(a)) / 2]), base, top, wall, more);
  }
  function drum(x, y, r, base, top, wall, more, n = 8) {
    add(Array.from({ length: n }, (_, i) => {
      const a = (2 * i + 1) * PI / n;
      return [x + r * cos(a), y + r * sin(a)];
    }), base, top, wall, more);
  }
  function sash(x, y, w, low, high, a = 0) {
    box(x, y, w, 0.18, low, high, white, {}, a);
    box(x, y, w - 0.2, 0.25, low + 0.11, high - 0.11, pane, { windows: "glass" }, a);
    box(x, y, 0.09, 0.3, low + 0.08, high - 0.08, white, {}, a);
  }
  function save(name, photos, notes) {
    const shapeSources = [
      "https://www.openstreetmap.org/" + (id.startsWith("r") ? "relation/" : "way/") + id.slice(1),
      "https://www.dmikg.dk/om-dmi-kort-og-grunddata/vilkaar-og-priser",
      ...photos.map((p) => "https://commons.wikimedia.org/wiki/File:" + p),
    ];
    const data = { id, name, by: "martincollignon", facts: {}, shapeSources,
      notes: "OpenStreetMap plan and Danish DHM surface profiles, checked 2026-12-26. " + notes, sections };
    writeFileSync("places/dk/copenhagen/buildings/" + id + ".json", JSON.stringify(data, null, 1)
      .replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]") + "\n");
    console.log(id, name, sections.length);
  }
  return { box, drum, sash, save };
}

// The two rotundas sit over a wider glazed veranda. The left tower in the street
// view is on the right when looking from across Peblinge Sø.
{
  const { box, drum, sash, save } = building("w25629090", -1240.5, 325, atan2(-3, 4));
  const zinc = "#62674c", copper = "#659082";
  box(0, 0, 17.9, 23.8, 0, 4.35, white);
  box(0, 0, 18.4, 24.4, 4.32, 4.67, zinc);
  box(0, 3.2, 17.6, 12.8, 4.57, 8.58, white);
  box(0, 3.2, 18.3, 13.5, 8.4, 8.7, white);
  box(0, 3.2, 18.6, 13.8, 8.68, 11.25, zinc, { roof: "dome", roofHeight: 2.45 });
  box(0, 3.2, 10.4, 0.35, 10.75, 11.4, slate);
  for (const s of signs) {
    const x = s * 13.9, y = 3.35;
    box(s * 11.45, 0.82, 5.5, 17.8, 0, 4.2, white);
    box(s * 11.45, 0.82, 5.6, 18.2, 4.18, 4.6, zinc);
    box(x, -6.2, 9.95, 4.15, 0, 4, white);
    box(x, -6.2, 10.3, 4.55, 3.95, 4.58, zinc, hip(zinc, 0.52));
    for (let i = -2; i <= 2; i++) sash(x + i * 1.86, -8.29, 1.63, 2.74, 3.8);
    drum(x, y, 6.66, 0, 4, white, {}, 20);
    drum(x, y, 6.92, 3.9, 4.67, zinc, hip(zinc, 0.63), 20);
    drum(x, y, 3.37, 4.58, 8, white, {}, 12);
    drum(x, y, 3.77, 7.92, 8.94, zinc, hip(zinc, 0.87), 12);
    for (let i = 0; i < 20; i++) {
      const a = i * PI / 10;
      if (s * cos(a) > -0.01 && sin(a) > -0.89) sash(x + 6.56 * cos(a), y + 6.56 * sin(a), 1.63, 0.8, 3.5, a + PI / 2);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6;
      sash(x + 3.26 * cos(a), y + 3.26 * sin(a), 1.33, 5.1, 7.56, a + PI / 2);
      box(x + 5.85 * cos(a), y + 5.85 * sin(a), 3.21, 0.16, 5.31, 5.46, white, {}, a + PI / 2);
      box(x + 5.85 * cos(a), y + 5.85 * sin(a), 0.16, 0.16, 4.35, 5.38, white);
    }
    drum(x, y, 1.78, 8.65, 8.96, dark);
    drum(x, y, 1.02, 8.9, 14.19, white);
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4;
      box(x + 1.6 * cos(a), y + 1.6 * sin(a), 0.15, 0.15, 8.81, 10.3, white);
      box(x + 0.94 * cos(a), y + 0.94 * sin(a), 0.45, 0.14, 12.92, 13.99, pane, {}, a + PI / 2);
    }
    drum(x, y, 1.81, 10.22, 10.44, white);
    drum(x, y, 1.26, 14.14, 14.8, copper, hip(copper, 0.52));
    drum(x, y, 0.54, 14.7, 15.26, white);
    drum(x, y, 0.86, 15.21, 16.02, copper, { roof: "dome", roofHeight: 0.75 });
    drum(x, y, 0.32, 16, 16.54, white);
    drum(x, y, 0.47, 16.5, 17.3, copper, hip(copper, 0.76));
    drum(x, y, 0.09, 17.2, 18.12, brass);
    box(0, 3.2 + s * 6.88, 7.9, 1.3, 4.6, 8.55, white);
    box(0, 3.2 + s * 6.88, 8.2, 1.7, 8.5, 8.76, zinc);
    box(3.2 * s, 7, 0.65, 0.8, 9, 11.83, white);
    for (let i = -3; i <= 3; i++) sash(i * 2.3, 3.2 + s * (Math.abs(i) < 2 ? 7.54 : 6.4), 1.55, 5.07, 7.9);
    for (let i = -3; i <= 3; i++) sash(i * 2.44, s * 11.91, 2.13, 0.87, 3.94);
    box(0, s * 11.99, 17.9, 0.26, 2.83, 3.02, white);
  }
  save("Søpavillonen", ["Soepavillonen_Copenhagen.jpg", "Kopenhagen_(DK),_Peblinge-See,_S%C3%B8pavillonen_--_2017_--_1453.jpg"],
    "The rotundas, zinc roof, windows, railings and lantern tops are approximated from street and lake views.");
}

// The six red barracks. The upper windows sit behind a narrow tiled ledge.
for (const [id, name, x, y, length, width, tilt, bays] of [
  ["w27128481", "Svanestok", 942, 1458.9, 87.1, 8.9, 0.03, 30],
  ["w27128485", "Generalstok", 988.3, 1452.3, 90.36, 9.87, 0.022, 30],
  ["w27128488", "Fortunstok", 1013.5, 1444.8, 58.7, 9.66, 0.016, 20],
  ["w27128510", "Elefantstok", 946.25, 1300.6, 86.3, 8.83, 0.024, 30],
  ["w27128520", "Artilleristok", 991.73, 1306, 86.8, 9.64, 0.024, 30],
  ["w27128522", "Stjernestok", 1015.44, 1317.6, 58.4, 9.19, 0.019, 20],
]) {
  const { box, sash, save } = building(id, x, y, PI / 2 + tilt);
  box(0, 0, length, width, 0, 5.73, brick);
  box(0, 0, length + 0.08, width + 0.08, 0, 0.3, stone);
  box(0, 0, length, width + 0.33, 5.65, 8.83, tile, gable(tile, 3.1));
  box(0, 0, length + 0.08, width - 1.57, 5.6, 10.57, brick, gable(tile, 3.02));
  for (const s of signs) {
    box(0, s * width / 2, length, 0.28, 5.44, 5.61, stone);
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) / bays - 0.5) * length, v = s * width / 2;
      if (i % 3 === 1) {
        box(u, v, 1.18, 0.19, 0.05, 2.36, white);
        box(u, v, 0.99, 0.28, 0.05, 2.26, dark);
      } else sash(u, v, 1.25, 0.74, 2.2);
      sash(u, v, 1.25, 3.39, 4.87);
      sash(u, v - s * 0.78, 1.14, 6.38, 7.34);
    }
  }
  save(name, [aerial, "Generalstok_-_Kastellet_barracks.jpg"], "The clay roof, attic ledge, colors and bay spacing are estimated from Generalstok and the aerial view. The two sides are mirrored.");
}

// Kastelsmøllen on Kongens Bastion. Its sails point over the moat.
{
  const { box, drum, save, sash } = building("w27128534", 792.08, 1380.38, -PI / 2);
  const wood = "#493831", shingle = "#766457";
  drum(0, 0, 5.34, 0, 4.68, brick);
  drum(0, 0, 7.64, 4.45, 4.75, wood);
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, u = cos(a), v = sin(a);
    sash(4.94 * u, 4.94 * v, 1.24, 1.36, 3.38, a + PI / 2);
    box(7 * u, 7 * v, 5.86, 0.18, 5.49, 5.64, dark, {}, a + PI / 2);
    for (const t of [-2.83, 0, 2.83]) {
      box(7 * u - t * v, 7 * v + t * u, 0.15, 0.15, 4.68, 5.53, dark);
      for (let j = 0; j < 10; j++) {
        const r = 4.9 + j * 0.22, offset = t * r / 7;
        box(r * u - offset * v, r * v + offset * u, 0.24, 0.39, 1.24 + j * 0.32, 1.68 + j * 0.32, wood, {}, a + PI / 2);
      }
    }
  }
  for (let j = 0; j < 28; j++) drum(0, 0, 4.48 - j * 0.078, 4.74 + j * 0.4, 5.14 + j * 0.4, shingle);
  drum(0, 0, 4.36, 7.27, 7.4, white);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + j * PI / 4, r = 3.99 - j * 0.57;
    sash(r * cos(a), r * sin(a), 0.89, 5.76 + 3.17 * j, 6.96 + 3.17 * j, a + PI / 2);
  }
  drum(0, 0, 2.68, 15.86, 18.6, wood, { roof: "dome", roofHeight: 2.31 }, 12);
  box(0, -2.31, 0.84, 3.84, 16.23, 17.07, dark);
  // A pair of spars crossed at the shaft, each with a much lighter lattice on one side.
  // Very short horizontal lengths follow the diagonals between each pair of rungs.
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * PI / 2, u = cos(a), v = sin(a);
    function spar(r, t, size, color) {
      const h = 16.65 + r * v + t * u;
      box(r * u - t * v, -4.06, size, 0.22, h - size / 2, h + size / 2, color);
    }
    for (let k = 1; k <= 60; k++) {
      const r = k * 0.2;
      spar(r, 0, 0.32, dark);
      if (k >= 12) {
        spar(r, 1.46, 0.19, wood);
        if (k % 4 === 0) for (let j = 1; j < 9; j++) spar(r, j * 0.162, 0.17, wood);
      }
    }
  }
  save("Kastelsmøllen", ["Kastellet_vindm%C3%B8lle,_Copenhagen_-_DSC07253.JPG", aerial],
    "The cap is about 18.6 m above the rampart. Sail span and position, gallery, braces and shingle taper are estimated from the photo. The sails are static.");
}

// Kastelskirken, seen from the parade ground. Behind it the prison extends past both ends.
{
  const { box, drum, save, sash } = building("w25813625", 871.93, 1379.73, PI / 2 + 0.022);
  const copper = "#657e74", ocher = "#dcb474";
  box(0, 9.79, 48.5, 8.44, 0, 10.64, brick, hip(tile, 4.3));
  box(0, 0, 33.05, 11.46, 0, 14.3, ocher, hip(slate, 6.46));
  box(0, 0, 33.33, 11.75, 7.61, 7.88, white);
  box(0, -5.7, 11.31, 1.28, 0, 7.93, ocher);
  box(0, -4.29, 11.75, 4.56, 7.8, 10.93, white, { ...gable(slate, 2.97), ridge: "short" });
  box(0, -6.58, 10.86, 0.12, 8.03, 10.58, ocher, { ...gable(ocher, 2.52), ridge: "short" });
  for (const s of signs) {
    for (const x of [3.53, 7.08, 10.63]) {
      const y = x < 5 ? -6.36 : -5.74;
      box(x * s, y, 1.65, 0.16, 1.33, 5.45, slate, { windows: "glass" });
      for (let j = 0; j < 6; j++) box(x * s, y, 1.65 * Math.sqrt(1 - ((j + 0.5) / 6) ** 2), 0.16, 5.45 + j * 0.14, 5.59 + j * 0.14, slate);
    }
    for (const x of [2.26, 4.95]) {
      box(x * s, -6.38, 0.77, 0.35, 0.49, 6.62, white);
      for (const h of [0.26, 6.62]) box(x * s, -6.38, 0.94, 0.45, h, h + 0.31, stone);
    }
    box(19.2 * s, 9.73, 0.93, 0.82, 9, 12.22, brick);
    box(18.64 * s, 5.55, 1.96, 0.2, 0, 3.12, stone);
    for (let j = 0; j < 9; j++) sash(j * 5 - 20, 14.05, 1.17, s > 0 ? 3.8 : 0.97, s > 0 ? 5.58 : 2.61);
  }
  box(0, -6.43, 2.85, 0.52, 0, 4.59, stone, { ...gable(stone, 0.64), ridge: "short" });
  box(0, -6.68, 2.05, 0.17, 0, 3.48, "#746052");
  drum(0, 0, 1.63, 11, 14.65, slate);
  for (let i = 0; i < 8; i++) {
    const a = (2 * i + 1) * PI / 8;
    box(1.34 * cos(a), 1.34 * sin(a), 0.21, 0.21, 14.58, 17.1, dark);
  }
  drum(0, 0, 0.46, 15.2, 16.82, dark, hip(dark, 1.22));
  drum(0, 0, 1.68, 16.93, 17.2, slate);
  drum(0, 0, 1.48, 17.16, 18.86, copper, { roof: "dome", roofHeight: 1.6 });
  drum(0, 0, 0.51, 18.56, 20.86, copper, hip(copper, 2.19));
  drum(0, 0, 0.11, 20.3, 22.09, brass);
  box(0, 0, 0.87, 0.13, 21.64, 21.77, brass);
  save("Kastelskirken", ["Kastellet_Church,_Kastelskirken.jpg", aerial],
    "Nave and prison follow the two widths of the footprint. The portal, tall windows, open bell lantern, cross and rear elevation are estimated.");
}

// Both gates face into the citadel. Leave the passage open beneath the tower.
for (const north of [true, false]) {
  const { box, save, sash } = north
    ? building("w27128536", 1007, 1511, PI - 0.266)
    : building("w27128544", 1011.5, 1251, 0.275);
  const y = north ? -3 : -5, h = north ? 9.83 : 11.35, front = north ? 4.25 : 6;
  const plaster = north ? "#ceb595" : "#dfcdb9", trim = "#893239";
  function arch(x, mid, depth, width, radius, spring, crown, color) {
    for (const s of signs) {
      const w = width / 2 - radius;
      if (w > 0) box(x + s * (radius + w / 2), mid, w, depth, 0, spring, color);
      for (let j = 0; j < 8; j++) {
        const clear = radius * Math.sqrt(1 - ((j + 0.5) / 8) ** 2);
        box(x + s * (width / 2 + clear) / 2, mid, width / 2 - clear, depth,
          spring + (crown - spring) * j / 8, spring + (crown - spring) * (j + 1) / 8, color);
      }
    }
  }
  arch(0, y, 4.2, 6.6, 1.76, 2.45, 4.15, plaster);
  box(0, y, 6.6, 4.2, 4.15, h - 2, plaster);
  box(0, y, 7.1, 4.65, h - 2.11, h, tile, hip(tile, 1.96));
  if (north) sash(0, y + 2.14, 0.86, 5.84, 7.21);
  else {
    box(0, y + 2.14, 0.71, 0.19, 7.24, 7.97, slate);
    box(0, y + 2.22, 0.59, 0.15, 7.32, 7.91, white);
  }
  for (const s of signs) {
    const x = 7.25 * s, depth = front + 3.45;
    if (north) sash(s * 2.13, y + 2.14, 1.35, 5.84, 7.21);
    else box(s * 2.06, y + 2.14, 0.91, 0.16, 6.76, 8.19, trim);
    box(x, depth / 2 - 4.37, 8.35, depth - 1.84, 0, 3.24, plaster);
    box(x, depth / 2 - 3.45, 8.87, depth + 0.43, 3.14, 7.49, tile, hip(tile, 4.17));
    box(x, 0.64, 0.89, 0.76, 5.85, 8.38, plaster);
    box(x, 0.64, 1, 0.92, 8.32, 8.5, stone);
    box(x, front - 1.82, 1.28, 0.18, 0, 2.3, "#395043");
    for (const t of signs) sash(x + 2.75 * t, front - 1.82, 1.28, 0.85, 2.39);
    for (let i = -1; i <= 1; i++) arch(x + 2.8 * i, front, 0.35, 2.8, 1.23, 2.21, 2.85, trim);
    box(x, front, 8.4, 0.4, 2.85, 3.23, trim);
  }
  save(north ? "Norgesporten" : "Kongeporten", [north ? "Norgesporten,_Kastellet,_Copenhagen_(73).jpg" : "Kastellet_Kongeporten_Copenhagen.jpg", aerial],
    "The tower, opening, red arcades, chimneys and window placement are estimated from the inner elevation. The earthworks outside are part of the terrain.");
}

// The long stores turn towards the church at opposite ends of the parade ground.
for (const north of [true, false]) {
  const { box, sash, save } = north
    ? building("w27128501", 917.55, 1447, 1.597)
    : building("w382434504", 921, 1310, 1.603);
  const end = north ? -1 : 1, red = "#9c3d31";
  box(0, 0, 64.5, 9.71, 0, 14.45, red, hip(tile, 5.91));
  box(26.55 * end, 15.6, 10.1, 43.2, 0, 14.38, red, hip(tile, 5.83));
  box(20 * end, north ? 27.5 : 11, 6.5, north ? 12 : 14, 0, 10.72, red, hip(tile, 3.8));
  if (north) box(-4, 21.3, 30, 9.42, 0, 6.2, stone, gable(tile, 3), -0.544);
  for (let i = -9; i <= 9; i++) {
    const x = i * 3.23;
    for (const y of [0.96, 3.86, 6.77]) sash(x, x * end > 21 ? -5.93 : -4.87, 1.35, y, y + 1.23);
    if (i && Math.abs(i) < 8 && i * end < 6) {
      box(x, -3.27, 1.34, 2.05, 9, 10.94, red, gable(tile, 0.58));
      sash(x, -4.3, 0.98, 9.19, 10.19);
    }
  }
  box(0, -2.63, 3.77, 5.21, 6.25, 13.41, red, gable(tile, 2.17));
  sash(0, -5.27, 1.37, 9.42, 10.84);
  for (const s of signs) box(s * 11.47, 0, 0.87, 1, 13.26, 15.22, stone);
  for (let i = 0; i < 9; i++) for (const y of [0.96, 3.86, 6.77]) sash(31.62 * end, 5 + i * 3.55, 1.35, y, y + 1.23, PI / 2);
  save(north ? "Nordre Magasin" : "Søndre Magasin", [north ? "Nordre_Magasin,_Kastellet,_K%C3%B8benhavn.jpg" : "Kastellet_Soendre_Magasin_Copenhagen.jpg", aerial],
    "Hipped roofs with an estimated row of dormers. Window spacing, colors and the lower rear wings are simplified from the two stores.");
}

{
  const { box, save, sash } = building("r5688884", 1036.4, 1383.7, -1.56);
  box(0, 0.16, 25.9, 13.08, 0, 13.41, ochre, hip(tile, 5.89));
  box(-7.59, 8.17, 10.49, 18, 0, 11.49, ochre, hip(tile, 4.09));
  box(0, -6.51, 26.14, 0.46, 7.17, 7.52, white);
  box(0, -4.4, 8.11, 4.64, 7.4, 10.26, white, { ...gable(tile, 2.8), ridge: "short" });
  box(0, -6.75, 7.03, 0.17, 7.57, 9.9, ochre, { ...gable(ochre, 2.28), ridge: "short" });
  box(0, -6.86, 1.45, 0.13, 7.61, 8.57, stone);
  box(0, -6.98, 0.57, 0.11, 7.98, 8.79, brass);
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 2.57;
    sash(x, -6.4, 1.25, 4.55, 6.54);
    sash(x, -6.4, 1.25, 1.05, 3.04);
  }
  for (const s of signs) {
    box(s * 5.67, 0.13, 0.96, 0.83, 11, 14.16, stone);
    for (let i = 0; i < 4; i++) for (const y of [1.05, 4.55]) sash(s * 12.96, i * 3.18 - 4.56, 1.25, y, y + 1.99, PI / 2);
  }
  save("Kommandantgården", ["Citadellet_-_Kommandantur.jpg", aerial],
    "The ochre front, pediment, roof, rear wing and chimneys are estimated from the photos. Only the main building shown on the map is drawn.");
}

{
  const { box, sash, save } = building("w27128521", 1045, 1281, 0.256);
  const buff = "#c8b99a", gray = "#86888a";
  box(7.64, 0.14, 32, 11.92, 0, 10.4, buff, hip(gray, 3.04));
  box(-15.67, 2.4, 14.54, 16.4, 0, 11.89, buff, hip(gray, 3.82));
  for (let i = 0; i < 5; i++) box(-5 + i * 6.1, 0, 1.11, 0.96, 9, 11.03, stone);
  for (const y of [1.11, 4.42]) {
    for (const s of signs) for (let i = 0; i < 9; i++) sash(-5 + i * 3.21, 0.14 + s * 5.96, 1.32, y, y + 1.85);
    for (let i = 0; i < 3; i++) sash(23.67, i * 2.49 - 2.35, 1.21, y, y + 1.85, PI / 2);
    for (let i = 0; i < 5; i++) sash(-22.96, i * 2.92 - 3.46, 1.21, y, y + 1.85, PI / 2);
  }
  save("Hovedvagten", ["Hovedvagten,_Citadellet_October_2018_05.jpg", aerial],
    "The two slate roofs, chimneys and pale brick are estimated from the end elevation. Window spacing on the long sides is simplified.");
}
