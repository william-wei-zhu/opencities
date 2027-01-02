// Castelo de São Jorge in Lisbon, drawn in code: the castle on the hilltop with its eleven towers, battlements and wall-walks, the sloping barbican over the dry moat, the two bridges, the wall that runs down the hill to Torre de São Lourenço, and the long walls that hold up the terraces.
// Corners come from Direção-Geral do Território's aerial photo of 2025, the ground from its laser scan of 2024, and the long walls from OpenStreetMap. Heights of towers, walls, walks and bridges are read from the same scan's surface model, half a meter per cell. What it can't show, such as openings and the slope of the barbican's stones, follows openly licensed photos. SOURCES.md lists them.
// Run lisbon-castle-ground.mjs first, and then: node site/scripts/art/lisbon-castle.mjs places/pt/lisbon
// Or save it as a file: node site/scripts/art/lisbon-castle.mjs --save out.glb
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { AT, BARBICAN as FROM_NORTH, GROUNDS, pxs, SITE_WALL, TERRACE_WALL } from "./lisbon-castle-plan.mjs";
import { ShapeUtils, Vector2 } from "three";
import { withStones } from "./lisbon-castle-stone.mjs";
import { around, landmark, mix, side } from "./london-kit.mjs";

const { hypot, max, min, cos, sin, round, PI } = Math;
const WALL = "ashlar #b5a486", TOWER = "flood #c0b092", INNER = "ashlar #ab9b7f", BATTER = "ashlar-rubble #958b78", RUBBLE = "ashlar-rubble #a6977c", PATH = "stone #b3a793", TILE = "slate #a5603f", RED = "brick #a55d42", DARK = "dull #2e2a26", IRON = "metal #3a3c3e", WHITE = "paint #ece9e0";
/** Battlements are one step off their wall's color, so the light version doesn't smooth them into the wall. */
const crest = (m) => m.replace(/[0-9a-f]$/, (c) => (c === "f" ? "e" : (parseInt(c, 16) + 1).toString(16)));

/** A color made lighter or darker, and a little redder or grayer. */
const tone = (m, by, warm = 0) => m.replace(/[0-9a-f]{6}$/, (h) => [0, 2, 4].map((i) => min(255, round(parseInt(h.slice(i, i + 2), 16) * by + [warm, 0, -warm][i / 2])).toString(16).padStart(2, "0")).join(""));
/** The same numbers on every run. */
let seed = 7;
const dice = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

const scene = JSON.parse(readFileSync(new URL("../../../places/pt/lisbon/scene.json", import.meta.url), "utf8")), { center } = JSON.parse(readFileSync(new URL("../../../places/pt/lisbon/place.json", import.meta.url), "utf8"));
if (!scene.hills.fine) throw new Error("Run lisbon-castle-ground.mjs first. The walls stand on the finer ground.");
const KX = 111320 * cos((center[0] * PI) / 180), high = groundFrom(scene.hills), east = (AT[1] - center[1]) * KX, north = (AT[0] - center[0]) * 111320;
/** The map's ground, in meters above the sea, at a spot in meters from AT. Everything below is in meters above the sea too. */
const ground = ([x, y]) => high([(x + east) * 2, (y + north) * 2]) + scene.hills.low, ZERO = ground([0, 0]);
/** The lowest ground around a plan or along a line, and a little deeper, so nothing floats. */
const foot = (plan) => min(...plan.flatMap((p, i) => { const q = plan[(i + 1) % plan.length], n = max(1, round(hypot(q[0] - p[0], q[1] - p[1]) / 2)); return Array.from({ length: n }, (_, k) => ground([mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)])); })) - 1.2;

/** An open line moved sideways, to its right when `e` is above zero, with its corners joined. */
function beside(line, e) {
  return line.map((p, i) => {
    const d = [line[i - 1] && [line[i - 1], p], line[i + 1] && [p, line[i + 1]]].filter(Boolean).map(([a, b]) => { const l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), u = d[0], v = d.at(-1), k = max(0.35, 1 + u[0] * v[0] + u[1] * v[1]), w = typeof e === "number" ? e : e[i];
    return [p[0] + ((u[0] + v[0]) * w) / k, p[1] + ((u[1] + v[1]) * w) / k];
  });
}

const tools = (d) => {
  const { k, s } = d, up = ([x, y], z) => [x, z, -y];
  /** Merlons with a sloping top along a side, over a breast wall. They end at `top`. */
  const merlons = (m, f, a, b, top, { low = 0.9, tall = 0.85, w = 1, gap = 0.62, d0 = -0.55, d1 = 0 } = {}) => {
    const c = crest(m), y = top - low - tall;
    d.curb(c, f, a, b, y - 0.02, y + low, d0, d1);
    const n = max(1, round((b - a + gap) / (w + gap))), step = (b - a + gap) / n;
    for (let i = 0; i < n; i++) {
      const u = a + i * step, v = u + step - gap, z = y + low + tall;
      d.curb(c, f, u, v, y + low, z - 0.18, d0, d1);
      s.skin(c, [[f.at(u, z - 0.18, d1), f.at(v, z - 0.18, d1), f.at(v, z - 0.18, d0), f.at(u, z - 0.18, d0)], [f.at(u + 0.2, z, d1 - 0.2), f.at(v - 0.2, z, d1 - 0.2), f.at(v - 0.2, z, d0 + 0.2), f.at(u + 0.2, z, d0 + 0.2)]]);
    }
  };
  /** Old masonry: patches of other stone, a few blocks wide with ragged ends, and stains that run down from the battlements. `spot` gives the place of a point `u` meters along and `v` meters up, a little in front of the wall. */
  const aged = (m, spot, long, tall, holes = [], stains = true) => {
    const tones = [tone(m, 0.83, -4), tone(m, 0.91, 8), tone(m, 1.1, 0), tone(m, 0.91, -7)], put = (c, a, b, y0, y1) => { a = max(a, 0.05); b = min(b, long - 0.05); y0 = max(y0, 0.02); y1 = min(y1, tall - 0.02); if (b - a > 0.2 && y1 > y0 + 0.05 && !holes.some((h) => h.u0 < b && h.u1 > a && h.y0 < y1 && h.y1 > y0)) s.quad(c, spot(a, y0), spot(b, y0), spot(b, y1), spot(a, y1)); };
    for (let n = round((long * tall) / 11); n > 0; n--) {
      const u = dice() * long, rows = 2 + Math.floor(dice() * 5), v = Math.floor((dice() * tall) / 0.42) * 0.42, half = 0.7 + dice() * 1.5, c = tones[Math.floor(dice() * 4)];
      for (let j = 0; j < rows; j++) { const w = half * (0.55 + 0.6 * sin(((j + 0.7) / (rows + 0.4)) * PI)); put(c, u - w - dice() * 0.5, u + w + dice() * 0.5, v + j * 0.42, v + (j + 1) * 0.42); }
    }
    if (stains) for (let u = dice() * 2; u < long; u += 0.9 + dice() * 3.2) { const w = 0.12 + dice() * 0.3, y = tall - 0.6 - dice() * min(3.6, tall * 0.4); put(tone(m, 0.78, -2), u, u + w, y, tall); }
  };
  const onWall = (f, a, z0) => (u, v) => f.at(a + u, z0 + v, 0.025);
  /** A narrow slit for an archer, or an arched door with `w` and `tall`. */
  const slit = (f, u, y, { w = 0.28, tall = 1.5, arch = false, deep = 0.6 } = {}) => ({ u0: u - w / 2, u1: u + w / 2, y0: y, y1: y + tall, deep, arch, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) });
  /** A square tower over a plan that runs counterclockwise, with battlements that end at `top`. */
  const tower = (plan, top, { m = TOWER, slits = [], floor = PATH, doors = [], crests = plan.map(() => true), deck } = {}) => {
    const z0 = foot(plan), walk = top - 1.75;
    around(plan).forEach((f, i) => {
      const holes = [...slits.filter((q) => q[0] === i).map(([, u, y, o]) => slit(f, u * f.long, y, o)), ...doors.filter((q) => q[0] === i).map(([, u, y, w, tall]) => slit(f, u * f.long, y, { w, tall, arch: true, deep: 0.8 }))];
      k.wall(m, f, 0, f.long, z0, deck && i === 2 ? deck : walk, 0, holes);
      if (!deck || i !== 2) { const low = max(z0, walk - 19); aged(m, onWall(f, 0, low), f.long, walk - low, holes.map((h) => ({ ...h, y0: h.y0 - low, y1: h.y1 - low }))); }
      if (crests[i]) merlons(m, f, 0, f.long, top);
    });
    k.lid(floor, plan, deck ?? walk);
    // A deck below the battlements leaves the tower open at its back, side 2, between walls as thick as the battlements.
    if (deck) around(plan).forEach((f, i) => { if (i !== 2) { const g = side(f.plan(f.long, -0.56), f.plan(0, -0.56)); k.pane(INNER, g, 0, g.long, deck, walk, 0); d.roof(INNER, [...f.plan(0), walk], [...f.plan(f.long), walk], [...f.plan(f.long, -0.56), walk], [...f.plan(0, -0.56), walk]); } });
  };
  /** A tower with a low tiled roof that rises to one point. */
  const roofed = (plan, eaves, tip, o = {}) => {
    const z0 = foot(plan), c = [0, 1].map((j) => plan.reduce((t, p) => t + p[j], 0) / plan.length), over = plan.map((p) => [c[0] + (p[0] - c[0]) * 1.1, c[1] + (p[1] - c[1]) * 1.1]);
    around(plan).forEach((f, i) => k.wall(TOWER, f, 0, f.long, z0, eaves, 0, (o.doors ?? []).filter((q) => q[0] === i).map(([, u, y, w, tall]) => slit(f, u * f.long, y, { w, tall, arch: true }))));
    k.lid(RED, over, eaves - 0.16, true);
    s.skin(RED, [over.map((p) => up(p, eaves - 0.16)), over.map((p) => up(p, eaves))], { cap: false });
    over.forEach((p, i) => d.roof(TILE, [...p, eaves], [...over[(i + 1) % over.length], eaves], [...c, tip]));
  };
  /** A wall along a line, with its outside on the right: a face, a walk on top, a low inner curb and battlements that end at `top`. `top` can be one height for each corner. */
  const curtain = (line, top, { m = WALL, old = true, back = INNER, thick = 2.4, crests = true, curb = 0.5, holes = [], inner, deep } = {}) => {
    const behind = inner ?? beside(line, -thick), at = (i) => (typeof top === "number" ? top : top[i]);
    for (let i = 0; i + 1 < line.length; i++) {
      const f = side(line[i], line[i + 1]), b = side(behind[i + 1], behind[i]), z0 = deep ?? foot([line[i], line[i + 1], behind[i + 1], behind[i]]), t0 = at(i), t1 = at(i + 1), n = t0 === t1 ? 1 : max(1, round(f.long / (Math.abs(t1 - t0) > f.long / 5 ? 1.35 : 2.6)));
      for (let j = 0; j < n; j++) {
        const [u, v] = [j / n, (j + 1) / n], t = mix(t0, t1, (j + 0.5) / n), walk = t - 1.75, q = (g, r) => g.plan(r * g.long), cut = holes.filter((h) => h[0] === i && n === 1);
        k.wall(m, f, u * f.long, v * f.long, z0, walk, 0, cut.map(([, c, y, w, tall, through]) => (through ? { u0: c * f.long - w / 2, u1: c * f.long + w / 2, y0: y, y1: y + tall, arch: true, deep: thick, open: true } : slit(f, c * f.long, y, { w, tall, arch: w > 0.5 }))));
        k.wall(back, b, (1 - v) * b.long, (1 - u) * b.long, z0, walk, 0, cut.filter((h) => h[5]).map(([, c, y, w, tall]) => ({ u0: (1 - c) * b.long - w / 2, u1: (1 - c) * b.long + w / 2, y0: y, y1: y + tall, arch: true, deep: 0.01, open: true })));
        if (old && !j) { const all = min(t0, t1) - 1.75 - (n > 1 ? 0.5 : 0), y = (c) => ({ u0: c[1] * f.long - c[3] / 2, u1: c[1] * f.long + c[3] / 2, y0: c[2] - z0, y1: c[2] + c[4] - z0 }); aged(m, onWall(f, 0, z0), f.long, all - z0, cut.map(y)); aged(back, onWall(b, 0, z0), b.long, all - z0, cut.map((c) => ({ ...y(c), u0: (1 - c[1]) * b.long - c[3] / 2, u1: (1 - c[1]) * b.long + c[3] / 2 })), false); }
        d.roof(PATH, [...q(f, u), walk], [...q(f, v), walk], [...q(b, 1 - v), walk], [...q(b, 1 - u), walk]);
        // The steps of a walk that climbs, and the ends of the wall.
        for (const [r, sign] of [[u, -1], [v, 1]]) d.face(m, [f.t[0] * sign, 0, -f.t[1] * sign], up(q(f, r), r === u && j === 0 || r === v && j === n - 1 ? z0 : walk - 0.9), up(q(b, 1 - r), r === u && j === 0 || r === v && j === n - 1 ? z0 : walk - 0.9), up(q(b, 1 - r), walk), up(q(f, r), walk));
        if (crests) merlons(m, f, u * f.long, v * f.long, t);
        if (curb) d.curb(back, b, (1 - v) * b.long, (1 - u) * b.long, walk - 0.02, walk + curb, -0.4, 0);
      }
    }
  };
  /** A low rubble wall that follows the ground. */
  const low = (line, tall, thick = 0.5, m = RUBBLE) => line.slice(1).forEach((b, i) => { const f = side(line[i], b), n = max(1, round(f.long / 4)); for (let j = 0; j < n; j++) { const a = f.plan((j / n) * f.long), c = f.plan(((j + 1) / n) * f.long), z = max(ground(a), ground(c)); d.curb(m, f, (j / n) * f.long, ((j + 1) / n) * f.long, min(ground(a), ground(c)) - 0.5, z + tall, -thick / 2, thick / 2); } });
  /** A flagpole with Lisbon's flag, in eight black and white pieces, or without a flag. */
  const pole = ([x, y], z, tall, flag) => {
    d.pole(x, y, z, z + tall);
    if (!flag) return;
    const w = 3, h = 2, top = z + tall - 0.3, v = (a, b) => [x + 0.1 + a * w * 0.94, top - b * h, -(y + a * w * 0.34 + 0.16 * sin(a * 7))], rim = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]];
    rim.forEach((p, i) => { const q = rim[(i + 1) % 8], m = i % 2 ? WHITE : "paint #1f1f21", t = [v(0.5, 0.5), v(...p), v(...q)]; s.tri(m, ...t); s.tri(m, t[0], t[2], t[1]); });
  };
  return { aged, onWall, merlons, slit, tower, roofed, curtain, low, pole, up };
};
/** Corners in any order around, made to run counterclockwise. */
const ring = (...list) => { const p = pxs(...list), a = p.reduce((t, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return t + x * v - u * y; }, 0); return a < 0 ? p.reverse() : p; };
// Each ring is [northwest, southwest, southeast, northeast], so side 0 looks west, 1 south, 2 east and 3 north.
const box = (nw, ne, se, sw) => ring(nw, sw, se, ne);

function castle(d) {
  const middle = (plan) => [0, 1].map((j) => plan.reduce((t, p) => t + p[j], 0) / plan.length);
  const { k, s } = d, { aged, onWall, tower, roofed, curtain, low, pole, merlons, up } = tools(d);
  // ---------- Towers ----------
  // Torre de Ulisses, with the camera obscura's dark turret on its roof.
  const ulisses = box([843, 1350], [998, 1346], [1003, 1497], [845, 1502]);
  tower(ulisses, 111.75, { slits: [[1, 0.3, 105.6], [1, 0.72, 105.6], [2, 0.5, 105.4], [0, 0.5, 105.6], [3, 0.5, 107]], floor: RED });
  { const [x, y] = pxs([918, 1425])[0]; k.square(DARK, x, y, [[0.95, 110], [0.95, 111.7]]); k.turned(DARK, x, y, [[0.55, 111.7], [0.5, 113], [0.1, 113.3]], 10); }
  tower(box([862, 1298], [985, 1295], [985, 1348], [862, 1352]), 106.15, { crests: [false, false, false, true] });
  // Torre do Paço, Torre de Menagem and the two towers north of it.
  const paco = box([335, 1318], [468, 1326], [456, 1480], [318, 1472]);
  tower(paco, 111.6, { slits: [[1, 0.5, 105.6, { tall: 1.7 }], [0, 0.5, 105.6], [2, 0.5, 106]], floor: RED });
  { const c = middle(paco), q = paco.map((p) => [mix(c[0], p[0], 0.86), mix(c[1], p[1], 0.86)]); q.forEach((p, i) => d.roof(TILE, [...p, 109.88], [...q[(i + 1) % 4], 109.88], [...c, 110.9])); }
  tower(box([1360, 1260], [1486, 1260], [1488, 1400], [1360, 1397]), 112.1, { slits: [[1, 0.5, 107.4], [2, 0.5, 107.4], [0, 0.5, 107.4]], doors: [[3, 0.3, 104.4, 1, 2.1]] });
  tower(box([1376, 797], [1488, 795], [1490, 938], [1378, 938]), 108.65, { slits: [[2, 0.5, 104.2], [3, 0.6, 104.6]], doors: [[1, 0.25, 104.4, 1, 2]] });
  tower(box([1408, 408], [1530, 405], [1534, 536], [1410, 540]), 106.9, { slits: [[3, 0.3, 102.6], [3, 0.7, 102.6], [2, 0.5, 102.6]], floor: RED });
  // The towers of the western wall, which Baixa sees. Their decks lie well below the battlements.
  const west = [[box([430, 540], [512, 552], [500, 622], [424, 614]), 109.3, 104.85], [box([371, 848], [437, 851], [428, 930], [362, 926]), 109.4, 107.55], [box([370, 1072], [422, 1076], [414, 1162], [362, 1158]), 109.6, 105]];
  for (const [plan, top, deck] of west) tower(plan, top, { deck, crests: [true, true, false, true], slits: [[0, 0.5, deck + 0.5], [3, 0.5, deck + 0.5], [1, 0.5, deck + 0.5]] });
  pole(middle(west[0][0]), 104.85, 11); pole(middle(west[1][0]), 107.55, 8.5, true);
  // The two in the north with tiled roofs.
  roofed(ring([652, 322], [738, 291], [762, 362], [676, 380]), 108.3, 109.3);
  roofed(ring([1000, 306], [1104, 322], [1078, 430], [974, 416]), 108.4, 109.7, { doors: [[1, 0.25, 104.7, 0.9, 2], [2, 0.3, 102.9, 0.9, 2]] });
  // The pair in the middle wall, on both sides of the door between the two courts.
  tower(box([912, 684], [988, 688], [976, 764], [900, 758]), 108.9, { m: INNER });
  tower(box([842, 690], [896, 690], [890, 762], [836, 760]), 106.3, { m: INNER });

  // ---------- Walls between the towers ----------
  const slits = (i, ...at) => at.map((u) => [i, u, 101.3, 0.25, 1.2]);
  curtain(pxs([1412, 492], [1250, 436], [1082, 400]), 104.65, { thick: 2 });
  curtain(pxs([982, 392], [760, 357]), 106.55, { thick: 1.9 });
  curtain(pxs([690, 378], [586, 462], [508, 560], [482, 625], [462, 700], [438, 850], [422, 930], [412, 1078], [402, 1200], [386, 1326]), 106.55, { thick: 2 });
  curtain(pxs([462, 1358], [846, 1360]), 108.95, { thick: 2.5, holes: slits(0, 0.2, 0.4, 0.6, 0.8) });
  curtain(pxs([998, 1366], [1364, 1318]), 106.15, { thick: 2.2, holes: slits(0, 0.25, 0.5, 0.75) });
  // The broad walk between Torre de Menagem and the tower north of it, and the wall to the northeast tower.
  curtain(pxs([1420, 1266], [1424, 934]), 106.15, { thick: 3.9, holes: slits(0, 0.3, 0.6) });
  curtain(pxs([1416, 800], [1413, 536]), 105.95, { thick: 2.6, holes: [...slits(0, 0.3), [0, 0.68, 95.2, 1.8, 3, true]] });
  // The middle wall, whose battlements look east, in two pieces, and the door between them.
  curtain(pxs([926, 690], [998, 425]), 106.4, { thick: 2.4, m: INNER });
  curtain(pxs([754, 1312], [865, 900]), 106.4, { thick: 2.4, m: INNER });
  curtain(pxs([865, 900], [899, 756]), 106.4, { thick: 2.4, m: INNER, holes: [[0, 0.6, 97.2, 2.2, 3.4, true]] });
  // The wall with the arched gate that closes the moat in the northeast.
  curtain(pxs([1880, 402], [1786, 420], [1732, 434], [1640, 464], [1530, 490]), [98.75, 98.75, 98.75, 98.75, 99.3], { thick: 2.1, holes: [[2, 0.5, 89.4, 3, 4.1, true]] });
  // That wall goes on along the north of the hill to a small tower.
  curtain([[97.5, 51], [93, 52], [88, 51.2], [82, 49.6], [76, 47.6]], [96.6, 96.6, 96.6, 97, 97.3], { thick: 1.6 });
  tower([[69.6, 48.4], [70.6, 42.4], [76.4, 44.2], [75, 49]], 97.5, { m: WALL });
  curtain([[70.4, 44.6], [66, 41.6], [60, 38.4], [52, 35.6], [46.5, 34.6]], [97.4, 97.4, 97.6, 98.2, 98.75], { thick: 2 });
  tower([[108.2, 57.6], [108, 51.8], [116.2, 51.6], [116.4, 57.2]], 94.3, { m: WALL });
  // Walls of the rooms that once stood against the south wall, and the low building there.
  const plain = (line, top, thick) => { for (let i = 0; i + 1 < line.length; i++) { const f = side(line[i], line[i + 1]); d.curb(INNER, f, 0, f.long, foot([line[i], line[i + 1]]), top, -thick / 2, thick / 2); } };
  plain(pxs([440, 1168], [760, 1199], [950, 1215]), 104.55, 1.3); plain(pxs([498, 1186], [498, 1318]), 104.5, 1.1); plain(pxs([1030, 1206], [1038, 1320]), 104.45, 1.1);
  { const plan = box([1054, 1232], [1345, 1204], [1350, 1288], [1054, 1306]); d.prism(INNER, "slate #776a60", plan, foot(plan), 99.65); }
  plain([[62.5, 46.5], [62.5, 54], [77.5, 56.2], [80.5, 51.2]], 90.9, 1);
  // The small outwork below the northern towers.
  low(pxs([735, 222], [858, 250], [892, 262], [880, 345]), 1.6, 0.8); low(pxs([735, 222], [752, 290]), 1.6, 0.8);

  // ---------- The barbican ----------
  // Its lower part slopes out into the moat. For each corner, `out` is how far and `brk` how high the slope reaches. For each stretch, `tops` is the height of its battlements and `yards` that of the ground behind it.
  const BARBICAN = FROM_NORTH.toReversed(), out = [2.2, 1.6, 0.8, 1, 2.3, 2.4, 2, 2.6, 2.9, 2.9, 2.6, 2.4, 2.2], brk = [98, 97.6, 95, 95.2, 94.8, 94.8, 92.8, 93.8, 94.8, 94.8, 93.9, 93.6, 93.6], tops = [103.4, 103.4, 103.4, 99.85, 99.85, 99.85, 99.85, 99.85, 99.85, 99.85, 95.25, 95.25], yards = [99, 99, 98.6, 94.7, 94.65, 94.6, 94.4, 94.2, 94.2, 94.4, 94.55, 94.65];
  const toe = beside(BARBICAN, out), behind = beside(BARBICAN, -0.7), walk = beside(BARBICAN, -1.9), yard = beside(BARBICAN, -5.2);
  const deep = BARBICAN.map((_, i) => min(...[i - 1, i, i + 1].filter((j) => toe[j]).map((j) => ground(toe[j]))) - 1.5);
  /** What a cut across stretch `i` looks like at corner `c`. */
  const across = (i, c) => { const t = tops[i], plainly = i > 9, w = plainly ? t : t - 1.75; return [up(BARBICAN[c], brk[c]), up(BARBICAN[c], t - (plainly ? 0 : 0.9)), up(behind[c], t - (plainly ? 0 : 0.9)), up(behind[c], w), up(walk[c], w), up(walk[c], yards[i]), up(yard[c], yards[i]), up(yard[c], deep[c]), up(toe[c], deep[c])]; };
  for (let i = 0; i + 1 < BARBICAN.length; i++) {
    const [a, b] = [BARBICAN[i], BARBICAN[i + 1]], f = side(a, b), t = tops[i], plainly = i > 9, edge = plainly ? t : t - 0.9, flat = plainly ? t : t - 1.75;
    s.quad(BATTER, up(toe[i], deep[i]), up(toe[i + 1], deep[i + 1]), up(b, brk[i + 1]), up(a, brk[i]));
    s.quad(WALL, up(a, brk[i]), up(b, brk[i + 1]), up(b, edge), up(a, edge));
    if (f.long > 3) {
      const e = f.out, lean = (u, v) => { const r = u / f.long, t = v / 6, mixed = (g) => mix(g[i], g[i + 1], r), at = (l, j) => mix(l[i][j], l[i + 1][j], r), z = mix(mixed(deep), mixed(brk), t), x = mix(at(toe, 0), at(BARBICAN, 0), t) + e[0] * 0.05, y = mix(at(toe, 1), at(BARBICAN, 1), t) + e[1] * 0.05; return [x, z, -y]; };
      aged(BATTER, lean, f.long, 6, [], false);
      const from = max(brk[i], brk[i + 1]); aged(WALL, onWall(f, 0, from), f.long, edge - from);
    }
    d.roof(PATH, [...a, edge], [...b, edge], [...behind[i + 1], edge], [...behind[i], edge]);
    if (!plainly) { const back = side(behind[i + 1], behind[i]); k.pane(INNER, back, 0, back.long, flat, edge, 0); merlons(WALL, f, 0, f.long, t, { low: 0.02, tall: 0.88, w: 1.9, gap: 0.3, d0: -0.7 }); }
    // Tall slits with brick edges in the south and east.
    if ([4, 6, 7, 8].includes(i)) for (let j = 0, n = round(f.long / 3.4); j < n; j++) { const u = ((j + 0.5) / n) * f.long + (j % 2 ? -0.5 : 0.5), y = max(brk[i], brk[i + 1]) + 0.3; if (j % 2) k.pane(RED, f, u - 0.2, u + 0.2, y, y + 1.9, 0.03); k.pane(DARK, f, u - 0.07, u + 0.07, y, y + 1.9, 0.05); }
    // The walk behind the battlements, its edge toward the castle, and the ground there, which the map's coarser ground can't hold so close to a wall.
    d.roof(PATH, [...behind[i], flat], [...behind[i + 1], flat], [...walk[i + 1], flat], [...walk[i], flat]);
    const rim = side(walk[i + 1], walk[i]); k.pane(INNER, rim, 0, rim.long, yards[i] - 0.5, flat, 0);
    d.roof(PATH, [...walk[i], yards[i]], [...walk[i + 1], yards[i]], [...yard[i + 1], yards[i]], [...yard[i], yards[i]]);
  }
  // Its two ends, and the places where its height changes.
  const cut = (i, c, sign) => { const f = side(BARBICAN[i], BARBICAN[i + 1]), p = across(i, c), n = [f.t[0] * sign, 0, -f.t[1] * sign]; d.face(INNER, n, p[1], p[2], p[3], [p[3][0], deep[c], p[3][2]], [p[1][0], deep[c], p[1][2]]); d.face(INNER, n, p[3], p[4], [p[4][0], deep[c], p[4][2]], [p[3][0], deep[c], p[3][2]]); d.face(INNER, n, p[5], p[6], p[7], [p[5][0], deep[c], p[5][2]]); d.face(BATTER, n, p[0], p[8], [p[0][0], deep[c], p[0][2]]); };
  cut(0, 0, -1); cut(11, 12, 1); cut(2, 3, 1); cut(9, 10, 1);

  // ---------- The bridges ----------
  // The stone bridge over the dry moat climbs to the door, on two brick arches.
  { const [a, b, c, e] = pxs([1092, 1510], [1130, 1744], [1074, 1748], [1040, 1514]), deck = 94.55, end = 93.3, z0 = foot([a, b, c, e]);
    for (const [f, door] of [[side(b, a), 1], [side(e, c), 0]]) {
      const at = (u) => (door ? 1 - u : u) * f.long, high = (u) => mix(end, deck, door ? u / f.long : 1 - u / f.long);
      const holes = [[0.2, 1.9, 93.6], [0.53, 2.3, 93.05]].map(([u, r, y]) => ({ u0: at(u) - r, u1: at(u) + r, y0: z0, y1: y, arch: true, rise: 1.7, deep: 1.9, open: true, side: RED }));
      k.wall(RUBBLE, f, 0, f.long, z0, end - 0.1, 0, holes.map((h) => ({ ...h, y1: min(h.y1, end - 0.25) })));
      s.quad(RUBBLE, f.at(0, end - 0.1), f.at(f.long, end - 0.1), f.at(f.long, high(f.long)), f.at(0, high(0)));
      for (const h of holes) { const u = (h.u0 + h.u1) / 2, r = (h.u1 - h.u0) / 2, y = min(h.y1, end - 0.25) - 1.7, p = (g, o) => f.at(u - cos(g) * (r + o), y + sin(g) * (1.7 + o), 0.04); for (let j = 0; j < 12; j++) s.quad(RED, p((j / 12) * PI, 0), p(((j + 1) / 12) * PI, 0), p(((j + 1) / 12) * PI, 0.38), p((j / 12) * PI, 0.38)); }
      // The parapet, which climbs with the road.
      const q = (u, o, z) => f.at(u, high(u) + z, o), l = f.long; s.quad(RUBBLE, q(0, 0, 0), q(l, 0, 0), q(l, 0, 0.9), q(0, 0, 0.9)); s.quad(RUBBLE, q(l, -0.4, 0), q(0, -0.4, 0), q(0, -0.4, 0.9), q(l, -0.4, 0.9)); s.quad(RUBBLE, q(0, 0, 0.9), q(l, 0, 0.9), q(l, -0.4, 0.9), q(0, -0.4, 0.9)); const g = door ? 0 : l, e0 = [q(g, 0, 0), q(g, -0.4, 0), q(g, -0.4, 0.9), q(g, 0, 0.9)]; s.quad(RUBBLE, ...(door ? e0.reverse() : e0).reverse());
    }
    d.roof(PATH, [...a, deck], [...b, end], [...c, end], [...e, deck]);
    // The door in the barbican, with its dark passage.
    const f = side(e, a); k.pane(DARK, f, f.long / 2 - 1, f.long / 2 + 1, deck, deck + 2.3, 0.06); k.slab(DARK, f, Array.from({ length: 9 }, (_, i) => [f.long / 2 + cos((i / 8) * PI), deck + 2.3 + sin((i / 8) * PI)]), 0, 0.06); }
  // The steel footbridge in the east.
  { const [a, b] = pxs([1544, 1084], [1704, 1079]), f = side(a, b), z = ground(b) + 0.1; d.curb(IRON, f, 0, f.long, z - 0.22, z, -0.75, 0.75); for (const o of [-0.75, 0.75]) { d.bar(IRON, [...f.plan(0, o), z + 1], [...f.plan(f.long, o), z + 1], 0.06, 0.06); d.bar(IRON, [...f.plan(0, o), z + 0.5], [...f.plan(f.long, o), z + 0.5], 0.04, 0.04); for (let u = 0; u <= f.long + 0.01; u += f.long / 7) d.bar(IRON, [...f.plan(u, o), z], [...f.plan(u, o), z + 1], 0.06, 0.06); } }

  // ---------- The couraça ----------
  // A wall with a walk on top runs down the hill to Torre de São Lourenço, and a passage leads under it to the western terrace.
  const COURACA = [103.9, 102.75, 100.3, 98.7, 96.5, 94.7, 92, 90.1, 87.7, 86, 83.7, 81.8, 79.7, 77.7, 76.1];
  curtain(beside(COURACA.map((_, i) => [-22.5 - i * 2.87, 35.1 + i * 2.669]), -0.7), COURACA.map((z) => z + 1.75), { thick: 3.4, curb: 0.4 });
}

/** Torre de São Lourenço, at the foot of the couraça. */
function lourenco(d) {
  const { tower } = tools(d);
  tower([[-65.8, 82.2], [-71.6, 75.6], [-64.2, 69], [-58.4, 75.4]], 77.8, { slits: [[0, 0.3, 72], [0, 0.7, 72], [3, 0.5, 72]] });
}

/** The walls that hold up the terraces, with a parapet to lean on, and the paving behind them. */
function terraces(d) {
  grounds(d); soften(d); shelter(d);
  const { s } = d, { up } = tools(d);
  for (const wall of [TERRACE_WALL, SITE_WALL]) {
    const line = wall.map(([x, y]) => [x, y]), inner = beside(line, -0.6), strip = beside(line, -6), toe = beside(line, 0.5);
    for (let i = 0; i + 1 < line.length; i++) {
      const [z0, z1] = [wall[i][2], wall[i + 1][2]], low = [0, 1].map((j) => min(ground(toe[i + j]), ground(line[i + j])) - 1.5), p = (l, j, z) => up(l[i + j], z);
      s.quad(RUBBLE, p(toe, 0, low[0]), p(toe, 1, low[1]), p(line, 1, z1 + 0.95), p(line, 0, z0 + 0.95));
      s.quad(RUBBLE, p(inner, 1, z1 - 0.3), p(inner, 0, z0 - 0.3), p(inner, 0, z0 + 0.95), p(inner, 1, z1 + 0.95));
      d.roof(PATH, [...line[i], z0 + 0.95], [...line[i + 1], z1 + 0.95], [...inner[i + 1], z1 + 0.95], [...inner[i], z0 + 0.95]);
// The paving, in small pieces, because the ground behind the wall is kept low and rises to the terrace in steps.
      const long = hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]), n = Math.ceil(long / 1.2), rows = 6, spot = (u, v) => { const a = mix(inner[i][0], inner[i + 1][0], u), b = mix(inner[i][1], inner[i + 1][1], u), p = [mix(a, mix(strip[i][0], strip[i + 1][0], u), v), mix(b, mix(strip[i][1], strip[i + 1][1], u), v)]; return [...p, max(mix(z0, z1, u) + 0.04 - (v > 0.8 ? 0.3 : 0), ground(p) + (v > 0.95 ? -0.1 : 0.24))]; };
      for (let a = 0; a < n; a++) for (let b = 0; b < rows; b++) d.roof(PATH, spot(a / n, b / rows), spot((a + 1) / n, b / rows), spot((a + 1) / n, (b + 1) / rows), spot(a / n, (b + 1) / rows));
    }
  }
}

/** The lawns, paths, yards and terraces of the castle, laid on the map's own ground, whose folds they follow. */
function grounds(d) {
  const { s } = d, cell = scene.hills.half * 2 / (scene.hills.across - 1) / scene.hills.fine.across, folded = groundFrom(scene.hills, true), floor = ([x, y]) => folded([(x + east) * 2, (y + north) * 2]) + scene.hills.low;
  // The corner of the map's fine squares, in meters from AT.
  const [x0, y0] = [-scene.hills.half - east, scene.hills.half - north];
  const cut = (list, keep, cross) => list.flatMap((p, i) => { const q = list[(i + 1) % list.length], a = keep(p), b = keep(q); return [...(a >= 0 ? [p] : []), ...(a >= 0 !== b >= 0 ? [cross(p, q, a / (a - b))] : [])]; }), on = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
  for (const { m, lift, plan } of GROUNDS) for (const t of ShapeUtils.triangulateShape(plan.map((p) => new Vector2(...p)), [])) {
    const tri = t.map((i) => plan[i]), xs = tri.map((p) => p[0]), ys = tri.map((p) => p[1]);
    for (let i = Math.floor((min(...xs) - x0) / cell); x0 + i * cell < max(...xs); i++) for (let j = Math.floor((y0 - max(...ys)) / cell); y0 - j * cell > min(...ys); j++) {
      const u = (p) => (p[0] - x0) / cell - i, v = (p) => (y0 - p[1]) / cell - j;
      const square = [(p) => u(p), (p) => 1 - u(p), (p) => v(p), (p) => 1 - v(p)].reduce((l, k) => cut(l, k, on), tri);
      for (const half of [(p) => 1 - u(p) - v(p), (p) => u(p) + v(p) - 1]) { const q = cut(square, half, on); if (q.length > 2) d.roof(m, ...q.map((p) => [...p, floor(p) + lift])); }
    }
  }
}

/** Smooth light for the ground, so the folds of the map's squares don't show. */
function soften(d) {
  const folded = groundFrom(scene.hills, true), up = (x, y) => folded([(x + east) * 2, (y + north) * 2]), { sets } = d.s, normals = (d.s.normals = new Map());
  for (const m of new Set(GROUNDS.map((g) => g.m))) {
    const list = sets.get(m), out = [];
    for (let i = 0; i < list.length; i += 3) { const [x, y] = [list[i], -list[i + 2]], a = (up(x + 2.5, y) - up(x - 2.5, y)) / 5, b = (up(x, y + 2.5) - up(x, y - 2.5)) / 5, l = hypot(a, b, 1); out.push(-a / l, 1 / l, b / l); }
    normals.set(m, out);
  }
}

/** The museum's old buildings on the terrace, with flat terracotta roofs, and the white shelter over the archaeological site. */
function museum(d) {
  const { k } = d, CREAM = "stone #d9cfba", CLAY = "slate #c98767", GRAY = "slate #8d8b85";
  for (const [plan, roof, z] of [
    [[[-46.6, -62.8], [-36.4, -62.8], [-35.6, -50], [-32.9, -37.4], [-43.6, -33.6], [-46.4, -46]], CLAY, 97],
    [[[-47.8, -96.4], [-38.8, -97], [-34, -97], [-32.4, -88], [-35.5, -82], [-45, -77], [-47.8, -76.6]], CLAY, 100.95],
    [[[-38.8, -123], [-29.3, -123], [-28.3, -96.4], [-32.4, -88], [-34, -97], [-38.8, -97]], CLAY, 100.95],
    [[[-47.9, -122.6], [-38.9, -122.6], [-38.9, -96.6], [-47.9, -96.6]], GRAY, 98.35],
    [[[-48.2, -143.6], [-38.2, -143.6], [-38.2, -122.8], [-47.6, -122.8]], CLAY, 98.2],
  ]) {
    const z0 = foot(plan);
    for (const f of around(plan)) {
      const n = Math.floor(f.long / 4.2), top = min(z, 97), holes = f.long > 5 ? Array.from({ length: n }, (_, i) => { const u = ((i + 0.5) / n) * f.long, base = ground(f.plan(u)) + 0.9; return top - base > 3 ? { u0: u - 0.55, u1: u + 0.55, y0: base, y1: base + 2.3, arch: true, deep: 0.35, fill: (h, e) => k.pane(DARK, f, h.u0, h.u1, h.y0, h.y1, e) } : null; }).filter(Boolean) : [];
      k.wall(CREAM, f, 0, f.long, z0, z, 0, holes);
      d.curb(CREAM, f, 0, f.long, z - 0.02, z + 0.75, -0.35, 0);
    }
    k.lid(roof, plan, z);
  }
}
function shelter(d) {
  const { k } = d, SLAT = "metal #6d7275", plan = [[85.6, 21.6], [108.8, 25.4], [107, 36.4], [103, 35.9], [102.6, 38.6], [91, 38], [91, 34.6], [82.6, 33.6]];
  const yards = [[[87.4, 28.2], [92.4, 29], [91.8, 33.6], [86.8, 32.8]], [[98.8, 27.4], [104.6, 28.4], [103.9, 33.4], [98.1, 32.4]]];
  // White walls that hang a little over the ground, around two open yards, under a white frame with dark slats.
  for (const list of [plan, ...yards.map((y) => [...y].reverse())]) for (const f of around(list)) { k.pane(WHITE, f, 0, f.long, 88.6, 91.75, 0); const g = side(f.plan(f.long, -0.25), f.plan(0, -0.25)); k.pane(WHITE, g, 0, g.long, 88.6, 91.75, 0); d.roof(WHITE, [...f.plan(0), 91.75], [...f.plan(f.long), 91.75], [...f.plan(f.long, -0.25), 91.75], [...f.plan(0, -0.25), 91.75]); }
  d.deck(WHITE, plan, yards, 91.45);
  for (const [a, b, c, e] of [[[84.3, 32.9], [86.2, 23], [88, 23.3], [86.2, 33.1]], [[93.2, 33.8], [94.8, 24.4], [97, 24.7], [95.3, 34.1]], [[105, 35], [106.6, 26], [107.8, 26.2], [106.2, 35.3]], [[89, 27.4], [89.6, 23.6], [93.6, 24.2], [93, 28]], [[98.2, 26.5], [98.6, 24.9], [105.5, 26], [105.2, 27.6]], [[92, 37.3], [92, 35.4], [96.6, 35.9], [96.6, 37.6]], [[97.6, 37.7], [97.6, 36], [102, 36.5], [101.8, 37.9]]]) d.roof(SLAT, [...a, 91.5], [...b, 91.5], [...c, 91.5], [...e, 91.5]);
  // The foundations of the houses that stood here, in low walls.
  const wall = (...line) => line.slice(1).forEach((b, i) => { const f = side(line[i], b); d.curb(INNER, f, 0, f.long, 86, 88.15, -0.3, 0.3); });
  wall([85.4, 17.6], [101, 18.6], [117.6, 20]); wall([91, 10.6], [104, 12], [117.6, 14.2]); wall([88, 17.8], [91, 10.6]); for (const [x, y, z, w] of [[96, 18.3, 97.4, 11.2], [104.6, 18.9, 105.8, 12.2], [110.4, 19.4, 111.4, 13.2], [117.6, 20, 118, 14.2]]) wall([x, y], [z, w]);
  wall([121.6, 28.4], [130.6, 27.2], [130.4, 9], [122.4, 12.4], [121.6, 28.4]); wall([122, 20.4], [130.5, 19]); wall([97.4, 9.4], [105.6, 9.6], [105.4, 3.4], [98.2, 2.6], [97.4, 9.4]);
}

const SOURCE = { source: "https://geo.dgterritorio.gov.pt/wms/ortos2025", license: "CC-BY-4.0", credit: "Direção-Geral do Território, Ortofotos 25 cm, Portugal Continental, 2025", by: "ee02217" };
const ABOUT = "Drawn in code by site/scripts/art/lisbon-castle.mjs. Corners are read from the 2025 aerial photo and the ground from the 2024 laser scan, both by Direção-Geral do Território, and the long walls are OpenStreetMap's. Heights of towers, walls, walks and bridges come from the surface model of the same scan, half a meter per cell. Arrow slits, doors, colors and the number of battlements are estimated from openly licensed photos.";
// The open arches that people can walk through: the castle's gate from the barbican, the door between its two courts and the arch that closes the moat. Each is an arch in one of the walls above: two corners, how far along, the wall's thickness, the arch's width and the height of its top above the sea.
const gates = [[[1416, 800], [1413, 536], 0.68, 2.6, 1.8, 98.2], [[865, 900], [899, 756], 0.6, 2.4, 2.2, 100.6], [[1732, 434], [1640, 464], 0.5, 2.1, 3, 97.9]].map(([a, b, u, thick, width, top]) => {
  const f = side(...pxs(a, b));
  return { width, height: round((top - ZERO) * 10) / 10, ends: [1, -thick - 1].map((o) => f.plan(u * f.long, o)).map(([x, y]) => [AT[0] + y / 111320, AT[1] + x / (111320 * cos((AT[0] * PI) / 180))].map((v) => round(v * 1e6) / 1e6)) };
});
/** Rubble on the foot of the barbican and on old inner walls, and blocks on the rest. */
const stones = (draw) => withStones(draw, (name) => ({ flood: "blocks", ashlar: "blocks", "ashlar-rubble": "rubble", "stone-cobbles": "cobbles", "dull-earth": "earth" })[name]);
await landmark(stones(castle), {
  ...SOURCE, id: "castelo-de-sao-jorge", name: "Castelo de São Jorge", building: "r19072300", at: AT, zero: ZERO, turn: 0, hollow: true, gates,
  replaces: ["r19072289", "r19072290", "r19072291", "r19072297", "r19072299"], notes: ABOUT,
  parts: [
    { draw: stones(lourenco), id: "torre-de-sao-lourenco", name: "Torre de São Lourenço", building: "w591833135", hollow: true, ...SOURCE },
    { draw: museum, id: "nucleo-museologico-do-castelo", name: "Núcleo Museológico do Castelo de São Jorge", building: "w168984058", hollow: true, ...SOURCE },
    { draw: stones(terraces), id: "castelo-de-sao-jorge-walls", name: "Castelo de São Jorge", building: "w83388539", hollow: true, gates, ...SOURCE },
  ],
});
// Walls that the models draw, so the map's own don't stand beside them. `npm run fences` reads the list.
if (process.argv[2] !== "--save") for (const [id, walls] of [["castelo-de-sao-jorge", ["w83388538"]], ["castelo-de-sao-jorge-walls", ["w83388539", "w662602964"]]]) {
  const file = join(process.argv[2], "models", `${id}.json`);
  writeFileSync(file, readFileSync(file, "utf8").replace(/"corners":/, `"fences": ${JSON.stringify(walls).replaceAll(",", ", ")},\n  "corners":`));
}
