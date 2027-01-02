import { nearPit, type Pit, sunk } from "./pit.ts";
import type { Corners, Point } from "./rails.ts";
import type { ElevatedLayout } from "./station-layout.ts";

export type Entrance = [lat: number, lon: number, down: number];
export type Access = ReturnType<typeof stationStairs>;
type Draw = (p: Point) => Corners;
type Pair = [number, number];
type Anchor = Point & { dx: number; dz: number };
export type StairEntry = { name: string; mouth: Anchor; island?: Anchor };
const LANDING = -2.7, CEILING = -0.25, HALF = 0.75;

/** Two flights joined by a passage above the tracks. Only the upper flight opens the street;
 * the lower one opens the tunnel roof. Both have the same treads for drawing and walking. */
export function stationStairs(elevated: ElevatedLayout[] = []) {
  const openings: Point[][] = [], wells: Pit[] = [], floors: Pit[] = [], passages: Pit[] = [];
  const entries: StairEntry[] = [];
  const draw: ((corners: Draw) => void)[] = [];
  function add(a: Point[], b: Point[], street: Point, bearing: number, side: boolean, name: string) {
    const across = (p: Point, q: Point) => {
      const t = side ? 0.72 : 0.5;
      return { x: p.x + t * (q.x - p.x), z: p.z + t * (q.z - p.z) };
    };
    const start = across(a[0], b.at(-1)!), end = across(a.at(-1)!, b[0]);
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    let dx = (end.x - start.x) / length, dz = (end.z - start.z) / length;
    const angle = bearing * Math.PI / 180, along = dx * Math.sin(angle) - dz * Math.cos(angle);
    const parallel = Math.abs(along) > 0.7, distance = (street.x - start.x) * dx + (street.z - start.z) * dz;
    // Along the street, or across it and then toward the middle of the platform.
    const reverse = parallel ? along < 0 : distance > length / 2;
    if (reverse) { dx = -dx; dz = -dz; }
    const off = (street.x - start.x) * -dz + (street.z - start.z) * dx;
    const nx = -dz * Math.sign(off), nz = dx * Math.sign(off), wide = Math.abs(off);
    const top = parallel ? -5.4 : 1, far = wide - (parallel ? -1 : 5.4);
    const bottom = Math.max(2, (reverse ? distance - length : -distance) + top + 1);
    const at = (u: number, v: number, y: number): Point => ({ x: street.x + dx * (u - top) + nx * (v - wide), z: street.z + dz * (u - top) + nz * (v - wide), y });
    const outline = (points: Point[]) => points.map(({ x, z }): Pair => [x, z]);
    const wall = (c: Corners, p: Point, q: Point, high: number) => {
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      c.quad(p, q, { ...q, y: high }, { ...p, y: high }, [(q.z - p.z) / l, 0, (p.x - q.x) / l], [0, 0, 0, 0], [0, 0, 0, 0], 3);
    };
    const slab = (c: Corners, [p, q, r, s]: Point[], up: number) =>
      c.quad(p, q, r, s, [0, up, 0], [0, 0, 0, 0], [0, 0, 0, 0], 4);
    const flight = (point: (d: number, k: number, y: number) => Point, count: number, high: number, low: number) => {
      const rect = (from: number, to: number, y: number) => [point(from, -1, y), point(from, 1, y), point(to, 1, y), point(to, -1, y)];
      const edge = rect(0, count * 0.3, high), upper = high === 0;
      const steps = Array.from({ length: count }, (_, i) => rect(i * 0.3, (i + 1) * 0.3, high + (low - high) * (i + 1) / count));
      const pit: Pit = { edge: outline(edge), floor: steps.map((step) => step.map(({ x, z, y }) => [x, z, y])) };
      if (upper) openings.push(edge); else wells.push(pit);
      floors.push(pit);
      draw.push((corners) => {
        const c = corners(edge[0]);
        steps.forEach((step, i) => {
          slab(c, step, 1);
          wall(c, step[0], step[1], i ? steps[i - 1][0].y : high);
          for (const [p, q] of [[0, 3], [2, 1]]) {
            wall(c, step[p], step[q], upper ? 0.95 : CEILING);
            if (!upper) wall(c, step[p], step[q], low);
          }
        });
        if (upper) wall(c, { ...edge[2], y: CEILING }, { ...edge[3], y: CEILING }, 0.95);
        else {
          slab(c, rect(0, count * 0.3, CEILING), -1);
          wall(c, edge[0], edge[1], low);
          wall(c, { ...edge[2], y: low + 4 }, { ...edge[3], y: low + 4 }, CEILING);
        }
      });
    };
    flight((d, k, y) => parallel ? at(top + d, wide + k, y) : at(1 + k, wide - d, y), 18, 0, LANDING);
    flight((d, k, y) => at(bottom + d, k * HALF, y), 28, LANDING, a[0].y);
    const [left, right] = openings.at(-1)!;
    const mouth = { ...street, dx: (right.x - left.x) / 2, dz: (right.z - left.z) / 2 };
    // Across the island five meters beyond the foot, always from the outward track to the return.
    const island = side ? undefined : { ...at(bottom + 28 * 0.3 + 5, 0, a[0].y), dx: reverse ? -dz : dz, dz: reverse ? dx : -dx };
    entries.push({ name, mouth, island });
    const hall = (from: number, to: number, width: number) =>
      [at(from, -HALF, LANDING), at(from, width, LANDING), at(to, width, LANDING), at(to, -HALF, LANDING)];
    const rooms = [hall(0, 2, far)];
    if (bottom > 2) rooms.push(hall(2, bottom, HALF));
    for (const room of rooms) passages.push({ edge: outline(room), floor: [room.map(({ x, z, y }) => [x, z, y])] });
    draw.push((corners) => {
      const c = corners(street);
      for (const room of rooms) {
        slab(c, room, 1);
        slab(c, room.map((p) => ({ ...p, y: CEILING })), -1);
      }
      const side = (u: number, v: number, x: number, z: number) => wall(c, at(u, v, LANDING), at(x, z, LANDING), CEILING);
      side(0, -HALF, bottom, -HALF);
      side(0, parallel ? wide - 1 : far, 0, -HALF);
      if (parallel) side(2, far, 0, far);
      side(2, HALF, 2, far);
      if (bottom > 2) side(bottom, HALF, 2, HALF);
    });
  }
  return {
    add, openings, wells, entries,
    draw(corners: Draw) {
      for (const build of draw) build(corners);
      for (const layout of elevated) layout.draw(corners);
    },
    walking() {
      const near = nearPit([...floors, ...passages]), empty = () => -Infinity;
      const stairs = sunk(empty, floors), hall = sunk(empty, passages);
      const underground = (x: number, y: number, z: number) => {
        if (!near(x, z)) return;
        const level = stairs(x, z);
        if (level > -Infinity && (level >= LANDING - 0.01 || y < -1)) return level;
        if (y < -1 && y > LANDING - 1.5 && hall(x, z) > -Infinity) return LANDING;
      };
      return {
        near: (x: number, z: number) => near(x, z) || elevated.some((layout) => layout.near(x, z)),
        floor(x: number, y: number, z: number) {
          for (const layout of elevated) {
            const up = layout.floor(x, y, z);
            if (up !== undefined) return up;
          }
          return underground(x, y, z);
        },
        atEntrance(name: string, x: number, z: number) {
          return entries.some((e) => e.name === name && Math.hypot(e.mouth.x - x, e.mouth.z - z) < 2.5);
        },
        ceiling(x: number, y: number, z: number) {
          const up = underground(x, y, z);
          return up === undefined ? undefined : up > LANDING + 0.01 || stairs(x, z) >= LANDING - 0.01 ? Infinity : CEILING;
        },
      };
    },
  };
}
