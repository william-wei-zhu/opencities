import { HIGH, LOW } from "./track.ts";

/** One reusable rectangle per person, including whatever they are saying or pointing at.
 * Both axes are in half-screen heights, positive up. */
export type Box = {
  x: number; y: number; half: number; height: number; far: number; seat: number; driver: Box | null;
  edge: boolean; lift: number; shown: boolean; order: number;
};
export function boxOf(): Box {
  return { x: 0, y: 0, half: 0, height: 0, far: 0, seat: 0, driver: null,
    edge: false, lift: 0, shown: false, order: -1 };
}

/** A ride takes its driver's place in the order, even as the back seat turns toward the camera. */
function before(a: Box, b: Box) {
  const p = a.driver ?? a, q = b.driver ?? b;
  if (p === q) return a.seat < b.seat;
  if (Math.abs(p.far - q.far) < Math.max(0.5, Math.min(p.far, q.far) * 0.08)) {
    if (p.order >= 0 && q.order >= 0) return p.order < q.order;
    // At first contact from below, lift the upper name a little rather than jumping over it.
    const lower = p.y < q.y ? p : q, upper = lower === p ? q : p;
    if (!lower.edge && !upper.edge && upper.y - lower.y > lower.height / 2 &&
        lower.y + lower.height + GAP + upper.height <= 1) return lower === p;
  }
  return p.far !== q.far ? p.far < q.far : p.y < q.y;
}

const GAP = 0.014, APPROACH = 0.08;
const sameRide = (a: Box, b: Box) => !a.edge && !b.edge && (a.driver ?? a) === (b.driver ?? b);
/** Leave a little room before two names meet sideways. On contact the gap is mandatory,
 * even if an emoji just popped up. On the way back down they can take their time. */
export function layoutOf<T extends Box>() {
  const rows: T[] = [];
  let busy = false, occupied = 0;
  return {
    add(box: T) {
      if (!busy) {
        // A bit per vertical strip. Most names need neither a sort nor any movement.
        const span = box.half + (GAP + APPROACH) / 2, left = Math.max(0, Math.min(31, Math.floor(16 + (box.x - span) * 8)));
        const right = Math.max(0, Math.min(31, Math.floor(16 + (box.x + span) * 8)));
        const strips = (-1 << left) & (-1 >>> (31 - right));
        busy = box.lift !== 0;
        if (occupied & strips) {
          for (let i = 0; !busy && i < rows.length; i++) {
            const b = rows[i];
            busy = Math.abs(box.x - b.x) < box.half + b.half + GAP + APPROACH &&
              (sameRide(box, b) || (box.y < b.y + b.height + GAP && b.y < box.y + box.height + GAP));
          }
        }
        occupied |= strips;
      }
      box.shown = true;
      rows.push(box);
    },
    place(dt: number, still: boolean, move: (box: T) => void) {
      if (busy) {
        // Insertion sort without a temporary array. Most frames have only a pair to separate.
        for (let i = 1; i < rows.length; i++) {
          const a = rows[i];
          let j = i;
          while (j && before(a, rows[j - 1])) { rows[j] = rows[j - 1]; j--; }
          rows[j] = a;
        }
        const ease = still ? 1 : 1 - Math.exp(-dt * 16);
        for (let i = 0; i < rows.length; i++) {
          const a = rows[i];
          a.order = i;
          // The previous frame's offset mustn't push a name out of view as the camera turns.
          const top = a.edge ? HIGH - a.height / 2 : Math.min(1 - a.height, a.y + (a.driver ? 0.85 : 0.72));
          const bottom = a.edge ? LOW - a.height / 2 : -1;
          let y = Math.max(bottom, Math.min(top, a.y + a.lift * (1 - ease)));
          // Try upwards first. At the top of the arrow strip there's room below instead.
          for (let pass = 0; pass < (a.edge ? 2 : 1); pass++) {
            if (pass) y = a.y;
            for (let j = 0; j < i; j++) {
              const b = rows[j];
              if (!b.shown) continue;
              const dx = Math.abs(a.x - b.x) - a.half - b.half - GAP;
              if (dx >= APPROACH) continue;
              const low = b.y + b.lift - a.height - GAP, high = b.y + b.lift + b.height + GAP;
              if (y >= high || (y <= low && !sameRide(a, b))) continue;
              if (dx > 0) {
                if (still || pass || (a.y <= low && !sameRide(a, b))) continue;
                const want = Math.min(top, high - (high - a.y) * dx / APPROACH);
                if (want <= y) continue;
                y = want;
              } else y = pass ? low : high;
              // The move can put us against an earlier row.
              j = -1;
            }
            a.shown = y >= bottom - 1e-6 && y <= top + 1e-6;
            if (a.shown) break;
          }
          a.lift = a.shown && Math.abs(y - a.y) > 0.0001 ? y - a.y : 0;
          if (a.lift || !a.shown) move(a);
        }
      } else {
        for (let i = 0; i < rows.length; i++) rows[i].order = -1;
      }
      rows.length = 0;
      busy = false; occupied = 0;
    },
  };
}
