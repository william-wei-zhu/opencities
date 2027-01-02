import { topped, topOf } from "./footing.ts";
import { HALF, type Corners, type Point } from "./rails.ts";

type Approach = {
  ring: Point[];
  street: Point;
  dx: number;
  dz: number;
  /** Matched elevated track centerlines, including any intervening tracks. */
  tracks: Point[][];
};
export type ElevatedLayout = NonNullable<ReturnType<typeof elevatedLayout>>;

const finite = (p: Point) => Number.isFinite(p?.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
const WIDTH = 0.75, TREAD = 0.3, THROUGH = 6;

/** Straight flight from a mapped foot toward a level platform, in scene meters.
 * The supplied direction must meet a square edge; never cut through a deck. */
export function elevatedLayout({ ring, street, dx, dz, tracks }: Approach) {
  const length = Math.hypot(dx, dz);
  if (!length || !Number.isFinite(length) || !finite(street) || !tracks?.length) return;
  if (!Array.isArray(ring) || ring.length < 3 || !ring.every(finite)) return;
  dx /= length; dz /= length;
  const local = ({ x, z, y }: Point) => ({
    u: (x - street.x) * dx + (z - street.z) * dz,
    v: (z - street.z) * dx - (x - street.x) * dz, y,
  });
  const at = (u: number, v: number, y: number): Point => ({ x: street.x + dx * u - dz * v, z: street.z + dz * u + dx * v, y });
  const outline = ring.map(local);
  let edge = -1;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    if (a.u <= 0 || (edge >= 0 && a.u >= outline[edge].u)) return;
    if (Math.abs(a.u - b.u) < 1e-6 && Math.min(a.v, b.v) < -1 && Math.max(a.v, b.v) > 1) edge = i;
  });
  if (edge < 0) return;
  const end = outline[edge].u, exit = end + THROUGH;
  const deck = topped(ring), inside = at(end + 1, 0, 0);
  const high = topOf(deck, inside.x, inside.z);
  if (high === null || !Number.isFinite(high) || ring.some((p) => Math.abs(p.y - high) > 0.01)) return;
  const rise = high - street.y, count = Math.ceil(rise / 0.17 - 1e-9), run = count * TREAD;
  if (rise < 3 || rise > 15 || end - run < 1 || end - run > 6) return;

  // Clip whole segments to the approach and through path. Checking just the
  // corners misses both long crossing tracks and notches in a platform.
  type Local = ReturnType<typeof local>;
  const crosses = (a: Local, b: Local, margin: number) => {
    if (a.u > b.u) [a, b] = [b, a];
    if (b.u < -margin || a.u > exit + margin) return false;
    const slope = (b.v - a.v) / (b.u - a.u || 1);
    const left = a.v + Math.max(0, -margin - a.u) * slope;
    const right = b.v - Math.max(0, b.u - exit - margin) * slope;
    return Math.min(left, right) <= 1 + margin && Math.max(left, right) >= -1 - margin;
  };
  if (outline.some((a, i) => i !== edge && crosses(a, outline[(i + 1) % outline.length], 0))) return;
  let beside = false;
  for (const track of tracks) {
    if (!Array.isArray(track) || track.length < 2 || !track.every(finite)) return;
    const line = track.map(local);
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (crosses(a, b, HALF)) return;
      if (a.u === b.u) continue;
      const t = (end + 1 - a.u) / (b.u - a.u);
      if (t < 0 || t > 1 || Math.abs(a.v + t * (b.v - a.v)) >= 12) continue;
      if (Math.abs(high - (a.y + t * (b.y - a.y)) - 0.76) >= 0.5) return;
      beside = true;
    }
  }
  if (!beside) return;

  const rect = (from: number, to: number, y: number, half = WIDTH) =>
    [at(from, -half, y), at(from, half, y), at(to, half, y), at(to, -half, y)];
  const steps = Array.from({ length: count }, (_, i) =>
    rect(i * TREAD, (i + 1) * TREAD, street.y + rise * (i + 1) / count));
  steps.push(rect(run, end, high));
  return {
    /** Keep signs clear of the flight, landing and onward walking lane. */
    exclusions: [rect(0, run, high, 1), rect(run, exit, high, 1)],
    near(x: number, z: number) {
      const { u, v } = local({ x, y: 0, z });
      return u >= -2 && u <= end + 2 && Math.abs(v) <= WIDTH + 2;
    },
    floor(x: number, y: number, z: number) {
      const { u, v } = local({ x, y, z });
      if (!(u >= 0 && u <= end + 1e-6 && Math.abs(v) <= WIDTH)) return;
      const up = steps[Math.min(count, Math.floor(u / TREAD))][0].y;
      if (Math.abs(up - y) <= 0.6) return up;
    },
    draw(corners: (p: Point) => Corners) {
      const c = corners(street);
      let low = street.y;
      for (const [a, b, p, q] of steps) {
        c.quad(a, b, p, q, [0, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0], 4);
        if (a.y > low) c.quad(b, a, { ...a, y: low }, { ...b, y: low }, [-dx, 0, -dz], [0, 0, 0, 0], [0, 0, 0, 0], 3);
        low = a.y;
      }
    },
  };
}
