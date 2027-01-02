import * as THREE from "three";

/** A sharper turn is a corner, and stays one. */
const CORNER = Math.PI / 3;
/** At most this much of a turn goes into one straight piece, so the outer edge of a hairpin looks round too. */
const PIECE = Math.PI / 30;
/** Meters. How far from a bend a long straight piece starts to turn. */
const EASE = 16;
/** Meters. A curve leaves the middle of the map's own line by at most this, and never by over 0.6, so no curb ends up in a wall, and cars, which drive along that line, stay in their lane. */
const MOST = 0.5;
type Curve = ((t: number) => { p: THREE.Vector2; side: THREE.Vector2 }) & { /** Into how many straight pieces it is cut. */ pieces: number };

/**
 * The map has a point every 5 to 20 m along a bend, and a street drawn straight between them has corners. This gives each piece of the line a curve through the same points, so whatever is found by them stays where it is.
 * A piece that is straight already, or that `keep` holds, has none. `side` points left, and is 1 long.
 */
export function curvesOf(line: THREE.Vector2[], step: number, keep: (from: number, to: number) => boolean = () => false): (Curve | undefined)[] {
  const ways = line.slice(1).map((b, i) => b.clone().sub(line[i])), long = ways.map((w) => w.length());
  /** The turn at a point, left or right, and none at the ends or at a corner. */
  const turns = line.map((_, i) => {
    if (!long[i - 1] || !long[i]) return 0;
    const turn = Math.atan2(ways[i - 1].cross(ways[i]), ways[i - 1].dot(ways[i]));
    return Math.abs(turn) < CORNER ? turn : 0;
  });
  let from = 0;
  return ways.map((way, i) => {
    const start = from, l = long[i], before = turns[i], after = turns[i + 1], all = Math.abs(before) / 2 + Math.abs(after) / 2;
    from += l;
    if (!l || all < 0.01 || keep(start, from)) return;
    // Both pieces beside a point leave it in the same direction, halfway between their own.
    const m = Math.min(l, EASE, (8 * MOST) / (Math.sin(Math.abs(before) / 2) + Math.sin(Math.abs(after) / 2))), a = way.clone().rotateAround(new THREE.Vector2(), -before / 2).setLength(m), b = way.clone().rotateAround(new THREE.Vector2(), after / 2).setLength(m), [p, q] = [line[i], line[i + 1]];
    const at = (t: number) => {
      const u = 1 - t, h = t * t * (3 - 2 * t);
      const spot = p.clone().lerp(q, h).addScaledVector(a, t * u * u).addScaledVector(b, -t * t * u);
      const d = way.clone().multiplyScalar(6 * t * u).addScaledVector(a, u * (1 - 3 * t)).addScaledVector(b, t * (3 * t - 2)).normalize();
      return { p: spot, side: new THREE.Vector2(-d.y, d.x) };
    };
    return Object.assign(at, { pieces: Math.max(1, Math.floor(l / step), Math.ceil(all / PIECE)) });
  });
}
