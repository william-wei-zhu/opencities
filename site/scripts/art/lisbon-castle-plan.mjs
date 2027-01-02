// The plan of Castelo de São Jorge, shared by lisbon-castle-ground.mjs and lisbon-castle.mjs, in meters east and north of AT.
// The castle's corners are read from Direção-Geral do Território's aerial photo of 2025 (25 cm per pixel), and the long walls around the terraces are OpenStreetMap's (w83388539, w662602964).
const { hypot, max, min } = Math;
export const AT = [38.7139, -9.1335];
/** From a spot in the enlarged photo, 6.25 cm per pixel, to meters. */
export const px = ([x, y]) => [x * 0.0625 - 59.5, 60.15 - y * 0.0625];
export const pxs = (...list) => list.map(px);

/** The outer face of the barbican, at the top of its slope, from its north end around the southeast corner to Torre do Paço. */
export const BARBICAN = pxs([1572, 590], [1535, 700], [1535, 805], [1542, 1080], [1560, 1300], [1586, 1448], [1322, 1484], [1306, 1462], [1032, 1508], [1000, 1538], [836, 1558], [800, 1535], [466, 1432]);
/** The long wall under the western and southern terraces, from the couraça to the south gate. */
export const TERRACE = [[-38, 45.5], [-43.7, 32.2], [-51.2, 7.2], [-55.8, -6], [-59.3, -25.8], [-61.9, -46.8], [-62, -67.1], [-62.7, -76.8], [-73.5, -77.5], [-69, -139.3], [-62.5, -138.4], [-57.8, -162.1], [-46.6, -170.3], [-34.1, -177.7], [-23.5, -192.7], [-13, -204.7], [3.2, -225.5]];
/** The wall around the archaeological site, in the east. */
export const SITE = [[134.8, -5.3], [137.1, 36.4], [134.9, 41.7], [129.9, 47.4], [117, 48.6]];
/** Walls with earth behind them. */
export const HELD = [{ line: BARBICAN }, { line: TERRACE }, { line: SITE }];

export const near = (line, [x, y]) => { let d = Infinity; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = line[i], [c, e] = line[i + 1], t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 || 1))); d = min(d, hypot(x - a - (c - a) * t, y - b - (e - b) * t)); } return d; };
/** Where the ground is fine: the castle hill down to the streets around it. */
export const inBox = ([x, y]) => x > -165 && x < 205 && y > -265 && y < 150;

const EARTH = "dull-earth #a3947a", COBBLE = "stone-cobbles #aaa195", DRY = "lawn #8c8a58", LAWN = "lawn #6c8049", DIRT = "dull-earth #b9aa8f";
/** Lawns, paths and yards, traced from the aerial photo of 2025. Under the crowns of trees their edges are estimated. `lift` keeps one above another. */
export const GROUNDS = [
  // The grove and the terraces, and the earth inside the two courts.
  { m: EARTH, lift: 0.06, plan: [[-38, 45], [-43.3, 32], [-50.8, 7], [-55.4, -6], [-58.9, -26], [-61.5, -47], [-61.6, -67], [-62.3, -76.4], [-73, -77.1], [-68.6, -138.9], [-62, -138], [-57.3, -161.8], [-46.3, -169.9], [-33.7, -177.3], [-23.1, -192.3], [-12.6, -204.3], [3.4, -225], [18, -214], [30, -205], [41, -196], [42, -160], [24, -146], [12, -136], [6, -112], [-4, -100], [-9, -88], [4, -76], [16, -67], [26, -52], [44, -43], [66, -28], [78, -26], [92, -18], [95, 1], [86, 12], [79, 34], [68, 41], [52, 33], [38, 30], [38, -30], [22, -33], [3, -38], [-30, -30], [-38, -30], [-38, 20], [-24, 34]] },
  { m: DIRT, lift: 0.06, plan: [[-28, 21], [-29.5, 4], [-31, -11], [-12, -13], [-7, 2], [-3, 17], [0.5, 31], [-16, 34], [-21, 31]] },
  { m: DIRT, lift: 0.06, plan: [[1, 12], [-6, 2], [-11, -13], [0, -15], [5, -15], [25, -13], [25, 27], [19, 31], [8, 33], [4, 32]] },
  { m: DRY, lift: 0.06, plan: [[-23.5, 36.5], [-34, 47], [-28, 56], [-12, 57], [14, 56.5], [32, 57.5], [36, 50], [37, 38], [27, 33.8], [8, 36.5], [3, 41], [-14, 38.6]] },
  // Cobbled paths: the western terrace, around the moat, and the parade ground in the south.
  { m: COBBLE, lift: 0.13, plan: [[-38, 44.6], [-43.3, 32], [-50.8, 7], [-55.4, -6], [-58.9, -26], [-60.6, -39], [-46, -41], [-41.5, -35], [-28, -36], [-28.5, -33.4], [-39.5, -31.5], [-46.5, -28.5], [-49.5, -22], [-49.5, -10], [-45.6, 0], [-44.6, 8], [-43, 20], [-40.6, 30], [-36.5, 40]] },
  { m: COBBLE, lift: 0.13, plan: [[4.6, -38.8], [8, -38.8], [11, -46], [16.5, -51], [23, -48.3], [31, -45], [43, -39.4], [49.5, -32], [50.5, -18], [57, -16.6], [64, -22], [59, -28], [48, -39], [36, -48], [25, -54], [17, -61], [8, -58.5], [-5, -55.5], [-17, -54.5], [-27, -42], [-28.4, -36], [-21, -43.6], [-15.4, -49.4], [-5, -51], [4.4, -48.8], [6, -42]] },
  { m: COBBLE, lift: 0.13, plan: [[-27, -152], [-12, -158], [3, -160], [18, -166], [27, -180], [21, -198], [3, -221], [-12, -203.6], [-22.6, -191.8], [-31, -178], [-29, -163]] },
  { m: COBBLE, lift: 0.13, plan: [[-20, -106], [-10, -109], [-3, -122], [10, -130], [13, -138], [2, -139], [-9, -136], [-13, -124], [-22, -118], [-27, -152], [-32, -152], [-27, -116]] },
  { m: "stone #c9c2b6", lift: 0.18, plan: [[-15.5, -178.2], [0, -168.6], [0.9, -166.6], [-14.4, -176]] },
  // Lawns in and around the moat.
  { m: LAWN, lift: 0.13, plan: [[39, -32], [39.4, -18], [38, 18.5], [44, 19], [47, 14], [47.5, -12], [50, -18], [49, -32], [42.8, -38.6], [31, -44], [22, -47.5], [14, -47.8], [9.4, -38.8], [12, -35.6], [23, -35]] },
  { m: DRY, lift: 0.13, plan: [[-28, -35.5], [-20, -37.6], [-8, -39.6], [4, -39.8], [5.2, -42.5], [4, -48], [-5, -50.2], [-15, -48.6], [-20.4, -43]] },
  // The floor of the archaeological site.
  { m: DIRT, lift: 0.08, plan: [[82, 19.5], [80, 35.5], [90, 40], [118, 42], [133.4, 39], [134, -4], [118, 1], [97, 1.6], [90, 9.5]] },
];

/** The same walls in short pieces, each with the height of the terrace behind it in meters above the sea, from the laser scan. */
export const TERRACE_WALL = [[-38.0, 45.5, 91.5], [-43.7, 32.2, 91.8], [-47.5, 19.7, 91.9], [-51.2, 7.2, 91.9], [-55.8, -6.0, 92.0], [-59.3, -25.8, 92.2], [-60.6, -36.3, 92.3], [-61.9, -46.8, 92.3], [-62.0, -67.1, 92.2], [-62.7, -76.8, 92.2], [-73.5, -77.5, 92.0], [-72.4, -93.0, 92.0], [-71.2, -108.4, 91.9], [-70.1, -123.9, 91.4], [-69.0, -139.3, 90.8], [-62.5, -138.4, 90.8], [-60.1, -150.2, 90.2], [-57.8, -162.1, 89.7], [-46.6, -170.3, 88.7], [-34.1, -177.7, 89.1], [-23.5, -192.7, 87.1], [-13.0, -204.7, 87.1], [-4.9, -215.1, 87.1], [3.2, -225.5, 87.1]];
export const SITE_WALL = [[134.8, -5.3, 88.4], [135.6, 8.6, 87.9], [136.3, 22.5, 87.8], [137.1, 36.4, 88.7], [134.9, 41.7, 87.8], [129.9, 47.4, 88.7], [117, 48.6, 88.7]];

/** The overgrown slopes under the walls, down to the gardens of the houses. Their edges are estimated under the leaves. */
const SLOPE = "lawn #5f6b43", outside = (line, far) => line.map(([x, y], i) => { const [a, b] = line[max(0, i - 1)], [c, e] = line[min(line.length - 1, i + 1)], l = hypot(c - a, e - b); return [x + ((e - b) / l) * far, y - ((c - a) / l) * far]; });
export const SLOPES = [
  [[-64, 66], [-78, 50], [-80, 20], [-80, -15], [-78, -40], [-80, -60], [-82, -100], [-80, -138], [-76, -165], [-72, -178], [-60, -203], [-35, -215], [-20, -236], [0, -240], ...outside(TERRACE_WALL.filter(([x, y]) => y > -215 && x < 1), 0.7).reverse()],
  [[-35, 52], [-52, 62], [-45, 78], [-20, 78], [0, 76], [20, 74], [40, 71], [60, 68], [85, 71], [118, 72], [128, 66], [112, 62], [85, 66], [60, 64], [35, 62], [0, 60], [-20, 62]],
  [[138.5, 60], [146, 40], [152, 20], [151, 0], [146, -20], [150, -45], [140, -55], [137, -20], [135.8, -5], [137, 10], [138, 36]],
];
GROUNDS.push(...SLOPES.map((plan) => ({ m: SLOPE, lift: 0.06, plan })));
/** The cobbled lanes and yards of the old quarter inside the outer walls, under its houses. The map's satellite picture is too coarse for them and shows the red of the roofs on the street. */
GROUNDS.unshift({ m: "stone-cobbles #a9a297", lift: 0.05, plan: [[-9, -88], [-4, -100], [6, -112], [12, -136], [24, -146], [42, -160], [42, -196], [80, -200], [130, -180], [150, -142], [150, -92], [139, -54], [134, -4], [97.5, 1], [92, -18], [78, -26], [66, -28], [44, -43], [26, -52], [16, -67], [4, -76]] });
