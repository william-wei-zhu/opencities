// The Burj Khalifa: three wings of glass with steel fins, which step back one after another up to the spire.
// The outline and height of every step come from OpenStreetMap, in burj-khalifa-tiers.json: a height, then [east, north] corners in meters.
// Run with: node site/scripts/art/burj-khalifa.mjs
import { readFileSync } from "node:fs";
import { circle, drawing, mix, poking, save, walk, within } from "./dubai-shapes.mjs";

const { max, min, round, floor } = Math;
const GLASS = "#b4c6d4", STEEL = "#ffffff", BAND = "#59636b", RIM = "#e3e8ea", DECK = "#a9b0b3", STONE = "#d9d0c0";
const tiers = JSON.parse(readFileSync(new URL("./burj-khalifa-tiers.json", import.meta.url), "utf8")).map(([top, flat]) => ({ top, ring: Array.from({ length: flat.length / 2 }, (_, k) => [flat[2 * k], -flat[2 * k + 1]]) }));
const same = (a, b) => Math.abs(a - b) < 0.01;
/** The stretches of an outline, as [from, to] along it, where no other step stands up to the height `h`. */
function open(t, h = t.top) {
  const w = walk(t.ring), near = tiers.filter((o) => o !== t && o.top >= h - 0.01), free = (s) => { const { p, n } = w.at(s); return ![0.35, 0.8].some((by) => { const q = [p[0] + n[0] * by, p[1] + n[1] * by]; return near.some((o) => within(q, o.ring)); }); }, spans = []; let from = null;
  for (let s = 0; s <= w.long; s += 0.2) { const on = s < w.long - 0.1 && free(s); if (on && from === null) from = s; if (!on && from !== null) { if (s - from > 0.9) spans.push([from + 0.04, s - 0.04]); from = null; } }
  return spans;
}
// The floors with machines, two at a time, behind dark grilles. Each lies just under one of the steps.
const MACHINES = [[62.5, 68.8], [149, 158.4], [259.5, 268.6], [394.5, 403.6], [509.5, 518.6], [582, 590]];

// With a bearing of 90, u is east, and v is south.
const d = drawing([25.19716, 55.27412], 90, [RIM, "#dfe5e9"]), { put, disc } = d;
const comb = (t, spans, low, high, gap, out, color, look) => {
  for (const [a, b] of spans) {
    const many = max(1, round((b - a) / gap)), fins = Array.from({ length: many + 1 }, (_, k) => { const s = mix(a + 0.2, b - 0.2, k / many); return [s - 0.14, s + 0.14]; });
    for (let k = 0; k < fins.length - 1; k += 40) { const own = fins.slice(k, k + 41); const whole = b - a > walk(t.ring).long * 0.6; put(whole ? poking(t.ring, own, out, 0.35) : poking(t.ring, own, out, 0.35, own[0][0], own.at(-1)[1]), low, high, color, look); }
  }
};
for (const t of tiers.filter((x) => x.top > 15)) {
  const slim = t.top > 600, tube = t.top > 725, low = t.top > 700 ? 600 : 0, spans = open(t);
  put(t.ring, low, t.top, tube ? "#d5dde2" : GLASS, { windows: tube ? "none" : "glass", roofColor: DECK });
  // Fins from one step or machine floor to the next, wherever the wall is in the open. They look like glass, so the simple version for far away, which closes the gaps between them, still does.
  const cuts = [...new Set([low, t.top - 0.9, ...MACHINES.flat(), ...tiers.map((o) => o.top)])].filter((h) => h >= low && h <= t.top - 0.9).sort((a, b) => a - b), runs = [];
  for (let k = 0; k < cuts.length - 1; k++) { const [a, b] = [cuts[k], cuts[k + 1]], own = open(t, b), dark = MACHINES.some(([p, q]) => a >= p - 0.01 && b <= q + 0.01), last = runs.at(-1); if (!own.length || b <= 15) continue; if (last && last.dark === dark && last.high === a && last.own.length === own.length && last.own.every((x, i) => same(x[0], own[i][0]) && same(x[1], own[i][1]))) last.high = b; else runs.push({ low: a, high: b, own, dark }); }
  for (const r of runs) {
    if (r.high - r.low < 1) continue;
    if (r.dark) { put(poking(t.ring, r.own, 0.24, 0.35), r.low, r.high, BAND); comb(t, r.own, r.low + 0.4, r.high - 0.4, 2.6, 0.46, "#87919a"); }
    else comb(t, r.own, r.low, r.high, slim ? 1.5 : 1.85, slim ? 0.28 : 0.42, STEEL, { windows: tube ? "none" : "glass" });
  }
  if (!spans.length) continue;
  // A terrace with a bright rim, and a rail above it.
  put(poking(t.ring, spans, 0.6, 0.35), t.top - 1.1, t.top + 0.15, RIM, { roofColor: DECK });
  if (!slim) { const w = walk(t.ring); for (const [a, b] of spans) for (let s = a; s < b - 1; s += 4) { const p = w.at(s + 0.05), q = w.at(min(b, s + 4) - 0.05), at = ({ p: x, n }, o) => [x[0] + n[0] * o, x[1] + n[1] * o]; put([at(p, 0.2), at(p, 0.42), at(q, 0.42), at(q, 0.2)], t.top + 0.15, t.top + 1.5, RIM); } }
}

// The spire: tubes of steel, each slimmer than the one below, then a mast.
const [SU, SV] = [3.4, -6.3];
for (const [low, high, r] of [[690, 746, 3.1], [746, 766, 2.55], [766, 782, 2], [782, 797, 1.45], [797, 810, 0.95]]) { disc(SU, SV, r, low, high, "#dfe5e9", {}, 14); disc(SU, SV, r + 0.22, high - 1.1, high, RIM, {}, 14); for (let h = low + 5; h < high - 3; h += 5) disc(SU, SV, r + 0.09, h, h + 0.35, RIM, {}, 14); }
put(circle(SU, SV, 0.62, 8), 810, 828, RIM, { roof: "pointed", roofHeight: 9 });

// The foot: stone and glass terraces that step down, and a hall with a tall glass front at the end of each wing.
for (const t of tiers.filter((x) => x.top === 15)) {
  put(t.ring, 0, 13.6, "#93a7b0", { windows: "glass", roofColor: DECK });
  const spans = open(t);
  for (const [h, tall, o] of [[0, 0.9, 0.5], [4.6, 0.7, 0.9], [9.1, 0.7, 0.9], [13.4, 1.2, 1.2]]) if (spans.length) put(poking(t.ring, spans, o, 0.4), h, h + tall, STONE, { roofColor: h > 13 ? "#bdb8ac" : STONE });
  const posts = spans.flatMap(([a, b]) => Array.from({ length: floor((b - a) / 5) }, (_, k) => [a + 2.5 + k * 5 - 0.3, a + 2.5 + k * 5 + 0.3]));
  for (let k = 0; k < posts.length; k += 36) put(poking(t.ring, posts.slice(k, k + 36), 0.7, 0.4), 0, 13.5, STONE);
}

save("w446646206", d.list, "The outline and height of each step up to 760 m follow OpenStreetMap, and the height of 828 m is published. The fins, the dark machine floors, the rails, the colors and the spire's tubes above 760 m are estimated from photos.", ["https://www.openstreetmap.org/way/446646206", "https://en.wikipedia.org/wiki/Burj_Khalifa", "https://www.som.com/projects/burj-khalifa/", "https://commons.wikimedia.org/wiki/File:The_Dubai_Fountain_%26_Burj_Khalifa_Pixabay.jpg", "https://commons.wikimedia.org/wiki/File:Burj_Khalifa_Image.jpg"]);
