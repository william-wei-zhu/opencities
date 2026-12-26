// The railways of Warsaw: every open track, the platforms, and trains that follow the tracks they use in real life.
// The tracks and platforms are OpenStreetMap's. Their heights come from the survey office's (GUGiK) open 1 m ground heights of 2025, counted from the ground around them, because the map's own ground is a few meters off outside the center.
// Run with: node site/scripts/art/warsaw-rails.mjs. It writes places/pl/warsaw/rails.json. With --cut it first digs the cuttings into the ground in scene.json. AGENTS.md describes the file under "Railways and trains".
import { readFileSync, writeFileSync } from "node:fs";
import { polandGround, toGrid } from "../../../packages/opencities/src/builder/poland.mjs";
import { getBytes } from "../../../packages/opencities/src/builder/net.mjs";
import { finerOf } from "../../../packages/opencities/src/engine/fine.ts";
import { groundOf } from "../../../packages/opencities/src/engine/hills.ts";

const { max, min, abs, round, hypot, floor, ceil, sqrt } = Math;
const FOLDER = new URL("../../../places/pl/warsaw/", import.meta.url).pathname, sceneFile = `${FOLDER}scene.json`, scene = JSON.parse(readFileSync(sceneFile, "utf8")), H = scene.hills;
const CENTER = [52.24, 21.011], KY = 111320, KX = KY * Math.cos((CENTER[0] * Math.PI) / 180), REACH = 6200, STEP = 12;
const flat = ({ lat, lon }) => [(lon - CENTER[1]) * KX, (lat - CENTER[0]) * KY], cutting = process.argv.includes("--cut");
const segment = ([x, y], [a, b], [c, d]) => { const t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); return [hypot(x - a - (c - a) * t, y - b - (d - b) * t), t]; };

// 1. The map's own data.
const [lat0, lon0, lat1, lon1] = [-1, 1].flatMap((k) => [CENTER[0] + (k * 6300) / KY, CENTER[1] + (k * 6300) / KX]);
const QUERY = `[out:json][timeout:120][bbox:${[lat0, lon0, lat1, lon1].map((v) => v.toFixed(3))}];(way[railway=rail];way[railway=platform];relation[railway=platform];way[public_transport=platform];)->.p;(way[railway=rail];.p;way(around.p:4)[building=roof];);out body geom;`;
const data = JSON.parse((process.env.OSM ? readFileSync(process.env.OSM) : await getBytes("https://overpass-api.de/api/interpreter", { body: `data=${encodeURIComponent(QUERY)}` })).toString("utf8")).elements;
const rails = data.filter((e) => e.type === "way" && e.tags?.railway === "rail" && e.tags.usage !== "tourism");

// 2. The real ground, and how far it is from the map's.
const spots = []; for (let x = -REACH; x <= REACH; x += 200) for (let y = -REACH; y <= REACH; y += 200) spots.push([CENTER[1] + x / KX, CENTER[0] + y / KY]);
const survey = process.env.GROUND ? (await import(process.env.GROUND)).dtm : await polandGround(spots, 2025, console.log);
const real = (x, y) => { const [e, n] = toGrid([CENTER[1] + x / KX, CENTER[0] + y / KY]), v = survey(e, n); return v === null ? null : v - H.low; };
const ground = groundOf(H), under = (x, y) => ground(x, -y);
const shifts = new Map(), shiftAt = (i, j) => {
  const key = `${i},${j}`;
  if (!shifts.has(key)) { const all = []; for (let a = -200; a <= 200; a += 25) for (let b = -200; b <= 200; b += 25) { const x = i * 100 + a, y = j * 100 + b, v = a * a + b * b <= 40000 && max(abs(x), abs(y)) < 6200 ? real(x, y) : null; if (v !== null) all.push(v - under(x, y)); } all.sort((p, q) => p - q); shifts.set(key, all.length > 30 ? all[all.length >> 1] : null); }
  return shifts.get(key);
};
const shift = (x, y) => { const a = floor(x / 100), b = floor(y / 100), u = x / 100 - a, v = y / 100 - b; let sum = 0, all = 0; for (const [i, j, m] of [[a, b, (1 - u) * (1 - v)], [a + 1, b, u * (1 - v)], [a, b + 1, (1 - u) * v], [a + 1, b + 1, u * v]]) { const s = shiftAt(i, j); if (s !== null) { sum += s * m; all += m; } } return all > 0.01 ? sum / all : 0; };

// 3. The tracks as a net of points 12 m apart. Tracks meet at the points they share on the map.
const STATIONS = JSON.parse(readFileSync(new URL("./warsaw-rails.json", import.meta.url), "utf8")), PERIOD = STATIONS.period;
const nodes = [], byId = new Map(), links = [], OPEN = 0, BRIDGE = 1, TUNNEL = 2, DRAWN = 3;
/** The two railway bridges over the Vistula have models of their own, with tracks on them. Their west and east ends, and the measured height of the rails. */
const MODELS = [[[52.260205, 21.00662, 23.38], [52.262193, 21.013263, 23.42]], [[52.237543, 21.034929, 22.27], [52.240662, 21.04113, 22.25]]].map((ends) => ends.map(([lat, lon, h]) => [...flat({ lat, lon }), h]));
const onModel = (p) => { for (const [a, b] of MODELS) { const [d, t] = segment(p, a, b); if (d < 11 && t > 0 && t < 1) return a[2] + (b[2] - a[2]) * t; } return null; };
const nodeAt = (p, id) => { if (id !== undefined && byId.has(id)) return byId.get(id); const n = nodes.push({ x: p[0], y: p[1], links: [] }) - 1; if (id !== undefined) byId.set(id, n); return n; };
for (const w of rails) {
  const t = w.tags, line = w.geometry.map(flat), how = (t.tunnel && t.tunnel !== "building_passage") || STATIONS.buried.includes(w.id) ? TUNNEL : t.bridge ? BRIDGE : OPEN, big = t.usage === "main" || t.usage === "branch";
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    if (max(abs(a[0]), abs(a[1])) > REACH && max(abs(b[0]), abs(b[1])) > REACH) continue;
    const n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / STEP));
    for (let k = 0, last = nodeAt(a, w.nodes[i]); k < n; k++) {
      const u = (k + 1) / n, next = k + 1 === n ? nodeAt(b, w.nodes[i + 1]) : nodeAt([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]), A = nodes[last], B = nodes[next], mid = onModel([(A.x + B.x) / 2, (A.y + B.y) / 2]);
      const l = { a: last, b: next, long: hypot(B.x - A.x, B.y - A.y), how: how === BRIDGE && mid !== null ? DRAWN : how, big, way: w.id, dir: t["railway:preferred_direction"], ref: t.ref, service: t.service };
      A.links.push(links.length); B.links.push(links.length); links.push(l); last = next;
    }
  }
}
// How high each point is: what the scan says beside bridges, a level line across them, and deep in tunnels.
const outside = [];
for (const n of nodes) {
  const own = n.links.map((l) => links[l].how), g = under(n.x, n.y), all = [];
  n.under = g; n.tunnel = own.every((h) => h === TUNNEL); n.bridge = own.some((h) => h === BRIDGE || h === DRAWN);
  const m = own.some((h) => h === DRAWN) ? onModel([n.x, n.y]) : null;
  if (m !== null) { n.goal = m; n.weight = 50; }
  else if (n.tunnel) { n.goal = g - 8; n.weight = 0.02; }
  else {
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = real(n.x + i, n.y + j); if (v !== null) all.push(v); }
    n.goal = all.length ? all.sort((p, q) => p - q)[all.length >> 1] - shift(n.x, n.y) : g + 0.3; n.weight = n.bridge ? 0 : all.length ? 1 : 0.2;
    if (!all.length) outside.push(n);
  }
  n.up = n.weight ? n.goal : g + 2;
}
const smooth = (times, stiff) => { for (let k = 0; k < times; k++) for (let i = 0; i < nodes.length; i++) { const n = nodes[k % 2 ? nodes.length - 1 - i : i]; let sum = n.goal * n.weight, all = n.weight; for (const l of n.links) { const { a, b, long } = links[l], o = nodes[a] === n ? nodes[b] : nodes[a], w = (stiff * STEP) / max(long, 1); sum += o.up * w; all += w; } n.up = sum / all; } };
smooth(500, 6);
console.log(`${rails.length} tracks, ${nodes.length} points, ${outside.length} without a survey`);

// 4. Cuttings: the ground is dug down to the tracks, 4 m finely, where it would bury them. Slopes rise 1 in 1.5.
const cell = (2 * H.half) / (H.across - 1), N = 8, BED = 5, DEEP = 0.9;
if (cutting) {
  if (H.cut) throw new Error("The cuttings are dug already.");
  let sum = 0; const coarse = H.steps.map((s) => (sum += s) / 10), have = finerOf(H, coarse), fresh = new Map();
  const deep = links.filter((l) => l.how === OPEN && (nodes[l.a].up + nodes[l.b].up) / 2 < (nodes[l.a].under + nodes[l.b].under) / 2 - DEEP), hash = new Map(), G = 40;
  // Shallow stretches between deep ones are dug too, so the floor doesn't jump.
  const keep = new Set(deep); for (let k = 0; k < 6; k++) for (const l of [...keep]) for (const n of [l.a, l.b]) for (const o of nodes[n].links) if (links[o].how === OPEN && (nodes[links[o].a].up + nodes[links[o].b].up) / 2 < (nodes[links[o].a].under + nodes[links[o].b].under) / 2 - 0.1) keep.add(links[o]);
  for (const l of keep) { const A = nodes[l.a], B = nodes[l.b]; for (let i = floor((min(A.x, B.x) - G) / G); i <= floor((max(A.x, B.x) + G) / G); i++) for (let j = floor((min(A.y, B.y) - G) / G); j <= floor((max(A.y, B.y) + G) / G); j++) { const k = `${i},${j}`; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(l); } }
  const dug = (x, y, g) => { let v = g; for (const l of hash.get(`${floor(x / G)},${floor(y / G)}`) ?? []) { const A = nodes[l.a], B = nodes[l.b], [d, t] = segment([x, y], [A.x, A.y], [B.x, B.y]); v = min(v, A.up + (B.up - A.up) * t - 0.7 + max(0, d - BED) / 1.5); } return v; };
  const want = new Set();
  for (const l of keep) { const A = nodes[l.a]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add((floor((A.x + H.half) / cell) + i) + (floor((H.half - A.y) / cell) + j) * H.across); }
  const at = (c, r, i, j) => [(c + i / N) * cell - H.half, H.half - (r + j / N) * cell];
  for (const k of want) { const c = k % H.across, r = floor(k / H.across); let most = 0; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const [x, y] = at(c, r, i, j), g = under(x, y); most = max(most, g - dug(x, y, g)); } if (most > 0.35) fresh.set(k, true); }
  const up = coarse.slice(), all = [...new Set([...have.keys(), ...fresh.keys()])].sort((p, q) => p - q);
  for (const k of fresh.keys()) for (const q of [k, k + 1, k + H.across, k + H.across + 1]) { const x = (q % H.across) * cell - H.half, y = H.half - floor(q / H.across) * cell; if ([q, q - 1, q - H.across, q - H.across - 1].every((s) => fresh.has(s) || have.has(s))) up[q] = round(dug(x, y, coarse[q]) * 10) / 10; }
  let before = 0, square = 0; const squares = [], steps = [];
  for (const k of all) { squares.push(k - square); square = k; const c = k % H.across, r = floor(k / H.across), old = have.get(k); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, y] = at(c, r, i, j), g = old ? old[j * (N + 1) + i] : under(x, y), v = i || j ? round((fresh.has(k) ? dug(x, y, g) : g) * 10) : round(up[k] * 10); steps.push(v - before); before = v; } }
  before = 0;
  scene.hills = { ...H, steps: up.map((v) => { const n = round(v * 10), s = n - before; before = n; return s; }), fine: { across: N, squares, steps } };
  writeFileSync(sceneFile, JSON.stringify(scene));
  console.log(`Dug ${keep.size} pieces of track into ${fresh.size} squares, ${all.length} finer squares in all. Run again without --cut.`);
  process.exit();
}

// 5. Where the ground still covers a track, the track comes up to it.
for (const n of nodes) if (!n.tunnel) { n.low = n.bridge ? -99 : max(n.under, ...[[2, 0], [-2, 0], [0, 2], [0, -2]].map(([i, j]) => under(n.x + i, n.y + j))) + 0.32; n.goal = max(n.up, n.low); n.weight = n.weight > 40 ? 50 : 1; } else { n.goal = n.up; n.weight = 1; }
smooth(12, 1.5);
for (const n of nodes) if (!n.tunnel) n.up = max(n.up, n.low);

// 6. The tracks in long pieces, with only the points that matter.
const thin = (line, off) => { if (line.length < 3) return line; const [a, b] = [line[0], line.at(-1)], long = hypot(b.x - a.x, b.y - a.y); let most = 0, which = 0; for (let i = 1; i + 1 < line.length; i++) { const p = line[i], [d, t] = long < 0.01 ? [hypot(p.x - a.x, p.y - a.y), 0] : segment([p.x, p.y], [a.x, a.y], [b.x, b.y]), e = max(d, abs(p.up - a.up - (b.up - a.up) * t) * 0.7); if (e > most) { most = e; which = i; } } return most <= off ? [a, b] : [...thin(line.slice(0, which + 1), off).slice(0, -1), ...thin(line.slice(which), off)]; };
const kindOf = (l) => (l.how === BRIDGE ? 2 : l.big ? 0 : 1), used = new Set(), tracks = [];
const packed = (line) => { let last = [0, 0, 0]; return line.flatMap((p) => { const v = [round(p.x * 10), round(p.y * 10), round(p.up * 10)], d = v.map((q, i) => q - last[i]); last = v; return d; }); };
for (let i = 0; i < links.length; i++) {
  if (used.has(i) || links[i].how === TUNNEL || links[i].how === DRAWN) continue;
  used.add(i);
  const kind = kindOf(links[i]), grow = (from, to) => { const out = [from, to]; for (;;) { const n = nodes[out.at(-1)], p = nodes[out.at(-2)]; let best = -1, straight = 0.97, next; for (const l of n.links) { if (used.has(l) || links[l].how === TUNNEL || links[l].how === DRAWN || kindOf(links[l]) !== kind) continue; const o = links[l].a === out.at(-1) ? links[l].b : links[l].a, q = nodes[o], k = ((n.x - p.x) * (q.x - n.x) + (n.y - p.y) * (q.y - n.y)) / (hypot(n.x - p.x, n.y - p.y) * hypot(q.x - n.x, q.y - n.y) || 1); if (k > straight) { straight = k; best = l; next = o; } } if (best < 0) return out; used.add(best); out.push(next); } };
  const ahead = grow(links[i].a, links[i].b), back = grow(links[i].b, links[i].a), line = [...back.slice(2).reverse(), ...ahead].map((n) => nodes[n]);
  tracks.push([kind, ...packed(thin(line, 0.12))]);
}

// 7. Platforms beside open tracks.
const near = new Map(); links.forEach((l) => { if (l.how === TUNNEL) return; const A = nodes[l.a], k = `${floor(A.x / 40)},${floor(A.y / 40)}`; if (!near.has(k)) near.set(k, []); near.get(k).push(l); });
const nearest = (x, y) => { let best = [Infinity, 0]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of near.get(`${floor(x / 40) + i},${floor(y / 40) + j}`) ?? []) { const A = nodes[l.a], B = nodes[l.b], [d, t] = segment([x, y], [A.x, A.y], [B.x, B.y]); if (d < best[0]) best = [d, A.up + (B.up - A.up) * t]; } return best; };
const inside = (p, [x, y]) => { let is = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) is = !is; return is; };
/** The closed outlines of an element. Its outline may come in several pieces that share end points. */
function outlines(e) {
  const same = (a, b) => abs(a.lat - b.lat) + abs(a.lon - b.lon) < 1e-7, parts = e.type === "way" ? [[...e.geometry]] : (e.members ?? []).filter((m) => m.role !== "inner" && m.geometry).map((m) => [...m.geometry]), done = [];
  while (parts.length) {
    let ring = parts.pop();
    for (let more = true; more && !same(ring[0], ring.at(-1)); ) { more = false; for (let i = 0; i < parts.length; i++) { const p = same(parts[i][0], ring.at(-1)) ? parts[i] : same(parts[i].at(-1), ring.at(-1)) ? parts[i].reverse() : null; if (p) { ring = ring.concat(p.slice(1)); parts.splice(i, 1); more = true; break; } } }
    if (ring.length > 3 && same(ring[0], ring.at(-1))) done.push(ring.slice(0, -1).map(flat));
  }
  return done.filter((p) => p.every(([x, y]) => max(abs(x), abs(y)) <= REACH));
}
const platforms = [], shapes = [];
for (const e of data) {
  const t = e.tags ?? {}; if (t.railway !== "platform" && t.public_transport !== "platform" || Number(t.layer) < 0 || t.location === "underground" || t.bus === "yes" || t.tram === "yes" || t.subway === "yes") continue;
  for (const p of outlines(e)) {
    const by = p.map(([x, y]) => nearest(x, y)), close = by.filter(([d]) => d < 4); if (close.length < 2 || close.length < p.length * 0.3) continue;
    // Corners away from a track take the height of the closest corner beside one.
    const ups = p.map(([x, y], i) => (by[i][0] < 6 ? by[i][1] : p.map(([a, b], j) => [by[j][0] < 6 ? hypot(a - x, b - y) : Infinity, by[j][1]]).sort((q, r) => q[0] - r[0])[0][1]));
    platforms.push(packed(p.map(([x, y], i) => ({ x, y, up: ups[i] + 0.76 })))); shapes.push(p);
  }
}
// Roofs over the platforms. A roof that also covers a track needs a drawing of its own.
const roofs = [];
for (const e of data) {
  if (e.tags?.building !== "roof" || STATIONS.drawn.includes(e.id)) continue;
  for (const p of outlines(e)) {
    const middle = [0, 1].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length), on = [...p, middle].filter((q) => shapes.some((s) => inside(s, q))).length, area = abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
    if (area < 30 || on < 2 && !(p.length < 9 && area > 60 && nearest(...middle)[0] < 8) || nearest(...middle)[0] < 1.6) continue;
    const up = max(...p.map((q) => nearest(...q)).filter(([d]) => d < 12).map(([, up]) => up)); if (up === -Infinity) continue;
    roofs.push(packed(p.map(([x, y]) => ({ x, y, up: up + 4.6 }))));
  }
}
// Posts for the wires, 60 m apart on the main tracks, on a side where no other track is close.
const masts = [], held = new Set();
for (const track of tracks.filter(([kind]) => kind !== 1)) {
  const line = []; for (let i = 1, at = [0, 0, 0]; i < track.length; i += 3) { at = at.map((v, j) => v + track[i + j]); line.push(at.map((v) => v / 10)); }
  let next = 20, gone = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], long = hypot(b[0] - a[0], b[1] - a[1]);
    for (; next < gone + long; next += 60) {
      const t = (next - gone) / long, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = (b[0] - a[0]) / long, dy = (b[1] - a[1]) / long;
      const free = (k) => { const p = [x + dy * k * 3, y - dx * k * 3], key = p.map((v) => floor(v / 5)).join(); if (held.has(key) || shapes.some((r) => abs(r[0][0] - p[0]) < 500 && abs(r[0][1] - p[1]) < 500 && inside(r, p))) return false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of near.get(`${floor(p[0] / 40) + i},${floor(p[1] / 40) + j}`) ?? []) if (segment(p, [nodes[l.a].x, nodes[l.a].y], [nodes[l.b].x, nodes[l.b].y])[0] < 2.4) return false; held.add(key); return true; };
      const side = [1, -1].find(free); if (side) masts.push([round(x * 10), round(y * 10), round((a[2] + (b[2] - a[2]) * t) * 10), round((Math.atan2(dy * side, dx * side) * 180) / Math.PI)]);
    }
    gone += long;
  }
}
// 8. The trains' ways through the net. Each keeps to its side, by the direction the map gives for a track.
const wayLinks = new Map(); links.forEach((l, i) => { if (!wayLinks.has(l.way)) wayLinks.set(l.way, []); wayLinks.get(l.way).push(i); });
/** The main tracks at a station. */
const beside = (name) => { const [x, y, far = 150] = STATIONS.stations[name]; return new Set(links.flatMap((l, i) => (l.big && hypot(nodes[l.a].x - x, nodes[l.a].y - y) < far ? [i] : []))); };
/** The way from the map's edge on one track to the end of another, through others in between. Trains can't turn sharply. */
function path(from, to, stations) {
  const beyond = (n) => n.links.length === 1 || max(abs(n.x), abs(n.y)) > REACH, last = new Set(wayLinks.get(to)), best = new Set(), queue = [];
  const cost = (l, forward) => l.long * (l.big ? 1 : 5) * (l.dir && l.dir !== "both" && (l.dir === "forward") !== forward ? 12 : 1);
  const push = (s) => { let i = queue.push(s) - 1; while (i) { const p = (i - 1) >> 1; if (queue[p].cost <= s.cost) break; queue[i] = queue[p]; i = p; } queue[i] = s; };
  const pop = () => { const top = queue[0], s = queue.pop(); if (queue.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= queue.length) break; if (c + 1 < queue.length && queue[c + 1].cost < queue[c].cost) c++; if (queue[c].cost >= s.cost) break; queue[i] = queue[c]; i = c; } queue[i] = s; } return top; };
  for (const i of wayLinks.get(from)) for (const forward of [true, false]) if (beyond(nodes[forward ? links[i].a : links[i].b])) push({ i, forward, stage: 0, cost: 0, before: null });
  while (queue.length) {
    const s = pop(), { i, forward } = s, stage = stations[s.stage]?.has(i) ? s.stage + 1 : s.stage, key = (i * 2 + (forward ? 1 : 0)) * 32 + stage, l = links[i], n = forward ? l.b : l.a, here = nodes[n], was = nodes[forward ? l.a : l.b];
    if (best.has(key)) continue; best.add(key);
    if (stage === stations.length && last.has(i) && beyond(here)) {
      const out = []; for (let q = s; q; q = q.before) out.push(q); out.reverse();
      return { list: [out[0].forward ? links[out[0].i].a : links[out[0].i].b, ...out.map((q) => (q.forward ? links[q.i].b : links[q.i].a))], links: out.map((q) => q.i) };
    }
    for (const o of here.links) {
      if (o === i) continue;
      const next = links[o], on = next.a === n, q = nodes[on ? next.b : next.a], straight = ((here.x - was.x) * (q.x - here.x) + (here.y - was.y) * (q.y - here.y)) / (hypot(here.x - was.x, here.y - was.y) * hypot(q.x - here.x, q.y - here.y) || 1);
      if (straight > 0.9) push({ i: o, forward: on, stage, cost: s.cost + cost(next, on) + (next.way !== l.way && next.service === "crossover" ? 60 : 0), before: s });
    }
  }
  throw new Error(`No way from ${from} to ${to}`);
}
const routes = STATIONS.routes.map((r) => {
  const { list, links: along } = path(r.from, r.to, r.stops.map(([name]) => beside(name))), points = list.map((n) => nodes[n]), at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = at.at(-1), stops = r.stops.map(([name, wait]) => { const [x, y] = STATIONS.stations[name]; let best = Infinity, s = 0; points.forEach((p, i) => { const d = hypot(p.x - x, p.y - y); if (d < best) { best = d; s = at[i]; } }); if (best > 260) throw new Error(`${r.name} passes ${name} at ${round(best)} m`); return [s, wait, name]; });
  const hid = []; along.forEach((l, i) => { if (links[l].how !== TUNNEL) return; if (hid.length && at[i] - hid.at(-1)[1] < 1) hid.at(-1)[1] = at[i + 1]; else hid.push([at[i], at[i + 1]]); });
  if (stops.some(([s], i) => i && s <= stops[i - 1][0])) throw new Error(`${r.name}: stops out of order`);
  console.log(`${r.name}: ${round(total)} m, ${along.filter((l) => !links[l].big).length} pieces off the main tracks, hidden ${hid.map((h) => h.map(round).join("-"))}, stops ${stops.map(([s, , n]) => `${n} ${round(s)}`).join(", ")}`);
  return { ...r, list, points, at, total, stops, hid, long: total };
});

// 9. A timetable that repeats, in which no two trains meet on one track.
const { timeline } = await import("../../../packages/opencities/src/engine/timetable.ts");
const TICK = 2, GAP = 0.6, taken = new Set(), trips = [];
const lengthOf = (train) => STATIONS.trains[train].cars.reduce((s, c) => s + STATIONS.cars[c.replace(/^-/, "")].long + GAP, 0);
let left = 0;
for (const r of routes) for (const [train, wish] of r.trains) {
  const time = timeline(r, lengthOf(train), STATIONS.trains[train].speed), long = lengthOf(train), marks = [], slots = PERIOD / TICK;
  for (let t = 0; t < time.total; t += TICK) { const head = time.at(t); r.at.forEach((s, i) => { if (s < head + 60 && s > head - long - 25) marks.push([t / TICK, r.list[i]]); }); }
  let found = -1;
  const start = wish === "after" ? round(left / TICK) % slots : round(wish / TICK);
  for (let k = 0; k < (wish === "after" ? 1 : slots) && found < 0; k++) { const phase = (start + k) % slots; if (!marks.some(([t, n]) => taken.has(((t + phase) % slots) * 1e6 + n))) found = phase; }
  if (wish === "after") found = start;
  if (found < 0) { console.log(`No room for ${train} on ${r.name}`); continue; }
  for (const [t, n] of marks) taken.add(((t + found) % slots) * 1e6 + n);
  left = found * TICK + time.total;
  trips.push([routes.indexOf(r), train, wish === "after" ? left - time.total : found * TICK]);
  console.log(`${r.name}: ${train} at ${found * TICK} s, ${round(time.total)} s on the way`);
}
const out = {
  period: PERIOD, cars: STATIONS.cars, trains: STATIONS.trains, tracks, platforms, roofs, masts: masts.sort((a, b) => a[0] - b[0]).flatMap((m, i, all) => [...m.slice(0, 3).map((v, j) => v - (all[i - 1]?.[j] ?? 0)), m[3]]),
  routes: routes.map((r) => ({ name: r.name, speed: r.speed, starts: r.starts, ends: r.ends, long: round(r.total * 10) / 10, line: packed(thin(r.points, 0.06)), stops: r.stops.map(([s, w]) => [round(s), w]), hidden: r.hid.map((h) => h.map(round)) })),
  trips,
};
writeFileSync(`${FOLDER}rails.json`, `${JSON.stringify(out)}\n`);
console.log(`${tracks.length} tracks with ${tracks.reduce((s, t) => s + (t.length - 1) / 3, 0)} points, ${platforms.length} platforms, ${roofs.length} roofs, ${masts.length} masts, ${trips.length} trains, ${round(JSON.stringify(out).length / 1000)} kB`);
