// Landmarks of Kanchanaburi, in Thailand: the bridge over the River Kwai as a light 3D model, and the pagodas of Wat Tham Suea and Wat Tham Khao Noi as sections.
// The lines and outlines are from OpenStreetMap. Everything without a source is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/kanchanaburi.mjs GITHUB_USERNAME
import { mkdirSync, writeFileSync } from "node:fs";

const by = process.argv[2], out = new URL("../../../places/th/kanchanaburi/buildings/", import.meta.url), TODAY = "2026-12-26";
if (!by) throw new Error("Give your GitHub username.");
const { cos, sin, PI } = Math, KY = 111320, osm = (id) => `https://www.openstreetmap.org/way/${id}`, photo = (name) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replaceAll(" ", "_"))}`;

/** Sections around a spot. `turn` is how far the building's long side is turned from east, counterclockwise in degrees. */
function draw([lat, lon], turn = 0) {
  const list = [], c = cos((turn * PI) / 180), s = sin((turn * PI) / 180), kx = KY * cos((lat * PI) / 180);
  const at = ([u, v]) => [lat + (u * s + v * c) / KY, lon + (u * c - v * s) / kx].map((n) => Math.round(n * 1e7) / 1e7);
  const add = (ring, base, top, wall, more = {}) => list.push({ outline: ring.map(at), ...(base > 0 && { base: r2(base) }), top: r2(top), windows: "none", wall, roofColor: wall, ...more });
  const d = {
    list, add,
    box: (u0, v0, u1, v1, base, top, wall, more) => add([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], base, top, wall, more),
    ring: (r, base, top, wall, { n = 8, u = 0, v = 0, off = 0, long = 1, ...more } = {}) => add(Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * 2 * PI; return [u + r * long * cos(a), v + r * sin(a)]; }), base, top, wall, more),
    /** A round body from [height, radius] pairs, in thin steps. */
    turned(pairs, wall, { step = 0.4, ...more } = {}) {
      for (let i = 0; i + 1 < pairs.length; i++) { const [a, p] = pairs[i], [b, q] = pairs[i + 1], n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) d.ring(p + ((q - p) * (k + 0.5)) / n, a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, wall, more); }
    },
  };
  return d;
}
const r2 = (n) => Math.round(n * 100) / 100;
mkdirSync(out, { recursive: true });
const save = (id, name, d, { height, ...more }) => writeFileSync(new URL(`${id}.json`, out), JSON.stringify({ id, ...(name && { name }), by, ...(height && { facts: { height: { ...height, checked: TODAY } } }), ...more, sections: d.list }, null, 1) + "\n");

// The bridge: nine spans of dark steel on concrete piers. Two are curved, two in the middle of the river are larger and angular, and five more are curved.
{
  const A = [14.0416991, 99.5041292], B = [14.0396973, 99.5031047], at = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], kx = KY * cos((at[0] * PI) / 180), RAIL = 42;
  const dx = (B[1] - A[1]) * kx, dy = (B[0] - A[0]) * KY, L = Math.hypot(dx, dy), [ux, uy] = [dx / L, dy / L];
  const corners = [], faces = new Map(), STEEL = "#34332f", CONCRETE = "#a79c8a", WOOD = "#6b5a48", RAILS = "#8a8580";
  /** A straight bar between two points [along, across, up from the rails], `w` wide and `t` tall, in meters. */
  const bar = ([s, v, y], [s2, v2, y2], w, t, color) => {
    const n = corners.length, len = Math.hypot(s2 - s, v2 - v, y2 - y), [a, b, c] = [(s2 - s) / len, (v2 - v) / len, (y2 - y) / len], flat = Math.hypot(a, b) || 1, side = Math.hypot(a, b) < 0.01 ? [1, 0, 0] : [-b / flat, a / flat, 0];
    const over = [b * side[2] - c * side[1], c * side[0] - a * side[2], a * side[1] - b * side[0]];
    for (const [p, q, r] of [[s, v, y], [s2, v2, y2]]) for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const S = p + (side[0] * i * w + over[0] * k * t) / 2 - L / 2, V = q + (side[1] * i * w + over[1] * k * t) / 2, Y = r + (side[2] * i * w + over[2] * k * t) / 2;
      corners.push([S * ux - V * uy, Y, S * uy + V * ux].map((m) => Math.round(m * 10)));
    }
    const f = faces.get(color) ?? []; faces.set(color, f);
    for (const [p, q, r, e] of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) f.push(n + p, n + q, n + r, n + p, n + r, n + e);
  };
  const small = 22.6, large = (L - 7 * small) / 2, spans = [small, small, large, large, ...Array(5).fill(small)], HALF = 2.35, FLOOR = -0.7;
  let s = 0;
  const piers = [0];
  for (const long of spans) {
    const big = long > 30, n = big ? 10 : 8, step = long / n, tall = (k) => (big ? (k === 0 || k === n ? 0 : 6.2) : 4 * sin((PI * k) / n) ** 0.75);
    for (const v of [-HALF, HALF]) {
      bar([s + 0.2, v, FLOOR], [s + long - 0.2, v, FLOOR], 0.35, 0.8, STEEL);
      for (let k = 0; k < n; k++) bar([s + k * step, v, FLOOR + tall(k)], [s + (k + 1) * step, v, FLOOR + tall(k + 1)], 0.45, 0.4, STEEL);
      for (let k = 1; k < n; k++) {
        bar([s + k * step, v, FLOOR], [s + k * step, v, FLOOR + tall(k)], 0.3, 0.3, STEEL);
        // The slanted bars lean toward the middle of the span.
        if (k < n / 2) bar([s + k * step, v, FLOOR + tall(k)], [s + (k + 1) * step, v, FLOOR], 0.25, 0.25, STEEL); else if (k > n / 2) bar([s + k * step, v, FLOOR + tall(k)], [s + (k - 1) * step, v, FLOOR], 0.25, 0.25, STEEL);
      }
    }
    for (let k = 0; k <= n; k++) bar([s + Math.min(long - 0.2, Math.max(0.2, k * step)), -HALF, FLOOR - 0.2], [s + Math.min(long - 0.2, Math.max(0.2, k * step)), HALF, FLOOR - 0.2], 0.3, 0.5, STEEL);
    s += long; piers.push(s);
  }
  bar([0, 0, -0.3], [L, 0, -0.3], 2.6, 0.2, WOOD); for (const v of [-0.55, 0.55]) bar([0, v, -0.12], [L, v, -0.12], 0.12, 0.16, RAILS);
  // Piers with a wider top. Their feet reach the ground or the riverbed by themselves.
  for (const [k, p] of piers.entries()) { const q = Math.min(L - 1, Math.max(1, p)), end = k === 0 || k === piers.length - 1; bar([q, -2.9, -2], [q, 2.9, -2], end ? 1.6 : 2.6, 1.6, CONCRETE); bar([q, -2.2, -6.9], [q, 2.2, -6.9], end ? 1.4 : 2, 8.4, CONCRETE); }
  const packed = corners.flatMap((c, i) => c.map((n, k) => n - (corners[i - 1]?.[k] ?? 0)));
  const models = new URL("../models/", out); mkdirSync(models, { recursive: true });
  writeFileSync(new URL("river-kwai-bridge.json", models), JSON.stringify({ id: "river-kwai-bridge", name: "Bridge over the River Kwai", building: "w965057705", by, at: at.map((n) => Math.round(n * 1e7) / 1e7), corners: packed, faces: [...faces].map(([color, list]) => [color, "plain", ...list]), source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", near: false, replaces: [], road: { height: RAIL, width: 5, ends: [A, B] }, notes: "Drawn in code by site/scripts/art/kanchanaburi.mjs. The line and length are from way 965057705 in OpenStreetMap. The number and shape of the spans, the height of the rails over the river and the colors are estimated from openly licensed photos." }) + "\n");
  console.log("bridge", r2(L), "m,", corners.length / 8, "bars, large spans", r2(large));
}
// Wat Tham Suea: the brick-orange pagoda with eight sides and nine floors, on its terrace.
{
  const ORANGE = "#c26a3c", LIGHT = "#d58a55", DARK = "#94482a", GOLD = "#c99a3f";
  const d = draw([13.9540884, 99.6051146], 0), C = [-5.8, -15.1], [u, v] = C;
  d.add([[-23.4, 11.6], [-4, 5.1], [-2.3, 9.9], [0.2, 9.1], [1.3, 12.3], [6.9, 10.4], [5.6, 6.7], [8.5, 5.7], [7, 1.2], [24.3, -4.6], [11.7, -41.7], [-35.9, -25.7]], 0, 4, "#e3d3b4", { windows: "separate", roofColor: "#c9b9a0" });
  const R = [18.4, 17.4, 16.2, 14.9, 13.4, 11.8, 10, 8.2, 6.4], step = 6.1;
  R.forEach((r, k) => {
    const y = 4 + k * step, o = { u, v, off: 0.5 };
    d.ring(r - 1, y, y + 4.2, ORANGE, o); d.ring(r, y, y + 0.7, DARK, o); d.ring(r - 0.5, y + 0.7, y + 1.2, LIGHT, o);
    for (const [a, b, c] of [[0.6, 4.2, LIGHT], [0, 4.7, DARK], [0.5, 5.2, ORANGE], [1, 5.7, DARK]]) d.ring(r - a, y + b, y + b + 0.5, c, o);
    // A framed window with a small gable on each side, and a finial on each corner.
    for (let a = 0; a < 8; a++) { const t = (a * PI) / 4, f = (r - 1) * cos(PI / 8) + 0.1, [x, z] = [u + f * cos(t), v + f * sin(t)], w = Math.max(0.5, r * 0.09); d.ring(w * 1.5, y + 1.2, y + 3.6, LIGHT, { n: 6, u: x, v: z, roof: "pointed", roofHeight: 1 }); d.ring(w, y + 1.4, y + 2.6, "#4a3a30", { n: 6, u: x + 0.75 * w * cos(t), v: z + 0.75 * w * sin(t) }); const e = t + PI / 8; d.ring(0.4, y + 5, y + 7, GOLD, { n: 5, u: u + (r - 0.6) * cos(e), v: v + (r - 0.6) * sin(e), roof: "pointed", roofHeight: 1.5 }); }
  });
  const T = 4 + 9 * step; d.turned([[T, 5], [T + 2, 3.6], [T + 3.5, 3], [T + 5, 1.9], [T + 10, 0.9]], ORANGE, { u, v, step: 0.6 }); d.ring(0.7, T + 10, 75, GOLD, { u, v, roof: "pointed", roofHeight: 75 - T - 10.6 });
  save("w1177267459", "Wat Tham Suea", d, { height: { value: 75, source: "https://th.wikipedia.org/wiki/%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%96%E0%B9%89%E0%B8%B3%E0%B9%80%E0%B8%AA%E0%B8%B7%E0%B8%AD_(%E0%B8%88%E0%B8%B1%E0%B8%87%E0%B8%AB%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%8D%E0%B8%88%E0%B8%99%E0%B8%9A%E0%B8%B8%E0%B8%A3%E0%B8%B5)" }, shapeSources: [osm(1177267459), photo("Kanchanaburi - Wat Tham Suea วัดถ้ำเสือ กาญจนบุรี (2019) - IMG 01.jpg"), photo("Wat Tham Suea,Kanchanaburi (62).jpg")], notes: "The height, the nine floors and the eight sides of the pagoda are published. Its width, tiers and colors are estimated from photos. The temple's great seated Buddha isn't drawn, because OpenStreetMap doesn't have it." });
}
// The white building in front of it, at the top of the stairs.
{
  const d = draw([13.9538313, 99.6053261], 72.7);
  d.box(-23.8, -5, 23.8, 5, 0, 9, "#eceae2", { windows: "separate" }); d.box(-24, -5.3, 24, 5.3, 9, 9.5, "#d9c98a"); for (const v of [-5.2, 5]) d.box(-24, v, 24, v + 0.2, 9.5, 10.5, "#8fa35c"); for (const u of [-24, 23.8]) d.box(u, -5, u + 0.2, 5, 9.5, 10.5, "#8fa35c");
  for (let u = -22; u <= 22.1; u += 11) for (const v of [-5.1, 5.1]) d.ring(0.35, 9.5, 12, "#d6a950", { n: 6, u, v, roof: "pointed", roofHeight: 1 });
  save("w1177267460", "Front hall of Wat Tham Suea", d, { shapeSources: [osm(1177267460), photo("Wat Tham Suea,Kanchanaburi (62).jpg")], notes: "The height of about 9 m and the colors are estimated from a photo." });
}
// The Chinese pagoda of Wat Tham Khao Noi, next to it: seven floors, each with a balcony and a gray roof.
{
  const d = draw([13.9528513, 99.605573], 0), GRAY = "#5f6468", RED = "#a8473a", CREAM = "#d8cbb8", o = { off: 0.5, v: -0.5 };
  d.ring(15.5, 0, 1.2, "#cfc8ba", o);
  for (let k = 0; k < 7; k++) { const r = 11.2 - k * 0.75, y = 1.2 + k * 4.5; d.ring(r - 1.6, y, y + 3.3, CREAM, { ...o, windows: "separate" }); for (let a = 0; a < 8; a++) { const t = ((a + 0.5) * PI) / 4; d.ring(0.28, y, y + 3.3, RED, { n: 6, u: (r - 0.4) * cos(t), v: -0.5 + (r - 0.4) * sin(t) }); d.ring(0.35, y + 3.9, y + 5.2, GRAY, { n: 5, u: (r + 0.9) * cos(t), v: -0.5 + (r + 0.9) * sin(t), roof: "pointed", roofHeight: 1.1 }); } d.ring(r - 0.2, y, y + 0.3, RED, o); d.ring(r + 1.3, y + 3.3, y + 3.7, GRAY, o); d.ring(r + 0.5, y + 3.7, y + 4.1, GRAY, o); d.ring(r - 0.4, y + 4.1, y + 4.5, GRAY, o); }
  d.ring(6, 32.7, 35.7, GRAY, { ...o, roof: "pointed", roofHeight: 2.8 }); d.ring(0.5, 35, 38, "#c99a3f", { n: 6, v: -0.5, roof: "pointed", roofHeight: 1.5 });
  save("w1177267189", "Pagoda of Wat Tham Khao Noi", d, { shapeSources: [osm(1177267189), photo("Wat Tham Suea,Kanchanaburi (62).jpg"), photo("Kanchanaburi - Wat Tham Suea วัดถ้ำเสือ กาญจนบุรี (2019) - IMG 01.jpg")], notes: "The height of about 38 m, the seven floors and the colors are estimated from photos, next to the pagoda of Wat Tham Suea." });
}
