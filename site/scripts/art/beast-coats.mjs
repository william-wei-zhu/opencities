// Stripes and spots are too fine for the corners of a shape, so the graphics card draws them. This is the same in JavaScript, for the pictures. Keep it in step with beast-paint.ts.
const fract = (v) => v - Math.floor(v), hash = (x, y) => fract(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453), smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
/** The nearest of some scattered spots: how far it is, and a number of its own. */
const cell = (x, y) => { let best = 9, id = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = Math.floor(x) + a, j = Math.floor(y) + b, d = Math.hypot(x - i - 0.25 - 0.5 * hash(i, j), y - j - 0.25 - 0.5 * hash(j, i + 7)); if (d < best) { best = d; id = hash(i + 3, j + 5); } } return [best, id]; };
/** `marks` has a kind, how many there are to a height, how strong they are, their color, and from where to where on the body they reach. */
export function patterned({ marks, at: { H } }) {
  return (c, [x, y, z], n) => {
    const Y = y / H, Z = z / H, X = Math.abs(x) / H, v = Y - X * 0.9; let k = c;
    const fur = 0.9 + 0.2 * noise(Z * 46 + Y * 9, v * 70) * 0.7 + 0.03; k = k.map((q) => q * fur);
    if (!marks) return k;
    const { kind, size = 6, color, much = 0.85, low = 0.2, high = 2, from = -9, to = 9 } = marks, on = smooth(low - 0.06, low + 0.06, Y) * smooth(high + 0.03, high - 0.03, Y) * smooth(from - 0.05, from + 0.05, Z) * smooth(to + 0.05, to - 0.05, Z);
    let m = 0;
    if (kind === "stripes") { const w = Z * size + 1.6 * noise(Z * 3 + 5, v * 5) + 0.5 * noise(Z * 11, v * 13), d = Math.abs(fract(w) - 0.5) * 2, wide = 0.2 + 0.25 * noise(Z * 4, v * 8 + 3); m = smooth(wide + 0.14, wide, d) * smooth(0.25, 0.42, noise(Math.floor(w) * 3.7, v * 6.5)); }
    if (kind === "rosettes") { const [d, id] = cell(Z * size, v * size), legs = smooth(0.62, 0.5, Y), ring = smooth(0.42, 0.36, d) * smooth(0.14, 0.22, d) * smooth(0.2, 0.32, noise(Z * size * 2.7, v * size * 2.7 + id * 9)); m = Math.max(ring * (1 - legs), smooth(0.34, 0.24, d) * legs); }
    if (kind === "spots" || kind === "flecks") { const [d, id] = cell(Z * size, v * size); m = smooth(0.26, 0.17, d) * (kind === "flecks" ? smooth(0.25, 0.4, id) : 1); }
    m *= on * much;
    const p = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
    return k.map((q, i) => q + (p[i] - q) * m);
  };
}
