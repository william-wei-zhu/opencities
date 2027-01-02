import { flatten } from "./data.ts";
import type { Footing } from "./footing.ts";
import { deltas, lineOf, ROOFED, type Point, type Rails } from "./rails.ts";
import { stationStairs, type Entrance } from "./station-stairs.ts";

/** Platform midpoints in route order. Side platforms take the outward entrance first, then the return. */
export type SubwayStop = [name: string, lat: number, lon: number, length: number, sides: boolean, ...entrances: Entrance[]];
type Survey = { line: string; stops: SubwayStop[]; trainLength: number; approaches: [lat: number, lon: number][] };
type Station = Point & { half: number; sides: boolean; entries: Entrance[] };

export function distances(line: Point[]) {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const nearest = (p: Point) => {
    let best = Infinity, along = 0;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], dx = line[i].x - a.x, dz = line[i].z - a.z;
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const d = (a.x + t * dx - p.x) ** 2 + (a.z + t * dz - p.z) ** 2;
      if (d < best) { best = d; along = at[i - 1] + t * (at[i] - at[i - 1]); }
    }
    return { far: Math.sqrt(best), along };
  };
  return { at, nearest };
}

/** A matched side platform (or one half of an island) has just one boarding edge. */
export function boardingStripe({ ring, faces }: ReturnType<Footing["platform"]>, route: number[], inward: number) {
  const { nearest } = distances(lineOf(route));
  const lip = ring.map((p) => nearest(p).far < 2.5);
  const first = lip.findIndex((v, i) => v && !lip.at(i - 1));
  if (first < 0) return;
  const edge = ring.slice(first).concat(ring.slice(0, first)).slice(0, lip.filter(Boolean).length);
  if (edge.length < 2 || edge.some((_, i) => !lip[(first + i) % ring.length])) return;
  const strip = edge.map((p, i) => {
    const a = edge[Math.max(0, i - 1)], b = edge[Math.min(edge.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, k = inward / Math.hypot(dx, dz);
    return [0.95, 1.2].map((d) => ({ x: p.x + dz * k * d, z: p.z - dx * k * d }));
  });
  // Clip the deck triangles to the stripe. Even a short flat strip can disappear
  // into the platform where two triangles meet at a change of grade.
  const triangles: Point[] = [];
  for (let i = 1; i < strip.length; i++) {
    const [a, d] = strip[i - 1], [b, c] = strip[i];
    for (const face of faces) {
      let polygon = face.map((j) => ring[j]);
      for (const [u, v] of [[a, b], [b, c], [c, d], [d, a]]) {
        if (polygon.length < 3) break;
        const side = (p: Point) => inward * ((p.x - u.x) * (v.z - u.z) - (p.z - u.z) * (v.x - u.x));
        const inside: Point[] = [];
        let p = polygon.at(-1)!;
        for (const q of polygon) {
          const s = side(p), t = side(q);
          if (s * t < 0) {
            const f = s / (s - t);
            inside.push({ x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y), z: p.z + f * (q.z - p.z) });
          }
          if (t >= 0) inside.push(q);
          p = q;
        }
        polygon = inside;
      }
      for (let j = 2; j < polygon.length; j++) triangles.push(polygon[0], polygon[j - 1], polygon[j]);
    }
  }
  if (triangles.length) return triangles;
}

/** One physical lead, in scene meters. Supply exact mapped vertices, ordered
 * into the tunnel regardless of travel direction. `join` is the first trusted
 * route height beyond the lead; `limit` includes room for the last visible car. */
type TunnelSection = { lines: string[]; mouth: Point; join: Point; limit: Point };

const same = (a: Point, b: Point) => a.x === b.x && a.z === b.z && a.y === b.y;

/** Extend only an endpoint gap. Local and express must agree on the entire
 * section. Keep the lead's actual height and fit the train to the same bed. */
export function extendTunnel(data: Rails, { lines, mouth, join, limit }: TunnelSection): Rails {
  const leads = data.tracks.filter((t) => t[0] >= ROOFED && t.length >= 7 &&
    t[1] === mouth.x * 10 && t[2] === -mouth.z * 10 && t[3] === mouth.y * 10);
  if (leads.length !== 1) return data;
  const lead = lineOf(leads[0], 1), tip = lead.at(-1)!;
  const stub = distances(lead);
  // rails.ts keeps a whole car visible until its trailing end is 36 m
  // inside a hidden range. Leave that run-out inside the verified tube.
  const pad = 36 + Math.max(...Object.values(data.cars).map((c) => c.long), 0);
  const routes = data.routes.slice(), matched = new Set<string>();
  let tube: Point[] | undefined;
  for (const [index, route] of data.routes.entries()) {
    if (!lines.includes(route.name)) continue;
    const line = lineOf(route.line), portal = line.findIndex((p) => same(p, mouth));
    if (portal < 0) continue;
    const { at } = distances(line), scale = at.at(-1)! / route.long;
    const gap = route.hidden.find(([a, b]) => Math.abs(at[portal] - (a || b) * scale) < 1 &&
      (a === 0 ? b < route.long - 1 : Math.abs(b - route.long) <= 0.55));
    if (!gap) return data;
    const reverse = gap[0] === 0;
    if (reverse) line.reverse();
    const start = reverse ? line.length - 1 - portal : portal;
    const path = line.slice(start), end = path.findIndex((p) => same(p, limit));
    const tie = path.findIndex((p) => same(p, join));
    if (tie < 1 || end < tie) return data;
    const { nearest, at: along } = distances(path.slice(0, end + 1));
    const first = nearest(tip).along, run = along[tie] - first;
    if (!(run > 0.1 && run <= 50) || Math.abs(first - stub.at.at(-1)!) > 0.25 ||
      lead.some((p) => nearest(p).far > 0.25)) return data;
    for (let i = 1; i < tie && along[i] <= first + 0.1; i++) {
      if (stub.nearest(path[i]).far > 0.25 || Math.abs(path[i].y - tip.y) > 2 + (first - along[i]) * 0.07) return data;
    }

    // Packed routes can jump vertically at the end of the short roofed
    // track. Retain every bend, grading only to the supplied tie-in.
    const section = lead.slice();
    for (let i = 1; i <= end; i++) {
      if (along[i] <= first + 0.1) continue;
      const p = path[i], prev = section.at(-1)!;
      const y = i < tie ? tip.y + (join.y - tip.y) * (along[i] - first) / run : p.y;
      const span = Math.hypot(p.x - prev.x, p.z - prev.z);
      if (!span || Math.abs(y - prev.y) > span * 0.07 + 0.1 || Math.abs(y - p.y) > 2) return data;
      section.push({ ...p, y });
    }
    if (tube && (tube.length !== section.length || tube.some((p, i) => !same(p, section[i])))) return data;
    tube = section;
    line.splice(start, end + 1, ...section);
    if (reverse) line.reverse();
    const updated = distances(line).at, ratio = route.long / updated.at(-1)!;
    const stop = updated[reverse ? line.length - start - section.length : start + section.length - 1] * ratio;
    const rest: [number, number] = reverse ? [0, stop + pad] : [stop - pad, gap[1]];
    if (!(rest[0] >= gap[0] && rest[1] <= gap[1] && rest[1] - rest[0] > 2 * pad)) return data;
    routes[index] = { ...route, line: deltas(line), hidden: route.hidden.map((h) => h === gap ? rest : h) };
    matched.add(route.name);
  }
  if (!tube || !lines.every((name) => matched.has(name))) return data;
  const tracks = data.tracks.slice();
  tracks[tracks.indexOf(leads[0])] = [leads[0][0], ...deltas(tube)];
  return { ...data, tracks, routes };
}

/** Match the two short roofed leads that the builder kept, not the track numbers in one build. */
function through(route: Rails["routes"][number], leads: { track: number[]; line: Point[] }[], stations: Station[]) {
  const line = lineOf(route.line), { at, nearest } = distances(line);
  const scale = at.at(-1)! / route.long;
  const point = (s: number) => {
    if (s <= 0) return line[0];
    if (s >= at.at(-1)!) return line.at(-1)!;
    const i = at.findIndex((d) => d > s), a = line[i - 1], b = line[i], t = (s - at[i - 1]) / (at[i] - at[i - 1]);
    return { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z), y: a.y + t * (b.y - a.y) };
  };
  const calls = stations.map(nearest);
  const hidden = route.hidden.find(([a, b]) => calls.every(({ along, far }) => far < 12 && along > a * scale && along < b * scale));
  if (!hidden) return;
  const [start, end] = hidden.map((d) => {
    const p = point(d * scale);
    return leads.find(({ line: [a] }) => Math.hypot(a.x - p.x, a.z - p.z) < 1);
  });
  if (!start || !end || start === end) return;
  const first = nearest(start.line.at(-1)!).along, last = nearest(end.line.at(-1)!).along;
  if (calls.some(({ along }, i) => along - stations[i].half <= first || along + stations[i].half >= last)) return;
  const middle = line.filter((_, i) => at[i] > first + 0.2 && at[i] < last - 0.2);
  const track = [start.track[0], ...deltas([...start.line, ...middle, ...end.line.slice().reverse()])];
  const stops = route.stops.slice();
  // Stop nodes often mark the front of a train. The timetable puts its middle there.
  const center = (at: number) => {
    const i = stops.findIndex(([s]) => Math.abs(s - at / scale) < 115);
    if (i < 0) return false;
    stops[i] = [at / scale, stops[i][1]];
    return true;
  };
  if (!calls.every(({ along }) => center(along))) return;
  /** Follow bends in the line even where the map gives just the ends of a platform. */
  const edge = (index: number, offset: number) => {
    const { along } = calls[index], { half } = stations[index];
    const from = along - half, to = along + half;
    const path = [point(from), ...line.filter((_, i) => at[i] > from + 0.1 && at[i] < to - 0.1), point(to)];
    return path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z;
      const k = offset / Math.hypot(dx, dz);
      return { x: p.x - k * dz, z: p.z + k * dx, y: p.y + 0.76 };
    });
  };
  return {
    start, end, track, edge, forward: calls[0].along < calls[1].along,
    approach(p: Point) { const { far, along } = nearest(p); if (far < 12) center(along); },
    route: { ...route, stops, hidden: route.hidden.filter((h) => h !== hidden) },
  };
}

/** A surveyed pair of right-running tracks under a level street. Other tunnels still fade out behind their portals. */
export function subway(data: Rails, center: [number, number], survey: Survey) {
  if (survey.stops.length < 2) return { data };
  const project = flatten(center), spot = (lat: number, lon: number) => {
    const [x, y] = project([lat, lon]);
    return { x: x / 2, z: -y / 2, y: 0 };
  };
  const stations = survey.stops.map(([, lat, lon, length, sides, ...entries]) => ({
    ...spot(lat, lon), half: Math.max(survey.trainLength, length) / 2, sides, entries,
  }));
  const leads = data.tracks.filter((t) => t[0] >= ROOFED).map((track) => ({ track, line: lineOf(track, 1) }));
  const ways = data.routes.map((r) => r.name === survey.line && r.hidden.length ? through(r, leads, stations) : undefined);
  const out = ways.find((w) => w?.forward), back = ways.find((w) => w && !w.forward);
  if (!out || !back || new Set([out.start, out.end, back.start, back.end]).size !== 4) return { data };
  const tracks = data.tracks.slice(), of = data.of?.slice();
  const routes = data.routes.slice();
  for (const w of [out, back]) {
    for (const p of survey.approaches) w.approach(spot(...p));
    routes[ways.indexOf(w)] = w.route;
    tracks[tracks.indexOf(w.start.track)] = w.track;
    const i = tracks.indexOf(w.end.track);
    tracks.splice(i, 1); of?.splice(i, 1);
  }
  const platforms = data.platforms.slice(), access = stationStairs();
  stations.forEach(({ sides, entries }, i) => {
    const stands = sides ? [out, back].map((w) => [w.edge(i, 1.65), w.edge(i, 5.4).reverse()]) : [[out.edge(i, -1.65), back.edge(i, -1.65)]];
    stands.forEach(([a, b], j) => {
      platforms.push(deltas([...a, ...b]));
      const entry = entries[j];
      if (entry) access.add(a, b, spot(entry[0], entry[1]), entry[2], sides, survey.stops[i][0]);
    });
  });
  // The two paths run in opposite directions. Measure the lamps on both from
  // the same path, including at the overlapping edges of the floor and roof.
  const { nearest } = distances(lineOf(out.track, 1));
  return { data: { ...data, tracks, of, platforms, routes }, access, tubes: [out.track, back.track], lampAt: (p: Point) => nearest(p).along };
}
