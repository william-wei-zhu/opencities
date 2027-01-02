import type { SceneData } from "./build.ts";
import type { Ground } from "./hills.ts";
import type { Model } from "./models.ts";

/** Shorter cuts are lighter. All three use the ground's grass detail. */
export const MOWN = { fairway: "#66954b", tee: "#78a554", green: "#92b967" };
export type Golf = [id: string, kind: keyof typeof MOWN | "bunker" | "water" | "pin", ...points: number[]];

/** Merge only in the viewer's copy. Refreshing gardens mustn't leave old bunkers on the beach list. */
export function courseGround(data: SceneData): SceneData {
  if (!data.golf?.some(([, k]) => k === "bunker" || k === "water")) return data;
  const golf: Golf[] = [], water = data.water.slice(), sand = data.sand?.slice() ?? [];
  for (const row of data.golf) {
    const [, kind, ...ring] = row;
    if (kind === "water") {
      // A pond tagged natural=water may already be in the map.
      if (!water.some((r) => r.length === ring.length && r.every((v, i) => v === ring[i]))) water.push(ring);
    } else if (kind === "bunker") sand.push(ring);
    else golf.push(row);
  }
  return { ...data, golf, water, ...(sand.length && { sand }) };
}

/** An estimated 2.1 m flagstick with a folded pennant. Delta corners in decimeters, like other painted models. */
export function flagAt(x: number, north: number, ground: Ground): Model {
  const foot = ground(x / 2, -north / 2) * 10;
  return {
    foot,
    corners: [
      x * 5 - 0.15, foot, north * 5 - 0.15, 0.3, 0, 0, 0, 0, 0.3, -0.3, 0, 0,
      0, 21, -0.3, 0.3, 0, 0, 0, 0, 0.3, -0.3, 0, 0,
      0.15, -0.3, -0.15, 0, -3.5, 0, 2.6, -0.3, 0.8, 0, 3.5, 0, 2.7, -2.2, -1.2,
    ],
    faces: [
      ["#faf5df", "plain", 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7],
      ["#e4402e", "plain", 8, 9, 10, 8, 10, 11, 11, 10, 12],
    ],
  };
}
