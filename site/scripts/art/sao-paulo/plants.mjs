// The shrubs, layered cypresses and leaning palm fronds from the author's
// sampa.world ipiranga-garden.ts and landmark-palm.ts. The map needs no
// foliage atlas. Cut each blade in geometry so its silhouette casts shade.
import { IcosahedronGeometry } from "three";
import { both, ring } from "./architecture.mjs";
import { lift } from "../masonry.mjs";

const { PI, sin, cos } = Math;
const wood = "paint #75634b", leaves = ["paint #476633", "paint #627e3b", "paint #6e893d", "paint #4b6b3a"];
const crowns = [0, 1].map(v => new IcosahedronGeometry(1, v).getAttribute("position"));

export function shrub(k, x, n, y, r, h, color, seed) {
  const bush = crowns[k.phone || r < 0.47 ? 0 : 1];
  const a = seed * 0.87, c = cos(a), s = sin(a);
  const p = i => {
    const u = bush.getX(i) * r, v = bush.getZ(i) * 0.91 * r;
    return [x + u * c + v * s, y + h * (0.44 + bush.getY(i) / 2), -n + v * c - u * s];
  };
  for (let i = 0; i < bush.count; i += 3) k.s.tri(color, p(i), p(i + 1), p(i + 2));
}

export function cypress(k, x, n, y, r, h) {
  k.turned(wood, x, n, [[0.27, y], [0.17, y + h * 0.81]], 7);
  const layers = [[0.31, 0.77], [0.51, 1], [0.72, 0.77], [0.91, 0.4]];
  for (const [i, [t, radius]] of layers.entries()) {
    const u = x + (i % 2 ? -0.12 : 0.14);
    shrub(k, u, n, y + h * (t - 0.17), r * radius, h * 0.34, i % 2 ? "paint #3f5834" : "paint #53633a", 181 + i * 13);
    // The narrow leader and the smaller sprays carry the outline between tiers.
    if (k.phone) continue;
    for (let j = 0; j < 6; j++) {
      const angle = j * PI / 3 + t * 5, offset = r * radius * (0.79 + 0.17 * sin(x + j));
      shrub(k, u + offset * cos(angle), n + offset * sin(angle), y + h * (t - 0.106),
        r * radius * 0.37, h * (0.17 + 0.07 * cos(n + j)), "paint #465e39", i * 6 + j);
    }
  }
}

/** Trees clipped to broad low domes along the outer parterres. */
export function topiary(k, x, n, y, r, h, variant) {
  const bottom = y + h * 0.31;
  k.turned(wood, x, n, [[0.179, y], [0.11, bottom + h * 0.22]], 8);
  const layer = (a, z) => lift(ring(x, n, r * a, k.phone ? 7 : 13, variant * 0.28), bottom + z * h);
  const shape = k.phone ? [layer(0.93, 0), layer(1, 0.23), layer(0.81, 0.53), layer(0.33, 0.69)]
    : [layer(0.75, 0), layer(1, 0.06), layer(0.98, 0.29), layer(0.87, 0.51), layer(0.56, 0.64), layer(0.18, 0.69)];
  k.s.skin(leaves[variant % 4], shape, { base: true });
}

export function palm(k, x, n, y, h, seed = x) {
  const bark = "paint #a59d85", band = "paint #918776", top = y + h;
  k.turned(bark, x, n, [[0.31, y - 0.11], [0.24, y + 0.45], [0.16, top - 0.98], [0.22, top]], 9);
  if (!k.phone) for (let t = 0.06; t < 0.96; t += 0.43 / h) {
    const r = 0.262 - t * 0.08;
    k.turned(band, x, n, [[r, y + t * h], [r - 0.01, y + t * h + 0.056]], 9);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996 + seed * 0.46, dx = cos(a), dz = sin(a);
    const reach = (2.77 + 0.88 * sin(i * 37.77 + 0.82)) * Math.sqrt(h / 10);
    const rise = i % 3 === 0 ? 0.89 : 0.18 + i * 0.036;
    const frond = (t, side = 0) => {
      const w = reach * (0.1 + 0.17 * sin(PI * t * 0.9)) * side * (1 - 0.65 * t ** 5);
      const fall = reach * t * t * (0.65 - 0.21 * (i % 3));
      return [x + t * reach * dx + w * dz, top + rise * sin(PI * 0.8 * t) - fall - Math.abs(w) * 0.53 + w * 0.21,
        -n + t * reach * dz - w * dx];
    };
    const leaf = leaves[i % 4];
    if (k.phone) {
      for (const s of both) for (let j = 0; j < 4; j++) {
        const t = j / 4;
        k.s.quad(leaf, frond(t), frond(t + 0.25), frond(t + 0.29, s * 0.81), frond(t + 0.04, s * 0.81));
      }
      continue;
    }
    for (let j = 0; j < 12; j++) {
      const t = j / 12, next = (j + 1) / 12;
      k.rail(leaf, frond(t), frond(next), 0.085 - 0.048 * t);
      for (const s of both) {
        const p = [frond(t), frond(next), frond(next + 0.052, s * 0.81), frond(t + 0.062, s)];
        k.s.quad(leaf, ...p);
        k.s.quad(leaf, ...p.reverse());
      }
    }
  }
}
