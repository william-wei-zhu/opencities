import { boxOf, insideOf, simplify, sites } from "./geo.mjs";
import { ROADS } from "./roads.mjs";
import { number } from "./sections.mjs";
import { clipLine } from "./shapes.mjs";

const key = (q) => q.lat + "," + q.lon;
const atGrade = (t) => ![t.tunnel, t.bridge, t.indoor, t.covered, t.area].some((v) => v && v !== "no") && Number(t.layer ?? 0) === 0 && Number(t.level ?? 0) === 0;
const earth = /^(earth|dirt|unpaved|ground|gravel|fine_gravel|grass|sand|woodchips)$/;
const width = (t) => number(String(t.width).replace(",", "."));
const paint = (t) => {
  const marks = t["crossing:markings"];
  if (/^(no|unmarked)$/.test(t.crossing) || marks === "no") return false;
  // A signal by itself says nothing about paint. Older maps used
  // "uncontrolled" for a marked crossing without traffic lights.
  if (marks) return /^(yes|zebra|zebra:double|ladder|lines)$/.test(marks);
  if (/^(marked|zebra|uncontrolled)$/.test(t.crossing)) return true;
};
const direction = (line, i, p) => {
  const [a, b] = p.to(line[i - 1] ?? line[i]), [x, y] = p.to(line[i + 1] ?? line[i]), len = Math.hypot(x - a, y - b);
  return len ? [(x - a) / len, (y - b) / len] : null;
};

/** Keep the stripes on the road as actually drawn. A crossing can be in
 * the middle of a long block and its node lost when simplifying the street. */
function stripes(nodes, streets, roads, p, h) {
  for (const { tags: t, geometry } of streets) {
    if (!atGrade(t) || /^(motorway|motorway_link|pedestrian)$/.test(t.highway) || earth.test(t.surface)) continue;
    const line = (geometry ?? []).filter(Boolean);
    line.forEach((q, i) => {
      const node = nodes.get(key(q));
      if (node?.marked && (node.width ?? 0) < ROADS[t.highway]) {
        node.width = ROADS[t.highway];
        node.street = direction(line, i, p);
      }
    });
  }
  const crossings = [...nodes.values()].filter((n) => n.street).map((n) => [...p.to(n.point), n]), { mark } = sites(crossings);
  for (const [w, ...line] of roads) for (let i = 2; i < line.length; i += 2) {
    const x = line[i - 2], y = line[i - 1], a = line[i], b = line[i + 1], len = Math.hypot(a - x, b - y);
    if (!len) continue;
    const dx = (a - x) / len, dy = (b - y) / len;
    mark(Math.min(x, a) - 2, Math.min(y, b) - 2, Math.max(x, a) + 2, Math.max(y, b) + 2, ([u, v, n]) => {
      if (n.width !== w || Math.abs(dx * n.street[0] + dy * n.street[1]) < 0.7) return;
      const along = Math.max(0, Math.min(len, (u - x) * dx + (v - y) * dy));
      const cx = x + dx * along, cy = y + dy * along, d = Math.hypot(u - cx, v - cy);
      if (d >= (n.nearest ?? 2)) return;
      n.nearest = d;
      // From sampa.world's crossingStripes. An oblique crossing needs
      // more length to get from curb to curb. Coordinates are half meters.
      let [ex, ey] = n.across ?? [-dy, dx], sine = Math.abs(ex * dy - ey * dx);
      if (sine < 0.36) { ex = -dy; ey = dx; sine = 1; }
      const reach = (w - 0.64) / sine;
      n.ends = [cx - ex * reach, cy - ey * reach, cx + ex * reach, cy + ey * reach].map(Math.round);
    });
  }
  return crossings.flatMap(([, , n]) => n.ends?.every((v) => Math.abs(v) <= h) ? [[4, n.span ?? 3, ...n.ends]] : []);
}

/** In a modeled garden a path is already paved in 3D but still needs
 * a line on the small map. Sample at two meters to catch long segments. */
function divide(line, garden, p) {
  if (!garden) return [[false, line]];
  const pieces = [];
  let piece = [], inside = false;
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1], dx = line[i][0] - x, dy = line[i][1] - y, steps = Math.ceil(Math.hypot(dx, dy) / 4);
    const at = (s) => [x + dx * s / steps, y + dy * s / steps];
    for (let k = 0; k < steps; k++) {
      const covered = garden(p.from(at(k + 0.5)));
      if (covered !== inside || !piece.length) {
        const q = at(k).map(Math.round);
        if (piece.length) {
          if (k) piece.push(q);
          pieces.push([inside, piece]);
        }
        piece = [q];
        inside = covered;
      }
      if (k + 1 === steps) piece.push(line[i]);
    }
  }
  if (piece.length) pieces.push([inside, piece]);
  return pieces;
}

// One arched span survives from the 1954 pavilion in Ibirapuera.
// https://www.openstreetmap.org/way/713125182
// https://www.archdaily.com.br/br/765082/classicos-da-arquitetura-pavilhao-de-volta-redonda-sergio-bernardes
// https://prefeitura.sp.gov.br/documents/d/cultura/ata-805-ro-02-09-2024-pagina-pdf#page=9
const arch = { 86286533: { width: 4.5, lift: 3.5, color: "#337962" } };

/** The short spans between paths that end at the water. Named bridges go
 * through the road builder. As in sampa.world's parkFootbridge, the ends
 * follow the paths and the profile between them carries both handrails. */
function footbridges(candidates, paths, p, h, { wet, ground }) {
  const ends = new Set(paths.flatMap((l) => [l.slice(2, 4).join(), l.slice(-2).join()]));
  const spans = [];
  for (const { tags: t, id, geometry } of candidates) {
    const line = simplify((geometry ?? []).filter(Boolean).map(p.to), 2);
    if (line.length !== 2 || !line.every((q) => ends.has(q.join()) && !wet(q) && q.every((n) => Math.abs(n) <= h))) continue;
    const [[x, y], [a, b]] = line, length = Math.hypot(a - x, b - y) / 2;
    const point = (u) => [x + (a - x) * u, y + (b - y) * u];
    if (length < 4 || length > 45 || ![0.4, 0.5, 0.6].some((u) => wet(point(u)))) continue;
    const [start, end] = line.map(ground), known = arch[id], w = known?.width ?? width(t) ?? 2.5;
    if (Math.abs(start - end) > 0.12 * length || w < 2 || w > 6) continue;
    const steps = known ? 16 : 4, deck = [w];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, q = point(u), rise = (known?.lift ?? Math.min(0.48, length * 0.03)) * 4 * u * (1 - u);
      // The ground slopes across a path too. Keep both edges above it.
      const side = [(y - b) * w / (2 * length), (a - x) * w / (2 * length)];
      const edge = (s) => ground([q[0] + side[0] * s, q[1] + side[1] * s]);
      const top = Math.max(edge(-1), ground(q), edge(1), start + (end - start) * u + rise) + 0.065;
      deck.push(...q.map((v) => Math.round(v * 100) / 100), Math.round(top * 200) / 100);
    }
    spans.push({ deck, color: known?.color ?? (t.surface === "metal" ? "#586d68" : "#898b83") });
  }
  return spans;
}

// Ordinary sidewalks are already drawn beside the roads. In a park,
// however, a path tagged as a sidewalk may cross a whole lawn on its
// own. Sample at 4 m intervals and keep it when most of it is separate.
function parkSidewalks(candidates, roads, parks, p) {
  if (!candidates.length || !parks?.length) return [];
  const probes = [], groups = [];
  for (const way of candidates) {
    const line = (way.geometry ?? []).filter(Boolean).map(p.to), start = probes.length;
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1], u = line[i][0] - x, v = line[i][1] - y;
      const d = Math.hypot(u, v), count = Math.ceil(d / 8);
      for (let k = 0.5; k < count; k++) probes.push([x + u * k / count, y + v * k / count, d / count]);
    }
    groups.push([way, start, probes.length]);
  }
  const grass = sites(probes);
  for (const ring of parks) grass.mark(...boxOf(ring), insideOf(ring));
  const { blocked, beside } = sites([...grass.blocked]);
  // The road builder leaves 4 or 7 m at either side for pavement.
  for (const [w, ...l] of roads) for (let j = 2; j < l.length; j += 2) beside(l[j - 2], l[j - 1], l[j], l[j + 1], w + (w >= 9 ? 14 : 8));
  return groups.flatMap(([way, start, end]) => {
    let clear = 0, total = 0;
    for (let j = start; j < end; j++) {
      const q = probes[j];
      if (grass.blocked.has(q) && !blocked.has(q)) clear += q[2];
      total += q[2];
    }
    return clear >= 10 && clear > total / 2 ? [way] : [];
  });
}

/** Independent footpaths and painted street crossings. They are never
 * fed to the traffic or ramp builders. Widths are in meters. */
export function walksIn(elements, streets, roads, p, h, garden, water, parks) {
  const nodes = new Map(), named = new Map(), paths = [], sidewalks = [], out = [], covered = [], candidates = [];
  for (const e of elements) {
    const t = e.tags;
    if (!t || /^(no|private)$/.test(t.foot ?? t.access)) continue;
    if (t.bridge === "yes" && t.highway === "footway" && !t.name && !t.footway && !t.crossing && !t.indoor && !t.tunnel) candidates.push(e);
    if (!atGrade(t)) continue;
    if (e.type === "node") {
      if (t.highway === "crossing" && paint(t) !== false) nodes.set(key(e), { point: e, marked: paint(t) });
      continue;
    }
    if (!/^(footway|path|steps)$/.test(t.highway) || t.footway === "traffic_island") continue;
    if (t.footway === "sidewalk") { sidewalks.push(e); continue; }
    const w = width(t);
    if (t.name && w >= 1 && w <= 12) named.set(t.name, w);
    paths.push(e);
  }
  paths.push(...parkSidewalks(sidewalks, roads, parks, p));
  for (const { tags: t, geometry } of paths) {
    const line = (geometry ?? []).filter(Boolean), w = width(t), measured = w >= 0.5 && w <= 12 ? w : named.get(t.name);
    if (t.footway === "crossing" || t.crossing) {
      line.forEach((point, i) => {
        const node = nodes.get(key(point));
        if (!node) return;
        node.marked ??= paint(t);
        node.across = direction(line, i, p) ?? node.across;
        if (measured >= 1 && measured <= 8) node.span = measured;
      });
      continue;
    }
    const span = measured ?? (t.highway === "path" ? 1.6 : 2.5);
    const finish = t.highway === "steps" ? 3 : earth.test(t.surface) ? 2 : t.surface === "asphalt" ? 1 : 0;
    for (const clipped of clipLine(line.map(p.to), h)) for (const [inside, part] of divide(clipped, garden, p)) {
      const way = simplify(part, 1);
      if (!way.some(([x, y]) => x !== way[0][0] || y !== way[0][1])) continue;
      if (inside) covered.push([span, ...way.flat()]);
      else out.push([finish, span, ...way.flat()]);
    }
  }
  const spans = water && candidates.length ? footbridges(candidates, out, p, h, water) : [];
  return { walks: out.concat(stripes(nodes, streets, roads, p, h)), covered, spans };
}
