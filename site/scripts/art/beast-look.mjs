// Draws pictures of the animals without a browser or a graphics card, to judge their shape.
import sharp from "sharp";
/** One picture: the shape from a side, in plain daylight. `turn` is where the camera stands. */
export function shoot(shape, { wide = 420, tall = 320, turn = 0.6, rise = 0.12, span, mid, pattern }) {
  const S = 2, W = wide * S, T = tall * S, depth = new Float32Array(W * T).fill(1e9), out = Buffer.alloc(W * T * 3), c = Math.cos(turn), s = Math.sin(turn), cr = Math.cos(rise), sr = Math.sin(rise), sun = [0.45, 0.75, -0.48];
  for (let i = 0; i < W * T; i++) { const v = 214 - 46 * (Math.floor(i / W) / T); out[i * 3] = v; out[i * 3 + 1] = v + 2; out[i * 3 + 2] = v - 4; }
  const k = W / span, n = shape.position.length / 3, P = [], N = [];
  for (let i = 0; i < n; i++) {
    const p = shape.position.slice(i * 3, i * 3 + 3), q = shape.normal.slice(i * 3, i * 3 + 3), x = p[0], y = p[1] - mid[1], z = p[2] - mid[2], a = x * c - z * s, b = x * s + z * c, yy = y * cr - b * sr, zz = y * sr + b * cr;
    P.push([W / 2 + a * k, T / 2 - yy * k, -zz]); N.push(q);
  }
  const { index } = shape;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, d] = [index[t], index[t + 1], index[t + 2]], A = P[a], B = P[b], D = P[d], area = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), y1 = Math.min(T - 1, Math.ceil(Math.max(A[1], B[1], D[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((B[0] - x) * (D[1] - y) - (B[1] - y) * (D[0] - x)) / area, v = ((D[0] - x) * (A[1] - y) - (D[1] - y) * (A[0] - x)) / area, w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const z = u * A[2] + v * B[2] + w * D[2], o = y * W + x;
      if (z >= depth[o]) continue;
      depth[o] = z;
      const mixed = (from, m) => u * from(a, m) + v * from(b, m) + w * from(d, m), nn = [0, 1, 2].map((m) => mixed((i, e) => N[i][e], m)), l = Math.hypot(...nn) || 1, dot = (nn[0] * sun[0] + nn[1] * sun[1] + nn[2] * sun[2]) / l, light = 0.5 + 0.12 * (nn[1] / l) + 0.62 * Math.max(0, dot);
      let col = [0, 1, 2].map((m) => mixed((i, e) => shape.color[i * 3 + e], m));
      if (pattern) col = pattern(col, [0, 1, 2].map((m) => mixed((i, e) => shape.position[i * 3 + e], m)), nn);
      for (let m = 0; m < 3; m++) out[o * 3 + m] = Math.min(255, col[m] * light * 235);
    }
  }
  return sharp(out, { raw: { width: W, height: T, channels: 3 } }).resize(wide, tall).png().toBuffer();
}
/** Several pictures in one, with a name under each row. */
export async function sheet(rows, file, wide = 420, tall = 320) {
  const across = Math.max(...rows.map((r) => r.pictures.length)), h = tall + 22;
  await sharp({ create: { width: across * wide, height: rows.length * h, channels: 3, background: "#ffffff" } }).composite(rows.flatMap((r, j) => [...r.pictures.map((input, i) => ({ input, left: i * wide, top: j * h })), { input: Buffer.from(`<svg width="${across * wide}" height="22"><text x="8" y="16" font-family="Helvetica" font-size="14">${r.name}</text></svg>`), left: 0, top: j * h + tall }])).png().toFile(file);
}
