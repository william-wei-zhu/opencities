// Tools for drawing office towers in code: glass fronts in bays and modules, fins, louvers, roofs and masts. warsaw-towers.mjs uses them.
import { ShapeUtils, Vector2 } from "three";
import { mix, plus, shape } from "./tools.mjs";

const { hypot, max, min, round, ceil, cos, sin, PI } = Math;
export const area = (r) => r.reduce((n, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return n + x * b - a * y; }, 0) / 2, ccw = (r) => (area(r) < 0 ? [...r].reverse() : r);
export const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], far = (a, b) => hypot(b[0] - a[0], b[1] - a[1]);
/** The direction a wall faces: to the right of the way from a to b. Rings run counterclockwise, so that is outside. */
export const facing = (a, b) => { const l = far(a, b) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
/** Moves both ends of a wall outward by d. */
export const out = (a, b, d) => { const n = facing(a, b); return [a, b].map((p) => [p[0] + n[0] * d, p[1] + n[1] * d]); };
/** Moves every side of a ring inward by d. */
export function inset(ring, d) {
  const r = ccw(ring), n = r.length;
  return r.map((p, i) => {
    const [a, b] = out(r[(i + n - 1) % n], p, -d), [c, e] = out(p, r[(i + 1) % n], -d), u = [b[0] - a[0], b[1] - a[1]], v = [e[0] - c[0], e[1] - c[1]], k = u[0] * v[1] - u[1] * v[0];
    if (Math.abs(k) < 1e-6 * hypot(...u) * hypot(...v)) return b;
    const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / k;
    const q = [a[0] + u[0] * t, a[1] + u[1] * t];
    return Number.isFinite(q[0]) && far(p, q) < 4 * Math.abs(d) ? q : b;
  });
}

/** Everything is in meters: x to the east and y to the north of the tower's own spot, and h above the ground around it.
 *  Each tower is drawn twice. With `light`, thin bars, blades and joints are left out, because everyone downloads that shape before the city opens. */
export function tower(seed = 7, light = false) {
  const s = shape(), at = (p, h) => [p[0], h, -p[1]];
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (list) => list[Math.floor(chance() * list.length)];
  const t = {
    s, chance, pick, light,
    /** An upright wall. */
    wall(m, a, b, h0, h1) { if (h1 - h0 > 1e-3 && far(a, b) > 1e-3) s.quad(m, at(a, h0), at(b, h0), at(b, h1), at(a, h1)); },
    flat(m, ring, h, down = false) {
      const r = ccw(ring);
      for (const f of ShapeUtils.triangulateShape(r.map((p) => new Vector2(...p)), [])) { const [a, b, c] = f.map((i) => r[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; s.tri(m, ...(up !== down ? [a, b, c] : [a, c, b]).map((p) => at(p, h))); }
    },
    block(m, ring, h0, h1, { top = m, under = false } = {}) { const r = ccw(ring); r.forEach((a, i) => t.wall(m, a, r[(i + 1) % r.length], h0, h1)); t.flat(top, r, h1); if (under) t.flat(m, r, h0, true); },
    /** A block along a line: from a to b, reaching from d0 to d1 outside it. */
    slab(m, a, b, d0, d1, h0, h1, o) { const [p, q] = out(a, b, d0), [u, v] = out(a, b, d1); t.block(m, [p, q, v, u], h0, h1, { under: true, ...o }); },
    bar(m, a, h0, b, h1, w, d) { if (!light || max(w, d ?? w) >= 0.3) s.bar(m, at(a, h0), at(b, h1), w, d); },
    /** A thin flat strip lying on a wall, `by` in front of it. */
    strip(m, a, b, t0, t1, h0, h1, by) { if (light) return; const [p, q] = out(a, b, by); t.wall(m, lerp(p, q, t0), lerp(p, q, t1), h0, h1); },
    /** Panes with upright and level bars between them. `floors` are heights in order. */
    glazing(a, b, floors, { panes, glass, bars, wide = 0.09, high = 0.1, by = 0.04 }) {
      const w = far(a, b), n = max(1, panes ?? round(w / 1.5)), lo = floors[0], hi = floors.at(-1);
      t.wall(glass, a, b, lo, hi);
      for (let i = 1; i < n; i++) t.strip(bars, a, b, i / n - wide / 2 / w, i / n + wide / 2 / w, lo, hi, by);
      for (const h of floors.slice(1, -1)) t.strip(bars, a, b, 0, 1, h - high / 2, h + high / 2, by);
    },
    /** Upright metal blades in front of a wall. */
    louvers(m, a, b, h0, h1, { step = 0.6, wide = 0.22, by = 0.18 } = {}) { const w = far(a, b), n = round(w / step); for (let i = 0; i < n; i++) t.strip(m, a, b, (i + 0.5) / n - wide / 2 / w, (i + 0.5) / n + wide / 2 / w, h0, h1, by); },
    /** A glass guard rail on the edge of a roof. */
    guard(glass, bars, a, b, h0, h1, step = 3) { const n = max(1, round(far(a, b) / step)); t.wall(glass, a, b, h0, h1); t.wall(glass, b, a, h0, h1); if (light) return; for (let i = 0; i <= n; i++) { const p = lerp(a, b, i / n); t.bar(bars, p, h0, p, h1, 0.12); } t.bar(bars, a, h1, b, h1, 0.12); },
    /** A round piece whose radius changes with height: [height, radius] pairs from the bottom up. */
    turned(m, c, list, n = 12, cap = true) { if (light) n = min(n, 6); s.skin(m, list.map(([h, r]) => Array.from({ length: n }, (_, i) => [c[0] + r * cos((i / n) * 2 * PI), h, -c[1] - r * sin((i / n) * 2 * PI)])), { cap, base: cap }); },
    /** The ground plan of a lattice mast, its legs joined by crossed bars. */
    lattice(m, c, legs, h0, h1, r0, r1, step, w = 0.16, turn = 0) {
      if (light) return t.turned(m, c, [[h0, r0 * 0.6], [h1, r1 * 0.6]], 5);
      const spot = (i, h) => { const r = mix(r0, r1, (h - h0) / (h1 - h0)), k = turn + (i / legs) * 2 * PI; return [c[0] + r * cos(k), c[1] + r * sin(k)]; }, n = max(1, ceil((h1 - h0) / step - 0.01));
      for (let i = 0; i < legs; i++) {
        t.bar(m, spot(i, h0), h0, spot(i, h1), h1, w * 1.9);
        for (let k = 0; k < n; k++) { const [p, q] = [mix(h0, h1, k / n), mix(h0, h1, (k + 1) / n)]; t.bar(m, spot(i + (k % 2), p), p, spot(i + 1 - (k % 2), q), q, w); t.bar(m, spot(i, q), q, spot(i + 1, q), q, w); }
      }
    },
    /** A front that may lean or curve: `at(u, h)` gives the point at u (0 to 1 along the wall) and height h. One color of glass per floor and stretch, bars between panes, and a belt at every floor.
     *  style: glass (a list), pane (width), floor (height), base (a floor level to count from), bar and line (materials), belt (height of the belt at each floor), every (a stronger belt every so many floors), strong and strongHigh, far (the material from far away), split (stretches with their own color), steps (floors in one flat piece, for walls that curve upward). */
    front(at2, wide, h0, h1, y = {}) {
      const { glass, pane = 1.5, floor = 3.8, base = 0, bar = "metal #59636b", line = bar, belt = 0.3, wideBar = 0.09, every = 0, strong = line, strongHigh = 0.5, far: distant, split = 0, bend = 0, by = 0.05 } = y;
      if (h1 - h0 < 0.05) return;
      const quad = (m, u0, u1, a, b, d = 0) => { const P = (u, h) => { const [p, q] = [at2(max(0, u - 0.01), h), at2(min(1, u + 0.01), h)], n = facing(p, q), c = at2(u, h); return at([c[0] + n[0] * d, c[1] + n[1] * d], h); }; s.quad(m, P(u0, a), P(u1, a), P(u1, b), P(u0, b)); };
      const cuts = [h0]; for (let k = ceil((h0 - base) / floor + 0.02); base + k * floor < h1 - 0.02 * floor; k++) cuts.push(base + k * floor); cuts.push(h1);
      const pieces = bend ? cuts.filter((h, i) => i === 0 || i === cuts.length - 1 || round((h - base) / floor) % bend === 0) : [h0, h1];
      if (light) { for (let i = 0; i + 1 < pieces.length; i++) quad(distant ?? glass[0], 0, 1, pieces[i], pieces[i + 1]); return; }
      const n = max(1, round(wide / pane)), parts = split ? max(1, round(wide / split)) : 1;
      for (let i = 0; i + 1 < cuts.length; i++) for (let k = 0; k < parts; k++) quad(pick(glass), k / parts, (k + 1) / parts, cuts[i], cuts[i + 1]);
      if (wideBar) for (let k = 1; k < n; k++) for (let i = 0; i + 1 < pieces.length; i++) quad(bar, k / n - wideBar / 2 / wide, k / n + wideBar / 2 / wide, pieces[i], pieces[i + 1], by);
      if (belt) for (const h of cuts.slice(1, -1)) { const big = every && round((h - base) / floor) % every === 0, t2 = big ? strongHigh : belt; quad(big ? strong : line, 0, 1, max(h0, h - t2 / 2), min(h1, h + t2 / 2), by + 0.02); }
    },
    /** The same on a flat wall from a to b. */
    curtain(a, b, h0, h1, y) { const w = far(a, b); if (w > 0.05) t.front((u) => lerp(a, b, u), w, h0, h1, y); },
    /** A wall with separate windows, `wide` by `high` in every bay. `two` splits each window with a post. */
    windows(a, b, h0, h1, { wall, glass, bay = 3, floor = 3.7, base = 0, wide = 1.8, high = 2, sill = 0.9, two = 0, end = 0.4, far: distant, by = 0.05 }) {
      const w = far(a, b); if (w < 0.05) return;
      t.wall(light ? distant ?? wall : wall, a, b, h0, h1); if (light) return;
      const n = Math.floor((w - 2 * end) / bay + 0.15); if (n < 1) return;
      const step = (w - 2 * end) / n, half = min(wide, step * 0.9) / 2;
      for (let k = ceil((h0 - base) / floor - 0.05); base + k * floor + sill + high < h1 + 0.05; k++) for (let i = 0; i < n; i++) {
        const c = end + (i + 0.5) * step, lo = base + k * floor + sill; if (lo < h0) continue;
        for (const [x0, x1] of two ? [[c - half, c - two / 2], [c + two / 2, c + half]] : [[c - half, c + half]]) t.strip(pick(glass), a, b, x0 / w, x1 / w, lo, lo + high, by);
      }
    },
    /** Joined blocks: { r: ring, h0, h1, f: (a, b, h0, h1) draws a wall, roof, rim }. Walls hidden by a neighbor are left out. */
    mass(list) {
      const L = list.map((p) => ({ h0: 0, ...p, r: ccw(p.r) }));
      for (const p of L) {
        p.r.forEach((a, i) => {
          const b = p.r[(i + 1) % p.r.length]; if (far(a, b) < 0.05) return;
          const mid = out(a, b, 0.15).reduce((m, q) => [m[0] + q[0] / 2, m[1] + q[1] / 2], [0, 0]);
          let open = [[p.h0, p.h1]];
          for (const q of L) if (q !== p && within(mid, q.r)) open = open.flatMap(([x, y]) => [[x, min(y, q.h0)], [max(x, q.h1), y]].filter(([m, n]) => n - m > 0.2));
          for (const [x, y] of open) p.f(a, b, x, y);
        });
        if (p.roof) t.roof(p.r, p.h1, p);
        if (p.under) t.flat(p.under, p.r, p.h0, true);
      }
    },
    /** A flat roof that lies a little below the top of its walls. */
    roof(ring, h, { roof, rim = "metal #6d7276", deep = 0.9, edge = 0.35 }) {
      const r = ccw(ring), q = light || !deep ? r : inset(r, edge);
      t.flat(roof, q, h - (light ? 0 : deep)); if (light || !deep) return;
      r.forEach((a, i) => { const j = (i + 1) % r.length; t.wall(rim, q[j], q[i], h - deep, h); s.quad(rim, at(a, h), at(r[j], h), at(q[j], h), at(q[i], h)); });
    },
    /** A flat roof around a yard. Both outlines have four corners that match. */
    around(m, outer, inner, h) { outer.forEach((a, i) => { const j = (i + 1) % outer.length; t.flat(m, [a, outer[j], inner[j], inner[i]], h); }); },
    /** A wall whose top slants from ha above a to hb above b. */
    raked(a, b, h0, ha, hb, y) {
      const { glass, pane = 1.5, floor = 3.8, base = 0, bar = "metal #59636b", line = bar, belt = 0.3, wideBar = 0.09 } = y, w = far(a, b), low = min(ha, hb), top = max(ha, hb); if (w < 0.05) return;
      t.curtain(a, b, h0, low, y); if (top - low < 0.05) return;
      const up = hb > ha, u = (h) => min(1, max(0, (h - low) / (top - low))), P = (x, h, d = 0) => at(out(a, b, d).reduce((p, q, i) => (i ? lerp(p, q, up ? x : 1 - x) : q), a), h);
      const quad = (m, x0, x1, x2, x3, g, h, d) => (up ? s.quad(m, P(x0, g, d), P(x1, g, d), P(x2, h, d), P(x3, h, d)) : s.quad(m, P(x1, g, d), P(x0, g, d), P(x3, h, d), P(x2, h, d)));
      const cuts = [low]; for (let k = ceil((low - base) / floor + 0.02); base + k * floor < top - 0.1; k++) cuts.push(base + k * floor); cuts.push(top);
      if (light) return quad(y.far ?? glass[0], 0, 1, 1, 0.999, low, top, 0);
      for (let i = 0; i + 1 < cuts.length; i++) { const [g, h] = [cuts[i], cuts[i + 1]]; quad(pick(glass), u(g), 1, 1, min(0.9995, u(h)), g, h, 0); if (i) quad(line, u(g), 1, 1, u(g + belt), g - belt / 2, g + belt / 2, 0.07); }
      const n = max(1, round(w / pane)); if (wideBar) for (let k = 1; k < n; k++) { const x = k / n; quad(bar, x - wideBar / 2 / w, x + wideBar / 2 / w, x + wideBar / 2 / w, x - wideBar / 2 / w, low, mix(low, top, x), 0.05); }
    },
    /** A roof whose height changes: `high(p)` gives it at every corner. The walls below it start at h0. */
    sloped(m, walls, ring, h0, high) { const r = ccw(ring); for (const f of ShapeUtils.triangulateShape(r.map((p) => new Vector2(...p)), [])) { const [a, b, c] = f.map((i) => r[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; s.tri(m, ...(up ? [a, b, c] : [a, c, b]).map((p) => at(p, high(p)))); } if (walls) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; s.quad(walls, at(a, h0), at(b, h0), at(b, high(b)), at(a, high(a))); }); },
    /** A mast in red and white, as aircraft rules ask. */
    candy(c, h0, h1, r, n = 6) { for (let i = 0; i < n; i++) t.turned((n - i) % 2 ? "paint #b5352c" : "paint #e4e4e0", c, [[mix(h0, h1, i / n), r * (1 - i / n * 0.5)], [mix(h0, h1, (i + 1) / n), r * (1 - (i + 1) / n * 0.5)]], 6); t.turned("lamp #d8402c", c, [[h1 - 0.5, r * 0.9], [h1, r * 0.9]], 6); },
    /** Machines on a roof. */
    plant(ring, h0, h1, m = "metal #7c8387") { const r = ccw(ring); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; t.wall(m, a, b, h0, h1); t.louvers("metal #5a6064", a, b, h0 + 0.4, h1 - 0.3, { step: 1.2, wide: 0.5, by: 0.05 }); }); t.flat(m, r, h1); },
    /** `glass` is the part of the surface that is glass. Below 0.4, the far view draws every pane as plain wall. */
    size() {
      let n = 0, high = 0, all = 0, glass = 0;
      for (const [m, p] of s.sets) { n += p.length / 9; for (let i = 1; i < p.length; i += 3) high = max(high, p[i]); for (let i = 0; i < p.length; i += 9) { const [u, v] = [3, 6].map((k) => [0, 1, 2].map((j) => p[i + k + j] - p[i + j])), a = hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); all += a; if (m.startsWith("glass")) glass += a; } }
      return { triangles: round(n), high, glass: glass / all };
    },
  };
  return t;
}
export const within = ([x, y], r) => r.reduce((is, [a, b], i) => { const [c, d] = r[(i + r.length - 1) % r.length]; return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !is : is; }, false);
/** Even steps from h0 to h1, about `floor` apart. */
export const storeys = (h0, h1, floor) => { const n = max(1, round((h1 - h0) / floor)); return Array.from({ length: n + 1 }, (_, i) => mix(h0, h1, i / n)); };
/** Splits a wall into parts of the given lengths with gaps between them, scaled to fit. Returns pairs of points. */
export function bays(a, b, n, gap, end = 0) { const w = far(a, b), one = (w - 2 * end - gap * (n - 1)) / n; return Array.from({ length: n }, (_, i) => { const from = end + i * (one + gap); return [lerp(a, b, from / w), lerp(a, b, (from + one) / w)]; }); }
export { mix, plus, min };
