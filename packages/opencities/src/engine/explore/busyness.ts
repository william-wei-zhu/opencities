import { builtUpOf, type Standing } from "./built-up.ts";
import type { Roads } from "./roads.ts";

type Point = { x: number; z: number };
export type Busy = {
  /** What stands around a spot: the walls that stop people. */
  near: (x: number, z: number, r: number) => readonly (Standing & { id: string })[];
  /** Whether a building is one of the place's landmarks. */
  landmark?: (id: string) => boolean;
  shops?: Point[];
  stations?: Point[];
  roads: Pick<Roads, "near">;
  /** Walking streets and park paths, in half meters east and north. */
  walks?: readonly (readonly number[])[];
  /** The outlines of squares, in half meters. */
  squares?: readonly (readonly number[])[];
  park?: ((x: number, z: number) => boolean) | null;
};

/** The score is worked out once for each block of this many meters. */
const BLOCK = 40;

/** Counts how many points lie within some meters of a spot. */
function counter(points: Iterable<Point>, cell: number) {
  const cells = new Map<number, Point[]>(), at = (v: number) => Math.floor(v / cell);
  for (const p of points) {
    const k = at(p.x) * 65536 + at(p.z), list = cells.get(k);
    if (list) list.push(p); else cells.set(k, [p]);
  }
  return (x: number, z: number, far: number) => {
    let n = 0;
    for (let i = at(x - far); i <= at(x + far); i++) for (let j = at(z - far); j <= at(z + far); j++)
      for (const p of cells.get(i * 65536 + j) ?? []) if (Math.hypot(p.x - x, p.z - z) <= far) n++;
    return n;
  };
}

function* corners(lines: readonly (readonly number[])[]): Generator<Point> {
  for (const line of lines) for (let i = 0; i + 1 < line.length; i += 2) yield { x: line[i] / 2, z: -line[i + 1] / 2 };
}

/** How busy a stretch of walk is, from 0 to 1. */
export function busynessOf({ near, landmark, shops = [], stations = [], roads, walks = [], squares = [], park }: Busy) {
  const builtAt = builtUpOf(near), shopsNear = counter(shops, 60), stationsNear = counter(stations, 90), walksNear = counter(corners([...walks, ...squares]), 48);
  const day = new Map<number, number>();

  const score = (x: number, z: number) => {
    const { built, floors } = builtAt(x, z, 100, 20), shopsHere = shopsNear(x, z, 60), green = Boolean(park?.(x, z));
    // About 0.2 among houses, 0.7 in a street of five floors and 0.9 between towers.
    let busy = (1 - Math.exp(-floors / 1.6)) * 0.85 + built * 0.1 + Math.min(0.28, shopsHere / 18);
    if (stationsNear(x, z, 90)) busy += 0.16;
    if (landmark && near(x, z, 80).some((s) => s.id && landmark(s.id))) busy += 0.08;
    if (walksNear(x, z, 40)) busy += 0.12;
    if (green) return Math.max(0.34, Math.min(1, busy));
    if (floors < 0.05 && shopsHere < 2) {
      // Nobody strolls along a wide road with nothing beside it, and few walk past the last houses.
      const wide = [...roads.near(x, z, 36)].some((road) => road.width >= 12);
      busy = Math.min(busy, wide ? 0.06 : 0.3);
    }
    return Math.min(1, busy);
  };

  return (x: number, z: number, night = false, rain = false) => {
    const i = Math.floor(x / BLOCK), j = Math.floor(z / BLOCK), k = i * 65536 + j, cx = (i + 0.5) * BLOCK, cz = (j + 0.5) * BLOCK;
    let busy = day.get(k);
    if (busy === undefined) day.set(k, (busy = score(cx, cz)));
    // Downtown stays out late. Streets of houses and parks empty.
    if (night) busy *= park?.(cx, cz) ? 0.25 : 0.35 + 0.4 * busy;
    return rain ? busy * 0.7 : busy;
  };
}
