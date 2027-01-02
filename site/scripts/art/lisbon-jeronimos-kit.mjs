// What the two models of Lisbon's Jerónimos Monastery share: the plan, the colors of its limestone, and the carved pieces of the Manueline style, such as ropes, lilies, twisted pinnacles and statues under canopies.
// Plans are [along, in] in meters: along the south front toward the church, and from the street toward the courts. Heights are above the lawn in front, 4.5 m over the sea.
import * as durham from "./durham-kit.mjs";
import * as lincoln from "./lincoln-kit.mjs";

/** Where the plan starts, and how far the south front is turned counterclockwise from true east. */
export const START = [38.6977, -9.2068], TURN = 17.85;
const A = (TURN * Math.PI) / 180, KX = 86943, KY = 111010, { PI, cos, sin, hypot, max, min, round } = Math;
/** The latitude and longitude of a spot on the plan. */
export const spot = ([x, y]) => [START[0] + (x * sin(A) + y * cos(A)) / KY, START[1] + (x * cos(A) - y * sin(A)) / KX];
/** Lioz, the limestone of Lisbon: cream in the sun, gray where the rain runs down. The colors are read from open photos and evened out. */
export const STONE = "flood #dfd2b4", WORN = "stone #c8bda7", PLAIN = "flood #dacdb0", TRIM = "flood #e8dcc2", CARVED = "flood #d6c8a7", DEEP = "stone #8d7f67", DARK = "paint #2d2a27";
export const TILE = "roof #a9694b", OLD = "roof #94634e", PALE = "stone #b9b1a2", GLASS = "glass #353d43", IRON = "metal #2f3132", DOOR = "paint #5b3526", RED = "paint #7c2f2a", WHITE = "paint #e5e2da", GRASS = "lawn #6b8446", PATH = "stone #b3a48c";

export function manueline() {
  const k = lincoln.stonework(), { s } = k, save = k.save;
  const j = {
    ...k,
    /** The wall from one corner of the plan to the next, seen from its right-hand side. `u` runs from the first corner. */
    line([ax, ay], [bx, by]) { const long = hypot(bx - ax, by - ay), t = [(bx - ax) / long, (by - ay) / long]; return { long, at: (u, y, d = 0) => [ax + t[0] * u + t[1] * d, y, -(ay + t[1] * u - t[0] * d)] }; },
    /** The same wall, `by` meters farther out. */
    out: (f, by) => ({ ...f, at: (u, y, d = 0) => f.at(u, y, d + by) }),
    /** A ledge carved as a rope. */
    rope(f, u0, u1, y, r = 0.16, m = TRIM) { k.mould(m, f, u0, u1, [[0, y - r * 1.1], [r * 1.3, y - r * 0.5], [r * 1.3, y + r * 0.5], [0, y + r]]); },
    /** One carved boss, as a small pyramid. */
    stud(m, f, u, y, d, r, out = r * 0.7) { const p = [[-r, 0], [0, -r], [r, 0], [0, r]].map(([a, b]) => f.at(u + a, y + b, d)), tip = f.at(u, y, d + out); p.forEach((q, i) => s.tri(m, q, p[(i + 1) % 4], tip)); },
    /** A carved knob that ends in a tip, such as on a gable or a pinnacle. */
    finial(m, [x, y], y0, h, r = h * 0.16, n = 6) { k.turned(m, x, y, [[r * 0.45, y0], [r * 0.5, y0 + h * 0.2], [r, y0 + h * 0.3], [r * 0.4, y0 + h * 0.42], [r * 0.42, y0 + h * 0.52], [r * 0.95, y0 + h * 0.64], [r * 0.35, y0 + h * 0.78], [0.02, y0 + h]], n); },
    /** The tall twisted cone on every buttress. */
    twist(m, c, y0, h, r, { n = 7, rings = 8, turns = 0.55 } = {}) {
      const ring = (q, y, a = 0) => Array.from({ length: n }, (_, i) => { const b = ((i / n) + a) * 2 * PI; return [c[0] + q * cos(b), y, -(c[1] + q * sin(b))]; });
      s.skin(m, [[1, 0], [1.02, 0.05], [1.3, 0.1], [1.28, 0.17], [0.92, 0.22]].map(([q, t]) => ring(r * q, y0 + h * t)), { cap: false });
      s.skin(m, Array.from({ length: rings + 1 }, (_, i) => ring(max(0.03, r * 0.95 * (1 - (i / rings) * 0.93) * (i % 2 ? 1.07 : 0.95)), y0 + h * (0.2 + (0.8 * i) / rings), (i / rings) * turns)));
    },
    /** A slim column with rings, a foot and a pointed top, as beside the windows. */
    shaft(m, f, u, y0, y1, r = 0.12, d = 0.1, tip = 1.4) { const c = k.near(f, u, d), h = y1 - y0; k.turned(m, ...c, [[0.03, y0 - 0.5], [r * 1.9, y0 - 0.1], [r * 1.7, y0 + 0.1], [r, y0 + 0.2], [r, y0 + h * 0.48], [r * 1.5, y0 + h * 0.5], [r, y0 + h * 0.52], [r, y1 - 0.15], [r * 1.7, y1], [r * 0.9, y1 + 0.12], [r * 1.15, y1 + tip * 0.5], [0.02, y1 + tip]], 6); },
    /** A row of stone lilies on a roof edge, seen from both sides. */
    lilies(m, f, u0, u1, y, { pitch = 1, high = 1.7, thick = 0.16, d = -0.1 } = {}) {
      const half = [[0.5, 0], [0.5, 0.1], [0.3, 0.14], [0.14, 0.3], [0.4, 0.37], [0.4, 0.45], [0.13, 0.48], [0.11, 0.58], [0.33, 0.66], [0.33, 0.8], [0.14, 0.82], [0.14, 0.95]], shape = [...half, [0, 1], ...half.toReversed().map(([a, b]) => [-a, b])], n = max(1, round((u1 - u0) / pitch)), step = (u1 - u0) / n;
      for (let i = 0; i < n; i++) k.slab(m, f, shape.map(([a, b]) => [u0 + step * (i + 0.5 + a), y + b * high]), d - thick / 2, d + thick / 2);
    },
    /** A carved frieze between two ropes, with a fringe of small lilies above it. */
    frieze(f, u0, u1, y0, y1) {
      const fringe = 0.9, out = 0.14; k.block(CARVED, f, u0, u1, y0, y1, 0, out); j.rope(f, u0, u1, y0, 0.18); j.rope(f, u0, u1, y1, 0.14);
      const n = max(1, round((u1 - u0) / 0.95)), step = (u1 - u0) / n, mid = (y0 + y1) / 2, r = (y1 - y0) * 0.3;
      for (let i = 0; i < n; i++) { const u = u0 + step * (i + 0.5); j.stud(TRIM, f, u, mid, out, r, 0.1);
        const e = out * 0.6, p = [[-0.34, 0], [0.34, 0], [0.12, 0.34], [0.26, 0.55], [0, 1], [-0.26, 0.55], [-0.12, 0.34]].map(([a, b]) => f.at(u + a * step, y1 + 0.1 + b * fringe, e)); for (let q = 1; q + 1 < p.length; q++) s.tri(TRIM, p[0], p[q], p[q + 1]); }
    },
    /** Iron bars over dark glass. */
    bars(f, { u, w, y0, y1, rise }, d, { across = 0.45, up = 0.62, m = IRON, thick = 0.05, glass = GLASS } = {}) {
      k.face(glass, f, k.arched(u, w, y0, y1, rise), d);
      const spring = y1 - rise, top = (v) => (rise <= w / 2 + 1e-3 ? spring + rise * Math.sqrt(max(0, 1 - (2 * v / w) ** 2)) : spring + rise * (1 - Math.abs(2 * v / w)) ** 0.7), n = max(2, round(w / across)), rows = max(1, round((y1 - y0) / up));
      for (let i = 1; i < n; i++) { const v = -w / 2 + (w * i) / n; k.pane(m, f, u + v - thick / 2, u + v + thick / 2, y0, top(v) - 0.03, d + 0.04); }
      for (let i = 1; i < rows; i++) { const y = y0 + ((y1 - y0) * i) / rows, q = y <= spring ? w / 2 : (w / 2) * Math.sqrt(max(0, 1 - ((y - spring) / rise) ** 2)); if (q > 0.1) k.pane(m, f, u - q, u + q, y - thick / 2, y + thick / 2, d + 0.045); }
    },
    /** The stepped and carved jambs of an arched opening, from its outer edge `o` on the wall to the inner one `i`, `deep` meters behind it. */
    splay(f, o, i, deep, { steps = 3, studs = 0.45, d = 0, m = [TRIM, CARVED], n = 10 } = {}) {
      const at = (t) => { const v = (key) => o[key] + (i[key] - o[key]) * t; return k.arched(v("u"), v("w"), v("y0"), v("y1"), v("rise"), n); };
      for (let q = 0; q < steps; q++) {
        const a = at(q / steps), b = at((q + 1) / steps), e = d - (deep * q) / steps, g = d - (deep * (q + 1)) / steps, mat = m[q % m.length];
        a.forEach((p, c) => { const z = (c + 1) % a.length; s.quad(mat, f.at(...p, e), f.at(...a[z], e), f.at(...b[z], e), f.at(...b[c], e)); s.quad(mat, f.at(...b[c], e), f.at(...b[z], e), f.at(...b[z], g), f.at(...b[c], g)); });
        if (studs && q % 2 === (steps > 2 ? 1 : 0)) { const mid = at((q + 0.5) / steps), r = min(0.16, ((o.w - i.w) / steps) * 0.24); for (let c = 1; c < mid.length; c++) { const p = mid[c], z = mid[(c + 1) % mid.length], l = hypot(z[0] - p[0], z[1] - p[1]), count = max(1, round(l / studs)); for (let v = 0; v < count; v++) { const t = (v + 0.5) / count; j.stud(TRIM, f, p[0] + (z[0] - p[0]) * t, p[1] + (z[1] - p[1]) * t, e, r, 0.1); } } }
      }
    },
    /** A raised arch over an opening that rises to a point with a carved knob, with leaves along it. */
    ogee(f, { u, w, y1, rise }, { wide = 0.22, out = 0.28, tip = 1.9, leaves = 3, m = TRIM } = {}) {
      k.arch(m, f, u, w / 2, y1 - rise, wide, out, 0, rise, 10); const top = y1 + wide;
      s.tri(m, f.at(u - w * 0.16, top - 0.06, out), f.at(u + w * 0.16, top - 0.06, out), f.at(u, top + tip * 0.35, out * 0.8)); j.finial(m, k.near(f, u, out * 0.6), top + tip * 0.15, tip * 0.95, tip * 0.17);
      for (const e of [-1, 1]) for (let i = 0; i < leaves; i++) { const a = PI / 2 - e * (0.45 + i * 0.42), q = w / 2 + wide + 0.1; j.stud(m, f, u + cos(a) * q, y1 - rise + sin(a) * (rise + wide + 0.1), 0.1, 0.19, 0.24); }
    },
    /** A window of the church: a carved splay, iron bars and the arch over them. `frame` is the outer edge and `pane` the glass. */
    opening(f, frame, pane, { deep = 0.9, steps = 3, studs = 0.45, fill, hood = true, tip = 1.9 } = {}) {
      const o = { rise: frame.w / 2, ...frame }, i = { u: o.u, rise: pane.w / 2, ...pane };
      return { u0: o.u - o.w / 2, u1: o.u + o.w / 2, y0: o.y0, y1: o.y1, deep: 0.0005, arch: true, rise: o.rise, fill: (_, e) => { j.splay(f, o, i, deep, { steps, studs, d: e }); (fill ?? j.bars)(f, i, e - deep); },
        trim: () => { if (hood) j.ogee(f, o, { tip }); k.block(TRIM, f, o.u - o.w / 2 - 0.25, o.u + o.w / 2 + 0.25, o.y0 - 0.22, o.y0, 0, 0.26); } };
    },
    /** A buttress with its edges cut off, like half an eight-sided pillar. */
    pier(m, f, u, w, y0, y1, out, { cap = true, slope = 0 } = {}) {
      const ring = [[-w / 2, 0], [-w / 2, out * 0.55], [-w * 0.27, out], [w * 0.27, out], [w / 2, out * 0.55], [w / 2, 0]], at = ([a, d], y) => f.at(u + a, y, d);
      for (let i = 0; i + 1 < ring.length; i++) s.quad(m, at(ring[i], y0), at(ring[i + 1], y0), at(ring[i + 1], y1), at(ring[i], y1));
      if (!cap) return; const tip = [f.at(u - w * 0.25, y1 + slope, 0), f.at(u + w * 0.25, y1 + slope, 0)];
      s.tri(TRIM, at(ring[0], y1), at(ring[1], y1), tip[0]); s.tri(TRIM, at(ring[1], y1), at(ring[2], y1), tip[0]); s.quad(TRIM, at(ring[2], y1), at(ring[3], y1), tip[1], tip[0]); s.tri(TRIM, at(ring[3], y1), at(ring[4], y1), tip[1]); s.tri(TRIM, at(ring[4], y1), at(ring[5], y1), tip[1]);
    },
    /** A standing figure in a long robe, a little over life size. */
    statue(c, y, h, m = TRIM) { const r = h * 0.15; k.turned(m, ...c, [[r * 1.15, y], [r * 1.05, y + h * 0.12], [r * 0.95, y + h * 0.45], [r * 1.25, y + h * 0.7], [r * 1.05, y + h * 0.8], [r * 0.42, y + h * 0.84], [r * 0.62, y + h * 0.91], [r * 0.5, y + h * 0.98], [0.02, y + h * 1.02]], 7); },
    /** A figure on a bracket under a carved canopy with a spire. */
    niche(f, u, d, y, h, { r = h * 0.24, spire = h * 0.9, foot = h * 0.45 } = {}) {
      const c = k.near(f, u, d); k.turned(TRIM, ...c, [[0.05, y - foot], [r * 0.5, y - foot * 0.6], [r * 0.7, y - foot * 0.3], [r, y - 0.1], [r, y]], 8); j.statue(c, y, h);
      k.turned(TRIM, ...c, [[r * 0.7, y + h * 1.1], [r * 1.12, y + h * 1.14], [r * 1.12, y + h * 1.34], [r * 0.8, y + h * 1.4], [r * 0.72, y + h * 1.4 + spire * 0.3], [r * 0.4, y + h * 1.4 + spire * 0.42], [0.03, y + h * 1.4 + spire]], 8);
      for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * 2 * PI, q = [c[0] + cos(a) * r * 0.95, c[1] + sin(a) * r * 0.95]; k.turned(TRIM, ...q, [[0.05, y + h * 1.3], [0.07, y + h * 1.5], [0.02, y + h * 1.4 + spire * 0.45]], 4); }
    },
    /** A tiled roof over a rectangle, with its ridge along x or y. `hips` says how far each end leans in. */
    hip(m, axis, x0, x1, y0, y1, eave, ridge, [a = 0, b = 0] = [], mid = axis === "x" ? (y0 + y1) / 2 : (x0 + x1) / 2) {
      const P = (x, y, h) => [x, h, -y], c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P(x, y, eave));
      const [p, q] = axis === "x" ? [P(x0 + a, mid, ridge), P(x1 - b, mid, ridge)] : [P(mid, y0 + a, ridge), P(mid, y1 - b, ridge)];
      if (axis === "x") { s.quad(m, c[0], c[1], q, p); s.quad(m, c[2], c[3], p, q); s.tri(m, c[1], c[2], q); s.tri(m, c[3], c[0], p); } else { s.quad(m, c[1], c[2], q, p); s.quad(m, c[3], c[0], p, q); s.tri(m, c[0], c[1], p); s.tri(m, c[2], c[3], q); }
      k.bar(m, p, q, 0.34, 0.2);
    },
    /** One of the slim eight-sided towers at the ends of the long wing. */
    turret(c) {
      const from = -2, r = 2.2;
      const ring = k.ngon8(c, r), corner = (q) => k.ngon8(c, q);
      const plan = ring, faces = plan.map((a, i) => j.line(a, plan[(i + 1) % 8]));
      for (const f of faces) {
        const L = f.long, m = L / 2; k.wall(STONE, f, 0, L, from, 17.6, 0, []); k.wall(STONE, f, 0, L, 17.6, 24, 0, [{ u0: m - 0.36, u1: m + 0.36, y0: 18.8, y1: 21.7, deep: 0.4, arch: true, rise: 0.36, fill: (_, e) => k.face(DARK, f, k.arched(m, 0.72, 18.8, 21.7, 0.36), e), trim: () => j.ogee(f, { u: m, w: 0.8, y1: 21.7, rise: 0.4 }, { wide: 0.13, out: 0.14, tip: 0.9, leaves: 0 }) }]);
        j.rope(f, 0, L, 8.4, 0.16); j.rope(f, 0, L, 17.6, 0.2);
        const g = j.out(f, -0.12); k.wall(STONE, g, 0, L, 25.1, 27.5, 0, []); k.block(CARVED, g, m - 0.32, m + 0.32, 25.7, 26.7, 0, 0.1); j.stud(TRIM, g, m, 26.2, 0.1, 0.24, 0.08);
        for (let i = 0; i < 3; i++) { const u = (L * (i + 0.5)) / 3; k.gable(TRIM, g, [[u - 0.24, 27.5], [u + 0.24, 27.5], [u + 0.2, 28], [u, 28.25], [u - 0.2, 28]], -0.2, 0.02); }
      }
      k.lathe(TRIM, c, 8, [[r * 0.93, 23.7], [r * 1.02, 23.95], [r * 1.07, 24.25], [r * 1.16, 24.5], [r * 1.18, 24.85], [r * 0.95, 25.2]], 0, false);
      for (const p of corner(r + 0.04)) { k.turned(TRIM, ...p, [[0.3, from], [0.3, 7], [0.2, 7.9], [0.2, 11.6], [0.34, 11.8], [0.34, 13], [0.2, 13.5], [0.2, 17.4], [0.28, 17.6], [0.17, 17.9], [0.17, 23.8]], 6); }
      for (const p of corner(r + 0.02)) { k.turned(TRIM, ...p, [[0.17, 24.9], [0.17, 27.9], [0.27, 28.05], [0.16, 28.2], [0.17, 28.9], [0.03, 29.9]], 6); }
      k.lathe("slate #77716a", c, 8, [[r * 0.86, 27.3], [r * 0.7, 27.9], [0.16, 34]]);
      for (const p of k.ngon8([0, 0], 1)) for (let i = 0; i < 6; i++) { const t = (i + 0.4) / 6.2, q = r * 0.7 * (1 - t) + 0.16 * t, y = 27.9 + 6.1 * t; k.turned(TRIM, c[0] + p[0] * q, c[1] + p[1] * q, [[0.02, y - 0.2], [0.17 - t * 0.06, y], [0.02, y + 0.26]], 4); }
      for (const p of k.ngon8([0, 0], 1)) k.bar(TRIM, [c[0] + p[0] * r * 0.72, 27.9, -(c[1] + p[1] * r * 0.72)], [c[0] + p[0] * 0.18, 34, -(c[1] + p[1] * 0.18)], 0.14);
      j.finial(TRIM, c, 33.9, 1, 0.34); j.cross(TRIM, c, 34.7, 0.9);
    },
    /** A cross with four equal arms, seen from the south and the north. */
    cross(m, [x, y], y0, h) { const t = h * 0.13, b = (a, c, d, e) => k.block2(m, x + a, x + c, y0 + d, y0 + e, y, t); b(-t, t, 0, h); b(-h * 0.38, h * 0.38, h * 0.48, h * 0.74); b(-h * 0.24, h * 0.24, h * 0.86, h); for (const q of [-1, 1]) b(min(q * h * 0.3, q * h * 0.42), max(q * h * 0.3, q * h * 0.42), h * 0.38, h * 0.84); },
    /** The borrowed tools draw their trim in Durham's and Lincoln's stone, so it is changed to ours. */
    save() {
      for (const [from, to] of [[durham.TRIM, TRIM], [lincoln.TRIM, TRIM], [durham.BACK, DEEP], [lincoln.BACK, DEEP], [durham.GLASS, GLASS]]) { const list = s.sets.get(from); if (!list) continue; const own = s.sets.get(to); if (own) for (const v of list) own.push(v); else s.sets.set(to, list); s.sets.delete(from); }
      return save();
    },
    /** Puts everything on the map's axes, with `c` on the plan as the model's own spot. */
    settle(c) { k.place(-c[0], -c[1], TURN); },
  };
  k.block2 = (m, x0, x1, y0, y1, n, t) => s.box(m, (x0 + x1) / 2, -n, x1 - x0, t * 2, y0, y1);
  return j;
}
