import type { FootpathFile } from "../footpaths.ts";
import { unpack } from "../garden-kinds.mjs";

type Outline = [id: string, line: number[]];
/** `parks.json`: where people walk and sit in parks. Nothing in it is drawn. `off` are the pitches, playgrounds and flower beds where nobody has a picnic. Lines are in steps of millionths of a degree. */
export type ParkFile = { parks: Outline[]; off: Outline[]; paths: [id: string, line: number[], wide: number][]; squares: Outline[] };
/** The same on the map, in half meters with north up, like the lines of `scene.json`. A walk starts with its width in meters. */
export type Parks = { parks: number[][]; off: number[][]; walks: [number, ...number[]][]; squares: number[][] };

/** A place with drawn footpaths has people on those, so they always walk where the paving is. */
export function parksOf(file: ParkFile | null, drawn: FootpathFile | null, spot: (at: [number, number]) => readonly [number, number]): Parks {
  const line = (steps: number[]) => (unpack(steps) as [number, number][]).flatMap((p) => { const [x, z] = spot(p); return [Math.round(x * 2), Math.round(-z * 2)]; });
  const paths: ParkFile["paths"] = drawn ? drawn.paths.filter(([, kind]) => kind !== "steps").map(([id, , steps, wide]) => [id, steps, wide]) : file?.paths ?? [];
  const squares: Outline[] = drawn ? drawn.squares.filter((s) => s.length === 3).map(([id, , outline]) => [id, outline]) : file?.squares ?? [];
  return { parks: (file?.parks ?? []).map(([, l]) => line(l)), off: (file?.off ?? []).map(([, l]) => line(l)), walks: paths.map(([, l, wide]) => [wide, ...line(l)]), squares: squares.map(([, l]) => line(l)) };
}
