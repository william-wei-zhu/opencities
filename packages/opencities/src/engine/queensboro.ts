import { platformOf, topOf } from "./footing.ts";
import { lineOf, type Point, type Rails } from "./rails.ts";

// Source identities, not indices into the packed arrays. See NYC SOURCES.md.
const islands = {
  west: { way: "w426103255", level: 2, local: "r9699138", express: "r9720367" },
  east: { way: "w426103254", level: 3, local: "r9699137", express: "r9720366" },
};

// Intersect every line with the same vertical plane. Count a vertex only once.
function cut(points: Point[], x: number, z: number) {
  const hits = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if ((a.x > x) === (b.x > x)) continue;
    const t = (x - a.x) / (b.x - a.x), at = a.z + t * (b.z - a.z);
    if (Math.abs(at - z) <= 10) hits.push({ z: at, y: a.y + t * (b.y - a.y), east: b.x > a.x });
  }
  return hits;
}

/** Diagnostic only, in the New York snapshot's local meters. A geometric
 * match can disprove the stack but cannot recover missing OSM membership. */
export function queensboroEvidence(data: Rails) {
  const tracks = data.tracks.map((line) => lineOf(line, 1));
  const routes = data.routes.map(({ name, line }) => ({ name, points: lineOf(line) }));
  const platforms = data.platforms.map(platformOf);
  const sections = [[3730, 984], [3780, 1013], [3850, 1053]].map(([x, z]) => {
    const decks = platforms.flatMap((platform, index) => {
      const y = topOf(platform, x, z);
      if (y === null) return [];
      const edges = cut([...platform.ring, platform.ring[0]], x, z).sort((a, b) => a.z - b.z);
      return [{ index, y, edges }];
    });
    const rails = tracks.flatMap((points, index) => cut(points, x, z).map((p) => ({ ...p, index })));
    const paths = routes.flatMap(({ name, points }, route) => {
      if (!["7", "<7>", "N", "W"].includes(name)) return [];
      return cut(points, x, z).map(({ east, y, z: at }) => {
        const source = east ? islands.east : islands.west;
        const south = name === "7" || name === "<7>";
        // Keep all nearby candidates, never break a tie by array order.
        const candidates = rails.filter((r) => Math.hypot(r.z - at, r.y - y) <= 0.25);
        const beside = decks.filter(({ edges }) => {
          if (edges.length !== 2) return false;
          const edge = edges[south ? 1 : 0], gap = south ? at - edge.z : edge.z - at;
          return gap > 0 && gap < 3 && Math.abs(edge.y - y - 0.76) <= 0.35;
        });
        return { route, name, east, y, z: at, expectedWay: source.way, expectedLevel: source.level,
          relation: name === "7" ? source.local : name === "<7>" ? source.express : null,
          tracks: candidates.map((r) => r.index), decks: beside.map((d) => d.index) };
      });
    });
    const reversed = [], incomplete = [];
    for (const name of ["7", "<7>", "N", "W"]) {
      const pair = paths.filter((p) => p.name === name);
      const upper = pair.filter((p) => p.east), lower = pair.filter((p) => !p.east);
      const expected = name === "N" ? 2 : 1;
      if (upper.length !== expected || lower.length !== expected) incomplete.push(name);
      if (upper.some((u) => lower.some((l) => l.y >= u.y))) reversed.push(name);
    }
    return { x, z, decks, rails, paths, reversed, incomplete };
  });
  const blockers = ["missing packed way and level links", "unverified landings"];
  if (sections.some((s) => s.reversed.length)) blockers.push("inverted route heights");
  if (sections.some((s) => s.decks.length !== 2 || s.incomplete.length ||
    s.paths.some((p) => p.tracks.length !== 1 || p.decks.length !== 1))) blockers.push("missing or ambiguous geometry");
  return { sections, blockers, deckAssignment: null, signs: [], streetToDeck: null };
}
