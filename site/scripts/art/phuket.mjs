// Three landmarks of Phuket, drawn in code: the Big Buddha, the chedi of Wat Chalong, and the lighthouse on Promthep Cape.
// Their heights and the Buddha's width are published (see `notes`), and where they stand comes from OpenStreetMap. Everything else is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/phuket.mjs places/th/phuket GITHUB_USERNAME [buddha|chedi|lighthouse]
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { curve, egg, hypot, join, lighten, max, mesh, min, rod, sin, step } from "./sculpt.mjs";
import { glb, rect, round, shape } from "./tools.mjs";

const { abs, atan2, cos, PI } = Math;

/** The Big Buddha sits cross-legged on lotus petals, with the right hand over the knee. Meters, facing +z, from the seat up. */
const SEAT = 13, FIGURE = 45 - SEAT;
const wide = curve([[0, 7.6], [3, 7.2], [6, 6.6], [10, 7.9], [13, 8.9], [15, 8.2], [16.6, 5], [17.6, 3], [18.4, 2.6]]), deep = curve([[0, 5], [5, 4.3], [10, 4.7], [14, 4.5], [16, 3.4], [18.4, 2.5]]);
const buddha = (x, y, z) => {
  const s = abs(x), w = wide(y), d = deep(y);
  // The robe leaves the right shoulder bare, and its folds run down from the left one.
  const fold = step(-3.5, -1.5, x + (y - 10) * 0.45) * step(1.5, 4, y) * step(17, 15, y) * step(0, 2, z);
  let body = max((hypot(x / w, z / d) - 1) * min(w, d) * 0.8, -y, y - 18.2) + 0.13 * fold * sin(atan2(x - 7, 19 - y) * 34);
  // Folded legs, with the knees far apart.
  let legs = join(rod(s, y, z, [4, 3, -1], [9.9, 2.5, 3.6], 3, 2.4), rod(x, y, z, [9.6, 2.1, 4.2], [-4.5, 3.1, 7], 2.1, 1.5), 1);
  legs = join(legs, rod(x, y, z, [-9.6, 1.9, 4.2], [4.5, 1.5, 7.2], 1.9, 1.4), 0.6);
  body = join(body, max(legs, -y), 0.8);
  let right = join(rod(x, y, z, [-7.7, 13.6, 0], [-9.2, 8.2, 0], 2.2, 1.8), rod(x, y, z, [-9.3, 8.2, 0], [-9.5, 5, 5], 1.6, 1.05), 0.6);
  for (let i = 0; i < 4; i++) right = join(right, rod(x, y, z, [-10.4 + i * 0.62, 4.9, 5.8], [-10.4 + i * 0.62, 1.7, 7.1], 0.42, 0.3), 0.2);
  let left = join(rod(x, y, z, [7.7, 13.6, 0], [9.1, 8, 0.4], 2.3, 2), rod(x, y, z, [9.2, 8, 0.4], [2.4, 5.4, 5.6], 1.7, 1), 0.6);
  left = join(left, egg(x + 0.2, y - 5.2, z - 6.1, 3, 0.7, 1.3), 0.4);
  body = join(body, min(right, left), 1.8);
  let head = join(egg(x, y - 22.2, z - 0.4, 4.3, 5.2, 4.5), rod(x, y, z, [0, 16.5, 0], [0, 19, 0.2], 2.6), 0.8);
  // Long ears, a nose, closed eyes and lips.
  head = min(head, egg(s - 4.45, y - 21, z + 0.2, 0.5, 3.3, 1.05));
  head = join(head, rod(x, y, z, [0, 23.4, 4.4], [0, 21.5, 4.85], 0.35, 0.7), 0.5);
  head = join(head, egg(s - 1.75, y - 23, z - 4.1, 1.15, 0.42, 0.55), 0.15);
  head = join(head, egg(x, y - 19.9, z - 4.35, 1.25, 0.34, 0.5), 0.15);
  return join(body, head, 0.4);
};
/** Rows of curls cover the head and the topknot, which ends in a smooth bud. */
const hair = (x, y, z) => {
  const a = atan2(x, z), curls = 0.2 * abs(sin(a * 12) * sin(y * 2.6));
  let cap = max(egg(x, y - 22.7, z + 0.1, 4.75, 5.2, 4.85), 23.4 + 1.6 * step(1, 4.6, z) - y - 5 * step(1, -2.5, z)) - curls;
  cap = join(cap, egg(x, y - 27.6, z + 0.1, 2.7, 2.2, 2.7) - curls, 0.4);
  return join(cap, max(rod(x, y, z, [0, 29.2, 0], [0, FIGURE - 0.35, 0], 1.5, 0.3), y - FIGURE), 0.4);
};

const MARBLE = "stone #e9e8e3", PLINTH = "ashlar #dcd9d1";
async function drawBuddha() {
  const g = shape(), normals = new Map();
  const solid = (x, y, z) => min(buddha(x, y, z), hair(x, y, z));
  const m = mesh(solid, [-13.5, -0.6, -7, 13.5, 33, 11], 0.3, 0.1), light = await lighten({ ...m, name: "marble", color: Array.from({ length: m.position.length / 3 }, () => [1, 1, 1]) }, 0.03);
  const pos = [], nor = [];
  for (const i of light.index) for (let k = 0; k < 3; k++) { pos.push(light.position[i * 3 + k] + (k === 1 ? SEAT : k === 2 ? -1.5 : 0)); nor.push(light.normal[i * 3 + k]); }
  g.sets.set(MARBLE, pos); normals.set(MARBLE, nor);
  // A round hall under two rings of lotus petals.
  g.skin(PLINTH, [round(12, -2, 48), round(12, 6, 48), round(12.4, 6.2, 48), round(12.4, 7, 48), round(11, 7, 48)]);
  const petals = "stone #e4e2dc";
  g.skin(petals, [round(10.6, 7, 48), round(10.8, 10, 48), round(11.4, SEAT, 48)]);
  for (const [n, low, high, out, shift] of [[20, 7, 10.6, 1.4, 0], [20, 9.8, SEAT + 0.3, 1.3, 0.5]]) for (let i = 0; i < n; i++) {
    const a = ((i + shift) / n) * 2 * PI, r = 10.7, half = (PI / n) * 0.97;
    const at = (t, u) => { const h = low + (high - low) * t, w = half * (t < 0.6 ? 1 : 1 - ((t - 0.6) / 0.4) ** 1.7), b = a + u * w, k = r + out * sin(PI * min(1, t * 0.75 + 0.15)) * (1 - 0.45 * u * u); return [k * cos(b), h, -k * sin(b)]; };
    const T = [0, 0.2, 0.4, 0.6, 0.75, 0.9, 1], U = [-1, -0.5, 0, 0.5, 1];
    for (let p = 0; p + 1 < T.length; p++) for (let q = 0; q + 1 < U.length; q++) g.quad(petals, at(T[p], U[q]), at(T[p], U[q + 1]), at(T[p + 1], U[q + 1]), at(T[p + 1], U[q]));
  }
  return { g, normals };
}

const GOLD = "gold #c79a3a", CREAM = "paint #dfcab4", RED = "paint #8e3a2c";
/** A small gilded chedi, `h` meters tall on a square foot. */
function spire(g, x, z, y, h, w) {
  g.skin(GOLD, [[0, 1], [0.06, 1], [0.06, 0.82], [0.2, 0.78], [0.22, 0.95], [0.27, 0.72], [0.36, 0.55], [0.4, 0.62], [0.5, 0.36], [0.6, 0.2], [0.78, 0.09], [1, 0.01]].map(([t, k]) => rect(x, z, w * k, w * k, y + h * t)), { base: true });
}
/** Wat Chalong's chedi: a hall of two floors, a white shrine with an arch on each side, and a tall gilded spire. */
function drawChedi() {
  const g = shape(), H = 60, W = 18, ROOF = 17.5;
  g.box("stone #cfc7ba", 0, 0, W + 5, W + 5, -1.5, 1);
  g.box(CREAM, 0, 0, W, W, 1, ROOF - 0.3);
  for (const [y0, y1, more, m] of [[1, 2, 0.8, GOLD], [8.4, 9, 1.4, RED], [9, 9.5, 0.9, GOLD], [15.4, 16, 0.9, GOLD], [16, 16.8, 2, RED], [16.8, ROOF, 2.8, GOLD]]) g.box(m, 0, 0, W + more, W + more, y0, y1);
  // Four sides alike: gilded columns, and windows under pointed frames.
  const side = (k, x, y, out) => { const a = (k * PI) / 2, c = cos(a), s = Math.sin(a), z = W / 2 + out; return [x * c + z * s, y, z * c - x * s]; };
  const slab = (m, k, x, w, y0, y1, out) => { const p = (i, y, o) => side(k, x + (i * w) / 2, y, o); g.quad(m, p(-1, y0, out), p(1, y0, out), p(1, y1, out), p(-1, y1, out)); g.quad(m, p(1, y0, out), p(1, y0, 0), p(1, y1, 0), p(1, y1, out)); g.quad(m, p(-1, y0, 0), p(-1, y0, out), p(-1, y1, out), p(-1, y1, 0)); g.quad(m, p(-1, y1, out), p(1, y1, out), p(1, y1, 0), p(-1, y1, 0)); };
  for (let k = 0; k < 4; k++) for (const [low, high] of [[2, 8.4], [9.5, 15.4]]) {
    for (let i = 0; i <= 7; i++) slab(GOLD, k, -W / 2 + 0.5 + (i * (W - 1)) / 7, 0.55, low, high, 0.3);
    for (let i = 0; i < 7; i++) {
      const x = -W / 2 + 0.5 + ((i + 0.5) * (W - 1)) / 7, top = high - 2.3;
      slab(GOLD, k, x, 1.7, low + 0.9, top, 0.2); slab("glass #3a2a24", k, x, 0.95, low + 1.3, top - 0.1, 0.26);
      g.tri(GOLD, side(k, x - 1, top, 0.24), side(k, x + 1, top, 0.24), side(k, x, high - 0.35, 0.24));
    }
  }
  // A railing with lamps around the terrace.
  for (let k = 0; k < 4; k++) {
    g.bar(RED, side(k, -W / 2 - 1, ROOF + 1.1, 1), side(k, W / 2 + 1, ROOF + 1.1, 1), 0.25);
    for (let i = 0; i <= 16; i++) { const x = -W / 2 - 1 + (i * (W + 2)) / 16; g.bar(GOLD, side(k, x, ROOF, 1), side(k, x, ROOF + 1.1, 1), 0.22); if (i % 4 === 0) g.bar(GOLD, side(k, x, ROOF + 1.1, 1), side(k, x, ROOF + 2.2, 1), 0.16); }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) spire(g, x * (W / 2 + 1), z * (W / 2 + 1), 0, 13, 3.6);
  for (let k = 0; k < 4; k++) { const [x, , z] = side(k, 0, 0, 1.6); spire(g, x, z, 0, 14, 4); }
  // The shrine.
  const S = 8.4, B = ROOF;
  g.box(GOLD, 0, 0, S + 2, S + 2, B, B + 1.2);
  g.box("paint #e9e4da", 0, 0, S, S, B + 1.2, B + 9);
  g.box(GOLD, 0, 0, S + 0.8, S + 0.8, B + 8.6, B + 9.4);
  for (let k = 0; k < 4; k++) {
    const p = (x, y, o) => side(k, x, y, o - W / 2 + S / 2), arch = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI; return [-1.9 * cos(a), B + 5.6 + 2 * Math.sin(a)]; });
    for (const x of [-2.5, 2.5]) g.skin(GOLD, [B + 1.2, B + 5.8].map((y) => [p(x - 0.45, y, 1.5), p(x + 0.45, y, 1.5), p(x + 0.45, y, 0), p(x - 0.45, y, 0)]), { base: true });
    for (let i = 0; i < 12; i++) { const [a, b] = [arch[i], arch[i + 1]], big = ([x, y]) => [x * 1.55, B + 5.6 + (y - B - 5.6) * 1.75]; const [c, d] = [big(a), big(b)]; g.quad(GOLD, p(a[0], a[1], 1.5), p(b[0], b[1], 1.5), p(d[0], d[1], 1.5), p(c[0], c[1], 1.5)); g.quad(GOLD, p(c[0], c[1], 1.5), p(d[0], d[1], 1.5), p(d[0], d[1], 0), p(c[0], c[1], 0)); g.quad(RED, p(b[0], b[1], 1.5), p(a[0], a[1], 1.5), p(a[0], a[1], 0), p(b[0], b[1], 0)); }
    g.quad(RED, p(-1.9, B + 1.2, 0.06), p(1.9, B + 1.2, 0.06), p(1.9, B + 5.6, 0.06), p(-1.9, B + 5.6, 0.06));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) spire(g, (x * S) / 2, (z * S) / 2, B + 9, 5, 1.5);
  // Stepped tiers, the long bell and the needle.
  for (const [i, w] of [7.8, 7.1, 6.5, 6.1].entries()) { g.box(i % 2 ? RED : GOLD, 0, 0, w, w, B + 9 + i * 1.5, B + 9.9 + i * 1.5); g.box(GOLD, 0, 0, w - 0.5, w - 0.5, B + 9.9 + i * 1.5, B + 10.5 + i * 1.5); }
  // Its corners are cut in twice, as on most Thai chedis.
  const notched = (w, y) => { const a = w / 2, b = a * 0.8, c = a * 0.6; const q = [[a, -c], [a, c], [b, c], [b, b], [c, b], [c, a]]; return [0, 1, 2, 3].flatMap((k) => q.map(([x, z]) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, y, -z]; })); };
  g.skin("gold #c4a068", [[B + 15, 6.6], [B + 16.5, 6.4], [B + 20, 5.6], [B + 25, 4.1], [B + 30, 2.8], [B + 33.6, 2.1]].map(([y, w]) => notched(w, y)));
  g.skin(GOLD, [[B + 33.6, 2.7], [B + 34.4, 2.7], [B + 34.6, 1.8], [B + 36, 1.4], [B + 38, 0.8], [H - 1.6, 0.35], [H - 1.4, 0.75], [H - 0.8, 0.75], [H, 0.05]].map(([y, w]) => round(w / 2, y, 16)), { base: true });
  return { g };
}

/** The lighthouse: a gray tower with a gilded crown, on a hall with sloping glass and splayed concrete legs. */
function drawLighthouse() {
  const g = shape(), gray = "concrete #8d8f90", tile = "stone #a3a8a8", dark = "glass #262c30", black = "stone #2a2b2d";
  // The hall is longer than it is wide, with round steps at the front.
  g.box(black, 0, -1.5, 10.4, 11.6, -1.5, 1.6);
  for (let i = 0; i < 4; i++) g.skin(black, [i ? i * 0.4 : -1.5, 0.4 + i * 0.4].map((y) => round(5.2 - i * 0.5, y, 40, 0, 4 - i * 0.2)), { base: true });
  g.skin(dark, [rect(0, -1, 7.6, 11.4, 1.6), rect(0, -1, 6.6, 9.8, 6.2)]);
  g.skin(gray, [rect(0, -1, 7.8, 12, 6), rect(0, -1, 7, 11, 8.6), rect(0, -1, 4.8, 6, 10.4)], { base: true });
  g.box(black, 0, 5, 6, 0.5, 6.4, 8);
  for (const x of [-1, 1]) for (const z of [-6, -2.7, 0.6, 3.9]) { g.bar(gray, [x * 3.7, 7.6, z], [x * 5, 3.6, z], 0.6, 1); g.bar(gray, [x * 5, 3.9, z], [x * 5.1, -1.5, z], 0.6, 0.8); }
  g.skin(tile, [[9.6, 2.35], [15.2, 1.6]].map(([y, r]) => round(r, y, 8)), { base: true });
  g.skin("gold #c99a35", [[15.2, 1.75], [15.6, 1.75], [15.7, 1.45], [16.4, 1.4], [16.5, 1.7], [16.9, 1.7]].map(([y, r]) => round(r, y, 24)), { base: true });
  g.skin("lamp #f3ecd0", [round(0.62, 16.9, 20), round(0.62, 18.1, 20)]);
  g.skin(tile, [round(0.75, 18.1, 20), round(0.6, 18.35, 20)], { base: true });
  for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2, x = 1.25 * cos(a), z = 1.25 * Math.sin(a); g.skin("gold #c99a35", [[16.9, 0.1], [17.6, 0.1], [17.8, 0.32], [18.2, 0.3], [19, 0.02]].map(([y, r]) => round(r, y, 8, x, z)), { base: true }); }
  return { g };
}

const PHOTOS = "Drawn in code by site/scripts/art/phuket.mjs.", REST = "The rest of the shape and the colors are estimated from openly licensed photos on Wikimedia Commons.";
/** `facing` is the compass direction of the front. */
const ALL = {
  buddha: { draw: drawBuddha, facing: 90, o: { id: "big-buddha", name: "Big Buddha", building: "w242673270", at: [7.82773, 98.31281], source: "https://www.openstreetmap.org/way/242673270", notes: `${PHOTOS} The height of 45 m and the width of 25.45 m are from https://en.wikipedia.org/wiki/Phuket_Big_Buddha. ${REST}` } },
  chedi: { draw: drawChedi, facing: 114, o: { id: "wat-chalong-chedi", name: "Wat Chalong", building: "w242673273", at: [7.846415, 98.337852], source: "https://www.openstreetmap.org/way/242673273", notes: `${PHOTOS} The height of 60 m is from https://phuket101.net/wat-chalong. ${REST}` } },
  lighthouse: { draw: drawLighthouse, facing: 90, o: { id: "promthep-lighthouse", name: "Promthep Cape Lighthouse", building: "w488226202", at: [7.761978, 98.305625], source: "https://www.openstreetmap.org/way/488226202", notes: `${PHOTOS} The height of 19 m and the 9 m base are from https://www.phuket101.net/promThep-cape/. ${REST}` } },
};

const [folder, by, only] = process.argv.slice(2);
if (!folder || !by) throw new Error("Give the place's folder and your GitHub username.");
const out = mkdtempSync(path(tmpdir(), "phuket-"));
try {
  for (const [name, { draw, facing, o }] of Object.entries(ALL)) {
    if (only && only !== name) continue;
    const { g, normals } = await draw(), file = path(out, `${name}.glb`);
    writeFileSync(file, glb({ sets: g.sets, normals }));
    if (folder === "--test") { writeFileSync(path(by, `${name}.glb`), glb({ sets: g.sets, normals })); console.log(name, [...g.sets.values()].reduce((n, p) => n + p.length / 9, 0), "triangles"); continue; }
    // The front is drawn toward the south.
    await addLandmark(folder, file, { ...o, by, turn: facing - 180, credit: "OpenStreetMap contributors", license: "ODbL-1.0" }, console.log);
  }
} finally { rmSync(out, { recursive: true }); }
