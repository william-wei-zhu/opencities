import { flatten } from "./data.ts";
import { lineOf, type Point, type Rails } from "./rails.ts";

type Location = [lat: number, lon: number];
type Call = { route: number; stop: number; service: "7" | "<7>" };
type Train = Point & { dx: number; dz: number };
/** A point on edge i to i+1 of platforms[index], with a unit normal toward the train. */
type Deck = Train & { index: number; edge: number };
type Face = {
  direction: "Manhattan" | "Flushing";
  level: "elevated" | "lower" | "upper";
  calls: Call[];
  decks: Deck[];
};

// OpenStreetMap contributors, ODbL. The calls are near opposite ends, not at
// station centers. Entrance bearings are sign hints, not surveyed stair axes.
// See New York's SOURCES.md for the level assignments and access gaps.
const stations: {
  name: string;
  entrances: [Location, number][];
  faces: [Location, Face["direction"], Face["level"]][];
}[] = [
  {
    name: "Court Sq",
    entrances: [[[40.746219, -73.945751], 21], [[40.7461378, -73.9454254], 356], [[40.7461498, -73.9452565], 334]],
    faces: [[[40.746366, -73.945505], "Manhattan", "elevated"], [[40.747788, -73.944981], "Flushing", "elevated"]],
  },
  {
    name: "Queensboro Plaza",
    entrances: [[[40.7503036, -73.9402286], 120], [[40.7508224, -73.9396848], 211]],
    faces: [[[40.750914, -73.94105], "Manhattan", "lower"], [[40.750235, -73.939499], "Flushing", "upper"]],
  },
];

// Match the viewer's horizontal chainage, including the packing correction.
function callsOf(data: Rails) {
  const calls: { call: Call; train: Train }[] = [];
  data.routes.forEach(({ name, line, long, stops, hidden }, route) => {
    if ((name !== "7" && name !== "<7>") || !long) return;
    const points = lineOf(line), at = [0];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      at.push(at[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    stops.forEach(([distance], stop) => {
      if (hidden.some(([from, to]) => from <= distance && distance <= to)) return;
      const along = distance * at.at(-1)! / long, i = at.findIndex((d) => d >= along);
      if (i < 1) return;
      const a = points[i - 1], b = points[i], length = at[i] - at[i - 1], t = (along - at[i - 1]) / length;
      const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y), z = a.z + t * (b.z - a.z);
      calls.push({ call: { route, stop, service: name }, train: { x, y, z, dx: (b.x - a.x) / length, dz: (b.z - a.z) / length } });
    });
  });
  return calls;
}

function beside(ring: Point[], index: number, train: Train): Deck | undefined {
  let best: Deck | undefined, nearest = 3;
  ring.forEach((a, edge) => {
    const b = ring[(edge + 1) % ring.length], u = b.x - a.x, v = b.z - a.z, length = Math.hypot(u, v);
    if (!length || Math.abs(u * train.dx + v * train.dz) < 0.95 * length) return;
    const t = Math.max(0, Math.min(1, ((train.x - a.x) * u + (train.z - a.z) * v) / (length * length)));
    const x = a.x + t * u, y = a.y + t * (b.y - a.y), z = a.z + t * v;
    const distance = Math.hypot(train.x - x, train.z - z);
    // The builder puts the platform 0.76 m over the adjacent rail.
    if (distance >= nearest || Math.abs(y - train.y - 0.76) > 0.35) return;
    const side = Math.sign((train.x - x) * v - (train.z - z) * u);
    if (!side) return;
    nearest = distance;
    best = { index, edge, x, y, z, dx: side * v / length, dz: -side * u / length };
  });
  return best;
}

/** Elevated Flushing Line calls only. Multiple decks are alternatives, not
 * separate signs: Queensboro's packed islands have lost their vertical separation.
 * No entrance is a walkable link until its intermediate landings are known. */
export function nycStations(data: Rails, center: Location) {
  const project = flatten(center), calls = callsOf(data), rings = data.platforms.map((p) => lineOf(p));
  const position = (at: Location) => {
    const [east, north] = project(at);
    return { x: east / 2, z: -north / 2 };
  };
  return stations.flatMap((station) => {
    const faces: Face[] = [];
    for (const [at, direction, level] of station.faces) {
      const { x, z } = position(at);
      const face: Face = { direction, level, calls: [], decks: [] };
      for (const { train, call } of calls) {
        if (Math.hypot(x - train.x, z - train.z) > 10) continue;
        const forward = level === "elevated" ? -train.dz : train.dx;
        if ((direction === "Flushing" ? forward : -forward) < 0.8) continue;
        const decks = rings.map((ring, i) => beside(ring, i, train)).filter((d): d is Deck => !!d);
        if (!decks.length) continue;
        face.calls.push(call);
        for (const deck of decks) if (!face.decks.some((d) => d.index === deck.index)) face.decks.push(deck);
      }

      if (face.calls.length) faces.push(face);
    }
    const entrances = station.entrances.map(([at, facing]) => ({ at: [...at] as Location, facing, ...position(at) }));
    return faces.length ? [{ name: station.name, faces, entrances, streetToDeck: null }] : [];
  });
}

/** Back edges only, facing the train. Never stretch a screen across an
 * irregular outline, an island, or the end where people change levels. */
export function courtScreens(data: Rails, court: ReturnType<typeof nycStations>[number]) {
  const screens: [Point, Point][] = [];
  if (court.name !== "Court Sq") return screens;
  for (const face of court.faces) {
    if (face.decks.length !== 1) continue;
    const { index, edge, dx, dz } = face.decks[0], ring = lineOf(data.platforms[index]);
    if (ring.length !== 4) continue;
    const a = ring[(edge + 2) % 4], b = ring[(edge + 3) % 4];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 150 || length > 180 || Math.abs((b.x - a.x) * dx + (b.z - a.z) * dz) > 1) continue;
    const at = (s: number) => ({
      x: a.x + s * (b.x - a.x) + dx * 0.06, z: a.z + s * (b.z - a.z) + dz * 0.06,
      y: a.y + s * (b.y - a.y),
    });
    const half = 66 / length * Math.sign((b.x - a.x) * dz - (b.z - a.z) * dx);
    screens.push([at(0.5 - half), at(0.5 + half)]);
  }
  return screens;
}
