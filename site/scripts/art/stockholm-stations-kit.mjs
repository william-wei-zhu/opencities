// Shapes that Stockholm's stations share: roofs over platforms, posts, lamps, benches, name signs, railings, shelters and halls. They follow the platforms in rails.json, bends and slopes too.
import { readFileSync } from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { inside } from "../../../packages/opencities/src/builder/geo.mjs";
import { kit, read, turned } from "./stockholm-kit.mjs";

const { PI, abs, ceil, cos, hypot, max, min, round, sin } = Math, dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const unpack = (f) => { let at = [0, 0, 0]; const out = []; for (let i = 0; i + 2 < f.length; i += 3) out.push((at = at.map((v, j) => v + f[i + j] / 10))); return out; };
export { DECKS };
const land = groundFrom(read("scene.json").hills), rails = read("rails.json"), DECKS = read("scene.json").decks;
/** The ground at a spot, in meters above the map's zero. Spots are meters east and north of the map's center. */
export const ground = (x, y) => land([x * 2, y * 2]);
const KIND = (i) => rails.systems[rails.of[i]]?.kind;
/** Every piece of track: [x, y, up, x, y, up, the kind of railway, how it is drawn]. */
export const TRACKS = rails.tracks.flatMap(([k, ...f], i) => { const l = unpack(f); return l.slice(1).map((b, j) => [...l[j], ...b, KIND(i), k]); });
const LINES = rails.tracks.map(([, ...f], i) => ({ i, l: unpack(f) }));
const TIPS = LINES.flatMap(({ i, l }) => [[l[0], l[1]], [l.at(-1), l.at(-2)]].map(([a, b]) => { const d = dist(a, b) || 1; return { i, at: [a[0], a[1]], up: a[2], way: [(a[0] - b[0]) / d, (a[1] - b[1]) / d], kind: KIND(i) }; }));
/** Where a track ends without another that goes on from there: a buffer stop, the edge of the map or a tunnel. `way` leads on past its end. */
export const ENDS = TIPS.filter((e) => !TIPS.some((o) => o !== e && dist(o.at, e.at) < 1.2) && !TRACKS.some(([a, b, , c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l && ((e.at[0] - a) * (c - a) + (e.at[1] - b) * (d - b)) / l; return t > 0.02 && t < 0.98 && dist([a + (c - a) * t, b + (d - b) * t], e.at) < 0.6; }));
/** The nearest track to a spot at about a height: how far, how high, which way it runs, and what kind it is. */
export function track(x, y, up, off = 8, high = 3) {
  let best = null;
  for (const [a, b, h, c, d, g, kind, look] of TRACKS) {
    if (min(a, c) > x + off || max(a, c) < x - off || min(b, d) > y + off || max(b, d) < y - off) continue;
    const l = (c - a) ** 2 + (d - b) ** 2 || 1, t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)), far = hypot(x - a - (c - a) * t, y - b - (d - b) * t), z = h + (g - h) * t;
    if (far < off && abs(z - up) < high && (!best || far < best.far)) best = { far, up: z, way: [(c - a) / l ** 0.5, (d - b) / l ** 0.5], kind, look };
  }
  return best;
}

/** The tracks of one kind of railway abreast of a spot on a platform: how far to its left each one is, from the right. */
export function abreast(p, t, kind, off = 30) {
  const c = p.at(t), out = []; for (const [a, b, h, x, y, g, k] of TRACKS) { if (k !== kind || abs(h - c.up) > 3) continue; const v = (q) => (q[1] - c.y) * c.way[0] - (q[0] - c.x) * c.way[1], s = (q) => (q[0] - c.x) * c.way[0] + (q[1] - c.y) * c.way[1], s0 = s([a, b]), s1 = s([x, y]); if (s0 * s1 > 0 || s0 === s1) continue; const w = v([a, b]) + ((v([x, y]) - v([a, b])) * s0) / (s0 - s1); if (abs(w) < off) out.push(w); }
  return out.sort((a, b) => a - b);
}
/** How far to the left of a platform the nearest road bridge over its height begins, or Infinity. */
export function roadside(p, t) {
  const c = p.at(t); let out = Infinity;
  for (const [wide, ...f] of DECKS) for (let i = 0; i + 5 < f.length; i += 3) { const [a, b] = [f.slice(i, i + 3), f.slice(i + 3, i + 6)].map(([x, y, z]) => [(x / 2 - c.x) * c.way[0] + (y / 2 - c.y) * c.way[1], (y / 2 - c.y) * c.way[0] - (x / 2 - c.x) * c.way[1], z / 2]); if (a[0] * b[0] > 0 || a[0] === b[0]) continue; const k = a[0] / (a[0] - b[0]), v = a[1] + (b[1] - a[1]) * k, up = a[2] + (b[2] - a[2]) * k, half = ((wide / 2) * dist(a, b)) / abs(a[0] - b[0]); if (up > c.up + 1.5 && up < c.up + 9 && v > 0 && v < 60) out = min(out, v - half); }
  return out;
}
/** The outlines of buildings on the map, in meters. */
const pairs = (l) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2] / 2, l[i * 2 + 1] / 2]);
export const OUTLINES = new Map(read("scene.json").buildings.map(([id, , ...l]) => [id, pairs(l)]));
/** The outlines of station buildings that a model replaced, so they are no longer in the map's own list. */
export const HALLS = Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL("./stockholm-stations.json", import.meta.url), "utf8"))).filter(([k]) => k !== "about").map(([id, l]) => [id, pairs(l)]));

/** A platform by its middle line. `at(s)` gives the middle, its direction, how far it reaches to the left and right, and its height, `s` meters from the start. */
function platform(ring) {
  let a = ring[0], b = ring[0]; for (const p of ring) for (const q of ring) if (dist(p, q) > dist(a, b)) [a, b] = [p, q];
  if (a[1] > b[1]) [a, b] = [b, a];
  const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N = max(4, ceil(L / 4)), cuts = [];
  for (let i = 0; i <= N; i++) {
    const t = min(L - 0.4, max(0.4, (i / N) * L)), hits = [];
    ring.forEach((p, k) => { const q = ring[(k + 1) % ring.length], [s0, s1] = [p, q].map((r) => (r[0] - a[0]) * u[0] + (r[1] - a[1]) * u[1] - t); if (s0 * s1 > 0 || s0 === s1) return; const m = mix(p, q, s0 / (s0 - s1)); hits.push([-(m[0] - a[0]) * u[1] + (m[1] - a[1]) * u[0], m[2]]); });
    if (hits.length < 2) continue;
    hits.sort((p, q) => p[0] - q[0]); let best = [0, 1]; for (let k = 0; k + 1 < hits.length; k += 2) if (hits[k + 1][0] - hits[k][0] > hits[best[1]][0] - hits[best[0]][0]) best = [k, k + 1];
    const [r, l] = [hits[best[0]], hits[best[1]]], v = (r[0] + l[0]) / 2; cuts.push({ x: a[0] + u[0] * t - u[1] * v, y: a[1] + u[1] * t + u[0] * v, up: (r[1] + l[1]) / 2, half: (l[0] - r[0]) / 2 });
  }
  let s = 0; cuts.forEach((c, i) => { if (i) s += dist([c.x, c.y], [cuts[i - 1].x, cuts[i - 1].y]); c.s = s; });
  const at = (t) => { let i = 1; while (i < cuts.length - 1 && t > cuts[i].s) i++; const p = cuts[i - 1], q = cuts[i], k = (t - p.s) / (q.s - p.s || 1), e = cuts[max(0, i - 2)], f = cuts[min(cuts.length - 1, i + 1)], d = dist([e.x, e.y], [f.x, f.y]) || 1, w = (n) => p[n] + (q[n] - p[n]) * k; return { x: w("x"), y: w("y"), up: w("up"), half: w("half") * max(0.5, u[0] * (f.x - e.x) / d + u[1] * (f.y - e.y) / d), way: [(f.x - e.x) / d, (f.y - e.y) / d] }; };
  // A side is free when no train stops there.
  const side = (k) => { let on = 0, all = 0; for (let t = 4; t < s - 3; t += 8) { const c = at(t), x = c.x - c.way[1] * k * c.half, y = c.y + c.way[0] * k * c.half; all++; if (track(x, y, c.up - 0.76, 3.2)) on++; } return on > all * 0.4; };
  const mid = at(s / 2); return { ring, long: s, at, left: side(1), right: side(-1), mid, wide: mid.half * 2, kind: track(mid.x, mid.y, mid.up - 0.76, 12)?.kind, held: (track(mid.x, mid.y, mid.up - 0.76, 12)?.look ?? 0) > 1 };
}
export const PLATFORMS = rails.platforms.map((f, i) => ({ i, ...platform(unpack(f)) })).filter((p) => p.long > 14);

/** Strokes of the letters on signs, on a grid 4 wide and 6 high. */
const LETTERS = {
  A: "00 26 40|12 32", B: "00 06 36 45 44 33 03|33 42 41 30 00", C: "45 36 16 05 01 10 30 41", D: "00 06 26 45 41 20 00", E: "40 00 06 46|03 33", F: "00 06 46|03 33", G: "45 36 16 05 01 10 30 41 43 23", H: "00 06|40 46|03 43", I: "20 26", J: "46 41 30 10 01", K: "00 06|46 03 40", L: "06 00 40", M: "00 06 23 46 40", N: "00 06 40 46",
  O: "10 01 05 16 36 45 41 30 10", P: "00 06 36 45 44 33 03", R: "00 06 36 45 44 33 03|23 40", S: "01 10 30 41 42 33 13 04 05 16 36 45", T: "20 26|06 46", U: "06 01 10 30 41 46", V: "06 20 46", W: "06 10 24 30 46", X: "00 46|06 40", Y: "06 23 46|23 20", Z: "06 46 00 40", "-": "13 33", "/": "00 46",
}, DOTS = { Å: ["A", [[2, 7.1]]], Ä: ["A", [[1, 7.1], [3, 7.1]]], Ö: ["O", [[1, 7.1], [3, 7.1]]], Ü: ["U", [[1, 7.1], [3, 7.1]]] };

const NAVY = "paint #1f2c56", WHITE = "paint #f3f3ee", POST = "paint #4b5357", ROOF = "metal #5e6466", UNDER = "paint #d8d5cb", LAMP = "lamp #fff0cf", WOOD = "paint #8a6a48", GLASS = "glass #a9c0c4", STEEL = "metal #9aa1a4", DARK = "paint #2c3134";
export const PAINT = { NAVY, WHITE, POST, ROOF, UNDER, LAMP, WOOD, GLASS, STEEL, DARK };

/** Everything that can be drawn for one station. `o` is its spot. With `plain`, only the shape for the view from far away is drawn. */
export function station(o) {
  const own = kit({ o, u: [1, 0] }), foot = ground(...o), P = (x, y, up) => own.P(x - o[0], y - o[1], up - foot);
  const draw = (s) => {
    const quad = (m, a, b, c, d) => s.quad(m, P(...a), P(...b), P(...c), P(...d)), bar = (m, a, b, w, h) => s.bar(m, P(...a), P(...b), w, h);
    const block = (m, ring, y0, y1, { top = m, base = false } = {}) => {
      const r = turned(ring); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; quad(m, [...a, y0], [...b, y0], [...b, y1], [...a, y1]); });
      for (const t of ShapeUtils.triangulateShape(r.map((q) => new Vector2(...q)), [])) { const [a, b, c] = t.map((i) => r[i]); s.tri(top, P(...a, y1), P(...b, y1), P(...c, y1)); if (base) s.tri(m, P(...a, y0), P(...c, y0), P(...b, y0)); }
    };
    /** Flat words that face right of `way`, from their middle. */
    const words = (m, text, [x, y, up], way, tall, off = 0) => {
      const e = tall / 6, step = e * 5.6, w = e * 0.42, X = x + way[1] * off, Y = y - way[0] * off, at = (a, b) => [X + way[0] * a, Y + way[1] * a, up + b];
      [...text.toUpperCase()].forEach((ch, i) => {
        const [c, dots] = DOTS[ch] ?? [ch, []], left = (i - text.length / 2) * step + e * 0.8, dot = ([a, b]) => { const u = left + a * e, v = b * e; quad(m, at(u - w * 1.3, v - w * 1.3), at(u + w * 1.3, v - w * 1.3), at(u + w * 1.3, v + w * 1.3), at(u - w * 1.3, v + w * 1.3)); };
        for (const line of (LETTERS[c] ?? "").split("|")) { const p = line.split(" ").filter(Boolean).map(([a, b]) => [left + a * e, b * e]); for (let j = 1; j < p.length; j++) { const [a, b] = [p[j - 1], p[j]], l = dist(a, b), d = [((b[0] - a[0]) / l) * w, ((b[1] - a[1]) / l) * w], n = [-d[1], d[0]]; quad(m, at(a[0] - d[0] - n[0], a[1] - d[1] - n[1]), at(b[0] + d[0] - n[0], b[1] + d[1] - n[1]), at(b[0] + d[0] + n[0], b[1] + d[1] + n[1]), at(a[0] - d[0] + n[0], a[1] - d[1] + n[1])); } }
        dots.forEach(dot);
      });
    };
    /** A sign board with the name on both sides. `up` is its middle. */
    const board = (text, [x, y, up], way, tall = 0.5) => {
      const half = (text.length * tall * 0.5 * 0.94) / 2 + tall * 0.7, a = [x - way[0] * half, y - way[1] * half], b = [x + way[0] * half, y + way[1] * half];
      bar(NAVY, [...a, up], [...b, up], 0.09, tall); words(WHITE, text, [x, y, up - tall * 0.25], way, tall * 0.5, 0.06); words(WHITE, text, [x, y, up - tall * 0.25], way.map((v) => -v), tall * 0.5, 0.06); return half;
    };
    /** A spot on a platform: s along it, v to its left, h above it. */
    const spot = (p, t, v, h) => { const c = p.at(t); return [c.x - c.way[1] * v, c.y + c.way[0] * v, c.up + h]; };
    /** A cross-section pulled along a platform. `line(t)` gives its corners as [v, h], counterclockwise when looked at against the way. */
    const pull = (p, s0, s1, line, paint, { step = 7, ends = true } = {}) => {
      const n = max(1, ceil((s1 - s0) / step)), rows = Array.from({ length: n + 1 }, (_, i) => { const t = s0 + ((s1 - s0) * i) / n; return line(t).map(([v, h]) => spot(p, t, v, h)); });
      for (let i = 0; i < n; i++) rows[i].forEach((q, k) => { const j = (k + 1) % rows[i].length; quad(paint(k), rows[i][j], rows[i + 1][j], rows[i + 1][k], q); });
      if (ends) for (const [r, back] of [[rows[0], false], [rows[n], true]]) for (let k = 1; k + 1 < r.length; k++) s.tri(paint(-1), P(...r[0]), ...(back ? [P(...r[k + 1]), P(...r[k])] : [P(...r[k]), P(...r[k + 1])]));
    };
    return { s, quad, bar, block, words, board, spot, pull };
  };
  const near = draw(own.s);
  return { o, foot, P, own, ...near, draw };
}

/** A roof over part of a platform. `wing` has its posts in the middle and rises a little to both sides, `flat` is level, and `lean` stands on posts at the free side and reaches out to the train. */
export function canopy(st, p, s0, s1, { type = p.left && p.right ? "wing" : "lean", high = 3.35, rise = 0.35, over = 0.5, most = 5.2, roof = ROOF, under = UNDER, edge = POST, post = POST, step = 9, lamps = true, plain = false } = {}) {
  const lean = type === "lean" && p.left !== p.right, k = p.left ? 1 : -1, up = type === "flat" ? 0 : rise, half = (t) => min(most, max(0.9, p.at(t).half - over));
  // From the left edge over the top to the right edge, and back below.
  const line = (t) => { const w = half(t), a = lean ? (k > 0 ? up * 1.4 : 0) : up, b = lean ? (k > 0 ? 0 : up * 1.4) : up, m = lean ? (a + b) / 2 : 0; return [[w, high + a], [w, high + a + 0.24], [0, high + m + 0.3], [-w, high + b + 0.24], [-w, high + b], [0, high + m]]; };
  st.pull(p, s0, s1, line, (i) => (i < 0 || i === 0 || i === 3 ? edge : i === 1 || i === 2 ? roof : under), { step: plain ? 24 : 7 });
  if (plain) return;
  const n = max(1, round((s1 - s0 - 4) / step)), at = Array.from({ length: n + 1 }, (_, i) => s0 + 2 + ((s1 - s0 - 4) * i) / n);
  for (const t of at) {
    const w = half(t), v = lean ? -k * (w - 0.35) : 0, l = line(t), h = (x) => (x > 0 ? l[5][1] + ((l[0][1] - l[5][1]) * x) / w : l[5][1] + ((l[4][1] - l[5][1]) * -x) / w);
    st.bar(post, st.spot(p, t, v, 0), st.spot(p, t, v, h(v) + 0.05), 0.2, 0.24);
    // Ribs carry the roof out over the platform, thicker at the post.
    for (const e of lean ? [k] : [1, -1]) st.bar(edge, st.spot(p, t, v, h(v) - 0.1), st.spot(p, t, e * (w - 0.15), h(e * (w - 0.15)) - 0.02), 0.13, 0.24);
  }
  if (lamps) for (const e of lean ? [k * 0.35] : [0.45, -0.45]) for (let i = 0; i + 1 < at.length; i++) { const t0 = at[i] + 1, t1 = at[i + 1] - 1, v = half((t0 + t1) / 2) * e, h = line(t0), low = min(h[0][1], h[4][1], h[5][1]) - 0.02; st.bar(LAMP, st.spot(p, t0, v, low), st.spot(p, t1, v, low), 0.12, 0.08); }
  return at;
}
/** Name signs along a platform: under its roof, or on two posts in the open. */
export function names(st, p, name, spots, { roof = 3.1, posts = false } = {}) {
  for (const t of spots) for (const e of p.left && p.right ? [0.62, -0.62] : [p.left ? -0.1 : 0.1]) {
    const c = p.at(t), v = c.half * e; const half = st.board(name, st.spot(p, t, v, posts ? 2.5 : roof - 0.55), c.way, 0.46);
    if (posts) for (const d of [-half + 0.2, half - 0.2]) st.bar(POST, st.spot(p, t + d, v, 0), st.spot(p, t + d, v, 2.72), 0.09); else for (const d of [-half * 0.7, half * 0.7]) st.bar(POST, st.spot(p, t + d, v, roof - 0.35), st.spot(p, t + d, v, roof + 0.35), 0.05);
    if (p.left && p.right && posts) break;
  }
}
/** Lamp posts in the open part of a platform. */
export function lamps(st, p, spots, { tall = 4.6 } = {}) {
  for (const t of spots) {
    const both = p.left && p.right, v = both ? 0 : (p.left ? -1 : 1) * (p.at(t).half - 0.35); st.bar(POST, st.spot(p, t, v, 0), st.spot(p, t, v, tall), 0.11);
    for (const e of both ? [1, -1] : [p.left ? 1 : -1]) { const w = min(1.3, p.at(t).half - 0.5); st.bar(POST, st.spot(p, t, v, tall - 0.05), st.spot(p, t, v + e * w, tall + 0.08), 0.07); st.bar(LAMP, st.spot(p, t, v + e * (w - 0.55), tall), st.spot(p, t, v + e * w, tall + 0.05), 0.2, 0.08); }
  }
}
/** A bench with its back, and a bin beside it. */
export function bench(st, p, t, { bin = true } = {}) {
  const both = p.left && p.right, side = p.left ? -1 : 1, v = both ? 0 : side * (p.at(t).half - 0.75);
  for (const d of [-0.75, 0.75]) st.bar(DARK, st.spot(p, t + d, v, 0), st.spot(p, t + d, v, 0.42), 0.08, 0.4);
  st.bar(WOOD, st.spot(p, t - 0.95, v, 0.45), st.spot(p, t + 0.95, v, 0.45), both ? 0.8 : 0.45, 0.06); st.bar(WOOD, st.spot(p, t - 0.95, both ? 0 : v + side * 0.22, 0.75), st.spot(p, t + 0.95, both ? 0 : v + side * 0.22, 0.75), 0.05, 0.4);
  if (bin) st.bar(DARK, st.spot(p, t + 1.6, v, 0), st.spot(p, t + 1.6, v, 0.85), 0.36);
}
/** A railing along the free side of a platform, or along both sides of one end. */
export function railing(st, p, s0 = 0.5, s1 = p.long - 0.5, { m = STEEL, tall = 1.1, v = p.left ? -1 : 1, screen = null } = {}) {
  const n = max(1, round((s1 - s0) / 2.4)), at = (i) => s0 + ((s1 - s0) * i) / n, e = (t) => v * (p.at(t).half - 0.1);
  for (let i = 0; i <= n; i++) st.bar(m, st.spot(p, at(i), e(at(i)), 0), st.spot(p, at(i), e(at(i)), tall), 0.06);
  for (let i = 0; i < n; i++) { const [a, b] = [at(i), at(i + 1)]; for (const h of [tall, tall * 0.5]) st.bar(m, st.spot(p, a, e(a), h), st.spot(p, b, e(b), h), 0.05); if (screen) for (const d of [0.03, -0.03]) { const q = [st.spot(p, a, e(a) + d, 0.12), st.spot(p, b, e(b) + d, 0.12), st.spot(p, b, e(b) + d, tall - 0.05), st.spot(p, a, e(a) + d, tall - 0.05)]; st.quad(screen, ...(d > 0 ? q.reverse() : q)); } }
}
/** A glass shelter at the back of a platform, `long` meters, with a bench. */
export function shelter(st, p, t, { long = 5, deep = 1.5, high = 2.5, name } = {}) {
  const both = p.left && p.right, k = p.left ? 1 : -1, w = p.at(t).half, back = both ? -deep / 2 : -k * (w - 0.25), front = both ? deep / 2 : back + k * min(deep, w * 2 - 1.6), a = t - long / 2, b = t + long / 2;
  for (const [q, v] of [[a, back], [b, back], [a, front], [b, front], [t, back]]) st.bar(POST, st.spot(p, q, v, 0), st.spot(p, q, v, high), 0.08);
  const wall = (p0, v0, p1, v1) => { const q = [st.spot(p, p0, v0, 0.25), st.spot(p, p1, v1, 0.25), st.spot(p, p1, v1, high - 0.15), st.spot(p, p0, v0, high - 0.15)]; st.quad(GLASS, ...q); st.quad(GLASS, ...[...q].reverse()); };
  wall(a, back, b, back); wall(a, back, a, front); wall(b, back, b, front);
  const [lo, hi] = [min(back, front) - 0.25, max(back, front) + 0.25]; st.pull(p, a - 0.3, b + 0.3, () => [[hi, high], [hi, high + 0.16], [lo, high + 0.16], [lo, high]], () => ROOF, { step: 9 });
  const v = both ? 0 : back + k * 0.35; st.bar(WOOD, st.spot(p, t - 1.3, v, 0.46), st.spot(p, t + 1.3, v, 0.46), 0.4, 0.06); for (const d of [-1.1, 1.1]) st.bar(DARK, st.spot(p, t + d, v, 0), st.spot(p, t + d, v, 0.44), 0.07);
  st.bar(LAMP, st.spot(p, a + 0.4, (back + front) / 2, high - 0.04), st.spot(p, b - 0.4, (back + front) / 2, high - 0.04), 0.1, 0.06);
  if (name) st.board(name, st.spot(p, t, front, high - 0.32), p.at(t).way, 0.34);
}
/** A round clock with two faces, hung at a spot. */
export function clock(st, p, t, v, h, r = 0.36) {
  const c = p.at(t);
  for (const k of [1, -1]) { const at = (a, q, o) => { const [x, y, z] = st.spot(p, t + k * o, v + k * q * cos(a), h + q * sin(a)); return [x, y, z]; }, ring = (q, o, m) => { for (let i = 0; i < 16; i++) st.s.tri(m, st.P(...at(0, 0, o)), st.P(...at((i / 16) * 2 * PI, q, o)), st.P(...at(((i + 1) / 16) * 2 * PI, q, o))); }; ring(r, 0.06, DARK); ring(r * 0.9, 0.075, WHITE); st.bar(DARK, at(0, 0, 0.09), at(1.1, r * 0.75, 0.09), 0.03); st.bar(DARK, at(0, 0, 0.09), at(2.7, r * 0.5, 0.09), 0.04); }
  st.bar(POST, st.spot(p, t, v, h + r), st.spot(p, t, v, h + r + 0.5), 0.05); return c;
}
/** A flight of stairs between two spots [x, y, up], with railings. */
export function stairs(st, a, b, wide = 2.4) {
  const [lo, hi] = a[2] < b[2] ? [a, b] : [b, a], l = dist(lo, hi) || 1, d = [(hi[0] - lo[0]) / l, (hi[1] - lo[1]) / l], n = max(2, round((hi[2] - lo[2]) / 0.17)), at = (t, v, z) => [lo[0] + d[0] * t - d[1] * v, lo[1] + d[1] * t + d[0] * v, z], w = wide / 2, h = (hi[2] - lo[2]) / n, go = l / n;
  for (let i = 0; i < n; i++) { const z = lo[2] + h * (i + 1); st.quad("concrete #b3b1ab", at(i * go, w, z - h), at(i * go, -w, z - h), at(i * go, -w, z), at(i * go, w, z)); st.quad("concrete #b3b1ab", at(i * go, w, z), at(i * go, -w, z), at((i + 1) * go, -w, z), at((i + 1) * go, w, z)); }
  st.quad("concrete #8f8d87", at(0, -w, lo[2] - 0.3), at(0, w, lo[2] - 0.3), at(l, w, hi[2] - 0.35), at(l, -w, hi[2] - 0.35));
  for (const v of [w, -w]) { const side = [at(0, v, lo[2] - 0.3), at(l, v, hi[2] - 0.35), at(l, v, hi[2] + 0.02), at(0, v, lo[2] + 0.15)]; st.quad("concrete #a5a39d", ...(v > 0 ? [...side].reverse() : side)); st.bar(STEEL, at(0, v, lo[2] + 1.05), at(l, v, hi[2] + 1.05), 0.06); for (let i = 0; i <= 4; i++) st.bar(STEEL, at((l * i) / 4, v, lo[2] + ((hi[2] - lo[2]) * i) / 4), at((l * i) / 4, v, lo[2] + ((hi[2] - lo[2]) * i) / 4 + 1.05), 0.05); }
}
export { dist, inside, mix, turned };

/** A plain hall with a band of windows, on any outline. */
export function hall(st, ring, y0, y1, { wall = "concrete #cbc6ba", roof = "metal #70757a", base = false, plain = false } = {}) {
  if (plain || y1 - y0 < 3) { st.block(wall, ring, y0, y1, { top: roof, base }); return; }
  const [a, b] = [y0 + 1, y1 - 0.9]; st.block(wall, ring, y0, a, { base }); st.block(GLASS, ring, a, b); st.block(wall, ring, b, y1, { top: roof });
}
/** A hall that stands over the tracks, on posts beside them. `ring` is its outline on the map, where a plain block stood across the rails. */
export function bridgeHall(st, ring, { tall = 4.2, plain = false } = {}) {
  const r = turned(ring), mid = [0, 1].map((k) => r.reduce((s, q) => s + q[k], 0) / r.length); let up = -Infinity;
  for (const [a, b, h, c, d, g] of TRACKS) for (let i = 0; i <= 8; i++) { const q = [a + ((c - a) * i) / 8, b + ((d - b) * i) / 8]; if (dist(q, mid) < 90 && inside(mix(mid, q, 0.8), r)) up = max(up, h + ((g - h) * i) / 8); }
  if (up === -Infinity) return null; const y = up + 5.4; hall(st, r, y, y + tall, { base: true, plain }); if (plain) return y;
  r.forEach((a, i) => { const b = r[(i + 1) % r.length], n = max(1, round(dist(a, b) / 9)); for (let k = 0; k < n; k++) { const q = mix(a, b, (k + 0.5) / n), into = mix(q, mid, 0.6 / (dist(q, mid) || 1)); if (track(...into, up, 2.4, 5)) continue; st.bar("concrete #a9a69d", [...into, ground(...into) - 0.3], [...into, y + 0.1], 0.6); } });
  return y;
}
