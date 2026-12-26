// Paths, squares and formal gardens. Draw plans in [east, north] meters,
// or [east, north, up] where the paving has a slope of its own.
import { ShapeUtils, Vector2 } from "three";
import { lift } from "../masonry.mjs";
import { grid, slope } from "./street.mjs";

export const point = ([x, n, y]) => [x, y, -n];
export const arc = (x, n, a, b, r, d, count) => Array.from({ length: count + 1 }, (_, i) => {
  const t = a + (b - a) * i / count;
  return [x + r * Math.cos(t), n + d * Math.sin(t)];
});

function triangles(loop, holes = []) {
  const vectors = ring => ring.map(([x, n]) => new Vector2(x, n));
  const all = loop.concat(...holes);
  return ShapeUtils.triangulateShape(vectors(loop), holes.map(vectors)).map(t => t.map(i => all[i]));
}

/** A sloping top with a skirt down to a common base. */
export function raised(k, m, ring, bottom, edge = m) {
  if (ShapeUtils.isClockWise(ring.map(([x, n]) => new Vector2(x, n)))) ring = ring.toReversed();
  for (const t of triangles(ring)) k.s.tri(m, ...t.map(point));
  if (bottom != null) k.s.skin(edge, [lift(ring, bottom), ring.map(point)], { cap: false });
}

/** Clip a flat polygon by one line. Both plan and cell coordinates interpolate. */
function clip(loop, f) {
  const out = [];
  for (const [i, p] of loop.entries()) {
    const q = loop[(i + 1) % loop.length], a = f(p), b = f(q);
    if (a >= 0) out.push(p);
    if ((a >= 0) !== (b >= 0)) out.push(p.map((v, j) => v + (q[j] - v) * a / (a - b)));
  }
  return out;
}

// As in saski.mjs, cut each triangle of paving where the terrain bends.
// Keep the drawing in local axes until the entire model turns.
export function landscape(k, origin, degrees) {
  const cell = grid(origin, degrees), up = slope(origin, degrees);
  function pave(m, ring, height = 0.05, holes = []) {
    const vertex = ([x, n]) => [x, up(x, n) + height, -n];
    for (const t of triangles(ring, holes)) {
      const u = t.map(p => [...p, ...cell(...p)]);
      const x = u.map(p => Math.floor(p[2])), z = u.map(p => Math.floor(p[3]));
      for (let i = Math.min(...x); i <= Math.max(...x); i++) {
        const col = clip(clip(u, p => p[2] - i), p => i + 1 - p[2]);
        if (col.length < 3) continue;
        for (let j = Math.min(...z); j <= Math.max(...z); j++) {
          const square = clip(clip(col, p => p[3] - j), p => j + 1 - p[3]);
          if (square.length < 3) continue;
          for (const sign of [-1, 1]) {
            const side = clip(square, p => sign * (p[2] - i + p[3] - j - 1));
            if (typeof m === "object" && side.length > 2) surface(k, m, side, up, height);
            else for (let v = 2; v < side.length; v++) k.s.tri(m, vertex(side[0]), vertex(side[v - 1]), vertex(side[v]));
          }
        }
      }
    }
  }
  return { pave, up };
}

// Repeated pictures in plan, even as a path crosses a hillside.
function surface(k, { id, span }, patch, up, height) {
  const plane = { at: (x, n, h) => [x, up(x, n) + h, -n] };
  k.picture(id, plane, [0, 0], height, patch, [span, span]);
}

export function reflection(k, picture, shape, level) {
  for (const t of triangles(shape)) surface(k, picture, t, () => 0, level);
}

/** Globes on the curved arms of a cast iron lamppost. */
export function lamp(k, x, n, y, h = 5.2, arms = 4) {
  const iron = "metal #353831", bulb = "lamp #ffe7b7", a = h / 5.2;
  const post = (u, v, m, list, count) => k.turned(m, x + u * a, n + v * a, list.map(([r, z]) => [r * a, y + z * a]), count);
  const pos = (x0, n0, v) => [x + x0 * a, y + v * a, -n - n0 * a];
  if (k.phone) post(0, 0, iron, [[0.17, -0.07], [0.086, 4.85]], 5);
  else post(0, 0, iron, [[0.29, -0.07], [0.29, 0.13], [0.19, 0.31], [0.17, 1.07], [0.22, 1.13], [0.12, 1.31],
    [0.076, 3.8], [0.17, 3.93], [0.1, 4.19], [0.067, 4.85]], 10);
  for (let i = 0; i <= arms; i++) {
    const t = 2 * i * Math.PI / (arms || 1);
    const u = i && 0.63 * Math.cos(t), v = i && 0.63 * Math.sin(t), low = i ? 4.06 : 4.76;
    if (i) {
      k.rail(iron, pos(0, 0, 3.55), pos(u, v, 3.99), 0.09 * a);
      k.rail(iron, pos(0, 0, 4.18), pos(u, v, 3.99), 0.08 * a);
    }
    if (k.phone) post(u, v, bulb, [[0.13, low - 0.03], [0.19, low + 0.21], [0.078, low + 0.44]], 5);
    else {
      post(u, v, iron, [[0.083, low - 0.18], [0.18, low], [0.13, low + 0.08]], 8);
      post(u, v, bulb, [[0.12, low + 0.05], [0.21, low + 0.18], [0.2, low + 0.33], [0.13, low + 0.43], [0.021, low + 0.46]], 9);
    }
  }
}

/** Cut paving at the edges of the repeated image, including the curves of
 * a landing. Keep a tiny gap in texture coordinates at each join. */
export function tile(k, id, outline, size, height) {
  const plane = { at: (x, n, h) => [x, h, -n] }, gap = size * 0.0007;
  for (const t of triangles(outline)) {
    const xs = t.map(p => Math.floor(p[0] / size)), ns = t.map(p => Math.floor(p[1] / size));
    for (let i = Math.min(...xs); i <= Math.max(...xs); i++) {
      const x = (i + 0.5) * size, half = size / 2;
      const col = clip(clip(t, p => p[0] - x + half), p => x + half - p[0]);
      if (col.length < 3) continue;
      for (let j = Math.min(...ns); j <= Math.max(...ns); j++) {
        const n = (j + 0.5) * size;
        const piece = clip(clip(col, p => p[1] - n + half), p => n + half - p[1]);
        if (piece.length > 2) k.picture(id, plane, [x, n], height, piece.map(([a, b]) => [a - x, b - n]), [size + 2 * gap, size + 2 * gap]);
      }
    }
  }
}
