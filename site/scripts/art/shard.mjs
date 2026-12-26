// The Shard in London, drawn in code and put on the map.
// The plan, the way the glass leans and everything at street level come from Boris Bikes (MIT), the model that was here before.
// New are the floors and panes, the pointed tips and the open top. The tips of the glass are measured from openly licensed photos and checked
// with the Environment Agency's laser scan of 2020, which also gives the roofs of the low wing and the top floor of the spire.
// Run with: node site/scripts/art/shard.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { build } from "esbuild";
import sharp from "sharp";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { masonry } from "./masonry.mjs";
import { cross, dot, mix, plus, sub, unit } from "./tools.mjs";

const { ceil, floor, hypot, max, min } = Math;
// Meters: east, up from the street, south. Every face leans toward one point in the sky.
const C = [0.5, 2], APEX = 345, FLOOR = 3.65, HEM = 2 * FLOOR, FREE = 0.8, DECK = 67 * FLOOR, LAST = 78 * FLOOR, PANE = 1.5;
/** Each sheet of glass: its two corners on the street, clockwise from above, the height of its top at each corner, its foot, and how far it slides past its neighbors on the way up. */
const FACES = [
  { id: "w", a: [-34.6, 12.8], b: [-24.9, -9], top: [222, 251], foot: HEM, wing: [0.5, 0] },
  { id: "nw", a: [-26.2, -12.2], b: [-3.2, -32.4], top: [286, 304.5], foot: HEM, wing: [1.1, 1] },
  { id: "n", a: [-1.7, -32.5], b: [16.4, -23.1], top: [223.5, 213], foot: HEM, wing: [0, 0.3] },
  { id: "ne", a: [17, -18.7], b: [32.1, -5.1], top: [287, 306], foot: 0, wing: [0.9, 1.1] },
  { id: "e", a: [32.3, 1.6], b: [22.1, 26.9], top: [263, 287], foot: 0, wing: [1, 0.9] },
  { id: "s", a: [19.7, 29.4], b: [4.4, 39.2], top: [251, 236], foot: HEM, wing: [0.3, 0] },
  { id: "sw", a: [2.4, 39.4], b: [-16.1, 27.1], top: [290, 304], foot: HEM, wing: [1.3, 0.1] },
  { id: "sw2", a: [-17.4, 25.7], b: [-34.7, 14.6], top: [235, 222], foot: HEM, wing: [0, 0.4] },
];
const TALL = FACES.filter((f) => max(...f.top) > 260);
const GLASS = ["glass #a3b6c1", "glass #9aafbc"], BLIND = "glass #c3cfd5", DIM = "glass #869dab", SLOT = "glass #4d5c64", LINE = "metal #c3ccd1", EDGE = "paint #dfe6ea", STEEL = "paint #b4bdc2", DARK = "metal #7d878c", ROOF = "concrete #83878a", LIGHT = "lamp #e8eef2", SIGNAL = "lamp #d4180f";

const k = masonry(), { s } = k;
let seed = 306;
const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- Open glass ----------
// Glass with nothing behind it is a picture of its frame, four panes wide and two floors high. Its panes are clear up close and a thin veil from far away.
const cells = [4, 2], px = [256, 312], frame = Buffer.alloc(px[0] * px[1] * 4);
for (let y = 0; y < px[1]; y++) for (let x = 0; x < px[0]; x++) {
  const [w, h] = [px[0] / cells[0], px[1] / cells[1]], bar = min(x % w, w - 1 - (x % w)) < 2 || min(y % h, h - 1 - (y % h)) < 5;
  frame.set(bar ? [214, 222, 227, 255] : [190, 207, 217, 90], (y * px[0] + x) * 4);
}
const framePng = await sharp(frame, { raw: { width: px[0], height: px[1], channels: 4 } }).png().toBuffer();
// The top is lit after dark. The strips along the edges aren't.
const crown = k.addPicture(framePng, "glass"), strip = k.addPicture(framePng, "glass", false);
const pictures = k.pictures;

// ---------- The eight sheets ----------
/** The part of a flat shape where `inside` isn't negative. */
const cut = (ring, inside) => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], m = inside(p), n = inside(q); return [...(m >= 0 ? [p] : []), ...(m * n < 0 ? [[mix(p[0], q[0], m / (m - n)), mix(p[1], q[1], m / (m - n))]] : [])]; });
const box = (ring, x0, x1, y0, y1) => [([x]) => x - x0, ([x]) => x1 - x, ([, y]) => y - y0, ([, y]) => y1 - y].reduce(cut, ring);
function sheet({ a, b, top, foot = 0, wing = [0, 0], from = C, apex = APEX }) {
  const len = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  // Spots are along the sheet and up, so upright frames stay upright.
  const side = (p, y) => (p[0] - from[0]) * t[0] * (1 - y / apex) + (p[1] - from[1]) * t[1] * (1 - y / apex), left = (y) => side(a, y) - (wing[0] * y) / top[0], right = (y) => side(b, y) + (wing[1] * y) / top[1];
  let out = [t[1], -t[0]], far = (a[0] - from[0]) * out[0] + (a[1] - from[1]) * out[1];
  if (far < 0) { out = [-out[0], -out[1]]; far = -far; }
  const n = unit([out[0], far / apex, out[1]]), at = ([x, y], proud = 0) => { const d = far * (1 - y / apex); return [from[0] + out[0] * d + t[0] * x + n[0] * proud, y + n[1] * proud, from[1] + out[1] * d + t[1] * x + n[2] * proud]; };
  const ring = [[left(foot), foot], [right(foot), foot], [right(top[1]), top[1]], [left(top[0]), top[0]]];
  const facing = (p) => { const m = cross(sub(p[1], p[0]), sub(p[2], p[0])); return dot(m, n) < 0; };
  const poly = (m, r, proud = 0) => { let p = r.map((q) => at(q, proud)); if (p.length < 3) return; if (facing(p)) p = p.reverse(); for (let i = 1; i + 1 < p.length; i++) if (hypot(...cross(sub(p[i], p[0]), sub(p[i + 1], p[0]))) > 1e-4) s.tri(m, p[0], p[i], p[i + 1]); };
  /** Open glass, as a picture. */
  const open = (which, r) => { if (r.length < 3) return; const flip = facing(r.map((q) => at(q))), q = flip ? [...r].reverse() : r; for (let i = 1; i + 1 < q.length; i++) for (const e of [q[0], q[i], q[i + 1]]) { pictures[which].position.push(...at(e)); pictures[which].uv.push(e[0] / PANE / cells[0], -e[1] / FLOOR / cells[1]); } };
  /** Where a height is on the sheet, from its left edge to its right one. */
  const level = (y) => { const r = box(ring, -99, 99, y - 0.01, y + 0.01); return r.length ? [min(...r.map((q) => q[0])), max(...r.map((q) => q[0]))] : null; };
  /** Everything a glass wall has: panes, a line at every floor and the uprights between them. `solid` is the part with rooms behind it. */
  const wall = (solid, tone) => {
    const [y0, y1] = [min(...solid.map((q) => q[1])), max(...solid.map((q) => q[1]))], [x0, x1] = [min(...solid.map((q) => q[0])), max(...solid.map((q) => q[0]))];
    for (let i = floor(y0 / FLOOR + 0.01); i * FLOOR < y1; i++) {
      const lo = i * FLOOR, hi = lo + FLOOR;
      // One piece for each floor, because the far shape keeps only the colors that most pieces have.
      poly(tone, box(solid, -99, 99, lo, hi));
      // Blinds are drawn, or a room is dark, in runs of a few panes.
      for (let j = floor(x0 / PANE); j * PANE < x1; j++) if (chance() < 0.09) { const run = 1 + floor(chance() * 4), blind = chance() < 0.55; poly(blind ? BLIND : DIM, box(solid, j * PANE, (j + run) * PANE, lo + (blind && chance() < 0.5 ? 1.4 : 0), hi), 0.02); j += run; }
      poly(LINE, box(solid, -99, 99, lo - 0.13, lo + 0.13), 0.1);
    }
    for (let j = ceil(x0 / PANE); j * PANE < x1; j++) poly(LINE, box(solid, j * PANE - 0.045, j * PANE + 0.045, y0, y1), 0.06);
  };
  return { at, ring, poly, open, wall, left, right, level, t, n, out };
}
const sheets = FACES.map((f, i) => {
  const w = sheet(f), high = max(...f.top) > 260 ? LAST : max(...f.top) - 2 * FLOOR;
  // The last strip at each edge stands free of the building, and so does everything above the last floor.
  const inner = [([x, y]) => x - w.left(y) - FREE, ([x, y]) => w.right(y) - x - FREE].reduce(cut, w.ring), solid = cut(inner, ([, y]) => high - y);
  w.wall(solid, GLASS[i % 2]);
  w.open(crown, cut(w.ring, ([, y]) => y - high));
  for (let y = 0; y < high; y += 60) for (const edge of [([x, z]) => w.left(z) + FREE - x, ([x, z]) => x - w.right(z) + FREE]) w.open(strip, box(cut(w.ring, edge), -99, 99, y, min(y + 60, high)));
  // Bright rails run up both edges and along the slanting top.
  w.ring.forEach((p, j) => { const q = w.ring[(j + 1) % 4]; s.bar(EDGE, w.at(p), w.at(q), j ? 0.24 : 0.4); });
  return { ...f, ...w };
});

// ---------- Behind the glass ----------
const lean = ([x, z], y, k = 1) => [C[0] + (x - C[0]) * k * (1 - y / APEX), y, C[1] + (z - C[1]) * k * (1 - y / APEX)];
{
  // The building itself stands a little behind its glass, and shows in the slots between the sheets.
  const corner = (f, p, y) => { const q = lean(p, y), d = 0.5 + 1.9 * (1 - y / APEX); return [q[0] - f.out[0] * d, y, q[2] - f.out[1] * d]; };
  const ring = (y) => sheets.flatMap((f) => [corner(f, f.a, y), corner(f, f.b, y)]).reverse();
  s.skin(SLOT, [ring(HEM), ring(DECK)]); s.skin(ROOF, [ring(HEM - 0.3), ring(HEM)], { base: true });
  // Two sheets reach the street, with the slots beside them.
  const low = sheets.filter((f) => !f.foot).flatMap((f) => [f.a, f.b].map((p) => [f, p])), at = (i, y) => corner(...low[i], y);
  for (const i of [0, 1, 2]) s.quad(SLOT, at(i + 1, 0), at(i, 0), at(i, HEM), at(i + 1, HEM));
  // A ledge at every floor makes each slot a ladder.
  for (let i = 3; i < 67; i++) sheets.forEach((f, j) => { const g = sheets[(j + 1) % 8], y = i * FLOOR; s.bar(DARK, plus(corner(f, f.b, y), [f.out[0], 0, f.out[1]], 0.2), plus(corner(g, g.a, y), [g.out[0], 0, g.out[1]], 0.2), 0.4, 0.3); });
}
{
  // The top is bare steel: floors, leaning columns, braces and a core.
  const posts = TALL.flatMap((f) => [f.a, f.b]), spot = (i, y) => lean(posts[i % 8], y, 0.8), tops = TALL.flatMap((f) => f.top);
  for (let i = 0; i < 8; i++) s.bar(STEEL, spot(i, DECK), spot(i, min(tops[i] - 3, LAST + 9)), 0.4);
  for (let n = 0; n <= 11; n++) {
    const y = DECK + n * FLOOR, ring = (h, grow = 0.84) => posts.map((p) => lean(p, h, grow)).reverse();
    s.skin(STEEL, [ring(y - 0.35), ring(y)], { base: true });
    if (n === 11) break;
    for (let i = n % 2; i < 8; i += 2) s.bar(DARK, spot(i, y), spot(i + 1, y + FLOOR), 0.18);
    for (let i = 0; i < 8; i++) { s.bar(EDGE, plus(spot(i, y), [0, 1.1, 0]), plus(spot(i + 1, y), [0, 1.1, 0]), 0.07); if (n % 2 && i % 2 === 0) s.bar(LIGHT, plus(spot(i, y), [0, FLOOR - 0.5, 0]), plus(spot(i + 1, y), [0, FLOOR - 0.5, 0]), 0.12); }
  }
  const wide = (y) => 3 * (1 - (y - DECK) / 110), core = (y) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => [C[0] + x * wide(y) * 0.6, y, C[1] + z * wide(y) * 0.6]);
  s.skin(DARK, [core(DECK), core(LAST + 5)]);
  // Arms hold the free glass at every floor.
  for (const f of sheets) if (TALL.some((q) => q.id === f.id)) for (let y = DECK + FLOOR; y < max(...f.top) - 2; y += FLOOR) { const l = f.level(y); if (!l) continue; for (const q of [0.25, 0.75]) { const p = f.at([mix(...l, q), y]); s.bar(DARK, p, y <= LAST ? [mix(p[0], C[0], 0.25), y, mix(p[2], C[1], 0.25)] : plus(p, [f.out[0], 0, f.out[1]], -0.7), 0.14); } }
  for (const f of sheets) if (max(...f.top) > 300) { const e = f.top[1] > f.top[0] ? 2 : 3, p = f.at(f.ring[e], -0.3); s.box(SIGNAL, p[0], p[2], 0.35, 0.35, p[1] - 1.6, p[1] - 1.2); }
}

// ---------- The low wing ----------
// Two blocks on the station side. Their roofs reach back to the tower, which leans away from them.
const PACKS = [
  { ring: [[20.3, 29], [35.8, 42.3], [26.8, 61.5], [3.2, 40]], back: [[14, 24], [2, 30]], glass: [[0, 71, 71], [1, 71, 71], [2, 71, 71]], roof: 69.2, from: [20, 42], foot: [0, 0, HEM] },
  { ring: [[29.5, 8.4], [38.7, 15.7], [26.6, 31.3], [21.7, 27.7]], back: [[14, 24], [18, 6]], glass: [[0, 74.6, 74.6], [1, 74.6, 74.6], [2, 74.6, 74.6]], roof: 73, from: [27, 21], foot: [0, 0, 0] },
];
for (const { ring, back, glass, roof, from, foot } of PACKS) {
  const apex = 70 / 0.075, at = (p, y) => [from[0] + (p[0] - from[0]) * 0.965 * (1 - y / apex), y, from[1] + (p[1] - from[1]) * 0.965 * (1 - y / apex)], body = [...ring, ...back].reverse();
  s.skin(SLOT, [body.map((p) => at(p, HEM)), body.map((p) => at(p, roof))], { cap: false }); s.skin(ROOF, [body.map((p) => at(p, roof - 0.1)), body.map((p) => at(p, roof))]);
  glass.forEach(([i, ...top], j) => {
    const a = ring[i], b = ring[i + 1], w = sheet({ a, b, top, foot: foot[j], from, apex }), solid = [([x, y]) => x - w.left(y) - 0.5, ([x, y]) => w.right(y) - x - 0.5].reduce(cut, w.ring);
    w.wall(solid, GLASS[(i + 1) % 2]);
    if (!foot[j]) { const [p, q] = [at(a, 0), at(b, 0)]; s.quad(SLOT, q, p, at(a, HEM), at(b, HEM)); }
    solid.forEach((p, n) => s.bar(EDGE, w.at(p), w.at(solid[(n + 1) % solid.length]), 0.24));
  });
  // Machinery on the roof.
  const big = roof < 70, [w, d] = big ? [13, 7] : [7, 4], set = masonry();
  set.s.box(DARK, 0, 0, w, d, roof, roof + 1.6); for (let i = 0; i < 3; i++) set.s.box("metal #4a5054", (i - 1) * w * 0.3, 0, w * 0.2, w * 0.2, roof + 1.6, roof + 1.9);
  set.s.turn(big ? -42 : 32);
  for (const [m, p] of set.s.sets) for (let i = 0; i < p.length; i += 9) s.tri(m, ...[0, 3, 6].map((q) => [p[i + q] + from[0], p[i + q + 1], p[i + q + 2] + from[1]]));
}

// ---------- Street level ----------
// The lobby, doors, columns and canopies are the ones from the model before this one, read from the project's own history.
{
  const old = gunzipSync(execFileSync("git", ["show", "94f57fe874355f8c80822cad32b5efd015f76a42:places/gb/london/near/shard.bin"], { maxBuffer: 1e7 }));
  const { outputFiles: [code] } = await build({ entryPoints: ["packages/opencities/src/engine/near.ts"], bundle: true, format: "esm", platform: "node", write: false });
  const { readNear } = await import(`data:text/javascript;base64,${Buffer.from(code.contents).toString("base64")}`), { head, index, place, color, picture, image } = readNear(old.buffer.slice(old.byteOffset, old.byteOffset + old.length));
  // What the sheets above draw anew.
  const again = ["dfe6ea", "8d9aa2", "aab4b9", "c2cacd", "b4bcc0", "9aa5ab", "87939a"], NAMES = ["ashlar", "stone", "brick", "slate", "paint", "metal", "gold", "dull", "glass", "lamp"], signs = new Map(), few = ["6f7577", "e9eae6", "b4bdc2", "7d878c", "54595a", "ffe9c6", "8a979d", "8f8e89", "d9dad6"], rgb = (h) => [0, 2, 4].map((j) => parseInt(h.slice(j, j + 2), 16));
  // The nearest of a few colors, for the same reason.
  const near = (h) => few.reduce((b, f) => (hypot(...sub(rgb(f), rgb(h))) < hypot(...sub(rgb(b), rgb(h))) ? f : b));
  for (let i = 0; i < index.length; i += 3) {
    const v = [...index.subarray(i, i + 3)], p = v.map((c) => [0, 1, 2].map((j) => place[c * 4 + j] * head.step + head.low[j])), kind = place[v[0] * 4 + 3], hue = [...color.subarray(v[0] * 4, v[0] * 4 + 3)].map((c) => c.toString(16).padStart(2, "0")).join("");
    if (max(...p.map((q) => q[1])) > 9.2 || again.includes(hue)) continue;
    if ((kind & 15) < 10) { if (kind !== 8 || hue === "8a979d") s.tri(`${NAMES[kind]} #${near(hue)}`, ...p); continue; }
    if (!signs.has(kind >> 4)) {
      const { width, height } = await sharp(image).metadata(), [x, y, w, h] = head.spots[kind >> 4];
      signs.set(kind >> 4, k.addPicture(await sharp(image).extract({ left: Math.round(x * width), top: Math.round(y * height), width: Math.round(w * width) - 1, height: Math.round(h * height) - 1 }).png().toBuffer(), "metal"));
    }
    pictures[signs.get(kind >> 4)].position.push(...p.flat()); pictures[signs.get(kind >> 4)].uv.push(...v.flatMap((c) => [0, 1].map((j) => (picture[c * 2 + j] / 65535) * 32)));
  }
}
const file = join(mkdtempSync(join(tmpdir(), "shard-")), "shard.glb");
writeFileSync(file, k.save());
// The command names a model after its landmark, and this one keeps the short id it had.
await addLandmark("places/gb/london", file, {
  id: "shard", building: "w31110737", name: "The Shard", by: "altanapps", at: [51.5045, -0.0865], license: "MIT", source: "https://github.com/terminum-labs/boris-bikes/blob/main/src/models/shard.js",
  notes: "Plan and street level from Boris Bikes. Floors, panes, pointed tips and the open top were added from openly licensed photos and the Environment Agency's laser scan of 2020. Heights count from the street, where the highest tip is 306 m up. Most tips are read from photos to within a few meters. The two on the southwest side, and the heights where their edges end, are estimated. Panes and floors have their typical size, not their exact number.",
}, console.log);
