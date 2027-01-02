import { holds, type Solid } from "./pick.ts";

type Spot = { x: number; z: number };

/** First contact with an uncut station footprint on a straight approach, in
 * meters from `from`. A null result is horizontal clearance only, not evidence
 * of a walking surface, a door or a change of level. */
export function shellContact(shell: Solid, from: Spot, to: Spot, radius: number) {
  const { ring } = shell;
  if (holds(ring, from.x, -from.z)) return { distance: 0, x: from.x, z: from.z };
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const dx = (to.x - from.x) / (length || 1), dz = (to.z - from.z) / (length || 1);
  let distance = Infinity;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const x = a.x - from.x, z = -a.y - from.z;
    // Sweep the pedestrian disk against the round end of the edge.
    const along = x * dx + z * dz, side = x * dz - z * dx;
    if (Math.hypot(x, z) <= radius) distance = 0;
    else if (along > 0 && Math.abs(side) <= radius) {
      distance = Math.min(distance, along - Math.sqrt(radius * radius - side * side));
    }

    // And against the strip along the edge, stopping at its two ends.
    const width = a.distanceTo(b);
    if (!width) continue;
    const ux = (b.x - a.x) / width, uz = (a.y - b.y) / width;
    const gap = x * uz - z * ux, speed = dx * uz - dz * ux;
    if (Math.abs(gap) > radius && gap * speed <= 0) continue;
    const t = Math.abs(gap) <= radius ? 0 : (gap - Math.sign(gap) * radius) / speed;
    const at = (dx * t - x) * ux + (dz * t - z) * uz;
    if (at >= 0 && at <= width) distance = Math.min(distance, t);
  }
  return distance > length ? null : { distance, x: from.x + dx * distance, z: from.z + dz * distance };
}
