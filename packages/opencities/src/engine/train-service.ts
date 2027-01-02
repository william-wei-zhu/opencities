import type { Point } from "./rails.ts";
import { timeline, type Way } from "./timetable.ts";

type Line = Way & { name: string; line: Point[]; hidden: [number, number][]; at: number[]; scale: number };
type Car = { kind: string; behind: number; long: number; back: boolean };
export type Service<L extends Line = Line> = {
  way: L; index: number; cars: Car[]; speed: number; length: number; start: number; time: ReturnType<typeof timeline>;
  next?: { service: Service<L>; reverse: boolean };
  dwell?: number;
  approach?: L;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const wrap = (t: number, period: number) => (t % period + period) % period;

/** A route boundary can be a reversal or just a split in a continuous track.
 * Match the next use of this track, never the nearest train in the station. */
export function joinServices<L extends Line>(services: Service<L>[], period: number, spot: (way: L, s: number) => Point) {
  const starts = services.filter((s) => s.way.starts), taken = new Set<Service<L>>();
  const joins: (() => void)[] = [];
  for (const from of services) {
    const { way, time, length, cars } = from, wait = time.waits.at(-1);
    if (!way.ends || !wait || wait.end !== time.total || length > way.long) continue;
    const tip = way.line.at(-1)!, arrival = from.start + wait.start;
    let next: Service<L> | undefined, delay = Infinity;
    for (const to of starts) {
      if (distance(tip, to.way.line[0]) > 0.5) continue;
      const dwell = to.way.stops[0]?.[0] === 0 ? to.way.stops[0][1] : 0;
      const until = wrap(to.start + dwell - arrival, period);
      if (until < delay) { delay = until; next = to; }
    }
    if (!next || next === from || taken.has(next) || next.way.name !== way.name || next.cars.length !== cars.length || length > next.way.long) continue;
    const to = next, back = spot(way, way.long - Math.min(5, length)), ahead = spot(to.way, Math.min(5, length));
    const reverse = distance(back, ahead) < 1;
    if (!reverse && distance(back, ahead) < 1.9 * Math.min(5, length)) continue;
    if (!cars.every((car, i) => {
      const other = to.cars[reverse ? cars.length - 1 - i : i];
      if (car.kind !== other.kind || (car.back === other.back) === reverse) return false;
      if (!reverse) return true;
      // A switch halfway down the platform must not teleport the rear coaches.
      return [-0.34, 0.34].every((k) => distance(spot(way, way.long - car.behind + k * car.long),
        spot(to.way, length - other.behind - k * car.long)) < 0.6);
    })) continue;
    const stops = to.way.stops[0]?.[0] === 0 ? to.way.stops.slice(1) : to.way.stops;
    // On a through line the front, not the rear, starts at the join. Start
    // its acceleration earlier to keep all subsequent calls on their clock.
    const onward = timeline({ ...to.way, stops }, length, to.speed, reverse ? length : 0);
    if (onward.total <= 0) continue;
    const shift = to.time.total - onward.total;
    const dwell = delay + shift - (to.way.stops[0]?.[0] === 0 ? to.way.stops[0][1] : 0);
    if (dwell < 4 || dwell < wait.end - wait.start - 2 || dwell >= period) continue;
    // Do not occupy a shared platform through the next arrival.
    if (services.some((s) => s !== from && s.way.ends && distance(tip, s.way.line.at(-1)!) < 0.5 &&
      wrap(s.start + (s.time.waits.at(-1)?.start ?? s.time.total) - arrival, period) < dwell + 20)) continue;
    taken.add(to);
    joins.push(() => {
      from.next = { service: to, reverse };
      if (!reverse) to.approach = way;
      to.start += shift;
      to.time = onward;
    });
    from.dwell = dwell;
  }
  // A leg can both start and end at a terminal. Extend its final stop only
  // after removing any duplicate first stop.
  for (const join of joins) join();
  for (const service of services) if (service.dwell) {
    const wait = service.time.waits.at(-1)!;
    wait.end = service.time.total = wait.start + service.dwell;
  }
}
