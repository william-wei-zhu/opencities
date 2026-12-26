// Theatro Municipal de São Paulo. Domiziano Rossi and Cláudio Rossi,
// with the Ramos de Azevedo office. Adapted from Iucarassi's sampa.world.
// Foundation drawings, especially the roof plan (15), four elevations (16–19)
// and section (20). Heights are estimates read from the 1:350 drawings.
// The map's two roof heights miss the lantern. The copper seams, lights and
// colors are approximate. The statuary and temporary banners are left out.
// https://theatromunicipal.org.br/wp-content/uploads/2022/10/Theatro-Municipal_Base-Padrao.pdf
// https://theatromunicipal.org.br/wp-content/uploads/2023/11/Aneo-II-TMSP_Memorial_Descritivo_Acessibilidade_Telhado_R00-1.pdf
// https://prefeitura.sp.gov.br/web/fundacao_theatro_municipal/theatro_municipal/
// https://arquitalianasaopaulo.iau.usp.br/obras/teatro-municipal-de-sao-paulo/
// https://www.openstreetmap.org/way/46927931
// https://www.openstreetmap.org/way/421318690
// https://www.openstreetmap.org/way/453626517
// https://commons.wikimedia.org/wiki/File:Teatro_Municipal_de_S%C3%A3o_Paulo_(06).jpg
// https://commons.wikimedia.org/wiki/File:Teatro_Municipal_de_S%C3%A3o_Paulo_-_S%C3%A3o_Paulo_-_20240930181451.jpg
// https://commons.wikimedia.org/wiki/File:Teatro_Municipal_de_S%C3%A3o_Paulo_-_S%C3%A3o_Paulo_-_20250930173557.jpg
// https://commons.wikimedia.org/wiki/File:Theatro_Municipal_de_S%C3%A3o_Paulo_-_ironwork_01.jpg
// https://commons.wikimedia.org/wiki/File:Theatro_Municipal_de_S%C3%A3o_Paulo_-_ironwork_02.jpg
import { lift, sides } from "../masonry.mjs";
import { arch, both, rectangle, ring, studio } from "./architecture.mjs";
import { archedWindow, balustrade, column, hip, lantern, repeat } from "./classical.mjs";
import { sidewalk, slope } from "./street.mjs";

const { sin, cos, PI } = Math;
const at = [-23.545272, -46.638635], axis = -35.6;
const limestone = "stone #c9a37c", carved = "stone #e3c599", base = "ashlar #a58365", salmon = "stone #996d61";
const granite = "concrete #a59c90", cream = "paint #e0bd8d", copper = "copper #64847a", seam = "metal #465e56";
const bronze = "metal #5d5141", walnut = "paint #483326", reveal = "paint #392d26", glass = "metal #4a5052";
const roof = "slate #62665e";
const brass = "gold #b8965c", light = "lamp #ffe3a2", wash = "lamp #e6bf84", shade = "stone #93725b";
const windowTrim = { frame: walnut, surround: carved, glass, reveal };
const face = (x, n, w, d, i) => sides(rectangle(x, n, w, d))[i];

/** The lower floor on each side is deeply rusticated. */
function courses(k, f, left, right, low, high, depth = 0, count = 13) {
  const h = (high - low) / count;
  for (let i = 0; i < count; i++) k.block(base, f, left, right, low + h * i, low + h * (i + 1) - 0.05, depth - 0.08, depth + 0.09);
}

function cornice(k, f, left, right, y, d, lit = false) {
  k.mould(limestone, f, left, right, [[d, y - 1.14], [d + 0.23, y - 1.08], [d + 0.29, y - 0.96], [d + 0.26, y - 0.82], [d + 0.32, y - 0.35], [d + 0.6, y - 0.21]]);
  k.block(lit ? wash : carved, f, left, right, y - 0.28, y, d, d + 0.78);
  k.row(limestone, f, left, right, 0.51, 0.23, y - 0.64, y - 0.17, d + 0.23, d + 0.61);
}

function rosette(k, f, u, y, d, r) {
  k.disc(shade, f, u, y, r, d, 16);
  k.hoop(carved, f, [u, y], [[r, d + 0.02], [r * 0.94, d + 0.14], [r * 0.77, d + 0.14], [r * 0.7, d + 0.02]], 16);
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    k.disc(limestone, f, u + cos(a) * r * 0.49, y + sin(a) * r * 0.49, r * 0.18, d + 0.09, 6);
  }
  k.disc(brass, f, u, y, r * 0.25, d + 0.12, 8);
}

/** Tall bronze doors and transoms. From the square the light is visible
 * through a fan of bars above the doors, below the deep stone voussoirs. */
function entrance(k, f, u, y, top, r, d, bars = 8) {
  const spring = top - r;
  archedWindow(k, f, u, y, spring, r, d, { ...windowTrim, frame: bronze, surround: limestone, glass: reveal, panes: 2, width: 0.27 });
  k.opening(wash, f, u, spring - 0.03, r - 0.21, spring, r - 0.21, d + 0.12);
  for (let i = 1; i < 9; i++) {
    const a = i * PI / 9;
    k.strip(bronze, f, [[u, spring], [u + (r - 0.13) * cos(a), spring + (r - 0.13) * sin(a)]], 0.075, d + 0.17);
  }
  for (const t of repeat(bars, 2 * (r - 0.15) / bars, u)) k.pane(bronze, f, t - 0.036, t + 0.036, y, spring - 0.18, d + 0.15);
  k.surround(carved, f, u, spring, r + 0.38, spring, r + 0.38, 0.11, d + 0.36, 0.22);
  k.slab(carved, f, [[u - 0.14, top + 0.17], [u + 0.14, top + 0.17], [u + 0.26, top + 0.73], [u - 0.26, top + 0.73]], d, d + 0.47);
}

function hallWindow(k, f, u, d, r = 1.77) {
  const y = 14.48;
  archedWindow(k, f, u, 9.36, y, r, d, { ...windowTrim, width: 0.33, halo: wash, steps: 12 });
  k.surround(salmon, f, u, 9.32, r + 0.35, y, r + 0.35, 0.13, d + 0.42, 0.35, 12);
  k.surround(wash, f, u, 9.43, r + 0.21, y, r + 0.21, 0.22, d + 0.46, 0.15, 12);
  k.block(walnut, f, u - r, u + r, 12.89, 13.05, d + 0.16, d + 0.24);
  for (const s of both) {
    const line = arc(s);
    k.strip(walnut, f, line, 0.08, d + 0.175);
    column(k, f, u + s * (r + 0.05), d + 0.27, 9.31, 14.56, 0.21, salmon, carved);
  }
  function arc(s) {
    return Array.from({ length: 9 }, (_, i) => [u + s * (r * 0.43 + r * 0.29 * cos(i * PI / 8)), y + 0.09 + 0.61 * sin(i * PI / 8)]);
  }
}

/** Simple strokes for the stone inscription, including the Latin V. */
function inscription(k, f, text, x, y, h, d) {
  const letters = {
    T: ["08 68", "38 30"], H: ["00 08", "60 68", "04 64"], E: ["68 08 00 60", "04 54"],
    A: ["00 38 60", "13 53"], R: ["00 08 48 67 65 44 04", "34 60"], O: ["10 01 07 18 58 67 61 50 10"],
    M: ["00 08 33 68 60"], V: ["08 30 68"], N: ["00 08 60 68"], I: ["30 38", "10 50", "18 58"],
    C: ["61 50 10 01 07 18 58 67"], P: ["00 08 48 67 65 44 04"], L: ["08 00 60"],
    S: ["67 58 18 07 05 14 54 63 61 50 10 01"], D: ["00 08 48 66 62 40 00"],
  };
  const step = h * 1.22;
  for (let i = 0; i < text.length; i++) {
    const mid = x + step * (i - (text.length - 1) / 2);
    for (const word of letters[text[i]] ?? []) {
      const line = word.split(" ").map(([a, b]) => [mid + (Number(a) - 3) * h / 8, y + Number(b) * h / 8]);
      k.strip(bronze, f, line, h * 0.121, d);
    }
  }
}

/** Entrance bay of the upper loggia. A curved rim around an oval bronze inset. */
function crest(k, f, x, d) {
  const plan = [[-3.76, 20.12], [3.76, 20.12], [3.19, 21.39], [1.95, 21.8], ...arch(0, 22.01, 1.94, 2.13).reverse(), [-1.95, 21.8], [-3.19, 21.39]];
  const edge = (scale) => plan.map(([a, b]) => [x + scale * a, 20.12 + (b - 20.12) * scale]);
  k.slab(limestone, f, edge(1), d, d + 0.58);
  k.strip(carved, f, edge(1), 0.18, d + 0.73, 0.29);
  k.strip(wash, f, edge(0.93), 0.095, d + 0.7);
  k.disc(bronze, f, x, 22.11, 1.14, d + 0.65);
  k.hoop(carved, f, [x, 22.11], [[1.47, d + 0.57], [1.41, d + 0.86], [1.23, d + 0.99], [1.08, d + 0.75]], 24);
  for (const side of both) {
    rosette(k, f, x + side * 2.27, 20.98, d + 0.59, 0.52);
    k.strip(brass, f, [[x + side * 0.17, 21.29], [x + side * 0.56, 21.64], [x + side * 0.67, 22.19], [x + side * 0.29, 22.75]], 0.105, d + 0.72);
  }
}

function facade(k, up) {
  const f = face(0, -30.83, 41.36, 18.94, 0); // face at n = -40.30, behind the columns
  k.block(shade, f, -14.82, 14.82, -2.11, 7.73, -0.24, 0.01);
  k.block(cream, f, -14.82, 14.82, 7.72, 20.11, -0.24, 0.51);
  for (const u of repeat(5, 5.49)) entrance(k, f, u, 1.78, 6.86, 1.25, 0.08);

  // A sloping square meets the level treads. Step ends go down to the
  // terrain so that the low side faces the Anhangabaú without a floating edge.
  k.block(granite, f, -13.7, 13.7, -3.5, 1.84, -0.3, 3.44);
  const steps = 14, rise = (1.84 - up(0, -47.91) - 0.18) / steps;
  for (let j = 0; j < steps; j++) {
    const y = 1.84 - (j + 1) * rise, d = 3.43 + j * 0.302;
    k.block(j % 3 ? granite : "concrete #b5a99b", f, -13.68, 13.68, -4, y, d, d + 0.31);
  }
  for (const side of both) {
    const x = side * 13.85;
    k.block(granite, f, x - 0.48, x + 0.48, -3.31, 2.26, 1.81, 7.71);
    k.block(carved, f, x - 0.58, x + 0.58, 2.26, 2.47, 1.81, 7.82);
    k.rail(bronze, f.at(x * 0.941, 2.92, 3.4), f.at(x * 0.941, 2.92 - rise * steps, 7.63), 0.062);
    for (const j of [0, 4, 9, 13]) k.rail(bronze, f.at(x * 0.941, 1.61 - j * rise, 3.4 + j * 0.302), f.at(x * 0.941, 2.92 - j * rise, 3.4 + j * 0.302), 0.067);
  }

  // Two pairs of red granite columns, five tall windows and a central balcony.
  for (const x of [-13.79, -8.4, -2.63, 2.63, 8.4, 13.79]) {
    const piers = Math.abs(x) > 7;
    for (const dx of piers ? [0] : [-0.58, 0.58]) column(k, f, x + dx, piers ? 3.03 : 2.13, 1.84, 8.02, piers ? 0.57 : 0.38, shade, limestone, piers ? 6 : 2);
    if (piers) column(k, f, x, 3.07, 9.39, 18.6, 0.56, salmon, wash);
    else {
      rosette(k, f, x, 17.02, 0.62, 0.77);
      lantern(k, f, x, 13.86, 1.41, bronze, light, 0.26);
    }
  }
  k.block(limestone, f, -8.2, 8.2, 7.79, 9.14, 0.32, 2.67);
  k.block(carved, f, -8.29, 8.29, 8.63, 9.01, 0.29, 2.98);
  k.block(wash, f, -8.33, 8.33, 8.86, 8.99, 2.97, 3.06);
  k.block(wash, f, -8.29, 8.29, 8.58, 8.68, 2.56, 2.9);
  balustrade(k, f, carved, -7.84, 7.84, 9.06, 1.01, 2.71, 0.385);
  for (const x of [-5.05, 0, 5.05]) hallWindow(k, f, x, 0.53, 1.79);
  for (const x of [-11.12, 11.12]) {
    k.block(limestone, f, x - 3.38, x + 3.38, 7.62, 9.43, 0.13, 3.64);
    k.block(carved, f, x - 3.77, x + 3.77, 8.91, 9.37, 0.13, 4.06);
    balustrade(k, f, carved, x - 2.23, x + 2.23, 9.36, 0.97, 3.73, 0.39);
    hallWindow(k, f, x, 0.61, 1.77);
    rosette(k, f, x, 17.29, 0.68, 0.63);
    k.block(cream, f, x - 3.25, x + 3.25, 18.04, 20.29, 0.31, 3.72);
    cornice(k, f, x - 3.38, x + 3.38, 20.61, 3.26, true);
    k.pane(wash, f, x - 2.23, x + 2.23, 18.51, 19.28, 3.76);
    inscription(k, f, x < 0 ? "MVSICA" : "DRAMA", x, 18.64, 0.51, 3.82);
    crest(k, f, x, 3.1);
    for (const sign of both) {
      const q = x + sign * 2.75;
      k.block(limestone, f, q - 0.56, q + 0.56, 9.38, 10.47, 2.42, 4);
      lantern(k, f, q, 7.07, 3.82, bronze, light);
      k.block(wash, f, q - 0.29, q + 0.29, 10.42, 10.56, 3.3, 3.8);
    }
  }
  k.block(cream, f, -8.18, 8.18, 17.86, 20.08, 0.5, 1.11);
  k.pane(wash, f, -7.38, 7.38, 18.09, 19.06, 1.14);
  cornice(k, f, -8.17, 8.17, 20.33, 1.03, true);
  inscription(k, f, "THEATRO MVNICIPAL", 0, 18.24, 0.665, 1.18);
  balustrade(k, f, carved, -7.8, 7.8, 20.28, 1.43, 1.16);
}

function square(k, up) {
  const paving = "concrete #b0a69a";
  sidewalk(k, up, -28.63, 27.93, -38.21, -48.17, paving);
  sidewalk(k, up, -28.63, 27.93, 42.5, 45.69, paving);
  for (const s of both) sidewalk(k, up, -38.21, 42.5, -19.79 * s, s > 0 ? -27.93 : 28.63, paving, true);
  // Two lamps in line with the flanking parapets and smaller lights along the curb.
  for (const side of both) for (const [x, n] of [[side * 15.7, -46.83], ...[-25.68, 9.68, 35.77].map((y) => [side * 27.09, y])]) {
    const z = up(x, n);
    k.turned(bronze, x, n, [[0.37, z - 0.45], [0.37, z + 0.81], [0.21, z + 1.23], [0.094, z + 5.18], [0.28, z + 5.38]], 10);
    k.turned(light, x, n, [[0.15, z + 5.36], [0.35, z + 5.58], [0.3, z + 5.9], [0.09, z + 6.06]], 10);
  }
}

/** Covered entrances at the ends of the front. The outer arches have their own
 * piers, a soffit and an open passage on the street side. */
function porticos(k) {
  for (const side of both) {
    const f = face(0, -36.53, 41.7, 7.56, 0), u = side * 17.51;
    entrance(k, f, u, 0.51, 6.82, 1.78, 0.23);
    archedWindow(k, f, u, 9.2, 14.2, 1.5, 0.2, { ...windowTrim, width: 0.33 });
    cornice(k, f, u - 3.24, u + 3.24, 19.9, 0, true);
    const x = side * 24.15, n = -36.53, w = 6.44;
    const plan = rectangle(x, n, w, w);
    const walls = sides(plan);
    for (const [a, b] of rectangle(x, n, 5.13, 5.13)) {
      k.s.box(base, a, -b, 1.66, 1.66, -4.54, 1.65);
      for (let j = 0; j < 8; j++) k.s.box(limestone, a, -b, 1.71, 1.71, 1.05 - j * 0.52, 1.51 - j * 0.52);
      k.s.box(base, a, -b, 1.36, 1.36, 1.65, 6.4);
      for (let j = 0; j < 9; j++) k.s.box(limestone, a, -b, 1.47, 1.47, 1.84 + 0.51 * j, 2.29 + 0.51 * j);
    }
    for (const i of [0, side > 0 ? 1 : 3, 2]) {
      const face = walls[i];
      k.wall(base, face, -3.22, 3.22, 5, 8.99, 0.01, [{ u0: -1.9, u1: 1.9, y0: 5.01, y1: 8.02, arch: true, deep: 0.83 }]);
      k.surround(carved, face, 0, 4.76, 2.06, 6.12, 2.06, 0.31, 0.27, 0.33);
      k.block(limestone, face, -3.36, 3.36, 8.47, 9.24, -0.16, 0.29);
      balustrade(k, face, carved, -2.58, 2.58, 9.21, 1.04, 0);
    }
    k.mass(granite, plan, 8.33, 9.2);
    k.lid(shade, plan, 8.32, true);
    k.turned(light, x, n, [[0.14, 7.66], [0.4, 7.93], [0.42, 8.24]], 10);
    for (const [a, b] of rectangle(x, n, 5.47, 5.47)) {
      k.s.box(carved, a, -b, 1.1, 1.1, 8.86, 10.35);
      if (side * (a - x) < 0) continue;
      k.turned(bronze, a, b, [[0.17, 10.32], [0.083, 12.49], [0.2, 12.66]], 8);
      k.turned(light, a, b, [[0.16, 12.64], [0.32, 12.94], [0.21, 13.3], [0.07, 13.37]], 8);
    }
  }
}

function balcony(k, f, u, y, span) {
  k.block(limestone, f, u - span, u + span, y - 0.33, y, -0.07, 1.06);
  balustrade(k, f, bronze, u - span, u + span, y, 1.05, 0.84, 0.31);
  for (const sign of both) k.block(carved, f, u + sign * span - 0.16, u + sign * span + 0.16, y, y + 1.18, 0, 1.13);
}

/** The five bays of the side loggias rise through two storeys. */
function loggia(k, f, up) {
  const [x, , z] = f.at(0, 0, 5.89);
  const pavement = up(x, -z) + 0.21;
  const landing = Math.max(1.8, pavement + 0.37);
  for (const u of repeat(5, 4.49)) {
    entrance(k, f, u, landing, 4.82, 1.48, 0.19);
    k.pane(glass, f, u - 1.4, u + 1.4, 4.88, 8.33, 0.18);
    k.row(bronze, f, u - 1.4, u + 1.4, 0.43, 0.08, 4.84, 8.33, 0.21, 0.29);
    archedWindow(k, f, u, 9.72, 15.96, 1.91, 0.14, { ...windowTrim, rise: 1.85, panes: 3, halo: wash });
    balcony(k, f, u, 11.78, 1.4);
    rosette(k, f, u + 2.24, 17.72, 0.24, 0.45);
  }
  for (const x of repeat(6, 4.49)) {
    column(k, f, x, 0.41, 1.44, 8.52, 0.57, limestone, carved, 9);
    column(k, f, x, 0.48, 9.02, 16, 0.46, salmon, wash);
    k.block(carved, f, x - 0.7, x + 0.7, 15.94, 16.44, 0, 1.11);
    lantern(k, f, x, 10.08, 1.14, bronze, light, 0.22);
  }
  for (const u of repeat(5, 4.49)) balustrade(k, f, carved, u - 1.96, u + 1.96, 9.21, 1, 0.68, 0.39);
  const count = Math.ceil((landing - pavement) / 0.18);
  const tread = Math.min(0.35, 5.86 / count), rise = (landing - pavement) / count;
  for (let j = 0; j <= count; j++) {
    const d = 0.19 + tread * j;
    k.block(granite, f, -11.52, 11.52, -4.65, landing - rise * j, d, d + tread + 0.02);
  }
  k.block(carved, f, -11.55, 11.55, landing - 0.36, landing + 0.012, -0.12, 0.32);
  for (const u of [-10.79, 0, 10.79]) {
    k.rail(bronze, f.at(u, landing + 0.95, 0.42), f.at(u, pavement + 0.95, 0.42 + count * tread), 0.076);
    for (let j = 0; j <= count; j += 4) k.rail(bronze, f.at(u, landing - rise * j, 0.42 + j * tread), f.at(u, landing + 0.95 - rise * j, 0.42 + j * tread), 0.081);
  }
}

function sideWing(k, f, stage) {
  const a = f.long / 2;
  courses(k, f, -a, a, 0.8, 8.36);
  for (const u of repeat(stage ? 4 : 3, (f.long - 1.72) / (stage ? 4 : 3))) {
    k.block(shade, f, u - 1.02, u + 1.02, 9.28, 13.57, 0.02, 0.27);
    k.pane(glass, f, u - 0.78, u + 0.78, 9.55, 12.98, 0.31);
    k.strip(carved, f, [[u - 1.34, 13.24], [u, 14.11], [u + 1.34, 13.24]], 0.21, 0.53, 0.42);
    balcony(k, f, u, 9.17, 1.12);
    if (stage) {
      rosette(k, f, u, 15.93, 0.14, 0.51);
      k.pane(reveal, f, u - 0.85, u + 0.85, 0.86, 1.86, 0.18);
    } else {
      archedWindow(k, f, u, 2.75, 5.91, 0.76, 0.14, { ...windowTrim, panes: 2, width: 0.21, steps: 5 });
      k.pane(reveal, f, u - 0.87, u + 0.87, 15.76, 17.08, 0.14);
      k.block(carved, f, u - 1, u + 1, 17.07, 17.24, -0.09, 0.33);
      k.block(carved, f, u - 0.07, u + 0.07, 15.75, 17.1, 0, 0.21);
    }
  }
  for (const s of both) courses(k, f, s * (a - 0.41) - 0.42, s * (a - 0.41) + 0.42, 9.21, 18.41, 0.14, 14);
}

function sideWalls(k, up) {
  for (const [start, end, w, kind] of [[-40.28, -31, 41.38, "end"], [-31, -18.52, 43.55, "wing"], [-18.52, 4.51, 41.86, "gallery"],
    [4.51, 16.76, 43.62, "wing"], [16.76, 34.79, 42.22, "stage"], [34.79, 43.41, 43.69, "end"]]) {
    const plan = rectangle(0, (start + end) / 2, w, end - start);
    const walls = k.mass(base, plan, -5.1, 8.4);
    k.mass(kind === "gallery" ? shade : cream, plan, 8.4, 19.98, roof);
    for (const sign of both) {
      const f = walls[sign > 0 ? 1 : 3], a = f.long / 2;
      k.block(limestone, f, -a, a, 8.35, 9.32, 0, 0.48);
      k.block(carved, f, -a, a, 9.08, 9.37, 0.3, 0.68);
      if (kind === "gallery") loggia(k, f, up);
      else if (kind === "end") {
        if (start < 0) entrance(k, f, 0, 0.23, 6.93, 1.38, 0.22);
        else courses(k, f, -a, a, 1.51, 8.34);
        archedWindow(k, f, 0, 9.5, 14.23, 1.92, 0.08, { ...windowTrim, width: 0.35 });
        balcony(k, f, 0, 9.36, 2.17);
      } else sideWing(k, f, kind === "stage");
      cornice(k, f, -a, a, 19.81, 0.02, kind === "gallery");
      balustrade(k, f, carved, -a + 0.43, a - 0.43, 19.98, 1.17, 0.03);
      for (const e of both) {
        const u = e * (a - 0.43);
        k.block(carved, f, u - 0.44, u + 0.44, 19.71, 21.52, -0.65, 0.48);
        k.block(wash, f, u - 0.36, u + 0.36, 21.51, 21.6, -0.52, 0.43);
      }
    }
  }
}

/** Ladeira da Esplanada. The five windows here are divided into pairs. */
function rear(k) {
  const f = face(0, 39.1, 43.69, 8.62, 2);
  courses(k, f, -21.74, 21.74, -1, 8.36, 0.01, 16);
  for (const u of repeat(5, 5.67)) {
    archedWindow(k, f, u, 7.82, 15.03, 1.83, 0.13, { ...windowTrim, width: 0.26, panes: 4 });
    k.block(limestone, f, u - 0.19, u + 0.19, 7.77, 14.27, 0.06, 0.42);
    for (const y of [9.63, 12.07, 14.14]) k.block(y > 14 ? limestone : bronze, f, u - 1.95, u + 1.95, y - 0.08, y + 0.11, 0.24, 0.48);
    k.pane(glass, f, u - 1.6, u + 1.6, 4.8, 6.42, 0.23);
    k.row(limestone, f, u - 1.6, u + 1.6, 0.78, 0.19, 4.78, 6.43, 0.23, 0.39);
    k.block(carved, f, u - 1.73, u + 1.73, 4.64, 4.87, 0.08, 0.43);
    for (const dx of [-0.92, 0.92]) k.pane(reveal, f, u + dx - 0.65, u + dx + 0.65, 0.81, 1.56, 0.22);
  }
  k.block(limestone, f, -14.62, 14.62, 7.47, 7.85, 0.05, 0.51);
  k.block(carved, f, -14.42, 14.42, 14.01, 14.35, 0.05, 0.61);
  for (const u of repeat(6, 5.67)) {
    column(k, f, u, 0.31, 7.71, 14.38, 0.35, limestone, carved);
    rosette(k, f, u, 18.05, 0.11, 0.48);
  }
  cornice(k, f, -21.88, 21.88, 19.93, 0, true);
  for (const s of both) {
    const x = s * 17.63;
    entrance(k, f, x, -2.21, 5.29, 1.61, 0.16);
    archedWindow(k, f, x, 10.33, 15.04, 1.59, 0.19, { ...windowTrim, halo: wash });
    balcony(k, f, x, 10.2, 2.03);
    courses(k, f, x - s * 3.02 - 0.66, x - s * 3.02 + 0.66, 0.04, 18.49, 0.15, 24);
    balustrade(k, f, carved, x - 2.9, x + 2.9, 20, 1.23, 0);
  }
  const parapet = face(0, 39.3, 27.75, 7.82, 2);
  k.mass(limestone, rectangle(0, 39.3, 27.75, 7.82), 19.92, 22.53, roof);
  for (const x of repeat(5, 5.36)) balustrade(k, parapet, carved, x - 2.68, x + 2.68, 20.51, 1.4, 0.33);
  k.block(carved, parapet, -14.11, 14.11, 22.13, 22.55, -0.27, 0.52);
}

function lowerRoofs(k) {
  hip(k, roof, bronze, 0, -35.68, 28.6, 9.07, 19.91, 22.64);
  hip(k, roof, bronze, 0, -25.04, 41.27, 11.87, 19.92, 23.71);
  hip(k, copper, seam, 0, -11.29, 29.69, 15.19, 19.91, 23.86);
  for (const side of both) {
    hip(k, roof, seam, 17.61 * side, -7.06, 5.57, 22.68, 19.91, 22.43);
    hip(k, roof, bronze, 18.36 * side, 10.66, 5.48, 11.64, 19.89, 22.79);
    hip(k, roof, bronze, 17.68 * side, 25.77, 5.91, 17.86, 19.94, 21.17);
  }
  // Small glazed light well above the entrance.
  k.s.box(bronze, 0, 25.07, 5.4, 4.57, 21.62, 23.85);
  hip(k, "metal #98a6a4", bronze, 0, -25.07, 5.54, 4.78, 23.81, 24.58, 0.92, 0.49);
}

function finial(k, x, n, base, h) {
  k.turned(brass, x, n, [[0.17, 0], [0.31, 0.19], [0.16, 0.34], [0.28, 0.62], [0.18, 0.86], [0.015, 1]].map(([r, y]) => [r, base + h * y]), 8);
}

/** Fly tower. A pitched roof with two small pinnacles on the ridge. */
function stage(k) {
  const w = 29.86, n = 24.64, d = 22.05, e = 31.48, h = 36.41;
  const walls = k.mass(cream, rectangle(0, n, w, d), 19.73, e);
  const edge = w / 2 + 0.37, ridge = [[-edge, e], [0, h], [edge, e]];
  for (const i of [0, 2]) {
    const f = walls[i];
    k.s.tri(cream, f.at(-edge, e), f.at(edge, e), f.at(0, h));
    for (const [m, y, width, dep] of [[shade, -1.03, 0.68, 0.26], [carved, -0.65, 0.31, 0.48], [limestone, -0.24, 0.66, 0.65], [wash, -0.17, 0.16, 0.68], [bronze, 0.06, 0.32, 0.78]]) {
      k.strip(m, f, ridge.map(([u, v]) => [u, v + y]), width, dep, dep + 0.17);
    }
    if (i === 2) {
      const spring = 22.63;
      archedWindow(k, f, 0, 21.48, spring, 4.81, 0.12, { ...windowTrim, width: 0.48, panes: 8, steps: 14 });
      for (const u of repeat(13, 0.67)) {
        const r = Math.sqrt(4.71 ** 2 - u ** 2);
        k.block(bronze, f, u - 0.057, u + 0.057, spring, spring + r, 0.27, 0.36);
      }
      for (const y of [0.73, 1.46, 2.19, 2.92, 3.65, 4.38]) {
        const span = Math.sqrt(4.71 ** 2 - y ** 2);
        k.pane(bronze, f, -span, span, spring + y, spring + y + 0.11, 0.38);
      }
      k.strip(limestone, f, arch(0, spring, 5.43, 5.43, 12), 0.42, 0.32, 0.41);
    }
    for (const side of both) {
      const u = side * 14.42;
      k.block(limestone, f, u - 0.66, u + 0.66, 20, e + 0.44, -0.82, 0.71);
      for (const y of [22.38, 25.16, 29.84, 31.29]) k.block(carved, f, u - 0.97, u + 0.97, y, y + 0.4, -0.99, 1.01);
      for (let j = 1; j < 6; j++) {
        const x = side * (2.12 + j * 2.03), [a, , b] = f.at(x, 0, 0.34);
        finial(k, a, -b, h - (h - e) * Math.abs(x) / edge + 0.06, 0.98);
      }
      finial(k, u, n + (i - 1) * d / 2, e + 0.44, 1.46);
    }
    const end = n + (i - 1) * (0.26 + d / 2);
    k.square(bronze, 0, end, [[0.61, h - 0.22], [0.61, h + 0.48], [0.39, 39.49]]);
    k.turned(brass, 0, end, [[0.24, 39.48], [0.13, 42.12]], 8);
  }
  for (const s of both) {
    const f = walls[s > 0 ? 1 : 3], a = f.long / 2;
    k.block(limestone, f, -a, a, 24.14, 24.59, 0, 0.29);
    for (const u of repeat(5, 4.07)) {
      k.block(shade, f, u - 1.78, u + 1.78, 26.61, 28.35, 0, 0.12);
      k.pane(cream, f, u - 1.59, u + 1.59, 26.82, 28.19, 0.16);
    }
    cornice(k, f, -a, a, e, 0.12, true);
    const a0 = n - d / 2 - 0.53, a1 = n + d / 2 + 0.53;
    const plane = lift(rectangle(0.5 * edge * s, n, edge, a1 - a0), 0).map(([x, , z]) => [x, x === 0 ? h : e, z]);
    k.s.quad(roof, ...plane);
    for (const y of repeat(24, (a1 - a0) / 24, n)) k.rail(seam, [s * edge, e, -y], [0, h, -y], 0.117);
  }
}

/** Drum, copper roof, clerestory and needle above the auditorium. The ribs
 * continue over the lantern, in line with the pilasters between the oculi. */
function auditorium(k) {
  const n = -1.72, radius = 15.54, count = 16;
  const plan = ring(0, n, radius, count), walls = k.mass(cream, plan, 19.82, 28.41);
  k.ledge(limestone, plan, [[0, 22.27], [0.37, 22.34], [0.47, 22.53], [0.38, 22.79], [0, 23.01]]);
  for (const f of walls) {
    const a = f.long / 2;
    k.block(shade, f, -2.32, 2.32, 23.79, 26.97, -0.04, 0.19);
    k.pane(carved, f, -2.16, 2.16, 23.92, 26.82, 0.25);
    k.disc(reveal, f, 0, 25.36, 1.09, 0.28);
    k.disc("metal #63625e", f, 0, 25.36, 0.94, 0.32);
    k.hoop(wash, f, [0, 25.36], [[1.37, 0.21], [1.31, 0.36], [1.17, 0.47]], 16);
    k.hoop(limestone, f, [0, 25.36], [[1.17, 0.47], [1.02, 0.46], [0.97, 0.29]], 16);
    for (const s of both) {
      const u = (a - 0.35) * s;
      k.block(limestone, f, u - 0.22, u + 0.22, 22.68, 27.83, -0.14, 0.43);
      k.block(wash, f, u - 0.31, u + 0.31, 27, 27.42, 0.07, 0.58);
    }
    cornice(k, f, -a - 0.13, a + 0.13, 28.21, 0.04, true);
    k.pane(bronze, f, -a, a, 28.25, 29.21, 0.04);
    k.row(brass, f, -a, a, 0.41, 0.081, 28.28, 29.16, 0.06, 0.18);
  }
  k.turned(seam, 0, n, [[15.21, 28.04], [15.24, 29.18], [15.84, 29.27]], 48);
  k.turned(wash, 0, n, [[15.84, 29.27], [15.98, 29.67]], 48);
  k.turned(copper, 0, n, [[16.03, 29.67], [14.24, 30.19], [2.68, 35.05], [2.61, 35.23]], 64);
  for (let i = 0; i < 64; i++) {
    const angle = (i / 32) * PI, p = (r, y) => [r * cos(angle), y, -n - r * sin(angle)];
    const w = i % 4 === 2 ? 0.162 : 0.079;
    k.rail(seam, p(16.03, 29.7), p(14.24, 30.21), w);
    k.rail(i % 4 === 2 ? bronze : seam, p(14.24, 30.2), p(2.68, 35.08), w);
    if (i % 4 === 2) {
      const [x, , z] = p(15.14, 29.95);
      finial(k, x, -z, 29.89, 1.19);
      k.turned(light, x, -z, [[0.15, 29.99], [0.24, 30.08], [0.17, 30.27]], 8);
    }
  }
  k.turned(bronze, 0, n, [[2.62, 35], [2.76, 35.18], [2.76, 35.44]], 32);
  k.turned(wash, 0, n, [[2.39, 35.37], [2.39, 36.53]], count);
  for (const [x, b] of ring(0, n, 2.42, count, 0)) k.turned(bronze, x, b, [[0.135, 35.38], [0.105, 36.53]], 6);
  k.turned(copper, 0, n, [[2.62, 36.48], [2.95, 36.57], [2.88, 36.69], [0.36, 37.92]], 32);
  for (const [x, b] of ring(0, n, 2.92, count, 0)) k.rail(bronze, [x, 36.65, -b], [0, 38.09, -n], 0.078);
  k.turned(bronze, 0, n, [[0.38, 37.92], [0.16, 38.41], [0.095, 42.46]], 8);
  k.turned(brass, 0, n, [[0.1, 42.41], [0.05, 42.6]], 8);
}

export function theatro() {
  const k = studio(), up = slope(at, axis);
  sideWalls(k, up);
  facade(k, up);
  square(k, up);
  porticos(k);
  rear(k);
  lowerRoofs(k);
  stage(k);
  auditorium(k);
  k.turn(axis);
  const estimate = {
    name: "Theatro Municipal de São Paulo",
    by: "Iucarassi",
    notes: "Domiziano Rossi and Cláudio Rossi, with the Ramos de Azevedo office. Scaled from the Foundation's plans and elevations, pp. 15–20. The tip above the copper roof appears to be about 43 m above the square. The two mapped heights omit the lantern. Colors, lights and carving are approximate. Statuary left out. See site/scripts/art/sao-paulo/theatro.mjs for the drawings and photographs.",
  };
  return { k, at, adapted: "theater", replaces: ["w421318690"], estimate };
}
