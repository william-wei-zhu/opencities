import { rollOf } from "../facades.ts";
import type { Ground } from "../hills.ts";
import type { Equipment } from "./parks.ts";
import type { Furnishing } from "./things.ts";

// People who sit on benches and lawns, adapted from Jetpack City's sitting.ts. They are scenery, like the walkers.
/** `up` is the way the lawn leans, so nobody sinks into a slope. */
export type Seated = { x: number; z: number; yaw: number; way: string; who: number; seed: number; up?: [number, number, number] };
/** Meters: the squares of lawn that can each hold one group, how far away groups are looked for, and how far apart two people on a bench are from its middle. */
const CELL = 14, FAR = 75, APART = 0.42;
/** The share of benches and of lawn squares that are taken by day. */
const BENCH = 0.45, LAWN = 0.3;

/** How many figures apart two neighbors are, so the same two don't always sit together and nobody sits beside themselves. */
const STEPS = [1, 3, 5, 9, 11, 13];

const pick = <T,>(list: T[], t: number) => list[Math.floor(t * list.length)];

type Spot = { x: number; z: number };
export type Game = Spot & { seed: number };
const RUN = 1.8, ROOM = RUN + 0.6;

/** Find a whole clear circuit, not just a starting point. Search from the middle out so moving the camera doesn't move a game. */
export function* gamesAround(x: number, z: number, yards: number[][], equipment: Equipment[], ground: Ground, free: (x: number, z: number, r: number) => boolean): Generator<void, { games: Game[]; lamps: Spot[] }> {
  const games: Game[] = [], lamps: Spot[] = [];
  for (const ring of yards) {
    let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      west = Math.min(west, ring[i] / 2); east = Math.max(east, ring[i] / 2);
      north = Math.min(north, -ring[i + 1] / 2); south = Math.max(south, -ring[i + 1] / 2);
    }
    if (west > x + FAR || east < x - FAR || north > z + FAR || south < z - FAR) continue;
    let lamp: Spot | undefined;
    for (let k = 0; k < 41; k++) {
      yield;
      const a = k * 2.4, t = Math.sqrt(k / 41) / 2;
      const px = (west + east) / 2 + Math.cos(a) * (east - west) * t, pz = (north + south) / 2 + Math.sin(a) * (south - north) * t;
      if (Math.hypot(px - x, pz - z) > FAR || lamps.some((p) => Math.hypot(p.x - px, p.z - pz) < 12)) continue;
      // Even a little yard packed with swings can have room for a lamp.
      if (!lamp && !equipment.some((p) => Math.hypot(p.x - px, p.z - pz) < 2) && free(px, pz, 0.4)) lamp = { x: px, z: pz };
      if (equipment.some((p) => Math.hypot(p.x - px, p.z - pz) < ROOM + 2)) continue;
      if (!free(px, pz, ROOM) || !leanOf(ground, px, pz, ROOM)) continue;
      const y = ground(px, pz);
      let clear = true;
      for (let i = 0; i < 16 && clear; i++) {
        const u = px + Math.cos(i * Math.PI / 8) * RUN, v = pz + Math.sin(i * Math.PI / 8) * RUN;
        clear = free(u, v, 0.55) && Math.abs(ground(u, v) - y) < 0.18;
      }
      if (clear) {
        lamp = { x: px, z: pz };
        games.push({ ...lamp, seed: rollOf(px, pz) });
        break;
      }
    }
    if (lamp) lamps.push(lamp);
  }
  const nearest = (a: Spot, b: Spot) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z);
  return { games: games.sort(nearest), lamps: lamps.sort(nearest) };
}

/** Three children chase each other. Their feet follow distance traveled rather than the frame rate. */
export function playing({ x, z, seed }: Game, time: number, i: number) {
  const distance = (2 + seed * 0.6) * time + i * 2 * Math.PI * RUN / 3, angle = seed * 2 * Math.PI + distance / RUN;
  return { x: x + Math.cos(angle) * RUN, z: z + Math.sin(angle) * RUN, yaw: Math.PI - angle, distance, who: Math.floor(seed * 12) + i };
}

/** One or two people on a bench. It faces -z before it turns, and so do they. */
export function onBench({ x, z, turn }: Pick<Furnishing, "x" | "z" | "turn">, count: number, chance = BENCH): Seated[] {
  const seed = rollOf(x, z), roll = (k: number) => rollOf(seed, k);
  if (roll(11) > chance) return [];
  const who = Math.floor(roll(12) * count), step = pick(STEPS, roll(16)), at = (side: number, way: string, i: number, lean = 0): Seated => ({ x: x + side * Math.cos(turn), z: z - side * Math.sin(turn), yaw: turn + lean, way, who: (who + i * step) % count, seed: rollOf(seed, 20 + i) });
  if (roll(13) < 0.5) return [at((roll(14) < 0.5 ? -1 : 1) * APART, pick(["sit", "sitText", "sitCup"], roll(15)), 0)];
  // Somebody at x = -0.42 turns toward x = 0.42, and the other way around.
  return [at(-APART, "sitTalk", 0, -0.3), at(APART, pick(["sit", "sitCup"], roll(15)), 1, 0.3)];
}

/** How the ground leans under somebody, or null where it is too steep or too rough to sit. */
export function leanOf(ground: Ground, x: number, z: number, r = 0.7): [number, number, number] | null {
  const y = ground(x, z), e = ground(x + r, z), w = ground(x - r, z), s = ground(x, z + r), n = ground(x, z - r);
  if (Math.abs(e + w - 2 * y) > 0.08 || Math.abs(s + n - 2 * y) > 0.08) return null;
  const a = (w - e) / (2 * r), b = (n - s) / (2 * r), long = Math.hypot(a, 1, b);
  return Math.hypot(a, b) > 0.32 ? null : [a / long, 1 / long, b / long];
}

/** A few people on the grass around a spot: one alone, two side by side or a small circle. They look down a slope. `free` says whether somebody has room there. */
export function onLawn(x: number, z: number, seed: number, count: number, ground: Ground, free: (x: number, z: number, r: number) => boolean): Seated[] {
  const roll = (k: number) => rollOf(seed, k), size = roll(31), step = pick(STEPS, roll(34)), n = size < 0.34 ? 1 : size < 0.7 ? 2 : size < 0.88 ? 3 : 4;
  const lean = leanOf(ground, x, z);
  if (!lean) return [];
  const face = Math.hypot(lean[0], lean[2]) > 0.05 ? Math.atan2(-lean[0], -lean[2]) + (roll(32) - 0.5) * 0.7 : roll(32) * Math.PI * 2, out: Seated[] = [];
  for (let i = 0; i < n; i++) {
    const turn = face + (i * Math.PI * 2) / n, side = i ? 1 : -1, far = 0.95 + roll(40 + i) * 0.15;
    // Two sit side by side and turn to each other a little. More make a circle and look to its middle.
    const px = n === 1 ? x : n === 2 ? x + side * 0.55 * Math.cos(face) : x + Math.sin(turn) * far, pz = n === 1 ? z : n === 2 ? z - side * 0.55 * Math.sin(face) : z + Math.cos(turn) * far;
    const yaw = n === 1 ? face : n === 2 ? face + side * 0.3 : turn, t = roll(50 + i), up = leanOf(ground, px, pz);
    let way = n === 1 && t < 0.4 ? (t < 0.2 ? "lieBack" : "leanBack") : n > 1 && !i ? "lawnTalk" : pick(["kneesUp", "crossLegged", "lawnCup", "lawnPhone"], roll(60 + i));
    if (i && way === out[i - 1].way) way = way === "kneesUp" ? "crossLegged" : "kneesUp";
    if (!up || !free(px, pz, way === "lieBack" ? 1.1 : 0.6)) return [];
    out.push({ x: px, z: pz, yaw, way, who: (Math.floor(roll(33) * count) + i * step) % count, seed: rollOf(seed, 70 + i), up });
  }
  return out;
}

/** Everybody who sits around a spot, one bench or square of lawn at a time, so the search can be spread over several frames. The same spots are always taken, so nobody disappears when the view moves. */
export function* seatedAround(x: number, z: number, { benches, count, ground, park, free, wet, dark }: { benches: readonly Furnishing[]; count: number; ground: Ground; /** Whether a spot is in a park where people may sit. */ park: ((x: number, z: number) => boolean) | null; free: (x: number, z: number, r: number) => boolean; wet: boolean; dark: boolean }): Generator<void, Seated[]> {
  const out: Seated[] = [];
  if (wet) return out;
  for (const b of benches) if (b.kind === "bench" && Math.hypot(b.x - x, b.z - z) < FAR) out.push(...onBench(b, count, dark ? BENCH / 3 : BENCH));
  yield;
  if (!park) return out;
  const chance = dark ? LAWN / 6 : LAWN;
  for (let i = Math.floor((x - FAR) / CELL); i <= Math.floor((x + FAR) / CELL); i++) for (let j = Math.floor((z - FAR) / CELL); j <= Math.floor((z + FAR) / CELL); j++) {
    const seed = rollOf(i * CELL, j * CELL);
    if (rollOf(seed, 1) > chance) continue;
    const px = (i + 0.2 + 0.6 * rollOf(seed, 2)) * CELL, pz = (j + 0.2 + 0.6 * rollOf(seed, 3)) * CELL;
    if (Math.hypot(px - x, pz - z) < FAR && park(px, pz)) out.push(...onLawn(px, pz, seed, count, ground, free));
    yield;
  }
  return out;
}
