// England's laser scan from the air, which the Environment Agency shares under the Open Government Licence: how high each square meter stands, with and without buildings.
// Any town in England can use it. Give its file in `cities/` a `box`, and take the functions below, as `gb-liverpool.mjs` does.
import { inflateSync } from "node:zlib";
import sharp from "sharp";
import { METERS } from "./geo.mjs";
import { getBytes } from "./net.mjs";
import { filesIn } from "./poland.mjs";
import { fitRoofs } from "./prague.mjs";

export const EA = { name: "Environment Agency, LIDAR Composite 1 m (2022), edited by OpenCities", license: "OGL-UK-3.0", url: "https://environment.data.gov.uk/survey", notice: "© Environment Agency copyright and/or database right 2022. All rights reserved." };
const EMPTY = -32768, TILE = 5000, YEAR = 2022;

/** Each file is a square of 5 km, named after its southwest corner on the National Grid. `last` is where the laser's last echo came from, which is the roof and not the leaves over it, `first` is the top of whatever stands there, and `ground` has buildings and trees taken off. */
const LAYERS = { ground: "lidar_composite_dtm", last: "lidar_composite_last_return_dsm", first: "lidar_composite_first_return_dsm" };
const fileOf = (layer, name) => `https://environment.data.gov.uk/tiles/collections/survey/${LAYERS[layer]}/${YEAR}/1/${name}`;

/** The name of the 5 km square that holds a spot on the National Grid, such as SJ3090. */
export function squareOf(east, north) {
  const e = Math.floor(east / 100000), n = Math.floor(north / 100000), letter = (k) => String.fromCharCode(65 + k + (k > 7 ? 1 : 0)), two = (v) => String(Math.floor((v % 100000) / TILE) * 5).padStart(2, "0");
  return letter(19 - n - ((19 - n) % 5) + Math.floor((e + 10) / 5)) + letter((((19 - n) * 5) % 25) + (e % 5)) + two(east) + two(north);
}

/** Meters east and north on the National Grid, from latitude and longitude on its own old model of the Earth. */
export function toGrid(lat, lon) {
  const A = 6377563.396, B = 6356256.909, F0 = 0.9996012717, E2 = 1 - B ** 2 / A ** 2, N = (A - B) / (A + B), rad = Math.PI / 180, p = lat * rad, p0 = 49 * rad, d = (lon + 2) * rad;
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, v = (A * F0) / Math.sqrt(1 - E2 * s * s), r = (v * (1 - E2)) / (1 - E2 * s * s), h = v / r - 1;
  const M = B * F0 * ((1 + N + 1.25 * N ** 2 + 1.25 * N ** 3) * (p - p0) - (3 * N + 3 * N ** 2 + 2.625 * N ** 3) * Math.sin(p - p0) * Math.cos(p + p0) + 1.875 * (N ** 2 + N ** 3) * Math.sin(2 * (p - p0)) * Math.cos(2 * (p + p0)) - (35 / 24) * N ** 3 * Math.sin(3 * (p - p0)) * Math.cos(3 * (p + p0)));
  return [
    400000 + v * c * d + (v / 6) * c ** 3 * (v / r - t) * d ** 3 + (v / 120) * c ** 5 * (5 - 18 * t + t ** 2 + 14 * h - 58 * t * h) * d ** 5,
    -100000 + M + (v / 2) * s * c * d ** 2 + (v / 24) * s * c ** 3 * (5 - t + 9 * h) * d ** 4 + (v / 720) * s * c ** 5 * (61 - 58 * t + t ** 2) * d ** 6,
  ];
}

/** How far the old model of the Earth is from today's, in arc seconds, by Ordnance Survey's OSTN15. A plain formula would be up to 5 m off. The file is a picture with a layer for latitude and one for longitude, in squares of 256. */
async function shifts() {
  const b = await getBytes("https://cdn.proj.org/uk_os_OSTN15_NTv2_OSGBtoETRS.tif"), W = 661, H = 1441, S = 256, tags = new Map();
  if (b.readUInt16LE(0) !== 0x4949) throw new Error("Ordnance Survey's grid came back in another form.");
  for (let i = 0, at = b.readUInt32LE(4), count = b.readUInt16LE(at); i < count; i++) { const k = at + 2 + i * 12; tags.set(b.readUInt16LE(k), [b.readUInt32LE(k + 4), b.readUInt32LE(k + 8)]); }
  const list = (tag) => { const [n, at] = tags.get(tag); return Array.from({ length: n }, (_, i) => b.readUInt32LE(at + i * 4)); }, starts = list(324), sizes = list(325), across = Math.ceil(W / S), down = Math.ceil(H / S);
  return [0, 1].map((layer) => {
    const out = new Float32Array(W * H);
    for (let q = 0; q < across * down; q++) {
      const k = layer * across * down + q, raw = inflateSync(b.subarray(starts[k], starts[k] + sizes[k])), x0 = (q % across) * S, y0 = Math.floor(q / across) * S, four = Buffer.alloc(4);
      for (let y = 0; y < S && y0 + y < H; y++) {
        // Each row holds the first byte of every number, then the second and so on, and each byte is the change from the one before it.
        const row = raw.subarray(y * S * 4, (y + 1) * S * 4);
        for (let i = 1; i < row.length; i++) row[i] = (row[i] + row[i - 1]) & 255;
        for (let x = 0; x < S && x0 + x < W; x++) { for (let i = 0; i < 4; i++) four[i] = row[i * S + x]; out[(y0 + y) * W + x0 + x] = four.readFloatBE(0); }
      }
    }
    return (lat, lon) => {
      const c = (lon + 9) * 60, r = (61 - lat) * 120, i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, k = j * W + i;
      return (out[k] * (1 - u) + out[k + 1] * u) * (1 - v) + (out[k + W] * (1 - u) + out[k + W + 1] * u) * v;
    };
  });
}

/** Turns today's latitude and longitude into meters on the National Grid, to within a few centimeters. */
export async function gridder() {
  const [north, east] = await shifts();
  return (lat, lon) => {
    let a = lat, o = lon;
    for (let i = 0; i < 3; i++) [a, o] = [lat - north(a, o) / 3600, lon - east(a, o) / 3600];
    return toGrid(a, o);
  };
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const isZip = (b) => { try { return filesIn(b).some((f) => /\.tiff?$/i.test(f.name)); } catch { return false; } };
/** One file's heights in decimeters above the sea, row by row from the northwest, or null when there is none. The server often cuts a file off, and now and then says that one doesn't exist when it does, so it is asked a few times. */
async function readTile(layer, name) {
  let zip;
  for (let i = 0; !zip; i++) {
    try { zip = await getBytes(fileOf(layer, name), { timeout: 600_000, tries: 8, whole: isZip }); }
    catch (e) { if (!/answered 404/.test(e.message)) throw e; if (i === 3) return null; await pause(15_000 * (i + 1)); }
  }
  const tif = filesIn(zip).find((f) => /\.tiff?$/i.test(f.name));
  const { data, info } = await sharp(tif.read()).toColourspace("b-w").raw({ depth: "float" }).toBuffer({ resolveWithObject: true });
  if (info.width !== TILE || info.height !== TILE || info.channels !== 1) throw new Error("The Environment Agency's heights came back in another form.");
  const up = new Float32Array(data.buffer, data.byteOffset, TILE * TILE), out = new Int16Array(TILE * TILE).fill(EMPTY);
  for (let k = 0; k < out.length; k++) if (up[k] > -50 && up[k] < 1400) out[k] = Math.round(up[k] * 10);
  return out;
}

/** Heights in decimeters above the sea on a square grid around a center, a spot every `cell` meters, row by row from the northwest. Squares that lie wholly at sea don't exist, and stay empty. */
async function heights(layer, center, half, cell) {
  const n = Math.round((2 * half) / cell), out = new Int16Array(n * n).fill(EMPTY), grid = await gridder(), kx = METERS * Math.cos((center[0] * Math.PI) / 180);
  // The two grids are turned against each other by a degree or so, and hardly curved over 200 m, so only every 200 m is worked out in full.
  const STEP = Math.round(200 / cell), wide = Math.ceil(n / STEP) + 1, knots = Array.from({ length: wide * wide }, (_, k) => grid(center[0] + (half - (Math.floor(k / wide) * STEP + 0.5) * cell) / METERS, center[1] + (((k % wide) * STEP + 0.5) * cell - half) / kx));
  const wanted = new Map(), corners = new Map();
  for (let j = 0; j + 1 < wide; j++) for (let i = 0; i + 1 < wide; i++) { const k = j * wide + i; for (const q of [k, k + 1, k + wide, k + wide + 1]) { const name = squareOf(...knots[q]); if (!wanted.has(name)) { wanted.set(name, new Set()); corners.set(name, knots[q].map((v) => Math.floor(v / TILE) * TILE)); } wanted.get(name).add(k); } }
  const queue = [...wanted];
  await Promise.all([0, 1, 2].map(async () => {
    for (let job; (job = queue.pop()); ) {
      const [name, blocks] = job, up = await readTile(layer, name);
      if (!up) continue;
      const [e0, f0] = corners.get(name);
      for (const k of blocks) {
        const [a, b, c, d] = [k, k + 1, k + wide, k + wide + 1].map((q) => knots[q]), top = Math.floor(k / wide) * STEP, left = (k % wide) * STEP;
        for (let r = top; r < Math.min(n, top + STEP); r++) for (let q = left; q < Math.min(n, left + STEP); q++) {
          const u = (q - left) / STEP, v = (r - top) / STEP, at = (m) => (a[m] * (1 - u) + b[m] * u) * (1 - v) + (c[m] * (1 - u) + d[m] * u) * v, e = Math.floor(at(0)) - e0, f = Math.floor(at(1)) - f0;
          if (e >= 0 && e < TILE && f >= 0 && f < TILE) out[r * n + q] = up[(TILE - 1 - f) * TILE + e];
        }
      }
    }
  }));
  return { up: out, n, half, cell };
}

/** The last grids at 1 m, because roofs and trees are read from the same ones. */
const kept = new Map();
const once = (layer, center, half) => { const key = `${layer} ${center} ${half}`; if (!kept.has(key)) kept.set(key, heights(layer, center, half, 1)); return kept.get(key); };

const around = ([s, w, n, e]) => ({ center: [(s + n) / 2, (w + e) / 2], half: Math.ceil(((n - s) * METERS) / 2) });

/** The bare ground, for `ground` in a city's file: the middle of nine spots, or undefined where the survey has nothing. */
export async function englandGround(box, say = () => {}) {
  say("Reading bare ground from the Environment Agency's laser scan...");
  const { center, half } = around(box), CELL = 4, reach = half + 40, { up, n } = await heights("ground", center, reach, CELL), kx = METERS * Math.cos((center[0] * Math.PI) / 180);
  return (lat, lon) => {
    const c = Math.floor(((lon - center[1]) * kx + reach) / CELL), r = Math.floor((reach - (lat - center[0]) * METERS) / CELL), seen = [];
    for (let j = Math.max(0, r - 1); j <= Math.min(n - 1, r + 1); j++) for (let i = Math.max(0, c - 1); i <= Math.min(n - 1, c + 1); i++) if (up[j * n + i] !== EMPTY) seen.push(up[j * n + i]);
    return seen.length ? seen.sort((a, b) => a - b)[seen.length >> 1] / 10 : undefined;
  };
}

/** What stands above the ground on a square meter grid around a center, in decimeters, for the roofs here and for a script that shapes one landmark. `layer` is "last" or "first". */
export async function above(layer, center, half) {
  const [ground, all] = await Promise.all([once("ground", center, half), once(layer, center, half)]), up = new Int16Array(all.up.length).fill(EMPTY);
  // Written out, because `from` makes a list of 150 million numbers first.
  for (let k = 0; k < up.length; k++) if (all.up[k] !== EMPTY && ground.up[k] !== EMPTY) up[k] = Math.max(0, all.up[k] - ground.up[k]);
  return { up, n: all.n, half };
}

/** Every roof's gutter, ridge and shape, for `roofs` in a city's file. The scan has no colors, so roofs keep the ones of the city's style. */
export async function englandRoofs(buildings, box, { center, drawn = [], say = () => {} } = {}) {
  say("Reading roofs from the Environment Agency's laser scan...");
  return fitRoofs(buildings, { ...(await above("last", center, around(box).half)), center, drawn, say, paint: () => "", whose: "laser scan", newer: true, stepped: true });
}

/** Trees at the tops of their crowns, for `trees.read` in a city's file. The laser goes through a crown and not through a roof, so a spot counts as leaves where its first echo is well above its last. `most` trees stay, fewer of them farther from the center. */
export async function englandTrees(box, { most = 38000 } = {}) {
  const { center, half } = around(box), { up, n } = await above("first", center, half), last = (await above("last", center, half)).up, kx = METERS * Math.cos((center[0] * Math.PI) / 180), tops = [];
  const roll = (k) => { const x = Math.sin((k % 100003) * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let r = 3; r + 3 < n; r++) for (let c = 3; c + 3 < n; c++) {
    const k = r * n + c, v = up[k];
    if (v < 35 || v > 350) continue;
    let top = true, leaves = 0, low = v;
    for (let j = -3; j <= 3 && top; j++) for (let i = -3; i <= 3; i++) { const q = k + j * n + i, o = up[q]; if (o > v || (o === v && (j < 0 || (!j && i < 0)))) { top = false; break; } if (o !== EMPTY && o < low) low = o; if (Math.abs(i) < 3 && Math.abs(j) < 3 && o !== EMPTY && last[q] !== EMPTY && o > 20 && o - last[q] > 12) leaves++; }
    // Along the edge of a roof the two echoes differ too, but only in a line. Over a river at high tide they differ everywhere, but the water is flat: 80,000 such spots on the Mersey.
    if (top && leaves >= 9 && v - low >= 10) tops.push({ x: c + 0.5 - half, y: half - r - 0.5, tall: Math.min(28, v / 10), lot: roll(k) });
  }
  const share = (t, by) => Math.min(1, by * (1.25 - Math.min(1, Math.hypot(t.x, t.y) / half)));
  let by = 4;
  while (by > 0.02 && tops.reduce((s, t) => s + share(t, by), 0) > most) by *= 0.95;
  return tops.filter((t) => t.lot < share(t, by)).map(({ x, y, tall }) => ({ lat: center[0] + y / METERS, lon: center[1] + x / kx, tall, scanned: true }));
}
