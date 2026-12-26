// Buildings measured from the air by Poland's survey office (GUGiK), which anyone may use for any purpose if they name the source.
// One file covers a county, such as Warsaw. Each building is a block with a flat top, at the middle height of the laser points on its roof.
import { inflateRawSync } from "node:zlib";
import { boxOf, fromMercator } from "./geo.mjs";
import { getBytes } from "./net.mjs";

/** Halls, silos and churches are far taller than their floors say. */
const HALL = /^(industrial|warehouse|silo|storage_tank|hangar|power|works|church|cathedral|chapel|stadium|sports_hall|sports_centre|train_station|transportation|theatre)$/;
/** Whether the floors on the map are a better guide than the laser's middle roof height. A tower on a wide base reads as low as the base, a garage drawn together with the tower beside it reads as high as the tower, and a building finished after the flight reads as its building site. */
export function doubtful(tags, m, flown = 2023) {
  if (Number(tags?.start_date?.match(/^\d{4}/)?.[0]) >= flown) return true;
  const said = parseFloat(tags?.["building:levels"]) * 3.3;
  if (!(said > 0) || Math.abs(said - m) <= 8) return false;
  return m < said * 0.75 || (m > said * 1.7 && !HALL.test(tags.building ?? ""));
}

/** The address that the survey office's own map gives for a county, by its official number. The first two digits are its province. */
const fileOf = (county) => `https://opendata.geoportal.gov.pl/InneDane/Budynki3D/LOD1/2024/${county.slice(0, 2)}/${county}.zip`;

/** Poland's own grid (EPSG:2180), in meters east and north, as [longitude, latitude]. */
export const fromGrid = (east, north) => fromMercator(east - 500000, north + 5300000, 19, 0.9993);

/** Every building in one file: its height in meters above the lowest ground it touches, its outline, and the year of the laser scan. */
export function readBlocks(text) {
  const out = [];
  for (const [b] of text.matchAll(/<bldg:Building [\s\S]*?<\/bldg:Building>/g)) {
    const m = Number(b.match(/<bldg:measuredHeight[^>]*>([^<]+)</)?.[1]), year = Number(b.match(/name="aktZrodla">\s*<gen:value>(\d{4})/)?.[1]), list = b.match(/<gml:exterior>\s*<gml:LinearRing>\s*<gml:posList[^>]*>([^<]+)</)?.[1];
    if (!(m >= 2 && m <= 350) || !list) continue;
    // East, north and height, over and over. The first surface is the floor, and its last corner repeats the first.
    const n = list.trim().split(/\s+/).map(Number), ring = [];
    for (let i = 0; i + 5 < n.length; i += 3) ring.push(fromGrid(n[i], n[i + 1]));
    if (ring.length > 2) out.push({ m, ring, year });
  }
  return out;
}

/** The files in a zip, each with a way to unpack it. Unpacked, a county can be over a gigabyte, so its files are opened one at a time. */
export function filesIn(zip) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("The survey office's file isn't a zip file");
  const out = [];
  for (let i = zip.readUInt16LE(end + 10), at = zip.readUInt32LE(end + 16); i > 0; i--) {
    const how = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), long = zip.readUInt16LE(at + 28), head = zip.readUInt32LE(at + 42);
    const from = head + 30 + zip.readUInt16LE(head + 26) + zip.readUInt16LE(head + 28), piece = zip.subarray(from, from + size);
    out.push({ name: zip.toString("utf8", at + 46, at + 46 + long), read: () => (how ? inflateRawSync(piece) : piece) });
    at += 46 + long + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return out;
}

/** Every measured building of these counties that touches a box of [south, west, north, east]. */
export async function polandBlocks(counties, [s, w, n, e], say = () => {}) {
  const out = [];
  for (const county of counties) {
    say(`Reading buildings that Poland's survey office measured from the air, county ${county}...`);
    for (const { name, read } of filesIn(await getBytes(fileOf(county), { timeout: 900_000 }))) {
      if (!name.endsWith(".gml")) continue;
      for (const q of readBlocks(read().toString("utf8"))) { const b = boxOf(q.ring); if (b[0] <= e && b[2] >= w && b[1] <= n && b[3] >= s) out.push(q); }
    }
  }
  return out;
}

/** Longitude and latitude in Poland's own grid, as meters east and north. */
export function toGrid([lon, lat]) {
  const spot = [637000 + (lon - 21.0067) * 68300, 487000 + (lat - 52.232) * 111280], dx = 1000;
  // `fromGrid` turned around: each round removes nearly all of what is left.
  for (let i = 0; i < 4; i++) {
    const [a, b] = fromGrid(...spot), [c, d] = fromGrid(spot[0] + dx, spot[1]), [e, f] = fromGrid(spot[0], spot[1] + dx), u = lon - a, v = lat - b, det = (c - a) * (f - b) - (e - a) * (d - b);
    spot[0] += ((u * (f - b) - v * (e - a)) / det) * dx; spot[1] += ((v * (c - a) - u * (d - b)) / det) * dx;
  }
  return spot;
}

/** Reads a square of bare ground heights in text (ARC/INFO ASCII GRID). `at(east, north)` gives the height there, or null outside it. */
export function readHeights(bytes) {
  const head = {}, end = bytes.length;
  let i = 0;
  const word = () => { while (i < end && bytes[i] <= 32) i++; const from = i; while (i < end && bytes[i] > 32) i++; return [from, i]; };
  for (let from = 0; ; from = i) { const [a, b] = word(); if (bytes[a] < 58) { i = from; break; } head[bytes.toString("latin1", a, b).toLowerCase()] = Number(bytes.toString("latin1", ...word())); }
  const { ncols: wide, nrows: tall, cellsize: cell, nodata_value: none = -9999 } = head, middle = "xllcenter" in head ? 0 : cell / 2, west = (head.xllcenter ?? head.xllcorner) + middle, south = (head.yllcenter ?? head.yllcorner) + middle, up = new Float32Array(wide * tall);
  for (let k = 0; k < up.length; k++) {
    let [a, b] = word(), n = 0, part = 0, minus = false;
    for (; a < b; a++) { const c = bytes[a]; if (c === 45) minus = true; else if (c === 46) part = 1; else { n = n * 10 + c - 48; part *= 10; } }
    up[k] = ((minus ? -1 : 1) * n) / (part || 1);
  }
  return { at(east, north) { const c = Math.round((east - west) / cell), r = tall - 1 - Math.round((north - south) / cell); if (c < 0 || r < 0 || c >= wide || r >= tall) return null; const v = up[r * wide + c]; return v === none ? null : v; } };
}

/** Bare ground heights, 1 m apart, around a list of [longitude, latitude] spots, from one year's laser scan. Each sheet covers about 2.2 by 2.4 km and is about 30 MB, so only those with a spot in them are read. */
export async function polandGround(spots, year, say = () => {}) {
  const all = spots.map(toGrid), [xs, ys] = [0, 1].map((k) => all.map((c) => c[k])), least = (l) => l.reduce((a, b) => Math.min(a, b)), most = (l) => l.reduce((a, b) => Math.max(a, b)), box = [least(ys), least(xs), most(ys), most(xs)].map(Math.round);
  const list = (await getBytes(`https://mapy.geoportal.gov.pl/wss/service/PZGIK/NumerycznyModelTerenuEVRF2007/WFS/Skorowidze?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=gugik:SkorowidzNMT${year}&SRSNAME=EPSG:2180&BBOX=${box.join(",")},EPSG:2180`)).toString("utf8");
  const files = new Set(), sheets = [];
  for (const m of list.split("<wfs:member>").slice(1)) {
    const [s, w] = m.match(/lowerCorner>([^<]+)/)[1].split(" ").map(Number), [n, e] = m.match(/upperCorner>([^<]+)/)[1].split(" ").map(Number), file = m.match(/https?:\/\/opendata\.geoportal\.gov\.pl\/NumDaneWys\/NMT\/[^<\s]*\.asc/)?.[0];
    if (file && all.some(([x, y]) => x > w && x < e && y > s && y < n)) files.add(file);
  }
  for (const f of files) { say(`Reading ground heights, sheet ${sheets.length + 1} of ${files.size}...`); sheets.push(readHeights(await getBytes(f, { timeout: 900_000 }))); }
  let last = sheets[0];
  return (east, north) => {
    const v = last?.at(east, north);
    if (v !== null && v !== undefined) return v;
    for (const q of sheets) { const m = q.at(east, north); if (m !== null) { last = q; return m; } }
    return null;
  };
}
