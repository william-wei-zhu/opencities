// The Dubai Frame: two towers and a bridge in gold steel, with panels of pale gold rings.
// Run with: node site/scripts/art/dubai-frame.mjs
import { drawing, save } from "./dubai-shapes.mjs";

const { abs, max, min, sin, cos, PI } = Math;
const GOLD = "#d49a22", DEEP = "#a8761a", BRIGHT = "#e2ad3b", PALE = "#dfc88f", GLASS = "#3f7a86", STONE = "#d9cfba";
const d = drawing([25.2354557, 55.3003679], 111.5, [GOLD, PALE]), { put, box } = d;
// Half the length and depth of the whole frame, the width of a tower, and the heights.
const L = 46.6, W = 7.5, LEG = 10, LOW = 9, UNDER = 140, TOP = 150;

/** The flat pieces that draw one ring: an oval of `n` straight edges, painted in turns with pale gold and the color behind it.
 * Each is [from, to, low, high, tilt, pale, peak], in meters from the middle, and its top rises by `tilt` along the way. A peak falls again on the other side. */
function ring(a, b, t, n) {
  const half = (r, q) => Array.from({ length: n + 1 }, (_, k) => { const g = PI * (1 - k / n); return [r * cos(g) / cos(PI / 2 / n) ** 0.5, q * sin(g)]; }), out = half(a, b), inn = half(a - t, b - t), list = [];
  const strips = (line, way, low, pale) => { for (let k = 0; k < n; k++) { const [p, q] = [line[k], line[k + 1]], [y, z] = [p[1] * way, q[1] * way], high = max(y, z); if (high - low < 0.03) continue; if (way > 0 && n % 2 === 0 && k === n / 2 - 1) { list.push([p[0], line[k + 2][0], low, high, z - y, pale, true]); k++; } else list.push([p[0], q[0], low, high, abs(z - y) < 0.01 ? 0 : z - y, pale]); } };
  strips(out, 1, 0, true); strips(inn, 1, 0, false);
  const edge = inn[0][0]; for (const e of [[out[0][0], edge], [-edge, -out[0][0]]]) list.push([...e, -b, 0, 0, true]);
  strips(inn, -1, -b, true); strips(out, -1, -b, false);
  return list;
}
/** Draws a ring on two opposite sides at once, because its pieces go through the whole building. `place` turns [from, to] into an outline. */
function rings(list, middle, height, place, back, look = {}) {
  for (const [p, q, low, high, tilt, pale, peak] of list) {
    const color = pale ? PALE : back, { ring: outline, along } = place(middle + p, middle + q, pale ? 0.12 : 0.2);
    const more = pale ? {} : look, sides = [0, 1].map((k) => Math.hypot(outline[k][0] - outline[k + 1][0], outline[k][1] - outline[k + 1][1])), deep = along[0] === 1 ? sides[1] : sides[0], rise = Math.floor(min(abs(tilt), high - low - 0.01) * 100) / 100;
    if (peak) put(outline, height + low, height + high, color, { roof: "gable", roofHeight: rise, ...(deep < q - p && { ridge: "short" }), ...more });
    else put(outline, height + low, height + high, color, tilt ? { roof: "slope", roofHeight: rise, slopeToward: d.toward(along[0] * (tilt > 0 ? -1 : 1), along[1] * (tilt > 0 ? -1 : 1)), ...more } : more);
  }
}

// The museum at the foot, under a long roof of gold slats.
put([[-L - 1.2, -W - 1.4], [L + 1.2, -W - 1.4], [L + 1.2, W + 1.4], [-L - 1.2, W + 1.4]], 0, 1, STONE);
box(-L + LEG, L - LEG, -W + 0.4, W - 0.4, 1, LOW - 1.2, GLASS, { windows: "glass" });
box(-L + LEG, L - LEG, -W - 0.5, W + 0.5, LOW - 1.2, LOW, GOLD, { roofColor: DEEP });
for (let u = -L + LEG + 0.8; u < L - LEG; u += 2.3) box(u, u + 1.25, -W - 0.7, W + 0.7, LOW, LOW + 0.35, BRIGHT);
for (let u = -L + LEG + 3; u < L - LEG; u += 6.05) for (const s of [-1, 1]) box(u, u + 0.7, s * (W - 0.5), s * (W + 0.3), 1, LOW - 1.2, GOLD);
// The entrance, on the side of the pool.
box(-6.5, 6.5, -W - 5.6, -W, 1, 4.6, GLASS, { windows: "glass" }); box(-7.6, 7.6, -W - 6.4, -W + 0.5, 4.6, 5.4, GOLD);

for (const s of [-1, 1]) {
  // A tower: gold corners, with a slot of glass for the elevators in the outer end.
  const [a, b] = s < 0 ? [-L, -L + LEG] : [L - LEG, L], end = s * L, slot = 1.7;
  const core = [[a + 0.35, -W + 0.35], [b - 0.35, -W + 0.35], [b - 0.35, W - 0.35], [a + 0.35, W - 0.35]];
  put(core, 0, UNDER, DEEP);
  for (const u of [a, b - 1.05]) for (const v of [-W, W - 1.05]) box(u, u + 1.05, v, v + 1.05, 0, UNDER + 0.5, GOLD);
  const o = [end, end - s * 0.9];
  for (const v of [-slot - 0.8, slot]) box(min(...o), max(...o), v, v + 0.8, 0, UNDER + 0.5, GOLD);
  box(min(end - s * 0.12, end - s), max(end - s * 0.12, end - s), -slot, slot, 1, UNDER, GLASS, { windows: "glass" });
  // The inner face is plain gold, with fine lines across it.
  const f = end - s * LEG;
  for (let h = LOW + 1; h < UNDER - 1; h += 6.6) box(min(f, f + s * 0.4), max(f, f + s * 0.4), -W + 1.05, W - 1.05, h, h + 6.2, BRIGHT);
  // Rings on the two wide faces, one large and then two tall ones, and a column of ovals on each side of the slot.
  const mid = (a + b) / 2, wide = () => (p, q, by) => ({ ring: [[p, -W + 0.35 - by], [q, -W + 0.35 - by], [q, W - 0.35 + by], [p, W - 0.35 + by]], along: [1, 0] }), R = LEG / 2 - 1.15;
  for (let h = 1.4, k = 0; k < 17; k++) { const r = k % 2 ? (UNDER - 2 - 9 * (2 * R + 0.05)) / 16 - 0.025 : R; if (k % 2) for (const x of [-1, 1]) rings(ring(R / 2 + 0.05, r, 0.62, 4), mid + (x * R) / 2, h + r, wide(), DEEP); else { rings(ring(R, r, 0.72, 5), mid, h + r, wide(), DEEP); } h += 2 * r + 0.05; }
  const from = slot + 0.8, to = W - 1.05, long = (UNDER - 2.4) / 10;
  for (const v of [-1, 1]) for (let k = 0; k < 10; k++) rings(ring((to - from) / 2 - 0.1, long / 2 - 0.05, 0.6, 4), (v * (from + to)) / 2, 1.4 + long * (k + 0.5), (p, q, by) => { const x = end - s * (0.35 - by), y = end - s * 1.4; return { ring: [[x, p], [y, p], [y, q], [x, q]], along: [0, 1] }; }, DEEP);
}

// The bridge: glass behind pale rings, between two gold beams, with a gold roof.
const hall = [[-L + 0.35, -W + 0.35], [L - 0.35, -W + 0.35], [L - 0.35, W - 0.35], [-L + 0.35, W - 0.35]];
put(hall, UNDER, TOP - 0.5, "#4d5f63", { windows: "glass" });
for (const [low, high] of [[UNDER, UNDER + 1.15], [TOP - 1.5, TOP]]) { put([[-L, -W], [L, -W], [L, W], [-L, W]], low, high, GOLD, { roofColor: low > UNDER ? PALE : DEEP }); }
for (const u of [-L, L - 1.05]) for (const v of [-W, W - 1.05]) box(u, u + 1.05, v, v + 1.05, UNDER, TOP, GOLD);
for (let k = 0; k < 12; k++) rings(ring(3.7, 3.6, 0.6, 5), -L + 1.05 + (k + 0.5) * ((2 * L - 2.1) / 12), UNDER + 4.82, (p, q, by) => ({ ring: [[p, -W + 0.35 - by], [q, -W + 0.35 - by], [q, W - 0.35 + by], [p, W - 0.35 + by]], along: [1, 0] }), "#4d5f63", { windows: "glass" });
box(-L + 1.6, L - 1.6, -W + 1.5, W - 1.5, TOP, TOP + 0.3, GOLD, { roofColor: BRIGHT });
for (let u = -L + 5; u < L - 4; u += 7.6) box(u, u + 0.35, -W + 1.5, W - 1.5, TOP + 0.3, TOP + 0.42, DEEP);
for (const s of [-1, 1]) box(s * (L - 4) - 1.6, s * (L - 4) + 1.6, -2, 2, TOP, TOP + 0.45, "#8f8a7c");

save("w386649647", d.list, "The outline and direction follow OpenStreetMap. The height of 150 m, the 93 m bridge and the clear span of about 73 m are published, so each tower is drawn 10 m wide. The rings are a simplified pattern, not a copy of the real panels. Their sizes, the museum's roof at the foot and the colors are estimated from photos.", ["https://www.openstreetmap.org/way/386649647", "https://en.wikipedia.org/wiki/Dubai_Frame", "https://commons.wikimedia.org/wiki/File:Museu_do_Futuro_Dubai_5.jpg", "https://commons.wikimedia.org/wiki/File:190410_Dubai_Frame.jpg"]);
