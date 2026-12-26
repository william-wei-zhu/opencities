// Where Trasa W-Z runs under Castle Square in Warsaw: its middle line, walls, stairs and the cuts beside its portals, for warsaw-wz-ground.mjs and warsaw-wz.mjs.
// Spots are [east, north] in meters from the map's center, and heights are meters above the sea. Lines come from OpenStreetMap, and heights from the survey office's (GUGiK) ground and surface heights of 2025.
const { hypot, min, max } = Math;

/** The middle of the road, from the west: east, north and height. It is measured outside the tunnel. Inside, it is taken to fall evenly from one portal to the other. */
export const ROAD = [
  [-97, 705.5, 102.6], [-60, 712, 101.5], [-30, 717.2, 100.6], [0, 722.4, 99.7], [11.4, 724.3, 99.4],
  [47.4, 730.1, 98.4], [78.4, 734.6, 97.53], [101, 737.6, 96.89], [138.1, 741.7, 95.86], [173.1, 745, 94.88], [204.8, 747.7, 94],
  [246, 750.7, 93.6], [294.2, 754.2, 93.5], [338.1, 762.1, 93.3], [359.9, 769.2, 93.25], [382.6, 779, 93.2], [400.7, 789, 93.2], [417, 800, 93.2], [433.9, 811.7, 93.2], [460.7, 830.6, 93.1], [490, 851, 92.9], [517, 870, 92.8], [537.5, 884.6, 92.86],
];
export const WEST = 4, EAST = 10;
/** Three straight pieces follow the tunnel's bend closely enough. */
export const BORES = [[4, 6], [6, 8], [8, 10]];
export const TUNNEL = { width: 15.4, spring: 2.5, top: 5.9 };

export const along = (line, x) => { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return b[1] + ((a[1] - b[1]) * (b[0] - x)) / (b[0] - a[0]); } return line.at(-1)[1]; };

/** How far a spot is from the middle of the road, and the road's height there. */
export function offRoad(p) { let best = { far: Infinity }; for (let i = 1; i < ROAD.length; i++) { const [a, b] = [ROAD[i - 1], ROAD[i]], c = nearest(p, a, b); if (c.far < best.far) best = { far: c.far, up: a[2] + ((b[2] - a[2]) * hypot(c.p[0] - a[0], c.p[1] - a[1])) / hypot(b[0] - a[0], b[1] - a[1]) }; } return best; }

/** The walls of the tunnel, from the west. */
export const SOUTHWALL = [[12.7, 716.9], [49, 722.7], [80, 727.2], [110.3, 731.3], [140, 734.4], [173.6, 737.6], [205.4, 740.2]];
export const NORTHWALL = [[10, 731.8], [46.8, 737.9], [77, 742.2], [100.9, 745.3], [131.7, 749], [164.9, 752.3], [204.3, 755.3]];

// ---------------------------------------------------------------- the stairs from Mariensztat to Castle Square
/** Where each flight begins and ends, going down to the east. */
const BREAKS = [209.1, 213.1, 214.6, 219, 224.1, 228, 229.5, 233.5, 235.5, 238.8], DOWN = [102.2, 100.6, 100.6, 98.6, 98.6, 96.9, 96.9, 95.2, 95.2, 93.6];
const OUTER = [[205.9, 735], [218.1, 736.1], [230, 735.9], [238.9, 734.7]], INNER = [[208.5, 731.9], [222.5, 732.9], [229.7, 732.7], [234.9, 732.1], [240.8, 731]];
export const FLIGHTS = BREAKS.map((x, i) => ({ x, up: DOWN[i], out: along(OUTER, x), in: along(INNER, x) }));
export const COUNTS = [11, 0, 14, 0, 12, 0, 12, 0, 11];
/** The way down from the square to the first landing, beside the wall over the portal: north, height, and its two sides. */
export const TOP = [[721.3, 105.25, 207.95, 210.2], [722.8, 105.25, 207.7, 210.15], [726.3, 103.6, 207.1, 209.85], [728.7, 103.6, 206.7, 209.2], [731.4, 102.2, 206.25, 208.6]];
export const TOPCOUNTS = [0, 11, 0, 9];
const stairs = [
  ...TOP.slice(1).map(([y, h, a, b], i) => { const [v, g, c, d] = TOP[i]; return [[c, v, g], [d, v, g], [b, y, h], [a, y, h]]; }),
  [[TOP[4][2], 731.4, 102.2], [TOP[4][3], 731.4, 102.2], [209.1, FLIGHTS[0].in, 102.2], [209.1, FLIGHTS[0].out, 102.2], [205.9, 735, 102.2]],
  ...FLIGHTS.slice(1).map((b, i) => { const a = FLIGHTS[i]; return [[a.x, a.in, a.up], [b.x, b.in, b.up], [b.x, b.out, b.up], [a.x, a.out, a.up]]; }),
];

// ---------------------------------------------------------------- the cuts
const W = "wall", O = "open", I = "inner";
const outer = [[205.9, 735], ...FLIGHTS.map((f) => [f.x, f.out])], inner = [[240.8, 731], ...FLIGHTS.map((f) => [f.x, f.in]).reverse(), [208.6, 731.4], [209.2, 728.7], [209.85, 726.3], [210.15, 722.8]];
const line = (list, kind) => list.map((p) => [...p, kind]);
/** Each cut has regions. A corner is east, north and what the side to the next corner is: a wall, open ground, or the next region. */
export const CUTS = [
  { name: "W-Z Route, west portal", regions: [line([[14.3, 707.6], [9.2, 736.4]], W).concat([[-22.8, 755.7, O], [-46, 738, O], [-46, 690, O], [-21.2, 653.3, W]])] },
  { name: "W-Z Route, wall under Miodowa Street", regions: [line([[-121.1, 719.5], [-107.4, 716.1], [-96.9, 716], [-85.3, 718.6], [-76.7, 722.7], [-69.8, 727.7], [-62.2, 736.1]], W).concat([[-55.7, 747.7, O], [-51, 743, O], [-64, 721, O], [-84, 709.8, O], [-108, 707.5, O], [-122, 712, O]])] },
  { name: "W-Z Route, east portal", stairs, regions: [
    line(outer, W).concat([[FLIGHTS.at(-1).x, FLIGHTS.at(-1).in, W], [248.3, 728.6, W], [268.4, 721.7, W], [289.3, 709.6, I], [293, 717, O], [268, 729.5, O], [240, 742, O], [216, 742, O], [214, 793, O], [201.7, 793, W], [204.3, 755.3, W]]),
    [[210.1, 725.3, W], [222.9, 726.1, W], [257, 713.1, W], [272.8, 701.9, W], [299.7, 684.9, O], [302, 692, O], [293, 717, I], [289.3, 709.6, I], [268.4, 721.7, I], [248.3, 728.6, I], ...line(inner.slice(1, -2), I)],
  ], edge: [[207.95, 721.3], [205.9, 735], [204.3, 755.3], [201.7, 793], [214, 793], [216, 742], [240, 742], [268, 729.5], [293, 717], [302, 692], [299.7, 684.9], [272.8, 701.9], [257, 713.1], [222.9, 726.1], [210.1, 725.3], [210.2, 721.3]] },
  { name: "W-Z Route, wall over Nowy Zjazd", regions: [line([[257, 764.1], [301.4, 766.4], [332.6, 772], [353.7, 778.4], [377.9, 788.6], [387.4, 769.4]], W).slice(0, -1).concat([[387.4, 769.4, O], [396, 774, O], [385, 797.5, O], [370, 794.3, O], [350, 786.4, O], [330, 780.3, O], [300, 774.6, O], [257, 771.5, O]])] },
];
for (const c of CUTS) c.edge ??= c.regions[0].map(([x, y]) => [x, y]);

export const nearest = ([x, y], [a, b], [c, d]) => { const t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))), p = [a + (c - a) * t, b + (d - b) * t]; return { p, far: hypot(x - p[0], y - p[1]) }; };
