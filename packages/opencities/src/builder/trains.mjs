// Lays the railways of a place and runs its real lines on them, for `rails.json`. The tracks, platforms, lines, colors, directions and stops are OpenStreetMap's.
// How high a bridge or a viaduct is, what the trains look like, and how often most of them run are estimates. The map's own files stay as they are.
// Trams are left out, because their tracks lie in the street with the cars.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { groundOf } from "../engine/hills.ts";
import { systemOf } from "../engine/rail-kinds.mjs";
import { timeline } from "../engine/timetable.ts";
import { caltrain } from "./caltrain.mjs";
import { afloat, dig, sink, treesBeside } from "./cuttings.mjs";
import { readExtract } from "./extract.mjs";
import { inside, insideOf, METERS, project } from "./geo.mjs";
import { carrierOf } from "./models.mjs";
import { mtr } from "./mtr.mjs";
import { overpass, RECENT } from "./net.mjs";
import { nycSubway } from "./nyc-subway.mjs";
import { ON_ROAD, seatRails, UNDER } from "./seat.mjs";
import { matchPlatformNames, platformName, stopAreaNames } from "./platform-names.mjs";
import { railEquipment } from "./rail-equipment.mjs";
import { rollingStockIn, viaductsIn } from "./records.mjs";
import { level } from "./track-levels.mjs";
import { clearBlocks, layViaducts, onMap } from "./viaducts.mjs";

const { max, min, abs, round, hypot, floor, ceil } = Math;
const STOP_AREAS = 'relation["public_transport"="stop_area"]';
/** Tracks, lines and stop areas, stops, platforms, road bridges and trackside equipment. */
export const ASKED = [
  ['way["railway"~"^(rail|light_rail|subway|narrow_gauge)$"]'],
  ['relation["route"~"^(train|subway|light_rail)$"]', STOP_AREAS],
  ['node["railway"~"^(stop|station|halt)$"]', 'node["public_transport"="stop_position"]'],
  ['way["railway"="platform"]', 'relation["railway"="platform"]', 'way["public_transport"="platform"]["train"="yes"]', 'way["public_transport"="platform"]["subway"="yes"]'],
  ['way["highway"]["bridge"]'],
  ['node["railway"~"^(buffer_stop|signal|level_crossing)$"]'],
];
/** Meters between two points of the net of tracks, and the side of a square in the lists of what is near. */
const STEP = 12, CELL = 24;
/** From a road up to the rails on a bridge over it, from rails to a road over them, and from a street to the rails of a viaduct. */
const OVER = 6, VIADUCT = 7;
/** The same over a road where a survey says how high both ends of a bridge are, and over water. `SHORT` is how long a short bridge is at most, and `DROP` how far the ground lies under tracks that need one. */
const CAR = 4.4, LEAST = 2.8, SHORT = 220, DROP = 2.6;
/** From the ground over a tunnel's mouth down to its tracks, where a bridge goes into a hillside. */
const INTO = 5;
/** Ground that rises this much within 12 m of a tunnel's mouth is its wall, and not a slope that the tracks lie on. */
const STEP_UP = 0.8, BESIDE = 0.5;
/** Tracks on the ground whose beds differ more than this have a wall between them, so they stay at two heights. */
const WALLED = 2.5;
/** Meters of climb for each meter of track. */
const CLIMB = 0.03;
/** Where the map's ground is steeper than any railway, a bank up to this high evens it out. */
const STEEPEST = 0.045, BANK = 12;
/** From the middle of a track to the edge of a platform, so a train has room on a bend too. */
const ROOM = 1.7;
/** Tracks this close lie on one bed, two on each side of a platform and two bridges of one railway a little farther apart. A track that lies this much lower than its neighbor is on another level. */
const BED = 6.4, FLANK = 24, TWIN = 26, SPLIT = 4.6, EASE = 47;
/** Two heights farther apart than this, with none between them, are two levels of a station. */
const STOREY = 2.5;
/** Light rail climbs like a tram. */
const TRAM = 0.09;
/** A rack railway climbs a mountain on a toothed rail, so it lies on slopes that others need a bank for. The Snowdon Mountain Railway climbs 1 in 5.5, and the map's coarser ground is a little steeper here and there. */
const RACK = 0.25;
/** How a track is drawn, as in `engine/rails.ts`: with wires or without, on a bridge, on a bridge that needs no posts of its own, and in the paving of a street. */
const WIRED = 0, PLAIN = 1, BRIDGE = 2, BARE = 3, SPAN = 4, BARE_SPAN = 5, PAVED = 7;
/** A shorter piece of light rail doesn't change between a bed of its own and the street, in meters: one between two pieces in the street lies in it too, and one that a street only crosses keeps its bed. */
const STAY = 250, CROSSED = 40;
/** The longest stretch under streets that is drawn as open track, from mouth to mouth in meters, and how much higher the ground over it may be. */
const COVERED = 200, HILL = 3;
/** Seconds after which the timetable repeats, if a place has lines, and between two looks at where every train is. */
export const PERIOD = 1200;
const TICK = 2, GAP = 0.6;
/** Which trains run on a kind of line: how many cars, how fast in meters a second, how long they wait at a stop, and how many seconds lie between two of them when the map doesn't say. */
const KINDS = {
  metro: { cars: ["cab", "mid", "mid", "mid", "mid", "-cab"], long: [18, 18], nose: 0.9, speed: 17, wait: 20, every: 300 },
  light: { cars: ["cab", "mid", "-cab"], long: [15, 13], nose: 1.4, speed: 15, wait: 20, every: 400 },
  local: { cars: ["cab", "mid", "mid", "mid", "mid", "-cab"], long: [23, 22], nose: 1.8, speed: 24, wait: 35, every: 600 },
  far: { cars: ["cab", "mid", "mid", "mid", "mid", "mid", "mid", "-cab"], long: [26, 25], nose: 6, speed: 28, wait: 60, every: 1200 },
  /** Behind a locomotive, where there are no wires. */
  hauled: { cars: ["loco", "mid", "mid", "mid", "mid", "-cab"], long: [25, 25], nose: 0.9, speed: 22, wait: 40, every: 600 },
  /** Where the map has a railway but no line on it, and no station. */
  freight: { cars: ["loco", "loco", ...Array(18).fill("wagon")], long: [15, 15], nose: 0.9, speed: 13, wait: 0, every: 1200 },
};
/** No more cars than this are moved at once, and no more looks, because each is drawn on its own. */
const MOST_CARS = 900, MOST_LOOKS = 14;

const yes = (v) => Boolean(v) && v !== "no";
const push = (map, k, v) => { const l = map.get(k); if (l) l.push(v); else map.set(k, [v]); };
/** How far a point is from a line between two others, and how far along the closest spot is, from 0 to 1. */
const toLine = (x, y, a, b, c, d) => { const u = c - a, v = d - b, t = max(0, min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return [hypot(x - a - u * t, y - b - v * t), t]; };
/** Where two lines cross, as the shares of both, or null. */
const cross = (a, b, c, d, e, f, g, h) => { const ux = c - a, uy = d - b, vx = g - e, vy = h - f, k = ux * vy - uy * vx; if (abs(k) < 1e-9) return null; const s = ((e - a) * vy - (f - b) * vx) / k, t = ((e - a) * uy - (f - b) * ux) / k; return s >= 0 && s <= 1 && t >= 0 && t <= 1 ? [s, t] : null; };
/** Whether two lines run the same way or the opposite one, within about 20 degrees. */
const along = (ax, ay, bx, by) => abs(ax * bx + ay * by) > 0.94 * hypot(ax, ay) * hypot(bx, by);

const NAMED = { red: "#c8102e", darkred: "#8b0000", crimson: "#dc143c", maroon: "#800000", orange: "#f39200", darkorange: "#ff8c00", yellow: "#ffd400", gold: "#ffd700", green: "#00843d", darkgreen: "#006400", lime: "#a4c639", limegreen: "#32cd32", teal: "#008080", cyan: "#00a9ce", turquoise: "#40e0d0", blue: "#0057b8", darkblue: "#00308f", mediumblue: "#0000cd", lightblue: "#6cace4", skyblue: "#6cace4", deepskyblue: "#00bfff", navy: "#1b2a55", purple: "#702f8a", violet: "#8a4fa3", magenta: "#d0006f", pink: "#e892b6", brown: "#7b4b2a", sienna: "#a0522d", black: "#222222", grey: "#7f8488", gray: "#7f8488", silver: "#b4b9bc", white: "#eef0f0" };
/** A line's color as #rrggbb, or null when the map has none that can be read. */
export const colorOf = (c) => { const v = String(c ?? "").trim().toLowerCase().replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3").replace(/^([0-9a-f]{6})$/, "#$1"); return /^#[0-9a-f]{6}$/.test(v) ? v : NAMED[v] ?? null; };
/** Seconds between two trains, from "10", "00:10", "4-6" or "10;20" in the map, or null. */
export const intervalOf = (t) => { const v = String(t.interval ?? "").split(/[;,-]/)[0].trim(), m = v.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/), n = m ? m[1] * 60 + Number(m[2]) : /^\d{1,3}$/.test(v) ? Number(v) : 0; return n > 0 ? n * 60 : null; };
/** Meters per second, from a speed limit such as "80" or "50 mph". */
const speedOf = (v) => { const n = Number.parseFloat(v); return n > 0 ? n / (/mph/.test(v) ? 2.237 : 3.6) : null; };

/** Leaves out the points of a line that lie within `off` meters of it. Heights count a little less. */
export function thin(line, off) {
  const keep = new Uint8Array(line.length), stack = [[0, line.length - 1]];
  keep[0] = keep[line.length - 1] = 1;
  while (stack.length) {
    const [i, j] = stack.pop(), a = line[i], b = line[j], round = hypot(b.x - a.x, b.y - a.y) < 0.01;
    let most = off, at = 0;
    for (let k = i + 1; k < j; k++) { const p = line[k], [d, t] = round ? [hypot(p.x - a.x, p.y - a.y), 0] : toLine(p.x, p.y, a.x, a.y, b.x, b.y), e = max(d, abs(p.up - a.up - (b.up - a.up) * t) * 0.7); if (e > most) { most = e; at = k; } }
    if (at) { keep[at] = 1; stack.push([i, at], [at, j]); }
  }
  return line.filter((_, i) => keep[i]);
}
/** A line as the changes from point to point, in decimeters. */
export const packed = (line) => { let last = [0, 0, 0]; return line.flatMap((p) => { const v = [round(p.x * 10), round(p.y * 10), round(p.up * 10)], d = v.map((q, i) => q - last[i]); last = v; return d; }); };

/** The tracks as a net of points at most 12 m apart. Tracks meet at the points they share on the map, and end a little past the edge. */
export function netOf(ways, flat, reach) {
  const nodes = [], links = [], byId = new Map(), parts = new Map();
  const nodeAt = ([x, y], id) => { if (id !== undefined && byId.has(id)) return byId.get(id); const n = nodes.push({ x, y, links: [], edge: max(abs(x), abs(y)) > reach, id }) - 1; if (id !== undefined) byId.set(id, n); return n; };
  for (const w of ways) {
    const t = w.tags, layer = Number.parseInt(t.layer ?? "", 10) || 0, line = (w.geometry ?? []).map((p) => p && flat(p));
    const tunnel = (yes(t.tunnel) && t.tunnel !== "building_passage") || t.location === "underground" || (layer < 0 && yes(t.covered)), bridge = !tunnel && yes(t.bridge);
    const about = { way: w.id, kind: t.railway, tunnel, bridge, layer: bridge ? max(1, layer) : layer, big: !t.service, wired: /contact_line|^yes$/.test(t.electrified ?? ""), known: Boolean(t.electrified), dir: t["railway:preferred_direction"], embedded: yes(t.embedded), tags: t, speed: speedOf(t.maxspeed) ?? (t.usage === "tourism" ? 9 : null), usage: t.usage, rack: yes(t.rack) };
    let part = null;
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i], b = line[i + 1];
      if (!a || !b || [0, 1].some((k) => min(a[k], b[k]) > reach || max(a[k], b[k]) < -reach)) { part = null; continue; }
      const long = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, ceil(long / STEP));
      // A long piece may start far outside, so only what is needed of it is kept.
      for (let k = 0; k < n; k++) {
        const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], out = (p) => max(abs(p[0]), abs(p[1])) > reach, [p, q] = [at(k / n), at((k + 1) / n)];
        if (out(p) && out(q)) { part = null; continue; }
        const from = k ? part?.at(-1) ?? nodeAt(p) : nodeAt(a, w.nodes?.[i] ?? `${w.id}/${i}`), to = k + 1 === n ? nodeAt(b, w.nodes?.[i + 1] ?? `${w.id}/${i + 1}`) : nodeAt(q);
        if (from === to) continue;
        if (!part) push(parts, w.id, (part = [from]));
        const l = { a: from, b: to, long: hypot(nodes[to].x - nodes[from].x, nodes[to].y - nodes[from].y), ...about };
        nodes[from].links.push(links.length); nodes[to].links.push(links.length); links.push(l); part.push(to);
      }
    }
  }
  // The map calls many a street over the tracks a tunnel. One that short is drawn as if the street crossed them.
  const seen = new Set();
  links.forEach((l) => {
    if (!l.tunnel || seen.has(l)) return;
    const group = [l]; let long = 0, open = 0; seen.add(l);
    for (const k of group) { long += k.long; for (const n of [k.a, k.b]) for (const i of nodes[n].links) { const o = links[i]; if (!o.tunnel) open++; else if (!seen.has(o)) { seen.add(o); group.push(o); } } }
    if (long < 100 && open > 1) for (const k of group) { k.tunnel = false; k.passed = k.short = true; }
  });
  return { nodes, links, parts };
}

/** Everything that `near` can find again by where it is. */
class Squares {
  map = new Map();
  add(x0, y0, x1, y1, v) { for (let i = floor(min(x0, x1) / CELL); i <= floor(max(x0, x1) / CELL); i++) for (let j = floor(min(y0, y1) / CELL); j <= floor(max(y0, y1) / CELL); j++) push(this.map, i * 1e5 + j, v); }
  *near(x0, y0, x1 = x0, y1 = y0, off = 0) { const seen = new Set(); for (let i = floor((min(x0, x1) - off) / CELL); i <= floor((max(x0, x1) + off) / CELL); i++) for (let j = floor((min(y0, y1) - off) / CELL); j <= floor((max(y0, y1) + off) / CELL); j++) for (const v of this.map.get(i * 1e5 + j) ?? []) if (!seen.has(v)) { seen.add(v); yield v; } }
}
/** The roads a scene draws, as short pieces with their heights. Roads on the ground have none. Cables of bridges are drawn as very narrow roads, and are left out. */
function roadsOf(scene) {
  const all = new Squares();
  const add = (line, size, raised) => { const [width] = line; for (let i = 1; i + size * 2 <= line.length; i += size) { const [a, b, c, d] = [line[i], line[i + 1], line[i + size], line[i + size + 1]].map((v) => v / 2); all.add(a, b, c, d, { a, b, c, d, width, ...(raised && { up: line[i + 2] / 2, to: line[i + 5] / 2 }) }); } };
  for (const r of scene.roads) add(r, 2, false);
  for (const r of scene.decks ?? []) if (r[0] > 3) add(r, 3, true);
  return all;
}

/** Works out how high every point of the net is. Bridges clear what the scene draws under them, long ones stay up between, and no track climbs faster than a train can. */
export function raise({ nodes, links }, { ground, roads, bridges, wet, measured, beds, modeled = () => false, platforms = [] }) {
  // With a survey of the bare ground, a bridge only has to leave room for a car under it: its ends are known, so it is about as high as the real one.
  const over = beds ? CAR : OVER;
  const level = (l) => (l.tunnel ? -9 : l.layer), need = new Float64Array(nodes.length).fill(-Infinity), cap = new Float64Array(nodes.length).fill(Infinity), most = new Map(), placed = new Set(), pairs = [], beside = new Map(), lower = new Set();
  // Where ramps lie side by side, the road nearest to a track is the one that shares its bridge.
  const share = (n, up, off, below) => { if (off > (beside.get(n) ?? Infinity) - 0.01) return; beside.set(n, off); most.set(n, up); if (below) lower.add(n); else lower.delete(n); };
  for (const n of nodes) {
    n.under = ground(n.x, n.y);
    // Ground that rises more than `BESIDE` within 2 m is a wall beside the tracks.
    n.low = min(n.under + BESIDE, max(n.under, ground(n.x + 2, n.y), ground(n.x - 2, n.y), ground(n.x, n.y + 2), ground(n.x, n.y - 2))) + 0.32;
    n.tunnel = n.links.every((l) => links[l].tunnel); n.bridge = n.links.some((l) => links[l].bridge) && !n.links.some((l) => links[l].tunnel); n.inner = n.links.every((l) => links[l].bridge);
    // The tracks at a tunnel's mouth lie as low as the open ground in front of it.
    if (!n.tunnel && !n.bridge && n.links.some((l) => links[l].tunnel)) { const v = before(n, { nodes, links }, ground); if (n.low > v + STEP_UP) { n.under = min(n.under, v); n.low = v + 0.32; } }
    n.up = n.low;
  }
  const lift = (l, v) => { for (const n of [l.a, l.b]) need[n] = max(need[n], v); };
  // What a bridge crosses, and roads that share one with the tracks. A place that raises its railway bridges with its roads has them there too, narrower than any road.
  const own = (r, A, B) => r.up !== undefined && r.width < 4 && along(B.x - A.x, B.y - A.y, r.c - r.a, r.d - r.b);
  const tracks = new Squares();
  links.forEach((l, i) => { if (!l.tunnel) { const A = nodes[l.a], B = nodes[l.b]; tracks.add(A.x, A.y, B.x, B.y, i); } });
  const press = (l, v) => { for (const n of [l.a, l.b]) cap[n] = min(cap[n], max(v, nodes[n].low)); };
  links.forEach((l, i) => {
    if (l.tunnel) return;
    // Tracks on the ground stay under the bridges over them.
    if (!l.bridge) { const A = nodes[l.a], B = nodes[l.b]; for (const r of roads.near(A.x, A.y, B.x, B.y)) { const c = r.up === undefined || own(r, A, B) ? null : cross(A.x, A.y, B.x, B.y, r.a, r.b, r.c, r.d); if (c) press(l, r.up + (r.to - r.up) * c[1] - UNDER); } return; }
    const A = nodes[l.a], B = nodes[l.b], mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    for (const r of roads.near(A.x, A.y, B.x, B.y, 8)) {
      if (beds && own(r, A, B)) continue;
      const up = r.up === undefined ? null : r.up, t = up === null ? null : toLine(mx, my, r.a, r.b, r.c, r.d), here = up === null ? 0 : r.up + (r.to - r.up) * t[1];
      if (up !== null && t[0] < r.width / 2 + 1 && along(B.x - A.x, B.y - A.y, r.c - r.a, r.d - r.b) && (own(r, A, B) || here > max(A.under, B.under) + 3)) {
        // One bridge for both. The map says when the tracks are on the lower deck.
        const layer = layerOf(bridges, mx, my, B.x - A.x, B.y - A.y);
        if (own(r, A, B) || layer === null || layer <= l.layer) { l.shared = true; for (const n of [l.a, l.b]) { share(n, here + ON_ROAD, own(r, A, B) ? -1 : t[0]); if (own(r, A, B)) placed.add(n); } } else for (const n of [l.a, l.b]) share(n, max(nodes[n].low, here - UNDER), t[0], true);
        continue;
      }
      const c = own(r, A, B) ? null : cross(A.x, A.y, B.x, B.y, r.a, r.b, r.c, r.d); if (!c) continue;
      const layer = layerOf(bridges, A.x + (B.x - A.x) * c[0], A.y + (B.y - A.y) * c[0], r.c - r.a, r.d - r.b);
      if (layer !== null && layer > l.layer) { if (r.up !== undefined) press(l, r.up + (r.to - r.up) * c[1] - UNDER); continue; }
      l.over = true;
      lift(l, (r.up === undefined ? ground(A.x + (B.x - A.x) * c[0], A.y + (B.y - A.y) * c[0]) : r.up + (r.to - r.up) * c[1]) + over);
    }
    for (const j of tracks.near(A.x, A.y, B.x, B.y)) {
      const o = links[j]; if (j === i || o.a === l.a || o.a === l.b || o.b === l.a || o.b === l.b || level(o) >= level(l)) continue;
      const P = nodes[o.a], Q = nodes[o.b], c = cross(A.x, A.y, B.x, B.y, P.x, P.y, Q.x, Q.y); if (c) { l.over = true; pairs.push([l, o]); }
    }
  });
  /** Whether a platform lies within 5 m of a spot. */
  const reaches = (ring, x, y) => ring.some(([a, b], i) => { const [c, d] = ring[(i + 1) % ring.length]; return toLine(x, y, a, b, c, d)[0] < 5; });
  const steepestOf = (l) => (l.rack ? RACK : l.kind === "light_rail" ? TRAM : STEEPEST);
  // Where the tracks go from one road's bridge onto another's, the two heights can differ by meters in one step. They meet halfway, no steeper than a train can climb. Tracks on a lower deck stay at least as far under the road as they are.
  const steps = links.filter((l) => l.bridge && [l.a, l.b].every((n) => most.has(n) && !placed.has(n)) && !(beds && lower.has(l.a) && lower.has(l.b)));
  for (let k = 0; k < 3000; k++) { let moved = false; for (const l of steps) { const a = most.get(l.a), b = most.get(l.b), over = abs(a - b) - steepestOf(l) * l.long; if (over < 0.01) continue; const way = a > b ? 1 : -1, own = lower.has(l.a) && lower.has(l.b) ? (a > b ? 1 : 0) : lower.has(l.a) ? 0 : lower.has(l.b) ? 1 : 0.5; most.set(l.a, max(nodes[l.a].low, a - over * own * way)); most.set(l.b, max(nodes[l.b].low, b + over * (1 - own) * way)); moved = true; } if (!moved) break; }
  if (measured) for (const [n, up] of scanned({ nodes, links }, measured)) most.set(n, up);
  if (beds) {
    const own = surveyed({ nodes, links }, beds); for (const [n, up] of own) { most.set(n, up); lower.delete(n); placed.delete(n); nodes[n].low = nodes[n].up = up; }
    // Where the ground drops away under the tracks, as over a street that the map calls a tunnel, they lie on a bridge.
    for (const l of links) if (!l.tunnel && !l.bridge && own.has(l.a) && own.has(l.b)) { const A = nodes[l.a], B = nodes[l.b], up = (own.get(l.a) + own.get(l.b)) / 2, v = beds((A.x + B.x) / 2, (A.y + B.y) / 2); if (v !== null && v < up - DROP) l.bridge = l.shared = true; }
    // A road's bridge that only runs beside a short one of the tracks can be much higher. The two ends decide then.
    const seen = new Set(); for (const first of links) if (first.bridge && !seen.has(first)) {
      const group = [first], at = new Set(); let long = 0; seen.add(first); for (const l of group) { long += l.long; for (const n of [l.a, l.b]) { at.add(n); if (!own.has(n)) for (const i of nodes[n].links) if (links[i].bridge && !seen.has(links[i])) { seen.add(links[i]); group.push(links[i]); } } }
      const ends = [...at].filter((n) => own.has(n)).map((n) => own.get(n)), top = max(...ends); if (long > SHORT || !ends.length) continue;
      if ([...at].some((n) => !own.has(n) && most.get(n) > top + 2)) for (const n of at) if (!own.has(n)) { most.delete(n); lower.delete(n); placed.delete(n); }
    }
  }
  // No posts under a bridge that has a model with piers of its own.
  for (const l of links) if (l.bridge && modeled((nodes[l.a].x + nodes[l.b].x) / 2, (nodes[l.a].y + nodes[l.b].y) / 2)) l.shared = true;
  // From the lower deck of a bridge the tracks go straight on into the hill, and never up to the street on top of it.
  nodes.forEach((n, i) => { if (n.tunnel || most.has(i) || !n.links.some((l) => links[l].tunnel)) return; const next = n.links.filter((l) => links[l].bridge).map((l) => (links[l].a === i ? links[l].b : links[l].a)).filter((m) => lower.has(m)).map((m) => most.get(m)); if (next.length) { const up = min(...next); if (n.low > up + STEP_UP) { n.under = min(n.under, up); n.low = n.up = up; } } });
  // Near a height that is known, a road over the tracks, or the ground where it begins, a viaduct is only as high as the tracks can climb from there.
  const room = nodes.map((n, i) => most.get(i) ?? min(cap[i], !n.inner && n.links.some((l) => links[l].bridge) && !n.links.some((l) => links[l].tunnel) ? n.low : Infinity)), tight = room.flatMap((v, i) => (v < Infinity ? [i] : []));
  for (const i of tight) for (const k of nodes[i].links) { const l = links[k], o = l.a === i ? l.b : l.a, v = room[i] + steepestOf(l) * l.long; if (l.bridge && !most.has(o) && v < room[o] - 0.01) { room[o] = v; tight.push(o); } }
  // A bridge goes straight from one side of a valley to the other. A long one is a viaduct, and one over water is a little higher.
  const seen = new Uint8Array(nodes.length);
  nodes.forEach((n, i) => {
    if (seen[i] || !n.inner) return;
    const group = [i]; seen[i] = 1;
    for (let k = 0; k < group.length; k++) for (const l of nodes[group[k]].links) for (const o of [links[l].a, links[l].b]) if (nodes[o].inner && !seen[o]) { seen[o] = 1; group.push(o); }
    if (group.some((k) => placed.has(k))) return;
    // Where both ends are surveyed, the bridge between them is no higher than a train can climb from there, also when a road under it gets a little less room. One that shares a road's bridge follows that instead.
    if (beds && !group.some((k) => most.has(k))) for (const k of group) cap[k] = min(cap[k], max(nodes[k].low, room[k]));
    const xs = group.map((k) => nodes[k].x), ys = group.map((k) => nodes[k].y), size = (v) => v.reduce((a, b) => max(a, b)) - v.reduce((a, b) => min(a, b)), long = hypot(size(xs), size(ys)), river = group.filter((k) => wet(nodes[k].x, nodes[k].y));
    if (beds) { if (river.length) for (const k of group) need[k] = max(need[k], min(room[k], nodes[k].under + LEAST)); } else if (long >= 160) for (const k of group) need[k] = max(need[k], min(room[k], nodes[k].under + VIADUCT));
    else if (river.length) for (const k of group) need[k] = max(need[k], min(room[k], nodes[k].under + min(VIADUCT, 2 + long * 0.05)));
  });
  // A bridge that ends in a hillside goes in with room for a train under the ground there, and comes down to it no steeper than a track can. A road that it crosses keeps its `OVER` meters wherever that slope leaves room. Closer to the hill the hill wins, and the road gets what is left, because a train that drives through a hillside looks worse than a low bridge.
  const low = [], ceiling = cap.slice();
  nodes.forEach((n, i) => {
    if (n.tunnel || most.has(i) || !n.links.some((l) => links[l].tunnel) || !n.links.some((l) => links[l].bridge)) return;
    // The ground can still be low right behind the mouth, where a model draws a hall. The first ground that covers the tunnel counts.
    // Where two tunnels start at one mouth, the lower ground counts.
    let roof = null;
    const near = new Map([[i, 0]]), ways = [i];
    for (const at of ways) for (const k of nodes[at].links) {
      const l = links[k], o = l.a === at ? l.b : l.a, a = nodes[at], b = nodes[o], far = near.get(at) + l.long;
      if (!l.tunnel) continue;
      const v = [0.5, 1].map((s) => ground(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s)).find((h) => h > n.under + INTO);
      if (v !== undefined) roof = min(roof ?? Infinity, v); else if (far < 30 && far < (near.get(o) ?? Infinity) - 0.01) { near.set(o, far); ways.push(o); }
    }
    if (roof !== null) { cap[i] = min(cap[i], max(n.low, roof - INTO)); low.push(i); }
  });
  const hills = [...low];
  while (low.length) { const i = low.pop(); for (const l of nodes[i].links) { const o = links[l].a === i ? links[l].b : links[l].a, v = max(cap[i] + STEEPEST * links[l].long, nodes[o].low, most.get(o) ?? -Infinity); if (links[l].bridge && v < cap[o] - 0.01) { cap[o] = v; low.push(o); } } }
  // Where the height of a bridge is already known and too close to a hill for that slope, the tracks go down from there in one even slope, not in a step. Every hill has its own, because a short bridge can have one at both ends.
  // The slope follows how far a spot is from the hill and from the known height, so tracks side by side get the same. It leaves the mouths of other tunnels alone.
  const hill = new Set(hills);
  const walk = (start) => {
    const far = new Map([[start, 0]]), todo = [start];
    while (todo.length) {
      const i = todo.shift(); if (i !== start && (most.has(i) || hill.has(i))) continue;
      for (const l of nodes[i].links) { const o = links[l].a === i ? links[l].b : links[l].a, d = far.get(i) + links[l].long; if (links[l].bridge && d < (far.get(o) ?? Infinity) - 0.01) { far.set(o, d); todo.push(o); } }
    }
    return far;
  };
  // Where a spot leads to several hills, the lowest of their slopes counts, so a branch to one hill isn't lifted for another.
  const gentle = new Map();
  for (const m of hills) {
    const down = walk(m), known = [...down.keys()].filter((i) => most.has(i)).map((i) => [most.get(i), walk(i)]);
    for (const [n, d] of down) {
      let v = cap[m] + STEEPEST * d;
      for (const [top, up] of known) if (up.has(n)) v = max(v, cap[m] + ((top - cap[m]) * d) / (d + up.get(n)));
      gentle.set(n, min(gentle.get(n) ?? Infinity, v));
    }
  }
  for (const [n, v] of gentle) if (!most.has(n) && !hill.has(n)) cap[n] = min(ceiling[n], max(cap[n], v));
  nodes.forEach((_, i) => { need[i] = min(need[i], cap[i]); });
  const other = (n, l) => (links[l].a === n ? links[l].b : links[l].a);
  // Each step goes nearly twice as far as the spots beside it ask for. Without that, a bridge longer than about 500 m still hung many meters down in the middle after 300 rounds.
  const inner = nodes.filter((n) => n.inner), FAR = 1.9;
  for (let k = 0; k < 1500; k++) {
    let most = 0;
    for (let i = 0; i < inner.length; i++) {
      const n = inner[k % 2 ? inner.length - 1 - i : i]; let sum = 0, all = 0;
      for (const l of n.links) { const w = 1 / max(1, links[l].long), o = nodes[links[l].a] === n ? nodes[links[l].b] : nodes[links[l].a]; sum += o.up * w; all += w; }
      const up = max(n.low - (n.bridge ? 0 : 99), n.up + (sum / all - n.up) * FAR); most = max(most, abs(up - n.up)); n.up = up;
    }
    if (most < 0.002) break;
  }
  nodes.forEach((n, i) => { n.up = max(n.up, need[i]); if (most.has(i)) n.up = most.get(i); });
  // Tracks climb to their bridges, and a track over another waits until the lower one is known.
  const spread = (start) => {
    for (let edge = start; edge.size; ) {
      const next = new Set();
      for (const i of edge) for (const l of nodes[i].links) {
        const o = other(i, l), p = nodes[i], q = nodes[o]; if (p.tunnel || q.tunnel || most.has(o)) continue;
        // The ground under a bridge doesn't matter: it goes on as gently as its trains need.
        const steepest = steepestOf(links[l]), v = links[l].bridge && q.inner ? p.up - (steepest === RACK ? RACK : steepest === TRAM ? 0.05 : CLIMB) * links[l].long : max(p.up - max((steepest === TRAM ? 0.05 : CLIMB) * links[l].long, p.low - q.low + 0.01 * links[l].long), min(p.up - steepest * links[l].long, q.low + BANK));
        if (v > q.up + 0.02 && q.up < cap[o]) { q.up = min(v, cap[o]); next.add(o); }
      }
      edge = next;
    }
  };
  spread(new Set(nodes.keys()));
  for (let k = 0; k < 4; k++) { const moved = new Set(); for (const [hi, lo] of pairs) { const v = max(nodes[lo.a].up, nodes[lo.b].up) + over; for (const n of [hi.a, hi.b]) { const up = beds ? min(v, cap[n]) : v; if (nodes[n].up < up - 0.05 && v - nodes[n].under < 30 && !most.has(n)) { nodes[n].up = up; moved.add(n); } } } if (!moved.size) break; spread(moved); }
  // What a bridge over other tracks has now, it keeps while the heights are evened out.
  if (!beds) for (const [hi, lo] of pairs) { const v = max(nodes[lo.a].up, nodes[lo.b].up) + over; for (const n of [hi.a, hi.b]) if (!most.has(n)) need[n] = max(need[n], min(v, nodes[n].up)); for (const n of [lo.a, lo.b]) if (!nodes[n].tunnel && min(nodes[hi.a].up, nodes[hi.b].up) > nodes[n].up + LEAST) cap[n] = min(cap[n], nodes[n].up); }
  // Bumps and dips are rounded, but nothing comes closer to what it crosses. A tunnel's mouth has a neighbor on one side only, which would pull it up out of its cutting.
  const floorOf = nodes.map((n, i) => (n.tunnel ? -Infinity : most.has(i) ? n.up : max(n.low, need[i])));
  const round = () => { for (let k = 0; k < 24; k++) for (let i = 0; i < nodes.length; i++) { const j = k % 2 ? nodes.length - 1 - i : i, n = nodes[j]; if (n.tunnel || most.has(j) || n.links.filter((l) => !links[l].tunnel).length < 2) continue; let sum = 0, all = 0; for (const l of n.links) { const o = nodes[other(j, l)]; if (o.tunnel) continue; const w = 1 / max(1, links[l].long); sum += o.up * w; all += w; } if (all) n.up = min(cap[j], max(floorOf[j], n.up * 0.4 + (sum / all) * 0.6)); } };
  round();
  // Tracks side by side share a bed, or a platform between them, and two bridges of one railway lie a little farther apart. All of them meet at one height. Where they differ more, one is on its way over or under the rest.
  const flanks = new Map();
  links.forEach((l, i) => {
    if (l.tunnel) return;
    for (const [at, to] of [[l.a, l.b], [l.b, l.a]]) {
      const n = nodes[at], m = nodes[to], stands = platforms.filter((r) => reaches(r, n.x, n.y));
      for (const j of tracks.near(n.x, n.y, n.x, n.y, FLANK)) {
        const o = links[j], A = nodes[o.a], B = nodes[o.b]; if (n.tunnel || A.tunnel || B.tunnel || o.a === at || o.b === at || !along(m.x - n.x, m.y - n.y, B.x - A.x, B.y - A.y)) continue;
        const [d, t] = toLine(n.x, n.y, A.x, A.y, B.x, B.y), same = o.kind === l.kind && o.layer === l.layer, shared = stands.some((r) => reaches(r, A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t)), room = shared ? FLANK : !same ? 0 : l.bridge && o.bridge ? TWIN : BED;
        if (d > 2 && d < room && abs(A.up + (B.up - A.up) * t - n.up) < SPLIT && (l.bridge || o.bridge || abs(A.under + (B.under - A.under) * t - n.under) < WALLED)) push(flanks, at, [A, B, t]);
      }
    }
  });
  // Tracks that cross on the ground, where the map has no switch, cross at one height.
  if (!beds) links.forEach((l, i) => {
    if (l.tunnel || l.bridge) return;
    const A = nodes[l.a], B = nodes[l.b];
    for (const j of tracks.near(A.x, A.y, B.x, B.y)) {
      const o = links[j], P = nodes[o.a], Q = nodes[o.b]; if (j === i || o.bridge || o.layer !== l.layer || o.a === l.a || o.a === l.b || o.b === l.a || o.b === l.b) continue;
      const c = cross(A.x, A.y, B.x, B.y, P.x, P.y, Q.x, Q.y); if (c && abs(A.up + (B.up - A.up) * c[0] - P.up - (Q.up - P.up) * c[1]) < SPLIT) for (const n of [l.a, l.b]) push(flanks, n, [P, Q, c[1]]);
    }
  });
  // What each spot goes up or down is shared out along its track, over about `EASE` meters, so evening them out makes no slope steep.
  const was = nodes.map((n) => n.up), long = nodes.map((n) => n.links.reduce((s, l) => s + links[l].long / 2, 0));
  for (let k = 0; k < 400 && flanks.size; k++) {
    let far = 0;
    for (let i = 0; i < nodes.length; i++) {
      const j = k % 2 ? nodes.length - 1 - i : i, n = nodes[j], by = flanks.get(j); if (n.tunnel || most.has(j)) continue;
      let all = long[j] * 0.002, sum = 0;
      for (const l of n.links) { const o = other(j, l); if (nodes[o].tunnel) continue; const w = EASE ** 2 / max(1, links[l].long); sum += (nodes[o].up - was[o]) * w; all += w; }
      if (by) { for (const [a, b, t] of by) sum += ((a.up + (b.up - a.up) * t - was[j]) * long[j]) / by.length; all += long[j]; }
      const up = min(cap[j], max(floorOf[j], n.up + (was[j] + sum / all - n.up) * 1.6)); far = max(far, abs(up - n.up)); n.up = up;
    }
    if (far < 0.003) break;
  }
  round();
  // A tunnel goes down from its mouth, so trains sink into the ground instead of vanishing.
  // The two nearest mouths of every spot in a tunnel, as [mouth, meters]. Of mouths equally far away the lowest counts first, so the order of the map's tracks doesn't matter.
  const first = ([m, d], [k, e]) => (abs(d - e) > 0.01 ? d - e : nodes[m].up - nodes[k].up || nodes[m].x - nodes[k].x || nodes[m].y - nodes[k].y);
  const near = new Map(); let edge = nodes.flatMap((n, i) => (!n.tunnel && n.links.some((l) => links[l].tunnel) ? [i] : []));
  for (const i of edge) near.set(i, [[i, 0]]);
  while (edge.length) {
    const next = new Set();
    for (const i of edge) for (const l of nodes[i].links) {
      const o = other(i, l); if (!links[l].tunnel || !nodes[o].tunnel) continue;
      for (const [m, d] of near.get(i)) { const had = near.get(o) ?? [], far = d + links[l].long, same = had.find((v) => v[0] === m); if (same ? far >= same[1] - 0.01 : had.length > 1 && first([m, far], had[1]) >= 0) continue; near.set(o, [...had.filter((v) => v !== same), [m, far]].sort(first).slice(0, 2)); next.add(o); }
    }
    edge = [...next];
  }
  // It never climbs with the hill above it: a train goes on at the height of the mouth, and from one mouth to the other in one even slope.
  const slope = nodes.map(() => 0.05);
  nodes.forEach((n, i) => {
    if (!n.tunnel) return;
    const [[p, d] = [], [q, e] = []] = near.get(i) ?? []; if (p === undefined) { n.up = n.under - 8; return; }
    const level = q === undefined ? nodes[p].up : (nodes[p].up * e + nodes[q].up * d) / (d + e); if (q !== undefined) slope[i] += abs(nodes[p].up - nodes[q].up) / (d + e);
    n.up = min(level, d < 40 ? max(level, n.under) : n.under) - min(8, d * 0.05);
  });
  // Where the ground over it dips, it comes down to the dip and up again no steeper than that. The slope counts from the mouth too: where the ground falls faster than a track can, the slope wins over the depth.
  const mouths = [...near.keys()].filter((i) => !nodes[i].tunnel), even = (start, way) => { while (start.length) { const next = new Set(); for (const i of start) for (const l of nodes[i].links) { const o = other(i, l), v = nodes[i].up + way * max(slope[i], slope[o]) * links[l].long; if (nodes[o].tunnel && links[l].tunnel && (nodes[o].up - v) * way > 0.01) { nodes[o].up = v; next.add(o); } } start = [...next]; } };
  even([...mouths, ...nodes.flatMap((n, i) => (n.tunnel ? [i] : []))], 1);
  even(mouths, -1);
  return tracks;
}
/**
 * How high the tracks on the ground are, where the place has a survey of its bare ground: [point, height]. A railway's bed is part of that ground, so its heights are the real ones, and the bridges between them get theirs from both ends.
 * No track is steeper than `STEEPEST`, so a single height that is odd doesn't count. The last meters before a bridge often lie on the shore, and those before a tunnel under the hill, so there the height farther back goes on.
 */
export function surveyed({ nodes, links }, beds) {
  const RAIL = 0.4, NEAR = 45, GENTLE = 0.012, ALONG = 110, ODD = 1.8, SPAN = 60, other = (i, l) => (links[l].a === i ? links[l].b : links[l].a), steep = (l) => (links[l].rack ? RACK : links[l].kind === "light_rail" ? TRAM : STEEPEST);
  // Over a bridge this short the tracks go straight on, so the heights at its two ends count together.
  const small = new Set(), met = new Set(); for (const first of links) if (first.bridge && !met.has(first)) { const group = [first]; let long = 0; met.add(first); for (const l of group) { long += l.long; for (const n of [l.a, l.b]) for (const i of nodes[n].links) if (links[i].bridge && !met.has(links[i])) { met.add(links[i]); group.push(links[i]); } } if (long < SPAN) for (const l of group) small.add(l); }
  const opened = (l) => l.uncovered || l.short || l.hall, on = (l) => !links[l].tunnel && (!links[l].bridge || small.has(links[l]));
  const over = [], own = new Map(); nodes.forEach((n, i) => { if (n.edge && !n.links.length) return; if (!n.links.some((l) => !links[l].tunnel && !links[l].bridge)) { if (n.links.some(on)) over.push(i); return; } const v = beds(n.x, n.y); if (v !== null && v !== undefined) own.set(i, v + RAIL); });
  // Under a street or a roof the survey can have the top of it. Such a spot counts only where it goes on from the open track beside it.
  const known = new Map([...own].filter(([i]) => !nodes[i].links.some((l) => opened(links[l])))), edge = known.size ? [...known.keys()] : [];
  for (const i of edge) for (const l of nodes[i].links) { const o = other(i, l); if (known.has(o) || !own.has(o) || !on(l)) continue; if (abs(own.get(o) - known.get(i)) < steep(l) * links[l].long + 0.4) { known.set(o, own.get(o)); edge.push(o); } }
  // A street that dips under the tracks, or a hill or a lid over them, stands out from the heights along the track on both sides. Such spots have no height of their own.
  const odd = [...known.keys()].filter((i) => {
    const far = new Map([[i, 0]]), at = [i], near = []; for (const j of at) { near.push(known.get(j)); for (const l of nodes[j].links) { const o = other(j, l), d = far.get(j) + links[l].long; if (on(l) && known.has(o) && d < ALONG && !far.has(o)) { far.set(o, d); at.push(o); } } }
    near.sort((p, q) => p - q); return near.length > 4 && abs(known.get(i) - near[near.length >> 1]) > ODD;
  });
  for (const i of odd) known.delete(i);
  /** The highest line under all heights that is nowhere steeper than `limit`, or with `sign` -1 the lowest one over them. */
  const bound = (v, sign, limit) => { const out = new Map(v); let todo = [...out.keys()]; while (todo.length) { const next = new Set(); for (const i of todo) for (const l of nodes[i].links) { if (!on(l)) continue; const o = other(i, l), h = out.get(o); if (h === undefined) continue; const most = out.get(i) + sign * (limit ?? steep(l)) * links[l].long; if ((h - most) * sign > 0.001) { out.set(o, most); next.add(o); } } todo = [...next]; } return out; };
  const cut = (v) => bound(bound(v, 1), -1), fill = (v) => bound(bound(v, -1), 1), a = fill(cut(known)), b = cut(fill(known)), out = new Map([...known.keys()].map((i) => [i, (a.get(i) + b.get(i)) / 2]));
  // What is under a roof and has no height of its own goes on level from the open tracks, or evenly between two of them.
  const inside = [...own.keys(), ...over].filter((i) => !out.has(i)); let todo = [...out.keys()], found = new Set(inside);
  while (todo.length) { const next = []; for (const i of todo) for (const l of nodes[i].links) { const o = other(i, l); if (on(l) && found.delete(o)) { out.set(o, out.get(i)); next.push(o); } } todo = next; }
  for (let k = 0; k < 300; k++) for (const i of inside) { let sum = 0, all = 0; for (const l of nodes[i].links) { const o = other(i, l); if (!on(l) || !out.has(o)) continue; const w = 1 / max(1, links[l].long); sum += out.get(o) * w; all += w; } if (all) out.set(i, sum / all); }
  // Before a bridge it doesn't fall much, and before a tunnel it doesn't rise much.
  for (const [what, sign] of [["bridge", 1], ["tunnel", -1]]) {
    const far = new Map(); let todo = [...out.keys()].filter((i) => nodes[i].links.some((l) => links[l][what] && !small.has(links[l]))); for (const i of todo) far.set(i, 0);
    for (const i of todo) for (const l of nodes[i].links) { const o = other(i, l), d = far.get(i) + links[l].long; if (on(l) && out.has(o) && d < NEAR && d < (far.get(o) ?? Infinity) - 0.01) { far.set(o, d); todo.push(o); } }
    // From the spots just past `NEAR`, the heights go on at a gentle slope.
    const reach = new Map(); todo = [...far.keys()].filter((i) => nodes[i].links.some((l) => on(l) && out.has(other(i, l)) && !far.has(other(i, l))));
    for (const i of todo) { const by = nodes[i].links.filter((l) => on(l) && out.has(other(i, l)) && !far.has(other(i, l))).map((l) => out.get(other(i, l)) - sign * GENTLE * links[l].long); reach.set(i, sign > 0 ? max(...by) : min(...by)); }
    for (const i of todo) for (const l of nodes[i].links) { const o = other(i, l), v = reach.get(i) - sign * GENTLE * links[l].long; if (on(l) && far.has(o) && (!reach.has(o) || (v - reach.get(o)) * sign > 0.01)) { reach.set(o, v); todo.push(o); } }
    for (const [i, v] of reach) if ((v - out.get(i)) * sign > 0) out.set(i, v);
  }
  for (let k = 0; k < 12; k++) for (const i of out.keys()) { let sum = 0, all = 0; for (const l of nodes[i].links) { const o = other(i, l); if (!on(l) || !out.has(o)) continue; const w = 1 / max(2, links[l].long); sum += out.get(o) * w; all += w; } if (nodes[i].links.filter((l) => on(l) && out.has(other(i, l))).length > 1) out.set(i, (out.get(i) + sum / all) / 2); }
  return out;
}
/** How high the bridges are, where a laser scan of the place says so: [point, height]. The map can end a bridge a little before the ground is as high as the tracks, so it goes on along them until it is. */
function scanned({ nodes, links }, measured) {
  const RAIL = 0.35, STEP_OFF = 0.8, next = (i) => nodes[i].links.filter((l) => !links[l].tunnel).map((l) => [links[l].a === i ? links[l].b : links[l].a, links[l]]), raw = new Map();
  nodes.forEach((n, i) => { const up = n.bridge ? measured(n.x, n.y, n.under) : null; if (up !== null) raw.set(i, up + RAIL); });
  // A post for the wires, or a gap in the scan, is one odd height among its neighbors.
  const out = new Map([...raw].map(([i, up]) => { const by = [up, ...next(i).flatMap(([o]) => [o, ...next(o).map(([q]) => q)]).filter((o) => o !== i && raw.has(o)).map((o) => raw.get(o))].sort((a, b) => a - b); return [i, max(nodes[i].under + 0.32, by[by.length >> 1])]; }));
  // A scan can see a station's roof, or the street through a gap. Where it goes up or down in a step, the shorter of the two stretches is wrong, and the tracks run evenly past it.
  for (let turn = 0; turn < 400; turn++) {
    const part = new Map(), long = [], steps = []; let n = 0;
    for (const i of out.keys()) { if (part.has(i)) continue; const list = [i]; part.set(i, n); long[n] = 0; for (const j of list) for (const [o, link] of next(j)) if (out.has(o)) { if (abs(out.get(o) - out.get(j)) > STEP_OFF + (link.kind === "light_rail" ? TRAM : STEEPEST) * link.long) steps.push([j, o]); else { long[n] += link.long / 2; if (!part.has(o)) { part.set(o, n); list.push(o); } } } n++; }
    const wrong = steps.map(([a, b]) => [part.get(a), part.get(b)]).filter(([a, b]) => a !== b).map(([a, b]) => (long[a] < long[b] ? a : b)).sort((a, b) => long[a] - long[b])[0]; if (wrong === undefined) break;
    for (const [i, k] of part) if (k === wrong) out.delete(i);
  }
  const edge = [...out.keys()];
  for (const i of edge) for (const [o, link] of next(i)) {
    const n = nodes[o]; if (n.bridge) continue;
    if (out.has(o)) { if (!nodes[i].bridge) link.bridge = link.shared = true; continue; }
    const up = measured(n.x, n.y, out.get(i)); if (up === null || up < n.under + 1.5 || abs(up + RAIL - out.get(i)) > 0.3 + CLIMB * link.long) continue;
    out.set(o, up + RAIL); edge.push(o); link.bridge = link.shared = true;
  }
  return out;
}
/** The level of a road bridge that runs through a spot in a direction, or null when the map has none there. */
const layerOf = (bridges, x, y, dx, dy) => { let out = null; for (const r of bridges.near(x, y, x, y, 8)) if (toLine(x, y, r.a, r.b, r.c, r.d)[0] < 8 && along(dx, dy, r.c - r.a, r.d - r.b)) out = max(out ?? -9, r.layer); return out; };

/** Finds short ways through the net. Trains can't turn sharply, and keep to the direction the map gives for a track. */
function walker({ nodes, links }) {
  const straight = (p, n, q) => { const a = nodes[p], b = nodes[n], c = nodes[q], ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y; return (ux * vx + uy * vy) / (hypot(ux, uy) * hypot(vx, vy) || 1); };
  /** From `list`, which ends where the train is, to one of `goals`. */
  const route = (list, goals, limit) => {
    const best = new Map(), queue = [{ n: list.at(-1), p: list.at(-2), cost: 0, back: null }];
    while (queue.length) {
      let i = 0; for (let k = 1; k < queue.length; k++) if (queue[k].cost < queue[i].cost) i = k;
      const [s] = queue.splice(i, 1), key = `${s.p},${s.n}`;
      if (best.has(key)) continue; best.set(key, 1);
      if (s.back && goals.has(s.n)) { const out = []; for (let q = s; q.back; q = q.back) out.push(q.n); return out.reverse(); }
      for (const l of nodes[s.n].links) { const k = links[l], o = k.a === s.n ? k.b : k.a; if (o === s.p || (s.p !== undefined && straight(s.p, s.n, o) < 0.9)) continue; const cost = s.cost + k.long * (k.big ? 1 : 1.6) * (k.dir && k.dir !== "both" && (k.dir === "forward") !== (k.a === s.n) ? 6 : 1); if (cost < limit) queue.push({ n: o, p: s.n, cost, back: s }); }
    }
    return null;
  };
  return { straight, route };
}

/** The ways a line takes over the map, as lists of points. The map lists a line's tracks in order, so a loop stays a loop. */
export function chainsOf(members, net, { straight, route } = walker(net)) {
  const { nodes, parts } = net, pieces = members.flatMap((id) => parts.get(id) ?? []), out = [];
  let list = null;
  const end = () => { if (list?.length > 2) out.push(list); list = null; };
  pieces.forEach((p, i) => {
    if (p === pieces[i - 1]) return;
    const next = pieces[i + 1], leads = (n) => Boolean(next?.includes(n));
    if (list) {
      const go = () => {
        const at = p.indexOf(list.at(-1)); if (at < 0) return false;
        const ways = [p.slice(at + 1), p.slice(0, at).reverse()].filter((w) => w.length && straight(list.at(-2), list.at(-1), w[0]) > 0.7).sort((a, b) => leads(b.at(-1)) - leads(a.at(-1)) || b.length - a.length);
        if (!ways.length) return false;
        list.push(...ways[0]); return true;
      };
      if (go()) return;
      const joined = route(list, new Set(p), 700);
      if (joined) { list.push(...joined); if (go() || p.includes(list.at(-1))) return; }
      end();
    }
    const [a, b] = [p[0], p.at(-1)], gap = (n) => (next ? min(...[next[0], next.at(-1)].map((o) => hypot(nodes[n].x - nodes[o].x, nodes[n].y - nodes[o].y))) : 0);
    list = !leads(b) && (leads(a) || gap(a) < gap(b)) ? [...p].reverse() : [...p];
  });
  end();
  return out;
}

/** What kind of trains a line has. */
const kindOf = (t, wired) => (t.route === "subway" ? "metro" : t.route === "light_rail" ? "light" : /long_distance|high_speed|night|international|national/.test(t.service ?? "") || /^(Amtrak|Eurostar|Avanti|LNER|SNCF Voyageurs|VIA Rail)/i.test(`${t.operator ?? ""}`) ? (wired ? "far" : "hauled") : wired ? "local" : "hauled");

/** The net of a place's tracks, with how high everything is. */
function groundwork(elements, { center, reach, id = "" }, scene, { measured, beds, models = [], halls = [] } = {}) {
  const [ways, , , , roadBridges, crossings = []] = elements, half = min(scene.hills?.half ?? Infinity, reach * 1.03), KX = METERS * Math.cos((center[0] * Math.PI) / 180), flat = ({ lat, lon }) => [(lon - center[1]) * KX, (lat - center[0]) * METERS];
  const net = netOf(ways.filter((w) => !/^(tourism|test|military)$/.test(w.tags.usage ?? "") || w.tags.usage === "tourism"), flat, half);
  systems(net, id.split("/")[0]);
  const level = new Set(crossings.filter((c) => c.tags?.railway === "level_crossing").map((c) => c.id)); for (const n of net.nodes) n.crossing = level.has(n.id);
  const roofed = halls.map((h) => h.map(([lat, lon]) => flat({ lat, lon })));
  // A hall has its own model above the tracks, not the ground's roof over a cutting.
  for (const l of net.links) if (l.tunnel || l.short) { const A = net.nodes[l.a], B = net.nodes[l.b]; if (roofed.some((h) => inside([(A.x + B.x) / 2, (A.y + B.y) / 2], h))) { l.tunnel = l.passed = l.short = false; l.hall = true; } }
  const under = groundOf(scene.hills), ground = (x, y) => under(x, -y), roads = roadsOf(scene), bridges = new Squares();
  for (const w of roadBridges) { const layer = max(1, Number.parseInt(w.tags.layer ?? "", 10) || 0), line = (w.geometry ?? []).filter(Boolean).map(flat); for (let i = 0; i + 1 < line.length; i++) bridges.add(...line[i], ...line[i + 1], { a: line[i][0], b: line[i][1], c: line[i + 1][0], d: line[i + 1][1], layer }); }
  const ringsOf = (list) => (list ?? []).map((r) => { const ring = Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2] / 2, r[i * 2 + 1] / 2]), xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]), low = (v) => v.reduce((a, b) => min(a, b)), top = (v) => v.reduce((a, b) => max(a, b)); return { box: [low(xs), low(ys), top(xs), top(ys)], in: insideOf(ring) }; });
  const water = ringsOf(scene.water), islands = ringsOf(scene.islands), land = ringsOf(scene.land), within = (rings, x, y) => rings.some(({ box, in: on }) => x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3] && on([x, y]));
  const wet = (x, y) => !within(islands, x, y) && (within(water, x, y) || (land.length > 0 && !within(land, x, y)));
  const spans = new Squares(); for (const m of models) { const line = (m.road?.along ?? []).map(([lat, lon]) => flat({ lat, lon })); for (let i = 0; i + 1 < line.length; i++) spans.add(...line[i], ...line[i + 1], [...line[i], ...line[i + 1]]); }
  // A station's model can hold up the tracks with its own columns.
  const carriers = models.filter((m) => m.carries).map((m) => carrierOf(m, center));
  const modeled = (x, y) => [...spans.near(x, y, x, y, 12)].some((s) => toLine(x, y, ...s)[0] < 12) || carriers.some((on) => on([x * 2, y * 2]));
  uncover(net, ground, (box) => ringsOf([...scene.buildings ?? []].map((b) => b.slice(2)).concat(scene.green ?? [], scene.water ?? []).filter((r) => { for (let i = 0; i + 1 < r.length; i += 2) if (r[i] / 2 > box[0] && r[i] / 2 < box[2] && r[i + 1] / 2 > box[1] && r[i + 1] / 2 < box[3]) return true; return false; })));
  if (beds) cover(net, beds);
  const platforms = elements[3].filter((e) => !(Number(e.tags?.layer) < 0) && !yes(e.tags?.tunnel)).flatMap((e) => outlines(e, flat));
  const tracksNear = raise(net, { ground, roads, bridges, wet, measured, beds, modeled, platforms });
  return { net, roads, tracksNear, roofed, flat, half };
}
/** How high the tracks beside a platform are at each spot of its outline. A platform is level from side to side, and one corner that lies nearer to a track on another level doesn't bend it: what most spots within `AROUND` meters along it say counts, and first those with a track right at the edge. `by` has how far each spot's nearest track is, and how high, whether it runs across the platform, and its layer on the map. `layer` is the platform's own. */
export function flatTop(line, by, layer) {
  const AROUND = 14, far = (p) => line.reduce((a, b) => (hypot(b[0] - p[0], b[1] - p[1]) > hypot(a[0] - p[0], a[1] - p[1]) ? b : a)), a = far(line[0]), b = far(a), l = hypot(b[0] - a[0], b[1] - a[1]) || 1, along = line.map(([x, y]) => ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l), known = oneLevel(along.map((_, i) => i).filter((i) => by[i][0] < 7), by, layer);
  const most = (i) => { const gap = known.map((k) => abs(along[k] - along[i])).reduce((x, y) => min(x, y)), here = known.filter((k) => abs(along[k] - along[i]) <= max(AROUND, gap + 1)), edge = here.filter((k) => by[k][0] < 3), v = (edge.length ? edge : here).map((k) => by[k][1]).sort((x, y) => x - y), h = v.length >> 1; return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2; };
  const flat = along.map((_, i) => most(i)); return along.map((s) => { const v = flat.filter((_, k) => abs(along[k] - s) <= AROUND); return v.reduce((x, y) => x + y, 0) / v.length; });
}
/** The corners whose nearest track is on the platform's own level. Where tracks run one above the other, or cross under it, tracks along the platform count before those across it. The level where a third of the corners lie beside tracks on the platform's own layer of the map comes first, and then the one that most corners lie beside. */
function oneLevel(known, by, layer) {
  const along = known.filter((i) => !by[i][2]), all = (along.length ? along : known).sort((i, j) => by[i][1] - by[j][1]), levels = [];
  all.forEach((i, k) => { if (k && by[i][1] - by[all[k - 1]][1] < STOREY) levels.at(-1).push(i); else levels.push([i]); });
  const edge = (l) => l.filter((i) => by[i][0] < 3).length;
  const same = (l) => { const n = layer > 0 ? l.filter((i) => by[i][3] === layer).length : 0; return n * 3 > all.length ? n : 0; };
  return levels.reduce((a, b) => (same(b) - same(a) || edge(b) - edge(a) || b.length - a.length) > 0 ? b : a);
}
/** The railways of a place, ready for `rails.json`, or null when it has no track above the ground. `elements` are the answers to `ASKED`. */
export function layRails(elements, { center, reach, id }, scene, say = () => {}, { measured, beds, models = [], halls = [] } = {}) {
  const [ways, relations, spots, stands] = elements, laid = groundwork(elements, { center, reach, id }, scene, { measured, beds, models, halls });
  if (!laid.net.links.some((l) => !l.tunnel)) return null;
  const { net, roads, tracksNear, roofed, flat, half } = laid, { nodes, links } = net;
  inStreets(net, roads);
  // 2. The tracks, in long pieces with only the points that matter.
  const walk = walker(net), { straight, route } = walk, { tracks, names } = drawn(net, walk);
  if (!tracks.length) return null;
  // 3. Platforms beside them.
  const nearest = (x, y, layer, u, v) => {
    let best = [Infinity, 0, false];
    for (const i of tracksNear.near(x, y, x, y, 12)) {
      const l = links[i];
      if (layer !== undefined && l.layer !== layer) continue;
      const A = nodes[l.a], B = nodes[l.b], [d, t] = toLine(x, y, A.x, A.y, B.x, B.y);
      if (u !== undefined && abs(u * (B.x - A.x) + v * (B.y - A.y)) < 0.7 * hypot(u, v) * hypot(B.x - A.x, B.y - A.y)) continue;
      if (d < best[0]) best = [d, A.up + (B.up - A.up) * t, false, l.layer];
    }
    return best;
  };
  const platforms = [], platformNames = [], shapes = [], areas = stopAreaNames(relations);
  const alongEdges = (ring) => ring.flatMap(([x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length], n = max(1, ceil(hypot(u - x, v - y) / STEP));
    return Array.from({ length: n }, (_, k) => [x + ((u - x) * k) / n, y + ((v - y) * k) / n]);
  });
  const besideTrack = (points, layer) => {
    const close = points.map(([x, y]) => nearest(x, y, layer)).filter(([d]) => d < 5);
    return close.length >= 2 && close.length >= points.length * 0.25 ? close : null;
  };
  /** Whether the nearest track to most corners of a platform is one that `fits`, among all tracks, also those in tunnels. */
  const beside = (ring, fits) => { let good = 0, all = 0; for (const [x, y] of ring) { let far = 5, near = null; for (const i of every.near(x, y, x, y, 5)) { const l = links[i], A = nodes[l.a], B = nodes[l.b], [d] = toLine(x, y, A.x, A.y, B.x, B.y); if (d < far) { far = d; near = l; } } if (near) { all++; if (fits(near)) good++; } } return good * 2 > all; };
  const every = new Squares(); links.forEach((l, i) => every.add(nodes[l.a].x, nodes[l.a].y, nodes[l.b].x, nodes[l.b].y, i));
  const middle = (ring) => [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length);
  for (const e of stands) {
    const t = e.tags ?? {}, street = (t.bus === "yes" || t.tram === "yes") && ![t.train, t.subway, t.light_rail].includes("yes");
    for (const ring of outlines(e, flat)) {
      if (ring.some(([x, y]) => max(abs(x), abs(y)) > half)) continue;
      const hall = roofed.some((h) => inside(middle(ring), h)); if (!hall && (Number(t.layer) < 0 || t.location === "underground" || yes(t.tunnel))) continue;
      // Some cities call their light rail a tram, and count the levels of a station from the street above its open tracks. The nearest track says whether that is so.
      if (street && !beside(ring, (l) => l.kind === "light_rail")) continue;
      if (!hall && Number(t.level) < 0 && !beside(ring, (l) => !l.tunnel)) continue;
      // Trust the platform's layer only if a track on it actually runs beside the platform.
      const byLayer = (layer) => besideTrack(ring, layer) ?? besideTrack(alongEdges(ring), layer);
      const mapped = Number(t.layer), same = Number.isInteger(mapped) ? byLayer(mapped) : null;
      const layer = same ? mapped : undefined, close = same ?? byLayer();
      if (!close) continue;
      // Outlines on the map often reach over the tracks. The trains get their room back, all along every side.
      const ups = close.map(([, up]) => up), low = ups.reduce((a, b) => min(a, b)) - 3, high = ups.reduce((a, b) => max(a, b)) + 3, xs = ring.map(([x]) => x), ys = ring.map(([, y]) => y), ways = [];
      for (const i of tracksNear.near(xs.reduce((a, b) => min(a, b)), ys.reduce((a, b) => min(a, b)), xs.reduce((a, b) => max(a, b)), ys.reduce((a, b) => max(a, b)), ROOM)) { const A = nodes[links[i].a], B = nodes[links[i].b]; if (max(A.up, B.up) > low && min(A.up, B.up) < high) ways.push([A.x, A.y, B.x, B.y]); }
      for (const piece of cutFree(ring, ways, ROOM)) {
        // The top follows the tracks beside it, also between two corners that are far apart.
        const line = alongEdges(piece), far = (p) => line.reduce((a, b) => (hypot(b[0] - p[0], b[1] - p[1]) > hypot(a[0] - p[0], a[1] - p[1]) ? b : a)), end = far(line[0]), start = far(end);
        const by = line.map(([x, y]) => {
          const track = nearest(x, y, layer, end[0] - start[0], end[1] - start[1]);
          if (track[0] < 7) return track;
          const [d, up, , on] = nearest(x, y, layer);
          return [d, up, true, on];
        });
        if (!by.some(([d]) => d < 7)) continue;
        const ups = flatTop(line, by, Number(t.layer)), top = line.map(([x, y], i) => ({ x, y, up: 0.76 + ups[i] }));
        const kept = thin([...top, top[0]], 0.08).slice(0, -1); if (kept.length < 3) continue;
        const name = platformName(platforms.length, e, areas);
        if (name) platformNames.push(name);
        platforms.push(packed(kept)); shapes.push(kept.map(({ x, y }) => [x, y]));
      }
    }
  }
  // 4. Posts for the wires.
  const masts = mastsOf(tracks, { links, nodes, tracksNear, shapes, roads });
  const base = { period: PERIOD, cars: {}, trains: {}, tracks, ...listed(names), platforms, ...(platformNames.length && { platformNames }), masts, routes: [], trips: [] };
  // 5. The lines and their trains.
  const rollingStock = rollingStockIn(center);
  const stops = new Map(spots.map((s) => [s.id, s])), wayAt = new Map(ways.map((w) => [w.id, w])), lines = linesOf(relations, net, { straight, route }, { stops, stands, flat, half, wayAt, rollingStock });
  // With twice the time, a train each way fits on a single track.
  if (!lines.length) { lines.push(...unnamed(net, { route }, { stops, flat, half })); base.period = PERIOD * 2; }
  const trips = timetable(lines, net, { straight, route }, base, say);
  say(`${tracks.length} tracks, ${platforms.length} platforms, ${masts.length / 4} posts, ${base.routes.length} ways and ${trips} trains.`);
  return base;
}

/** Gives every link its system, such as the gauge. Where the map leaves something out, as it often does at switches, the next track of the same kind says it. */
export function systems({ nodes, links }, country) {
  const known = new Map(), FIELDS = [["gauge", (t) => t.gauge, ["gauge", "second"]], ["power", (t) => t.electrified, ["power"]], ["sort", (t) => t.name || t.network || t.operator, ["sort"]]];
  for (const l of links) { if (!known.has(l.way)) known.set(l.way, systemOf(l.tags, country)); l.system = { ...known.get(l.way) }; }
  for (const [, said, fields] of FIELDS) {
    const done = new Set(links.filter((l) => said(l.tags))), queue = [...done];
    for (const l of queue) for (const n of [l.a, l.b]) for (const i of nodes[n].links) { const o = links[i]; if (done.has(o) || o.kind !== l.kind) continue; done.add(o); queue.push(o); for (const f of fields) if (l.system[f] === undefined) delete o.system[f]; else o.system[f] = l.system[f]; }
  }
  // A siding far from any other track most likely has the gauge that is usual here.
  const long = new Map(); for (const l of links) if (l.system.gauge) { const k = `${l.kind} ${l.system.gauge}`; long.set(k, (long.get(k) ?? 0) + l.long); }
  const usual = new Map(); for (const [k] of [...long].sort((a, b) => a[1] - b[1])) { const [kind, gauge] = k.split(" "); usual.set(kind, Number(gauge)); }
  for (const l of links) if (!l.system.gauge && usual.has(l.kind)) l.system.gauge = usual.get(l.kind);
  for (const l of links) l.is = JSON.stringify(Object.fromEntries(Object.entries(l.system).sort(([a], [b]) => (a < b ? -1 : 1))));
}
/** Numbers the systems of tracks, for `rails.json`. */
const listed = (names) => { const all = [...new Set(names)]; return { systems: all.map((n) => JSON.parse(n)), of: names.map((n) => all.indexOf(n)) }; };

/** The ground in front of a tunnel's mouth, up to 12 m along its open tracks. Fine ground jumps up right at the mouth, and the map can begin the tunnel a little late. */
const before = (n, { nodes, links }, ground) => n.links.reduce((least, i) => {
  const l = links[i]; if (l.tunnel || l.bridge) return least; const m = nodes[l.a] === n ? nodes[l.b] : nodes[l.a];
  return min(least, ...[4, 8, 12].map((s) => min(1, s / l.long)).map((t) => ground(n.x + (m.x - n.x) * t, n.y + (m.y - n.y) * t)));
}, Infinity);
/** The map can't cut the ground open, so a line that only dips under a junction or a freeway would stop and start again. Such a stretch is drawn as open track too, unless a hill, a building, a park or water lies over it. `over` gives the outlines of those that reach into a box. */
export function uncover({ nodes, links }, ground, over) {
  const seen = new Set();
  for (const first of links) {
    if (!first.tunnel || seen.has(first)) continue;
    const group = [first], mouths = new Set(), at = new Set(); seen.add(first);
    for (const l of group) for (const n of [l.a, l.b]) { at.add(n); for (const i of nodes[n].links) { const o = links[i]; if (!o.tunnel) mouths.add(n); else if (!seen.has(o)) { seen.add(o); group.push(o); } } }
    if (mouths.size < 2) continue;
    const spots = [...at].map((n) => nodes[n]), low = (k) => spots.reduce((m, p) => min(m, p[k]), Infinity), top = (k) => spots.reduce((m, p) => max(m, p[k]), -Infinity), box = [low("x"), low("y"), top("x"), top("y")];
    if (hypot(box[2] - box[0], box[3] - box[1]) > COVERED) continue;
    const up = max(...[...mouths].map((n) => { const here = ground(nodes[n].x, nodes[n].y), low = before(nodes[n], { nodes, links }, ground); return here > low + STEP_UP ? low : here; })); if (spots.some((p) => ground(p.x, p.y) > up + HILL)) continue;
    const rings = over([box[0] - 200, box[1] - 200, box[2] + 200, box[3] + 200]); if (spots.some((p) => rings.some((r) => p.x >= r.box[0] && p.x <= r.box[2] && p.y >= r.box[1] && p.y <= r.box[3] && r.in([p.x, p.y])))) continue;
    for (const l of group) { l.tunnel = false; l.uncovered = true; }
  }
}
/** Closes a short tunnel again where a survey of the bare ground shows what lies over it: more than half of it is `LID` meters or more over the tracks at both ends. */
export function cover({ nodes, links }, beds) {
  const LID = 3.4, seen = new Set(), loose = (l) => (l.short || l.uncovered) && !l.tunnel;
  for (const first of links) {
    if (!loose(first) || seen.has(first)) continue;
    const group = [first], ends = new Set(), at = new Set(); seen.add(first);
    for (const l of group) for (const n of [l.a, l.b]) { at.add(n); for (const i of nodes[n].links) { const o = links[i]; if (!loose(o)) ends.add(n); else if (!seen.has(o)) { seen.add(o); group.push(o); } } }
    // The survey is a few meters blurred, so the height at an end is read a little out on the open track.
    const low = [...ends].flatMap((n) => { const far = new Map([[n, 0]]), todo = [n], v = []; for (const i of todo) for (const k of nodes[i].links) { const l = links[k], o = l.a === i ? l.b : l.a, d = far.get(i) + l.long; if (loose(l) || l.tunnel || l.bridge || far.has(o) || d > 40) continue; far.set(o, d); todo.push(o); const h = beds(nodes[o].x, nodes[o].y); if (d > 5 && h !== null) v.push(h); } return v.length ? [v.sort((a, b) => a - b)[v.length >> 2]] : []; });
    if (!low.length) continue;
    const rail = max(...low), over = group.flatMap((l) => [0.25, 0.75].map((t) => { const A = nodes[l.a], B = nodes[l.b]; return [l.long, beds(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t)]; })).filter(([, h]) => h !== null), meters = (list) => list.reduce((s, [long]) => s + long, 0);
    // It counts meters, because the map often has many short pieces right at a mouth.
    const sampled = meters(over), lid = meters(over.filter(([, h]) => h > rail + LID));
    if (lid * 2 > sampled) for (const l of group) { l.tunnel = true; l.passed = l.short = l.uncovered = false; }
    // Missing samples don't prove that a tunnel is open. More than half of its length must be seen without a lid.
    else if (sampled - lid > group.reduce((s, l) => s + l.long, 0)) for (const l of group) l.surveyOpen = true;
  }
}
/** Finds the light rail that runs in the street like a tram. */
function inStreets(net, roads) {
  const { nodes, links } = net;
  for (const l of links) {
    if (l.kind !== "light_rail" || l.tunnel || l.bridge) continue;
    const A = nodes[l.a], B = nodes[l.b], x = (A.x + B.x) / 2, y = (A.y + B.y) / 2;
    // On a ramp to a bridge it has left the street.
    l.street = max(A.up - A.under, B.up - B.under) < 1.2 && (l.embedded || [...roads.near(x, y, x, y, 10)].some((r) => r.width >= 6 && along(B.x - A.x, B.y - A.y, r.c - r.a, r.d - r.b) && toLine(x, y, r.a, r.b, r.c, r.d)[0] < r.width / 2));
  }
  settle(net);
}
/** The tracks above the ground that `wanted` lets through, in long pieces with only the points that matter. */
function drawn({ nodes, links }, { straight }, wanted = () => true) {
  const used = new Set(), tracks = [], names = [], open = (l) => !l.tunnel && wanted(l);
  const look = (l) => { if (l.street) return PAVED; const wires = l.big && (l.known && l.wired); return l.shared || (l.bridge && l.over) ? (wires ? SPAN : BARE_SPAN) : l.bridge ? (wires ? BRIDGE : BARE) : wires ? WIRED : PLAIN; };
  links.forEach((first, i) => {
    if (used.has(i) || !open(first)) return;
    used.add(i);
    const kind = look(first), { is } = first, grow = (from, to) => { const out = [from, to]; for (;;) { const n = out.at(-1); let best = -1, most = 0.97, next; for (const l of nodes[n].links) { if (used.has(l) || !open(links[l]) || links[l].is !== is || look(links[l]) !== kind) continue; const o = links[l].a === n ? links[l].b : links[l].a, k = straight(out.at(-2), n, o); if (k > most) { most = k; best = l; next = o; } } if (best < 0) return out; used.add(best); out.push(next); } };
    const ahead = grow(first.a, first.b), back = grow(first.b, first.a), line = [...back.slice(2).reverse(), ...ahead].map((n) => nodes[n]);
    tracks.push([kind, ...packed(thin(line, 0.15))]); names.push(is);
  });
  return { tracks, names };
}
/** Keeps light rail from changing between the street and a bed of its own every few meters, where the middle of a wide street is mapped a little beside its tracks. */
export function settle({ nodes, links }) {
  const pieces = (street) => {
    const seen = new Set(), out = [];
    for (const first of links) {
      if (seen.has(first) || first.street !== street) continue;
      const group = [first], ends = []; seen.add(first);
      for (const l of group) for (const n of [l.a, l.b]) for (const i of nodes[n].links) { const o = links[i]; if (o === l || seen.has(o)) continue; if (o.street === street) { seen.add(o); group.push(o); } else ends.push(o); }
      // Two tracks side by side count once.
      const xs = group.flatMap((l) => [nodes[l.a].x, nodes[l.b].x]), ys = group.flatMap((l) => [nodes[l.a].y, nodes[l.b].y]), size = (v) => v.reduce((a, b) => max(a, b)) - v.reduce((a, b) => min(a, b));
      out.push({ group, ends, long: hypot(size(xs), size(ys)) });
    }
    return out;
  };
  for (const { group, ends, long } of pieces(false)) if (long < STAY && ends.length && ends.every((l) => l.street)) for (const l of group) l.street = true;
  for (const { group, ends, long } of pieces(true)) if (long < CROSSED && ends.some((l) => l.street === false) && !group.some((l) => l.embedded)) for (const l of group) { l.street = false; l.crossed = true; }
}

/** The closed outlines of a platform. One that the map draws as a line becomes 3 m wide. */
function outlines(e, flat) {
  const same = (a, b) => abs(a.lat - b.lat) + abs(a.lon - b.lon) < 1e-7, parts = (e.type === "way" ? [e.geometry] : (e.members ?? []).filter((m) => m.role !== "inner" && m.geometry).map((m) => m.geometry)).filter((g) => g?.length > 1 && g.every(Boolean)).map((g) => [...g]), done = [];
  while (parts.length) {
    let ring = parts.pop();
    for (let more = true; more && !same(ring[0], ring.at(-1)); ) { more = false; for (let i = 0; i < parts.length; i++) { const p = same(parts[i][0], ring.at(-1)) ? parts[i] : same(parts[i].at(-1), ring.at(-1)) ? parts[i].reverse() : null; if (p) { ring = ring.concat(p.slice(1)); parts.splice(i, 1); more = true; break; } } }
    const line = ring.map(flat);
    if (ring.length > 3 && same(ring[0], ring.at(-1))) done.push(line.slice(0, -1));
    else if (e.type === "way") {
      const off = (k) => line.map(([x, y], i) => { const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * k, y + ((b[0] - a[0]) / l) * k]; });
      done.push([...off(1.5), ...off(-1.5).reverse()]);
    }
  }
  return done;
}

/** What is left of an outline once every line in `ways`, given as [x, y, x, y], has `room` meters free on both sides. It can fall into pieces, and those too narrow to stand on are left out. */
export function cutFree(ring, ways, room) {
  // A box around each line. No two are quite as wide, so their sides never lie on top of each other where one line continues another.
  const boxes = ways.map(([a, b, c, d], i) => { const l = hypot(c - a, d - b) || 1, u = (c - a) / l, v = (d - b) / l, [p, q, e] = [0.618034, 0.754878, 0.569840].map((k, j) => (j < 2 ? room : 0.2) + ((i * k) % 1) * 0.03); return [[a - u * e - v * p, b - v * e + u * p], [a - u * e + v * p, b - v * e - u * p], [c + u * e + v * q, d + v * e - u * q], [c + u * e - v * q, d + v * e + u * q]]; });
  const size = (r) => r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + (x * v - u * y) / 2; }, 0), whole = size(ring) < 0 ? [...ring].reverse() : ring, shapes = [whole, ...boxes.map((b) => (size(b) < 0 ? b.reverse() : b))];
  const points = shapes.flat(), sides = []; let n = 0;
  shapes.forEach((r, s) => { r.forEach((_, i) => sides.push({ s, a: n + i, b: n + ((i + 1) % r.length), cuts: [] })); n += r.length; });
  sides.forEach((p, i) => { for (const q of sides.slice(i + 1)) { if (p.s === q.s) continue; const c = cross(...points[p.a], ...points[p.b], ...points[q.a], ...points[q.b]); if (!c) continue; const [x, y] = points[p.a], [u, v] = points[p.b], k = points.push([x + (u - x) * c[0], y + (v - y) * c[0]]) - 1; p.cuts.push([c[0], k]); q.cuts.push([c[1], k]); } });
  // The new outline runs along the old one outside the boxes, and backward along the boxes inside the old one.
  const next = new Map();
  for (const { s, a, b, cuts } of sides) {
    const stops = [a, ...cuts.sort((p, q) => p[0] - q[0]).map(([, k]) => k), b];
    for (let i = 0; i + 1 < stops.length; i++) {
      const [p, q] = [points[stops[i]], points[stops[i + 1]]], at = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (shapes.some((r, k) => k && k !== s && inside(at, r)) || (s && !inside(at, whole))) continue;
      if (s) next.set(stops[i + 1], stops[i]); else next.set(stops[i], stops[i + 1]);
    }
  }
  const pieces = [];
  for (const first of [...next.keys()]) {
    const piece = []; let k = first;
    while (next.has(k)) { piece.push(points[k]); const to = next.get(k); next.delete(k); k = to; }
    const round = piece.reduce((s, [x, y], i) => { const [u, v] = piece[(i + 1) % piece.length]; return s + hypot(u - x, v - y); }, 0), area = size(piece);
    if (k === first && area > 4 && (area * 2) / round > 0.7) pieces.push(piece);
  }
  return pieces;
}

/** Posts for the wires, 60 m apart, on a side where no other track, platform or street is close. */
function mastsOf(tracks, { links, nodes, tracksNear, shapes, roads }) {
  const masts = [], held = new Set();
  for (const track of tracks) {
    if (track[0] !== WIRED && track[0] !== BRIDGE && track[0] !== SPAN) continue;
    const line = []; for (let i = 1, at = [0, 0, 0]; i < track.length; i += 3) { at = at.map((v, j) => v + track[i + j]); line.push(at.map((v) => v / 10)); }
    let next = 20, gone = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]], long = hypot(b[0] - a[0], b[1] - a[1]);
      for (; next < gone + long; next += 60) {
        const t = (next - gone) / long, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = (b[0] - a[0]) / long, dy = (b[1] - a[1]) / long;
        const free = (k) => { const p = [x + dy * k * 3, y - dx * k * 3], key = p.map((v) => floor(v / 5)).join(); if (held.has(key) || shapes.some((r) => abs(r[0][0] - p[0]) < 500 && abs(r[0][1] - p[1]) < 500 && inside(p, r))) return false; for (const j of tracksNear.near(...p, ...p, 3)) { const l = links[j], A = nodes[l.a], B = nodes[l.b]; if (toLine(...p, A.x, A.y, B.x, B.y)[0] < 2.4) return false; } if (track[0] === WIRED) for (const r of roads.near(...p, ...p, 9)) if (toLine(...p, r.a, r.b, r.c, r.d)[0] < r.width / 2 + 0.5) return false; held.add(key); return true; };
        const side = [1, -1].find(free); if (side) masts.push([round(x * 10), round(y * 10), round((a[2] + (b[2] - a[2]) * t) * 10), round((Math.atan2(dy * side, dx * side) * 180) / Math.PI)]);
      }
      gone += long;
    }
  }
  return masts.sort((a, b) => a[0] - b[0]).flatMap((m, i, all) => [...m.slice(0, 3).map((v, j) => v - (all[i - 1]?.[j] ?? 0)), m[3]]);
}

/** The meters from the start of a way to each of its points. */
const metersTo = (nodes, list) => { const at = [0]; for (let i = 1; i < list.length; i++) at.push(at[i - 1] + hypot(nodes[list[i]].x - nodes[list[i - 1]].x, nodes[list[i]].y - nodes[list[i - 1]].y)); return at; };
/** How long a train of a kind is, and one of its cars. */
const lengthOf = ({ kind, stock }) => { const { cars, long: [end, mid] } = stock ?? KINDS[kind]; return cars.reduce((s, c) => s + carLong(c, end, mid) + GAP, 0) - GAP; };
const carLong = (c, end, mid) => { const k = c.replace(/^-/, ""); return k === "loco" ? 20 : k === "wagon" ? 14 : k === "cab" ? end : mid; };

// Some Caltrain relations transpose two tracks at Hillsdale and near College Park.
// Fix only a swap that closes both gaps, or a broken chain gets a false terminus.
function orderCaltrain(ids, parts) {
  const joins = (a, b) => a[0] === b[0] || a[0] === b.at(-1) || a.at(-1) === b[0] || a.at(-1) === b.at(-1);
  for (let i = 1; i + 2 < ids.length; i++) {
    const ways = ids.slice(i - 1, i + 3).map((id) => parts.get(id));
    if (ways.some((w) => w.length !== 1)) continue;
    const [[before], [a], [b], [after]] = ways;
    if (!joins(before, a) && !joins(b, after) && joins(before, b) && joins(b, a) && joins(a, after)) [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]];
  }
}

/** The ways that lines take, one for each direction, without those that hardly differ from another of the same line. */
function linesOf(relations, net, walk, { stops, stands, flat, half, wayAt, rollingStock }) {
  const { nodes, links } = net, linkOf = new Map(), out = [];
  links.forEach((l) => { linkOf.set(`${l.a},${l.b}`, l); linkOf.set(`${l.b},${l.a}`, l); });
  const between = (a, b) => linkOf.get(`${a},${b}`), shapes = new Map(stands.map((e) => [e.id, e]));
  const middleOf = (e) => { const g = (e.geometry ?? e.members?.find((m) => m.geometry?.length)?.geometry ?? []).filter(Boolean).map(flat); return g.length ? [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length] : null; };
  const onMap = ([x, y]) => max(abs(x), abs(y)) <= half;
  for (const r of relations) {
    if (r.tags.public_transport === "stop_area") continue;
    const t = r.tags, ids = r.members.filter((m) => m.type === "way" && !/platform|stop/.test(m.role ?? "") && net.parts.has(m.ref)).map((m) => m.ref); if (!ids.length || yes(t.disused) || t.state === "proposed") continue;
    const service = caltrain(t), stock = service?.stock ?? rollingStock?.(t) ?? nycSubway(t) ?? mtr(t);
    if (service?.stock) orderCaltrain(ids, net.parts);
    const color = colorOf(t.colour), key = [t.route, t.ref ?? (t.name ?? "").split(/[:：(（]/)[0].trim(), color, stock?.name ?? stock?.fleet].join("|");
    const calls = r.members.map((m) => (m.type === "node" ? stops.get(m.ref) && [1, flat(stops.get(m.ref))] : shapes.has(m.ref) && /platform/.test(m.role ?? "") ? [2, middleOf(shapes.get(m.ref))] : null)).filter((c) => c?.[1] && onMap(c[1])).sort((a, b) => a[0] - b[0]).map((c) => c[1]);
    for (const whole of chainsOf(ids, net, walk)) for (const list of offStreet(whole, between)) {
      const along = list.slice(1).map((n, i) => between(list[i], n)), open = along.reduce((s, l) => s + (l.tunnel ? 0 : l.long), 0); if (open < 500) continue;
      const wired = along.filter((l) => l.wired || /rail/.test(wayAt.get(l.way)?.tags.electrified ?? "")).length > along.length * 0.6 || !along.some((l) => l.known), kind = service?.kind ?? kindOf(t, wired);
      out.push({ key, name: (stock?.name ?? t.ref ?? t.name ?? "Train").slice(0, 40), color, kind, stock, every: intervalOf(t), list, calls: calls.length ? calls : kind === "far" ? [] : [...stops.values()].filter((s) => /station|halt/.test(s.tags.railway ?? "")).map(flat).filter(onMap), open, set: new Set(along), way: along });
    }
  }
  // The busiest kinds first, then the ones that people see most of.
  const rank = { metro: 0, light: 1, local: 2, hauled: 3, far: 4 }, kept = [];
  out.sort((a, b) => rank[a.kind] - rank[b.kind] || b.open - a.open);
  for (const l of out) {
    const same = (k) => { let both = 0; for (const x of l.way) if (k.set.has(x)) both += x.long; return both / l.way.reduce((s, x) => s + x.long, 0); };
    // Many long-distance lines share the same tracks here, and one of them stands for all.
    if (kept.some((k) => (k.key === l.key || l.kind === "far" || l.kind === "hauled") && same(k) > (k.key === l.key ? 0.7 : 0.9))) continue;
    kept.push(l);
  }
  return kept;
}
/** Where the map has a railway but none of its lines: one train each way on its longest main track, which stops at the stations beside it. */
function unnamed({ nodes, links }, { route }, { stops, flat, half }) {
  const main = (l) => l.big && !l.tunnel && (l.kind === "rail" || l.kind === "narrow_gauge"), last = nodes.flatMap((n, i) => (n.links.length === 1 && main(links[n.links[0]]) ? [i] : [])), between = new Map();
  links.forEach((l) => { between.set(`${l.a},${l.b}`, l); between.set(`${l.b},${l.a}`, l); });
  let best = null, most = 1500;
  // From the edge of the map to another edge, or to where the tracks end.
  for (const from of last.filter((i) => nodes[i].edge)) {
    const l = links[nodes[from].links[0]], first = [from, l.a === from ? l.b : l.a], rest = route(first, new Set(last.filter((i) => i !== from && hypot(nodes[i].x - nodes[from].x, nodes[i].y - nodes[from].y) > 1500)), half * 6);
    if (!rest) continue;
    const list = [...first, ...rest], long = metersTo(nodes, list).at(-1); if (long > most) { most = long; best = list; }
  }
  if (!best) return [];
  const calls = [...stops.values()].filter((s) => /station|halt/.test(s.tags.railway ?? "")).map(flat).filter(([x, y]) => max(abs(x), abs(y)) <= half && best.some((n) => hypot(nodes[n].x - x, nodes[n].y - y) < 45));
  const line = (list) => ({ key: "", name: "Train", color: null, kind: calls.length ? "hauled" : "freight", every: PERIOD * 2, list, calls, way: list.slice(1).map((n, i) => between.get(`${list[i]},${n}`)) });
  return nodes[best.at(-1)].edge ? [line(best), line([...best].reverse())] : [line(best)];
}
/** The stretches of a way that don't run in a street. */
function offStreet(list, between) {
  const out = []; let part = [list[0]], gone = 0;
  for (let i = 1; i < list.length; i++) {
    const l = between(list[i - 1], list[i]);
    if (l.street) gone += l.long; else gone = 0;
    if (gone > 80) { if (part.length > 1) out.push(part); part = [list[i]]; } else part.push(list[i]);
  }
  if (part.length > 1) out.push(part);
  return out;
}

/** A route can end at the stop position in the middle of the platform. Follow only the same, unbranched track far enough to center a train of known length. */
function pastStop(list, calls, { nodes, links }, distance) {
  const end = nodes[list.at(-1)];
  if (end.edge || !calls.some(([x, y]) => hypot(x - end.x, y - end.y) < 0.1)) return list;
  const extended = [...list];
  while (distance > 0) {
    const from = extended.at(-1), prev = extended.at(-2), here = nodes[from];
    if (here.links.length !== 2) break;
    const [back, next] = here.links.map((i) => links[i]);
    const link = back.a === prev || back.b === prev ? next : back, to = link.a === from ? link.b : link.a;
    if (!link.big || link.tunnel || link.street || nodes[to].edge || back.kind !== next.kind || extended.includes(to)) break;
    extended.push(to);
    distance -= link.long;
  }
  return extended;
}

/** Where a way stops, how long it is and which of its stretches are underground. `cut` ends it at its last stop, or starts it at its first, where the map's line goes on to a siding. */
function measured(l, net) {
  const { nodes } = net, { wait, speed } = KINDS[l.kind], train = lengthOf(l);
  let list = l.list;
  if (l.stock && !l.stops) {
    list = pastStop(list, l.calls, net, train / 2);
    list = pastStop([...list].reverse(), l.calls, net, train / 2).reverse();
  }
  let at = metersTo(nodes, list);
  const find = () => l.calls.map(([x, y]) => { let best = 45, s = -1; list.forEach((n, i) => { const d = hypot(nodes[n].x - x, nodes[n].y - y); if (d < best) { best = d; s = at[i]; } }); return s; }).filter((s) => s >= 0).reduce((all, s) => (all.some((o) => abs(o - s) < 220) ? all : [...all, s]), []).sort((a, b) => a - b);
  let stops = l.stops ?? find(); const starts = !nodes[list[0]].edge, ends = !nodes[list.at(-1)].edge;
  if (stops.length && !l.stops) {
    const from = starts ? at.findLastIndex((s) => s <= max(0, stops[0] - train / 2 - 6)) : 0, to = ends ? at.findIndex((s) => s >= stops.at(-1) + train / 2 + 6) : -1;
    list = list.slice(max(0, from), to < 0 ? undefined : to + 1); at = metersTo(nodes, list); stops = find();
  }
  // Track points can be 12 m apart. End the route half a train past the stop
  // without moving the shared track or its junctions.
  const path = list.map((n) => nodes[n]);
  if (l.stock && stops.length) {
    const clip = (i, j, extra) => {
      const span = abs(at[j] - at[i]);
      if (extra <= 0 || extra >= span) return 0;
      const a = path[i], b = path[j], t = extra / span;
      path[i] = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, up: a.up + (b.up - a.up) * t };
      return extra;
    };
    const last = path.length - 1;
    if (ends) at[last] -= clip(last, last - 1, at[last] - stops.at(-1) - train / 2);
    if (starts) {
      const cut = clip(0, 1, stops[0] - train / 2);
      at = at.map((d) => max(0, d - cut));
      stops = stops.map((d) => d - cut);
    }
  }
  const total = at.at(-1); if (total < train + 150) return null;
  const way = list.slice(1).map((n, i) => l.linkBetween(list[i], n)), hidden = [];
  way.forEach((k, i) => { if (!k.tunnel) return; if (hidden.length && at[i] - hidden.at(-1)[1] < 1) hidden.at(-1)[1] = at[i + 1]; else hidden.push([at[i], at[i + 1]]); });
  const limits = way.map((k) => k.speed).filter(Boolean).sort((a, b) => a - b), most = min(speed, max(9, limits[limits.length >> 1] ?? speed));
  // The first and the last stop of a line are where its trains stand.
  const calls = stops.filter((s) => (!starts || s > train * 1.2) && (!ends || s < total - train * 1.2)).map((s) => [s, wait]);
  return { ...l, list, path, way, at, long: total, stops: calls, starts, ends, hidden, speed: most, first: starts ? wait : 0, last: ends ? wait : 0 };
}
/** Use the same precision here and in the file so the return trip starts exactly when the arriving run ends. */
const timed = (w) => ({
  long: round(w.long * 10) / 10, speed: round(w.speed * 10) / 10, ...(w.starts && { starts: true }), ...(w.ends && { ends: true }),
  stops: [...(w.first ? [[0, w.first]] : []), ...w.stops, ...(w.last ? [[w.long, w.last]] : [])].map(([s, t]) => [round(s * 10) / 10, round(t)]),
});

/** Finds a time for every train, so that no two are ever in the same place, and adds them to `rails`. Trains that end at a station go back from the track they came in on. */
function timetable(lines, net, walk, rails, say) {
  const { nodes, links } = net, linkOf = new Map(); links.forEach((l) => { linkOf.set(`${l.a},${l.b}`, l); linkOf.set(`${l.b},${l.a}`, l); });
  const linkBetween = (a, b) => linkOf.get(`${a},${b}`), ways = lines.map((l) => measured({ ...l, linkBetween }, net)).filter(Boolean), used = new Set(), groups = [];
  /** The way back, starting on the track where another ends. It goes over the first switches to its own track, or stays on this one. */
  const back = (w, from) => {
    const turned = [...from.list].reverse(), at = new Set(w.list), joined = at.has(turned[1]) && w.list.indexOf(turned[1]) > w.list.indexOf(turned[0]) ? [turned[1]] : walk.route(turned.slice(0, 2), at, 1500);
    if (!joined) return null;
    const on = w.list.indexOf(joined.at(-1)), list = [turned[0], turned[1], ...joined.filter((n) => n !== turned[1] && n !== turned[0]), ...w.list.slice(on + 1)];
    for (let i = 1; i < list.length; i++) if (!linkBetween(list[i - 1], list[i]) || (i > 1 && walk.straight(list[i - 2], list[i - 1], list[i]) < 0.6)) return null;
    return measured({ ...w, list, stops: undefined }, net);
  };
  for (const w of ways) {
    if (used.has(w)) continue; used.add(w);
    const group = [w], partner = (end) => ways.find((o) => !used.has(o) && o.key === w.key && o.starts && hypot(nodes[o.list[0]].x - nodes[end.list.at(-1)].x, nodes[o.list[0]].y - nodes[end.list.at(-1)].y) < 500);
    if (w.ends) { const o = partner(w), b = o && back(o, w); if (o) { used.add(o); group.push(b ?? o); if (!b) groups.push([o]), group.pop(); } else if (w.starts || !ways.some((q) => q !== w && q.key === w.key)) group.push(measured({ ...w, list: [...w.list].reverse(), stops: undefined }, net)); }
    // The arriving train already waits at its terminus. Don't reopen the doors for a second wait.
    if (group[1]?.starts && w.ends) group[1].first = 0;
    groups.push(group.filter(Boolean));
  }
  const slots = rails.period / TICK, taken = new Uint8Array(slots * nodes.length); let cars = 0, trips = 0;
  const marksOf = (w, train) => { const time = timeline(timed(w), train, KINDS[w.kind].speed), marks = []; let a = 0; for (let t = 0; t < time.total; t += TICK) { const head = time.at(t); while (a < w.at.length && w.at[a] < head - train - 25) a++; for (let i = a; i < w.at.length && w.at[i] < head + 60; i++) marks.push([t / TICK, w.list[i]]); } return { marks, total: time.total }; };
  /** When each part of a round starts, and which points it takes up when. Null when it would meet itself. */
  const planOf = (group) => {
    const { kind, every, stock } = group[0], train = lengthOf(group[0]), many = max(1, floor(rails.period / min(rails.period, max(120, every ?? KINDS[kind].every)))), slot = rails.period / many;
    for (let tries = 0; tries < 12; tries++) {
      const legs = group.map((w) => marksOf(w, train)), total = legs.reduce((s, l) => s + l.total, 0);
      // Trains that go back and forth between two stations leave again when the next one is due.
      if (group.length === 2 && group[0].starts && group[1].ends && !tries) { const over = (slot - (total % slot)) % slot; group[0].last += over / 2; group[1].last += over / 2; continue; }
      let start = 0; const starts = [], marks = legs.flatMap(({ marks: m, total: t }) => { const from = round(start / TICK); starts.push(start); start += t; return m.map(([q, n]) => [q + from, n]); });
      // A long round can meet the train that left one period earlier.
      const own = new Map(), meets = marks.some(([q, n]) => { const k = (q % slots) * nodes.length + n, o = own.get(k); own.set(k, q); return o !== undefined && abs(o - q) > slots / 2; });
      if (!meets) return { group, kind, many, marks, starts, size: (stock ?? KINDS[kind]).cars.length * starts.reduce((s, _, j) => s + ceil(((starts[j + 1] ?? total) - starts[j]) / rails.period), 0) };
      if (group.length < 2) return null;
      group[0].last += 40;
    }
    return null;
  };
  const plans = groups.flatMap((g) => { const p = planOf(g) ?? (g.length === 2 ? planOf([g[0]]) : null); return p ? [p] : []; });
  // Lines that show trains where no other one does come first, and each gets one train before any gets its second.
  const rest = new Set(plans), order = [], served = new Set(), first = { metro: 1e6, light: 9e5 };
  const adds = (p) => (first[p.kind] ?? 0) + p.group.reduce((s, w) => s + w.way.reduce((n, l) => n + (l.tunnel || served.has(l) ? 0 : l.long), 0), 0);
  while (rest.size) { let best = null, most = -1; for (const p of rest) { const v = adds(p); if (v > most) { most = v; best = p; } } rest.delete(best); order.push(best); for (const w of best.group) for (const l of w.way) served.add(l); }
  const looks = new Set();
  // A metro runs more often than the rest, so its lines get two before the others have their first.
  const turns = [...Array(11).keys()].flatMap((n) => order.flatMap((p, k) => { const turn = first[p.kind] ? n : n - 1; return turn >= 0 ? [[p, k, turn]] : []; }));
  turns.forEach(([p, k, turn]) => {
    const { group, kind, many, marks, starts, size } = p; if (turn >= many || cars + size > MOST_CARS) return;
    const wanted = round(((turn * rails.period) / many + k * 38) / TICK); let found = -1;
    // Close to its turn if it can be, earlier or later if not.
    for (let i = 0; i < slots / many && found < 0; i++) { const phase = (((wanted + (i % 2 ? 1 : -1) * ceil(i / 2)) % slots) + slots) % slots; if (!marks.some(([t, n]) => taken[((t + phase) % slots) * nodes.length + n])) found = phase; }
    if (found < 0) return;
    for (const [t, n] of marks) taken[((t + found) % slots) * nodes.length + n] = 1;
    // The last lines share the plain look of their kind, because every look is drawn on its own.
    if (!p.look) {
      const { stock, color } = group[0], own = stock?.fleet ?? `${kind} ${stock?.name ?? color ?? ""}`.trim();
      p.look = stock || looks.has(own) || looks.size < MOST_LOOKS ? own : kind;
      if (!stock) looks.add(p.look);
      addTrain(rails, p.look, kind, p.look === own ? color : null, stock);
    }
    cars += size;
    p.ids ??= group.map((w) => rails.routes.push({ name: w.name, ...timed(w), line: packed(thin(w.path, 0.08)), hidden: w.hidden.map((h) => h.map(round)) }) - 1);
    p.ids.forEach((id, j) => { rails.trips.push([id, j ? `${p.look} back` : p.look, (found * TICK + starts[j]) % rails.period]); trips++; });
  });
  for (const name of Object.keys(rails.trains)) if (!rails.trips.some(([, t]) => t === name)) delete rails.trains[name];
  return trips;
}

/** The looks of a train: bare metal or white with the color of its line. */
function addTrain(rails, look, kind, color, stock) {
  if (rails.trains[look]) return;
  const { speed } = KINDS[kind], { cars, long: [end, mid], nose } = stock ?? KINDS[kind], own = color ?? { metro: "#3a6ea5", light: "#3a6ea5", local: "#2f6f8f", far: "#33475b", hauled: "#3d5a80", freight: "#8a4b2a" }[kind], body = kind === "metro" ? "#bfc4c7" : kind === "hauled" ? "#c3c7c9" : "#e9ebea", dark = "#3b4147";
  const names = Object.fromEntries([...new Set(cars.map((c) => c.replace(/^-/, "")))].map((c) => [c, `${look} ${c}`]));
  for (const [c, name] of Object.entries(names)) rails.cars[name] = stock ? {
    ...(stock.fleet && { fleet: stock.fleet }), long: carLong(c, end, mid), ...stock.coach, ...(c === "cab" && { nose, front: stock.front }),
  } : c === "wagon" ? { long: 14, paint: ["#7a4a35", "#7a4a35", "#2c2d30", "#2c2d30"], look: "wagon" } : c === "loco" ? { long: 20, paint: [own, "#e6e8e8", dark, "#4a4f54"], nose: 0.9, look: "loco" } : { long: carLong(c, end, mid), paint: [body, kind === "far" ? dark : own, dark, "#9da3a7"], low: own, doors: kind === "metro" ? "#aab0b4" : own, ...(c === "cab" && { nose, ...(kind !== "metro" && kind !== "far" && { front: own }) }) };
  const list = cars.map((c) => (c.startsWith("-") ? `-${names[c.slice(1)]}` : names[c]));
  rails.trains[look] = { cars: list, speed };
  rails.trains[`${look} back`] = { cars: [...list].reverse().map((c) => (c.startsWith("-") ? c.slice(1) : `-${c}`)), speed };
}

/** What the map has around a place, for `ASKED`. */
async function mapOf({ center: [lat, lon], reach }, { extract, read }, asked = ASKED) {
  const d = (reach * 1.1) / METERS, e = d / Math.cos((lat * Math.PI) / 180), box = [lat - d, lon - e, lat + d, lon + e];
  const ask = read ?? ((q) => overpass(q, { maxAge: RECENT })), at = `(${box.map((n) => n.toFixed(5)).join(",")});`;
  return extract ? readExtract(extract, asked, box) : Promise.all(asked.map((l) => ask(`[out:json][timeout:180][maxsize:1000000000];(${l.map((f) => f + at).join("")});out body${l.includes(STOP_AREAS) ? "" : " geom"};`)));
}
/** Refresh just the details, even on a scripted railway. Never rebuild its timetable or move its tracks. */
export async function addRailDetails(folder, say, options = {}) {
  const read = (f) => JSON.parse(readFileSync(join(folder, f), "utf8")), file = join(folder, "rails.json");
  if (!existsSync(file)) throw new Error(`${folder} has no rails.json. Run npm run trains first.`);
  const place = read("place.json"), scene = read("scene.json"), rails = read("rails.json");
  const [ways, stands, nodes, areas] = await mapOf(place, options, [ASKED[0], ASKED[3], ASKED[5], [STOP_AREAS]]);
  const { exact } = project(place.center), flat = (p) => exact(p).map((n) => n / 2);
  const names = matchPlatformNames(rails.platforms, stands, (e) => outlines(e, flat), stopAreaNames(areas));
  rails.platformNames = names.length ? names : undefined;
  rails.equipment = railEquipment(rails, ways, nodes, place, scene);
  writeFileSync(file, `${JSON.stringify(rails)}\n`);
  const { buffers = [], signals = [], crossings = [] } = rails.equipment ?? {};
  say(`${folder}: ${names.length} named platforms, ${buffers.length} buffers, ${signals.length} signals and ${crossings.length} crossings.`);
}
/** The tracks clear of the ground, and level with each other where they share a bed. */
export const leveled = (rails, scene) => { const ground = groundOf(scene.hills); return level(rails, (x, y) => ground(x, -y)); };
/** Takes tracks down where the map has them under a street or in a tunnel. */
export function dug(rails, elements, place, scene, options) {
  const { net, roads } = groundwork(elements, place, scene, options), { nodes, links } = net, under = groundOf(scene.hills), ground = (x, y) => under(x, -y), near = new Squares();
  inStreets(net, roads);
  links.forEach((l, i) => { const A = nodes[l.a], B = nodes[l.b]; near.add(A.x, A.y, B.x, B.y, i); });
  /** The link under a piece of track. A viaduct can end right over a ramp, so a track on a bridge takes a bridge where there is one, and a track on the ground doesn't. */
  const linkAt = (p, a, b, tunnels = false, bridge = undefined) => { let best = 4, found = null; for (const i of near.near(p.x, p.y, p.x, p.y, 2)) { const l = links[i], A = nodes[l.a], B = nodes[l.b]; if ((l.tunnel && !tunnels) || !along(b.x - a.x, b.y - a.y, B.x - A.x, B.y - A.y)) continue; const [d] = toLine(p.x, p.y, A.x, A.y, B.x, B.y); const off = d + (bridge !== undefined && Boolean(l.bridge || l.shared) !== bridge ? 2 : 0); if (d < 2 && off < best) { best = off; found = l; } } return found; };
  dig(net, ground, (A, B) => { for (const r of roads.near(A.x, A.y, B.x, B.y)) if (r.up === undefined && r.width >= 5 && !along(B.x - A.x, B.y - A.y, r.c - r.a, r.d - r.b) && cross(A.x, A.y, B.x, B.y, r.a, r.b, r.c, r.d)) return r; return null; });
  return sink(rails, net, ground, linkAt);
}
/** Takes the trees off a place's tracks and out of their cuttings, in its `trees.bin`. */
export function clearTrees(folder, rails, scene) {
  const file = join(folder, "trees.bin"); if (!existsSync(file)) return 0;
  const bytes = readFileSync(file), left = treesBeside(bytes, rails, groundOf(scene.hills)); if (left !== bytes) writeFileSync(file, left);
  return (bytes.length - left.length) / 6;
}
/** Reads a city's survey of the bare ground, if it has one, and the station halls with their own roofs. */
async function railGround({ center: [lat, lon], reach }, scene, say) {
  const { bedsIn, hallsIn } = await import("./records.mjs"), up = Math.round(reach * 1.05) / METERS, over = up / Math.cos((lat * Math.PI) / 180), p = project([lat, lon]), survey = await bedsIn([lat, lon])?.([lat - up, lon - over, lat + up, lon + over], say);
  const beds = survey && ((x, y) => { const q = p.from([x * 2, y * 2]), v = survey(q.lat, q.lon); return v === null || v === undefined ? null : v - (scene.hills?.low ?? 0); });
  return { beds, halls: hallsIn([lat, lon]) };
}
/** Reads the railways around a place and writes its `rails.json`. `extract` is a downloaded map, which saves asking at all. */
export async function addTrains(folder, say, { extract, read } = {}) {
  const [place, scene] = ["place.json", "scene.json"].map((f) => JSON.parse(readFileSync(join(folder, f), "utf8"))), file = join(folder, "rails.json");
  if (existsSync(file) && !JSON.parse(readFileSync(file, "utf8")).made) return say(`${folder}/rails.json was made by a script of its own, so it stays as it is.`);
  const { center: [lat, lon], reach } = place, elements = await mapOf(place, { extract, read });
  // Read here, because the list of cities itself needs this file.
  const { cityBridges, raisesRails } = await import("./records.mjs"), up = Math.round(reach * 1.05) / METERS, over = up / Math.cos((lat * Math.PI) / 180);
  // Where the railway bridges are among the raised roads, `npm run roads` has measured them already. Heights that aren't in doubt are a survey of the roads, which says nothing about railways.
  const seen = scene.hills && !raisesRails([lat, lon]) ? await cityBridges([lat, lon], [lat - up, lon - over, lat + up, lon + over], project([lat, lon]), scene.hills.low, say) : null, measured = seen?.doubt ? seen : null;
  const models = existsSync(join(folder, "models")) ? readdirSync(join(folder, "models")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(folder, "models", f), "utf8"))) : [];
  // A contributed bridge that hangs from cables or an arch has no posts under its tracks either.
  if (existsSync(join(folder, "bridges"))) for (const f of readdirSync(join(folder, "bridges")).filter((f) => f.endsWith(".json"))) { const { ends } = JSON.parse(readFileSync(join(folder, "bridges", f), "utf8")); models.push({ road: { along: ends } }); }
  const options = { measured, models, ...await railGround(place, scene, say) }, rails = layRails(elements, place, scene, (m) => say(`${folder}: ${m}`), options);
  if (!rails) return say(`${folder} has no railway above the ground.`);
  writeFileSync(file, `${JSON.stringify({ made: "npm run trains", ...leveled(rails, scene) })}\n`);
  // Tracks lie on their bridges first, and then go down from there where a bridge ends at a tunnel.
  seatRails(folder);
  const made = dug(JSON.parse(readFileSync(file, "utf8")), elements, place, scene, options);
  made.equipment = railEquipment(made, elements[0], elements[5], place, scene);
  writeFileSync(file, `${JSON.stringify(made)}\n`);
  clearTrees(folder, made, scene);
  addViaducts(folder, say);
}

/** Reads what kind each track of a place is again, and leaves its trains, platforms and heights as they are, also where a script of its own set them. Light rail that lies in a street gets its rails there. */
export function refit(rails, elements, place, scene, options) {
  const { net, roads } = groundwork(elements, place, scene, options), { nodes, links } = net, near = new Squares(), had = new Set(), tracks = [], names = [];
  inStreets(net, roads);
  links.forEach((l, i) => { if (!l.tunnel) { const A = nodes[l.a], B = nodes[l.b]; near.add(A.x, A.y, B.x, B.y, i); } });
  /** The link that a piece of a track was drawn from. */
  const linkAt = (a, b) => { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; let best = 2, found = null; for (const i of near.near(x, y, x, y, 2)) { const l = links[i], A = nodes[l.a], B = nodes[l.b]; if (!along(b.x - a.x, b.y - a.y, B.x - A.x, B.y - A.y)) continue; const [d] = toLine(x, y, A.x, A.y, B.x, B.y); if (d < best) { best = d; found = l; } } return found; };
  // What an earlier run brought down into the ground goes back up first, so that a second run gives the same.
  if (rails.made || rails.tracks.some((t) => t[0] > 7)) { const under = groundOf(scene.hills); rails = afloat(rails, (x, y) => under(x, -y), linkAt); }
  for (const [kind, ...line] of rails.tracks) {
    if (kind === PAVED) continue;
    // Long straight pieces are taken apart, because the map can change along them.
    const path = split(unpacked(line)), at = path.slice(1).map((p, i) => linkAt(path[i], p));
    // Where the map has changed since, a track is like the piece before it, or after it.
    const is = at.map((l) => l?.is); for (let i = 1; i < is.length; i++) is[i] ??= is[i - 1]; for (let i = is.length - 2; i >= 0; i--) is[i] ??= is[i + 1];
    let part = [path[0]], name = is[0];
    const end = () => { if (part.length > 1) { tracks.push([kind, ...packed(thin(part, 0.15))]); names.push(name ?? '{"kind":"rail"}'); } };
    at.forEach((l, i) => {
      if (l) had.add(l);
      if (l?.street && kind < BRIDGE) { end(); part = [path[i + 1]]; name = is[i + 1]; return; }
      if (is[i] !== name) { end(); part = [path[i]]; name = is[i]; }
      part.push(path[i + 1]);
    });
    end();
  }
  fitted(net, rails.tracks.filter((t) => t[0] !== PAVED).flatMap((t) => { const l = unpacked(t.slice(1)); return [l[0], l.at(-1)]; }));
  const fresh = drawn(net, walker(net), (l) => l.street || ((l.crossed || l.uncovered) && !had.has(l)));
  return { ...rails, routes: surfaced(rails.routes ?? [], linkAt), tracks: [...tracks, ...fresh.tracks], ...listed([...names, ...fresh.names]) };
}
/** Brings the stretches that are open now to the heights that the tracks at both ends of them have already. */
function fitted({ nodes, links }, ends) {
  const own = links.filter((l) => l.uncovered), done = new Set();
  for (const first of own) {
    if (done.has(first)) continue;
    const group = [first], at = new Set(); done.add(first);
    for (const l of group) for (const n of [l.a, l.b]) { at.add(n); for (const i of nodes[n].links) if (links[i].uncovered && !done.has(links[i])) { done.add(links[i]); group.push(links[i]); } }
    const spots = [...at].map((n) => nodes[n]), off = spots.flatMap((p) => { const e = ends.find((q) => hypot(q.x - p.x, q.y - p.y) < 0.6 && abs(q.up - p.up) < 12); return e ? [{ x: p.x, y: p.y, by: e.up - p.up }] : []; });
    if (off.length) for (const p of spots) { let sum = 0, all = 0; for (const o of off) { const w = 1 / (hypot(o.x - p.x, o.y - p.y) + 0.01) ** 2; sum += o.by * w; all += w; } p.fit = sum / all; }
    for (const p of spots) p.up += p.fit ?? 0;
  }
  for (const l of own) Object.assign(l, { from: nodes[l.a], to: nodes[l.b] });
}
/** The ways of trains, without the stretches underground that are open now. There they run at the height of the tracks. */
function surfaced(routes, linkAt) {
  return routes.map((r) => {
    if (!r.hidden?.length) return r;
    const path = split(unpacked(r.line)), at = path.slice(1).map((p, i) => linkAt(path[i], p)), s = [0]; for (let i = 1; i < path.length; i++) s.push(s[i - 1] + hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    let changed = false;
    const hidden = r.hidden.filter(([a, b]) => {
      const inside = at.flatMap((l, i) => ((s[i] + s[i + 1]) / 2 > a + 1 && (s[i] + s[i + 1]) / 2 < b - 1 ? [l] : [])); if (!inside.length || !inside.every((l) => l?.uncovered)) return true;
      path.forEach((p, i) => { if (s[i] < a - 1 || s[i] > b + 1) return; const l = [at[i - 1], at[i]].find((o) => o?.uncovered); if (l) p.up = l.from.up + (l.to.up - l.from.up) * toLine(p.x, p.y, l.from.x, l.from.y, l.to.x, l.to.y)[1]; });
      changed = true; return false;
    });
    return changed ? { ...r, line: packed(thin(path, 0.08)), hidden } : r;
  });
}
/** Reads only what kind each track of a place is, and writes it into its `rails.json`. */
export async function addTracks(folder, say, { extract, read } = {}) {
  const json = (f) => JSON.parse(readFileSync(join(folder, f), "utf8")), file = join(folder, "rails.json");
  if (!existsSync(file)) return say(`${folder} has no rails.json. Run npm run trains first.`);
  const place = json("place.json"), scene = json("scene.json"), elements = await mapOf(place, { extract, read }), options = await railGround(place, scene, say), rails = dug(leveled(refit(json("rails.json"), elements, place, scene, options), scene), elements, place, scene, options);
  rails.equipment = railEquipment(rails, elements[0], elements[5], place, scene);
  writeFileSync(file, `${JSON.stringify(rails)}\n`);
  clearTrees(folder, rails, scene);
  say(`${folder}: ${rails.tracks.length} tracks of ${rails.systems.length} kinds.`);
}
/** The points of a packed line, in meters. */
export const unpacked = (line) => { const out = []; let x = 0, y = 0, up = 0; for (let i = 0; i + 2 < line.length; i += 3) out.push({ x: (x += line[i]) / 10, y: (y += line[i + 1]) / 10, up: (up += line[i + 2]) / 10 }); return out; };
/** A line with a point at least every 12 m. */
const split = (line) => line.flatMap((b, i) => { if (!i) return [b]; const a = line[i - 1], n = max(1, ceil(hypot(b.x - a.x, b.y - a.y) / STEP)); return Array.from({ length: n }, (_, k) => { const t = (k + 1) / n; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, up: a.up + (b.up - a.up) * t }; }); });

/** Puts the viaducts that a city describes into its `rails.json`, without reading the map again. Run it after the ground has changed. */
export function addViaducts(folder, say) {
  const read = (f) => JSON.parse(readFileSync(join(folder, f), "utf8")), { center } = read("place.json"), about = viaductsIn(center); if (!about) return;
  const scene = read("scene.json"), lines = onMap(about.lines, scene, center); if (!lines.length) return;
  const rails = layViaducts(read("rails.json"), lines, scene, center), next = clearBlocks(scene, lines.flatMap((v) => v.clear ?? []), Object.assign({}, ...lines.map((v) => v.low))), before = JSON.stringify(scene), after = JSON.stringify(next);
  writeFileSync(join(folder, "rails.json"), `${JSON.stringify(rails)}\n`);
  if (after !== before) writeFileSync(join(folder, "scene.json"), after);
  say(`${folder}: ${rails.viaducts.length} viaducts on ${rails.viaducts.reduce((n, v) => n + v.posts.length / 3, 0)} supports.`);
}
