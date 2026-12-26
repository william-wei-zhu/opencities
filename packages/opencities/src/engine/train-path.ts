/** Paired tracks in half meters east and north. A station gives the
 * map node and the distance in meters along each running direction
 * to its platform center. A carriage can be on a different bend
 * from its neighbor, even when the front has reached a straight. */
export type Railway = { labels?: Record<number, string>; tracks: [number[], number[]]; stations: [number, number, number][] };
export type Track = ReturnType<typeof trackOf>;

// Adapted from the distance lookup in sampa.world's transit-math.
// Keep ordinary numbers here so the builder can use exactly the
// same path when checking other roads and working out the grades.
export function trackOf(line: number[]) {
  const d = [0], count = line.length / 2;
  for (let i = 2; i < line.length; i += 2) {
    d.push(d.at(-1)! + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) / 2);
  }
  const length = d.at(-1)!;
  const at = (m: number) => {
    let lo = 1, hi = count - 1;
    while (lo < hi) {
      const k = (lo + hi) >>> 1;
      if (d[k] < m) lo = k + 1;
      else hi = k;
    }
    const i = lo * 2, t = Math.max(0, Math.min(1, (m - d[lo - 1]) / (d[lo] - d[lo - 1] || 1)));
    return {
      x: (line[i - 2] + (line[i] - line[i - 2]) * t) / 2,
      z: -(line[i - 1] + (line[i + 1] - line[i - 1]) * t) / 2,
    };
  };
  const near = (x: number, z: number) => {
    let gap = Infinity, along = 0;
    for (let i = 2; i < line.length; i += 2) {
      const a = x - line[i - 2] / 2, b = z + line[i - 1] / 2;
      const dx = (line[i] - line[i - 2]) / 2, dz = (line[i - 1] - line[i + 1]) / 2;
      const t = Math.max(0, Math.min(1, (a * dx + b * dz) / (dx * dx + dz * dz || 1)));
      const g = (a - t * dx) ** 2 + (b - t * dz) ** 2;
      if (g < gap) { gap = g; along = d[i / 2 - 1] * (1 - t) + d[i / 2] * t; }
    }
    return { gap: Math.sqrt(gap), along };
  };
  function point(m: number, span = 3) {
    const a = at(m - span), b = at(m + span), n = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { ...at(m), dx: (b.x - a.x) / n, dz: (b.z - a.z) / n };
  }
  return { length, at, near, point };
}

/** A walkable island between a pair of tracks. The platform edge
 * follows the curve beneath the doors. Centerline equipment sits
 * halfway between the two tracks, even where they bend apart. */
export function islandAt(paths: Track[], stop: Railway["stations"][number]) {
  const edge = (i: number, d: number, m: number) => {
    const at = paths[i].point(stop[i + 1] + (i ? -d : d));
    return [at.x + at.dz * m, -at.z + at.dx * m];
  };
  const middle = (d: number, off = 0) => {
    const [x, y] = edge(0, d, 0), [u, v] = edge(1, d, 0);
    const f = 0.5 - off / (Math.hypot(u - x, v - y) || 1);
    return [x + f * (u - x), y + f * (v - y)];
  };
  return { edge, middle };
}

// One cab at each end of six intermediate cars. Dimensions in meters.
// https://diariodotransporte.com.br/2021/01/29/cptm-esclarece-reducao-da-distancia-entre-os-trens-e-plataformas-e-parametros-de-composicoes-em-concessao-das-linhas-8-e-9/
// https://www.alstom.com/pt/press-releases-news/2023/2/alstom-entrega-o-primeiro-trem-das-linhas-8-diamante-e-9-esmeralda-da-viamobilidade-em-sao-paulo
export const CAB = 21.7, COACH = 19.85, WIDTH = 3.05, GAP = 0.86;
export const TRAIN = 2 * CAB + 6 * COACH + 7 * GAP;
export const cars = [CAB, COACH, COACH, COACH, COACH, COACH, COACH, CAB].map((length, i) => ({
  length, shift: i === 0 ? (TRAIN - CAB) / 2 : i === 7 ? (CAB - TRAIN) / 2 : (3.5 - i) * (COACH + GAP),
  end: i === 7 ? -1 : i === 0 ? 1 : 0,
}));

/** A timetable for the animation, not a live feed. As in sampa.world,
 * look up the last stop and hold there before easing into the next
 * leg. Use constant acceleration, a cruise and a matching brake so
 * that longer distances don't make the train go faster. */
export function serviceOf(track: Track, platforms: number[]) {
  const acceleration = 0.94, cruise = 21, dwell = 16;
  const start = -TRAIN / 2, finish = track.length + TRAIN / 2;
  const stops = [...platforms].sort((a, b) => a - b);
  const path = [start, ...stops, finish];
  let duration = 0;
  const legs = path.slice(0, -1).map((a, i) => {
    const b = path[i + 1], span = b - a;
    const speed = Math.min(cruise, Math.sqrt(span * acceleration)), ramp = speed / acceleration;
    const from = duration, depart = from + (i ? dwell : 0);
    duration = depart + span / speed + ramp;
    return { a, b, speed, ramp, from, depart, to: duration };
  });
  const count = Math.max(1, Math.round(duration / 104));
  const at = (elapsed: number) => {
    const t = (elapsed % duration + duration) % duration;
    const leg = legs.find((l) => t < l.to) ?? legs.at(-1)!;
    const gone = t - leg.depart, left = leg.to - t;
    if (gone <= 0) {
      const f = Math.max(0, Math.min(1, (Math.min(-gone, t - leg.from) - 0.7) / 1.5));
      return { distance: leg.a, open: f * f * (3 - 2 * f) };
    }
    const distance = gone < leg.ramp ? leg.a + 0.5 * acceleration * gone * gone
      : left < leg.ramp ? leg.b - 0.5 * acceleration * left * left
      : leg.a + leg.speed * (gone - leg.ramp / 2);
    return { distance, open: 0 };
  };
  return { at, count, duration, legs, headway: duration / count };
}

/** Both wheelsets lie on the line. The center of a rigid car runs
 * slightly to the inside of a bend, and the ends run to the outside. */
export function carriage(path: Track, m: number, ground: (x: number, z: number) => number) {
  const a = path.at(m - 7.3), b = path.at(m + 7.3);
  const u = ground(a.x, a.z), v = ground(b.x, b.z);
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return {
    x: (b.x + a.x) / 2, y: (v + u) / 2, z: (b.z + a.z) / 2,
    dx: (b.x - a.x) / length, dz: (b.z - a.z) / length, slope: (v - u) / length,
  };
}
