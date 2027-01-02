import { type BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, type Matrix4 } from "three";
import { topped, topOf } from "./footing.ts";
import type { Point } from "./rails.ts";

/** Only a scheduled station wait, in seconds on the train's own clock. */
type Wait = { start: number; end: number };
export type DoorLayout = { pairs: 2 | 3 | 5; step: number };
export function doorCenters(long: number, layout?: DoorLayout) {
  const step = layout?.step ?? long * 0.26;
  if (layout?.pairs === 5) return [-2 * step, -step, 0, step, 2 * step];
  return layout?.pairs === 3 ? [-step, 0, step] : [-step, step];
}
export type Doorway = { ahead: number; side: number; landing: Point; platform: ReturnType<typeof topped> };

/** Pause after arriving and before moving off. Short waits leave the doors shut. */
export function doorOpening(t: number, wait?: Wait) {
  if (!wait || wait.end - wait.start < 4) return 0;
  const f = Math.max(0, Math.min(1, (t - wait.start - 0.4) / 1.2, (wait.end - t - 0.8) / 1.5));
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
  const doorway = (m: Matrix4["elements"], ahead: number, doors: Doorway[]) => {
    const a = side(m, ahead - 0.7), b = a && side(m, ahead + 0.7);
    if (!a || !b || a.off * b.off < 0) return 0;
    const sign = Math.sign(a.off);
    // Aim a step in from the actual edge, never onto the track beside a narrow or broken platform.
    if (a.platform === b.platform) for (const step of [0.85, 0.5]) {
      const off = (a.off + b.off) / 2 + sign * step;
      const x = m[12] + m[8] * ahead + m[0] * off, z = m[14] + m[10] * ahead + m[2] * off;
      const y = topOf(a.platform, x, z);
      if (y === null || Math.abs(y - (m[13] + m[9] * ahead + 0.64)) > 0.5) continue;
      doors.push({ ahead, side: sign, landing: { x, y, z }, platform: a.platform });
      return sign;
    }
    return 0;
  };
  type Sides = { stop: number; rear: number; front: number; inner?: number[]; doors: Doorway[] };
  const cars = new Map<string, { openings: InstancedBufferAttribute; inner?: InstancedBufferAttribute; centers: number[]; sides: Sides[] }>();
  return {
    add(kind: string, shape: BufferGeometry, count: number, long: number, layout?: DoorLayout) {
      const attribute = (size: number) => new InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
      const openings = attribute(2), centers = doorCenters(long, layout), inner = centers.length > 2 ? attribute(centers.length - 2) : undefined;
      shape.setAttribute("aDoors", openings);
      if (inner) shape.setAttribute("aInnerDoors", inner);
      cars.set(kind, { openings, inner, centers, sides: [] });
    },
    set(kind: string, index: number, matrix: Matrix4, t: number, wait?: Wait) {
      const car = cars.get(kind);
      if (!car) return;
      const { openings, inner, centers, sides } = car, open = Math.fround(doorOpening(t, wait));
      // A mesh instance always belongs to the same car. Test the platform only
      // once on arrival, even if the clock jumps directly into a later wait.
      if (open && wait && sides[index]?.stop !== wait.start) {
        const doors: Doorway[] = [];
        const rear = doorway(matrix.elements, centers[0], doors);
        const extra = inner && centers.slice(1, -1).map((ahead) => doorway(matrix.elements, ahead, doors));
        sides[index] = { stop: wait.start, rear, front: doorway(matrix.elements, centers.at(-1)!, doors), inner: extra, doors };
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
