// Laser scans that the US Geological Survey shares as plain files, for any place in the US. New ones appear here months or years before the store that `scan.mjs` reads has them.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import proj4 from "proj4";
import { METERS } from "./geo.mjs";
import { AGENT, cacheDir, getBytes, getJson, RECENT } from "./net.mjs";

const INDEX = "https://index.nationalmap.gov/arcgis/rest/services/3DEPElevationIndex/MapServer/24/query";
/** Every scan in the index that covers a spot and is dense enough to show roofs, newest first. */
export async function scansAt([lat, lon]) {
  const ask = { f: "json", geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: 4326, spatialRel: "esriSpatialRelIntersects", outFields: "workunit,project,collect_end,ql,lpc_link", returnGeometry: false };
  const { features } = await getJson(`${INDEX}?${new URLSearchParams(ask)}`, { maxAge: RECENT });
  return features.map((f) => f.attributes).filter((a) => a.lpc_link && a.collect_end && /^QL [012]/.test(a.ql))
    .map((a) => ({ name: a.workunit, project: a.project, year: new Date(a.collect_end).getUTCFullYear(), link: a.lpc_link })).sort((a, b) => b.year - a.year);
}

/** The newest scan in the index, if the store has neither that one nor one as new. */
export function newerThan(store, index) {
  const [newest] = index, plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!newest || store.some((s) => plain(s.name).includes(plain(newest.name)) || plain(s.name) === plain(newest.project))) return null;
  // The year in the store's name can be the one it was put there, so the index is asked first.
  const yearOf = (s) => index.find((i) => plain(s.name).includes(plain(i.name)))?.year ?? s.year;
  return newest.year > Math.max(0, ...store.map(yearOf)) ? newest : null;
}

/** Part of a file, and the size of all of it. */
async function part(url, from, size) {
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": AGENT, range: `bytes=${from}-${from + size - 1}` }, signal: AbortSignal.timeout(60_000) });
      if (r.status !== 206) { await r.body?.cancel(); throw new Error(`${new URL(url).host} answered ${r.status} for part of a file`); }
      return { bytes: Buffer.from(await r.arrayBuffer()), total: Number(r.headers.get("content-range").split("/")[1]) };
    } catch (e) { if (tries > 3) throw e; await new Promise((r) => setTimeout(r, 1000 * (tries + 1))); }
  }
}

/** The ends of a file's own coordinates, from the start of the file: west, south, east, north. */
export const boxOf = (head) => [187, 203, 179, 195].map((at) => head.readDoubleLE(at));

/** What a file says about its coordinates, as text. It stands after the start of the file, or at its very end. */
async function gridText(url) {
  const find = (b, at, count, long) => {
    const start = long ? 60 : 54;
    for (let i = 0; i < count && at + start <= b.length; i++) {
      const size = long ? Number(b.readBigUInt64LE(at + 20)) : b.readUInt16LE(at + 20);
      if (b.readUInt16LE(at + 18) === 2112) return b.toString("latin1", at + start, at + start + size).replace(/\0/g, "");
      at += start + size;
    }
    return null;
  };
  const { bytes: head } = await part(url, 0, 65_536), text = find(head, head.readUInt16LE(94), head.readUInt32LE(100), false);
  if (text || head[25] < 4 || !head.readUInt32LE(243)) return text;
  return find((await part(url, Number(head.readBigUInt64LE(235)), 65_536)).bytes, 0, head.readUInt32LE(243), true);
}

/** How many meters one step up is in a file: some scans count in feet. */
export function unitUp(text) {
  const from = text.indexOf("VERT_CS"), unit = from < 0 ? null : text.slice(from).match(/UNIT\["[^"]*",\s*([\d.]+)/);
  return unit ? Number(unit[1]) : null;
}

/** The files among these that touch a square map, each with the places of its four corners in meters east and north of the map's center: southwest, southeast, northwest, northeast. */
export function filesNear(files, text, [lat0, lon0], half) {
  const grid = proj4("WGS84", text), kx = METERS * Math.cos((lat0 * Math.PI) / 180), out = [];
  const place = (x, y) => { const [lon, lat] = grid.inverse([x, y]); return [(lon - lon0) * kx, (lat - lat0) * METERS]; };
  for (const { url, size, box: [w, s, e, n] } of files) {
    if (!(e > w && n > s)) continue;
    const corners = [[w, s], [e, s], [w, n], [e, n]].map(([x, y]) => place(x, y)), [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
    if (Math.min(...xs) < half && Math.max(...xs) > -half && Math.min(...ys) < half && Math.max(...ys) > -half) out.push({ url, size, box: [w, s, e, n], corners });
  }
  return out;
}

/** Turns a file's own coordinates into meters east and north of the map's center. Straight lines between the corners of one file are right to within a few centimeters. */
export function placer({ box: [w, s, e, n], corners: [a, b, c, d] }) {
  return (x, y) => {
    const u = (x - w) / (e - w), v = (y - s) / (n - s), on = (k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
    return [on(0), on(1)];
  };
}

/** The share of a square map that has a file. */
export function covered(files, half, steps = 60) {
  const sides = files.map(({ corners }) => [0, 1].map((k) => { const v = corners.map((c) => c[k]); return [Math.min(...v), Math.max(...v)]; }));
  let got = 0;
  for (let i = 0; i < steps * steps; i++) {
    const [x, y] = [i % steps, Math.floor(i / steps)].map((v) => ((v + 0.5) / steps) * 2 * half - half);
    if (sides.some(([[w, e], [s, n]]) => x >= w && x <= e && y >= s && y <= n)) got++;
  }
  return got / steps ** 2;
}

/** A newer scan is no use if it misses most of the map, or takes hours to read. A coast has no files over the sea. */
const SHARE = 0.5, MOST = 25e9;
/** The files of a scan that a square map needs. The names don't say where a file is in the same way everywhere, so the start of every file is read once. Null, after saying why, if the scan is no use here. */
export async function filesOf({ name, link }, center, half, say = () => {}) {
  const kept = join(cacheDir, `files-${name}.json`);
  if (!existsSync(kept)) {
    const urls = (await getBytes(`${link}/0_file_download_links.txt`, { maxAge: RECENT })).toString().split(/\s+/).filter((u) => /\.laz$/i.test(u)), files = [];
    if (!urls.length) { say(`${name} lists no files.`); return null; }
    say(`Finding which of the ${urls.length} files of the laser scan ${name} are here...`);
    const text = await gridText(urls[0]), queue = [...urls];
    await Promise.all(Array.from({ length: 48 }, async () => { for (let url; (url = queue.pop()); ) { const { bytes, total } = await part(url, 0, 375); files.push({ url, size: total, box: boxOf(bytes) }); } }));
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(kept, JSON.stringify({ text, files }));
  }
  const { text, files } = JSON.parse(readFileSync(kept, "utf8")), up = text && unitUp(text);
  if (!up) { say(`The files of ${name} don't say how their coordinates work.`); return null; }
  const near = filesNear(files, text, center, half), share = covered(near, half), size = near.reduce((t, f) => t + f.size, 0);
  if (share < SHARE) { say(`${name} covers only ${Math.round(share * 100)}% of the map.`); return null; }
  if (size > MOST) { say(`${name} is ${Math.round(size / 1e9)} GB here, too much to read.`); return null; }
  return near.map((f) => ({ ...f, up }));
}
