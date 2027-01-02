import { type BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, type Matrix4 } from "three";
import { topped, topOf } from "./footing.ts";
import type { Coach, Point } from "./rails.ts";
import type { ManualDoors } from "./train-handles.ts";

/** Only a scheduled station wait, in seconds on the train's own clock. */
type Wait = { start: number; end: number };
export type DoorLayout = { pairs: 1 | 2 | 3 | 5; step: number; nose?: number };
/** Both jambs must clear the cab taper and end wall. Short articulated cars
 * and long-nosed cabs can have room for just a single central vestibule. */
function layout({ look, long, nose, middleDoor, fleet }: Coach): DoorLayout | undefined {
  if (look) return;
  const room = long / 2 - Math.max(1.2, nose ?? 0) - 0.72;
  if (middleDoor && fleet === "MTR S-Train" && room >= long * 0.36) return { pairs: 5, step: long * 0.18, nose };
  if (room >= long * 0.26) return { pairs: middleDoor ? 3 : 2, step: long * 0.26, nose };
  if (room >= 0) return { pairs: 1, step: 0, nose };
}
export function doorCenters(long: number, layout?: DoorLayout) {
  const step = layout?.step ?? long * 0.26;
  if (layout?.pairs === 1) return [0];
  if (layout?.pairs === 5) return [-2 * step, -step, 0, step, 2 * step];
  return layout?.pairs === 3 ? [-step, 0, step] : [-step, step];
}
export type Doorway = { ahead: number; side: number; landing: Point; platform: ReturnType<typeof topped> };
export type PlatformStop = { left: number; open: number; doors: Doorway[] };
const CLOSING = 1.5, BEFORE_DEPARTURE = 0.8;
export const CLOSE_BEFORE = CLOSING + BEFORE_DEPARTURE;

/** Pause after arriving and before moving off. Short waits leave the doors shut. */
export function doorOpening(t: number, wait?: Wait) {
  if (!wait || wait.end - wait.start < 4) return 0;
  const f = Math.max(0, Math.min(1, (t - wait.start - 0.4) / 1.2, (wait.end - t - BEFORE_DEPARTURE) / CLOSING));
  return f * f * (3 - 2 * f);
}

/** Signed openings in car coordinates. The outer pair always uses the same two GPU slots. */
export function trainDoors(platforms: Point[][]) {
  const reach = 2.5, stands = platforms.map(topped);
  // Cast across the actual car, including its pitch and any reversal. The builder
  // puts a platform 0.76 m above the track and the car stands 0.12 m above it.
  const side = (m: Matrix4["elements"], ahead: number) => {
    const x = m[12] + m[8] * ahead, y = m[13] + m[9] * ahead + 0.64, z = m[14] + m[10] * ahead;
    let best = reach, edge: { platform: typeof stands[number]; off: number } | null = null;
    for (const s of stands) {
      if (x < s.box[0] - reach || x > s.box[2] + reach || z < s.box[1] - reach || z > s.box[3] + reach) continue;
      for (let i = 0; i < s.ring.length; i++) {
        const a = s.ring[i], b = s.ring[(i + 1) % s.ring.length], dx = b.x - a.x, dz = b.z - a.z;
        const along = dz * m[0] - dx * m[2], across = dx * m[0] + dz * m[2];
        if (Math.abs(along) <= 1.5 * Math.abs(across)) continue;
        const t = ((a.x - x) * m[2] - (a.z - z) * m[0]) / along;
        if (t < 0 || t > 1 || Math.abs(a.y + (b.y - a.y) * t - y) > 0.5) continue;
        const off = (a.x - x) * m[0] + (a.z - z) * m[2] + across * t;
        if (Math.abs(off) >= 1.4 && Math.abs(off) < best) { best = Math.abs(off); edge = { platform: s, off }; }
      }
    }
    return edge;
  };
  // At the end of a short platform, both jambs must be beside it.
  const doorway = (m: Matrix4["elements"], ahead: number): Doorway | undefined => {
    const a = side(m, ahead - 0.7), b = a && side(m, ahead + 0.7);
    if (!a || !b || a.off * b.off < 0 || a.platform !== b.platform) return;
    const sign = Math.sign(a.off);
    // Aim a step in from the actual edge, never onto the track beside a narrow or broken platform.
    for (const step of [0.85, 0.5]) {
      const off = (a.off + b.off) / 2 + sign * step;
      const x = m[12] + m[8] * ahead + m[0] * off, z = m[14] + m[10] * ahead + m[2] * off;
      const y = topOf(a.platform, x, z);
      if (y === null || Math.abs(y - (m[13] + m[9] * ahead + 0.64)) > 0.5) continue;
      return { ahead, side: sign, landing: { x, y, z }, platform: a.platform };
    }
  };
  type Sides = PlatformStop & { stop: number; rear: number; front: number; inner?: number[] };
  const cars = new Map<string, { openings: InstancedBufferAttribute; both: InstancedBufferAttribute; inner?: InstancedBufferAttribute; centers: number[]; sides: Sides[] }>();
  return {
    layout,
    add(kind: string, shape: BufferGeometry, count: number, long: number, layout?: DoorLayout) {
      const attribute = (size: number) => new InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
      const openings = attribute(2), both = attribute(2), centers = doorCenters(long, layout), inner = centers.length > 2 ? attribute(centers.length - 2) : undefined;
      shape.setAttribute("aDoors", openings);
      shape.setAttribute("aBothDoors", both);
      if (inner) shape.setAttribute("aInnerDoors", inner);
      cars.set(kind, { openings, both, inner, centers, sides: [] });
    },
    /** The signed end facing the paired vestibule. Works with the railway paused. */
    portal(kind: string, index: number, end: number) {
      const { both } = cars.get(kind)!;
      both.setY(index, end);
      both.needsUpdate = true;
    },
    /** Probe a scheduled stop without changing the live door instances. */
    serves(kind: string, matrix: Matrix4, ring: Point[]) {
      return cars.get(kind)?.centers.some((ahead) => doorway(matrix.elements, ahead)?.platform.ring === ring) ?? false;
    },
    reaches(kind: string, matrix: Matrix4, limit: number, clear?: (p: Point) => boolean) {
      return cars.get(kind)?.centers.some((ahead) => {
        const d = doorway(matrix.elements, ahead);
        return d && Math.max(Math.abs(d.landing.x), Math.abs(d.landing.z)) < limit && (!clear || clear(d.landing));
      });
    },
    atStop(kind: string, index: number): PlatformStop | undefined {
      return cars.get(kind)?.sides[index];
    },
    set(kind: string, index: number, matrix: Matrix4, t: number, wait?: Wait, manual?: ManualDoors) {
      const car = cars.get(kind);
      if (!car) return;
      const { openings, inner, centers, sides, both } = car;
      const amount = Math.fround(manual?.amount ?? 0);
      if (both.getX(index) !== amount) {
        both.setX(index, amount);
        both.needsUpdate = true;
      }
      // A mesh instance always belongs to the same car. Test the platform only
      // once on arrival, even if the clock jumps directly into a later wait.
      if (wait && sides[index]?.stop !== wait.start) {
        const found = centers.map((ahead) => doorway(matrix.elements, ahead));
        const extra = inner && found.slice(1, -1).map((door) => door?.side ?? 0);
        sides[index] = { stop: wait.start, left: 0, open: 0, rear: found[0]?.side ?? 0, front: found.at(-1)?.side ?? 0, inner: extra, doors: found.filter((d) => d !== undefined) };
      }
      // The independent both-sides opening never manufactures a boarding point.
      const scheduled = wait && (!manual?.closingAt || manual.closingAt !== sides[index]) ? doorOpening(t, wait) : 0;
      const open = wait ? Math.fround(Math.max(amount, scheduled)) : 0;
      if (wait) {
        sides[index].left = wait.end - t;
        sides[index].open = open;
      }
      const rear = open ? open * sides[index].rear : 0, front = open ? open * sides[index].front : 0;
      if (rear !== openings.getX(index) || front !== openings.getY(index)) {
        openings.setXY(index, rear, front);
        openings.needsUpdate = true;
      }
      if (inner) for (let i = 0; i < inner.itemSize; i++) {
        const amount = open ? open * sides[index].inner![i] : 0;
        if (inner.getComponent(index, i) !== amount) {
          inner.setComponent(index, i, amount);
          inner.needsUpdate = true;
        }
      }
      if (open === 1) return sides[index].doors;
    },
  };
}
