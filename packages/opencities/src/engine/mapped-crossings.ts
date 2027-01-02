import { sites } from "../builder/geo.mjs";
import { crossingLights } from "./crossing-lights.ts";
import { pavedTracks } from "./embedded-rails.ts";
import { pairs } from "./facades.ts";
import type { Crossing, gatesOf } from "./gates.ts";
import type { Ground } from "./hills.ts";
import type { Railway } from "./rails.ts";
import { joined, type Road } from "./traffic.ts";

type Rows = NonNullable<Railway["equipment"]>["crossings"];
type Streets = Parameters<typeof gatesOf>[0];
type Equipment = { width: number; flags: 1 | 2 | 3 };
type Site = Equipment & { x: number; z: number; y: number };
type Entry = [number, number, Site];
type GateRoad = NonNullable<Crossing["road"]>;
type Candidate = [number, number, { crossing: Crossing; road: GateRoad }];
export type CrossingRoute = { crossing: Crossing; reversed: boolean };
const LEVEL = 1.6, NEAR = 1.5; // gatesOf's height tolerance; road and track rounding in railEquipment.
const SAME = 0.01;

function index(rows: NonNullable<Rows>) {
  // Sparse points, long road segments: use 256 m cells instead of sites' usual 32 m.
  const scale = 1 / 8, points: Entry[] = [];
  for (const [, east, north, up, width, flags] of rows) {
    if (!(width > 0) || ![east, north, up, width].every(Number.isFinite) || (flags !== 1 && flags !== 2 && flags !== 3)) continue;
    const x = east / 10, z = -north / 10;
    points.push([x * scale, z * scale, { x, z, y: up / 10, width, flags }]);
  }
  const { mark, blocked } = sites(points);
  return {
    blocked,
    near(ax: number, az: number, bx: number, bz: number, reach: number, visit: (entry: Entry) => boolean | void) {
      mark((Math.min(ax, bx) - reach) * scale, (Math.min(az, bz) - reach) * scale,
        (Math.max(ax, bx) + reach) * scale, (Math.max(az, bz) + reach) * scale, visit);
    },
  };
}

/** Index the few crossing nodes, not the whole city's roads. Mark off those on a
 * car route first, leaving the original traffic gates in charge of its queues. */
export function mappedStreets(roads: Road[], rows: Rows, traffic: Streets = []): Streets {
  if (!rows?.length) return [];
  const { near, blocked } = index(rows), widths = new Set(rows.map((r) => r[4]));
  const check = (ax: number, az: number, bx: number, bz: number, reach: number, road?: Road, from?: number, to?: number) => {
    const dx = bx - ax, dz = bz - az, length = dx * dx + dz * dz;
    if (!length) return;
    let found = false;
    near(ax, az, bx, bz, reach, ([, , { x, z, y, width }]) => {
      if (road && road[0] !== width) return;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length));
      if (Math.hypot(x - ax - t * dx, z - az - t * dz) > reach) return;
      if (from !== undefined && to !== undefined && Math.abs(from + t * (to - from) - y) >= LEVEL) return;
      found = true;
      return !road;
    });
    return found;
  };
  for (const { points, heights } of traffic) for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    check(a.x, -a.y, b.x, -b.y, NEAR, undefined, heights?.[i - 1], heights?.[i]);
    if (blocked.size === rows.length) return [];
  }
  // Include the next piece when a street ends between two tracks within gatesOf's
  // 24 m cluster. After joining, keep only streets actually through a node.
  const within = (reach: number) => (r: Road) => {
    if (!widths.has(r[0])) return false;
    for (let i = 3; i < r.length; i += 2) if (check(r[i - 2] / 2, -r[i - 1] / 2, r[i] / 2, -r[i + 1] / 2, reach, r)) return true;
    return false;
  };
  return joined(roads.filter(within(24))).filter(within(NEAR)).map(([, ...line]) => ({ points: pairs(line) }));
}

/** The same street can be present in both directions. It must have the same
 * intersections too; coincident centers alone don't distinguish two streets. */
function orientation(a: GateRoad, b: GateRoad) {
  const equal = (p: GateRoad["first"], q: GateRoad["first"], way: number) =>
    way * (p.dx * q.dx + p.dz * q.dz) > 0.999 && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < SAME;
  if (equal(a.first, b.first, 1) && equal(a.last, b.last, 1)) return 1;
  if (equal(a.first, b.last, -1) && equal(a.last, b.first, -1)) return -1;
  return 0;
}

/** One installation per gate cluster. A mapped node can be on either outside
 * track or anywhere between them, not necessarily at the cluster's midpoint. */
export function mappedCrossings(crossings: Crossing[], rows: Rows) {
  const result = new Map<Crossing, Equipment & { routes: CrossingRoute[] }>();
  if (!rows?.length) return result;
  const candidates: Candidate[] = [];
  for (const crossing of crossings) {
    const road = crossing.road;
    if (!road || !crossing.trains.length) continue;
    const { first: a, last: b } = road, skew = Math.max(Math.abs(a.skew), Math.abs(b.skew));
    if (skew > 2.2 || a.dx * b.dx + a.dz * b.dz < 0.94) continue;
    candidates.push([(a.x + b.x) / 2, (a.z + b.z) / 2, { crossing, road }]);
  }
  const { near } = index(rows), { mark } = sites(candidates);
  const matches = new Map<Site, CrossingRoute[] | null>(), groups = new Map<Crossing, CrossingRoute[]>();
  for (const [cx, cz, { crossing, road }] of candidates) {
    const { first: a, last: b } = road, skew = Math.max(Math.abs(a.skew), Math.abs(b.skew));
    // On a skew crossing a small error across the road moves the intersection
    // farther along it. Don't widen the search into a neighboring street.
    const reach = NEAR * Math.hypot(1, skew), dx = b.x - a.x, dz = b.z - a.z;
    near(a.x, a.z, b.x, b.z, reach, ([, , site]) => {
      const { x, z, y } = site;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const u = x - a.x - t * dx, v = z - a.z - t * dz;
      if (Math.hypot(u, v) > reach || Math.abs(u * a.dz - v * a.dx) > NEAR || Math.abs(y - a.y - t * (b.y - a.y)) >= LEVEL) return;
      let routes = groups.get(crossing);
      if (!routes) {
        // Equivalent routes can fall on opposite sides of a node's matching tolerance.
        const group: CrossingRoute[] = [{ crossing, reversed: false }];
        routes = group;
        groups.set(crossing, group);
        mark(cx - SAME, cz - SAME, cx + SAME, cz + SAME, ([, , other]: Candidate) => {
          if (groups.has(other.crossing)) return false;
          const way = orientation(road, other.road);
          if (!way) return false;
          group.push({ crossing: other.crossing, reversed: way < 0 });
          groups.set(other.crossing, group);
          return true;
        });
      }
      const prior = matches.get(site);
      if (prior === undefined) matches.set(site, routes);
      else if (prior && prior !== routes) matches.set(site, null);
    });
  }
  const disputed = new Set<Crossing>();
  for (const [{ width, flags }, routes] of matches) {
    if (!routes) continue;
    const { crossing } = routes[0];
    const old = result.get(crossing);
    if (old && old.width !== width) disputed.add(crossing);
    // Each node says only what is present, so keep the union across tracks.
    result.set(crossing, { width, flags: ((old?.flags ?? 0) | flags) as Equipment["flags"], routes });
  }
  for (const crossing of disputed) result.delete(crossing);
  return result;
}

export function mappedRailway(data: Railway, rows: NonNullable<Rows>, ground: Ground, roads: Road[], left: boolean) {
  return {
    paved: pavedTracks(data, roads, ground, rows.map(([, x, y]) => ({ x: x / 10, z: -y / 10 }))),
    streets: (traffic: Streets) => mappedStreets(roads, rows, traffic),
    crossingLights: (crossings: Crossing[], center: [number, number], service: Parameters<typeof crossingLights>[2]) =>
      crossingLights(crossings, center, service, { sites: mappedCrossings(crossings, rows), left }),
  };
}
