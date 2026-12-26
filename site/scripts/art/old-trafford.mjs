// Old Trafford football ground in Manchester, drawn in code as it looks since the corners were filled in 2006.
// The roofs, trusses, stair towers and stands' outlines are measured from the Environment Agency's laser scan (LIDAR Composite 2022, first return, 1 m), and the walls' lines come from OpenStreetMap.
// Fronts, rows and colors are read from openly licensed photos, so parts smaller than about a meter are estimated, and so is the inside of the stands, which the scan can't see. Names, ads and crests are left out.
// Run with: node site/scripts/art/old-trafford.mjs places/gb/manchester
// Or save it as a file: node site/scripts/art/old-trafford.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { DOWN, ground, horseshoe, raised, steps, UP } from "./stadium.mjs";
import { glb, mix } from "./tools.mjs";

const { PI, cos, sin, hypot, min, max } = Math;
/** The middle of the pitch, and how many degrees north of east its long side runs. "Along" is toward the east goal, "across" is toward the Sir Alex Ferguson Stand. Heights are above the street, which is 27.8 m above the sea. */
const MID = [53.46307, -2.291349], TURN = 19.38, SPOT = [0, 72], PITCH = -0.9;

// The far-away version keeps 18 colors, so the whole ground uses no more than that.
const RED = "paint #b3242b", ROOF = "paint #c3c6c7", UNDER = "paint #8f9496", CLEAR = "paint #a9b6ba", WHITE = "paint #eceded", CLAD = "metal #5b6268", DARK = "metal #34393e", BRICK = "brick #8f3f33", GLASS = "glass #3c4d55", GREEN = "glass #3f7f7c", STEP = "concrete #9a9c9b", PALE = "paint #d5d7d6";

export function oldTrafford() {
  const { g, face, flat, walls, wall, box, tube, strip, seats, field } = ground({ turn: TURN, spot: SPOT });
  // ---------- The pitch ----------
  field(PITCH, { edge: [4, 5.5] });

  // ---------- Seats ----------
  // One lower tier runs all the way round. Above it, a second tier runs round three sides, and a third along the north side and its corners.
  const loop = (w, n, e, s, r, bits = 6) => { const out = [], arc = (x, y, a, side) => { for (let i = 0; i <= bits; i++) { const q = a - (i / bits) * (PI / 2); out.push([x + r * cos(q), y + r * sin(q), side]); } }; arc(-w + r, n - r, PI, 1); arc(e - r, n - r, PI / 2, 1); arc(e - r, -s + r, 0, 0); arc(-w + r, -s + r, -PI / 2, 0); return [...out, out[0]]; };
  const cut = (line) => line.flatMap((a, i) => { const b = line[i + 1]; if (!b) return [a]; const n = Math.max(1, Math.round(hypot(b[0] - a[0], b[1] - a[1]) / 9)); return Array.from({ length: n }, (_, k) => a.map((v, j) => mix(v, b[j], k / n))); });
  const lay = (a, b, z0, z1) => { const A = [], B = []; a.forEach((q, i) => { const n = i + 1 < a.length ? max(1, Math.round(hypot(b[i + 1][0] - b[i][0], b[i + 1][1] - b[i][1]) / 11)) : 1; for (let k = 0; k < n; k++) { const t = (o) => o[i + 1] ? o[i].map((v, j) => mix(v, o[i + 1][j], k / n)) : o[i]; const [x, y] = t(a), [u, v] = t(b); A.push([x, y, z0]); B.push([u, v, z1]); if (i + 1 < a.length) { const e = min(0.2, 1.3 / hypot(b[i + 1][0] - b[i][0], b[i + 1][1] - b[i][1]) * n) / n, s = (o) => o[i].map((w, j) => mix(w, o[i + 1][j], k / n + e)); const [x2, y2] = s(a), [u2, v2] = s(b); A.push([x2, y2, z0]); B.push([u2, v2, z1]); } } }); return [A, B]; };
  const front = loop(57.5, 40.5, 57.5, 40.5, 3), rear = loop(82, 66, 82, 67, 20), [f1, b1] = lay(front, rear, -0.2, 11.8);
  strip(RED, f1.map(([x, y]) => [x, y, PITCH]), f1, (i) => [-f1[i][0], -f1[i][1], 0]);
  seats(RED, f1, b1, 15);
  // Stairs between the blocks.
  for (let i = 0; i + 1 < f1.length; i += 2) face(STEP, [f1[i], f1[i + 1], b1[i + 1], b1[i]].map(([x, y, z]) => [x, y, z + 0.85]), UP);
  const TIERS = [
    { a: { west: -79, north: 63, east: 79, r: 18 }, b: { west: -107, north: 80, east: 107, r: 30 }, z: [14.8, 14.8, 27.6, 25], rows: 14 },
    { a: { west: -104, north: 77.5, east: 104, r: 30 }, b: { west: -111.5, north: 95, east: 111.5, r: 52 }, z: [28.4, 27.2, 29.6, 34], rows: 9 },
  ];
  for (const { a, b, z, rows } of TIERS) {
    const south = -42, A = raised(horseshoe({ ...a, south }), z[0], z[1]), B = raised(horseshoe({ ...b, south }), z[2], z[3]);
    seats(RED, A, B, rows);
    // The front of the tier, with a row of dark boxes behind it.
    const low = A.map(([x, y, h]) => [x * 0.996, y * 0.996, h - 1.1]), high = A.map(([x, y, h]) => [x * 0.996, y * 0.996, h + 0.9]), look = (i) => [-A[i][0], -A[i][1], 0];
    strip(PALE, low, high, look);
    strip(UNDER, low, B.map(([x, y, h]) => [x, y, h - 1.6]), DOWN);
    // A dark wall behind the last row, up to the roof.
    strip(DARK, B, B.map(([x, y, h]) => [x, y, h + (rows === 9 ? 1.5 : 2.6)]), (i) => [-B[i][0], -B[i][1], 0]);
  }
  strip(GLASS, b1.map(([x, y]) => [x, y, 11.8]), b1.map(([x, y]) => [x, y, y < -44 ? 12.6 : 15.4]), (i) => [-b1[i][0], -b1[i][1], 0]);

  // ---------- Roofs ----------
  const THICK = 0.9;
  const slab = (m, a, b, under = UNDER) => { strip(m, a, b, UP); strip(under, a.map(([x, y, z]) => [x, y, z - THICK]), b.map(([x, y, z]) => [x, y, z - THICK]), DOWN); };
  const rim = (line, n) => strip(WHITE, line.map(([x, y, z]) => [x, y, z - THICK]), line, n);
  // North: clear panels at the front, then metal up to the back.
  const N = (u, v) => [u, v, mix(23.4, 37.4, (v - 42.5) / 56.5)], row = (v, us = [-60, 60]) => us.map((u) => N(u, v));
  slab(CLEAR, row(42.5), row(50)); slab(ROOF, row(50), row(99)); rim(row(42.5), [0, -1, 0]); rim(row(99), [0, 1, 0]);
  for (const k of [-1, 1]) {
    // West and east: a slope up to a higher strip along the back.
    const back = k < 0 ? [114.5, 122.5, 35] : [116, 118.5, 33.4], Z = (u) => mix(23.8, 32.4, (u - 57) / (back[0] - 57)), line = (u, z = Z(u)) => [[k * u, -42.5, z], [k * u, 44, z]];
    slab(CLEAR, line(57), line(61)); slab(ROOF, line(61), line(back[0])); rim(line(57), [-k, 0, 0]);
    slab(ROOF, line(back[0], back[2]), line(back[1], back[2])); strip(WHITE, line(back[0]), line(back[0], back[2]), [-k, 0, 0]); rim(line(back[1], back[2]), [k, 0, 0]);
    face(WHITE, [[k * 57, -42.5, 23.8], [k * back[0], -42.5, 32.4], [k * back[0], -42.5, 31.4], [k * 57, -42.5, 22.8]], [0, -1, 0]);
    // The corner between them: a fan from the inner corner to the round outer wall.
    const arc = [[k * back[1], 44, back[2]], [k * 117.5, 53, 35], [k * 115.5, 62, 35.6], [k * 109, 74, 36.4], [k * 93, 90, 37.4], [k * 81, 96.5, 37.8], [k * 71, 98.6, 37.6], [k * 60, 99, 37.4]], tip = [k * 60, 44, 24], half = arc.map((q) => tip.map((v, i) => mix(v, q[i], 0.52) + (i === 2 ? 1.1 : 0)));
    half[0] = [k * 88, 44, 28.6]; half[7] = [k * 60, 72, 30.9];
    slab(ROOF, arc.map(() => tip), half); slab(ROOF, half, arc); rim(arc, (i) => [arc[i][0], arc[i][1] - 44, 0]);
    strip(DARK, arc.map(([x, y, z]) => [x * 0.98, 44 + (y - 44) * 0.98, z - 4.5]), arc.map(([x, y, z]) => [x * 0.98, 44 + (y - 44) * 0.98, z - THICK]), (i) => [arc[i][0], arc[i][1] - 44, 0]);
    // The corner roofs stand a little higher than the roofs of the ends.
    strip(DARK, [[k * 60, 43.9, 22.9], [k * 88, 43.9, 27.2], [k * back[1], 43.9, 31.4]], [tip, half[0], arc[0]].map(([x, , z]) => [x, 43.9, z]), [0, -1, 0]);
    // The mast that carries the corner: a hub above the roof with tubes fanning out from it, and rings between them.
    const hub = [k * 94, 77, 46.5], fan = steps(172, 278, 11.5).map((d) => { const a = (d * PI) / 180, r = 34, x = hub[0] + (k > 0 ? 1 : -1) * r * cos(a), y = hub[1] + r * sin(a); return [x, y]; });
    const over = (x, y) => { const q = Math.atan2(y - 44, k * x - 60), best = arc.map((w, i) => [Math.abs(Math.atan2(w[1] - 44, k * w[0] - 60) - q), i]).sort((a, b) => a[0] - b[0])[0][1], w = arc[best], t = min(1, hypot(k * x - 60, y - 44) / hypot(k * w[0] - 60, w[1] - 44)); return mix(24, w[2], t) + 4 * 1.1 * t * (1 - t); };
    const ends = fan.map(([x, y]) => [x, y, over(x, y) + 0.8]), inner = (t) => ends.map((e) => hub.map((v, i) => mix(v, e[i], t))).map(([x, y]) => [x, y, over(x, y) + 1]);
    for (const [i, e] of ends.entries()) { tube(WHITE, [hub[0], hub[1], hub[2] - 1], e, 0.42, 0.3); const roof = [0.33, 0.66].map((t) => inner(t)[i]); tube(WHITE, [hub[0], hub[1], 37], roof[0], 0.25); tube(WHITE, roof[0], e, 0.25); roof.forEach((q, j) => tube(WHITE, q, hub.map((v, n) => mix(v, e[n], [0.33, 0.66][j])), 0.16, 0.16, 4)); }
    for (const t of [0.33, 0.66, 1]) { const ring = t < 1 ? inner(t) : ends; for (let i = 0; i + 1 < ring.length; i++) tube(WHITE, ring[i], ring[i + 1], 0.2, 0.2, 5); }
    for (const [x, y] of [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]]) tube(WHITE, [hub[0] + x, hub[1] + y, 34], [hub[0] + x * 0.5, hub[1] + y * 0.5, 47.5], 0.4);
    // Two stair towers stand behind it, with a lower link between them.
    const TOWERS = k < 0 ? [[-93, 87.5], [-104.5, 75.5]] : [[94.5, 87], [106.5, 75.5]];
    for (const at of TOWERS) { box(CLAD, at, 8, 7.4, -1.5, 47, { turn: -k * 45, lid: ROOF }); tube(WHITE, [...at, 45], [hub[0], hub[1], 45], 0.4); }
    box(DARK, [k * 101, 83], 9, 7, -1.5, 39.5, { turn: -k * 45, lid: ROOF });
    // Three white trusses carry each end roof. They are widest at the back and hang over the wall outside.
    for (const v of [29.5, 1, -27.5]) {
      const B = back[1], top = (t, s) => [k * mix(59, B, t), v + s * mix(0.8, 4.6, t), mix(25.6, 41.6, t)], low = (t) => { const u = mix(59, B, t); return [k * u, v, (u > back[0] ? back[2] : Z(u)) + 0.4]; }, n = 9;
      for (const s of [-1, 1]) tube(WHITE, top(0, s), top(1, s), 0.42);
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; tube(WHITE, low(a), low(b), 0.3, 0.3, 5); for (const s of [-1, 1]) { tube(WHITE, low(a), top(b, s), 0.2, 0.2, 5); tube(WHITE, top(b, s), low(b), 0.18, 0.18, 4); } tube(WHITE, top(b, -1), top(b, 1), 0.2, 0.2, 5); tube(WHITE, top(a, i % 2 ? -1 : 1), top(b, i % 2 ? 1 : -1), 0.16, 0.16, 4); }
      for (const s of [-1, 1]) {
        const hang = [[B, 41.6], [B + 5.5, 37], [B + 7.5, 29.5], [B + 5, 20], [B - 1, 15.5]].map(([u, z]) => [k * u, v + s * 4.6, z]);
        for (let i = 0; i < 4; i++) tube(WHITE, hang[i], hang[i + 1], 0.42);
        tube(WHITE, [k * B, v + s * 4.6, 33], hang[1], 0.25, 0.25, 5); tube(WHITE, [k * B, v + s * 4.6, 33], hang[2], 0.3, 0.3, 5); tube(WHITE, [k * B, v + s * 4.6, 25], hang[2], 0.25, 0.25, 5); tube(WHITE, [k * B, v + s * 4.6, 25], hang[3], 0.25, 0.25, 5); tube(WHITE, [k * B, v + s * 4.6, 41.6], [k * B, v + s * 4.6, 16], 0.35, 0.35, 5);
      }
      for (const [u, z] of [[B, 41.6], [B + 5.5, 37], [B + 7.5, 29.5], [B + 5, 20]]) tube(WHITE, [k * u, v - 4.6, z], [k * u, v + 4.6, z], 0.25, 0.25, 5);
    }
  }
  // The north roof's ribs, with lines of ties across them.
  for (const u of steps(-58, 58, 7.2)) { const [, , a] = N(u, 43), [, , b] = N(u, 99); tube(WHITE, [u, 43, a + 0.3], [u, 99, b + 1.6], 0.28, 0.5, 5); tube(WHITE, [u, 99, b + 1.6], [u, 102.5, 31], 0.35, 0.35, 5); }
  for (const v of [52, 61, 70, 79, 88]) tube(WHITE, [-60, v, N(0, v)[2] + 0.5], [60, v, N(0, v)[2] + 0.5], 0.18, 0.18, 4);
  // South: one low stand beside the railway, with small lattice beams on its roof.
  const SOUTH = [[-57, -42.5], [57, -42.5], [97, -43.5], [100, -48], [97, -55], [94, -61], [88, -66], [82, -70], [77, -74], [70, -77], [59, -79], [59, -89], [-58, -91], [-68, -89], [-68, -77], [-78, -73], [-83, -68], [-88, -62], [-92, -56], [-99, -49], [-99, -43.5]], S = (u, v) => 16.2 - 2.4 * min(1, hypot(max(0, Math.abs(u) - 57), max(0, -v - 42.5)) / 46);
  flat(CLEAR, [[-57, -42.5], [57, -42.5], [60, -48.5], [-60, -48.5]], S); flat(ROOF, [[-60, -48.5], [60, -48.5], ...SOUTH.slice(2)], S); flat(UNDER, SOUTH, (u, v) => S(u, v) - THICK, DOWN);
  face(WHITE, [[-57, -42.5, S(0, -42.5)], [57, -42.5, S(0, -42.5)], [57, -42.5, 15.1], [-57, -42.5, 15.1]], [0, 1, 0]);
  for (const u of steps(-54, 54, 7.7)) tube(WHITE, [u, -43, 16.8], [u, -88, 14.8], 0.3, 0.3, 5);
  for (const k of [-1, 1]) for (const d of [15, 35, 55, 75]) { const a = (d * PI) / 180, e = [k * (58 + 37 * cos(a)), -43 - 32 * sin(a)]; tube(WHITE, [k * 58, -43.5, 16.7], [...e, S(...e) + 0.5], 0.28, 0.28, 5); }

  // ---------- Walls ----------
  const BANDS = (top, windows = [[8, 9.6], [13, 14.6], [18, 19.6]]) => { const out = [[BRICK, -1.5, 4.4]]; let at = 4.4; for (const [a, b] of windows) if (b < top - 1) { out.push([CLAD, at, a], [GLASS, a, b]); at = b; } return [...out, [CLAD, at, top]]; };
  // Seen from outside, so each line runs with the ground on its left.
  walls([[BRICK, -1.5, 7], [CLAD, 7, 9.4], [GLASS, 9.4, 10.8], [CLAD, 10.8, 12.9]], [...SOUTH.slice(2)].reverse());
  for (const [i, line] of [[[-119.5, 44], [-119.5, -43]], [[-60, 100], [-73, 99], [-81, 97], [-92, 91], [-111, 72], [-116, 62], [-118, 53], [-119.5, 44]], [[60, 100], [-60, 100]], [[117, 44], [116, 54], [114, 62], [108, 73], [93, 90], [85, 94], [78, 97], [69, 99], [60, 100]], [[117, -43], [117, 44]]].entries()) walls(BANDS([34, 35, 36, 35, 32.4][i]), line);
  // The ends of the west and east stands, above the low south stand.
  for (const k of [-1, 1]) wall([[BRICK, -1.5, 4.4], [CLAD, 4.4, k < 0 ? 34 : 32.2, 26.4]], [k * (k < 0 ? 119.5 : 117), -43], [k * 78, -43], [0, -1, 0]);
  // North front: a lower hall along the whole stand, four stair towers and big windows between them.
  walls([[BRICK, -1.5, 4.4], [GLASS, 4.4, 9], [CLAD, 9, 13], [GLASS, 13, 17], [CLAD, 17, 25]], [[59, 100], [59, 104], [-60, 104], [-60, 100]]); flat(ROOF, [[59, 100], [59, 104], [-60, 104], [-60, 100]], 25);
  for (const [a, b] of [[-46, -37], [-14, 1], [9, 17], [39, 48]]) { const plan = [[a, 100], [b, 100], [b, 107.5], [a, 107.5]]; walls((i) => i === 2 ? [[BRICK, -1.5, 4.4], [CLAD, 4.4, 37]] : [[BRICK, -1.5, 4.4], [CLAD, 4.4, 37]], plan, { closed: true }); flat(ROOF, plan, 37); wall([[GLASS, 6, 34]], [(a + b) / 2 + 1.4, 107.6], [(a + b) / 2 - 1.4, 107.6], [0, 1, 0]); }
  // West front: three blocks of stairs under the trusses.
  for (const [a, b] of [[24, 44], [-5, 5], [-43, -24]]) { const plan = [[-123.5, a], [-119.5, a], [-119.5, b], [-123.5, b]]; walls(BANDS(24), plan, { closed: true }); flat(ROOF, plan, 24); }
  // East front: a tall curved wall of green glass over the forecourt, between two dark blocks.
  const BOW = steps(-23, 25, 3).map((v) => [117 + 9 * Math.sqrt(max(0, 1 - ((v - 1) / 29.5) ** 2)), v]);
  walls([[DARK, -1.5, 5.4], [WHITE, 5.4, 6.1], [GREEN, 6.1, 22.6], [WHITE, 22.6, 23.4]], BOW); flat(ROOF, [[117, -23], ...BOW, [117, 25]], (u) => mix(27.5, 23.4, (u - 117) / 9));
  for (const h of [9.4, 12.7, 16, 19.3]) for (let i = 0; i + 1 < BOW.length; i++) tube(DARK, [BOW[i][0] + 0.06, BOW[i][1], h], [BOW[i + 1][0] + 0.06, BOW[i + 1][1], h], 0.09, 0.09, 4);
  for (const [u, v] of BOW) tube(DARK, [u + 0.06, v, 6.1], [u + 0.06, v, 22.6], 0.1, 0.1, 4);
  // A thin canopy over the doors.
  strip(WHITE, BOW.map(([u, v]) => [u, v, 6]), BOW.map(([u, v]) => [u + 3, v, 6]), UP); strip(WHITE, BOW.map(([u, v]) => [u, v, 5.7]), BOW.map(([u, v]) => [u + 3, v, 5.7]), DOWN); strip(WHITE, BOW.map(([u, v]) => [u + 3, v, 5.7]), BOW.map(([u, v]) => [u + 3, v, 6]), [1, 0, 0]);
  for (const [a, b] of [[-34, -23], [25, 34]]) { const plan = [[117, a], [123.5, a], [123.5, b], [117, b]]; walls([[BRICK, -1.5, 6], [CLAD, 6, 10], [GLASS, 10, 11.6], [CLAD, 11.6, 15.6], [GLASS, 15.6, 17.2], [CLAD, 17.2, 22]], plan, { closed: true }); flat(ROOF, plan, 22); }
  return g;
}

/** Where `SPOT` is on the map. */
const spot = () => { const a = (TURN * PI) / 180, [u, v] = SPOT, x = u * cos(a) - v * sin(a), y = u * sin(a) + v * cos(a); return [MID[0] + y / 111320, MID[1] + x / (111320 * cos((MID[0] * PI) / 180))]; };

const save = process.argv.indexOf("--save");
if (save > 0) writeFileSync(process.argv[save + 1], glb(oldTrafford()));
else if (process.argv[1]?.endsWith("old-trafford.mjs")) {
  const dir = mkdtempSync(join(tmpdir(), "old-trafford-")), file = join(dir, "old-trafford.glb");
  writeFileSync(file, glb(oldTrafford()));
  await addLandmark(process.argv[2], file, {
    building: "w99403577", id: "old-trafford", name: "Old Trafford", by: "jasoncartwright", at: spot(), replaces: ["w351220227", "w351220229", "w351220231", "w351220232"],
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, LIDAR Composite",
    notes: "Drawn in site/scripts/art/old-trafford.mjs. Roofs, trusses and stair towers measured from the Environment Agency's 1 m laser scan, and the lines of the walls from OpenStreetMap. Fronts and colors read from open photos. The seats and tiers under the roofs, and parts under about 1 m, are estimated. Names, crests and ads are left out.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
