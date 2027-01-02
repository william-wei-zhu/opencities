// The long wing of Lisbon's Jerónimos Monastery, west of the church. The monks slept upstairs, and today it holds two museums.
// Run with: node site/scripts/art/lisbon-jeronimos-west.mjs places/pt/lisbon
// Walls, roofs and every pinnacle stand where Portugal's laser scan of 2024 and aerial photos measured them. The fronts are read from open photos, listed in the place's SOURCES.md. lisbon-jeronimos-kit.mjs explains the plan.
import { North, South, put } from "./lincoln-kit.mjs";
import { CARVED, DARK, GLASS, GRASS, IRON, PALE, RED, STONE, TILE, TRIM, WHITE, WORN, manueline, spot } from "./lisbon-jeronimos-kit.mjs";

const { PI, cos, sin, abs, max, min, round } = Math, k = manueline(), { s } = k, FOOT = -2, C = [-30, -25], FRONT = -34;

/** A pierced parapet: a row of small quatrefoils between two rails. */
const parapet = (f, u0, u1, y, high = 1.15, pitch = 0.62) => {
  k.solid(TRIM, f, u0, u1, y, y + 0.2, -0.3, 0.1); k.solid(TRIM, f, u0, u1, y + high - 0.2, y + high, -0.34, 0.14); const n = max(1, round((u1 - u0) / pitch)), step = (u1 - u0) / n, mid = y + high / 2, r = high / 2 - 0.16;
  for (let i = 0; i <= n; i++) k.solid(CARVED, f, max(u0, u0 + step * i - 0.1), min(u1, u0 + step * i + 0.1), y + 0.2, y + high - 0.2, -0.2, 0);
  for (let i = 0; i < n; i++) { const u = u0 + step * (i + 0.5); s.quad(CARVED, f.at(u - step * 0.4, mid, -0.05), f.at(u, mid - r * 0.45, -0.05), f.at(u + step * 0.4, mid, -0.05), f.at(u, mid + r * 0.45, -0.05)); s.quad(CARVED, f.at(u + step * 0.4, mid, -0.15), f.at(u, mid - r * 0.45, -0.15), f.at(u - step * 0.4, mid, -0.15), f.at(u, mid + r * 0.45, -0.15)); }
};
/** What ends every wall: a ledge, the parapet, and behind it the gutter. */
const eave = (f, u0, u1, y = 14.7) => { k.mould(TRIM, f, u0, u1, [[0, y - 0.3], [0.16, y - 0.15], [0.3, y + 0.1], [0.3, y + 0.3], [-0.3, y + 0.3]]); parapet(f, u0, u1, y + 0.3); };
/** The upper window of a bay: dark red frames with white bars, slim columns, and a carved tip. */
const casement = (f, o, e) => {
  k.face(GLASS, f, k.arched(o.u, o.w, o.y0, o.y1, o.rise), e); const [a, b, t] = [o.u - o.w / 2, o.u + o.w / 2, 0.09], spring = o.y1 - o.rise;
  k.block(RED, f, a, a + t, o.y0, spring, e, e + 0.1); k.block(RED, f, b - t, b, o.y0, spring, e, e + 0.1); k.block(RED, f, o.u - t, o.u + t, o.y0, spring, e, e + 0.1); k.block(RED, f, a, b, o.y0, o.y0 + 0.14, e, e + 0.1); k.block(RED, f, a, b, spring - t, spring + t, e, e + 0.12); k.arch(RED, f, o.u, o.w / 2 - 0.1, spring, 0.1, e + 0.1, e, o.rise - 0.1, 8);
  for (const c of [-1, 1]) { const x = o.u + c * (o.w / 4); for (let y = o.y0 + 0.75; y < spring - 0.3; y += 0.62) k.pane(WHITE, f, x - o.w / 4 + t, x + o.w / 4 - t, y - 0.035, y + 0.035, e + 0.06); k.pane(WHITE, f, x - 0.03, x + 0.03, o.y0 + 0.14, spring - t, e + 0.07); } k.pane(WHITE, f, o.u - 0.035, o.u + 0.035, spring + t, o.y1 - 0.06, e + 0.08);
};
const upper = (f, u, w = 1.55) => { const h = k.opening(f, { u, w: w + 0.75, y0: 9.65, y1: 13.45 }, { w, y0: 9.8, y1: 13.05 }, { deep: 0.55, steps: 2, studs: 0, tip: 1.5, fill: casement }), trim = h.trim; h.trim = () => { trim(); for (const e of [-1, 1]) k.shaft(TRIM, f, u + e * (w / 2 + 0.75), 9.7, 13.1, 0.11, 0.14, 1.1); }; return h; };
/** The arch on the ground: two lights with a column between them and a small wheel above. */
const lower = (f, u, { w = 4.5, y0 = 0.9, y1 = 6.1 } = {}) => ({ u0: u - w / 2, u1: u + w / 2, y0, y1, deep: 0.0005, arch: true, rise: 2.75, fill: () => {
  const e = -0.8, o = { u, w: w - 0.7, y0, y1: y1 - 0.45, rise: 2.35 }, spring = o.y1 - o.rise, q = o.w / 4; k.splay(f, { u, w, y0, y1, rise: 2.75 }, o, 0.8, { steps: 3, studs: 0, d: e + 0.8 }); k.face("glass #23282c", f, k.arched(u, o.w, y0, o.y1, o.rise), e);
  for (const c of [-1, 1]) k.arch(TRIM, f, u + c * q, q - 0.1, spring + 0.1, 0.16, e + 0.22, e, q * 1.25, 8); k.turned(TRIM, ...k.near(f, u, e + 0.14), [[0.24, y0], [0.24, y0 + 0.3], [0.13, y0 + 0.45], [0.13, spring - 0.3], [0.25, spring - 0.1], [0.25, spring + 0.12]], 7);
  const y = spring + q * 1.3 + 0.12; k.hoop(TRIM, f, [u, y], [[0.56, e], [0.56, e + 0.2], [0.38, e + 0.2]], 14); k.block(TRIM, f, u - 0.4, u + 0.4, y - 0.04, y + 0.04, e, e + 0.15); k.block(TRIM, f, u - 0.04, u + 0.04, y - 0.4, y + 0.4, e, e + 0.15); for (const c of [-1, 1]) k.bar(IRON, f.at(u + c * q, y0, e + 0.05), f.at(u + c * q, spring + 1, e + 0.05), 0.05, 0.05);
}, trim: () => { k.arch(TRIM, f, u, w / 2, y1 - 2.75, 0.24, 0.16, 0, 2.75, 12); for (const e of [-1, 1]) k.stud(TRIM, f, u + e * (w / 2 + 0.1), y1 - 2.85, 0.05, 0.22, 0.2); } });
/** The buttress between two bays, which steps back twice and ends in a twisted pinnacle. */
const buttress = (f, u, tall = 18.7, m = STONE) => {
  k.buttress(m, TRIM, f, u, 1.35, FOOT, [[7, 1.35], [10.4, 0.85], [14.1, 0.5]]); k.block(m, f, u - 0.42, u + 0.42, 12, 15.3, 0, 0.42); k.turned(TRIM, ...k.near(f, u, 0.1), [[0.42, 15], [0.5, 15.5], [0.5, 15.8], [0.36, 15.95]], 8); k.twist(TRIM, k.near(f, u, 0.1), 15.8, tall - 15.8, 0.36, { rings: 7 });
};
/** A plain wall of the back with its ledge, parapet and pinnacles. `at` lists the spots of the pinnacles. */
const plain = (a, b, at = [], top = 14.7) => { const f = k.line(a, b), L = f.long; k.wall(WORN, f, 0, L, FOOT, top, 0, []); k.rope(f, 0, L, 8.4, 0.14); eave(f, 0, L, top); for (const u of at) buttress(f, u, 18.4, WORN); return f; };

// The south front: a long row of equal bays on both sides of the museum's entrance
const f = South(FRONT), left = Array.from({ length: 12 }, (_, i) => -45.2 - 6.83 * i), right = Array.from({ length: 11 }, (_, i) => -17.4 + 6.74 * i);
for (const [list, a, b] of [[left, -126, -45], [right, -23.7, 56.2]]) {
  const edges = [a, ...[...list].sort((p, q) => p - q), b].filter((v, i, l) => i === 0 || v - l[i - 1] > 2), mids = edges.slice(1).map((v, i) => [(v + edges[i]) / 2, v - edges[i]]), end = a < -100 ? 0 : mids.length - 1, holes = [];
  mids.forEach(([u, w], i) => {
    if (w < 5) return;
    if (i !== end) { holes.push(lower(f, u), upper(f, u)); return; }
    // Beside each tower: a doorway with two arches, and a broad window over a small balcony
    holes.push({ u0: u - 1.9, u1: u + 1.9, y0: 0.4, y1: 5.6, deep: 0.9, arch: true, rise: 1.9, fill: (_, e) => { k.face(DARK, f, k.arched(u, 3.8, 0.4, 5.6, 1.9), e); for (const c of [-1, 1]) k.arch(TRIM, f, u + c * 0.9, 0.75, 3.7, 0.18, e + 0.3, e, 0.8, 8); k.turned(TRIM, ...k.near(f, u, e + 0.2), [[0.22, 0.4], [0.13, 0.8], [0.13, 3.3], [0.24, 3.6], [0.24, 3.8]], 7); k.hoop(TRIM, f, [u, 4.85], [[0.45, e + 0.02], [0.45, e + 0.25], [0.3, e + 0.25]], 12); }, trim: () => k.ogee(f, { u, w: 3.8, y1: 5.6, rise: 1.9 }, { wide: 0.26, out: 0.24, tip: 1, leaves: 2 }) });
    const h = k.opening(f, { u, w: 3.5, y0: 8.9, y1: 13.5, rise: 1.75 }, { w: 2.6, y0: 9, y1: 13.05, rise: 1.3 }, { deep: 0.6, steps: 2, studs: 0.4, tip: 1.4, fill: (g, o, e) => { k.face(GLASS, g, k.arched(o.u, o.w, o.y0, o.y1, o.rise), e); for (const c of [-1, 1]) casement(g, { u: o.u + c * 0.66, w: 1.15, y0: o.y0, y1: 12.5, rise: 0.57 }, e + 0.04); k.block(TRIM, g, o.u - 0.1, o.u + 0.1, o.y0, 12.1, e, e + 0.24); } }), trim = h.trim;
    h.trim = () => { trim(); k.mould(TRIM, f, u - 2.3, u + 2.3, [[0, 7.5], [0.5, 8], [0.95, 8.3], [0.95, 8.6], [0, 8.6]]); parapet(k.out(f, 0.9), u - 2.3, u + 2.3, 8.6, 1.05); for (const c of [-1, 1]) { const x = u + c * 2.3; k.solid(TRIM, f, x - 0.14, x + 0.14, 8.3, 9.85, 0, 1.02); } }; holes.push(h);
  });
  k.wall(STONE, f, a, b, FOOT, 14.7, 0, holes); k.mould(STONE, f, a, b, [[0.2, FOOT], [0.2, 0.55], [0, 0.75]]); { let u = a; for (const h of holes.filter((h) => h.y0 > 8 && h.y0 < 9).sort((p, q) => p.u0 - q.u0)) { k.rope(f, u, h.u0 - 0.55, 8.4, 0.17); u = h.u1 + 0.55; } k.rope(f, u, b, 8.4, 0.17); } eave(f, a, b);
  for (const u of edges.slice(1, -1)) buttress(f, u);
}

// The entrance of the museum: a taller block with four slim eight-sided pillars
{ const [a, b, c, d] = [-45, -23.7, -38.3, -4.9], g = South(c), P = -34.35, lattice = (h, o, e) => { k.face("glass #2f3b40", h, k.arched(o.u, o.w, o.y0, o.y1, o.rise), e); const spring = o.y1 - o.rise, n = max(2, round(o.w / 0.42)); for (let i = 1; i < n; i++) { const v = o.u - o.w / 2 + (o.w * i) / n, q = abs(v - o.u) / (o.w / 2); k.pane(IRON, h, v - 0.025, v + 0.025, o.y0, spring + o.rise * Math.sqrt(1 - q * q), e + 0.05); } for (let y = o.y0 + 0.9; y < spring + 0.1; y += 0.9) k.block(IRON, h, o.u - o.w / 2, o.u + o.w / 2, y - 0.04, y + 0.04, e, e + 0.08); };
  const side = (u) => { const h = k.opening(g, { u, w: 2.5, y0: 9.9, y1: 13.85 }, { w: 1.5, y0: 9.95, y1: 13.2 }, { deep: 0.7, steps: 3, studs: 0.4, tip: 1.9, fill: lattice }), trim = h.trim; h.trim = () => { trim(); k.shaft(TRIM, g, u + (u < P ? -1.6 : 1.6), 9.9, 14, 0.12, 0.16, 1.2); }; return h; };
  // Three windows under one three-lobed arch
  const trio = { u0: P - 3.25, u1: P + 3.25, y0: 9.9, y1: 15.3, deep: 0.0005, bow: (r, rise, t) => { const u = (t * 2 - 1) * r, v = abs(u); return [u, v > 1.35 ? 1.55 * Math.sqrt(max(0, 1 - ((v - 1.7) / 1.55) ** 2)) : 1.5 + 1.5 * Math.sqrt(max(0, 1 - (v / 1.55) ** 2)) ]; }, rise: 3, arch: true, fill: () => {
    const back = k.out(g, -0.9), o = [[P, 2.35, 14.3, 1.18], [P - 2.05, 1.05, 13.2, 0.52], [P + 2.05, 1.05, 13.2, 0.52]]; k.wall(CARVED, back, P - 3.3, P + 3.3, 9.9, 15.4, 0, o.map(([u, w, y1, rise]) => ({ u0: u - w / 2, u1: u + w / 2, y0: 9.95, y1, deep: 0.35, arch: true, rise, fill: (_, e) => lattice(back, { u, w, y0: 9.95, y1, rise }, e), trim: () => k.arch(TRIM, back, u, w / 2, y1 - rise, 0.16, 0.16, 0, rise, 8) })));
    for (const q of [-1.38, 1.38, -2.85, 2.85]) k.turned(TRIM, ...k.near(back, P + q, 0.25), [[0.24, 9.9], [0.24, 10.2], [0.14, 10.35], [0.14, 12.2], [0.26, 12.45], [0.26, 12.65]], 8);
    for (const [q, r, y] of [[-1.85, 1.15, 12.3], [1.85, 1.15, 12.3], [0, 1.4, 13]]) { k.arch(CARVED, g, P + q, r, y, 0.3, -0.25, -0.9, r, 10); for (let i = 1; i < 9; i++) { const t = (i / 9) * PI; k.stud(TRIM, g, P + q + cos(t) * (r + 0.15), y + sin(t) * (r + 0.15), -0.25, 0.15, 0.12); } } },
    trim: () => { for (const [q, r, y, from, to] of [[-1.85, 1.5, 12.25, 0.24, 1], [1.85, 1.5, 12.25, 0, 0.76], [0, 1.65, 13.45, 0.06, 0.94]]) { k.hoop(TRIM, g, [P + q, y], [[r + 0.24, 0], [r + 0.24, 0.3], [r, 0.3], [r, -0.3]], 14, from / 2, to / 2); k.finial(TRIM, k.near(g, P + q, 0.2), y + r + 0.1, q ? 1.9 : 2.5, q ? 0.3 : 0.38); for (const t of [0.3, 0.42, 0.58, 0.7]) if (t * 1 > from && t < to) k.stud(TRIM, g, P + q + cos(t * PI) * (r + 0.34), y + sin(t * PI) * (r + 0.34), 0.12, 0.22, 0.28); } for (const e of [-1, 1]) { k.shaft(TRIM, g, P + e * 3.6, 9.9, 12.3, 0.14, 0.18, 0.6); k.shaft(TRIM, g, P + e * 4.2, 9.9, 14, 0.15, 0.2, 1.3); } } };
  const gate = { u: P, w: 7.5, y0: 0.15, y1: 6.8, rise: 3.5 }, door = { u: P, w: 3.8, y0: 0.15, y1: 4.95, rise: 1.9 };
  k.wall(STONE, g, a, b, FOOT, 18.6, 0, [side(-42), side(-26.7), trio, { u0: P - 3.75, u1: P + 3.75, y0: 0.15, y1: 6.8, deep: 0.0005, arch: true, rise: 3.5, fill: () => { k.splay(g, gate, door, 1.7, { steps: 7, studs: 0.42 }); k.face("glass #1f2427", g, k.arched(P, 3.8, 0.15, 4.95, 1.9), -1.7); k.block(IRON, g, P - 1.9, P + 1.9, 3, 3.12, -1.7, -1.6); for (let i = 1; i < 6; i++) { const t = (i / 6) * PI; k.bar(IRON, g.at(P, 3.1, -1.62), g.at(P + cos(t) * 1.85, 3.05 + sin(t) * 1.85, -1.62), 0.05, 0.05); } for (const r of [0.7, 1.3]) k.hoop(IRON, g, [P, 3.05], [[r + 0.04, -1.62], [r - 0.04, -1.62]], 20, 0, 0.5); k.pane(IRON, g, P - 0.04, P + 0.04, 0.15, 3, -1.62); for (const e of [-1, 1]) for (let q = 0; q < 4; q++) k.turned(TRIM, ...k.near(g, P + e * (3.55 - q * 0.46), -0.1 - q * 0.42), [[0.22, 0.15], [0.2, 0.8], [0.1, 0.95], [0.1, 3], [0.21, 3.15], [0.21, 3.35]], 6); }, trim: () => k.arch(TRIM, g, P, 3.75, 3.3, 0.22, 0.2, 0, 3.5, 14) }]);
  // The carved balustrade that runs around it below the windows
  const walls = [[g, a, b], [k.line([b, c], [b, FRONT]), 0, FRONT - c], [k.line([a, FRONT], [a, c]), 0, FRONT - c]]; for (const [h, p, q] of walls.slice(1)) k.wall(STONE, h, p, q, FOOT, 18.6, 0, []);
  for (const [h, p, q] of walls) { k.rope(h, p, q, 8.1, 0.17); k.mould(TRIM, h, p, q, [[0, 8.2], [0.5, 8.6], [0.5, 8.75]]); k.block(CARVED, h, p, q, 8.7, 9.8, 0, 0.42); k.rope(k.out(h, 0.42), p, q, 8.75, 0.14); k.rope(k.out(h, 0.42), p, q, 9.8, 0.16); for (let u = p + 0.35; u < q - 0.2; u += 0.62) { k.stud(TRIM, h, u, 9.28, 0.42, 0.3, 0.1); } k.mould(STONE, h, p, q, [[0.2, FOOT], [0.2, 0.55], [0, 0.75]]); }
  for (const q of [-10.1, -5.2, 5.1, 10.05]) { const u = P + q, e = k.near(g, u, 0.35); k.buttress(STONE, TRIM, g, u, 1.55, FOOT, [[6.7, 1.5], [8.3, 1.2]]); k.block(CARVED, g, u - 0.85, u + 0.85, 8.5, 9.8, 0, 1.25); for (const y of [8.6, 9.85]) k.mould(TRIM, g, u - 0.95, u + 0.95, [[1.2, y - 0.15], [1.4, y], [1.2, y + 0.15]]); for (const x of [-0.45, 0.45]) k.stud(TRIM, g, u + x, 9.2, 1.25, 0.32, 0.1); k.turned(STONE, ...e, [[0.98, 9.9], [0.98, 11.6], [0.84, 12.4], [0.84, 15.4], [0.72, 16.2], [0.72, 21.2], [0.95, 21.7], [1, 22.1], [0.75, 22.3]], 8); k.twist(TRIM, e, 22.1, 3.3, 0.55, { n: 9, rings: 9 }); k.finial(TRIM, e, 24.9, 1.2, 0.3); k.bar(CARVED, g.at(u, 17.9, 1.1), g.at(u, 18.3, 1.9), 0.25, 0.3); }
  const top = (h, p, q) => { k.mould(TRIM, h, p, q, [[0, 18], [0.12, 18.05], [0.12, 18.45], [0.4, 18.75], [0.4, 18.9], [-0.3, 18.9]]); for (let u = p + 0.6; u < q; u += 1.2) k.stud(TRIM, h, u, 18.25, 0.12, 0.2, 0.06); parapet(h, p, q, 18.9); };
  for (const h of [g, North(d), k.line([b, c], [b, d]), k.line([a, d], [a, c])]) { const [p, q] = h === g ? [a, b] : h.long ? [0, h.long] : [-b, -a]; if (h !== g) { k.wall(WORN, h, p, q, h.long ? 14 : FOOT, 18.6, 0, []); } top(h, p, q); if (h.long) for (const u of [0, 1, 2, 3, 4].map((i) => 2 + (i * (h.long - 3)) / 4)) k.twist(TRIM, k.near(h, u, 0), 18.9, 3.2, 0.34); }
  for (const u of [a + 0.5, (a + b) / 2 - 3.5, (a + b) / 2 + 3.5, b - 0.5]) { k.turned(WORN, u, d, [[0.85, FOOT], [0.85, 9], [0.68, 10], [0.68, 21.2], [0.9, 21.7], [0.9, 22.1], [0.6, 22.3]], 8); k.twist(TRIM, [u, d], 22.1, 3.8, 0.5); }
  k.flat(PALE, a, b, c, d, 19); k.hip(TILE, "x", a + 0.5, b - 0.5, c + 0.5, -21, 19.9, 22.2, [7.5, 7.5]); k.hip(TILE, "x", a + 0.5, b - 0.5, -21, d - 0.5, 19.9, 23.4, [8, 8]); }

// The slim towers at both ends, the arcaded porch between the western pair, and the wall between the eastern one
for (const c of [[58.2, -21.6], [58.2, -34.4], [-128.3, -22], [-128.3, -34.5]]) k.turret(c);
{ const g = k.line([-128.6, -22], [-128.6, -34.5]), L = g.long, m = L / 2; k.wall(STONE, g, 0, L, FOOT, 14.7, 0, [{ u0: m - 3.9, u1: m + 3.9, y0: FOOT, y1: 7.1, deep: 3.4, arch: true, rise: 3.7, open: true, side: WORN, fill: (_, e) => { k.pane(WORN, g, m - 3.9, m + 3.9, FOOT, 7.1, e); for (const c of [-1, 1]) { k.face(DARK, g, k.arched(m + c * 1.8, 2, 0, 4.2, 1), e + 0.04); k.arch(TRIM, g, m + c * 1.8, 1, 3.2, 0.26, e + 0.25, e, 1, 8); } for (const c of [-1, -0.5, 0, 0.5, 1]) k.bar(TRIM, g.at(m, 7.0, -1.7), g.at(m + c * 3.7, 3.2 + (1 - abs(c)) * 2.8, c % 1 ? e : -0.1), 0.2, 0.2); } },
    { ...upper(g, m, 2.1) }]); k.arch(TRIM, g, m, 3.9, 3.4, 0.36, 0.25, 0, 3.7, 14); for (let i = 1; i < 14; i++) { const t = (i / 14) * PI; k.stud(TRIM, g, m + cos(t) * 4.1, 3.4 + sin(t) * 3.9, 0.25, 0.18, 0.14); }
  k.mould(TRIM, g, 2, L - 2, [[0, 7.5], [0.7, 8], [0.75, 8.3], [0, 8.3]]); parapet(k.out(g, 0.7), 2, L - 2, 8.3, 1.1); eave(g, 0, L); for (const q of [3.2, L - 3.2]) k.niche(g, q, 0.3, 10.3, 1.7, { r: 0.4, spire: 1.4 });
  const e = k.line([56.4, -34], [56.4, -21.7]); k.wall(WORN, e, 0, e.long, FOOT, 14.7, 0, []); eave(e, 0, e.long); }

// The back of the front wing, and the blocks that stand out from it into the court
const back = [[56.2, -22.3], [42.5, -22.3], [42.5, -0.8], [30.5, -0.8], [30.5, -7.7], [17, -7.7], [17, -22.3], [-10.7, -22.3], [-10.7, -8.2], [-23.7, -8.2]], west = [[-45, -8.3], [-57.2, -8.3], [-57.2, -22.3], [-86, -22.3], [-86, -7.6], [-99.5, -7.6], [-99.5, 60], [42.6, 60], [42.6, 72], [-112.5, 72], [-112.5, -22.3], [-128, -22.3]];
for (const line of [back, west]) for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(long / 6.8)); plain(a, b, Array.from({ length: n + 1 }, (_, q) => (q === 0 ? 0.5 : q === n ? long - 0.5 : (long * q) / n)).filter((_, q) => long > 8 || q)); }
// The middle of the north wing, seen from the court and from behind
{ const [a, b] = [-45, -23.6]; plain([b, 72], [b, 75.7]); plain([b, 75.7], [a, 75.7], [0.5, 7, 14, 21]); plain([a, 75.7], [a, 72]); k.flat(PALE, a, b, 71.5, 75.7, 15.4); const h = South(55.9); k.wall(WORN, h, a, b, FOOT, 8, 0, []); for (const [p, q] of [[[b, 55.9], [b, 60]], [[a, 60], [a, 55.9]]]) { const g = k.line(p, q); k.wall(WORN, g, 0, g.long, FOOT, 8, 0, []); parapet(g, 0, g.long, 8.2); } k.mould(TRIM, h, a, b, [[0, 7.8], [0.3, 8], [0.3, 8.2], [-0.3, 8.2]]); parapet(h, a, b, 8.2); k.hip(TILE, "x", a + 0.5, b - 0.5, 56.3, 63.7, 8.5, 9.4, [0, 0]); }
// Roofs of clay tiles behind the parapets
{ const E = 15.5, R = 20.1; for (const [x0, x1, y0, y1] of [[-128.5, -44.8, -34, -22], [-23.9, 56.4, -34, -22], [-112.5, -99.5, -23, 72], [-112.5, 42.6, 60, 72], [-100, -86, -23, -7.6], [-57.2, -44.8, -23, -8.3], [-23.9, -10.7, -23, -8.2], [17, 30.5, -23, -7.7], [30.5, 42.5, -23, -0.8]]) k.flat(PALE, x0, x1, y0, y1, 15);
  k.hip(TILE, "x", -127.4, -45, -33.5, -22.8, E, R, [5.3, 0], -28.2); k.hip(TILE, "x", -23.7, 55.9, -33.5, -22.8, E, R, [0, 5], -28.2);
  k.hip(TILE, "y", -112, -100, -28.2, 71.5, E, R, [0, 6]); k.hip(TILE, "x", -106, 42.1, 60.5, 71.5, E, R, [0, 5.6]);
  for (const [x0, x1, y1] of [[-99.6, -86.4, -8.1], [-56.7, -45, -8.8], [-23.7, -11.2, -8.7], [17.5, 30.4, -8.2], [30.6, 42, -1.3]]) k.hip(TILE, "y", x0, x1, -28.2, y1, E, R - 0.02, [0, (x1 - x0) / 2]); }

// The lawns in front, on both sides of the path to the museum, as the aerial photo shows them
for (const [a, b] of [[-131, -40.4], [-28.6, 60]]) { k.flat(GRASS, a, b, -55.5, -35.6, 0.06); for (const g of [South(-55.5)]) k.wall(PALE, g, a, b, -0.8, 0.06, 0, []); }
k.flat("stone #b9b0a0", -40.4, -28.6, -55.5, -38, 0.1);

k.settle(C);
console.log(k.count());
await put(k.save(), process.argv[2] ?? "lisbon-jeronimos-west.glb", {
  building: "r11318514", replaces: ["r11318401"], id: "jeronimos-west", name: "Jerónimos Monastery", at: spot(C), by: "ee02217", open: true,
  source: "https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/", license: "CC-BY-4.0", credit: "Direção-Geral do Território, LiDAR 2024",
  notes: "Drawn in site/scripts/art/lisbon-jeronimos-west.mjs. Walls, roofs and pinnacles are measured from the 0.5 m laser scan of 2024. The south front, the entrance of the museum and the end towers are read from open photos and are good to about half a meter. The walls toward the court and the street behind are plain, because no open photo shows their windows.",
});
