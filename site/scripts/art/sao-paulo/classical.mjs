// The column, round-headed window and hipped roof families from sampa.world,
// in the map's meter coordinates. One local frame for every wall.
import { arch, rectangle } from "./architecture.mjs";
import { lift } from "../masonry.mjs";

const { sin, cos, PI } = Math;
export const repeat = (count, pitch, center = 0) => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * pitch + center);

/** Square plinth and abacus. The round shaft tapers to four fifths of its foot. */
export function column(k, f, u, d, low, high, r, shaft, trim, belts = 0) {
  const [x, , z] = f.at(u, 0, d), h = high - low, a = Math.min(1, h / (10 * r));
  const block = (w, y0, y1) => k.block(trim, f, u - w * r, u + w * r, y0, y1, d - w * r, d + w * r);
  const step = low + 0.54 * a * r, cap = high - 0.55 * a * r;
  block(1.39, low, step);
  k.turned(trim, x, -z, [[1.21 * r, step], [1.21 * r, step + 0.28 * a * r], [r, step + 0.51 * a * r]], 10);
  k.turned(shaft, x, -z, [[r, step + 0.44 * a * r], [r, low + 0.26 * h], [0.8 * r, cap - a * r]], 12);
  if (belts) for (let j = 1; j <= belts; j++) {
    const y = low + (j + 0.45) * h / (belts + 2);
    const width = r * (1.13 - 0.17 * j / belts);
    k.turned(trim, x, -z, [[width, y - 0.15 * r], [width, y + 0.15 * r]], 10);
  }
  k.turned(trim, x, -z, [[0.86 * r, cap - a * 1.16 * r], [0.93 * r, cap - a * 0.99 * r], [1.22 * r, cap - a * 0.3 * r], [1.22 * r, cap]], 10);
  block(1.31, cap, high);
}

export function balustrade(k, f, m, start, end, low, h, depth, pitch = 0.47) {
  if (end - start < h) return;
  const r = 0.15 * h, count = Math.floor((end - start) / pitch);
  k.block(m, f, start, end, low, low + 0.15 * h, depth - r, depth + r);
  k.block(m, f, start, end, low + 0.83 * h, low + h, depth - r * 1.2, depth + r * 1.2);
  const neck = [[0.91, 0.14], [0.65, 0.25], [0.89, 0.53], [0.48, 0.73], [0.87, 0.84]];
  for (const u of repeat(count, (end - start) / count, (start + end) / 2)) {
    const [x, , z] = f.at(u, 0, depth);
    k.square(m, x, -z, neck.map(([w, t]) => [r * w, low + t * h]));
  }
}

/** A dark reveal, transom and upright glazing bars with a fanlight above them. */
export function archedWindow(k, f, x, low, spring, r, depth, { frame, surround, glass, reveal, panes = 3, rise = r, width = 0.18, halo, steps = 8 }) {
  const d = depth + 0.06;
  k.opening(reveal, f, x, low, r, spring, rise, d, steps);
  k.opening(glass, f, x, low + 0.13, r - 0.11, spring - 0.08, rise - 0.08, d + 0.038, steps);
  k.surround(surround, f, x, low, r + width / 2, spring, rise + width / 2, width, d + 0.29, 0.35, steps);
  k.surround(frame, f, x, low, r - 0.06, spring, rise - 0.06, 0.12, d + 0.11, 0.09, steps);
  k.block(frame, f, x - r, x + r, spring - 0.16, spring + 0.04, d, d + 0.19);
  for (let j = 1; j < panes; j++) {
    const u = x - r + 2 * r * j / panes;
    k.block(frame, f, u - 0.048, u + 0.048, low, spring - 0.12, d + 0.04, d + 0.13);
  }
  if (halo) k.strip(halo, f, arch(x, spring, r + width, rise + width, steps), 0.085, d + 0.31);
  k.block(surround, f, x - r - width, x + r + width, low - 0.17, low + 0.018, depth, d + 0.42);
}

/** Four sloping planes and narrow standing seams. The ridge follows the long side. */
export function hip(k, m, seam, x, n, w, d, low, high, end = 0.68, pitch = 1.25) {
  const a = Math.min(w, d) * end;
  const eave = lift(rectangle(x, n, w, d), low);
  const top = lift(rectangle(x, n, w > d ? Math.max(0.08, w - a) : 0.08, d > w ? Math.max(0.08, d - a) : 0.08), high);
  k.s.skin(m, [eave, top]);
  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, count = Math.round((i % 2 ? d : w) / pitch);
    for (let a = 0; a < count; a++) k.rail(seam, mix(eave[i], eave[j], a / count), mix(top[i], top[j], a / count), a ? 0.065 : 0.13);
  }
}

/** Globe lamps on short iron brackets. */
export function lantern(k, f, x, y, d, metal, light, radius = 0.24) {
  const [u, , z] = f.at(x, y, d);
  k.rail(metal, f.at(x, y - 2 * radius, d - 0.72), f.at(x, y - radius, d), radius * 0.42);
  k.turned(metal, u, -z, [[radius * 0.32, y - radius * 1.46], [radius * 0.78, y - radius * 0.7]], 8);
  const rings = [0.03, 0.24, 0.5, 0.76, 0.97].map((t) => [radius * sin(t * PI), y - radius * cos(t * PI)]);
  k.turned(light, u, -z, rings, 8);
}
