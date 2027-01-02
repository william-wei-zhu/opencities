// The mouths of Stockholm's railway and road tunnels: a plain concrete frame with a dark opening where the tracks in rails.json, or the streets in stockholm-road-tunnels.json, go into a hill. Sizes are estimated.
// Run with: node site/scripts/art/stockholm-mouths.mjs, after npm run trains. First with --ground, then npm run roads, then without it. Mouths near each other become one model.
import { readFileSync, writeFileSync } from "node:fs";
import { saveFar } from "./stockholm-kit.mjs";
import { DECKS, ENDS, OUTLINES, PLATFORMS, dist, ground, inside, station, track } from "./stockholm-stations-kit.mjs";
import { glb, shape } from "./tools.mjs";

const { abs, floor, max, min, round } = Math, WALL = "concrete #aaa79e", DARK = "paint #141619", EARTH = "paint #587a3b", PAVED = "paint #86837d", SOURCE = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/stockholm-mouths.mjs";
/** The tunnels on OpenStreetMap, with the spot where the tracks go into each. A track that ends anywhere else has no mouth. */
const TUNNELS = [["w141790007", -291, -251], ["w776357705", -303, -256], ["w135509179", -281, -247], ["w5176995", 1705, 3393], ["w942647444", -3498, 4231], ["w34648801", -998, -1559], ["w326155326", -2916, -2103], ["w14873086", -2849, -2665], ["w14875318", -3031, -4856], ["w111555086", -2996, -4648], ["w22945678", -4024, -3052], ["w17981252", -5231, -3412], ["w272556096", -5670, -2454], ["w1502829735", -4734, -2314], ["w15801931", -2607, -2287], ["w694134890", -821, -3662], ["w30480616", -2057, 1312], ["w72518756", -5183, 866], ["w26291985", -5222, 660], ["w229826477", -5129, 446], ["w136937466", -3470, 4318], ["w56259287", -3523, 603], ["w8049608", -397, -72], ["w136937456", -3422, 3808], ["w412869114", -956, 3113], ["w39100296", 309, -3546], ["w168782522", -2919, 614], ["w31064434", -3398, 580], ["w658588588", -2317, 2232], ["w26292020", -5499, 1538], ["w113752429", -5516, 919], ["w206326921", -2833, -1794], ["w326158264", -2938, -1854], ["w150192228", -2561, -2764], ["w14873086", -2802, -2333], ["w136937986", -3437, 3794], ["w506262101", -2933, 2290], ["w1562738088", -3478, 4227], ["w816104796", -3469, 3844], ["w136937469", -3401, 3792], ["w137306384", -1552, 5741], ["w29181970", 2950, -5300], ["w166809119", -4114, 3963], ["w298670748", -3646, 4124], ["w166809117", -3715, 4043], ["w298670750", -3828, 3957], ["w195334628", -4807, -3260], ["w1023924854", -817, 388], ["w239789661", 1429, 2896], ["w356632342", 2698, -2120], ["w348442502", 1686, 3407], ["w412869114", -673, 3250], ["w356986336", 2763, -2144], ["w658588579", -1751, 2685], ["w126051378", 303, -2194], ["w310576265", 1529, 2567], ["w1023924852", -812, 321], ["w1023924856", -793, 333], ["w103008283", -2847, -1772], ["w106462563", 350, -3535], ["w106462563", 399, -3482], ["w111499864", -2209, -2779], ["w111499864", -2253, -2812], ["w112631230", 380, -3513], ["w113567106", -2928, -4251], ["w113567106", -2932, -4296], ["w137006835", -834, 448], ["w137011655", -1028, 772], ["w137011655", -821, 451], ["w137031657", -1548, 1112], ["w137031657", -1752, 1189], ["w137037782", -2784, 2015], ["w137037782", -2831, 2073], ["w168782522", -2117, 1173], ["w181159276", -5489, -2427], ["w181159276", -5509, -2429], ["w245840453", -982, -1566], ["w25111837", -2753, 2033], ["w25111837", -2842, 2094], ["w26292078", -4367, -221], ["w26292078", -4417, -182], ["w326155326", -2925, -1867], ["w34648795", -339, -183], ["w38335120", -696, -3684], ["w39100296", 402, -3470], ["w39480052", -898, 535], ["w52328895", -963, 642]];
/** The same for streets, with the direction into the hill and the width of the road. */
const STREETS = JSON.parse(readFileSync(new URL("./stockholm-road-tunnels.json", import.meta.url), "utf8")).mouths;
/** Tunnels right under a street that is known to be this low over the rails, in meters. */
const SNUG = { w141790007: 3.3, w776357705: 3.3, w135509179: 3.3 };
const tunnel = (at) => TUNNELS.find(([, ...q]) => dist(q, at) < 20);
/** From the rails or the road to the top of the box, at least: room for a train, or for every car we draw. More would lift the lid out of the street over the tunnel. */
const ROOM_UP = 4.4, LOW = 4;
/** How far in the box goes at most where the ground over the tunnel is too low to cover it. */
const DEEP = 14, FAR = 34;
/** Mouths that another model draws already, or that lie inside a station's building. */
const DRAWN = [[-818, 454], [-199, -640], [-52, -594]];
/** How high the lowest road bridge over a spot is. */
const over = (x, y, up) => { let out = Infinity; for (const [wide, ...f] of DECKS) for (let i = 0; i + 5 < f.length; i += 3) { const [a, b, h, c, d, g] = f.slice(i, i + 6).map((v) => v / 2), l = (c - a) ** 2 + (d - b) ** 2 || 1, t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)), z = h + (g - h) * t; if (dist([a + (c - a) * t, b + (d - b) * t], [x, y]) < wide / 2 + 1 && z > up + 1) out = min(out, z); } return out; };

const SCENE = new URL("../../../places/se/stockholm/scene.json", import.meta.url), scene = JSON.parse(readFileSync(SCENE, "utf8")), { roads: ROADS, green: GREEN } = scene;
/** Whether a spot is grass on the map. A lid in a square or a street has the color of the paving instead. */
const LAWNS = GREEN.map((f) => { const ring = Array.from({ length: f.length >> 1 }, (_, i) => [f[i * 2] / 2, f[i * 2 + 1] / 2]), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return { ring, box: [min(...xs), min(...ys), max(...xs), max(...ys)] }; });
const grassy = ([x, y]) => LAWNS.some(({ ring, box }) => x > box[0] && y > box[1] && x < box[2] && y < box[3] && inside([x, y], ring));
/** Whether a street on the ground covers a spot, with this much room beside it. */
const street = ([x, y], room = 0.5) => {
  for (const [wide, ...l] of ROADS) for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, c, d] = l.slice(i, i + 4).map((v) => v / 2); if (min(a, c) > x + 20 || max(a, c) < x - 20 || min(b, d) > y + 20 || max(b, d) < y - 20) continue; const e = (c - a) ** 2 + (d - b) ** 2 || 1, t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / e)); if (dist([a + (c - a) * t, b + (d - b) * t], [x, y]) < wide / 2 + room) return true; }
  return false;
};
/** Whether a bank can lie over a spot: no street, house, platform or track is there. */
const spare = ([x, y], up) => {
  if (street([x, y])) return false;
  if (track(x, y, up + 1, 2.4, 5)) return false;
  for (const p of PLATFORMS) if (dist([p.mid.x, p.mid.y], [x, y]) < 300 && inside([x, y], p.ring)) return false;
  for (const r of OUTLINES.values()) if (abs(r[0][0] - x) < 150 && abs(r[0][1] - y) < 150 && inside([x, y], r)) return false;
  return true;
};

const mouths = [];
for (const e of ENDS) {
  if (max(...e.at.map(abs)) > 5950 || DRAWN.some((q) => dist(q, e.at) < 25) || max(...[12, 30].map((s) => ground(e.at[0] + e.way[0] * s, e.at[1] + e.way[1] * s))) < e.up + 2) continue;
  const m = mouths.find((m) => m.some((o) => dist(o.at, e.at) < 14 && o.way[0] * e.way[0] + o.way[1] * e.way[1] > 0.8 && abs(o.up - e.up) < 2.5)); if (m) m.push(e); else mouths.push([e]);
}
// A street's height is that of its raised road, or of the ground a little before the mouth.
const raised = ([x, y]) => { for (const [wide, ...f] of DECKS) for (const i of [0, f.length - 3]) if (wide >= 4 && dist([f[i] / 2, f[i + 1] / 2], [x, y]) < 3) return f[i + 2] / 2; return null; };
for (const [id, x, y, dx, dy, wide] of STREETS) {
  if (max(abs(x), abs(y)) > 5950) continue;
  const at = [x, y], way = [dx, dy], up = raised(at) ?? min(...[3, 6, 10].map((s) => ground(x - dx * s, y - dy * s))) + 0.05, e = { id, at, way, up, half: wide / 2 + 0.9 };
  if (max(...[6, 10, 20].map((s) => ground(x + dx * s, y + dy * s))) < up + 2.4) continue;
  const m = mouths.find((m) => m[0].id && m.some((o) => abs((o.at[1] - y) * dx - (o.at[0] - x) * dy) < o.half + e.half + 2.5 && abs((o.at[0] - x) * dx + (o.at[1] - y) * dy) < 9 && o.way[0] * dx + o.way[1] * dy > 0.94 && abs(o.up - up) < 1.2)); if (m) m.push(e); else mouths.push([e]);
}
const plans = mouths.map((m) => {
  const road = m[0].id, room = road ? LOW : SNUG[tunnel(m[0].at)?.[0]] ?? ROOM_UP;
  const w = [0, 1].map((k) => m.reduce((s, e) => s + e.way[k], 0) / m.length), l = Math.hypot(...w), d = w.map((v) => v / l), o = m[0].at, u = m.map((e) => (e.at[0] - o[0]) * d[0] + (e.at[1] - o[1]) * d[1]), v = m.map((e) => (e.at[1] - o[1]) * d[0] - (e.at[0] - o[0]) * d[1]);
  const at = (s, t) => [o[0] + d[0] * s - d[1] * t, o[1] + d[1] * s + d[0] * t], up = min(...m.map((e) => e.up)), v0 = min(...v.map((q, i) => q - (m[i].half ?? 2.7))), v1 = max(...v.map((q, i) => q + (m[i].half ?? 2.7))), mid = (v0 + v1) / 2;
  // The frame stands where the ground in front of it is still under the rails, so no hill shows in the opening.
  let u0 = min(...u) - 0.4; const clear = (s) => [v0 + 1, mid, v1 - 1].every((v) => ground(...at(s, v)) < up + 0.35); for (let k = 0; k < 14 && !(clear(u0) && clear(u0 + 0.8)); k++) u0 -= 0.5;
  const deck = min(...[0, 4, 10].map((s) => over(...at(u0 + s, mid), up)));
  // The top lies level with the ground over the tunnel, so nothing stands up into the street there. A train needs `ROOM_UP` meters, so where the ground is lower than that, the box shows a little.
  const middle = (S) => S.flatMap((s) => [v0, mid, v1].map((v) => ground(...at(u0 + s, v)))).sort((a, b) => a - b)[(S.length * 3) >> 1], lid = middle([4, 6, 8, 10, 14, 18]), hill = max(...[[10, 12, 14], [17, 20, 25], [25, 30, 36]].map(middle)), high = max(...m.map((e) => e.up));
  const snug = !road && SNUG[tunnel(at(u0, mid))?.[0]], top = snug ? high + snug : min(max(high + room, min(high + 6.4, lid + 0.12)), deck - 1); if (top < up + (road ? 3.9 : min(4, room)) || max(...u) - u0 > 30) return null;
  const id = road ?? tunnel(at(u0, mid))?.[0]; if (!id) return null;
  if ([...OUTLINES.values()].some((r) => abs(r[0][0] - o[0]) < 300 && abs(r[0][1] - o[1]) < 300 && [1, 8].some((s) => inside(at(u0 + s, mid), r)))) return null;
  let deep = max(3, max(...u) - u0 + 2); const covered = (s) => min(ground(...at(u0 + s, v0)), ground(...at(u0 + s, mid)), ground(...at(u0 + s, v1))) > top - 0.3; // The trench in the ground goes on for some meters past the mouth. A lid level with the hill behind covers all of it, also under a street.
  const level = top < hill + 0.6; while (deep < max(level ? FAR : DEEP, max(...u) - u0 + 2) && !covered(deep)) { if (!level && [v0, mid, v1].some((v) => street(at(u0 + deep + 1, v), 0) && ground(...at(u0 + deep + 1, v)) < top)) break; deep += 1; }
  // Another track can run close by. The box ends before it, and a wall that would stand on it is left out.
  const met = (s, v, off) => track(...at(s, v), up + 1, off, 4.5); for (let s = 1.5; s < deep; s += 1) if (met(u0 + s, v0, 1.7) || met(u0 + s, v1, 1.7)) deep = s - 1; if (deep < 2 || Array.from({ length: 9 }, (_, i) => v0 + ((v1 - v0) * (i + 0.5)) / 9).some((v) => met(max(...u) + 5, v, 1))) return null;
  const wings = [[v0, -1], [v1, 1]].filter(([v, out]) => ![1, 3, 5, 7, 9].some((s) => met(u0 - s, v + (out * 2.2 * s) / 9, 1.7)) && ![2, 5, 9].some((s) => street(at(u0 - s, v + (out * 2.2 * s) / 9), 0.2)));
  const around = [0.3, 0.6, 1].flatMap((f) => [v0 - 3, mid, v1 + 3].map((v) => at(u0 + deep * f + 1, v))), cover = around.filter(grassy).length * 2 >= around.length ? EARTH : PAVED;
  return { cover, id, road: Boolean(road), spot: at(u0, mid), at, up, top, u0, v0, v1, deep, wings };
}).filter(Boolean);
/** With `--ground`: where the ground over a tunnel is lower than its lid, it rises to the lid in a gentle slope, and the streets on it follow. Otherwise the lid stands up in the street like a box. */
if (process.argv.includes("--ground")) {
  const { half, across, fine } = scene.hills, N = fine.across, cell = (2 * half) / (across - 1), kept = new Map(); { let k = 0, sum = 0, i = 0; for (const step of fine.squares) kept.set((k += step), Array.from({ length: N * N }, () => (sum += fine.steps[i++]))); }
  let raised = 0, added = 0;
  for (const { id, at, up, top, u0, v0, v1, deep, spot } of plans) {
    if (SNUG[id]) continue;
    const mid = (v0 + v1) / 2, step = top - ground(...at(u0 + deep + 2, mid)); if (step < 0.5 || step > 3.6 || [2, 5, 8].some((s) => [v0 - 6, v0 - 3, v1 + 3, v1 + 6].some((v) => track(...at(u0 + s, v), up + 1, 2, 5)))) continue;
    const reach = deep + 40, o = at(0, 0), d = at(1, 0).map((v, i) => v - o[i]);
    for (let r = floor((half - spot[1] - reach) / cell); r <= floor((half - spot[1] + reach) / cell); r++) for (let c = floor((spot[0] - reach + half) / cell); c <= floor((spot[0] + reach + half) / cell); c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (c + i / N) * cell - half, y = half - (r + j / N) * cell, s = (x - o[0]) * d[0] + (y - o[1]) * d[1], v = (y - o[1]) * d[0] - (x - o[0]) * d[1], side = max(v0 - v, v - v1, 0), past = max(u0 + 1 - s, s - u0 - deep, 0);
      if (s < u0 + 1 && side < 5) continue;
      const z = top + 0.15 - 0.12 * Math.hypot(side, past), k = r * across + c; if (z <= ground(x, y) + 0.05 || track(x, y, up + 1, 9, 5)) continue;
      if (!kept.has(k)) { if (r < 0 || c < 0 || r + 1 >= across || c + 1 >= across) continue; added++; kept.set(k, Array.from({ length: N * N }, (_, q) => round(ground((c + (q % N) / N) * cell - half, half - (r + floor(q / N) / N) * cell) * 10))); }
      const own = kept.get(k); own[j * N + i] = max(own[j * N + i], round(z * 10)); raised++;
    }
  }
  let sum = 0, was = 0; const grid = scene.hills.steps.map((v) => (sum += v)); for (const [k, own] of kept) grid[k] = own[0]; scene.hills.steps = grid.map((v) => { const n = v - was; was = v; return n; });
  const squares = [], steps = []; let last = 0, before = 0; for (const [k, own] of [...kept].sort((a, b) => a[0] - b[0])) { squares.push(k - last); last = k; for (const v of own) { steps.push(v - before); before = v; } }
  scene.hills.fine = { across: N, squares, steps }; writeFileSync(SCENE, JSON.stringify(scene)); console.log(`${raised} spots raised, with ${added} finer squares more.`); process.exit();
}
const groups = []; for (const p of plans) { const g = groups.find((g) => g.every((q) => q.road === p.road && dist(q.spot, p.spot) < 420)); if (g) g.push(p); else groups.push([p]); }

function draw(st, { cover, at, up, top, u0, v0, v1, deep, wings }, plain) {
  const low = (s, v) => min(up, ground(...at(s, v))) - 0.6, q = (s, v, z) => [...at(s, v), z], u1 = u0 + deep, two = (m, a, b, c, d) => { st.quad(m, a, b, c, d); st.quad(m, d, c, b, a); };
  // The sides and the lid go in until the hill covers them, over the dark opening.
  st.quad(WALL, q(u1, v0, low(u1, v0)), q(u0, v0, low(u0, v0)), q(u0, v0, top), q(u1, v0, top)); st.quad(WALL, q(u0, v1, low(u0, v1)), q(u1, v1, low(u1, v1)), q(u1, v1, top), q(u0, v1, top)); st.quad(cover, q(u0, v1, top), q(u0, v0, top), q(u1, v0, top), q(u1, v1, top));
  // Behind it the grass slopes down to the ground.
  const step = top - min(...[v0, (v0 + v1) / 2, v1].map((v) => ground(...at(u1 + 2, v)))), back = u1 + step * 2.2, open = step > 0.25 && [0.3, 0.7, 1].every((f) => [v0, (v0 + v1) / 2, v1].every((v) => !street(at(u1 + (back - u1) * f, v))));
  if (open) st.quad(cover, q(u1, v1, top), q(u1, v0, top), q(back, v0, ground(...at(back, v0)) - 0.1), q(back, v1, ground(...at(back, v1)) - 0.1));
  st.quad(WALL, q(u1, v1, low(u1, v1)), q(u1, v0, low(u1, v0)), q(u1, v0, top), q(u1, v1, top));
  // Where the box still stands out of the hill, grass slopes down from its top, unless something is in the way. In a street, paving covers the trench beside it.
  if (!plain) for (const [v, out] of [[v0, -1], [v1, 1]]) {
    const foot = (s) => { let w = 0.5; while (w < 14 && top - ground(...at(s, v + out * w)) > w / 1.5) w += 0.5; return w; };
    const n = max(1, round((deep - 1) / 3)), S = Array.from({ length: n + 1 }, (_, i) => u0 + 1 + ((deep - 1) * i) / n), W = S.map(foot);
    const free = S.map((s, i) => top - ground(...at(s, v)) > 0.5 && ([0.3, 0.65, 1].every((f) => spare(at(s, v + out * W[i] * f), up)) || (cover === PAVED && ground(...at(s, v + out * W[i])) > top - 0.6 && ![0.3, 0.65, 1].some((f) => track(...at(s, v + out * W[i] * f), up + 1, 2.4, 5)))));
    for (let i = 0; i < n; i++) if (free[i] && free[i + 1]) { const a = q(S[i], v, top - 0.03), b = q(S[i + 1], v, top - 0.03), c = q(S[i + 1], v + out * W[i + 1], ground(...at(S[i + 1], v + out * W[i + 1])) - 0.15), d = q(S[i], v + out * W[i], ground(...at(S[i], v + out * W[i])) - 0.15); for (const [e, f, g] of [[a, b, c], [a, c, d]]) st.quad(cover, ...((f[0] - e[0]) * (g[1] - e[1]) - (f[1] - e[1]) * (g[0] - e[0]) > 0 ? [e, f, g, g] : [e, g, f, f])); }
  }
  two(DARK, q(u0 + 0.35, v0, up - 0.6), q(u0 + 0.35, v1, up - 0.6), q(u0 + 0.35, v1, top - 0.1), q(u0 + 0.35, v0, top - 0.1));
  const beam = max(0.35, min(0.95, top - up - 4)); st.bar(WALL, q(u0, v0 - 0.3, top + 0.12 - beam / 2), q(u0, v1 + 0.3, top + 0.12 - beam / 2), 0.9, beam); for (const v of [v0, v1]) st.bar(WALL, q(u0, v, low(u0, v)), q(u0, v, top), 0.6); if (plain) return;
  // Walls beside the tracks, lower and lower away from the hill, and a railing on top.
  for (const [v, out] of wings) { const far = v + out * 2.2, z = min(top, max(up + 0.5, ground(...at(u0 - 9, far)) + 0.4)); two(WALL, q(u0, v, low(u0, v)), q(u0 - 9, far, low(u0 - 9, far)), q(u0 - 9, far, z), q(u0, v, top)); st.bar(WALL, q(u0, v, top), q(u0 - 9, far, z), 0.35, 0.2); }
  const n = max(2, round((v1 - v0) / 2)); for (let i = 0; i <= n; i++) { const v = v0 + ((v1 - v0) * i) / n; st.bar("metal #6a7072", q(u0 + 0.2, v, top), q(u0 + 0.2, v, top + 1.1), 0.05); } for (const h of [0.55, 1.1]) st.bar("metal #6a7072", q(u0 + 0.2, v0, top + h), q(u0 + 0.2, v1, top + h), 0.05);
}
console.log(`${mouths.length} mouths, ${plans.length} to draw, in ${groups.length} models.`);
if (process.argv.includes("--list")) { console.log(JSON.stringify((process.argv.includes("--all") ? plans : groups.map((g) => g[0])).map((p) => p.spot.map(round)))); process.exit(); }
for (const g of groups) {
  const at = g[0].spot.map(round), st = station(at), far = shape(), id = `tunnel-mouths-${g[0].id}`; for (const p of g) { draw(st, p, false); draw({ ...st, ...st.draw(far) }, p, true); }
  await st.own.save({ id, name: g[0].road ? "Road tunnel" : "Railway tunnel", building: g[0].id, far: 40, open: true, source: SOURCE, notes: `Where the ${g[0].road ? "road goes" : "tracks go"} into the hill comes from OpenStreetMap. The frame, its walls and its railing are typical, and their sizes are estimated.`, license: "ODbL-1.0" }); await saveFar(id, glb(far), 60 * g.length);
}
