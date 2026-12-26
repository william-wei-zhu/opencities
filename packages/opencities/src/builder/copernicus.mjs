// Building heights from Copernicus' Urban Atlas: one height for every square of 10 m, for about 800 cities in Europe, measured by satellite in 2021.
// A file needs a free account to download, so it is read from .cache/, never from the web. See "Heights" in BUILDING.md.
import fs from "node:fs";
import { join } from "node:path";
import { boxOf, inside, METERS } from "./geo.mjs";
import { cacheDir } from "./net.mjs";

export const URBAN_ATLAS = { name: "European Union's Copernicus Land Monitoring Service information, Urban Atlas Building Block Height 2021, modified by OpenCities", license: "Copernicus data policy (free, full and open, with the source named)", url: "https://land.copernicus.eu/en/products/urban-atlas/building-height-2021", used: "Heights of buildings that the map has no height or floors for" };

const A = 6378137, F = 1 / 298.257222101, E2 = F * (2 - F), E = Math.sqrt(E2), RAD = Math.PI / 180;
const q = (sin) => (1 - E2) * (sin / (1 - E2 * sin * sin) - Math.log((1 - E * sin) / (1 + E * sin)) / (2 * E)), QP = q(1), RQ = A * Math.sqrt(QP / 2), B0 = Math.asin(q(Math.sin(52 * RAD)) / QP);
const D = (A * Math.cos(52 * RAD)) / Math.sqrt(1 - E2 * Math.sin(52 * RAD) ** 2) / (RQ * Math.cos(B0));
/** Meters east and north on Europe's equal-area grid (EPSG:3035). */
export function europe(lat, lon) {
  const b = Math.asin(q(Math.sin(lat * RAD)) / QP), l = (lon - 10) * RAD, k = RQ * Math.sqrt(2 / (1 + Math.sin(B0) * Math.sin(b) + Math.cos(B0) * Math.cos(b) * Math.cos(l)));
  return [4321000 + k * D * Math.cos(b) * Math.sin(l), 3210000 + (k / D) * (Math.cos(B0) * Math.sin(b) - Math.sin(B0) * Math.cos(b) * Math.cos(l))];
}

/** Unpacks LZW as TIFF files use it: the highest bit first, and codes that grow one early. Every code stands for a piece of what is already out. */
export function lzw(b, long) {
  const out = Buffer.alloc(long), from = new Int32Array(4097), size = new Int32Array(4097);
  let n = 0, bits = 0, held = 0, wide = 9, next = 258, at = -1;
  for (let i = 0; n < long; ) {
    while (bits < wide) { if (i >= b.length) return out; held = ((held & 0xffff) << 8) | b[i++]; bits += 8; }
    const code = (held >> (bits - wide)) & ((1 << wide) - 1);
    bits -= wide;
    if (code === 257) break;
    if (code === 256) { wide = 9; next = 258; at = -1; continue; }
    // A new code is the piece before and the byte that follows it.
    if (at >= 0 && next < 4097) { from[next] = at; size[next++] = n - at + 1; }
    if (code > 255 && code >= next) throw new Error("The height file is damaged.");
    at = n;
    if (code < 256) out[n++] = code; else for (let k = 0; k < size[code] && n < long; k++) out[n++] = out[from[code] + k];
    if (next + 1 >= 1 << wide && wide < 12) wide++;
  }
  return out;
}

const WIDE = { 2: 1, 3: 2, 4: 4, 12: 8 }, READ = { 3: "readUInt16LE", 4: "readUInt32LE", 12: "readDoubleLE" };
/** Reads a height file. Returns the height at a spot in meters, 0 where nothing is built, and null outside the file. */
export function openHeights(b) {
  if (b.toString("latin1", 0, 2) !== "II" || b.readUInt16LE(2) !== 42) throw new Error("The height file came in another form.");
  const tags = new Map(), start = b.readUInt32LE(4);
  for (let i = 0, n = b.readUInt16LE(start); i < n; i++) {
    const p = start + 2 + i * 12, kind = b.readUInt16LE(p + 2), count = b.readUInt32LE(p + 4), at = count * WIDE[kind] <= 4 ? p + 8 : b.readUInt32LE(p + 8);
    if (READ[kind]) tags.set(b.readUInt16LE(p), Array.from({ length: count }, (_, k) => b[READ[kind]](at + k * WIDE[kind])));
  }
  const one = (t) => tags.get(t)?.[0], [wide, high, side, cell] = [one(256), one(257), one(322), one(33550)], [, , , west, north] = tags.get(33922) ?? [], across = Math.ceil(wide / side), tiles = new Map();
  if (one(258) !== 16 || one(259) !== 5 || one(317) !== 2 || !cell) throw new Error("The height file is packed in a way that can't be read here.");
  const tile = (k) => {
    if (!tiles.has(k)) {
      const at = tags.get(324)[k], raw = lzw(b.subarray(at, at + tags.get(325)[k]), side * side * 2), out = new Uint16Array(side * side);
      // Each number is stored as the change from its neighbor.
      for (let y = 0, i = 0; y < side; y++) for (let x = 0, v = 0; x < side; x++, i++) out[i] = v = (v + raw.readUInt16LE(i * 2)) & 65535;
      tiles.set(k, out);
    }
    return tiles.get(k);
  };
  return (lat, lon) => {
    const [e, n] = europe(lat, lon), x = Math.floor((e - west) / cell), y = Math.floor((north - n) / cell);
    if (x < 0 || y < 0 || x >= wide || y >= high) return null;
    const v = tile(Math.floor(y / side) * across + Math.floor(x / side))[(y % side) * side + (x % side)];
    return v === 65535 ? 0 : v;
  };
}

/** All heights inside an outline of [longitude, latitude], read every 3 m and sorted, with 0 for open ground. */
export function heightsIn(ring, at, step = 3) {
  const [w, s, e, n] = boxOf(ring), dy = step / METERS, dx = dy / Math.cos((s * Math.PI) / 180), out = [];
  for (let y = s + dy / 2; y < n; y += dy) for (let x = w + dx / 2; x < e; x += dx) if (inside([x, y], ring)) { const v = at(y, x); if (v !== null) out.push(v); }
  return out.sort((a, b) => a - b);
}

/** Below this size, in square meters, a building is hard to tell from its taller neighbors in squares of 10 m, and the usual height is the better guess. */
const LEAST = 150;
/** What the heights from 2021 can't know: ships, ruins, and what was built later. */
const unsure = (t) => /^(boat|houseboat|ship|ruins|construction|roof|carport)$/.test(t.building ?? "") || Boolean(t.ruins || t.historic === "ruins") || parseInt(t.start_date?.match(/\d{4}/)?.[0] ?? "0", 10) >= 2021;

/** Gives a height to buildings that have neither a height nor floors on the map. `at` reads the file. Returns how many got one. */
export function addHeights(buildings, at) {
  let added = 0;
  for (const b of buildings) {
    const t = b.tags ?? {}, ring = (b.geometry ?? b.members?.filter((m) => m.role === "outer").flatMap((m) => m.geometry ?? []) ?? []).filter(Boolean).map((p) => [p.lon, p.lat]);
    if (parseFloat(t.height) > 0 || parseFloat(t["building:levels"]) > 0 || unsure(t) || ring.length < 4) continue;
    const size = Math.abs(ring.reduce((s, [x, y], i) => { const [a, c] = ring[(i + 1) % ring.length]; return s + (x - ring[0][0]) * (c - ring[0][1]) - (a - ring[0][0]) * (y - ring[0][1]); }, 0)) / 2 * METERS ** 2 * Math.cos((ring[0][1] * Math.PI) / 180);
    if (size < LEAST) continue;
    const all = heightsIn(ring, at), built = all.filter((v) => v > 0);
    if (!built.length || built.length < all.length / 2) continue;
    // Good to about 3 m, so the shape uses it and the panel doesn't show it.
    b.tags = { ...t, height: String(built[built.length >> 1]) };
    b.middle = "rough";
    added++;
  }
  return added;
}

/** Heights for a city from its Urban Atlas file, if someone put it in .cache/. `name` is how the file spells the city. */
export const atlasHeights = (name) => async (buildings, box, { say }) => {
  const file = fs.existsSync(cacheDir) && fs.readdirSync(cacheDir, { recursive: true }).map(String).find((f) => /CLMS_UA_BBH_[^/]*\.tif$/.test(f) && f.includes(`_${name}_`));
  if (!file) { say(`Heights stay estimated, because the Urban Atlas file for ${name} isn't in .cache/. It needs a free account: ${URBAN_ATLAS.url}`); return 0; }
  return addHeights(buildings, openHeights(fs.readFileSync(join(cacheDir, file))));
};
