import type { Solid } from "../pick.ts";

/** What stands on the map: an outline with north up, its box in the scene, and its height in meters. */
export type Standing = Pick<Solid, "ring" | "box" | "low" | "high">;
/** Everything that stands within some meters of a spot. The walls that people bump into answer this, so nothing reads the city a second time. */
export type Near = (x: number, z: number, r: number) => readonly Standing[];

/** A street is part of a dense block, so a spot this many meters from a wall counts as built. */
const STREET = 6;
/** Meters from one floor to the next, with its ceiling. */
const STOREY = 3.5;

/** Distance in meters from a spot to a building's outline, or 0 inside it. */
function gap(x: number, z: number, { ring }: Standing) {
  let hit = false, best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j], y = -z, dx = b.x - a.x, dy = b.y - a.y, span = dx * dx + dy * dy;
    if (a.y > y !== b.y > y && x < a.x + (dx * (y - a.y)) / dy) hit = !hit;
    const t = span ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / span)) : 0;
    best = Math.min(best, (x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2);
  }
  return hit ? 0 : Math.sqrt(best);
}

/**
 * How built-up the map is around a spot. `built` is 0 in open country and 1 in a dense block.
 * `floors` is the floor space over the ground it stands on: about 0.2 among houses and 3 or more downtown.
 * It looks at evenly spread points, so a tower drawn in many pieces counts once.
 */
export function builtUpOf(near: Near) {
  return (x: number, z: number, reach = 72, step = reach / 3) => {
    const around = near(x, z, reach + STREET);
    if (!around.length) return { built: 0, floors: 0 };
    let built = 0, floors = 0, samples = 0;
    for (let px = x - reach; px <= x + reach; px += step) for (let pz = z - reach; pz <= z + reach; pz += step) {
      if ((px - x) ** 2 + (pz - z) ** 2 > reach * reach) continue;
      samples++;
      let beside = false, low = Infinity, high = -Infinity;
      for (const s of around) {
        const { min, max } = s.box;
        if (px < min.x - STREET || px > max.x + STREET || pz < min.z - STREET || pz > max.z + STREET) continue;
        const far = gap(px, pz, s);
        if (far <= STREET) beside = true;
        if (!far) { low = Math.min(low, s.low); high = Math.max(high, s.high); }
      }
      if (beside) built++;
      if (high > low) floors += Math.max(1, (high - low) / STOREY);
    }
    return { built: built / samples, floors: floors / samples };
  };
}
