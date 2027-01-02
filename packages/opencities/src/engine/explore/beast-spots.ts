import { areas } from "./furniture.ts";
import type { Land, Things } from "./bird-seats.ts";
import type { World } from "./collide.ts";
import type { Roads } from "./roads.ts";
import type { Way } from "./beast-ways.ts";

/** Meters that animals keep from the edge of a street or a path. */
const VERGE = 2;
/** Finds real spots for wild animals: on the ground, off the streets, and out of houses, water and trees. */
export function spotsOf(world: Pick<World, "ground" | "fits" | "bridge">, roads: Pick<Roads, "edge">, things: Pick<Things, "clear" | "treesNear">, land: Land, /** Meters from the middle of the map to its edge. */ reach: number) {
  const coastal = !land.inland && land.land.length > 0, water = areas(), shore = areas(), islands = areas();
  /** Reading a large map's lakes takes a while, so it goes on between frames. */
  const reading = (function* () { for (const [into, rings] of [[water, land.water], [islands, land.islands], [shore, coastal ? land.land : []]] as const) for (const ring of rings) { yield* into.add(ring); yield; } })();
  const wet = (x: number, z: number) => (water.has(x, z) || (coastal && !shore.has(x, z))) && !islands.has(x, z);
  /** How steeply the ground goes up to the east and to the south, over `long` meters. */
  const slope = (x: number, z: number, long = 2) => { const r = long / 2; return [(world.ground(x + r, z) - world.ground(x - r, z)) / long, (world.ground(x, z + r) - world.ground(x, z - r)) / long] as const; };
  return {
    wet, slope,
    /** Whether an animal that needs `room` meters around it can be here, with dry ground for `side` meters, so it doesn't step into the water beside it either. */
    free(x: number, z: number, room: number, steep: number, side = Math.max(0.6, room)) {
      if (Math.abs(x) > reach - 30 || Math.abs(z) > reach - 30 || roads.edge(x, z) < VERGE + room || !things.clear(x, z, room * 1.3 - 0.9)) return false;
      if (wet(x, z) || wet(x + side, z) || wet(x - side, z) || wet(x, z + side) || wet(x, z - side)) return false;
      const y = world.ground(x, z);
      return Math.hypot(...slope(x, z)) < steep && world.bridge(x, y + 30, z) <= y - 3 && world.fits(x, y, z, room, 1);
    },
    /** Whether no house is within `far` meters and no street nearer than a third of that. */
    quiet(x: number, z: number, far: number) {
      if (roads.edge(x, z) < far / 3) return false;
      for (let r = 8; r <= far; r += 11) for (let k = 0; k < 8; k++) { const a = ((k + (r % 2) / 2) * Math.PI) / 4, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!world.fits(px, world.ground(px, pz), pz, 4, 1)) return false; }
      return true;
    },
    /** How well a spot suits its kind, from 0. */
    suits(x: number, z: number, likes: Way["likes"]) {
      if (!likes) return 1;
      if (likes === "slopes") return Math.min(1.5, 0.3 + 2.4 * Math.hypot(...slope(x, z, 24)));
      const trees = Math.min(8, things.treesNear(x, z, 26).length) / 8;
      return likes === "woods" ? 0.4 + trees : 1.4 - trees;
    },
    /** Follows a line until the water begins or ends, and gives the dry spot `keep` meters from it. */
    bank(x: number, z: number, dx: number, dz: number, far: number, keep = 3) {
      const from = wet(x, z);
      for (let d = 4; d <= far; d += 4) if (wet(x + dx * d, z + dz * d) !== from) {
        let a = d - 4, b = d;
        for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (wet(x + dx * m, z + dz * m) === from) a = m; else b = m; }
        const dry = from ? b + keep : a - keep;
        return { x: x + dx * dry, z: z + dz * dry };
      }
      return null;
    },
    /** Reads on for some milliseconds. True once it has read everything. */
    read(ms: number) { const end = performance.now() + ms; do if (reading.next().done) return true; while (performance.now() < end); return false; },
  };
}
