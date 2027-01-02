import { solidsOf } from "../src/engine/pick.ts";
import { pavedOn, worldOf } from "../src/engine/explore/collide.ts";
import { roofsOf } from "../src/engine/explore/roofs.ts";
import { footingOf } from "../src/engine/footing.ts";
import { layPiers, pierFooting } from "../src/engine/piers.ts";

// Triangulate model roofs on first contact only. A convex outline alone
// would fill courtyards and gaps between towers.
function roofReader(models = []) {
  const map = new Map(), cache = new Map();
  for (const m of models) {
    if (m.open || m.site) continue;
    for (const id of m.houses?.map(h => h[0]) ?? [m.id]) if (id) map.set(id, m);
  }
  return (s, x, z) => {
    const m = s.rough && map.get(s.id);
    if (!m) return s.high;
    if (!cache.has(m)) {
      const at = new Float32Array(m.corners.length), sum = [0, 0, 0];
      for (let i = 0; i < at.length; i++)
        at[i] = (sum[i % 3] += m.corners[i]) / (i % 3 === 2 ? -10 : 10);
      const triangles = m.faces.map(face => {
        const points = new Float32Array((face.length - 2) * 3);
        for (let i = 2; i < face.length; i++)
          points.set(at.subarray(face[i] * 3, face[i] * 3 + 3), (i - 2) * 3);
        return points;
      });
      if (cache.size >= 8) cache.delete(cache.keys().next().value);
      cache.set(m, roofsOf(triangles));
    }
    return cache.get(m)(s, x, z);
  };
}

export function checkPoint({ x, y, z }) {
  if (![x, y, z].every(v => Number.isFinite(v) && Math.abs(v) <= 1e6))
    throw RangeError("Expected bounded x,y,z in local metres");
}

export function collision({ data, ground, place, tracks, piers, rails }) {
  const solids = solidsOf(data, ground, true);
  const rail = rails?.footing ?? (tracks && footingOf(tracks));
  const dock = piers && pierFooting(layPiers(piers, place.center, ground));
  const world = worldOf(solids, pavedOn(ground, data.floors), data.decks ?? [], roofReader(data.models),
    data.hills?.tunnels, data.hills?.pits, data.deckPaths, () => rail, () => dock);
  function landing(p) {
    checkPoint(p);
    const { x, y, z } = p;
    return { ground: world.ground(x, z), height: world.floor(x, y, z), carrier: null };
  }
  function sweep(from, to, radius = .35, tall = 1.75) {
    checkPoint(from); checkPoint(to);
    if (!(Number.isFinite(radius) && Number.isFinite(tall) && radius >= .05 && radius <= 2 && tall >= radius * 2 && tall <= 10))
      throw RangeError("Invalid body dimensions");
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / Math.min(radius / 2, .25)));
    if (n > 4096) throw RangeError("Split long sweeps into shorter moves");
    const p = { x: from.x, y: from.y, z: from.z };
    let hit = false;
    for (let i = 0; i < n; i++) {
      p.x += dx / n; p.y += dy / n; p.z += dz / n;
      if (world.push(p, radius, tall)) hit = true;
      const floor = world.floor(p.x, p.y, p.z);
      if (floor > p.y) { p.y = floor; hit = true; }
    }
    return { ...p, hit };
  }
  return {
    landing, sweep,
    heights(x, z) {
      checkPoint({ x, y: 0, z });
      return { ground: world.ground(x, z), roof: world.floor(x, Infinity, z) };
    },
  };
}
