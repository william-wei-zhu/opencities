// Ported from Iucarassi’s own procedural landmarks in sampa.world. The models here use
// OpenStreetMap for placement and OpenCities for the ground, materials and lighting.
import sharp from "sharp";
import { lift } from "../masonry.mjs";
import { rectangle, ring } from "./architecture.mjs";

/** The hands, lead rings, twelve spokes and sixty ticks of the Luz clock. Bake a single
 * reading into a lit dial to share across four faces. The numerals are strokes, not a font. */
export async function clock(k, { dark = false, hour = 10, minute = 8, roman = true } = {}) {
  const paper = dark ? "#302d29" : "#d3e4e2", ink = dark ? "#e5c078" : "#21252b";
  const paint = [], line = (d, w, turn) => paint.push('<path d="' + d + '" stroke-width="' + w + '" transform="rotate(' + turn + ')"/>');
  for (const [r, w] of [[96.9, 3.6], [86, 1.1], [54, 1.2], [51, 1]]) paint.push('<circle r="' + r + '" stroke-width="' + w + '"/>');
  for (let i = 0; i < 60; i++) line("M0 -87 V-97", i % 5 ? 1.3 : 3.4, i * 6);
  const letters = { I: "M0 -81 V-60", V: "M-5 -81 L0 -60 L5 -81", X: "M-5 -81 L5 -60 M5 -81 L-5 -60" };
  const hours = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  for (let i = 0; i < 12; i++) {
    line("M0 -51 V-86", 1.3, i * 30 + 15);
    if (!roman) line("M0 -64 V-88", 5, i * 30);
    else {
      const widths = Array.from(hours[i], (c) => c === "I" ? 5 : 13);
      let x = -widths.reduce((a, b) => a + b) / 2;
      for (const [j, c] of [...hours[i]].entries()) {
        paint.push('<path d="' + letters[c] + '" stroke-width="2.6" transform="rotate(' + i * 30 + ') translate(' + (x + widths[j] / 2) + ' 0)"/>');
        x += widths[j];
      }
    }
  }
  for (const [deg, reach, w] of [[(hour + minute / 60) * 30, 55, 5.8], [minute * 6, 83, 3.8]]) {
    line("M0 12 V-" + reach, w, deg);
    line("M0 -15 L-4 -31 L0 -41 L4 -31 Z", 2, deg);
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-100 -100 200 200">' +
    '<rect x="-100" y="-100" width="200" height="200" fill="' + paper + '"/><g fill="none" stroke="' + ink + '">' +
    paint.join("") + '</g><circle r="6" fill="' + ink + '"/><circle r="2.4" fill="#b68d52"/></svg>';
  const face = k.addPicture(await sharp(Buffer.from(svg)).png().toBuffer(), dark ? "metal" : "lamp");
  return (f, x, y, r, d) => k.picture(face, f, [x, y], d, ring(0, 0, r, 48, 0), [2 * r, 2 * r]);
}

/** Tapered zinc roof with a folded edge, flat cap and standing seams. */
export function mansard(k, m, x, n, base, w, d, rise, taper, edge, pitch = 1.6) {
  const plan = (t) => rectangle(x, n, w * t, d * t);
  k.s.skin(m, [lift(plan(1), base), lift(plan(taper), base + rise)], { cap: false });
  k.lid(m, plan(taper), base + rise);
  if (!edge) return;
  k.ledge(edge, plan(taper), [[0, base + rise - 0.11], [0.12, base + rise], [0.12, base + rise + 0.12], [-0.1, base + rise + 0.12]]);
  const a = lift(plan(1), base), b = lift(plan(taper), base + rise);
  const along = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  for (let i = 0; i < 4; i++) {
    const count = Math.max(2, Math.round((i % 2 ? d : w) / pitch)), next = (i + 1) % 4;
    for (let j = 0; j < count; j++) k.rail(edge, along(a[i], a[next], j / count), along(b[i], b[next], j / count), j ? 0.049 : 0.11);
  }
}

/** The double-armed version of the lamps on the sampa.world Paulista.
 * The old fixtures outside the station have curved supports. */
export function streetLight(k, x, n, ground, height = 7.65, reach = 2.3) {
  const iron = "metal #585e58", y = ground + height;
  k.turned(iron, x, n, [[0.155, ground - 0.51], [0.155, ground + 0.69], [0.11, ground + 0.78], [0.071, y - 1.44]], 8);
  for (const sign of [-1, 1]) {
    const elbow = (t) => [x, y - 1.53 * (1 - t) ** 2, -n + sign * reach * t ** 1.6];
    for (let i = 0; i < 6; i++) k.rail(iron, elbow(i / 6), elbow((i + 1) / 6), 0.1);
    const z = -n + sign * reach;
    k.s.box(iron, x, z, 0.33, 0.55, y - 0.12, y + 0.04);
    k.s.box("lamp #ffe1ad", x, z, 0.29, 0.43, y - 0.18, y - 0.11);
  }
}

// The seeded stones of sampa.world's paulista-avenue/materials.ts.
// A cell owns a chip of limestone or basalt. The two shortest distances
// blend into the slender joint between neighboring chips.
function hash(x, y) {
  let bits = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  bits = Math.imul(bits ^ bits >>> 16, 0x7feb352d);
  bits = Math.imul(bits ^ bits >>> 15, 0x846ca68b);
  return ((bits ^ bits >>> 16) >>> 0) / 4294967296;
}

export async function mosaic(k, color, seed = 106, cells = 32) {
  const size = cells * 7, data = Buffer.alloc(size * size * 3), mod = v => (v + cells) % cells;
  const stones = Array.from({ length: cells * cells }, (_, i) =>
    [0.2 + hash(i, seed) * 0.6, 0.2 + hash(i, seed + 1) * 0.6, hash(i, seed + 2)]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = x * cells / size, sy = y * cells / size, ix = Math.floor(sx), iy = Math.floor(sy);
    let nearest = Infinity, second = Infinity, stone = 0;
    for (let j = iy - 1; j <= iy + 1; j++) for (let i = ix - 1; i <= ix + 1; i++) {
      const [u, v, shade] = stones[mod(j) * cells + mod(i)];
      const d = (i + u - sx) ** 2 + (j + v - sy) ** 2;
      if (d < nearest) { second = nearest; nearest = d; stone = shade; }
      else if (d < second) second = d;
    }
    const t = Math.min(1, Math.max(0, (Math.sqrt(second) - Math.sqrt(nearest) - 0.028) / 0.13));
    const face = t * t * (3 - 2 * t), grit = hash(x + seed, y * 11 + seed);
    const tone = 0.74 + grit * 0.1 + face * (0.015 + stone * 0.33);
    for (let j = 0; j < 3; j++) data[(y * size + x) * 3 + j] = Math.min(255, color[j] * tone);
  }
  const png = await sharp(data, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
  return k.addPicture(png, "stone", false);
}

/** A small repeating tile for water in the stone basins. Two bands of
 * crossing wavelets, with narrow highlights over a darker floor. */
export async function ripples(k) {
  const size = 256, image = Buffer.alloc(size * size * 3), { sin, cos, PI } = Math;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = 2 * PI * i / size, n = 2 * PI * j / size;
    const a = 3.21 * sin(5 * x + 3 * n) + 2.65 * sin(7 * n - 8 * x) + 1.57 * cos(9 * n + x);
    const b = 0.45 * sin(21 * n - 3 * x + a) + 0.37 * cos(15 * x + 6 * n - a) + 0.18 * sin(36 * n + 19 * x);
    const shine = 64 * Math.max(0, b) ** 4;
    const light = 14 * b + shine + 4 * cos(3 * n - x) + 6 * (hash(i, j) - 0.5);
    for (const [c, value] of [88, 139, 126].entries()) image[(j * size + i) * 3 + c] = value + light;
  }
  const png = await sharp(image, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
  return { id: k.addPicture(png, "metal", false), span: 8.31 };
}
