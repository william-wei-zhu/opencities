// Animals that don't stand on four legs like the rest: birds that walk, seals and big lizards.
import { blend, egg, flesh, smooth } from "./beast-clay.mjs";

const none = [0, 0, 0];
/** Joints of a body whose legs are plain: `pivots` says where each one turns. */
const jointed = (H, pivots, { neck, tail, flipper = 0.2 }) => ({ soft: 0.03 * H, weigh(limb, x, y, z, most) {
  const Y = y / H, Z = z / H, p = pivots[limb];
  if (limb === 5) { const [B, P] = p, a = smooth(0, 1, ((Y - B[0]) * (P[0] - B[0]) + (Z - B[1]) * (P[1] - B[1])) / Math.hypot(P[0] - B[0], P[1] - B[1]) ** 2), q = smooth(0.7, 1.15, ((Y - B[0]) * (P[0] - B[0]) + (Z - B[1]) * (P[1] - B[1])) / Math.hypot(P[0] - B[0], P[1] - B[1]) ** 2); return neck === false ? none : [a, Math.min(a, q), 0]; }
  if (limb === 6) return [most * smooth(0, tail, Math.hypot(Y - p[0][0], Z - p[0][1])), 0, 0];
  if (!p) return none;
  return p.length > 1 ? [most * smooth(p[0][0] + 0.04, p[0][0] - 0.06, Y), smooth(p[1][0] + 0.03, p[1][0] - 0.03, Y), smooth(p[2][0] + 0.02, p[2][0] - 0.02, Y)] : [most * smooth(0, flipper, Math.hypot(Y - p[0][0], Z - p[0][1])), 0, 0];
} });

/** A bird that walks. `upright` is a penguin, and the others hold their back level. `tall` has the long thin neck and the small head of a rhea. */
export function bird(o) {
  const H = o.high, S = (p) => p.map((v) => v * H), c = o.coat, up = o.upright, tall = o.legs ?? (up ? 0.12 : 0.5), beak = { long: 0.12, deep: 0.03, ...o.beak }, tail = o.tail ?? (up ? 0.1 : 0.2);
  // Shares of the whole height, from the feet to the top of the head.
  const hip = up ? 0.16 : o.tall ? 0.52 : 0.46, hz = up ? 0.03 : 0.04, B = up ? [0.7, -0.01] : o.tall ? [0.67, -0.16] : [0.66, -0.17], P = up ? [0.84, -0.03] : o.tall ? [0.93, -0.3] : [0.86, -0.27], q = o.tall ? 0.52 : 1;
  const pieces = up
    ? [flesh([S([0, 0.09, 0.06, 0.1, 0.1]), S([0, 0.24, 0.02, 0.17, 0.165]), S([0, 0.45, -0.01, 0.175, 0.17]), S([0, 0.64, -0.005, 0.135, 0.13]), S([0, 0.76, -0.01, 0.095, 0.095])], { k: 0.05 * H, taper: 0, core: true })]
    : o.tall ? [flesh([S([0, 0.53, 0.3, 0.06, 0.06]), S([0, 0.59, 0.18, 0.15, 0.13]), S([0, 0.62, 0.01, 0.172, 0.155]), S([0, 0.645, -0.13, 0.105, 0.115])], { k: 0.06 * H, taper: 0, core: true })]
    : [flesh([S([0, 0.5, 0.32, 0.06, 0.05]), S([0, 0.54, 0.16, 0.155, 0.13]), S([0, 0.57, -0.02, 0.185, 0.17]), S([0, 0.62, -0.16, 0.13, 0.13])], { k: 0.06 * H, taper: 0, core: true })];
  pieces.push({ ...flesh(up ? [S([0, 0.7, -0.01, 0.105, 0.105]), S([0, 0.82, -0.02, 0.085, 0.09])] : o.tall ? [S([0, 0.64, -0.13, 0.08, 0.085]), S([0, 0.71, -0.22, 0.04, 0.045]), S([0, 0.82, -0.28, 0.026, 0.03]), S([0, 0.94, -0.3, 0.027, 0.03])] : [S([0, 0.63, -0.15, 0.11, 0.11]), S([0, 0.76, -0.23, 0.075, 0.08]), S([0, 0.86, -0.27, 0.07, 0.075])], { k: 0.05 * H * q, taper: 0 }), neck: true, limb: 5 });
  pieces.push({ ...egg(S([0, P[0] + 0.045 * q, P[1] - 0.03 * q]), S((up ? [0.082, 0.082, 0.105] : [0.078, 0.082, 0.1]).map((v) => v * q)), { k: 0.04 * H * q }), neck: true, limb: 5 });
  const foot = up ? 0.055 : 0.05, thick = up ? 0.045 : o.tall ? 0.018 : 0.026;
  for (const [limb, e] of [[3, -1], [4, 1]]) {
    const x = e * (up ? 0.085 : 0.08);
    if (up) pieces.push(egg(S([x, 0.03, -0.045]), S([0.055, 0.03, 0.11]), { limb, k: 0.03 * H }));
    else {
      pieces.push(flesh([S([x, hip + 0.02, hz, 0.075, 0.085]), S([x, hip * 0.72, hz + 0.02, 0.045, 0.05]), S([x, hip * 0.52, hz + 0.05, thick, thick]), S([x, 0.05, hz + 0.0, thick * 0.9, thick * 0.9])], { limb, k: 0.04 * H }));
      // Three toes to the front and one to the back, which a rhea doesn't have.
      for (const [a, b] of o.tall ? [[-0.05, -0.1], [0, -0.13], [0.05, -0.1]] : [[-0.07, -0.13], [0, -0.16], [0.07, -0.13], [0, 0.07]]) pieces.push(flesh([S([x, 0.03, hz, 0.02, 0.02]), S([x + a, 0.014, hz + b, 0.013, 0.012])], { limb, k: 0.015 * H, steps: 1 }));
    }
    // Wings lie against the sides. A penguin's hang down as flippers.
    pieces.push(up ? flesh([S([e * 0.15, 0.66, 0.0, 0.03, 0.05]), S([e * 0.2, 0.5, 0.01, 0.018, 0.055]), S([e * 0.215, 0.3, 0.03, 0.01, 0.03])], { limb: limb - 2, k: 0.02 * H }) : flesh([S([e * 0.13, 0.62, -0.08, 0.05, 0.09]), S([e * 0.155, 0.58, 0.08, 0.045, 0.11]), S([e * 0.09, 0.53, 0.3, 0.03, 0.05])], { k: 0.02 * H, core: true, taper: 0 }));
  }
  if (tail) pieces.push(flesh(up ? [S([0, 0.12, 0.13, 0.04, 0.025]), S([0, 0.035, 0.21, 0.03, 0.012])] : [S([0, 0.52, 0.28, 0.06, 0.035]), S([0, 0.5 - tail * 0.35, 0.28 + tail, 0.05, 0.016])], { limb: 6, k: 0.03 * H, steps: 2 }));
  const pivots = { 1: [[0.66, 0]], 2: [[0.66, 0]], 3: up ? [[0.12, 0.02], [0.02, 0], [0.01, 0]] : [[hip, hz], [hip * 0.52, hz + 0.05], [0.05, hz]], 5: [B, P], 6: [up ? [0.12, 0.13] : [0.52, 0.28]], 7: [P] };
  pivots[4] = pivots[3];
  const joints = jointed(H, pivots, { tail: tail || 0.1, flipper: 0.3 });
  const on = (a, b) => [P[0] + 0.045 * q + b * q, P[1] - 0.03 * q - a * q];
  const paint = ({ x, y, z, n, limb, w, near }) => {
    const Y = y / H, Z = z / H, X = Math.abs(x) / H; let k;
    if (up) {
      k = blend(c.front, c.back, smooth(-0.45, 0.05, n[2] + 0.4 * Math.abs(n[0]) * (limb === 0 ? 0.6 : 0)));
      if (limb === 1 || limb === 2) k = n[0] * x > 0 ? c.back : blend(c.front, c.back, 0.2);
      if (limb === 5 || near > 0.3) k = blend(k, c.head, smooth(0.35, 0.75, near));
    } else {
      k = blend(c.front, c.back, smooth(0.1, 0.7, n[1]));
      if (c.side) k = blend(k, c.side, smooth(0.45, 0.85, Math.abs(n[0])) * smooth(-0.14, -0.02, Z));
      if (limb === 5 || near > 0.1) k = blend(k, c.head, smooth(0.2, 0.7, near));
      if (limb === 6) k = c.back;
    }
    if (limb === 3 || limb === 4) k = blend(k, c.feet, up ? 1 : smooth(hip * 0.66, hip * 0.56, Y));
    return k;
  };
  const wires = (w, thin) => {
    const [y, z] = on(0.075, -0.012), d = beak.deep, l = beak.long, hook = beak.hook ? 0.05 : 0;
    w.net([[1, 0], [0.75, 0.55], [0.12, 1]].map(([s, t]) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return S([Math.cos(a) * d * 0.55 * s, y + Math.sin(a) * d * s - t * hook - t * d * 0.25, z - l * t]); })), c.beak, 5);
    if (beak.shield) w.ball(S([0, y + 0.055, z + 0.01]), S([0.03, 0.045, 0.035]), c.beak, 5, 6, 4);
    for (const e of [-1, 1]) {
      const [ey, ez] = on(0.045, 0.018), r = q < 1 ? 0.75 : 1; w.ball(S([e * 0.066 * q, ey, ez]), S([0.012 * r, 0.016 * r, 0.016 * r]), "#120d09", 5, thin ? 4 : 6, thin ? 2 : 4);
      if (o.crest) w.rod([[0.05, 0.035, 0.09, 0.006], [0.075, 0.045, 0.03, 0.011], [0.085, 0.03, -0.06, 0.009], [0.1, 0.0, -0.14, 0.002]].map(([a, b, f, r]) => { const [cy, cz] = on(f, b); return [...S([e * a, cy, cz]), r * H]; }), o.crest, 5, thin ? 3 : 5, thin ? 1 : 2);
    }
  };
  return { pieces, wires, joints, paint, at: { H, S, on, P, B }, pivots, marks: o.marks, near: 2400, far: 300, span: 1.9, mid: 0.52, ahead: 0, cell: 0.72 };
}

/** A fur seal, propped up on its front flippers. */
export function seal() {
  const H = 0.75, S = (p) => p.map((v) => v * H), B = [0.52, -0.55], P = [0.92, -0.78];
  const pieces = [
    flesh([S([0, 0.13, 1.05, 0.07, 0.06]), S([0, 0.2, 0.75, 0.17, 0.14]), S([0, 0.31, 0.3, 0.28, 0.27]), S([0, 0.43, -0.15, 0.3, 0.33]), S([0, 0.53, -0.45, 0.24, 0.27])], { k: 0.08 * H, taper: 0.05, core: true }),
    { ...flesh([S([0, 0.55, -0.42, 0.22, 0.25]), S([0, 0.72, -0.64, 0.165, 0.18]), S([0, 0.92, -0.78, 0.12, 0.13])], { k: 0.09 * H }), neck: true, limb: 5 },
    { ...flesh([S([0, 0.95, -0.76, 0.105, 0.105]), S([0, 0.96, -0.9, 0.092, 0.088]), S([0, 0.94, -1.03, 0.062, 0.058]), S([0, 0.935, -1.09, 0.042, 0.04])], { k: 0.05 * H }), neck: true, limb: 5 },
  ];
  for (const [limb, e] of [[1, -1], [2, 1]]) pieces.push(flesh([S([e * 0.24, 0.42, -0.36, 0.09, 0.14]), S([e * 0.31, 0.2, -0.42, 0.05, 0.1]), S([e * 0.36, 0.05, -0.38, 0.045, 0.09]), S([e * 0.5, 0.02, -0.22, 0.09, 0.02])], { limb, k: 0.07 * H }));
  for (const e of [-1, 1]) pieces.push(flesh([S([e * 0.05, 0.12, 1.0, 0.05, 0.045]), S([e * 0.13, 0.04, 1.16, 0.06, 0.022]), S([e * 0.2, 0.02, 1.36, 0.06, 0.012])], { limb: 6, k: 0.04 * H }));
  const pivots = { 1: [[0.42, -0.36]], 2: [[0.42, -0.36]], 5: [B, P], 6: [[0.13, 0.95]], 3: [[0.2, 0.8], [0.1, 0.9], [0.05, 1]], 7: [P] }; pivots[4] = pivots[3];
  const paint = ({ y, z, n, limb, near }) => { let k = blend("#5a4a3c", "#453a30", smooth(0, 0.8, n[1])); k = blend(k, "#7d6a55", smooth(-0.1, -0.7, n[1]) * 0.7); k = blend(k, "#6d5b49", smooth(0.3, 0.9, near) * 0.5); if (z / H < -1.05 && y / H > 0.93) k = blend(k, "#15110f", 1); return limb === 1 || limb === 2 || limb === 6 ? blend(k, "#2c2621", 0.75) : k; };
  const wires = (w, thin) => { for (const e of [-1, 1]) { w.ball(S([e * 0.08, 0.99, -0.92]), S([0.012, 0.018, 0.018]), "#0d0a08", 5, thin ? 4 : 6, thin ? 2 : 4); w.leaf(S([e * 0.1, 0.98, -0.77]), S([e * 0.14, 0.93, -0.7]), 0.014 * H, [e, 0.3, 0], "#4a3d32", "#3a3028", 5, 0.3); } };
  return { pieces, wires, joints: jointed(H, pivots, { tail: 0.3 }), paint, at: { H, S, P, B }, pivots, near: 2600, far: 360, span: 3.6, mid: 0.5, ahead: -0.1 };
}

/** A water monitor: low and long, with legs that stand out to the sides. */
export function lizard() {
  const H = 0.24, S = (p) => p.map((v) => v * H), B = [0.72, -1.15], P = [0.86, -1.75];
  const pieces = [
    flesh([S([0, 0.66, 1.0, 0.24, 0.24]), S([0, 0.62, 0.3, 0.42, 0.34]), S([0, 0.64, -0.5, 0.42, 0.33]), S([0, 0.7, -1.0, 0.3, 0.25])], { k: 0.12 * H, taper: 0, core: true }),
    { ...flesh([S([0, 0.7, -0.95, 0.29, 0.25]), S([0, 0.8, -1.4, 0.2, 0.18]), S([0, 0.86, -1.75, 0.17, 0.15])], { k: 0.1 * H }), neck: true, limb: 5 },
    { ...flesh([S([0, 0.87, -1.7, 0.18, 0.16]), S([0, 0.86, -1.98, 0.17, 0.135]), S([0, 0.83, -2.3, 0.115, 0.09]), S([0, 0.82, -2.48, 0.085, 0.065])], { k: 0.06 * H }), neck: true, limb: 5 },
    flesh([S([0, 0.64, 0.95, 0.23, 0.23]), S([0, 0.45, 1.7, 0.13, 0.17]), S([0, 0.24, 2.7, 0.07, 0.12]), S([0, 0.12, 3.9, 0.025, 0.05])], { limb: 6, k: 0.12 * H, steps: 4 }),
  ];
  for (const [limb, e, z] of [[1, -1, -0.7], [2, 1, -0.7], [3, -1, 0.8], [4, 1, 0.8]]) { pieces.push(flesh([S([e * 0.25, 0.64, z, 0.14, 0.16]), S([e * 0.66, 0.56, z + 0.08, 0.1, 0.11]), S([e * 0.72, 0.28, z - 0.02, 0.075, 0.08]), S([e * 0.75, 0.07, z - 0.08, 0.07, 0.07])], { limb, k: 0.1 * H })); for (const a of [-0.13, 0, 0.13]) pieces.push(flesh([S([e * 0.75, 0.06, z - 0.08, 0.05, 0.05]), S([e * 0.75 + a, 0.03, z - 0.36, 0.024, 0.024])], { limb, k: 0.04 * H, steps: 1 })); }
  const pivots = { 1: [[0.64, -0.7], [0.4, -0.66], [0.1, -0.78]], 3: [[0.64, 0.8], [0.4, 0.84], [0.1, 0.72]], 5: [B, P], 6: [[0.62, 1.0]], 7: [P] }; pivots[2] = pivots[1]; pivots[4] = pivots[3];
  const paint = ({ x, z, n, limb }) => { const Z = z / H, X = Math.abs(x) / H; let k = blend("#3a352a", "#2c281f", smooth(0, 0.8, n[1])); k = blend(k, "#a89a68", smooth(-0.1, -0.7, n[1])); const band = 0.5 + 0.5 * Math.sin(Z * 9), dot = 0.5 + 0.5 * Math.sin(X * 24 + 1); return blend(k, "#a8965a", smooth(0.75, 0.95, band) * (limb === 6 ? 0.8 : smooth(0.45, 0.8, dot)) * 0.8); };
  const wires = (w, thin) => { for (const e of [-1, 1]) w.ball(S([e * 0.155, 0.93, -2.0]), S([0.025, 0.04, 0.045]), "#120d09", 5, thin ? 4 : 6, thin ? 2 : 4); };
  return { pieces, wires, joints: jointed(H, pivots, { tail: 2.6 }), paint, at: { H, S, P, B }, pivots, near: 2800, far: 420, span: 8, mid: 0.4, ahead: -0.8, cell: 1.5 };
}
