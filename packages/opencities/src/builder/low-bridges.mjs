import { boxOf, insideOf } from "./geo.mjs";

/** A low bridge is drawn with the street right up to its joins. Where
 * that street crosses a cut in the ground, give it a slab too. Keep the
 * same width, sidewalks included. An elevated road already has a deck.
 * Coordinates are in half meters. */
export function lowBridges({ channels }, roads, tracks = [], walks = [], piers = []) {
  const rivers = channels.map(({ edge }) => {
    const ring = Array.from({ length: edge.length / 2 }, (_, i) => [edge[i * 2], edge[i * 2 + 1]]);
    const [x0, y0, x1, y1] = boxOf(ring), inside = insideOf(ring);
    return { x0, y0, x1, y1, inside };
  });
  const wet = (x, y) => rivers.some((r) => x >= r.x0 && y >= r.y0 && x <= r.x1 && y <= r.y1 && r.inside([x, y]));
  const spans = [];
  const over = (line, start, half) => {
    for (let i = start; i + 3 < line.length; i += 2) {
      const x = line[i], y = line[i + 1], u = line[i + 2], v = line[i + 3];
      if (!rivers.some((r) => Math.min(x, u) <= r.x1 && Math.max(x, u) >= r.x0 && Math.min(y, v) <= r.y1 && Math.max(y, v) >= r.y0)) continue;
      const dx = u - x, dy = v - y, length = Math.hypot(dx, dy);
      if (length < 0.1) continue;
      const n = Math.ceil(length / 4);
      for (let k = 0; k <= n; k++) if (wet(x + k * dx / n, y + k * dy / n)) {
        // Overlap the next piece at bends. The viewer joins overlapping
        // strips before drawing any of their sides.
        const a = dx / length, b = dy / length, cap = Math.min(half, 5);
        const corner = (xx, yy, end, side) => [xx + cap * end * a - half * side * b, yy + cap * end * b + half * side * a];
        spans.push([...corner(x, y, -1, -1), ...corner(u, v, 1, -1), ...corner(u, v, 1, 1), ...corner(x, y, -1, 1)].map((v) => Math.round(v * 100) / 100));
        break;
      }
    }
  };
  for (const road of roads) over(road, 1, road[0] + (road[0] >= 9 ? 14 : 8));
  for (const way of tracks) over(way, 1, way[0]);
  for (const walk of walks) if (walk[0] !== 4) over(walk, 2, walk[1]);
  for (const outline of piers) {
    if (outline.some((x, i) => i % 2 === 0 && wet(x, outline[i + 1]))) spans.push(outline);
  }
  return spans;
}
