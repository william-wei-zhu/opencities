// Stockholm's stations above the ground: metro, commuter trains, light rail, Saltsjöbanan and Roslagsbanan.
// Where the platforms are comes from OpenStreetMap, by way of rails.json. Roofs, posts, lamps and furniture are estimated from openly licensed photos on Wikimedia Commons, listed in SOURCES.md.
// Run with: node site/scripts/art/stockholm-stations.mjs [ids], after npm run trains, because the roofs stand on its platforms.
import { glb, shape } from "./tools.mjs";
import { saveFar } from "./stockholm-kit.mjs";
import { HALLS, PAINT, PLATFORMS, abreast, roadside, bench, bridgeHall, canopy, clock, dist, ground, hall, lamps, names, railing, shelter, station } from "./stockholm-stations-kit.mjs";

const { abs, min, max, round } = Math, { POST, ROOF, UNDER, DARK } = PAINT;
const METAL = "metal #8b9194", GREEN = "paint #35564a", BLUE = "paint #35667f", TEAL = "paint #2f6e72", RED = "paint #8a4038", PALE = "concrete #b9b7af", BLACK = "paint #30363a";
/** The metro's usual roof: posts in the middle of the platform, and a light underside. */
const metro = (post = POST, o = {}) => ({ kind: "metro", from: 0.1, to: 0.86, post, ...o }), stop = (o = {}) => ({ kind: "stop", ...o }), rail = (o = {}) => ({ kind: "rail", from: 0.22, to: 0.72, ...o });
/** Each station: its id, name, map id, how it is drawn, and the middles of its platforms in meters east and north of the map's center. */
const STATIONS = [
  ["gamla-stan-station", "Gamla stan", "n4225502323", { kind: "gamla", post: GREEN }, [-234, -384], [-222, -378], [-271, -320], [-257, -313]],
  ["alvik-station", "Alvik", "n4225502307", metro(BLACK, { from: 0.06, to: 0.94 }), [-5075, 809], [-5078, 796], [-5194, 843]],
  ["ropsten-station", "Ropsten", "n4225502360", { ...metro(DARK, { from: 0.03, to: 0.97, rise: 0.75, roof: METAL }), below: ["w1110419470"] }, [1732, 3461], [1744, 3452]],
  ["ropsten-lidingo-station", "Ropsten", "n12410362228", { kind: "metro", from: 0.05, to: 0.95, post: DARK, rise: 0.6 }, [1827, 3560], [1831, 3555], [1834, 3550]],
  ["gullmarsplan-station", "Gullmarsplan", "n4225502326", { ...metro(DARK, { from: 0.05, to: 0.95, type: "flat", roof: "metal #a5a9aa" }), above: ["w39362071"] }, [525, -2955], [510, -2969], [493, -2987]],
  ["thorildsplan-station", "Thorildsplan", "n4225502385", metro(), [-3267, 583]],
  ["kristineberg-station", "Kristineberg", "n4225502344", metro(BLUE), [-3818, 700]],
  ["stora-mossen-station", "Stora mossen", "n4225502377", metro(), [-6045, 946]],
  ["skarmarbrink-station", "Skärmarbrink", "n4225502370", { ...metro(), above: ["w179623657"] }, [1015, -3393], [1019, -3372]],
  ["globen-station", "Globen", "n4225502324", metro(), [282, -3585]],
  ["globen-light-rail-stop", "Globen", "n10057237733", stop(), [279, -3568], [279, -3564]],
  ["enskede-gard-station", "Enskede gård", "n4225502318", metro(RED), [-51, -4169]],
  ["sockenplan-station", "Sockenplan", "n4225502372", metro(PALE), [-103, -4864]],
  ["svedmyra-station", "Svedmyra", "n4225502380", metro(), [-258, -5426]],
  ["stureby-station", "Stureby", "n4225502378", metro(PALE), [-825, -5726]],
  ["bandhagen-station", "Bandhagen", "n4225502311", metro(PALE), [-1225, -6128]],
  ["hammarbyhojden-station", "Hammarbyhöjden", "n4225502330", metro(PALE), [1833, -3495], [1936, -3493]],
  ["bjorkhagen-station", "Björkhagen", "n146868479", metro(BLUE), [2493, -3917]],
  ["karrtorp-station", "Kärrtorp", "n4225502345", metro(TEAL), [2425, -4601]],
  ["blasut-station", "Blåsut", "n4225502314", metro(), [1111, -3984], [1120, -3905]],
  ["sandsborg-station", "Sandsborg", "n4225502365", metro(), [1157, -4512]],
  ["skogskyrkogarden-station", "Skogskyrkogården", "n4225502369", metro(), [1348, -5332]],
  ["tallkrogen-station", "Tallkrogen", "n4225502382", metro(PALE), [851, -6057]],
  ["telefonplan-station", "Telefonplan", "n4225502383", { ...metro(), above: ["w23115973"] }, [-4142, -3091]],
  ["hagerstensasen-station", "Hägerstensåsen", "n1332810633", { ...metro(), above: ["w1060586560", "w651818427"] }, [-5317, -3472]],
  ["vastertorp-station", "Västertorp", "n4225502388", { ...metro(), above: ["w301510671", "w301418543"] }, [-5965, -3891]],
  ["fruangen-station", "Fruängen", "n4225502322", metro(), [-6065, -4399]],
  ["axelsberg-station", "Axelsberg", "n4225502309", metro(), [-5589, -2443]],
  ["ornsberg-station", "Örnsberg", "n4225503126", metro(), [-4796, -2336]],
  ["alvsjo-station", "Älvsjö", "n5758700209", { ...rail(), above: ["r21055809"] }, [-3463, -5306], [-3444, -5326], [-3459, -5310], [-3440, -5330]],
  ["arstaberg-station", "Årstaberg", "n7124580794", rail(), [-2500, -2979], [-2498, -2982]],
  ["arstaberg-light-rail-stop", "Årstaberg", "n10059519221", stop(), [-2385, -3004], [-2377, -2997]],
  ["karlberg-station", "Karlberg", "w33267082", { ...rail({ from: 0.08, to: 0.5 }), above: ["w52091732"] }, [-2496, 1581], [-2485, 1590], [-2483, 1592], [-2493, 1582]],
  ["solna-commuter-station", "Solna", "n254641422", { ...rail({ from: 0.3, to: 0.62 }), above: ["w529895638"] }, [-3526, 4523], [-3530, 4513]],
  ["ulriksdal-station", "Ulriksdal", "n1300249017", rail(), [-3998, 5967], [-4003, 5965]],
  ["sundbyberg-station", "Sundbyberg", "n1357212248", rail(), [-5674, 3856], [-5677, 3851]],
  ["stockholm-central-platforms-south", "Stockholm C", "n25948183", rail({ from: 0.04, to: 0.96, post: GREEN }), [-775, 375], [-776, 319], [-786, 340], [-798, 386], [-802, 384], [-793, 295], [-776, 299], [-778, 297], [-772, 375], [-762, 381]],
  ["stockholm-central-platforms-middle", "Stockholm C", "w1420764418", rail({ from: 0.05, to: 0.9, post: GREEN }), [-953, 534], [-945, 545], [-943, 546], [-1044, 861], [-1014, 846], [-1033, 825], [-1042, 863], [-1012, 847], [-1031, 826], [-1126, 867]],
  ["stockholm-central-platforms-north", "Stockholm C", "w249453674", rail({ from: 0.02, to: 0.5, post: GREEN }), [-1497, 1125], [-1501, 1114]],
  ["stockholms-ostra-platforms", "Stockholms östra", "n31493940", rail({ from: 0.05, to: 0.6 }), [-125, 2314], [-118, 2325], [-74, 2301]],
  ["universitetet-station", "Universitetet", "n31493912", stop({ every: 40 }), [-1137, 4290], [-1145, 4283]],
  ["storangen-station", "Storängen", "n36995817", stop({ every: 50 }), [6028, -2298], [6037, -2288]],
  ["saltsjo-jarla-station", "Saltsjö-Järla", "n36995793", stop({ every: 50 }), [4434, -2152]],
  ["lillangen-station", "Lillängen", "n820269495", stop({ every: 50 }), [5092, -2340]],
  ["sickla-stop", "Sickla", "n10647444766", stop(), [2798, -2150]],
  ["sickla-udde-stop", "Sickla udde", "n10058360078", stop(), [2112, -2215], [2110, -2227]],
  ["sickla-kaj-stop", "Sickla kaj", "n10058360077", stop(), [1813, -2607], [1823, -2614]],
  ["martensdal-stop", "Mårtensdal", "n10057977442", stop(), [935, -2623], [931, -2614]],
  ["linde-stop", "Linde", "n10057237737", stop(), [-419, -3650], [-489, -3679]],
  ["valla-torg-stop", "Valla torg", "n10059519223", stop(), [-1311, -3464], [-1312, -3477]],
  ["arstafaltet-stop", "Årstafältet", "n10059519222", stop(), [-1811, -3329], [-1811, -3318]],
  ["liljeholmen-stop", "Liljeholmen", "n10057237734", stop(), [-2668, -1713]],
  ["stora-essingen-stop", "Stora Essingen", "n10057977447", stop(), [-4466, -157], [-4462, -159]],
  ["alviks-strand-stop", "Alviks strand", "n10057977446", stop(), [-5080, 298], [-5069, 302]],
  ["johannesfred-stop", "Johannesfred", "n10057977444", stop(), [-5782, 1847], [-5789, 1838]],
  ["sundbybergs-centrum-stop", "Sundbybergs centrum", "n10059059408", stop(), [-5778, 3868], [-5773, 3878]],
  ["solna-business-park-stop", "Solna Business Park", "n7003376312", stop(), [-5257, 3726], [-5192, 3665]],
  ["solna-centrum-stop", "Solna centrum", "n10059059407", stop(), [-4285, 3915], [-4281, 3906]],
  ["solna-station-stop", "Solna station", "n10059059406", stop(), [-3589, 4197], [-3581, 4190]],
  ["torsvik-stop", "Torsvik", "n12409446403", stop(), [2625, 3977]],
  ["baggeby-stop", "Baggeby", "n12409446405", stop(), [3472, 3436], [3463, 3428]],
  ["bodal-stop", "Bodal", "n12409446404", stop(), [3791, 3073], [3746, 3143]],
  ["larsberg-stop", "Larsberg", "n12409446402", stop(), [4185, 2735], [4257, 2691]],
  ["aga-stop", "AGA", "n12410362227", stop(), [4824, 2240], [4821, 2229]],
  ["skarsatra-stop", "Skärsätra", "n12411803848", stop(), [5600, 1917], [5602, 1910]],
  ["kottla-stop", "Kottla", "n12411803847", stop(), [6135, 2035], [6138, 2024]],
];

/** Spots spread evenly between two others. */
const every = (a, b, step) => { const n = max(1, round((b - a) / step)); return Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n); };
const free = (p) => p.left !== p.right;
/** A platform with a long roof. The rest of it has lamp posts. */
function roofed(st, p, name, o, plain) {
  const a = p.long * o.from, b = p.long * o.to, h = o.high ?? 3.35; canopy(st, p, a, b, { ...o, plain }); if (plain) return;
  names(st, p, name, every(a + 4, b - 4, 42), { roof: h });
  if (p.wide > 2.4) for (const t of every(a + 6, b - 6, 26)) bench(st, p, t + 4.5);
  clock(st, p, a + (b - a) * 0.36, 0, h - 0.62);
  for (const [s0, s1] of [[3, a - 2], [b + 2, p.long - 3]]) if (s1 - s0 > 6) lamps(st, p, every(s0, s1, 18));
  if (free(p)) railing(st, p);
}
/** A stop: a glass shelter or two, lamps, name signs and a railing at the back. */
function small(st, p, name, o, plain) {
  const at = every(4, p.long - 4, o.every ?? 34); if (plain) return;
  for (const t of at) shelter(st, p, t, { long: min(6, p.long / 4), deep: min(1.5, p.wide - 1.4) });
  if (p.left || p.right) { lamps(st, p, every(1, p.long - 1, 16).map((t) => t + 2.2), { tall: 4.2 }); names(st, p, name, every(0, p.long, 30).map((t) => min(p.long - 6, t + 8)), { posts: true }); }
  if (free(p)) railing(st, p);
}

/** Gamla stan: one roof in steps over the platform beside Centralbron. The other platform lies under the road. Its architect, Peter Celsing, died in 1974, so this is its plain shape only. */
function gamla(st, list, name, o, plain) {
  const [main, west] = list.filter((p) => p.long > 60).sort((a, b) => b.mid.x - a.mid.x), WALL = "concrete #c4bfb2", SLATE = "metal #4c5153", s0 = 1, s1 = main.long - 1;
  const known = every(s0, s1, 8).map((t) => { const l = abreast(main, t, "subway"); return l.length > 3 ? [t, l[0] - 2.7, min(l.at(-1) + 2.7, roadside(main, t) - 0.9)] : null; }).filter(Boolean);
  const side = (t, k) => { let i = 1; while (i < known.length - 1 && t > known[i][0]) i++; const [a, b] = [known[i - 1], known[i]], f = max(-0.5, min(1.5, (t - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * f; };
  // Farther north the road covers the first platform too, so there is no roof.
  const open = (t) => side(t, 2) - side(t, 1) > 7 && side(t, 2) > 1.5;
  const LOW = 3.75, HIGH = 4.95, n = 9, at = (i) => s0 + ((s1 - s0) * i) / n;
  // Each strip of the roof rises toward the south and ends in an upright edge.
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1) + 0.25; if (!open((a + b) / 2)) continue; const h = (t) => HIGH + ((LOW - HIGH) * (t - a)) / (b - a); st.pull(main, a, b, (t) => [[side(t, 2) + 0.5, h(t)], [side(t, 2) + 0.5, h(t) + 0.3], [side(t, 1) - 0.5, h(t) + 0.3], [side(t, 1) - 0.5, h(t)]], (k) => (k === 1 ? SLATE : k === 3 ? "paint #6d706c" : WALL), { step: 20 }); }
  // The wall toward the old town, from the street to the roof, and a low one toward the railway.
  const wall = (k, off, h0, h1, step) => st.pull(main, s0, k === 2 ? s0 + (s1 - s0) * 0.12 : s1, (t) => { const v = side(t, k), c = main.at(t), w = st.spot(main, t, v, 0), low = h0 ?? min(-1, ground(w[0], w[1]) - c.up - 0.4); return [[v + off, low], [v + off, h1], [v - off, h1], [v - off, low]]; }, () => WALL, { step });
  wall(1, 0.16, null, LOW + 0.35, plain ? 30 : 8); wall(2, 0.12, null, 0.9, plain ? 30 : 8); if (plain) return;
  for (const t of every(s0, s1, 7)) if (open(t) && !abreast(main, t, "subway").some((v) => abs(v - side(t, 2) + 0.4) < 2.3) && abs(side(t, 2)) > 5) st.bar(o.post, st.spot(main, t, side(t, 2) - 0.4, 0), st.spot(main, t, side(t, 2) - 0.4, LOW + 0.1), 0.24);
  for (const p of [main, west]) {
    const posts = every(3, p.long - 3, 9); for (const t of posts) { const under = p === west || !open(t); st.bar(o.post, st.spot(p, t, 0, 0), st.spot(p, t, 0, under ? 2.7 : 4), 0.34); if (!under) st.bar(BLACK, st.spot(p, t, max(1, side(t, 2) - 0.3), 3.72), st.spot(p, t, min(-1, side(t, 1) + 0.3), 3.72), 0.2, 0.3); }
    for (const e of [0.6, -0.6]) for (let i = 0; i + 1 < posts.length; i++) if (p === west || open(posts[i + 1])) st.bar(PAINT.LAMP, st.spot(p, posts[i] + 1, p.at(posts[i]).half * e, p === west ? 2.5 : 3.5), st.spot(p, posts[i + 1] - 1, p.at(posts[i + 1]).half * e, p === west ? 2.5 : 3.5), 0.14, 0.08);
    names(st, p, name, every(4, p.long - 4, 30).filter((t) => p === west || open(t)), { roof: p === west ? 2.6 : 3.45 }); for (const t of every(4, p.long - 4, 22)) bench(st, p, t + 4.5); if (p === main) clock(st, p, p.long * 0.42, 0, 2.75);
  }
  for (const p of list) if (p.long < 60) lamps(st, p, every(1, p.long - 1, 9));
  // The small glass house by the street, where people go down to the ticket hall.
  const t = main.long * 0.3, v = side(t, 1) - 0.2, c = st.spot(main, t, v - 2.4, 0), foot = ground(c[0], c[1]), ring = [[t - 5, v], [t + 5, v], [t + 5, v - 4.6], [t - 5, v - 4.6]].map(([a, b]) => st.spot(main, a, b, 0).slice(0, 2));
  st.block(PAINT.GLASS, ring, foot - 0.3, foot + 2.7); st.block(PAINT.STEEL, ring, foot + 2.7, foot + 3.1);
}

const SOURCE = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/stockholm-stations.mjs";
const only = process.argv.slice(2), used = new Set();
for (const [id, name, node, o, ...spots] of STATIONS) {
  const list = spots.map((q) => { const [far, p] = PLATFORMS.map((p) => [dist([p.mid.x, p.mid.y], q), p]).sort((a, b) => a[0] - b[0])[0]; if (far > 9 || used.has(p.i)) { console.log(`${id}: no platform at ${q}.`); return null; } used.add(p.i); return p; }).filter(Boolean);
  if (only.length && !only.includes(id)) continue;
  // A model's own spot has to lie on the map. A few stations at its edge reach over it.
  const at = [0, 1].map((k) => max(-5950, min(5950, round((min(...list.map((p) => [p.mid.x, p.mid.y][k])) + max(...list.map((p) => [p.mid.x, p.mid.y][k]))) / 2)))), st = station(at);
  const halls = [...(o.above ?? []), ...(o.below ?? [])];
  const draw = (to, plain) => {
    if (o.kind === "gamla") { gamla(to, list, name, o, plain); return; }
    for (const b of o.above ?? []) if (!bridgeHall(to, HALLS[b], { plain })) console.log(`${id}: no track under ${b}.`);
    for (const b of o.below ?? []) { const r = HALLS[b], foot = min(...r.map((q) => ground(...q))); hall(to, r, foot - 0.3, min(foot + 9, list[0].mid.up - 3), { plain }); }
    for (const p of list) if (p.long > 24) (o.kind === "stop" ? small : roofed)(to, p, name, o, plain);
  };
  draw(st, false);
  await st.own.save({ id, name: `${name} station`, building: node, far: 40, open: true, ...(halls.length && { replaces: halls }), source: SOURCE, notes: "Platforms from OpenStreetMap. Roofs, lamps, benches and signs are estimated from openly licensed photos on Wikimedia Commons, listed in SOURCES.md.", license: "ODbL-1.0" });
  const far = shape(); draw({ ...st, ...st.draw(far) }, true); if (far.sets.size) await saveFar(id, glb(far), 260);
}
