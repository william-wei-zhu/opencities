import type { Solid } from "../pick.ts";
import type { MapData } from "./walkers.ts";

/** Where a pet can stand, as [east, south, turn] in meters and radians. */
export type Spot = [x: number, z: number, turn: number];
type Point = [x: number, z: number];
/** Meters that a pet keeps from a quiet building, from the wall of its own one, and from every other wall, so its joke has room. A building in a narrow court or inside a fort has no room at its own wall, so its pet waits farther out. */
const KEEP = 25, OUT = [2.5, 4.5, 7, 11, 16, 22, 30, 40, 52], ROOM = 1.95;

const inside = (ring: Point[], [x, z]: Point) => ring.reduce((odd, a, i) => { const b = ring[(i + 1) % ring.length]; return a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd; }, false);
const toWall = (ring: Point[], [x, z]: Point) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); }));
const ringOf = (s: Solid): Point[] => s.ring.map((p) => [p.x, -p.y]);

/** Whether a spot is dry land. */
export function dryOf({ water, islands, land, inland }: MapData) {
  // The map counts in half meters, with the north up.
  const rings = (list: number[][] = []) => list.map((flat) => { const r: Point[] = []; for (let i = 0; i + 1 < flat.length; i += 2) r.push([flat[i] / 2, -flat[i + 1] / 2]); return { r, x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), z0: Math.min(...r.map((p) => p[1])), z1: Math.max(...r.map((p) => p[1])) }; });
  const wet = rings(water), isles = rings(islands), shore = inland || !land?.length ? null : rings(land), on = (list: ReturnType<typeof rings>, p: Point) => list.some((o) => p[0] >= o.x0 && p[0] <= o.x1 && p[1] >= o.z0 && p[1] <= o.z1 && inside(o.r, p));
  return (x: number, z: number) => on(isles, [x, z]) || (!on(wet, [x, z]) && (!shore || on(shore, [x, z])));
}

/** What the spots of a pet depend on. `walls` are the buildings that are known so far, `edge` is how far a street is, and `start` is where people come in and which way they look, in radians from the north to the east. */
export type Around = { walls: () => Solid[]; edge: (x: number, z: number) => number; dry: (x: number, z: number) => boolean; quiet: (id: string) => boolean; start: { x: number; z: number; facing: number }; reach: number };

/** Where a pet can stand: up to five spots, the best first. Whoever shows it takes the first one without a tree or a lamp on it. Null while its building isn't there yet. */
export function spotsOf(on: string, around: Around): Spot[] | null {
  const all = around.walls();
  if (on === "start") return look(on, 0, all, around);
  if (around.quiet(on)) return [];
  if (!all.some((s) => s.id === on && !s.site)) return null;
  for (const out of OUT) { const spots = look(on, out, all, around); if (spots.length) return spots; }
  return [];
}
function look(on: string, out: number, all: Solid[], { edge, dry, quiet, start, reach }: Around): Spot[] {
  const spots: { p: Point; turn: number; worth: number }[] = [];
  if (on === "start") {
    // A few steps ahead of somebody who comes in, and a little to the side.
    for (let far = 5; far <= 41; far += 3) for (const off of [0.45, -0.45, 0.8, -0.8, 1.3, -1.3, 2, -2, 2.8]) { const a = start.facing + off, p: Point = [start.x + Math.sin(a) * far, start.z - Math.cos(a) * far]; spots.push({ p, turn: Math.atan2(start.x - p[0], start.z - p[1]), worth: far + Math.abs(off) * 3 }); }
  } else {
    for (const ring of all.filter((s) => s.id === on && !s.site).map(ringOf)) ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(1, Math.round(long / 3));
      if (long < 1.5) return;
      for (let k = 0; k < steps; k++) for (const side of [1, -1]) {
        const t = (k + 0.5) / steps, n = [(side * (b[1] - a[1])) / long, (-side * (b[0] - a[0])) / long], p: Point = [a[0] + (b[0] - a[0]) * t + n[0] * out, a[1] + (b[1] - a[1]) * t + n[1] * out];
        // Where people pass: beside a street, and not right at the curb.
        if (!inside(ring, p)) spots.push({ p, turn: Math.atan2(n[0], n[1]), worth: Math.abs(Math.min(40, edge(...p)) - 2) });
      }
    });
  }
  if (!spots.length) return [];
  // Only the walls around these spots matter.
  const x0 = Math.min(...spots.map((s) => s.p[0])) - KEEP, x1 = Math.max(...spots.map((s) => s.p[0])) + KEEP, z0 = Math.min(...spots.map((s) => s.p[1])) - KEEP, z1 = Math.max(...spots.map((s) => s.p[1])) + KEEP;
  const near = all.filter(({ box: { min, max } }) => max.x > x0 && min.x < x1 && max.z > z0 && min.z < z1).map((s) => ({ s, ring: ringOf(s), still: Boolean(s.id) && quiet(s.id) }));
  const free = (p: Point) => Math.max(Math.abs(p[0]), Math.abs(p[1])) < reach - 15 && edge(...p) > 0.8 && dry(...p) && near.every(({ s: { box: { min, max } }, ring, still }) => {
    const far = Math.max(min.x - p[0], p[0] - max.x, min.z - p[1], p[1] - max.z);
    if (far > (still ? KEEP : ROOM)) return true;
    return toWall(ring, p) > (still ? KEEP : ROOM) && !inside(ring, p);
  });
  const best: typeof spots = [];
  for (const s of spots.sort((a, b) => a.worth - b.worth)) { if (best.length === 5) break; if (best.every((o) => Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) > 4) && free(s.p)) best.push(s); }
  return best.map(({ p: [x, z], turn }) => [x, z, turn]);
}
