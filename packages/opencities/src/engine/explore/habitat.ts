import { areas } from "./furniture.ts";
import type { Land } from "./bird-seats.ts";

/** Where someone is standing, from data the map has already loaded. */
export type Habitat = "town" | "park" | "grass" | "forest" | "water" | "farm";

export type HabitatMap = Land & {
  /** Plots of farmland: 0 bare soil, 1 young crops, 2 lush crops, 3 tall grass. */
  fields?: readonly (readonly [number, ...number[]])[];
};

export type HabitatLook = {
  land: HabitatMap;
  builtUp: (x: number, z: number) => number;
  treesNear: (x: number, z: number, far?: number) => readonly unknown[];
  ground?: (x: number, z: number) => number;
};

const WATER = 14, TREES = 40;

function index(rings: readonly (readonly number[])[]) {
  const found = areas();
  for (const ring of rings) for (const _ of found.add(ring as number[])) { /* read at once: habitat asks after the map is in memory */ }
  return found;
}

/** The habitat of one spot. Town wins where buildings crowd the ground, then water, fields, woods, parks and open grass. */
export function habitatReader(look: HabitatLook) {
  const { land } = look;
  const green = index(land.green), water = index(land.water), islands = index([...(land.islands ?? []), ...(land.piers ?? [])]);
  const shore = !land.inland && land.land.length ? index(land.land) : null;
  const fields = (land.fields ?? []).filter(([shade]) => shade < 3).map(([, ...ring]) => ring);
  const wild = (land.fields ?? []).filter(([shade]) => shade === 3).map(([, ...ring]) => ring);
  const farm = index(fields), tall = index(wild);
  const wet = (x: number, z: number) => (water.has(x, z) || Boolean(shore && !shore.has(x, z))) && !islands.has(x, z);
  const nearWater = (x: number, z: number) => {
    if (wet(x, z)) return true;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      if (wet(x + Math.sin(a) * WATER, z + Math.cos(a) * WATER)) return true;
    }
    return false;
  };
  const rise = (x: number, z: number) => {
    if (!look.ground) return 0;
    const here = look.ground(x, z);
    let low = here;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      low = Math.min(low, look.ground(x + Math.sin(a) * 180, z + Math.cos(a) * 180));
    }
    return here - low;
  };

  return (x: number, z: number): Habitat => {
    const built = look.builtUp(x, z);
    const trees = look.treesNear(x, z, TREES).length;
    if (built >= 0.34) return "town";
    if (nearWater(x, z) && built < 0.22) return "water";
    if (farm.has(x, z) && built < 0.28) return "farm";
    const wooded = trees >= 22 || (trees >= 12 && rise(x, z) >= 18);
    if (wooded && built < 0.22) return "forest";
    if (green.has(x, z) || tall.has(x, z)) return trees >= 8 || green.has(x, z) ? "park" : "grass";
    if (built >= 0.16) return "town";
    if (trees >= 6) return "park";
    return "grass";
  };
}
