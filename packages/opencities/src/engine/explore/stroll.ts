/** How fast a guide strolls, in meters per second, and how long they stay where they went, in seconds. */
const PACE = 1.1, STAY = 12;
/** How long one round takes at least and how much longer it can be, in seconds. Most of it they stand on their own spot. */
const ROUND = 60, MORE = 40;
/** How far apart the spots are that are tested on the way, in meters. */
const TEST = 0.4;

/** A number from 0 to 1 that is always the same for the same words. */
export function chanceOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Where a guide is, in meters from their own spot, which way they look when they walk, and whether they do. */
export type Strolled = { x: number; z: number; turn: number | null; speed: number };
const HOME: Strolled = { x: 0, z: 0, turn: null, speed: 0 };

/**
 * A guide's short walks: now and then straight out to a spot within `wander` meters, a short stay, and straight back. It comes only from their name and the clock, so everybody sees the same without a server.
 * `free` says whether someone can walk at a spot, in meters from their own. They turn around before the first one where nobody can.
 */
export function strollOf(id: string, wander: number, free: (x: number, z: number) => boolean) {
  const round = ROUND + chanceOf(id) * MORE, late = chanceOf(`${id} start`) * round;
  let known = NaN, far = 0, way = 0;
  /** `now` is the time of day everywhere, in seconds. */
  return (now: number): Strolled => {
    if (!(wander > 0)) return HOME;
    const n = Math.floor((now + late) / round), t = now + late - n * round;
    if (n !== known) {
      known = n; way = chanceOf(`${id} ${n}`) * Math.PI * 2;
      const want = wander * (0.4 + 0.6 * chanceOf(`${id} ${n} far`));
      far = 0;
      for (let d = TEST; d <= want && free(Math.sin(way) * d, Math.cos(way) * d); d += TEST) far = d;
    }
    // Hardly any room: not worth a step.
    if (far < 1) return HOME;
    const long = far / PACE, at = (d: number, turn: number | null, speed: number) => ({ x: Math.sin(way) * d, z: Math.cos(way) * d, turn, speed });
    if (t < long) return at(t * PACE, way, PACE);
    if (t < long + STAY) return at(far, way, 0);
    if (t < 2 * long + STAY) return at(far - (t - long - STAY) * PACE, way + Math.PI, PACE);
    return HOME;
  };
}
