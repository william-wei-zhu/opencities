// Two sights of Khao Yai National Park, in Thailand: the flat rock at the edge of Pha Diao Dai as a light 3D model, and the observation tower at Nong Phak Chi as sections.
// Places and outlines are from OpenStreetMap. The rock is estimated from openly licensed photos on Wikimedia Commons. No open photo shows the tower, so it is a typical cabin on posts.
// Run with: node site/scripts/art/khao-yai.mjs GITHUB_USERNAME
import { mkdirSync, writeFileSync } from "node:fs";

const by = process.argv[2], out = new URL("../../../places/th/khao-yai-national-park/buildings/", import.meta.url), TODAY = "2026-12-26";
if (!by) throw new Error("Give your GitHub username.");
const { cos, sin, PI } = Math, KY = 111320, osm = (id) => `https://www.openstreetmap.org/way/${id}`, photo = (name) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replaceAll(" ", "_"))}`;

/** Sections around a spot. `turn` is how far the building's long side is turned from east, counterclockwise in degrees. */
function draw([lat, lon], turn = 0) {
  const list = [], c = cos((turn * PI) / 180), s = sin((turn * PI) / 180), kx = KY * cos((lat * PI) / 180);
  const at = ([u, v]) => [lat + (u * s + v * c) / KY, lon + (u * c - v * s) / kx].map((n) => Math.round(n * 1e7) / 1e7);
  const add = (ring, base, top, wall, more = {}) => list.push({ outline: ring.map(at), ...(base > 0 && { base: r2(base) }), top: r2(top), windows: "none", wall, roofColor: wall, ...more });
  const d = {
    list, add,
    box: (u0, v0, u1, v1, base, top, wall, more) => add([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], base, top, wall, more),
    ring: (r, base, top, wall, { n = 8, u = 0, v = 0, off = 0, long = 1, ...more } = {}) => add(Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * 2 * PI; return [u + r * long * cos(a), v + r * sin(a)]; }), base, top, wall, more),
    /** A round body from [height, radius] pairs, in thin steps. */
    turned(pairs, wall, { step = 0.4, ...more } = {}) {
      for (let i = 0; i + 1 < pairs.length; i++) { const [a, p] = pairs[i], [b, q] = pairs[i + 1], n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) d.ring(p + ((q - p) * (k + 0.5)) / n, a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, wall, more); }
    },
  };
  return d;
}
const r2 = (n) => Math.round(n * 100) / 100;
mkdirSync(out, { recursive: true });
const save = (id, name, d, { height, ...more }) => writeFileSync(new URL(`${id}.json`, out), JSON.stringify({ id, name, by, ...(height && { facts: { height: { ...height, checked: TODAY } } }), ...more, sections: d.list }, null, 1) + "\n");

// The tower: a cabin on posts at the salt lick, with stairs at one end. Only its outline is known.
{
  const WOOD = "#7a5f49", DARK = "#5b4636", ROOF = "#6b5247", d = draw([14.4540045, 101.3596975], -10.8), FLOOR = 6;
  for (const u of [-2.4, 1.4, 5.2]) for (const v of [-2.2, 2.2]) d.box(u - 0.2, v - 0.2, u + 0.2, v + 0.2, 0, FLOOR, DARK);
  d.box(-2.9, -2.7, 5.7, 2.7, FLOOR, FLOOR + 0.3, DARK);
  // Half-high walls, with an open band to look out of.
  d.box(-2.6, -2.4, 5.4, 2.4, FLOOR + 0.3, FLOOR + 1.3, WOOD); d.box(-2.3, -2.1, 5.1, 2.1, FLOOR + 1.3, FLOOR + 2.1, "#2f2a26"); d.box(-2.6, -2.4, 5.4, 2.4, FLOOR + 2.1, FLOOR + 2.5, WOOD);
  d.box(-3.1, -2.9, 5.9, 2.9, FLOOR + 2.5, FLOOR + 4.3, ROOF, { roof: "gable", roofHeight: 1.6, ridge: "long" });
  for (let k = 0; k < 12; k++) d.box(-5.9 + k * 0.25, 0.6, -5.65 + k * 0.25, 1.8, Math.max(0, (k * FLOOR) / 12 - 0.1), ((k + 1) * FLOOR) / 12, WOOD);
  save("w1232853289", "Nong Phak Chi Observation Tower", d, { shapeSources: [osm(1232853289)], notes: "The outline is from OpenStreetMap. No openly licensed photo shows the tower itself, so its cabin on posts is a typical one, and the height of about 10 m, the open band, the stairs and the colors are all estimated." });
}
// Pha Diao Dai: a bare shelf of sandstone that ends in the air above the forest. The map marks 8 by 16 m of bare rock, and it is drawn 18 m long.
{
  const corners = [], faces = new Map(), STONE = "#968a7b", EDGE = "#7d6b59", DEEP = "#665848";
  const edge = [[-23, 5], [-19, 9], [-13, 10.5], [-8, 13.5], [-2, 14], [3, 16], [8, 14.5], [13, 15], [18, 11], [23, 6]].map(([y, x]) => [y * 0.4, x * 0.4]), back = (y) => -4 - Math.sin(y / 4);
  /** One layer of rock: its flat top, its broken edge and its back, between two heights. `grow` moves the edge out. */
  const layer = (low, high, grow, color, side) => {
    const n = corners.length, m = edge.length, put = (x, up, y) => corners.push([x, up, y].map((v) => Math.round(v * 10)));
    for (const up of [high, low]) { for (const [k, [y, x]] of edge.entries()) put(x + grow + ((k * 7) % 3) * 0.3, up + (up === high ? ((k * 5) % 4) * 0.12 : 0), y); for (const [y] of edge) put(back(y), up, y); }
    const f = (c) => { if (!faces.has(c)) faces.set(c, []); return faces.get(c); }, quad = (c, a, b, d, e) => f(c).push(n + a, n + b, n + d, n + a, n + d, n + e);
    for (let k = 0; k + 1 < m; k++) { quad(color, m + k, k, k + 1, m + k + 1); quad(side, 2 * m + k, 2 * m + k + 1, k + 1, k); quad(side, 3 * m + k + 1, 3 * m + k, m + k, m + k + 1); }
    for (const [k, flip] of [[0, false], [m - 1, true]]) { const q = [m + k, 3 * m + k, 2 * m + k, k]; quad(side, ...(flip ? q.reverse() : q)); }
  };
  layer(0, 1, -1.2, STONE, DEEP); layer(1, 1.6, -0.6, STONE, EDGE); layer(1.6, 2.6, 0, STONE, EDGE);
  const models = new URL("../models/", out); mkdirSync(models, { recursive: true });
  writeFileSync(new URL("n501833975.json", models), JSON.stringify({ id: "n501833975", name: "Pha Diao Dai", building: "n501833975", by, at: [14.365574, 101.4069502], corners: corners.flatMap((c, i) => c.map((n, k) => n - (corners[i - 1]?.[k] ?? 0))), faces: [...faces].map(([color, list]) => [color, "plain", ...list]), source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0", near: false, replaces: [], notes: `The place and rough size are from OpenStreetMap (way 1234718607). Its shape and colors are estimated from ${photo("Na Hin Lat, Pak Phli District, Nakhon Nayok, Thailand - panoramio (6).jpg")}` }) + "\n");
}
