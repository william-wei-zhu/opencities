// The church of Lisbon's Jerónimos Monastery, with its bell tower, the south portal and the cloister behind it.
// Run with: node site/scripts/art/lisbon-jeronimos-church.mjs places/pt/lisbon
// Walls, roofs and towers stand where Portugal's laser scan of 2024 and aerial photos measured them. Windows, statues and carving are read from open photos, listed in the place's SOURCES.md. lisbon-jeronimos-kit.mjs explains the plan.
import { East, North, South, West, grow, put } from "./lincoln-kit.mjs";
import { CARVED, DARK, DEEP, DOOR, GLASS, GRASS, IRON, OLD, PALE, PATH, PLAIN, STONE, TILE, TRIM, WORN, manueline, spot } from "./lisbon-jeronimos-kit.mjs";

const { PI, cos, sin, abs, atan2 } = Math, k = manueline(), { s } = k, FOOT = -2, C = [100, -53];
/** Ledges along a wall, left out where a window's frame crosses them. */
const around = (f, u0, u1, y0, y1, holes, draw) => { let u = u0; for (const h of [...holes].sort((a, b) => a.u0 - b.u0)) if (h.y0 < y1 && h.y1 > y0) { if (h.u0 - 0.3 > u) draw(u, h.u0 - 0.3); u = h.u1 + 0.3; } if (u1 > u) draw(u, u1); };
/** The top of the church's walls: a broad carved band between two ropes, and the row of lilies. */
const crown = (f, u0, u1, skip = []) => {
  k.mould(STONE, f, u0, u1, [[0, 20.2], [0.3, 20.5], [0.3, 20.9]]); k.rope(k.out(f, 0.3), u0, u1, 20.9, 0.2); k.block(CARVED, f, u0, u1, 21.05, 22.3, -0.5, 0.42); k.rope(k.out(f, 0.42), u0, u1, 22.35, 0.2);
  for (let u = u0 + 0.7; u < u1 - 0.4; u += 1.4) { k.stud(TRIM, f, u, 21.65, 0.42, 0.34, 0.12); k.stud(TRIM, f, u + 0.7, 21.8, 0.42, 0.18, 0.09); }
  k.solid(TRIM, f, u0, u1, 22.5, 22.95, -0.5, 0.35); k.lilies(TRIM, f, u0, u1, 22.9, { high: 1.6, pitch: 0.98, d: 0.05 });
};
/** The two rows of small windows on the west end of the church. */
const pair = (f, u) => [
  k.opening(f, { u, w: 2.7, y0: 3.3, y1: 9.1 }, { w: 1.45, y0: 3.7, y1: 8 }, { tip: 1.7 }),
  k.opening(f, { u, w: 2.7, y0: 11.1, y1: 16.9 }, { w: 1.45, y0: 11.4, y1: 16.1 }, { tip: 2, fill: (g, o, e) => k.glazing(g, o, e, { glass: GLASS, bar: TRIM, lights: 2, cross: 1.1, thick: 0.12 }) }),
];
const bands = (f, u0, u1, holes) => {
  around(f, u0, u1, 7.6, 9.6, holes, (a, b) => k.frieze(f, a, b, 7.7, 8.8)); around(f, u0, u1, 14.4, 14.7, holes, (a, b) => k.string(f, a, b, 14.55, 0.24, 0.3)); k.mould(STONE, f, u0, u1, [[0.28, FOOT], [0.28, 0.9], [0.12, 1.2], [0, 1.25]]);
};

// The block under the bell tower and the west front with its rose window
{ const f = South(-43.1), holes = pair(f, 75.6); k.wall(STONE, f, 70.4, 81, FOOT, 21.2, 0, holes); bands(f, 70.4, 81, holes);
  const w = k.line([70.4, -14.5], [70.4, -43.1]), west = [...pair(w, 23.5), k.roseHole(w, 13, 15.4, 2.35, { petals: 12, hub: 0.3, deep: 0.5, m: STONE })]; k.wall(STONE, w, 0, w.long, FOOT, 21.2, 0, west); bands(w, 16, w.long, west.slice(0, 2)); around(w, 0, 16, 14.4, 14.7, [west[2]], (a, b) => k.string(w, a, b, 14.55, 0.24, 0.3)); k.hoop(TRIM, w, [13, 15.4], [[3, 0.02], [2.9, 0.22], [2.7, 0.24], [2.6, 0.12]], 32);
  for (const [g, a, b] of [[f, 70.2, 81.2], [w, 16, w.long + 0.2]]) { k.mould(STONE, g, a, b, [[0, 20.9], [0.32, 21.2], [0.32, 21.5]]); k.rope(k.out(g, 0.32), a, b, 21.4, 0.18); k.solid(CARVED, g, a, b, 21.3, 22.7, -0.25, 0.25); k.solid(TRIM, g, a, b, 22.7, 22.95, -0.35, 0.38); for (let u = a + 0.5; u < b; u += 0.9) k.stud(TRIM, g, u, 22.15, 0.25, 0.32, 0.1); }
  crown(w, 0, 16); k.wall(STONE, North(-14.5), -81, -70.4, 14, 21.2, 0, []); crown(North(-14.5), -81, -70.4); k.flat(PALE, 70.4, 81, -43.1, -31.5, 21.7); k.wall(STONE, k.line([81, -43.1], [81, -41]), 0, 2.1, FOOT, 22.7, 0, []);
  for (const u of [70.9, 80.4]) k.pier(STONE, f, u, 1.3, FOOT, 18.6, 0.55, { slope: 0.8 }); k.pier(STONE, w, 28, 1.3, FOOT, 18.6, 0.55, { slope: 0.8 }); k.pier(STONE, w, 17, 1.3, FOOT, 18.6, 0.55, { slope: 0.8 }); k.pier(STONE, w, 0.6, 1.3, 8, 18.6, 0.5, { slope: 0.8 });
  // Pinnacles on its corners, with small flying arches to the tower
  for (const [x, y] of [[71, -42.5], [80.4, -42.5], [71, -32.6]]) { k.pinnacle(TRIM, [x, y], 0.3, 22.9, 4.9); const t = [76 + (x - 76) * 0.72, -37.6 + (y + 37.6) * 0.72]; const q = 5; for (let i = 0; i < q; i++) { const at = (e) => [x + (t[0] - x) * e, 25 + 1.3 * sin((e * PI) / 2), -(y + (t[1] - y) * e)]; k.bar(TRIM, at(i / q), at((i + 1) / q), 0.3, 0.34); } }
  for (const [x, y] of [[75.8, -42.7], [70.8, -37.6]]) k.finial(TRIM, [x, y], 22.9, 1.7, 0.3); for (const u of [5.3, 10.6, 15.6]) k.twist(TRIM, k.near(w, u, -0.1), 22.4, 3.3, 0.24); k.twist(TRIM, [71, -15], 22.4, 3.6, 0.28); k.twist(TRIM, [80.6, -15], 22.4, 3.3, 0.26); }

// The bell tower: eight sides, four bells' openings, and a ribbed dome that replaced the old spire
{ const c = [76, -37.6], r = 4.5, plan = k.ngon8(c, r);
  plan.forEach((a, i) => { const f = k.line(a, plan[(i + 1) % 8]), m = f.long / 2, main = i % 2 === 0; k.wall(STONE, f, 0, f.long, 21.5, 30.4, 0, main ? [{ u0: m - 0.95, u1: m + 0.95, y0: 22.9, y1: 27, deep: 1.1, arch: true, rise: 0.95, side: DEEP, fill: (_, e) => { k.face(DARK, f, k.arched(m, 1.9, 22.9, 27, 0.95), e - 0.9); k.turned("metal #4d5a50", ...k.near(f, m, e + 0.35), [[0.62, 23.8], [0.52, 24], [0.4, 24.7], [0.3, 25.1], [0.06, 25.3]], 10); k.block(DOOR, f, m - 0.9, m + 0.9, 25.25, 25.5, e + 0.2, e + 0.5); }, trim: () => k.ogee(f, { u: m, w: 2.05, y1: 27.05, rise: 1 }, { wide: 0.24, out: 0.28, tip: 2.3, leaves: 2 }) }] : []);
    if (!main) { k.hoop(TRIM, f, [m, 27.1], [[0.85, 0], [0.8, 0.18], [0.62, 0.18], [0.58, 0.05]], 20); k.block(TRIM, f, m - 0.1, m + 0.1, 26.6, 27.6, 0, 0.14); k.block(TRIM, f, m - 0.5, m + 0.5, 27, 27.2, 0, 0.14); }
    k.rope(f, 0, f.long, 30, 0.18); });
  k.lathe(TRIM, c, 8, [[r, 30.3], [r + 0.2, 30.6], [r + 0.26, 31], [r + 0.55, 31.3], [r + 0.6, 31.7], [r + 0.85, 32], [r + 0.88, 32.5], [r + 0.2, 32.7]], 0, false); k.lid(PALE, k.ngon8(c, r + 0.3), 32.65);
  for (const f of k.ngon8(c, r + 0.05).map((a, i, l) => k.line(a, l[(i + 1) % 8]))) { const n = 5, step = f.long / n; k.wall(CARVED, f, 0, f.long, 32.6, 33.9, 0, Array.from({ length: n }, (_, i) => ({ u0: step * i + 0.2, u1: step * (i + 1) - 0.2, y0: 32.9, y1: 33.6, deep: 0.16, arch: true, rise: (step - 0.4) / 2, fill: (h, e) => k.pane(DEEP, f, h.u0, h.u1, h.y0, h.y1, e) }))); k.lilies(TRIM, f, 0, f.long, 33.85, { high: 0.75, pitch: 0.7, thick: 0.14, d: -0.1 }); }
  for (const p of k.ngon8(c, r + 0.12)) { k.turned(TRIM, ...p, [[0.36, 22.4], [0.36, 23.2], [0.26, 23.4], [0.26, 29.8], [0.46, 30.4], [0.5, 31], [0.8, 31.6], [0.85, 32.6], [0.34, 32.8], [0.3, 35.2], [0.46, 35.4], [0.26, 35.6], [0.24, 36.5], [0.36, 36.7], [0.18, 36.9], [0.03, 38.3]], 8); }
  const dome = [[4.15, 32.7], [4.2, 34], [4.1, 35.5], [3.85, 37], [3.45, 38.6], [2.95, 40.1], [2.25, 41.4], [1.4, 42.5], [0.6, 43.3]];
  k.lathe("flood #a9a292", c, 8, dome); for (const p of k.ngon8([0, 0], 1)) for (let i = 0; i + 1 < dome.length; i++) { const at = ([q, y], t = 1) => [c[0] + p[0] * q * t, y, -(c[1] + p[1] * q * t)]; k.bar(TRIM, at(dome[i]), at(dome[i + 1]), 0.42, 0.36); if (i) for (const t of [0.25, 0.75]) { const q = dome[i][0] + (dome[i + 1][0] - dome[i][0]) * t + 0.24, y = dome[i][1] + (dome[i + 1][1] - dome[i][1]) * t; k.turned(TRIM, c[0] + p[0] * q, c[1] + p[1] * q, [[0.02, y - 0.2], [0.27, y + 0.02], [0.24, y + 0.16], [0.02, y + 0.42]], 5); } }
  k.turned(TRIM, ...c, [[0.95, 43], [0.55, 43.5], [0.42, 44], [0.5, 44.25], [0.78, 44.7], [0.85, 45.1], [0.7, 45.5], [0.25, 45.85], [0.1, 46]], 12); k.cross(IRON, c, 45.9, 1.5); k.turned(IRON, ...c, [[0.05, 47], [0.02, 50]], 4); }

// The south wall of the nave: two tall windows, two small ones, and buttresses that end in pinnacles
const S = South(-41), tall = (u) => k.opening(S, { u, w: 4.3, y0: 5.3, y1: 17.4 }, { w: 2.35, y0: 6, y1: 15.8 }, { deep: 1.3, steps: 4, studs: 0.42, tip: 2.2, fill: (f, o, e) => k.bars(f, o, e, { across: 0.3, up: 0.34 }) }), P = 106.8;
{ const holes = [...pair(S, 85.3), tall(95.9), tall(117.2)], gate = { u0: P - 3.6, u1: P + 3.6, y0: FOOT, y1: 9.3, deep: 0.0005, arch: true, rise: 3.5, open: true, fill: () => {} }, eye = { u0: P - 1.9, u1: P + 1.9, y0: 10.9, y1: 16.3, deep: 0.0005, arch: true, rise: 1.9, fill: () => {} };
  k.wall(STONE, S, 81, 120.9, FOOT, 20.3, 0, [...holes, gate, eye]); bands(S, 81, 100.5, holes); bands(S, 113.1, 120.9, holes); crown(S, 81, 120.9);
  for (const u of [95.9, 117.2]) for (const e of [-1, 1]) { const q = u + e * 2.62; k.shaft(TRIM, S, q, 5.4, 17.6, 0.19, 0.24, 2.3); for (const y of [7.4, 9.5, 13.4, 15.5]) k.turned(TRIM, ...k.near(S, q, 0.24), [[0.2, y], [0.36, y + 0.15], [0.36, y + 0.3], [0.2, y + 0.45]], 6); k.turned(TRIM, ...k.near(S, q, 0.2), [[0.05, 4.2], [0.3, 4.6], [0.45, 5.2], [0.2, 5.5]], 6); }
  for (const u of [95.9, 117.2]) s.quad(TRIM, S.at(u - 2.2, 4.6, 0.3), S.at(u + 2.2, 4.6, 0.3), S.at(u + 2.2, 5.4, -0.2), S.at(u - 2.2, 5.4, -0.2));
  k.pier(STONE, S, 90.4, 2.7, FOOT, 7.6, 1.55, { cap: false }); k.pier(CARVED, S, 90.4, 2.8, 7.6, 8.9, 1.62); k.pier(STONE, S, 90.4, 2.35, 8.9, 14.4, 1.35, { slope: 0.5 }); k.pier(STONE, S, 90.4, 2, 14.8, 20, 1.1, { slope: 0.9 }); k.pier(STONE, S, 90.4, 3.1, FOOT, 1, 1.85);
  for (const u of [101.6, 112]) { k.pier(STONE, S, u, 1.7, FOOT, 20.3, 1.05, { slope: 0.9 }); k.twist(TRIM, k.near(S, u, 0.25), 21.4, 5, 0.36); } k.twist(TRIM, k.near(S, 90.4, 0.3), 21.2, 5.2, 0.42); k.pinnacle(TRIM, k.near(S, 89.2, 0.1), 0.2, 22.4, 3.6);
  for (const u of [85.3, 96, 117.2]) { k.turned(TRIM, ...k.near(S, u, 0.05), [[0.26, 22.4], [0.26, 24.6], [0.42, 24.75], [0.3, 24.95], [0.42, 25.25], [0.2, 25.55], [0.02, 25.8]], 8); } k.twist(TRIM, k.near(S, 120.6, 0.1), 21.4, 4.2, 0.3); }

// The south portal: two doors under a round arch, a window over them, and about forty figures under canopies
{ const f = S, D = 0.55; // The whole screen stands a little in front of the wall.
  for (const [i, [w, h, d]] of [[13.4, 0.2, 3.2], [12.6, 0.42, 2.7], [11.8, 0.64, 2.2]].entries()) k.block(PATH, f, P - w / 2, P + w / 2, FOOT, h, -0.4, d);
  // Its doors, set deep in the wall
  const o = { u: P, w: 7.2, y0: 0.6, y1: 9.3, rise: 3.5 }, n = { u: P, w: 5.3, y0: 0.6, y1: 8.3, rise: 2.6 }; k.splay(f, o, n, 1.5, { steps: 5, studs: 0.5, d: 0 });
  const back = k.out(f, -1.5), door = (e) => ({ u0: P + e * 1.38 - 1, u1: P + e * 1.38 + 1, y0: 0.6, y1: 4.9, deep: 0.55, arch: true, rise: 0.8, fill: (h, d) => { k.pane(DOOR, back, h.u0, h.u1, h.y0, h.y1, d); k.block(DARK, back, P + e * 1.38 - 0.03, P + e * 1.38 + 0.03, 0.6, 4.9, d, d + 0.03); for (const q of [-0.5, 0.5]) for (let y = 1.2; y < 4.6; y += 0.8) k.stud("paint #6d4431", back, P + e * 1.38 + q, y, d, 0.28, 0.1); }, trim: () => k.arch(TRIM, back, P + e * 1.38, 1, 4.1, 0.2, 0.18, 0, 0.8) });
  k.wall(STONE, back, P - 2.66, P + 2.66, 0.6, 8.31, 0, [door(-1), door(1)]);
  for (const e of [-1, 1]) { k.arch(TRIM, back, P + e * 1.3, 1.1, 5.7, 0.16, 0.24, 0, 1.3); k.rope(back, P + e * 1.3 - 1.15, P + e * 1.3 + 1.15, 5.5, 0.14); for (const [a, y] of [[-0.7, 6], [-0.3, 6.1], [0.1, 6], [0.5, 6.1], [0.8, 5.9], [-0.1, 6.6]]) k.turned(CARVED, ...k.near(back, P + e * 1.3 + a, 0.08), [[0.17, y - 0.3], [0.15, y + 0.1], [0.08, y + 0.25], [0.11, y + 0.38], [0.02, y + 0.5]], 5); }
  k.stud(TRIM, back, P, 7.5, 0, 0.42, 0.2); k.turned(TRIM, ...k.near(back, P, 0.25), [[0.34, 0.6], [0.34, 1.1], [0.2, 1.3], [0.2, 3], [0.36, 3.3], [0.36, 3.45]], 8); k.niche(back, P, 0.3, 3.45, 1.45, { r: 0.34, spire: 0.9, foot: 0.3 });
  for (const e of [-1, 1]) for (const q of [0.25, 0.65]) { const c = k.near(f, P + e * (2.75 + q * 0.95), -1.5 + q * 1.5); k.turned(TRIM, ...c, [[0.24, 0.6], [0.24, 1.2], [0.14, 1.35], [0.14, 2.6], [0.26, 2.8]], 6); k.niche(f, P + e * (2.75 + q * 0.95), -1.5 + q * 1.5, 2.9, 1.35, { r: 0.26, spire: 0.8, foot: 0.2 }); }
  // The broad carved arch, with Our Lady of Belém standing on its tip
  k.arch(TRIM, f, P, 3.6, 5.8, 0.34, D + 0.35, 0, 3.5, 14); k.arch(CARVED, f, P, 3.94, 5.8, 0.3, D + 0.15, 0, 3.5, 14); for (let i = 1; i < 16; i++) { const a = (i / 16) * PI; k.stud(TRIM, f, P + cos(a) * 4.1, 5.8 + sin(a) * 3.66, D + 0.15, 0.2, 0.16); }
  // Slim posts that carry the figures
  for (const e of [-1, 1]) for (const [q, y0, y1] of [[2.15, 9.5, 17.8], [3.1, 8.9, 16.8], [4.05, 8.3, 17]]) k.solid(CARVED, f, P + e * q - 0.16, P + e * q + 0.16, y0, y1, 0, 0.42);
  k.splay(f, { u: P, w: 3.8, y0: 10.9, y1: 16.3, rise: 1.9 }, { u: P, w: 2.2, y0: 11.3, y1: 15.3, rise: 1.1 }, 0.9, { steps: 3, studs: 0.4 }); k.bars(f, { u: P, w: 2.2, y0: 11.3, y1: 15.3, rise: 1.1 }, -0.9, { across: 0.55, up: 0.8, glass: "glass #4a6478" }); k.ogee(f, { u: P, w: 3.8, y1: 16.3, rise: 1.9 }, { wide: 0.26, out: 0.5, tip: 2, leaves: 3 });
  for (const e of [-1, 1]) k.bar(TRIM, f.at(P + e * 2.3, 9.1, D + 0.3), f.at(P, 11.1, D + 0.45), 0.36, 0.34); k.turned(TRIM, ...k.near(f, P, D + 0.5), [[0.1, 9.4], [0.35, 10], [0.3, 10.5], [0.58, 11], [0.58, 11.3]], 8); k.statue(k.near(f, P, D + 0.5), 11.3, 2.2); k.turned(TRIM, ...k.near(f, P + 0.28, D + 0.75), [[0.15, 12.5], [0.17, 12.9], [0.07, 13.05], [0.12, 13.2], [0.02, 13.35]], 5);
  for (const e of [-1, 1]) {
    // The great piers beside the doors
    const u = P + e * 4.75; k.pier(TRIM, f, u, 1.9, FOOT, 1.5, 2); k.pier(STONE, f, u, 1.5, 1.5, 8.2, 1.35, { cap: false }); k.pier(TRIM, f, u, 1.75, 8.2, 8.7, 1.5); k.pier(STONE, f, u, 1.2, 8.7, 13.4, 1, { slope: 0.5 }); k.pier(STONE, f, u, 0.85, 13.6, 16.2, 0.7, { slope: 0.5 });
    k.twist(TRIM, k.near(f, u, 1.55), 0.9, 2.9, 0.42, { rings: 6, turns: 0.9 }); k.niche(f, u, 1.6, 3.8, 2, { r: 0.46, spire: 1.7, foot: 0.7 }); k.niche(f, u, 1.15, 9.5, 1.7, { r: 0.4, spire: 1.5 }); k.niche(f, u, 0.85, 13.2, 1.5, { r: 0.34, spire: 1.5 });
    for (const q of [-0.72, 0.72]) for (const [a, b, d, r] of [[1.5, 8, 1.2, 0.13], [8.7, 13.2, 0.85, 0.12], [13.4, 16.4, 0.6, 0.1]]) k.shaft(TRIM, f, u + q, a, b, r, d, 1.5);
    k.niche(f, P + e * 5.9, 0.35, 5.2, 1.7, { r: 0.36, spire: 1.3, foot: 0.7 });
    // Three rows of saints and prophets beside the window
    for (const [q, list] of [[2.62, [11.2, 14.1]], [3.58, [10.1, 12.9, 15.3]]]) for (const y of list) k.niche(f, P + e * q, 0.5, y, 1.35, { r: 0.32, spire: 1, foot: 0.5 });
    for (const [q, y] of [[2.15, 17.6], [3.1, 16.6], [4.05, 16.8], [5.5, 15.6], [1.15, 19.6]]) k.twist(TRIM, k.near(f, P + e * q, 0.24), y, 1.9, 0.14, { rings: 5 });
  }
  // The tall canopy over the middle, and the archangel with the cross on top of the wall
  k.turned(TRIM, ...k.near(f, P, 0.45), [[0.1, 17.4], [0.7, 18], [1.05, 18.6], [1.05, 19.1], [0.75, 19.3], [0.7, 21]], 8); for (const e of [-1, 0, 1]) k.twist(TRIM, k.near(f, P + e * 0.8, 1 - abs(e) * 0.35), 18.7, 2.4, 0.15, { rings: 5 });
  k.turned(TRIM, ...k.near(f, P, 0.5), [[0.45, 20.6], [0.55, 21.4], [0.85, 21.9], [0.85, 22.4]], 8); k.statue(k.near(f, P, 0.6), 22.4, 2.3); k.solid(TRIM, f, P - 0.75, P + 0.75, 22.4, 25.2, -0.5, 0.05); for (const e of [-1, 1]) k.twist(TRIM, k.near(f, P + e * 0.72, 0.3), 22.5, 4.4, 0.16, { rings: 6 });
  k.turned(TRIM, ...k.near(f, P, 0.2), [[0.75, 24.9], [0.95, 25.1], [0.95, 25.7], [0.6, 25.9], [0.55, 26.3], [0.2, 28.2]], 8); for (const e of [-1, 1]) for (const t of [0.2, 0.5, 0.8]) k.stud(TRIM, f, P + e * (0.5 - t * 0.35), 26.3 + t * 1.9, 0.3, 0.16, 0.2); k.cross(TRIM, k.near(f, P, 0.2), 28.1, 1.35); }

// The nave's north wall over the cloister, and the roofs
{ const f = North(-14.5), list = [-116, -106, -96, -86]; k.wall(WORN, f, -120.9, -81, 14, 21.9, 0, list.map((u) => ({ u0: u - 0.75, u1: u + 0.75, y0: 18, y1: 20.8, deep: 0.5, arch: true, rise: 0.75, fill: (_, e) => k.bars(f, { u, w: 1.5, y0: 18, y1: 20.8, rise: 0.75 }, e) }))); k.mould(TRIM, f, -120.9, -81, [[0, 21.6], [0.35, 21.9], [0.4, 22.4], [-0.3, 22.4]]); for (const u of [-112, -101, -90.3]) k.pier(WORN, f, u, 1.7, 14, 19.4, 1.2, { slope: 1 });
  k.hip(OLD, "x", 71.2, 121.5, -40.4, -15.2, 22.45, 26.2, [8.4, 0], -28.2); k.flat(PALE, 70.4, 121, -41.1, -14.5, 22.4); }
// The transept, higher than the nave and plain outside, with its chapel toward the street
{ const [a, b, c, d] = [120.9, 145.7, -45, -9.7], top = 24.2, big = (f, u) => k.opening(f, { u, w: 3.2, y0: 8, y1: 19 }, { w: 2, y0: 8.6, y1: 18 }, { deep: 0.9, steps: 2, studs: 0, hood: false });
  const e = East(b), walls = [[South(c), a, b, []], [North(d), -b, -a, []], [West(a), 9.7, 45, []], [e, c, d, [big(e, -14)]]]; for (const [f, p, q, h] of walls) { k.wall(PLAIN, f, p, q, FOOT, top, 0, h); k.mould(TRIM, f, p - 0.5, q + 0.5, [[0, top - 0.5], [0.3, top - 0.25], [0.5, top], [0.55, top + 0.45], [-0.4, top + 0.45]]); k.mould(PLAIN, f, p - 0.25, q + 0.25, [[0.25, FOOT], [0.25, 1.1], [0, 1.35]]); around(f, p, q, 14.4, 14.7, h, (u, v) => k.string(f, u, v, 14.55, 0.2, 0.28)); around(f, p, q, 20.1, 20.4, h, (u, v) => k.string(f, u, v, 20.25, 0.2, 0.28)); for (const u of [p + 0.75, q - 0.75]) k.pier(PLAIN, f, u, 1.5, FOOT, 20, 0.4, { slope: 0.4 }); }
  k.flat(PALE, a, b, c, d, 24.6); k.hip(OLD, "y", a + 0.6, b - 0.6, c + 0.6, d - 0.6, 24.75, 28.75, [11.2, 10.2], 133); }
{ const [a, b, c, d] = [126, 140.3, -55, -45], f = South(c), e = East(b), eye = (v) => ({ u0: v - 1.15, u1: v + 1.15, y0: 11.45, y1: 13.75, deep: 0.5, arch: true, rise: 1.15 });
  const round = k.roseHole(f, 133.1, 12.6, 1.15, { m: PLAIN }); round.fill = ((old) => (h, d2) => { old(h, d2); k.hoop(TRIM, f, [133.1, 12.6], [[1.75, 0], [1.7, 0.16], [1.5, 0.16]], 24); })(round.fill);
  for (const [g, p, q, h] of [[f, a, b, [round]], [West(a), 45, 55, []], [e, c, d, [k.opening(e, { u: -50, w: 2.4, y0: 8.9, y1: 15.3 }, { w: 1.5, y0: 9.2, y1: 14.6 }, { deep: 0.7, steps: 2, studs: 0, hood: false })]]]) { k.wall(PLAIN, g, p, q, FOOT, 17.7, 0, h); k.mould(PLAIN, g, p - 0.25, q + 0.25, [[0.25, FOOT], [0.25, 1.1], [0, 1.35]]); k.block(TRIM, g, p, q, 7.7, 7.95, 0, 0.16); k.block(TRIM, g, p, q, 8.65, 8.9, 0, 0.16); k.mould(TRIM, g, p - 0.4, q + 0.4, [[0, 17.3], [0.3, 17.6], [0.42, 18.1], [-0.3, 18.1]]); }
  k.hip(OLD, "y", a - 0.1, b + 0.1, c - 0.1, d + 2, 18.05, 19.7, [6.5, 0]); }
// The chancel, in the plainer style of a later time: strong brackets under a balustrade, a few square windows, and two round lanterns on the roof
{ const [a, b, c, d] = [145.7, 165, -35.4, -18.5], list = [[South(c), a, b, [[149.5, 8.8], [154.2, 8.8], [159, 8.8], [159, 5]]], [North(d), -b, -a, []], [East(b), c, d, []]];
  for (const [f, p, q, w] of list) { k.wall(PLAIN, f, p, q, FOOT, 19.6, 0, w.map(([u, y]) => k.window(f, u, 1.9, y, y + 2, { lights: 5, rows: 5, deep: 0.7, frame: 0.22, bar: IRON, thick: 0.05 }))); k.mould(PLAIN, f, p, q + 0.2, [[0.25, FOOT], [0.25, 1.1], [0, 1.35]]); k.row(TRIM, f, p, q, 1.3, 0.55, 18.3, 19.5, 0, 0.65); k.mould(TRIM, f, p - 0.7, q + 0.7, [[0, 19.3], [0.75, 19.5], [0.85, 20], [-0.4, 20]]); k.openwork(TRIM, k.out(f, 0.45), p - 0.4, q + 0.4, 20, 1.25, { pitch: 0.55 }); for (let u = p; u <= q + 0.1; u += (q - p) / 5) k.solid(TRIM, k.out(f, 0.45), u - 0.3, u + 0.3, 20, 21.4, -0.4, 0.12); }
  k.flat("stone #d6cfc1", a, b + 0.3, c - 0.3, d + 0.3, 20.4); for (const y of [-33, -21.5]) k.turned(PLAIN, 162.3, y, [[1.5, 20.3], [1.5, 22.9], [1.8, 23.1], [1.8, 23.35], [1.4, 23.5], [1.1, 24], [0.5, 24.4], [0.2, 24.7], [0.02, 25]], 14); }

// The low gate between the church and the museum, where visitors go in
{ const [a, b, c, d] = [60, 70.6, -34, -17.7], f = South(c); k.wall(STONE, f, a, b, FOOT, 7.3, 0, [{ u0: 62.9, u1: 67.3, y0: FOOT, y1: 5.1, deep: 2.6, arch: true, rise: 2.2, open: true, fill: (_, e) => { k.pane(DARK, f, 62.9, 67.3, FOOT, 5.1, e); k.pane(DOOR, f, 63.6, 66.6, 0, 3.4, e + 0.05); } }]); k.arch(TRIM, f, 65.1, 2.2, 2.9, 0.35, 0.16, 0, 2.2, 12); k.rope(f, a, b, 7.2, 0.18); k.wall(STONE, North(d), -b, -a, FOOT, 7.3, 0, []); k.wall(STONE, West(a), 17.7, 34, FOOT, 8.5, 0, []);
  for (const g of [f, North(d)]) { const [p, q] = g === f ? [a, b] : [-b, -a]; k.solid(CARVED, g, p, q, 7.35, 8.5, -0.3, 0.1); k.solid(TRIM, g, p, q, 8.5, 8.7, -0.38, 0.2); for (let u = p + 0.6; u < q; u += 1.05) k.stud(TRIM, g, u, 7.9, 0.1, 0.36, 0.1); } k.flat(PALE, a, b, c, d, 7.9); }

// The cloister: two storeys of broad arches filled with tracery, around a lawn with its corners cut off
{ const ring = [[77.5, 28.9], [83.9, 34.8], [112.4, 36], [118.3, 30.2], [119.2, 1.8], [113.7, -4.8], [84.4, -5.8], [78.6, -0.2]], low = grow(ring, 1.3), floor = 0.95, up = 8.1, X0 = 70.9, X1 = 125.6, Y0 = -14.5, Y1 = 43.3;
  const COAT = "stone #d6c8a8", LACE = "stone #dccfae";
  /** Slim columns and small arches in a big one. */
  const lace = (f, u, w, y0, spring, rise, n, d) => {
    const step = w / n, bow = spring; for (let i = 1; i < n; i++) k.turned(LACE, ...k.near(f, u - w / 2 + step * i, d), [[0.24, y0], [0.24, y0 + 0.25], [0.13, y0 + 0.4], [0.16, (y0 + bow) / 2], [0.13, bow - 0.45], [0.26, bow - 0.15], [0.26, bow]], 7);
    const small = (c, r, y, h, wide, e) => k.arch(LACE, f, c, r - wide, y, wide, d + e, d - 0.12, h, 6);
    for (let i = 0; i < n; i++) small(u - w / 2 + step * (i + 0.5), step / 2 + 0.08, bow, step * 0.5, 0.17, 0.1);
    if (n > 2) for (const e of [-1, 1]) { small(u + e * w / 4, w / 4 + 0.08, bow, Math.min(rise * 0.72, w / 4 + 0.35), 0.2, 0.14); k.hoop(LACE, f, [u + e * w / 4, bow + step * 0.5 + 0.38], [[0.36, d + 0.1], [0.2, d + 0.1]], 10); }
    const top = n > 2 ? bow + rise * 0.74 : bow + step * 0.5 + 0.42, r = n > 2 ? 0.52 : 0.44; k.hoop(LACE, f, [u, top], [[r, d + 0.14], [r * 0.66, d + 0.14]], 14); k.block(LACE, f, u - r * 0.7, u + r * 0.7, top - 0.06, top + 0.06, d, d + 0.12); k.block(LACE, f, u - 0.06, u + 0.06, top - r * 0.7, top + r * 0.7, d, d + 0.12);
    if (n === 2) for (const e of [-1, 1]) for (const t of [0.3, 0.7]) k.stud(LACE, f, u + e * step * (1 - t * 0.9) , bow + step * 0.5 * (0.5 + t * 0.4) - 0.2, d + 0.1, 0.17, 0.1);
  };
  ring.forEach((a, i) => { const b = ring[(i + 1) % 8], f = k.line(a, b), g = k.line(low[i], low[(i + 1) % 8]), corner = i % 2 === 0, n = corner ? 1 : 4, L = f.long, G = g.long, pad = corner ? 0.3 : 0.15, step = (L - pad * 2) / n, go = (G - pad * 2) / n;
    // Below: the piers stand out into the court, and a walk runs over them behind a carved balustrade
    const lows = [], highs = []; for (let q = 0; q < n; q++) { const u = pad + go * (q + 0.5), w = Math.min(5.5, go - 1.3), v = pad + step * (q + 0.5), W = Math.min(5.3, step - 1.5);
      lows.push({ u0: u - w / 2, u1: u + w / 2, y0: corner ? floor : 1.7, y1: 7.55, deep: 1.5, arch: true, rise: w / 2, open: corner, fill: () => { if (!corner) { lace(g, u, w - 0.1, 1.7, 7.45 - w / 2, w / 2, 4, -1.05); } }, trim: () => { k.arch(TRIM, g, u, w / 2, 7.55 - w / 2, 0.2, 0.16, 0, w / 2, 12); k.arch(CARVED, g, u, w / 2 - 0.3, 7.55 - w / 2, 0.3, -0.5, -0.7, w / 2 - 0.3, 12); for (const e of [-1, 1]) k.stud(TRIM, g, u + e * w * 0.47, 7, 0, 0.3, 0.14); } });
      highs.push({ u0: v - W / 2, u1: v + W / 2, y0: up, y1: 13.7, deep: 1, arch: true, rise: W / 2, open: true, fill: () => { if (!corner) lace(f, v, W - 0.1, up, 13.6 - W / 2, W / 2, 2, -0.7); }, trim: () => { k.arch(TRIM, f, v, W / 2, 13.7 - W / 2, 0.24, 0.2, 0, W / 2, 12); for (const e of [-1, 1]) k.stud(TRIM, f, v + e * W * 0.46, 13.2, 0, 0.3, 0.14); } }); }
    k.wall(COAT, g, 0, G, FOOT, 7.9, 0, lows); k.rope(g, 0, G, 7.95, 0.18, LACE); k.solid(CARVED, g, 0, G, 8.05, 9.05, -0.28, 0.06); k.solid(LACE, g, 0, G, 9.05, 9.25, -0.36, 0.16); for (let u = 0.5; u < G - 0.2; u += 0.95) k.stud(LACE, g, u, 8.55, 0.06, 0.34, 0.1);
    k.wall(COAT, f, 0, L, up, 14.3, 0, highs); k.rope(f, 0, L, 14.3, 0.2, LACE); k.solid(CARVED, f, 0, L, 14.4, 15.6, -0.4, 0.05); k.solid(LACE, f, 0, L, 15.6, 15.85, -0.5, 0.18); for (let u = 0.9; u < L - 0.5; u += 1.75) { k.stud(LACE, f, u, 15, 0.05, 0.42, 0.14); k.stud(LACE, f, u + 0.87, 15, 0.05, 0.22, 0.1); }
    for (let q = 0; q <= n; q++) { if (corner) continue; const u = pad + go * q, v = pad + step * q, e = q === 0 ? 0.25 : q === n ? -0.25 : 0;
      k.pier(COAT, g, u + e, 1.5, FOOT, 1.9, 1.15); k.pier(COAT, g, u + e, 1.15, 1.9, 7.3, 0.85, { cap: false }); k.pier(LACE, g, u + e, 1.35, 7.3, 7.8, 1); for (let y = 2.5; y < 7; y += 0.85) k.stud(LACE, g, u + e, y + 0.3, 0.85, 0.27, 0.09); k.turned(LACE, ...k.near(g, u + e, 0.35), [[0.34, 7.8], [0.34, 9.3], [0.45, 9.45], [0.28, 9.6], [0.24, 10.6], [0.36, 10.8], [0.03, 11.7]], 6);
      k.turned(COAT, ...k.near(f, v + e, 0.16), [[0.5, up], [0.5, 8.9], [0.4, 9.1], [0.4, 11], [0.52, 11.15], [0.4, 11.3], [0.4, 14.1], [0.56, 14.3], [0.56, 15.9]], 8); k.twist(LACE, k.near(f, v + e, 0.16), 15.6, 3.2, 0.42); }
  });
  // Floors, vaults and the walls behind the arches
  const rim = [[X0, 28.9], [83.9, Y1], [112.4, Y1], [X1, 30.2], [X1, 1.8], [113.7, Y0], [84.4, Y0], [X0, -0.2]], edge = [[X0, Y1], [X1, Y1], [X1, Y0], [X0, Y0]];
  const slab = (m, inner, y, down) => inner.forEach((a, i) => { const q = (i + 1) % 8; if (i % 2) k.lid(m, [a, inner[q], rim[q], rim[i]], y, down); else k.lid(m, [a, inner[q], rim[q], edge[i / 2], rim[i]], y, down); });
  slab(PATH, grow(ring, 1.25), floor); slab(DEEP, grow(ring, -0.2), 7.75, true); slab(PATH, grow(ring, 1.2), up); slab(DEEP, grow(ring, -0.2), 14.2, true); slab(PALE, grow(ring, -0.3), 15.6);
  for (const [a, b] of [[[X0, Y0], [X0, Y1]], [[X0, Y1], [X1, Y1]], [[X1, Y1], [X1, Y0]], [[X1, Y0], [X0, Y0]]]) { const f = k.line(a, b), n = Math.round(f.long / 7), step = f.long / n; k.wall(WORN, f, 0, f.long, 0.5, 14.4, 0, []); for (let i = 1; i < n; i++) for (const [y, h] of [[floor, 5.4], [up, 11.9]]) { k.turned(TRIM, ...k.near(f, i * step, 0.1), [[0.22, y], [0.16, y + 0.3], [0.16, h - 0.3], [0.32, h]], 6); const t = k.near(f, i * step, 5.5), p = k.near(f, i * step, 0.1), top = y + 6.35; for (const e of [-1, 0, 1]) { const q = k.near(f, (i + e * 0.45) * step, 5.2); k.bar(TRIM, [p[0], h, -p[1]], [(p[0] + q[0]) / 2, top - 0.35, -(p[1] + q[1]) / 2], 0.16, 0.16); k.bar(TRIM, [(p[0] + q[0]) / 2, top - 0.35, -(p[1] + q[1]) / 2], [q[0], top, -q[1]], 0.16, 0.16); } } }
  k.wall(WORN, North(Y1), -X1, -X0, FOOT, 15.6, 0, []);
  // The court: a stone walk, paths from its corners, and a round basin in the middle
  const walk = grow(ring, 1.28), c = [98.3, 15.1], steps = grow(ring, 2.9), lawn = grow(ring, 4.3); k.lid(PATH, walk, 0.78); ring.forEach((_, i) => { const a = steps[i], b = steps[(i + 1) % 8], f = k.line(a, b), g = k.line(walk[i], walk[(i + 1) % 8]); k.mould(PALE, f, 0, f.long, [[0, 0.78], [0, 0.95], [-1.65, 0.95]]); });
  for (let i = 0; i < 4; i++) { const a = lawn[(i * 2 + 1) % 8], b = lawn[(i * 2 + 2) % 8], toward = (p, r, side) => { const t = atan2(p[1] - c[1], p[0] - c[0]) + side; return [c[0] + cos(t) * r, c[1] + sin(t) * r]; }, half = 0.13, p = [a, b, ...[0, 0.25, 0.5, 0.75, 1].map((t) => { const u = toward(b, 1, 0), v = toward(a, 1, 0), e = atan2(u[1] - c[1], u[0] - c[0]), g = atan2(v[1] - c[1], v[0] - c[0]); let d = g - e; while (d < -PI) d += 2 * PI; while (d > PI) d -= 2 * PI; const z = e + Math.sign(d) * half + (d - 2 * Math.sign(d) * half) * t; return [c[0] + cos(z) * 4.7, c[1] + sin(z) * 4.7]; })]; k.lid(GRASS, p, 0.88); }
  k.turned(TRIM, ...c, [[3.15, 0.7], [3.15, 1.1], [2.85, 1.15], [2.8, 0.95]], 28); k.lid("stone #a9bdb9", Array.from({ length: 28 }, (_, i) => [c[0] + 2.85 * cos((i / 28) * 2 * PI), c[1] + 2.85 * sin((i / 28) * 2 * PI)]), 1); k.turned(IRON, ...c, [[0.12, 1], [0.05, 1.5]], 6); }

// The wings west and east of the cloister. No open photo shows their fronts, so they stay plain.
for (const [x0, x1, y0, y1, e0, e1, ridge, mid, hips] of [[58.6, 70.9, -16.6, 43.3, 15.6, 15.5, 18.8, 65, [6, 0]], [125.6, 144.4, -9.6, 45.5, 15.8, 17.6, 20.7, 135.2, [0, 5]]]) {
  for (const [f, p, q, h] of [[West(x0), -y1, -y0, e0], [East(x1), y0, y1, e1], [South(y0), x0, x1, e0], [North(y1), -x1, -x0, e0]]) { k.wall(PLAIN, f, p, q, FOOT, h, 0, []); k.mould(TRIM, f, p, q, [[0, h - 0.45], [0.35, h - 0.1], [0.35, h + 0.1]]); }
  const r = k.xyz, a = [x0 - 0.3, y0 - 0.3], b = [x1 + 0.3, y1 + 0.3], t = [r([mid, y0 + hips[0]], ridge), r([mid, y1 - hips[1]], ridge)], c = [r(a, e0), r([b[0], a[1]], e1), r(b, e1), r([a[0], b[1]], e0)]; s.quad(TILE, c[1], c[2], t[1], t[0]); s.quad(TILE, c[3], c[0], t[0], t[1]); s.tri(TILE, c[0], c[1], t[0]); s.tri(TILE, c[2], c[3], t[1]); k.bar(TILE, t[0], t[1], 0.34, 0.2);
}

k.settle(C);
console.log(k.count());
await put(k.save(), process.argv[2] ?? "lisbon-jeronimos-church.glb", {
  building: "r3258300", replaces: ["r11318402"], id: "jeronimos-church", name: "Jerónimos Monastery", at: spot(C), by: "ee02217", open: true,
  source: "https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/", license: "CC-BY-4.0", credit: "Direção-Geral do Território, LiDAR 2024",
  notes: "Drawn in site/scripts/art/lisbon-jeronimos-church.mjs. Walls, roofs and towers are measured from the 0.5 m laser scan of 2024, where the tower's cross stands about 47 m over the lawn. Windows, statues and tracery are read from open photos and are good to about half a meter. The wings beside the cloister are plain, because no open photo shows their fronts.",
});
