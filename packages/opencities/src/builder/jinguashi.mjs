// The ground below Jinguashi: the terraces of the old smelter called the Thirteen Levels, and the three steps of the Golden Waterfall. Heights 20 m apart show neither.
// The outlines of the halls and of the falls are OpenStreetMap's. Where each terrace and step lies was read from openly licensed photos, listed in the place's SOURCES.md, with the camera fitted to the map. Heights are estimates that stay close to the ministry's ground.
const METERS = 111320, KX = METERS * Math.cos((25.1085 * Math.PI) / 180), ZERO = [25.1185, 121.8625];
/** Meters east and north of a spot between the two, and back. */
export const near = (lat, lon) => [(lon - ZERO[1]) * KX, (lat - ZERO[0]) * METERS], back = ([x, y]) => [ZERO[0] + y / METERS, ZERO[1] + x / KX];
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A frame along a building's front: `u` runs along it, `v` away from it to the north. */
const frame = ([ax, ay], [bx, by]) => { const l = Math.hypot(bx - ax, by - ay), e = [(bx - ax) / l, (by - ay) / l], n = [-e[1], e[0]]; return { long: l, e, n, to: ([x, y]) => [(x - ax) * e[0] + (y - ay) * e[1], (x - ax) * n[0] + (y - ay) * n[1]], from: ([u, v]) => [ax + u * e[0] + v * n[0], ay + u * e[1] + v * n[1]] }; };

/** The top hall's front, from west to east, and the lower hall's. */
export const TOP = frame([162, 33], [252.2, 16]), LOW = frame([-16.8, 254.7], [106.7, 229.9]);
/** Height of the ground before the top hall, and of its flat top. Behind it the hill is as high as the map has it. */
export const HALL = { foot: 99.6, top: 118 };
/** Walls of the terraces below the top hall: meters north of its front, height above the sea at the top and at the foot, where it starts and ends, and how far a sloping one leans out. */
export const WALLS = [
  { v: 15, top: 99.6, foot: 96, from: -5, to: 90 }, { v: 29, top: 95.5, foot: 92.4, from: -8, to: 96 }, { v: 43, top: 92, foot: 88.4, from: -10, to: 97 },
  { v: 48, top: 88, foot: 79.5, from: -14, to: 93, lean: 11 }, { v: 73, top: 79, foot: 75, from: -30, to: 100 }, { v: 86, top: 74.6, foot: 69.6, from: -46, to: 101 }, { v: 101, top: 69.2, foot: 64.4, from: -46, to: 101 },
  { v: 118, top: 64, foot: 58.6, from: -46, to: 102 }, { v: 131, top: 58.2, foot: 54.2, from: -46, to: 102 }, { v: 143, top: 53.8, foot: 49.6, from: -46, to: 102 }, { v: 156, top: 49.2, foot: 45.4, from: -46, to: 100 }, { v: 168, top: 45, foot: 35, from: -46, to: 99, lean: 5 },
];
/** Floors of the roofless lower hall and the wall above it, by meters south of its front. */
export const FLOORS = [{ v: 0, top: 33.6, foot: 26 }, { v: 13, top: 40, foot: 33.6 }, { v: 37, top: 47, foot: 40 }, { v: 51, top: 54, foot: 47 }];
/** Round tanks at the foot of the terraces: meters east and north, radius, and the height of the rim. The first two hold water. */
export const TANKS = [[235.6, 213, 11.5, 30.6], [208.6, 218.5, 9, 30.2], [258, 211, 5.5, 31.4]];
/** Height of a flight of terraces at `v`. The ground drops just behind each wall, so that the wall hides it. */
function terrace(walls, v, sign) {
  let h = walls[0].top;
  for (let i = 0; i < walls.length; i++) { const w = walls[i], d = (v - w.v) * sign, next = walls[i + 1]; if (d < -3) break; const lean = w.lean ?? 0, t = Math.max(0, Math.min(1, (d + 3) / (3 + lean))), after = next ? w.foot + (next.top - w.foot) * Math.max(0, Math.min(1, (d - lean) / (Math.abs(next.v - w.v) - lean - 3))) : w.foot; h = w.top + (after - w.top) * t; }
  return h;
}

/** The falls: the middle of the gully, from the pool at the foot to the top, and the walls the water drops over, by meters up the gully. */
export const FALLS = frame([-141.6, -124.8], [-102.4, -117.3]);
const LONG = 82, STEPS = [[-9, 77.4], [13, 79.4], [15.5, 85.4], [33, 87], [36, 94.2], [57, 97.4], [60.5, 106.6], [70, 109], [LONG, 117], [LONG + 8, 121]];
export const waves = (x, k) => Math.sin(x * 0.31 + k * 1.7) * 1.5 + Math.sin(x * 0.83 + k * 4.1) * 0.8;
/** Height of the falls' bed at `u` meters across and `s` meters up from the foot. The edges of the steps wind a little. */
export function bed(u, s) {
  const at = s + waves(u, s < 24 ? 1 : s < 47 ? 2 : 3) * smooth(0, 9, s) * (1 - smooth(65, 78, s)); let i = 1; while (i + 1 < STEPS.length && at > STEPS[i][0]) i++;
  const [[a, h], [b, k]] = [STEPS[i - 1], STEPS[i]]; return h + (k - h) * Math.max(0, Math.min(1, (at - a) / (b - a)));
}
/** How much of a spot belongs to the bed, from 0 to 1. */
export const inBed = (u, s, soft = 9) => (1 - smooth(19, 19 + soft, Math.abs(u - 20))) * smooth(-6, 0, s) * (1 - smooth(LONG - 2, LONG + 8, s));

/** The ministry's height `z` at a spot, with the terraces and the falls cut into it. */
export function shaped(lat, lon, z) {
  const p = near(lat, lon); if (p[0] < -190 || p[0] > 300 || p[1] < -230 || p[1] > 290) return z;
  const [u, v] = TOP.to(p), from = v < 62 ? -14 : -46, much = smooth(from - 9, from, u) * (1 - smooth(101, 110, u)) * smooth(-7.5, -1.5, v) * (1 - smooth(174, 184, v));
  let h = z * (1 - much) + terrace(WALLS, v, 1) * much;
  // A flat-roofed building stands beside the western end of the hall's upper terrace, so that terrace starts farther east.
  const [a, b] = LOW.to(p), start = 22 * smooth(37, 40.6, -b), low = smooth(start - 7, start, a) * (1 - smooth(125, 131, a)) * (1 - smooth(0.5, 9, b)) * smooth(-64, -54, b);
  h = h * (1 - low) + terrace([...FLOORS].reverse(), -b, -1) * low;
  for (const [x, y, r, rim] of TANKS) { const flat = 1 - smooth(r + 0.5, r + 6, Math.hypot(p[0] - x, p[1] - y)); h = h * (1 - flat) + (rim - 1.8) * flat; }
  const [c, d] = FALLS.to(p), wet = inBed(c, -d); return h * (1 - wet) + bed(c, -d) * wet;
}
