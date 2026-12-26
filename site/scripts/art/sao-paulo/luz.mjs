// Estação da Luz. Adapted from Iucarassi's procedural sampa.world station.
// The clock has its own footprint on OpenStreetMap. The ends of the wing and
// the separate platform center lines give the other anchors on this plan.
import { arch, both, rectangle, studio } from "./architecture.mjs";
import { clock, mansard, streetLight } from "./sampa.mjs";
import { sidewalk, slope } from "./street.mjs";

const brick = "brick #ba765b", lower = "brick #9c5d4b", stone = "stone #dec292", pale = "paint #efd7ab";
const granite = "ashlar #8a7a67", trim = "metal #414143", zinc = "metal #646f73", slate = "slate #58616c";
const reveal = "paint #3b3432", pane = "glass #53555a", lead = "metal #54463c", gleam = "lamp #ffd698";
// The night lighting picks out the arcade, the shaft's flutes and the little crown.
const wash = "lamp #e0bc88";
const trainNorth = 13, trainSouth = -26, east = 75, west = -75, axis = -15.6;
const site = [-23.535098, -46.635318];
const positions = (n, w) => Array.from({ length: n }, (_, i) => w * ((i + 0.5) / n - 0.5));

/** Tall glazed openings have a deep seat, a raised head and a mullion. */
function window(k, f, x, sill, w, h, d = 0, archHead = true, glass = pane) {
  const r = w / 2, spring = sill + h - (archHead ? r : 0);
  if (archHead) {
    k.opening(glass, f, x, sill, r, spring, r, d + 0.055, 5);
    k.surround(pale, f, x, sill, r + 0.07, spring, r + 0.07, 0.18, d + 0.19, 0.17, 5);
    k.pane(lead, f, x - r, x + r, spring - 0.055, spring + 0.035, d + 0.107);
  } else {
    k.pane(glass, f, x - r, x + r, sill, spring, d + 0.055);
    for (const a of both) k.block(stone, f, x + a * (r + 0.07) - 0.075, x + a * (r + 0.07) + 0.075, sill, spring, d, d + 0.15);
    k.block(pale, f, x - r - 0.21, x + r + 0.21, spring, spring + 0.21, d, d + 0.27);
  }
  k.block(pale, f, x - r - 0.23, x + r + 0.23, sill - 0.15, sill, d, d + 0.22);
  k.pane(lead, f, x - 0.037, x + 0.037, sill, sill + h - 0.02, d + 0.095);
  k.pane(lead, f, x - r, x + r, sill + h * 0.45, sill + h * 0.45 + 0.08, d + 0.094);
}

/** A clear passage through the seven arches on the park side and on Rua Mauá. */
function portals(k, f, count, pitch, top) {
  const spring = 3.7, r = pitch / 2 - 0.51;
  for (const u of positions(count, count * pitch)) {
    const line = arch(u, spring, r, r, 6);
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1], [a, b] = line[i];
      k.s.quad(brick, f.at(x, y), f.at(a, b), f.at(a, top), f.at(x, top));
      k.s.quad(lower, f.at(x, y, -0.81), f.at(x, top, -0.81), f.at(a, top, -0.81), f.at(a, b, -0.81));
      k.s.quad(granite, f.at(x, y), f.at(x, y, -0.81), f.at(a, b, -0.81), f.at(a, b));
    }
    k.surround(wash, f, u, spring, r + 0.135, spring, r + 0.135, 0.27, 0.14, 0.16);
    k.block(stone, f, u - 0.18, u + 0.18, spring + r - 0.05, spring + r + 0.44, 0, 0.24);
  }
  for (let i = 0; i <= count; i++) {
    const u = (i - count / 2) * pitch;
    k.block(stone, f, u - 0.515, u + 0.515, -3.9, top, -0.83, 0.04);
    k.pane(stone, { at: (x, y, d) => f.at(2 * u - x, y, d) }, u - 0.52, u + 0.52, -3.9, top, -0.83);
    for (const [y0, y1, r, d] of [[-3.95, 0.58, 0.62, 0.23], [0.58, 0.79, 0.59, 0.18], [3.41, 3.7, 0.64, 0.21]])
      k.block(y0 < 0 ? granite : pale, f, u - r, u + r, y0, y1, -0.84, d);
  }
}

/** The cast-iron canopy wraps around both corners. Beneath it, a pair of
 * curving braces meets each upright just over the doors. */
function awning(k, f, depth, bays, h = 6.43) {
  const a = -f.long / 2, b = -a;
  k.block(zinc, f, a, b, h, h + 0.18, -0.15, depth);
  k.mould(lead, f, a, b, [[-0.15, h - 0.07], [depth, h - 0.07], [depth, h + 0.03]]);
  k.block(pale, f, a, b, h - 0.34, h + 0.21, depth - 0.1, depth + 0.06);
  k.pane(stone, f, a, b, h - 0.28, h - 0.13, depth + 0.091);
  k.block(trim, f, a, b, h + 0.19, h + 0.31, depth - 0.39, depth + 0.19);
  k.pane(trim, f, a, b, h + 0.1, h + 0.18, depth + 0.088);
  k.row(lead, f, a, b, 0.32, 0.093, h - 0.43, h - 0.27, depth - 0.11, depth + 0.07);
  for (let i = 0; i <= bays; i++) {
    const u = a + f.long * i / bays, bracket = (t) => f.at(u, h - 0.17 - 1.86 * (1 - t) ** 3, 0.32 + t ** 1.62 * (depth - 0.86));
    for (let j = 0; j < 6; j++) k.rail(trim, bracket(j / 6), bracket((j + 1) / 6), 0.113);
    k.rail(trim, f.at(u, h - 0.13, 0.06), f.at(u, h - 0.13, depth), 0.159);
    k.block(trim, f, u - 0.15, u + 0.15, h - 2.26, h, 0.19, 0.39);
    if (i === bays) continue;
    const x = u + f.long / (2 * bays);
    k.block(gleam, f, x - 0.21, x + 0.21, h - 0.22, h - 0.08, depth * 0.56, depth * 0.56 + 0.39);
  }
}

function courses(k, f, u, w, from, to, d, pitch = 0.45) {
  for (let y = from; y < to; y += pitch) k.pane(granite, f, u - w / 2, u + w / 2, y, y + 0.033, d);
}

function wing(k, which) {
  const extended = which > 0, top = extended ? 20.35 : 15.45;
  const x = 40.73 * which, n = 20.35, w = 45.7, d = 16.08;
  const plan = rectangle(x, n, w, d), faces = k.mass(brick, plan, -4.6, top, slate);
  k.ledge(granite, plan, [[0.12, -4.6], [0.12, 0.69], [0, 0.81]]);
  for (const h of [6.7, 13.18, top - 0.4]) k.ledge(pale, plan, [[0, h - 0.27], [0.34, h - 0.12], [0.33, h + 0.15], [0.51, h + 0.29], [0.49, h + 0.4], [0, h + 0.41]]);
  for (const [i, f] of faces.entries()) {
    if (i === (extended ? 3 : 1)) continue;
    const bays = i % 2 ? 4 : 12, street = i !== 0;
    for (const u of positions(bays, f.long)) {
      const step = f.long / bays, x0 = u - step / 2;
      k.block(stone, f, x0 - 0.26, x0 + 0.26, 0.69, top - 0.5, 0.015, 0.24);
      if (street) {
        window(k, f, u, 0.55, step * 0.71, 4.97, 0, true, reveal);
        k.block(stone, f, x0 - 0.42, x0 + 0.42, 0.66, 4.12, 0, 0.29);
        k.block(wash, f, x0 - 0.49, x0 + 0.49, 3.98, 4.27, 0, 0.36);
        courses(k, f, x0, 0.81, 0.88, 3.95, 0.313);
      }
      window(k, f, u, 7.64, step * 0.50, 4.2, 0, i % 2 === 1);
      if (street) {
        k.block(pale, f, u - step * 0.35, u + step * 0.35, 12.02, 12.13, 0, 0.34);
        for (const a of both) k.block(stone, f, u + a * 0.89 - 0.14, u + a * 0.89 + 0.14, 11.46, 11.97, 0, 0.25);
      }
      if (extended) {
        k.pane(stone, f, u - step / 2, u + step / 2, 13.6, 19.53, 0.03);
        window(k, f, u, 14.98, step * 0.43, 3.74, 0.04);
        k.pane(granite, f, u - 1.29, u + 1.29, 13.71, 14.26, 0.09);
        k.row(pale, f, u - 1.33, u + 1.33, 0.65, 0.21, 13.66, 14.32, 0, 0.19);
      } else {
        k.pane(trim, f, u - step / 2 + 0.2, u + step / 2 - 0.2, 13.95, 14.64, 0.04);
        k.row(stone, f, u - step / 2 + 0.22, u + step / 2 - 0.22, 0.33, 0.07, 13.94, 14.65, 0.05, 0.08);
      }
    }
    if (street) {
      const end = f.long / 2;
      k.row(pale, f, -end, end, 0.96, 0.14, 12.49, 12.86, 0, 0.17);
      if (extended) k.block(pale, f, -end, end, 14.25, 14.47, -0.09, 0.29);
      awning(k, f, 4.11, bays);
    }
  }
  mansard(k, zinc, x, n, top, w + 0.41, d + 0.39, extended ? 2.32 : 4.74, 0.76, trim, 1.38);
  if (!extended) {
    k.s.box(zinc, x + 2.6, -n, 19, 7.8, top + 4.68, top + 4.99);
    for (let i = 0; i < 16; i++) {
      const u = x + 2.6 + (i - 7.5) * 1.16;
      k.s.box("paint #99a5a0", u, -n, 1.02, 7.33, top + 4.94, top + 5.04);
    }
  }
}

/** The three long recessed panels of the shaft run up to a projecting cornice.
 * Scale the old track-relative stack of stages to 52 m at street level. */
async function tower(k) {
  const x = -21.21, n = 25.05, h = (y) => y * 52 / 60.85, dial = await clock(k);
  const base = rectangle(x, n, 7.04, 6.58), upper = rectangle(x, n, 6.31, 6.2);
  const stem = k.mass(brick, base, 13.42, h(37.39)), clockBox = k.mass(lower, upper, h(37.39), h(46.55));
  const bell = k.mass(brick, rectangle(x, n, 4.94, 4.94), h(46.55), h(53.73));
  const cupola = k.mass(brick, rectangle(x, n, 3.47, 3.47), h(53.73), h(56.83));
  for (const [y, w, d, height] of [[17.14, 7.6, 7.2, 0.56], [36.74, 8.12, 7.9, 0.74], [38.13, 7.18, 7.05, 0.36],
    [45.95, 7.53, 7.36, 0.6], [46.51, 6.81, 6.77, 0.4], [53.32, 5.98, 5.98, 0.56], [56.55, 4.25, 4.25, 0.38]])
    k.s.box(y === 46.51 || y === 17.14 ? pale : wash, x, -n, w, d, h(y), h(y + height));
  for (const f of stem) {
    for (const sign of both) {
      const u = sign * (f.long / 2 - 0.44);
      k.block(stone, f, u - 0.48, u + 0.48, 13.42, h(36.74), 0, 0.41);
      courses(k, f, u, 0.9, 15.66, h(35.66), 0.44, 0.38);
    }
    for (const u of [-1.34, 0, 1.34]) {
      k.opening(reveal, f, u, h(30.72), 0.58, h(34.07), 0.58, 0.06);
      k.surround(wash, f, u, 15.28, 0.665, h(34.07), 0.665, 0.205, 0.305, 0.29, 5);
      k.block(pale, f, u - 0.57, u + 0.57, h(30.56), h(30.8), 0, 0.19);
      for (let j = 0; j < 5; j++) k.pane(trim, f, u - 0.54, u + 0.54, h(31.06 + j * 0.65), h(31.21 + j * 0.65), 0.081);
    }
  }
  k.ledge(pale, base, [[0, 30.46], [0.34, 30.67], [0.34, 31.08], [0.68, 31.36], [0.68, 31.6]]);
  for (const f of clockBox) {
    for (const sign of both) {
      const u = sign * 2.72;
      k.block(stone, f, u - 0.37, u + 0.37, h(37.64), h(45.96), 0, 0.26);
      for (const y of [h(39.1), h(45.29)]) k.block(pale, f, u - 0.46, u + 0.46, y, y + 0.26, 0.02, 0.4);
    }
    k.block(pale, f, -2.62, 2.62, h(39.11), h(39.35), 0, 0.25);
    k.mould(pale, f, -3.58, 3.58, [[0, h(45.03)], [0.49, h(45.51)], [0.49, h(45.88)]]);
    const at = [0, h(42.19)];
    k.hoop(pale, f, at, [[2.37, 0.05], [2.29, 0.23], [2.21, 0.25], [2.14, 0.21], [2.02, 0.24], [1.96, 0.36]]);
    k.hoop(granite, f, at, [[1.96, 0.36], [1.83, 0.38], [1.77, 0.31]]);
    k.hoop(trim, f, at, [[1.8, 0.3], [1.71, 0.42], [1.632, 0.43], [1.632, 0.32]]);
    dial(f, ...at, 1.65, 0.36);
  }
  for (const f of bell) {
    k.opening(reveal, f, 0, h(47.94), 1.02, h(51.07), 1.02, 0.07);
    k.surround(pale, f, 0, h(47.91), 1.18, h(51.07), 1.18, 0.26, 0.26, 0.27);
    k.block(stone, f, -1.6, 1.6, h(50.51), h(50.86), 0.03, 0.31);
    k.row(stone, f, -1.13, 1.13, 0.37, 0.132, 40.24, 41.24, 0.21, 0.37);
    k.block(pale, f, -1.42, 1.42, 41.24, 41.43, 0.02, 0.41);
    for (const a of both) k.block(pale, f, a * 1.98 - 0.32, a * 1.98 + 0.32, h(46.8), h(53.38), 0, 0.28);
  }
  for (const f of cupola) {
    window(k, f, 0, h(54.04), 1, 1.89, 0, true, reveal);
    for (const u of [-1.39, 1.39]) k.block(wash, f, u - 0.22, u + 0.22, h(53.77), h(56.57), 0, 0.19);
  }
  for (const [y, r] of [[39.78, 2.98], [45.86, 2.45]]) for (const i of both) for (const j of both)
    k.turned(stone, x + i * r, n + j * r, [[0.27, y], [0.22, y + 0.74], [0.32, y + 0.81], [0.19, y + 1.06], [0, y + 1.34]], 7);
  k.turned(zinc, x, n, [[1.88, h(56.91)], [1.87, h(57.36)], [1.59, h(58.03)], [0.91, h(58.51)], [0.44, h(58.85)]], 16);
  k.turned(trim, x, n, [[0.46, h(58.85)], [0.46, h(59.1)], [0.076, h(59.1)], [0.076, 51.84], [0.13, 51.91], [0.01, 52]], 8);
}

/** Four towers flanking the train hall and smaller pavilions over the museum. */
function pavilion(k, x, n, w, wall, towerlet = false) {
  const plan = rectangle(x, n, w, w), from = towerlet ? 13.1 : -4.9;
  const faces = k.mass(brick, plan, from, wall);
  for (const f of faces) {
    for (const a of both) {
      const u = a * (w / 2 - 0.4);
      k.block(stone, f, u - 0.49, u + 0.49, from, wall, -0.04, 0.22);
      courses(k, f, u, 0.93, Math.max(from, 0.88), wall - 1.09, 0.25);
      k.block(pale, f, u - 0.55, u + 0.55, wall - 1.02, wall - 0.7, 0, 0.29);
    }
    if (!towerlet) {
      for (const u of [-1.8, 0, 1.8]) window(k, f, u, 0.76, 1.47, 4.94, 0, true, lower);
      k.pane(stone, f, -w / 2 + 0.55, w / 2 - 0.55, 6.47, 11.57, 0.05);
      k.opening(granite, f, 0, 7.42, 2.13, 7.59, 2.13, 0.087);
      k.surround(pale, f, 0, 7.41, 2.28, 7.59, 2.28, 0.28, 0.24, 0.18);
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * i / 8;
        k.strip(pale, f, [[0, 7.58], [2.04 * Math.cos(a), 7.58 + 2.04 * Math.sin(a)]], 0.09, 0.142);
      }
      k.block(pale, f, -w / 2, w / 2, 6.18, 6.62, 0, 0.43);
      k.block(granite, f, -w / 2, w / 2, -5.19, 0.68, -0.1, 0.31);
      k.block(pale, f, -2.7, 2.7, 7.01, 7.34, 0.08, 0.37);
      k.row(stone, f, -2.5, 2.5, 0.51, 0.135, 6.48, 7.03, 0.11, 0.3);
      for (const a of both) k.turned(pale, f.mid[0] + a * 3.34 * f.out[1], f.mid[1] - a * 3.34 * f.out[0],
        [[0.34, 11.73], [0.35, 12.03], [0.22, 12.14], [0.37, 12.31], [0.2, 12.56], [0.08, 13.22], [0, 13.26]], 6);
    }
    const sill = wall - 5.29;
    window(k, f, 0, sill, 2.12, 3.64);
    for (const a of both) k.block(stone, f, a * 1.71 - 0.21, a * 1.71 + 0.21, sill, wall - 0.8, 0, 0.25);
    k.strip(pale, f, [[-1.84, wall - 1.64], [0, wall - 0.32], [1.84, wall - 1.64]], 0.23, 0.34, 0.25);
    if (towerlet) {
      k.block(pale, f, -1.67, 1.67, wall - 0.02, wall + 0.25, 0, 0.38);
      k.opening(stone, f, 0, wall + 0.19, 1.44, wall + 0.23, 1.07, 0.21);
      k.surround(pale, f, 0, wall + 0.21, 1.54, wall + 0.23, 1.17, 0.19, 0.42, 0.34);
      k.hoop(pale, f, [0, wall + 0.7], [[0.34, 0.21], [0.26, 0.36], [0.18, 0.35]], 14);
    }
  }
  for (const y of [wall - 0.27, wall - 5.79]) k.ledge(pale, plan, [[0, y - 0.29], [0.31, y - 0.14], [0.42, y + 0.17], [0, y + 0.28]]);
  const rise = towerlet ? 3.78 : 6.2;
  mansard(k, slate, x, n, wall, w + 0.46, w + 0.46, rise, 0.22, trim, 1.2);
  k.turned(trim, x, n, [[0.2, wall + rise], [0.08, wall + rise + 0.44], [0.06, wall + rise + (towerlet ? 2.1 : 3.5)]], 6);
}

/** The 150 m clear span roof is supported only along the sides. Its end frames
 * show the crossed braces, zinc, glazed screen and high central lantern. */
function trainShed(k) {
  const half = (trainNorth - trainSouth) / 2, n = (trainNorth + trainSouth) / 2;
  const rise = 11.8, eave = 9.58, radius = (half * half + rise * rise) / (2 * rise);
  const at = (a) => eave + rise - radius + Math.sqrt(radius ** 2 - a ** 2);
  const ribs = 18, slices = 32;
  for (let j = 0; j < slices; j++) {
    const a = half - j * half * 2 / slices, b = half - (j + 1) * half * 2 / slices;
    const roof = (x, t, drop = 0) => [x, at(t) - drop, -n - t];
    if (Math.abs((a + b) / 2) > 3.6) {
      const m = Math.abs((a + b) / 2) > 17 ? "paint #94a4a3" : [zinc, "metal #657375", "metal #69777a"][j % 3];
      const surface = [roof(east, a), roof(west, a), roof(west, b), roof(east, b)];
      k.s.quad(m, ...surface);
      k.s.quad("paint #907d63", ...surface.reverse());
      k.rail(trim, roof(east, a), roof(west, a), 0.065);
    }
    for (let i = 0; i < ribs; i++) {
      const x = west + i * (east - west) / (ribs - 1);
      const p = roof(x, a, 0.89), q = roof(x, b, 0.89), r = roof(x, a, 0.16), t = roof(x, b, 0.16);
      k.rail(trim, p, q, 0.155);
      k.rail(trim, r, t, 0.119);
      k.rail(lead, j % 2 ? r : p, j % 2 ? q : t, 0.075);
      if (i && i !== ribs - 1) continue;
      k.rail(lead, j % 2 ? p : r, j % 2 ? t : q, 0.077);
      if (Math.abs((a + b) / 2) < 15.3) {
        const screen = [[x, 10.48, -n - a], p, q, [x, 10.48, -n - b]];
        const side = x < 0 ? screen.reverse() : screen;
        k.s.quad("paint #515d63", ...side);
        k.s.quad(reveal, ...side.reverse());
        k.rail(trim, [x, 10.48, -n - b], q, 0.105);
        for (const ratio of [0.33, 0.67]) {
          const u = a + ratio * (b - a);
          k.rail("metal #b0aba0", [x, 10.54, -n - u], roof(x, u, 0.89), 0.04);
        }
      }
    }
  }
  for (const x of [west, east]) {
    for (const h of [8.43, 10.46, 14.38]) k.rail(trim, [x, h, -n - 14], [x, h, -n + 14], 0.23);
    for (let i = -6; i < 6; i++) {
      const z = -n + 2.3 * i;
      for (const y of [8.43, 10.46]) k.rail(lead, [x, y, z], [x, 18.89 - y, z + 2.3], 0.14);
      k.rail(trim, [x, 8.43, z], [x, at(2.3 * i) - 0.91, z], 0.18);
    }
  }
  // The glazed ridge sits above an opening between the zinc sheets.
  for (const sign of both) {
    const edge = n + sign * 3.71;
    const side = [[west, 20.89, -edge], [east, 20.89, -edge], [east, 22.03, -edge], [west, 22.03, -edge]];
    const top = [[west, 22.03, -edge], [east, 22.03, -edge], [east, 23.67, -n], [west, 23.67, -n]];
    for (const face of [top, side]) {
      k.s.quad(face === top ? zinc : "glass #768b89", ...face);
      k.s.quad(trim, ...face.reverse());
    }
    for (let x = west; x <= east; x += 2.5) k.rail(trim, [x, 20.85, -edge], [x, 22.11, -edge], 0.105);
    k.rail(trim, [west, 22.02, -edge], [east, 22.02, -edge], 0.18);
    for (const x of [west, east]) {
      k.rail(trim, [x, 22.03, -edge], [x, 23.67, -n], 0.18);
      k.s.tri(trim, [x, 21.21, -edge], [x, 22.03, -edge], [x, 23.67, -n]);
      k.s.tri(trim, [x, 21.21, -edge], [x, 23.67, -n], [x, 21.21, -n]);
    }
  }
}

function platforms(k) {
  k.s.box("stone #5d544b", 0, 6.48, 152, 38.72, -5, 0.48);
  for (const [n, w] of [[10.53, 4.16], [-7.04, 8.06], [-23, 4.24]]) {
    k.s.box(granite, 0, -n, 152.5, w, -5, 1.22);
    k.s.box("concrete #afa595", 0, -n, 152.64, w + 0.13, 1.22, 1.36);
    for (const a of both) k.s.box("paint #ccaa5a", 0, -n + a * (w / 2 - 0.21), 152.63, 0.158, 1.36, 1.39);
    for (const u of positions(12, 150)) {
      k.s.box(gleam, u, -n, 1.32, 0.33, 5.81, 5.94);
      k.s.box(trim, u, -n, 1.46, 0.39, 5.94, 6.08);
      k.s.box(trim, u, -n, 0.075, 0.075, 6.08, n === -7.04 ? 21 : 13.29);
    }
    for (const a of both) {
      const u = 73.34 * a;
      k.turned(trim, u, n, [[0.19, 1.36], [0.17, 1.81], [0.095, 1.92], [0.076, 5.14], [0.22, 5.31]], 8);
      k.turned(gleam, u, n, [[0.18, 5.28], [0.36, 5.43], [0.38, 5.72], [0.24, 5.88], [0, 5.98]], 10);
    }
  }
  for (const [a, b] of [[4.52, 5.47], [1.36, 1.8], [-13.02, -12.88], [-17.24, -16.43]]) {
    for (const v of both) k.rail("metal #8e8981", [-76, 0.62, -a + v * 0.8], [76, 0.62, -b + v * 0.8], 0.11, 0.13);
    for (const x of positions(141, 152)) k.s.box(lead, x, -((a + b) / 2 + x * (b - a) / 152), 0.24, 2.45, 0.47, 0.57);
  }
  for (const x of [-47.36, -3.8]) {
    k.s.box(trim, x, 6.45, 4.22, 38.9, 5.96, 6.73);
    for (const a of both) {
      k.s.box(granite, x + 1.99 * a, 6.45, 0.18, 38.9, 6.73, 7.89);
      for (const n of [10.7, -6.9, -23.3]) k.s.box(granite, x + 1.72 * a, -n, 0.45, 0.45, 1.37, 5.98);
    }
  }
}

function centralHall(k) {
  const width = 35.78, middle = 20.37;
  const hall = rectangle(0, middle, width, 16.12);
  k.s.box("stone #ae946f", 0, -middle, width, 16.12, 6.5, 6.8);
  const faces = k.mass(brick, hall, 6.78, 21.28, zinc);
  k.s.box("stone #beae96", 0, -middle, width, 17, -4.45, 0.39);
  for (const f of [faces[0], faces[2]]) {
    portals(k, f, 7, width / 7, 6.77);
    for (const u of positions(7, width)) {
      const x = u - width / 14;
      k.block(f === faces[2] ? wash : stone, f, x - 0.34, x + 0.34, 6.76, 20.94, 0, 0.39);
      courses(k, f, x, 0.63, 7.23, 20.65, 0.417, 0.48);
      k.pane(stone, f, u - 2.45, u + 2.45, 14.63, 20.74, 0.028);
      window(k, f, u, 7.72, 2.83, 4.56);
      for (const sign of both) {
        window(k, f, u + 0.98 * sign, 15.16, 1.31, 3.78, 0.04);
        k.hoop(pale, f, [u + 1.62 * sign, 12.16], [[0.22, 0.02], [0.185, 0.16], [0.1, 0.19]], 8);
      }
      k.block(stone, f, u - 2.36, u + 2.36, 13.52, 14.36, -0.03, 0.17);
      k.pane(granite, f, u - 1.94, u + 1.94, 13.61, 14.12, 0.21);
      k.row(pale, f, u - 2.01, u + 2.01, 0.85, 0.24, 13.57, 14.19, 0.14, 0.29);
    }
    for (const u of [-15.5, -5.1, 5.1, 15.5]) {
      k.block(pale, f, u - 1.82, u + 1.82, 21.21, 21.98, -0.61, 0.5);
      k.slab(stone, f, [[u - 1.53, 21.91], [u + 1.53, 21.91], ...arch(u, 22.04, 1.53, 1.13).reverse()], -0.28, 0.33);
      k.surround(pale, f, u, 21.94, 1.64, 22.05, 1.18, 0.19, 0.46, 0.32);
      k.disc(granite, f, u, 22.36, 0.27, 0.39);
    }
  }
  for (const y of [6.8, 13.26, 14.53, 20.83]) k.ledge(pale, hall, [[0, y - 0.29], [0.56, y], [0.56, y + 0.24], [-0.05, y + 0.39]]);
  awning(k, faces[2], 4.06, 7);
  for (const x of [-15.9, -8.27, 0, 8.27, 15.9]) {
    k.turned(pale, x, 28.11, [[0.47, 21.15], [0.42, 21.94], [0.54, 22.06], [0.26, 22.71], [0, 23.7]], 8);
    k.s.box(gleam, x, -middle, 0.64, 0.64, 6.31, 6.49);
  }
  mansard(k, slate, 0, middle, 21.28, 22.65, 16.07, 7.16, 0.53, trim, 1.33);
  k.s.box(zinc, 0, -middle, 11.39, 9.64, 28.38, 28.63);
  for (const a of both) k.s.box(trim, 0, -middle + a * 4.57, 11.4, 0.12, 28.73, 28.87);
  for (const x of [-5.4, 0, 5.4]) for (const a of both) k.s.box(trim, x, -middle + a * 4.57, 0.15, 0.15, 28.48, 29.22);
}

/** The south entrance has its own portico, and a narrow brick screen facing Rua Mauá. */
function mauá(k) {
  const hall = rectangle(0, -29.22, 36.16, 5.89);
  const [front] = k.mass(brick, hall, 6.44, 14.44, zinc);
  k.lid(stone, hall, 6.44, true);
  portals(k, front, 7, front.long / 7, 6.45);
  for (const u of positions(7, front.long)) {
    window(k, front, u, 7.57, 2.72, 5.29);
    const v = u - front.long / 14;
    k.block(stone, front, v - 0.35, v + 0.35, 6.45, 14.23, 0, 0.27);
  }
  k.ledge(pale, hall, [[0, 13.42], [0.63, 13.79], [0.63, 14.41], [0, 14.44]]);
  mansard(k, zinc, 0, -29.22, 14.45, 36.59, 6.18, 2.76, 0.72, trim);
  for (const a of both) {
    const x = a * 45.41, plan = rectangle(x, -26.59, 54.86, 2.66);
    const walls = k.mass(lower, plan, -4.88, 10.57, slate);
    for (const f of [walls[0], walls[2]]) for (const u of positions(11, f.long)) {
      window(k, f, u, 1.45, 3.01, 6.68, 0, true, f === walls[0] ? pane : reveal);
      k.block(stone, f, u - 2.74, u - 2.21, -4.5, 10.4, 0.03, 0.21);
    }
    for (const y of [0.49, 8.86, 10.33]) k.ledge(pale, plan, [[0, y - 0.22], [0.33, y], [0.33, y + 0.21], [0, y + 0.23]]);
  }
}

function forecourt(k) {
  const up = slope(site, axis);
  sidewalk(k, up, -70, 70, 27.81, 36.48);
  for (const x of [-54, -18, 18, 54]) streetLight(k, x, 35.62, up(x, 35.62), 9.4, 3.03);
  for (const a of both) {
    const x = 68 * a;
    k.s.box(granite, x, -28.06, 9.04, 0.5, -4.43, 0.46);
    k.s.box(brick, x, -28.06, 9.04, 0.47, 0.44, 2.85);
    k.s.box(lower, x, -28.06, 9.1, 0.63, 2.84, 3.01);
    for (const f of [1, -1]) for (const u of positions(7, 9.04)) {
      const face = { at: (p, y, d) => [x - f * p, y, -28.06 - f * d] };
      k.opening(lower, face, u, 0.66, 0.44, 2.12, 0.44, 0.26);
      k.surround(brick, face, u, 0.64, 0.51, 2.12, 0.51, 0.17, 0.31, 0.09);
    }
  }
}

export async function luz() {
  const k = studio();
  for (const a of both) wing(k, a);
  centralHall(k);
  mauá(k);
  trainShed(k);
  platforms(k);
  for (const a of both) {
    pavilion(k, 76.45 * a, 9.93, 8.94, 17.64);
    pavilion(k, 76.45 * a, -25.17, 8.94, 17.64);
  }
  for (const [x, n, h] of [[-60.21, 25.7, 19.48], [60.2, 25.57, 23.89], [60.2, 15.05, 23.89], [20.42, 25.31, 21.32]])
    pavilion(k, x, n, 5.47, h, true);
  await tower(k);
  forecourt(k);
  k.turn(axis);
  return { k, at: site, adapted: "station" };
}
