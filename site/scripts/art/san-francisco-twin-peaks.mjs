// Gives Twin Peaks in San Francisco its real shape: both summits, level roads cut into the slopes, and the whole figure eight of Twin Peaks Boulevard.
//   node --experimental-strip-types site/scripts/art/san-francisco-twin-peaks.mjs
// The map's heights lie 32 m apart. That cut 6 m off the higher summit, and roads along a slope leaned over with it.
// Run it again after "npm run new" or "npm run roads", and then "npm run gardens", because the wild grass grows by the slope. It and the scripts of the tunnels can run in any order.
import { at, putGround, roadHeight, roadsNow, saveScene, survey } from "./san-francisco-tunnels.mjs";

const { hypot, max, min, round, ceil } = Math;
const ground = await survey("CA_SanFrancisco_B23", [["USGS_1M_10_x54y418_CA_SanFrancisco_B23.tif", 418]], [37.7472, -122.456], [37.761, -122.44]);
/** The eastern half of the figure eight. It is closed to cars, so OpenStreetMap has it as a paved cycleway, and the map left it out. OpenStreetMap ways 1558999977, 396983598, 936556447, 936556446 and 1386680301, read on December 31, 2026. */
const EAST = [[37.750938, -122.448754], [37.750898, -122.448621], [37.750873, -122.448504], [37.750816, -122.448054], [37.750813, -122.447939], [37.750820, -122.447886], [37.750846, -122.447789], [37.750889, -122.447704], [37.750977, -122.447599], [37.751456, -122.447172], [37.751505, -122.447131], [37.751559, -122.447098], [37.751664, -122.447059], [37.751714, -122.447052], [37.751812, -122.447061], [37.751858, -122.447075], [37.751941, -122.447124], [37.752240, -122.447395], [37.752285, -122.447423], [37.752392, -122.447456], [37.752469, -122.447460], [37.752532, -122.447454], [37.752596, -122.447436], [37.752710, -122.447383], [37.752782, -122.447324], [37.752866, -122.447240], [37.753214, -122.446844], [37.753252, -122.446809], [37.753292, -122.446781], [37.753366, -122.446749], [37.753467, -122.446743], [37.753534, -122.446758], [37.753633, -122.446799], [37.753702, -122.446841], [37.753769, -122.446894], [37.753973, -122.447098], [37.754030, -122.447189], [37.754082, -122.447289]];
/** Meters. The survey has the boulevard on a level strip about 11 m wide. That includes its shoulders. */
const WIDE = 8;
/** Where the ground becomes finer: circles along the ridge, as [latitude, longitude, meters]. */
const SPOTS = [[37.7560, -122.4473, 270], [37.7538, -122.4478, 290], [37.7515, -122.4476, 270], [37.7500, -122.4476, 200], [37.7484, -122.4478, 200]];

const roads = roadsNow(), half = (p) => at(p).map((v) => round(v * 2)), corners = (r) => Array.from({ length: (r.length - 1) / 2 }, (_, i) => [r[1 + i * 2] / 2, r[2 + i * 2] / 2]);
const east = EAST.map(half), same = (r) => r.length === east.length * 2 + 1 && r[1] === east[0][0] && r[2] === east[0][1] && r.at(-2) === east.at(-1)[0] && r.at(-1) === east.at(-1)[1];
// At the end of the list, because other lists name roads by their number.
if (!roads.some(same)) roads.push([WIDE, ...east.flat()]);
/** Both ends of each piece of the boulevard and of Christmas Tree Point Road, as [latitude, longitude]. */
const BOULEVARD = [[[37.7471, -122.44908], [37.74951, -122.44771]], [[37.74951, -122.44771], [37.75016, -122.44762]], [[37.75016, -122.44762], [37.75094, -122.44876]], [[37.75094, -122.44876], [37.75408, -122.44729]], [[37.75408, -122.44729], [37.75414, -122.44715]], [[37.75408, -122.44729], [37.75566, -122.44798]], [[37.75566, -122.44798], [37.75624, -122.4467]], [[37.75624, -122.4467], [37.75625, -122.44672]], [[37.75625, -122.44672], [37.75627, -122.44674]], [[37.75627, -122.44674], [37.7565, -122.44695]], [[37.7565, -122.44695], [37.75756, -122.44789]], [[37.75414, -122.44715], [37.7548, -122.44665]], [[37.7548, -122.44665], [37.75414, -122.44715]]];
let wider = 0;
for (const [a, b] of BOULEVARD) for (const r of roads) { const l = corners(r), [p, q] = [at(a), at(b)]; if (hypot(l[0][0] - p[0], l[0][1] - p[1]) < 3 && hypot(l.at(-1)[0] - q[0], l.at(-1)[1] - q[1]) < 3) { r[0] = WIDE; wider++; } }

/** Every road's height each 2 m, evened over 12 m, so a car or a curb in the scan makes no bump. */
const lines = roads.map((r) => ({ wide: r[0], l: corners(r) })).filter(({ l }) => l.some((p) => SPOTS.some((s) => { const q = at(s); return hypot(p[0] - q[0], p[1] - q[1]) < s[2] + 60; }))).map(({ wide, l }) => {
  const spots = l.slice(1).flatMap((b, i) => { const a = l[i], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / 2)); return Array.from({ length: n + (i === l.length - 2) }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
  const up = spots.map((p) => roadHeight(ground, p));
  return { wide, spots: spots.map((p, i) => { const r = min(3, i, spots.length - 1 - i), near = up.slice(i - r, i + r + 1).filter((v) => v !== undefined); return near.length ? [...p, near.reduce((s, v) => s + v, 0) / near.length] : null; }).filter(Boolean) };
});
/** The survey's ground, level from side to side under each road. The heights are 4 m apart, so the level part reaches 4 m past the road's edge, and the slope takes over in the next 3 m. Between two roads that are close, the ground goes evenly from one to the other. */
const benched = (x, y) => {
  let sum = 0, all = 0, level = 0;
  for (const { wide, spots } of lines) {
    let far = Infinity, up = 0;
    for (const [a, b, h] of spots) { const d = hypot(a - x, b - y); if (d < far) { far = d; up = h; } }
    level = max(level, min(1, (wide / 2 + 7 - far) / 3));
    if (far < wide / 2 + 7) { const w = 1 / max(far, 0.3) ** 3; sum += up * w; all += w; }
  }
  if (!all) return ground(x, y);
  return level === 1 ? sum / all : (sum / all) * level + (ground(x, y) ?? sum / all) * (1 - level);
};
await putGround(SPOTS, benched, 0.1);
saveScene();
console.log(`Twin Peaks has finer ground, ${wider} pieces of road are ${WIDE} m wide, and the figure eight is whole.`);
