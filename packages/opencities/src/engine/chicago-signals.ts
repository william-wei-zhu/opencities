import { signalPosts } from "./rail-furniture.ts";
import { lineOf, type Railway } from "./rails.ts";

// Tower 18 at Lake and Wells. © OpenStreetMap contributors, ODbL 1.0, 2026-12-31.
// https://api.openstreetmap.org/api/0.6/nodes.json?nodes=12337278832,12337278835,12337278834,12337278836
// Signal nodes on the four approaches used in regular service, with the
// bearing of travel from railway:signal:direction and each track's way.
const HOMES = [
  [41.8857561, -87.6334691, 270], // n12337278832, Loop westbound
  [41.8857191, -87.6343919, 90],  // n12337278835, Lake eastbound
  [41.8854436, -87.6339181, 358], // n12337278834, Wells northbound
  [41.8861181, -87.6339838, 178], // n12337278836, Wells southbound
];
const JUNCTION = 80, STEP = 2;

type Movement = {
  route: number; at: number; lead: number; turn: boolean;
  path: { x: number; z: number }[];
  conflicts: { other: Movement; until: number }[];
  approach: number; tail: number;
};

/** Match a signal by track and direction, not by the order of the lines in rails.json. */
function approaches(data: Railway, [lat, lon]: [number, number]) {
  const wide = 111320 * Math.cos(lat * Math.PI / 180);
  const homes = HOMES.map(([a, o, bearing]) => ({
    x: (o - lon) * wide, z: (lat - a) * 111320, y: 0, angle: -bearing * Math.PI / 180,
    side: 1 as const, moves: [] as Movement[], aspect: 0,
  }));
  data.routes.forEach((r, route) => {
    if (!["Green", "Pink", "Brown", "Purple", "Orange"].includes(r.name)) return;
    const line = lineOf(r.line), meters = [0];
    for (let i = 1; i < line.length; i++) meters.push(meters[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
    for (const home of homes) {
      const dx = -Math.sin(home.angle), dz = -Math.cos(home.angle);
      let at = 0, best = 1, y = 0;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], x = b.x - a.x, z = b.z - a.z, length = meters[i] - meters[i - 1];
        if (x * dx + z * dz <= 0.95 * length) continue;
        const t = Math.max(0, Math.min(1, ((home.x - a.x) * x + (home.z - a.z) * z) / (length * length)));
        const off = Math.hypot(a.x + t * x - home.x, a.z + t * z - home.z);
        if (off < best) { best = off; at = meters[i - 1] + t * length; y = a.y + t * (b.y - a.y); }
      }
      if (best === 1 || at + JUNCTION > meters.at(-1)!) continue;
      // Sample across the junction once, every two meters. A turn leaves
      // the approach's axis well before the far side of the junction.
      let i = 1;
      const path = Array.from({ length: 1 + JUNCTION / STEP }, (_, j) => {
        const s = at + STEP * j;
        while (meters[i] < s) i++;
        const a = line[i - 1], b = line[i], t = (s - meters[i - 1]) / (meters[i] - meters[i - 1] || 1);
        return { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) };
      });
      const end = path.at(-1)!, turn = Math.abs((end.x - home.x) * dz - (end.z - home.z) * dx) > 15;
      home.y = y;
      home.moves.push({ route, at, lead: 90 * meters.at(-1)! / r.long, turn, path, conflicts: [], approach: Infinity, tail: Infinity });
    }
  });
  const moves = homes.flatMap((h) => h.moves);
  // Only crossing or shared tracks conflict. Opposite Green Line trains
  // can pass together. Remember when the other train's tail clears us.
  for (const move of moves) for (const other of moves) {
    const last = other.path.findLastIndex((p) => move.path.some((q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 2.5 ** 2));
    if (last >= 0) move.conflicts.push({ other, until: STEP * (last + 1) });
  }
  return homes.filter((h) => h.moves.length);
}

/** A visual estimate of CTA home signals, not dispatch instructions.
 * https://www.chicago-l.org/operations/signals/signals.html */
export function chicagoSignals(data: Railway, center: [number, number]) {
  const homes = approaches(data, center), posts = signalPosts(homes, 2);
  return {
    group: posts.group,
    update(busy: readonly (readonly [number, number][])[]) {
      for (const home of homes) for (const move of home.moves) {
        move.approach = move.tail = Infinity;
        for (const [from, to] of busy[move.route] ?? []) {
          if (to < move.at) continue;
          // The occupied range includes the 90 m in front used by gates.
          const ahead = move.at + move.lead - to;
          if (ahead > 0) move.approach = Math.min(move.approach, ahead);
          else move.tail = Math.min(move.tail, from - move.at);
        }
      }
      for (let i = 0; i < homes.length; i++) {
        const home = homes[i];
        let aspect = 0;
        for (const move of home.moves) {
          if (move.approach === Infinity) continue;
          if (move.conflicts.some(({ other, until }) => other.tail <= until || other.approach < move.approach || (other.approach === move.approach && other.route < move.route))) continue;
          aspect = move.turn ? 2 : 1;
          break;
        }
        if (home.aspect === aspect) continue;
        home.aspect = aspect;
        // Both red for stop; green over red for straight, red over green for a turn.
        posts.aspect(i, aspect);
      }
    },
    dispose: posts.dispose,
  };
}
