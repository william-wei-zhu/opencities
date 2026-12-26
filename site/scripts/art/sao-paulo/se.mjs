// Catedral da Sé. The twin 92 m spires stand over the square, the dome over the crossing.
// Dimensions, OpenStreetMap footprint and open views of the elevations in buildings/w8093737.json.
import { lift, sides } from "../masonry.mjs";
import { both, rectangle, ring, studio } from "./architecture.mjs";

const { PI, cos, sin, sqrt } = Math;
const granite = "ashlar #c7bbaa", dressed = "stone #d4c9b8", edge = "stone #ac9d8d", shadow = "stone #776e65";
const copper = "copper #88b6a9", green = "copper #6c9b8f", seam = "metal #486f67", bronze = "metal #594536";
const glass = "glass #48545d", blue = "glass #384858", dusk = "lamp #9a8967", dark = "paint #302d2c";
const octagon = (x, n, r) => ring(x, n, r / cos(PI / 8));

export function cathedral() {
  const k = studio(), { s, mass, rail, strip, block, hoop, pane, opening, surround, disc } = k;
  const cross = (x, n, base, h, m = seam) => {
    const d = h * 0.085;
    s.box(m, x, -n, d, d, base, base + h);
    for (const a of [0, PI / 2]) {
      const p = (u) => [x + u * cos(a), base + h * 0.62, -n + u * sin(a)];
      s.bar(m, p(-h * 0.27), p(h * 0.27), d, d);
    }
    k.turned(m, x, n, [[d, base], [d * 1.35, base + h * 0.1], [d / 2, base + h * 0.18]], 6);
  };
  function cornice(plan, y, depth = 0.48) {
    k.ledge(dressed, plan, [[0, y - 0.78], [depth * 0.7, y - 0.4], [depth, y - 0.35], [depth, y], [0, y + 0.08]]);
    k.ledge(shadow, plan, [[0, y - 0.95], [0.14, y - 0.89], [0.14, y - 0.74]]);
  }
  /** Pairs of lancets under a shared tracery head. */
  function lancet(f, x, low, top, w, panes = 2, d = 0, color = glass) {
    const r = w / 2, rise = 1.34 * r, spring = top - rise;
    opening(color, f, x, low, r, spring, rise, d + 0.055);
    surround(shadow, f, x, low, r, spring, rise, 0.23, d + 0.12);
    surround(dressed, f, x, low, r + 0.19, spring, rise + 0.24, 0.21, d + 0.23, 0.23);
    block(edge, f, x - r - 0.3, x + r + 0.3, low - 0.24, low, d, d + 0.35);
    if (panes === 1) return;
    const bar = w / panes, h = spring - r * 0.18;
    for (let j = 0; j < panes; j++) {
      const a = x - r + j * bar;
      if (j) block(dressed, f, a - 0.07, a + 0.07, low, h, d + 0.06, d + 0.2);
      surround(dressed, f, a + bar / 2, h - 0.08, bar / 2, h, bar * 0.48, 0.126, d + 0.19, 0, 3);
    }
    hoop(dressed, f, [x, spring + rise * 0.5], [[r * 0.34, d + 0.18], [r * 0.26, d + 0.18]], 14);
  }

  /** A circular rose with twelve spokes and twelve quatrefoils. */
  function rose(f, u, y, r, d) {
    const at = (a, v) => [u + r * v * cos(a), y + r * v * sin(a)];
    disc(blue, f, u, y, r, d + 0.05, 60);
    hoop(edge, f, [u, y], [[1.09 * r, d], [r, d + 0.31], [0.91 * r, d + 0.27], [0.84 * r, d + 0.08]], 60);
    hoop(dressed, f, [u, y], [[1.05 * r, d + 0.27], [r, d + 0.35], [0.985 * r, d + 0.37]], 60);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6, [x, z] = at(a, 0.639);
      const lobe = ring(x, z, r * 0.08, 4, 0.5 + (a * 2) / PI);
      for (let j = 0; j < 4; j++) {
        const [c, v] = lobe[j], t = (j + 0.5) / 4 + a / (2 * PI);
        hoop(dressed, f, [c, v], [[r * 0.098, d + 0.21], [r * 0.074, d + 0.21]], 7, t - 0.18, t + 0.18);
      }
      hoop(dressed, f, [x, z], [[r * 0.18, d + 0.2], [r * 0.158, d + 0.2]], 14);
      for (const b of both) strip(dressed, f, [at(a + b * 0.19, 0.16), at(a + b * 0.13, 0.39), at(a + b * 0.26, 0.59), at(a, 0.85)], 0.031 * r, d + 0.23);
      strip(edge, f, [at(a, 0.18), at(a, 0.47)], 0.019 * r, d + 0.18);
    }
    disc(dusk, f, u, y, 0.14 * r, d + 0.19);
    hoop(dressed, f, [u, y], [[0.205 * r, d + 0.15], [0.178 * r, d + 0.26], [0.115 * r, d + 0.21]], 24);
  }

  /** Central portal, three bronze doors and the gallery under the rose. */
  function entrance() {
    const plan = rectangle(0, 47.4, 18.4, 11);
    const f = mass(granite, plan, -2, 35)[2];
    for (let i = 0; i < 21; i++) {
      const n = 62.4 - i * 0.415, y = 0.16 * i + 0.07;
      s.box(i % 4 === 0 ? edge : granite, 0, -n, 32 - i * 0.12, 0.45, -1, y);
    }
    s.box(granite, 0, -53.4, 30, 2.5, -1, 3.31);
    for (const sign of both) {
      const x = sign * 15.95;
      s.box(edge, x, -59.2, 0.9, 8.9, -1.5, 0.7);
      rail(dressed, [x, 0.8, -63.25], [x, 4.1, -54.8], 0.96, 0.43);
      for (let i = 0; i < 8; i++) s.box(granite, x, i - 62.6, 0.86, 1, -0.5, 0.98 + 0.39 * i);
    }
    opening(shadow, f, 0, 3.27, 6.7, 9.2, 7, 0.05, 12);
    for (let j = 0; j < 5; j++) surround(j % 2 ? edge : dressed, f, 0, 3.3, 4.92 + j * 0.47, 9.2, 5.4 + j * 0.57, 0.4, 0.38 + j * 0.27, 0.42, 12);
    for (const x of [-3.04, 0, 3.04]) {
      pane(dark, f, x - 1.47, x + 1.47, 3.27, 8.57, 0.14);
      block(bronze, f, x - 1.42, x + 1.42, 7.58, 8.68, 0.18, 0.37);
      for (const sign of both) block(bronze, f, x + sign * 0.83 - 0.53, x + sign * 0.83 + 0.53, 7.75, 8.42, 0.35, 0.42);
    }
    for (const x of [-4.7, -1.53, 1.53, 4.7]) {
      block(dressed, f, x - 0.19, x + 0.19, 3.25, 8.6, 0.07, 0.6);
      for (const h of [3.3, 7.85, 8.5]) block(edge, f, x - 0.31, x + 0.31, h, h + 0.3, 0.1, 0.72);
    }
    for (const [x, y, r] of [[0, 13, 1.09], [-2.25, 11.6, 1.03], [2.25, 11.6, 1.03], [-3.6, 9.66, 0.88], [3.6, 9.66, 0.88]]) {
      disc(glass, f, x, y, r, 0.22, 16);
      hoop(dressed, f, [x, y], [[r, 0.24], [r * 0.77, 0.35]], 16);
    }
    opening(edge, f, 0, 8.78, 1.3, 10.1, 1.78, 0.38);
    surround(dressed, f, 0, 8.7, 1.32, 10.1, 1.8, 0.23, 0.52, 0.2);
    k.mould(dressed, f, -9, 9, [[0, 17.65], [1.32, 18.4], [1.62, 18.52], [1.62, 18.91], [0, 18.91]]);
    block(shadow, f, -8.9, 8.9, 18.9, 19.95, 0, 1.33);
    for (let i = -9; i <= 9; i++) hoop(dressed, f, [i * 0.91, 19.42], [[0.5, 1.44], [0.31, 1.44]], 8);
    block(dressed, f, -9, 9, 19.93, 20.15, 0, 1.57);
    for (const sign of both) lancet(f, 4.6 * sign, 19.18, 22.1, 1.06, 1, 0, dark);
    rose(f, 0, 28.55, 4.84, 0.05);
    k.slab(granite, f, [[-8.9, 34.9], [8.9, 34.9], [0, 44.9]], -1.2, 0.02);
    for (const sign of both) {
      rail(dressed, f.at(0, 45, 0.13), f.at(sign * 9, 34.35, 0.13), 0.5);
      for (let j = 1; j < 6; j++) {
        const u = sign * j * 1.3, h = 44.2 - Math.abs(u) * 1.18;
        block(dressed, f, u - 0.06, u + 0.06, 33.7, h, 0.03, 0.16);
      }
    }
  }

  function pinnacle(x, n, y, r, h) {
    const plan = octagon(x, n, r);
    k.turned(shadow, x, n, [[r * 0.87, y], [r * 0.82, y + h * 0.42]], 8);
    for (const [a, b] of plan) k.turned(dressed, a, b, [[r * 0.18, y], [r * 0.15, y + h * 0.34], [r * 0.17, y + h * 0.42], [0.02, y + h * 0.62]], 4);
    s.skin(granite, [0.3, 0.43, 0.83].map((t, i) => lift(octagon(x, n, r * [1, 0.84, 0.13][i]), y + h * t)));
    s.skin(edge, [lift(plan, y + h * 0.31), lift(octagon(x, n, r * 1.05), y + h * 0.35)]);
    cross(x, n, y + h * 0.82, h * 0.18, edge);
  }
  function tower(x) {
    const n = 49.7, plan = rectangle(x, n, 12.3, 12.2);
    const faces = mass(granite, plan, -2, 34.85, edge);
    for (const h of [3.2, 19.15, 34.75]) cornice(plan, h);
    for (const [i, f] of faces.entries()) {
      if (i === 0 || i === (x < 0 ? 1 : 3)) continue;
      lancet(f, 0, 7.22, 16.81, 3.12);
      lancet(f, 0, 19.42, 32.36, 4.45, 4);
      for (const side of both) {
        const x = side * 4.7;
        for (const h of [0, 19.36]) {
          const top = h ? 34.14 : 18.39;
          block(granite, f, x - 1.34, x + 1.34, h, top, 0, 0.58);
          block(dressed, f, x - 1.25, x + 1.25, top - 0.45, top, 0.58, 0.81);
          surround(edge, f, x, h + (h ? 0 : 13.4), 0.86, top - 3.7, 1.99, 0.17, 0.66);
          if (!h) {
            opening(edge, f, x, 13.55, 0.81, 14.7, 1.65, 0.6);
            block(dressed, f, x - 0.57, x + 0.57, 13.08, 13.47, 0.58, 1.07);
          }
        }
      }
    }
    const upper = octagon(x, n, 5.27);
    for (const f of faces) {
      block(edge, f, -6, 6, 34.9, 37.91, -0.62, -0.13);
      k.row(dressed, f, -5.93, 5.93, 0.88, 0.48, 34.74, 38.1, -0.15, 0.24);
      for (const y of [35.2, 37.83]) block(dressed, f, -6.14, 6.14, y, y + 0.25, -0.63, 0.31);
    }
    for (const a of both) for (const b of both) pinnacle(x + 5.17 * a, n + 5.17 * b, 34.6, 1.15, 12.2);
    for (const f of mass(granite, upper, 34.7, 60.6)) {
      opening(blue, f, 0, 38.7, 1.55, 52.45, 2.24, 0.05);
      surround(dressed, f, 0, 38.5, 1.63, 52.45, 2.39, 0.35, 0.27, 0.26);
      // Recessed shutters and a tracery circle at the top of the belfry.
      for (let j = 0; j < 14; j++) pane(shadow, f, -1.52, 1.52, 39 + j * 0.89, 39.24 + j * 0.89, 0.09);
      hoop(edge, f, [0, 51.6], [[1.28, 0.16], [1.17, 0.16]], 18);
      k.slab(granite, f, [[-1.7, 37.7], [1.7, 37.7], [1.7, 41.15], [0, 45], [-1.7, 41.15]], 0.05, 0.55);
      opening(glass, f, 0, 38.4, 1.06, 40.36, 2.51, 0.59);
      strip(dressed, f, [[-1.72, 41.15], [0, 45], [1.72, 41.15]], 0.3, 0.77, 0.28);
      const r = f.long / 2;
      k.slab(granite, f, [[-r, 60.48], [r, 60.48], [0, 64.44]], -0.5, 0.02);
      strip(edge, f, [[-r, 60.22], [0, 64.65], [r, 60.22]], 0.36, 0.29, 0.34);
      disc(dark, f, 0, 58.65, 1.16, 0.08);
      hoop(dressed, f, [0, 58.65], [[1.42, 0.02], [1.25, 0.28], [1.12, 0.12]], 18);
      for (const sign of both) {
        block(edge, f, sign * 0.49 - 0.04, sign * 0.49 + 0.04, 57.7, 59.6, 0.07, 0.16);
        block(edge, f, -0.96, 0.96, 58.62 + sign * 0.46, 58.69 + sign * 0.46, 0.07, 0.16);
      }
      const [cx, , cz] = f.at(0, 0, -0.16);
      cross(cx, -cz, 64.52, 1.89, edge);
    }
    for (const [a, b] of upper) k.turned(dressed, a, b, [[0.25, 36.8], [0.2, 58.68], [0.12, 61.38]], 6);
    const tips = [[5.21, 59.6], [1.05, 81.38], [1.14, 81.74], [0.35, 87.26]];
    s.skin(copper, tips.map(([r, y]) => lift(octagon(x, n, r), y)));
    for (let j = 0; j < 8; j++) {
      const path = tips.map(([r, y]) => lift(octagon(x, n, r + 0.02), y)[j]);
      for (let i = 1; i < path.length; i++) rail(seam, path[i - 1], path[i], 0.12);
    }
    k.turned(seam, x, n, [[0.48, 86.8], [0.64, 87.37], [0.36, 88.14]], 8);
    cross(x, n, 88.1, 3.9);
  }

  function dome() {
    const n = 1.7, drum = octagon(0, n, 13.57);
    mass(granite, drum, 19, 45, edge);
    cornice(drum, 41.55, 0.73);
    for (const f of sides(drum)) {
      k.row(edge, f, -5.52, 5.52, 1.4, 0.51, 39.91, 40.87, 0, 0.53);
      for (let j = -3; j <= 3; j++) {
        const x = j * 1.49, h = j === 0 ? 45.63 : 44.89;
        opening(shadow, f, x, 41.82, 0.46, 43.62, 0.69, 0.07, 3);
        strip(dressed, f, [[x - 0.65, 41.7], [x - 0.65, 43.95], [x, h], [x + 0.65, 43.95], [x + 0.65, 41.7]], 0.26, 0.32, 0.27);
      }
    }
    // Eight sail-shaped sectors. A fine seam every four panels, with a pointed rib in each sector.
    const start = PI / 8, sectors = 8, steps = 12;
    const at = (a, b, out = 0) => {
      const t = (PI / 2) * 0.913 * b, angle = start + a * (2 * PI) / sectors;
      const r = (14.53 + out) * cos(t) * (1 - 0.05 * sin((a % 1) * PI));
      return [r * cos(angle), 44.63 + (14.05 + out) * sin(t), -n - r * sin(angle)];
    };
    for (let j = 0; j < sectors; j++) {
      for (let i = 0; i < steps; i++) {
        const p = i / steps, q = (i + 1) / steps;
        for (let l = 0; l < 8; l++) {
          const a = j + l / 8;
          s.quad(l % 3 ? copper : green, at(a, p), at(a + 1 / 8, p), at(a + 1 / 8, q), at(a, q));
          if (l % 4 === 0) rail(l ? green : seam, at(a, p, 0.04), at(a, q, 0.04), l ? 0.095 : 0.22);
        }
        for (const sign of both) {
          const arch = (t) => at(j + 0.5 + sign * 0.423 * sqrt(1 - t * t), t * 0.61, 0.07);
          rail(seam, arch(p), arch(q), 0.12);
        }
      }
    }
    // Open octagonal lantern at the crown.
    k.turned(seam, 0, n, [[2.11, 58.48], [2.29, 58.88], [2.11, 59.14]], 16);
    for (const [a, b] of octagon(0, n, 1.68)) {
      k.turned(seam, a, b, [[0.25, 59], [0.14, 61.9], [0.21, 62.21], [0.03, 63.34]], 6);
    }
    for (const f of sides(octagon(0, n, 1.72))) surround(green, f, 0, 59.1, 0.66, 60.32, 1.28, 0.18, 0.06, 0.16);
    k.turned(copper, 0, n, [[1.89, 61.7], [1.68, 62.45], [1.06, 63], [0.18, 63.52]], 16);
    cross(0, n, 63.4, 1.6);
  }

  // Five naves. Low aisles and their chapels step out from the clerestory.
  function nave() {
    const ends = (x) => [[x, -36], [x, 43.6], [-x, 43.6], [-x, -36]];
    const apse = (x, y, r) => Array.from({ length: 8 }, (_, i) => {
      const a = PI + i * PI / 7;
      return [x * cos(a), y + r * sin(a)];
    });
    const outer = [...ends(22.39), ...apse(22.39, -36.01, 20.08).slice(1, -1)];
    const walls = mass(granite, outer, -3.5, 18.43, edge);
    cornice(outer, 3.01, 0.33);
    cornice(outer, 18.38);
    const inner = [...ends(12.82), ...apse(12.82, -35.99, 11.8).slice(1, -1)];
    const tall = mass(granite, inner, 17.9, 33.46, green);
    cornice(inner, 33.44);
    // The rear chapels follow the polygon of the apse. A light parapet runs round both roofs.
    for (const [base, faces, plan] of [[3.5, walls, outer], [18.7, tall, inner]]) {
      const head = base + 14.89;
      for (let i = 3; i < faces.length; i++) {
        const f = faces[i], [x, n] = plan[i];
        const count = i === 3 || i === faces.length - 1 ? 1 : 2;
        for (let j = 0; j < count; j++) {
          lancet(f, f.long * ((j + 0.5) / count - 0.5), base + 1.13, head - 2.02, count === 2 ? 2.74 : 3.24);
        }
        k.row(dressed, f, -f.long / 2, f.long / 2, 0.64, 0.23, head, head + 0.85, -0.11, 0.14);
        block(dressed, f, -f.long / 2, f.long / 2, head + 0.79, head + 1, -0.28, 0.23);
        k.square(granite, x, n, [[0.7, base - 0.84], [0.7, head - 3.8], [0.44, head - 2.95], [0.44, head + 0.74], [0.01, head + 2.46]]);
        if (base > 10 && i % 2) pinnacle(x, n, head + 0.1, 0.62, 4.36);
      }
    }
    for (const sign of both) {
      const i = sign > 0 ? 0 : 2;
      for (const [a, b, count] of [[9.05, 43.45, 5], [-36.2, -5.68, 5]]) {
        const step = (b - a) / count;
        for (let j = 0; j < count; j++) {
          const n = a + (j + 0.5) * step, x = sign * (n - 3.8);
          lancet(walls[i], x, 4.73, 16.49, 3.66);
          lancet(tall[i], x, 19.78, 30.49, 4.28, 3);
          const e = sign * 22.57, p = n - step * 0.5;
          k.square(granite, e, p, [[0.93, -2], [0.93, 13.88], [0.78, 14.32], [0.78, 20.38], [0.55, 20.79], [0.48, 22.65]]);
          k.square(dressed, e, p, [[0.82, 20.15], [0.88, 20.65], [0.88, 20.83]]);
          for (const dz of [-0.45, 0.45]) {
            rail(granite, [e, 19.75, -p + dz], [12.8 * sign, 27.88, -p + dz], 0.68, 1.76);
            rail(dressed, [e, 21, -p + dz], [12.8 * sign, 29.26, -p + dz], 0.81, 0.28);
          }
          s.box(dressed, sign * 12.99, -p, 0.51, 0.86, 21.78, 33.7);
          rail(green, [sign * 22.66, 18.74, -n], [sign * 12.44, 20.59, -n], step + 0.08, 0.48);
          rail(copper, [sign * 13.08, 33.76, -n], [0, 42.28, -n], step + 0.05, 0.6);
          k.square(seam, sign * 12.87, p, [[0.26, 33.32], [0.43, 33.87], [0.04, 35.35]]);
        }
      }
    }
    // Cap the exposed gable over the choir.
    const gable = (n, peak) => [0, peak, -n];
    for (const n of [-36.2, 43.46]) {
      const p = [13.08, 33.65, -n], q = [-13.08, 33.65, -n];
      s.tri(copper, n > 0 ? p : q, n > 0 ? q : p, gable(n, 42.48));
    }
    for (const sign of both) rail(copper, [sign * 8.75, 34.56, -47.4], [0, 43.98, -47.4], 10.24, 0.66);
  }
  function transept() {
    const n = 1.68, plan = rectangle(0, n, 45.88, 13.56);
    const faces = mass(granite, plan, -3, 33.6, green);
    cornice(plan, 33.58);
    for (const sign of both) {
      const f = faces[sign > 0 ? 0 : 2];
      opening(dark, f, 0, 1.44, 3.7, 7.72, 4.42, 0.06);
      for (let j = 0; j < 3; j++) surround(j % 2 ? edge : dressed, f, 0, 1.32, 3.77 + 0.4 * j, 7.72, 4.47 + 0.43 * j, 0.43, 0.36 + j * 0.31, 0.42);
      block(bronze, f, -0.16, 0.16, 1.24, 7.92, 0.07, 0.49);
      for (let j = 0; j < 10; j++) block(granite, f, -5.44, 5.44, -2.3, 1.7 - j * 0.19, 0.05, 1.53 + j * 0.39);
      k.slab(granite, f, [[-6.77, 33.5], [6.77, 33.5], [0, 43.02]], -0.98, 0);
      strip(dressed, f, [[-6.77, 33.58], [0, 43.18], [6.77, 33.58]], 0.44, 0.27, 0.29);
      rose(f, 0, 26.92, 4.44, 0.04);
      for (let j = -2; j <= 2; j++) lancet(f, j * 1.92, 14.41, 21.21, 1.09, 1);
      cross(sign * 22.64, n, 43.15, 1.72);
      for (const end of both) {
        const p = n + end * 6.6;
        const rib = octagon(sign * 21.35, p, 1.55);
        mass(granite, rib, -2.3, 34.3);
        cornice(rib, 34.3, 0.36);
        pinnacle(sign * 21.35, p, 34.28, 1.52, 9.05);
        rail(green, [17.4 * sign, 33.9, -p], [17.4 * sign, 42.51, -n], 10.75, 0.72);
        const x = sign * 11.52, z = n + end * 11.51, lantern = octagon(x, z, 2.59);
        const little = mass(granite, lantern, 19, 42, edge);
        cornice(lantern, 39.8, 0.31);
        for (const side of little) {
          lancet(side, 0, 34.31, 38.41, 0.97, 1);
          opening(blue, side, 0, 40.39, 0.58, 42.24, 0.71, 0.07);
          k.slab(dressed, side, [[-1.09, 41.95], [1.09, 41.95], [0, 44.25]], -0.32, 0.02);
          strip(edge, side, [[-1.09, 42.09], [0, 44.31], [1.09, 42.09]], 0.21, 0.27, 0.32);
        }
        s.skin(green, [lift(lantern, 42), lift(octagon(x, z, 0.28), 49.02)]);
        cross(x, z, 48.92, 1.81);
      }
    }
  }
  nave();
  transept();
  dome();
  entrance();
  for (const sign of both) tower(sign * 15.03);
  k.turn(-23.9);
  return { k, at: [-23.551283, -46.634377] };
}
