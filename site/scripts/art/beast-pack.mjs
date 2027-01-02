// Writes an animal into one small file: a few words about it, then its shape for up close and for far away. explore/beast-shape.ts reads it.

const round = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : Array.isArray(v) ? v.map(round) : v);
/** How far the neck and the head turn, and the body leans forward, until the mouth is in the grass, or as low as it gets. */
export function graze({ 3: [hip], 5: [B, P], 7: [mouth] }, trunk) {
  if (hip[0] < 0.2) return [-0.35, -0.55, 0];
  // A trunk reaches the ground by itself.
  if (trunk) return [-0.08, -0.1, 0];
  const spin = ([y, z], [oy, oz], a) => [oy + Math.cos(a) * (y - oy) - Math.sin(a) * (z - oz), oz + Math.sin(a) * (y - oy) + Math.cos(a) * (z - oz)], nod = Math.atan2(P[0] - mouth[0], P[1] - mouth[1]), most = 0.35 + 1.6 * Math.hypot(P[0] - B[0], P[1] - B[1]);
  let best = [0, 0, 0], low = Infinity;
  for (let c = 0; c <= 0.24; c += 0.04) for (let a = 0; a <= most; a += 0.02) {
    // The head hangs steeply whatever the neck does, and it bends only as far as a neck allows.
    const b = Math.max(-0.8, Math.min(1.1, nod - 1.05 + a + c)), [y] = spin(spin(spin(mouth, P, b), B, -a), hip, -c);
    if (y < 0.04) return [-a, b, -c];
    if (y < low) { low = y; best = [-a, b, -c]; }
  }
  return best;
}
/** What the file says about a body, besides its shape. A test compares it with every file, so none falls behind these scripts. */
export const aboutOf = ({ at, pivots, marks, trunk }) => ({ legs: [1, 3].map((i) => round(pivots[i])), neck: round(pivots[5]), tail: round(pivots[6][0]), mouth: round(pivots[7][0]), graze: round(graze(pivots, trunk)), paws: Boolean(at.l?.paw), trunk: trunk?.long ?? 0, marks: marks ?? null });
export function pack(animal, { near, far }) {
  const { H } = animal.at, all = [near, far], unit = Math.max(...all.flatMap((s) => s.position.map(Math.abs))) / 32767;
  const about = { high: H, unit, ...aboutOf(animal), sizes: all.map((s) => [s.position.length / 3, s.index.length]) };
  const head = Buffer.from(JSON.stringify(about)), padded = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]), size = Buffer.alloc(4); size.writeUInt32LE(padded.length);
  const bytes = (a) => { const b = Buffer.from(a.buffer); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); }, whole = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return Buffer.concat([size, padded, ...all.flatMap((s) => {
    const n = s.position.length / 3, place = new Int16Array(n * 4), out = new Int8Array(n * 4), color = new Uint8Array(n * 4), move = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { place[i * 4 + k] = Math.round(s.position[i * 3 + k] / unit); out[i * 4 + k] = Math.round(s.normal[i * 3 + k] * 127); color[i * 4 + k] = whole(s.color[i * 3 + k]); move[i * 4 + k] = whole(s.limb[i * 4 + 1 + k]); }
      move[i * 4 + 3] = s.limb[i * 4];
    }
    return [place, out, color, move, new Uint16Array(s.index)].map(bytes);
  })]);
}
