// Museu Paulista, looking up from the Jardim Francês.
// From the museum bays, columns and ochre palette of sampa.world's
// landmarks.ts, fitted to the mapped footprint and the restoration sections.
// Heights are meters above the lawn behind the building. See w166784137.json.
import { arch, both, studio } from "./architecture.mjs";
import { archedWindow, balustrade, column, hip, lantern, repeat } from "./classical.mjs";
import { siteFrame } from "./frame.mjs";

export const museum = [-23.5855774, -46.609716], angle = 5.1;
const { PI, cos, sin } = Math;
const ochre = "paint #d2af7f", pillars = "paint #e0bf8d", cream = "paint #f2d59c", shadow = "stone #aa8152";
const plinth = "stone #b2a092", base = "ashlar #9a8b7c", dark = "paint #413b34", bronze = "metal #514734";
const glass = "metal #4e5353", iron = "metal #383631", slate = "lead #7b7772", lead = "metal #575552";
const light = "lamp #ffda91", wash = "lamp #e5b778";
const window = { frame: bronze, surround: pillars, glass, reveal: dark, steps: 5 };

function cornice(k, f, w, y, detail = false) {
  k.mould(pillars, f, -w / 2, w / 2, [
    [0, y - 0.94], [0.13, y - 0.89], [0.13, y - 0.65], [0.37, y - 0.52],
    [0.37, y - 0.41], [0.59, y - 0.28], [0.59, y - 0.12], [0.63, y - 0.1], [0.63, y], [-0.04, y],
  ]);
  f.box(detail ? wash : cream, 0, y - 0.37, 0.34, w + 0.34, 0.1, 0.61);
  if (detail) for (let x = -w / 2 + 0.32; x < w / 2; x += 0.67)
    k.block(shadow, f, x - 0.11, x + 0.11, y - 0.79, y - 0.54, 0.11, 0.38);
}

function oculus(k, f, u, y, r, d = 0, lit = false) {
  k.disc(lit ? "metal #898d8a" : dark, f, u, y, r, d + 0.05, 20);
  k.hoop(pillars, f, [u, y], [[r + 0.19, d], [r + 0.22, d + 0.18], [r, d + 0.25], [r - 0.085, d + 0.08]], 24);
  if (!lit) return;
  k.hoop(iron, f, [u, y], [[0.72 * r, d + 0.09], [0.665 * r, d + 0.09]], 24);
  for (let i = 0; i < 8; i++) {
    const x = cos(i * PI / 4) * r, v = sin(i * PI / 4) * r;
    k.strip(iron, f, [[u + x * 0.69, y + v * 0.69], [u + x, y + v]], 0.054, d + 0.104);
  }
}

function door(k, f, u, y, w, high, d) {
  const h = w / 2;
  k.pane(dark, f, u - h, u + h, y, high, d);
  k.pane(glass, f, u - h + 0.1, u + h - 0.1, y + 0.17, high - 0.13, d + 0.037);
  for (const x of repeat(3, w / 4, u)) k.pane(bronze, f, x - 0.04, x + 0.04, y + 0.08, high, d + 0.083);
  k.pane(bronze, f, u - h, u + h, high - 0.92, high - 0.82, d + 0.109);
  for (const s of both) {
    const x = u + s * (h + 0.18);
    f.box(pillars, x, y, d + 0.19, 0.37, high - y, 0.54);
    f.box(cream, x, high - 0.36, d + 0.22, 0.49, 0.4, 0.66);
  }
  f.box(pillars, u, high, d + 0.27, w + 1.08, 0.26, 0.7);
  f.box(cream, u, high + 0.26, d + 0.31, w + 1.24, 0.14, 0.77);
}

// Courses break around, and follow, each recessed ground-floor arch.
function lower(k, f, w, centers, radii) {
  f.box(base, 0, -4.37, -0.21, w, 5.69, 0.76);
  f.box(plinth, 0, -0.86, -0.14, w, 2.11, 0.71);
  f.box(plinth, 0, 1.3, -0.16, w + 0.06, 0.41, 0.84);
  f.box(pillars, 0, 1.71, -0.11, w + 0.17, 0.2, 0.98);
  const windows = centers.map((x, i) => {
    const r = radii[i], top = 7.02 + r;
    return { u0: x - r, u1: x + r, y0: 2.76, y1: top, deep: 0.45, arch: true, side: shadow,
      fill: (_, d) => archedWindow(k, f, x, 2.76, 7.02, r, d, window) };
  });
  k.wall(ochre, f, -w / 2, w / 2, 1.78, 9.35, 0, windows);
  for (const [i, x] of centers.entries()) {
    const r = radii[i];
    k.pane(dark, f, x - r * 0.59, x + r * 0.59, -0.02, 1.31, 0.26);
    for (const u of repeat(5, r * 0.206, x)) f.box(iron, u, -0.06, 0.275, 0.066, 1.39, 0.059);
    f.box(cream, x, 2.53, 0.045, 2 * r + 0.64, 0.26, 0.54);
    k.surround(pillars, f, x, 2.76, r + 0.19, 7.02, r + 0.19, 0.35, 0.16, 0.19, 6);
    k.slab(cream, f, [[x - 0.14, 6.94 + r], [x + 0.14, 6.94 + r], [x + 0.27, 7.58 + r], [x - 0.27, 7.58 + r]], 0.02, 0.3);
  }
  const stops = [[-w / 2, windows[0].u0], ...windows.map((h, i) => [h.u1, windows[i + 1]?.u0 ?? w / 2])];
  for (const [a, b] of stops) {
    const x = (a + b) / 2;
    for (let y = 3.03; y < 8.71; y += 0.59) {
      const gap = y < 7 ? 0.38 : 0.21;
      if (b - a > gap * 2) k.block(pillars, f, a + gap, b - gap, y, y + 0.47, 0, 0.14);
    }
    if (b - a > 1.72) {
      f.box(ochre, x, 3.28, 0.145, 0.54, 3.11, 0.21);
      for (const h of [3.64, 6.09]) k.disc(pillars, f, x, h, 0.23, 0.267, 8);
      const cap = Math.min(0.94, (b - a) / 2 - 0.18);
      f.box(cream, x, 6.71, 0.17, 2 * cap, 0.22, 0.38);
      k.strip(pillars, f, [[x - cap, 6.96], [x, 7.29], [x + cap, 6.96]], 0.15, 0.37, 0.25);
    }
  }
  cornice(k, f, w, 9.62);
}

// The gallery is an open loggia on both sides. Its five round arches
// stand in front of the actual windows and the low stone balustrade.
function gallery(k, f, w) {
  const centers = repeat(5, 4.51), r = 1.56;
  lower(k, f, w, centers, centers.map(() => 1.17));
  const bays = centers.map(x => ({
    u0: x - r, u1: x + r, y0: 9.57, y1: 16.14, deep: 2.33, side: shadow, arch: true,
    fill: (_, d) => {
      k.pane("paint #a98761", f, x - r, x + r, 9.57, 16.14, d);
      door(k, f, x, 9.63, 1.55, 14.32, d + 0.07);
      balustrade(k, f, cream, x - r, x + r, 9.59, 0.97, -0.17, 0.38);
    },
  }));
  k.wall(ochre, f, -w / 2, w / 2, 9.21, 17.94, 0, bays);
  for (const u of centers) {
    k.surround(pillars, f, u, 9.46, r + 0.15, 16.14 - r, r + 0.15, 0.27, 0.17, 0.22, 7);
    k.strip(wash, f, arch(u, 16.14 - r, r + 0.32, r + 0.32), 0.105, 0.18);
    f.box(cream, u, 16.09, 0.15, 0.39, 0.57, 0.23);
    for (const s of both) column(k, f, u + s * (r - 0.06), 0.01, 9.53, 14.59, 0.192, pillars, cream);
  }
  for (const x of repeat(6, 4.51)) pilaster(f, x, 0.59, 16.92, 0.18);
  cornice(k, f, w, 17.91, true);
  f.box(pillars, 0, 17.88, -0.14, w, 0.63, 0.48);
  f.box(cream, 0, 18.48, -0.14, w, 0.15, 0.66);
  for (const u of repeat(28, w / 28)) f.box(pillars, u, 18.61, -0.14, 0.4, 0.28, 0.37);
}

function pilaster(f, x, w, top, d) {
  f.box(pillars, x, 9.52, d, w, 0.62, 0.34);
  f.box(pillars, x, 10.14, d, w * 0.79, top - 10.52, 0.26);
  f.box(cream, x, top - 0.46, d, w + 0.09, 0.46, 0.54);
  for (const t of both) f.box(cream, x + w * 0.25 * t, top - 0.79, d + 0.08, w * 0.35, 0.34, 0.29);
}

function finial(f, x, y, d) {
  f.box(pillars, x, y, d, 0.84, 0.31, 0.78);
  f.round(cream, x, y + 0.27, d, 0.25, 0.39, 0.42, 8);
  f.round(cream, x, y + 0.67, d, 0.39, 0.09, 0.52, 8);
}

function pavilion(k, f, w) {
  const pitch = 5.32;
  lower(k, f, w, [-pitch, 0, pitch], [0.81, 1.52, 0.81]);
  f.box(ochre, 0, 9.32, -0.39, w, 13.96, 0.78);
  for (const s of both) {
    const x = s * pitch;
    door(k, f, x, 9.73, 1.73, 14.19, 0.05);
    k.pane(glass, f, x - 0.79, x + 0.79, 15.04, 16.2, 0.042);
    f.box(pillars, x, 16.18, 0.19, 2.24, 0.2, 0.39);
    oculus(k, f, x, 20.94, 0.81);
    k.strip(shadow, f, [[x - 1.03, 16.35], [x, 16.8], [x + 1.03, 16.35]], 0.15, 0.36);
    for (const u of [2.36, 3.24, w / 2 - 1.57, w / 2 - 0.52]) pilaster(f, s * u, 0.63, 17.08, 0.19);
    for (const u of [2.87, w / 2 - 0.66]) {
      f.box(pillars, s * u, 18.6, 0.12, 0.82, 4.14, 0.39);
      f.box(cream, s * u, 22.33, 0.18, 1.02, 0.4, 0.45);
    }
    finial(f, s * (w / 2 - 0.51), 23.63, -0.47);
  }
  archedWindow(k, f, 0, 9.77, 14.77, 1.58, 0, { ...window, halo: wash, width: 0.32 });
  balustrade(k, f, cream, -1.59, 1.59, 9.52, 0.76, 0.34, 0.35);
  for (const x of [-1.4, 0, 1.4]) door(k, f, x, 19.36, 1.04, 22.16, 0.05);
  cornice(k, f, w, 18.66, true);
  cornice(k, f, w, 23.51);
  f.box(cream, 0, 23.5, -0.08, w, 0.16, 0.55);
  for (const x of repeat(3, pitch)) finial(f, x, 23.65, -0.1);
}

function pediment(k, f, w, bottom, rise, depth) {
  const edge = [[-w / 2, bottom], [0, bottom + rise], [w / 2, bottom]];
  k.slab(ochre, f, edge.toReversed(), -depth, 0.09);
  k.strip(shadow, f, edge, 0.67, 0.27, 0.29);
  k.strip(cream, f, edge, 0.31, 0.56, 0.31);
  k.strip(wash, f, edge.map(([u, y]) => [u, y + 0.17]), 0.1, 0.58);
  f.box(cream, 0, bottom - 0.11, 0.11, w, 0.27, 0.63);
  for (const x of repeat(32, w / 32)) {
    const y = bottom + rise * (1 - Math.abs(2 * x / w));
    if (y - bottom > 0.66) f.box(pillars, x, y - 0.54, 0.21, 0.23, 0.24, 0.27);
  }
}

// The circular fanlight, projecting sill and high door repeat around
// the middle pavilion. Small mouldings stand in for sculptural detail.
function greatWindow(k, f, u, d, stairs = false) {
  const h = stairs ? 17.88 : 17.39, r = stairs ? 1.54 : 1.27;
  door(k, f, u, 9.68, stairs ? 2.39 : 2.08, 14.33, d + 0.065);
  k.surround(pillars, f, u, 9.71, 2.4, h - 0.09, 2.4, 0.32, d + 0.24, 0.28, 9);
  k.strip(cream, f, arch(u, h - 0.09, 2.76, 2.76, 10), 0.17, d + 0.26, 0.21);
  oculus(k, f, u, h, r, d + 0.05, true);
  for (const s of both) {
    column(k, f, u + s * 1.66, d + 0.43, 9.66, 14.84, 0.235, pillars, cream);
    k.hoop(shadow, f, [u + s * 0.94, 15.7], [[0.44, d + 0.17], [0.36, d + 0.34], [0.24, d + 0.19]], 12);
  }
  f.box(cream, u, 14.84, d + 0.31, 4.32, 0.23, 0.87);
  f.box(wash, u, 15.09, d + 0.13, 4.47, 0.096, 0.94);
  k.strip(cream, f, [[u - 2.03, 15.17], [u, 15.77], [u + 2.03, 15.17]], 0.18, d + 0.71, 0.54);
  k.strip(shadow, f, [[u - 1.53, 15.19], [u, 15.62], [u + 1.53, 15.19]], 0.1, d + 0.35);
  if (!stairs) balustrade(k, f, cream, u - 2.17, u + 2.17, 9.59, 0.89, d + 0.63, 0.34);
}

function giantOrder(k, f, x) {
  // Paired fluted shafts. Narrower at the neck, as in the original model.
  const low = 9.67, high = 20.63, r = 0.61;
  f.box(pillars, x, low, -0.12, 1.56, 0.34, 1.58);
  const [a, , b] = f.at(x, 0, -0.12);
  k.turned(cream, a, -b, [[0.73, low + 0.32], [0.8, low + 0.4], [0.64, low + 0.68], [0.69, low + 0.77]], 20);
  const circle = (y, radius) => Array.from({ length: 40 }, (_, i) => {
    const t = -i * PI / 20, edge = i % 2 ? radius : radius * 0.927;
    return f.at(x + edge * cos(t), y, edge * sin(t) - 0.12);
  });
  k.s.skin(pillars, [circle(low + 0.72, r), circle(12.3, r), circle(high - 1.1, r * 0.81)]);
  k.turned(cream, a, -b, [[0.52, high - 1.16], [0.56, high - 1.03], [0.53, high - 0.84], [0.83, high - 0.27]], 16);
  for (let j = 0; j < 12; j++) {
    const t = j * PI / 6, r = j % 2 ? 0.52 : 0.87;
    const p = (x, y) => [a + x * cos(t), y, b - x * sin(t)];
    k.rail(pillars, p(0.51, high - r - 0.26), p(0.76, high - r * 0.68), 0.18);
    k.rail(cream, p(0.76, high - r * 0.68), p(0.86, high - r * 0.81), 0.145);
  }
  for (const s of both) {
    const u = x + 0.53 * s;
    k.disc(pillars, f, u, high - 0.46, 0.19, 0.629, 12);
    k.hoop(cream, f, [u, high - 0.46], [[0.19, 0.41], [0.22, 0.68], [0.11, 0.72], [0.08, 0.63]], 12);
  }
  f.box(cream, x, high - 0.28, -0.12, 1.52, 0.28, 1.54);
}

function bracket(k, f, u, y, d) {
  f.box(iron, u, y - 0.81, d, 0.18, 0.98, 0.26);
  for (const i of [-1, 0, 1]) {
    const x = u + i * 0.57, high = y + (i ? -0.2 : 0.32);
    f.rod(iron, [u, y - 0.62, d], [x, high - 0.33, d + 0.46], 0.064);
    lantern(k, f, x, high, d + 0.72, iron, light, 0.25);
  }
}

function portico(k, f) {
  const pitch = 6.71, centers = [-pitch, 0, pitch], w = 24.5;
  f.box(base, 0, -5.04, -1.8, w, 6.67, 4.04);
  f.box(plinth, 0, 1.61, -1.83, w + 0.22, 0.19, 4.2);
  const doors = centers.map(x => ({
    u0: x - 1.82, u1: x + 1.82, y0: 1.76, y1: 7.8, deep: 3.75, side: shadow, arch: true,
    fill: (_, d) => {
      k.pane(ochre, f, x - 1.82, x + 1.82, 1.76, 7.8, d);
      archedWindow(k, f, x, 1.76, 6, 1.77, d, { ...window, panes: 4 });
      f.box(light, x, 6.87, d + 0.79, 1.64, 0.092, 0.15);
    },
  }));
  k.wall(ochre, f, -w / 2, w / 2, 1.74, 9.47, 0, doors);
  f.box(ochre, 0, 8.53, -2.08, w, 1.17, 4.1);
  f.box(pillars, 0, 9.38, -1.99, w + 0.42, 0.36, 4.84);
  f.box(ochre, 0, 9.61, -3.95, w, 11.64, 0.54);
  for (const x of centers) {
    k.surround(pillars, f, x, 1.84, 1.99, 5.98, 1.99, 0.34, 0.22, 0.27, 9);
    k.strip(wash, f, arch(x, 5.98, 2.2, 2.2, 10), 0.113, 0.18);
    f.box(cream, x, 7.8, 0.13, 0.49, 0.74, 0.43);
    greatWindow(k, f, x, -3.67, true);
    balustrade(k, f, cream, x - 1.99, x + 1.99, 9.67, 0.93, 0.21, 0.34);
  }
  for (const u of repeat(4, pitch)) {
    f.box(ochre, u, 1.77, -1.78, 2.86, 6.94, 3.63);
    f.box(plinth, u, 1.79, 0.13, 2.95, 0.79, 0.44);
    for (let h = 2.56; h < 8.76; h += 0.65) f.box(pillars, u, h, 0.072, 2.74, 0.56, 0.37);
    f.box(ochre, u, 3.02, 0.27, 1.73, 4.03, 0.24);
    f.box(cream, u, 6.98, 0.3, 1.84, 0.21, 0.33);
    k.strip(pillars, f, [[u - 0.93, 7.17], [u, 7.53], [u + 0.93, 7.17]], 0.18, 0.46, 0.29);
    bracket(k, f, u, 5.33, 0.45);
    f.box(pillars, u, 9.53, -0.16, 2.7, 1.02, 0.91);
    for (const s of both) giantOrder(k, f, u + 0.736 * s);
  }
  cornice(k, f, w, 9.5, true);
  f.box(ochre, 0, 20.59, -1.92, 24.66, 2.24, 4.97);
  cornice(k, f.side(0, 0.56), 24.72, 22.79, true);
  pediment(k, f.side(0, 0.68), 25.47, 22.92, 4.38, 5.1);
}

function galleryRoof(site, x) {
  const f = site.side(x, -1.28);
  f.box(lead, 0, 19.04, 0, 23.57, 0.16, 1.09);
  for (const s of both) {
    for (const h of [19.62, 20.19]) f.box(iron, 0, h, s * 0.49, 23.57, 0.071, 0.071);
    for (const u of repeat(11, 2.23)) f.box(iron, u, 19.15, s * 0.49, 0.078, 1.1, 0.078);
  }
}

function wing(k, site, s) {
  const end = s * 53.03, x = s * 32.86;
  // Keep the loggias clear on both faces of the exhibition rooms.
  site.box(ochre, x, -3.9, 0.46, 23.43, 21.67, 10.58);
  site.box(ochre, x, 17.75, 0.46, 23.43, 0.27, 15.42);
  gallery(k, site.side(x, -7.28, PI), 23.4);
  gallery(k, site.side(x, 8.2), 23.4);
  hip(k, slate, lead, x, -0.46, 23.4, 15.19, 17.99, 19.01, 0.36, 0.75);
  galleryRoof(site, x);
  site.box(ochre, end, -3.82, 0.45, 15.86, 26.93, 16.22);
  pavilion(k, site.side(end, -8.2, PI), 16.94);
  pavilion(k, site.side(end, 9.1), 16.94);
  pavilion(k, site.side(s * 61.5, 0.45, -s * PI / 2), 17.3);
  // A door on the high return opens onto the roof walk.
  const inside = site.side(44.56 * s, 0.45, s * PI / 2);
  inside.box(ochre, 0, -3.79, -0.34, 17.3, 27.08, 0.68);
  for (const t of both) {
    oculus(k, inside, t * 5.28, 20.86, 0.9);
    for (const u of [2.62, 8]) inside.box(pillars, t * u, 18.46, 0.09, 0.71, 4.34, 0.41);
  }
  door(k, inside, -1.73 * s, 19.19, 1.43, 22.04, 0.07);
  cornice(k, inside, 17.3, 23.51);
  for (const u of repeat(5, 3.34)) finial(inside, u, 23.51, -0.07);
  // Flat lead edging and a gridded roof light on each pavilion.
  site.box(slate, end, 23.03, 0.45, 16.68, 0.28, 17.06);
  site.box(glass, end, 23.29, 0.45, 7.46, 0.22, 7.82);
  for (const u of repeat(8, 1.06)) site.box(lead, end + u, 23.5, 0.45, 0.095, 0.13, 7.96);
  for (const z of repeat(7, 1.29)) site.box(lead, end, 23.5, z + 0.45, 7.52, 0.13, 0.095);
}

function bay(k, f, w, centers, top) {
  lower(k, f, w, centers, centers.map(() => 1.51));
  f.box(ochre, 0, 9.26, -0.36, w, top - 9.38, 0.72);
  for (const x of centers) greatWindow(k, f, x, 0);
  for (const t of both) {
    for (const x of [w / 2 - 1.26, w / 2 - 0.51]) pilaster(f, t * x, 0.72, top - 1.04, 0.23);
  }
  cornice(k, f, w, top, true);
  f.box(cream, 0, top - 0.02, -0.25, w, 0.26, 0.87);
}

function shoulder(k, site, s) {
  const x = s * 16.98;
  site.box(ochre, x, -4.34, 0.45, 8.39, 25.71, 17.5);
  bay(k, site.side(x, -8.8, PI), 8.36, [0], 21.66);
  bay(k, site.side(x, 9.7), 8.36, [0], 21.66);
  const edge = site.side(s * 21.16, 0.45, -s * PI / 2);
  edge.box(ochre, 0, -4.34, -0.28, 18.5, 25.99, 0.56);
  cornice(k, edge, 18.5, 21.66);
  site.box(slate, x, 21.3, 0.45, 8.03, 0.42, 18.12);
  hip(k, slate, lead, x, -0.45, 4.72, 11.9, 21.58, 22.56);
  for (const t of both) {
    const f = site.side(12.8 * s, t < 0 ? -13.8 : 14.23, -s * PI / 2);
    bay(k, f, t < 0 ? 10 : 9.06, [0], 22.79);
  }
}

function belvedere(k, site) {
  site.box(ochre, 0, 22.7, 0.06, 22.08, 7.18, 15.38);
  for (const s of both) {
    const f = site.side(0, 0.06 + 7.69 * s, s === 1 ? 0 : PI);
    for (const x of repeat(3, 6.46)) {
      for (const u of repeat(3, 1.33, x)) {
        k.pane(dark, f, u - 0.43, u + 0.43, 24.92, 28.31, 0.06);
        f.box(cream, u, 28.32, 0.12, 1.23, 0.2, 0.38);
      }
      f.box(pillars, x, 24.61, 0.09, 4.42, 0.34, 0.47);
    }
    for (const x of repeat(4, 6.46)) f.box(pillars, x, 23.55, 0.16, 1.12, 5.47, 0.59);
    cornice(k, f, 22.1, 29.9, true);
    const end = site.side(11.04 * s, 0.06, -s * PI / 2);
    cornice(k, end, 15.4, 29.9);
    for (const u of repeat(4, 4.41)) end.box(pillars, u, 23.58, 0.16, 1.1, 5.56, 0.56);
    // Low parapet by the outlook. A higher pierced screen flanks the pediment.
    const edge = site.side(12.6 * s, 0, -s * PI / 2);
    for (const x of repeat(8, 4.51)) edge.box(pillars, x, 22.8, 0, 0.71, 1.13, 0.74);
    edge.box(cream, 0, 23.87, 0, 35.63, 0.22, 0.72);
    for (const z of [-14.38, 14.38]) edge.box(pillars, z, 22.77, -0.1, 5.86, 1.17, 0.53);
  }
  site.box(pillars, 0, 29.86, 0.06, 22.78, 0.27, 16.19);
  site.box(slate, 0, 30.11, 0.06, 21.06, 0.16, 14.9);
  site.box("metal #908783", 0, 30.24, 3.1, 12.59, 0.5, 5.95);
  for (const x of repeat(10, 1.37)) site.box(lead, x, 30.7, 3.1, 0.079, 0.11, 6);
  site.box("stone #b2a892", 0, 30.23, -3.7, 4.91, 0.77, 3.03);
}

export function ipiranga() {
  const k = studio(), site = siteFrame(k);
  site.box(ochre, 0, -4.35, 1.74, 24.53, 26.94, 33.18);
  site.box(ochre, 0, -4.32, 0.45, 25.54, 26.93, 18.62);
  site.box(slate, 0, 22.53, 0, 25.5, 0.42, 36.57);
  portico(k, site.side(0, -18.81, PI));
  const rear = site.side(0, 18.8);
  bay(k, rear, 25.59, [-6.71, 0, 6.71], 22.79);
  for (const s of both) {
    for (const x of [2.94, 3.77]) pilaster(rear, s * x, 0.72, 21.61, 0.25);
    shoulder(k, site, s);
    wing(k, site, s);
  }
  balustrade(k, rear, pillars, -10.54, 10.54, 23.03, 1.01, -0.26);
  belvedere(k, site);
  k.turn(angle);
  return { k, at: museum, adapted: "Museu Paulista, its layout, arches, paired columns and palette" };
}
