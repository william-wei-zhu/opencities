// From sampa.world's landmark-frame.ts. Put one local frame on a façade,
// then draw its bays left to right, in meters. Positive depth is outside.
// 'at' also works with the wall, slab, moulding and pane tools in masonry.
import { round } from "../tools.mjs";

export function siteFrame(k, x = 0, z = 0, angle = 0, base = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (u, y, v = 0) => [x + u * c - v * s, base + y, z + u * s + v * c];
  const f = {
    at,
    side(u, v, turn = 0, y = 0) {
      const [east, up, south] = at(u, y, v);
      return siteFrame(k, east, south, angle + turn, up);
    },
    // Heights start at the bottom of a block, even on a ledge.
    box(m, u, y, v, w, h, d) {
      const a = u - w / 2, b = u + w / 2, back = v - d / 2;
      k.block(m, f, a, b, y, y + h, back, v + d / 2);
      k.s.quad(m, at(b, y, back), at(a, y, back), at(a, y + h, back), at(b, y + h, back));
    },
    round(m, u, y, v, low, high, h, sides = 16) {
      const [east, up, south] = at(u, y, v);
      k.s.skin(m, [round(low, up, sides, east, south), round(high, up + h, sides, east, south)], { base: true });
    },
    rod(m, a, b, radius) { k.rail(m, at(...a), at(...b), 2 * radius); },
    tri(m, a, b, c) { k.s.tri(m, at(...a), at(...b), at(...c)); },
    quad(m, a, b, c, d) { k.s.quad(m, at(...a), at(...b), at(...c), at(...d)); },
  };
  return f;
}
