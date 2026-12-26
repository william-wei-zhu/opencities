// Architectural details shared by São Paulo's landmarks.
// Plans use [east, north], locally aligned with each façade. Faces read left to right from outside.
import { masonry, box, lift, sides } from "../masonry.mjs";
import { plus } from "../tools.mjs";

const { sin, cos, PI, hypot } = Math;
export const both = [-1, 1];
export const ring = (x, n, r, count = 8, offset = 0.5) => Array.from({ length: count }, (_, i) => {
  const a = ((i + offset) * 2 * PI) / count;
  return [x + r * cos(a), n + r * sin(a)];
});
export const rectangle = (x, n, w, d) => box(x - w / 2, x + w / 2, n - d / 2, n + d / 2);

/** Top of an opening, from left to right. Two arcs meet at the tip. With a rise equal to the radius they make a semicircle. */
export function arch(x, spring, r, rise, steps = 6) {
  const radius = (rise ** 2 + r ** 2) / (2 * r), angle = Math.atan2(rise, radius - r);
  return Array.from({ length: 2 * steps + 1 }, (_, j) => {
    const a = (1 - Math.abs(j - steps) / steps) * angle;
    return [x + Math.sign(j - steps) * (r - radius * (1 - cos(a))), spring + radius * sin(a)];
  });
}

export function studio() {
  const k = masonry(), { s } = k;
  /** A solid with a level top. A wall with a different surface on the roof is common. */
  function mass(m, plan, low, high, roof = m) {
    s.skin(m, [lift(plan, low), lift(plan, high)], { cap: false });
    k.lid(roof, plan, high);
    return sides(plan);
  }
  /** Narrow relief following a line drawn on a wall. Its main face always points out. */
  function strip(m, f, line, width, depth, thick = 0) {
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1], [a, b] = line[i], l = hypot(a - x, b - y);
      if (l < 0.001) continue;
      const u = ((b - y) * width) / (2 * l), v = ((x - a) * width) / (2 * l);
      const p = [[x + u, y + v], [a + u, b + v], [a - u, b - v], [x - u, y - v]];
      const q = (j, d) => f.at(...p[j], d);
      s.quad(m, ...p.map(([x, y]) => f.at(x, y, depth)));
      if (thick) for (const j of [0, 2]) s.quad(m, q(j, depth - thick), q(j + 1, depth - thick), q(j + 1, depth), q(j, depth));
    }
  }
  /** Glazing behind a round or pointed arch. */
  function opening(m, f, x, base, r, spring, rise, d, steps = 6) {
    k.pane(m, f, x - r, x + r, base, spring, d);
    const line = arch(x, spring, r, rise, steps);
    for (let i = 1; i < line.length; i++) s.tri(m, f.at(x, spring, d), f.at(...line[i], d), f.at(...line[i - 1], d));
  }
  /** Parallel mouldings on the jambs and head of an arch. */
  function surround(m, f, x, base, r, spring, rise, width, d, thick = 0, steps = 6) {
    strip(m, f, [[x - r, base], ...arch(x, spring, r, rise, steps), [x + r, base]], width, d, thick);
  }
  function disc(m, f, x, y, r, d, count = 24) {
    const p = ring(x, y, r, count, 0);
    for (let i = 0; i < p.length; i++) s.tri(m, f.at(x, y, d), f.at(...p[i], d), f.at(...p[(i + 1) % count], d));
  }
  /** A bar leaning against a façade, with a slight overlap at each joint. */
  function rail(m, a, b, width, deep = width) {
    const t = width * 0.15 / Math.max(0.01, hypot(...a.map((v, i) => v - b[i])));
    s.bar(m, plus(a, a.map((v, i) => v - b[i]), t), plus(b, b.map((v, i) => v - a[i]), t), width, deep);
  }
  return Object.assign(k, { mass, strip, opening, surround, disc, rail });
}
