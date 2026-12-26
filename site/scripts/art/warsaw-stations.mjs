// Warsaw's railway stations: Zachodnia, Wschodnia, Gdańska and Ochota, drawn in code and put on the map. Centralna is in centrum.mjs.
// Outlines and most heights of Zachodnia are OpenStreetMap's, kept in warsaw-stations.json. The rest is estimated from openly licensed photos on Wikimedia Commons.
// Run with: node site/scripts/art/warsaw-stations.mjs [names], after warsaw-rails.mjs, because Zachodnia's roofs stand over its platforms.
import { readFileSync } from "node:fs";
import { folder, model, putOnMap, read, turning } from "./map-kit.mjs";
import { grow } from "./masonry.mjs";

const { PI, cos, sin, hypot, max, min, round } = Math, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const OSM = JSON.parse(readFileSync(new URL("./warsaw-stations.json", import.meta.url), "utf8")), lineOf = (id) => OSM[id].line;
const middleOf = (r) => [0, 1].map((k) => (min(...r.map((p) => p[k])) + max(...r.map((p) => p[k]))) / 2);
const inside = (r, [x, y]) => { let is = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) is = !is; return is; };
const up3 = ([x, y], h) => [x, h, -y];

/** What the stations have in common, on top of the kit's model. */
function station(spot, light) {
  const m = model(spot), { s, k } = m;
  return Object.assign(m, {
    /** A wall of glass between two points, seen from its right side, with upright bars every `step` meters and level ones at `rows`. */
    glazed(glass, bars, a, b, y0, y1, { step = 3, rows = [], thick = 0.16, deep = 0.2 } = {}) {
      const long = hypot(b[0] - a[0], b[1] - a[1]), out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long], n = max(1, round(long / step)), off = (t) => mix(a, b, t).map((v, i) => v + out[i] * deep * 0.5);
      s.quad(glass, up3(a, y0), up3(b, y0), up3(b, y1), up3(a, y1));
      if (light) return;
      for (let i = 0; i <= n; i++) s.bar(bars, up3(off(i / n), y0), up3(off(i / n), y1), thick, deep);
      for (const y of [y0 + 0.1, ...rows, y1 - 0.1]) s.bar(bars, up3(off(0), y), up3(off(1), y), thick, deep);
    },
    ring(r, f) { const q = turning(r) < 0 ? [...r].reverse() : r; q.forEach((a, i) => f(a, q[(i + 1) % q.length], i)); },
    /** A slab over an outline, with another color below. */
    slab(top, below, r, y0, y1) { m.block(top, r, y0, y1); k.lid(below, turning(r) < 0 ? [...r].reverse() : r, y0, true); },
    /** A sign that faces right of the way from a to b, in the middle between them. */
    words(paint, text, a, b, y, tall, off = 0.3, thick = tall * 0.13) { if (light) return; const long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], c = mix(a, b, 0.5); m.sign(paint, text, (u, v) => [c[0] + t[0] * u + t[1] * off, y + v, -(c[1] + t[1] * u - t[0] * off)], tall, thick); },
  });
}

// ---------------------------------------------------------------- Zachodnia
const HALL = "w1020902562", SHELL = "w759559718";
function zachodnia(light) {
  const m = station(middleOf(lineOf(HALL)), light), { s } = m, METAL = "metal #a3a7aa", WOOD = "paint #8f5f3c", GLASS = "glass #5f8076", STEEL = "paint #d9dbda", FRONT = "concrete #8b8f91", whole = lineOf(HALL);
  // OpenStreetMap counts heights from the platforms' feet, so everything stands on the tracks' level.
  const tops = []; for (const p of read(`${folder}rails.json`).platforms) { let at = [0, 0, 0]; const r = []; for (let i = 0; i < p.length; i += 3) r.push((at = at.map((v, j) => v + p[i + j])).map((v) => v / 10)); if (r.some((q) => inside(whole, q))) tops.push(r); }
  const all = tops.flatMap((r) => r.map((q) => q[2])).sort((a, b) => a - b), base = all[all.length >> 1] - 0.95 - m.foot, roofs = [];
  for (const [id, p] of Object.entries(OSM)) {
    if (!p["building:part"] || !p.height) continue;
    const high = +p.height, low = +(p.min_height ?? 0), glass = p["building:material"] === "glass", r = turning(p.line) < 0 ? [...p.line].reverse() : p.line, small = max(...r.map((q) => hypot(q[0] - r[0][0], q[1] - r[0][1]))) < 3;
    if (id === "w1022258386" || high < 3) continue;
    if (p["building:part"] === "roof" && p["roof:direction"]) {
      // A slanted roof falls toward its direction, from its height to its lowest edge.
      const a = (+p["roof:direction"] * PI) / 180, down = r.map(([x, y]) => x * sin(a) + y * cos(a)), from = min(...down), long = max(...down) - from, drop = high - low;
      const y = ([x, n]) => base + high - ((x * sin(a) + n * cos(a) - from) / long) * drop, edge = r.map((q) => [...q, y(q) + m.foot]);
      m.sheet(glass ? GLASS : METAL, edge, 0); if (!light) m.sheet(glass ? GLASS : WOOD, [...edge].reverse().map(([x, n, h]) => [x, n, h - 0.35]), 0);
      // `sheet` always faces up, so the lower side is turned by hand.
      const list = light ? null : s.sets.get(glass ? GLASS : WOOD); if (list) { const n = (edge.length - 2) * 9; for (let i = list.length - n; i < list.length; i += 9) for (let j = 0; j < 3; j++) [list[i + j], list[i + 3 + j]] = [list[i + 3 + j], list[i + j]]; }
      edge.forEach((q, i) => { const w = edge[(i + 1) % edge.length], h = (v, d) => [v[0], v[2] - m.foot - d, -v[1]]; s.quad(METAL, h(q, 0.35), h(w, 0.35), h(w, 0), h(q, 0)); });
      if (!glass) roofs.push({ r, y });
    } else if (small) { if (!light) m.block(FRONT, r, base + low, base + high); }
    else if (low > 0) m.slab(METAL, WOOD, r, base + low, base + high);
    else {
      // The offices and the ticket hall on the north side.
      const y0 = min(...r.map((q) => m.low(...q))) - 0.3;
      m.block(high > 11 ? "metal #6f7679" : "concrete #e6e2d3", r, y0, base + high, { top: "concrete #8c9092" });
      if (high > 11) m.ring(r, (a, b) => { if (hypot(b[0] - a[0], b[1] - a[1]) > 5) { const n = [(b[1] - a[1]), (a[0] - b[0])].map((v) => (v / hypot(b[0] - a[0], b[1] - a[1])) * 0.08), q = [a, b].map((v) => v.map((c, i) => c + n[i])); m.glazed("glass #52707c", "metal #8d9496", mix(...q, 0.03), mix(...q, 0.97), base + 1, base + high - 1.2, { step: 2.4, rows: [base + 4.2, base + 7.6] }); } });
    }
  }
  // Pairs of slanted white columns carry the great roof along every platform.
  const cover = (q) => min(...roofs.filter(({ r }) => inside(r, q)).map(({ y }) => y(q)));
  if (!light) for (const r of tops) {
    const [a, b] = r.map((p, i) => [p, r[(i + 1) % r.length]]).sort((p, q) => hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))[0], long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], across = r.map((p) => (p[0] - a[0]) * -t[1] + (p[1] - a[1]) * t[0]), mid = (min(...across) + max(...across)) / 2;
    for (let u = -300; u < 400; u += 20) { const c = [a[0] + t[0] * u - t[1] * mid, a[1] + t[1] * u + t[0] * mid]; if (!inside(r, c) || !inside(whole, c)) continue; for (const way of [-6, 6]) { const q = [c[0] + t[0] * way, c[1] + t[1] * way], y = cover(q); if (y < Infinity) s.bar(STEEL, up3(c, a[2] - m.foot), up3(q, y - 0.3), 0.55, 0.55); } }
  }
  // The glass shell over the stairs in the south. Its cross sections are arches that lean out over both ends and dip in the middle.
  const e = lineOf(SHELL), ends = { north: [[-3063, -2306], [-3076.5, -2310.5]], south: [[-3052.8, -2332.8], [-3067.2, -2337.6]] };
  const n0 = mix(...ends.north, 0.5), n1 = mix(...ends.south, 0.5), L = hypot(n1[0] - n0[0], n1[1] - n0[1]), t = [(n1[0] - n0[0]) / L, (n1[1] - n0[1]) / L], w = [-t[1], t[0]], y0 = min(...e.map((q) => m.low(...q))) - 0.2;
  const arch = (v, a) => { const lean = v < 0.4 ? -5.5 * ((0.4 - v) / 0.4) ** 1.6 : 8.5 * ((v - 0.4) / 0.6) ** 1.6, high = v < 0.4 ? 5.6 + 2.6 * ((0.4 - v) / 0.4) ** 2 : 5.6 + 5.4 * ((v - 0.4) / 0.6) ** 1.7, half = 7.2, h = sin(a) ** 0.85, side = cos(a) * half * (1 + 0.1 * sin(2 * a) ** 2), f = v * L + lean * h; return [n0[0] + t[0] * f + w[0] * side, y0 + high * h, -(n0[1] + t[1] * f + w[1] * side)]; };
  const NV = light ? 5 : 14, NA = light ? 6 : 14, LATTICE = "metal #b9a878", PANE = "glass #93a89f";
  for (let i = 0; i < NV; i++) for (let j = 0; j < NA; j++) {
    const [p, q, r, o] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([v, a]) => arch(v / NV, (a / NA) * PI));
    // Up close the glass shows from inside too. The light shape keeps only its outer side.
    const out = (p[2] - r[2]) * (q[0] - o[0]) - (p[0] - r[0]) * (q[2] - o[2]) > 0;
    if (!light || !out) s.quad(PANE, p, o, r, q);
    if (!light || out) s.quad(PANE, p, q, r, o);
    if (!light) { s.bar(LATTICE, p, q, 0.14); s.bar(LATTICE, (i + j) % 2 ? p : o, (i + j) % 2 ? r : q, 0.14); if (i % 2 === 0) s.bar(LATTICE, p, o, 0.14); }
  }
  for (const v of [0, 1]) for (let j = 0; j < NA; j++) s.bar(LATTICE, arch(v, (j / NA) * PI), arch(v, ((j + 1) / NA) * PI), light ? 0.4 : 0.45);
  // The dark glass front stands upright inside the shell.
  const face = (v, sideways) => { const at = (x, h) => [n0[0] + t[0] * v * L + w[0] * x, y0 + h, -(n0[1] + t[1] * v * L + w[1] * x)], high = sideways > 0 ? 7.6 : 5.6, N = light ? 6 : 12, p = (j) => { const a = (j / N) * PI; return [cos(a) * 6.7, sin(a) ** 0.85 * high]; }; for (let j = 0; j < N; j++) { const [a, b] = [p(j), p(j + 1)]; s.tri("glass #2f4640", at(0, 0), at(...a), at(...b)); s.tri("glass #2f4640", at(0, 0), at(...b), at(...a)); } if (light) return; for (let x = -5; x <= 5; x += 1.7) s.bar("metal #3a4442", at(x, 0), at(x, sin(Math.acos(x / 6.7)) ** 0.85 * high), 0.14); for (const h of [3, 5]) if (h < high) { const x = 6.7 * cos(Math.asin((h / high) ** (1 / 0.85))); s.bar("metal #3a4442", at(-x, h), at(x, h), 0.18); } };
  face(0.97, 1); face(0.05, -1);
  const seat = (x, d) => [n0[0] + t[0] * (0.97 * L + d) + w[0] * x, n0[1] + t[1] * (0.97 * L + d) + w[1] * x], [l, r] = [seat(-5, 0.2), seat(5, 0.2)], right = (r[1] - l[1]) * t[0] - (r[0] - l[0]) * t[1] > 0;
  m.words("lamp #7f9fff", "WARSZAWA ZACHODNIA", ...(right ? [l, r] : [r, l]), y0 + 3.2, 0.6, 0.15, 0.1);
  return m;
}

// ---------------------------------------------------------------- Wschodnia
function wschodnia(light) {
  const r = lineOf("w238605130"), porch = lineOf("w1362366482"), m = station(middleOf(r), light), { s } = m, y0 = min(...r.map((q) => m.low(...q))) - 0.3, GLASS = "glass #5b7684", DARK = "metal #3d4346", PALE = "concrete #c9c8c3";
  // The low wing along the tracks.
  m.block(PALE, r, y0, 5.4, { top: "concrete #8f9190" });
  m.ring(r, (a, b) => { if (hypot(b[0] - a[0], b[1] - a[1]) > 9) { const q = (v, d = 0.1) => { const l = hypot(b[0] - a[0], b[1] - a[1]); return [mix(a, b, v)[0] + ((b[1] - a[1]) / l) * d, mix(a, b, v)[1] - ((b[0] - a[0]) / l) * d]; }; m.glazed(GLASS, "metal #aeb2b2", q(0.02), q(0.98), 0.9, 4.4, { step: 2.6, rows: [3.2] }); } });
  // The tall hall behind the square: glass under a dark roof that reaches far out and rises toward its edges.
  const long = (i) => hypot(porch[i][0] - porch[(i + 1) % porch.length][0], porch[i][1] - porch[(i + 1) % porch.length][1]), i0 = porch.map((_, i) => i).sort((a, b) => long(b) - long(a))[0], c = middleOf(r);
  let [a, b] = [porch[i0], porch[(i0 + 1) % porch.length]]; const u = mix(a, b, 0.5).map((v, i) => c[i] - v), t0 = [(b[0] - a[0]) / long(i0), (b[1] - a[1]) / long(i0)]; if (t0[0] * u[1] - t0[1] * u[0] < 0) [a, b] = [b, a];
  const W = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / W, (b[1] - a[1]) / W], P = (x, d) => [a[0] + t[0] * x - t[1] * d, a[1] + t[1] * x + t[0] * d];
  // It takes the whole wing between the square and the tracks, and the roof covers the porch in front too.
  const D = 25, OUT = 8.5, hall = [P(-0.35, -0.35), P(W + 0.35, -0.35), P(W + 0.35, D), P(-0.35, D)];
  hall.forEach((p, i) => m.glazed(GLASS, DARK, p, hall[(i + 1) % 4], y0, 10.6, { step: 1.8, rows: [4.2], thick: 0.22, deep: 0.35 }));
  const N = light ? 4 : 10, roof = (i, j, y) => { const x = -3 + ((W + 6) * i) / N, d = -OUT + ((D + OUT + 3) * j) / N, v = (i / N) * 2 - 1, w = (j / N) * 2 - 1; return up3(P(x, d), y + 0.9 * max(v * v, w * w)); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { s.quad("metal #5b6164", roof(i, j, 11.6), roof(i + 1, j, 11.6), roof(i + 1, j + 1, 11.6), roof(i, j + 1, 11.6)); s.quad(DARK, roof(i, j + 1, 10), roof(i + 1, j + 1, 10), roof(i + 1, j, 10), roof(i, j, 10)); }
  for (let i = 0; i < N; i++) for (const [p, q] of [[[i, 0], [i + 1, 0]], [[N, i], [N, i + 1]], [[N - i, N], [N - i - 1, N]], [[0, N - i], [0, N - i - 1]]]) s.quad(DARK, roof(...p, 10), roof(...q, 10), roof(...q, 11.6), roof(...p, 11.6));
  // Slats along the front edge, and the name on top of them.
  if (!light) for (let x = -2.5; x <= W + 2.5; x += 1.5) s.bar("metal #6b7275", up3(P(x, -OUT - 0.1), 10.9), up3(P(x, -OUT - 0.1), 12.4), 0.1, 0.25);
  if (!light) for (let x = 6; x < W - 3; x += 8) s.bar(PALE, up3(P(x, -6), y0), up3(P(x, -6), 10.4), 0.5);
  m.words("lamp #e8ecef", "WARSZAWA WSCHODNIA", P(1, -OUT - 0.1), P(W * 0.6, -OUT - 0.1), 12.6, 1.5, 0.1, 0.18);
  return m;
}
/** The small hall for local trains, on the south side. */
function local(light) {
  const r = lineOf("w238605131"), porch = lineOf("w959383467"), m = station(middleOf(r), light), y0 = min(...r.map((q) => m.low(...q))) - 0.3;
  m.block("concrete #d5d2c8", r, y0, 5.8, { top: "metal #8a8f91" });
  m.ring(r, (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]); if (l > 5) m.glazed("glass #5b7684", "metal #aeb2b2", ...[0.04, 0.96].map((v) => mix(a, b, v).map((c, i) => c + (i ? a[0] - b[0] : b[1] - a[1]) / l * 0.1)), 0.4, 4.8, { step: 2, rows: [2.8] }); });
  m.slab("metal #7c8285", "paint #c9ccca", porch, 4.6, 5.1);
  if (!light) m.ring(grow(turning(porch) < 0 ? [...porch].reverse() : porch, -0.8), (a) => m.s.bar("metal #8a8f91", up3(a, y0), up3(a, 4.6), 0.3));
  return m;
}

// ---------------------------------------------------------------- Gdańska
function gdanska(light) {
  const front = lineOf("w1424488513"), hall = lineOf("w1424488512"), m = station(middleOf([...front, ...hall]), light), { s } = m, STONE = "concrete #d3cab6", GLASS = "glass #7d97a0", FRAME = "metal #d8d8d2", y0 = min(...front.map((q) => m.low(...q))) - 0.3;
  for (const [id, y] of [["w1424488509", 4.3], ["w1424488511", 4.3], ["w1424488510", 3.6]]) { m.block(STONE, lineOf(id), y0, y, { top: "concrete #8e8f8c" }); m.ring(lineOf(id), (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]); if (l > 6) m.glazed(GLASS, FRAME, ...[0.06, 0.94].map((v) => mix(a, b, v).map((c, i) => c + (i ? a[0] - b[0] : b[1] - a[1]) / l * 0.08)), 2.2, 3.7, { step: 1.5 }); }); }
  m.block(STONE, hall, y0, 8.2, { top: "concrete #8e8f8c" });
  m.ring(hall, (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]); if (l > 3) m.glazed(GLASS, FRAME, ...[0.01, 0.99].map((v) => mix(a, b, v).map((c, i) => c + (i ? a[0] - b[0] : b[1] - a[1]) / l * 0.08)), 4.8, 7.6, { step: 1.6 }); });
  // The front block: an upper floor with a ribbon of windows, on columns over a glass ground floor that stands back.
  const r = turning(front) < 0 ? [...front].reverse() : front, back = grow(r, -2.6);
  m.slab(STONE, "concrete #b9b3a3", r, 4.3, 9);
  m.ring(back, (a, b) => { if (hypot(b[0] - a[0], b[1] - a[1]) > 4) m.glazed("glass #52686f", "metal #6d6a60", a, b, y0, 4.3, { step: 2.2, rows: [2.7] }); });
  // The street front is the longest side that looks south.
  const [p0, q0] = r.map((p, i) => [p, r[(i + 1) % r.length]]).filter(([p, q]) => q[0] > p[0]).sort((p, q) => hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))[0], g = hypot(q0[0] - p0[0], q0[1] - p0[1]), go = [(q0[0] - p0[0]) / g, (q0[1] - p0[1]) / g], on = r.filter((p) => Math.abs((p[0] - p0[0]) * go[1] - (p[1] - p0[1]) * go[0]) < 0.6).sort((p, q) => (p[0] - q[0]) * go[0] + (p[1] - q[1]) * go[1]), a = on[0], b = on.at(-1), L = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], P = (x, d) => [a[0] + t[0] * x + t[1] * d, a[1] + t[1] * x - t[0] * d];
  m.glazed(GLASS, FRAME, P(1.6, 0.08), P(L - 1.6, 0.08), 5.3, 7.7, { step: 1.25, rows: [6.9] });
  if (!light) for (let x = 0.8; x < L; x += 4.6) s.bar("concrete #a9a28f", up3(P(x, -0.6), y0), up3(P(x, -0.6), 4.3), 0.5);
  m.slab("concrete #a59c86", "paint #d8d2c2", [P(L * 0.42, 3.6), P(L * 0.68, 3.6), P(L * 0.68, 0), P(L * 0.42, 0)], 3.7, 4.25);
  m.words("metal #c9a243", "WARSZAWA GDAŃSKA", P(L * 0.3, -0.5), P(L * 0.8, -0.5), 9.5, 1.7, 0, 0.26);
  if (!light) for (let x = L * 0.31; x < L * 0.8; x += 2.4) s.bar("metal #6d6a60", up3(P(x, -0.7), 9), up3(P(x, -0.7), 10.8), 0.09);
  return m;
}

// ---------------------------------------------------------------- Ochota
function ochota(light) {
  const m = station([-1424.3, -1602.1], light), { s } = m, STRIPES = ["paint #efe9da", "paint #8a7256"], street = m.low(-1398.4, -1640), y0 = street;
  // It stands on a deck over the tracks, level with the street.
  const deck = [[-9.5, -13], [36, -13], [36, 13], [-9.5, 13]].map(([across, by]) => [-1424.3 - 0.32 * across + 0.947 * by, -1602.1 + 0.947 * across + 0.32 * by]);
  m.slab("concrete #a9a69d", "concrete #7d7b75", deck, street - 0.7, street + 0.05);
  if (!light) m.ring(deck, (a, b) => { for (const h of [0.6, 1.1]) s.bar("metal #6b7275", up3(a, street + h), up3(b, street + h), 0.07); });
  // A saddle on a square. Two opposite corners touch the pavement, the other two rise.
  const c = [[-1435.4, -1596.6], [-1429.8, -1613.1], [-1413.3, -1607.6], [-1418.8, -1591]], tall = [0.9, 10.2, 0.9, 10.2].map((h) => h + street), N = light ? 6 : 18;
  const at = (u, v, y = 0) => { const p = mix(mix(c[0], c[1], u), mix(c[3], c[2], u), v), h = (tall[0] * (1 - u) + tall[1] * u) * (1 - v) + (tall[3] * (1 - u) + tall[2] * u) * v; return up3(p, h + y); };
  for (let i = 0; i < N; i++) for (let j = 0; j < (light ? N : 12); j++) { const M = light ? N : 12, q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a / N, b / M]); s.quad(STRIPES[light ? 0 : i % 2], ...q.map((p) => at(...p))); s.quad("concrete #b8b2a4", ...[...q].reverse().map((p) => at(...p, -0.35))); }
  const M = light ? 4 : 12; for (let i = 0; i < M; i++) for (const [p, q] of [[[i / M, 0], [(i + 1) / M, 0]], [[1, i / M], [1, (i + 1) / M]], [[1 - i / M, 1], [1 - (i + 1) / M, 1]], [[0, 1 - i / M], [0, 1 - (i + 1) / M]]]) s.quad("concrete #cfc8b8", at(...p, -0.35), at(...q, -0.35), at(...q), at(...p));
  // Glass walls stand a little inside the roof's edges.
  const e = 0.09, wall = (p, q) => { const n = light ? 3 : 12, point = (k) => mix(p, q, k / n); for (let k = 0; k < n; k++) { const [a, b] = [at(...point(k), -0.35), at(...point(k + 1), -0.35)], low = (v) => [v[0], min(y0, v[1]), v[2]]; s.quad("glass #7f979c", low(a), low(b), b, a); if (!light) { s.bar("metal #8f9490", low(a), a, 0.12); if (min(a[1], b[1]) > street + 3) s.bar("metal #8f9490", [a[0], street + 3, a[2]], [b[0], street + 3, b[2]], 0.12); } } };
  wall([e, e], [1 - e, e]); wall([1 - e, e], [1 - e, 1 - e]); wall([1 - e, 1 - e], [e, 1 - e]); wall([e, 1 - e], [e, e]);
  return m;
}

const SELF = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/warsaw-stations.mjs", LOOK = "Shapes and colors that OpenStreetMap doesn't have are estimated from openly licensed photos on Wikimedia Commons. The inside isn't shown.";
const ALL = {
  "warszawa-zachodnia": { make: zachodnia, name: "Warszawa Zachodnia", building: "w1022258388", replaces: [SHELL], notes: `The folded roof over the platforms, its glass, the canopies, the footbridge and the offices use the outlines, heights and slopes of OpenStreetMap. The slanted columns and the lattice of the southern entrance are estimated. ${LOOK}` },
  "warszawa-wschodnia": { make: wschodnia, name: "Warszawa Wschodnia", building: "w238605130", notes: `The outline is from OpenStreetMap. The heights and the hall's depth are estimated. ${LOOK}` },
  "warszawa-wschodnia-local": { make: local, name: "Warszawa Wschodnia", building: "w238605131", notes: `The hall for local trains. The outline is from OpenStreetMap, and the height is estimated. ${LOOK}` },
  "warszawa-gdanska": { make: gdanska, name: "Warszawa Gdańska", building: "r4293833", notes: `The outlines are from OpenStreetMap. The heights are estimated from its number of floors. Shop signs are left out. ${LOOK}` },
  "warszawa-ochota": { make: ochota, name: "Warszawa Ochota", building: "w29849909", notes: `The pavilion of 1963 under a saddle roof. The outline is from OpenStreetMap, and the height is estimated. ${LOOK}` },
};
const chosen = process.argv.slice(2);
for (const [id, o] of Object.entries(ALL)) if (!chosen.length || chosen.includes(id)) await putOnMap(id, o, SELF);
