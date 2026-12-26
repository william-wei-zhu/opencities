import type { Beam3 } from "../landmarks.ts";
import type { Deck } from "../hills.ts";
import type { Stop } from "./street-gear.ts";

export type Crossed = { beams?: Beam3[]; stayed: number[] };
type Point = { x: number; y: number; z: number };

/** A stop on each side of the carriageway, following the same
 * averaged normals as the edge under the handrail. */
export function deckRails(deck: Deck) {
  const offset = deck[0] / 2 + 0.8 - 2.75 + 0.2;
  const edges: Stop[] = [];
  for (const sign of [-1, 1]) {
    let start: Point | undefined;
    for (let i = 1; i < deck.length; i += 3) {
      const a = Math.max(1, i - 3), b = Math.min(deck.length - 3, i + 3);
      const dx = deck[b] - deck[a], dz = deck[a + 1] - deck[b + 1];
      const k = sign * offset / (Math.hypot(dx, dz) || 1);
      const p = { x: deck[i] / 2 - k * dz, y: deck[i + 2] / 2, z: -deck[i + 1] / 2 + k * dx };
      if (start) edges.push({ x: start.x, z: start.z, dx: p.x - start.x, dz: p.z - start.z, r: 0.2, dip: 0,
        low: Math.min(p.y, start.y) - 0.1, top: Math.max(p.y, start.y) + 1.28 });
      start = p;
    }
  }
  return edges;
}

/** Width and center of a leaning shaft at the body and the head.
 * The wide footprint of the tower would block the entire bike path. */
export function towerWalls(beams: Beam3[]) {
  return beams.flatMap(([, half, x1, y1, z1, x2, y2, z2, profile]) => {
    if (!profile || profile[4] == null || z1 === z2) return [];
    const [, , , , angle, depth = half, tip = half, end = depth] = profile;
    const c = Math.cos(angle), s = Math.sin(angle);
    const ax = x1 / 2, az = -y1 / 2, bottom = z1 / 2, top = z2 / 2;
    const dx = (x2 - x1) / 2, dz = (y1 - y2) / 2, du = c * dx - s * dz, dv = s * dx + c * dz;
    const size = Math.max(half, depth, tip, end) * Math.SQRT2;
    const x0 = ax + Math.min(0, dx) - size, x3 = ax + Math.max(0, dx) + size;
    const z0 = az + Math.min(0, dz) - size, z3 = az + Math.max(0, dz) + size;
    return [{ x0, x3, z0, z3, bottom, top, push(p: Point, radius: number, tall: number) {
      if (p.y >= top || p.y + tall < bottom) return false;
      const a = Math.max(0, (p.y - bottom) / (top - bottom)), b = Math.min(1, (p.y + tall - bottom) / (top - bottom));
      const u = (p.x - ax) * c - (p.z - az) * s, v = (p.x - ax) * s + (p.z - az) * c;
      const left = Math.min(a * (du + half - tip), b * (du + half - tip)) - half;
      const right = Math.max(a * (du + tip - half), b * (du + tip - half)) + half;
      const low = Math.min(a * (dv + depth - end), b * (dv + depth - end)) - depth;
      const high = Math.max(a * (dv + end - depth), b * (dv + end - depth)) + depth;
      let m = u - Math.max(left, Math.min(right, u)), n = v - Math.max(low, Math.min(high, v));
      const d = Math.hypot(m, n);
      if (d >= radius) return false;
      if (d > 1e-7) { m *= radius / d - 1; n *= radius / d - 1; }
      else {
        // An arrival directly inside a pier exits at the nearest face.
        const gap = Math.min(u - left, right - u, v - low, high - v);
        if (u - left === gap) m = -gap - radius;
        else if (right - u === gap) m = gap + radius;
        else if (v - low === gap) n = -gap - radius;
        else n = gap + radius;
      }
      p.x += c * m + s * n;
      p.z += c * n - s * m;
      return true;
    } }];
  });
}
