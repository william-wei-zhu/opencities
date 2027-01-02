import { courtScreens, nycStations } from "./nyc-stations.ts";
import { flushingPanels } from "./flushing-panels.ts";
import { deltas, GAP, lineOf, type Point, type Rails } from "./rails.ts";
import { distances, extendTunnel } from "./subway.ts";

// Projected OSM ways 903617598 and 903617599, in order from the portal
// toward Manhattan. Only the platform's inner lip follows the packed rails.
const sections = [
  {
    mouth: { x: 3157, z: 1926.6, y: 7.1 }, join: { x: 3078.1, z: 1951, y: 6.5 },
    tie: { x: 2962.7, z: 1975.2, y: 1.9 }, limit: { x: 2589.5, z: 1886.7, y: 1.1 },
    rebuilt: { join: { x: 3062.9, z: 1955.7, y: 7.1 }, bend: { x: 3001.3, z: 1972.1, y: 4.2 } },
    ends: [[3154.60, 1925.77], [2981.35, 1972.16]],
    wall: [[3153.57, 1922.45], [3038.86, 1958.72], [3000.66, 1967.90], [2981.34, 1969.52]],
  },
  {
    mouth: { x: 3158.3, z: 1930.7, y: 7.1 }, join: { x: 3081.4, z: 1954.7, y: 6.6 },
    tie: { x: 2963.3, z: 1979.9, y: 1.8 }, limit: { x: 2587.6, z: 1890.6, y: 1.1 },
    rebuilt: { join: { x: 3105.8, z: 1947, y: 5.6 }, bend: { x: 3002.8, z: 1976.5, y: 4.2 } },
    ends: [[3157.13, 1933.18], [2985.42, 1979.82]],
    wall: [[3157.82, 1935.93], [3043.11, 1971.73], [3003.57, 1981.46], [2985.64, 1982.53]],
  },
];

/** Open the pair together. Do not move an unmatched route, invent a missing
 * stop, or duplicate a platform if a future map already includes it. */
export function flushingLine(original: Rails, center: [number, number]) {
  const court = nycStations(original, center).find((station) => station.name === "Court Sq");
  if (!court) return;
  const lines = ["7", "<7>"];
  let data = original;
  const tubes: number[][] = [], decks: number[] = [], calls: { deck: number; route: number }[] = [];
  for (const [side, section] of sections.entries()) {
    const face = court.faces.find((f) => f.direction === (side ? "Flushing" : "Manhattan"));
    if (face?.decks.length !== 1) return;
    const { index: deck, edge: lip } = face.decks[0], ring = lineOf(original.platforms[deck]);
    const first = ring[lip], lastCorner = ring[(lip + 1) % ring.length];
    const { mouth, ends, wall, rebuilt } = section;
    let next = extendTunnel(data, { ...section, lines });
    const fresh = next === data;
    if (fresh) next = extendTunnel(data, { ...section, lines, join: rebuilt.join });
    if (next === data) return;
    const index = next.tracks.findIndex((t, i) => t !== data.tracks[i]);
    const lead = next.tracks[index], path = lineOf(lead, 1);
    const tie = fresh ? { ...section.tie, y: 2.2 } : section.tie;
    const last = path.findIndex((p) => p.x === tie.x && p.y === tie.y && p.z === tie.z);
    if (last < 2) return;
    const span = path.slice(0, last + 1);
    // Suppress the surface hill in the packed heights. The rebuilt profile
    // steepens at the last bend on the platform, which must remain in place.
    const bend = fresh ? rebuilt.bend : tie;
    if (!span.some((p) => p.x === bend.x && p.y === bend.y && p.z === bend.z)) return;
    const grade = (x: number) => {
      const [a, b] = x >= bend.x ? [mouth, bend] : [bend, tie];
      return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
    };
    if (span.some((p, i) => Math.abs(grade(p.x) - p.y) > 2 || (i && p.x >= span[i - 1].x))) return;
    for (const p of span) p.y = grade(p.x);
    const tube = [lead[0], ...deltas(path)];
    next.tracks[index] = tube;
    tubes.push(tube);
    const { at, nearest } = distances(span);
    const [from, to] = ends.map(([x, z]) => nearest({ x, z, y: 0 }).along);
    const floor = ([x, z]: number[]) => ({ x, z, y: grade(x) + 0.76 });
    const edge = [from, ...at.filter((s) => s > from && s < to), to].map((s) => {
      const i = at.findIndex((d) => d >= s), a = span[i - 1], b = span[i];
      const length = at[i] - at[i - 1], t = (s - at[i - 1]) / length;
      const k = (side ? -1.65 : 1.65) / length;
      return floor([a.x + t * (b.x - a.x) - k * (b.z - a.z), a.z + t * (b.z - a.z) + k * (b.x - a.x)]);
    });
    if (original.platforms.some((flat) => lineOf(flat).some((p) => {
      const q = nearest(p);
      return q.along >= from && q.along <= to && q.far < 6 && Math.abs(p.y - grade(p.x) - 0.76) < 1;
    }))) return;
    decks.push(data.platforms.length);
    const route = face.calls[0].route;
    calls.push({ deck, route }, { deck: data.platforms.length, route });
    next.platforms = [...data.platforms, deltas([...edge, ...wall.map(floor).reverse()])];
    for (const [i, route] of next.routes.entries()) {
      if (route === data.routes[i]) continue;
      const line = lineOf(route.line), distancesOnRoute = distances(line);
      const start = line.findIndex((p) => p.x === mouth.x && p.z === mouth.z);
      for (let j = 0; j <= last; j++) line[start + (side ? -j : j)].y = span[j].y;
      const scale = route.long / distancesOnRoute.at.at(-1)!;
      const stops = route.stops.slice();
      // Center the actual cars on each boarding edge. The timetable's
      // consist length includes one more gap than the distance nose to tail.
      const call = face.calls.find((c) => c.route === i);
      const a = distancesOnRoute.nearest(first), b = distancesOnRoute.nearest(lastCorner);
      if (!call || a.far > 3 || b.far > 3) return;
      const courtAt = (a.along + b.along) / 2;
      const huntersAt = distancesOnRoute.at[start] + (side ? -1 : 1) * (from + to) / 2;
      for (const [along, radius] of [[courtAt, 100], [huntersAt, 190]]) {
        const s = along * scale - GAP / 2;
        const matches = stops.filter(([d]) => Math.abs(d - s) < radius);
        if (matches.length !== 1 || route.hidden.some(([a, b]) => a <= s && s <= b)) return;
        if (along === courtAt && matches[0] !== stops[call.stop]) return;
        stops[stops.indexOf(matches[0])] = [s, matches[0][1]];
      }
      next.routes[i] = { ...route, stops, line: deltas(line) };
    }
    data = next;
  }
  const { nearest } = distances(lineOf(tubes[0], 1));
  const lampAt = (p: Point) => nearest(p).along;
  const panels = flushingPanels(courtScreens(original, court), tubes, lampAt);
  return { data, decks, calls, panels, tubes, lamps: (track: number[]) => tubes.includes(track) ? lampAt : undefined };
}
