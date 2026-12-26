// The Fremont Street Experience: a barrel of steel over five blocks of downtown Las Vegas on columns that branch like trees, and the casino fronts under it.
// The canopy's line, width, curve and height are read from the public 2022 laser scan. The rest follows openly licensed photos on Wikimedia Commons.
//   node site/scripts/art/las-vegas-fremont.mjs FOLDER
import { writeFileSync } from "node:fs";
import { at, CANOPY, COLUMNS, front, street } from "./fremont.mjs";
import { sign, widthOf } from "./letters.mjs";
import { along, glb, plus, shape } from "./tools.mjs";

const [folder] = process.argv.slice(2), { PI, cos, sin, abs, min, max, ceil, floor, hypot } = Math;
if (!folder) throw new Error("Say where to save them: node site/scripts/art/las-vegas-fremont.mjs FOLDER");
const { from, to, mid, half, curve } = CANOPY, high = (d, under = 0) => along(curve, abs(d)) - under;

/** Saves one model, named after its building. */
const save = (name, s) => { writeFileSync(`${folder}/${name}.glb`, glb(s)); console.log(`${name}: ${[...s.sets.values()].reduce((n, p) => n + p.length / 9, 0)} triangles`); };

// ---- The canopy ----

const canopy = shape();
{
  const s = canopy, STEEL = "neon #857f86", PALE = "paint #d9dadb", SKIN = "neon #35324c", DARK = "metal #2a2c31", BANNER = "metal #1a1b20";
  const ARC = [-15.2, -13, -11, -8, -4, 0, 4, 8, 11, 13, 15.2], BAYS = 62, step = (to - from) / BAYS;
  // The skin that the lights sit under, seen from both sides.
  for (let i = 0; i < 31; i++) for (let j = 0; j + 1 < ARC.length; j++) { const [a, b] = [from + i * step * 2, from + (i + 1) * step * 2], q = [at(a, mid + ARC[j], high(ARC[j], 1.35)), at(b, mid + ARC[j], high(ARC[j], 1.35)), at(b, mid + ARC[j + 1], high(ARC[j + 1], 1.35)), at(a, mid + ARC[j + 1], high(ARC[j + 1], 1.35))]; s.quad(SKIN, ...q); s.quad(SKIN, ...[...q].reverse()); }
  // A second net of steel above it, and the web between the two.
  for (let i = 0; i <= BAYS; i++) { const t = from + i * step; for (let j = 0; j + 1 < ARC.length; j++) { s.bar(STEEL, at(t, mid + ARC[j], high(ARC[j])), at(t, mid + ARC[j + 1], high(ARC[j + 1])), i % BAYS ? 0.16 : 0.34); if (i % 2 === 0 || i === BAYS) s.bar(STEEL, at(t, mid + ARC[j], high(ARC[j], 1.3)), at(t, mid + (ARC[j] + ARC[j + 1]) / 2, high((ARC[j] + ARC[j + 1]) / 2)), 0.1); } }
  for (const d of ARC) for (let i = 0; i < 31; i++) s.bar(STEEL, at(from + i * step * 2, mid + d, high(d)), at(from + (i + 1) * step * 2, mid + d, high(d)), abs(d) > 15 ? 0.4 : 0.14);
  for (let i = 0; i < 31; i++) for (let j = 0; j + 1 < ARC.length; j += 1) { const [a, b] = [from + i * step * 2, from + (i + 1) * step * 2], f = (i + j) % 2; s.bar(PALE, at(f ? a : b, mid + ARC[j], high(ARC[j])), at(f ? b : a, mid + ARC[j + 1], high(ARC[j + 1])), 0.09); }
  // Both open ends have a deep ring of steel.
  for (const [t, out] of [[from, -1], [to, 1]]) for (let j = 0; j + 1 < ARC.length; j++) { const [a, b] = [ARC[j], ARC[j + 1]]; s.bar(STEEL, at(t + out * 1.6, mid + a, high(a, 0.7)), at(t + out * 1.6, mid + b, high(b, 0.7)), 0.34); for (const u of [0, 1.35]) { s.bar(STEEL, at(t, mid + a, high(a, u)), at(t + out * 1.6, mid + a, high(a, 0.7)), 0.16); s.bar(STEEL, at(t, mid + b, high(b, u)), at(t + out * 1.6, mid + a, high(a, 0.7)), 0.14); } }
  // Columns: a tapered trunk with a collar, arms that branch twice, a wheel of loudspeakers, and a tall screen.
  const round = (t, c, up, r, n = 14) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return at(t + r * cos(a), c + r * sin(a), up); });
  for (const [t, c] of COLUMNS) {
    s.skin(STEEL, [round(t, c, -0.4, 0.86), round(t, c, 0.5, 0.86), round(t, c, 0.55, 0.72), round(t, c, 11.4, 0.6)]);
    for (const [u, r] of [[10.2, 0.78], [10.9, 0.82], [11.5, 0.86]]) s.skin("neon #cbb8ff", [round(t, c, u, r), round(t, c, u + 0.16, r)]);
    s.skin(DARK, [round(t, c, 0, 1.0), round(t, c, 0.45, 0.95)]);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 2 * PI + 0.3, r = k % 2 ? 6.4 : 4.4, tip = (f, w = 0) => { const x = t + f * r * cos(a + w), y = c + f * r * sin(a + w); return [x, y]; }, [mx, my] = tip(0.55), base = at(t + 0.45 * cos(a), c + 0.45 * sin(a), 11.4), fork = at(mx, my, 11.4 + (high(my - mid, 1.4) - 11.4) * 0.6);
      s.bar(STEEL, base, fork, 0.3); s.skin(STEEL, [round(mx, my, 11.4 + (high(my - mid, 1.4) - 11.4) * 0.6 - 0.2, 0.2, 6), round(mx, my, 11.4 + (high(my - mid, 1.4) - 11.4) * 0.6 + 0.2, 0.2, 6)]);
      for (const w of [-0.34, 0.34]) { let [x, y] = tip(1.05, w); y = max(mid - 15, min(mid + 15, y)); s.bar(STEEL, fork, at(x, y, high(y - mid, 1.4)), 0.17); }
    }
    const WHEEL = Array.from({ length: 16 }, (_, i) => [t + 1.75 * cos((i / 8) * PI), c + 1.75 * sin((i / 8) * PI)]);
    WHEEL.forEach(([x, y], i) => { const [u, v] = WHEEL[(i + 1) % 16]; s.bar(DARK, at(x, y, 8.7), at(u, v, 8.7), 0.11); if (i % 4 === 0) { s.bar(DARK, at(t, c, 8.9), at(x, y, 8.7), 0.09); s.bar(DARK, at(x, y, 8.2), at(x, y, 9.1), 0.62); } });
    // The screens face both ways along the street.
    for (const w of [-1, 1]) { const p = (x, up, o) => at(t + w * (1.02 + o), c - w * x, up); s.quad(BANNER, p(-0.95, 2.7, 0), p(0.95, 2.7, 0), p(0.95, 7.1, 0), p(-0.95, 7.1, 0)); s.bar(DARK, p(-0.95, 7.1, 0), p(0.95, 7.1, 0), 0.16); s.bar(DARK, p(-0.95, 2.7, 0), p(0.95, 2.7, 0), 0.16); for (const x of [-0.95, 0.95]) s.bar(DARK, p(x, 2.7, 0), p(x, 7.1, 0), 0.16); }
  }
  // Four lines for the people who fly down the street.
  for (const c of [-3, -1, 1, 3]) for (let i = 0; i < 16; i++) { const [a, b] = [i, i + 1].map((v) => 8 + (v / 16) * 492), dip = (v) => 21.6 - 1.4 * sin(((v - 8) / 492) * PI); s.bar(DARK, at(a, mid + c, dip(a)), at(b, mid + c, dip(b)), 0.035); }
  // The street is paved from wall to wall in big polished squares.
  for (let i = 0; i < 74; i++) for (let j = 0; j < 4; j++) { const [a, b] = [i, i + 1].map((v) => -2 + v * 6.05), [c, d] = [j, j + 1].map((v) => mid - 12.4 + v * 6.2), m = [i % 5 === 0 ? "smooth" : "", ""][0] ? "stone #a89c8c" : (i + j) % 2 ? "stone #bdb3a4" : "stone #b3a898"; s.quad(m, ...[[a, c], [b, c], [b, d], [a, d]].map(([t, c]) => at(t, c, 0.09, street(t, c)))); }
}

// ---- The fronts ----
{
  let s = shape(); const GOLD = "neon #ffcf6a", WARM = "neon #ffdca0", WHITE = "neon #fff6e6", RED = "neon #ff2a22", ORANGE = "neon #ff7a1e", CORAL = "neon #ff8f74", TEAL = "neon #38e6cf", BLUE = "neon #3f7dff", PINK = "neon #ff4fa6", GREEN = "neon #54f06a", VIOLET = "neon #a35cff", CREAM = "neon #8d6a3c", TAN = "neon #b58d50", BLACK = "metal #131318", DARK = "metal #24202a", BRASS = "gold #c9973b", MAROON = "neon #4c0f1b", JADE = "neon #0c4038", GLASS = "glass #5f7f8c";
  /** A box on a wall: its middle, its foot, its size, and how far out its back and front are. */
  const block = (p, m, x, up, w, h, back, face, top = m) => { const q = (i, j, o) => p(x + (i * w) / 2, up + j * h, o); s.quad(m, q(-1, 0, face), q(1, 0, face), q(1, 1, face), q(-1, 1, face)); s.quad(top, q(-1, 1, face), q(1, 1, face), q(1, 1, back), q(-1, 1, back)); s.quad(top, q(-1, 0, back), q(1, 0, back), q(1, 0, face), q(-1, 0, face)); s.quad(m, q(1, 0, face), q(1, 0, back), q(1, 1, back), q(1, 1, face)); s.quad(m, q(-1, 0, back), q(-1, 0, face), q(-1, 1, face), q(-1, 1, back)); };
  /** A tube of light through spots on a wall. */
  const tube = (p, m, pts, w = 0.12, out = 0.3) => { for (let i = 0; i + 1 < pts.length; i++) s.bar(m, p(pts[i][0], pts[i][1], pts[i][2] ?? out), p(pts[i + 1][0], pts[i + 1][1], pts[i + 1][2] ?? out), w); };
  const arc = (x, up, r, a = 0, b = PI, n = 18, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const w = a + ((b - a) * i) / n; return [x - r * cos(w), up + ry * sin(w)]; }), box = (x, up, w, h) => [[x - w / 2, up], [x + w / 2, up], [x + w / 2, up + h], [x - w / 2, up + h], [x - w / 2, up]];
  const say = (p, name, tall, x, up, out, face, side = face, more = {}) => sign(s, name, tall, (a, b, o) => p(x + a, up + b, out + o), { face, side, deep: 0.3, ...more });
  /** Doors and shop windows, so nobody walks along a blank wall. */
  const doors = (p, wide, up = 3.6, tone = WARM) => { for (let x = -wide / 2 + 2; x < wide / 2 - 1.5; x += 3.6) { const lit = floor(abs(x * 7.3)) % 5; s.quad(lit < 3 ? GLASS : ["neon #a8763a", "neon #7a4a86"][lit - 3] ?? tone, p(x - 1.5, 0.1, 0.12), p(x + 1.5, 0.1, 0.12), p(x + 1.5, up - 0.4, 0.12), p(x - 1.5, up - 0.4, 0.12)); s.bar(BRASS, p(x - 1.65, 0, 0.16), p(x - 1.65, up, 0.16), 0.16); } };
  /** The bright ceiling over a doorway, full of lamps. */
  const awning = (p, x, wide, up, deep, edge = GOLD) => { const q = (i, o, u) => p(x + (i * wide) / 2, up + u, o); s.quad(WARM, q(-1, 0, 0), q(1, 0, 0), q(1, deep, 0), q(-1, deep, 0)); s.quad(DARK, q(-1, 0, 0.9), q(-1, deep, 0.9), q(1, deep, 0.9), q(1, 0, 0.9)); s.quad(MAROON, q(-1, deep, 0), q(1, deep, 0), q(1, deep, 0.9), q(-1, deep, 0.9)); for (const i of [-1, 1]) s.quad(MAROON, ...(i > 0 ? [q(1, deep, 0), q(1, 0, 0), q(1, 0, 0.9), q(1, deep, 0.9)] : [q(-1, 0, 0), q(-1, deep, 0), q(-1, deep, 0.9), q(-1, 0, 0.9)])); for (const u of [0.05, 0.88]) s.bar(edge, q(-1, deep + 0.05, u), q(1, deep + 0.05, u), 0.1); };

  // The Golden Nugget: cream walls, a row of ribbed domes under rings of light, and a great arch with its name.
  {
    const p = front(-1, 132, -14.5); block(p, CREAM, 0, -1, 160, 12.6, -1.5, 0); block(p, TAN, 0, 11.3, 160, 0.7, -1.5, 0.5); tube(p, GOLD, [[-80, 11.4], [80, 11.4]], 0.16, 0.62); tube(p, GOLD, [[-80, 4.05], [80, 4.05]], 0.12, 0.3); doors(p, 158, 3.9);
    for (let k = 0; k < 10; k++) {
      const x = -72 + k * 13.2, R = 3.3; if (x > 52) break;
      for (const [r, m] of [[4.1, GOLD], [4.8, WARM], [5.5, GOLD]]) tube(p, m, arc(x, 4.6, r), 0.13, 0.12);
      // A quarter of a ball stands out from the wall.
      for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { const q = (u, v) => { const a = (u / 10) * PI, b = (v / 5) * (PI / 2); return p(x - R * cos(a) * cos(b), 4.1 + R * 0.95 * sin(b), 0.1 + R * 0.8 * sin(a) * cos(b)); }; s.quad(i % 2 ? "neon #c4985a" : "neon #9c7238", q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); if (j < 4) s.bar(GOLD, q(i, j), q(i, j + 1), 0.07); }
      const rim = Array.from({ length: 11 }, (_, i) => [x - R * cos((i / 10) * PI), 4.05, 0.1 + R * 0.8 * sin((i / 10) * PI)]); tube(p, WARM, rim, 0.2);
    }
    const c = front(-1, 201, -14.5), R = 9.6; for (let i = 0; i < 24; i++) { const [a, b] = [i, i + 1].map((v) => (v / 24) * PI), q = (w, r, o) => c(-r * cos(w), 4.4 + r * sin(w) * 0.98, o); s.quad(BRASS, q(a, 6.2, 2.4), q(a, R, 2.4), q(b, R, 2.4), q(b, 6.2, 2.4)); s.quad(BRASS, q(a, R, 2.4), q(a, R, -1), q(b, R, -1), q(b, R, 2.4)); s.quad("gold #a87a2a", q(a, 6.2, -0.2), q(a, 6.2, 2.4), q(b, 6.2, 2.4), q(b, 6.2, -0.2)); }
    s.quad(CREAM, c(-R, -1, 2.35), c(-6.2, -1, 2.35), c(-6.2, 4.4, 2.35), c(-R, 4.4, 2.35)); s.quad(CREAM, c(6.2, -1, 2.35), c(R, -1, 2.35), c(R, 4.4, 2.35), c(6.2, 4.4, 2.35)); s.quad(CREAM, c(-R, -1, -1), c(-R, -1, 2.35), c(-R, 4.4, 2.35), c(-R, 4.4, -1)); s.quad(CREAM, c(R, -1, 2.35), c(R, -1, -1), c(R, 4.4, -1), c(R, 4.4, 2.35));
    for (const [r, m] of [[5.9, WARM], [6.5, GOLD], [9.3, GOLD], [9.75, WARM]]) tube(c, m, arc(0, 4.4, r, 0, PI, 30, r * 0.98), 0.16, 2.6);
    sign(s, "nugget", 1.75, (x, up, o) => { const r = 7.05 + up, w = PI / 2 + x / 7.9; return c(-r * cos(w), 4.4 + r * sin(w) * 0.98, 2.5 + o); }, { face: WHITE, side: GOLD, deep: 0.35 });
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const q = (u, v) => { const a = (u / 12) * PI, b = (v / 4) * (PI / 2); return c(-5.5 * cos(a) * cos(b), 4.1 + 4.6 * sin(b), -0.1 + 4 * sin(a) * cos(b)); }; s.quad(i % 2 ? "neon #c4985a" : "neon #9c7238", q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)); s.bar(GOLD, q(i, j), q(i, min(3.9, j + 1)), 0.08); }
  }
  save("golden-nugget-front", s); s = shape();

  // Four Queens: a crown of glowing ribs on the corner, with tall letters on top.
  {
    const p = front(-1, 284, -16.6); block(p, DARK, 0, 3.9, 90, 2.6, -1, 1.6); awning(p, -4, 82, 3.6, 4.2, GOLD); doors(p, 88, 3.5); for (const u of [4.1, 6.3]) tube(p, GOLD, [[-45, u], [45, u]], 0.12, 1.72);
    say(p, "fourqueens", 1.5, -8, 4.55, 1.7, WHITE, GOLD); say(p, "hotelcasino", 1.5, -29, 4.55, 1.7, WHITE, GOLD); say(p, "casino", 1.3, 14, 4.65, 1.7, WHITE, GOLD);
    const [ct, cs] = [243.5, -16], PROFILE = [[6.3, 5.0], [6.9, 6.0], [8.1, 6.7], [9.4, 6.3], [10.6, 5.2], [11.6, 4.5], [12.4, 4.7], [13.0, 5.4]], RIBS = 40, level = street(ct), q = (k, [u, r]) => { const a = (k / RIBS) * 2 * PI; return at(ct + r * cos(a), cs + r * sin(a), u, level); };
    s.skin(DARK, [Array.from({ length: RIBS }, (_, k) => q(k, [3.6, 6.6])), Array.from({ length: RIBS }, (_, k) => q(k, [6.3, 6.6]))]); for (const [u, m] of [[3.7, WARM], [6.2, RED]]) s.skin(m, [u, u + 0.22].map((v) => Array.from({ length: RIBS }, (_, k) => q(k, [v, 6.72]))));
    for (let i = 0; i + 1 < PROFILE.length; i++) for (let k = 0; k < RIBS; k++) s.quad(k % 4 < 2 ? (k % 4 ? ORANGE : GOLD) : "metal #30150f", q(k, PROFILE[i]), q(k + 1, PROFILE[i]), q(k + 1, PROFILE[i + 1]), q(k, PROFILE[i + 1]));
    { const r = Array.from({ length: RIBS }, (_, k) => q(k, PROFILE.at(-1))), c = at(ct, cs, 13, level); r.forEach((v, k) => s.tri(BLACK, c, v, r[(k + 1) % RIBS])); }
    // The letters follow the round top, so they read from both ways along the street.
    for (const turn of [-0.85, 0.85]) { const put = (x, up, o) => { const r = 5.15 + o, a = PI / 2 - turn - x / 5.15; return at(ct - r * cos(a) * 1, cs + r * sin(a), up, level); }; sign(s, "queens", 3.3, (x, up, o) => put(x, 13.1 + up, o), { face: WHITE, side: GOLD, deep: 0.45, squeeze: 0.86 }); sign(s, "four", 3.9, (x, up, o) => put(x, 16.8 + up, o), { face: WHITE, side: GOLD, deep: 0.45 }); }
  }
  save("four-queens-front", s); s = shape();

  // The D: black glass, a red ring of light around everything, and big quiet letters.
  {
    const p = front(-1, 400, -16.4); block(p, BLACK, 0, 3.7, 90, 8.6, -1.5, 0.5); awning(p, 0, 88, 3.5, 3.4, RED); doors(p, 88, 3.4, PINK); tube(p, RED, box(0, 4.0, 89, 8.1), 0.18, 0.7); tube(p, WARM, [[-44, 4.35], [44, 4.35]], 0.08, 0.7);
    for (const x of [30, -14]) { tube(p, CORAL, box(x, 4.7, 9.6, 6.9), 0.2, 0.75); say(p, "thed", 4.6, x, 5.7, 0.6, WHITE, RED); } say(p, "live", 1.6, 9, 9.0, 0.6, PINK, RED); say(p, "cocktails", 2.3, 9, 5.6, 0.6, TEAL, BLUE); say(p, "casino", 1.9, -33, 7.6, 0.6, WHITE, RED);
  }
  save("the-d-front", s); s = shape();

  // Golden Gate: the oldest hotel in town, washed in gold, with a tall curling sign at the corner.
  {
    const p = front(-1, 27, -16.2); block(p, "neon #96692a", 0, -1, 46, 14, -1.5, 0); for (let x = -20; x <= 20; x += 5) { s.bar("neon #b98a3c", p(x, 4.5, 0.2), p(x, 12.8, 0.2), 0.7, 0.4); if (x < 20) for (const u of [6.6, 9.8]) { s.quad(GLASS, p(x + 1.4, u, 0.06), p(x + 3.6, u, 0.06), p(x + 3.6, u + 2, 0.06), p(x + 1.4, u + 2, 0.06)); s.bar(GOLD, p(x + 1.2, u - 0.2, 0.2), p(x + 3.8, u - 0.2, 0.2), 0.12); } }
    awning(p, 0, 46, 3.7, 3.6, RED); doors(p, 44); say(p, "gate", 1.35, 9, 4.9, 3.7, WHITE, BLUE); say(p, "casino", 1.35, -8, 4.9, 3.7, WHITE, RED); say(p, "gate", 1.35, -17.5, 7.9, 0.3, WHITE, BLUE, { squeeze: 0.7 });
    const c = front(-1, 5.5, -14.6); block(c, MAROON, 0, 4, 2.6, 24, -0.6, 0.6); for (const x of [-1.3, 1.3]) tube(c, GOLD, [[x, 4], [x, 28]], 0.22, 0.72); for (let u = 6; u < 27; u += 2.2) tube(c, u % 4.4 < 2.2 ? RED : GOLD, arc(0, u, 0.85, 0, PI, 8), 0.16, 0.72); tube(c, GREEN, arc(0, 28, 0.9, 0, 2 * PI, 12), 0.2, 0.4); s.bar(GREEN, c(0, 29, 0), c(0, 31, 0), 0.3);
  }
  save("golden-gate-front", s); s = shape();

  // Circa: a white and blue ship's bow, with its name in coral script and a fan of light over the doors.
  {
    const p = front(1, 50, 8.6); block(p, "paint #2a3350", 0, 5.2, 92, 20, -1.2, 0.4); block(p, "paint #f5f1ea", 0, 24.6, 93, 1.2, -1.2, 0.9); for (const u of [5.2, 21.8, 24.7]) tube(p, WHITE, [[-46, u], [46, u]], 0.2, 0.95); doors(p, 90, 4.4);
    for (let i = 0; i < 46; i++) { const x = -45 + i * 2; s.bar(i % 2 ? WARM : GOLD, p(x, 5.15, 0.6), p(x * 0.985, 4.35, 3.4), 0.13); } s.quad("neon #ffe2ac", p(-45, 5.2, 0.4), p(45, 5.2, 0.4), p(44, 4.4, 3.4), p(-44, 4.4, 3.4)); tube(p, GOLD, [[-44, 4.4], [44, 4.4]], 0.2, 3.45);
    for (const x of [-32, 24]) say(p, "circa", 7.6, x, 9.6, 1.5, "neon #ff9d80", "neon #ffe0d2", { deep: 0.7 });
  }
  save("circa-front", s); s = shape();

  // Binion's: teal fins with a bulb on every edge, and a dark green board with a red B.
  {
    const p = front(1, 160, 7.8), LONG = 78; block(p, JADE, 0, 3.8, LONG, 10.4, -1, 0); awning(p, 0, LONG, 3.5, 3.6, GOLD); doors(p, LONG - 2);
    for (let x = -LONG / 2 + 1; x < LONG / 2 - 1; x += 1.75) { const a = p(x - 0.45, 4.7, 0.05), b = p(x + 0.45, 4.7, 0.05), e = p(x, 4.7, 1.15), lift = (v) => plus(v, [0, 9.3, 0]); s.quad(TEAL, a, e, lift(e), lift(a)); s.quad("neon #15806f", e, b, lift(b), lift(e)); s.bar(WHITE, plus(e, [0, 0, 0]), lift(e), 0.09); }
    say(p, "binions", 3.6, -22, 6.6, 1.5, CORAL, RED, { deep: 0.45 }); say(p, "gambling", 1.5, 8, 4.75, 3.7, WHITE, RED); say(p, "live", 1.3, -20, 4.8, 3.7, GOLD, ORANGE);
    const c = front(1, 206, 7.8); block(c, "neon #0c3626", 0, 3.8, 13, 14.5, -1.5, 1.2); tube(c, TEAL, box(0, 4.1, 12.6, 14), 0.2, 1.4); for (const x of [-5, -4.2, 4.2, 5]) tube(c, x < 0 ? RED : TEAL, [[x, 8.6], [x, 19.6]], 0.16, 1.45);
    say(c, "b", 6.6, 0, 10.6, 1.3, CORAL, RED, { deep: 0.5 }); tube(c, RED, arc(0, 7, 5.2, 0, 2 * PI, 30, 1.9), 0.2, 1.5); s.quad("paint #3a0d12", c(-4.6, 6, 1.35), c(4.6, 6, 1.35), c(4.6, 8, 1.35), c(-4.6, 8, 1.35)); say(c, "binions", 2.3, 0, 5.9, 1.45, WHITE, TEAL);
  }
  save("binions-front", s); s = shape();

  // The Fremont: a wall of red and orange slats that swells at the corner, with gold letters.
  {
    const p = front(1, 283, 6.4); block(p, MAROON, 0, 3.7, 94, 4.4, -1, 0.4); awning(p, 0, 94, 3.5, 3.8, GOLD); doors(p, 92, 3.4); for (let i = 0; i < 7; i++) tube(p, i % 2 ? RED : ORANGE, [[-20, 4.9 + i * 0.46], [47, 4.9 + i * 0.46]], 0.14, 0.6);
    say(p, "casino", 1.7, 34, 5.6, 0.7, WHITE, GOLD); say(p, "fremont", 1.7, 9, 5.6, 0.7, WHITE, GOLD);
    const c = front(1, 249, 6.4), bow = (x) => 0.5 + 2.6 * cos((x / 13.5) * (PI / 2)), N = 18; for (let i = 0; i < 26; i++) for (let k = 0; k < N; k++) { const [a, b] = [k, k + 1].map((v) => -13 + (v / N) * 26), u = 4.6 + i * 0.44, m = floor((k / N) * 6) % 2 ? RED : "neon #ff4a1a"; s.bar(i % 2 ? m : "metal #4a0d10", c(a, u, bow(a)), c(b, u, bow(b)), 0.2); }
    for (let k = 0; k < N; k++) { const [a, b] = [k, k + 1].map((v) => -13 + (v / N) * 26); s.quad("metal #3a0a0e", c(a, 4.4, bow(a) - 0.12), c(b, 4.4, bow(b) - 0.12), c(b, 16.2, bow(b) - 0.12), c(a, 16.2, bow(a) - 0.12)); for (const u of [4.5, 16.2]) s.bar(GOLD, c(a, u, bow(a) + 0.15), c(b, u, bow(b) + 0.15), 0.24); }
    for (const [name, tall, u, m] of [["fremont", 3.1, 12.2, GOLD], ["casino", 2.7, 6.2, GOLD]]) sign(s, name, tall, (x, up, o) => c(x, u + up, bow(x) + 0.25 + o), { face: "neon #ffe28a", side: m, deep: 0.4, squeeze: name === "fremont" ? 0.92 : 1 });
  }
  save("fremont-hotel-front", s); s = shape();

  // Small shops, each with its own neon.
  {
    const SHOPS = [["souvenirs", PINK, VIOLET, 354, 16], ["gifts", TEAL, BLUE, 372, 15], ["tshirts", GOLD, RED, 389, 16], ["jewelry", WHITE, GOLD, 405, 13], ["cocktails", GREEN, TEAL, 420, 14], ["souvenirs", ORANGE, RED, 437, 15]];
    for (const [i, [name, a, b, t, w]] of SHOPS.entries()) { const p = front(1, t, 5.9), h = 4.6 + (i % 3) * 1.1; block(p, i % 2 ? "paint #3b2450" : "paint #1f2f4c", 0, 3.7, w, h, -1, 0.5); awning(p, 0, w, 3.4, 3, a); doors(p, w, 3.3, i % 2 ? PINK : TEAL); tube(p, a, box(0, 4.6, w - 0.8, h - 1.3), 0.16, 0.75); tube(p, b, box(0, 4.85, w - 1.5, h - 1.8), 0.1, 0.75); say(p, name, min(h - 2.6, ((w - 3) / widthOf(name, 1))), 0, 5.2, 0.6, a, b); }
  }
  save("fremont-street-shops", s); s = shape();

  // SlotZilla: a slot machine twelve floors tall, where the riders start.
  {
    const t0 = 501, level = street(t0, -6), p = (x, up, o) => at(t0 - o, -6 - x, up, level), W = 15.5; block(p, "metal #2b1830", 0, -1, W, 38, -7, 0); block(p, "metal #3c2243", 0, 36.6, W + 1.4, 1.4, -7.4, 0.8);
    for (const x of [-W / 2, W / 2]) tube(p, GOLD, [[x, 0], [x, 37]], 0.3, 0.25); for (const u of [12.6, 23.8, 29.4, 36.8]) tube(p, GOLD, [[-W / 2, u], [W / 2, u]], 0.24, 0.25);
    for (const x of [-4.6, 0, 4.6]) { s.quad(WHITE, p(x - 1.9, 30.3, 0.3), p(x + 1.9, 30.3, 0.3), p(x + 1.9, 35.8, 0.3), p(x - 1.9, 35.8, 0.3)); say(p, "seven", 4, x, 31, 0.32, RED, RED, { deep: 0.1 }); }
    say(p, "slotzilla", 3.3, 0, 25, 0.3, "neon #ffe23a", GREEN, { deep: 0.5, squeeze: min(1, 14.2 / widthOf("slotzilla", 3.3)) });
    // The window full of gold coins.
    s.quad("metal #120d16", p(-6.2, 13.6, 0.1), p(6.2, 13.6, 0.1), p(6.2, 22.8, 0.1), p(-6.2, 22.8, 0.1)); tube(p, WHITE, box(0, 13.6, 12.4, 9.2), 0.22, 0.3); for (let i = 0; i < 26; i++) { const x = -5.2 + ((i * 3.7) % 10.4), u = 14.4 + ((i * 1.9) % 3.4) * (1 - abs(x) / 8), r = 0.85; s.skin(GOLD, [[...arc(x, u, r, 0, 2 * PI, 12)].slice(0, 12).map(([a, b]) => p(a, b, 0.2 + (i % 5) * 0.12)), [...arc(x, u, r, 0, 2 * PI, 12)].slice(0, 12).map(([a, b]) => p(a, b, 0.32 + (i % 5) * 0.12))]); }
    sign(s, "street", 2.1, (x, up, o) => p(x, 2.9 + up, 0.4 + o), { face: CORAL, side: WHITE, deep: 0.35, squeeze: min(1, 12.8 / widthOf("street", 2.1)) }); say(p, "experience", 0.95, 0, 1.4, 0.4, "neon #ffe23a");
    // A palm, a tall glass and a flamingo in neon.
    const palm = [[-10.4, 0], [-10.1, 3], [-9.5, 6]]; for (const d of [-0.35, 0, 0.35]) tube(p, ORANGE, palm.map(([x, u]) => [x + d, u]), 0.16, 0.6); for (let k = 0; k < 7; k++) { const a = (k / 6) * PI * 1.15 - 0.25; tube(p, GREEN, [0, 0.35, 0.7, 1].map((v) => [-9.5 + 3.4 * v * cos(a), 6 + 3 * v * sin(a) - 2.3 * v * v]), 0.18, 0.6); }
    for (const [a, b] of [[[8.4, 8], [10.2, 5.4]], [[12, 8], [10.2, 5.4]], [[8.4, 8], [12, 8]], [[10.2, 5.4], [10.2, 2.4]], [[9, 2.4], [11.4, 2.4]]]) tube(p, TEAL, [a, b], 0.17, 0.6); tube(p, GREEN, arc(10.6, 7.3, 0.45, 0, 2 * PI, 10), 0.14, 0.6); tube(p, RED, [[10.6, 7.3], [12.6, 9.4]], 0.12, 0.6);
    tube(p, PINK, [[13.2, 0], [13.2, 2], [13.6, 2.6], [14.8, 2.7], [15.2, 3.3], [14.6, 3.9], [13.7, 3.7], [13.2, 4.4], [13.4, 5.3], [12.8, 5.5]], 0.2, 0.6);
  }
  save("slotzilla", s); s = canopy;

  // The way in from Main Street: a screen on a stand, and a welcome sign like the famous one.
  {
    const p = (x, up, o) => at(-1.5 - o, mid - x, up), DIAMOND = [[-5.2, 11.4], [-3.4, 9.6], [0, 9.0], [3.4, 9.6], [5.2, 11.4], [3.4, 13.2], [0, 13.8], [-3.4, 13.2]]; block(p, "stone #b08d5a", 0, -0.4, 12.6, 9, -1.2, 0); s.quad(BLACK, p(-5.6, 1.5, 0.08), p(5.6, 1.5, 0.08), p(5.6, 8, 0.08), p(-5.6, 8, 0.08)); tube(p, GOLD, box(0, 1.4, 11.4, 6.7), 0.16, 0.2);
    const q = DIAMOND.map(([x, u]) => p(x, u, -0.3)), c = p(0, 11.4, -0.3); q.forEach((v, i) => s.tri("neon #fff3dc", c, v, q[(i + 1) % 8])); const r = [...DIAMOND].reverse().map(([x, u]) => p(x, u, -0.6)), d = p(0, 11.4, -0.6); r.forEach((v, i) => s.tri("neon #fff3dc", d, v, r[(i + 1) % 8])); tube(p, GOLD, [...DIAMOND, DIAMOND[0]], 0.24, -0.2);
    say(p, "welcome", 1.0, 0, 12.1, -0.28, BLUE, BLUE, { deep: 0.1 }); say(p, "downtown", 0.85, 0, 11.0, -0.28, RED, RED, { deep: 0.1 }); say(p, "vegas", 0.85, 0, 9.85, -0.28, RED, RED, { deep: 0.1 }); for (let k = 0; k < 5; k++) { const a = PI / 2 + (k * 4 * PI) / 5, b = PI / 2 + ((k + 1) * 4 * PI) / 5; s.bar(ORANGE, p(1.2 * cos(a), 15 + 1.2 * sin(a), -0.3), p(1.2 * cos(b), 15 + 1.2 * sin(b), -0.3), 0.16); }
  }
  save("fremont-street-experience", s);
}
