/** Where someone else was, in the scene's meters. */
export type Step = { x: number; y: number; z: number; turn: number; air: boolean; hover: boolean };
/** How far in the past others are shown, in seconds. Steps come 4 times a second, so there is nearly always a next one to move toward. */
export const LATE = 0.35;
const EVERY = 0.25, FAR = 400;

export const sampleOf = () => ({ x: 0, y: 0, z: 0, turn: 0, air: false, hover: false, speed: 0, rising: 0, turning: 0, ahead: 0 });

/** Smooth movement between the few steps that arrive. Times are in seconds. */
export function trackOf(first: Step, now: number) {
  const steps: { at: number; step: Step }[] = [{ at: now - LATE, step: first }];
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  return {
    add(step: Step, now: number) {
      const last = steps.at(-1)!;
      // Nobody sends steps while standing still, so the next one starts from there just before it arrives.
      if (now - last.at > EVERY * 1.8) steps.push({ at: now - EVERY, step: last.step });
      // Someone who went far at once, as from the small map, is simply there.
      if (Math.hypot(step.x - last.step.x, step.y - last.step.y, step.z - last.step.z) > FAR) steps.length = 0;
      steps.push({ at: now, step });
      if (steps.length > 12) steps.shift();
    },
    /** The place at this moment, and how fast they move: over the ground, upward and turning, each second. */
    at(now: number, out = sampleOf()) {
      const t = now - LATE;
      while (steps.length > 2 && steps[1].at <= t) steps.shift();
      const a = steps[0], b = steps[1];
      if (!b || t < a.at || t >= b.at) {
        Object.assign(out, b && t >= b.at ? b.step : a.step);
        out.speed = out.rising = out.turning = out.ahead = 0;
        return out;
      }
      const long = Math.max(0.02, b.at - a.at), k = (t - a.at) / long, p = a.step, q = b.step, dx = q.x - p.x, dz = q.z - p.z, off = Math.atan2(Math.sin(q.turn - p.turn), Math.cos(q.turn - p.turn)), turn = p.turn + off * k;
      out.x = mix(p.x, q.x, k); out.y = mix(p.y, q.y, k); out.z = mix(p.z, q.z, k);
      out.turn = turn; out.air = k < 0.5 ? p.air : q.air; out.hover = k < 0.5 ? p.hover : q.hover;
      out.speed = Math.hypot(dx, dz) / long; out.rising = (q.y - p.y) / long; out.turning = off / long;
      out.ahead = (dx * Math.sin(turn) + dz * Math.cos(turn)) / long; // Below zero when a ride backs up.
      return out;
    },
  };
}

/** Who is drawn: the nearest ones, and those already there stay a little longer, so nobody flickers at the edge. Cars are heavy, so only a few of them. */
export function nearestOf<T>(all: { who: T; far: number; shown: boolean; car: boolean }[], most: number, reach: number, cars: number) {
  let left = cars;
  return all.filter((o) => o.far < reach * (o.shown ? 1.1 : 1)).sort((a, b) => a.far * (a.shown ? 0.85 : 1) - b.far * (b.shown ? 0.85 : 1)).filter((o) => !o.car || left-- > 0).slice(0, most).map((o) => o.who);
}

/** The part of the screen where arrows go, clear of the buttons and the small map. The screen goes from -1 to 1. */
export const LOW = -0.42, HIGH = 0.3;
const LEFT = -0.96, RIGHT = 0.96, MIDDLE = (LOW + HIGH) / 2;
/** Where the arrow toward someone goes, or null when they are in view. `x`, `y` and `z` are where they are for the camera, which looks along -z, and `up` and `across` are how much of the world it sees for each meter ahead. */
export function edgeOf(x: number, y: number, z: number, across: number, up: number, out = { x: 0, y: 0, turn: 0 }) {
  const ahead = -z, sx = x / across, sy = y / up;
  if (ahead > 0.1 && Math.abs(sx) < ahead * 0.98 && Math.abs(sy) < ahead * 0.98) return null;
  // Whoever is behind is reached by turning, so their arrow goes to a side.
  const dx = ahead > 0.1 ? sx : (sx < 0 ? -1 : 1) * Math.max(Math.abs(sx), -ahead, 0.01), dy = sy;
  const k = Math.min(Math.abs((dx < 0 ? LEFT : RIGHT) / (dx || 1e-6)), Math.abs((dy < 0 ? LOW - MIDDLE : HIGH - MIDDLE) / (dy || 1e-6)));
  out.x = dx * k; out.y = MIDDLE + dy * k; out.turn = Math.atan2(dy * up, dx * across);
  return out;
}
