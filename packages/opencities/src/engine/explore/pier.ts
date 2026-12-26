import type { Pier, Rim } from "../channels.ts";
import type { Ground } from "../hills.ts";
import { type Batch, type Point, rod, type Stop } from "./street-gear.ts";

// An open guard with a tube across the top and a raised toe rail.
// Work along the cut edge so the gap at the hinge follows the path.
export function pierRail(pier: Pier, r: Rim, frame: Batch, ground: Ground, stops: Stop[]) {
  const x = r.x - r.nx * 0.031, z = r.z - r.nz * 0.031;
  const dx = r.u - r.x, dz = r.v - r.z, size = Math.hypot(dx, dz);
  if (size < 0.015) return;
  frame.level(pier.y);
  const base = pier.top(x, z, ground(x, z));
  const rise = pier.top(x + dx, z + dz, ground(x + dx, z + dz)) - base;
  const at = (t: number, h: number): Point => [x + dx * t, base + rise * t + h, z + dz * t];
  for (const h of [0.17, 1.09]) rod(frame, at(0, h), at(1, h), h < 1 ? 0.023 : 0.033, 0xf1f3ee);
  const rails = Math.ceil(size / 1.48);
  const bars = Math.ceil(size / rails / 0.145);
  for (let j = 0; j <= rails * bars; j++) {
    const t = j / (rails * bars), post = j % bars === 0;
    rod(frame, at(t, post ? -0.02 : 0.17), at(t, 1.09), post ? 0.033 : 0.012, post ? 0xdddeda : 0xb7c2c7, 4);
  }
  stops.push({ x, z, dx, dz, r: 0.046, top: base + Math.max(0, rise) + 1.09, low: base + Math.min(0, rise), dip: 0 });
}

// Grouped red pots and a timber seat. Proportions estimated from
// the photograph in figure 12 linked beside the landing data.
export function furnish(pier: Pier, frame: Batch, stops: Stop[]) {
  const { x, y, z, c, s, depth, width } = pier;
  frame.level(y);
  const at = (u: number, h: number, v: number): Point => [x + u * c - v * s, y + h, z + u * s + v * c];
  const stop = (u: number, v: number, r: number, top: number, span = 0) => {
    const [a, , b] = at(u, 0, v - span);
    stops.push({ x: a, z: b, dx: -2 * span * s, dz: 2 * span * c, r, top: y + top, low: y, dip: 0 });
  };
  // Leave space to walk between the seat, the planters and the rails.
  const mid = depth / 2;
  for (let i = -7; i <= 7; i++) {
    const u = mid + 0.14 * i;
    const color = [0x946749, 0xa06d51, 0x885f49][(i + 7) % 3];
    frame.quad(at(u - 0.068, 0.46, -1), at(u + 0.068, 0.46, -1), at(u + 0.068, 0.46, 1), at(u - 0.068, 0.46, 1), color);
  }
  for (const sign of [-1, 1]) {
    const u = mid + 1.05 * sign;
    frame.quad(at(u, 0.46, -1), at(u, 0.46, 1), at(u, 0.3, 1), at(u, 0.3, -1), 0x865637);
    frame.quad(at(mid - 1.05, 0.46, sign), at(mid + 1.05, 0.46, sign), at(mid + 1.05, 0.3, sign), at(mid - 1.05, 0.3, sign), 0x865637);
    for (const v of [-0.87, 0.87]) rod(frame, at(mid + 0.9 * sign, 0, v), at(mid + 0.9 * sign, 0.38, v), 0.076, 0x4d433c, 4);
    stop(mid + 0.5 * sign, 0, 0.55, 0.46, 0.55);
  }

  // Five photovoltaic panels on a three-meter charging station.
  // Plain shapes show the span and clearance. LED intensity and
  // the height of each panel are illustrative.
  // https://www.enelx.com/br/pt/imprensa/enel-e-governo-de-sp-entregam-iluminacao-inteligente-no-parque-b
  const silver = 0xb8c3c6;
  rod(frame, at(mid, 0.44, 0), at(mid, 1.72, 0), 0.107, silver, 8);
  stop(mid, 0, 0.12, 2.7);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4, dx = Math.cos(a), dz = Math.sin(a);
    const h = [2.76, 2.45, 2.81, 2.61, 2.4][i];
    const pt = (r: number, y: number, w = 0) => at(mid + dx * r - dz * w, y, dz * r + dx * w);
    rod(frame, pt(0, 1.66), pt(0.33, h - 0.24), 0.043, silver);
    rod(frame, pt(0.33, h - 0.24), pt(1.47, h + 0.06), 0.042, silver);
    const panel = (r: number, w: number, height = 0) => pt(r, h + (r - 1.3) * 0.25 + height, w);
    frame.quad(panel(0.6, -0.23), panel(0.6, 0.23), panel(2.13, 0.4), panel(2.13, -0.4), 0x207059);
    frame.quad(panel(0.6, -0.23, 0.035), panel(0.6, 0.23, 0.035), panel(2.13, 0.4, 0.035), panel(2.13, -0.4, 0.035), 0x3f5972);
    for (const k of [-1, 1]) {
      const a = panel(0.6, k * 0.23), b = panel(2.13, k * 0.4);
      frame.quad(a, b, panel(2.13, k * 0.4, 0.042), panel(0.6, k * 0.23, 0.042), 0xc6d8d2);
      frame.quad(a, b, panel(2.13, k * 0.35, -0.02), panel(0.6, k * 0.18, -0.02), 0xe2f3eb, 0, 0, 1);
    }
  }

  // Shorten the radial fronds from sampa.world's landmark-palm,
  // keeping the golden angle, curved blades and alternating tips.
  for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
    const u = depth - 0.96 - i * 0.54, v = sign * (width / 2 - 0.94 + 0.13 * i);
    const h = 0.64 - 0.105 * i;
    const point = (j: number, r: number, h: number) => at(u + r * Math.cos(j * Math.PI / 6), h, v + r * Math.sin(j * Math.PI / 6));
    for (let j = 0; j < 12; j++) {
      frame.quad(point(j, 0.155, 0), point(j + 1, 0.155, 0), point(j + 1, 0.222, h), point(j, 0.222, h), 0xda322b);
      frame.quad(point(j, 0.222, h), point(j + 1, 0.222, h), at(u, h, v), at(u, h, v), 0x422d21);
    }
    for (let j = 0; j < 21; j++) {
      const a = j * 2.39996 + u + sign, dx = Math.cos(a), dz = Math.sin(a);
      const reach = 0.23 + 0.1 * Math.sin(j * 37.77 + 0.82), rise = 0.2 + 0.52 * (j / 21);
      const blade = (t: number, k: number) => {
        const w = k * 0.064 * Math.sin(Math.PI * t);
        return at(u + reach * t * dx + w * dz, h + 0.12 * t + rise * Math.sin(Math.PI * 0.74 * t) + w * 0.24, v + reach * t * dz - w * dx);
      };
      for (let n = 0; n < 3; n++) {
        frame.quad(blade(n / 3, 1), blade(n / 3, -1), blade((n + 1) / 3, -1), blade((n + 1) / 3, 1), [0x577631, 0x889439, 0x324b26, 0x587543][j % 4]);
      }
    }
    stop(u, v, 0.25, h);
  }
}
