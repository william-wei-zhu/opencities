// Warsaw Zoo, drawn in code and put on the map: the ground with its paths, water, fences and rocks as three 3D models, and the pavilions as buildings.
// zoo.json holds outlines from OpenStreetMap. Path widths and bare ground were read from GUGiK's open aerial photo, heights and trees from its surface model.
// Run with: node site/scripts/art/zoo.mjs [buildings trees zoo-south ...]. Paths follow the map's ground, so run it again after the ground changes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { checkModel, outlinesOf } from "../../../packages/opencities/src/check.mjs";
import { lightShape, packNear, sheetOf } from "../../../packages/opencities/src/builder/detail.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { grow } from "./masonry.mjs";
import { cut, inRing, left, middle, pairs, park, turning } from "./park.mjs";
import { AVIARIES, buildings } from "./zoo-houses.mjs";

const { PI, cos, sin, hypot, max, min, floor, atan2, abs } = Math;
const folder = new URL("../../../places/pl/warsaw/", import.meta.url).pathname, read = (f) => JSON.parse(readFileSync(f, "utf8")), D = read(new URL("zoo.json", import.meta.url)), P = park(folder);
let seed = 7;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, between = (a, b) => a + (b - a) * chance();
const ZOO = left(pairs(D.zoo));
const GRASS = "plain #74894a", WOODS = "plain #65783f", MEADOW = "plain #82954f", SAND = "stone #bfae8c", EARTH = "stone #a3937a", PAVING = "stone #aba79f", AVENUE = "stone #918f8c", EDGE = "stone #b9b5ab", ASPHALT = "stone #94928e", KERB = "stone #cbc6ba";
const WATER = "glass #4c6350", POOL = "glass #4f8f8c", IRON = "metal #2a2d2c", WOOD = "paint #7d5a3a", LOG = "paint #a8773f", CONCRETE = "concrete #a9a599", ROCK = "stone #a99c85", HEDGE = "plain #45602f";

// Paving before the elephant house and the bird house, as the aerial photo shows it.
const APRONS = [[[831, 1983], [837, 1986], [847.5, 1971], [856, 1973.5], [858, 1966], [842, 1962], [829, 1973]], [[940, 1857], [948, 1852], [957, 1850.5], [963, 1854.5], [969, 1846], [964, 1841], [952, 1838], [940, 1846]]];

/** The part of an outline between two lines across the zoo. */
const band = (ring, lo, hi) => cut(cut(ring, (p) => p[1] - lo), (p) => hi - p[1]);
const nearest = (p, lines) => { let best = [Infinity]; for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = [a[0] + dx * t, a[1] + dy * t], d = hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, q]; } return best; };
const PATHS = D.paths.map((p) => ({ ...p, line: pairs(p.p) })), LINES = PATHS.map((p) => p.line), ENCLOSURES = D.encl.map((e) => ({ ...e, ring: left(pairs(e.r)) })), WATERS = D.water.map((w) => ({ ...w, ring: left(pairs(w.r)), holes: (w.h ?? []).map((h) => left(pairs(h))) }));
const inWater = (p) => WATERS.some((w) => inRing(p, w.ring) && !w.holes.some((h) => inRing(p, h)));
const HOUSES = D.buildings.map((b) => left(pairs(b.r)));

/** A boulder: an uneven ring drawn in toward its top. */
function boulder(m, [x, n], r, high, name = ROCK) {
  const k = 8, turn = chance() * PI, squash = between(0.65, 1), rough = Array.from({ length: k }, () => between(0.8, 1.15)), y = m.low(x, n);
  m.s.skin(name, [[1, -0.3], [1.02, 0.25], [0.8, 0.7], [0.42, 1]].map(([w, h], j) => rough.map((q, i) => { const t = (i / k) * 2 * PI, u = r * w * q * cos(t), v = r * w * q * squash * sin(t); return [x + u * cos(turn) - v * sin(turn), y + h * high * (j === 3 ? 1 : between(0.9, 1.1)), -(n + u * sin(turn) + v * cos(turn))]; })));
}
/** Trunks with crossbars and a platform, as the apes and monkeys climb on. */
function climbing(m, [x, n], size) {
  const post = [0, 1, 2, 3].map((i) => { const t = (i / 4) * 2 * PI + between(-0.3, 0.3); return [x + size * cos(t), n + size * sin(t), between(4.4, 6.2)]; }), y = m.low(x, n), at = (p, h) => [p[0], y + h, -p[1]];
  for (const p of post) m.s.bar(LOG, at(p, -0.3), at(p, p[2]), 0.2);
  for (const h of [1.7, 3.1, 4.1]) post.forEach((p, i) => { if (chance() < 0.8) m.s.bar(LOG, at(p, h + between(-0.2, 0.2)), at(post[(i + 1) % 4], h + between(-0.2, 0.2)), 0.14); });
  m.k.lid(WOOD, left(post.map((p) => [p[0], p[1]])), y + 2.4); m.k.lid(WOOD, left(post.map((p) => [p[0], p[1]])), y + 2.36, true);
}

function ground(lo, hi, spot) {
  const m = P.model(spot), { k, s } = m, here = (r) => { const c = middle(r)[1]; return c >= lo && c < hi; }, all = (list, key = "ring") => list.filter((o) => here(o[key]));
  // Everything is grass first. What lies on it comes in layers a centimeter apart, so nobody sinks in.
  m.drape(GRASS, band(ZOO, lo, hi), 0.012);
  for (const w of [...D.wood, ...D.scrub]) { const r = left(pairs(w.r)); if (here(r)) m.drape(WOODS, r, 0.02, (w.h ?? []).map(pairs)); }
  for (const g of D.grass) { const r = left(pairs(g.r)); if (here(r)) m.drape(MEADOW, r, 0.026, (g.h ?? []).map(pairs)); }
  for (const e of all(ENCLOSURES)) if (abs(turning(e.ring)) > 60) m.drape(e.bare > 0.36 ? SAND : e.bare > 0.2 ? EARTH : MEADOW, e.ring, 0.032);
  for (const q of D.squares) { const r = left(pairs(q.r)); if (here(r)) m.drape(PAVING, r, 0.044); }
  for (const r of APRONS) if (here(r)) m.drape(PAVING, left(r), 0.04);
  for (const p of all(PATHS, "line")) {
    if (p.k === "living_street") { m.strip(EDGE, p.line, p.w, 0.05); m.strip(AVENUE, p.line, p.w * 0.62, 0.058); m.strip("stone #5d5c5a", p.line, 0.35, 0.064); }
    else m.strip(p.s === "asphalt" ? ASPHALT : p.s === "paving_stones" ? PAVING : p.k === "service" ? ASPHALT : "stone #a39f95", p.line, p.w, p.s === "asphalt" ? 0.042 : 0.046);
  }
  for (const w of all(WATERS)) {
    const pool = ["w41483412", "w582546739", "w582546742", "w73894089", "w315963167"].includes(w.id);
    m.drape(pool ? KERB : EARTH, grow(w.ring, pool ? 0.45 : 0.6), 0.036, w.holes); m.drape(pool ? POOL : WATER, w.ring, 0.05, w.holes);
    for (const h of w.holes) m.drape(MEADOW, h, 0.04);
    // Stones here and there along the bank of a pond.
    if (!pool) w.ring.forEach((a, i) => { const b = w.ring[(i + 1) % w.ring.length], l = hypot(b[0] - a[0], b[1] - a[1]); for (let d = between(0, 5); d < l; d += between(3, 9)) boulder(m, [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l], between(0.25, 0.65), between(0.25, 0.55)); });
  }
  for (const r of D.rocks) {
    const ring = left(pairs(r.r)); if (!here(ring)) continue;
    const box = [0, 1].map((j) => [min(...ring.map((p) => p[j])), max(...ring.map((p) => p[j]))]), n = max(4, min(26, abs(turning(ring)) / 5));
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) { const p = box.map(([a, b]) => between(a, b)); if (!inRing(p, ring)) continue; i++; boulder(m, p, between(0.7, 1.7), between(0.8, 2.4)); }
  }
  for (const w of D.walls) { const l = pairs(w.p); if (here(l)) m.wall(w.k === "retaining_wall" ? "ashlar #a79d88" : CONCRETE, l, 0.3, w.k === "retaining_wall" ? 0.55 : w.id === "w315963167" ? 0.45 : 1.6, KERB); }
  for (const h of D.hedges) { const l = pairs(h.p); if (here(l)) m.wall(HEDGE, l, 0.9, 1.15); }
  for (const f of D.fences) { const l = pairs(f.p); if (here(l)) { if (f.closed ?? hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.05) l[l.length - 1] = l[0]; m.fence(IRON, l, 1.25, [0.12, 0.45, 0.78, 1.2]); } }
  // An enclosure without a fence of its own on the map still has a low railing along the paths.
  const fenced = D.fences.map((f) => pairs(f.p));
  for (const e of all(ENCLOSURES)) {
    const ring = [...e.ring, e.ring[0]];
    for (let i = 0; i + 1 < ring.length; i++) { const a = ring[i], b = ring[i + 1], c = middle([a, b]); if (nearest(c, fenced)[0] < 1.2 || nearest(c, LINES)[0] > 7 || HOUSES.some((h) => inRing(c, grow(h, 0.5)))) continue; m.fence(IRON, [a, b], 1.05, [0.1, 0.55, 1], 2.2, 0.06); }
    // Tree trunks and stones lie in every larger enclosure.
    const box = [0, 1].map((j) => [min(...e.ring.map((p) => p[j])), max(...e.ring.map((p) => p[j]))]), size = abs(turning(e.ring)) / 2, free = (p) => inRing(p, e.ring) && !inWater(p) && !HOUSES.some((h) => inRing(p, h));
    for (let i = 0; i < min(14, size / 160); i++) { const p = box.map(([a, b]) => between(a, b)); if (!free(p)) continue; if (chance() < 0.55) boulder(m, p, between(0.4, 1), between(0.35, 0.9)); else { const t = chance() * PI, l = between(1.2, 2.6), y = m.low(...p) + 0.2; s.bar("paint #8f7a60", [p[0] - l * cos(t), y, -(p[1] - l * sin(t))], [p[0] + l * cos(t), y + 0.1, -(p[1] + l * sin(t))], 0.38); } }
    if (/Goril|Chimp|monkey|baboon|Gibbon|Lemur|Squirrel/i.test(e.a) && size > 90) { const n = min(4, 1 + floor(size / 500)); for (let i = 0, tries = 0; i < n && tries < 200; tries++) { const p = box.map(([a, b]) => between(a, b)); if (!free(p) || nearest(p, [ring])[0] < 3) continue; i++; climbing(m, p, between(1.6, 2.4)); } }
  }
  for (const [x, n] of D.benches) {
    if (n < lo || n >= hi) continue;
    const [, q] = nearest([x, n], LINES), t = atan2(q[1] - n, q[0] - x), f = [cos(t), sin(t)], r = [-f[1], f[0]], y = m.low(x, n), at = (u, d, h) => [x + r[0] * u + f[0] * d, y + h, -(n + r[1] * u + f[1] * d)];
    for (const d of [-0.1, 0.08, 0.26]) s.bar(WOOD, at(-0.9, d, 0.44), at(0.9, d, 0.44), 0.15, 0.04);
    for (const h of [0.62, 0.8]) s.bar(WOOD, at(-0.9, -0.24, h), at(0.9, -0.24, h), 0.03, 0.13);
    for (const u of [-0.7, 0.7]) { s.bar(IRON, at(u, -0.14, 0), at(u, -0.28, 0.88), 0.06); s.bar(IRON, at(u, 0.26, 0), at(u, 0.26, 0.44), 0.06); }
  }
  for (const [x, n] of D.bins) if (n >= lo && n < hi) k.turned("paint #2f6b45", x, n, [[0.24, m.low(x, n)], [0.24, m.low(x, n) + 0.85], [0.27, m.low(x, n) + 0.9], [0.2, m.low(x, n) + 1]], 10);
  // Aviaries: steel posts and beams with netting between them.
  for (const b of D.buildings) {
    const high = AVIARIES[b.id], ring = left(pairs(b.r)); if (!high || !here(ring)) continue;
    const y = min(...ring.map((p) => m.low(...p))), at = (p, h) => [p[0], y + h, -p[1]], NET = "metal #4a504c";
    ring.forEach((a, i) => {
      const b1 = ring[(i + 1) % ring.length], l = hypot(b1[0] - a[0], b1[1] - a[1]), n = max(1, Math.round(l / 3.2)), p = (t) => [a[0] + (b1[0] - a[0]) * t, a[1] + (b1[1] - a[1]) * t];
      for (let j = 0; j < n; j++) { s.bar(IRON, at(p(j / n), 0), at(p(j / n), high), 0.12); if (high > 6) s.bar(IRON, at(p(j / n), 0.4), at(p((j + 1) / n), high), 0.07); }
      for (const h of [0.5, high / 2, high]) s.bar(IRON, at(a, h), at(b1, h), 0.1);
      for (let d = 0.4; d < l; d += 0.4) s.bar(NET, at(p(d / l), 0.4), at(p(d / l), high), 0.018); for (let h = 0.9; h < high; h += 0.4) s.bar(NET, at(a, h), at(b1, h), 0.018);
    });
    // The net on top, along the longest side.
    const box = [0, 1].map((j) => [min(...ring.map((p) => p[j])), max(...ring.map((p) => p[j]))]);
    for (const j of [0, 1]) for (let v = box[j][0] + 0.6; v < box[j][1]; v += 1.2) { const hits = []; ring.forEach((a, i) => { const q = ring[(i + 1) % ring.length]; if (a[j] > v !== q[j] > v) hits.push(a[1 - j] + ((q[1 - j] - a[1 - j]) * (v - a[j])) / (q[j] - a[j])); }); hits.sort((p, q) => p - q); for (let i = 0; i + 1 < hits.length; i += 2) { const P1 = j ? [hits[i], v] : [v, hits[i]], P2 = j ? [hits[i + 1], v] : [v, hits[i + 1]]; s.bar(NET, at(P1, high), at(P2, high), 0.03); } }
    if (b.id === "w38716093") for (let i = 0; i < 7; i++) { const c = middle(ring); boulder(m, [c[0] + between(-6, 6), c[1] + between(-6, 6)], between(0.8, 1.3), between(2, 5)); }
  }
  // The railing around the whole zoo.
  for (let i = 0; i < ZOO.length; i++) { const a = ZOO[i], b = ZOO[(i + 1) % ZOO.length], c = middle([a, b]); if (c[1] >= lo && c[1] < hi && !D.gates.some((g) => nearest(g, [[a, b]])[0] < 1 && hypot(a[0] - b[0], a[1] - b[1]) < 14)) m.fence(IRON, [a, b], 2, [0.2, 1.05, 1.95], 2.8, 0.09); }
  return m;
}

/** The rose garden: beds of junipers and flowers around a round basin. */
function roses(m) {
  const pool = WATERS.find((w) => w.id === "w315963167").ring, c = middle(pool), y = m.low(...c);
  m.k.turned("stone #b9b0a0", ...c, [[0.5, y], [0.45, y + 0.5], [0.2, y + 0.7], [0.75, y + 1], [0.8, y + 1.1]], 14); m.k.turned("paint #e4ecec", ...c, [[0.05, y + 1.05], [0.1, y + 1.7], [0.02, y + 2.1]], 7);
  const colors = ["#b8405a", "#d98a9a", "#a22f3f"], juniper = ["plain #4f7358", "plain #6d8c62", "plain #7f9a55", "plain #5b8071"];
  for (const g of D.gardens) {
    const r = left(pairs(g.r)); if (middle(r)[1] > 1860) continue;
    m.drape("stone #7c6a55", r, 0.055);
    const box = [0, 1].map((j) => [min(...r.map((p) => p[j])), max(...r.map((p) => p[j]))]), n = min(110, abs(turning(r)) * 0.16);
    for (let i = 0, tries = 0; i < n && tries < 900; tries++) { const p = box.map(([a, b]) => between(a, b)); if (!inRing(p, r)) continue; i++; if (chance() < 0.7) boulder(m, p, between(0.8, 1.7), between(0.35, 0.75), juniper[floor(chance() * 4)]); else for (let j = 0; j < 4; j++) { const q = p.map((v) => v + between(-0.7, 0.7)), z = m.low(...q); m.k.square(`plain ${colors[floor(chance() * 3)]}`, ...q, [[0.16, z], [0.24, z + 0.35], [0.1, z + 0.6]], chance() * 90); } }
    for (let i = 0; i < n; i++) { const p = box.map(([a, b]) => between(a, b)); if (!inRing(p, r)) continue; const z = m.low(...p), h = between(0.3, 0.62); m.k.square(`plain ${chance() < 0.5 ? (chance() < 0.5 ? "#557a4a" : "#6d8c62") : colors[floor(chance() * 5)]}`, ...p, [[0.2, z], [0.26, z + h * 0.6], [0.1, z + h]], chance() * 90); }
  }
}
/** Junipers and shrubs in front of the bird house and the villa. */
function shrubs(m, list) { for (const [x, n, r, h] of list) for (let i = 0; i < 5; i++) boulder(m, [x + between(-r, r) * 0.7, n + between(-r, r) * 0.7], r * between(0.5, 0.8), h * between(0.6, 1.1), ["plain #4d6b3c", "plain #587544", "plain #44603a"][i % 3]); }
const BUSHES = [[948.5, 1850.4, 1.4, 1.5], [951.5, 1849.4, 1.5, 1.2], [954.5, 1849, 1.3, 1.6], [943.5, 1856, 1.4, 1.3], [958, 1850.2, 0.9, 1], [881.5, 1713.5, 1.2, 0.9], [878, 1719, 0.9, 1], [886.2, 1716.9, 0.7, 1]];

/** The main gate on Ratuszowa street: iron leaves between two stone posts. */
function gate(m) {
  for (const [x, n] of D.gates) {
    const i = ZOO.findIndex((a, j) => nearest([x, n], [[a, ZOO[(j + 1) % ZOO.length]]])[0] < 1.5); if (i < 0) continue;
    const [a, b] = [ZOO[i], ZOO[(i + 1) % ZOO.length]], l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], y = m.low(x, n), at = (u, h) => [x + t[0] * u, y + h, -(n + t[1] * u)];
    if (hypot(x - m.spot[0], n - m.spot[1]) > 320) continue;
    for (const u of [-3.6, 3.6]) m.k.square("ashlar #b5a994", x + t[0] * u, n + t[1] * u, [[0.35, y - 0.2], [0.35, y + 2.3], [0.42, y + 2.35], [0.42, y + 2.5]], (atan2(t[1], t[0]) * 180) / PI);
    for (let u = -3.2; u <= 3.2; u += 0.2) m.s.bar(IRON, at(u, 0.1), at(u, 2.05), 0.03);
    for (const h of [0.15, 1.1, 2]) m.s.bar(IRON, at(-3.3, h), at(3.3, h), 0.05);
  }
}

/** Rows of stone shelves rising to a peak, as on the rocks that keepers build for monkeys and bears. */
function crag(m, [x, n], r, high, steps, name) { for (let j = 0; j < steps; j++) { const t = j / steps, y = m.low(x, n) + high * t * 0.8, k = 9, ring = Array.from({ length: k }, (_, i) => { const a = (i / k) * 2 * PI + j, q = r * (1 - t * 0.85) * between(0.78, 1.12); return [x + q * cos(a), n + q * sin(a)]; }); m.s.skin(name, [[1, -0.2], [1.02, (high / steps) * 0.6], [0.86, high / steps]].map(([w, h]) => ring.map((p) => [x + (p[0] - x) * w, y + h, -(n + (p[1] - n) * w)]))); } }
/** The polar bears' concrete island, the seals' stones, and the penguins' pool. */
function shores(m) {
  const isle = [[765.5, 1651], [769, 1656.5], [775, 1655], [775.5, 1650.5], [770, 1647.5]], y = m.low(770, 1652);
  m.block(CONCRETE, grow(left(isle), 0.7), y - 0.3, y + 0.35); m.block("concrete #b7b4ab", left(isle), y, y + 1.2); m.block("concrete #c3c0b7", grow(left(isle), -1.2), y + 1.2, y + 1.9);
  for (const [x, n, r] of [[791, 1699, 1.6], [794, 1696.5, 1.3], [789, 1696, 1.2], [796.5, 1693.5, 1]]) boulder(m, [x, n], r, 1, "stone #d8d1c2");
  for (const p of [[[780, 1711.5], [776, 1704], [775.4, 1700], [777, 1694]]]) m.wall(CONCRETE, p, 0.5, 1.1, KERB);
  // The penguins' run, opened in June 2026. No open plan or photo shows it, so only its place is known.
  const site = left(pairs(D.penguins)), c = [817, 1753], pool = Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * 2 * PI, r = 1 + 0.16 * cos(2 * t + 1) + 0.09 * sin(3 * t); return [c[0] + 8.4 * r * cos(t), c[1] + 5.6 * r * sin(t)]; }), bank = pool.map(([x, n]) => [c[0] + (x - c[0]) * 1.5, c[1] + (n - c[1]) * 1.6]).filter((p) => inRing(p, grow(site, 2)));
  m.drape(SAND, bank, 0.06); m.drape(KERB, grow(pool, 0.4), 0.07); m.drape(POOL, pool, 0.085);
  pool.forEach((p, i) => { if (i < 13) { const q = [c[0] + (p[0] - c[0]) * 1.22, c[1] + (p[1] - c[1]) * 1.26]; boulder(m, q, between(0.9, 1.7), between(0.8, 2.1), i % 2 ? ROCK : "stone #8f8778"); } else if (i < 21) { const q = [pool[i], pool[i + 1]].map(([x, n]) => [c[0] + (x - c[0]) * 1.12, c[1] + (n - c[1]) * 1.12]); m.wall("glass #7fa7a8", q, 0.06, 1.3); m.wall(KERB, q, 0.3, 0.25); } });
}
/** The baboons' rock behind its moat, under a tall cream wall. */
function baboons(m) {
  for (const [x, n, r, h] of [[1036, 1806, 3.6, 3.4], [1032.5, 1810.5, 3.4, 2.9], [1029.5, 1815, 2.8, 2.3], [1039.5, 1802.5, 2.4, 2.6], [1033, 1804, 1.8, 1.2]]) crag(m, [x, n], r, h, 5, "stone #b39a74");
  m.wall("plaster #dccb9d", [[1044, 1802], [1027.6, 1823]], 0.45, 4.6, "plaster #c8b88d"); climbing(m, [1028, 1809.5], 1.5);
  for (const [a, b, h] of [[[1033, 1811], [1034.5, 1813], 5], [[1034.5, 1813], [1036, 1816], 6]]) m.s.bar("paint #8a7257", [a[0], m.low(...a) + 2, -a[1]], [b[0], m.low(...b) + h, -b[1]], 0.26);
}
/** The brown bears' run beside aleja Solidarności: a moat around rocks, below the pavement. */
function bears() {
  const m = P.model([1313, 1473]), B = D.bears, pond = left(pairs(B.water)), rock = left(pairs(B.rock));
  m.drape(KERB, grow(pond, 0.5), 0.03); m.drape(WATER, pond, 0.05); m.block("stone #b29f82", rock, m.low(1313, 1470) - 0.6, m.low(1313, 1470) + 0.75, "stone #bfac8f");
  m.drape(MEADOW, left(pairs(B.wood)), 0.06);
  for (const w of B.walls.slice(0, 3)) m.wall("concrete #b5a68c", pairs(w), 0.35, 0.8, KERB);
  for (const f of B.fences) m.fence(IRON, pairs(f), 1.2, [0.12, 0.45, 0.8, 1.15]);
  // Terraces of rough concrete, one step above another.
  const base = m.low(1313, 1470) + 0.75, TAN = "stone #bcae95", on = { ...m, low: () => base };
  for (const [w, y] of [[1.6, 0.35], [2.9, 0.7]]) { const r = grow(rock, -w); m.block("stone #b3a58d", r.filter((p) => p[0] < 1311), base, base + y, TAN); m.block("stone #b3a58d", r.filter((p) => p[0] > 1320), base, base + y * 0.9, TAN); }
  // The rounded rocks with the spring, stacked from smooth stones, and lower ones around them.
  for (const [x, n, r, h] of [[1325, 1479.5, 1.7, 3.8], [1323.4, 1478.4, 1.5, 3.4], [1326.6, 1480.4, 1.5, 3], [1322, 1477.2, 1.3, 2.5], [1324.2, 1476.9, 1.6, 1.8], [1327.8, 1479, 1.4, 1.6], [1320.8, 1476, 1.1, 1.4]]) for (let i = 0; i < 4; i++) boulder({ ...m, low: () => base + (h * i) / 4 - 0.2 }, [x + between(-0.2, 0.2), n + between(-0.2, 0.2)], r * (1.05 - i * 0.13), (h / 4) * 1.35, TAN);
  for (let i = 0, k = 0; i < 90 && k < 18; i++) { const p = [between(1289, 1334), between(1454, 1484)]; if (inRing(p, grow(rock, -1))) { k++; boulder(on, p, between(0.4, 1), between(0.6, 1.1), TAN); } }
  // The water that runs from the highest rock into the moat.
  m.s.quad("glass #a9c4c6", [1325.4, base + 3, -1481.4], [1326.5, base + 3, -1481.6], [1327.2, m.low(1327, 1483.5), -1484.2], [1326, m.low(1327, 1483.5), -1484]);
  return m;
}

/** The statue of a hippo by the hippo house, on a low plinth. */
function hippo(m) {
  const [x, n] = [471.06, 2277.52], y = m.low(x, n), DARK = "stone #8d877c";
  m.k.turned("stone #b9b0a0", x, n, [[1.7, y - 0.2], [1.7, y + 0.35], [1.5, y + 0.4]], 16);
  const at = (u, h, v) => [x + u * 0.8 + v * 0.6, y + 0.4 + h, -(n + u * 0.6 - v * 0.8)], bar = (a, b, w) => m.s.bar(DARK, at(...a), at(...b), w);
  for (const [u, h, v, r, t] of [[0, 0.45, 0, 0.62, 0.8], [0.45, 0.45, 0, 0.58, 0.72], [-0.45, 0.45, 0, 0.56, 0.72], [1.1, 0.5, 0, 0.4, 0.55], [1.45, 0.42, 0, 0.36, 0.42]]) { const p = at(u, h, v); boulder({ ...m, low: () => p[1] - 0.2 }, [p[0], -p[2]], r, t, DARK); }
  for (const u of [-0.55, 0.5]) for (const v of [-0.32, 0.32]) bar([u, 0, v], [u, 0.7, v], 0.26); for (const v of [-0.2, 0.2]) bar([0.95, 0.95, v], [0.95, 1.12, v], 0.1);
}
const SELF = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/zoo.mjs", NOTES = "Outlines of paths, water, enclosures, walls, benches and rocks are from OpenStreetMap in December 2026. The widths of paths and the bare ground are read from GUGiK's open aerial photo. The height of fences, the stones, trunks, climbing frames and plants are estimated from openly licensed photos on Wikimedia Commons. The penguins' run is only at its place, with an estimated shape. Animals are left out, because they move.";
const basin = (m, x, n, r) => { const y = m.low(x, n); m.k.turned("stone #b9b0a0", x, n, [[r, y - 0.2], [r, y + 0.45], [r - 0.3, y + 0.45], [r - 0.3, y + 0.1]], 16); };
/** What is seen from far away: grass, bare ground, water and the widest paths, about a meter above the map's own ground, because the light shape is simplified by up to 0.6 m. */
function carpet(m, lo, hi) {
  const zone = (r) => cut(cut(r, ([, y]) => y - lo), ([, y]) => hi - y), thin = (r, d) => r.filter((p, i) => !i || i % d === 0), size = (r) => abs(turning(r)) / 2;
  m.drape("plain #7d9a55", left(zone(ZOO)), 0.9);
  for (const e of ENCLOSURES) { const r = zone(e.ring); if (r.length > 2 && size(r) > 500 && e.bare > 0.2) m.drape(e.bare > 0.36 ? "plain #cdbf9f" : "plain #b3a58b", left(r), 1.15); }
  for (const w of WATERS) { const r = zone(thin(w.ring, w.ring.length > 40 ? 2 : 1)); if (r.length > 2 && size(r) > 120) m.drape("plain #3f6672", left(r), 1.35); }
  for (const p of PATHS) if (p.w >= 4) for (let i = 0; i + 1 < p.line.length; i++) { const c = middle([p.line[i], p.line[i + 1]]); if (c[1] >= lo && c[1] < hi) m.strip("plain #b3afa8", [p.line[i], p.line[i + 1]], p.w, 1.15); }
}
const ALL = {
  "warsaw-zoo-south": { name: "Warsaw Zoo, south", lo: 1500, hi: 1862, spot: [901, 1738], more: (m) => { roses(m); gate(m); shrubs(m, BUSHES); shores(m); baboons(m); }, light: (m) => { basin(m, ...middle(WATERS.find((w) => w.id === "w315963167").ring), 3); carpet(m, 1500, 1862); } },
  "warsaw-zoo-middle": { name: "Warsaw Zoo, middle", lo: 1862, hi: 2095, spot: [790, 1975], more: (m) => gate(m), light: (m) => { basin(m, 722.5, 2015, 8); carpet(m, 1862, 2095); } },
  "warsaw-zoo-north": { name: "Warsaw Zoo, north", lo: 2095, hi: 2700, spot: [590, 2290], more: (m) => { gate(m); hippo(m); }, light: (m) => { basin(m, 471, 2277.5, 1); carpet(m, 2095, 2700); } },
};
ALL["warsaw-zoo-bears"] = { name: "Warsaw Zoo, brown bears", spot: [1313, 1473], draw: bears, more: () => {}, light: (m) => basin(m, 1322, 1478, 1.5) };
const chosen = process.argv.slice(2), wanted = (id) => !chosen.length || chosen.includes(id), json = (f) => read(`${folder}${f}`), place = json("place.json");
const saveFacts = (facts) => writeFileSync(`${folder}facts.json`, `{\n${Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
for (const [id, o] of Object.entries(ALL)) {
  if (!wanted(id)) continue;
  const m = o.draw ? o.draw() : ground(o.lo, o.hi, o.spot); m.spot = o.spot; o.more(m);
  const light = P.model(o.spot); o.light(light);
  const s = m.soup(), { corners, faces } = await lightShape(light.soup()), building = "w5200311";
  const made = { id, name: "Warsaw Zoo", building, by: "pablo-mano", at: m.at, source: SELF, license: "ODbL-1.0", near: true, partly: true, replaces: [], notes: NOTES, corners, faces };
  const scene = json("scene.json"), outlines = outlinesOf(scene); if (!outlines.has(building)) outlines.set(building, []);
  const bad = checkModel(made, `${id}.json`, { center: place.center, reach: scene.reach, outlines }); if (bad.length) throw new Error(bad.join("\n"));
  const { full, small, faces: count, smallFaces } = await packNear(s, await sheetOf([]));
  writeFileSync(`${folder}near/${id}.bin`, full); writeFileSync(`${folder}near/${id}-small.bin`, small); saveModel(folder, made);
  writeFileSync(`${folder}scene.json`, JSON.stringify(addToScene(scene, made, place.center)));
  const facts = json("facts.json"); if (!facts[building]) { facts[building] = { name: "Miejski Ogród Zoologiczny w Warszawie" }; saveFacts(facts); }
  console.log(`${o.name}: ${s.kind.length} triangles drawn, ${count} kept, ${Math.round(full.length / 1024)} KB, on a phone ${smallFaces} and ${Math.round(small.length / 1024)} KB`);
}
if (wanted("buildings")) {
  mkdirSync(`${folder}buildings`, { recursive: true });
  const drawn = outlinesOf(json("scene.json")); let n = 0, parts = 0;
  for (const b of buildings(D, P.spot, Object.fromEntries(json("scene.json").buildings.map((v) => [v[0], v[1] / 2])))) { if (!drawn.has(b.id)) continue; writeFileSync(`${folder}buildings/${b.id}.json`, `${JSON.stringify(b).replace(/,"sections":\[/, ',\n"sections":[\n').replace(/\},\{"outline"/g, '},\n{"outline"')}\n`); n++; parts += b.sections.length; }
  console.log(`${n} buildings, ${parts} sections`);
}
if (wanted("trees") && D.real) {
  const POND = left(pairs(D.bears.water)), file = `${folder}trees.bin`, b = readFileSync(file), list = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), kept = [];
  for (let i = 0; i < list.length; i += 3) if (![ZOO, POND].some((r) => inRing([list[i] / 2, list[i + 1] / 2], r))) kept.push(list[i], list[i + 1], list[i + 2]);
  const real = D.real.flatMap(([x, y, h]) => [Math.round(x * 2), Math.round(y * 2), Math.round(h * 10)]);
  writeFileSync(file, Buffer.from(Int16Array.from([...real, ...kept]).buffer));
  console.log(`Trees: ${real.length / 3} in the zoo, ${kept.length / 3} elsewhere`);
}
