// Tools for drawing landmarks from upright sections: frames of reference, beams, rings and rows that poke out of a wall.
// Everything is in meters. `u` runs along the building, `v` to the right of it, and `h` is the height.
import { readFileSync, writeFileSync } from "node:fs";

const { cos, sin, PI, min, max, hypot, atan2, round, abs, ceil } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
const area = (ring) => ring.reduce((n, [x, y], i) => { const [p, q] = ring[(i + 1) % ring.length]; return n + x * q - p * y; }, 0) / 2;

/** Collects the sections of one building. `at` is the spot where u and v are 0, and `bearing` the compass direction of u. Pieces in a color from `glow` are lit after dark. */
export function drawing(at, bearing, glow = []) {
  const b = (bearing * PI) / 180, kx = 111320 * cos((at[0] * PI) / 180), list = [], n = (v) => round(v * 100) / 100;
  const spot = ([u, v]) => { const x = u * sin(b) + v * cos(b), y = u * cos(b) - v * sin(b); return [round((at[0] + y / 111320) * 1e7) / 1e7, round((at[1] + x / kx) * 1e7) / 1e7]; };
  const own = ([lat, lon]) => { const y = (lat - at[0]) * 111320, x = (lon - at[1]) * kx; return [x * sin(b) + y * cos(b), x * cos(b) - y * sin(b)]; };
  /** One upright piece. */
  const put = (ring, base, top, wall, more = {}) => {
    if (abs(area(ring)) < 0.09 || top - base < 0.02) return;
    if (ring.length > 200) throw new Error(`An outline has ${ring.length} corners`);
    list.push({ outline: ring.map(spot), ...(base > 0 && { base: n(base) }), top: n(top), wall, roofColor: wall, windows: glow.includes(wall) ? "lit" : "none", ...more });
  };
  /** Which compass direction [du, dv] is. */
  const toward = (du, dv) => (round((atan2(du * sin(b) + dv * cos(b), du * cos(b) - dv * sin(b)) * 180) / PI) + 360) % 360;
  const box = (u0, u1, v0, v1, base, top, wall, more) => put([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], base, top, wall, more);
  /** A flat facet through three corners [u, v, h], filled down to `base`. A fourth corner in the same plane widens it. */
  const facet = (corners, base, color, more = {}) => {
    const [p, q, r] = corners, a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], c = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], d = a[0] * c[1] - a[1] * c[0];
    if (abs(d) < 0.02) return;
    const gu = (a[2] * c[1] - c[2] * a[1]) / d, gv = (c[2] * a[0] - a[2] * c[0]) / d, hs = corners.map((k) => k[2]), top = max(...hs), low = min(...hs);
    put(corners.map(([u, v]) => [u, v]), base, top, color, top - low < 0.02 ? more : { roof: "slope", roofHeight: n(min(top - base, top - low)), slopeToward: toward(-gu, -gv), ...more });
  };
  /** A bar from one [u, v, h] to another, cut into upright pieces with sloping tops. */
  const beam = (p, q, wide, tall, wall, step = 2.4) => {
    const flat = hypot(q[0] - p[0], q[1] - p[1]), many = max(1, ceil(flat / step)), t = [(q[0] - p[0]) / flat, (q[1] - p[1]) / flat], s = [-t[1] * wide / 2, t[0] * wide / 2];
    for (let i = 0; i < many; i++) {
      const [a, c] = [i / many, (i + 1) / many].map((k) => p.map((v, j) => mix(v, q[j], k)));
      const ring = [[a[0] - s[0], a[1] - s[1]], [c[0] - s[0], c[1] - s[1]], [c[0] + s[0], c[1] + s[1]], [a[0] + s[0], a[1] + s[1]]], rise = abs(c[2] - a[2]), down = c[2] < a[2] ? 1 : -1;
      put(ring, max(0, min(a[2], c[2]) - tall / 2), max(a[2], c[2]) + tall / 2, wall, rise > 0.02 ? { roof: "slope", roofHeight: n(rise), slopeToward: toward(t[0] * down, t[1] * down) } : {});
    }
  };
  /** A round piece. */
  const disc = (u, v, r, base, top, wall, more, corners = 16, turn = 0) => put(circle(u, v, r, corners, turn), base, top, wall, more);
  return { list, put, box, facet, beam, disc, own, toward };
}

export const circle = (u, v, r, corners = 16, turn = 0) => Array.from({ length: corners }, (_, i) => { const a = turn + (i / corners) * 2 * PI; return [u + r * cos(a), v + r * sin(a)]; });

/** Moves every side of an outline outward, or inward when `by` is negative. */
export function grown(ring, by) {
  const s = area(ring) > 0 ? 1 : -1, k = ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + k - 1) % k], c = ring[(i + 1) % k], d = (x, y) => { const l = hypot(y[0] - x[0], y[1] - x[1]) || 1; return [((y[1] - x[1]) / l) * s, (-(y[0] - x[0]) / l) * s]; };
    const m = d(a, p), n = d(p, c), dot = 1 + m[0] * n[0] + m[1] * n[1], w = by / max(dot, 0.5);
    return [p[0] + (m[0] + n[0]) * w, p[1] + (m[1] + n[1]) * w];
  });
}

/** Walks along an outline: its length, and the spot and outward direction at a distance. */
export function walk(ring) {
  const s = area(ring) > 0 ? 1 : -1, sides = ring.map((a, i) => { const c = ring[(i + 1) % ring.length], l = hypot(c[0] - a[0], c[1] - a[1]); return { a, l, t: [(c[0] - a[0]) / (l || 1), (c[1] - a[1]) / (l || 1)] }; });
  let long = 0; for (const e of sides) { e.from = long; long += e.l; }
  const at = (d) => { d = ((d % long) + long) % long; let e = sides[0]; for (const f of sides) if (f.from <= d) e = f; else break; return { p: [e.a[0] + e.t[0] * (d - e.from), e.a[1] + e.t[1] * (d - e.from)], n: [e.t[1] * s, -e.t[0] * s] }; };
  return { long, at, corners: sides.map((e) => e.from) };
}
/** How far a stretch of wall reaches back into its building, in meters. */
const DEEP = 3.2;
/** The outline of a row that hides inside the wall, and pokes out of it along each [from, to]. Only corners from `first` to `last` are kept, because the rest can't be seen. */
export function poking(ring, spans, out = 0.15, inside = 0.3, first = 0, last = Infinity) {
  const w = walk(ring), move = ({ p, n }, by) => [p[0] + n[0] * by, p[1] + n[1] * by], marks = [];
  const inSpan = (d) => spans.some(([a, b]) => d > a && d < b);
  for (const d of w.corners) if (d >= first && d <= last && !spans.some(([a, b]) => abs(d - a) < 0.05 || abs(d - b) < 0.05)) marks.push([d, move(w.at(d), inSpan(d) ? out : -inside)]);
  for (const [a, b] of spans) { const p = w.at(a + 1e-4), q = w.at(b - 1e-4); marks.push([a, move(p, -inside)], [a + 1e-4, move(p, out)], [b - 1e-4, move(q, out)], [b, move(q, -inside)]); }
  const line = marks.sort((p, q) => p[0] - q[0]).map(([, p]) => p);
  // A stretch of wall gets a deep back, hidden inside the building, so its simple version for far away stays solid.
  return last - first < w.long * 0.6 ? [...line, move(w.at(last - 1e-3), -DEEP), move(w.at(first + 1e-3), -DEEP)] : line;
}
export const within = ([x, y], ring) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd; } return odd; };

/** About how many triangles the sections take, as `npm run check` counts them. */
export const trianglesIn = (list) => list.reduce((n, s) => n + s.outline.length * (s.roof === "dome" ? 16 : s.roof === "pointed" ? 4 : 3), 0);
/** Puts new sections and notes into a building's file, and keeps its facts. One section is one line, so a change is easy to read. */
export function save(id, sections, notes, sources) {
  const file = `places/ae/dubai/buildings/${id}.json`, { sections: _, ...rest } = { ...JSON.parse(readFileSync(file, "utf8")), shapeSources: sources, notes };
  if (notes.length > 600) throw new Error(`${rest.name}: the notes have ${notes.length} characters, over 600`);
  writeFileSync(file, `${JSON.stringify(rest, null, 2).slice(0, -2)},\n  "sections": [\n${sections.map((s) => `    ${JSON.stringify(s)}`).join(",\n")}\n  ]\n}\n`);
  console.log(`${rest.name}: ${sections.length} sections, ${trianglesIn(sections)} triangles`);
}
