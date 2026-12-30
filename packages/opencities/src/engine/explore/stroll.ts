/** How far from their own spot a guide strolls, and how fast, in meters and meters per second. */
export const ROUND = 12, PACE = 1.2;
type Spot = { x: number; y: number; z: number };

/**
 * A slow walk around a spot, with short rests. `clear` gives the height to stand on for someone who comes from `from`, or null where they may not walk.
 * Each step moves `at` and returns the direction they walk in, or null while they rest.
 */
export function strollOf(home: Spot, clear: (x: number, z: number, from: Spot) => number | null, random = Math.random) {
  let to: { x: number; z: number } | null = null, rest = 1 + random() * 3;
  const pause = (long: number) => { to = null; rest = (0.4 + random()) * long; return null; };
  return (at: Spot, dt: number): number | null => {
    if (!to) {
      if ((rest -= dt) > 0) return null;
      const way = random() * Math.PI * 2, far = Math.sqrt(random()) * ROUND;
      to = { x: home.x + Math.sin(way) * far, z: home.z + Math.cos(way) * far };
    }
    const dx = to.x - at.x, dz = to.z - at.z, far = Math.hypot(dx, dz), by = PACE * Math.min(dt, 0.1);
    if (far <= by) return pause(5);
    const x = at.x + (dx / far) * by, z = at.z + (dz / far) * by, y = clear(x, z, at);
    // A wall, a tree, a street or a step ends the walk, and the next one soon goes another way.
    if (y === null) return pause(1);
    at.x = x; at.y = y; at.z = z;
    return Math.atan2(dx, dz);
  };
}
