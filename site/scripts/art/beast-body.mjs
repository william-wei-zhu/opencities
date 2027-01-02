// The bodies that wild animals share. Everything is told in shares of the height at the shoulder, so one body gives a deer, a bear or a cat.
import { blend, egg, flesh, smooth } from "./beast-clay.mjs";

const lerp = (a, b, t) => a + (b - a) * t;
/** What moves a part: 0 the body, 1 and 2 the front legs, 3 and 4 the back legs, 5 the neck and head, 6 the tail, 7 a trunk, 8 horns that only some have, 9 a mane. */
export function fourLegs(o) {
  const H = o.high, b = { long: 1.05, chest: 0.5, belly: 0.5, rump: 1, back: 0.97, wide: 0.17, fat: 0.17, hips: 0.15, front: 0.1, rear: 0.12, ...o.body };
  const n = { long: 0.55, rise: 0.8, low: 0.24, base: [0.1, 0.2], top: [0.065, 0.1], bend: 0.03, ...o.neck }, h = { long: 0.36, nod: 0.55, skull: [0.075, 0.09], brow: [0.07, 0.085], mid: [0.048, 0.062], nose: [0.036, 0.042], ...o.head };
  const l = { apart: 0.1, elbow: 0.56, knee: 0.32, ankle: 0.09, arm: [0.055, 0.09], fore: [0.034, 0.045], cannon: [0.019, 0.023], hoof: [0.026, 0.036], thigh: [0.075, 0.17], shin: [0.04, 0.06], shank: [0.021, 0.028], stifle: 0.56, hock: 0.36, back: 0.12, lean: 0.03, step: 0.02, ...o.legs };
  const zf = -b.long / 2, zb = b.long / 2, cut = (top, bottom) => [(top + bottom) / 2, (top - bottom) / 2], S = (p) => p.map((v) => v * H), low = 1 - b.chest;
  const ring = (z, top, bottom, w) => { const [y, d] = cut(top, bottom); return S([0, y, z, w, d]); };
  const pieces = [flesh([
    ring(zf - b.front, 0.9, low + 0.13, b.wide * 0.55), ring(zf, 1, low + 0.01, b.wide * 0.92), ring(lerp(zf, zb, 0.3), lerp(1, b.back, 0.75), low, b.wide * 1.06), ring(lerp(zf, zb, 0.62), b.back, lerp(low, b.belly, 0.5), b.fat * 1.04),
    ring(lerp(zf, zb, 0.86), b.rump, b.belly + 0.02, b.hips * 1.02), ring(zb + b.rear * 0.35, b.rump - 0.025, b.belly + 0.13, b.hips * 0.95), ring(zb + b.rear, b.rump - 0.09, b.belly + 0.24, b.hips * 0.6),
  ], { k: 0.05 * H, taper: b.taper ?? 0.16 })];
  // The neck goes up from between the shoulders to the back of the skull.
  const B = [1 - n.low, zf + 0.02], P = [B[0] + Math.sin(n.rise) * n.long, B[1] - Math.cos(n.rise) * n.long], M = [lerp(B[0], P[0], 0.5) - n.bend, lerp(B[1], P[1], 0.5) - n.bend * 0.4];
  pieces.push({ ...flesh([S([0, B[0], B[1] + 0.06, ...n.base]), S([0, M[0], M[1], ...n.base.map((v, i) => lerp(v, n.top[i], 0.6))]), S([0, P[0], P[1], ...n.top])], { k: 0.1 * H }), neck: true });
  const dy = -Math.sin(h.nod), dz = -Math.cos(h.nod), on = (t, up = 0) => [P[0] + dy * h.long * t + up * -dz, P[1] + dz * h.long * t + up * dy], node = (t, [w, d], up = 0) => { const [y, z] = on(t, up); return S([0, y, z, w, d]); };
  // Its forehead makes one line with its nose, so the thinner parts hang from the same line.
  const line = h.line ?? 0.6, up = (d) => (h.skull[1] - d[1]) * line, stop = h.stop ?? 0;
  pieces.push({ ...flesh([node(-0.02, h.skull.map((v) => v * 0.82)), node(0.2, h.skull), node(0.42, h.brow, up(h.brow)), node(0.68, h.mid, up(h.mid) - stop), node(0.92, h.nose, up(h.nose) - stop * 1.3), node(1, h.nose.map((v) => v * 0.86), up(h.nose) - stop * 1.4)], { k: 0.045 * H }), neck: true });
  if (h.cheek) for (const e of [-1, 1]) pieces.push({ ...egg(S([e * h.skull[0] * 0.55, ...on(0.36, -h.skull[1] * 0.35)]), S(h.cheek), { k: 0.05 * H }), neck: true });
  if (h.jaw) pieces.push({ ...flesh([node(0.3, [h.skull[0] * 0.7, h.jaw], -h.skull[1] * 0.45), node(0.62, [h.mid[0] * 0.85, h.jaw * 0.75], -h.mid[1] * 0.45 - stop), node(0.92, [h.nose[0] * 0.85, h.jaw * 0.6], -h.nose[1] * 0.4 - stop)], { k: 0.03 * H }), neck: true });
  for (const m of o.more?.({ S, on, P, B, zf, zb }) ?? []) pieces.push(m);
  const melt = (l.melt ?? 0.055) * H, pin = l.pillar ? 1 : 0.88, knob = l.pillar ? 1.06 : 1.45;
  const paw = l.paw, knee = [l.knee, zf + (l.kneeAt ?? 0.015)];
  for (const [limb, e] of [[1, -1], [2, 1]]) {
    const x = e * l.apart, y1 = l.ankle;
    pieces.push(flesh([S([x * 0.95, 0.84, zf + 0.0, l.arm[0] * 0.85, l.arm[1] * 1.15]), S([x * 1.12, l.elbow + 0.08, zf + 0.03, l.arm[0], l.arm[1]]), S([x * 1.05, lerp(l.elbow, knee[0], 0.45), zf + 0.035, l.fore[0] * 1.2, l.fore[1] * 1.25]), S([x, knee[0], knee[1], ...l.fore.map((v) => v * pin)]), S([x, lerp(knee[0], y1, 0.45), zf + l.lean, ...l.cannon]), S([x, y1, zf + l.lean, l.cannon[0] * 1.2, l.cannon[1] * 1.25])], { limb, k: melt }));
    pieces.push(paw ? egg(S([x, paw[1] * 0.8, zf + l.lean - paw[2] * 0.42]), S(paw), { limb, k: 0.05 * H }) : flesh([S([x, y1, zf + l.lean, l.cannon[0] * 1.15, l.cannon[1] * 1.15]), S([x, 0.045, zf + l.lean - 0.03, l.hoof[0] * 0.9, l.hoof[1] * 0.85]), S([x, 0.012, zf + l.lean - 0.045, ...l.hoof])], { limb, k: 0.02 * H, steps: 2 }));
  }
  const hx = l.apartBack ?? l.apart, hock = [l.hock, zb + l.back];
  for (const [limb, e] of [[3, -1], [4, 1]]) {
    const x = e * hx, y1 = l.ankle, end = zb + l.back + l.step;
    pieces.push(flesh([S([x * 0.8, b.rump - 0.2, zb + 0.0, l.thigh[0] * 0.9, l.thigh[1] * 0.95]), S([x * 1.02, l.stifle + 0.09, zb - 0.025, ...l.thigh]), S([x * 1.08, lerp(l.stifle, hock[0], 0.4), zb + l.back * 0.3, ...l.shin.map((v) => v * 1.15)]), S([x, hock[0], hock[1], ...l.shank.map((v) => v * knob)]), S([x, lerp(hock[0], y1, 0.4), lerp(hock[1], end, 0.45), ...l.shank]), S([x, y1, end, l.shank[0] * 1.15, l.shank[1] * 1.15])], { limb, k: melt }));
    const fz = end;
    pieces.push(paw ? egg(S([x, paw[1] * 0.78, fz - paw[2] * 0.42]), S([paw[0] * 0.92, paw[1] * 0.95, paw[2] * 1.05]), { limb, k: 0.05 * H }) : flesh([S([x, y1, fz, l.shank[0] * 1.1, l.shank[1] * 1.1]), S([x, 0.045, fz - 0.03, l.hoof[0] * 0.88, l.hoof[1] * 0.85]), S([x, 0.012, fz - 0.045, l.hoof[0] * 0.95, l.hoof[1]])], { limb, k: 0.02 * H, steps: 2 }));
  }
  const t = o.tail ? { long: 0.15, thick: [0.03, 0.03, 0.012], drop: 1.2, curl: 0, ...o.tail } : null, T = [b.rump - 0.11, zb + b.rear * 0.82];
  if (t) {
    const at = []; let y = T[0], z = T[1], a = t.drop;
    for (let i = 0; i <= 4; i++) { const w = i < 2 ? lerp(t.thick[0], t.thick[1], i / 2) : lerp(t.thick[1], t.thick[2], (i - 2) / 2); at.push(S([0, y, z, w * (t.flat ?? 1), w])); y -= Math.sin(a) * t.long / 4; z += Math.cos(a) * t.long / 4; a += t.curl / 4; }
    pieces.push(flesh(at, { limb: 6, k: 0.04 * H, steps: 3 }));
  }
  const pivots = { 1: [[0.8, zf + 0.02], [knee[0], knee[1]], [l.ankle, zf + l.lean]], 3: [[b.rump - 0.2, zb], [hock[0], hock[1]], [l.ankle, zb + l.back + l.step]], 5: [B, P], 6: [T], 7: [on(0.9)] };
  pivots[2] = pivots[1]; pivots[4] = pivots[3];
  const nd = [Math.sin(n.rise), -Math.cos(n.rise)];
  const joints = { soft: 0.035 * H, weigh(limb, x, y, z, most) {
    const Y = y / H, Z = z / H;
    if (limb >= 1 && limb <= 4) {
      const p = pivots[limb], band = 0.045;
      // The top of a leg goes along little by little, or the shoulder would tear.
      return [most * smooth(p[0][0] + 0.1, p[0][0] - 0.16, Y), smooth(p[1][0] + band, p[1][0] - band, Y), smooth(p[2][0] + 0.025, p[2][0] - 0.02, Y)];
    }
    if (limb === 5) {
      const s = (Y - B[0]) * nd[0] + (Z - B[1]) * nd[1], a = smooth(-0.02, n.long * 0.75, s), r = (Y - P[0]) * dy + (Z - P[1]) * dz, q = smooth(-0.07, 0.1, r * 1.0) * smooth(n.long * 0.55, n.long * 0.95, s + 0.12 * Math.max(0, -nd[1]));
      return [a, Math.min(a, q), 0];
    }
    if (limb === 6) return [most * smooth(-0.02, (t?.long ?? 0.1) * 0.9, Math.hypot(Y - T[0], Z - T[1])), 0, 0];
    if (limb === 7) { const s = Math.hypot(Y - pivots[7][0][0], Z - pivots[7][0][1]); return [1, 1, most * smooth(0, o.trunk?.long ?? 0.8, s)]; }
    return [0, 0, 0];
  } };
  const at = { S, H, on, P, B, T, zf, zb, b, n, h, l, t }, eye = o.eye ?? {};
  const wires = (w, thin) => {
    const ea = { long: 0.13, wide: 0.05, at: 0.08, out: 0.75, back: 0.25, side: 0.72, high: 0.55, inner: "#c9b8a4", ...o.ears };
    for (const e of [-1, 1]) {
      if (ea.long) {
        const [y, z] = on(ea.at, h.skull[1] * ea.high), root = S([e * h.skull[0] * ea.side, y, z]), dir = [e * ea.out, 1, ea.back], q = Math.hypot(...dir), tip = root.map((v, k) => v + (dir[k] / q) * ea.long * H);
        w.leaf(root, tip, ea.wide * H, [e * (ea.face ?? 0.55), 0.1, -1], ea.color ?? o.coat.base, ea.inner, 5, ea.cup ?? 0.4, ea.shape);
      }
      if (!thin || o.high > 1.2) { const [y, z] = on(eye.at ?? 0.34, h.skull[1] * (eye.high ?? 0.32)), r = (eye.r ?? 0.0125) * H; w.ball(S([e * h.skull[0] * (eye.side ?? 0.86), y, z]), [r * 0.7, r, r * 1.15], eye.color ?? "#120d09", 5, thin ? 4 : 7, thin ? 2 : 5); }
    }
    o.wires?.(w, at, thin);
  };
  return { pieces, wires, joints, paint: o.paint(at, o.coat), at, pivots, marks: o.marks, trunk: o.trunk, cell: o.cell, near: o.near, far: o.far, span: o.span, mid: o.mid, ahead: o.ahead };
}

/** The usual coat: darker above, paler below, with its own legs, face and rump. Each color is optional. */
export const coat = ({ H, on, P, zb, zf, b, h, l, T, t }, c) => {
  const mid = b.belly;
  return ({ x, y, z, n, limb, w, near }) => {
    const Y = y / H, Z = z / H, X = Math.abs(x) / H; let k = c.base;
    if (c.back) k = blend(k, c.back, smooth(b.back - (c.saddle ?? 0.2), b.back + 0.01, Y) * smooth(0.1, 0.8, n[1]) * (limb === 5 ? 0.6 : 1));
    if (c.belly && limb !== 5) k = blend(k, c.belly, smooth(-0.25, -0.75, n[1]) * smooth(mid + 0.2, mid + 0.05, Y) * (limb && limb < 5 ? smooth(l.elbow - 0.15, l.elbow, Y) : 1));
    if (limb >= 1 && limb <= 4) {
      if (c.legs) k = blend(k, c.legs, smooth(l.elbow + (c.legsUp ?? 0.03), l.elbow - 0.16 + (c.legsUp ?? 0), Y));
      if (c.inner) k = blend(k, c.inner, smooth(0.2, 0.75, -Math.sign(x) * n[0]) * smooth(l.knee - 0.05, l.elbow, Y));
      if (c.socks) k = blend(k, c.socks, smooth((c.socksUp ?? l.knee) + 0.03, (c.socksUp ?? l.knee) - 0.04, Y));
      if (c.hoof) k = blend(k, c.hoof, smooth(0.045, 0.03, Y));
    }
    if (c.rump) { const [r, up] = [c.rumpWide ?? 0.12, T[0] - 0.02], d = Math.hypot(X, (Y - up + (c.rumpLow ?? 0.05)) * (c.rumpTall ?? 0.8)); k = blend(k, c.rump, smooth(r, r - 0.035, d) * smooth(zb - 0.06, zb + 0.02, Z) * smooth(0.0, 0.35, n[2] + 0.25)); }
    if (limb === 6 && c.tail) k = blend(k, c.tail, smooth(0, 0.25, w[0]));
    if (limb === 6 && c.tip) k = blend(k, c.tip, smooth(c.tipFrom ?? 0.72, (c.tipFrom ?? 0.72) + 0.1, w[0]));
    // The neck's color runs down over the shoulders, so no edge shows where a leg begins.
    if (c.neck) k = blend(k, c.neck, smooth(0.1, 0.75, near) * (limb === 1 || limb === 2 ? smooth(0.3, 0.75, Y) : 1) * (limb === 5 ? 1 - w[1] * 0.4 : 1));
    if (limb === 5) {
      const s = ((Y - P[0]) * -Math.sin(h.nod) + (Z - P[1]) * -Math.cos(h.nod)) / h.long, v = (Y - P[0]) * Math.cos(h.nod) + (Z - P[1]) * -Math.sin(h.nod);
      if (c.throat) k = blend(k, c.throat, smooth(0.05, -0.6, n[1] * 0.7 - n[2] * -0.5) * smooth(0.1, 0.5, w[0]) * smooth(c.throatLow ?? 0, (c.throatLow ?? 0) + 0.45, w[0]) * (1 - w[1] * 0.6));
      if (c.face) k = blend(k, c.face, w[1] * smooth(-0.05, 0.15, s));
      if (c.cheek) k = blend(k, c.cheek, w[1] * smooth(-0.004, -0.03, v) * smooth(0.05, 0.2, s));
      if (c.ring) { const [ey, ez] = on(c.eyeAt ?? 0.34, h.skull[1] * 0.32), d = Math.hypot(Y - ey, Z - ez); k = blend(k, c.ring, w[1] * smooth(0.05, 0.022, d)); }
      if (c.muzzle) k = blend(k, c.muzzle, smooth(c.muzzleFrom ?? 0.66, (c.muzzleFrom ?? 0.66) + 0.16, s) * w[1]);
      if (c.nose) k = blend(k, c.nose, smooth(0.93, 0.98, s) * smooth(-0.02, 0.005, v + (c.noseLow ?? 0.015)) * (c.noseWide ? smooth(c.noseWide + 0.012, c.noseWide - 0.008, X) : 1));
    }
    return c.last ? c.last({ x, y, z, n, limb, w, k, Y, Z, X }) : k;
  };
};
