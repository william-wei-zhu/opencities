// Draws Budapest's landmarks.
//   node site/scripts/art/budapest.mjs FOLDER [name]
// Saves a .glb file for each in FOLDER and puts it on the map. With a name, such as chain, it does only that one. Then run: npm run roads -- places/hu/budapest
// Outlines, and the heights that the map records, are from OpenStreetMap (ODbL). budapest.json holds the outlines. Everything else is estimated from openly licensed photos on Wikimedia Commons.
import fs from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { box, grow, lift, masonry, sides } from "./masonry.mjs";
import { mix, round } from "./tools.mjs";

const folder = process.argv[2]; if (!folder) { console.error("Name a folder for the models"); process.exit(1); }
const only = process.argv[3], G = JSON.parse(fs.readFileSync(new URL("budapest.json", import.meta.url))), { PI, cos, sin, hypot, abs, sign, min, max } = Math, K = 111320;
/** Latitude and longitude of a spot x meters east and y meters north of another. */
const spotFrom = ([la, lo], x, y) => [la + y / K, lo + x / (K * cos((la * PI) / 180))].map((v) => +v.toFixed(6));
const turned = (x, y, degrees) => { const a = (degrees * PI) / 180; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; };
/** An outline in its own straight axes, counterclockwise, without the corners that lie on a straight wall. */
function straight(ring, [la, lo], turn = 0) {
  const p = ring.map(([a, b]) => turned((b - lo) * K * cos((la * PI) / 180), (a - la) * K, -turn)), flat = p.filter((q, i) => { const a = p.at(i - 1), b = p[(i + 1) % p.length]; return hypot(q[0] - a[0], q[1] - a[1]) > 0.05 && abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 0.12 * hypot(b[0] - a[0], b[1] - a[1]); });
  return flat.reduce((t, a, i) => { const b = flat[(i + 1) % flat.length]; return t + a[0] * b[1] - a[1] * b[0]; }, 0) > 0 ? flat : flat.reverse();
}
async function save(k, id, name, building, at, notes, { road, replaces } = {}) {
  notes = `Drawn in code by site/scripts/art/budapest.mjs. ${notes}`;
  if (notes.length > 600) throw new Error(`${id}: the notes have ${notes.length} characters`);
  const file = `${folder}/${id}.glb`;
  fs.writeFileSync(file, k.save());
  if (!process.env.DRAW_ONLY) await addLandmark(new URL("../../../places/hu/budapest", import.meta.url).pathname, file, { id, name, building, at, road, replaces, by: "armandParser", credit: "OpenStreetMap contributors", source: `https://www.openstreetmap.org/${{ w: "way", r: "relation", n: "node" }[building[0]]}/${building.slice(1)}`, license: "ODbL-1.0", notes }, console.log);
}
/** A round lump, for statues. */
function lump(s, m, [x, y, n], [a, b, c], turn = 0, sides = 10, rows = 6) {
  s.skin(m, Array.from({ length: rows + 1 }, (_, j) => { const t = -PI / 2 + (j / rows) * PI, r = max(cos(t), 0.02); return Array.from({ length: sides }, (_, i) => { const q = (i / sides) * 2 * PI, [e, v] = turned(a * r * cos(q), c * r * sin(q), turn); return [x + e, y + b * sin(t), -(n + v)]; }); }));
}
/** A lying lion that looks along `turn`, on a spot `y` meters up. */
function lion(s, m, x, n, y, turn, z = 1) {
  const at = (e, h, v) => { const [a, b] = turned(e * z, v * z, turn); return [x + a, y + h * z, n + b]; };
  lump(s, m, at(-0.2, 0.75, 0), [1.5 * z, 0.72 * z, 0.62 * z], turn); lump(s, m, at(-1.15, 0.7, 0), [0.75 * z, 0.75 * z, 0.72 * z], turn);
  lump(s, m, at(0.95, 1.35, 0), [0.75 * z, 1 * z, 0.78 * z], turn); lump(s, m, at(1.35, 1.95, 0), [0.62 * z, 0.62 * z, 0.52 * z], turn); lump(s, m, at(1.85, 1.8, 0), [0.32 * z, 0.27 * z, 0.27 * z], turn);
  for (const v of [-0.42, 0.42]) { lump(s, m, at(1.55, 0.22, v), [0.95 * z, 0.23 * z, 0.22 * z], turn); lump(s, m, at(-0.75, 0.3, v * 1.6), [0.8 * z, 0.3 * z, 0.24 * z], turn); }
}

/** What a bridge needs whose road is `D(x)` meters high at `x` meters along it. */
function bridging(s, D) {
  const p = (x, y, m) => [x, y, -m], steps = (a, b, step) => { const n = max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)); };
  return { p, steps,
    /** A long solid along the bridge that follows the road. */
    run(mat, a, b, m0, m1, top, low, step = 9) { const rows = steps(a, b, step).map((x) => [p(x, D(x) + low, m0), p(x, D(x) + low, m1), p(x, D(x) + top, m1), p(x, D(x) + top, m0)]); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < 4; j++) s.quad(mat, rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % 4], rows[i][(j + 1) % 4]); s.quad(mat, rows[0][0], rows[0][1], rows[0][2], rows[0][3]); s.quad(mat, ...rows.at(-1).toReversed()); },
    /** A railing beside a footway. */
    fence(mat, a, b, m, step = 1.5) { const posts = steps(a, b, step); posts.forEach((q, i) => { s.bar(mat, p(q, D(q), m), p(q, D(q) + 1.05, m), i % 4 ? 0.07 : 0.15); if (i) { const o = posts[i - 1]; for (const h of [0.15, 0.6, 1.08]) s.bar(mat, p(o, D(o) + h, m), p(q, D(q) + h, m), h > 1 ? 0.14 : 0.06); } }); },
    /** A pier in the river with a rounded end up and down the stream. */
    pier(mat, trim, x, a, b, low, high) { const nose = (a, b) => [-1, 1].flatMap((e) => Array.from({ length: 9 }, (_, i) => { const q = (i / 8) * PI; return e < 0 ? [x - a * cos(q), -b - a * sin(q)] : [x + a * cos(q), b + a * sin(q)]; })); s.skin(mat, [[a * 1.12, b, low], [a, b, high - 0.7]].map(([u, v, y]) => lift(nose(u, v), y)), { cap: false }); s.skin(trim, [[a * 1.08, b, high - 0.7], [a * 1.08, b, high]].map(([u, v, y]) => lift(nose(u, v), y))); },
  };
}

/** The zero of the Danube's water gauge, from which old measurements of the bridges count, in meters over the map's zero: 94.97 m above the sea. */
const GAUGE = 1.55;

/** Parts that several of the buildings share. */
function parts(k, TRIM, GLASS) {
  const { s } = k;
  const t = {
    /** A window with a stone frame, round-headed or square. */
    win(f, u, w, y0, y1, arch = true, d = 0, frame = 0.24) { const r = w / 2, pts = (g) => arch ? [[u - r - g, y0 - g], [u + r + g, y0 - g], ...Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * PI; return [u + (r + g) * cos(a), y1 - r + (r + g) * sin(a)]; })] : [[u - r - g, y0 - g], [u + r + g, y0 - g], [u + r + g, y1 + g], [u - r - g, y1 + g]]; k.slab(TRIM, f, pts(frame), d, d + 0.12); k.slab(GLASS, f, pts(0), d, d + 0.15); if (w > 1) k.pane(TRIM, f, u - 0.05, u + 0.05, y0, y1 - (arch ? 0.05 : 0), d + 0.19); },
    /** A balustrade along a side. */
    rail(f, a, b, y, d) { k.block(TRIM, f, a, b, y, y + 0.18, d - 0.35, d); k.block(TRIM, f, a, b, y + 0.92, y + 1.12, d - 0.38, d + 0.03); k.row(TRIM, f, a, b, 0.62, 0.24, y + 0.18, y + 0.92, d - 0.28, d - 0.06); k.row(TRIM, f, a, b, 4.6, 0.7, y, y + 1.2, d - 0.42, d + 0.06); },
    column(x, n, y0, y1, r = 0.62, m = TRIM) { k.square(m, x, n, [[r * 1.35, y0], [r * 1.35, y0 + r * 1.45]]); k.turned(m, x, n, [[r * 1.2, y0 + r * 1.45], [r, y0 + r * 1.95], [r * 0.98, mix(y0, y1, 0.4)], [r * 0.84, y1 - r * 2.2], [r * 0.95, y1 - r * 1.95], [r * 1.35, y1 - 0.25]], 14); k.square(m, x, n, [[r * 1.35, y1 - 0.25], [r * 1.35, y1]]); },
    /** The side of something round, seen from outside: `a` is the direction it looks in, counterclockwise from east. */
    curve: (X, Y, r, a) => ({ at: (u, y, d = 0) => { const q = r + d; return [X + q * cos(a) - u * sin(a), y, -(Y + q * sin(a) + u * cos(a))]; } }),
    /** A dome from [radius, height] steps, with ribs. */
    dome(m, X, Y, shell, ribs, wide = 0.6, n = 48) { k.turned(m, X, Y, shell, n); for (let i = 0; i < ribs; i++) { const a = (i * 2 * PI) / ribs; for (let j = 0; j + 1 < shell.length; j++) { const [r, y] = shell[j], [q, z] = shell[j + 1]; s.bar(m, [X + (r + 0.05) * cos(a), y, -(Y + (r + 0.05) * sin(a))], [X + (q + 0.05) * cos(a), z, -(Y + (q + 0.05) * sin(a))], wide, wide * 0.4); } } },
    gable(f, half, y, high, d0 = -4, d1 = -0.4, m = TRIM) { k.slab(m, f, [[-half, y], [half, y], [0, y + high]], d0, d1); for (const e of [-1, 1]) s.bar(TRIM, f.at(e * (half + 0.4), y + 0.15, d1), f.at(0, y + high + 0.35, d1), abs(d1) + 1.6, 0.45); },
    /** A rider on horseback, looking along `turn`, with the hooves at height y. */
    rider(m, x, n, y, turn, z = 1) {
      const at = (e, h, v) => { const [a, b] = turned(e * z, v * z, turn); return [x + a, y + h * z, n + b]; }, bar = (a, b, w) => { const [p, q] = [at(...a), at(...b)]; s.bar(m, [p[0], p[1], -p[2]], [q[0], q[1], -q[2]], w * z); };
      lump(s, m, at(0, 2.6, 0), [1.7 * z, 0.8 * z, 0.65 * z], turn); lump(s, m, at(1.75, 3.8, 0), [0.55 * z, 1.1 * z, 0.36 * z], turn); lump(s, m, at(2.3, 4.6, 0), [0.7 * z, 0.34 * z, 0.26 * z], turn);
      for (const [a, v] of [[1.2, 0.35], [1.3, -0.35], [-1.2, 0.35], [-1.1, -0.35]]) bar([a, 2.3, v], [a * 1.05, 0, v * 1.1], 0.28); bar([-1.6, 2.8, 0], [-2.2, 0.9, 0], 0.4);
      lump(s, m, at(-0.1, 4.2, 0), [0.38 * z, 0.95 * z, 0.42 * z], turn); lump(s, m, at(0, 5.4, 0), [0.27 * z, 0.32 * z, 0.25 * z], turn); bar([0, 4.6, -0.3], [0.7, 4.8, -1.1], 0.2);
    },
    /** A roof with a ridge along x or y. */
    pitched(m, x0, x1, y0, y1, low, high, way) { if (way === "x") { const c = (y0 + y1) / 2; s.quad(m, [x0, low, -y0], [x1, low, -y0], [x1, high, -c], [x0, high, -c]); s.quad(m, [x1, low, -y1], [x0, low, -y1], [x0, high, -c], [x1, high, -c]); } else { const c = (x0 + x1) / 2; s.quad(m, [x1, low, -y0], [x1, low, -y1], [c, high, -y1], [c, high, -y0]); s.quad(m, [x0, low, -y1], [x0, low, -y0], [c, high, -y0], [c, high, -y1]); } },
    /** A small stone pinnacle. */
    spike(x, n, y, z = 1) { k.square(TRIM, x, n, [[0.42 * z, y], [0.42 * z, y + 1.5 * z], [0.55 * z, y + 1.6 * z], [0.38 * z, y + 1.9 * z], [0.03, y + 4.2 * z]]); },
    /** A standing figure. */
    figure(m, x, n, y, z = 1) { k.turned(m, x, n, [[0.42 * z, y], [0.46 * z, y + 0.5 * z], [0.32 * z, y + 1.1 * z], [0.44 * z, y + 1.6 * z], [0.18 * z, y + 1.85 * z], [0.21 * z, y + 2.05 * z], [0.05 * z, y + 2.3 * z]], 8); },
  };
  return t;
}

const draw = {
  /** The Parliament: long wings with a pointed roof over every bay, two halls with four spires each, corner blocks, and the dome in the middle. x runs north along the river, and y toward it. */
  parliament() {
    const at = [47.507094,19.045872], turn = 83.62, k = masonry(), { s } = k, LOW = -5, X = -2, Y = 17.5;
    const WALL = "ashlar #dcd4c3", TRIM = "stone #e6dfd0", ROOF = "slate #8a4b42", COPPER = "copper #4e5b51", WOOD = "paint #a3703f", DARK = "paint #3a3532", GLASS = "glass #39424a", { win, curve, dome, pitched, spike } = parts(k, TRIM, GLASS);
    const wrap = (m, a, y0, b, y1) => s.skin(m, [lift(a, y0), lift(b, y1)]), crest = (p, y) => { for (const f of sides(p)) { const h = f.long / 2; k.block(COPPER, f, -h, h, y - 0.5, y + 0.1, -0.3, 0.25); k.row(COPPER, f, -h, h, 0.55, 0.09, y, y + 0.95, -0.1, 0); k.block(COPPER, f, -h, h, y + 0.72, y + 0.8, -0.1, 0); } };
    /** A pair of windows with wooden frames. */
    const pair = (f, u, w, y0, y1, arch = true) => { for (const e of [-1, 1]) { const v = u + e * w * 0.62; win(f, v, w, y0, y1, arch, 0, 0.2); for (const o of [-w / 2 + 0.07, w / 2 - 0.07]) k.pane(WOOD, f, v + o - 0.07, v + o + 0.07, y0, y1 - (arch ? w / 2 : 0), 0.2); k.pane(WOOD, f, v - w / 2, v + w / 2, y0 + (y1 - y0) * 0.55, y0 + (y1 - y0) * 0.55 + 0.14, 0.2); } };
    const pier = (f, u, h, z = 1) => { k.block(WALL, f, u - 0.5, u + 0.5, LOW, 15, 0, 0.95); k.block(WALL, f, u - 0.42, u + 0.42, 15, h - 0.6, 0, 0.6); const [x, , n] = f.at(u, 0, 0.3); spike(x, -n, h - 0.6, z); };
    /** A gallery of small open arches under the edge of a roof. */
    const arcade = (f, a, b, y, h = 3) => { k.pane(DARK, f, a, b, y, y + h, 0.02); k.row(TRIM, f, a, b, 0.92, 0.26, y, y + h - 0.55, 0, 0.3); k.block(TRIM, f, a, b, y + h - 0.6, y + h, 0, 0.36); k.row(TRIM, f, a, b, 0.92, 0.4, y + h, y + h + 0.5, 0.05, 0.25); };
    /** A pointed gable over a wall, with a round window and a row of small ones. */
    const peak = (f, u, half, y, high, d = 0.3) => { k.slab(TRIM, f, [[u - half, y], [u + half, y], [u, y + high]], d - 0.8, d); for (const e of [-1, 1]) s.bar(TRIM, f.at(u + e * (half + 0.25), y, d - 0.3), f.at(u, y + high + 0.4, d - 0.3), 0.9, 0.32); k.hoop(DARK, f, [u, y + high * 0.42], [[half * 0.24, d + 0.02], [0.01, d + 0.02]], 12); for (const v of [-0.4, 0, 0.4]) k.pane(DARK, f, u + v * half - 0.22, u + v * half + 0.22, y + 0.3, y + high * 0.2, d + 0.02); const [x, , n] = f.at(u, 0, d - 0.3); k.turned(COPPER, x, -n, [[0.12, y + high], [0.2, y + high + 0.7], [0.03, y + high + 1.5]], 6); };
    const WING = 27, HIGH = 30, facade = (f, kind) => {
      const h = f.long / 2, n = Math.floor(f.long / 4.9), H = kind ? HIGH : WING; k.pane(WALL, f, -h, h, LOW, H, 0); k.pane(TRIM, f, -h, h, LOW, 2.6, 0.12); for (const y of [2.6, 9.8, 15]) k.block(TRIM, f, -h, h, y, y + 0.35, 0, 0.3);
      k.mould(TRIM, f, -h, h, [[0, H - 1.1], [0.15, H - 1], [0.45, H - 0.4], [0.5, H], [-0.3, H]]); k.row(TRIM, f, -h, h, 0.7, 0.36, H - 1.5, H - 1, 0, 0.2); if (kind) arcade(f, -h, h, H); else { k.block(TRIM, f, -h, h, H + 1.05, H + 1.3, -0.25, 0.1); k.row(TRIM, f, -h, h, 0.85, 0.36, H, H + 1.05, -0.2, 0.05); }
      if (!n) return; const w = f.long / n; for (let i = 0; i < n; i++) { const u = -h + w * (i + 0.5); if (kind === "door" && i > 0 && i < n - 1) { win(f, u, 3.6, 0.4, 9.2, true, 0.05, 0.5); k.pane(DARK, f, u - 1.6, u + 1.6, 0.4, 6, 0.25); } else pair(f, u, 1, 4.2, 8.4); pair(f, u, 1, 11, 13.6, false); pair(f, u, 1.35, 16, kind ? 23 : 21.8); k.block(TRIM, f, u - 1.8, u + 1.8, 15.9, 16.1, 0, 0.5); if (kind) { k.hoop(TRIM, f, [u, 24.8], [[0.95, 0], [0.95, 0.2], [0.7, 0.2]], 14); k.hoop(GLASS, f, [u, 24.8], [[0.7, 0.1], [0.01, 0.1]], 14); } else for (const v of [-1.2, -0.4, 0.4, 1.2]) k.pane(TRIM, f, u + v - 0.22, u + v + 0.22, 23.7, 24.6, 0.1); }
      for (let i = 0; i <= n; i++) pier(f, min(h - 0.5, max(0.5 - h, -h + w * i)), H + (kind ? 3.2 : 1.6), kind ? 1 : 0.8);
    };
    const [ring, ...yards] = G.parliament.map((r) => straight(r, at, turn));
    for (const f of sides(ring)) { const [x, y] = f.mid; facade(f, x < -104 || x > 100 || y < -42 ? (y < -62 ? "door" : "high") : null); }
    for (const yard of yards) for (const f of sides(yard.toReversed())) { const h = f.long / 2, n = Math.floor(f.long / 5); k.pane(WALL, f, -h, h, LOW, WING, 0); for (let i = 0; i < n; i++) for (const [a, b] of [[4, 8], [11, 13.5], [16, 21]]) { const u = -h + (f.long * (i + 0.5)) / n; k.pane(GLASS, f, u - 1, u + 1, a, b, 0.05); } }
    { const flat = [ring, ...yards].map((r) => r.map((q) => new Vector2(...q))), all = [ring, ...yards].flat(); for (const t of ShapeUtils.triangulateShape(flat[0], flat.slice(1))) { const q = t.map((i) => all[i]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0 ? q : [q[0], q[2], q[1]]; s.tri("slate #7a4a43", ...up.map(([x, y]) => [x, WING, -y])); } }
    // One pointed roof over each bay of the wings: a steep front, and a ridge that runs back into the building.
    const tent = (a, b, y, back) => { const T = 34, B = WING + 0.3, c = (a + b) / 2, e = sign(back - y), P = (x, n, h) => [x, h, -n], tip = P(c, y + e * 3.4, T), end = P(c, back, T), l = P(a, y, B), r = P(b, y, B), lb = P(a, back, B), rb = P(b, back, B), put = (...q) => s[q.length === 3 ? "tri" : "quad"](ROOF, ...(e > 0 ? q : q.toReversed())); put(l, r, tip); put(r, rb, end, tip); put(lb, l, tip, end); k.turned(COPPER, c, y + e * 3.4, [[0.12, T - 0.2], [0.22, T + 0.6], [0.03, T + 1.7]], 5); };
    const cells = (a, b) => { const n = Math.round((b - a) / 5.3); return Array.from({ length: n }, (_, i) => [mix(a, b, i / n) + 0.12, mix(a, b, (i + 1) / n) - 0.12]); };
    for (const [a, b] of [[-104.6, -44], [39.8, 100.3]]) for (const [y, back] of [[-3.6, 8.4], [39.6, 28]]) for (const [u, v] of cells(a, b)) tent(u, v, y, back); for (const [a, b] of [[-43.2, -28], [24, 39.6]]) for (const [u, v] of cells(a, b)) tent(u, v, 39.6, 28); for (const [u, v] of cells(-18.6, 14.6)) tent(u, v, 53.8, 42);
    // The same along the arms toward the square, turned by a quarter.
    const side = (a, b, x, back) => { const T = 34, B = WING + 0.3, c = (a + b) / 2, e = sign(back - x), P = (m, n, h) => [m, h, -n], tip = P(x + e * 3.4, c, T), end = P(back, c, T), put = (...q) => s[q.length === 3 ? "tri" : "quad"](ROOF, ...(e > 0 ? q.toReversed() : q)); put(P(x, a, B), P(x, b, B), tip); put(P(x, b, B), P(back, b, B), end, tip); put(P(back, a, B), P(x, a, B), tip, end); };
    for (const [u, v] of cells(-42, -9.4)) { side(u, v, 29.2, 18); side(u, v, -33.2, -22.4); }
    pitched(ROOF, -10.5, 6.5, -43, -8, WING, 37, "y"); pitched(ROOF, 14, 45, 11.5, 23.5, WING, 37, "x"); pitched(ROOF, -49, -18, 11.5, 23.5, WING, 37, "x"); for (const [a, b] of [[73, 102], [-106, -77]]) pitched(ROOF, a, b, 11, 24, WING, 36, "x");
    /** A square tower: stone with four gables, a steep red roof and a dark copper spire. `stone` and `red` are the heights where those end. */
    const tower = (x, y, half, y0, stone, red, tip) => {
      const p = (e) => box(x - e, x + e, y - e, y + e); for (const f of sides(p(half))) { k.pane(WALL, f, -half, half, y0, stone, 0); k.block(TRIM, f, -half, half, stone - 0.6, stone, 0, 0.4); const top = stone - 1.2, n = half > 3 ? 3 : 2; if (stone - y0 > 9) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 1.25; win(f, u, 0.72, top - 3.4, top - 0.6, true, 0, 0.14); } peak(f, 0, half * 0.72, stone, half * 1.6, 0.05); }
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) spike(x + a * half * 0.95, y + b * half * 0.95, stone - 0.3, half * 0.32);
      wrap(ROOF, p(half * 0.9), stone, p(half * 0.44), red); wrap(COPPER, p(half * 0.52), red - 0.3, p(half * 0.52), red + 0.5); const r = half * 0.3, L = tip - red; wrap(COPPER, p(half * 0.42), red + 0.5, p(half * 0.42), red + 1.4); k.turned(COPPER, x, y, [[r, red + 1.3], [r, red + L * 0.36], [r * 1.25, red + L * 0.37], [r * 0.7, red + L * 0.46], [0.09, tip - L * 0.09], [0.22, tip - L * 0.07], [0.04, tip]], 8); for (let i = 0; i < 4; i++) { const f = curve(x, y, r, (i * PI) / 2); k.pane(GLASS, f, -r * 0.3, r * 0.3, red + 1.6, red + L * 0.32, 0.03); const a = PI / 4 + (i * PI) / 2, q = half * 0.52; k.turned(COPPER, x + q * cos(a), y + q * sin(a), [[0.16, red + 0.4], [0.14, red + L * 0.24], [0.02, red + L * 0.4]], 5); }
    };
    // The two halls, for the lower and the upper house.
    for (const [x0, x1] of [[-77.4, -47.7], [43.7, 73.4]]) {
      const [y0, y1, H] = [2.6, 32.3, 38.6], p = box(x0 + 0.8, x1 - 0.8, y0 + 0.8, y1 - 0.8); for (const f of sides(p)) { const h = f.long / 2; k.pane(WALL, f, -h, h, 25, H, 0); k.block(TRIM, f, -h, h, H - 0.5, H, 0, 0.4); arcade(f, -h, h, H, 2.7); for (const u of [-6.4, 0, 6.4]) { win(f, u, 4.2, 29, 36.8, true, 0, 0.35); for (const v of [-0.7, 0.7]) k.pane(TRIM, f, u + v - 0.12, u + v + 0.12, 29, 35, 0.2); k.hoop(TRIM, f, [u, 35], [[1.1, 0.1], [1.1, 0.24], [0.85, 0.24]], 14); peak(f, u, 1.9, H + 2.7, 4, 0.2); } for (const u of [-9.6, -3.2, 3.2, 9.6]) pier(f, u, H + 3, 0.9); }
      const m = (e) => box(x0 + e, x1 - e, y0 + e, y1 - e); wrap(ROOF, m(1.8), 41, m(8), 52); k.lid(COPPER, m(8), 52); crest(m(8), 52); wrap(ROOF, box(x0 + 3, x1 - 3, y0 + 7, y1 - 7), 41, box(x0 + 5.5, x1 - 5.5, y0 + 11, y1 - 11), 50); wrap(ROOF, box(x0 + 7, x1 - 7, y0 + 3, y1 - 3), 41, box(x0 + 11, x1 - 11, y0 + 5.5, y1 - 5.5), 50);
      for (const x of [x0 + 3.7, x1 - 3.7]) for (const y of [y0 + 3.7, y1 - 3.7]) tower(x, y, 3.7, 25, 44, 56, 67.5);
      for (const x of [x0 + 3, x1 - 3]) for (const [y, i] of [[-4.6, 0], [40.6, 2]]) { const f = sides(box(x - 4.2, x + 4.2, min(y, 18), max(y, 18)))[i]; peak(f, 0, 4.1, WING, 9.8, 0.3); const e = i ? -1 : 1; pitched(ROOF, x - 3.9, x + 3.9, e > 0 ? y : y - 8, e > 0 ? y + 8 : y, WING, 36.2, "y"); }
    }
    // The four corner blocks at both ends, each with a long roof between two spires.
    for (const [x0, x1] of [[-128.7, -105], [100.8, 124.7]]) {
      const c = (x0 + x1) / 2, out = x0 < 0 ? -1 : 1; for (const [a, b] of [[-14.4, 4], [31.6, 50.3]]) { const p = box(x0 + 1.4, x1 - 1.4, a + 1.4, b - 1.4), q = box(x0 + 5.4, x1 - 5.4, a + 5.6, b - 5.6); wrap(ROOF, p, 30.2, q, 40.4); crest(q, 40.4); for (const x of [x0 + 2.9, x1 - 2.9]) { const y = a < 0 ? a + 2.9 : b - 2.9; tower(x, y, 2.9, 27, 33.2, 43.2, 54.5); } }
      wrap(ROOF, box(x0 + 1.4, x1 - 1.4, 3, 33), 30.2, box(c - 4, c + 4, 6, 30), 38.6); crest(box(c - 4, c + 4, 6, 30), 38.6); const f = sides(box(min(c, c + out * 18.1), max(c, c + out * 18.1), 10.4, 25.2))[out < 0 ? 3 : 1]; peak(f, 0, 7.2, HIGH + 3, 9, 0.2); pitched(ROOF, min(c, c + out * 17.8), max(c, c + out * 17.8), 10.8, 24.8, HIGH + 1, 41, "x");
    }
    // The square's side: a block with three doors between two tall roofs, and lower ones at its corners.
    { const roof = (a, b, y0, y1, low, high, e = 2.2) => { const q = box(a + e, b - e, y0 + e, y1 - e); wrap(ROOF, box(a + 0.7, b - 0.7, y0 + 0.7, y1 - 0.7), low, q, high); k.lid(COPPER, q, high); crest(q, high); }; roof(-40.7, 36.6, -57.8, -42.4, 30.2, 37, 5); for (const [a, b] of [[-40.7, -30.6], [26.5, 36.6]]) roof(a, b, -57.8, -42.4, 30.2, 40.5); roof(-16.4, 12.5, -63.1, -46, 30.2, 39.5, 4); for (const [a, b] of [[-16.4, -7], [3.1, 12.5]]) roof(a, b, -63.1, -46, 31, 45);
      const f = sides(box(-16.4, 12.5, -63.1, -46))[0]; for (const u of [-11, -4.6, 0, 4.6, 11]) peak(f, u, 2.3, HIGH + 3, abs(u) === 11 ? 7 : 5.6, 0.4); for (const [a, b] of [[-40.7, -16.4], [12.5, 36.6]]) { const g = sides(box(a, b, -57.8, -42))[0]; for (const u of [-9.4, 9.4]) if (a < 0 ? u < 0 : u > 0) peak(g, u, 2.2, HIGH + 3, 5.6, 0.4); }
      for (let i = 0; i < 9; i++) s.box(TRIM, -2, 63 + (9 - i) * 0.4, 17, (9 - i) * 0.8, i ? 0 : LOW, 0.17 * (i + 1)); for (const e of [-1, 1]) { s.box(TRIM, -2 + e * 10.4, 66.4, 3, 6.4, LOW, 2); lion(s, "copper #4f5148", -2 + e * 10.4, -66.6, 2, -90, 1.15); } }
    for (const x of [30.9, -35.4]) tower(x, -6.3, 2.8, 20, 30.5, 38.5, 49);
    // The river's side: a terrace between two white spires, each with eight sides.
    for (const x of [-23.8, 19.7]) { const y = 50.8, turnedRing = (r) => Array.from({ length: 8 }, (_, i) => [x + r * cos((i + 0.5) * PI / 4), y + r * sin((i + 0.5) * PI / 4)]); for (const [r, y0, y1] of [[4.2, 26, 38.5], [3.4, 38.5, 46]]) for (let i = 0; i < 8; i++) { const f = curve(x, y, r * 0.924, (i * PI) / 4), h = r * 0.383; k.pane(WALL, f, -h, h, y0, y1, 0); win(f, 0, 1.1, y0 + 3, y1 - 1.8, true, 0, 0.16); k.block(TRIM, f, -h, h, y1 - 0.5, y1, 0, 0.3); k.slab(TRIM, f, [[-h, y1], [h, y1], [0, y1 + 2.6]], -0.3, 0.1); const [a, , b] = f.at(-h, 0, 0.1); spike(a, -b, y1 - 0.4, 0.95); } k.lid(TRIM, turnedRing(4.4), 38.5); k.lid(TRIM, turnedRing(3.6), 46); k.turned(TRIM, x, y, [[2.5, 46], [2.3, 48], [0.35, 66], [0.55, 66.4], [0.3, 67]], 8); k.turned(COPPER, x, y, [[0.2, 66.9], [0.3, 67.8], [0.04, 70]], 6); }
    // The dome: sixteen sides, held up by flying buttresses, with a gallery and a ring of pinnacles under it.
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8, f = curve(X, Y, 12.5, a), h = 12.5 * Math.tan(PI / 16), g = curve(X, Y, 12.5, a + PI / 16); k.pane(WALL, f, -h, h, 26, 52, 0); win(f, 0, 2.1, 36, 44.6, true, 0, 0.3); k.pane(TRIM, f, -0.12, 0.12, 36, 43.4, 0.22); k.hoop(TRIM, f, [0, 48.2], [[1.45, 0], [1.45, 0.25], [1.1, 0.25]], 16); k.hoop(GLASS, f, [0, 48.2], [[1.1, 0.12], [0.01, 0.12]], 16); k.block(TRIM, f, -h, h, 51.2, 52, 0, 0.5); arcade(f, -h, h, 52, 3.4);
      k.block(WALL, g, -0.75, 0.75, 26, 55, -0.5, 0.95); const [x, , n] = g.at(0, 0, 0.55); spike(x, -n, 54.6, 1.7); k.block(WALL, g, -0.6, 0.6, 26, 38, 0.9, 8); s.bar(WALL, g.at(0, 45, 0.8), g.at(0, 39, 7.4), 1, 1.3); k.block(WALL, g, -0.8, 0.8, 26, 40, 6.4, 8.2); const [u, , v] = g.at(0, 0, 7.3); spike(u, -v, 40, 1.4);
    }
    k.lid(ROOF, Array.from({ length: 32 }, (_, i) => [X + 13 * cos((i * PI) / 16), Y + 13 * sin((i * PI) / 16)]), 55.4); const shell = [[12.35, 55.4], [12.5, 58.4], [12, 62.2], [10.6, 66.2], [8.3, 69.8], [5.3, 72.8], [2.7, 74.4]]; k.turned(ROOF, X, Y, shell, 48);
    for (let i = 0; i < 16; i++) { const a = PI / 16 + (i * PI) / 8; for (let j = 0; j + 1 < shell.length; j++) { const [r, y] = shell[j], [q, z] = shell[j + 1]; s.bar(COPPER, [X + (r + 0.08) * cos(a), y, -(Y + (r + 0.08) * sin(a))], [X + (q + 0.08) * cos(a), z, -(Y + (q + 0.08) * sin(a))], 0.5, 0.35); } const [x, y] = [X + 3.4 * cos(a), Y + 3.4 * sin(a)]; k.turned(COPPER, x, y, [[0.25, 73.8], [0.3, 75], [0.03, 76.6]], 5); }
    k.turned(COPPER, X, Y, [[3, 74], [2.9, 75], [2, 75.3], [1.75, 75.6], [1.75, 79.6], [2.2, 80], [1.5, 81.4], [0.9, 83], [0.16, 92.4], [0.4, 93], [0.1, 93.6], [0.05, 96]], 12); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; k.pane(GLASS, curve(X, Y, 1.72, a), -0.4, 0.4, 76, 79, 0.05); k.turned(COPPER, X + 2.3 * cos(a + PI / 8), Y + 2.3 * sin(a + PI / 8), [[0.2, 75], [0.18, 80], [0.02, 82.6]], 5); }
    k.turn(turn);
    return save(k, "parliament", "Parliament", "r3199085", at, "The plan and the places of the towers follow OpenStreetMap's outline and parts, and the dome's 96 m its published height. The map asks for its other heights to be fixed, so the eaves, roofs and spires are measured in two openly licensed photos against the dome, to within about 3 m. Windows, statues, tracery and all colors are simplified from photos on Wikimedia Commons.");
  },
  /** Two stone gateways, and between them chains of flat iron links in two layers on each side of the road. */
  chain() {
    const at = [47.498981, 19.043654], turn = 15.96, k = masonry(), { s } = k, WATER = 4, T = 101.25, END = 188;
    const STONE = "ashlar #c6b99f", ROUGH = "stone #b9ab90", TRIM = "stone #cfc4ad", IRON = "metal #7d9891", DARK = "metal #5f7772", PATH = "concrete #8f8b83", LAMP = "lamp #ffe0a0";
    /** The road's height over the map's zero. It rises a little toward the middle of the river. */
    const D = (x) => { const a = abs(x), e = x < 0 ? 11.8 : 10.8; return a <= T ? 17.4 - 1.5 * (a / T) ** 2 : a <= END ? mix(15.9, e, (a - T) / (END - T)) : mix(e, e - 0.8, min(1, (a - END) / 20)); };
    /** The middle of the chain over the road. */
    const C = (x) => { const a = abs(x); if (a <= T) return D(x) + 1.9 + 13.2 * (a / T) ** 2; const t = (a - T) / (END - T); return mix(D(T) + 15.1, D(x < 0 ? -END : END) + 1.3, t) - 4 * 2.1 * t * (1 - t); };
    const { p, steps, run } = bridging(s, D);
    const bays = [[-END, -T - 3.4], [-T + 3.4, T - 3.4], [T + 3.4, END]];
    // The road, its two riveted girders and a footway outside each of them.
    run(DARK, -205, 205, -4, 4, -0.3, -1.1); for (const e of [-1, 1]) {
      const [a, b] = e < 0 ? [-7.5, -4.7] : [4.7, 7.5];
      for (const [x, y] of bays) {
        run(PATH, x, y, a, b, 0.05, -0.2); run(IRON, x, y, e < 0 ? -7.6 : 7.4, e < 0 ? -7.4 : 7.6, -0.05, -0.75);
        run(IRON, x, y, e * 4.45 - 0.3, e * 4.45 + 0.3, 1.25, 1.05); run(IRON, x, y, e * 4.45 - 0.3, e * 4.45 + 0.3, -1, -1.3);
        const cells = steps(x, y, 3.62); cells.forEach((q, i) => {
          s.bar(IRON, p(q, D(q) - 1.1, e * 4.45), p(q, D(q) + 1.1, e * 4.45), 0.22); s.bar(DARK, p(q, D(q) - 0.95, e * 4.4), p(q, D(q) - 0.4, e * 7.4), 0.16, 0.4);
          if (i) { const o = cells[i - 1]; s.bar(IRON, p(o, D(o) - 1, e * 4.45), p(q, D(q) + 1, e * 4.45), 0.13); s.bar(IRON, p(o, D(o) + 1, e * 4.45), p(q, D(q) - 1, e * 4.45), 0.13); }
        });
        const posts = steps(x, y, 1.2); posts.forEach((q, i) => { s.bar(IRON, p(q, D(q), e * 7.45), p(q, D(q) + 1.05, e * 7.45), i % 3 ? 0.07 : 0.16); if (i) { const o = posts[i - 1]; for (const h of [0.15, 1.08]) s.bar(IRON, p(o, D(o) + h, e * 7.45), p(q, D(q) + h, e * 7.45), h > 1 ? 0.14 : 0.07); } });
        // Two layers of links. A hanger goes down from every joint, by turns from the upper and the lower layer.
        const links = steps(x < -T ? x : x < T ? -T + 2.6 : T + 2.6, x < -T ? -T - 2.6 : x < T ? T - 2.6 : y, 3.62);
        for (const [h, shift] of [[0.62, 0], [-0.62, 0.5]]) {
          const list = shift ? [links[0], ...links.slice(1).map((q, i) => (q + links[i]) / 2), links.at(-1)] : links;
          list.forEach((q, i) => {
            if (i) { const o = list[i - 1]; s.bar(IRON, p(o, C(o) + h, e * 4.45), p(q, C(q) + h, e * 4.45), 0.62, 0.42); }
            if (i && i < list.length - 1) { s.bar(DARK, p(q, C(q) + h, e * 4.45 - 0.42), p(q, C(q) + h, e * 4.45 + 0.42), 0.62); if (C(q) + h - D(q) > 1.4) s.bar(IRON, p(q, D(q) + 1.1, e * 4.45), p(q, C(q) + h, e * 4.45), 0.13); if (h > 0) s.box(LAMP, q, -e * 4.45, 0.2, 0.2, C(q) + 1.12, C(q) + 1.36); }
          });
        }
      }
    }
    /** An iron lantern on a foot. */
    const lantern = (x, m, y, tall = 4.1) => { k.square(DARK, x, m, [[0.42, y], [0.42, y + 1], [0.5, y + 1.05], [0.3, y + 1.2]]); k.turned(DARK, x, m, [[0.2, y + 1.2], [0.24, y + 1.5], [0.12, y + 1.9], [0.1, y + tall - 1.15], [0.24, y + tall - 1.05]], 8); k.square(LAMP, x, m, [[0.2, y + tall - 1.02], [0.33, y + tall - 0.25]]); k.square(DARK, x, m, [[0.4, y + tall - 0.25], [0.4, y + tall - 0.12], [0.1, y + tall + 0.1]]); };
    for (const x of [-T, T]) {
      const d = D(x), plan = (a, b) => box(x - a, x + a, -b, b);
      // The pier in the river, with a rounded end toward each bank of the stream.
      const nose = (a, b) => [[-1, 1], [1, 1]].flatMap(([e]) => Array.from({ length: 9 }, (_, i) => { const q = (i / 8) * PI; return e < 0 ? [x - a * cos(q), -b - a * 0.95 * sin(q)] : [x + a * cos(q), b + a * 0.95 * sin(q)]; }));
      s.skin(STONE, [[5.9, 9.4, -2], [5.6, 9.2, WATER + 5.2]].map(([a, b, y]) => lift(nose(a, b), y)), { cap: false }); s.skin(TRIM, [[5.9, 9.3, WATER + 5.2], [5.9, 9.3, WATER + 5.7], [3.2, 9, WATER + 6.7]].map(([a, b, y]) => lift(nose(a, b), y)));
      s.skin(STONE, [[5.1, 9.6, WATER + 5], [4.6, 9.4, d - 1.7]].map(([a, b, y]) => lift(plan(a, b), y)));
      // People walk around the tower on a balcony.
      for (const e of [-1, 1]) { const m = e * 10.6; s.box(TRIM, x, -m, 11.6, 4.4, d - 0.75, d + 0.03); s.box(STONE, x, -e * 9.8, 8.6, 2.6, d - 2.3, d - 0.75); for (const [a, b] of [[x - 5.6, x + 5.6]]) { s.bar(IRON, p(a, d + 1.08, e * 12.6), p(b, d + 1.08, e * 12.6), 0.14); for (const q of steps(a, b, 0.6)) s.bar(IRON, p(q, d, e * 12.6), p(q, d + 1.05, e * 12.6), 0.07); for (const q of [a, b]) { s.bar(IRON, p(q, d + 1.08, e * 7.6), p(q, d + 1.08, e * 12.6), 0.14); for (const v of steps(8, 12.4, 0.6)) s.bar(IRON, p(q, d, e * v), p(q, d + 1.05, e * v), 0.07); lantern(q, e * 12.4, d); } } }
      // The gateway: a rough foot, a plain shaft with an arch of rough stones, a deep cornice and an attic.
      const FOOT = d + 3.9, NECK = d + 15.9, R = 3.25, ARCH = d + 12.3, low = plan(3.75, 8.9), shaft = plan(3.35, 8.5);
      for (const [i, f] of sides(low).entries()) { const open = i % 2 === 1 ? [{ u0: -R, u1: R, y0: d - 0.2, y1: FOOT, deep: 3.75 }] : []; k.wall(ROUGH, f, -f.long / 2, f.long / 2, d - 1.8, FOOT, 0, open); for (let j = 0; j < 5; j++) { const y = d + 0.15 + j * 0.76, cuts = i % 2 ? [[-f.long / 2, -R], [R, f.long / 2]] : [[-f.long / 2, f.long / 2]]; for (const [a, b] of cuts) k.row(STONE, f, a, b, 1.9, 1.78, y, y + 0.68, 0, 0.13); } }
      for (const a of [-1, 1]) { const q = box(...(a < 0 ? [-8.9, -R] : [R, 8.9]), x - 3.75, x + 3.75).map(([v, w]) => [w, v]).reverse(); s.skin(TRIM, [[0.1, FOOT - 0.1], [0.42, FOOT + 0.12], [0.42, FOOT + 0.4], [0, FOOT + 0.75]].map(([g, y]) => lift(grow(q, g), y))); }
      for (const [i, f] of sides(shaft).entries()) {
        k.wall(STONE, f, -f.long / 2, f.long / 2, FOOT, NECK, 0, i % 2 ? [{ u0: -R, u1: R, y0: FOOT, y1: ARCH, deep: 3.35, arch: true }] : []);
        if (!(i % 2)) continue;
        const spring = ARCH - R; for (let j = 0; j < 7; j++) for (const e of [-1, 1]) { const y = FOOT + 0.8 + (j * (spring - FOOT - 0.8)) / 7, w = j % 2 ? 1.1 : 1.75; k.block(ROUGH, f, min(e * R, e * (R + w)), max(e * R, e * (R + w)), y, y + 0.62, 0, 0.3); }
        for (let j = 0; j < 11; j++) { const a = (j + 0.5) * (PI / 11), g = 0.105, r = R + (j % 2 ? 1.25 : 1.8); k.slab(ROUGH, f, [[R, a - g], [r, a - g], [r, a + g], [R, a + g]].map(([q, b]) => [q * cos(b), spring + q * sin(b)]), 0, 0.32); }
        // A lion's head over the keystone, with the coat of arms and its crown above it.
        k.slab(TRIM, f, [[-0.75, ARCH + 1.4], [0, ARCH + 1], [0.75, ARCH + 1.4], [0.75, ARCH + 2.7], [-0.75, ARCH + 2.7]], 0, 0.42); k.slab(TRIM, f, [[-1.55, ARCH + 1.5], [1.55, ARCH + 1.5], [1.3, ARCH + 2.5], [-1.3, ARCH + 2.5]], 0, 0.22); k.slab(TRIM, f, [[-0.5, ARCH + 2.7], [0.5, ARCH + 2.7], [0.35, ARCH + 3.3], [-0.35, ARCH + 3.3]], 0, 0.36); const [hx, , hz] = f.at(0, 0, 0.35); lump(s, ROUGH, [hx, ARCH + 0.45, -hz], [0.5, 0.62, 0.5]);
        for (const e of [-1, 1]) k.block(DARK, f, e * 4.45 - 0.6, e * 4.45 + 0.6, d + 13.6, d + 16, -0.02, 0.06);
      }
      k.ledge(TRIM, shaft, [[0, NECK], [0.18, NECK + 0.1], [0.18, NECK + 0.4], [0.05, NECK + 0.45], [0.05, NECK + 1.7], [0.5, NECK + 1.95], [0.6, NECK + 2.3], [1.15, NECK + 2.6], [1.3, NECK + 3.2], [1.45, NECK + 3.45], [0.2, NECK + 3.75]]);
      for (const f of sides(shaft)) { k.row(TRIM, f, -f.long / 2, f.long / 2, 1.35, 0.42, NECK + 0.55, NECK + 1.75, 0.05, 0.42); k.row(TRIM, f, -f.long / 2 - 0.4, f.long / 2 + 0.4, 0.7, 0.36, NECK + 2, NECK + 2.35, 0.4, 0.95); }
      const attic = plan(3.1, 8.1), top = GAUGE + 36.35; s.skin(STONE, [[0.15, NECK + 3.7], [0.15, top - 0.75], [0.5, top - 0.55], [0.5, top - 0.15], [0.3, top]].map(([g, y]) => lift(grow(attic, g), y)));
    }
    // Where the chains go into the ground: a block of stone on each bank, and four lions.
    for (const e of [-1, 1]) {
      const y = D(e * END); s.skin(STONE, [[0.4, -2], [0, y - 0.5]].map(([g, h]) => lift(grow(box(min(e * 183, e * 206), max(e * 183, e * 206), -9.4, 9.4), g), h)));
      for (const m of [-1, 1]) {
        s.box(STONE, e * 189.5, -m * 4.45, 6.5, 1.7, y - 0.5, y + 1.5); s.box(TRIM, e * 189.5, -m * 4.45, 6.9, 2.1, y + 1.5, y + 1.8);
        s.box(STONE, e * 187, -m * 9.2, 5.2, 2.5, 2, y + 2.9); s.box(TRIM, e * 187, -m * 9.2, 5.7, 3, y + 2.9, y + 3.3); s.box(TRIM, e * 187, -m * 9.2, 5.6, 2.9, y - 0.2, y + 0.4); lion(s, "stone #c9beA8".toLowerCase(), e * 187, m * 9.2, y + 3.3, e < 0 ? 180 : 0, 1.15);
        s.box(STONE, e * 198, -m * 9, 16, 0.6, y - 1.6, y + 1.05); s.box(TRIM, e * 198, -m * 9, 16.2, 0.8, y + 1.05, y + 1.25);
        lantern(e * 205, m * 9, y + 0.6);
      }
      for (const x of [e * 40, e * 146]) for (const m of [-1, 1]) lantern(x, m * 7.2, D(x));
    }
    for (const m of [-1, 1]) lantern(0, m * 7.2, D(0));
    const base = +D(0).toFixed(1); k.lower(base - 0.2); k.turn(turn);
    const spot = (x) => spotFrom(at, ...turned(x, 0, turn)), line = [-205, -END, -150, -T, -60, -30, 0, 30, 60, T, 150, END, 205].map((x) => [...spot(x), +D(x).toFixed(2)]);
    return save(k, "chain-bridge", "Chain Bridge", "w197110386", at, "The line, the piers and the towers' spots are from OpenStreetMap, with its recorded height of 36.35 m for the towers, which the Pallas encyclopedia counts from the zero of the water gauge. The road's height over the river, the chains' curve, the arches, cornices, lions, lanterns and all colors are estimated from openly licensed photos on Wikimedia Commons.", { road: { height: base, width: 26, ends: [spot(-END), spot(END)], along: line }, replaces: ["w197110387", "w197110388"] });
  },
  /** The Royal Palace: long ranges with pilasters and round-headed windows, two tall blocks toward the river, and the domed middle between them. */
  castle() {
    const at = [47.49615, 19.03965], turn = -48.75, k = masonry(), { s } = k;
    const WALL = "paint #b98f76", TRIM = "stone #cdbc9f", BASE = "ashlar #ab9d88", SLATE = "slate #6f5d52", COPPER = "copper #66806f", GLASS = "glass #4a565e", DOME = "stone #c4b498";
    const { win, rail, column, rider } = parts(k, TRIM, GLASS);
    /** One wall from a to b along a side: a stone ground floor, two rows of windows between pilasters, and on the tall blocks one more floor. */
    const front = (f, a, b, tall, plain = false) => {
      const n = max(1, Math.round((b - a) / 4.6)), w = (b - a) / n, mids = Array.from({ length: n }, (_, i) => a + w * (i + 0.5));
      k.pane(BASE, f, a, b, 0, 6.8, 0.12); k.pane(WALL, f, a, b, 6.8, 19.5, 0); k.mould(BASE, f, a, b, [[0.35, 0], [0.35, 1.1], [0.12, 1.3]]); k.mould(TRIM, f, a, b, [[0.12, 6.3], [0.42, 6.5], [0.42, 6.85], [0, 7]]);
      for (const y of [2.2, 3.2, 4.2, 5.2]) k.mould("stone #91846f", f, a, b, [[0.135, y], [0.135, y + 0.09]]);
      for (const u of mids) { win(f, u, 1.55, 1.7, 5, true, 0.12); win(f, u, 1.7, 8, 11.7); if (!plain) k.block(TRIM, f, u - 1.25, u + 1.25, 12.1, 12.35, 0, 0.32); win(f, u, 1.5, 13.1, 15.8); if (tall) win(f, u, 1.35, 20.8, 23.1, false); }
      for (let i = 0; i <= n; i++) { const u = min(b - 0.45, max(a + 0.45, a + w * i)); k.block(TRIM, f, u - 0.6, u + 0.6, 7, 8, 0, 0.42); k.block(TRIM, f, u - 0.45, u + 0.45, 8, 16.2, 0, 0.3); k.block(TRIM, f, u - 0.62, u + 0.62, 16.2, 17.3, 0, 0.45); if (tall) k.block(TRIM, f, u - 0.4, u + 0.4, 19.6, 24, 0, 0.18); }
      k.mould(TRIM, f, a, b, [[0, 17.25], [0.3, 17.35], [0.3, 18.2], [0.75, 18.6], [1.05, 18.8], [1.1, 19.3], [0, 19.6]]); k.row(TRIM, f, a, b, 0.95, 0.4, 18.2, 18.65, 0.3, 0.8);
      if (tall) { k.pane(WALL, f, a, b, 19.5, 24.4, 0); k.mould(TRIM, f, a, b, [[0, 24], [0.3, 24.1], [0.75, 24.5], [0.8, 24.85], [0, 25]]); }
      rail(f, a, b, tall ? 25 : 19.6, 0.1);
    };
    /** A block. `on` says which part of each side is seen, as [from, to] along the map's own axis. */
    const block = (x0, x1, y0, y1, tall, on, roof = true) => {
      const plan = box(x0, x1, y0, y1), S = sides(plan), H = tall ? 25 : 19.6;
      for (const [i, r] of Object.entries(on)) { const f = S[i], m = i % 2 ? (y0 + y1) / 2 : (x0 + x1) / 2, [a, b] = r === 1 ? [-f.long / 2, f.long / 2] : +i === 0 || +i === 1 ? [r[0] - m, r[1] - m] : [m - r[1], m - r[0]]; front(f, a, b, tall); }
      k.lid(SLATE, plan, H);
      if (!roof) return;
      const [up, high] = tall ? [6, 8.4] : [4.4, 5.6], deep = min(x1 - x0, y1 - y0) / 2, side = min(3, deep * 0.4);
      s.skin(SLATE, [[-1, H], [-1 - side, H + up]].map(([e, y]) => lift(grow(plan, e), y)), { cap: false }); s.skin(COPPER, [[-0.75 - side, H + up - 0.15], [-0.75 - side, H + up + 0.2], [-min(deep - 0.4, side + 7), H + high]].map(([e, y]) => lift(grow(plan, e), y)));
      // The copper that covers the roof's four corners.
      const c0 = grow(plan, -0.95), c1 = grow(plan, -0.95 - side); c0.forEach((q, i) => s.bar(COPPER, [q[0], H + 0.05, -q[1]], [c1[i][0], H + up, -c1[i][1]], 1, 0.35));
      for (const [i, r] of Object.entries(on)) { const f = S[i], m = i % 2 ? (y0 + y1) / 2 : (x0 + x1) / 2, [a, b] = r === 1 ? [-f.long / 2, f.long / 2] : +i < 2 ? [r[0] - m, r[1] - m] : [m - r[1], m - r[0]], n = max(1, Math.floor((b - a - 6) / 9.2)); for (let j = 0; j < n; j++) { const u = a + 3 + ((b - a - 6) * (j + 0.5)) / n; k.block(COPPER, f, u - 0.95, u + 0.95, H + 0.8, H + 3.3, -4, -1.35); k.pane(GLASS, f, u - 0.6, u + 0.6, H + 1.1, H + 2.8, -1.3); } }
    };
    /** A square tower-like corner with its own copper roof. */
    const pavilion = (x0, x1, y0, y1) => { const p = box(x0, x1, y0, y1); s.skin(SLATE, [[-0.6, 19.6], [-2.6, 25.2]].map(([e, y]) => lift(grow(p, e), y)), { cap: false }); const deep = min(x1 - x0, y1 - y0) / 2; s.skin(COPPER, [[-2.3, 25.1], [-2.3, 25.5], [-(deep - 0.5), 28.4]].map(([e, y]) => lift(grow(p, e), y))); k.turned(COPPER, (x0 + x1) / 2, (y0 + y1) / 2, [[0.4, 28.3], [0.2, 29], [0.45, 29.5], [0.05, 30.4]], 8); };
    // Two tall blocks toward the river, each with a balcony of six columns.
    for (const [x0, x1] of [[33.8, 95.5], [-96.1, -36.6]]) {
      block(x0, x1, -4, 31.2, true, { 2: 1, 1: x0 > 0 ? [9.7, 31.2] : [16.8, 31.2], 3: x0 > 0 ? [16.2, 31.2] : [13.5, 31.2], ...(x0 > 0 ? { 0: 1 } : { 0: 1 }) });
      const c = (x0 + x1) / 2, f = sides(box(c - 12.6, c + 12.6, 31, 33.9)); for (let i = 0; i < 6; i++) column(c - 11.4 + i * 4.56, 33, 6.8, 17.3);
      k.pane(BASE, f[2], -12.6, 12.6, 0, 6.8, 0); for (const i of [1, 3]) k.pane(BASE, f[i], -1.45, 1.45, 0, 6.8, 0); for (let i = 0; i < 5; i++) win(f[2], -9.12 + i * 4.56, 2.2, 1, 5.4); k.lid(TRIM, box(c - 12.6, c + 12.6, 31, 33.9), 6.8);
      k.ledge(TRIM, box(c - 12.4, c + 12.4, 31, 33.7), [[0, 17.3], [0, 18.3], [0.7, 18.8], [0.75, 19.3], [0, 19.5]]); k.lid(TRIM, box(c - 12.4, c + 12.4, 31, 33.7), 19.5); k.lid(TRIM, box(c - 12.4, c + 12.4, 31, 33.7), 17.3, true); for (const i of [1, 2, 3]) rail(sides(box(c - 12.4, c + 12.4, 31, 33.7))[i], -(i === 2 ? 12.4 : 1.3), i === 2 ? 12.4 : 1.3, 19.5, 0);
    }
    // The ranges around the Lion Court, and the wings at both ends.
    block(95.4, 153.6, -38.7, 9.7, false, { 0: [119.3, 153.6], 1: 1, 2: 1 }); pavilion(140.6, 153.8, -3.2, 9.9); pavilion(140.6, 153.8, -38.9, -25.8); pavilion(99, 112, -3.4, 9.7);
    block(104.3, 119.2, -114.3, -38, false, { 1: [-114.3, -38.7], 3: [-68.6, -5.6] });
    block(7, 119.2, -114.8, -67.6, true, { 0: 1, 1: 1, 2: [22.5, 104.3], 3: 1 }); block(46.8, 78.4, -117.9, -114, true, { 0: 1 }, false);
    block(7.4, 22.5, -68, -5.7, false, { 1: [-67, -5.8], 3: [-68, -37.4] }); block(-25.8, 22.5, -37.4, -3.8, false, { 0: [-25.8, 8.4], 3: 1 }); pavilion(-25.9, -11, -37.5, -23);
    block(-159.2, -106.4, -39.4, 13.5, false, { 0: 1, 2: 1, 3: 1 }); block(-107, -95.5, -28.9, 13.5, false, { 0: 1, 2: 1 }); pavilion(-159.3, -146, 0.3, 13.6); pavilion(-159.3, -146, -39.5, -26.2);
    // Older, lower rooms at the south end.
    { const p = box(153.6, 180.3, -17, 2.2); for (const [i, f] of sides(p).entries()) if (i !== 3) { k.pane("ashlar #b3a48c", f, -f.long / 2, f.long / 2, 0, 7.6, 0); const n = Math.round(f.long / 5.4); for (let j = 0; j < n; j++) win(f, -f.long / 2 + (f.long * (j + 0.5)) / n, 1.4, 3, 5.2, false); k.mould(TRIM, f, -f.long / 2, f.long / 2, [[0, 7.4], [0.3, 7.6], [0.3, 7.9], [-0.4, 8]]); } k.lid("slate #8b8378", p, 7.7); }
    // The middle: open galleries of columns beside a portico with a gable.
    block(-37, 34, -4, 13, false, { 0: [-37, -25.8] }, false);
    for (const [a, b] of [[-36.6, -13.5], [9.8, 33.8]]) {
      const c = (a + b) / 2, half = (b - a) / 2, f = sides(box(a, b, -4, 13))[2], g = sides(box(a, b, 13, 16.6))[2]; front(f, -half, half, false);
      k.pane(BASE, g, -half, half, 0, 6.8, 0); for (let i = 0; i < 5; i++) { const u = -half + (2 * half * (i + 0.5)) / 5; win(g, u, 2.7, 0.3, 5.4); } k.mould(TRIM, g, -half, half, [[0, 6.3], [0.3, 6.5], [0.3, 6.85], [0, 7]]); k.lid(TRIM, box(a, b, 13, 16.6), 6.9); rail(g, -half, half, 6.9, 0);
      for (let i = 1; i < 5; i++) column(a + ((b - a) * i) / 5, 15.7, 6.9, 17.3, 0.58);
      const top = box(a, b, 14.6, 16.8); k.lid(TRIM, top, 17.3, true); k.mould(TRIM, sides(top)[2], -half, half, [[0, 17.3], [0, 18.3], [0.7, 18.8], [0.75, 19.3], [0, 19.5]]); k.lid(TRIM, box(a, b, 12, 16.8), 19.5); rail(sides(top)[2], -half, half, 19.5, 0);
      const attic = sides(box(a, b, -4, 11.5))[2]; k.pane(WALL, attic, -half, half, 19.5, 23.4, 0); for (let i = 0; i < 5; i++) win(attic, -half + (2 * half * (i + 0.5)) / 5, 1.5, 20.4, 22.5, false); k.mould(TRIM, attic, -half, half, [[0, 23.1], [0.4, 23.4], [0.4, 23.7], [0, 23.8]]); rail(attic, -half, half, 23.8, 0.1); k.lid(SLATE, box(a, b, -4, 11.5), 23.8); const rear = sides(box(a, b, -4, 11.5))[0]; k.pane(WALL, rear, -half, half, 19.5, 23.8, 0);
    }
    const X = -1.8, p = box(X - 11.7, X + 11.7, -4, 18.6), f = sides(p)[2], porch = box(X - 11.7, X + 11.7, 18, 21.4), g = sides(porch)[2];
    for (const i of [1, 2, 3]) k.pane(i === 2 ? WALL : BASE, sides(p)[i], -sides(p)[i].long / 2, sides(p)[i].long / 2, 0, 24, 0); for (const u of [-8.8, -4.4, 0, 4.4, 8.8]) { win(f, u, 1.7, 8, 11.7); win(f, u, 1.5, 13.1, 15.8); }
    for (const i of [1, 2, 3]) { const h = sides(porch)[i]; k.pane(BASE, h, -h.long / 2, h.long / 2, 0, 6.8, 0); k.mould(TRIM, h, -h.long / 2, h.long / 2, [[0, 6.3], [0.35, 6.5], [0.35, 6.85], [0, 7]]); } for (const u of [-5.4, 0, 5.4]) win(g, u, 2.7, 0.2, 5.6); k.lid(TRIM, porch, 6.95); rail(g, -11.7, 11.7, 6.95, 0);
    for (const u of [-10.8, -8.4, -3, 3, 8.4, 10.8]) column(X + u, 20.4, 6.95, 17.3, 0.66);
    k.lid(TRIM, porch, 17.3, true); k.ledge(TRIM, porch, [[0, 17.3], [0, 18.4], [0.6, 18.8], [0.75, 19.3]]); k.lid(TRIM, grow(porch, 0.75), 19.3); k.slab(TRIM, g, [[-12, 19.3], [12, 19.3], [0, 24]], -4, -0.4); for (const e of [-1, 1]) s.bar(TRIM, g.at(e * 12.5, 19.45, -0.6), g.at(0, 24.35, -0.6), 2.2, 0.45);
    // The dome. Its foot is a wide square with cut corners, and eight pairs of columns stand around the drum.
    const Y = 4.5, cut = (r, c, y) => [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]].map(([a, b]) => [X + a, y, -(Y + b)]);
    s.skin(WALL, [cut(12.6, 3.2, 19), cut(12.6, 3.2, 25.3)], { cap: false }); s.skin(TRIM, [cut(12.6, 3.2, 25), cut(13.3, 3.4, 25.5), cut(13.3, 3.4, 25.9), cut(12.4, 3.2, 26.1), cut(12.4, 3.2, 27.2), cut(11.6, 3, 27.3)]);
    k.turned(DOME, X, Y, [[10.9, 27.2], [10.9, 28.4], [8.7, 28.5], [8.7, 39.4], [9, 39.6]], 48);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4, h = { at: (u, y, d = 0) => { const q = 8.7 + d; return [X + q * cos(a) - u * sin(a), y, -(Y + q * sin(a) + u * cos(a))]; } }; win(h, 0, 1.9, 29.6, 33.3, true, -0.15); win(h, 0, 1.4, 35.2, 37, false, -0.15);
      const m = a + PI / 8; for (const t of [-0.11, 0.11]) k.turned(DOME, X + 10.1 * cos(m + t), Y + 10.1 * sin(m + t), [[0.75, 28.4], [0.75, 29.2], [0.58, 29.4], [0.5, 37], [0.75, 38.1], [0.75, 38.3]], 12);
      s.bar(DOME, [X + 8.4 * cos(m), 33.4, -(Y + 8.4 * sin(m))], [X + 9.3 * cos(m), 33.4, -(Y + 9.3 * sin(m))], 2.2, 10); s.bar(TRIM, [X + 8.4 * cos(m), 39, -(Y + 8.4 * sin(m))], [X + 11.1 * cos(m), 39, -(Y + 11.1 * sin(m))], 3.6, 1.5);
    }
    k.turned(TRIM, X, Y, [[8.8, 38.3], [9.1, 38.6], [9.7, 39.4], [9.7, 39.8], [9, 39.9], [9, 42], [9.5, 42.3], [9.5, 42.7], [9, 42.8]], 48);
    const shell = [[9.05, 42.7], [9.15, 44], [8.95, 46], [8.35, 48.2], [7.35, 50.3], [5.95, 52.2], [4.2, 53.7], [2.4, 54.6]]; k.turned(COPPER, X, Y, shell, 48); for (let i = 0; i < 16; i++) { const a = (i * PI) / 8; for (let j = 0; j + 1 < shell.length; j++) { const [r, y] = shell[j], [q, z] = shell[j + 1]; s.bar(COPPER, [X + (r + 0.05) * cos(a), y, -(Y + (r + 0.05) * sin(a))], [X + (q + 0.05) * cos(a), z, -(Y + (q + 0.05) * sin(a))], 0.6, 0.22); } }
    k.turned("copper #5f8576", X, Y, [[2, 54.4], [2, 55.6], [2.6, 56], [2.6, 56.5], [2, 56.7], [1.1, 57.5], [0.3, 58.3], [0.16, 60.5], [0.35, 60.9], [0.12, 61.3], [0.05, 65]], 16);
    // Prince Eugene of Savoy on horseback, in front of the entrance.
    { const x = X, n = 45, STATUE = "copper #5b8273"; s.box(TRIM, x, -n, 4.6, 7.4, 0, 0.7); s.box(TRIM, x, -n, 3.4, 6, 0.7, 4.6); s.box(TRIM, x, -n, 3.9, 6.5, 4.6, 5.1); rider(STATUE, x, n, 5.1, 90); }
    k.turn(turn);
    return save(k, "buda-castle", "Buda Castle", "r6486918", at, "The ranges follow OpenStreetMap's outline. The dome's height of 65 m is published. The cornices, roofs and drum are measured in an openly licensed photo from the Chain Bridge, by working out where it was taken, to within about 2 m. Windows, columns, the statue of Prince Eugene and all colors are estimated from photos on Wikimedia Commons. The sides toward the inner court and the west copy the river front.");
  },
  /** St Stephen's Basilica: a cross of high walls under a dome on a drum, two bell towers at the west front, and a round colonnade behind the choir. */
  basilica() {
    const at = [47.5009, 19.0539], turn = 8.65, k = masonry(), { s } = k, X = 3.3, Y = -11.1;
    const WALL = "ashlar #c6bba4", TRIM = "stone #d2c8b3", FOOT = "ashlar #b9a591", COPPER = "copper #5d736d", GLASS = "glass #3d464d", GOLD = "gold #d0ab55", { win, rail, column, curve, dome, gable, figure, pitched } = parts(k, TRIM, GLASS);
    /** A high wall with a niche window below, a small pair above, and a deep cornice. */
    const wall = (f, a, b, n, H = 31, giant = false) => {
      const w = (b - a) / n; k.pane(WALL, f, a, b, 0, H, 0); k.mould(FOOT, f, a, b, [[0.6, 0], [0.6, 2.2], [0.3, 2.5], [0, 2.6]]);
      k.mould(TRIM, f, a, b, [[0, H - 4.2], [0.25, H - 4], [0.25, H - 1.9], [0.9, H - 1.2], [1.3, H - 0.8], [1.4, H - 0.1], [0, H]]); k.row(TRIM, f, a, b, 1.2, 0.5, H - 1.9, H - 1.2, 0.25, 1);
      k.mould(TRIM, f, a, b, [[0, 16.3], [0.2, 16.4], [0.2, 16.9], [0, 17]]);
      for (let i = 0; i < n; i++) { const u = a + w * (i + 0.5); win(f, u, 1.9, 6.4, 11.2); k.slab(TRIM, f, [[u - 2, 12.2], [u + 2, 12.2], [u, 13.3]], 0, 0.5); k.block(TRIM, f, u - 1.7, u + 1.7, 5.6, 5.95, 0, 0.4); for (const e of [-0.65, 0.65]) win(f, u + e, 0.85, 19.6, 22.2); k.block(TRIM, f, u - 1.7, u + 1.7, 22.8, 23.1, 0, 0.35); k.block(TRIM, f, u - 1.6, u + 1.6, 18.8, 19.1, 0, 0.35); }
      if (giant) for (let i = 0; i <= n; i++) { const u = min(b - 0.9, max(a + 0.9, a + w * i)); k.block(TRIM, f, u - 0.95, u + 0.95, 2.6, 24.4, 0, 0.35); k.block(TRIM, f, u - 1.15, u + 1.15, 24.4, H - 4.2, 0, 0.6); }
    };
    // The long body and the arms, with a gable at the end of each arm.
    const body = sides(box(-34, 30.3, -25.4, 3.3)), arms = sides(box(-11, 17.1, -39.4, 17.2));
    for (const i of [0, 2]) wall(body[i], -body[i].long / 2, body[i].long / 2, 9); for (const i of [0, 2]) { wall(arms[i], -14, 14, 3, 31, true); gable(arms[i], 14.4, 31, 6.4); } for (const i of [1, 3]) wall(arms[i], -28.3, 28.3, 7);
    pitched("slate #7b807d", -35, 32, -25.4, 3.3, 31, 37.2, "x"); pitched("slate #7b807d", -11, 17.1, -39, 16.8, 31, 37.2, "y");
    // Lower side rooms fill the corners.
    for (const [x0, x1, y0, y1, on] of [[-24, -11, -38.1, -25, [0, 3]], [17, 25.5, -38, -25, [0, 1]], [-24, -11, 3, 16, [2, 3]], [17, 25.5, 3, 15.8, [1, 2]]]) { const p = box(x0, x1, y0, y1), S = sides(p); for (const i of on) wall(S[i], -S[i].long / 2, S[i].long / 2, 2, 25); k.lid("slate #83867f", p, 25); for (const i of on) rail(S[i], -S[i].long / 2, S[i].long / 2, 25, 0.1); }
    // The west front: a triumphal arch between pairs of giant pilasters, with a mosaic over the door.
    { const p = box(-36.8, -30, -25.4, 3.4), f = sides(p)[3], R = 5.6; for (const i of [0, 2]) k.pane(WALL, sides(p)[i], -3.4, 3.4, 0, 31, 0);
      k.wall(WALL, f, -14.4, 14.4, 0, 31, 0, [{ u0: -R, u1: R, y0: 2.6, y1: 25.6, deep: 4.6, arch: true, fill: (h, d) => { k.slab(WALL, f, [[-R, 2.6], [R, 2.6], [R, 20], [4, 23.9], [0, 25.6], [-4, 23.9], [-R, 20]], d - 0.1, d); k.slab("paint #6b5a3c", f, [[-4.6, 17.8], [4.6, 17.8], [4.2, 20.6], [2.6, 23], [0, 24], [-2.6, 23], [-4.2, 20.6]], d, d + 0.1); k.slab(GOLD, f, [[-1.4, 18], [1.4, 18], [0.9, 21.2], [0, 22.6], [-0.9, 21.2]], d, d + 0.18); k.pane("paint #33291f", f, -1.6, 1.6, 2.6, 9, d + 0.1); k.slab(TRIM, f, [[-2.6, 9.4], [2.6, 9.4], [0, 11]], d, d + 0.5); } }]);
      k.hoop(TRIM, f, [0, 20], [[R + 1.1, 0], [R + 1.1, 0.4], [R, 0.4], [R, 0]], 32, 0, 0.5); for (const e of [-1, 1]) { k.block(TRIM, f, min(e * 4.6, e * 6.8), max(e * 4.6, e * 6.8), 19, 20, -4, 0.4); const [x, , z] = f.at(e * 4.5, 0, -1.6); column(x, -z, 2.6, 19, 0.85); }
      for (const u of [-12.9, -8.8, 8.8, 12.9]) { k.block(TRIM, f, u - 1.25, u + 1.25, 2.6, 23.6, 0, 0.55); k.block(TRIM, f, u - 1.55, u + 1.55, 23.6, 26.8, 0, 0.95); }
      k.mould(FOOT, f, -14.4, -R, [[0.9, 0], [0.9, 2.3], [0, 2.7]]); k.mould(FOOT, f, R, 14.4, [[0.9, 0], [0.9, 2.3], [0, 2.7]]);
      k.mould(TRIM, f, -14.4, 14.4, [[0, 26.8], [0.7, 27], [0.7, 29.1], [1.4, 29.8], [1.8, 30.2], [1.9, 30.9], [0, 31]]); k.row(TRIM, f, -14.4, 14.4, 1.2, 0.5, 29.1, 29.8, 0.7, 1.4); k.pane("paint #9a5f4a", f, -8.8, 8.8, 27.5, 28.7, 0.73); gable(f, 14.6, 31, 6.6, -4, 0.3); for (let i = -7; i <= 7; i++) { const [x, , z] = f.at(i * 1.35, 0, 0.7); figure(TRIM, x, -z, 31.2, 0.8 + 1.35 * (1 - abs(i) / 8)); }
      for (let i = 0; i < 9; i++) s.box("stone #b7ab97", -37.6 - (9 - i) * 0.36, 11, (9 - i) * 0.72 + 1, 24, i * 0.29, (i + 1) * 0.29);
    }
    // Two bell towers in four steps, with clocks.
    for (const y of [-35.2, 13.1]) {
      const x = -29.3, p = (e) => box(x - e, x + e, y - e, y + e), S = sides(p(5.4)); for (const f of S) wall(f, -5.4, 5.4, 1); k.lid(TRIM, p(6), 31);
      const stage = (e, y0, y1, o = 0.5) => { for (const f of sides(p(e))) { k.pane(WALL, f, -e, e, y0, y1, 0); for (const q of [-1, 1]) k.block(TRIM, f, min(q * (e - 1.1), q * e), max(q * (e - 1.1), q * e), y0, y1 - 0.9, 0, 0.22); } k.ledge(TRIM, p(e), [[0, y1 - 1], [o * 0.6, y1 - 0.7], [o, y1 - 0.3], [o, y1]]); k.lid(TRIM, p(e + o), y1); };
      stage(4.7, 31, 41.2, 0.8); stage(4.5, 41.2, 50.8, 0.9); for (const f of sides(p(4.7))) { win(f, 0, 2.3, 33, 38); k.slab(TRIM, f, [[-2.5, 39], [2.5, 39], [0, 40.6]], 0, 0.6); } for (const f of sides(p(4.5))) { k.hoop(TRIM, f, [0, 45.6], [[1.75, 0], [1.75, 0.3], [1.35, 0.3]], 24); k.hoop("paint #1c2320", f, [0, 45.6], [[1.4, 0.12], [0.01, 0.12]], 24); for (const [u, v] of [[0.55, 0.45], [-0.15, 1.05]]) s.bar(GOLD, f.at(0, 45.6, 0.18), f.at(u, 45.6 + v, 0.18), 0.12); }
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.square(TRIM, x + a * 4.9, y + c * 4.9, [[0.45, 31], [0.45, 32.6], [0.02, 36]]); s.box(TRIM, x + a * 3.1, -(y + c * 3.1), 2, 2, 50.8, 60.6); figure(TRIM, x + a * 4.4, y + c * 4.4, 50.8, 1.2); }
      for (const f of sides(p(4))) { k.wall(WALL, f, -4, 4, 50.8, 60.6, 0, [{ u0: -1.6, u1: 1.6, y0: 51.8, y1: 58.6, deep: 0.9, arch: true }]); for (const e of [-1, 1]) k.block(TRIM, f, e * 2.9 - 0.55, e * 2.9 + 0.55, 51.4, 59.6, 0, 0.6); } s.box("glass #22282b", x, -y, 1.6, 1.6, 51, 60); k.turned("metal #6b5c3d", x, y, [[1.35, 53.4], [1.1, 54.2], [0.8, 55.6], [0.3, 56.1]], 14);
      k.ledge(TRIM, p(4), [[0, 60.2], [0.7, 60.8], [0.8, 61.4]]); k.lid(TRIM, p(4.8), 61.4); for (const f of sides(p(4.2))) gable(f, 2.6, 61.4, 1.5, -1.4, -0.1);
      k.turned(TRIM, x, y, [[3.6, 61.4], [3.6, 64.4], [3.9, 64.7], [3.9, 65]], 24); dome(COPPER, x, y, [[3.5, 65], [3.4, 66.4], [2.9, 67.9], [2, 69.1], [1.3, 69.6]], 8, 0.3, 24); k.turned(COPPER, x, y, [[1.3, 69.5], [1.5, 69.9], [0.95, 70.1], [0.9, 72.6], [1.25, 72.9], [0.95, 73.6], [0.5, 74.6], [0.25, 75.6]], 12); k.turned(GOLD, x, y, [[0.2, 75.5], [0.55, 76.2], [0.55, 76.7], [0.12, 77.3], [0.1, 78]], 10); s.bar(GOLD, [x, 77.6, -y], [x, 80, -y], 0.16); s.bar(GOLD, [x, 79.1, -(y - 0.7)], [x, 79.1, -(y + 0.7)], 0.16);
    }
    // The dome on its drum: three windows between each pair of corner piers.
    k.turned(WALL, X, Y, [[13.6, 31], [13.6, 41.5], [14, 41.9], [14, 42.6], [12.4, 43], [12.4, 55]], 48);
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2, f = curve(X, Y, 12.3, a); k.block(WALL, f, -3.4, 3.4, 42.4, 54.2, -1, 1.6); k.block(TRIM, f, -3.8, 3.8, 54.2, 55.8, -1, 2.1); k.slab(GLASS.replace("glass", "stone").replace("#3d464d", "#a89d88"), f, [[-1.2, 44.6], [1.2, 44.6], [1.2, 50.4], [0.85, 51.3], [0, 51.6], [-0.85, 51.3], [-1.2, 50.4]], 1.6, 1.66); for (const u of [-2.6, 2.6]) k.block(TRIM, f, u - 0.6, u + 0.6, 43, 54.2, 1.6, 2); const [x, , z] = f.at(0, 0, 1.9); figure(TRIM, x, -z, 44.6, 1.7); rail(f, -3.6, 3.6, 55.8, 2); for (const u of [-3.4, 3.4]) { const [p, , q] = f.at(u, 0, 1.7); k.turned(COPPER, p, -q, [[0.3, 57], [0.42, 57.8], [0.08, 58.6]], 8); }
      for (const t of [-0.36, 0, 0.36]) { const g = curve(X, Y, 12.4, a + PI / 4 + t); win(g, 0, 2.2, 45, 51.2, true, 0, 0.35); } for (const t of [-0.54, -0.18, 0.18, 0.54]) { const g = curve(X, Y, 12.4, a + PI / 4 + t); k.block(TRIM, g, -0.55, 0.55, 43, 53.6, -0.1, 0.55); }
      for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) rail(curve(X, Y, 13, a + PI / 4 + t), -1.65, 1.65, 55.6, 0.1);
      const g = curve(X, Y, 11.2, a + PI / 4); win(g, 0, 1.7, 57.4, 59.6, false, 0.1); gable(g, 1.9, 60, 1.1, -0.8, 0.5); const w = curve(X, Y, 9.6, a + PI / 4); k.block(COPPER, w, -0.8, 0.8, 67, 69.4, -2.6, 0.5); gable(w, 1.1, 69.4, 0.8, -2.6, 0.3, COPPER); k.pane(GLASS, w, -0.5, 0.5, 67.4, 69, 0.55);
    }
    k.turned(TRIM, X, Y, [[12.4, 53.6], [12.7, 53.9], [13.3, 54.9], [13.4, 55.6], [11.2, 55.8], [11.2, 60], [11.7, 60.4], [11.7, 60.9], [11.1, 61]], 48);
    dome(COPPER, X, Y, [[11.15, 60.9], [11.1, 62.6], [10.6, 65.4], [9.6, 68.4], [8.1, 71.4], [6.2, 74.2], [4.2, 76.4], [3.6, 76.9]], 16, 0.55);
    k.turned(COPPER, X, Y, [[3.6, 76.6], [4.3, 77.2], [4.3, 77.6], [4.1, 77.6], [4.1, 78.8], [4.2, 78.9], [4.2, 79.1], [2.2, 79.1], [2.2, 87.4], [2.9, 87.8], [2.9, 88.3], [2.3, 89.2], [1.3, 90.3], [0.6, 91.1]], 24); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; k.turned(COPPER, X + 2.75 * cos(a), Y + 2.75 * sin(a), [[0.4, 79], [0.3, 79.6], [0.28, 86.6], [0.42, 87.5]], 8); k.pane(GLASS, curve(X, Y, 2.05, a + PI / 8), -0.55, 0.55, 80, 86.6, 0.18); }
    k.turned(GOLD, X, Y, [[0.3, 91], [0.75, 91.8], [0.75, 92.4], [0.2, 93], [0.14, 93.4]], 12); s.bar(GOLD, [X, 93, -Y], [X, 96, -Y], 0.22); s.bar(GOLD, [X, 94.9, -(Y - 0.95)], [X, 94.9, -(Y + 0.95)], 0.22);
    // Behind the choir: a ring of columns under a balustrade with the twelve apostles, and a round choir above it.
    { const cx = 30.3, half = PI * 0.5, n = 16; for (let i = 0; i < n; i++) { const a = -half + (2 * half * (i + 0.5)) / n, w = 2 * 20 * Math.tan(half / n), f = curve(cx, Y, 19.4, a), g = curve(cx, Y, 21.6, a), v = 2 * 21.6 * Math.tan(half / n), t = half / n; k.pane(FOOT, g, -v / 2, v / 2, 0, 5.4, 0); k.mould(TRIM, g, -v / 2, v / 2, [[0, 5], [0.3, 5.2], [0.3, 5.6], [-2.2, 5.7]]); for (const u of [-0.7, 0.7]) win(g, u, 0.9, 2.2, 4, false, 0, 0.12); k.pane(WALL, f, -w / 2, w / 2, 5.4, 22, 0); win(f, 0, 1.6, 8.4, 13); win(f, 0, 1.2, 16, 18.4, false); const [x, , z] = curve(cx, Y, 20.9, a - t).at(0, 0); column(x, -z, 5.6, 20.9, 0.72); k.mould(TRIM, g, -v / 2, v / 2, [[-2.2, 20.9], [-0.1, 20.9], [-0.1, 22.7], [0.6, 23.5], [0.7, 24.3], [-0.3, 24.4]]); rail(g, -v / 2, v / 2, 24.4, -0.3); if (i % 2) { const [p, , q] = curve(cx, Y, 21.1, a - t).at(0, 0); s.box(TRIM, p, q, 1, 1, 24.4, 25.9); figure(TRIM, p, -q, 25.9, 1.35); } }
      k.turned("slate #83867f", cx, Y, [[21.4, 24.4], [10.8, 26]], 64); k.turned(WALL, cx, Y, [[10.8, 24], [10.8, 32.6]], 48); k.turned(TRIM, cx, Y, [[10.8, 32], [11.1, 32.4], [11.9, 33.3], [12, 34], [11, 34.2]], 48); k.turned("slate #7b807d", cx, Y, [[11.4, 34.1], [0.1, 37]], 48); for (let i = 0; i < 15; i++) win(curve(cx, Y, 10.8, -half + (2 * half * (i + 0.5)) / 15), 0, 1.3, 27.2, 30.8, true, 0, 0.3); }
    for (const [x, y] of [[28.7, -31.8], [28.7, 9.5]]) { const p = box(x - 3.3, x + 3.3, y - 3.4, y + 3.4); for (const f of sides(p)) { k.pane(WALL, f, -3.4, 3.4, 0, 31.6, 0); for (const u of [-1.1, 1.1]) win(f, u, 1.4, 26, 30); gable(f, 3.3, 32.4, 1.7, -1, 0.1); } k.ledge(TRIM, p, [[0, 31.4], [0.5, 31.9], [0.6, 32.4]]); k.lid(TRIM, grow(p, 0.6), 32.4); k.turned(TRIM, x, y, [[2.7, 32.4], [2.7, 35], [3, 35.3], [2.9, 36], [2.4, 37.6], [1.5, 38.7], [0.6, 39.3], [0.5, 40.6], [0.7, 40.9], [0.1, 43]], 20); }
    k.turn(turn);
    return save(k, "st-stephens-basilica", "St. Stephen's Basilica", "w313947864", at, "The plan follows OpenStreetMap's outline and parts. The heights of the dome, 96 m, and of the towers, 80 m, are published. The steps between them are measured in an openly licensed photo of the front, to within about 2 m. Windows, statues, ornaments and all colors are estimated from photos on Wikimedia Commons, and most statues are only rough shapes.");
  },
  /** The Széchenyi Baths: the older stone building with its domes on the south side, and yellow wings around the open pools. */
  baths() {
    const at = [47.51843, 19.08225], turn = 33.4, k = masonry(), { s } = k, X = -3.1, Y = -40;
    const STONE = "ashlar #d5c7a5", TRIM = "stone #ddd2b8", YELLOW = "paint #dcae57", DARK = "slate #4b4546", GLASS = "glass #4b4a4a", ROOF = "slate #82878a", BRONZE = "copper #6fa795", { win, rail, column, dome, gable, rider } = parts(k, TRIM, GLASS);
    const rings = G.baths.map((ring) => straight(ring, at, turn)), old = (x, y) => x > -53 && x < 46.8 && y < 5;
    // Everything stands on the outline from the map: stone walls for the old building, yellow ones around the pools.
    rings.forEach((ring, n) => { const plan = n ? ring.toReversed() : ring; for (const f of sides(plan)) { const o = old(...f.mid), H = o ? 9.6 : 8.4, h = f.long / 2, bays = Math.floor(f.long / 4.4); k.pane(o ? STONE : YELLOW, f, -h, h, 0, H, 0); k.pane(TRIM, f, -h, h, 0, 1.1, 0.06); k.mould(TRIM, f, -h, h, [[0, H - 1.5], [0.3, H - 1.3], [0.3, H - 0.9], [0.7, H - 0.5], [0.75, H], [-0.3, H + 0.02]]); k.block(TRIM, f, -h, h, H, H + 0.8, -0.35, 0); for (let i = 0; i < bays; i++) { const u = -h + (f.long * (i + 0.5)) / bays; win(f, u, 1.9, 2, o ? 6 : 5.8, !o); if (o) k.block(TRIM, f, u - 1.3, u + 1.3, 6.7, 7.2, 0, 0.3); k.block(TRIM, f, u - f.long / bays / 2 - 0.3, u - f.long / bays / 2 + 0.3, 1.1, H - 1.5, 0, 0.18); } } });
    { const flat = rings.map((r) => r.map((q) => new Vector2(...q))), all = rings.flat(); for (const t of ShapeUtils.triangulateShape(flat[0], flat.slice(1))) { const q = t.map((i) => all[i]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) > 0 ? q : [q[0], q[2], q[1]]; s.tri(ROOF, ...up.map(([x, y]) => [x, old(...q[0]) ? 9.5 : 8.35, -y])); } }
    /** A square room with a dome: `r` is half its width and the dome's radius, `low` the height of its cornice, and `tall` that of the tip. */
    const domed = (x, y, r, low, spring, crown, tall, horses = false) => {
      const p = box(x - r, x + r, y - r, y + r), c = r * 0.42, cut = (e, h) => [[-e + c, -e], [e - c, -e], [e, -e + c], [e, e - c], [e - c, e], [-e + c, e], [-e, e - c], [-e, -e + c]].map(([a, b]) => [x + a, h, -(y + b)]);
      s.skin(STONE, [cut(r, low), cut(r, spring - 1)], { cap: false }); s.skin(TRIM, [cut(r, spring - 1.3), cut(r + 0.5, spring - 0.8), cut(r + 0.6, spring - 0.3), cut(r - 0.4, spring)]);
      for (const [i, f] of sides(p).entries()) { const w = r * 0.62, y1 = spring - 2, y0 = y1 - r * 0.72; k.slab(TRIM, f, [[-w - 0.7, y0 - 0.4], [w + 0.7, y0 - 0.4], [w + 0.7, y1 - 0.8], [w * 0.7, y1 + 0.5], [0, y1 + 1], [-w * 0.7, y1 + 0.5], [-w - 0.7, y1 - 0.8]], 0, 0.35); k.slab(GLASS, f, [[-w, y0], [w, y0], [w, y1 - 1.2], [w * 0.7, y1 - 0.2], [0, y1 + 0.25], [-w * 0.7, y1 - 0.2], [-w, y1 - 1.2]], 0.3, 0.42); for (const u of [-w * 0.38, w * 0.38]) k.pane(TRIM, f, u - 0.16, u + 0.16, y0, y1 - 0.1, 0.5); for (const e of [-1, 1]) { const [a, , b] = f.at(e * (r - c), 0, -0.2); k.turned(TRIM, a, -b, [[0.4, spring], [0.3, spring + 0.5], [0.6, spring + 1], [0.65, spring + 1.4], [0.1, spring + 1.7]], 8); } }
      const R = r * 0.94, h = crown - spring; dome(DARK, x, y, [[R, spring], [R * 1.01, spring + h * 0.16], [R * 0.94, spring + h * 0.42], [R * 0.78, spring + h * 0.68], [R * 0.52, spring + h * 0.88], [R * 0.26, crown]], 12, 0.32, 36);
      for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2, q = R * 0.93; k.turned(DARK, x + q * cos(a), y + q * sin(a), [[0.8, spring + h * 0.3], [0.8, spring + h * 0.55], [0.1, spring + h * 0.62]], 10); }
      const t = r / 7, L = (tall - crown) / 10; k.turned(DARK, x, y, [[1.9 * t, crown - 0.4], [2, 0.3].map((v, i) => i ? crown + v : v * t), [1.25 * t, crown + 0.6 * L], [1.2 * t, crown + 3 * L], [1.6 * t, crown + 3.3 * L], [1.2 * t, crown + 4.2 * L], [0.45 * t, crown + 5 * L], [0.6 * t, crown + 5.5 * L], [0.16, crown + 6 * L], [0.1, crown + 8.4 * L], [0.28, crown + 8.7 * L], [0.05, tall]], 14);
      if (horses) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const m = [x + a * (r + 2.6), y + b * (r + 2.4)]; s.box(STONE, m[0], -m[1], 1.9, 3, low - 1, low + 1.8); rider(BRONZE, ...m, low + 1.8, b < 0 ? -90 - a * 25 : 90 + a * 25, 0.72); }
    };
    // The entrance hall with its gable on columns.
    { const hall = box(-13, 6.9, -53, -27), S = sides(hall); for (const [i, f] of S.entries()) { const h = f.long / 2; k.pane(STONE, f, -h, h, 0, 14.4, 0); for (let y = 1.6; y < 11; y += 1.1) k.mould(TRIM, f, -h, h, [[0.02, y], [0.02, y + 0.07]]); k.mould(TRIM, f, -h, h, [[0, 11.6], [0.3, 11.8], [0.3, 13.1], [0.9, 13.6], [1, 14.2], [0, 14.4]]); k.block(TRIM, f, -h, h, 14.4, 15.4, -0.4, 0); } k.lid(ROOF, hall, 14.6);
      const p = box(-9.7, 3.6, -56.9, -52), f = sides(p)[0]; k.lid(TRIM, p, 0.95); for (const i of [0, 1, 3]) k.pane(TRIM, sides(p)[i], -sides(p)[i].long / 2, sides(p)[i].long / 2, 0, 0.95, 0); for (let i = 0; i < 6; i++) s.box(TRIM, X, 57 + (6 - i) * 0.36, 15, (6 - i) * 0.72, 0, 0.16 * (i + 1)); for (const u of [-5.6, -3.6, 3.6, 5.6]) column(X + u, -55.8, 0.95, 11.6, 0.6, u ? TRIM : TRIM);
      k.lid(TRIM, p, 11.6, true); k.ledge(TRIM, p, [[0, 11.6], [0, 13], [0.6, 13.5], [0.7, 14.1]]); k.lid(TRIM, grow(p, 0.7), 14.1); gable(f, 7, 14.1, 2.9, -3.5, 0); const w = sides(box(-9.7, 3.6, -53.05, -52))[0]; k.pane("paint #3a2a22", w, -1.15, 1.15, 0.95, 5.2, 0.1); k.slab(TRIM, w, [[-1.9, 5.5], [1.9, 5.5], [0, 6.5]], 0, 0.4); k.slab(GLASS, w, [[-3, 7.4], [3, 7.4], [2.7, 8.9], [1.6, 10], [0, 10.4], [-1.6, 10], [-2.7, 8.9]], 0, 0.12); }
    domed(X, Y, 7.2, 14.4, 25.6, 32.4, 43, true);
    // Four smaller domes, two of them at the ends of the front.
    for (const e of [-1, 1]) {
      const x = X + e * 40.1, p = box(x - 8.6, x + 8.6, -58, -41), S = sides(p); for (const [i, f] of S.entries()) { const h = f.long / 2; k.pane(STONE, f, -h, h, 0, 10.4, 0); k.mould(TRIM, f, -h, h, [[0, 8.6], [0.3, 8.8], [0.3, 9.4], [0.8, 9.9], [0.85, 10.4]]); k.block(TRIM, f, -h, h, 10.4, 11.4, -0.4, 0.2); if (i) { for (const u of [-5, 0, 5]) win(f, u, 1.7, 2.2, 6.4, false); continue; } k.slab(GLASS, f, [[-2.2, 1.2], [2.2, 1.2], [2.2, 5.2], [1.5, 6.7], [0, 7.4], [-1.5, 6.7], [-2.2, 5.2]], 0, 0.15); for (const u of [-3.2, 3.2]) { const [a, , b] = f.at(u, 0, 0.9); column(a, -b, 0.6, 8.6, 0.55); } k.block(TRIM, f, -4.2, 4.2, 8.6, 10.6, 0, 1.7); k.block(TRIM, f, -4.2, 4.2, 0, 0.9, 0, 2.4); for (const u of [-6.6, 6.6]) win(f, u, 1.4, 2.6, 5, false); } k.lid(ROOF, p, 10.4);
      domed(x, -49.5, 5.9, 10.4, 17.6, 22.6, 32); const y = -2, q = box(x - 6, x + 6, y - 6, y + 6); for (const f of sides(q)) k.pane(STONE, f, -6, 6, 0, 11.5, 0); k.lid(ROOF, q, 11.5); domed(x, y, 5, 11.4, 16, 20, 29);
    }
    k.turn(turn);
    return save(k, "szechenyi-baths", "Széchenyi Baths", "r19023", at, "The walls stand on OpenStreetMap's outline. No published height was found: the domes, cornices and gable are measured by eye against people in openly licensed photos of the front, so they may be 2 to 3 m off. The two domes toward the pools, all windows, statues and colors are estimated from the same photos and one taken from a balloon.");
  },
  /** The Fisherman's Bastion: pale walls with arcades and a terrace on top, towers with pointed stone roofs, and King Stephen on horseback in its court. */
  bastion() {
    const O = [47.50231, 19.03481], at = spotFrom(O, -25, -45), k = masonry(), { s } = k, go = ([x, y]) => [x + 25, y + 45];
    const STONE = "ashlar #d8d0c0", TRIM = "stone #e0d9cb", CONE = "ashlar #cfc7b7", BRICK = "brick #a9694f", DARK = "glass #3a3a39", { win, curve, rider } = parts(k, TRIM, DARK);
    const ring = straight(G.bastion, O).map(go), H = 5.4;
    const slots = (f, a, b, y, d) => { k.block(TRIM, f, a, b, y - 0.35, y, -0.5, d + 0.22); k.block(STONE, f, a, b, y, y + 1.05, -0.4, d); k.row(DARK, f, a, b, 1.15, 0.16, y + 0.25, y + 0.8, d - 0.05, d + 0.02); };
    // The walls. Toward the river they go on down the hill, in brick between stone.
    for (const f of sides(ring)) { const h = f.long / 2, n = Math.floor(f.long / 2.9), outer = f.out[0] > 0.35; k.pane(STONE, f, -h, h, -1.2, H, 0); k.pane(outer ? BRICK : STONE, f, -h, h, -30, -1.2, 0); k.mould(TRIM, f, -h, h, [[0, -1.5], [0.35, -1.3], [0.35, -0.9], [0, -0.7]]); k.row(TRIM, f, -h, h, 0.7, 0.34, H - 0.75, H - 0.35, 0, 0.3); slots(f, -h, h, H, 0.12); if (f.long > 5) for (let i = 0; i < n; i++) { const u = -h + (f.long * (i + 0.5)) / n; win(f, u, 1.75, 0.6, 3.9, true, 0, 0.2); if (i) k.block(TRIM, f, u - f.long / n / 2 - 0.3, u - f.long / n / 2 + 0.3, outer ? -6 : 0, 4.4, 0, 0.4); } }
    k.lid("stone #bdb5a6", ring, H);
    /** A round tower: a drum with open arches, a row of small arches under the edge, and a pointed roof of stone with four little gables. */
    const tower = (x, y, r, y0, eaves, tip, { gables = true, arches = 8 } = {}) => {
      [x, y] = go([x, y]); k.turned(STONE, x, y, [[r + 0.6, -30], [r, y0], [r, eaves - 0.9]], 32); k.turned(TRIM, x, y, [[r, y0 + 0.2], [r + 0.3, y0 + 0.4], [r + 0.3, y0 + 0.75], [r, y0 + 0.9]], 32); k.turned(TRIM, x, y, [[r, eaves - 1.2], [r + 0.25, eaves - 0.9], [r + 0.5, eaves - 0.25], [r + 0.5, eaves + 0.05], [r + 0.2, eaves + 0.1]], 32);
      for (let i = 0; i < arches; i++) win(curve(x, y, r, (i * 2 * PI) / arches), 0, min(1.7, r * 0.42), y0 + 1.3, eaves - 1.7, true, -0.02, 0.22);
      const h = tip - eaves; k.turned(CONE, x, y, [[r + 0.45, eaves + 0.05], [r * 0.86, eaves + h * 0.1], [r * 0.66, eaves + h * 0.25], [r * 0.12, tip - h * 0.07], [r * 0.09, tip - h * 0.05]], 32); k.turned(TRIM, x, y, [[0.18, tip - h * 0.06], [0.42, tip - 0.45], [0.36, tip - 0.15], [0.02, tip]], 10);
      if (gables) for (let i = 0; i < 4; i++) { const f = curve(x, y, r * 0.86, PI / 4 + (i * PI) / 2); k.slab(TRIM, f, [[-0.7, eaves + 0.2], [0.7, eaves + 0.2], [0.7, eaves + h * 0.14], [0, eaves + h * 0.3], [-0.7, eaves + h * 0.14]], -1.6, 0.1); k.slab(DARK, f, [[-0.32, eaves + 0.5], [0.32, eaves + 0.5], [0.32, eaves + h * 0.1], [0, eaves + h * 0.13], [-0.32, eaves + h * 0.1]], 0.1, 0.14); }
    };
    tower(9.2, -26.6, 4.3, 5.4, 10.6, 21.5); tower(39, -56.4, 4.3, 5.4, 10.6, 21.5); tower(12.9, -70.4, 4.5, 5.4, 11, 22); tower(-39.4, 61.4, 3.8, 5.4, 10.4, 20.8); tower(-2.6, 11.4, 3, 5.4, 9.4, 17, { gables: false, arches: 6 });
    // The great north tower stands on two round terraces, with a slender stair tower at its side.
    { const [x, y] = go([-10.5, 62.8]); k.turned(STONE, x, y, [[11.9, -30], [11.6, 0], [11.6, 7.6]], 48); k.turned(STONE, x, y, [[8.4, 7.5], [8.4, 12.6]], 40); k.lid("stone #bdb5a6", Array.from({ length: 40 }, (_, i) => [x + 11.6 * cos((i * PI) / 20), y + 11.6 * sin((i * PI) / 20)]), 7.6); k.lid("stone #bdb5a6", Array.from({ length: 40 }, (_, i) => [x + 8.4 * cos((i * PI) / 20), y + 8.4 * sin((i * PI) / 20)]), 12.6);
      for (let i = 0; i < 24; i++) { const a = (i * PI) / 12; slots(curve(x, y, 11.6, a), -1.56, 1.56, 7.6, 0.05); slots(curve(x, y, 8.4, a), -1.14, 1.14, 12.6, 0.05); if (i % 2) win(curve(x, y, 8.4, a), 0, 1.2, 8.6, 11.4, true, 0, 0.2); win(curve(x, y, 11.6, a), 0, 1.2, 2.2, 5, true, 0, 0.2); }
      tower(-10.5, 62.8, 5.4, 12.6, 19.2, 33.5, { arches: 10 }); for (let i = 0; i < 20; i++) slots(curve(x, y, 5.9, (i * PI) / 10), -0.95, 0.95, 19.2, 0.05); tower(-18.4, 60.6, 2.6, 13.5, 20.5, 28, { arches: 8 }); }
    // The court is level, though the hill under it is not. King Stephen stands in its middle.
    { const floor = [[-20, -76], [8, -76], [32, -58], [17, -29], [0, -30], [-3, -14], [-12, 6], [-20, 6]].map(go); k.lid("stone #8d8d8c", floor, 0.42); for (const f of sides(floor)) k.pane("stone #a9a294", f, -f.long / 2, f.long / 2, 0, 0.42, 0);
      const [x, y] = go([7.4, -52]); k.turned(TRIM, x, y, [[4.2, 0.4], [4.2, 1.3], [3.9, 1.3], [3.9, 0.6]], 28); s.box(TRIM, x, -y, 5.6, 4, 0.4, 1.4); s.box(STONE, x, -y, 4.4, 2.7, 1.4, 5.2); s.box(TRIM, x, -y, 4.8, 3.1, 5.2, 5.7); rider("copper #6fa08f", x, y, 5.7, 200, 0.95); }
    return save(k, "fishermans-bastion", "Fisherman's Bastion", "r17948384", at, "The walls and the spots of the towers follow OpenStreetMap's outline. No published height was found: the terrace, towers and roofs are measured by eye in openly licensed photos against the towers' widths on the map, so they may be 2 to 3 m off. The stairs are left out. Arches, ornaments, the statue of King Stephen and all colors are estimated from the same photos on Wikimedia Commons.");
  },
  /** Matthias Church: a tall nave with colored tiles, a Gothic stone tower at one front corner and a lower one with a tiled roof at the other. */
  matthias() {
    const at = [47.502005,19.034252], turn = 21.5, k = masonry(), { s } = k, WALL = "ashlar #cfc8b9", TRIM = "stone #dcd6c8", TILE = "slate #b5673a", CREAM = "slate #d8c096", GREEN = "slate #4f7763", DARK = "metal #3c3532", GUTTER = "copper #6fa995", GLASS = "glass #3f4a55", { curve, spike } = parts(k, TRIM, GLASS), LOW = -4;
    /** A flat piece of roof, [east, north, up], counterclockwise from outside and with its eave first, under a lattice of pale diamonds. */
    const tiles = (ring, r = 0.78) => {
      const q = ring.map(([x, n, y]) => [x, y, -n]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / hypot(...a));
      for (let i = 1; i + 1 < q.length; i++) s.tri(TILE, q[0], q[i], q[i + 1]);
      const U = unit(sub(q[1], q[0])), N = unit(cross(U, sub(q.at(-1), q[0]))), V = cross(N, U), flat = q.map((a) => [dot(sub(a, q[0]), U), dot(sub(a, q[0]), V)]), inside = ([u, v]) => flat.every(([a, b], i) => { const [c, d] = flat[(i + 1) % flat.length]; return (c - a) * (v - b) - (d - b) * (u - a) > 0.05; });
      const put = (m, u, v, w, h) => { const c = [[u, v - w * 1.25], [u + w, v], [u, v + w * 1.25], [u - w, v]]; if (c.every(inside)) s.quad(m, ...c.map(([a, b]) => q[0].map((o, i) => o + U[i] * a + V[i] * b + N[i] * h))); return c.every(inside); };
      const us = flat.map((a) => a[0]), top = max(...flat.map((a) => a[1])); for (let j = 1; j * r * 1.36 < top; j++) for (let u = Math.floor(min(...us) / (2.18 * r)) * 2.18 * r + (j % 2 ? r * 1.09 : 0); u < max(...us); u += 2.18 * r) { const v = j * r * 1.36; if (put(CREAM, u, v, r, 0.04)) { put(TILE, u, v, r * 0.72, 0.07); put(GREEN, u, v, r * 0.36, 0.1); } }
      s.bar(GUTTER, q[0], q[1], 0.35, 0.3); for (let i = 1; i < q.length; i++) s.bar(TILE, q[i], q[(i + 1) % q.length], 0.28, 0.24);
    };
    /** A window with a pointed arch. */
    const lancet = (f, u, w, y0, y1, d = 0, split = true, g = 0.22) => { const r = w / 2, pts = (g) => [[u - r - g, y0 - g], [u + r + g, y0 - g], [u + r + g, y1 - w * 0.85], [u + (r + g) * 0.66, y1 - w * 0.32], [u, y1 + g * 1.4], [u - (r + g) * 0.66, y1 - w * 0.32], [u - r - g, y1 - w * 0.85]]; k.slab(TRIM, f, pts(g), d, d + 0.14); k.slab(GLASS, f, pts(0), d, d + 0.17); if (split) { k.pane(TRIM, f, u - 0.07, u + 0.07, y0, y1 - w * 0.75, d + 0.21); k.hoop(TRIM, f, [u, y1 - w * 0.72], [[w * 0.3, d + 0.18], [w * 0.3, d + 0.24], [w * 0.2, d + 0.24]], 10); } };
    const prop = (f, u, h) => { k.block(WALL, f, u - 0.55, u + 0.55, LOW, h * 0.55, 0, 1.7); k.block(WALL, f, u - 0.5, u + 0.5, h * 0.55, h - 0.8, 0, 1); k.slab(TRIM, f, [[u - 0.6, h * 0.55], [u + 0.6, h * 0.55], [u, h * 0.55 + 1.3]], 1, 1.7); const [x, , z] = f.at(u, 0, 0.5); spike(x, -z, h - 0.8); };
    const wall = (f, h, n, y0, y1, w = 2.4, props = true) => { const e = f.long / 2; k.pane(WALL, f, -e, e, LOW, h, 0); k.mould(TRIM, f, -e, e, [[0, h - 1], [0.15, h - 0.9], [0.4, h - 0.3], [0.45, h], [0, h]]); k.row(TRIM, f, -e, e, 0.75, 0.4, h - 1.5, h - 0.95, 0, 0.14); k.mould(TRIM, f, -e, e, [[0.25, LOW], [0.25, 0.9], [0, 1.2]]); for (let i = 0; i < n; i++) lancet(f, -e + (f.long * (i + 0.5)) / n, w, y0, y1); if (props) for (let i = 0; i <= n; i++) prop(f, min(e - 0.6, max(0.6 - e, -e + (f.long * i) / n)), h); };
    // The body, its long roof and the four cross roofs over the bays.
    const EAVE = 16.5, TOP = 24, AXIS = -1.8, body = sides(box(-18.5, 15, -15.1, 11.1)); wall(body[0], EAVE, 4, 4.4, 13.4); wall(body[2], EAVE, 4, 11.4, 14.6, 1.6); for (const i of [1, 3]) k.pane(WALL, body[i], -13.1, 13.1, LOW, EAVE, 0);
    tiles([[-27.4, -8.4, 17.6], [15, -8.4, 17.6], [15, AXIS, TOP], [-27.4, AXIS, TOP]]); tiles([[15, 4.8, 17.6], [-27.4, 4.8, 17.6], [-27.4, AXIS, TOP], [15, AXIS, TOP]]);
    for (const x of [-14.4, -6.3, 1.8, 9.9]) { const h = 21.6; for (const [e, y, ridge] of [[1, -15.3, -10.6], [-1, 11.3, 6.6]]) { const a = [x - e * 4.1, y, EAVE], b = [x + e * 4.1, y, EAVE], t = [x, ridge, h], m = [x, AXIS, h]; tiles([a, b, t]); tiles([b, [x + e * 4.1, AXIS, EAVE], m, t]); tiles([[x - e * 4.1, AXIS, EAVE], a, t, m]); k.turned(DARK, x, ridge, [[0.08, h], [0.2, h + 0.7], [0.05, h + 1.6]], 6); } }
    // The choir: seven sides of a twelve-sided room under a hipped roof.
    { const R = 6.5, cx = 26.6, cy = -1.5, ends = Array.from({ length: 6 }, (_, i) => { const a = -PI / 2 + (i * PI) / 5; return [cx + R * cos(a), cy + R * sin(a)]; }), plan = [[15, cy - R], ...ends, [15, cy + R]], H = 17.6; for (const f of sides(plan)) { if (f.long > 12.5) continue; const n = f.long > 8 ? 2 : 1; wall(f, H, n, 9.6, 14.4, 1.7); for (let i = 0; i < n; i++) lancet(f, -f.long / 2 + (f.long * (i + 0.5)) / n, 1.4, 1.6, 7.6, 0, false); }
      const rim = ends.map(([x, y]) => [cx + (x - cx) * 1.06, cy + (y - cy) * 1.06, H]), tip = [cx, cy, TOP]; tiles([[15, cy - R * 1.06, H], rim[0], tip, [15, cy, TOP]]); tiles([rim[5], [15, cy + R * 1.06, H], [15, cy, TOP], tip]); for (let i = 0; i < 5; i++) tiles([rim[i], rim[i + 1], tip], 0.6); k.turned(DARK, cx, cy, [[0.12, TOP], [0.3, TOP + 0.8], [0.06, TOP + 1.6], [0.04, TOP + 3]], 6); }
    // The gabled end of the south arm, with a stair turret, and the balcony beside it.
    { const f = body[0], u = 9.9 + 1.75; k.slab(WALL, f, [[u - 4.4, EAVE], [u + 4.4, EAVE], [u, EAVE + 7.4]], -1, 0.25); for (const e of [-1, 1]) { s.bar(TRIM, f.at(u + e * 4.7, EAVE, -0.3), f.at(u, EAVE + 7.8, -0.3), 1.4, 0.4); lancet(f, u + e * 0.9, 0.9, EAVE + 0.8, EAVE + 3.8, 0.25, false); } k.hoop(TRIM, f, [u, EAVE + 5], [[0.75, 0.25], [0.75, 0.4], [0.5, 0.4]], 14); spike(9.9, -15.2, EAVE + 7, 0.6);
      const x = 15.6, y = -15.4; for (let i = 0; i < 8; i++) { const g = curve(x, y, 1.9, (i * PI) / 4); k.pane(WALL, g, -0.79, 0.79, LOW, 18.6, 0); k.pane(TRIM, g, -0.76, 0.76, 18.6, 21.4, -0.06); lancet(g, 0, 0.7, 18.9, 20.9, -0.05, false, 0.1); k.slab(TRIM, g, [[-0.85, 21.3], [0.85, 21.3], [0, 22.9]], -0.3, 0.1); } k.turned(TRIM, x, y, [[2, 21.3], [0.2, 28.6], [0.35, 28.9], [0.05, 29.6]], 8); k.turned(DARK, x, y, [[0.1, 29.4], [0.3, 30], [0.06, 31]], 6);
      const b = box(15, 20.9, -14.2, -7.9); for (const i of [0, 1]) wall(sides(b)[i], 9.6, 2, 3, 7.4, 1.6); k.lid(TRIM, b, 9.6); for (const i of [0, 1]) { const g = sides(b)[i], e = g.long / 2; k.block(TRIM, g, -e, e, 10.5, 10.7, -0.3, 0); k.row(TRIM, g, -e, e, 0.6, 0.22, 9.6, 10.5, -0.25, -0.05); } }
    // Lower rooms on the north side, and the round chapel at their end.
    { const p = box(-18.5, 20, 11.1, 19.1), S = sides(p); wall(S[2], 9, 6, 2.4, 6.8, 1.5); k.pane(WALL, S[1], -4, 4, LOW, 9, 0); k.pane(WALL, S[3], -4, 4, LOW, 9, 0); tiles([[20, 19.4, 9], [-18.5, 19.4, 9], [-18.5, 11.1, 12.4], [20, 11.1, 12.4]]); for (const x of [-18.5, 20]) k.slab(WALL, sides(p)[x > 0 ? 1 : 3], x > 0 ? [[-4, 9], [4, 9], [-4, 12.4]] : [[-4, 9], [4, 9], [4, 12.4]], -0.4, 0);
      const q = box(4.7, 14.1, 11, 19.3), f = sides(q)[2]; wall(f, 15, 1, 4, 12, 2.6); k.pane(WALL, sides(q)[1], -4.2, 4.2, LOW, 15, 0); k.pane(WALL, sides(q)[3], -4.2, 4.2, LOW, 15, 0); k.slab(WALL, f, [[-4.7, 15], [4.7, 15], [0, 20.5]], -0.7, 0); tiles([[4.4, 19.2, 15], [4.4, 5, 15], [9.4, 5, 20.4], [9.4, 19.2, 20.4]]); tiles([[14.4, 5, 15], [14.4, 19.2, 15], [9.4, 19.2, 20.4], [9.4, 5, 20.4]]);
      const c = [27.6, 16.1], r = 3.1; k.lid(TRIM, box(19.7, 27.5, 4.8, 17.5), 9.4); for (const i of [1, 2]) k.pane(WALL, sides(box(19.7, 27.2, 4.8, 17.5))[i], -6.35, 6.35, LOW, 9.4, 0); for (let i = 0; i < 8; i++) { const g = curve(...c, r, (i * PI) / 4), h = r * 0.415, P = (y, d, e) => { const v = g.at(e * (h + d * 0.42), y, d); return [v[0], -v[2], v[1]]; }; k.pane(WALL, g, -h, h, LOW, 11, 0); lancet(g, 0, 1, 4.5, 8.6, 0, false); k.block(TRIM, g, -h - 0.1, h + 0.1, 10.4, 11, 0, 0.25); tiles([P(11, 0.4, -1), P(11, 0.4, 1), [...c, 17]], 0.42); } }
    // The front between the towers: a deep door, a rose window and a tall gable full of narrow openings.
    { const f = sides(box(-27.5, -20, -5.9, 2.2))[3]; k.pane(WALL, f, -4.05, 4.05, LOW, 18.6, 0); k.hoop(TRIM, f, [0, 11.4], [[3, 0], [3, 0.3], [2.5, 0.3], [2.3, 0.1]], 32); k.hoop(GLASS, f, [0, 11.4], [[2.4, 0.1], [0.01, 0.1]], 32); for (let i = 0; i < 6; i++) { const a = (i * PI) / 3, w = [1.45 * cos(a), 11.4 + 1.45 * sin(a)]; k.hoop(TRIM, f, w, [[0.78, 0.1], [0.78, 0.24], [0.6, 0.24]], 12); } k.hoop(TRIM, f, [0, 11.4], [[0.6, 0.1], [0.6, 0.24], [0.42, 0.24]], 12);
      k.block(WALL, f, -3.6, 3.6, LOW, 7.2, 0, 1.5); k.block(GUTTER, f, -3.8, 3.8, 7.2, 7.5, 0, 1.8); lancet(f, 0, 4.4, 0, 6.6, 1.5, false, 0.35); k.slab("paint #3d2c22", f, [[-1.7, 0], [1.7, 0], [1.7, 4.2], [0, 5.6], [-1.7, 4.2]], 1.6, 1.75); k.block(TRIM, f, -4.05, 4.05, 18, 18.6, 0, 0.4); k.row(TRIM, f, -4.05, 4.05, 0.75, 0.4, 17.4, 18, 0, 0.2);
      k.slab(WALL, f, [[-4.7, 18.6], [4.7, 18.6], [0, 27.4]], -0.9, 0); for (const e of [-1, 1]) { s.bar(TRIM, f.at(e * 4.9, 18.6, -0.45), f.at(0, 27.8, -0.45), 1.3, 0.35); for (let i = 1; i < 9; i++) s.box(TRIM, ...((q) => [q[0], q[2]])(f.at(e * 4.9 * (1 - i / 9), 0, -0.2)), 0.3, 0.3, 18.8 + (9.2 * i) / 9, 19.4 + (9.2 * i) / 9); } for (const [u, h] of [[-3, 21.2], [-2, 22.6], [-1, 24.3], [0, 25.6], [1, 24.3], [2, 22.6], [3, 21.2]]) lancet(f, u, 0.6, 19, h, 0, false, 0.12); spike(-27, -1.8, 27.2, 0.45); }
    // The lower tower, whose roof has a small spire at each corner.
    { const p = box(-27.6, -18.4, 2.2, 12.3), c = [-23, 7.25], S = sides(p); for (const f of S) { const h = f.long / 2; k.pane(WALL, f, -h, h, LOW, 17.8, 0); k.block(TRIM, f, -h, h, 12.2, 12.6, 0, 0.3); k.block(TRIM, f, -h, h, 17.3, 17.8, 0, 0.4); k.row(TRIM, f, -h, h, 0.8, 0.42, 16.7, 17.3, 0, 0.2); lancet(f, 0, 0.95, 4.6, 9.6, 0, false); for (const u of [-1.1, 0, 1.1]) lancet(f, u, 0.75, 13.4, 16, 0, false, 0.1); for (const u of [-3.4, 3.4]) lancet(f, u, 0.6, 13.6, 15.8, 0, false, 0.1); k.block(WALL, f, -0.95, 0.95, 17.8, 19.2, -2, -0.1); k.slab(TRIM, f, [[-1.2, 19.2], [1.2, 19.2], [0, 20.6]], -2.4, 0); }
      const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, v]) => [c[0] + e * 4.1, c[1] + v * 4.5, 17.8]); for (let i = 0; i < 4; i++) tiles([a[i], a[(i + 1) % 4], [...c, 31.4]], 0.62); k.turned(DARK, ...c, [[0.3, 31], [0.12, 32], [0.3, 32.4], [0.06, 32.9], [0.05, 35.6]], 8); s.bar(DARK, [c[0], 34.4, -(c[1] - 0.7)], [c[0], 34.4, -(c[1] + 0.7)], 0.1);
      for (const [e, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = [c[0] + e * 3.5, c[1] + v * 3.95], g = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o[0] + i * 1.35, o[1] + j * 1.35, 17.8]); for (let i = 0; i < 4; i++) tiles([g[i], g[(i + 1) % 4], [...o, 24]], 0.36); k.turned(DARK, ...o, [[0.12, 23.7], [0.22, 24.4], [0.04, 25.8]], 6); } }
    // The great tower: a square foot, three tall stages with eight sides, a crown of open stonework and the spire.
    { const [x, y] = [-22.95, -10.75], p = box(-27.8, -18.1, -15.6, -5.9), around = (r, g) => { for (let i = 0; i < 8; i++) g(curve(x, y, r, (i * PI) / 4), r * 0.4142, i); }; for (const f of sides(p)) { const h = f.long / 2; k.pane(WALL, f, -h, h, LOW, 13.6, 0); lancet(f, 0, 1.1, 7, 12, 0, false); lancet(f, 0, 1.2, 1.5, 4, 0, false); for (const y1 of [5.4, 13.6]) k.block(TRIM, f, -h - 0.2, h + 0.2, y1 - 0.5, y1, 0, 0.35); for (const e of [-1, 1]) { k.block(WALL, f, min(e * (h - 1.5), e * h), max(e * (h - 1.5), e * h), LOW, 12.6, 0, 1.1); for (const [u, z] of [[h - 1.3, 1], [h - 0.3, 1.5]]) { const [a, , b] = f.at(e * u, 0, 0.4); spike(a, -b, 12.6 + z, z); } } } k.lid(TRIM, p, 13.6);
      for (const [y0, y1, w0, w1] of [[13.6, 24, 15.6, 22], [24, 33.7, 25, 31.4], [33.7, 46.7, 34.6, 41]]) around(4.75, (f, h) => { k.pane(WALL, f, -h, h, y0, y1, 0); k.block(TRIM, f, -h - 0.45, -h + 0.45, y0, y1, -0.5, 0.35); k.block(TRIM, f, -h - 0.2, h + 0.2, y1 - 0.45, y1, 0, 0.5); k.slab(TRIM, f, [[-1.4, w0], [1.4, w0], [1.4, w1 - 1.6], [0.8, w1], [0, w1 + 0.9], [-0.8, w1], [-1.4, w1 - 1.6]], 0, 0.2); k.slab(WALL, f, [[-1.1, w0 + 0.1], [1.1, w0 + 0.1], [1.1, w1 - 1.7], [0.6, w1 - 0.3], [0, w1 + 0.3], [-0.6, w1 - 0.3], [-1.1, w1 - 1.7]], 0.2, 0.24); lancet(f, 0, 0.95, w0 + 0.3, w1 - 0.7, 0.2, true, 0.1); for (const e of [-1, 1]) s.bar(TRIM, f.at(e * 1.5, w1 - 1, 0.25), f.at(0, w1 + 2, 0.3), 0.3); });
      around(5, (f, h, i) => { k.block(TRIM, f, -h, h, 46.7, 47, -0.4, 0.5); k.block(TRIM, f, -h, h, 47.8, 48, 0.1, 0.45); k.row(TRIM, f, -h, h, 0.42, 0.2, 47, 47.8, 0.15, 0.35); k.row(TRIM, f, -h, h, 0.6, 0.3, 45.4, 46.7, 0, 0.35); const [a, , b] = f.at(-h, 0, 0.1); spike(a, -b, 46.5, 1.35); if (i % 2) { const [c, , d] = f.at(0, 0, 0.1); k.turned(TRIM, c, -d, [[0.1, 43.2], [1, 44.8], [1, 49.8], [1.15, 50], [0.05, 53]], 8); } });
      around(2.9, (f, h) => { k.pane(WALL, f, -h, h, 46.7, 56.2, 0); lancet(f, 0, 1, 48.6, 54.4, 0, true, 0.12); }); around(3.75, (f, h) => { const [a, , b] = f.at(-h, 0); k.square(TRIM, a, -b, [[0.24, 46.8], [0.2, 55.4]]); k.slab(TRIM, f, [[-h, 54.6], [-h + 0.35, 54.6], [0, 55.8], [h - 0.35, 54.6], [h, 54.6], [h, 56.4], [-h, 56.4]].filter((_, i) => i !== 1 && i !== 2 && i !== 3), -0.2, 0.15); k.row(TRIM, f, -h, h, 0.42, 0.2, 56.4, 57.2, -0.1, 0.1); k.block(TRIM, f, -h, h, 57.2, 57.4, -0.15, 0.15); spike(a, -b, 55.6, 0.95); }); k.lid(TRIM, Array.from({ length: 8 }, (_, i) => [x + 3.9 * cos((i + 0.5) * PI / 4), y + 3.9 * sin((i + 0.5) * PI / 4)]), 56.4);
      around(2.35, (f, h) => { const a = f.at(-h, 56.4), b = f.at(h, 56.4), g = (r, y1) => curve(0, 0, r, 0); s.tri(WALL, a, b, [x, 74.5, -y]); const tip = [x, 74.5, -y]; for (let j = 0; j < 14; j++) { const t = 0.04 + j * 0.06, q = a.map((v, i) => mix(v, tip[i], t)); s.box(TRIM, q[0], q[2], 0.42, 0.42, q[1], q[1] + 0.45); } s.bar(TRIM, a, tip, 0.24); });
      k.turned(TRIM, x, y, [[0.45, 71.6], [0.6, 72], [0.35, 72.4], [1, 73.4], [0.45, 74], [0.85, 75], [0.35, 75.8], [0.3, 76.2], [0.03, 76.57]], 8); }
    // The south porch under its tiled roof, and the slender dark spire over the crossing.
    { const p = box(-18.7, -11.5, -21.4, -15), S = sides(p); for (const i of [0, 1, 3]) { const f = S[i], h = f.long / 2; k.pane(WALL, f, -h, h, LOW, 8.4, 0); k.block(TRIM, f, -h, h, 7.9, 8.4, 0, 0.35); lancet(f, 0, i ? 2.2 : 3.8, 0, 7, 0.05, true, 0.35); for (const u of [-h + 0.4, h - 0.4]) prop(f, u, 8.6); k.row(TRIM, f, -h, h, 0.5, 0.24, 8.4, 9.2, -0.2, 0); k.block(TRIM, f, -h, h, 9.2, 9.4, -0.25, 0.05); } const c = [-15.1, -16.2]; tiles([[-18.3, -21, 8.6], [-11.9, -21, 8.6], [...c, 14.2]], 0.55); tiles([[-11.9, -21, 8.6], [-11.9, -15, 8.6], [...c, 14.2]], 0.55); tiles([[-18.3, -15, 8.6], [-18.3, -21, 8.6], [...c, 14.2]], 0.55); }
    { const [x, y] = [9.9, AXIS]; k.turned(DARK, x, y, [[1.35, 22], [1.25, 28], [1.7, 28.6], [1.7, 29]], 8); for (let i = 0; i < 8; i++) { const f = curve(x, y, 1.35, (i * PI) / 4); k.pane(DARK, f, -0.56, 0.56, 29, 31.6, 0); lancet(f, 0, 0.6, 29.3, 31.2, 0, false, 0.05); const [a, , b] = curve(x, y, 1.75, (i * PI) / 4 + PI / 8).at(0, 0); k.turned(DARK, a, -b, [[0.12, 28.8], [0.1, 32], [0.02, 33]], 5); } k.turned(DARK, x, y, [[1.75, 31.5], [1.2, 32.6], [0.14, 38.4]], 8); k.turned("gold #c9a24c", x, y, [[0.12, 38.3], [0.35, 38.8], [0.1, 39.3], [0.05, 41]], 8); s.bar("gold #c9a24c", [x, 40.2, -(y - 0.5)], [x, 40.2, -(y + 0.5)], 0.1); }
    k.turn(turn);
    return save(k, "matthias-church", "Matthias Church", "w37135081", at, "The plan follows OpenStreetMap's outline and parts. The tower's height over the pavement, 76.57 m, and its lower gallery at about 46.7 m are published. All other heights are measured in an openly licensed photo against those two, to within about 2 m. Windows, tracery, statues, the pattern of the tiles and all colors are simplified from photos on Wikimedia Commons.");
  },
  /** Szabadság Bridge: green steel trusses that rise to two portals, each with a pair of spires and a bronze bird on a ball. */
  liberty() {
    const at = [47.485725, 19.0549], turn = 37.33, k = masonry(), { s } = k, T = 87.75, END = 166.8, M = 6.45, IRON = "metal #47705a", DARK = "metal #375848", STONE = "ashlar #c3b8a2", TRIM = "stone #cdc3ae", PATH = "concrete #8f8b83", GOLD = "gold #c9a24c";
    const D = (x) => { const a = abs(x), w = x < 0 ? 17.5 : 16.3, e = x < 0 ? 18.5 : 12.4; return a <= T ? 17.6 - (17.6 - w) * (a / T) ** 2 : a <= END ? mix(w, e, (a - T) / (END - T)) : x < 0 ? mix(e, 17.2, min(1, (a - END) / 50)) : mix(e, 10.9, min(1, (a - END) / 28)); };
    /** The height of the upper beam over the road. */
    const H = (x) => { const a = abs(x); return a <= T ? 3 + 14.3 * max(0, (a / T - 0.2) / 0.8) ** 1.65 : 1.5 + 15.8 * (1 - (a - T) / (END - T)) ** 1.5; }, { p, steps, run, fence, pier } = bridging(s, D);
    run(DARK, -END, END, -M, M, -0.3, -0.9);
    for (const e of [-1, 1]) {
      const m = e * M; run(PATH, -END, END, min(e * 6.8, e * 9.9), max(e * 6.8, e * 9.9), 0.05, -0.25); run(IRON, -END, END, min(e * 9.8, e * 10), max(e * 9.8, e * 10), 0, -0.7); fence(IRON, -END, END, e * 9.9);
      for (const [a, b, n] of [[-END, -T, 13], [-T, T, 30], [T, END, 13]]) { const q = steps(a, b, (b - a) / n); q.forEach((x, i) => {
        const low = D(x) - 1.5, y = D(x) + H(x); s.bar(IRON, p(x, low, m), p(x, y, m), 0.4, 0.5); s.bar(DARK, p(x, D(x) - 0.75, e * 6.4), p(x, D(x) - 0.4, e * 9.8), 0.25, 0.5); if (e > 0) s.bar(DARK, p(x, low + 0.3, -M), p(x, low + 0.3, M), 0.35, 0.8);
        if (!i) return; const o = q[i - 1], lo = D(o) - 1.5, yo = D(o) + H(o); s.bar(IRON, p(o, yo, m), p(x, y, m), 0.75, 0.65); s.bar(IRON, p(o, lo, m), p(x, low, m), 0.7, 0.75); const up = abs(x) > abs(o) === (abs(x + o) / 2 < T) ? [p(o, lo, m), p(x, y, m)] : [p(o, yo, m), p(x, low, m)]; s.bar(IRON, ...up, 0.34, 0.45); if (e > 0 && H(x) > 7.5 && abs(x) !== T) s.bar(DARK, p(x, y, -M), p(x, y, M), 0.3, 0.35);
      }); }
    }
    for (const x of [-T, T]) {
      const d = D(x); pier(STONE, TRIM, x, 4, 9, -2, 11.6); s.box(STONE, x, 0, 6, 16, 11.4, 12.6); for (const m of [-M, M]) {
        k.square(IRON, x, m, [[1.5, 12.4], [1.1, d - 1.5]]); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(IRON, x + i * 0.72, -(m + j * 0.72), 0.42, 0.42, d - 1.5, 35); for (let y = d; y < 34.5; y += 1.7) for (const f of sides(box(x - 0.85, x + 0.85, m - 0.85, m + 0.85))) { s.bar(DARK, f.at(-0.7, y, -0.12), f.at(0.7, y + 1.7, -0.12), 0.13); s.bar(DARK, f.at(0.7, y, -0.12), f.at(-0.7, y + 1.7, -0.12), 0.13); } k.square(DARK, x, m, [[0.55, d - 1.5], [0.55, 35]]);
        k.square(IRON, x, m, [[1.15, 34.8], [1.3, 35.3], [1.3, 35.8], [0.85, 36.2], [0.75, 39.4], [1.1, 39.8], [1.1, 40.2], [0.6, 40.8], [0.35, 43.6], [0.5, 43.9]]); for (const f of sides(box(x - 0.85, x + 0.85, m - 0.85, m + 0.85))) k.slab(IRON, f, [[-0.7, 35.8], [0.7, 35.8], [0, 38.4]], -0.2, 0.15); k.turned(GOLD, x, m, [[0.1, 43.9], [0.55, 44.3], [0.65, 44.75], [0.55, 45.2], [0.1, 45.5]], 14);
        lump(s, "copper #4f6f62", [x, 46.4, m], [0.45, 0.85, 0.4], 0); for (const v of [-1, 1]) s.bar("copper #4f6f62", [x, 46.6, -(m + v * 0.3)], [x, GAUGE + 46, -(m + v * 1.7)], 0.8, 0.2);
      }
      const q = box(x - 0.6, x + 0.6, -5.4, 5.4); for (const i of [1, 3]) { const f = sides(q)[i]; k.wall(IRON, f, -5.4, 5.4, 26, 33.4, 0, [{ u0: -4.2, u1: 4.2, y0: 26, y1: 31.4, deep: 0.6, arch: true }]); k.block(IRON, f, -5.4, 5.4, 33.1, 33.7, 0, 0.35); k.row(IRON, f, -5.2, 5.2, 0.8, 0.3, 33.7, 34.6, -0.3, 0); k.slab(GOLD, f, [[-0.9, 32.6], [0, 31.7], [0.9, 32.6], [0.9, 34.6], [-0.9, 34.6]], 0.3, 0.6); } k.lid(IRON, q, 33.6); k.slab(TRIM, sides(q)[1], [[-1.1, 34.6], [1.1, 34.6], [0.8, 35.6], [0, 36.2], [-0.8, 35.6]], -0.9, -0.3);
    }
    for (const e of [-1, 1]) { const y = D(e * END); s.box(STONE, e * (END + 4), 0, 8, 21, 2, y - 0.3); for (const m of [-1, 1]) { s.box(STONE, e * (END + 3), -m * 10.4, 6, 2.4, y - 1, y + 3.4); s.box(TRIM, e * (END + 3), -m * 10.4, 6.5, 2.9, y + 3.4, y + 3.9); s.box(STONE, e * (END + 16), -m * 10.4, 20, 0.6, y - 3, y + 1.1); } }
    const base = +D(0).toFixed(1); k.lower(base - 0.2); k.turn(turn); const spot = (x) => spotFrom(at, ...turned(x, 0, turn));
    return save(k, "szabadsag-bridge", "Szabadság Bridge", "w197315957", at, "The line and the piers are from OpenStreetMap. Published: 333.6 m long, 20.1 m wide, and the birds 46 m over the zero of the water gauge. The road's height over the river, the trusses' curve and the portals are measured by eye in openly licensed photos, to within about 2 m. The lattice and all colors are simplified from the same photos on Wikimedia Commons.", { road: { height: base, width: 20, ends: [spot(-END), spot(END)], along: [-215, -190, -END, -128, -T, -45, 0, 45, T, 128, END, 194, 215].map((x) => [...spot(x), +D(x).toFixed(2)]) } });
  },
  /** Elisabeth Bridge: a white suspension bridge with one pair of slender legs on each bank. */
  elisabeth() {
    const at = [47.49088, 19.0491475], turn = 27.8, k = masonry(), { s } = k, T = 144.5, END = 189.3, M = 10.2, TOP = 44, WHITE = "paint #e6e7e4", SHADE = "metal #b9bdbd", STEEL = "metal #70777a", STONE = "ashlar #bdb39f", PATH = "concrete #9a9890";
    const D = (x) => { const a = abs(x), w = x < 0 ? 17.2 : 15.7, e = x < 0 ? 17.7 : 12.4; return a <= T ? 18.2 - (18.2 - w) * (a / T) ** 2 : a <= END ? mix(w, e, (a - T) / (END - T)) : x < 0 ? mix(e, 16.2, min(1, (a - END) / 66)) : mix(e, 10.8, min(1, (a - END) / 28)); }, { p, steps, run, fence } = bridging(s, D);
    const C = (x) => mix(D(0) + 2.4, TOP - 1.6, (x / T) ** 2);
    run(SHADE, -END, END, -11.2, 11.2, -0.3, -1.9); for (const e of [-1, 1]) {
      const m = e * M, a = min(e * 11.3, e * 13.5), b = max(e * 11.3, e * 13.5); run(PATH, -END, END, a, b, 0.05, -0.3); run(WHITE, -END, END, min(e * 13.4, e * 13.6), max(e * 13.4, e * 13.6), 0.1, -1.1); fence(WHITE, -END, END, e * 13.45, 2); run(WHITE, -END, END, min(e * 9, e * 9.2), max(e * 9, e * 9.2), 0.8, 0.45);
      const q = steps(-T, T, 9.63); q.forEach((x, i) => { if (i) s.bar(WHITE, p(q[i - 1], C(q[i - 1]), m), p(x, C(x), m), 0.55); if (i && i < q.length - 1) { s.bar(SHADE, p(x, C(x) - 0.45, m), p(x, C(x) + 0.45, m), 0.75, 0.9); for (const v of [-0.3, 0.3]) s.bar(WHITE, p(x + v, D(x), m), p(x + v, C(x), m), 0.1); } });
      for (const v of [-1, 1]) { s.bar(STEEL, p(v * T, TOP - 1.6, m), p(v * (END + 2), D(v * END) - 0.5, m), 0.55); s.box(STONE, v * (END + 3), -m, 9, 3, D(v * END) - 6, D(v * END) + 0.9); }
    }
    for (const x of [-T, T]) {
      for (const m of [-M, M]) { s.skin(WHITE, [[1.55, 1.05, 6], [1.3, 0.95, TOP]].map(([a, b, y]) => lift(box(x - a, x + a, m - b, m + b), y))); for (const f of sides(box(x - 1.42, x + 1.42, m - 1, m + 1))) for (const u of [-0.45, 0.45]) k.block(SHADE, f, u - 0.06, u + 0.06, 9, TOP - 5.4, -0.1, 0.14); s.box(WHITE, x, -m, 3.3, 2.5, TOP - 2.6, TOP - 0.7); s.box(SHADE, x, -m, 4, 1.3, TOP - 2.2, TOP - 1.1); }
      const q = box(x - 0.8, x + 0.8, -9.3, 9.3); for (const f of sides(q)) { const h = f.long / 2; k.pane(WHITE, f, -h, h, TOP - 4.6, TOP - 0.5, 0); if (h > 2) { k.row(SHADE, f, -h, h, 1.45, 0.3, TOP - 3.9, TOP - 1, 0, 0.22); for (const y of [TOP - 4.6, TOP - 1]) k.block(WHITE, f, -h, h, y, y + 0.55, 0, 0.32); } } k.lid(WHITE, q, TOP - 0.5); k.lid(WHITE, q, TOP - 4.6, true); s.box(STONE, x, 0, 11, 34, -1, 7.6); s.box("stone #c8bfac", x, 0, 11.6, 34.6, 7.6, 8.1); s.box(SHADE, x, 0, 2.4, 22, D(x) - 3, D(x) - 1.6);
    }
    for (const e of [-1, 1]) s.box(STONE, e * (END + 5), 0, 10, 27, 2, D(e * END) - 0.4);
    const base = +D(0).toFixed(1); k.lower(base - 0.2); k.turn(turn); const spot = (x) => spotFrom(at, ...turned(x, 0, turn));
    return save(k, "elisabeth-bridge", "Elisabeth Bridge", "w197376889", at, "The line and the spots of the four legs are from OpenStreetMap. Published: a main span of 290 m, 378.6 m in all and 27.1 m wide. No published height of the towers was found. That height, the road's over the river and the cables' curve are estimated by eye in openly licensed photos and may be 3 m off. Colors are from the same photos on Wikimedia Commons.", { road: { height: base, width: 27, ends: [spot(-END), spot(END)], along: [-255, -220, -END, -165, -T, -100, -50, 0, 50, 100, T, 165, END, 217].map((x) => [...spot(x), +D(x).toFixed(2)]) } });
  },
  /** Heroes' Square: the archangel Gabriel on a tall column, the seven chieftains on horseback, and two curved colonnades. */
  heroes() {
    const at = [47.515141, 19.078171], turn = -45.4, k = masonry(), { s } = k, STONE = "ashlar #cdbf9f", TRIM = "stone #d8ccb0", BRONZE = "copper #5f9482", { column, figure, rider } = parts(k, TRIM, "glass #333333"), one = G.heroes.map(([a, b]) => turned((b - at[1]) * K * cos((at[0] * PI) / 180), (a - at[0]) * K, -turn));
    // The stepped foot, the column and the angel.
    for (const [e, y0, y1] of [[10.4, -0.4, 0.5], [9.8, 0.5, 1], [7.4, 1, 3.4]]) { const p = box(-e, e, -e, e); for (const f of sides(p)) k.pane(STONE, f, -e, e, y0, y1, 0); k.lid(TRIM, p, y1); } k.square(TRIM, 0, 0, [[2.7, 3.4], [2.7, 4.2], [2.3, 4.5], [2.2, 9.8], [2.7, 10.3], [2.7, 10.8]]); k.turned(STONE, 0, 0, [[1.9, 10.8], [1.9, 11.3], [1.45, 11.9], [1.42, 17], [1.2, 27.6]], 28); k.turned(BRONZE, 0, 0, [[1.2, 27.6], [1.3, 27.8], [1.25, 28.6], [1.75, 30.1], [1.7, 30.4]], 20); k.square(BRONZE, 0, 0, [[1.75, 30.3], [1.75, 30.7]]); k.turned(BRONZE, 0, 0, [[0.95, 30.7], [0.95, 31.2], [0.5, 31.4], [0.62, 31.6]], 16);
    figure(BRONZE, 0, 0, 31.4, 1.5); for (const e of [-1, 1]) { s.skin(BRONZE, [[e * 0.3, 33, 0.5], [e * 1.15, 34.6, 0.55], [e * 1.3, 35.9, 0.2]].map(([x, y, w]) => [[x - w, y, -0.55], [x + w, y, -0.55], [x + w, y, -0.35], [x - w, y, -0.35]])); s.bar(BRONZE, [e * 0.4, 33.8, 0], [e * 0.95, 35.1, 0.4], 0.22); } s.bar(BRONZE, [0.95, 34.8, 0.4], [0.95, 36, 0.4], 0.1); s.bar(BRONZE, [0.65, 35.6, 0.4], [1.25, 35.6, 0.4], 0.1);
    rider(BRONZE, 0, -5.4, 3.4, -90, 0.95); for (const e of [-1, 1]) for (const [x, y, t] of [[4.6, -3.6, -65], [5.4, 0.2, -35], [4.4, 4, -15]]) rider(BRONZE, e * x, y, 3.4, e > 0 ? t : -180 - t, 0.88);
    // One colonnade, drawn along the middle of its outline and then mirrored.
    const inner = one.slice(3, 9), outer = one.slice(9, 17).reverse(), walk = (l, t) => { const d = l.slice(1).map((q, i) => hypot(q[0] - l[i][0], q[1] - l[i][1])), all = d.reduce((a, b) => a + b, 0); let r = t * all; for (let i = 0; i < d.length; i++) { if (r <= d[i] || i === d.length - 1) return [mix(l[i][0], l[i + 1][0], r / d[i]), mix(l[i][1], l[i + 1][1], r / d[i])]; r -= d[i]; } }, flip = (p, e) => (e > 0 ? p : p.map(([x, y]) => [-x, y]).reverse());
    for (const e of [-1, 1]) {
      const strip = (m, w0, w1, y0, y1, a = 0, b = 1, n = 16) => { for (let i = 0; i < n; i++) { const t = mix(a, b, i / n), u = mix(a, b, (i + 1) / n), at2 = (v, w) => { const [p, q] = [walk(inner, v), walk(outer, v)]; return [mix(p[0], q[0], w), mix(p[1], q[1], w)]; }; let q = [at2(t, w0), at2(t, w1), at2(u, w1), at2(u, w0)]; const area = q.reduce((v, c, j) => v + c[0] * q[(j + 1) % 4][1] - c[1] * q[(j + 1) % 4][0], 0); if (area < 0) q = q.reverse(); q = flip(q, e); s.skin(m, [lift(q, y0), lift(q, y1)]); if (y0 > 5) s.skin(m, [lift(q, y0), lift(q, y0 + 0.02)]); } }, mid = (t, w = 0.5) => { const [p, q] = [walk(inner, t), walk(outer, t)]; return [e * mix(p[0], q[0], w), mix(p[1], q[1], w)]; };
      strip(STONE, 0, 1, -0.4, 1.4); strip(TRIM, 0.08, 0.92, 1.4, 3.3); strip(TRIM, 0, 1, 3.3, 3.6); strip(STONE, 0.1, 0.9, 10.6, 12.2); strip(TRIM, -0.08, 1.08, 12.2, 12.6); strip(TRIM, -0.02, 1.02, 12.6, 13);
      for (let i = 0; i < 8; i++) { const t = 0.1 + (0.82 * (i + 0.5)) / 8; if (i < 7) figure(BRONZE, ...mid(t + 0.051, 0.35), 3.6, 1.45); for (const w of [0.2, 0.8]) column(...mid(t, w), 3.6, 10.6, 0.42); }
      for (const t of [0.02, 0.98]) { const q = mid(t), [a, b] = [mid(max(0, t - 0.02)), mid(min(1, t + 0.02))], g = Math.atan2(b[1] - a[1], b[0] - a[0]), w = t < 0.5 ? 2.9 : 2, pl = (d) => [[-w, -2.1], [w, -2.1], [w, 2.1], [-w, 2.1]].map(([u, v]) => { const f = 1 + d / 2.4; return [q[0] + u * f * cos(g) - v * f * sin(g), q[1] + u * f * sin(g) + v * f * cos(g)]; }), lay = (m, d0, y0, d1, y1) => s.skin(m, [lift(pl(d0), y0), lift(pl(d1), y1)]); lay(STONE, 0.35, -0.4, 0.3, 3.4); lay(STONE, 0, 3.4, 0, 11.8); lay(TRIM, 0.2, 11.6, 0.55, 12.5); lay(TRIM, 0.55, 12.5, 0.55, 13); lay(STONE, -0.4, 13, -0.4, t < 0.5 ? 14.6 : 14.2); if (t < 0.5) { for (const v of [-0.7, 0.7]) rider(BRONZE, q[0] - e * 1.1, q[1] + v, 14.6, e > 0 ? 180 : 0, 0.62); figure(BRONZE, q[0] + e * 1.7, q[1], 15.2, 1.4); s.box(BRONZE, q[0] + e * 1.7, -q[1], 1.4, 1.5, 14.6, 15.8); } else { figure(BRONZE, q[0] - 0.4, q[1], 14.2, 1.35); figure(BRONZE, q[0] + 0.5, q[1] + 0.2, 14.2, 1.25); } }
    }
    k.turn(turn);
    return save(k, "heroes-square", "Millennium Monument", "r6932527", at, "The plan and the colonnades' height of 13 m are from OpenStreetMap. Hungarian Wikipedia gives the column 36 m. OpenStreetMap adds the angel to that, for 40.8 m, but in an openly licensed photo the angel is about a seventh of the whole, so here 36 m includes it. The statues are only rough shapes, and all other heights and colors are estimated from photos on Wikimedia Commons.");
  },
  /** The Liberty Statue on Gellért Hill: a woman who lifts a palm leaf, on a tall stone pedestal. */
  statue() {
    const at = [47.486745, 19.048028], turn = -35, k = masonry(), { s } = k, STONE = "ashlar #cfc6b3", TRIM = "stone #d6cebc", BRONZE = "copper #4f6b5f", { figure } = parts(k, TRIM, "glass #333333");
    for (const [e, y0, y1] of [[9.5, -4, 0.5], [8.6, 0.5, 1.1]]) { const p = box(-e, e, -e * 1.7, e * 1.7); for (const f of sides(p)) k.pane(STONE, f, -f.long / 2, f.long / 2, y0, y1, 0); k.lid(TRIM, p, y1); }
    k.square(STONE, 0, 0, [[3, 1.1], [2.25, 25.7]]); k.square(TRIM, 0, 0, [[2.35, 25.7], [2.35, 26]]); s.box(STONE, 0, 0, 5, 13, 1.1, 9); s.box(STONE, 2.6, 0, 7, 5.4, 1.1, 7.4); s.box(TRIM, 0, 0, 5.2, 13.2, 9, 9.25); s.box(TRIM, 2.6, 0, 7.2, 5.6, 7.4, 7.6);
    s.skin(BRONZE, [[-0.5, 1.45, 1.5, 26], [-0.6, 1.5, 1.45, 27.2], [-0.2, 1.05, 1.15, 30.6], [0, 0.85, 1.0, 32.6], [0, 0.8, 1.15, 34.4], [0, 0.65, 1.3, 35.4], [0, 0.35, 0.45, 35.9]].map(([x, a, b, y]) => Array.from({ length: 16 }, (_, i) => { const q = (i * PI) / 8; return [x + a * cos(q), y, -b * sin(q)]; }))); lump(s, BRONZE, [-0.1, 36.6, 0], [0.75, 0.85, 0.65]); for (const e of [-1, 1]) { s.bar(BRONZE, [0, 35.2, -e * 1.1], [0.5, 37.2, -e * 1.75], 0.6); s.bar(BRONZE, [0.5, 37.2, -e * 1.75], [0.9, 39, -e * 1.6], 0.45); } lump(s, BRONZE, [0.9, 39.4, 0.1], [0.75, 0.6, 3.7]);
    for (const e of [-1, 1]) { s.box(STONE, 3, -e * 19, 6.5, 4, -4, 2.8); figure(BRONZE, 3, e * 19, 2.8, 2.5); s.bar(BRONZE, [3, 7, -e * 19], [4.4, 9.2, -(e * 19 + 0.9)], 0.5); s.bar(BRONZE, [3, 7, -e * 19], [2.2, 9, -(e * 19 - 1.2)], 0.5); }
    k.turn(turn);
    return save(k, "liberty-statue", "Liberty Statue", "n1488974596", at, "The spot is from OpenStreetMap. Published: the statue is 14 m tall and 40 m with its pedestal. The direction it looks in, the pedestal's steps and blocks, the two smaller statues and all colors are estimated from openly licensed photos on Wikimedia Commons. The figures are only rough shapes.");
  },
};
fs.mkdirSync(folder, { recursive: true });
for (const [name, make] of Object.entries(draw)) if (!only || only === name) await make();
