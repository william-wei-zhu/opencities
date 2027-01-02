import { groundOf } from "../engine/hills.ts";
import { project, sites } from "./geo.mjs";

const { abs, hypot, min, max, round } = Math;
const hidden = (t) => t.location === "underground" || t.layer < 0 || t.level < 0 || (t.tunnel && t.tunnel !== "no") || t.disused === "yes";
const raised = (t) => t.layer > 0 || t.level > 0 || (t.bridge && t.bridge !== "no");

/** Both sides and directions refer to the OSM way, not to the order in rails.json.
 * https://wiki.openstreetmap.org/wiki/Tag:railway%3Dsignal */
function details(t) {
  if (t.railway === "buffer_stop") return { kind: "buffers" };
  if (t.railway === "signal") {
    const direction = t["railway:signal:direction"], position = t["railway:signal:position"];
    if (!["forward", "backward"].includes(direction) || !["left", "right"].includes(position)) return;
    // A whistle board, for example, is also railway=signal.
    if (!["main", "combined", "distant", "shunting"].some((k) => t[`railway:signal:${k}:form`] === "light")) return;
    const sign = direction === "forward" ? 1 : -1;
    return { kind: "signals", sign, side: sign * (position === "left" ? -1 : 1) };
  }
  if (t.railway === "level_crossing" && !raised(t)) {
    const flags = (t["crossing:light"] === "yes" ? 1 : 0) | (["yes", "half", "double_half", "full", "gate"].includes(t["crossing:barrier"]) ? 2 : 0);
    if (flags) return { kind: "crossings", flags };
  }
}

/** Read both neighbors by node id. A missing point isn't a track end, and two ways
 * meeting at a signal must agree which way is forward. */
function onWays(ways, stops, flat) {
  for (const { nodes, geometry, tags } of ways) {
    if (!nodes || !/^(rail|light_rail|subway|narrow_gauge)$/.test(tags?.railway)) continue;
    nodes.forEach((id, i) => {
      const s = stops.get(id);
      if (!s) return;
      const p = geometry?.[i] && flat(geometry[i]);
      if (!p || !(hypot(p[0] - s.x, p[1] - s.y) < 0.1) || hidden(tags) || (s.flags && raised(tags)) || /^(test|military)$/.test(tags.usage)) s.skip = true;
      for (const sign of [-1, 1]) {
        const j = i + sign;
        if (j < 0 || j >= nodes.length) continue;
        if (!geometry?.[j]) { s.skip = true; continue; }
        const [x, y] = flat(geometry[j]), length = hypot(x - s.x, y - s.y);
        if (!(length > 0.1)) s.skip = true;
        s.links.push({ dx: (x - s.x) / length, dy: (y - s.y) / length, sign, bridge: !!tags.bridge && tags.bridge !== "no" });
      }
    });
  }
  return [...stops.values()].filter((s) => {
    const [a, b] = s.links;
    if (s.skip || s.links.length !== (s.kind === "buffers" ? 1 : 2)) return false;
    if (b && (a.dx * b.dx + a.dy * b.dy > -0.94 || a.bridge !== b.bridge || (s.sign && a.sign === b.sign))) return false;
    const dx = a.dx - (b?.dx ?? 0), dy = a.dy - (b?.dy ?? 0);
    const factor = b ? a.sign * (s.sign ?? 1) / hypot(dx, dy) : -1;
    s.dx = dx * factor; s.dy = dy * factor;
    return true;
  });
}

/** Index the few mapped nodes, not every segment of a city's streets. Tracks are
 * differences in decimeters, roads absolute half meters. */
function match(lines, points, road = false) {
  if (!points.length) return;
  const { mark } = sites(points.map((s) => [s.x, s.y, s]));
  const stride = road ? 2 : 3, radius = road ? 1 : 4;
  for (const line of lines) {
    let x = 0, y = 0, up = 0;
    for (let i = 1; i + stride <= line.length; i += stride) {
      const a = x, b = y, h = up;
      if (road) { x = line[i] / 2; y = line[i + 1] / 2; }
      else { x += line[i] / 10; y += line[i + 1] / 10; up += line[i + 2] / 10; }
      if (i === 1) continue;
      const u = x - a, v = y - b, long = hypot(u, v);
      if (!long) continue;
      mark(min(a, x) - radius, min(b, y) - radius, max(a, x) + radius, max(b, y) + radius, ([px, py, s]) => {
        const dx = u / long, dy = v / long, along = (px - a) * dx + (py - b) * dy, across = (px - a) * dy - (py - b) * dx;
        const distance = (at, off) => hypot(max(0, -at, at - long), off);
        const d = distance(along, across);
        if (d > radius) return;
        if (s.side) {
          const offset = s.side * 2.08;
          if (distance(along + offset * (s.dy * dx - s.dx * dy), across + offset * (s.dx * dx + s.dy * dy)) < 1.8) s.skip = true;
        }
        // A buffer spans the track. Keep other pieces within its clearance, too.
        const buffer = s.kind === "buffers";
        if (d > (buffer ? 2.8 : road ? 1 : 0.75)) return;
        const first = i === 1 + stride && along < 1, last = i + stride === line.length && long - along < 1;
        const t = buffer ? (first ? 0 : 1) : min(1, max(0, along / long));
        const hit = { line, i, dx, dy, d: buffer ? hypot(along - t * long, across) : d, x: a + t * u, y: b + t * v, up: h + t * (up - h), first, last };
        (road ? s.roads : s.tracks).push(hit);
      });
    }
  }
}

/** At a bend either of the two adjoining segments may be closest. Never choose
 * between different tracks, including those at different heights. */
function single(hits, stride) {
  const [a, b] = hits;
  if (!a || hits.length > 2 || (b && (a.line !== b.line || b.i !== a.i + stride || a.dx * b.dx + a.dy * b.dy < 0.94))) return;
  return b && b.d < a.d ? b : a;
}

/** For the final packed tracks, including those made by a city's own script.
 * Rows start with the OSM node id and absolute east, north, up in decimeters.
 * Then the compass bearing of travel (into a buffer), and for signals the driver's
 * side (-1 left, 1 right). Crossings have street width in meters and flags instead:
 * 1 for warning lights, 2 for barriers, 3 for both. No verified rows: undefined. */
export function railEquipment(rails, ways, nodes, { center, reach }, scene) {
  const { exact } = project(center), flat = (p) => exact(p).map((v) => v / 2), stops = new Map();
  const half = min(reach, scene.hills?.half ?? Infinity);
  for (const node of nodes) {
    const { id, tags } = node, item = tags && details(tags);
    if (!item || hidden(tags) || (node.type && node.type !== "node") || !Number.isSafeInteger(id) || id <= 0) continue;
    const [x, y] = flat(node);
    if (!(max(abs(x), abs(y)) < half - (item.flags ? 12 : 3))) continue;
    stops.set(id, { id, x, y, ...item, links: [], tracks: [], roads: [] });
  }
  if (!stops.size) return;
  const points = onWays(ways, stops, flat), crossings = points.filter((s) => s.flags);
  match(rails.tracks, points);
  match(scene.roads ?? [], crossings, true);
  const ground = crossings.length && groundOf(scene.hills), out = {};
  for (const s of points.sort((a, b) => a.id - b.id)) {
    const p = single(s.tracks, 3);
    if (!p || s.skip || p.line[0] === 7 || (p.line[0] >= 2) !== s.links[0].bridge || p.d > 0.4) continue;
    const dot = p.dx * s.dx + p.dy * s.dy;
    if (abs(dot) < 0.94) continue;
    const row = [`n${s.id}`, round(p.x * 10), round(p.y * 10), round(p.up * 10)];
    if (s.kind === "buffers") {
      if (s.tracks.length !== 1 || p.first === p.last || p.first !== (dot < 0)) continue;
    } else if (p.first || p.last) continue;
    if (s.flags) {
      const road = single(s.roads, 2);
      if (!road || road.first || road.last || abs(road.dx * p.dy - road.dy * p.dx) < 0.42) continue;
      if (p.line[0] >= 2 || abs(p.up - ground(p.x, -p.y)) >= 1.6) continue;
      row.push(road.line[0], s.flags);
    } else {
      row.push((round(Math.atan2(s.dx, s.dy) * 180 / Math.PI) + 360) % 360);
      if (s.side) row.push(s.side);
    }
    (out[s.kind] ??= []).push(row);
  }
  if (Object.keys(out).length) return out;
}
