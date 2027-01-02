// Shapes an animal the way a sculptor does: bones first, then flesh that melts together at the shoulders and hips. It works in meters, and the animal faces -z.
import { MeshoptSimplifier } from "meshoptimizer";

const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Two distances that melt into each other over `k` meters. */
const melt = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** A smooth curve through some points, each with any number of values. */
export function curve(points, steps = 4) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  return [...out, points.at(-1)];
}

/** A piece of flesh along a curve of [x, y, z, half its width, half its depth]. `limb` is what moves it, and `k` how far it melts into the body. */
export function flesh(points, { limb = 0, k = 0.05, core = limb === 0, steps = 4, /** How much narrower it is at the top than below. */ taper = 0 } = {}) {
  const at = curve(points, steps).map((p) => [p[0], p[1], p[2], Math.max(0.002, p[3]), Math.max(0.002, p[4])]);
  const parts = at.slice(1).map((b, i) => {
    const a = at[i], along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...along) || 1e-6, d = along.map((n) => n / long);
    // Its width lies as far to the side as the curve allows.
    const side = unit([1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]]), deep = cross(d, side);
    return { a, b, d, long, side, deep };
  });
  const box = [0, 1, 2].flatMap((i) => [Math.min(...at.map((p) => p[i] - Math.max(p[3], p[4]))), Math.max(...at.map((p) => p[i] + Math.max(p[3], p[4])))]);
  return { limb, k, core, box, far(x, y, z) {
    let best = Infinity;
    for (const { a, b, d, long, side, deep } of parts) {
      const px = x - a[0], py = y - a[1], pz = z - a[2], on = px * d[0] + py * d[1] + pz * d[2], t = clamp(on / long), h = mix(a[4], b[4], t), past = on - t * long;
      const u = px * side[0] + py * side[1] + pz * side[2], v = px * deep[0] + py * deep[1] + pz * deep[2], w = mix(a[3], b[3], t) * (1 - taper * clamp(v / h, -1, 1)), e = Math.min(w, h);
      const k0 = Math.hypot(u / w, v / h, past / e), k1 = Math.hypot(u / (w * w), v / (h * h), past / (e * e)), far = k1 < 1e-9 ? -e : (k0 * (k0 - 1)) / k1;
      if (far < best) best = far;
    }
    return best;
  } };
}
/** An egg of flesh: its middle and half its size. */
export const egg = ([x, y, z], [a, b, c], more = {}) => ({ limb: 0, k: 0.05, core: !more.limb, box: [x - a, x + a, y - b, y + b, z - c, z + c], ...more, far(px, py, pz) {
  const u = px - x, v = py - y, w = pz - z, k0 = Math.hypot(u / a, v / b, w / c), k1 = Math.hypot(u / (a * a), v / (b * b), w / (c * c));
  return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
} });

const farOf = (pieces) => {
  const core = pieces.filter((p) => p.core), limbs = pieces.filter((p) => !p.core), groups = [...new Set(limbs.map((p) => p.limb))].map((id) => limbs.filter((p) => p.limb === id));
  /** At least this far from a piece, by its box. */
  const least = ({ box: b }, x, y, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - y, 0, y - b[3]), Math.max(b[4] - z, 0, z - b[5]));
  return (x, y, z) => {
    let body = Infinity;
    for (const p of core) if (body === Infinity || least(p, x, y, z) < body + p.k) body = body === Infinity ? p.far(x, y, z) : melt(body, p.far(x, y, z), p.k);
    // Legs melt into the body, never into each other.
    let all = body;
    for (const g of groups) { if (g.every((p) => least(p, x, y, z) > all + 0.1)) continue; let own = Infinity, k = 0; for (const p of g) { own = own === Infinity ? p.far(x, y, z) : melt(own, p.far(x, y, z), p.k); k = Math.max(k, p.join ?? p.k); } all = Math.min(all, melt(body, own, k)); }
    return all;
  };
};

/** The skin around the flesh, as small triangles with corners that are shared. */
function skin(far, box, cell) {
  const [x0, y0, z0, x1, y1, z1] = box, n = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((y1 - y0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1], [nx, ny, nz] = n, field = new Float32Array(nx * ny * nz).fill(1e3), at = (i, j, k) => (k * ny + j) * nx + i, B = 6;
  // Only the blocks that the skin can run through are worked out.
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const mid = far(x0 + (i + B / 2) * cell, y0 + (j + B / 2) * cell, z0 + (k + B / 2) * cell), full = Math.abs(mid) < cell * B * 2.2;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) field[at(a, b, c)] = full ? far(x0 + a * cell, y0 + b * cell, z0 + c * cell) : mid;
  }
  const position = [], index = [], ids = new Map(), corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k), v = corners.map((c) => field[o + c]), inside = v.filter((d) => d < 0).length;
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of edges) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); m++; }
    ids.set(o, position.length / 3);
    position.push(x0 + (i + sx / m) * cell, y0 + (j + sy / m) * cell, z0 + (k + sz / m) * cell);
  }
  const quad = (a, b, c, d, flip) => { const q = [a, b, c, d].map((o) => ids.get(o)); if (q.some((e) => e === undefined)) return; index.push(...(flip ? [q[0], q[2], q[1], q[1], q[2], q[3]] : [q[0], q[1], q[2], q[1], q[3], q[2]])); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k), s = field[o] < 0, X = 1, Y = nx, Z = nx * ny;
    if (s !== field[o + X] < 0) quad(o - Y - Z, o - Z, o - Y, o, !s);
    if (s !== field[o + Y] < 0) quad(o - X - Z, o - X, o - Z, o, !s);
    if (s !== field[o + Z] < 0) quad(o - X - Y, o - Y, o - X, o, !s);
  }
  return { position: new Float32Array(position), index: new Uint32Array(index) };
}

/** Thin things that flesh can't hold, such as antlers, ears and eyes. They are made corner by corner. */
export function wire() {
  const p = [], n = [], idx = [], tag = [];
  const w = {
    p, n, idx, tag,
    net(rows, color, limb, closed = true) {
      const base = p.length / 3, m = rows.length, c = rows[0].length;
      rows.forEach((row, j) => row.forEach((q, i) => {
        const side = closed ? [row[(i + 1) % c], row[(i + c - 1) % c]] : [row[Math.min(c - 1, i + 1)], row[Math.max(0, i - 1)]], a = side[0].map((v, k) => v - side[1][k]), b = rows[Math.min(m - 1, j + 1)][i].map((v, k) => v - rows[Math.max(0, j - 1)][i][k]);
        let out = cross(a, b); if (Math.hypot(...out) < 1e-12) out = q.map((v, k) => v - rows[j ? 0 : m - 1][0][k]);
        p.push(...q); n.push(...unit(out)); tag.push({ color: typeof color === "function" ? color(j / (m - 1), i / c) : color, limb });
      }));
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < (closed ? c : c - 1); i++) { const a = base + j * c + i, b = base + j * c + ((i + 1) % c), d = a + c, e = b + c; idx.push(a, b, d, b, e, d); }
    },
    /** A round rod along a curve of [x, y, z, thickness], such as a horn. */
    rod(points, color, limb, sides = 6, steps = 3) {
      const at = curve(points, steps);
      let ref = [1, 0, 0];
      w.net(at.map((q, j) => {
        const a = at[Math.max(0, j - 1)], b = at[Math.min(at.length - 1, j + 1)], d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const u = unit(cross(Math.abs(d[0] * ref[0] + d[1] * ref[1] + d[2] * ref[2]) > 0.95 ? [0, 1, 0.3] : ref, d)), v = cross(d, u); ref = cross(u, d).map((e) => e); ref = unit(cross(d, u));
        return Array.from({ length: sides }, (_, i) => { const t = (i / sides) * Math.PI * 2; return [0, 1, 2].map((k) => q[k] + (Math.cos(t) * u[k] + Math.sin(t) * v[k]) * q[3]); });
      }), color, limb);
    },
    ball([x, y, z], [a, b, c], color, limb, sides = 6, rings = 4) {
      w.net(Array.from({ length: rings + 1 }, (_, j) => { const f = (j / rings - 0.5) * Math.PI, r = Math.max(0.02, Math.cos(f)); return Array.from({ length: sides }, (_, i) => { const t = (i / sides) * Math.PI * 2; return [x + a * r * Math.cos(t), y + b * Math.sin(f), z - c * r * Math.sin(t)]; }); }), color, limb);
    },
    /** An ear: a cupped leaf from its root to its tip. `out` is the side it opens to. */
    leaf(root, tip, wide, out, color, inner, limb, cup = 0.35, shape = [0.55, 0.95, 1, 0.72, 0.05]) {
      const d = tip.map((v, k) => v - root[k]), side = unit(cross(d, out)), o = unit(cross(side, d));
      for (const [k, paint] of [[0, color], [0.004, inner]]) w.net(shape.map((s, j) => { const t = j / (shape.length - 1); return [-1, -0.5, 0.5, 1].map((e) => [0, 1, 2].map((q) => root[q] + d[q] * t + side[q] * e * wide * s + o[q] * (wide * cup * s * (e * e) + k))); }), paint, limb, false);
    },
  };
  return w;
}

const hex = (c) => (typeof c === "string" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : c);
export const blend = (a, b, t) => { const p = hex(a), q = hex(b); return p.map((v, i) => mix(v, q[i], clamp(t))); };

/** Turns the pieces into the shapes that the map draws: one for up close, and one for far away. */
export async function cast({ pieces, wires, joints, paint, cell, near = 3400, far = 420 }) {
  await MeshoptSimplifier.ready;
  const edge = (i, f) => f(...pieces.map((p) => p.box[i])), g = cell * 3, dist = farOf(pieces), raw = skin(dist, [edge(0, Math.min) - g, edge(2, Math.min) - g, edge(4, Math.min) - g, edge(1, Math.max) + g, edge(3, Math.max) + g, edge(5, Math.max) + g], cell), e = cell * 0.4;
  const slope = (x, y, z) => unit([dist(x + e, y, z) - dist(x - e, y, z), dist(x, y + e, z) - dist(x, y - e, z), dist(x, y, z + e) - dist(x, y, z - e)]);
  const count = raw.position.length / 3, extra = new Float32Array(count * 6), corner = [];
  const limbs = [...new Set(pieces.filter((p) => !p.core).map((p) => p.limb))].map((id) => pieces.filter((p) => p.limb === id)), neck = pieces.filter((p) => p.neck);
  for (let i = 0; i < count; i++) {
    let [x, y, z] = raw.position.subarray(i * 3, i * 3 + 3);
    // Onto the skin itself, which the small cubes only come near to.
    for (let s = 0; s < 2; s++) { const n = slope(x, y, z), d = dist(x, y, z); x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; }
    raw.position.set([x, y, z], i * 3);
    const n = slope(x, y, z); let limb = 0, most = 0, near = Infinity;
    let body = Infinity; for (const p of pieces) if (p.core) body = Math.min(body, p.far(x, y, z));
    for (const g of limbs) { let d = Infinity; for (const p of g) d = Math.min(d, p.far(x, y, z)); if (d < near) { near = d; limb = g[0].limb; } }
    const soft = joints.soft ?? 0.06;
    most = limb ? smooth(-soft, soft, body - near) : 0;
    if (!most) limb = 0;
    const w = limb ? joints.weigh(limb, x, y, z, most) : neck.length ? joints.weigh(5, x, y, z, 1) : [0, 0, 0];
    const own = limb || (w[0] > 0 ? 5 : 0), color = hex(paint({ x, y, z, n, limb: own, w, near: neck.length ? joints.weigh(5, x, y, z, 1)[0] : 0 }));
    corner.push({ n, color, limb: own, w });
    extra.set([...color, n[0] * 0.4, n[1] * 0.4, n[2] * 0.4], i * 6);
  }
  const shape = (most, thin, slack) => {
    const [index] = MeshoptSimplifier.simplifyWithAttributes(raw.index, raw.position, 3, extra, 6, [0.5, 0.5, 0.5, 0.35, 0.35, 0.35], null, most * 3, slack);
    const used = new Map(), out = { position: [], normal: [], color: [], limb: [], index: [] };
    const push = (p, n, c, l, w) => { out.position.push(...p); out.normal.push(...n); out.color.push(...c); out.limb.push(l, ...w); return out.position.length / 3 - 1; };
    for (const v of index) { if (!used.has(v)) used.set(v, push(raw.position.subarray(v * 3, v * 3 + 3), corner[v].n, corner[v].color, corner[v].limb, corner[v].w)); out.index.push(used.get(v)); }
    const w = wire(); wires?.(w, thin);
    const base = out.position.length / 3;
    // A mane (9) bends with the neck that it grows on, and horns and ears go where the head goes.
    w.tag.forEach(({ color, limb }, i) => { const p = w.p.slice(i * 3, i * 3 + 3), at = limb === 8 || limb === 5 ? [1, 1, 0] : joints.weigh(limb === 9 ? 5 : limb, ...p, 1); push(p, w.n.slice(i * 3, i * 3 + 3), hex(color), limb === 9 ? 5 : limb, at); });
    for (const v of w.idx) out.index.push(base + v);
    return out;
  };
  return { near: shape(near, false, 0.02), far: shape(far, true, 0.2), raw: raw.index.length / 3 };
}
