// The pavilions, aviaries and sheds of the Warsaw Zoo as building sections, for zoo.mjs. Meters east and north of the map's center.
import { grow } from "./masonry.mjs";
import { left, middle, pairs, turning } from "./park.mjs";

const { PI, atan2, cos, floor, hypot, max, min, round, sin, sqrt } = Math;
const GLASS = "#46525c", DARK = "#39434c", WHITE = "#e8e6e0", GREY = "#8b8d8d", BROWN = "#5d3b2c", IRON = "#33383a";
const WAY = "https://www.openstreetmap.org/way/", PHOTO = "https://commons.wikimedia.org/wiki/File:", ORTHO = "https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMTS/StandardResolution?SERVICE=WMTS&REQUEST=GetCapabilities";
const file = (n) => PHOTO + encodeURIComponent(n.replaceAll(" ", "_"));

/** Collects the sections of one building. */
function builder(spot) {
  const sections = [], h = {
    sections,
    /** An upright block over an outline. */
    block(ring, base, top, wall, more = {}) {
      const r = left(ring), outline = r.map((p) => spot(p).map((v) => round(v * 1e8) / 1e8));
      sections.push({ outline, ...(base > 0 ? { base: round(base * 100) / 100 } : {}), top: round(top * 100) / 100, wall, roofColor: wall, windows: "none", roof: "flat", ...more });
    },
    /** One wall from a to b, seen from outside with a on the left: u runs along it, d outward. */
    side(a, b) {
      const l = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (u, d) => [a[0] + t[0] * u + t[1] * d, a[1] + t[1] * u - t[0] * d];
      const f = {
        l, t, at, east: (round((atan2(t[0], t[1]) * 180) / PI) + 360) % 360,
        // The map leaves out pieces with a footprint under 0.08 square meters, so a thin one reaches deeper into its wall.
        slab(u0, u1, d0, d1, y0, y1, color, more) { d0 = min(d0, d1 - 0.086 / (u1 - u0)); h.block([at(u0, d1), at(u1, d1), at(u1, d0), at(u0, d0)], y0, y1, color, more); },
        /** Panes in a frame. `cols` and `rows` are how many panes there are each way. */
        window(u0, u1, y0, y1, { cols = 2, rows = 1, frame = WHITE, glass = GLASS, sill, split } = {}) {
          f.slab(u0, u1, -0.4, 0.03, y0, y1, glass, { windows: "glass" });
          for (let i = 0; i <= cols; i++) { const u = u0 + ((u1 - u0) * i) / cols; f.slab(u - 0.05, u + 0.05, -0.8, 0.08, y0, y1, frame); }
          for (let j = 0; j <= rows; j++) { const y = y0 + (y1 - y0) * (split && j === 1 ? split : j / rows); f.slab(u0 - 0.05, u1 + 0.05, -0.3, 0.08, y - 0.04, y + 0.05, frame); }
          if (sill) f.slab(u0 - 0.12, u1 + 0.12, -0.3, 0.16, y0 - 0.12, y0 - 0.04, sill);
        },
        steps(u0, u1, high, n, color, deep = 0.32) { for (let i = 0; i < n; i++) f.slab(u0, u1, 0, deep * (n - i), (high * i) / n, (high * (i + 1)) / n, color); },
        rail(u0, u1, d, y, color) { for (const v of [0.15, 0.42, 0.69, 0.98]) f.slab(u0, u1, d - 0.06, d, y + v, y + v + 0.05, color); for (const u of [u0, u1 - 0.3]) f.slab(u, u + 0.3, d - 0.29, d, y, y + 0.03, color); },
      };
      return f;
    },
    sides: (ring) => { const r = left(ring); return r.map((a, i) => h.side(a, r[(i + 1) % r.length])); },
    /** A roof edge a little wider than its wall. */
    rim(ring, y, color, wide = 0.12, high = 0.16, roof = color) { h.block(grow(left(ring), wide), y, y + high, color, { roofColor: roof }); },
    /** A building from the roof planes of the official 3D model. `look(low, high, middle)` gives each one its colors, or nothing to leave it out. */
    planes(list, look) {
      for (const [r, lo, hi, d] of list ?? []) {
        const ring = clean(pairs(r)), l = look(lo, hi, middle(ring)); if (!l || ring.length < 3 || Math.abs(turning(ring)) < 1) continue;
        const { wall, roof, base = 0, ...more } = l;
        h.block(ring, base, max(hi, 0.3), wall, { roofColor: roof, ...(d === null ? {} : { roof: "slope", roofHeight: round(min(hi - lo, hi - base) * 100) / 100, slopeToward: d }), ...more });
      }
    },
    /** A many-sided roof made of wedges, cut off at the radius `r1`. */
    cone(c, r0, r1, y0, y1, n, phase, colors, more = {}) {
      for (let i = 0; i < n; i++) {
        const [a, b] = [i, i + 1].map((j) => phase + (j / n) * 2 * PI), p = (r, t) => [c[0] + r * cos(t), c[1] + r * sin(t)], m = (a + b) / 2;
        const ring = r1 > 0.05 ? [p(r0, a), p(r0, b), p(r1, b), p(r1, a)] : [p(r0, a), p(r0, b), c], color = colors[i % colors.length];
        h.block(ring, y0 - 0.05, y1, color, { roof: "slope", roofHeight: round((y1 - y0) * 100) / 100, slopeToward: (round(90 - (m * 180) / PI) + 720) % 360, ...more });
      }
    },
    ring: (c, r, n, phase) => Array.from({ length: n }, (_, i) => [c[0] + r * cos(phase + (i / n) * 2 * PI), c[1] + r * sin(phase + (i / n) * 2 * PI)]),
  };
  return h;
}
/** An outline without repeated corners. */
const clean = (r) => r.filter((p, i) => { const q = r.at(i - 1); return hypot(p[0] - q[0], p[1] - q[1]) > 0.06; });
const around = (list, n) => list.map((v) => ((v % n) + n) % n);

/** The villa of the zoo's directors: white blocks with flat roofs, one floor lower along the terrace. */
function villa(h) {
  const A = [875.06, 1727.83], B = [882.79, 1715.84], C = [894.17, 1723.19], D = [886.44, 1735.17], sw = h.side(A, B), se = h.side(B, C), ne = h.side(C, D), nw = h.side(D, A), terrace = [sw.at(4.6, 0), B, se.at(3.6, 0), sw.at(4.6, -3.6)], tall = [A, sw.at(4.6, 0), sw.at(4.6, -3.6), se.at(3.6, 0), C, D];
  h.block(grow([A, B, C, D], 0.06), 0, 0.5, "#4d3530"); h.block(tall, 0, 7.7, WHITE, { roofColor: "#77787a" }); h.block(terrace, 0, 4.45, WHITE, { roofColor: "#c9c6bf" });
  h.rim(tall, 7.7, "#3c3a3b", 0.18, 0.16, "#77787a"); h.rim(terrace, 4.45, "#4a4848", 0.08, 0.09, "#c9c6bf");
  h.block(grow(terrace, -0.35), 4.54, 4.56, "#b9b4aa");
  const small = { cols: 2, frame: "#f2f1ec", sill: "#8c8a86" }, big = { cols: 4, rows: 2, split: 0.7, frame: "#f2f1ec", sill: "#8c8a86" };
  sw.window(1.5, 2.4, 1.5, 3.4, small); sw.window(1.5, 2.4, 5, 6.8, small); sw.slab(3.3, 4.3, -0.5, 0.04, 1.1, 3.4, "#3f2a24"); sw.steps(3, 4.6, 1.1, 5, "#b7b2a8");
  for (const u of [5.1, 8, 10.9]) sw.window(u, u + 2.5, 1.2, 3.6, big);
  const up = h.side(sw.at(4.6, -3.6), se.at(3.6, 0)); up.window(4.1, 5.9, 5.2, 6.8, small); h.side(sw.at(4.6, 0), sw.at(4.6, -3.6)).window(1.3, 2.3, 5, 6.9, small);
  se.window(0.9, 2.2, 1.6, 3.4, small); se.slab(3.9, 4.9, -0.5, 0.04, 1.1, 3.7, "#2f2423"); se.steps(3.5, 5.3, 1.1, 5, "#b9b5ad"); se.window(5.3, 9.3, 1.4, 3.8, { cols: 4, rows: 2, split: 0.66, frame: "#3b2a28", glass: DARK });
  for (const y of [1.5, 5]) { se.window(11.2, 12.2, y, y + 1.8, small); for (const u of [2, 6.2, 10.6]) ne.window(u, u + 1.1, y, y + 1.7, small); for (const u of [2.4, 6, 9.8]) nw.window(u, u + 1.1, y, y + 1.6, small); }
  se.slab(10.3, 10.75, -0.4, 0.04, 2.1, 2.45, "#51676c");
  for (const [u, d, y] of [[9.2, -6, 9.1], [6.4, -9.2, 8.9]]) { se.slab(u, u + 1.1, d - 0.6, d, 7.4, y, "#dedbd4"); se.slab(u - 0.08, u + 1.18, d - 0.68, d + 0.08, y, y + 0.12, "#7c5546"); se.slab(u + 0.3, u + 0.75, d - 0.5, d - 0.1, y + 0.1, y + 0.5, "#8b4a36"); }
  ne.slab(10.9, 13.9, 0, 1.6, 0, 0.9, "#9b9890", { roofColor: "#5b5a57" }); ne.rail(10.9, 13.9, 1.6, 0.9, IRON);
}

/** The bird house: an eight-sided hall with tall panes under a tent roof, with lower wings, a glass strip and a netted court. */
function birds(h, ring, planes) {
  const c = [954, 1861.4], R = 10.75, phase = atan2(1852.43 - c[1], 948.17 - c[0]), oct = h.ring(c, R, 8, phase), wall = "#e6e3da";
  h.planes(planes, (lo, hi, m) => hypot(m[0] - c[0], m[1] - c[1]) < 9 && hi > 9 ? null : lo > 3.9 && lo < 4.2 && m[1] < 1862 && hi > 5.6 ? { wall, roof: "#a8c0cf", windows: "glass" } : { wall, roof: lo > 4.6 || hi > 5.4 ? "#7b7e85" : "#85888e" });
  h.block(grow(ring, 0.05), 0, 0.35, "#8f8a80");
  h.block(oct, 0, 7.9, "#d8cbb8"); h.block(grow(oct, 0.12), 6.6, 7.9, "#ddd8d0"); h.block(grow(oct, 0.45), 7.9, 8.1, "#5f7377");
  oct.forEach((a, i) => {
    const s = h.side(a, oct[(i + 1) % 8]), low = s.at(s.l / 2, 0)[1] > 1859 ? 5.8 : 1.1;
    s.window(0.75, s.l - 0.75, low, 6.5, { cols: 8, rows: low > 2 ? 1 : 4, frame: BROWN, glass: DARK });
    for (const u of [0.75, 2.98, s.l - 2.98, s.l - 0.75]) if (low < 2) s.slab(u - 0.09, u + 0.09, -0.6, 0.12, low, 6.5, BROWN);
    s.slab(-0.05, 0.6, -0.6, 0.14, 0, 6.65, "#cfbd9f"); s.slab(s.l - 0.6, s.l + 0.05, -0.6, 0.14, 0, 6.65, "#cfbd9f"); s.slab(0.35, 0.5, -0.4, 0.28, 0.1, 7.9, "#6d5a4c");
  });
  h.cone(c, R + 0.45, 0, 8.1, 10.2, 8, phase, ["#d3d6cd", "#a3a7a4"]); h.block(h.ring(c, 0.8, 8, phase), 10, 10.35, "#8d9391", { roof: "pointed", roofHeight: 0.3 });
  const door = h.side([957.6, 1851.6], [962.68, 1855.5]); door.slab(2.6, 5, -0.6, 0.1, 0, 2.6, BROWN); door.slab(3, 4.6, -0.4, 0.14, 0, 2.3, "#24262a", { windows: "glass" });
  for (const s of h.sides(ring)) if (s.l > 11 && middle([s.at(0, 0), s.at(s.l, 0)])[0] > 958) for (let u = 2; u + 1.6 < s.l; u += 4.2) s.window(u, u + 1.5, 1.6, 2.9, { cols: 2, frame: "#8c857b" });
  for (const [x, n] of [[985, 1883], [987.5, 1888], [981, 1893], [990.5, 1879.5], [984.5, 1897]]) h.block([[x - 0.6, n - 0.6], [x + 0.6, n - 0.6], [x + 0.6, n + 0.6], [x - 0.6, n + 0.6]], 3.6, 4.7, "#b9bcbd", { roofColor: "#d5dadc" });
}

/** The elephant house: a glass tent on white walls behind a front of sandstone. */
function elephants(h) {
  const c = [861.8, 1995.6], body = [[847.83, 1990.45], [849.21, 1997.99], [850.05, 2002.64], [843.04, 2012.73], [857.53, 2023.01], [864.31, 2021.82], [879.99, 2019.06], [893.22, 2000.18], [890.06, 1982.39], [877.81, 1984.55], [867.73, 1977.52], [855, 1978.6]].reverse(), roof = "#8a8d92";
  h.block(body, 0, 6.9, WHITE, { roofColor: roof }); h.block(grow(left(body), 0.05), 0, 0.4, "#9a968e"); h.rim(body, 6.9, "#6d7072", 0.14, 0.2, roof);
  h.block(h.ring(c, 15.1, 12, 0.13), 6.9, 8, "#5a7078", { windows: "glass", roofColor: "#a4b0b2" });
  h.cone(c, 15.5, 12.4, 8, 9.7, 24, 0.13, ["#a7b2b3", "#9fabad"]); h.cone(c, 12.4, 1.9, 9.7, 15.3, 36, 0.13, ["#c4d0d0", "#b3c2c5", "#bccaca"], { windows: "glass" });
  for (let i = 0; i < 12; i++) { const t = 0.13 + (i / 12) * 2 * PI, s = h.side([c[0] + 1.8 * cos(t), c[1] + 1.8 * sin(t)], [c[0] + 15.4 * cos(t), c[1] + 15.4 * sin(t)]); s.slab(0, 3, -0.08, 0.08, 13.6, 15.42, "#e3e7e5", { roof: "slope", roofHeight: 1.6, slopeToward: around([s.east], 360)[0] }); s.slab(3, 10.6, -0.08, 0.08, 9.65, 13.84, "#e3e7e5", { roof: "slope", roofHeight: 4.06, slopeToward: around([s.east], 360)[0] }); }
  h.block(h.ring(c, 1.9, 12, 0.13), 15.2, 16.5, "#6f8288", { windows: "glass" }); h.block(h.ring(c, 2.1, 12, 0.13), 16.5, 18.2, "#7f9197", { roof: "pointed", roofHeight: 1.6 });
  // Roof windows over the stables.
  const lights = [[852, 2010], [856, 2014], [861, 2014.5], [861, 2019], [866, 2017.5], [871, 2017], [871, 2012.7], [876, 2015], [880, 2013], [879.5, 2008.5], [884, 2008], [882, 2003.6], [886.5, 2003], [884, 1998], [888, 1997], [883.5, 1992.5], [887.6, 1992], [883, 1987.5], [887, 1987], [848.3, 2009.6], [853, 2018]];
  for (const [x, n] of lights) h.block([[x - 0.6, n - 0.6], [x + 0.6, n - 0.6], [x + 0.6, n + 0.6], [x - 0.6, n + 0.6]], 6.95, 7.4, "#c4c7c6", { roofColor: "#e4e9ea" });
  // Doors to the yard, where the elephants walk out.
  const [e1, e2] = [h.side([890.06, 1982.39], [893.22, 2000.18]), h.side([893.22, 2000.18], [879.99, 2019.06])];
  for (const [s, us] of [[e1, [3, 10.5]], [e2, [3, 10, 17]]]) for (const u of us) { s.slab(u, u + 3.2, -0.5, 0.06, 0, 3.8, "#5b6664"); for (let i = 0; i <= 8; i++) s.slab(u + i * 0.4 - 0.05, u + i * 0.4 + 0.05, -0.8, 0.14, 0, 3.8, "#3d4644"); s.slab(u - 0.2, u + 3.4, -0.3, 0.2, 3.8, 4, "#8c9391"); }
  for (const s of [h.side([843.04, 2012.73], [850.05, 2002.64]), h.side([857.53, 2023.01], [843.04, 2012.73])]) for (let u = 2; u + 2.4 < s.l; u += 4.5) s.window(u, u + 2.2, 3, 4.3, { cols: 2, frame: "#2e6b52" });
  // The glass porch beside the entrance.
  const porch = [[855, 1979], [867.2, 1978], [867.2, 1974.25], [862.53, 1971.02], [855.55, 1974.3]]; h.block(porch, 0, 4, "#6d868a", { windows: "glass", roofColor: "#b5c4c5" }); for (const s of h.sides(porch)) if (s.at(s.l / 2, 0)[1] < 1977) for (let i = 0; i <= round(s.l / 1.2); i++) { const u = (i * s.l) / round(s.l / 1.2); s.slab(u - 0.05, u + 0.05, -0.8, 0.06, 0, 4.05, "#e4e7e4"); } h.rim(porch, 4, "#e4e7e4", 0.1, 0.12, "#b5c4c5");
  const from = h.sections.length;
  // The front: its top edge rises to the middle and to both ends.
  const f = h.side([836.93, 1985.85], [847.27, 1971.02]), L = f.l, STONE = "#d9c8a9", GREEN = "#1f7a55", up = (f.east + 180) % 360, deep = -12.3;
  const back = [f.at(0, 0), f.at(L, 0), [854.6, 1976.4], [851.5, 1980.8], [844.34, 1991.01]]; h.block(back, 0, 8.1, STONE, { roofColor: "#8d8c89" });
  const slant = (u0, u1, y0, y1, d0, d1, color, base, more = {}) => f.slab(u0, u1, d0, d1, base, max(y0, y1), color, { roof: "slope", roofHeight: round(Math.abs(y1 - y0) * 100) / 100, slopeToward: y1 > y0 ? up : f.east, ...more });
  const top = (d0, d1, color, lift, base) => { slant(0, 4, 9 + lift, 8.75 + lift, d0, d1, color, base); slant(4, L / 2, 8.75 + lift, 9.7 + lift, d0, d1, color, base); slant(L / 2, L - 4, 9.7 + lift, 8.75 + lift, d0, d1, color, base); slant(L - 4, L, 8.75 + lift, 9 + lift, d0, d1, color, base); };
  top(-0.6, 0.02, STONE, 0, 0); for (const [a, b, y0, y1] of [[0, 4, 9, 8.75], [4, L / 2, 8.75, 9.7], [L / 2, L - 4, 9.7, 8.75], [L - 4, L, 8.75, 9]]) slant(a, b, y0 + 0.1, y1 + 0.1, -0.7, 0.1, "#5d6263", min(y0, y1) - 0.02);
  // Courses of the sandstone cladding.
  for (let y = 1.4; y < 8.4; y += 0.7) { f.slab(0, 3.7, -0.4, 0.035, y, y + 0.025, "#bfae90"); f.slab(L - 3.7, L, -0.4, 0.035, y, y + 0.025, "#bfae90"); }
  const u0 = 4.4, u1 = L - 4.4, mid = L / 2;
  slant(u0, mid, 6.9, 7.8, -0.4, 0.08, "#4d8fa0", 5.2, { windows: "glass" }); slant(mid, u1, 7.8, 6.9, -0.4, 0.08, "#4d8fa0", 5.2, { windows: "glass" });
  for (let i = 0; i <= 8; i++) { const u = u0 + ((u1 - u0) * i) / 8; f.slab(u - 0.06, u + 0.06, -0.8, 0.16, 5.2, 7.8 - (0.9 * Math.abs(u - mid)) / (mid - u0), GREEN); } for (const y of [5.15, 5.85]) f.slab(u0, u1, -0.3, 0.16, y, y + 0.1, GREEN); slant(u0 - 0.1, mid, 7, 7.95, -0.4, 0.18, GREEN, 6.85); slant(mid, u1 + 0.1, 7.95, 7, -0.4, 0.18, GREEN, 6.85);
  f.slab(u0 - 0.6, u1 + 0.6, -0.3, 1.5, 4.75, 4.95, "#6b6257"); for (const u of [u0 - 0.4, u1 + 0.2]) f.slab(u, u + 0.2, 0, 1.3, 4.45, 4.75, "#6b6257");
  f.slab(u0, u1, -0.4, 0.08, 1.4, 4.6, "#27443d", { windows: "glass" }); for (let i = 0; i <= 8; i++) { const u = u0 + ((u1 - u0) * i) / 8; f.slab(u - 0.06, u + 0.06, -0.8, 0.16, 1.4, 4.6, GREEN); } f.slab(u0, u1, -0.3, 0.16, 3.7, 3.8, GREEN);
  f.slab(u0 - 0.8, u1 + 0.8, 0, 3.2, 0, 1.4, "#a98b77", { roofColor: "#b9a08d" }); const g = h.side(f.at(u0 + 0.8, 3.2), f.at(u1 - 0.8, 3.2)); g.steps(0, g.l, 1.4, 8, "#b08f7b", 0.36);
  for (const [a, b] of [[u0 - 0.8, u0 + 0.8], [u1 - 0.8, u1 + 0.8]]) f.rail(a, b, 3.1, 1.4, GREEN); for (const u of [u0 - 0.74, u1 + 0.74]) for (const v of [0.15, 0.42, 0.69, 0.98]) f.slab(u - 0.03, u + 0.03, 0.1, 3.1, 1.4 + v, 1.45 + v, GREEN); const mr = h.side(f.at(mid, 3.2), f.at(mid, 6.1)); mr.slab(0, 2.9, -0.05, 0.05, 0.6, 2.4, GREEN, { roof: "slope", roofHeight: 1.6, slopeToward: around([mr.east], 360)[0] });
  // Two elephants in dark metal beside the doors, as low as the wall allows.
  for (const [u, k] of [[L - 2.6, 1], [L - 0.95, 0.72]]) for (const [a, b, y0, y1] of [[-0.55, 0.45, 0.55, 1.25], [-0.55, -0.25, 0, 0.6], [0.1, 0.4, 0, 0.6], [-0.95, -0.45, 0.75, 1.35], [-1.02, -0.85, 0.15, 0.95]]) f.slab(u + a * k, u + b * k, -0.4, 0.07, 3.2 + y0 * k, 3.2 + y1 * k, "#3a3633");
  // Drawn from the photos, then brought to the height the laser scan gives.
  for (const q of h.sections.slice(from)) for (const k of ["base", "top", "roofHeight"]) if (q[k]) q[k] = round(q[k] * 88) / 100;
}

/** The two wooden houses with tiled roofs at the main entrance. */
function entrance(h) {
  const [a, b, c, d] = [[886.78, 1617.51], [876.33, 1610.47], [880.95, 1603.62], [891.4, 1610.66]], ring = left([a, b, c, d]), body = grow(ring, -1.1), wood = "#4a2b25";
  h.block(body, 0, 2.9, wood); h.block(grow(body, 0.05), 0, 0.5, "#9d978b"); for (const s of h.sides(body)) { for (let y = 0.7; y < 2.8; y += 0.28) s.slab(0, s.l, -0.3, 0.04, y, y + 0.04, "#2f1b18"); for (let u = 1; u + 1.6 < s.l; u += 2.6) s.window(u, u + 1.6, 1.1, 2.4, { cols: 2, frame: "#2f1b18" }); }
  for (const p of grow(ring, -0.5)) h.block([[p[0] - 0.25, p[1] - 0.25], [p[0] + 0.25, p[1] - 0.25], [p[0] + 0.25, p[1] + 0.25], [p[0] - 0.25, p[1] + 0.25]], 0, 2.9, "#a79f90");
  hip(h, ring, 2.9, 6, "#a4503c", "#4a2b25");
}
/** A roof with four slopes over a four-cornered outline. */
function hip(h, ring, y, top, color, edge) {
  h.block(grow(ring, 0.1), y, y + 0.2, edge); const s = h.sides(ring), [long, off] = s[0].l > s[1].l ? [s[0], 0] : [s[1], 1], w = s[1 - off].l, r = [long.at(w / 2, -w / 2), long.at(long.l - w / 2, -w / 2)], far = s[(off + 2) % 4];
  const put = (ring2, side) => h.block(ring2, y + 0.15, top, color, { roof: "slope", roofHeight: round((top - y - 0.2) * 100) / 100, slopeToward: (side.east + 90) % 360 });
  put([long.at(0, 0), long.at(long.l, 0), r[1], r[0]], long); put([far.at(0, 0), far.at(far.l, 0), r[0], r[1]], far); put([long.at(long.l, 0), far.at(0, 0), r[1]], s[(off + 1) % 4]); put([far.at(far.l, 0), long.at(0, 0), r[0]], s[(off + 3) % 4]);
}

/** What an ordinary building of the zoo looks like: a shed or shelter for animals, a kiosk, or a white service building. */
function plain(h, b, ring, high, planes) {
  const size = Math.abs(turning(ring)) / 2, wood = !b.l || /shed|enclosing/.test(b.b), four = ring.length === 4;
  if (b.b === "aviary") { h.block(grow(ring, 0.1), 0, 0.45, "#a29d90", { roofColor: "#7d8660" }); return; }
  if (b.id === "w41483319") { h.block(grow(ring, -0.5), 0, 2.5, "#c9b48f", { windows: "separate" }); for (const s of h.sides(grow(ring, -0.35))) for (let i = 0; i <= round(s.l / 2.6); i++) { const u = (i * s.l) / max(1, round(s.l / 2.6)); s.slab(u - 0.12, u + 0.12, -0.6, 0.06, 0, 2.5, "#6b4a30"); } h.block(grow(ring.length > 4 ? box4(ring) : ring, 0.35), 2.4, 5.4, "#8a7a5c", { roof: "gable", roofHeight: 2.9 }); return; }
  if (b.b === "retail") { h.block(ring, 0, 2.7, "#8a6748"); for (const s of h.sides(ring)) if (s.l > 2.5) s.window(0.5, s.l - 0.5, 1, 2.2, { cols: max(1, round(s.l / 1.4)), frame: "#5b3d28" }); h.rim(ring, 2.7, "#4d5a4c", 0.5, 0.25, "#5f6d5c"); return; }
  if (size < 260 && (wood || size < 60) && (four || ring.length < 7)) {
    const wall = min(2.7, max(2.2, sqrt(size) / 3)), quad = four ? ring : box4(ring); h.block(quad, 0, wall, "#8b6a4b"); const w = min(...h.sides(quad).map((s) => s.l)), rise = min(1.8, w * 0.28);
    for (const s of h.sides(quad)) { for (let u = 0.5; u < s.l; u += 1.1) s.slab(u - 0.04, u + 0.04, -0.9, 0.03, 0.05, wall, "#6f523a"); if (s.l > 3) s.slab(s.l / 2 - 0.6, s.l / 2 + 0.6, -0.4, 0.05, 0, min(2.05, wall - 0.1), "#4b382a"); }
    h.block(grow(quad, 0.4), wall - 0.1, wall + rise, "#6f655a", { roof: "gable", roofHeight: round(rise * 100) / 100, roofColor: "#6b5b4d" }); return;
  }
  if (planes) {
    const barn = /stodoła/i.test(b.n), wall = barn ? "#8a6a4e" : ["#dedbd2", "#d9cfb6", "#cfd0cc"][Number(b.id.slice(-1)) % 3]; h.planes(planes, () => ({ wall, roof: barn ? "#7d6f63" : "#85878a" })); h.block(grow(ring, 0.04), 0, 0.4, "#8d8579");
    for (const s of h.sides(ring)) if (s.l > 3) { if (barn) { for (let u = 0.6; u < s.l; u += 1.2) s.slab(u, u + 0.08, -1, 0.03, 0.1, 3.4, "#6f523a"); if (s.l > 6) s.slab(s.l / 2 - 1.8, s.l / 2 + 1.8, -0.4, 0.06, 0, 3.4, "#55402f"); } else row(s, 1, 2.3, 1.3, 1.6, { cols: 2, frame: "#f1efe9" }); } return;
  }
  const y = min(8, max(3, high || 3.5)), floors = max(1, round(y / 3.3)); h.block(ring, 0, y, "#dedbd2", { roofColor: "#85878a" }); h.block(grow(ring, 0.04), 0, 0.4, "#8d8579"); h.rim(ring, y, "#5e6164", 0.12, 0.16, "#85878a");
  for (const s of h.sides(ring)) for (let k = 0; k < floors; k++) { const n = floor((s.l - 0.8) / 2.7); for (let i = 0; i < n; i++) { const u = (s.l - n * 2.7) / 2 + i * 2.7 + 0.75; s.window(u, u + 1.2, 1 + (k * y) / floors, 2.3 + (k * y) / floors, { cols: 2, frame: "#f1efe9" }); } }
}
/** The four-cornered box around an outline, along its longest side. */
function box4(ring) {
  const s = ring.map((a, i) => [a, ring[(i + 1) % ring.length]]).sort((p, q) => hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]))[0], l = hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]), t = [(s[1][0] - s[0][0]) / l, (s[1][1] - s[0][1]) / l], u = ring.map((p) => (p[0] - s[0][0]) * t[0] + (p[1] - s[0][1]) * t[1]), v = ring.map((p) => (p[1] - s[0][1]) * t[0] - (p[0] - s[0][0]) * t[1]), at = (a, b) => [s[0][0] + t[0] * a - t[1] * b, s[0][1] + t[1] * a + t[0] * b];
  return left([at(min(...u), min(...v)), at(max(...u), min(...v)), at(max(...u), max(...v)), at(min(...u), max(...v))]);
}

const HEROES = {
  w38716096: [villa, ["The Zabinski's family villa at the Warsaw Zoo.jpg", "Willa żabińskich róg płnwsch.jpg", "Żabinski Family`s Villa at Warsaw ZOO Warszawskie ZOO.jpg"], "Walls, windows and colors follow the photos, and the stepped roof the aerial photo. The two sides that no photo shows have estimated windows. Heights are from GUGiK's 3D building model."],
  w38716131: [birds, ["Miejski Ogrod Zoologiczny w Warszawie - Ptaszarnia.JPG", "Miejski Ogrod Zoologiczny w Warszawie - Ptaszarnia - hala wolnych lotow.JPG"], "The hall's front, its panes and colors follow the photos, and the tent roof, lower wings and glass strip the aerial photo. Heights are from GUGiK's 3D building model. The windows of the wings are estimated."],
  w41461156: [elephants, ["Warschauer Zoo DSC 1508.JPG", "Warszawska słoniarnia z bliska.jpg", "Warszawska słoniarnia z dystansu.jpg"], "The sandstone front and the glass tent follow the photos, and the roof windows and porch the aerial photo. Heights are read from GUGiK's laser scan. The doors to the yard are estimated."],
  w131479345: [entrance, ["20190804 184118 Warsaw Zoo entrance, August 2019.jpg", "Warsaw Zoo - Zebra shaped gate.jpg"], "The tiled roof, posts and dark boards follow the photos. Heights and windows are estimated."],
};
const PALE = "#e3e0d8", SLATE = "#83868a", STONE = "#a59d8b", CREAM = "#e0d3ae", TIMBER = "#6a4c39";
/** Evenly spaced windows along a side. */
const row = (s, y0, y1, wide, gap, more) => { const n = floor((s.l - 0.8 + gap) / (wide + gap)); for (let i = 0; i < n; i++) { const u = (s.l - n * (wide + gap) + gap) / 2 + i * (wide + gap); s.window(u, u + wide, y0, y1, more); } };
const facing = (s, from, to) => { const a = (s.east + 90) % 360; return from < to ? a >= from && a <= to : a >= from || a <= to; };

/** The ape house: white blocks with a glass gallery between them, and steel cages at the back. */
function apes(h, ring, planes) {
  h.planes(planes, (lo, hi, m) => (hi < 5.2 ? { wall: "#7d6650", roof: "#77796f", windows: "none" } : lo > 5.6 && hi < 5.9 && m[0] > 1034 && m[1] < 1974 && m[0] < 1040 ? { wall: "#5f7c88", roof: "#6f98ab", windows: "glass" } : hi < 7 ? { wall: "#555b58", roof: "#5e6461" } : { wall: WHITE, roof: SLATE }));
  const main = [[1034.61, 1996.64], [1021.69, 1986.75], [1047.26, 1952.89], [1060.19, 1962.68]], nw = [[1026.4, 1968.6], [1014.1, 1977.97], [1021.82, 1983.96], [1031, 1974.8]], sw = [[1029.57, 1957.7], [1036.78, 1948.1], [1045.82, 1954.78], [1038.6, 1964.4]];
  for (const s of h.sides(main)) { s.slab(-0.12, s.l + 0.12, -0.35, 0.12, 9.3, 9.7, "#f0eee9"); if (s.l > 20) row(s, 6.9, 8, 2.6, 1.4, { cols: 3, frame: "#5b6064" }); else row(s, 1.2, 3.4, 1.8, 1.6, { frame: "#5b6064" }); }
  for (const q of [sw]) for (const s of h.sides(q)) { s.slab(-0.12, s.l + 0.12, -0.35, 0.12, 8, 8.4, "#f0eee9"); if (facing(s, 100, 330)) s.window(1.2, s.l - 1.2, 0.8, 4.2, { cols: 4, rows: 1, frame: "#8b5a36", glass: DARK }); }
  const n1 = h.side([1014.1, 1977.97], [1021.42, 1968.39]); n1.slab(-0.1, n1.l + 0.1, -0.35, 0.12, 8, 8.4, "#f0eee9"); n1.window(1.4, n1.l - 1.4, 0.8, 4.2, { cols: 5, frame: "#8b5a36", glass: DARK });
  for (const [x, n, y] of [[1024.5, 1978.5, 8.1], [1027, 1979, 8.1], [1038.5, 1957.6, 8.1], [1040, 1960, 8.1], [1037, 1983, 9.2], [1041.5, 1988, 9.2], [1047, 1970, 9.2], [1052, 1964, 9.2], [1035, 1990, 9.2]]) h.block(h.ring([x, n], 1, 10, 0), y, y + 0.9, "#d5dadb", { roof: "dome", roofHeight: 0.6, roofColor: "#e6ebec" });
  // Glazing bars over the gallery.
  const g = h.side([1040.6, 1967.6], [1031.6, 1973.4]); for (let u = 0.4; u < g.l; u += 1.3) g.slab(u, u + 0.09, -2.2, 2.2, 5.74, 5.84, "#dfe5e6");
  // Bars of the cages.
  for (const q of [[[1048.24, 1984.38], [1039.39, 1996.1], [1036.61, 1994.04]], [[1058.24, 1965.31], [1061.04, 1967.47], [1052.18, 1979.17]]]) for (let i = 0; i + 1 < q.length; i++) { const s = h.side(q[i], q[i + 1]); for (let u = 0; u < s.l; u += 0.9) s.slab(u, u + 0.08, -1, 0.05, 0, 5.8, "#2f3433"); for (const y of [1.2, 2.6, 4]) s.slab(0, s.l, -0.2, 0.07, y, y + 0.08, "#2f3433"); }
}
/** The monkey house: cream walls under a grey hipped roof, with cages around it. */
function monkeys(h, ring, planes) {
  h.planes(planes, () => ({ wall: CREAM, roof: "#777b7d" })); h.block(grow(ring, 0.05), 0, 0.5, "#9b9281");
  for (const s of h.sides(ring)) if (s.l > 5) { row(s, 1.3, 3.6, 2.2, 1.1, { cols: 3, rows: 2, frame: "#4c4a45", glass: DARK }); s.slab(0, s.l, -0.4, 0.1, 5.3, 5.5, "#c2b48e"); }
}
/** The aquarium: long white walls, a pale metal roof and a glazed corner under a small tent. */
function aquarium(h, ring, planes) {
  h.planes(planes, (lo) => ({ wall: WHITE, roof: lo > 6.1 && lo < 6.2 ? "#6f7376" : "#ced0cd" })); h.block(grow(ring, 0.06), 0, 0.45, "#5b4a47");
  const sides = h.sides(ring), blind = { cols: 1, frame: "#cfccc3", glass: "#d9d0b4" }, tall = { cols: 2, rows: 2, frame: "#6d7274", glass: DARK };
  for (const s of sides) { if (s.l > 0.8) s.slab(0, s.l, -0.4, 0.16, 4.75, 4.95, "#f2f0ea"); if (s.l > 12) row(s, 1.5, 3.1, 1.5, 1.4, blind); else if (s.l > 6 && facing(s, 100, 200)) row(s, 1, 3.9, 2, 1.2, tall); }
  for (const [a, b] of [[[1071.08, 1742.6], [1073.17, 1739.7]], [[1073.17, 1739.7], [1076.39, 1739.56]], [[1057.09, 1762.08], [1059.18, 1759.22]], [[1059.18, 1759.22], [1062.25, 1759.15]]]) { const s = h.side(a, b); s.window(0.55, s.l - 0.55, 0.7, 4.2, tall); }
  for (const [a, b] of [[[1072.01, 1745.52], [1071.08, 1742.6]], [[1057.99, 1765], [1057.09, 1762.08]]]) { const s = h.side(a, b); s.window(0.6, s.l - 0.6, 0.45, 4, { cols: 2, rows: 2, split: 0.62, frame: "#dcdedb" }); s.steps(0.2, s.l - 0.2, 0.45, 3, "#a9a59c"); }
}
/** The hippo house: brown boards and climbing plants, a striped glass roof and a green bank around its south side. */
function hippos(h, ring, planes) {
  let i = 0; h.planes(planes, (lo, hi, m) => (lo > 7.2 ? { wall: "#7f949b", roof: i++ % 2 ? "#e4e7e5" : "#7fa0b0", windows: "glass" } : hi > 6.9 && lo > 6.5 ? { wall: "#6b5646", roof: "#a2948a" } : lo > 4.9 && m[0] > 508 ? { wall: "#a89c86", roof: "#8d9a63" } : lo < 3.2 && hi > 3.4 ? { wall: "#8f8a72", roof: "#718048" } : { wall: "#7a6656", roof: "#978b80" }));
  // The pale roof over the entrance to the sea aquarium.
  const p = h.side([503.6, 2291.4], [512.6, 2297]); p.slab(0, p.l, -3.4, 0, 5.4, 6.9, "#d9d7cf", { roof: "slope", roofHeight: 1.3, slopeToward: (p.east + 90) % 360 }); for (let u = 0.8; u < p.l; u += 0.9) p.slab(u, u + 0.05, -3.4, 0.03, 5.42, 6.96, "#b8b6ae", { roof: "slope", roofHeight: 1.3, slopeToward: (p.east + 90) % 360 });
  const e = h.side([492.61, 2296.69], [499.54, 2289.77]), w = h.side([486.23, 2307.27], [492.61, 2296.69]);
  for (let y = 4.6; y < 6.8; y += 0.3) e.slab(0, e.l, -0.4, 0.05, y, y + 0.05, "#3f2e24"); e.slab(2, 5.4, -0.6, 0.08, 0, 2.7, "#2c2a28", { windows: "glass" }); e.slab(1.4, 6, -0.4, 1.4, 2.75, 2.95, "#4a382c"); for (const [a, b, y] of [[0, 1.8, 4.3], [6, e.l, 5]]) e.slab(a, b, -0.4, 0.3, 0, y, "#54703a");
  w.window(0.4, w.l - 0.4, 0.4, 6.6, { cols: 8, rows: 4, frame: "#4b5052" }); w.slab(-0.1, 1.6, -0.3, 0.28, 0, 3.9, "#4f6c37");
  const n = h.side([500.76, 2330.67], [481.79, 2319.19]); for (let y = 0.5; y < 6.8; y += 0.6) n.slab(0, n.l, -0.4, 0.04, y, y + 0.05, "#54432f"); row(n, 1, 2.4, 1.6, 2.6, { frame: "#3f3a35" });
}
/** The giraffe house: a tall cream hall with a band of windows, behind a curved wall of pale stone. */
function giraffes(h, ring, planes) {
  h.planes(planes, (lo, hi, m) => (lo > 8 ? { wall: CREAM, roof: SLATE } : m[0] > 624 && m[1] < 2222 ? { wall: "#cfc5ad", roof: SLATE } : { wall: "#dccf9f", roof: "#7f8286" })); h.block(grow(ring, 0.04), 0, 0.4, "#8d8679");
  const sides = h.sides(ring);
  for (const s of sides) {
    const m = s.at(s.l / 2, 0);
    if (m[0] > 623 && m[1] < 2219) { for (let y = 0.5; y < 5; y += 0.42) for (let u = (y * 7) % 0.7; u + 0.5 < s.l; u += 1.05) s.slab(u, u + 0.45, -0.4, 0.04, y, y + 0.26, (u * 10 + y * 7) % 3 < 1 ? "#b9ad92" : "#ddd5c0"); continue; }
    if (s.l > 8 && m[0] < 618) { row(s, m[1] < 2215 ? 2.1 : 1.6, 3.1, 2.3, 0.35, { cols: 2, frame: "#f0eee6" }); continue; }
    if (s.l > 10 && m[0] > 625) { for (const u of [1.5, 6, 10.5]) { s.slab(u, u + 2.8, -0.5, 0.06, 0, 5.4, "#8a5a3c"); s.slab(u + 1.36, u + 1.44, -1.2, 0.1, 0, 5.4, "#5d3b28"); } s.window(0.8, s.l - 0.8, 6.6, 8, { cols: 10, frame: "#f0eee6" }); }
  }
  const hall = (planes ?? []).find((q) => q[1] > 8.6); if (hall) for (const s of h.sides(clean(pairs(hall[0])))) if (s.l > 5 && facing(s, 120, 300)) { const n = max(1, round(s.l / 7)); for (let i = 0; i < n; i++) s.window((i * s.l) / n + 0.5, ((i + 1) * s.l) / n - 0.5, 7, 8.3, { cols: 6, frame: "#f0eee6" }); }
  for (const p of pairs((hall ?? [[]])[0])) h.block([[p[0] - 0.15, p[1] - 0.15], [p[0] + 0.15, p[1] - 0.15], [p[0] + 0.15, p[1] + 0.15], [p[0] - 0.15, p[1] + 0.15]], 5, 8.7, "#ece6d2");
}
/** The rhino house: rough stone walls under a low dome of concrete. */
function rhinos(h, ring) {
  const yard = [[785.45, 1969.53], [789.24, 1963.73], [795.57, 1966.38], [804.65, 1971.31], [801.2, 1977.24], [800.15, 1978.92], [791.06, 1973.18]], house = [[810.51, 1962.24], [823.2, 1971.08], [824.09, 1972.94], [816.2, 1984.38], [813.61, 1985.88], [810.75, 1985.47], [804.36, 1981.45], [801.2, 1977.24], [804.65, 1971.31]];
  h.block(house, 0, 4.2, STONE, { roofColor: "#7e7f7c" }); h.block(yard, 0, 4.2, STONE, { roofColor: "#75766f" });
  h.block(grow(left([[806, 1980], [813.4, 1984.4], [822, 1972.4], [812, 1965.6], [806, 1973.5]]), -0.3), 4.2, 7, "#8b8a85", { roof: "dome", roofHeight: 2, roofColor: "#7f807d" });
  for (const q of [house, yard]) for (const s of h.sides(q)) { for (let y = 0.1; y < 3.8; y += 0.5) for (let u = (y * 5.3) % 0.8; u + 0.8 < s.l; u += 1.15) s.slab(u, u + 0.75, -0.3, 0.05, y, y + 0.36, ["#b5ad9a", "#978f7d", "#c0b8a6"][(floor(u * 3) + floor(y * 4)) % 3]); s.slab(-0.1, s.l + 0.1, -0.5, 0.15, 4.1, 4.4, "#85847e"); }
  const d = h.side([804.65, 1971.31], [810.51, 1962.24]); d.slab(3.4, 6.2, -0.6, 0.12, 0, 2.6, "#26231f"); d.slab(3.1, 6.5, -0.4, 0.2, 2.6, 2.95, "#8c8a83");
}
/** The reptile house, in four parts: a glass front under a wave, two long halls and a white block behind. */
function wave(h, ring) {
  const a = [714.6, 2121.7], b = [729.1, 2130.7], s = h.side(a, b), L = s.l, deep = -7.2, high = (u) => 6.3 + 2.5 * (0.5 + 0.5 * cos(min(1, Math.abs(u - L * 0.46) / (L * 0.46)) * PI)), n = 28;
  for (let i = 0; i < n; i++) { const [u, v] = [i, i + 1].map((j) => (j * L) / n), y = min(high(u), high(v)); s.slab(u, v, deep, -0.6, 0, y, PALE, { roofColor: "#8b8e90" }); s.slab(u, v, deep, 0.35, y, y + 0.32, "#f1efe8", { roofColor: "#a7a9a8" }); s.slab(u, v, -1, -0.3, 0, y, DARK, { windows: "glass" }); }
  for (const u of [0, L - 0.45]) s.slab(u, u + 0.45, deep, 0.35, 0, high(u), "#f1efe8");
  for (let i = 1; i < 12; i++) { const u = (i * L) / 12; s.slab(u - 0.04, u + 0.04, -1.3, -0.22, 0, high(u), "#3a2c28"); } for (const y of [1.5, 2.9, 4.2, 5.6]) s.slab(0.4, L - 0.4, -0.5, -0.22, y, y + 0.07, "#3a2c28");
  // The dark arch over the doors.
  const c = L * 0.46; for (let i = 0; i < 12; i++) { const [p, q] = [i, i + 1].map((j) => [c - 2.3 * cos((j / 12) * PI), 3.4 + 2.3 * sin((j / 12) * PI)]); s.slab(min(p[0], q[0]), max(p[0], q[0]) + 0.02, -0.5, -0.05, min(p[1], q[1]) - 0.1, max(p[1], q[1]) + 0.12, "#4a342e"); } for (const u of [c - 2.4, c + 2.2]) s.slab(u, u + 0.2, -0.6, -0.05, 0, 3.5, "#4a342e"); s.slab(c - 1.5, c + 1.5, -0.8, -0.18, 0, 2.5, "#17191b", { windows: "glass" });
}
function halls(h, ring, planes) { h.planes(planes, (lo, hi) => ({ wall: PALE, roof: lo > 5.9 ? "#8a8c8e" : hi < 5 ? "#d8d8d2" : "#75787b" })); for (const s of h.sides(ring)) if (s.l > 15) row(s, 2.1, 3.1, 1.4, 2.4, { cols: 2, frame: "#6d655b" }); }
function office(h, ring, planes) {
  h.planes(planes, () => ({ wall: WHITE, roof: SLATE })); const s = h.side([706.3, 2167.3], [691.9, 2158.4]), more = { cols: 3, rows: 2, split: 0.7, frame: "#5a4338", glass: DARK };
  h.rim(ring, 7.05, "#55585a", 0.25, 0.18, SLATE); s.window(1.1, 2.7, 0.8, 6.2, { cols: 2, rows: 7, frame: "#5a4338", glass: DARK }); for (const u of [4.4, 8.1, 11.6, 14.6]) if (u + 2.2 < s.l) for (const y of [0.9, 4.2]) if (u > 5 || y > 2) s.window(u, u + 2.2, y, y + 1.7, more); s.slab(4.5, 5.5, -0.5, 0.05, 0.3, 2.4, "#4b3930"); s.steps(4.2, 5.8, 0.3, 2, "#aaa69c");
}
/** The house of invertebrates: a brown roof with a taller white block and a strip of blue glass. */
function insects(h, ring, planes) {
  h.planes(planes, (lo) => (lo > 7.5 ? { wall: WHITE, roof: "#8f9295" } : lo > 5.9 ? { wall: PALE, roof: "#8e7566" } : { wall: PALE, roof: "#7b7d7d" })); for (const s of h.sides(ring)) if (s.l > 8) { row(s, 1.2, 3.2, 2.4, 1.2, { cols: 3, frame: "#6a5a4c" }); s.slab(0, s.l, -0.3, 0.1, 5.85, 6.15, "#efede6"); }
  const g = h.side([656.4, 2158.6], [668.2, 2166]); g.slab(1, g.l - 1, -0.9, 0.9, 8, 8.35, "#8fb3c4", { windows: "glass", roofColor: "#9cc0cf" });
}
/** The lions' house: a long low gallery under a strip of glass. */
function lions(h, ring) {
  h.block(ring, 0, 4, "#b4ab98", { roofColor: "#6f7274" }); h.rim(ring, 4, "#5e6163", 0.1, 0.16, "#6f7274"); const g = h.side([568, 2203.9], [543.6, 2249.6]);
  g.slab(0.6, g.l - 1, -4.3, -1.6, 4, 5.2, "#6f8c99", { windows: "glass", roof: "slope", roofHeight: 0.8, slopeToward: (g.east + 90) % 360, roofColor: "#86a6b3" }); for (let u = 0.6; u < g.l - 1; u += 2.1) g.slab(u, u + 0.1, -4.3, -1.55, 4, 5.25, "#d9dddc", { roof: "slope", roofHeight: 0.8, slopeToward: (g.east + 90) % 360 });
  for (const s of h.sides(ring)) if (s.l > 7) row(s, 0.5, 3, 3, 0.9, { cols: 3, frame: "#5a5348", glass: DARK });
}
/** The back of the polar bears' run: bare concrete in steps, with a taller block where they come out. */
function polar(h, ring, planes) {
  h.planes(planes, () => ({ wall: "#8f8d86", roof: "#c9c4ba" })); const s = h.side([753.4, 1640.5], [759.9, 1660.9]);
  for (const [u, w, d, y] of [[2, 3, 1.6, 1.3], [5, 3.4, 2.4, 0.8], [9.5, 2.4, 1.4, 1.7], [14, 3.4, 2, 1]]) s.slab(u, u + w, -1, d, 0, y, "#9b9890", { roofColor: "#b9b5ab" }); s.slab(11.6, 14.4, -1.8, 0.6, 0, 4.6, "#7f7d77", { roofColor: "#a5a29a" }); s.slab(12.5, 13.5, -0.5, 0.66, 0, 1.7, "#1f1e1c"); s.slab(7.4, 8.4, -0.6, 0.1, 0, 1.5, "#1f1e1c");
}
/** The bears' shelter: a wall of rough concrete between tall pillars, with dark ways in. */
function dens(h, ring) {
  h.block(ring, 0, 3.6, "#a39a88", { roofColor: "#8f8a7c" });
  for (const s of h.sides(ring)) { if (s.l > 1.1) s.slab(0.1, 0.75, -0.6, 0.35, 0, 3.9, "#b0a794", { roofColor: "#b9b19f" }); if (s.l > 1.6) s.slab(0.9, s.l - 0.1, -0.5, 0.06, 0, 1.9, "#2b2823"); }
}
function seals(h, ring, planes) { h.planes(planes, () => ({ wall: "#b3aea3", roof: "#a4a29b" })); const s = h.side([782.8, 1705.6], [790.4, 1712.8]); s.slab(1.2, 2.3, -0.5, 0.06, 0, 1.6, "#23211f"); s.slab(4, 8.6, -1.6, 0.8, 2.9, 3.1, "#d9d5ca"); }

Object.assign(HEROES, {
  w41461151: [apes, [], "Roof heights and outlines follow GUGiK's 3D building model, and the glass gallery, round roof windows and cages the aerial photo. No openly licensed photo shows the walls, so their windows and colors are estimated."],
  w38716103: [monkeys, ["Miejski Ogrod Zoologiczny w Warszawie - Pawiany 2010.JPG"], "The roof follows GUGiK's 3D building model, and the color of the walls the photo of the baboons' run beside it. Windows are estimated."],
  w73894052: [aquarium, ["Warszawskie zoo akwarium skrzydło płd.jpg", "Warszawskie ZOO, pawilon Akwarium.JPG"], "The roof and its height follow GUGiK's 3D building model, and the glazed corners, blinds and colors the photos. Windows at the back are estimated."],
  w73894073: [hippos, ["Hipopotamiarnia i akwarium morskie warszawa.jpg"], "The roofs and their heights follow GUGiK's 3D building model. Boards, climbing plants and the pale roof by the entrance follow the photo, and the striped glass roof the aerial photo. The back is estimated."],
  w41483333: [giraffes, ["Warschauer Zoo DSC 1494.JPG"], "The roofs and their heights follow GUGiK's 3D building model, and the stone wall, the band of windows and the colors the photo. The gates at the back are estimated."],
  w41461183: [rhinos, ["Wybieg nosorożców warszawskiego zoo.jpg"], "Stone walls and the low dome follow the photo, and their place the aerial photo. The height is read from GUGiK's laser scan."],
  w1136285580: [wave, ["Fasada herpetarium warszawskiego zoo.jpg"], "The wave, the dark glass and the arch over the doors follow the photo. The height is read from GUGiK's laser scan."],
  w1136285581: [halls, ["Tył herpetarium warszawskiego zoo.jpg"], "The roof follows GUGiK's 3D building model. Windows are estimated."],
  w1136285583: [halls, ["Tył herpetarium warszawskiego zoo.jpg"], "The roof follows GUGiK's 3D building model. Windows are estimated."],
  w1136285582: [office, ["Tył herpetarium warszawskiego zoo.jpg"], "The height follows GUGiK's 3D building model, and the windows and colors the photo."],
  w41483325: [insects, [], "The roofs follow GUGiK's 3D building model and the aerial photo. Windows and wall colors are estimated."],
  w859696337: [lions, [], "The outline is from OpenStreetMap and the glass strip follows the aerial photo. The height is read from GUGiK's laser scan. Walls and windows are estimated."],
  w582546751: [polar, ["Niedźwiedzie polarne warszawa.jpg"], "The height follows GUGiK's 3D building model, and the steps and the taller block of concrete the photo."],
  w362102433: [dens, ["Wybieg dla niedżwiedzi brunatnych aleja Solidarności w Warszawie 01.JPG"], "The outline is from OpenStreetMap, and the rough concrete and its pillars follow the photo. The height is estimated from it."],
  w582546752: [seals, ["Basen dla fok warszawa.jpg"], "The height follows GUGiK's 3D building model, and the pale concrete the photo."],
});

const MEASURED = "The outline is from OpenStreetMap, and the roof and its height from GUGiK's 3D building model. Walls, windows and colors are estimated.";
const MODEL3D = "https://www.geoportal.gov.pl/pl/dane/inne-dane/modele-3d-budynkow/";
const SCAN = "https://www.geoportal.gov.pl/pl/dane/numeryczny-model-pokrycia-terenu-nmpt/";
const ROUGH = "The outline is from OpenStreetMap and the roof follows the aerial photo. Walls, windows, colors and the height are estimated.";

export const AVIARIES = { w38716093: 8, w38716100: 5, w38716094: 3.2, w582546732: 3, w41461159: 4.5, w41461171: 4, w41461189: 4, w41483392: 4.5, w852779742: 3.5, w41483320: 4, w41483322: 4 };

/** Every building of the zoo as a file for the map. `heights` are the map's own, by id. */
export function buildings(D, spot, heights) {
  return D.buildings.map((b) => {
    const ring = left(pairs(b.r)).filter((p, i, r) => hypot(p[0] - r.at(i - 1)[0], p[1] - r.at(i - 1)[1]) > 0.3), h = builder(spot), hero = HEROES[b.id];
    if (hero) hero[0](h, ring, D.roofs[b.id]); else plain(h, AVIARIES[b.id] ? { ...b, b: "aviary" } : b, ring, heights[b.id], D.roofs[b.id]);
    return { id: b.id, name: b.n || "Budynek w warszawskim zoo", by: "pablo-mano", facts: hero && D.roofs[b.id] && b.id !== "w41461156" ? { height: { value: round(max(...h.sections.map((q) => q.top)) * 10) / 10, source: MODEL3D, checked: "2026-12-25" } } : {}, shapeSources: [WAY + b.id.slice(1), ORTHO, ...(D.roofs[b.id] ? [MODEL3D] : []), ...(["w41461156", "w41461183", "w1136285580", "w859696337"].includes(b.id) ? [SCAN] : []), ...(hero?.[1] ?? []).map(file)], notes: hero?.[2] ?? (D.roofs[b.id] ? MEASURED : ROUGH), sections: h.sections };
  });
}
