// Draws Jerusalem's landmarks: the Dome of the Rock and the Dome of the Chain, the Western Wall, the Church of the Holy Sepulchre, the Tower of David, Al-Aqsa Mosque and the walls of the Old City.
//   node site/scripts/art/jerusalem.mjs FOLDER [name]
// Saves a .glb file for each in FOLDER and puts it on the map. With a name, such as dome, it does only that one.
// jerusalem.json holds the outlines, from OpenStreetMap (ODbL). Heights without a source, windows, ornaments and colors are estimated from openly licensed photos on Wikimedia Commons.
import fs from "node:fs";
import { ShapeUtils, Vector2 } from "three";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";
import { grow, lift, masonry, sides } from "./masonry.mjs";

const folder = process.argv[2]; if (!folder) { console.error("Name a folder for the models"); process.exit(1); }
const only = process.argv[3], read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8")), G = read("jerusalem.json"), CITY = new URL("../../../places/il/jerusalem", import.meta.url).pathname;
const { PI, cos, sin, hypot, abs, max, min, atan2, ceil } = Math, K = 111320, scene = read("../../../places/il/jerusalem/scene.json"), CENTER = read("../../../places/il/jerusalem/place.json").center;
const ground = groundOf({ ...scene.hills, pits: undefined });
/** The map's ground at a spot, in meters above the sea. */
const level = ([la, lo]) => ground((lo - CENTER[1]) * K * cos((CENTER[0] * PI) / 180), -(la - CENTER[0]) * K) + scene.hills.low;
/** Meters east and north of a spot. */
const from = ([la, lo]) => ([a, b]) => [(b - lo) * K * cos((la * PI) / 180), (a - la) * K];
const middle = (r) => [0, 1].map((k) => { const v = r.map((p) => p[k]); return (min(...v) + max(...v)) / 2; });
const area = (r) => r.reduce((t, a, i) => { const b = r[(i + 1) % r.length]; return t + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
/** An outline in meters around a spot, counterclockwise. */
const plan = (ring, at) => { const p = ring.map(from(at)); return area(p) > 0 ? p : p.reverse(); };
const inside = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; } return c; };
const circle = (r, n, x = 0, y = 0, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * 2 * PI; return [x + r * cos(a), y + r * sin(a)]; });
const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;
/** A steady number from 0 to 1. */
const roll = (a, b = 0) => { const v = sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

const OSM = { credit: "OpenStreetMap contributors", source: "https://www.openstreetmap.org/copyright", license: "ODbL-1.0" };
/** `hollow` is for shapes that go around other buildings, so those can still be clicked. */
async function save(k, id, name, building, at, notes, replaces = [], hollow = false) {
  notes = `Drawn in code by site/scripts/art/jerusalem.mjs. ${notes}`;
  if (notes.length > 600) throw new Error(`${id}: the notes have ${notes.length} characters`);
  const file = `${folder}/${id}.glb`;
  fs.writeFileSync(file, k.save());
  if (!process.env.DRAW_ONLY) await addLandmark(CITY, file, { id, name, building, at, replaces, hollow, by: "armandParser", ...OSM, notes }, console.log);
}

const STONE = "ashlar #d3bf9a", PALE = "ashlar #dccbaa", WARM = "ashlar #c8ae82", OLD = "ashlar #bfa678", TRIM = "stone #ddcfb3", FLAT = "stone #cfc2a8", DARK = "paint #2b2723", IRON = "metal #3a3c3d", LEAD = "lead #7f8a93", TILE = "brick #a5553a", GOLD = "gold #d8a02b";
/** A dark window behind a small grille. */
const glazed = (k, f, m = DARK, bars = 0) => (h, d) => { k.pane(m, f, h.u0, h.u1, h.y0, h.y1 - 0.02, d); for (let i = 1; i <= bars; i++) { const u = h.u0 + ((h.u1 - h.u0) * i) / (bars + 1); k.pane(IRON, f, u - 0.03, u + 0.03, h.y0, h.y1 - (h.u1 - h.u0) / 3, d + 0.04); } };
const arch = (k, f, u, w, y0, y1, deep = 0.3, m = DARK, bars = 0) => ({ u0: u - w / 2, u1: u + w / 2, y0, y1, deep, arch: true, fill: glazed(k, f, m, bars) });
/** The stones around an arch: a half ring, or with `legs` a horseshoe down to the ground. */
const hood = (k, m, f, u, y, r0, r1, d0, d1, n = 12) => { const at = (r, i) => { const a = (i / n) * PI; return [u + r * cos(a), y + r * sin(a)]; }; k.slab(m, f, [...Array.from({ length: n + 1 }, (_, i) => at(r1, i)), ...Array.from({ length: n + 1 }, (_, i) => at(r0, n - i))], d0, d1); };
/** A flat piece that faces one way: `dir` is [east, up, south]. */
const toward = (s, m, [a, b, c, d], dir) => { const u = a.map((v, i) => b[i] - v), w = a.map((v, i) => c[i] - v), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; s.quad(m, ...(n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] > 0 ? [a, b, c, d] : [d, c, b, a])); };
/** Battlements along one side. */
const merlons = (k, m, f, y, { pitch = 2, wide = 1.2, high = 0.9, d0 = -0.55, d1 = 0 } = {}) => { if (f.long > pitch * 0.8) k.row(m, f, -f.long / 2, f.long / 2, pitch, wide, y, y + high, d0, d1); };
/** A block on any outline: walls, a parapet and a flat roof. `dress(f, i)` gives the openings of a side. */
function mass(k, m, ring, y0, y1, { roof = FLAT, edge = 0.5, dress = null, ledge = null } = {}) {
  sides(ring).forEach((f, i) => k.wall(m, f, -f.long / 2, f.long / 2, y0, y1, 0, dress?.(f, i) ?? []));
  if (ledge) k.ledge(ledge, ring, [[0, y1 - 0.45], [0.18, y1 - 0.4], [0.18, y1 - 0.2], [0, y1 - 0.15]]);
  k.lid(roof, ring, y1 - edge);
  if (edge) sides(ring).forEach((f) => { k.block(m, f, -f.long / 2, f.long / 2, y1 - edge, y1 + 0.001, -0.35, -0.001); });
}
/** A dome from [radius, height] steps, with thin seams. */
function dome(k, m, x, n, steps, { seams = 0, seam = m, across = 48, wide = 0.1 } = {}) {
  k.turned(m, x, n, steps, across);
  for (let i = 0; i < seams; i++) { const a = (i / seams) * 2 * PI; for (let j = 0; j + 1 < steps.length; j++) { const [r, y] = steps[j], [q, z] = steps[j + 1]; k.s.bar(seam, [x + r * cos(a), y, -(n + r * sin(a))], [x + q * cos(a), z, -(n + q * sin(a))], wide); } }
}
/** A round profile: from radius r at height y, h meters tall. `point` above 0 pulls the top up. */
const curve = (r, y, h, point = 0, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = ((i / n) * PI) / 2; return [r * cos(a), y + h * sin(a) + point * (i / n) ** 4]; });
const cross = (k, x, n, y, h, turn = 0) => { const c = cos(turn) * h * 0.3, s = sin(turn) * h * 0.3; k.turned(GOLD, x, n, [[h * 0.1, y], [h * 0.14, y + h * 0.1], [h * 0.03, y + h * 0.2]], 10); k.s.bar(GOLD, [x, y, -n], [x, y + h, -n], h * 0.07); k.s.bar(GOLD, [x - c, y + h * 0.68, -(n - s)], [x + c, y + h * 0.68, -(n + s)], h * 0.07); };
const column = (k, m, f, u, d, y0, y1, r) => { const [x, , z] = f.at(u, 0, d); k.turned(m, x, -z, [[r * 1.4, y0], [r * 1.4, y0 + 0.2], [r, y0 + 0.35], [r * 0.9, y1 - 0.6], [r * 1.5, y1 - 0.1], [r * 1.5, y1]], 12); };

/** The plaza in front of the Western Wall, in meters from [31.777, 35.2345]. Its first two sides lie just behind the face of the wall. */
const PLAZA = [[-12.2, -6.2], [-6.5, -43], [-2.7, -61], [-9.5, -57.4], [-31.4, -61.2], [-37.3, -63.4], [-50.9, -75.7], [-64, -78], [-60.4, -22.5], [-46.1, -19.7], [-34, -17.2], [-35, -10.4], [-15.2, -6.5]];
/** The platform of the Dome of the Rock, in meters from the middle of the dome: its edge, and each stair with the ends of its top (a, b) and foot (p, q). */
const TERRACE = (() => {
  const S = [[[62.2, -56.6], [49.4, -58.7], [62.6, -70], [51.2, -69.6]], [[19.6, -63.7], [5.8, -66], [21.6, -75.5], [7.8, -77.8]], [[-43.6, -70.7], [-45.5, -61.1], [-53.4, -72.6], [-55.3, -63]], [[-35.8, -22.8], [-38.9, -8.2], [-54.3, -26], [-57.2, -12.2]], [[-59.4, 74.2], [-61.5, 90.8], [-72.6, 72.5], [-75.8, 89]], [[-16.7, 96.4], [-4.2, 98], [-17.5, 102.4], [-5, 104]], [[27.4, 101.9], [37.3, 103.2], [26.6, 107.9], [36.5, 109.2]], [[80.2, 17.4], [81.7, -0.8], [91.2, 18.3], [92.7, 0.1]]].map(([a, b, p, q]) => ({ a, b, p, q })), [se, so, sw, w, nw, n, ne, e] = S;
  return { at: [31.778044, 35.235303], top: 741.9, court: 737, stairs: S,
    edge: [[82.8, -65.3], se.p, se.a, se.b, so.a, so.b, [6.1, -67.8], [-21.3, -72.9], sw.a, sw.b, [-47.6, -61.5], [-51.7, -40.3], w.p, w.a, w.b, w.q, [-63.7, 20.8], [-74.7, 70.3], nw.p, nw.a, nw.b, [-47, 92.6], [-22.1, 95.7], n.a, n.b, [20, 101], ne.a, ne.b, [78.4, 108.5], [78.1, 53.4], [79.4, 53.4], e.a, e.b, [82.6, -49.1]],
    // The court side of the edge goes around the foot of each stair. It is cut in two, from the south stair and the north one.
    west: [[-10, -70.8], [-21.3, -72.9], sw.a, sw.p, sw.q, [-47.6, -61.5], [-51.7, -40.3], w.p, w.q, [-63.7, 20.8], [-74.7, 70.3], nw.p, nw.q, nw.b, [-47, 92.6], [-22.1, 95.7], n.a, n.p, n.q, n.b, [10, 99.8]], east: [[10, 99.8], [20, 101], ne.a, ne.p, ne.q, ne.b, [78.4, 108.5], [78.1, 53.4], [79.4, 53.4], e.a, e.p, e.q, e.b, [82.6, -49.1], [82.8, -65.3], se.p, se.q, se.b, so.a, so.p, so.q, so.b, [6.1, -67.8], [-10, -70.8]],
    outerWest: [[10, 137], [-93, 128], [-110, 97], [-110, 45], [-91, -50], [-76, -108], [-10, -108]], outerEast: [[-10, -108], [118, -108], [118, 145], [10, 137]], half: { west: [sw, w, nw, n], east: [ne, e, se, so] } };
})();
const draw = {
  /** Eight sides of marble and tiles, a lead roof, a tiled drum and the golden dome. */
  dome() {
    const at = middle(G.dome), ring = plan(G.dome, at), k = masonry(), { s } = k, R = ring.reduce((t, p) => t + hypot(...p), 0) / 8, turn = atan2(ring[0][1], ring[0][0]);
    const MARBLE = "stone #d9d4c8", VEIN = "stone #bcb8b0", BLUE = "paint #3f7fae", DEEP = "paint #28488c", GREEN = "paint #3f8d80", CREAM = "paint #dcd9c6", SKY = "paint #86b4c9", LATTICE = "paint #25506e", OCHRE = "paint #b9a455";
    for (const f of sides(ring)) {
      const h = f.long / 2, bay = f.long / 7, door = abs(f.out[0]) > 0.93 || abs(f.out[1]) > 0.93, south = f.out[1] < -0.93;
      k.wall(MARBLE, f, -h, h, -0.6, 5.4, 0, door ? [{ u0: -1.25, u1: 1.25, y0: 0, y1: 4.4, deep: 0.7, fill: (o, d) => { k.pane("paint #54402c", f, o.u0, o.u1, o.y0, o.y1, d); k.pane("paint #3b2d20", f, -0.04, 0.04, o.y0, o.y1, d + 0.03); } }] : []);
      k.mould(MARBLE, f, -h, h, [[0, -0.6], [0.25, -0.6], [0.25, 0.3], [0, 0.35]].map(([d, y]) => [door ? 0 : d, y]));
      // Marble panels below, one for each bay.
      for (let i = 0; i < 7; i++) { const u = -h + bay * (i + 0.5); if (door && i === 3) continue; k.pane(VEIN, f, u - 0.95, u + 0.95, 0.9, 2.3, 0.03); k.pane(VEIN, f, u - 0.95, u + 0.95, 2.6, 4.9, 0.03); k.pane(MARBLE, f, u - 0.75, u + 0.75, 2.8, 4.7, 0.05); }
      k.block(MARBLE, f, -h, h, 5.25, 5.45, 0, 0.12);
      // Tiles: a bay for each arched window, with a green border, and yellow ones at both ends.
      k.wall(BLUE, f, -h, h, 5.4, 9.75, 0, Array.from({ length: 7 }, (_, i) => arch(k, f, -h + bay * (i + 0.5), 1.45, 5.95, 8.95, 0.3, i % 6 ? LATTICE : OCHRE)));
      for (let i = 0; i < 7; i++) {
        const u = -h + bay * (i + 0.5), w = 1.22;
        for (const [a, b, c, e] of [[u - w, u - w + 0.16, 5.6, 9.55], [u + w - 0.16, u + w, 5.6, 9.55], [u - w, u + w, 9.4, 9.55]]) k.pane(i % 6 ? GREEN : OCHRE, f, a, b, c, e, 0.03);
        hood(k, SKY, f, u, 8.225, 0.75, 0.95, 0, 0.05, 10); k.pane(SKY, f, u - 0.95, u - 0.75, 5.95, 8.225, 0.04); k.pane(SKY, f, u + 0.75, u + 0.95, 5.95, 8.225, 0.04);
        for (let y = 6.4; y < 8.3; y += 0.42) k.pane(SKY, f, u - 0.6, u + 0.6, y, y + 0.07, -0.26);
        for (const v of [-0.36, 0, 0.36]) k.pane(SKY, f, u + v - 0.035, u + v + 0.035, 6, 8.6, -0.25);
      }
      // Bands of tiles up to the long inscription, white on dark blue.
      for (const [m, a, b] of [[CREAM, 9.75, 9.95], [GREEN, 9.95, 10.4], [CREAM, 10.4, 10.55], [BLUE, 10.55, 10.95], [CREAM, 10.95, 11.05], [DEEP, 11.05, 12]]) k.pane(m, f, -h, h, a, b, 0);
      k.row(CREAM, f, -h, h, 0.62, 0.36, 10.66, 10.84, 0, 0.02);
      for (let i = 0; i < 46; i++) { const u = -h + 0.3 + ((f.long - 0.6) * (i + 0.5)) / 46, t = roll(i, ring.indexOf(ring[0]) + h); k.pane(CREAM, f, u - 0.05, u + 0.05, 11.22, 11.5 + 0.36 * t, 0.02); if (i % 3) k.pane(CREAM, f, u - 0.19, u + 0.19, 11.2 + 0.3 * t, 11.27 + 0.3 * t, 0.02); }
      if (!door) continue;
      // The porches: a barrel vault on two columns, and on the south a roof on eight.
      const D = 2.9;
      for (const u of [-2, 2]) { column(k, "stone #b98f7c", f, u, D - 0.45, 0, 4.9, 0.24); k.block(MARBLE, f, u - 0.35, u + 0.35, 4.9, 5.3, 0, D); }
      hood(k, SKY, f, 0, 5.3, 1.7, 2.15, 0, D, 14); k.block(DARK, f, -1.6, 1.6, 4.5, 4.6, 0.02, 0.05);
      hood(k, CREAM, f, 0, 5.3, 1.75, 2.08, D, D + 0.05, 14);
      if (south) { for (const u of [-7.2, -5.4, -3.6, 3.6, 5.4, 7.2]) column(k, "stone #c9c0ae", f, u, D - 0.45, 0, 4.9, 0.21); for (const [a, b] of [[-7.7, -2.15], [2.15, 7.7]]) { k.block(CREAM, f, a, b, 4.9, 5.3, D - 0.8, D); k.block("paint #6d5038", f, a, b, 5.3, 5.5, 0, D + 0.25); } }
    }
    // The parapet and the lead roof behind it.
    k.ledge(TRIM, ring, [[0, 12], [0.12, 12.02], [0.12, 12.18], [-0.55, 12.18], [-0.55, 11.1]]);
    const eight = (r, y) => circle(r, 8, 0, 0, turn).map(([x, n]) => [x, y, -n]);
    s.skin(LEAD, [eight(R - 0.55, 11.1), eight(12.4, 13.3)], { cap: true });
    for (let i = 0; i < 48; i++) { const a = turn + ((i + 0.5) / 48) * 2 * PI, side = ((a - turn) % (PI / 4)) - PI / 8, q = (r) => (r * cos(PI / 8)) / cos(side); s.bar("lead #6f7a83", [q(R - 0.6) * cos(a), 11.14, -q(R - 0.6) * sin(a)], [q(12.4) * cos(a), 13.33, -q(12.4) * sin(a)], 0.12); }
    // The drum: sixteen windows with patterned panels between them.
    const drum = circle(11, 32, 0, 0, turn + PI / 32);
    for (const [i, f] of sides(drum).entries()) {
      const h = f.long / 2;
      k.wall(BLUE, f, -h, h, 13, 18.5, 0, i % 2 ? [] : [arch(k, f, 0, 1.15, 14.4, 17.6, 0.3, LATTICE)]);
      if (i % 2) { k.pane(CREAM, f, -h + 0.15, h - 0.15, 14, 18, 0.02); k.pane(DEEP, f, -h + 0.3, h - 0.3, 14.15, 17.85, 0.04); k.slab(SKY, f, [[0, 14.5], [0.62, 16], [0, 17.5], [-0.62, 16]], 0.04, 0.07); k.slab(CREAM, f, [[0, 15.2], [0.3, 16], [0, 16.8], [-0.3, 16]], 0.07, 0.09); }
      else for (const v of [-0.25, 0.05, 0.35]) k.pane(SKY, f, v - 0.05 - 0.03, v - 0.05 + 0.03, 14.4, 17.1, -0.25);
      for (const [m, a, b] of [[CREAM, 13.4, 13.6], [GREEN, 18.5, 18.75], [CREAM, 18.75, 18.85], [DEEP, 18.85, 19.6]]) k.pane(m, f, -h, h, a, b, a < 18 ? 0.03 : 0);
      k.row(CREAM, f, -h, h, 0.5, 0.14, 19.05, 19.4, 0, 0.02);
    }
    k.turned("gold #a87a24", 0, 0, [[11, 19.6], [11.75, 19.85], [11.8, 20.1], [11.1, 20.3]], 64);
    const gold = [[11, 20.2], [11.2, 21.4], [11.15, 22.8], [10.85, 24.4], [10.25, 26.1], [9.35, 27.8], [8.15, 29.4], [6.7, 30.9], [5.0, 32.2], [3.2, 33.25], [1.5, 34], [0.4, 34.3]];
    dome(k, GOLD, 0, 0, gold, { seams: 40, seam: "gold #b98722", across: 80, wide: 0.07 });
    for (const [r, y] of gold.slice(1, -2)) k.turned("gold #b98722", 0, 0, [[r + 0.03, y - 0.04], [r + 0.05, y], [r + 0.01, y + 0.04]], 80);
    k.turned(GOLD, 0, 0, [[0.5, 34.2], [0.22, 34.7], [0.2, 35], [0.5, 35.4], [0.2, 35.8], [0.16, 36.1], [0.4, 36.4], [0.15, 36.75], [0.1, 37.1]], 14);
    const f = { at: (u, y, d) => [u * cos(turn), y, -(u * sin(turn)) + d] }; for (let i = 0; i < 16; i++) { const p = [i, i + 1].map((q) => { const a = PI / 2 + 0.25 + (q / 16) * (2 * PI - 0.5); return f.at(0.72 * cos(a), 37.85 + 0.72 * sin(a), 0); }); s.bar(GOLD, ...p, 0.16); }
    return save(k, "dome-of-the-rock", "Dome of the Rock", "w4709536", at, "The outline is from OpenStreetMap. No open survey of its height was found, so the walls (12 m), the drum, the top of the dome (34 m) and the crescent (39 m) are measured from two openly licensed photos taken from far away, using the width of the outline as a scale. Tiles, windows, porches and colors are estimated from photos of the north and south sides. The writing on the frieze is only a pattern, not real words.");
  },
  /** The small open dome beside it. */
  chain() {
    const at = middle(G.chain), k = masonry(), { s } = k, BLUE = "paint #3f7fae", R = max(...plan(G.chain, at).map((p) => hypot(...p))), six = circle(3.3, 6), out = circle(R * 0.96, 11);
    for (const [ring, y] of [[out, 4.1], [six, 5.2]]) { for (const [x, n] of ring) k.turned("stone #cfc5b2", x, n, [[0.34, 0], [0.34, 0.25], [0.2, 0.4], [0.18, y - 1.3], [0.34, y - 0.9], [0.34, y - 0.8]], 10); for (const f of sides(ring)) { const h = f.long / 2; k.wall(TRIM, f, -h, h, y - 0.8, y + 0.9, 0, [{ u0: -h + 0.3, u1: h - 0.3, y0: y - 0.8, y1: y + 0.25, deep: 0.35 }]); k.pane(BLUE, f, -h, h, y + 0.35, y + 0.9, 0.02); } }
    const eleven = (r, y) => circle(r, 11).map(([x, n]) => [x, y, -n]); s.skin(LEAD, [eleven(R * 0.96 + 0.5, 4.9), eleven(R * 0.96 + 0.5, 5.05), eleven(3.2, 6.1)]);
    k.turned(BLUE, 0, 0, [[3.1, 5.9], [3.1, 7.3], [3.3, 7.4], [3.3, 7.55]], 24); dome(k, LEAD, 0, 0, curve(3.1, 7.5, 2.9, 0.25), { seams: 20, seam: "lead #6f7a83", across: 32, wide: 0.06 }); k.turned(GOLD, 0, 0, [[0.14, 10.55], [0.2, 10.9], [0.05, 11.2], [0.16, 11.45], [0.03, 11.9]], 8);
    return save(k, "dome-of-the-chain", "Dome of the Chain", "w45099263", at, "The outline is from OpenStreetMap. Its height, the two rings of eleven and six columns, the tiles and the colors are estimated from openly licensed photos on Wikimedia Commons.");
  },
  /** Large Herodian stones at the foot, then medium and small ones. */
  wall() {
    const at = [31.77675, 35.2349], ring = plan(G.wall, at), k = masonry(), ZERO = level(at), FOOT = 727.5 - ZERO, TOP = FOOT + 19;
    const TONES = ["stone #d8c49d", "stone #cfb98f", "stone #e0cfad", "stone #c9b085", "stone #d3bd95"], SMALL = ["stone #c6b28b", "stone #bfaa82", "stone #cbb892", "stone #b9a57d"];
    for (const [n, f] of sides(ring).entries()) {
      const h = f.long / 2, front = f.out[0] < -0.8 && f.long > 15;
      if (!front) { k.pane(OLD, f, -h, h, FOOT - 3, TOP, 0); continue; }
      // The stones stand a little in front of the outline, so nothing of the ground behind shows between them.
      const E = 0.3; k.block("stone #8d7a5a", f, -h, h, FOOT - 3, TOP, -0.3, E - 0.06);
      let y = FOOT, row = 0;
      while (y < TOP - 0.3) {
        // Seven rows of Herod's stones, four of the Umayyads', then small ones to the top.
        const big = row < 7, mid = row < 11, high = min(big ? 1.08 : mid ? 0.88 : 0.46, TOP - 0.3 - y);
        for (let u = -h, i = 0; u < h - 0.01; i++) {
          let w = big ? 1.3 + 2.4 * roll(row * 31 + i, n) : mid ? 0.9 + 0.8 * roll(row * 31 + i, n) : 0.9 + 1.1 * roll(row * 31 + i, n); if (h - u - w < 0.5) w = h - u;
          const t = roll(row * 57 + i, n + 3), out = big ? 0.05 * t : mid ? 0.03 * t : 0.02 * t, m = (mid ? TONES : SMALL)[Math.floor(roll(i * 7 + row, n + 9) * (mid ? 5 : 4))], g = big ? 0.045 : 0.025;
          if (mid) k.block(m, f, u + g, u + w - g, y + g, y + high - g, E - 0.06, E + out); else k.pane(m, f, u + g, u + w - g, y + g, y + high - g, E + out);
          u += w;
        }
        y += high; row++;
      }
      k.block(TRIM, f, -h, h, TOP - 0.3, TOP, -0.8, E + 0.08);
      // Caper bushes in the joints.
      for (let i = 0; i < f.long / 5.5; i++) { const u = -h + 3 + (f.long - 6) * roll(i, n + 21), q = FOOT + 6.2 + 7 * roll(i, n + 22), [x, , z] = f.at(u, 0, E + 0.12), r = 0.35 + 0.4 * roll(i, n + 23); k.turned("paint #6d7748", x, -z, [[r * 0.3, q - r], [r, q - r * 0.3], [r * 0.8, q + r * 0.35], [r * 0.2, q + r * 0.6]], 7); }
    }
    k.lid(FLAT, ring, TOP);
    // The paving, and stone walls where the plaza is cut into the ground.
    { const { s } = k, ring = PLAZA.map(([a, b]) => [a - 37.9, b + 27.8]), spot = ([a, b]) => [at[0] + b / K, at[1] + a / (K * cos((at[0] * PI) / 180))]; k.lid("stone #dccfb2", area(ring) > 0 ? ring : [...ring].reverse(), FOOT + 0.05);
      ring.forEach((a, i) => { if (i < 2) return; const b = ring[(i + 1) % ring.length], L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, Math.round(L / 3)), o = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], sign = area(ring) > 0 ? 1 : -1, inn = o.map((v) => v * sign), q = (t, e) => [a[0] + (b[0] - a[0]) * t + inn[0] * e, a[1] + (b[1] - a[1]) * t + inn[1] * e], top = (t) => max(FOOT, level(spot(q(t, -0.6))) - ZERO) + 0.12;
        for (let j = 0; j < n; j++) { const [t, u] = [j / n, (j + 1) / n], P = (v, e, y) => { const [x, m] = q(v, e); return [x, y, -m]; }, A = [P(t, 0.08, FOOT), P(u, 0.08, FOOT), P(u, 0.08, top(u)), P(t, 0.08, top(t))], B = [P(t, 0.14, top(t)), P(u, 0.14, top(u)), P(u, -0.4, top(u)), P(t, -0.4, top(t))]; if (max(top(t), top(u)) < FOOT + 0.3) continue; toward(s, OLD, A, [inn[0], 0, -inn[1]]); toward(s, TRIM, B, [0, 1, 0]); } }); }
    // Two low buildings on the south side of the plaza.
    for (const id of ["w394161625", "w394161626"]) mass(k, STONE, plan(G.plaza[id], at), FOOT - 2, FOOT + 5, { edge: 0.4, dress: (f) => (f.long < 5 ? [] : [arch(k, f, 0, 1.6, FOOT + 0.6, FOOT + 3.4)]) });
    // The wooden bridge up to the Mughrabi Gate, on posts.
    { const { s } = k, WOOD = "paint #8d6f4e", path = [[-45.6, -79], [-45.3, -74.8], [-33.3, -65], [-28.2, -61.4], [-18, -59.5], [-9.5, -57.9], [-7.6, -66], [-3, -68]].map(([a, b]) => [a - 37.9, b + 27.8]), far = [0]; path.slice(1).forEach((p, i) => far.push(far[i] + hypot(p[0] - path[i][0], p[1] - path[i][1]))); const y = (i) => FOOT + 2 + (7.7 * far[i]) / far.at(-1);
      for (let i = 0; i + 1 < path.length; i++) { const [a, b] = [path[i], path[i + 1]], L = far[i + 1] - far[i], o = [((b[1] - a[1]) / L) * 1.4, (-(b[0] - a[0]) / L) * 1.4], q = (p, e, h) => [p[0] + o[0] * e, h, -(p[1] + o[1] * e)]; s.bar(WOOD, q(a, 0, y(i)), q(b, 0, y(i + 1)), 2.8, 0.3); s.bar("paint #a58a68", q(a, 0, y(i) + 2.8), q(b, 0, y(i + 1) + 2.8), 3, 0.15); for (const e of [-1, 1]) { s.bar(WOOD, q(a, e, y(i) + 0.75), q(b, e, y(i + 1) + 0.75), 0.1, 1.1); const n = max(1, Math.round(L / 2.4)); for (let j = 0; j <= n; j++) { const t = j / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], h = y(i) + (y(i + 1) - y(i)) * t; s.bar(WOOD, q(c, e, j % 2 ? h : FOOT - 1), q(c, e, h + 2.8), 0.16); } } } }
    return save(k, "western-wall", "Western Wall", "w817206833", at, "The outline is from OpenStreetMap. It stands 19 m above the plaza, as Wikipedia says for the part people see. The seven rows of large stones at the foot, the four rows above and the smaller ones follow openly licensed photos, but the size, color and place of each stone are estimated, and so are the bushes and the wooden bridge to the Mughrabi Gate, whose line is from OpenStreetMap.", ["w394161625", "w394161626"]);
  },
  /** Two domes, the bell tower, the south front and the roofs around, piece by piece. */
  sepulchre() {
    const P = G.sepulchre, at = middle(P.w1022663528), p = (id) => plan(P[`w10226${id}`], at), k = masonry(), { s } = k, S = "ashlar #cdb78f", ROOF = "stone #cbbd9f";
    const windows = (y0, y1, w = 1, gap = 5) => (f) => { const n = f.long < 3.4 ? 0 : max(1, Math.round(f.long / gap)); return Array.from({ length: n }, (_, i) => arch(k, f, -f.long / 2 + (f.long * (i + 0.5)) / n, w, y0, y1, 0.35, DARK, 2)); };
    for (const [id, y, a, b] of [["63498", 7.5], ["63500", 10, 6, 8], ["63499", 9], ["63501", 13], ["63503", 11, 7, 9], ["63504", 14.5, 10.5, 12.8], ["63505", 7], ["63506", 7], ["63507", 6], ["63508", 9], ["63509", 10], ["63510", 13], ["63511", 12], ["63512", 10], ["63513", 10], ["63514", 11], ["63515", 11], ["63516", 13.5, 9, 11], ["63517", 13, 9, 11], ["63518", 12], ["63519", 11.5, 7.5, 9.5], ["63520", 17.5, 13, 15.4], ["63521", 14], ["63522", 13.5, 9, 11.2], ["63524", 12]]) mass(k, S, p(id), -6, y, { roof: ROOF, dress: a ? windows(a, b) : null });
    for (const id of ["72086", "72087"]) mass(k, S, p(id), -6, 10, { roof: ROOF });
    // The body of the Catholicon, its apse, and the dome over the crossing.
    mass(k, S, p("63526"), -6, 20, { roof: ROOF, dress: windows(15.6, 18.4, 1.2, 6), ledge: TRIM }); mass(k, S, p("63525"), -6, 18.2, { roof: ROOF, dress: windows(13.4, 16, 0.9, 4), ledge: TRIM });
    const [cx, cn] = middle(p("63527")), drum = circle(7.1, 24, cx, cn);
    for (const [i, f] of sides(drum).entries()) k.wall(PALE, f, -f.long / 2, f.long / 2, 19.4, 25.4, 0, i % 3 ? [] : [arch(k, f, 0, 1.15, 21.2, 24.2, 0.35, DARK, 2)]);
    k.ledge(TRIM, drum, [[0, 25.2], [0.35, 25.45], [0.4, 25.75], [0, 25.85]]); dome(k, LEAD, cx, cn, curve(7.15, 25.7, 6.6, 0.3), { seams: 32, seam: "lead #6c7780", across: 48, wide: 0.12 });
    k.turned(LEAD, cx, cn, [[0.9, 32.3], [0.7, 32.9], [0.35, 33.2]], 16); cross(k, cx, cn, 33, 3.4, PI / 2);
    // The rotunda over the tomb: a wide dome that ends in a low lantern.
    const [rx, rn] = middle(p("63528")), base = circle(12.1, 40, rx, rn); sides(base).forEach((f) => k.pane(PALE, f, -f.long / 2, f.long / 2, 14, 20.6, 0)); k.ledge(TRIM, base, [[0, 20.3], [0.3, 20.5], [0.3, 20.8], [-0.4, 20.9]]);
    const big = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 1.38; return [11.8 * cos(a), 20.7 + 11.6 * sin(a)]; }); dome(k, LEAD, rx, rn, big, { seams: 48, seam: "lead #6c7780", across: 64, wide: 0.13 });
    k.turned(LEAD, rx, rn, [[2.6, 32], [2.6, 32.5], [2.9, 32.6], [2.9, 32.75], [0.4, 33.4]], 32); cross(k, rx, rn, 33.3, 2.4, PI / 2);
    // The bell tower, which lost its upper floors, under a tiled roof.
    const tower = plan([P.w1022663529[0], P.w1022663529[1], P.w1022663529[5], P.w1022663529[8]].filter(Boolean), at), T = p("63529"), box4 = (() => { const f = sides(T).reduce((a, b) => (b.long > a.long ? b : a)), a = atan2(f.out[0], -f.out[1]), q = T.map(([x, y]) => [x * cos(a) + y * sin(a), y * cos(a) - x * sin(a)]), [x0, x1, y0, y1] = [min(...q.map((v) => v[0])), max(...q.map((v) => v[0])), min(...q.map((v) => v[1])), max(...q.map((v) => v[1]))]; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]); })();
    for (const f of sides(box4)) {
      const h = f.long / 2, open = (o, d) => k.pane("paint #37302a", f, o.u0, o.u1, o.y0, o.y1 - 0.02, d);
      k.wall(PALE, f, -h, h, -6, 27, 0, [{ u0: -1.6, u1: 1.6, y0: 15.2, y1: 19.6, deep: 0.8, arch: true, fill: open }, ...[-1.75, 1.75].map((u) => ({ u0: u - 1, u1: u + 1, y0: 21.6, y1: 25.6, deep: 0.9, arch: true, fill: open }))]);
      hood(k, TRIM, f, 0, 18, 1.65, 2, 0, 0.12); for (const u of [-1.75, 1.75]) { hood(k, TRIM, f, u, 24.6, 1.02, 1.3, 0, 0.12); k.block(TRIM, f, u - 1, u + 1, 22.3, 22.5, -0.7, 0.02); s.bar("copper #7a6a44", f.at(u, 23.2, -0.5), f.at(u, 24.2, -0.5), 0.8); }
      k.block(TRIM, f, -h, h, 14, 14.3, 0, 0.18); k.block(TRIM, f, -h, h, 20.7, 21, 0, 0.18); k.row(TRIM, f, -h, h, 1.1, 0.5, 26.4, 27, 0, 0.3);
    }
    { const e = grow(box4, 0.7), c = middle(box4); s.skin(TILE, [lift(e, 26.95), lift(e, 27.15)], { base: true }); const top = [c[0], 29.6, -c[1]], r = lift(e, 27.15); r.forEach((q, i) => s.tri(TILE, top, q, r[(i + 1) % 4])); s.bar(IRON, top, [top[0], 31, top[2]], 0.08); }
    // The south front on the courtyard: two doorways, one walled up, two windows above, and carved cornices.
    { const a = from(at)([31.778332 - 6.4 / K, 35.229721 - 1.6 / (K * cos((31.778 * PI) / 180))]), b = from(at)([31.778332 - 5.1 / K, 35.229721 + 12.3 / (K * cos((31.778 * PI) / 180))]), t = 0.9, dx = b[0] - a[0], dn = b[1] - a[1], L = hypot(dx, dn), out = [dn / L, -dx / L], ring = [[a[0] + out[0] * t, a[1] + out[1] * t], [b[0] + out[0] * t, b[1] + out[1] * t], b, a], f = sides(ring)[0], h = f.long / 2;
      mass(k, "ashlar #c9ae7e", ring, -6, 16.6, { edge: 0.6, dress: (g, i) => (i ? [] : [-3, 3].flatMap((u) => [{ u0: u - 1.7, u1: u + 1.7, y0: 0, y1: 6.2, deep: 0.8, arch: true, fill: (o, d) => { k.pane(u < 0 ? "paint #4a3524" : OLD, f, o.u0, o.u1, o.y0, 4.4, d + 0.02); k.pane(TRIM, f, o.u0, o.u1, 4.4, 4.75, d + 0.12); k.pane(PALE, f, o.u0, o.u1, 4.75, 6.18, d + 0.02); } }, arch(k, f, u, 1.8, 9.8, 13.2, 0.5, "glass #3b4247", 3)])) });
      for (const u of [-3, 3]) { hood(k, TRIM, f, u, 4.5, 1.72, 2.15, 0, 0.25); hood(k, "stone #bfa679", f, u, 4.5, 2.15, 2.65, 0, 0.4); hood(k, TRIM, f, u, 12.3, 1.1, 1.5, 0, 0.2); hood(k, "stone #bfa679", f, u, 12.3, 1.9, 2.4, 0, 0.35); for (const v of [-2.5, -2.05, 2.05, 2.5]) column(k, "stone #a99a80", f, u + v, 0.3, 0, 4.4, 0.16); }
      for (const y of [7.6, 15.4]) { k.block(TRIM, f, -h, h, y, y + 0.45, 0, 0.55); k.row("stone #bfa679", f, -h, h, 0.6, 0.28, y - 0.35, y, 0, 0.4); } }
    // Two small domes: gilded beside the tower, and over the Chapel of Saint Helena.
    { const [x, n] = middle(p("63502")); k.turned(PALE, x, n, [[1.7, 13], [1.7, 18]], 12); dome(k, GOLD, x, n, curve(1.75, 18, 1.9, 0.4), { across: 20 }); cross(k, x, n, 20.1, 1.2, PI / 2); }
    { const [x, n] = middle(p("63497")), low = circle(3.4, 16, x, n); sides(low).forEach((f, i) => k.wall(PALE, f, -f.long / 2, f.long / 2, 7, 9.6, 0, i % 4 ? [] : [arch(k, f, 0, 0.8, 7.7, 9.2)])); k.ledge(TRIM, low, [[0, 9.5], [0.25, 9.6], [0.25, 9.8], [0, 9.85]]); dome(k, "stone #b5a88f", x, n, curve(3.4, 9.7, 2.6), { across: 28 }); }
    void tower;
    return save(k, "holy-sepulchre", "Church of the Holy Sepulchre", "w1022672085", at, "Outlines of 35 parts are from OpenStreetMap, which also gives the tops of both domes (34 m) and the bell tower (30 m). The other roofs, the drums, windows, doorways and colors are estimated from openly licensed photos of the south front and of the roofs seen from the tower of the Church of the Redeemer. The north and west sides, hidden by houses, are plain walls. The carvings are only rough shapes.", ["w939092040"]);
  },
  /** The citadel: a ring of walls around a courtyard, five towers and the minaret that people call the Tower of David. */
  david() {
    const at = [31.77604, 35.22812], outer = plan(G.citadel.outer, at), inner = plan(G.citadel.inner, at), k = masonry(), { s } = k, W = 9.5, LOW = -9;
    const slit = (y) => (f) => (f.long < 5 ? [] : Array.from({ length: Math.floor(f.long / 5) }, (_, i, a = Math.floor(f.long / 5)) => ({ u0: -f.long / 2 + (f.long * (i + 0.5)) / a - 0.14, u1: -f.long / 2 + (f.long * (i + 0.5)) / a + 0.14, y0: y, y1: y + 1.3, deep: 0.4, fill: glazed(k, f) })));
    for (const f of sides(outer)) { k.wall(WARM, f, -f.long / 2, f.long / 2, LOW, W, 0, slit(6)(f)); merlons(k, WARM, f, W, { pitch: 2.4, wide: 1.5, high: 1.1, d0: -0.7 }); k.block(WARM, f, -f.long / 2, f.long / 2, W - 1, W, -0.7, 0); }
    // The courtyard side has arches in its walls.
    for (const g of sides(inner)) { const f = { ...g, out: g.out.map((v) => -v), at: (u, y, d = 0) => g.at(-u, y, -d) }, n = f.long < 6 ? 0 : Math.floor(f.long / 5); k.wall(STONE, f, -f.long / 2, f.long / 2, LOW, W - 1, 0, Array.from({ length: n }, (_, i) => ({ u0: -f.long / 2 + (f.long * (i + 0.5)) / n - 1.2, u1: -f.long / 2 + (f.long * (i + 0.5)) / n + 1.2, y0: 3.4, y1: 7, deep: 0.9, arch: true, fill: glazed(k, f) }))); }
    { const flat = outer.map((p) => new Vector2(...p)), hole = [...inner].reverse().map((p) => new Vector2(...p)), all = [...outer, ...[...inner].reverse()]; for (const t of ShapeUtils.triangulateShape(flat, [hole])) { const [a, b, c] = t.map((i) => all[i]), q = area([a, b, c]) > 0 ? [a, b, c] : [a, c, b]; s.tri(FLAT, ...lift(q, W - 1)); } }
    /** A square tower with a sloped foot. */
    const tower = (ring, y, m = STONE, batter = 0) => { const r = area(ring) > 0 ? ring : [...ring].reverse(); if (batter) s.skin(m, [lift(grow(r, batter), LOW), lift(grow(r, 0.1), 5)], { cap: false }); for (const f of sides(r)) { const h = f.long / 2; k.wall(m, f, -h, h, LOW, y, 0, slit(y - 4)(f)); k.block(m, f, -h, h, y - 1.2, y, -0.8, 0); merlons(k, m, f, y, { pitch: 2.6, wide: 1.6, high: 1.2, d0: -0.8 }); } k.lid(FLAT, r, y - 1.2); return r; };
    tower([[34.4, 50.6], [16.7, 41.3], [24, 26], [41.7, 35.2]], 20, "ashlar #c9b48c", 3.5); tower([[-27.9, 27.7], [-43.7, 39.4], [-35.3, 52.1], [-20.5, 42]], 14.5, WARM, 2.5); tower([[13.3, -6], [24.6, -6], [26, 6.4], [14.4, 7]], 14, WARM, 1.5); tower([[-4.5, -38.5], [2.5, -37], [8.5, -28], [-1.5, -26.5]], 13, WARM, 1.5);
    const foot = tower([[-33, -49.2], [-24.9, -55.6], [-17.8, -41.8], [-26, -36.8]], 12.3, "ashlar #c4ab7c", 2), [x, n] = [foot.reduce((t, q) => t + q[0] / 4, 0) + 0.8, foot.reduce((t, q) => t + q[1] / 4, 0) - 1];
    // The minaret: a round shaft with rings, a balcony, and a pointed cap.
    k.square("ashlar #cbb78f", x, n, [[2.9, 10], [2.9, 14], [2.35, 15.2]], 30); k.turned("ashlar #d2bf98", x, n, [[2.3, 14.5], [2.2, 24]], 28); for (const y of [16.2, 18.4, 20.6, 22.6]) k.turned("stone #a8946c", x, n, [[2.28, y], [2.42, y + 0.1], [2.42, y + 0.28], [2.26, y + 0.38]], 28);
    k.turned(TRIM, x, n, [[2.2, 23.6], [2.75, 24.2], [2.75, 24.5], [1.5, 24.5]], 28); for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, q = ((i + 1) / 20) * 2 * PI, o = (t, y) => [x + 2.62 * cos(t), y, -(n + 2.62 * sin(t))]; s.bar(IRON, o(a, 24.5), o(a, 25.6), 0.05); s.bar(IRON, o(a, 25.6), o(q, 25.6), 0.06); s.bar(IRON, o(a, 25.05), o(q, 25.05), 0.04); }
    const cap = circle(1.55, 12, x, n); for (const [i, f] of sides(cap).entries()) k.wall("ashlar #d2bf98", f, -f.long / 2, f.long / 2, 24.4, 27.6, 0, i % 3 ? [] : [arch(k, f, 0, 0.55, 24.6, 26.6)]); k.turned(TRIM, x, n, [[1.55, 27.4], [1.8, 27.6], [1.8, 27.8], [1.5, 27.9]], 24); k.turned("stone #cdbb96", x, n, [[1.5, 27.9], [1.42, 28.6], [1.1, 29.4], [0.55, 30.1], [0.18, 30.5]], 24); k.turned(IRON, x, n, [[0.16, 30.4], [0.2, 30.8], [0.05, 31], [0.16, 31.25], [0.04, 31.5], [0.03, 32]], 8);
    // The small dome on the roof beside the entrance.
    { const [a, b] = [18, 16]; k.square(FLAT, a, b, [[4.5, 8], [4.5, 9]], 20); k.turned(STONE, a, b, [[1.9, 9], [1.9, 9.4], [1.5, 9.4], [1.5, 11.2], [1.7, 11.3]], 8); dome(k, STONE, a, b, curve(1.55, 11.3, 1.3, 0.5), { across: 16 }); }
    // The gate, on the east side.
    { const f = sides(outer).filter((q) => q.out[0] > 0.8).sort((a, b) => b.long - a.long)[0]; hood(k, TRIM, f, 0, 3, 1.9, 2.5, 0, 0.3); k.pane(DARK, f, -1.9, 1.9, -0.5, 3, 0.03); k.slab(DARK, f, Array.from({ length: 13 }, (_, i) => [1.9 * cos((i / 12) * PI), 3 + 1.9 * sin((i / 12) * PI)]), 0, 0.03); }
    return save(k, "tower-of-david", "Tower of David", "r136164", at, "The outline and the courtyard are from OpenStreetMap, and the towers stand where the Ordnance Survey's plan of 1865 has them. Heights are estimated: the northeast tower as 20 m, and from it, by the horizon in an openly licensed photo, the southwest tower (12 m) and the top of the minaret (31 m). The ruins in the courtyard, the moat and the bridge at the entrance are left out. Walls, slits and colors follow photos.");
  },
  /** Seven aisles under lead roofs, the arcade on the north, and the gray dome. */
  aqsa() {
    const at = middle(G.aqsa), ring = plan(G.aqsa, at), k = masonry(), { s } = k, north = sides(ring).filter((f) => f.out[1] > 0.9).sort((a, b) => b.long - a.long)[0], t = [-(north.at(1, 0)[0] - north.at(0, 0)[0]), north.at(1, 0)[2] - north.at(0, 0)[2]], out = north.out;
    // Its own axes: u meters west to east along the front, v meters south of it.
    const o = north.mid, q = (u, v) => [o[0] + t[0] * u - out[0] * v, o[1] + t[1] * u - out[1] * v], quad = (u0, u1, v0, v1) => { const r = [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)]; return area(r) > 0 ? r : r.reverse(); };
    const wins = (f) => { const n = f.long < 6 ? 0 : Math.floor(f.long / 5.5); return Array.from({ length: n }, (_, i) => arch(k, f, -f.long / 2 + (f.long * (i + 0.5)) / n, 1.5, 4.6, 7.4, 0.35, "glass #4a545a", 2)); };
    mass(k, STONE, ring, -14, 9.6, { roof: LEAD, dress: (f) => (f === north ? [] : f.long > 50 && f.out[1] > 0.9 ? [] : wins(f)), ledge: TRIM });
    const v1 = 72;
    // The higher nave, from the front to the dome, with a low gable roof.
    { const n0 = quad(-6.6, 6.6, 0.4, 56); mass(k, STONE, n0, 9, 13.2, { edge: 0, roof: LEAD, dress: (f) => (f.long < 20 ? [] : Array.from({ length: 11 }, (_, i) => arch(k, f, -f.long / 2 + (f.long * (i + 0.5)) / 11, 1.5, 10.2, 12.4, 0.3, "glass #4a545a", 2))) }); const p = (u, v, y) => { const [x, n] = q(u, v); return [x, y, -n]; }; const up = (m, ...a) => { const [q, r, z] = a, w = (r[2] - q[2]) * (z[0] - q[0]) - (r[0] - q[0]) * (z[2] - q[2]); s.quad(m, ...(w > 0 ? a : [...a].reverse())); }; for (const e of [-1, 1]) up(LEAD, p(e * 7.1, -0.1, 13.3), p(e * 7.1, 56, 13.3), p(0, 56, 15.6), p(0, -0.1, 15.6)); { const a = [p(-6.6, 0.38, 13.2), p(6.6, 0.38, 13.2), p(0, 0.38, 15.35)], w = (a[1][0] - a[0][0]) * (a[2][1] - a[0][1]) * (out[1] > 0 ? -1 : 1); s.tri(STONE, ...(w > 0 ? a : [a[1], a[0], a[2]])); } }
    // The crossing and the dome.
    const [dx, dn] = middle(plan(G.aqsaDome, at)), [cu, cv] = [(dx - o[0]) * t[0] + (dn - o[1]) * t[1], -((dx - o[0]) * out[0] + (dn - o[1]) * out[1])]; mass(k, STONE, quad(cu - 9, cu + 9, cv - 9, min(v1, cv + 9)), 9, 13.6, { roof: LEAD, ledge: TRIM });
    const drum = circle(7.1, 24, dx, dn); for (const [i, f] of sides(drum).entries()) k.wall(PALE, f, -f.long / 2, f.long / 2, 13, 16.2, 0, i % 2 ? [] : [arch(k, f, 0, 1.1, 13.9, 15.7, 0.3, "glass #4a545a", 1)]);
    k.turned("lead #5b5a5e", dx, dn, [[7.1, 16.1], [8, 16.25], [8, 16.45], [7.2, 16.7]], 48); dome(k, "lead #5e5d62", dx, dn, [[7.1, 16.6], [7.25, 17.8], [7.2, 19.2], [6.8, 20.8], [6.05, 22.4], [4.9, 23.9], [3.4, 25.1], [1.7, 25.9], [0.3, 26.2]], { seams: 44, seam: "lead #4b4a4f", across: 64, wide: 0.1 });
    k.turned(IRON, dx, dn, [[0.35, 26.1], [0.14, 26.6], [0.3, 27], [0.1, 27.4], [0.24, 27.8], [0.07, 28.2]], 10); for (let i = 0; i < 12; i++) { const p = [i, i + 1].map((j) => { const a = PI / 2 + 0.3 + (j / 12) * (2 * PI - 0.6); return [dx + 0.42 * cos(a), 28.65 + 0.55 * sin(a), -dn]; }); s.bar(IRON, ...p, 0.1); }
    // The front: seven pointed arches, the middle one higher under a raised parapet.
    { const D = 7.4, ringF = quad(-27.6, 27.6, -0.3, D), f = sides(ringF).filter((g) => g.out[1] > 0.9)[0], h = f.long / 2, bays = [-23.4, -15.7, -8, 0, 8, 15.7, 23.4], deep = 5.5;
      k.wall(PALE, f, -h, h, -1, 10.4, 0, bays.map((u) => ({ u0: u - (u ? 2.6 : 2.9), u1: u + (u ? 2.6 : 2.9), y0: 0, y1: u ? 7.2 : 8.4, deep, arch: true, side: STONE, fill: (e, d) => { k.pane("ashlar #b9a684", f, e.u0, e.u1, e.y0, e.y1 - 0.02, d); k.pane("paint #35523f", f, u - 1.2, u + 1.2, 0, 3.7, d + 0.05); hood(k, TRIM, f, u, 3.8, 1.2, 1.55, d, d + 0.15); } })));
      for (const u of bays) { const w = u ? 2.6 : 2.9, y = u ? 4.6 : 5.5; hood(k, TRIM, f, u, y, w, w + 0.45, 0, 0.2); if (!u) { hood(k, "stone #c4b08a", f, u, y, w + 0.45, w + 1, 0, 0.35); for (const v of [-3.3, 3.3]) column(k, TRIM, f, v, 0.35, 0, 5.4, 0.2); } }
      for (const u of [-19.5, -11.8, 11.8, 19.5]) { k.wall(PALE, f, u - 0.6, u + 0.6, 7.4, 9.6, 0.02, [arch(k, f, u, 0.7, 7.7, 9.2, 0.2)]); }
      k.lid(LEAD, ringF, 10); k.block(PALE, f, -5.2, 5.2, 10.4, 13.4, -1, 0); for (const u of [-3, 0, 3]) k.pane(DARK, f, u - 0.5, u + 0.5, 10.6, 12.2, 0.02); k.block(TRIM, f, -h, h, 10.1, 10.4, -0.6, 0.15); merlons(k, TRIM, { ...f, long: h - 5.2, at: (u, y, d) => f.at(u - (h + 5.2) / 2, y, d) }, 10.4, { pitch: 0.75, wide: 0.42, high: 0.7, d0: -0.3 }); merlons(k, TRIM, { ...f, long: h - 5.2, at: (u, y, d) => f.at(u + (h + 5.2) / 2, y, d) }, 10.4, { pitch: 0.75, wide: 0.42, high: 0.7, d0: -0.3 }); merlons(k, TRIM, { ...f, long: 10.4 }, 13.4, { pitch: 0.75, wide: 0.42, high: 0.7, d0: -0.3 }); }
    return save(k, "al-aqsa-mosque", "Al-Aqsa Mosque", "w280309331", at, "The outline and the place of the dome are from OpenStreetMap. No open survey of its height was found, so the dome (26 m), the nave, the aisles, the seven arches of the porch, the windows and all colors are estimated from openly licensed photos, two of them taken from the air. The older halls below the court are left out.");
  },
  /** The raised platform of the Dome of the Rock, its eight stairs and arcades, and the porticoes and small buildings around the court. */
  court() {
    const at = TERRACE.at, k = masonry(), { s } = k, C = TERRACE.court - TERRACE.top, edge = TERRACE.edge, PAVE = "stone #ddd3bd", W = "ashlar #d2c19c";
    const ccw = (r) => (area(r) > 0 ? r : [...r].reverse()), stair = (a, b) => TERRACE.stairs.find((t) => [t.a, t.b].every((p) => [a, b].some((q) => q[0] === p[0] && q[1] === p[1])));
    for (const f of sides(ccw(edge))) { const [a, b] = [f.at(-f.long / 2, 0, 0), f.at(f.long / 2, 0, 0)].map(([x, , z]) => [round(x, 1), round(-z, 1)]); if (stair(a, b)) continue; k.pane(W, f, -f.long / 2, f.long / 2, C - 0.3, 0.1, 0.06); k.block(TRIM, f, -f.long / 2, f.long / 2, -0.15, 0.3, -0.45, 0.14); }
    k.lid(PAVE, ccw(edge), 0.06);
    for (const { a, b, p, q } of TERRACE.stairs) {
      const N = 22, mix = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t], y0 = 0.06;
      for (let i = 0; i < N; i++) { const r = ccw([mix(a, p, i / N), mix(b, q, i / N), mix(b, q, (i + 1) / N), mix(a, p, (i + 1) / N)]), y = y0 + (C * (i + 0.5)) / N; for (const f of sides(r)) k.pane(PAVE, f, -f.long / 2, f.long / 2, y - 0.3, y, 0); k.lid(PAVE, r, y); }
      // The arcade at the top.
      const T = 0.65, L = hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = [d[1], -d[0]], box = ccw([[a, -T], [b, -T], [b, T], [a, T]].map(([v, e]) => [v[0] + o[0] * e, v[1] + o[1] * e])), n = max(3, Math.round(L / 3.6));
      for (const f of sides(box)) { const wide = f.long > 3, h = f.long / 2, bay = f.long / n; k.wall(STONE, f, -h, h, 0, 6, 0, wide ? Array.from({ length: n }, (_, i) => ({ u0: -h + bay * i + 0.4, u1: -h + bay * (i + 1) - 0.4, y0: 0, y1: 4.7, deep: T, arch: true })) : []); if (wide) for (let i = 0; i < n; i++) hood(k, TRIM, f, -h + bay * (i + 0.5), 4.7 - (bay - 0.8) / 2, (bay - 0.8) / 2, (bay - 0.8) / 2 + 0.22, 0, 0.06); }
      k.lid(TRIM, box, 6); k.ledge(TRIM, box, [[0, 5.5], [0.18, 5.6], [0.18, 5.8], [0, 5.85]]);
    }
    const p = from(at), floor = (r) => (inside(middle(r), edge) ? 0 : C);
    // Porticoes along the sides of the court.
    for (const line of Object.values(G.porticoes)) { const r = ccw(line.map(p)); mass(k, STONE, r, C - 0.5, C + 6.4, { edge: 0.4, ledge: TRIM, dress: (f) => { const n = f.long < 5 ? 0 : Math.floor(f.long / 4.2); return Array.from({ length: n }, (_, i) => arch(k, f, -f.long / 2 + (f.long * (i + 0.5)) / n, 2.7, C, C + 4.6, 0.9, "stone #6f6350")); } }); }
    // Small buildings without a name on the map: a low room, with a dome when it is about square.
    for (const line of Object.values(G.small)) { const r = ccw(line.map(p)), y = floor(r), xs = r.map((v) => v[0]), ns = r.map((v) => v[1]), [w, d] = [max(...xs) - min(...xs), max(...ns) - min(...ns)], h = min(4.4, 2.4 + min(w, d) * 0.25), R = Math.sqrt(area(r)) * 0.4; mass(k, STONE, r, y - 0.3, y + h, { edge: 0.25, dress: (f) => (f.long < 2.6 ? [] : [arch(k, f, 0, 1.1, y, y + h * 0.66, 0.25)]) }); if (max(w, d) / min(w, d) < 1.45 && R < 4.5) dome(k, "stone #b9b2a2", ...middle(r), curve(R, y + h - 0.25, R * 0.95, R * 0.12), { across: 20 }); }
    // The school in the north-west corner, which OpenStreetMap draws as part of the whole site.
    { const r = ccw(G.school.map(p)); mass(k, STONE, r, C - 2, C + 9.5, { roof: "stone #cdc3ae", edge: 0.6, dress: (f) => { const n = f.long < 4 ? 0 : Math.floor(f.long / 3.4); return [1.6, 5.6].flatMap((y) => Array.from({ length: n }, (_, i) => arch(k, f, -f.long / 2 + (f.long * (i + 0.5)) / n, 1.2, C + y, C + y + 2.3, 0.3))); } }); }
    // Remains on the south side are low walls.
    for (const line of Object.values(G.ruins)) { const r = line.map((q) => [p(q), level(q) - TERRACE.top]), y = Object.fromEntries(r.map(([q, h]) => [q.map((v) => v.toFixed(2)).join(), h])); for (const f of sides(ccw(r.map((v) => v[0])))) { if (f.long < 0.8) continue; const e = [-1, 1].map((v) => f.at((v * f.long) / 2, 0, 0)).map(([x, , z]) => y[[x, -z].map((v) => (v + 0).toFixed(2)).join()] ?? y[[x, -z].map((v) => (abs(v) < 0.005 ? 0 : v).toFixed(2)).join()] ?? 0); const n = max(1, Math.round(f.long / 5)); for (let i = 0; i < n; i++) { const h = e[0] + ((e[1] - e[0]) * (i + 0.5)) / n; k.block(OLD, f, -f.long / 2 + (f.long * i) / n, -f.long / 2 + (f.long * (i + 1)) / n, h - 3, h + 1.8, -1.1, 0); } } }
    return save(k, "haram-court", "Platform of the Dome of the Rock", G.arcades[6], at, "The platform, stairs, arcades, porticoes and small buildings follow outlines on OpenStreetMap. The platform is 4.9 m above the court, by the levels in the Ordnance Survey of 1865. The arcades are 6 m tall on the map. The number of arches, the length of the stairs, the porticoes (6.4 m), the small rooms and their domes, and all colors are estimated from openly licensed photos.", [...G.arcades.filter((_, i) => i !== 6), ...Object.keys(G.porticoes), ...Object.keys(G.small), ...G.outer, ...G.gone, "r19253751", ...Object.keys(G.ruins)], true);
  },
  /** The Ottoman walls around the Old City, with battlements, and the plain walls of the Haram on the southeast. */
  async walls() {
    const part = (...ids) => [...G.walls, ...G.haram].filter((w) => ids.includes(w.id));
    for (const [id, name, ids] of [["old-city-walls-north", "Old City Walls, north side", ["w137726904"]], ["old-city-walls-west", "Old City Walls, west side", ["w391433919", "w391433915"]], ["old-city-walls-southwest", "Old City Walls, Mount Zion", ["w511655207"]], ["old-city-walls-south", "Old City Walls, south side", ["w391433911"]], ["old-city-walls-haram", "Old City Walls, southeast side", ["w391433907", "w1080613975"]]]) await this.side(id, name, part(...ids));
  },
  side(name, title, lines) {
    if (!lines) return;
    const at = middle(lines.flatMap((w) => w.line)), k = masonry(), { s } = k, ZERO = level(at), COURT = 737, heart = from(at)([31.7785, 35.2316]);
    let run = 0;
    for (const { id, line } of lines) {
      const court = id === "w391433907" || id === "w1080613975", pts = line.map((q) => ({ q, p: from(at)(q) })), T = 2.4;
      for (let i = 0; i + 1 < pts.length; i++) {
        const A = pts[i], B = pts[i + 1], L = hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]); if (L < 0.4) continue;
        const d = [(B.p[0] - A.p[0]) / L, (B.p[1] - A.p[1]) / L]; let o = [d[1], -d[0]]; const mid = [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2]; if (o[0] * (mid[0] - heart[0]) + o[1] * (mid[1] - heart[1]) < 0) o = o.map((v) => -v);
        const n = max(1, ceil(L / 12)), spot = (u) => [A.q[0] + ((B.q[0] - A.q[0]) * u) / L, A.q[1] + ((B.q[1] - A.q[1]) * u) / L], high = (u) => { const g = level(spot(min(L, max(0, u)))) - ZERO; return court ? COURT + 2.2 - ZERO : g + 10.5; }, foot = (u) => level(spot(u)) - ZERO - 7;
        const P = (u, e, y) => [A.p[0] + d[0] * u + o[0] * e, y, -(A.p[1] + d[1] * u + o[1] * e)], left = d[0] * o[1] - d[1] * o[0] < 0, face = (m, a, b, c, e) => (left ? s.quad(m, a, b, c, e) : s.quad(m, e, c, b, a));
        for (let j = 0; j < n; j++) {
          const u0 = (L * j) / n, u1 = (L * (j + 1)) / n, y0 = high(u0), y1 = high(u1), m = court ? "ashlar #cdb68a" : ["ashlar #c9b186", "ashlar #c3aa7d", "ashlar #cfb98f"][run++ % 3];
          face(m, P(u0, T / 2, foot(u0)), P(u1, T / 2, foot(u1)), P(u1, T / 2, y1), P(u0, T / 2, y0)); face(m, P(u1, -T / 2, foot(u1)), P(u0, -T / 2, foot(u0)), P(u0, -T / 2, y0 - 1.3), P(u1, -T / 2, y1 - 1.3));
          face(FLAT, P(u0, T / 2 - 0.7, y0 - 1.3), P(u1, T / 2 - 0.7, y1 - 1.3), P(u1, -T / 2, y1 - 1.3), P(u0, -T / 2, y0 - 1.3)); face(m, P(u1, T / 2 - 0.7, y1 - 1.3), P(u0, T / 2 - 0.7, y0 - 1.3), P(u0, T / 2 - 0.7, y0), P(u1, T / 2 - 0.7, y1)); face(FLAT, P(u0, T / 2, y0), P(u1, T / 2, y1), P(u1, T / 2 - 0.7, y1), P(u0, T / 2 - 0.7, y0));
        }
        const c = max(1, Math.round(L / 2.3)); for (let j = 0; j < c; j++) { const u = (L * (j + 0.5)) / c, w = min(0.75, L / c / 3), y = high(u); s.bar("ashlar #c9b186", P(u - w, T / 2 - 0.35, y + 0.45), P(u + w, T / 2 - 0.35, y + 0.45), 0.7, 1.1); }
      }
    }
    return save(k, name, title, lines[0].id, at, "The line of the walls, with their towers, is from OpenStreetMap. Their height is a typical 10.5 m above the map's ground, plus the battlements, and not measured. Beside the Haram the top follows the level of its court, from the Ordnance Survey of 1865. The gates are left out, and the colors are estimated from openly licensed photos.", [], true);
  },
};
/** Simple flat pieces, for the shapes of living or recent architects and for a building that needs no more. */
const spotted = ([la, lo]) => ([x, y]) => [Math.round((la + y / K) * 1e7) / 1e7, Math.round((lo + x / (K * cos((la * PI) / 180))) * 1e7) / 1e7];
function pieces(id, rest, at, sections) { const to = spotted(at); fs.mkdirSync(`${CITY}/buildings`, { recursive: true }); fs.writeFileSync(`${CITY}/buildings/${id}.json`, `${JSON.stringify({ id, by: "armandParser", ...rest }, null, 2).slice(0, -2)},\n  "sections": [\n${sections.map(({ ring, ...q }) => `    ${JSON.stringify({ outline: ring.map(to), ...q })}`).join(",\n")}\n  ]\n}\n`); }
Object.assign(draw, {
  /** The Shrine of the Book is by Frederick Kiesler and Armand Bartos, so it stays a stack of plain rounds. */
  shrine() {
    const R = [[0, 10.75], [2.5, 10.7], [3.3, 10.2], [3.9, 9.2], [4.3, 7.9], [4.7, 6], [5.3, 4], [6.2, 2.4], [7.1, 1.5], [7.7, 1.2]], at = [31.77344, 35.202911], r = (y) => { const i = max(1, R.findIndex((q) => q[0] >= y)), [a, b] = [R[i - 1], R[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); }, cuts = [0, 0.7, 2.5, ...Array.from({ length: 32 }, (_, i) => 2.5 + (5.2 * (i + 1)) / 32)];
    pieces("w158934535", { name: "Shrine of the Book", shapeSources: ["https://www.openstreetmap.org/way/158934535", "https://commons.wikimedia.org/wiki/File:20110225_Israel_0412_Jerusalem_(5539903749).jpg"], notes: "Simple rounds, because the design is still protected. The width is the outline on OpenStreetMap. The height, about 7.7 m above the pool, and the curve are measured from an openly licensed photo, with that width as the scale. The black wall opposite, the pool and its fountains are left out." }, at, cuts.slice(1).map((y, i) => ({ ring: circle(r((y + cuts[i]) / 2), 28), ...(i && { base: Math.round(cuts[i] * 100) / 100 }), top: Math.round(y * 100) / 100, wall: i ? "#eceeea" : "#d9d8d0", roofColor: "#eceeea", windows: "none" })));
  },
  hurva() {
    const at = [31.7753305, 35.231344], B = 10.7, c = 0, sq = (a, b, d, e) => [[a, b], [d, b], [d, e], [a, e]], wall = "#dfd3b8", roofColor = "#d8cfba", plain = { wall, roofColor, windows: "none" };
    pieces("w45081545", { name: "Hurva Synagogue", facts: { height: { value: 24, source: "https://en.wikipedia.org/wiki/Hurva_Synagogue", checked: "2026-12-26" } }, shapeSources: ["https://www.openstreetmap.org/way/45081545", "https://commons.wikimedia.org/wiki/File:Hurva_Synagogue_20180704.jpg"], notes: "The outline is from OpenStreetMap, where the height was 3 m by mistake. The four corner towers, the drum with its balcony, the dome and the colors are estimated from openly licensed photos. The dome is put over the middle of the outline. The large arches on each side are left out." }, at, [
      { ring: [[-18.2, -9.8], [16.9, -11.5], [17.5, 10.4], [-16.1, 10.9]], top: 9, ...plain, windows: "separate" }, { ring: sq(c - B + 0.6, -B + 1, c + B - 0.6, B - 1), base: 9, top: 13.4, ...plain, windows: "separate" },
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ ring: sq(c + a * 7.9 - 2, b * 7.6 - 2, c + a * 7.9 + 2, b * 7.6 + 2), base: 9, top: 15, ...plain })),
      { ring: circle(7.8, 32, c), base: 13.4, top: 15.6, ...plain }, { ring: circle(8.5, 32, c), base: 15.6, top: 15.9, wall: "#6d6a62", roofColor: "#8c877b", windows: "none" }, { ring: circle(7.2, 32, c), base: 15.9, top: 19.2, ...plain, windows: "separate" }, { ring: circle(7.4, 32, c), base: 19.2, top: 24, roof: "dome", roofHeight: 4.8, wall: "#eae6da", roofColor: "#ebe8de", windows: "none" }]);
  },
  /** Named shrines and gates around the Haram, and the hall beside the Western Wall: simple shapes on the map's outlines. */
  small() {
    const KINDS = {"w291836678":["Dome of Solomon","dome",3.6],"w291836679":["Dome of Suleiman Pasha","dome",4.6],"w291836713":["Dome of al-Khalili","dome",7],"w291836718":["Dome of Musa","dome",5],"w291836719":["Dome of Yusuf","dome",3.2],"w137729566":["Dome of the Ascension","dome",5],"w291836733":["Fountain of Qayt Bay","dome",7.5],"w291836693":["Golden Gate","gate",7],"w291836694":["Throne of Solomon","two",5],"w291836691":["Museum of Islamic Art","hall",8],"w291836736":["Madrassa al-Ashrafiyya","hall",11],"w291836677":["Cotton Merchant's Gate","hall",8.5],"w291836686":["Ablution Gate","hall",7],"w291836687":["Gate of the Chain","two",7.5],"w291836689":["Gate of the Watchman","hall",7],"w291836690":["Iron Gate","hall",7],"w291836692":["Mughrabi Gate","hall",6],"w620130982":["Council Gate","hall",7]};
    const wall = "#d6c7a5", roofColor = "#cfc5ae", plain = { wall, roofColor, windows: "none" }, photo = "https://commons.wikimedia.org/wiki/File:Israel-2013(2)-Aerial-Jerusalem-Temple_Mount-Temple_Mount_(south_exposure).jpg";
    for (const [id, [name, kind, high]] of Object.entries(KINDS)) {
      const line = G.named[id], at = middle(line), ring = plan(line, at), xs = ring.map((p) => p[0]), ns = ring.map((p) => p[1]), [w, d] = [max(...xs) - min(...xs), max(...ns) - min(...ns)], R = min(w, d, Math.sqrt(area(ring))) * 0.42, up = (v) => round(v, 2), ball = (r, x, n, y) => [{ ring: circle(r, 20, x, n), base: y, top: up(y + r * 0.35), ...plain }, { ring: circle(r, 20, x, n), base: up(y + r * 0.35), top: up(up(y + r * 0.35) + round(r * 1.1, 1)), roof: "dome", roofHeight: round(r * 1.1, 1) - 0.1, wall, roofColor: id === "w137729566" ? "#8d959a" : "#c9c2b1", windows: "none" }];
      const long = w > d ? [1, 0] : [0, 1], twin = (r, t) => [-1, 1].flatMap((e) => ball(r, long[0] * e * t, long[1] * e * t, high)), body = [{ ring, top: high, ...plain, windows: kind === "hall" && high > 7.5 ? "separate" : "none" }];
      pieces(id, { name, shapeSources: [`https://www.openstreetmap.org/way/${id.slice(1)}`, photo], notes: "The outline is from OpenStreetMap. The height, the dome and the colors are estimated from openly licensed photos, and nothing was measured." }, at, [...body, ...(kind === "dome" ? ball(R, 0, 0, high) : kind === "hall" ? [] : twin(min(R, max(w, d) * 0.2), max(w, d) * 0.23))]);
    }
    { const id = "w499210296", line = G.plaza[id], at = middle(line), high = 13; pieces(id, { name: "Wilson's Arch prayer hall", shapeSources: [`https://www.openstreetmap.org/way/${id.slice(1)}`], notes: "The outline is from OpenStreetMap. The height and the colors are estimated from openly licensed photos of the Western Wall Plaza." }, at, [{ ring: plan(line, at), top: high, ...plain, windows: high > 5 ? "separate" : "none" }]); }
  },
  /** Cuts the ground open along the Western Wall, whose foot is about 10 m below the court behind it. */
  plaza() {
    const to = spotted([31.777, 35.2345]), edge = PLAZA.map(to), file = `${CITY}/place.json`, text = fs.readFileSync(file, "utf8").replace(/ {2}"pits": \[\n[^]*?\n {2}\],\n/, "");
    const deg = spotted(TERRACE.at), flat = (r, y) => r.map((q) => [...deg(q), y]);
    // The court around the platform. Where a stair stands, the floor is a ramp under its steps.
    const { edge: rim } = TERRACE, [cut1, cut2] = [rim.findIndex((v) => v[0] === -21.3), rim.findIndex((v) => v[0] === 20)], [south, north] = [[-10, -70.8], [10, 99.8]], halves = { west: [south, ...rim.slice(cut1, cut2), north], east: [north, ...rim.slice(cut2), ...rim.slice(0, cut1), south] };
    const court = ["west", "east"].map((k) => { const outer = TERRACE[k === "west" ? "outerWest" : "outerEast"];
      return { name: `Court of the Haram, ${k}`, edge: [...halves[k], ...outer].map(deg), floor: [flat([...TERRACE[k], ...outer], TERRACE.court), ...TERRACE.half[k].map(({ a, b, p, q }) => { const L = hypot(b[0] - a[0], b[1] - a[1]), o = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], deep = (v) => abs((v[0] - a[0]) * o[0] + (v[1] - a[1]) * o[1]), far = max(deep(p), deep(q)); return [a, b, q, p].map((v) => [...deg(v), round(TERRACE.top - (4.9 * deep(v)) / far, 2)]); })] }; });
    const lines = `  "pits": [\n    {\n      "name": "Western Wall Plaza",\n      "edge": ${JSON.stringify(edge)},\n      "floor": [${JSON.stringify(edge.map((q) => [...q, 727.5]))}]\n    },\n${court.map((p) => `    {\n      "name": ${JSON.stringify(p.name)},\n      "edge": ${JSON.stringify(p.edge)},\n      "floor": [\n${p.floor.map((f) => `        ${JSON.stringify(f)}`).join(",\n")}\n      ]\n    }`).join(",\n")}\n  ],\n`;
    fs.writeFileSync(file, text.replace('  "sources": [', () => `${lines}  "sources": [`));
  },
});
for (const name of Object.keys(draw)) if (name !== "side" && (!only || only === name)) await draw[name]();
