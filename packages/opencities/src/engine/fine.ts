/** Finer ground in some squares of the height grid, such as a steep riverbank. Each square is cut into `across` by `across` smaller ones. `squares` says which, counted row by row from the northwest, and `steps` holds the heights of each one's own corners but the last row and column, in decimeters. Both are written as the change from the number before. */
export type Fine = { across: number; squares: number[]; steps: number[]; /** More squares, written like `squares`, where a road leans with a hillside. Their heights aren't in the file: `level.ts` works them out. */ level?: number[] };
type Grid = { across: number; fine?: Fine };

/** The heights inside each finer square, with its last row and column, by the square's place in the grid. A side shared with an ordinary square stays straight, so no gap opens between them. */
export function finerOf({ across, fine }: Grid, up: ArrayLike<number>): Map<number, Float32Array> {
  const out = new Map<number, Float32Array>();
  if (!fine) return out;
  const n = fine.across, w = n + 1;
  let square = 0, sum = 0, s = 0;
  for (const step of fine.squares) {
    square += step;
    const own = new Float32Array(w * w);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) own[j * w + i] = (sum += fine.steps[s++]) / 10;
    out.set(square, own);
  }
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  // First the far sides, from the neighbors' own near sides.
  for (const [k, own] of out) {
    const [a, b, c, d] = [up[k], up[k + 1], up[k + across], up[k + across + 1]], east = k % across < across - 2 ? out.get(k + 1) : undefined, south = out.get(k + across);
    for (let i = 0; i < n; i++) {
      own[i * w + n] = east ? east[i * w] : mix(b, d, i / n);
      own[n * w + i] = south ? south[i] : mix(c, d, i / n);
      if (!(k % across && out.has(k - 1))) own[i * w] = mix(a, c, i / n);
      if (!out.has(k - across)) own[i] = mix(a, b, i / n);
    }
    [own[0], own[n], own[n * w], own[n * w + n]] = [a, b, c, d];
  }
  return out;
}
