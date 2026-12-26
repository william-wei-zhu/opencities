// The tallest towers of central Warsaw, drawn in code and put on the map with a light far shape and a detailed near one.
// Outlines and the heights of roofs are from OpenStreetMap and GUGiK's surface model. Fronts, crowns and masts are read from openly licensed photos, listed with each tower.
// Run with: node site/scripts/art/warsaw-towers.mjs [keys], such as spire or q22. Outlines are in warsaw-towers.json, in meters from each tower's spot.
// draw(light) is called twice. With light, the kit leaves out thin parts, and a front keeps only its kind: glass, windows, stone piers or bands.
import { readFileSync, writeFileSync } from "node:fs";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { lightShape, packNear } from "../../../packages/opencities/src/builder/detail.mjs";
import { readGlb } from "../../../packages/opencities/src/builder/glb.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { bays, ccw, facing, far, inset, lerp, mix, out, storeys, tower, within } from "./tower-kit.mjs";
import { glb } from "./tools.mjs";

const { max, min, hypot, atan2, cos, sin, PI } = Math, TOWERS = {}, DATA = JSON.parse(readFileSync(new URL("warsaw-towers.json", import.meta.url), "utf8"));
const COMMONS = "All colors, the pattern of the fronts and small details are estimated from openly licensed photos on Wikimedia Commons.", LASER = "Roof heights are measured from GUGiK's surface model of April 2025.";
/** An outline from OpenStreetMap, in meters from the tower's own spot. */
const osm = (tower) => (id) => { const v = DATA[tower].parts[id]; return Array.from({ length: v.length / 2 }, (_, i) => [v[i * 2], v[i * 2 + 1]]).filter((p, i, r) => far(p, r[(i + 1) % r.length]) > 0.15); };
const either = (test, yes, no) => (a, b, h0, h1) => (test(a, b) ? yes : no)(a, b, h0, h1);
/** What the far view draws: corners and faces as they are, since `light` towers are already simple. Fronts keep their kind: glass, windows, stone (upright piers) or bands. */
function direct(t) {
  const at = new Map(), corners = [], groups = new Map();
  for (const [m, p] of t.s.sets) {
    const [name, color] = m.split(" "), key = `${color} ${{ glass: "glass", windows: "windows", stone: "stone", bands: "bands", lamp: "lit" }[name] ?? "plain"}`;
    for (let i = 0; i < p.length; i += 9) {
      const f = [0, 3, 6].map((k) => { const q = [p[i + k], p[i + k + 1], -p[i + k + 2]].map((v) => Math.round(v * 10)), id = q.join(); if (!at.has(id)) { at.set(id, corners.length); corners.push(q); } return at.get(id); });
      if (new Set(f).size === 3) groups.set(key, [...(groups.get(key) ?? []), ...f]);
    }
  }
  return { corners: corners.flatMap((c, i) => (i ? c.map((v, j) => v - corners[i - 1][j]) : c)), faces: [...groups].map(([k, f]) => [...k.split(" "), ...f]) };
}

// ---------- Varso Tower ----------
// Photos: commons.wikimedia.org/wiki/Category:Varso, mainly "Varso, July 2024", "09-05-2022 Warszawa Varso z PKiN, wierzchołek, 1", "Wschodnia elewacja wieżowca Varso Tower" and "Iglica varso nocą".
TOWERS.varso = { simplify: true, id: "varso-tower", name: "Varso Tower", building: "w693894333", spot: [52.228762, 21.000203], notes: "The outline, the floor levels of the roofs and the rings on the spire are from OpenStreetMap. The glass boxes of four floors, the louvers, the fins, the lattice of the spire, the ground floor, the lights and all colors are estimated from openly licensed photos on Wikimedia Commons.", draw(light) {
  const t = tower(310, light), GLASS = ["glass #2f5a80", "glass #386892", "glass #2a5072"], FRAME = "metal #2f3335", LINE = "metal #55606a", STONE = "metal #5d5953", STONE2 = "metal #514d48", LOUVER = "metal #a3a6a6", BEHIND = light ? "metal #7d8182" : "metal #4d5052", ROOF = "concrete #8f8d86", DECK = "concrete #a39a8c", RAIL = "paint #7fa3a8", MAST = "paint #c3c8cb", GREEN = "paint #55673a";
  // The three steps of the roof, and the floors in each block of four.
  const LOW = 177, MID = 205, HIGH = 230, TOP = 234, FOOT = 12.2, BLOCK = (LOW - FOOT) / 10, LEVELS = Array.from({ length: 14 }, (_, i) => FOOT + i * BLOCK);
  /** A front of glass boxes, four floors high, that stand out from a dark frame. `machines` gives heights with louvers instead of glass. */
  const front = (a, b, n, h0, h1, { machines = [], end = 0, panes = 3, gap = 0.9 } = {}) => {
    const cuts = [h0, ...LEVELS.filter((h) => h > h0 + 3 && h < h1 - 3), h1], boxes = bays(a, b, n, gap, end), face = out(a, b, 0.55);
    // The frame shows only between the boxes. Behind them it would count as wall, and a tower that is mostly wall loses its glass from far away. Long pieces keep the far view light.
    [[a, a], ...boxes, [b, b]].forEach(([p], i, l) => i && t.wall(FRAME, l[i - 1][1], p, h0, h1));
    for (const [p, q] of boxes) { const [u, v] = out(p, q, 0.55); t.wall(FRAME, p, u, h0, h1); t.wall(FRAME, v, q, h0, h1); }
    if (light) for (const [p, q] of boxes) { const w = out(p, q, 0.55), from = machines.length && h1 > 200 ? LEVELS.find((h) => h > machines[0][0] - 2) : h1; t.wall(GLASS[0], ...w, h0, from); t.wall(BEHIND, ...w, from, h1); }
    if (light) return cuts.slice(1, -1).forEach((h) => t.wall(FRAME, ...out(a, b, 0.75), h - 0.3, h + 0.3));
    cuts.forEach((h, i) => { const [lo, hi] = [max(h0, h - 0.28), min(h1, h + 0.28)]; t.wall(FRAME, a, b, lo, hi); if (i) t.flat(FRAME, [a, b, face[1], face[0]], lo); if (i + 1 < cuts.length) t.flat(FRAME, [a, b, face[1], face[0]], hi, true); });
    for (const [p, q] of boxes) for (let k = 0; k + 1 < cuts.length; k++) {
      const [lo, hi] = [cuts[k] + 0.28, cuts[k + 1] - 0.28], [u, v] = out(p, q, 0.55), closed = machines.some(([x, y]) => (lo + hi) / 2 > x && (lo + hi) / 2 < y);
      if (closed) { t.wall(BEHIND, u, v, lo, hi); t.louvers(LOUVER, u, v, lo, hi, { step: 0.55, wide: 0.28, by: 0.12 }); } else t.glazing(u, v, storeys(lo, hi, 4.1), { panes, glass: t.pick(GLASS), bars: LINE });
    }
  };
  /** One of the four stone-colored walls that hold the ends of the tower, with joints between its panels. */
  const fin = (a, b, h) => { t.slab(STONE, a, b, -0.5, 0.5, -1.5, h); const [p, q] = [a, b]; for (const k of LEVELS) if (k < h - 2) { for (const [u, v] of [[p, q], [q, p]]) { const w = out(u, v, 0.5); t.strip(STONE2, ...w, 0, 1, k - 0.06, k + 0.06, 0.03); } } };

  // The lower half, to the north: 177 m.
  const NE0 = [25.4, 15.4], N = [1.2, 34.2], N2 = [-0.6, 34.1], NW = [-34.3, 21.5], W = [-32, 14.9];
  front(NE0, N, 4, FOOT, LOW); front(N2, NW, 5, FOOT, LOW); front(NW, W, 1, FOOT, LOW, { panes: 3 });
  t.wall(STONE, N, N2, FOOT, LOW);
  const low = [NE0, N, N2, NW, W, [-23.6, 17.5], [-0.7, 25.9], [18, 11.6]];
  t.flat(DECK, low, LOW);
  // The middle, 205 m, stands back from it.
  const m0 = [18, 11.6], m1 = [-0.7, 25.85], m2 = [-23.5, 17.4];
  front(m0, m1, 3, LOW, MID, { panes: 4 }); front(m1, m2, 3, LOW, MID, { panes: 4 });
  t.flat(DECK, [m0, m1, m2, [-20.4, 10.2], [-4.2, -2.4], [0.4, -2.9], [21, 4.6]], MID);
  // The highest part is a V that opens to the north.
  const E0 = [31.2, -0.5], E1 = [28.9, 6.1], S0 = [-0.6, -12.6], S1 = [-5, -12.5], W0 = [-29.8, 6.6], in0 = [21.1, 4.2], in1 = [0.4, -3.5], in2 = [-4.3, -3.1], in3 = [-20.9, 9.8];
  const machines = { machines: [[193, 206], [215, 231]] };
  front(S0, E0, 5, FOOT, HIGH, machines); front(E0, E1, 1, FOOT, HIGH, { ...machines, panes: 3 }); front(W0, S1, 5, FOOT, HIGH, machines);
  t.wall(STONE, [-29.2, 7.2], W0, FOOT, HIGH);
  // Seen from the terrace, its inner walls are upright metal blades.
  for (const [a, b, n] of [[in0, in1, 3], [in2, in3, 3]]) { t.wall(FRAME, a, b, MID, HIGH); for (const [p, q] of bays(a, b, n, 0.7, 0.3)) { const w = out(p, q, 0.2); t.wall(BEHIND, ...w, MID + 3.4, HIGH - 1); t.louvers(LOUVER, ...w, MID + 3.4, HIGH - 1, { step: 0.7, wide: 0.4, by: 0.12 }); } }
  t.wall("glass #5f8790", in1, in2, MID, HIGH);
  t.flat(ROOF, [S0, E0, E1, in0, in1, in2, in3, W0, S1], HIGH);
  // Guard rails and planting on the terraces.
  for (const [a, b] of [[S0, E0], [E0, E1], [W0, S1], [in0, in1], [in2, in3]]) t.guard(RAIL, STONE, a, b, HIGH, TOP - 0.4, 4);
  for (const [a, b] of [[m0, m1], [m1, m2]]) t.guard(RAIL, LINE, a, b, MID, MID + 2, 4);
  for (const [a, b] of [[NE0, N], [N2, NW], [NW, W]]) t.guard(RAIL, LINE, a, b, LOW, LOW + 3.4, 4);
  for (const [a, b] of [[[10, 13.5], [1, 20.5]], [[-4, 21.5], [-14, 17.6]], [[13, 5], [4, 0.8]]]) t.slab(GREEN, a, b, -0.7, 0.7, MID, MID + 1.3, { under: false });
  // The four fins, and between them the lift shafts, set back behind dark beams.
  fin([21.3, 3.8], [29.2, 6.8], TOP); fin([18.1, 11.1], [26.4, 14.2], 209); fin([-20.4, 10.8], [-31, 6.8], TOP); fin([-23.6, 17.7], [-32.4, 14.5], 209);
  for (const [a, b] of [[[24.9, 5.6], [22.7, 11.8]], [[-26, 15.9], [-23.7, 9.8]]]) {
    t.glazing(a, b, storeys(FOOT, 201, 8.2), { panes: 6, glass: "glass #3a5a62", bars: LINE, wide: 0.12 });
    for (const h of storeys(FOOT, 201, 8.2)) t.slab(FRAME, a, b, 0, 1.1, h - 0.6, h + 0.6);
    t.wall(FRAME, a, b, 201, 208.6); t.wall(FRAME, b, a, MID, 208.6);
  }
  // The corner under the mast carries the ladder and its lights.
  t.wall("glass #54707c", S1, S0, FOOT, HIGH); for (const h of storeys(FOOT, HIGH, 4.1)) t.slab(LINE, S1, S0, 0, 0.35, h - 0.12, h + 0.12); t.bar("lamp #dfe5e8", [-2.8, -12.95], FOOT, [-2.8, -12.95], HIGH, 0.35);
  // The ground floor is glass, set back behind the frame.
  const hall = [[29, 0.2], [27.2, 5.4], [23, 11], [24, 15], [1, 32.4], [-32, 20.6], [-29.4, 14.6], [-27.4, 7], [-4.6, -10.6], [-0.8, -10.8]];
  hall.forEach((a, i) => { const b = hall[(i + 1) % hall.length]; t.glazing(a, b, [-1.5, 5.4, FOOT], { glass: "glass #4c6468", bars: FRAME, panes: Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2.4)) }); });
  t.flat(FRAME, [E0, E1, [26.4, 14.2], NE0, N, N2, NW, W, [-31, 6.8], S1, S0], FOOT, true);
  for (const [a, b, n] of [[NE0, N, 4], [N2, NW, 5], [S0, E0, 5], [W0, S1, 5]]) for (let i = 0; i <= n; i++) { const p = lerp(...out(a, b, -0.4), i / n); t.bar(STONE, p, -1.5, p, FOOT, 0.8); }

  // The mast: a lattice to 260 m, then a tube to 310 m, with rings that are lit from below at night.
  const C = [-3.2, -11.7];
  t.lattice(MAST, C, 3, HIGH - 1, 240, 2.5, 1.55, 3.6, 0.2, 0.9); t.lattice(MAST, C, 3, 240, 260, 1.55, 1.3, 3.3, 0.17, 0.9);
  t.turned(MAST, C, [[HIGH, 0.4], [259, 0.4], [260, 0.68], [274, 0.66], [274.5, 0.52], [294, 0.46], [294.5, 0.34], [309.4, 0.3], [310, 0.08]]);
  for (const [h, r, lamp] of [[240, 2.75], [250, 2.65], [260, 2.65], [274, 2.5, true], [294, 1.15, true]]) { t.turned(MAST, C, [[h - 0.1, r], [h + 0.45, r]], 20); t.turned(lamp ? "lamp #dfe6ea" : BEHIND, C, [[h - 0.16, r - 0.12], [h - 0.11, r - 0.12]], 20); }
  t.turned("lamp #dfe6ea", C, [[296, 0.42], [306, 0.37]], 8); t.turned("lamp #d8402c", C, [[307.6, 0.42], [308.4, 0.42]], 8);
  // The low hall west of the tower, and the thin roofs beside it.
  const old = osm("varso"), side = ccw(old("984842458")); side.forEach((a, i) => t.curtain(a, side[(i + 1) % side.length], -1.5, 11.4, { glass: ["glass #3f5666", "glass #4a6374"], pane: 1.8, floor: 4.3, base: 0, bar: "metal #3a434a", belt: 0.25 }));
  t.block("metal #3f474d", side, 11.4, 12, { top: "concrete #8a8983" }); for (const id of ["1429126522", "1429126523"]) { const r = old(id), foot = inset(r, 1.2); t.block("metal #3f474d", r, 11.5, 12, { under: true }); if (!light) for (const p of foot.filter((q, i) => foot.findIndex((o) => far(o, q) < 5) === i)) t.bar("metal #3a4147", p, -1.5, p, 11.5, 0.45); }
  return t;
} };

// ---------- Warsaw Spire ----------
// Photos: commons.wikimedia.org/wiki/Category:Warsaw_Spire
TOWERS.spire = { id: "warsaw-spire", name: "Warsaw Spire", building: "w256332339", notes: `The outline and the masts are from OpenStreetMap. ${LASER} How the tower narrows and widens is estimated from the surface model and photos. ${COMMONS}`, draw(light) {
  const t = tower(220, light), R = osm("spire"), ring = ccw(R("256332339")), GLASS = ["glass #35566a", "glass #3c6076", "glass #2f4d60"], CORE = ["glass #27414f", "glass #2d4a59"], BAND = "metal #c3c9c6", FRAME = "metal #56666d", DARK = "metal #34393d", FLOOR = 3.7;
  // How far the outline lies from the middle in every direction, smoothed over the small jogs.
  const reach = (k) => { const u = [cos(k), sin(k)]; let best = 0; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], d = [b[0] - a[0], b[1] - a[1]], c = u[0] * d[1] - u[1] * d[0]; if (Math.abs(c) < 1e-9) return; const l = (a[0] * d[1] - a[1] * d[0]) / c, s = (a[0] * u[1] - a[1] * u[0]) / c; if (l > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = max(best, l); }); return best; };
  const soft = (k) => { let n = 0; for (let i = -4; i <= 4; i++) n += reach(k + i * 0.06); return n / 9; };
  const grow = (h) => { const L = [[0, 1.03], [30, 1], [62, 0.985], [95, 1.005], [130, 1.055], [160, 1.11], [182, 1.155], [196, 1.185]]; for (let i = 1; i < L.length; i++) if (h <= L[i][0]) return mix(L[i - 1][1], L[i][1], (h - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L.at(-1)[1]; };
  const point = (deg, h, inner = 1) => { const k = (deg * PI) / 180, r = soft(k) * grow(h) * inner; return [r * cos(k), r * sin(k)]; }, DECK = 167;
  // Two curved shells of glass, east and west, that rise past the roof into points. Between them the tower itself shows, set back.
  const shell = (from, to, topFrom, topTo) => {
    const n = Math.round((to - from) / (light ? 17 : 5.5)), step = (to - from) / n, top = (d) => mix(topFrom, topTo, (d - from) / (to - from)), BELT = FLOOR * 3;
    for (let i = 0; i < n; i++) {
      const d0 = from + i * step, d1 = d0 + step, lift = min(top(d0), top(d1)), p = (u, h) => point(mix(d0, d1, u), h), wide = far(p(0, 90), p(1, 90));
      t.front(p, wide, 12, lift, { glass: GLASS, pane: 1.5, floor: FLOOR, base: 12, bar: FRAME, line: FRAME, belt: 0.14, every: 3, strong: BAND, strongHigh: 0.55, bend: light ? 9 : 3 });
      // The slanted rim, and the glass seen from behind above the roof.
      const [a, b, c, d] = [[p(0, lift), lift], [p(1, lift), lift], [p(1, top(d1)), top(d1)], [p(0, top(d0)), top(d0)]].map(([q, h]) => [q[0], h, -q[1]]);
      t.s.quad(GLASS[0], a, b, c, d); t.s.quad(FRAME, b, a, d, c);
      if (lift > DECK) t.wall(FRAME, p(1, lift), p(0, lift), DECK, lift);
      if (!light) t.s.bar(BAND, d, c, 0.35);
    }
    for (const [e, turn] of [[from, 1], [to, -1]]) { const cuts = [0, ...storeys(12, top(e), light ? 45 : BELT)]; for (let i = 0; i + 1 < cuts.length; i++) { const [h, k] = [cuts[i], cuts[i + 1]], o = [point(e, h), point(e, h, 0.92), point(e, k, 0.92), point(e, k)].map((q, j) => [q[0], j < 2 ? h : k, -q[1]]); if (turn > 0) t.s.quad(BAND, o[1], o[0], o[3], o[2]); else t.s.quad(BAND, ...o); } }
  };
  shell(-100, 55, 191, 167.5); shell(76, 226, 178, 167.5);
  for (const [a, b] of [[55, 76], [226, 260]]) { const n = light ? 1 : 4; for (let i = 0; i < n; i++) { const p = (u, h) => point(mix(a, b, (i + u) / n), h, 0.93); t.front(p, far(p(0, 90), p(1, 90)), 12, 171, { glass: CORE, pane: 1.5, floor: FLOOR, base: 12, bar: FRAME, line: "metal #75838a", belt: 0.35, bend: light ? 9 : 3 }); } }
  const rim = Array.from({ length: light ? 20 : 48 }, (_, i, l) => point((i * 360) / (light ? 20 : 48), DECK, 0.985));
  t.flat("concrete #77787a", rim, DECK);
  // The dark drum on the roof, its machines, and two masts.
  const drum = ccw(R("903361835")); drum.forEach((a, i) => { const b = drum[(i + 1) % drum.length]; t.wall(DARK, a, b, DECK, 181); t.louvers("metal #4a5156", a, b, DECK + 3, 180, { step: 0.9, wide: 0.4, by: 0.08 }); });
  t.roof(drum, 181, { roof: "concrete #6e7072", rim: DARK });
  t.plant(inset(drum, 5), 180, 187, DARK);
  for (const c of [[1, 20.2], [12.3, 16.2]]) { t.turned("metal #b9bfc1", c, [[180, 0.75], [200, 0.6], [219, 0.35], [220, 0.1]], 10); t.turned("lamp #d8402c", c, [[218.6, 0.5], [219.2, 0.5]], 8); }
  // The hall at the foot, taller than a floor, and the steel canopy like a ship's bow.
  const HALL = { glass: ["glass #7d7a63", "glass #6f7164"], pane: 2.4, floor: 6, bar: BAND, wideBar: 0.2, belt: 0.3 };
  const N = light ? 20 : 40; for (let i = 0; i < N; i++) { const p = (u, h) => point(((i + u) * 360) / N, h, 0.985); t.front(p, far(p(0, 0), p(1, 0)), -1.5, 12, HALL); }
  const dir = [cos((243 * PI) / 180), sin((243 * PI) / 180)], side = [-dir[1], dir[0]], q = (d, w, h) => [dir[0] * d + side[0] * w, h, -(dir[1] * d + side[1] * w)], STEEL = "metal #8f979b";
  const [A, B, C, D, E] = [q(25, 9, 9), q(25, -9, 9), q(43, -7.5, 17), q(43, 7.5, 17), q(38, 0, 8)];
  t.s.quad(STEEL, B, A, D, C); t.s.tri(STEEL, A, B, E); t.s.tri(STEEL, B, C, E); t.s.tri(STEEL, C, D, E); t.s.tri(STEEL, D, A, E);
  if (!light) for (const w of [-5, 5]) { t.s.bar("metal #b4babc", q(27, w, -1.5), q(33, w * 1.1, 11), 0.9); }
  return t;
} };

// ---------- Warsaw Trade Tower ----------
// Photos: commons.wikimedia.org/wiki/Category:Warsaw_Trade_Tower
TOWERS.wtt = { id: "warsaw-trade-tower", name: "Warsaw Trade Tower", building: "w239006640", notes: `Outlines and the mast are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(208, light), R = osm("wtt"), STONE = "concrete #c4ab99", PANE = ["glass #33424c", "glass #3a4b56", "glass #2c3942"], SILVER = "metal #a9afb1", FLOOR = 3.72, ROOF = "concrete #85827d";
  const stone = (a, b, h0, h1) => t.windows(a, b, h0, h1, { wall: STONE, far: "windows #c4ab99", glass: PANE, bay: 3.3, floor: FLOOR, base: 0.6, wide: 2.2, high: 2.35, sill: 0.8, two: 0.35, end: 0.7 });
  const curve = (a, b, h0, h1) => t.curtain(a, b, h0, h1, { glass: PANE, far: "bands #7e8a90", pane: 1.6, floor: FLOOR, base: 0.6, bar: "metal #59646a", line: "metal #98a1a4", belt: 1.25, wideBar: 0.08 });
  const crown = (a, b, h0, h1) => { t.wall(SILVER, a, b, h0, h1); if (light) return; for (let h = h0 + 1.8; h < h1 - 0.5; h += 1.8) t.strip("metal #868d90", a, b, 0, 1, h - 0.07, h + 0.07, 0.05); for (const h of [168.5, 172.5, 176.5]) if (facing(a, b)[0] < 0.2 && h > h0) t.strip("metal #33393c", a, b, 0, 1, h, h + 0.75, 0.08); };
  const flat = { roof: ROOF, rim: STONE };
  t.mass([
    { r: R("239006644"), h1: 31, f: stone, ...flat }, { r: R("239006651"), h1: 93, f: stone, ...flat }, { r: R("239006714"), h1: 93, f: stone, ...flat }, { r: R("239006649"), h1: 114, f: stone, ...flat }, { r: R("239006653"), h1: 144, f: stone, ...flat },
    ...["239006687", "239006703", "239006705"].map((id) => ({ r: R(id), h1: 26, f: stone, ...flat })),
    { r: R("239006660"), h1: 26, f: curve, roof: ROOF }, { r: R("239006694"), h1: 151, f: curve, roof: ROOF, deep: 0 }, { r: R("239006690"), h0: 151, h1: 161, f: curve, roof: ROOF }, { r: R("239006698"), h0: 151, h1: 184, f: (a, b, h0, h1) => { curve(a, b, h0, min(h1, 161)); crown(a, b, max(h0, 161), h1); }, roof: ROOF, rim: SILVER, deep: 5 },
  ]);
  t.plant([[-9, 2], [-4, 3], [2, -26], [-3, -27]], 178, 182);
  // The mast stands in front of the flat west wall, held by round platforms.
  const M = [-14.1, -23.2]; t.turned("metal #8d9497", M, [[137, 0.55], [186, 0.5]], 10); t.candy(M, 186, 208, 0.45, 6);
  for (const h of [146, 148.5, 151, 178, 180.5, 183]) t.slab("metal #7f8689", [-14.6, -13.4], [-10.4, -34.4], -0.2, 1.3, h - 0.15, h + 0.15);
  return t;
} };

// ---------- Warsaw Unit ----------
// Photos: commons.wikimedia.org/wiki/Category:Warsaw_Unit
TOWERS.unit = { id: "warsaw-unit", name: "Warsaw Unit", building: "w773852220", notes: `Outlines and roof heights are from OpenStreetMap. The height of the lower block is measured from GUGiK's surface model of April 2025. ${COMMONS}`, draw(light) {
  const t = tower(202, light), R = osm("unit"), FLOOR = 3.78, BLACK = "metal #24272c", ROOF = "concrete #7d7f80", FOOT = 38;
  const blue = { glass: ["glass #56879f", "glass #6092aa", "glass #4d7b93"], pane: 1.45, floor: FLOOR, base: FOOT, bar: "metal #7f9aa6", line: "metal #a9bcc4", belt: 0.32, wideBar: 0.06, split: 12 }, dark = { ...blue, glass: ["glass #22313b", "glass #2a3b46"], bar: "metal #36424a", line: "metal #4d5a62", far: "glass #27363f" };
  // The front is long flat sheets of pale glass. The short returns between them are dark, so they read as shadows from top to bottom.
  const skin = (a, b, h0, h1) => t.curtain(a, b, h0, h1, far(a, b) < 6.6 ? dark : blue);
  const black = (a, b, h0, h1) => { t.wall(BLACK, a, b, h0, h1); t.louvers("metal #3a3e44", a, b, h0 + 0.5, h1 - 0.6, { step: 0.9, wide: 0.42, by: 0.1 }); if (!light) for (const f of [0.33, 0.66]) t.strip("metal #15171a", a, b, 0, 1, mix(h0, h1, f) - 0.15, mix(h0, h1, f) + 0.15, 0.14); };
  const foot = (a, b, h0, h1) => { if (Math.abs(facing(a, b)[0]) > 0.6 && far(a, b) > 8) { t.wall("metal #87929a", a, b, h0, h1); if (!light) for (let i = 1; i < far(a, b) / 1.5; i++) for (let h = h0 + 9.5, k = 0; h < h1 - 1; h += 1.5, k++) if (t.chance() < 0.34) { const w = far(a, b); t.strip(t.pick(["metal #a2adb4", "metal #6f7a82"]), a, b, ((i - 1) * 1.5 + 0.1) / w, (i * 1.5 - 0.1) / w, h, h + 1.35, 0.05); } } else t.curtain(a, b, h0, h1, { ...blue, glass: ["glass #3d5665", "glass #46616f"], base: 0, floor: 4.75, belt: 0.5, line: "metal #5c686f" }); };
  t.mass([
    { r: R("1331418106"), h0: -1.5, h1: FOOT, f: foot, roof: ROOF }, { r: R("1331418095"), h0: -1.5, h1: FOOT, f: foot, roof: ROOF }, { r: R("1331418098"), h0: -1.5, h1: FOOT, f: foot, roof: ROOF },
    { r: R("1331418092"), h0: FOOT, h1: 168.8, f: skin, roof: ROOF, deep: 0 }, { r: R("1331418091"), h0: 168.8, h1: 177.8, f: skin, roof: ROOF, deep: 0 }, { r: R("1331418090"), h0: 177.8, h1: 180, f: skin, roof: ROOF, rim: "metal #a9bcc4", under: "metal #8a979d" },
    { r: R("1331418087"), h0: 179, h1: 187, f: black, roof: ROOF, rim: BLACK }, { r: R("1331418088"), h0: 179, h1: 202, f: black, roof: ROOF, rim: BLACK, deep: 2 },
  ]);
  return t;
} };

// ---------- Q22 ----------
// Photos: commons.wikimedia.org/wiki/Category:Q22
TOWERS.q22 = { id: "q22", name: "Q22", building: "w389796182", notes: `The outline at the ground and the mast are from OpenStreetMap. The outline at the top, the slanted corner and the sloping roof of the lower block are measured from GUGiK's surface model of April 2025. ${COMMONS}`, draw(light) {
  const t = tower(195, light), R = osm("q22"), FLOOR = 3.62, CROWN = 145, TOP = 156.5, DARK = "metal #3d4144", ROOF = "concrete #77787a";
  const style = { glass: ["glass #2c4a62", "glass #335470", "glass #274258", "glass #3b5d78"], pane: 1.5, floor: FLOOR, base: 0, bar: "metal #33434f", line: "metal #4a5a66", belt: 0.28, wideBar: 0.07, split: 9 };
  // One corner is cut by slanted facets: the outline at the ground turns into the one at the top.
  const low = [[-16.1, 32.9], [-5.8, -0.3], [12.6, -10.4], [16.9, -1.3], [21.6, 8.8], [11.1, 49.9]], high = [[-17.3, 32.8], [-8.8, 1], [7, -7], [13.6, 4.8], [19, 18.8], [10.9, 50.3]], ringAt = (h) => low.map((p, i) => lerp(p, high[i], max(0, h) / TOP));
  low.forEach((_, i) => {
    const j = (i + 1) % low.length, p = (u, h) => { const r = ringAt(h); return lerp(r[i], r[j], u); }, wide = far(p(0, 80), p(1, 80));
    t.front(p, wide, -1.5, CROWN, style);
    t.front(p, wide, CROWN, TOP, { glass: [DARK], far: DARK, pane: 0.75, floor: 5.75, base: CROWN, bar: "metal #565b5f", line: "metal #2b2e30", belt: 0.2, wideBar: 0.22 });
  });
  const top = ringAt(TOP), glassTop = [top[4], top[5]];
  t.roof(ringAt(TOP), TOP, { roof: ROOF, rim: DARK, deep: 1.4 });
  t.plant([[-7, 20], [4, 25], [9, 11], [-1, 5]], TOP - 1.4, 160, DARK);
  // The lattice box that holds the mast.
  const c = [6.5, 10.5]; for (const [x, y] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) t.bar("metal #4b5054", [c[0] + x, c[1] + y], 155, [c[0] + x, c[1] + y], x + y > 0 ? 172 : 169, 0.3);
  if (!light) for (let k = 0; k < 6; k++) for (const [p, q] of [[[-1.1, -1.1], [1.1, -1.1]], [[1.1, -1.1], [1.1, 1.1]], [[1.1, 1.1], [-1.1, 1.1]], [[-1.1, 1.1], [-1.1, -1.1]]]) { const h = 157 + k * 2, [u, v] = k % 2 ? [p, q] : [q, p]; t.bar("metal #4b5054", [c[0] + u[0], c[1] + u[1]], h, [c[0] + v[0], c[1] + v[1]], h + 2, 0.13); t.bar("metal #4b5054", [c[0] + p[0], c[1] + p[1]], h, [c[0] + q[0], c[1] + q[1]], h, 0.13); }
  t.candy(c, 169, 195, 0.35, 7); if (light) t.turned("metal #4b5054", c, [[156, 0.9], [169, 0.9]], 5);
  // The lower block ends in a glass roof that slopes to the south.
  const block = ccw(R("389796174")), slope = (p) => mix(54, 68, min(1, max(0, (p[1] + 41) / 41)));
  block.forEach((a, i) => { const b = block[(i + 1) % block.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (within(m, low)) return; t.curtain(a, b, -1.5, 54, style); });
  t.sloped("metal #35424c", style.glass[0], block, 54, slope);
  if (!light) for (let i = 0; i <= 12; i++) { const y = mix(-40, -4, i / 12), x0 = mix(2.5, -5, i / 12) + 1, x1 = mix(32, 23, i / 12) - 1; t.bar("metal #6b7780", [x0, y], slope([x0, y]) + 0.1, [x1, y + 7 * 0], slope([x1, y]) + 0.1, 0.18); }
  return t;
} };

// ---------- Rondo 1 ----------
// Photos: commons.wikimedia.org/wiki/Category:Rondo_1
TOWERS.rondo = { id: "rondo-1", name: "Rondo 1", building: "w30621990", notes: `Outlines are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(192, light), R = osm("rondo"), FLOOR = 3.75, WHITE = "metal #cfd4d5", ROOF = "concrete #83857f";
  const teal = { glass: ["glass #40738a", "glass #4b7f95", "glass #386679", "glass #5a8c9f"], pane: 1.5, floor: FLOOR, base: 0.5, bar: "metal #6c8893", line: "metal #a3b5bb", belt: 0.4, wideBar: 0.07, split: 10 }, round = { ...teal, line: "metal #ccd4d6", belt: 0.75 };
  const glass = (a, b, h0, h1) => t.curtain(a, b, h0, h1, teal);
  // Walls of white metal close the steps of the south side.
  const metal = (a, b, h0, h1) => { t.wall(WHITE, a, b, h0, h1); if (!light) for (let h = Math.ceil(h0 / 1.25) * 1.25; h < h1; h += 1.25) t.strip("metal #9aa2a5", a, b, 0, 1, h - 0.05, h + 0.05, 0.04); };
  const west = (a, b) => facing(a, b)[0] < -0.85, steps = either(west, metal, glass);
  // The north end is round. Its last floors are closed with silver blades.
  const main = (a, b, h0, h1) => { const curved = far(a, b) < 2.6 && a[1] > 3; t.curtain(a, b, h0, min(h1, 147), curved ? round : teal); if (h1 > 147) { if (curved) { t.wall("metal #bcc3c6", a, b, max(h0, 147), h1); t.louvers("metal #8f989c", a, b, 147.5, h1 - 0.3, { step: 0.7, wide: 0.2, by: 0.06 }); } else t.curtain(a, b, max(h0, 147), h1, teal); } };
  const o = { roof: ROOF, rim: "metal #a3b5bb" };
  t.mass([
    { r: R("234881014"), h1: 154.5, f: main, ...o, deep: 1.5 }, { r: R("234881020"), h1: 158, f: steps, ...o }, { r: R("234881021"), h1: 147, f: glass, ...o }, { r: R("234881016"), h1: 117, f: glass, ...o }, { r: R("234881022"), h1: 117, f: steps, ...o }, { r: R("234881017"), h1: 84, f: glass, ...o }, { r: R("234881024"), h1: 72, f: steps, ...o }, { r: R("234881019"), h1: 29, f: glass, ...o }, { r: R("234881018"), h1: 21, f: glass, ...o }, { r: R("982243258"), h1: 21, f: glass, ...o }, { r: R("982243255"), h1: 24, f: glass, ...o }, { r: R("982243253"), h0: 24, h1: 33, f: glass, ...o },
  ]);
  // The white slab beside the lifts stands free of the glass and rises above it.
  const slab = ccw(R("234881023")); t.block(WHITE, slab, 0, 160.5); if (!light) slab.forEach((a, i) => { const b = slab[(i + 1) % slab.length]; for (let h = 1.25; h < 160; h += 1.25) t.strip("metal #9aa2a5", a, b, 0, 1, h - 0.05, h + 0.05, 0.04); });
  // Upright fins at the ends of the round front.
  for (const p of [[-1.8, 17.1], [-5.9, 14.7]]) t.bar(WHITE, p, 0, p, 157.5, 0.7);
  t.plant([[-5, 4], [4, 7], [9, -8], [0, -11]], 153, 161, "metal #8b9194"); t.plant([[4, -14], [9.5, -12], [18, -36], [12.5, -38]], 153, 157, "metal #8b9194");
  t.turned("metal #8b9194", [3, -2], [[161, 0.7], [170, 0.55]], 8); t.candy([3, -2], 170, 192, 0.45, 6);
  return t;
} };

// ---------- Skyliner ----------
// Photos: commons.wikimedia.org/wiki/Category:Skyliner_(Warsaw)
TOWERS.skyliner = { id: "skyliner-warsaw", name: "Skyliner", building: "w770821048", notes: `Outlines are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(191, light), R = osm("skyliner"), FLOOR = 3.72, FOOT = 23, BLACK = "metal #1f2327", GREY = "concrete #9b9da0";
  const blue = { glass: ["glass #2f4f6b", "glass #365a78", "glass #29455e"], pane: 1.5, floor: FLOOR, base: 1.8, bar: "metal #3c4d5b", line: "metal #5f7382", belt: 0.35, wideBar: 0.07, split: 11 };
  // The roof is one slanted plane with a bend: high in the northwest, low in the south.
  const top = [[[-28.3, 26.2], 177], [[-19.5, 11.8], 167], [[-12, -7.5], 155], [[-4.5, -26.9], 151], [[-2.2, -26.2], 150.5], [[23.3, -18.9], 150], [[8.8, 21.9], 165], [[3, 31], 170.5], [[0.9, 34.3], 171.5], [[-8.6, 31.7], 174]], ring = top.map(([p]) => p), LOW = 85.5, HIGH = 88;
  const thin = inset(ring, 0.8);
  top.forEach(([a, ha], i) => { const [b, hb] = top[(i + 1) % top.length], k = (i + 1) % top.length; t.curtain(a, b, FOOT, LOW, blue); t.wall(BLACK, thin[i], thin[k], LOW, HIGH); t.raked(a, b, HIGH, ha, hb, blue); });
  t.flat(BLACK, ring, LOW); t.flat(BLACK, ring, HIGH, true); t.flat(BLACK, ring, FOOT, true);
  const high = (p) => top.reduce((m, [q, h]) => (far(p, q) < m[0] ? [far(p, q), h] : m), [1e9, 0])[1] - 1.2;
  t.sloped("concrete #4d5256", null, ring, 0, high);
  if (!light) top.forEach(([a, ha], i) => { const [b, hb] = top[(i + 1) % top.length]; t.s.quad(BLACK, [b[0], hb - 1.2, -b[1]], [a[0], ha - 1.2, -a[1]], [a[0], ha, -a[1]], [b[0], hb, -b[1]]); });
  // The dark lift house, the gray pillar from the ground to the top, and the tall glass screen behind it.
  t.sloped(BLACK, BLACK, [[-13, 21.5], [-5, 24], [-1.2, 13.5], [-9.2, 11]], 158, (p) => (p[1] > 17 ? 183 : 178));
  t.block(GREY, R("1330278488"), 0, 192);
  const S = [[-6.2, 28.3], [-5.4, 31.5], [8.4, 13], [4, 11.4]], lift = (p) => (p[1] > 20 ? 191 : 179);
  const [n0, n1, s1, s0] = S, pale = { glass: ["glass #6d95a5", "glass #7ba2b0"], pane: 1.6, floor: 2.6, bar: "metal #aab5b9", line: "metal #aab5b9", belt: 0.12 };
  t.raked(s1, n1, 160, 179, 191, pale); t.raked(n0, s0, 160, 191, 179, pale); t.curtain(s0, s1, 156, 179, pale);
  t.sloped("metal #b9c0c3", null, S, 0, lift);
  // The low part and the dark pillars around the entrance.
  const hall = { ...blue, glass: ["glass #33474f", "glass #3d525a"], floor: 5.6, base: 0.6, pane: 2, line: "metal #30373b", bar: "metal #30373b" }, low = (a, b, h0, h1) => t.curtain(a, b, h0, h1, hall);
  t.mass([{ r: R("1330278491"), h0: -1.5, h1: FOOT, f: low, roof: "concrete #6f7376" }, { r: R("1330278490"), h0: -1.5, h1: FOOT, f: low, roof: "concrete #6f7376" }]);
  for (const id of ["1330278492", "1330278493", "1330278494", "1330278495", "1330278496", "1330278497", "1330278498", "1330278499", "1330278500", "1330278501"]) t.block(BLACK, R(id), -1.5, FOOT);
  return t;
} };

// ---------- The Bridge ----------
// Photos: commons.wikimedia.org/wiki/Category:The_Bridge_(Warsaw)
TOWERS.bridge = { id: "the-bridge-warsaw", name: "The Bridge", building: "w1149651966", spot: [52.233191, 20.983538], notes: `The outline at the ground is from OpenStreetMap. The lower southeast strip and the full corner at the top are measured from GUGiK's surface model of April 2025. The slanted folds are estimated from photos. ${COMMONS}`, draw(light) {
  const t = tower(174, light), FLOOR = 3.78, BLACK = "metal #22262b", EDGE = "metal #1b2026", ROOF = "concrete #74777a", TOP = 174.5, LOW = 154, SIDE = 168;
  const blue = { glass: ["glass #34597c", "glass #3d668b", "glass #2d4f70"], pane: 1.45, floor: FLOOR, base: 0.4, bar: "metal #46607a", line: "metal #7f9ab0", belt: 0.32, wideBar: 0.07, split: 10 }, dark = { ...blue, glass: ["glass #1d2f42", "glass #223649"], bar: "metal #2b3a48", line: "metal #3a4c5c" };
  // The northwest corner is whole at the top. Below the middle it turns into a slanted facet that grows toward the ground.
  const C = [-21.3, 13.3], A = [-20.2, 8.7], B = [-13.2, 15.5], FOLD = 82, slide = (p) => (h) => (h >= FOLD ? C : lerp(p, C, max(0, h) / FOLD)), west = slide(A), north = slide(B), NE = [9.4, 21.6], SW = [-9.6, -33], SE = [15.3, -25.4], E = [15.6, -2];
  const lean = (p, q, wide, h0, h1, y) => t.front((u, h) => lerp(p(h), q(h), u), wide, h0, h1, { bend: light ? 12 : 4, ...y }), still = (p) => () => p;
  for (const [h0, h1] of [[-1.5, FOLD], [FOLD, TOP]]) { lean(still(NE), north, 30, h0, h1, blue); lean(west, still(SW), 46, h0, h1, blue); }
  lean(north, west, 6, -1.5, FOLD, { ...blue, split: 0 });
  // A second layer of glass on the west front, with a slanted dark edge.
  const share = (h) => (h < 100 ? mix(0.53, 0.36, max(0, h - 18) / 82) : mix(0.36, 0.58, (h - 100) / 68)), [P, Q] = out(C, SW, 1.7), inner = (h) => lerp(C, SW, share(h)), outer = (h) => lerp(P, Q, share(h));
  for (const [h0, h1] of [[18, 100], [100, SIDE]]) { lean(outer, still(Q), 26, h0, h1, { ...blue, base: 0.4 }); lean(inner, outer, 1.7, h0, h1, { ...dark, glass: ["glass #131a21"], split: 0, far: "metal #1b2026" }); }
  t.flat(EDGE, [inner(18), outer(18), Q, SW], 18, true); t.flat(ROOF, [inner(SIDE), outer(SIDE), Q, SW], SIDE); t.curtain(Q, SW, 18, SIDE, blue);
  // The south front, the lower strip in the southeast, and the black box above it.
  t.curtain(SW, SE, -1.5, LOW, blue); const K = lerp(SW, SE, 0.3); t.curtain(SW, K, LOW, TOP, blue);
  for (const [a, b] of [[K, SE], [SE, E]]) { t.wall(BLACK, a, b, LOW - 1, TOP); t.louvers("metal #343a41", a, b, LOW, TOP - 0.4, { step: 1.2, wide: 0.25, by: 0.1 }); }
  const s1 = [24.1, -22.8], s2 = [18.5, -1.4]; t.curtain(SE, s1, -1.5, LOW, blue); t.curtain(s1, s2, -1.5, LOW, blue); t.curtain(s2, E, -1.5, LOW, dark); t.roof([SE, s1, s2, E], LOW, { roof: ROOF, rim: BLACK });
  const D = lerp(E, NE, 0.2); t.curtain(E, D, -1.5, TOP, dark); t.curtain(D, NE, -1.5, TOP, blue);
  // Dark lines along the folds.
  if (!light) for (const [a, b, u0, h0, u1, h1] of [[E, NE, 0.24, 172, 0.8, 40], [NE, C, 0.62, 174, 0.995, 84]]) { const [p, q] = out(a, b, 0.05); t.bar(EDGE, lerp(p, q, u0), h0, lerp(p, q, u1), h1, 0.35); }
  t.roof([C, SW, SE, E, NE], TOP, { roof: ROOF, rim: BLACK, deep: 1.5 });
  return t;
} };

// ---------- LIM Center ----------
// Photos: commons.wikimedia.org/wiki/Category:LIM_Center
TOWERS.lim = { id: "lim-center", name: "LIM Center", building: "w25742823", notes: `Outlines are from OpenStreetMap. The heights of the low part and of the mast, 183 m, are measured from GUGiK's surface model of April 2025. ${COMMONS}`, draw(light) {
  const t = tower(170, light), R = osm("lim"), PALE = "concrete #b4b4ae", STONE = "concrete #bdb8ab", BLACK = "metal #20262a", ROOF = "concrete #8d8b85", TOP = 140;
  const green = { glass: ["glass #42594f", "glass #4b6357", "glass #3a5048", "glass #576a58"], pane: 1.55, floor: 3.2, base: 0.4, bar: "metal #2e3a36", line: "metal #2e3a36", belt: 0.3, wideBar: 0.13, split: 7 };
  // Four wide fronts of green glass. The corners are cut out and covered with pale panels.
  const ring = ccw(R("226315284"));
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], w = far(a, b);
    if (w < 6) { t.wall(PALE, a, b, 16, TOP); if (!light) for (let h = 19.2; h < TOP; h += 3.2) t.strip("concrete #96968f", a, b, 0, 1, h - 0.05, h + 0.05, 0.03); return; }
    t.wall(BLACK, a, b, 16, 21); t.curtain(a, b, 21, 72, green); t.wall(BLACK, a, b, 72, 77); t.curtain(a, b, 77, 134.6, green); t.wall(BLACK, a, b, 134.6, TOP);
  });
  t.roof(ring, TOP, { roof: ROOF, rim: PALE, deep: 1.2 });
  t.plant([[36, 24], [50, 29], [55, 15], [41, 10]], 138.8, 142.4);
  // The mast: a tapering lattice in red and white.
  const M = [44, 15.5]; for (let i = 0; i < 7; i++) t.lattice(i % 2 ? "paint #dcdcd8" : "paint #b5402f", M, 4, 142 + i * 4, 146 + i * 4, mix(2, 0.6, i / 7), mix(2, 0.6, (i + 1) / 7), 2, 0.18);
  if (!light) for (const h of [154, 162]) t.turned("metal #a9a9a5", M, [[h, 1.9], [h + 0.25, 1.9]], 10);
  t.candy(M, 170, 183, 0.3, 4);
  // The low part: a glass floor in the shade, then bands of stone and glass around the whole block.
  const wide = ccw(R("25742823")), foot = ccw(R("226315282")), hall = { glass: ["glass #4b5a56", "glass #56655f"], pane: 2.4, floor: 3.5, base: -1, bar: "metal #4c5250", belt: 0.25 }, band = { ...hall, glass: ["glass #3d6b62", "glass #487a6f"], floor: 4, base: 9 };
  foot.forEach((a, i) => t.curtain(a, foot[(i + 1) % foot.length], -2, 5.5, hall));
  wide.forEach((a, i) => { const b = wide[(i + 1) % wide.length]; t.wall(STONE, a, b, 5.5, 9); t.curtain(a, b, 9, 12.6, band); t.wall(STONE, a, b, 12.6, 17); const n = Math.floor(far(a, b) / 7); if (!light) for (let k = 1; k < n; k++) { const [p, q] = out(a, b, -0.8); t.bar(STONE, lerp(p, q, k / n), -2, lerp(p, q, k / n), 5.5, 0.8); } });
  t.flat("concrete #8f8c84", wide, 5.5, true);
  // The black upper floors around a yard.
  const outer = [[-65.6, 14.4], [-48.2, -37.4], [22, -13.5], [4.5, 38.6]], yard = [[-28.4, 15], [-18.2, -16.6], [2.4, -9.5], [-9.5, 21.3]], north = [[-72.5, 19.2], [-50.1, -45.7], [1.6, -27.8], [-3, 43.5]];
  t.around(ROOF, north, outer, 17); t.flat(ROOF, [[1.6, -27.8], [93.6, 4], [71.2, 68.9], [65.2, 66.8], [-3, 43.5], [4.5, 38.6], [22, -13.5]], 17); t.around(ROOF, outer, yard, 23);
  outer.forEach((a, i) => { const b = outer[(i + 1) % 4]; t.wall(BLACK, a, b, 17, 23); if (!light) t.strip("glass #2e3f3f", a, b, 0.02, 0.98, 18.4, 20.6, 0.05); });
  yard.forEach((a, i) => t.curtain(yard[(i + 1) % 4], a, 8, 23, { ...hall, floor: 3.7, base: 8 })); t.flat("concrete #a09c92", yard, 8);
  return t;
} };

// ---------- Warsaw Financial Center ----------
// Photos: commons.wikimedia.org/wiki/Category:Warsaw_Financial_Center
TOWERS.wfc = { id: "warsaw-financial-center", name: "Warsaw Financial Center", building: "w30621656", notes: `Outlines are from OpenStreetMap. ${LASER} The mast's place was worked out from two photos. ${COMMONS}`, draw(light) {
  const t = tower(166, light), R = osm("wfc"), STONE = "concrete #b9b0a9", FLOOR = 3.82, FOOT = 30, ROOF = "concrete #87857f", PANE = ["glass #26383d", "glass #2d4146", "glass #213136"], PALE = "metal #aebfbb";
  const grid = (a, b, h0, h1) => { t.windows(a, b, h0, h1, { wall: STONE, far: "windows #b9b0a9", glass: PANE, bay: 3.05, floor: FLOOR, base: 29.6, wide: 2.15, high: 2.5, sill: 0.75, two: 0.3, end: 0.5 }); if (!light) for (let h = FOOT + FLOOR; h < h1 - 1; h += FLOOR) if (h > h0) t.strip("concrete #9fb0ab", a, b, 0, 1, h - 0.3, h + 0.25, 0.03); };
  const ribbon = (a, b, h0, h1) => t.curtain(a, b, h0, h1, { glass: PANE, far: "bands #aebfbb", pane: 1.5, floor: FLOOR, base: 30.4, bar: "metal #3e4c4e", line: PALE, belt: 1.55, wideBar: 0.07, split: 9 });
  const base = (a, b, h0, h1) => { t.wall(STONE, a, b, h0, 6); t.curtain(a, b, 6, 26.5, { glass: ["glass #7fa19f", "glass #8aaaa7", "glass #759795"], pane: 3, floor: 5.1, base: 6, bar: "metal #a9b7b3", line: STONE, belt: 0.55, wideBar: 0.14 }); t.wall(STONE, a, b, 26.5, h1); if (!light && far(a, b) > 8) for (const u of [0, 1]) t.strip(STONE, a, b, u ? 1 - 4 / far(a, b) : 0, u ? 1 : 4 / far(a, b), 6, 26.5, 0.09); };
  const front = ccw(R("235880566"));
  t.mass([{ r: R("30621656"), h0: -1.5, h1: FOOT, f: base, roof: ROOF, rim: STONE }, { r: R("235880567"), h0: FOOT, h1: 144, f: grid, roof: ROOF, rim: STONE, deep: 1.2 }, { r: front, h0: FOOT, h1: 131, f: ribbon, roof: ROOF, rim: PALE }]);
  // A light roof on posts above the front's last terrace, and short sunshades at its west end.
  const [a, b, c] = [[-20.3, -25.3], [29.5, -8.9], [20.7, 15.9]];
  for (const [p, q] of [[a, b], [b, c]]) { t.slab("metal #a2a7a6", p, q, -3.2, 1.2, 133.2, 133.8); if (!light) for (let i = 0; i <= 12; i++) t.bar("metal #a2a7a6", lerp(p, q, i / 12), 131, lerp(p, q, i / 12), 133.2, 0.25); }
  if (!light) for (let h = 45; h < 130; h += FLOOR * 4) t.slab("metal #8e9694", a, lerp(a, b, 0.09), 0, 1.3, h, h + 0.4);
  // The dark round machine house and the mast.
  const dir = [0.947, 0.322], oval = Array.from({ length: light ? 10 : 24 }, (_, i, l) => { const k = (i / (light ? 10 : 24)) * 2 * PI, x = 14 * cos(k), y = 5.2 * sin(k); return [-4.7 + dir[0] * x - dir[1] * y, 0.2 + dir[1] * x + dir[0] * y]; });
  t.plant(oval, 142.8, 150.5, "metal #2d3134"); t.candy([-24, 3.2], 143, 166, 0.35, 7);
  return t;
} };

// ---------- InterContinental ----------
// Photos: commons.wikimedia.org/wiki/Category:InterContinental_Warszawa
TOWERS.inter = { id: "intercontinental-warsaw", name: "InterContinental Warsaw", building: "w30611691", notes: `Outlines are from OpenStreetMap. ${LASER} The size of the opening under the tower is estimated from photos. ${COMMONS}`, draw(light) {
  const t = tower(164, light), R = osm("inter"), MINT = "metal #a7bcb5", LINE = "metal #8ea39d", ROOF = "concrete #8b8f8c", PANE = ["glass #2b3d40", "glass #334649", "glass #3e5356"], UNDER = 70, TOP = 153.5;
  const [NW, SW, SE, NE] = [[-24, 16.7], [-12.6, -13.3], [18.6, -2.8], [8, 28.2]], CUT = [-10.3, 21.7];
  const hotel = (a, b, h0, h1) => { t.windows(a, b, h0, h1, { wall: MINT, far: "windows #a7bcb5", glass: PANE, bay: 3.5, floor: 3.2, base: 1.2, wide: 2.5, high: 1.45, sill: 1, two: 0.12, end: 0.8 }); if (!light) for (let h = 1.2 + 3.2 * Math.ceil((h0 - 1.2) / 3.2); h < h1; h += 3.2) t.strip(LINE, a, b, 0, 1, h - 0.05, h + 0.05, 0.03); };
  const upper = [NW, SW, SE, NE];
  upper.forEach((a, i) => { const b = upper[(i + 1) % 4]; t.wall(MINT, a, b, UNDER, 73.6); if (!light) t.louvers("metal #74857f", a, b, 71.2, 72.8, { step: 0.7, wide: 0.35, by: 0.04 }); hotel(a, b, 73.6, 141); t.curtain(a, b, 141, 151.6, { glass: ["glass #3a565c", "glass #456369"], pane: 3.5, floor: 5.3, base: 141, bar: MINT, line: MINT, belt: 0.5, wideBar: 0.4 }); t.wall(MINT, a, b, 151.6, TOP); });
  t.roof(upper, TOP, { roof: ROOF, rim: MINT });
  // Below, half of the tower is missing: a slanted wall runs from corner to corner, and one slim leg carries the rest.
  hotel(NW, SW, 19, UNDER); hotel(SW, SE, 19, UNDER); hotel(CUT, NW, 19, UNDER);
  t.wall("metal #8c9a96", SE, CUT, 19, UNDER); if (!light) { for (let h = 23.6; h < UNDER; h += 3.2) t.strip("metal #75837f", SE, CUT, 0, 1, h - 0.06, h + 0.06, 0.04); }
  t.flat("concrete #aaa391", [SE, NE, CUT], UNDER, true);
  if (!light) for (let k = 1; k < 9; k++) { const p = lerp(CUT, NE, k / 9), q = lerp(SE, NE, k / 9); t.bar("concrete #8a8474", p, UNDER - 0.05, q, UNDER - 0.05, 0.22); t.bar("concrete #8a8474", p, UNDER - 0.05, lerp(CUT, SE, k / 9), UNDER - 0.05, 0.22); }
  const legS = lerp(NE, SE, 0.13), legW = lerp(NE, NW, 0.12), leg = [NE, legW, [legW[0] + legS[0] - NE[0], legW[1] + legS[1] - NE[1]], legS]; t.block(MINT, leg, 19, UNDER); if (!light) leg.forEach((a, i) => { for (let h = 23.6; h < UNDER; h += 3.2) t.strip(LINE, ccw(leg)[i], ccw(leg)[(i + 1) % 4], 0, 1, h - 0.05, h + 0.05, 0.03); });
  // The thin wall that cuts across the roof and rises above it.
  t.plant([[-16.6, 7.9], [-13.4, -3.6], [6.6, 3], [-2, 12.8]], 152.6, 157.5, "metal #8d9995");
  const [p, q] = [[-3.8, 15], [17.8, -5]], [p2, q2] = out(p, q, 0.7); t.sloped(MINT, MINT, [p, p2, q2, q], TOP - 1, (c) => (c[1] > 5 ? 164 : 161.5));
  // The low part.
  const low = ccw(R("30611691")), hall = { glass: ["glass #48686b", "glass #547477", "glass #3e5c5f"], pane: 2.2, floor: 5, base: 0.6, bar: "metal #93a29d", line: MINT, belt: 0.7, wideBar: 0.14 }, F = (a, b, h0, h1) => { t.curtain(a, b, h0, h1 - 3, hall); t.wall(MINT, a, b, h1 - 3, h1); };
  t.mass([{ r: low, h0: -1.5, h1: 20.5, f: F, roof: ROOF, rim: MINT }, { r: [[-18.6, -25.6], [21.5, -11], [18.9, -3.6], [-12.9, -14.4], [-22.2, -14.8]], h0: 20.4, h1: 25, f: (a, b, h0, h1) => t.wall(MINT, a, b, h0, h1), roof: ROOF, rim: MINT }]);
  return t;
} };

// ---------- Cosmopolitan ----------
// Photos: commons.wikimedia.org/wiki/Category:Cosmopolitan_Twarda_2/4
TOWERS.cosmo = { id: "cosmopolitan-warsaw", name: "Cosmopolitan Twarda 2/4", building: "w367491791", notes: `Outlines and the height of the overhang are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(160, light), R = osm("cosmo"), FLOOR = 3.42, BLACK = "metal #1d2226", ROOF = "concrete #6d7173", CROWN = 146, RED = "paint #8f2a24";
  const skin = { glass: ["glass #33444f", "glass #3b4e5a", "glass #2c3b45", "glass #455a66"], pane: 1.5, floor: FLOOR, base: 44, bar: "metal #2c363d", line: "metal #262e34", belt: 0.75, wideBar: 0.07, split: 6 };
  const crown = { glass: ["glass #64818d", "glass #708d98"], pane: 4.2, floor: 3.5, base: CROWN, bar: "metal #aeb6b8", line: "metal #aeb6b8", belt: 0.28, wideBar: 0.28 };
  const long = (a, b) => far(a, b) > 28;
  const wall = (a, b, h0, h1) => {
    t.curtain(a, b, h0, min(h1, CROWN), skin); if (h1 > CROWN) t.curtain(a, b, max(h0, CROWN), h1, crown);
    // Tall black slots with loggias on the two long sides, in the northern half.
    if (long(a, b)) for (const k of [3.5, 9.5, 15.5]) { const w = far(a, b), u = facing(a, b)[0] > 0 ? 1 - k / w : k / w; t.strip(BLACK, a, b, u - 0.85 / w, u + 0.85 / w, max(h0, 27), min(h1, CROWN), 0.16); if (!light) for (let h = Math.max(h0, 27) + 2; h < min(h1, CROWN); h += FLOOR) t.strip("glass #2a343b", a, b, u - 0.6 / w, u + 0.6 / w, h, h + 1.9, 0.2); }
  };
  const hall = { glass: ["glass #58717a", "glass #647e87", "glass #4d656e"], pane: 2, floor: 4.6, base: 0, bar: "metal #6f7d82", line: "metal #8d999d", belt: 0.35 }, low = (a, b, h0, h1) => t.curtain(a, b, h0, h1, hall), deck = "concrete #83867f";
  t.mass([
    { r: R("240119159"), h0: -1.5, h1: 44, f: wall }, { r: [[-24.7, 10.8], [-14, -20.5], [-10, -32.1], [14.6, -23.7], [10.6, -12], [-0.1, 19.2]], h0: 44, h1: 160, f: wall, roof: ROOF, rim: "metal #aeb6b8", deep: 1.5, under: RED },
    { r: R("240119156"), h0: -1.5, h1: 19, f: low, roof: deck }, { r: R("240119155"), h0: -1.5, h1: 19, f: low, roof: deck }, { r: R("240119154"), h0: -1.5, h1: 20.5, f: low, roof: deck },
  ]);
  for (const [a, b] of [[[-14, -20.5], [-10, -32.1]], [[-10, -32.1], [14.6, -23.7]], [[14.6, -23.7], [10.6, -12]]]) t.strip(RED, a, b, 0, 1, 43.9, 44.7, 0.12);
  t.plant([[-14, 9], [-6, 12], [3, -16], [-5, -19]], 158.5, 162, "metal #8d9598");
  return t;
} };

// ---------- Skysawa ----------
// Photos: commons.wikimedia.org/wiki/Category:Skysawa
TOWERS.skysawa = { id: "skysawa", name: "Skysawa", building: "w961565576", notes: `Outlines are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(155, light), R = osm("skysawa"), FLOOR = 3.8, BLACK = "metal #23272b", FIN = "metal #1b1f22", ROOF = "concrete #6e7274";
  const skin = { glass: ["glass #344b5c", "glass #3d5669", "glass #2c4150"], pane: 1.5, floor: FLOOR, base: 1, bar: "metal #35424c", line: "metal #4d5d68", belt: 0.45, wideBar: 0.07, split: 8 }, clear = { ...skin, glass: ["glass #54707f", "glass #607d8c", "glass #4a6474"], line: "metal #7b8d97" };
  // Black upright fins stand on the long sides. The narrow ends are clear glass, and black metal closes every block at the top.
  const side = (cap) => (a, b, h0, h1) => { const w = far(a, b), end = w > 12 && Math.abs(facing(a, b)[0]) > 0.7, k = max(h0, h1 - cap); t.curtain(a, b, h0, k, end ? clear : skin); t.wall(BLACK, a, b, k, h1); if (!end && w > 5) t.louvers(FIN, a, b, h0, h1, { step: 3, wide: 0.5, by: 0.4 }); else t.louvers(FIN, a, b, k, h1, { step: 1.5, wide: 0.12, by: 0.08 }); if (h1 > 50 && h0 < 38) t.strip(BLACK, a, b, 0, 1, 38, 41.5, 0.42); };
  const o = { roof: ROOF, rim: BLACK, h0: -1.5 };
  t.mass([{ r: R("961565573"), h1: 158, f: side(12), ...o, deep: 2.5 }, { r: R("961565574"), h1: 65.5, f: side(1.6), ...o }, { r: R("961565575"), h1: 41.5, f: side(3.5), ...o }]);
  t.plant([[56, -3], [60, -13], [78, -6], [75, 6]], 155.5, 160, "metal #7c8387");
  t.plant([[-10, 10], [2, 14], [8, -14], [-3, -18]], 40.6, 43.4, "metal #7c8387");
  return t;
} };

// ---------- Chałubińskiego 8 ----------
// Photos: commons.wikimedia.org/wiki/Category:Oxford_Tower_in_Warsaw
TOWERS.oxford = { id: "chalubinskiego-8", name: "Chałubińskiego 8", building: "r19745206", notes: `Outlines are from OpenStreetMap. ${LASER} ${COMMONS}`, draw(light) {
  const t = tower(150, light), R = osm("oxford"), WHITE = "concrete #cfcbc1", BLACK = "metal #2a2d2f", ROOF = "concrete #8f8d88", FOOT = 9.8, TOP = 139;
  const skin = { glass: ["glass #334550", "glass #3c505c", "glass #2c3c46", "glass #475c67"], far: "stone #a9adab", pane: 1.45, floor: 3.3, base: FOOT, bar: "metal #2f3a41", line: "metal #35424a", belt: 0.7, wideBar: 0.08, split: 5 };
  // White ribs run from the low roof to the top, and white walls close the four cut corners.
  const ring = ccw(R("222979423")), joined = ring.filter((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], c = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); return Math.abs(c) / (far(a, p) * far(p, b)) > 0.25; });
  joined.forEach((a, i) => { const b = joined[(i + 1) % joined.length]; if (far(a, b) < 6) return t.wall(WHITE, a, b, FOOT - 1, TOP); t.curtain(a, b, FOOT - 1, 59, skin); t.wall(BLACK, a, b, 59, 62.3); t.curtain(a, b, 62.3, 134.5, skin); t.wall(BLACK, a, b, 134.5, TOP); t.louvers("metal #44494c", a, b, 134.8, TOP - 0.3, { step: 0.8, wide: 0.3, by: 0.06 }); });
  t.roof(joined, TOP, { roof: ROOF, rim: WHITE, deep: 1.8 });
  if (!light) joined.forEach((a, i) => { const b = joined[(i + 1) % joined.length], w = far(a, b); if (w > 6) for (let k = 1; k < 8; k++) t.slab(WHITE, lerp(a, b, k / 8 - 0.45 / w), lerp(a, b, k / 8 + 0.45 / w), 0, 0.7, FOOT - 1, 140); });
  for (const id of ["226791453", "226791456", "226791458", "226791461"]) t.block(WHITE, R(id), FOOT - 1, 140);
  t.plant([[-6.5, 7], [2, 10], [8.5, -8.5], [0, -11.5]], 137.2, 141.2, "metal #a5a8a8"); t.plant([[3, 8.5], [8, 10], [12, -1.5], [6.5, -3.4]], 137.2, 140.3, "metal #a5a8a8");
  t.lattice("paint #b5402f", [1, -2.1], 4, 141, 146, 0.9, 0.5, 1.6, 0.14); t.candy([1, -2.1], 146, 150, 0.22, 3);
  // The low block: stone bands with a strip of glass between them.
  const low = ccw([[21, 20.3], [14.2, 40.5], [-44.5, 20.5], [-11.5, -74.5], [46.7, -54.5]]), hall = { glass: ["glass #45535a", "glass #505f66"], pane: 2.4, floor: 3, base: 0, bar: "metal #4a5257", belt: 0.2 };
  low.forEach((a, i) => { const b = low[(i + 1) % low.length]; t.curtain(a, b, -1.5, 3.6, hall); t.wall(WHITE, a, b, 3.6, 5.6); t.curtain(a, b, 5.6, 7.4, hall); t.wall(WHITE, a, b, 7.4, FOOT); });
  t.roof(low, FOOT, { roof: "concrete #77756f", rim: WHITE, deep: 0.8 });
  return t;
} };

// ---------- On the map ----------
const folder = new URL("../../../places/pl/warsaw/", import.meta.url).pathname, json = (f) => JSON.parse(readFileSync(`${folder}${f}`, "utf8")), chosen = process.argv.slice(2), place = json("place.json");
for (const [key, o] of Object.entries(TOWERS)) {
  if (chosen.length && !chosen.includes(key)) continue;
  const whole = o.draw(false), plain = o.draw(true), read = async (t) => (await readGlb(glb(t.s))).soup, s = await read(whole), { triangles, high } = whole.size(), { glass } = plain.size(), { corners, faces } = o.simplify ? await lightShape(await read(plain)) : direct(plain);
  const model = { id: o.id, name: o.name, building: o.building, by: "pablo-mano", at: o.spot ?? DATA[key].spot, source: "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/warsaw-towers.mjs", license: "ODbL-1.0", near: true, replaces: o.replaces ?? [], notes: `Drawn in code by site/scripts/art/warsaw-towers.mjs. ${o.notes}`, corners, faces };
  const scene = json("scene.json"), outlines = outlinesOf(scene);
  if (!outlines.has(o.building)) outlines.set(o.building, []);
  const bad = checkModel(model, `${o.id}.json`, { center: place.center, reach: scene.reach, outlines });
  if (bad.length) throw new Error(bad.join("\n"));
  const { full, small, faces: kept } = await packNear(s, { sheet: null, spots: [] });
  writeFileSync(`${folder}near/${o.id}.bin`, full); writeFileSync(`${folder}near/${o.id}-small.bin`, small);
  saveModel(folder, model);
  writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, model, place.center)));
  console.log(`${o.name}: ${high.toFixed(1)} m, ${triangles} triangles drawn, ${kept} kept in ${Math.round(full.length / 1024)} KB, on a phone ${Math.round(small.length / 1024)} KB, from far away ${faces.reduce((n, f) => n + (f.length - 2) / 3, 0)}, ${Math.round(glass * 100)}% glass`);
}
