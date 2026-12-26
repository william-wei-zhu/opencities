// The four later blocks across Belvedere Road from County Hall, as sections. They are newer than the main building, so these are simple versions and not replicas.
// Heights and the slope of the roofs come from the Environment Agency's laser scan of 12 December 2020 (1 m). Outlines come from OpenStreetMap.
// Colors, the set-back top floor and the rows of dormers come from openly licensed photos, and the size of the dormers is estimated.
// Run with: node site/scripts/art/county-hall-blocks.mjs
import { writeFileSync } from "node:fs";

const { PI, cos, sin, hypot, round } = Math;
// Plans are [east, north] in meters on Britain's National Grid, counted from 530600, 179600, which is turned 1.472 degrees here. SPOT is AT on that grid, as in county-hall.mjs.
const SPOT = [60, 195], AT = [51.501998, -0.118901], GRID = (1.472 * PI) / 180, KY = 111250, KX = 111320 * cos((AT[0] * PI) / 180);
const place = ([x, y]) => { const e = x - SPOT[0], n = y - SPOT[1]; return [+(AT[0] + (n * cos(GRID) - e * sin(GRID)) / KY).toFixed(7), +(AT[1] + (e * cos(GRID) + n * sin(GRID)) / KX).toFixed(7)]; };

const STONE = "#d8d2c4", TILE = "#573b2e", COPPER = "#7fbfa3", BRICK = "#b3915a", LEAD = "#83827f", GLASS = "#39434b";
const area = (l) => l.reduce((t, [x, y], i) => t + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0);
/** Moves every wall of a plan inward, or outward if `by` is below 0. The plan runs counterclockwise. */
const inside = (plan, by) => plan.map((p, i) => {
  const left = (s, t) => { const l = hypot(t[0] - s[0], t[1] - s[1]); return [-(t[1] - s[1]) / l, (t[0] - s[0]) / l]; }, m = left(plan.at(i - 1), p), k = left(p, plan[(i + 1) % plan.length]), c = 1 + m[0] * k[0] + m[1] * k[1];
  return [p[0] + ((m[0] + k[0]) * by) / c, p[1] + ((m[1] + k[1]) * by) / c];
});

/** One block. Heights are meters above the sea, and `ground` is the map's ground around it. */
function block(id, name, ground, wings, extra = []) {
  const sections = [], fix = (n) => +n.toFixed(2), add = (plan, low, high, look) => sections.push({ outline: plan.map(place), ...(low > ground ? { base: fix(low - ground) } : {}), top: fix(high - ground), windows: "none", ...look });
  for (const { plan: given, eave = 26.2, attic = 29, top, wall = STONE, dormers = true, joins = [] } of wings) {
    const plan = area(given) > 0 ? given : [...given].reverse(), stone = { wall: STONE, roofColor: STONE }, tile = { wall: TILE, roofColor: TILE };
    if (wall === STONE) add(plan, 0, eave - 0.7, { ...stone, windows: "separate" });
    else { add(plan, 0, 9.4, { ...stone, windows: "separate" }); add(inside(plan, 0.15), 9.4, eave - 0.7, { wall, roofColor: wall, windows: "separate" }); }
    add(inside(plan, -0.55), eave - 0.7, eave, stone); add(inside(plan, 0.9), eave, attic, { ...stone, windows: "separate" });
    // The roof: a steep slope on every side, with a flat top.
    const foot = inside(plan, 1.1), rim = inside(plan, 3.6);
    add(rim, attic, top, { ...tile, roofColor: LEAD });
    plan.forEach((a, i) => {
      const j = (i + 1) % plan.length, b = plan[j], long = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], toward = round(90 - (Math.atan2(-t[0], t[1]) * 180) / PI + 1.472 + 360) % 360;
      if (long < 1.5) return;
      add([foot[i], foot[j], rim[j], rim[i]], attic, top, { ...tile, roof: "slope", roofHeight: fix(top - attic - 0.02), slopeToward: toward });
      // `joins` names the walls that stand against another wing.
      if (!dormers || joins.includes(given.indexOf(a)) || long < 9) return;
      const n = Math.floor((long - 6) / 4.2) + 1, at = (s, d) => [a[0] + t[0] * s - t[1] * d, a[1] + t[1] * s + t[0] * d], piece = (s, w, d0, d1) => [at(s - w, d0), at(s + w, d0), at(s + w, d1), at(s - w, d1)];
      for (let k = 0; k < n; k++) { const s = long / 2 + (k - (n - 1) / 2) * 4.2, y = attic + 0.3; add(piece(s, 0.95, 1.4, 2.7), y, y + 2.1, { wall: COPPER, roofColor: COPPER }); add(piece(s, 0.7, 1.33, 1.45), y + 0.2, y + 1.8, { wall: GLASS, roofColor: COPPER, windows: "glass" }); }
    });
  }
  for (const [plan, low, high, look] of extra) add(plan, low, high, look);
  const file = (n) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(n.replaceAll(" ", "_"))}`;
  writeFileSync(new URL(`../../../places/gb/london/buildings/${id}.json`, import.meta.url), `${JSON.stringify({
    id, name, by: "jasoncartwright",
    shapeSources: [`https://www.openstreetmap.org/way/${id.slice(1)}`, "https://environment.data.gov.uk/survey", file("County Hall, North and South Blocks, 1990 - geograph.org.uk - 3419659.jpg"), file("County Hall seen from Forum Magnum Square.jpg"), file("Rear view of County Hall - geograph.org.uk - 3916245.jpg"), file("Main Block of the County Hall from Westminster Bridge Road 2.jpg")],
    notes: "A simple version. Roof heights come from the Environment Agency's laser scan of 12 December 2020 (1 m, Open Government Licence), and are about 10 m lower than the 45 m on OpenStreetMap. The height of the cornice, the dormers and the colors are estimated from photos.",
    sections,
  }, null, 1)}\n`);
  console.log(`${id}: ${sections.length} sections, ${Math.max(...sections.map((s) => s.top))} m tall`);
}

block("w23484134", "The County Hall North Block", 4.2, [
  { plan: [[156.1, 289.9], [226.3, 267.3], [225.7, 260.3], [223.6, 256.2], [210.5, 256.2], [150.9, 275.4]], attic: 32.5, top: 38.8 },
  { plan: [[223.6, 256.2], [216.2, 242], [207.1, 223.3], [199, 204.2], [191.3, 184.6], [187, 182.7], [156.6, 189.7], [160.6, 205.5], [177.6, 201.8], [182.2, 203.7], [206.5, 256.2]], top: 34.7, joins: [6, 10] },
]);
block("w23484161", "The County Hall East Block", 4.2, [
  { plan: [[147.6, 256.2], [164.3, 251.9], [152.9, 207.5], [150, 196], [141.9, 196.3], [132.8, 198.6]], top: 34.6, wall: BRICK, dormers: false },
  { plan: [[141.2, 193.3], [156.6, 189.7], [160.6, 205.5], [144.9, 209.4]], attic: 34.4, top: 41, dormers: false },
]);
block("w9558990", "The County Hall South Block, west side", 4.9, [
  { plan: [[110, 104], [128, 99.9], [137.5, 141.9], [144.4, 140.6], [148.2, 157.7], [124.4, 163.3]], top: 34.6, wall: BRICK, dormers: false },
], [[[[144.4, 140.6], [150.6, 141.1], [153.8, 156.2], [148.2, 157.7]], 0, 25.5, { wall: STONE, roofColor: LEAD, windows: "glass" }]]);
block("w9558991", "The County Hall South Block", 4.9, [
  { plan: [[103.5, 91.8], [102.9, 75.5], [149.1, 75.3], [155, 79.4], [178.3, 146.9], [176.2, 151.1], [153.8, 156.2], [150.6, 141.1], [156.7, 138.8], [159.3, 134.7], [143.8, 94.2], [140.7, 91.5]], top: 34.6 },
]);
