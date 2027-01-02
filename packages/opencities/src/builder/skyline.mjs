// The mountains someone sees from a city but that stand far past its map, such as Mount Rainier from Seattle: at their real direction, distance and height, with a satellite's colors.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { addSources } from "./backdrop.mjs";
import { roomIn } from "../check.mjs";
import { zeroOf } from "../engine/sea.mjs";
import { cacheDir, getBytes } from "./net.mjs";
import { clearDays, sentinelCredit, sentinelSmall, squareOf, utm } from "./sentinel.mjs";

/** How the country is cut up around the center: this many directions, and squares that each are a little wider than the one before. */
export const TURNS = 1800, GROWS = 1.02;
const EARTH = 6371000, RAD = Math.PI / 180, REACH = 170_000;
/** How far the curve of the earth lowers what is `d` meters away. The air bends the light and gives an eighth of it back. */
export const sunk = (d) => (d * d * 0.87) / (2 * EARTH);
/** The heights that people look from, in meters over the city. */
const EYES = [30, 300, 1500];

/** How far the edge of a square around the center is in a direction, when half its side is 1. 0 is north and turns grow clockwise. */
export const edgeAt = (turn) => { const a = (turn / TURNS) * 2 * Math.PI; return 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); };

/** The latitude and longitude of what is `d` meters away from a spot in direction `a`, in radians clockwise from north. */
export function away([lat, lon], a, d) {
  const p = lat * RAD, t = d / EARTH, q = Math.asin(Math.sin(p) * Math.cos(t) + Math.cos(p) * Math.sin(t) * Math.cos(a));
  return [q / RAD, lon + Math.atan2(Math.sin(a) * Math.sin(t) * Math.cos(p), Math.cos(t) - Math.sin(p) * Math.sin(q)) / RAD];
}

/** Reads the world's terrain tiles, finer near the city than far from it. */
function terrain() {
  const tiles = new Map();
  const spot = ([lat, lon], z) => { const n = 2 ** z * 256; return [(((lon + 540) % 360) / 360) * n - 0.5, ((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * n - 0.5]; };
  const name = (z, x, y) => `${z}/${Math.floor(x / 256)}/${Math.floor(y / 256)}`;
  const read = (z, x, y) => { const t = tiles.get(name(z, x, y)); return t[(y & 255) * 256 + (x & 255)]; };
  return {
    /** Every spot is [latitude and longitude, zoom]. */
    async want(spots) {
      const queue = new Set();
      for (const [at, z] of spots) { const [x, y] = spot(at, z).map(Math.floor); for (const i of [0, 1]) for (const j of [0, 1]) { const n = name(z, x + i, y + j); if (!tiles.has(n)) queue.add(n); } }
      const left = [...queue];
      await Promise.all(Array.from({ length: 12 }, async () => {
        for (let n; (n = left.pop()); ) {
          const b = await sharp(await getBytes(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${n}.png`)).removeAlpha().raw().toBuffer();
          tiles.set(n, Float32Array.from({ length: 65536 }, (_, k) => b[k * 3] * 256 + b[k * 3 + 1] + b[k * 3 + 2] / 256 - 32768));
        }
      }));
    },
    at(where, z) {
      const [x, y] = spot(where, z), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      return (read(z, i, j) * (1 - u) + read(z, i + 1, j) * u) * (1 - v) + (read(z, i, j + 1) * (1 - u) + read(z, i + 1, j + 1) * u) * v;
    },
  };
}
const zoomAt = (d) => (d < 15_000 ? 12 : d < 45_000 ? 11 : 10);

/** Which squares of the grid someone could see: high enough to stand out, and not behind something nearer. `up` holds meters over the city's zero, already lowered by the curve of the earth, direction by direction. `base` is how high the city itself lies over that zero. */
export function inSight(up, rings, far, { turns = TURNS, base = 0 } = {}) {
  const seen = new Uint8Array(turns * rings);
  for (let a = 0; a < turns; a++) {
    const best = EYES.map(() => -Infinity);
    for (let k = 0; k < rings; k++) {
      const n = a * rings + k, d = far(a, k), v = up[n], high = v > 5;
      EYES.forEach((eye, e) => {
        const t = (v - base - eye) / d;
        // People also stand off to the side, so near hills hide a little less than they do from the middle.
        if (high && t > best[e] - 0.003 - 450 / d) seen[n] = 1;
        best[e] = Math.max(best[e], t);
      });
    }
    // Between near ridges nothing is left out, or someone off to the side would see the sky through the gap.
    let last = -1;
    for (let k = 0; k < rings && far(a, k) < 25_000; k++) if (seen[a * rings + k]) { for (let j = last + 1; last >= 0 && j < k; j++) seen[a * rings + j] = 1; last = k; }
  }
  return seen;
}

/** Leaves out what stands alone: a hill so small that it is only a speck on the horizon, and wrong heights. `least` is in steps of the grid. */
function noSpecks(seen, rings, turns, least = 60) {
  const mark = new Uint8Array(seen.length);
  for (let s = 0; s < seen.length; s++) {
    if (!seen[s] || mark[s]) continue;
    const patch = [s]; mark[s] = 1;
    for (let q = 0; q < patch.length; q++) {
      const a = Math.floor(patch[q] / rings), k = patch[q] % rings;
      for (const [da, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = k + dk, n = ((a + da + turns) % turns) * rings + j;
        if (j >= 0 && j < rings && seen[n] && !mark[n]) { mark[n] = 1; patch.push(n); }
      }
    }
    if (patch.length < least) for (const n of patch) seen[n] = 0;
  }
  return seen;
}

/** Heights around a city, and which of them can be seen. */
export async function skylineHeights(center, half, zero, say = () => {}, base = 0) {
  const rings = Math.min(255, Math.ceil(Math.log(REACH / half) / Math.log(GROWS)) + 1), edge = Array.from({ length: TURNS }, (_, a) => edgeAt(a) * half), far = (a, k) => edge[a] * GROWS ** k;
  const land = terrain(), wanted = [], PARTS = 5;
  // A summit can stand between two steps, so each step takes the highest ground around it, as seen from the city.
  const spots = (a, k) => { const d = far(a, k), out = []; for (let i = 0; i < PARTS; i++) { const e = d * (1 + (GROWS - 1) * (i / PARTS - 0.4)); out.push([e, away(center, (a / TURNS) * 2 * Math.PI, e)]); } return out; };
  for (let a = 0; a < TURNS; a += 2) for (let k = 0; k < rings; k++) wanted.push([spots(a, k)[2][1], zoomAt(far(a, k))]);
  await land.want(wanted);
  // The spots between the ones asked for may touch another tile.
  const rest = [];
  for (let a = 0; a < TURNS; a++) for (let k = 0; k < rings; k++) for (const [, at] of spots(a, k)) rest.push([at, zoomAt(far(a, k))]);
  await land.want(rest);
  const raw = new Float32Array(TURNS * rings);
  for (let a = 0; a < TURNS; a++) for (let k = 0; k < rings; k++) {
    const z = zoomAt(far(a, k));
    raw[a * rings + k] = Math.max(0, ...spots(a, k).map(([, at]) => land.at(at, z)));
  }
  // Single wrong heights stand far above all the ground around them.
  const up = raw.map((v, n) => {
    const a = Math.floor(n / rings), k = n % rings, around = [];
    for (const da of [-3, 0, 3]) for (const dk of [-2, 0, 2]) if ((da || dk) && k + dk >= 0 && k + dk < rings) around.push(raw[((a + da + TURNS) % TURNS) * rings + k + dk]);
    const top = Math.max(...around), d = far(a, k), step = Math.min(d * GROWS - d, d * 3 * (2 * Math.PI) / TURNS);
    return v > top + 350 + step * 1.2 ? around.sort((p, q) => p - q)[around.length >> 1] : v;
  }).map((v, n, all) => {
    // A tower or a ship's crane in the heights: something narrow on ground that is level all around it. The rougher the ground, the higher something must stand out.
    const a = Math.floor(n / rings), k = n % rings, d = far(a, k), WIDE = 700, da = (WIDE * TURNS) / (d * 2 * Math.PI), dk = Math.max(2, WIDE / (d * (GROWS - 1)));
    if (d > 45_000) return v;
    const round = [];
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) { const q = k + Math.round((j * dk) / 2); if (q >= 0 && q < rings) round.push(all[((a + Math.round((i * da) / 4) + TURNS) % TURNS) * rings + q]); }
    round.sort((p, q) => p - q);
    const most = round[Math.floor(round.length * 0.75)], uneven = most - round[Math.floor(round.length * 0.25)];
    return v > most + 30 + 4 * Math.max(0, uneven - 40) ? most : v;
  }).map((v, n) => v - zero - sunk(far(Math.floor(n / rings), n % rings)));
  const seen = noSpecks(inSight(up, rings, far, { base }), rings, TURNS);
  say(`Read ${rings} rings of heights out to ${Math.round(far(0, rings - 1) / 1000)} km.`);
  return { half, rings, up, seen, far, base };
}

/** The file: how it is cut up, then for every direction its runs of heights that can be seen, each with one more step around it that goes under the ground. */
export function packSkyline({ half, rings, up, seen, base = 0 }, exact = 12_000) {
  const keep = new Uint8Array(seen.length);
  for (let a = 0; a < TURNS; a++) for (let k = 0; k < rings; k++) if (seen[a * rings + k]) for (const da of [-1, 0, 1]) for (const dk of [-1, 0, 1]) if (k + dk >= 0 && k + dk < rings) keep[((a + da + TURNS) % TURNS) * rings + k + dk] = 1;
  const head = new DataView(new ArrayBuffer(16)), runs = [], heights = [];
  head.setUint16(0, 1, true); head.setUint16(2, TURNS, true); head.setUint16(4, rings, true); head.setInt16(6, Math.round(base), true); head.setFloat32(8, half, true); head.setFloat32(12, GROWS, true);
  const far = (a, k) => edgeAt(a) * half * GROWS ** k;
  // Nobody can tell 4 meters from 60 km away, and rounded heights pack smaller. `exact` is how far away a height still counts to the meter.
  const coarse = (d) => 2 ** Math.max(0, Math.floor(Math.log2(d / exact)));
  for (let a = 0; a < TURNS; a++) {
    const mine = [];
    for (let k = 0; k < rings; k++) if (keep[a * rings + k]) { if (mine.length && mine.at(-1)[0] + mine.at(-1)[1] === k) mine.at(-1)[1]++; else mine.push([k, 1]); const v = up[a * rings + k], much = coarse(far(a, k)); heights.push(Math.round(v / much) * much); }
    runs.push(mine.length, ...mine.flat());
  }
  // Each height is written as the change from the one before it, the low bytes first, because that packs best.
  let before = 0;
  const steps = heights.map((v) => { const s = v - before; before = v; return ((s << 1) ^ (s >> 31)) & 0xffff; });
  const body = Buffer.concat([Buffer.from(head.buffer), Buffer.from(runs), Buffer.from(steps.map((s) => s & 255)), Buffer.from(steps.map((s) => s >> 8))]);
  return { bytes: gzipSync(body, { level: 9 }), points: heights.length, keep };
}

/** The months with snow on the summits and green slopes, or with the clearest sky in the tropics. */
export const monthsAt = (lat) => (lat > 50 ? [5, 6] : lat > 38 ? [5] : lat > 30 ? [4] : lat >= 0 ? [12, 1, 2] : lat > -30 ? [7, 8] : [11, 12]);
const SMALL = 80;

/** One square of the satellite's grid, put together from its clearest days, at 80 m a pixel. Kept on disk, because cities share mountains. */
async function squareColors(square, months, say) {
  const dir = join(cacheDir, "skyline"), file = join(dir, `${square}-${months.join("-")}.png`), about = file.replace(/png$/, "json");
  if (existsSync(about)) { const info = JSON.parse(readFileSync(about, "utf8")); return info.none ? null : { ...info, rgb: await sharp(file).raw().toBuffer() }; }
  mkdirSync(dir, { recursive: true });
  const days = (await clearDays(square, months)).slice(0, 5), shots = [];
  for (const d of days) await sentinelSmall(d.name, SMALL).then((s) => shots.push({ ...s, name: d.name }), (e) => say(`${d.name} couldn't be read: ${e.message}`));
  if (!shots.length) { writeFileSync(about, JSON.stringify({ none: true })); return null; }
  const { wide, cell, west, north } = shots[0], rgb = Buffer.alloc(wide * wide * 3);
  for (let p = 0; p < wide * wide; p++) {
    // A cloud is on one day and gone on the others, so the middle day is the clear one.
    const mine = [];
    for (const s of shots) { const r = s.rgb[p * 3], g = s.rgb[p * 3 + 1], b = s.rgb[p * 3 + 2]; if (r + g + b > 0) mine.push([r + g + b, r, g, b]); }
    if (!mine.length) continue;
    mine.sort((x, y) => x[0] - y[0]);
    const m = mine[(mine.length - 1) >> 1];
    rgb[p * 3] = m[1]; rgb[p * 3 + 1] = m[2]; rgb[p * 3 + 2] = m[3];
  }
  await sharp(rgb, { raw: { width: wide, height: wide, channels: 3 } }).png({ compressionLevel: 6 }).toFile(file);
  const info = { wide, cell, west, north, zone: Number(square.match(/^\d+/)[0]), days: shots.map((s) => s.name) };
  writeFileSync(about, JSON.stringify(info));
  return { ...info, rgb };
}

/** As bright as the scene, and in its warmer colors. A satellite's ready-made picture is dark, and its woods are a cold green that no camera on the ground sees. */
const curve = Float32Array.from({ length: 256 }, (_, v) => Math.min(1, 1.02 * (v / 255) ** 0.72) * 250);
export function warm(r, g, b) {
  const c = [curve[r], curve[g], curve[b]], mean = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, leafy = Math.min(1, Math.max(0, (c[1] - Math.max(c[0], c[2])) / 12));
  // Bare desert is bright enough by itself.
  const dry = 1 - 0.16 * Math.min(1, Math.max(0, (c[0] - c[2]) / 40)) * (1 - leafy);
  return c.map((v, i) => Math.round(Math.max(0, Math.min(250, (mean + (v - mean) * (1 - 0.3 * leafy)) * (1 + [0.1, -0.02, -0.1][i] * leafy) * dry))));
}

/** Whether a pixel says nothing: the black past the edge of a picture, or a cloud that sits on tropical summits all year, where it would pass for snow. */
export const blank = (r, g, b, lat, high = 0) => r + g + b < 15 || (Math.abs(lat) < 24 && high < 4300 && Math.min(r, g, b) > 85);

/** The colors, unrolled around the city: one column for each direction, and one row for each ring, the nearest at the bottom. */
export async function skylineColors(center, { half, rings, keep, up }, size = [3600, 512], say = () => {}) {
  const [wide, high] = size, rgb = Buffer.alloc(wide * high * 3), known = new Uint8Array(wide * high), wanted = new Map(), months = monthsAt(center[0]);
  for (let x = 0; x < wide; x++) for (let y = 0; y < high; y++) {
    const turn = ((x + 0.5) / wide) * TURNS, ring = (1 - (y + 0.5) / high) * (rings - 1), a = Math.floor(turn), k = Math.floor(ring);
    if (!(keep[a * rings + k] || keep[a * rings + Math.min(rings - 1, k + 1)] || keep[((a + 1) % TURNS) * rings + k])) continue;
    const at = away(center, (turn / TURNS) * 2 * Math.PI, edgeAt(turn) * half * GROWS ** ring), square = squareOf(...at);
    if (!wanted.has(square)) wanted.set(square, []);
    wanted.get(square).push([y * wide + x, ...at, up[a * rings + k]]);
  }
  const years = new Set();
  let done = 0;
  for (const [square, list] of wanted) {
    // The spots of a missing square go to the one beside it, which may have had its turn already.
    wanted.delete(square);
    const s = await squareColors(square, months, say);
    say(`Colors of ${square} (${++done}, ${wanted.size} to go)${s ? "" : ": none"}`);
    if (!s) {
      for (const spot of list) { const next = squareOf(spot[1], spot[2], true); if (next.includes("undefined") || square === next) continue; if (!wanted.has(next)) wanted.set(next, []); wanted.get(next).push(spot); }
      continue;
    }
    for (const d of s.days) years.add(d.split("_")[2].slice(0, 4));
    for (const [p, lat, lon, top] of list) {
      const [e, n] = utm(lat, lon, s.zone), i = Math.floor((e - s.west) / s.cell), j = Math.floor((s.north - n) / s.cell);
      if (i < 0 || j < 0 || i >= s.wide || j >= s.wide) continue;
      const q = (j * s.wide + i) * 3;
      if (blank(s.rgb[q], s.rgb[q + 1], s.rgb[q + 2], lat, top)) continue;
      warm(s.rgb[q], s.rgb[q + 1], s.rgb[q + 2]).forEach((v, c) => { rgb[p * 3 + c] = v; });
      known[p] = 1;
    }
  }
  // Where nobody looks, the nearest color goes on, so the file stays small and no black line shows along a ridge.
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < wide * high; i++) {
    const p = dx + dy > 0 ? i : wide * high - 1 - i, x = p % wide, y = Math.floor(p / wide), u = x - dx, v = y - dy;
    if (known[p] || u < 0 || v < 0 || u >= wide || v >= high || !known[v * wide + u]) continue;
    known[p] = 1; rgb.copy(rgb, p * 3, (v * wide + u) * 3, (v * wide + u) * 3 + 3);
  }
  return { rgb, wide, high, years: [...years].sort() };
}

const TILES = { name: "Terrain Tiles (Mapzen, hosted by AWS)", license: "Various open licenses", url: "https://github.com/tilezen/joerd/blob/master/docs/attribution.md", used: "Heights of the mountains far beyond the map" };

/** Whether mountains stand out on a city's horizon: at least 500 m higher than the city, and almost as high as two full moons above each other from the street, over 4 degrees of the horizon. */
export function standsOut({ rings, up, seen, far, base = 0 }) {
  let turns = 0;
  for (let a = 0; a < TURNS; a++) for (let k = 0; k < rings; k++) { const v = up[a * rings + k] - base, d = far(a, k); if (seen[a * rings + k] && v + sunk(d) >= 500 && (v - 60) / d >= Math.tan(0.9 * RAD)) { turns++; break; } }
  return turns >= (4 / 360) * TURNS;
}

/** The files of a place's far mountains, and their credits, or null where none stand out. */
export async function skylineFor(center, half, zero, { base = 0, any = false, room = Infinity } = {}, say = () => {}) {
  const land = await skylineHeights(center, half, zero, say, base);
  if (!any && !standsOut(land)) return null;
  const { points, keep } = packSkyline(land), { rgb, wide, high, years } = await skylineColors(center, { ...land, keep }, undefined, say), raw = { raw: { width: wide, height: high, channels: 3 } };
  // A place that is nearly as large as it may be gets a smaller picture and rounder heights. Without room for that one either, it goes without mountains.
  let full = null, packed = null;
  for (const [cut, quality, exact] of [[1, 70, 12_000], [2, 64, 12_000], [2, 45, 3000], [3, 45, 1500]]) {
    packed = packSkyline(land, exact).bytes;
    full = await sharp(rgb, raw).resize(Math.round(wide / cut), Math.round(high / cut)).webp({ quality }).toBuffer();
    if (packed.length + full.length + 2000 <= room) break;
    full = null;
  }
  if (!full) { say("This place has no room left for the mountains on its horizon. Opening it may download 10 MB at most"); return null; }
  return {
    land, points,
    files: { "skyline.bin": packed, "skyline.webp": full, "skyline-small.webp": await sharp(rgb, raw).resize(wide / 2, high / 2).webp({ quality: 64 }).toBuffer() },
    sources: [...(years.length ? [{ ...sentinelCredit(years.join(", ")), used: "Colors of the mountains far beyond the map" }] : []), TILES],
  };
}

/** How high most of a city lies over its map's zero. A map from a laser scan counts from the sea, so Denver lies at 1,600 m. */
export function baseOf(hills) {
  if (!hills) return 0;
  let sum = 0;
  const all = Float64Array.from(hills.steps, (s) => (sum += s) / 10).sort();
  return Math.round(all[Math.floor(all.length * 0.2)]);
}

/** Draws the far mountains around a place that is already built, and changes nothing else. */
export async function addSkyline(folder, say = () => {}, any = false) {
  const read = (n) => JSON.parse(readFileSync(join(folder, n), "utf8")), place = read("place.json"), scene = read("scene.json");
  const made = await skylineFor(place.center, scene.beyond?.half ?? scene.hills?.half ?? place.reach, zeroOf(scene.hills, place), { base: baseOf(scene.hills), any, room: roomIn(folder, /^skyline/) }, say);
  if (!made) { for (const f of ["skyline.bin", "skyline.webp", "skyline-small.webp"]) rmSync(join(folder, f), { force: true }); return null; }
  for (const [name, data] of Object.entries(made.files)) writeFileSync(join(folder, name), data);
  addSources(folder, made.sources);
  return made;
}
