// Lays roads level from side to side where they run along a slope.
//
// The ground has one height every 16 to 35 m, which can't hold a street of 8 m. So a street along a hillside leaned over with the hill, by up to half a meter for each meter across. Real ones are cut into the slope.
// `builder/level.mjs` finds the squares of the ground where that happens. Only their numbers are in the map's file. Their shape is worked out here from the roads, a square at a time and only when something asks for it, so there is nothing more to download.
import type { Hills } from "./hills.ts";

/** Roads narrower than this, in meters, are paths and alleys. */
export const NARROWEST = 5;
/** Meters between two spots of a road, and over how many spots to each side its height is evened out. */
const STEP = 4, EVEN = 2;
/** The level strip reaches one small square past the road's edge, because the ground goes straight from one height to the next. Over this many meters more, the slope takes over again. */
export const BLEND = 6;
/** How far the ground may move, in meters. More would be a cliff or a mistake. */
const MOST = 3;
/** How many squares of the ground are drawn level together, near the visitor. Farther away nobody can tell, and it would take ten times the triangles. */
export const PATCH_CELLS = 32;

type Road = [width: number, ...line: number[]];
/** A spot on a road, in meters east and south: which way the road runs there, half its width, its height, and how much it climbs for each meter. */
export type Spot = { x: number; z: number; dx: number; dz: number; half: number; up: number; climb: number };
type Height = (x: number, z: number) => number;

/** The roads of a map, by its finer ground, which every copy of its hills shares. They aren't written into the hills, or a file would hold them twice. */
const roadsBy = new WeakMap<object, Road[]>();
/** Tells the ground where its roads are, before anybody asks for its height. Without them it keeps its natural slope. */
export function withRoads<H extends Hills | undefined>(hills: H, roads: Road[]): H {
  if (hills?.fine?.level) roadsBy.set(hills.fine, roads);
  return hills;
}
export const roadsOn = (hills: Hills) => hills.fine?.level && roadsBy.get(hills.fine);

/** A road's spots, with its height evened out. Its ends keep theirs, so roads still meet. */
export function spotsOf([wide, ...r]: Road, ground: Height): Spot[] {
  const spots: Spot[] = [];
  for (let i = 0; i + 3 < r.length; i += 2) {
    const x = r[i] / 2, z = -r[i + 1] / 2, dx = r[i + 2] / 2 - x, dz = -r[i + 3] / 2 - z, long = Math.hypot(dx, dz);
    if (long < 0.01) continue;
    const n = Math.ceil(long / STEP);
    for (let k = spots.length ? 1 : 0; k <= n; k++) spots.push({ x: x + (dx * k) / n, z: z + (dz * k) / n, dx: dx / long, dz: dz / long, half: wide / 2, up: 0, climb: 0 });
  }
  const up = spots.map((s) => ground(s.x, s.z)), last = spots.length - 1;
  spots.forEach((s, i) => { const far = Math.min(EVEN, i, last - i); let sum = 0; for (let k = i - far; k <= i + far; k++) sum += up[k]; s.up = sum / (2 * far + 1); });
  spots.forEach((s, i) => { const a = spots[Math.max(0, i - 1)], b = spots[Math.min(last, i + 1)]; s.climb = (b.up - a.up) / (Math.hypot(b.x - a.x, b.z - a.z) || 1); });
  return spots;
}

/** The numbers of the leveled squares, in order. */
export const levelSquares = ({ fine }: Hills) => { let sum = 0; return (fine?.level ?? []).map((step) => (sum += step)); };

/** The squares of the ground that are leveled. `get` works one out the first time it is asked for. */
export type Leveled = { size: number; has: (square: number) => boolean; get: (square: number) => Float32Array | undefined; squares: number[]; };

/** `natural` gives the ground without level roads, at meters east and south, and `up` its heights at the corners of the squares. */
export function leveledOf({ half, across, fine }: Hills, up: ArrayLike<number>, natural: Height, roads: Road[]): Leveled {
  const n = fine!.across, w = n + 1, cell = (2 * half) / (across - 1), small = cell / n, squares = levelSquares({ fine } as Hills), own = new Map<number, Float32Array | null>(squares.map((k) => [k, null]));
  const has = (k: number) => own.has(k), col = (v: number) => Math.floor((v + half) / cell);
  /** Whether two squares side by side bend their shared side together. On the sides of a patch they don't, because the next one may be too far away to be drawn level. */
  const joined = (line: number) => line % PATCH_CELLS !== 0;
  /** Whether all four squares around a corner are leveled, so it may move. An ordinary square beside it would move with it. */
  const free = (i: number, j: number) => joined(i) && joined(j) && has((j - 1) * across + i - 1) && has((j - 1) * across + i) && has(j * across + i - 1) && has(j * across + i);
  // Which roads come near each square.
  let near: Map<number, number[]> | undefined;
  const nearby = (square: number) => {
    if (!near) {
      near = new Map(squares.map((k) => [k, []]));
      roads.forEach(([wide, ...r], n) => {
        if (wide < NARROWEST) return;
        const far = wide / 2 + small + BLEND + STEP / 2;
        for (let i = 0; i + 3 < r.length; i += 2) {
          const [ax, az, bx, bz] = [r[i] / 2, -r[i + 1] / 2, r[i + 2] / 2, -r[i + 3] / 2], i1 = col(Math.max(ax, bx) + far), j1 = col(Math.max(az, bz) + far);
          for (let j = col(Math.min(az, bz) - far); j <= j1; j++) for (let c = col(Math.min(ax, bx) - far); c <= i1; c++) { const l = near!.get(j * across + c); if (l && l.at(-1) !== n) l.push(n); }
        }
      });
    }
    return near.get(square)!;
  };
  const spots = new Map<number, Spot[]>(), spotsAt = (road: number) => { let s = spots.get(road); if (!s) spots.set(road, (s = spotsOf(roads[road], natural))); return s; };
  /** The ground at a corner of a small square. Between two roads that are close, it goes evenly from one to the other. */
  const at = (x: number, z: number, close: Spot[][]) => {
    const now = natural(x, z);
    let sum = 0, all = 0, level = 0;
    for (const line of close) {
      let far = Infinity, up = 0, wide = 0;
      for (const s of line) {
        const ex = x - s.x, ez = z - s.z, along = ex * s.dx + ez * s.dz, on = along < -STEP / 2 ? -STEP / 2 : along > STEP / 2 ? STEP / 2 : along;
        const ax = ex - on * s.dx, az = ez - on * s.dz, d = ax * ax + az * az;
        if (d < far) { far = d; up = s.up + s.climb * on; wide = s.half; }
      }
      far = Math.sqrt(far);
      const past = wide + small + BLEND - far;
      if (past <= 0) continue;
      const by = 1 / Math.max(far, 0.3) ** 3;
      sum += up * by; all += by; level = Math.max(level, Math.min(1, past / BLEND));
    }
    return all ? now + Math.max(-MOST, Math.min(MOST, (sum / all - now) * level)) : now;
  };
  const get = (square: number) => {
    const known = own.get(square);
    if (known !== null) return known;
    const i0 = square % across, j0 = Math.floor(square / across), x0 = i0 * cell - half, z0 = j0 * cell - half, grid = new Float32Array(w * w), reach = small + BLEND + STEP;
    const close = nearby(square).map((r) => spotsAt(r).filter((s) => s.x > x0 - reach - s.half && s.x < x0 + cell + reach + s.half && s.z > z0 - reach - s.half && s.z < z0 + cell + reach + s.half)).filter((l) => l.length);
    const [a, b, c, d] = [up[square], up[square + 1], up[square + across], up[square + across + 1]], mix = (p: number, q: number, t: number) => p + (q - p) * t;
    const [west, east, north, south] = [joined(i0) && has(square - 1), i0 < across - 2 && joined(i0 + 1) && has(square + 1), joined(j0) && has(square - across), joined(j0 + 1) && has(square + across)];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      // A side shared with a square that isn't leveled stays straight, so no gap opens between them.
      const straight = (!(i % n) && !(j % n)) ? (free(i0 + i / n, j0 + j / n) ? undefined : [a, b, c, d][(i ? 1 : 0) + (j ? 2 : 0)])
        : i === 0 && !west ? mix(a, c, j / n) : i === n && !east ? mix(b, d, j / n) : j === 0 && !north ? mix(a, b, i / n) : j === n && !south ? mix(c, d, i / n) : undefined;
      // Counted from the edge of the map, so both squares beside a corner get the very same numbers.
      const x = (i0 * n + i) * small - half, z = (j0 * n + j) * small - half;
      grid[j * w + i] = straight ?? at(x, z, close);
    }
    own.set(square, grid);
    return grid;
  };
  return { size: squares.length, has, get, squares };
}
