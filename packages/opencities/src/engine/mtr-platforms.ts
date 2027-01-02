import { mtrStations } from "./mtr-stations.ts";
import { deltas, lineOf, type Point, type Rails } from "./rails.ts";
import { distances } from "./subway.ts";

function axis(line: Point[]) {
  const { at, nearest } = distances(line);
  const sample = (along: number) => {
    const i = at.findIndex((s, j) => j > 0 && s >= along);
    const a = line[i - 1], b = line[i], length = at[i] - at[i - 1], t = (along - at[i - 1]) / length;
    return {
      x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z), y: a.y + t * (b.y - a.y),
      dx: (b.x - a.x) / length, dz: (b.z - a.z) / length,
    };
  };
  return { at, nearest, sample };
}

/** Opt in only for Hong Kong's three-car SIL pilot. The two OSM halves of
 * Wong Chuk Hang's island share a four-corner seam (Hong Kong SOURCES.md).
 * The west lip is ~3.2 m off the running line; on the east a long triangle
 * cuts across a change of grade. Refit only the lips, keeping the seam and
 * mapped platform lengths. The builder's 1.7 m clearance and 0.76 m rise are
 * estimates, not a survey. Don't move the trains, rails or scheduled stops. */
export function alignMtrPlatforms(data: Rails, center: [number, number], stations = mtrStations(data, center)): Rails {
  const calls = stations.find((s) => s.building === "w302998785")?.calls;
  if (calls?.length !== 2) return data;
  const [a, b] = calls;
  if (a.deck === b.deck || a.route === b.route || a.dx * b.dx + a.dz * b.dz > -0.99) return data;

  const bridges = data.tracks.filter(([kind]) => kind >= 2 && kind <= 5).map((t) => axis(lineOf(t, 1)));
  const platforms = data.platforms.slice();
  for (const call of calls) {
    const way = data.routes[call.route], path = axis(lineOf(way.line));
    const west = call.dx < 0, ring = lineOf(data.platforms[call.deck]);
    const opposite = lineOf(data.platforms[call === a ? b.deck : a.deck]);
    const shared = ring.map((p) => opposite.some((q) => p.x === q.x && p.z === q.z && p.y === q.y));
    const start = shared.findIndex((v, i) => v && !shared.at(i - 1));
    if (start < 0 || ring.length !== (west ? 7 : 8) ||
      ring.some((_, i) => shared[(start + i) % ring.length] !== (i < 4))) return data;
    const ordered = ring.slice(start).concat(ring.slice(0, start));
    const seam = ordered.slice(0, 4), lip = ordered.slice(4).reverse();
    const along = (p: Point) => path.nearest(p).along;
    const from = along(lip[0]), to = along(lip.at(-1)!), scale = path.at.at(-1)! / way.long;
    const [stop, wait] = way.stops[call.stop];
    if (wait < 4 || Math.abs(to - from - 76) > 1 || Math.abs((from + to) / 2 - stop * scale) > 1 ||
      way.hidden.some(([lo, hi]) => lo * scale <= to && hi * scale >= from)) return data;

    // In both directions the island is on the same side of travel. Require
    // the original paired outlines, not just two decks near the station.
    // The shared seam was graded from the closer, eastbound track.
    for (const side of [seam, lip]) {
      const expected = side === seam ? (west ? 7.9 : 6.3) : (west ? 3.2 : 1.75);
      let last = -Infinity;
      for (const p of side) {
        const s = along(p), q = path.sample(s);
        const off = (p.z - q.z) * q.dx - (p.x - q.x) * q.dz;
        if (s <= last || !(Math.abs(off - expected) <= 0.2)) return data;
        if ((side === lip || !west) && !(Math.abs(p.y - q.y - 0.76) <= 0.2)) return data;
        last = s;
      }
    }
    if (Math.abs(along(seam[0]) - from) > 0.2 || Math.abs(along(seam.at(-1)!) - to) > 0.2) return data;

    // Sample opposite each interior seam corner and at every change of
    // running grade. The route and bridge are simplified independently.
    const knots = [from, ...seam.slice(1, -1).map(along), ...path.at.filter((s) => s > from && s < to), to];
    knots.sort((u, v) => v - u);
    if (knots.some((s, i) => i && knots[i - 1] - s < 1)) return data;
    const points = knots.map(path.sample);
    const matches = bridges.filter((track) => points.some((p) => track.nearest(p).far < 0.25));
    if (matches.length !== 1) return data;
    for (const p of points) {
      const { far, along } = matches[0].nearest(p);
      if (far > 0.25 || !(Math.abs(matches[0].sample(along).y - p.y) <= 0.25)) return data;
    }
    const edge = points.map((p) => ({ x: p.x - 1.7 * p.dz, z: p.z + 1.7 * p.dx, y: p.y + 0.76 }));
    platforms[call.deck] = deltas([...seam, ...edge]);
  }
  return { ...data, platforms };
}

export function southIslandLine(data: Rails, center: [number, number]) {
  const stations = mtrStations(data, center);
  const aligned = alignMtrPlatforms(data, center, stations);
  if (aligned !== data) return { data: aligned, calls: stations.flatMap((s) => s.calls) };
}
