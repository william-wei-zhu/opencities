// WRI and Meta's open canopy height estimates. Each pixel gives meters above the ground.
// In São Paulo this also finds trees along narrow streets outside the mapped parks.
import { inflateSync } from "node:zlib";
import { boxOf, EARTH, inside } from "./geo.mjs";
import { levelsOf } from "./newzealand.mjs";
import { getBytes } from "./net.mjs";

const BASE = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm";
const R = Math.PI / 180, east = (lon) => lon * R * EARTH, north = (lat) => Math.asinh(Math.tan(lat * R)) * EARTH;
const latitude = (y) => Math.atan(Math.sinh(y / EARTH)) / R;
export const SAO_PAULO_CROWNS = {
  source: { name: "Meta and World Resources Institute, Canopy Height Maps v2 (2026), source imagery © 2016 Vantor", license: "CC BY 4.0", url: "https://registry.opendata.aws/dataforgood-fb-forestsv2/", used: "Tree positions and heights estimated from canopy peaks" },
  // One file north of the Paulista ridge and one south of it.
  read: (box) => crownsIn(box, ["2103111211", "2103111213"]),
};

/** A crown has a high middle and a shoulder. Look for peaks in the total height in 4 by 4
 * squares, to avoid counting separate branches or one high pixel as trees. */
export function peaksIn(data, tile) {
  const n = tile / 4, sums = new Uint16Array(n * n), peaks = [];
  for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) {
    const h = data[y * tile + x];
    if (h < 80) sums[(y >> 2) * n + (x >> 2)] += h;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, weight = sums[k];
    if (weight < 4 * 16) continue;
    let highest = true;
    for (let y = Math.max(0, j - 1); y <= Math.min(n - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(n - 1, i + 1); x++) {
      const q = y * n + x;
      if (sums[q] > weight || (sums[q] === weight && q < k)) highest = false;
    }
    if (!highest) continue;
    let top = 0, left = 0, down = 0;
    for (let y = j * 4; y < j * 4 + 4; y++) for (let x = i * 4; x < i * 4 + 4; x++) {
      const h = data[y * tile + x];
      if (h >= 80) continue;
      top = Math.max(top, h);
      left += (x + 0.5) * h;
      down += (y + 0.5) * h;
    }
    if (top >= 5) peaks.push([left / weight, down / weight, Math.min(top, 30)]);
  }
  return peaks;
}

/** Only the 512-pixel tiles that intersect the map, and only at the finest resolution. */
async function crownsIn([s, w, n, e], names) {
  const jobs = [];
  for (const name of names) {
    const read = (from, length) => getBytes(`${BASE}/${name}.tif`, { range: [from, length], timeout: 75_000 });
    const [layer] = await levelsOf(await read(0, 131072), read);
    const { cell, west, north: y0, tile, width, height, packing } = layer;
    if (packing !== 8 || tile !== 512) throw new Error("The canopy grid came in another format.");
    const side = tile * cell, x1 = Math.max(0, Math.floor((east(w) - west) / side)), x2 = Math.min(width / tile, Math.ceil((east(e) - west) / side));
    const y1 = Math.max(0, Math.floor((y0 - north(n)) / side)), y2 = Math.min(height / tile, Math.ceil((y0 - north(s)) / side));
    for (let j = y1; j < y2; j++) for (let i = x1; i < x2; i++) {
      const k = j * width / tile + i;
      if (!layer.sizes[k]) continue;
      jobs.push(async () => {
        const data = inflateSync(await read(layer.starts[k], layer.sizes[k]));
        if (data.length !== tile * tile) throw new Error("The canopy tile is incomplete.");
        const trees = [];
        for (const [a, b, tall] of peaksIn(data, tile)) {
          const lon = (west + (i * tile + a) * cell) / (EARTH * R), lat = latitude(y0 - (j * tile + b) * cell);
          if (lon >= w && lon <= e && lat >= s && lat <= n) trees.push({ lon, lat, tall });
        }
        return trees;
      });
    }
  }
  // Store in map order regardless of which request comes back first.
  const rows = [];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < jobs.length) { const k = next++; rows[k] = await jobs[k](); }
  }));
  return rows.flat();
}

/** Trunks often fit between the curb and the housing block even where their bounding
 * boxes overlap. Index the candidates, then test only nearby walls and paving.
 * Map coordinates are in half meters. */
export function freeCrowns(crowns, { to, h, wetAt, buildings, roads, decks, trees }) {
  const cells = new Map(), cell = (x) => Math.floor(x / 32), points = [];
  for (const t of crowns) {
    const q = to(t), [x, y] = q;
    if (Math.max(Math.abs(x), Math.abs(y)) > h || wetAt(q)) continue;
    const key = cell(x) * 7919 + cell(y);
    if (!cells.has(key)) cells.set(key, []);
    q.push(t.tall);
    cells.get(key).push(q);
    points.push(q);
  }
  const blocked = new Set();
  const mark = (w, s, e, n, hits) => {
    for (let i = cell(w); i <= cell(e); i++) for (let j = cell(s); j <= cell(n); j++) {
      for (const q of cells.get(i * 7919 + j) ?? []) if (!blocked.has(q) && hits(q)) blocked.add(q);
    }
  };
  const beside = (x, y, a, b, r) => {
    const dx = a - x, dy = b - y, d = dx * dx + dy * dy || 1;
    mark(Math.min(x, a) - r, Math.min(y, b) - r, Math.max(x, a) + r, Math.max(y, b) + r, ([u, v]) => {
      const t = Math.max(0, Math.min(1, ((u - x) * dx + (v - y) * dy) / d));
      return (u - x - t * dx) ** 2 + (v - y - t * dy) ** 2 <= r * r;
    });
  };
  for (const [x, y] of trees) beside(x, y, x, y, 10);
  for (const [lines, stride] of [[roads, 2], [decks, 3]]) for (const [width, ...line] of lines) {
    for (let k = stride; k < line.length; k += stride) beside(line[k - stride], line[k - stride + 1], line[k], line[k + 1], width + 1);
  }
  for (const { ring } of buildings) {
    mark(...boxOf(ring), (q) => inside(q, ring));
    for (let i = 0; i < ring.length; i++) beside(...ring[i], ...ring[(i + 1) % ring.length], 3);
  }
  // Keep one peak when the same tree is visible on both sides of a tile boundary.
  const spots = new Map();
  for (const q of points.sort((a, b) => b[2] - a[2])) if (!blocked.has(q)) {
    const [x, y] = q;
    spots.set(x * 65536 + y, q);
    beside(x, y, x, y, 9);
  }
  return spots;
}
