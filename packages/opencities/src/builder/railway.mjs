// A pair of surface tracks through the city, with island platforms.
// Use both mapped lines. A single offset from one of them misses
// platforms where the tracks diverge and loses the bends around them.
import { CAB, carriage, islandAt, trackOf, WIDTH } from "../engine/train-path.ts";
import { area, METERS, simplify } from "./geo.mjs";
import { clipLine, join } from "./shapes.mjs";

const round = (v) => Math.round(10 * v) / 10;
const units = ({ x, z }) => [x * 2, -z * 2];

function align(line) {
  const path = trackOf(line.flat()), out = [], n = Math.ceil(path.length / 6);
  for (let i = 0; i <= n; i++) {
    const d = i * path.length / n, r = Math.min(6, d / 10, (path.length - d) / 10);
    const a = { x: 0, z: 0 };
    for (let k = -10; k <= 10; k++) {
      const p = path.at(d + r * k), w = (11 - Math.abs(k)) / 121;
      a.x += p.x * w; a.z += p.z * w;
    }
    out.push(units(a));
  }
  return out;
}

// The source sometimes puts the axes less than 3 m apart. Keep
// their midpoint and make room for two 3.05 m wide cars, including
// their overhang on curves. Never turn one track into two.
function separate(points, opposite) {
  return simplify(points.map(([a, b]) => {
    const { gap, along } = opposite.near(a / 2, -b / 2);
    if (gap >= 4.5 || gap < 0.05) return [a, b];
    const { x, z } = opposite.at(along), f = (4.5 - gap) / gap;
    return [a + f * (a / 2 - x), b + f * (b / 2 + z)];
  }), 0.07).flat().map((v) => Math.round(v * 100) / 100);
}

export function railwayOf(elements, [lat, lon], half, { name, offsets, names }) {
  const scale = METERS * Math.cos(lat * Math.PI / 180);
  const here = (q) => [(q.lon - lon) * 2 * scale, (q.lat - lat) * 2 * METERS];
  const ways = elements.filter((w) => w.type === "way" && w.tags.railway === "rail" && w.tags.name === name &&
    !w.tags.service && !w.tags.tunnel && !w.tags.bridge && w.geometry?.length > 1 && w.geometry.every(Boolean));
  const pair = join(ways.map((w) => w.geometry.map(here))).flatMap((l) => clipLine(l, half * 2));
  if (pair.length !== 2 || pair.some((l) => trackOf(l.flat()).length < 400)) return null;
  // The line serving Osasco runs inland, the one for Varginha
  // beside the bike path. https://www.openstreetmap.org/relation/419411
  // https://www.openstreetmap.org/relation/2183694
  // Drive on the right. Choose the direction from the relative
  // positions of the lines, not the order of the map elements.
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (distance(pair[0][0], pair[1][0]) < distance(pair[0][0], pair[1].at(-1))) pair[1].reverse();
  const smooth = pair.map(align), other = smooth.map((l) => trackOf(l.flat()));
  const tracks = smooth.map((l, i) => separate(l, other[1 - i]));
  const [a, b] = tracks.map(trackOf);
  const q = a.point(a.length / 2), near = b.near(q.x, q.z);
  if (near.gap < 3.5 || near.gap > 30) return null;
  const r = b.at(near.along);
  if ((r.x - q.x) * q.dz - (r.z - q.z) * q.dx < 0) {
    for (let i = 0; i < 2; i++) tracks[i] = Array.from({ length: tracks[i].length / 2 }, (_, j) =>
      tracks[i].slice(2 * j, 2 * j + 2)).reverse().flat();
  }
  // Stable order keeps the stop positions reproducible.
  tracks.sort((a, b) => a[1] - b[1]);
  const paths = tracks.map(trackOf);
  const stations = [], labels = {};
  for (const e of elements) if (e.type === "node" && e.tags.railway === "station") {
    const [x, y] = here(e), at = paths.map((p) => p.near(x / 2, -y / 2));
    if (at.some(({ gap, along }, i) => gap > 16 || along < 92 || paths[i].length - along < 92)) continue;
    const shift = offsets?.[e.id] ?? 0;
    if (e.tags.name) labels[e.id] = names?.[e.id] ?? e.tags.short_name ?? e.tags.name;
    stations.push([e.id, round(at[0].along + shift), round(at[1].along - shift)]);
  }
  return { tracks, labels, stations: stations.sort((a, b) => a[1] - b[1]) };
}

// A 24 m terrain cell can include the edge of the river on one
// side and a ramp on the other. Sample both tracks together and
// spread the resulting gentle grade across the bed. The platforms
// each get a single level and the grid blends out into the banks.
export function railBed(up, across, half, railway, fixed = []) {
  const [a, b] = railway.tracks.map(trackOf), cell = 2 * half / (across - 1);
  const path = [], count = Math.ceil(a.length / 12), step = a.length / count;
  const index = (v) => Math.max(0, Math.min(across - 2, Math.floor(v)));
  for (let k = 0; k <= count; k++) {
    const p = a.at(k * step), q = b.at(b.near(p.x, p.z).along);
    const x = (half + (p.x + q.x) / 2) / cell, z = (half + (p.z + q.z) / 2) / cell;
    const i = index(x), j = index(z), u = x - i, v = z - j;
    const line = (r) => up[r * across + i] * (1 - u) + up[r * across + i + 1] * u;
    path.push({ x, z, y: line(j) * (1 - v) + line(j + 1) * v });
  }
  const level = path.map((_, k) => {
    const span = path.slice(Math.max(0, k - 11), k + 12);
    return span.reduce((n, p) => n + p.y, 0) / span.length;
  });
  const rise = level.map(() => step * 0.013);
  for (const [, stop] of railway.stations) {
    const y = level[Math.round(stop / step)];
    for (let k = 0; k <= count; k++) if (Math.abs(stop - step * k) <= 120) {
      level[k] = y; rise[k] = 0;
    }
  }
  for (let k = 1; k <= count; k++) level[k] = Math.min(level[k], level[k - 1] + rise[k]);
  for (let k = count; k > 0; k--) level[k - 1] = Math.min(level[k - 1], level[k] + rise[k]);
  const seen = new Map();
  path.forEach(({ x, z }, k) => {
    const radius = 1.05 + 39 / cell, range = Math.ceil(radius);
    for (let i = Math.max(0, index(x) - range); i <= Math.min(across - 1, index(x) + range); i++) {
      for (let j = Math.max(0, index(z) - range); j <= Math.min(across - 1, index(z) + range); j++) {
        const q = j * across + i, gap = Math.hypot(x - i, z - j);
        if (gap < radius && gap < (seen.get(q)?.gap ?? Infinity)) seen.set(q, { k, gap });
      }
    }
  });
  for (const q of fixed) seen.delete(q);
  const out = up.slice();
  for (const [q, { k, gap }] of seen) {
    const fade = Math.min(1, Math.max(0, (39 + (1.05 - gap) * cell) / 26));
    out[q] = up[q] + (level[k] - up[q]) * fade * fade * (3 - 2 * fade);
  }
  return out;
}

/** Keep viaducts above the overhead lines and all their supporting
 * columns clear of the train, including the two legs of a wide road. */
export function nearRail(railway) {
  if (!railway) return;
  const size = 60, rows = new Map();
  for (const line of railway.tracks) for (let i = 2; i < line.length; i += 2) {
    const x = line[i - 2] / 2, y = line[i - 1] / 2, u = line[i] / 2, v = line[i + 1] / 2;
    const dx = u - x, dy = v - y, l = dx * dx + dy * dy || 1;
    const segment = (a, b) => {
      const t = Math.min(1, Math.max(0, ((a - x) * dx + (b - y) * dy) / l));
      return Math.hypot(a - x - t * dx, b - y - t * dy);
    };
    for (let j = Math.floor((Math.min(y, v) - 24) / size); j <= Math.floor((Math.max(y, v) + 24) / size); j++) {
      for (let k = Math.floor((Math.min(x, u) - 24) / size); k <= Math.floor((Math.max(x, u) + 24) / size); k++) {
        const key = k * 100000 + j;
        if (!rows.has(key)) rows.set(key, []);
        rows.get(key).push(segment);
      }
    }
  }
  return (x, y, r) => rows.get(Math.floor(x / size) * 100000 + Math.floor(y / size))?.some((f) => f(x, y) < r) ?? false;
}

// A straight car sweeps out more room on a curve. Measure its
// platform side in each cross section as both ends and the center
// pass. A single offset leaves a wide gap on straight platforms.
export function platformOffset(track, at) {
  const p = track.point(at);
  let reach = 0;
  for (let k = -10; k <= 10; k++) {
    const m = k * CAB / 20;
    const { x, z, dx, dz } = carriage(track, at - m, () => 0);
    reach = Math.max(reach, (x - p.x + m * dx) * p.dz - (z - p.z + m * dz) * p.dx);
  }
  return Math.ceil(100 * (WIDTH / 2 + reach + 0.105)) / 100;
}

// Keep the platform separate from the hall or roof. Some of the
// station buildings cover only their entrances on the city map.
// A shaded waiting area and a yellow strip follow the full curve.
export function platformsOf(railway, shades, next) {
  const parts = [], tracks = railway.tracks.map(trackOf);
  for (const stop of railway.stations) {
    const { edge, middle } = islandAt(tracks, stop);
    const group = next();
    const block = (ring, base, top, color, roof = color) => {
      const points = ring.map((p) => p.map((v) => Math.round(v * 200) / 100));
      if (area(points) < 0) points.reverse();
      parts.push([top * 2, base * 2, 6, 0, 0, 3, color, roof, group, 0, ...points.flat()]);
    };
    // Extra resolution on the platform at Hebraica, which lies on
    // a curve. Keep both long edges pinned to the same samples.
    const run = Array.from({ length: 37 }, (_, j) => 5 * j - 90);
    const strip = (a, b) => [...run.map(a), ...run.map(b).reverse()];
    const offset = tracks.map((track, i) => run.map((m) => platformOffset(track, stop[1 + i] + (i ? -m : m))));
    const side = (i, r) => (m, j) => edge(i, m, offset[i][j] + r);
    block(strip(side(0, 0), side(1, 0)), 0, 1.45, "#826f5a", "#b6b5ad");
    for (const i of [0, 1]) {
      block(strip(side(i, 0.34), side(i, 0.57)), 1.448, 1.47, "#f2c247");
    }
    // Where the map records only the access hall, use a light stop
    // shelter along the island. Leave the halls to their own drawings.
    const shelter = shades?.[stop[0]];
    if (!shelter) continue;
    for (const [left, right] of [[-88, shelter.from], [shelter.to, 88]]) {
      const bays = Math.ceil((right - left) / 10);
      for (let i = 0; i < bays; i++) {
        const a = left + i * (right - left) / bays, b = left + (i + 1) * (right - left) / bays, m = (a + b) / 2;
        const band = (u, v, y0, y1, paint) => block([middle(u, -3.55), middle(u, 3.55), middle(v, 3.55), middle(v, -3.55)], y0, y1, paint);
        block([middle(m - 0.26, -0.26), middle(m + 0.26, -0.26), middle(m + 0.26, 0.26), middle(m - 0.26, 0.26)], 1.45, 4.9, shelter.post);
        band(m - 0.14, m + 0.14, 4.71, 5.07, shelter.post);
        band(a, b, 5.07, 5.28, "#c0c1ba");
        if (shelter.solar) {
          block([middle(a + 0.13, -3), middle(a + 0.13, 3), middle(b - 0.13, 3), middle(b - 0.13, -3)], 5.27, 5.36, "#545e6b");
        }
      }
    }
  }
  return parts;
}
