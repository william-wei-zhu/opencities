// The Mercado Municipal. Adapted from sampa.world's mercado-paulistano.ts,
// fitted to OpenStreetMap and the cross sections instead of survey geometry.
// The two lanterns face Rua da Cantareira. The other pair are square roofs.
// FAU-USP catalogue, PPMS plan & sections (especially figures 1, 5, 21 and 23),
// city restoration, and the mapped building and its loading recess.
// https://www.acervos.fau.usp.br/item/10169
// https://vitruvius.com.br/revistas/read/projetos/03.036/2259
// https://prefeitura.sp.gov.br/web/desestatizacao_projetos/w/mercad%C3%A3o-%C3%A9-completamente-restaurado-e-entregue-%C3%A0-cidade
// https://www.openstreetmap.org/relation/4602996
// https://commons.wikimedia.org/wiki/File:Mercado_Municipal,_fachada_rua_da_Cantareira_2.JPG
// https://commons.wikimedia.org/wiki/File:Mercado_Municipal_de_S%C3%A3o_Paulo_(14).jpg
// https://commons.wikimedia.org/wiki/File:At_S%C3%A3o_Paulo_2018_192.jpg
import { both, studio } from "./architecture.mjs";
import { siteFrame } from "./frame.mjs";

const { cos, sin, sqrt, PI } = Math;
const shell = "paint #e4c99d", raised = "paint #f2dfbe", cut = "stone #d5b58c", joint = "paint #806b53";
const plinth = "ashlar #887265", shade = "stone #b49f85", iron = "metal #474c45", glass = "metal #3c4849";
const zinc = "metal #888a85", lead = "lead #534f48", tile = "paint #a96546", copper = "copper #66a18e";
const warm = "lamp #fac885", glow = "lamp #e9bb7d";
const at = [-23.5417394, -46.6294214], angle = 68;

// A segment of an ellipse from the left spring to the right.
function cap(u, y, r, rise, count = 18) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i * PI / count;
    return [u - r * cos(t), y + rise * sin(t)];
  });
}

function band(f, m, d, inside, outside) {
  for (let i = 1; i < inside.length; i++)
    f.quad(m, [...inside[i - 1], d], [...inside[i], d], [...outside[i], d], [...outside[i - 1], d]);
}

// Small patches of colour in the same order as in sampa.world. We don't
// reproduce the figurative panels. A dark grid shows through between panes.
function stainedGlass(k, f, r, bottom, spring, rise) {
  const colors = ["metal #476966", "metal #62774e", "metal #5c7d83", "metal #b8995f", "metal #677a71", "metal #875842"];
  const cols = 12, rows = 14, pitch = 2 * r / cols, high = (spring + rise - bottom) / rows;
  for (let col = 0; col < cols; col++) for (let i = 0; i < rows; i++) {
    const x = (col + 0.5) * pitch - r, w = 0.45 * pitch;
    const y = bottom + i * high + 0.04, h = high - 0.09;
    if (y + h > spring + rise * sqrt(1 - ((Math.abs(x) + w) / r) ** 2) - 0.08) continue;
    const tone = i >= rows * 0.61 ? 2 : i >= rows * 0.36 ? 4 : 1;
    const accent = (col * 3 + i * 11 + Math.floor(i / 2)) % 9;
    const m = colors[accent === 3 ? 3 : accent === 5 && i < rows * 0.66 ? 5 : accent === 6 ? 0 : tone];
    k.pane(m, f, x - w, x + w, y, y + h, -0.257);
  }
}

function archedGlass(k, f, r, bottom, spring, rise, stained) {
  const arc = cap(0, spring, r, rise);
  k.pane(glass, f, -r, r, bottom, spring, -0.29);
  for (let i = 1; i < arc.length; i++) {
    const [x, y] = arc[i - 1], [u, v] = arc[i], h = spring + rise;
    f.tri(glass, [0, spring, -0.29], [u, v, -0.29], [x, y, -0.29]);
    f.quad(shade, [x, y, -0.29], [u, v, -0.29], [u, v, 0], [x, y, 0]);
    if (v < h) f.tri(shell, [x, y, 0], [u, v, 0], [u, h, 0]);
    if (y < h) f.tri(shell, [x, y, 0], [u, h, 0], [x, h, 0]);
  }
  if (stained) stainedGlass(k, f, r, bottom, spring, rise);
  for (let i = -5; i <= 5; i++) {
    const t = i / 6, h = spring + rise * sqrt(1 - t * t) - 0.07;
    if (Math.abs(i) === 2)
      f.box(raised, r * t, bottom, -0.085, 0.21, h - bottom, 0.31);
    else k.pane(iron, f, r * t - 0.025, r * t + 0.025, bottom, h, -0.218);
  }
  for (let y = bottom + 0.67; y < spring + rise - 0.26; y += 0.69) {
    const w = r * sqrt(1 - Math.max(0, (y - spring) / rise) ** 2) - 0.065;
    k.pane(iron, f, -w, w, y, y + 0.043, -0.19);
  }
  // Each of the voussoirs has its own joint in the plaster.
  const inside = cap(0, spring, r + 0.12, rise + 0.15), outside = cap(0, spring, r + 0.79, rise + 1.05);
  band(f, raised, 0.064, arc, inside);
  band(f, cut, 0.115, inside, outside);
  for (let i = 1; i < inside.length - 1; i++) k.strip(joint, f, [inside[i], outside[i]], 0.052, 0.135);
  k.strip(glow, f, outside, 0.133, 0.193, 0.18);
  for (const sign of both) {
    f.box(raised, sign * (r + 0.061), bottom, 0.015, 0.13, spring - bottom, 0.1);
    f.box(cut, sign * (r + 0.46), bottom, 0.037, 0.66, spring - bottom, 0.156);
  }
  f.box(raised, 0, bottom - 0.21, 0, 2 * r + 0.58, 0.21, 0.69);
  // Suggest a projecting keystone without drawing the carved figures.
  const h = spring + rise;
  k.slab(shell, f, [[-0.24, h - 0.17], [0.24, h - 0.17], [0.52, h + 1.35], [-0.52, h + 1.35]], 0.075, 0.36);
  k.hoop(shade, f, [0, h + 0.77], [[0.39, 0.37], [0.29, 0.48], [0.15, 0.39]], 14);
  f.box(raised, 0, h + 1.27, 0.21, 1.09, 0.19, 0.46);
}

function pilaster(k, f, x, top, w) {
  f.box(plinth, x, -0.72, 0.05, w + 0.15, 1.61, 0.43);
  f.box(shade, x, 0.89, 0.1, w + 0.2, 0.22, 0.55);
  f.box(shell, x, 1.11, 0.08, w, top - 1.6, 0.46);
  for (let h = 1.58; h < top - 0.71; h += 0.54) k.pane(joint, f, x - w / 2, x + w / 2, h, h + 0.053, 0.324);
  for (const y of [2.9, top - 0.55]) {
    f.box(glow, x, y, 0.09, w + 0.11, 0.18, 0.56);
    f.box(cut, x, y + 0.18, 0.1, w + 0.25, 0.2, 0.61);
    f.box(raised, x, y + 0.38, 0.14, w + 0.34, 0.15, 0.66);
  }
}

function entrance(k, f, r, top, tower) {
  k.pane("paint #312e29", f, -r, r, 0.08, top, -1.42);
  f.box(plinth, 0, -0.57, -0.47, 2 * r + 0.48, 0.675, 2.17);
  f.box(iron, 0, top - 1.16, -0.36, 2 * r, 0.16, 0.18);
  for (let i = 1; i < 18; i++) {
    const x = i * r / 9 - r;
    k.pane(iron, f, x - 0.04, x + 0.04, top - 1, top, -0.39);
  }
  const n = tower ? 3 : 2;
  for (let i = 0; i <= n; i++) {
    const x = 2 * r * i / n - r;
    f.box(iron, x, 0.1, -0.92, 0.14, top - 0.1, 0.19);
    if (i < n) {
      f.box(warm, x + r / n, top - 1.55, -1.19, r * 1.5 / n, 0.084, 0.13);
      k.pane("metal #3d3934", f, x + 0.15, x + 2 * r / n - 0.15, 0.11, top - 1.8, -1.33);
    }
    if (tower) {
      f.box(shell, x, 0.11, -0.02, 0.48, top - 0.12, 0.66);
      f.box(cut, x, top - 0.29, -0.02, 0.68, 0.31, 0.78);
    }
  }
  f.box(shade, 0, top, 0.07, 2 * r + 0.65, 0.27, 0.39);
  if (!tower) {
    const pediment = [[-r - 0.45, top + 0.27], [r + 0.45, top + 0.27], [0, top + 1.04]];
    k.slab(cut, f, pediment, -0.07, 0.19);
    k.strip(raised, f, [pediment[0], pediment[2], pediment[1]], 0.17, 0.42, 0.36);
  }
}

function bay(k, f, width, gate, tower, stained) {
  const half = width / 2, top = tower ? 18.79 : 15.27;
  const bottom = tower ? 6.83 : 6.58, spring = tower ? 10.73 : 8.34, rise = tower ? 4.92 : 3.47;
  const r = Math.min(half - 1.38, tower ? 5.26 : 4.44), entry = tower ? 5.11 : 2.08, head = tower ? 5.26 : 4.67;
  const cuts = [{ u0: -r, u1: r, y0: bottom, y1: spring + rise, deep: 0.29, side: shade }];
  if (gate) cuts.push({ u0: -entry, u1: entry, y0: 0.1, y1: head, deep: 1.42, side: plinth });
  if (k.far) {
    // Keep the deep doorways for people on foot. Above reach a flat
    // fan of glass with the two largest mullions reads as an arcade.
    k.wall(shell, f, -half, half, -0.8, top, 0, cuts.slice(1));
    const arc = cap(0, spring, r, rise, 7), tint = tower ? "metal #496359" : glass;
    k.pane(tint, f, -r, r, bottom, spring, 0.12);
    for (let i = 1; i < arc.length; i++) f.tri(tint, [0, spring, 0.12], [...arc[i], 0.12], [...arc[i - 1], 0.12]);
    for (const s of both) k.pane(cut, f, s * r / 3 - 0.13, s * r / 3 + 0.13, bottom, spring + rise * 0.94, 0.29);
    if (gate) {
      k.pane(iron, f, -entry, entry, 0.1, head, -1.42);
      k.pane(warm, f, -entry, entry, head - 1.37, head - 1.19, -1.13);
    }
    if (!tower) k.pane(warm, f, -half + 0.57, half - 0.57, 13.9, 14.17, 0.22);
    return;
  }
  k.wall(shell, f, -half, half, -0.8, top, 0, cuts);
  archedGlass(k, f, r, bottom, spring, rise, stained);
  if (gate) entrance(k, f, entry, head, tower);
  for (const t of both) {
    const w = gate ? half - entry : half, x = (half - w / 2) * t;
    f.box(plinth, x, -0.68, 0.01, w, 1.45, 0.24);
    f.box(shade, x, 0.76, 0.047, w, 0.15, 0.24);
    f.box(cut, x, 4.38, 0.067, w, 0.14, 0.22);
    const center = t * (r - 0.93);
    if (gate && Math.abs(center) < entry + 0.63) continue;
    k.pane(cut, f, center - 0.68, center + 0.68, 1.21, 4.17, 0.057);
    for (const edge of both) f.box(raised, center + edge * 0.7, 0.89, 0.069, 0.1, 5.46, 0.13);
  }
  if (tower) return;
  if (!gate) k.pane(cut, f, -1.82, 1.82, 1.21, 4.17, 0.057);
  for (const t of both) k.hoop(shade, f, [t * (r - 0.63), 12.5], [[0.49, 0.03], [0.41, 0.14], [0.3, 0.065]], 12);
  k.mould(raised, f, -half, half, [[0, 13.16], [0.24, 13.32], [0.24, 13.39], [0, 13.42]]);
  f.box(shell, 0, 15.23, -0.08, half * 0.87, 0.47, 0.37);
  f.box(raised, 0, 15.69, -0.08, half * 0.93, 0.14, 0.46);
  f.box(warm, 0, 14.02, 0.13, width - 1.2, 0.1, 0.14);
}

function row(k, f, start, end, count, gates) {
  const w = (end - start) / count;
  for (let i = 0; i < count; i++) bay(k, f.side(start + (i + 0.5) * w, 0), w, gates.includes(i), false, false);
  if (k.far) {
    for (let i = 0; i <= count; i++) f.box(cut, start + i * w, -0.5, 0.19, 1.14, 14.87, 0.6);
    f.box(raised, (start + end) / 2, 14.28, 0, end - start + 0.8, 0.43, 1.13);
    return;
  }
  for (let i = 0; i <= count; i++) pilaster(k, f, start + i * w, 14.19, i === 0 || i === count ? 1.34 : 0.98);
  // A continuous moulding avoids seams in the long shadows under the cornice.
  k.mould(cut, f, start - 0.39, end + 0.39, [
    [0, 14.12], [0.32, 14.2], [0.32, 14.32], [0.57, 14.49],
    [0.57, 14.61], [0.67, 14.63], [0.67, 14.76], [0, 14.76],
  ]);
  f.box(shell, (start + end) / 2, 14.69, -0.2, end - start, 0.56, 0.39);
  f.box(tile, (start + end) / 2, 15.24, -0.18, end - start, 0.056, 0.43);
}

function pediment(k, f, w, y, street) {
  if (k.far) {
    const arc = cap(0, y, w / 2, 2.11, 6);
    for (let i = 1; i < arc.length; i++) f.tri(shell, [0, y, 0.05], [...arc[i], 0.05], [...arc[i - 1], 0.05]);
    band(f, glow, 0.31, arc, arc.map(([x, z]) => [x, z + 0.38]));
    return;
  }
  const arc = cap(0, y, w / 2, 2.11, 20);
  k.slab(shell, f, [[-w / 2, y - 0.76], [w / 2, y - 0.76], ...arc.toReversed()], -0.27, 0.04);
  for (const [m, z, offset, thick] of [[cut, 0.38, 0, 0.34], [glow, 0.5, 0.24, 0.19], [shade, 0.26, 0.5, 0.11]]) {
    k.strip(m, f, cap(0, y + offset, w / 2 + offset * 0.62, 2.11, 20), thick, z, z - 0.03);
  }
  // The cornice breaks over the main entrance. Beneath the curve a row of
  // projecting corbels casts separate shadows on the face of the tower.
  const inset = cap(0, y - 1.19, w / 2 - 0.39, 1.98, 22);
  if (street) {
    band(f, shell, 0.066, inset, cap(0, y, w / 2, 2.11, 22));
    k.strip(shade, f, inset, 0.26, 0.53, 0.46);
    k.strip(raised, f, cap(0, y - 0.94, w / 2 - 0.31, 2, 22), 0.21, 0.66, 0.59);
    for (let i = -6; i <= 6; i++) {
      const u = i * 0.91, h = y - 1.23 + 1.98 * sqrt(1 - (u / (w / 2 - 0.39)) ** 2);
      f.box(cut, u, h - 0.65, 0.18, 0.3, 0.62, 0.32);
      f.box(raised, u, h - 0.39, 0.23, 0.42, 0.29, 0.48);
    }
    k.slab(cut, f, [[-0.74, 18.19], [0, 17.48], [0.74, 18.19], [0.93, 19.14], [-0.93, 19.14]], 0.03, 0.25);
    k.hoop(raised, f, [0, 18.37], [[0.72, 0.27], [0.61, 0.41], [0.44, 0.27]], 20);
    for (const s of both) k.strip(shade, f, [[s * 0.31, 18.19], [s * 1.28, 18.67], [s * 2.25, 18.4]], 0.21, 0.29, 0.21);
    f.box(glow, 0, 17.27, 0.12, 1.39, 0.12, 0.31);
  }
  for (const sign of both) {
    const x = sign * (w / 2 - 0.54);
    f.box(cut, x, y + 0.05, -0.48, 1.04, 1.3, 0.96);
    f.box(raised, x, y + 1.33, -0.48, 1.21, 0.16, 1.07);
    f.round(shade, x, y + 1.46, -0.48, 0.25, 0.41, 0.42, 10);
    f.round(cut, x, y + 1.88, -0.48, 0.41, 0.16, 0.34, 10);
  }
}

// The ribs start on the drum and follow each change in curvature.
function dome(f, far) {
  const profile = [[0, 7.23], [0.76, 7.11], [1.92, 6.87], [3.12, 6.38], [4.37, 5.68], [5.53, 4.66], [6.53, 3.42], [7.22, 2.47]];
  const sheets = ["metal #59554f", "metal #625f55", "metal #53534f"];
  const steps = far ? 16 : 48;
  const p = (j, i, d = 0) => {
    const [y, r] = profile[j], a = i * 2 * PI / steps;
    return [(r + d) * cos(a), y + 0.08 * d, (r + d) * sin(a)];
  };
  f.round(shade, 0, -0.78, 0, 7.31, 7.31, 0.94, far ? 16 : 40);
  for (let j = 1; j < profile.length; j++) {
    for (let i = 0; i < steps; i++) {
      f.quad(sheets[Math.floor(i / 6) % 3], p(j - 1, i), p(j, i), p(j, i + 1), p(j - 1, i + 1));
    }
    if (far) continue;
    for (let i = 0; i < steps; i += 6) {
      f.rod(copper, p(j - 1, i, 0.08), p(j, i, 0.08), 0.165);
      for (const d of both) f.rod("metal #547264", p(j - 1, i + 0.24 * d, 0.064), p(j, i + 0.24 * d, 0.064), 0.037);
    }
  }
  if (far) {
    // A generic simplification of the ribs and lantern removes the pole
    // as well. Its tip sets the market's height on each map rebuild.
    f.round(copper, 0, 7.12, 0, 2.59, 2.46, 0.27, 10);
    f.round(glass, 0, 7.39, 0, 2.23, 2.23, 1.19, 10);
    f.round(lead, 0, 8.55, 0, 2.43, 0.38, 3.17, 10);
    f.round(iron, 0, 11.68, 0, 0.1, 0.08, 7.36, 6);
    return;
  }
  f.round(copper, 0, 7.12, 0, 2.59, 2.46, 0.27, 24);
  f.round(glass, 0, 7.39, 0, 2.23, 2.23, 1.19, 24);
  for (let i = 0; i < 32; i++) {
    const t = i * PI / 16, u = 2.21 * sin(t), v = 2.21 * cos(t);
    f.rod(i % 4 ? cut : glow, [u, 7.36, v], [u, 8.59, v], i % 4 ? 0.067 : 0.14);
  }
  f.round(lead, 0, 8.55, 0, 2.43, 2.43, 0.23, 24);
  f.round(lead, 0, 8.78, 0, 2.37, 1.73, 0.85, 24);
  f.round(lead, 0, 9.63, 0, 1.73, 0.63, 1.3, 24);
  f.round(lead, 0, 10.91, 0, 0.65, 0.08, 0.81, 24);
  f.round(iron, 0, 11.68, 0, 0.1, 0.049, 7.36, 8);
}

function tower(k, site, x, front, width, depth, crowned) {
  const f = site.side(x, front + (crowned ? depth / 2 : -depth / 2), crowned ? PI : 0);
  const street = f.side(0, depth / 2), y = 19.48;
  bay(k, street, width, true, true, crowned);
  for (const s of both) {
    if (k.far) street.box(cut, s * (width / 2 - 0.63), -0.5, 0.19, 1.73, 19.2, 0.98);
    else pilaster(k, street, s * (width / 2 - 0.63), 18.7, 1.73);
    street.box(cut, s * (width / 2 - 0.41), 14.21, -0.31, 0.85, 4.54, 0.62);
  }
  // Back and sides are visible between the lower roof monitors.
  f.box(shell, 0, 14.26, -0.28, width - 0.02, y - 14.23, depth - 0.56);
  f.box(cut, 0, 18.42, 0, width + 0.41, 0.37, depth + 0.41);
  for (const s of both) {
    pediment(k, f.side(0, s * depth / 2, s === 1 ? 0 : PI), width, y, s === 1);
    pediment(k, f.side(s * width / 2, 0, -s * PI / 2), depth, y);
  }
  f.box(zinc, 0, y, 0, width - 0.45, 0.91, depth - 0.46);
  if (crowned) dome(f.side(0, 0, 0, 20.6), k.far);
  else {
    f.box(lead, 0, 19.88, 0, 12.43, 0.19, 12.69);
    f.box(iron, 0, 20.05, 0, 7.13, 0.42, 8.09);
    f.box(zinc, 0, 20.46, 0, 7.43, 0.11, 8.39);
  }
}

// Paired roof planes and a narrow glazed monitor, running east and west
// across the hall. The rafters stop short of both the drums and the court.
function shed(f, start, end, index, far) {
  const half = 8.16, base = 14.18, ridge = 16.15, lip = 17.26, r = 1.78;
  const level = x => base + (half - Math.abs(x)) / half * (ridge - base);
  const sill = level(r) - 0.02;
  f.quad(index % 3 ? zinc : "metal #90938a", [-half, base, start], [-half, base, end], [0, ridge, end], [0, ridge, start]);
  f.quad("metal #797c74", [0, ridge, start], [0, ridge, end], [half, base, end], [half, base, start]);
  f.quad(glass, [-r, sill, start], [-r, sill, end], [-r, lip, end], [-r, lip, start]);
  f.quad(glass, [r, sill, start], [r, lip, start], [r, lip, end], [r, sill, end]);
  f.quad("metal #637b72", [-r, lip, start], [-r, lip, end], [0, lip + 0.3, end], [0, lip + 0.3, start]);
  f.quad("metal #617971", [0, lip + 0.3, start], [0, lip + 0.3, end], [r, lip, end], [r, lip, start]);
  for (const g of [f.side(0, end), f.side(0, start, PI)]) {
    g.tri(zinc, [-half, base, 0], [half, base, 0], [0, ridge, 0]);
    g.quad(zinc, [-r, sill, 0], [r, sill, 0], [r, lip, 0], [-r, lip, 0]);
    g.tri(zinc, [-r, lip, 0], [r, lip, 0], [0, lip + 0.3, 0]);
  }
  if (far) return;
  f.rod(tile, [0, lip + 0.31, start], [0, lip + 0.31, end], 0.068);
  for (let v = start + 2.4; v < end - 1; v += 4.25) {
    for (const s of both) {
      f.box(zinc, s * r, sill, v, 0.14, lip - sill, 0.12);
      // A standing seam on each pitch. Follow the roof all the way to its gutter.
      const left = [s * half, base + 0.052, v], right = [s * r, sill + 0.072, v];
      const shift = ([x, y, z]) => [x, y, z + 0.064];
      if (s > 0) f.quad("metal #686c66", left, right, shift(right), shift(left));
      else f.quad("metal #686c66", right, left, shift(left), shift(right));
    }
    if ((Math.round((v - start) / 4.25) + index) % 4) continue;
    const a = -4.85, b = -3.31, ya = level(a) + 0.064, yb = level(b) + 0.064;
    f.quad("metal #9ea7a1", [a, ya, v], [a, ya, v + 1.62], [b, yb, v + 1.62], [b, yb, v]);
  }
}

function market(far) {
  const k = studio(), f = siteFrame(k);
  k.far = far;
  const west = f.side(0, -50.7, PI), east = f.side(0, 50.7);
  // Cantareira. Three bays, a tower, five bays, a tower, three bays.
  row(k, west, -76.48, -42.24, 3, [0, 1, 2]);
  row(k, west, -27.04, 27.04, 5, [1, 2, 3]);
  row(k, west, 42.24, 76.48, 3, [0, 1, 2]);
  for (const s of both) {
    tower(k, f, s * 34.64, -50.7, 15.2, 15.2, true);
    row(k, f.side(s * 76.48, 0, -s * PI / 2), -50.7, 50.7, 8, s === 1 ? [1, 3, 5] : [2, 4, 6]);
  }
  // Avenida do Estado. A covered bay at either end of the receiving court.
  row(k, east, -76.48, -41.9, 3, [1]);
  row(k, east, 41.9, 76.48, 3, [1]);
  for (const s of both) {
    tower(k, f, s * 33.5, 50.7, 16.8, 17.56, false);
    row(k, f.side(s * 25.1, 40.7, s * PI / 2), -10, 10, 2, [1]);
    const w = s < 0 ? 3.8 : 5.27;
    f.box(shade, s * (25.1 - w / 2), -0.5, 40.72, w, 4.35, 19.96);
    f.box("metal #97725c", s * (25.1 - w / 2), 3.84, 40.72, w + 0.16, 0.21, 20.13);
  }
  row(k, f.side(0, 30.7), -25.1, 25.1, 5, [0, 2, 4]);
  // A solid roof just behind the parapets. Keep clear of the tower glass.
  const rim = [[-76.48, 50.7], [-76.48, -50.7], [-41.9, -50.7], [-41.9, -48.61],
    [-25.1, -48.61], [-25.1, -30.7], [25.1, -30.7], [25.1, -48.61], [41.9, -48.61],
    [41.9, -50.7], [76.48, -50.7], [76.48, 50.7], [42.24, 50.7], [42.24, 48.69],
    [27.04, 48.69], [27.04, 50.7], [-27.04, 50.7], [-27.04, 48.69], [-42.24, 48.69], [-42.24, 50.7]];
  k.lid(zinc, rim, 14.2);
  for (let i = -4; i <= 4; i++) {
    const throughTower = Math.abs(i) === 2;
    shed(f.side(i * 16.32, 0), throughTower ? -35.97 : -49.32, throughTower ? 34.33 : (Math.abs(i) < 2 ? 30 : 36.56), i + 4, far);
  }
  k.turn(angle);
  return k;
}

export function mercado() {
  const estimate = {
    name: "Mercado Municipal de São Paulo",
    by: "Iucarassi",
    notes: "Heights estimated from PPMS sections and the mapped span. About 32 m to the two lantern tips on Cantareira, 40 m with poles. The map gives 30 m without saying where it stops. Bay spacing, entrances, colors, glazing, lighting and roof details are approximate. See site/scripts/art/sao-paulo/mercado.mjs for drawings and sources.",
  };
  return { k: market(false), far: market(true), at, adapted: "market, roof monitors, dome profile and stained glass pattern", estimate };
}
