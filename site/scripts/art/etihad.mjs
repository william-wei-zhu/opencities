// The Etihad Stadium in Manchester, drawn in code as it looks since its north stand grew in 2026.
// The roof, the ramp towers and the south side are measured from the Environment Agency's laser scan (LIDAR Composite 2022, first return, 1 m). The masts were placed with an openly licensed aerial photo of July 2023, whose camera was found from corners that the scan knows.
// The scan and the photo are older than the larger north stand. Its outline comes from OpenStreetMap, and its height is estimated from the south stand opposite, which grew in the same way in 2015.
// Fronts, rows and colors are read from photos, so parts smaller than about a meter are estimated, and so is the inside of the stands. Names, ads and crests are left out.
// Run with: node site/scripts/art/etihad.mjs places/gb/manchester
// Or save it as a file: node site/scripts/art/etihad.mjs --save out.glb
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addLandmark } from "../../../packages/opencities/src/builder/landmark.mjs";
import { DOWN, ground, steps, UP } from "./stadium.mjs";
import { along, glb, mix } from "./tools.mjs";

const { PI, cos, sin, hypot, abs, min, max } = Math, rad = (d) => (d * PI) / 180;
/** Everything is measured around `MID`, in meters east and north. Heights are above the street, which is 60.5 m above the sea. The pitch lies 5 m below it in truth. It is drawn at 1.5 m below, because the ground of the map is coarse and would cover it. */
const MID = [53.4831 - 6 / 111320, -2.2004], SPOT = [0, 100], FIELD = [-0.5, 14.7], TILT = 100.9, PITCH = -1.5;

// The far-away version keeps 18 colors, so the whole ground uses no more than that.
const BLUE = "paint #5ea3d0", BAND = "paint #7cb8df", ROOF = "paint #c9ccce", UNDER = "paint #8d9295", CLEAR = "paint #a7b2b3", RIB = "paint #e9ebeb", MAST = "metal #70777e", PANEL = "metal #a3aab0", GLASS = "glass #56636c", DARK = "metal #3b4147", STEP = "concrete #a09f9b", CABLE = "metal #6b7176";

/** Read from the scan, as [direction, value]. Directions are degrees from east, turning toward north. From 68 to 130 the south stand's values stand in for the new north stand. */
const IN = [[0, 49.8], [18, 50], [30, 52.4], [42, 58], [54, 67], [64, 79.5], [70.5, 84], [78, 81], [90, 79], [102, 78.5], [114, 79.5], [122, 82], [127.5, 82.5], [132, 72.5], [138, 65], [144, 58.8], [150, 53.4], [162, 47], [174, 43.6], [186, 42], [198, 42.6], [210, 45], [222, 49], [234, 56], [239.5, 59.5], [246, 57], [258, 54], [270, 52], [288, 52.4], [300, 54.4], [312, 59], [325, 61.5], [336, 57], [348, 52], [360, 49.8]];
const IN_Z = [[0, 32], [24, 32.7], [42, 31.6], [54, 30.2], [64, 28.4], [70.5, 27.4], [78, 31], [90, 32.2], [104, 32.4], [116, 31.4], [122, 30.2], [127.5, 26.8], [138, 29.6], [150, 32], [168, 32.8], [192, 32.6], [210, 31.5], [228, 29.4], [239.5, 27.2], [246, 29.8], [258, 31.4], [276, 32.6], [294, 32.6], [312, 31], [319, 29.8], [325, 27.2], [336, 29.2], [348, 31.1], [360, 32]];
const OUT = [[0, 99], [24, 102.6], [42, 108.4], [54, 111], [64, 116.5], [70.5, 119], [73, 132], [92, 132], [112, 132], [124, 130.5], [128, 119], [132, 111], [150, 106], [168, 98.4], [186, 94], [204, 90], [222, 92.4], [234, 93], [239.5, 98], [246, 102.6], [258, 107], [270, 110], [294, 110.4], [306, 110], [318, 107], [325, 100.4], [336, 98], [360, 99]];
const OUT_Z = [[0, 30.4], [18, 31.7], [36, 29.8], [54, 25], [64, 22], [70.5, 21], [76, 32], [92, 37.4], [104, 38], [116, 36], [124, 31], [128, 20.6], [138, 23], [150, 27.2], [168, 30.8], [186, 31.7], [204, 30], [222, 25.8], [234, 22.8], [239.5, 21.8], [246, 28.6], [258, 34.4], [270, 37.2], [282, 38], [294, 37], [306, 34.4], [318, 28.4], [325, 23], [336, 24.6], [348, 28], [360, 30.4]];
/** The ramp towers, which each carry a mast. */
const TOWERS = [[102.5, -36.5], [109, 6], [100.5, 54.5], [78.5, 92.5], [-76.5, -67.5], [-99, -30.5], [-107.5, 18.5], [-100, 61.5]], CORNERS = [70.5, 127.5, 239.5, 325];

export function etihad() {
  const { g, face, flat, walls, box, tube, strip, seats, field } = ground({ spot: SPOT });
  const turn = (d) => ((d % 360) + 360) % 360, of = (list) => (d) => along(list, turn(d)), rIn = of(IN), zIn = of(IN_Z), rOut = of(OUT), zOut = of(OUT_Z), at = (r, d, h) => [r * cos(rad(d)), r * sin(rad(d)), h];
  const roof = (d, r) => mix(zIn(d), zOut(d), (r - rIn(d)) / (rOut(d) - rIn(d)));
  const ring = [...new Set([...steps(0, 360, 3), ...CORNERS])].sort((a, b) => a - b), line = (r, h) => ring.map((d) => at(r(d), d, h(d))), outward = (i) => at(1, ring[i] + 1, 0), inward = (i) => at(-1, ring[i] + 1, 0);

  // ---------- The pitch and the seats ----------
  { const [x, y] = FIELD, f = ground({ spot: [SPOT[0] - x, SPOT[1] - y] }); f.field(PITCH, { edge: [5, 6], turned: TILT }); for (const [m, p] of f.g.sets) for (let i = 0; i < p.length; i += 9) g.tri(m, p.slice(i, i + 3), p.slice(i + 3, i + 6), p.slice(i + 6, i + 9)); }
  /** How far the front row is, along a rounded box around the pitch. */
  const front = (d) => { const u = [cos(rad(d)), sin(rad(d))], t = rad(TILT), L = 58, W = 40.5; let lo = 10, hi = 110; for (let i = 0; i < 30; i++) { const r = (lo + hi) / 2, x = u[0] * r - FIELD[0], y = u[1] * r - FIELD[1], a = abs(x * cos(t) + y * sin(t)), b = abs(y * cos(t) - x * sin(t)), k = 9, q = max(a - L + k, 0) ** 2 + max(b - W + k, 0) ** 2; if (a < L && b < W && q < k * k) lo = r; else hi = r; } return lo; };
  // Seats stand on their own finer ring, with narrow slices between the blocks for the stairs.
  const fine = []; for (let i = 0; i < 60; i++) fine.push(i * 6, i * 6 + 0.75); fine.push(360);
  const wall = (d) => rOut(d) - 4, tier = (a, z0, b, z1, rows) => { const put = (k, z) => fine.map((d) => { const r = mix(front(d), wall(d), k); return at(r, d, min(z, roof(d, r) - 2.6)); }), A = put(a, z0), B = put(b, z1); seats(BLUE, A, B, rows); for (let i = 0; i + 1 < fine.length; i += 2) face(STEP, [A[i], A[i + 1], B[i + 1], B[i]].map(([x, y, z]) => [x, y, z + (z1 - z0) / rows + 0.06]), UP); return [A, B]; };
  const [low, lowBack] = tier(0, -1.2, 0.43, 5.6, 13), look = (i) => at(-1, fine[i], 0);
  strip(PANEL, low.map(([x, y]) => [x, y, PITCH]), low, look);
  let behind = lowBack;
  for (const [a, z0, b, z1, rows] of [[0.4, 8.4, 0.7, 17, 10], [0.67, 19.4, 0.94, 28.4, 9]]) {
    strip(GLASS, behind, behind.map(([x, y], i) => [x, y, z0 + (behind === lowBack ? 0.6 : 1)]), look);
    const [A, B] = tier(a, z0, b, z1, rows), under = A.map(([x, y, z]) => [x * 0.996, y * 0.996, z - 1]);
    strip(RIB, under, under.map(([x, y, z]) => [x, y, z + 1.8]), look); strip(UNDER, under, B.map(([x, y, z]) => [x, y, z - 1.4]), DOWN); behind = B;
  }

  // ---------- The roof ----------
  // Clear panels run along the inner edge, 9 m wide, and cover almost half of the larger roofs at the north and south.
  const big = (d) => (d > 70.5 && d < 127.5) || (d > 239.5 && d < 325), LIP = 1.1;
  for (let i = 0; i + 1 < ring.length; i++) {
    const d = ring[i], e = ring[i + 1], q = big((d + e) / 2), split = (o) => rIn(o) + (q ? 0.46 * (rOut(o) - rIn(o)) : 9), r = [rIn, split, rOut], P = (o, f) => at(f(o), o, roof(o, f(o)));
    for (const [m, a, b] of [[CLEAR, r[0], r[1]], [ROOF, r[1], r[2]]]) { const pts = [P(d, a), P(e, a), P(e, b), P(d, b)]; face(m, [pts[0], pts[1], pts[2]], UP); face(m, [pts[0], pts[2], pts[3]], UP); const down = pts.map(([x, y, z]) => [x, y, z - LIP]); face(UNDER, [down[0], down[1], down[2]], DOWN); face(UNDER, [down[0], down[2], down[3]], DOWN); }
    // The white ribs, and the line where the clear panels end.
    tube(RIB, P(d, rIn).map((v, k) => v + (k === 2 ? 0.15 : 0)), P(d, rOut).map((v, k) => v + (k === 2 ? 0.15 : 0)), CORNERS.includes(d) ? 0.6 : 0.24, undefined, 4);
    tube(q ? RIB : MAST, P(d, split).map((v, k) => v + (k === 2 ? 0.4 : 0)), P(e, split).map((v, k) => v + (k === 2 ? 0.4 : 0)), q ? 0.25 : 0.55, undefined, 5);
  }
  strip(RIB, line(rIn, (d) => zIn(d) - LIP), line(rIn, zIn), inward); strip(RIB, line(rOut, (d) => zOut(d) - LIP), line(rOut, zOut), outward);

  // ---------- The walls ----------
  const W = (d) => rOut(d) - 3.4, high = (d) => roof(d, W(d)) - LIP, facade = (m, a, b) => strip(m, line(W, a), line(W, b), outward), fix = (v) => () => v, below = (k) => (d) => max(11.5, high(d) - k);
  facade(PANEL, fix(-1.5), fix(3)); facade(GLASS, fix(3), fix(4.6)); facade(PANEL, fix(4.6), fix(7)); facade(GLASS, fix(7), fix(8.4)); facade(PANEL, fix(8.4), fix(11.5)); facade(GLASS, fix(11.5), below(2.4)); facade(PANEL, below(2.4), high);
  for (const [i, d] of ring.entries()) if (i % 2 === 0) tube(PANEL, at(W(d) + 0.1, d, 11.5), at(W(d) + 0.1, d, high(d)), 0.22, undefined, 4);
  for (const h of [15.5, 19.5, 23.5, 27.5, 31]) for (let i = 0; i + 1 < ring.length; i++) if (high(ring[i]) > h + 3 && high(ring[i + 1]) > h + 3) tube(PANEL, at(W(ring[i]) + 0.08, ring[i], h), at(W(ring[i + 1]) + 0.08, ring[i + 1], h), 0.13, undefined, 4);
  // Struts from the wall to the roof's edge.
  for (const d of ring) tube(MAST, at(W(d), d, high(d) - 3), at(rOut(d) - 0.4, d, zOut(d) - LIP), 0.16, undefined, 4);

  // ---------- Ramp towers and masts ----------
  const cable = (a, b) => tube(CABLE, a, b, 0.09, undefined, 3);
  for (const [x, y] of TOWERS) {
    const d = turn((Math.atan2(y, x) * 180) / PI), R = 9.6, disc = (r, n = 28) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y + r * sin((i / n) * 2 * PI)]), o = disc(R), inner = disc(R - 0.7);
    // The ramp winds up inside, so from outside it shows as blue rails over dark gaps.
    walls([[DARK, -1.5, 14]], inner, { closed: true });
    for (let h = 1.3; h < 15; h += 2.75) { walls([[BAND, h, h + 1.25]], o, { closed: true }); flat(STEP, o, h, DOWN); flat(STEP, o, h + 1.25); }
    walls([[PANEL, 14, 18.6]], disc(3.4, 16), { closed: true }); flat(STEP, disc(3.4, 16), 18.6);
    // The mast leans outward, 15 m over its height of 44.
    const q = [cos(rad(d)), sin(rad(d))], foot = [x, y, 24], tip = [x + q[0] * 15, y + q[1] * 15, 63];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; tube(MAST, [x + 3 * cos(a), y + 3 * sin(a), 18.6], [x + q[0] * 1.5, y + q[1] * 1.5, foot[2]], 0.28, undefined, 4); }
    const mid = [0, 1, 2].map((i) => mix([x + q[0] * 1.5, y + q[1] * 1.5, 23][i], tip[i], 0.5)); tube(MAST, [x + q[0] * 1.5, y + q[1] * 1.5, 23], mid, 0.5, 0.95, 8); tube(MAST, mid, tip, 0.95, 0.5, 8);
    for (const k of [-14, -8.5, -3, 3, 8.5, 14]) cable(tip, at(rIn(d + k) + 9, d + k, roof(d + k, rIn(d + k) + 9) + 0.4));
    for (const k of [-6, 6]) cable(tip, at(hypot(x, y) + 27, d + k, 0));
    // The way across from the ramp to the stand.
    const r = hypot(x, y); for (const h of [4.2, 9.7]) box(PANEL, [q[0] * (r - R - 1), q[1] * (r - R - 1)], 12, 5, h, h + 2.8, { turn: d });
  }
  // The larger stands hang from frames that reach out over the forecourt.
  for (const d of [72.5, 116, 248, 296]) {
    const r = rOut(d), z = zOut(d), side = [-sin(rad(d)), cos(rad(d))], P = (o, s, h) => { const [x, y] = at(r + o, d, 0); return [x + side[0] * s, y + side[1] * s, h]; }, tip = P(9, 0, 48), joint = P(11, 0, 11);
    for (const s of [-9, 9]) { const hold = P(-1.5, s, min(28, z - 5)); tube(MAST, hold, tip, 0.75, 0.6, 8); tube(MAST, hold, joint, 0.55, 0.45, 8); tube(MAST, hold, P(-3, s * 0.4, 1), 0.6, 0.45, 8); }
    for (const s of [-0.6, 0.6]) cable(P(9, s, 48), P(11, s, 11)); cable(joint, P(15, -4, 0)); cable(joint, P(15, 4, 0));
    for (const k of [-15, -9, -3, 3, 9, 15]) { const e = d + k; cable(tip, at(mix(rIn(e), rOut(e), 0.46), e, roof(e, mix(rIn(e), rOut(e), 0.46)) + 0.4)); }
  }
  return g;
}

/** Where `SPOT` is on the map. */
const spot = () => [MID[0] + SPOT[1] / 111320, MID[1] + SPOT[0] / (111320 * cos(rad(MID[0])))];

const save = process.argv.indexOf("--save");
if (save > 0) writeFileSync(process.argv[save + 1], glb(etihad()));
else if (process.argv[1]?.endsWith("etihad.mjs")) {
  const dir = mkdtempSync(join(tmpdir(), "etihad-")), file = join(dir, "etihad.glb");
  writeFileSync(file, glb(etihad()));
  await addLandmark(process.argv[2], file, {
    building: "w26329734", id: "etihad-stadium", name: "Etihad Stadium", by: "jasoncartwright", at: spot(), replaces: ["r1833787", "w193811663", "w193811664", "w193811665", "w193811666", "w187164870", "w187164873"],
    source: "https://environment.data.gov.uk/survey", license: "ODbL-1.0", credit: "Environment Agency, LIDAR Composite",
    notes: "Drawn in site/scripts/art/etihad.mjs. Roof and ramp towers measured from the Environment Agency's 1 m laser scan, and masts placed with an open aerial photo of July 2023. The north stand was enlarged in 2026, after both: its outline is OpenStreetMap's, and its height is estimated from the south stand. The pitch is drawn about 3.5 m higher than it lies, above the coarse ground of the map. Seats, tiers and parts under about 1 m are estimated. Names, crests and ads are left out.",
  }, console.log);
  rmSync(dir, { recursive: true });
}
