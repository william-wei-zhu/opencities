// The Opus: a block of mirrored glass with a melted opening through its middle. The opening is a closed window on the south side.
// On the north side it is open to the sky, with a bridge set back between the two halves, and an atrium with a sloping glass roof below.
// Run with: node site/scripts/art/opus.mjs
import { drawing, mix, save } from "./dubai-shapes.mjs";

const { min, max, sin, cos, sqrt, PI, floor, ceil, hypot, round } = Math;
const GLASS = "#7c9db3", PANE = "#729dc6", STRIPE = "#8ca4b4", ROOF = "#98a2ab", RIM = "#1b2536", WHITE = "#eceded", LIGHT = "#8ea6ea", LOBBY = "#d9b98a";
// The block from OpenStreetMap: southwest, southeast, northeast and northwest corner. It is a little skewed, not a rectangle.
const d = drawing([25.188151, 55.266466], 66.55, [LIGHT, LOBBY]), { put, facet } = d;
const [SW, SE, NE, NW] = [[25.188151, 55.266466], [25.188513, 55.267389], [25.189104, 55.267241], [25.188738, 55.266317]].map(d.own);
const WIDE = hypot(SE[0] - SW[0], SE[1] - SW[1]), DEEP = 66.4, TOP = 93;
/** A spot in the block: `w` meters from its west end, and `s` from 0 on the south side to 1 on the north side. */
const at = (w, s) => { const q = w / WIDE; return [0, 1].map((i) => mix(mix(SW[i], SE[i], q), mix(NW[i], NE[i], q), s)); };

/** A smooth line through [x, y] spots. */
const smooth = (spots) => (x) => {
  if (x <= spots[0][0]) return spots[0][1]; if (x >= spots.at(-1)[0]) return spots.at(-1)[1];
  const k = spots.findIndex((p) => p[0] >= x) - 1, [a, b] = [spots[k], spots[k + 1]], slope = (i) => { const [p, q] = [spots[max(0, i - 1)], spots[min(spots.length - 1, i + 1)]]; return (q[1] - p[1]) / (q[0] - p[0]); };
  const l = b[0] - a[0], t = (x - a[0]) / l;
  return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * l * slope(k) + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * l * slope(k + 1);
};
// The edges of the opening by height, measured on straight-on photos: its west and east side, on the south and on the north face.
const WS = smooth([[13, 30.2], [33.3, 30.2], [40.5, 29.5], [50.5, 29.9], [60.4, 31.1], [66.8, 32.6], [70.2, 34.6], [74, 34.8], [93, 33.5]]);
const ES = smooth([[13, 73.1], [20.6, 73.1], [27.8, 71.9], [36.9, 70.2], [45.9, 69.1], [56.8, 69.1], [65.9, 70], [74, 71], [78, 70.4], [93, 70]]);
const WN = smooth([[13, 29.3], [19, 29.3], [26.7, 28.1], [39.2, 27.2], [50.4, 26.8], [60.1, 27.2], [67.1, 28.3], [75.4, 30.4], [83.8, 32.7], [93, 35]]);
const EN = smooth([[13, 65.2], [32.3, 65.2], [37.1, 67], [47.6, 70.1], [57.3, 72.2], [68.5, 73.1], [78.2, 72.8], [86.6, 71.4], [93, 69.5]]);
// Between the faces both walls swell into the opening.
const SWELLW = smooth([[14, 5], [30, 7.5], [60, 7.5], [80, 4], [93, 0.8]]), SWELLE = smooth([[14, 5], [30, 6.5], [58, 7], [80, 3], [93, 0]]);
// The window's upper corners on the south side are round.
const round2 = (s, z) => (s < 0.3 ? max(0, min(1, (z - 65.5) / 7)) ** 2.4 * 5 * (1 - s / 0.3) : 0);
const west = (s, z) => mix(WS(z), WN(z), s) + SWELLW(z) * sin(PI * s) + round2(s, z), east = (s, z) => mix(ES(z), EN(z), s) - SWELLE(z) * sin(PI * s) - round2(s, z - 6);
// The glass roof of the atrium, from west to east. On the south side it is high in the west, and on the north side in the east.
const FS = [[30.2, 33.3], [32.6, 31.1], [38, 29.3], [45.3, 26.9], [49.8, 24.8], [54.3, 20.6], [58.8, 16.1], [64.3, 13.9], [69.7, 14.8], [72.4, 17], [73.1, 20.6]];
const FN = [[29.3, 19], [31.6, 15.5], [35.1, 14.2], [39.7, 14.3], [43.8, 16.2], [47.8, 21.1], [50.7, 24.9], [54.8, 27.8], [60, 29.2], [63.9, 30.2], [65.2, 32.3]];
const LAST = FS.length - 1, [FSW, FSZ, FNW, FNZ] = [FS, FN].flatMap((f) => [0, 1].map((n) => smooth(f.map((p, i) => [i, p[n]]))));
/** A spot on that roof: `i` counts from 0 in the west to LAST in the east. */
const floorAt = (i, s) => { const z = mix(FSZ(i), FNZ(i), s), q = i / LAST; return [mix(FSW(i), FNW(i), s) + ((1 - q) ** 3 * SWELLW(z) - q ** 3 * SWELLE(z)) * sin(PI * s), z]; };
// The underside of the bridge: 71 m up in the west and higher in the east. It sinks a little toward the opening, and curves up at the end.
const CS = smooth([[33, 69.6], [34.8, 70.2], [38.9, 71.3], [50.7, 74.2], [61.5, 77.1], [67.9, 78.5], [72, 77]]), BRIDGE = 26, BEND = 3.6;
const under = (w, m) => { const t = min(1, m / (BRIDGE - BEND)), x = max(0, m - BRIDGE + BEND); return mix(CS(w), mix(67.5, 72.5, (w - 33) / 37), t * t * (3 - 2 * t)) + BEND - sqrt(max(0, BEND ** 2 - x * x)); };

// Whole floors, in the rhythm in which the site draws glass, so their lines meet from one piece to the next.
const FLOORS = 25, FLOOR = (TOP - 5.8) / FLOORS, level = (k) => 5.8 + k * FLOOR, BAY = 1.9, LIP = 0.9;
const W1 = BAY * 13, E1 = WIDE - BAY * 14, glass = { windows: "glass", roofColor: ROOF };
const least = (f, a, b, way) => way(...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => f(mix(a, b, t))));
/** How far the whole floors under the atrium's roof reach along a face: the first or last spot whose roof is above them. */
const NEAR = 3 / DEEP;
const reachOf = (k, s, fromWest) => {
  let i = fromWest ? 0 : LAST;
  for (; fromWest ? i < LAST : i > 0; i += fromWest ? 1 : -1) { const j = fromWest ? i + 1 : i - 1; if (min(...[s, s ? 1 - NEAR : NEAR].flatMap((q) => [floorAt(i, q)[1], floorAt(j, q)[1]])) < level(k) + 0.4) break; }
  return i === (fromWest ? 0 : LAST) ? null : floorAt(i, s)[0];
};
const backs = [];
for (let k = 1; k <= FLOORS; k++) {
  const [a, b] = [k === 1 ? 6.1 : level(k - 1), level(k)];
  if (b < 13.5) { put([[0, 0], [WIDE, 0], [WIDE, 1], [0, 1]].map(([w, s]) => at(w, s)), a, b, GLASS, { ...glass, roofColor: "#3f5880" }); continue; }
  const ws = least(WS, a, b, min) - LIP, wn = least(WN, a, b, min) - LIP, es = least(ES, a, b, max) + LIP, en = least(EN, a, b, max) + LIP; backs[k] = { ws, wn, es, en };
  if (a >= 79) {
    // Above the opening, the bridge joins both halves.
    const m = (BRIDGE - 0.6) / DEEP, u = [[wn, 1], [W1, 1], [0, 1], [0, 0], [WIDE, 0], [WIDE, 1], [E1, 1], [en, 1], [mix(es, en, m), m], [mix(ws, wn, m), m]].map(([w, s]) => at(w, s));
    // The last floor has a low wall around the roof.
    if (k < FLOORS) put(u, a, b, GLASS, glass);
    else put(u.map((p) => { const c = at(WIDE / 2, 0.5); return p.map((v, n) => c[n] + (v - c[n]) * 0.994); }), a, b - 1, RIM, { roofColor: ROOF });
    if (k === FLOORS) for (const [p, q] of [[[0, 1], [0, 0]], [[0, 0], [WIDE, 0]], [[WIDE, 0], [WIDE, 1]], [[WIDE, 1], [en, 1]], [[wn, 1], [0, 1]]]) {
      const [A, B] = [at(...p), at(...q)], l = hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], mid = at(WIDE / 2, 0.5), side = (mid[0] - A[0]) * -t[1] + (mid[1] - A[1]) * t[0] > 0 ? 0.6 : -0.6;
      put([A, B, [B[0] - t[1] * side, B[1] + t[0] * side], [A[0] - t[1] * side, A[1] + t[0] * side]], a, b, GLASS, { ...glass, roofColor: GLASS });
    }
    continue;
  }
  // Each half, with the floors that go on under the atrium's roof.
  const half = (edge, fixed, end, inS, inN, fromWest) => {
    const [xs, xn] = [reachOf(k, 0, fromWest), reachOf(k, 1, fromWest)], ring = [];
    const arm = (x, s, inner) => { const q = s ? 1 - NEAR : NEAR; if (x === null || (fromWest ? x <= inner : x >= inner)) return [[inner, s]]; return [[x, s], [x, q], [inner, q]]; };
    const north = arm(xn, 1, inN), south = arm(xs, 0, inS);
    ring.push(...north.slice(0, 1), [fixed, 1], [edge, 1], [edge, 0], [fixed, 0], ...south, ...north.slice(1).reverse());
    put(ring.map(([w, s]) => at(w, s)), a, b, GLASS, b < 34 ? { ...glass, roofColor: "#3f5880" } : glass);
  };
  half(0, W1, 0, ws, wn, true); half(WIDE, E1, WIDE, es, en, false);
  // The south face over the opening, one window at a time, down to the opening's slanted top.
  for (let w = ws; w < es - 0.05; w += BAY / 2) { const to = min(es, w + BAY / 2), low = max(a, max(CS(w), CS(to)) + LIP); if (low < b - 0.25) put([at(w, 0), at(to, 0), at(to, 0.04), at(w, 0.04)], low, b, GLASS, glass); }
}

// The two curved walls in thin layers. They are darkest at the top, and mirror more of the sky lower down.
const shade = (z, low = [58, 80, 118], high = [27, 37, 56]) => { const t = min(1, max(0, (z - 16) / 50)) ** 0.8; return `#${[0, 1, 2].map((i) => round(mix(low[i], high[i], t)).toString(16).padStart(2, "0")).join("")}`; };
const LAYER = FLOOR / 6, ALONG = 10;
/** Where the glass front ends at a height, seen from the west or east end of a face, just before the opening's dark rim. */
const front = (s, z, fromWest) => {
  const first = fromWest ? 0 : LAST, way = fromWest ? 1 : -1;
  if (z > floorAt(first, s)[1] - LIP) return (fromWest ? west : east)(s, z) - way * LIP;
  let i = first; while (i >= 0 && i <= LAST && floorAt(i, s)[1] - LIP * 0.6 > z) i += way * 0.1;
  return floorAt(min(LAST, max(0, i - way * 0.1)), s)[0];
};
for (let n = 0; n < (TOP - level(2)) / LAYER - 0.01; n++) {
  const z = level(2) + n * LAYER, to = min(TOP - 0.02, z + LAYER), m = (z + to) / 2, k = 3 + floor(n / 6), own = backs[k], ss = Array.from({ length: ALONG + 1 }, (_, i) => mix(0.004, 0.996, i / ALONG));
  put([...ss.map((s) => at(west(s, m), s)), at(own.wn - 0.4, 0.996), at(own.ws - 0.4, 0.004)], z, to, shade(m));
  put([...ss.map((s) => at(east(s, m), s)), at(own.en + 0.4, 0.996), at(own.es + 0.4, 0.004)], z, to, shade(m));
  // The glass front follows the curve more closely than whole floors can. It has the same stripes.
  for (const [s, fromWest] of [[0, true], [0, false], [1, true], [1, false]]) {
    if (!s && z > (fromWest ? 73 : 80)) continue;
    const body = reachOf(k, s, fromWest), inner = fromWest ? (s ? own.wn : own.ws) : s ? own.en : own.es, from = body === null ? inner : (fromWest ? max : min)(body, inner), end = front(s, m, fromWest), [p, q] = s ? [0.9985, 0.982] : [0.0015, 0.018];
    if ((end - from) * (fromWest ? 1 : -1) > 0.22) put([at(from, p), at(end, p), at(end, q), at(from, q)], z, to, n % 6 > 3 ? STRIPE : PANE);
  }
}

// The atrium's glass roof, as sloping facets.
const ROWS = 8, COLUMNS = 12;
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++) {
  const p = (n, r) => { const s = min(0.995, max(0.005, r / ROWS)), [w, z] = floorAt((n / COLUMNS) * LAST, s); return [...at(w + (n === 0 ? -0.6 : n === COLUMNS ? 0.6 : 0), s), z]; }, q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
  for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) facet(t, min(...t.map((c) => c[2])) - 1, "#2b3b57", { roofColor: (i + j) % 2 ? "#3f5880" : "#3a5279" });
}
// Its dark rim on both faces.
for (const [s, back] of [[0, 0.015], [1, 0.985]]) for (let i = 0; i < 28; i++) {
  const [a, b] = [i, i + 1].map((n) => floorAt((n / 28) * LAST, s)), low = min(a[1], b[1]);
  facet([[...at(a[0], s), a[1]], [...at(b[0], s), b[1]], [...at(b[0], back), b[1]], [...at(a[0], back), a[1]]], low - LIP, RIM);
}

// The bridge's underside in small steps, and its wall over the opening.
const cuts = [0.2, 1.4, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22, 23.4, 24.5, 25.3, BRIDGE], COLS = 14;
for (let j = 0; j < cuts.length - 1; j++) for (let i = 0, many = j ? COLS : COLS * 3; i < many; i++) {
  const [m0, m1] = [cuts[j], cuts[j + 1]], into = j === cuts.length - 2 ? 3 : 1, edge = (q, m) => { const s = m / DEEP; return mix(west(s, 74) - into, east(s, 76) + into, q); }, w = [edge(i / many, m0), edge((i + 1) / many, m0), edge((i + 1) / many, m1), edge(i / many, m1)];
  const z = under((w[0] + w[1] + w[2] + w[3]) / 4, (m0 + m1) / 2);
  const tile = [at(w[0], m0 / DEEP), at(w[1], m0 / DEEP), at(w[2], m1 / DEEP), at(w[3], m1 / DEEP)], wall = j === cuts.length - 2;
  // The site lights the crown of anything that ends above 90 m, so the wall stops there and goes on as a piece of its own.
  put(tile, z, wall ? 89.9 : j > cuts.length - 6 ? z + 3 : z + 1.3, "#22304a"); if (wall) put(tile, 89.9, TOP - 0.02, "#22304a");
}

// Points of light in the opening's glass. The real ones number about 5,000.
const dot = (w, s, base, top, r = 0.15) => { const [u, v] = at(w, s); put([[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]], base, top, LIGHT); };
const STEP = 2.9, SPOTS = 22;
for (let z = 17; z < TOP - 1; z += STEP) for (let i = 0; i < SPOTS; i++) {
  const s = (i + 0.5) / SPOTS, inside = s * DEEP < BRIDGE;
  for (const [w, k] of [[west(s, z), 0], [east(s, z), LAST]]) if (z > floorAt(k, s)[1] + 1 && !(inside && z > under(w, s * DEEP) - 0.8)) dot(w, s, z - 0.15, z + 0.15);
}
for (let j = 0; j < SPOTS; j++) for (let i = 0.6; i < LAST; i += 0.8) { const s = (j + 0.5) / SPOTS, [w, z] = floorAt(i, s); dot(w, s, z - 0.2, z + 0.14); }
for (let i = 0; i < COLS; i += 1) {
  const q = (i + 0.5) / COLS;
  for (const j of [0, 2, 4, 6, 8, 10]) { const m = (cuts[j] + cuts[j + 1]) / 2, s = m / DEEP, w = mix(west(s, 74) - 1, east(s, 76) + 1, q), z = under(w, m); if (w > west(s, z) + 0.6 && w < east(s, z) - 0.6) dot(w, s, z - 0.12, z + 0.1); }
  const s = BRIDGE / DEEP, w = mix(west(s, 74), east(s, 76), q); for (let z = 76; z < TOP - 1; z += STEP) dot(w, s, z - 0.15, z + 0.15);
}

// The recessed ground floor, its bright lobbies, and the white canopy that wraps around the west end.
put([[4, 0.06], [WIDE - 5, 0.06], [WIDE - 5, 0.94], [4, 0.94]].map(([w, s]) => at(w, s)), 0, 6.1, "#3d4d5e", { windows: "glass" });
for (const [a, b, s, out] of [[53, 74, 0.06, -0.004], [62, 84, 0.94, 0.004]]) put([[a, s], [b, s], [b, s + out], [a, s + out]].map(([w, t]) => at(w, t)), 0.3, 5.4, LOBBY);
const O = 9 / DEEP, side = [[54, 0.05], [52, -0.02], [47, -O * 0.55], [38, -O * 0.85], [20, -O], [2, -O * 1.05], [-6, -O * 0.8], [-10, 0], [-10.5, 0.5], [-10, 1], [-6, 1 + O * 0.8], [2, 1 + O * 1.05], [18, 1 + O], [30, 1 + O * 0.85], [37, 1 + O * 0.5], [40, 1.02], [41, 0.95]];
put([...side, [2, 0.95], [2, 0.05]].map(([w, s]) => at(w, s)), 4.2, 6.05, WHITE, { roofColor: "#d9dad6" });

// The terrace on the canopy, with its garden and pool.
put([[-7, 0.05], [-1, 0.05], [-1, 0.5], [-7.5, 0.5]].map(([w, s]) => at(w, s)), 6, 6.5, "#5f7a4b"); put([[-7, 0.56], [-2, 0.56], [-2, 0.86], [-7, 0.86]].map(([w, s]) => at(w, s)), 6, 6.2, "#4f9fbe");

save("w723560004", d.list, "The skewed outline follows OpenStreetMap. The architect's page gives the bridge, 38 m wide and 71 m up, the four-storey atrium and the eight-storey opening. The opening's edges are estimated from straight-on photos on that page. How far its walls swell between the two faces, the number of floors, the canopy and the colors are estimated too. The 5,000 lights in the real glass are about 700 here, and the building's signs are left out.", [
  "https://www.openstreetmap.org/way/723560004",
  "https://www.zha.com/projects/architecture/opus",
  "https://www.architecturalrecord.com/articles/14759-the-opus-by-omniyat-illuminates-dubais-burj-kalifa-district",
]);
