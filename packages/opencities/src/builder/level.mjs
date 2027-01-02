// Finds where roads lean with a hillside, for `engine/level.ts` to lay them level. `smooth.mjs` runs it when the site makes its files, so nothing in `places/` changes.

import { BLEND, NARROWEST, spotsOf, withRoads } from "../engine/level.ts";

/** How much a road may lean, in meters up for each meter across. Real streets lean a few percent, for the rain. */
const LEANS = 0.15;
/** The size of a small square, in meters, that can hold a street. Above MOST a street of 8 m would still lean. */
const SMALL = 4, MOST = 5.5;

/** The hills with the squares that need leveling, or the same ones where none does. `ground` is their height at meters east and south. `held` says which spots must not move. */
export function levelRoads(hills, roads, ground, held = () => false) {
  const { half, across, fine } = hills, cell = (2 * half) / (across - 1), n = fine?.across ?? Math.round(cell / SMALL), small = cell / n;
  if (n < 2 || small > MOST) return hills;
  const own = new Set(), lean = new Set(), kept = new Map();
  let sum = 0;
  for (const s of fine?.squares ?? []) own.add((sum += s));
  /** Whether nothing in a square stands at a height of its own. Every side of it is on the grid, so a quarter of a square is close enough. */
  const free = (k) => {
    if (own.has(k)) return false;
    if (!kept.has(k)) {
      const x = (k % across) * cell - half, z = Math.floor(k / across) * cell - half;
      let still = false;
      for (let j = 0; j <= 4 && !still; j++) for (let i = 0; i <= 4 && !still; i++) still = held(x + (i * cell) / 4, z + (j * cell) / 4);
      kept.set(k, !still);
    }
    return kept.get(k);
  };
  for (const road of roads) {
    if (road[0] < NARROWEST) continue;
    for (const { x, z, dx, dz, half: wide } of spotsOf(road, ground)) {
      if (Math.max(Math.abs(x), Math.abs(z)) + wide + small >= half) continue;
      const a = ground(x - dz * wide, z + dx * wide), b = ground(x + dz * wide, z - dx * wide);
      if (Math.abs(a - b) <= LEANS * 2 * wide) continue;
      // Every square that the level strip and the start of its bank touch.
      const far = wide + small + BLEND / 2;
      for (let j = Math.floor((z - far + half) / cell); j <= Math.floor((z + far + half) / cell); j++) for (let i = Math.floor((x - far + half) / cell); i <= Math.floor((x + far + half) / cell); i++) {
        const k = j * across + i;
        if (i >= 0 && j >= 0 && i < across - 1 && j < across - 1 && !lean.has(k) && free(k)) lean.add(k);
      }
    }
  }
  if (!lean.size) return hills;
  let last = 0;
  const level = [...lean].sort((a, b) => a - b).map((k) => { const step = k - last; last = k; return step; });
  return withRoads({ ...hills, fine: { across: n, squares: [], steps: [], ...fine, level } }, roads);
}
