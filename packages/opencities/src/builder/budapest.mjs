// Budapest's ground. Its government sells or licenses its own heights, so two open models of the world stand in for them.
import { inside, METERS } from "./geo.mjs";
import { bareGround, GEDTM, settle } from "./gedtm.mjs";
import { tiled } from "./ground.mjs";

export const BUDAPEST = [47.35, 18.92, 47.62, 19.33];
/** Whom to credit for the ground. */
export const BUDAPEST_GROUND = GEDTM;

/** The middle of the Danube, and of its arms on both sides of Margaret Island, from north to south as [longitude, latitude]. */
const RIVER = [[19.059, 47.62], [19.0588, 47.5459], [19.0567, 47.5365], [19.0532, 47.529], [19.049, 47.5214], [19.0455, 47.5148], [19.0432, 47.5054], [19.0448, 47.4988], [19.049, 47.4913], [19.0553, 47.4856], [19.063, 47.4799], [19.0679, 47.4733], [19.0672, 47.4667], [19.0644, 47.4611], [19.055, 47.35]];
const WEST = [[19.0441, 47.5271], [19.0406, 47.5195], [19.0432, 47.5148]];
/** Pest lies on a plain, so anything on it that is narrower than twice `wide`, in meters, is a building left in the ground. Margaret Island is narrow itself. */
const PLAINS = [{ ring: [...RIVER, [19.33, 47.35], [19.33, 47.62]], wide: 300 }, { ring: [[19.0567, 47.5365], ...RIVER.slice(3, 6), ...WEST.toReversed(), [19.0504, 47.5365]], wide: 180 }];
/** The hill under the Royal Palace, whose long roofs lift GEDTM30 by about 14 m. The other model has the plateau right, about 60 m above the river. */
const PALACE = [[19.0365, 47.4995], [19.042, 47.4995], [19.0425, 47.4935], [19.038, 47.493]];

/** The city of before 1945, on both sides of the river, where nearly every ordinary house has a tiled roof. */
const OLD = [[19.018, 47.52], [19.045, 47.531], [19.066, 47.535], [19.084, 47.522], [19.099, 47.51], [19.1, 47.496], [19.09, 47.48], [19.072, 47.469], [19.045, 47.47], [19.03, 47.484], [19.014, 47.496]];
/** New and weathered clay, and now and then dark slate. No map records the colors, so these are typical ones, picked by the building's number. */
const CLAY = ["#8f5743", "#9c614a", "#7f5142", "#8a6350", "#955a44", "#74594d", "#6d625c"];

/** The color of a typical tiled roof in the old city, or null. `whole` is true for an ordinary house whose roof the map doesn't describe, so it gets one. Otherwise the color only fills in a pitched roof that the map records without one. */
export function clayOver(tags, line, id = 0) {
  if (tags["roof:material"] || tags["roof:colour"] || tags["roof:shape"] === "flat" || !tags.building) return null;
  if (parseFloat(tags["building:levels"]) > 6 || parseFloat(tags.height) > 27 || parseInt(tags.start_date?.match(/\d{4}/)?.[0] ?? "0", 10) >= 1945) return null;
  if (line.length < 4 || !inside(line[0], OLD)) return null;
  return { color: CLAY[(id * 7919) % CLAY.length], whole: !tags["roof:shape"] && /^(apartments|residential|yes|house|detached|terrace|semidetached_house|dormitory|hotel|school|public|civic|retail)$/.test(tags.building) };
}

/** Takes out whatever stands up from a plain. `up` is a square grid of heights, `across` spots wide, and `r` is in spots. The lowest height nearby, then the highest of those, leaves wide rises alone. */
export function flatten(up, across, r) {
  const disk = [];
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r) disk.push([a, b]);
  const pass = (z, spots, pick) => Float64Array.from(z, (_, k) => { const i = k % across, j = Math.floor(k / across), near = []; for (const [a, b] of spots) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < across && y < across) near.push(z[y * across + x]); } return pick(near); });
  const least = (n) => n.reduce((a, b) => Math.min(a, b)), most = (n) => n.reduce((a, b) => Math.max(a, b)), mean = (n) => n.reduce((a, b) => a + b, 0) / n.length, beside = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b]));
  let z = pass(pass(up, disk, least), disk, most);
  for (let n = 0; n < 4; n++) z = pass(z, beside, mean);
  return z.map((v, k) => Math.min(v, up[k]));
}

/** Bare ground from GEDTM30, which has the hills of Buda right, with the buildings that remain in it taken out of the plain of Pest. */
export async function budapestGround([south, west, north, east], say = () => {}, ways = []) {
  say("Reading bare ground from GEDTM30...");
  // Streets are settled from the river up, because the city lies 95 m above the sea and only ground below 80 m is touched.
  const world = await bareGround([south, west, north, east]), LOW = 95, eased = settle((lat, lon) => { const z = world(lat, lon); return z === null ? null : z - LOW; }, ways);
  const lat0 = (south + north) / 2, lon0 = (west + east) / 2, half = ((north - south) / 2) * METERS, across = Math.round((2 * half) / 30) + 1, cell = (2 * half) / (across - 1), kx = METERS * Math.cos((lat0 * Math.PI) / 180);
  const other = await tiled([lat0, lon0], half, across), spot = (k) => [lon0 + ((k % across) * cell - half) / kx, lat0 + (half - Math.floor(k / across) * cell) / METERS];
  const start = Float64Array.from(other, (t, k) => { const p = spot(k), z = eased(p[1], p[0]); if (z === null) return t; return z + LOW < 122 && inside(p, PLAINS[0].ring) || inside(p, PALACE) ? Math.min(z + LOW, t) : z + LOW; });
  const up = start.slice();
  // Ground that climbs away from the river, as at Kőbánya, is left more and more alone.
  for (const { ring, wide } of PLAINS) { const low = flatten(start, across, Math.round(wide / cell)); for (let k = 0; k < up.length; k++) if (inside(spot(k), ring)) up[k] += (low[k] - up[k]) * Math.min(1, Math.max(0, (132 - low[k]) / 14)); }
  return (lat, lon) => {
    const x = Math.min(across - 1.001, Math.max(0, ((lon - lon0) * kx + half) / cell)), y = Math.min(across - 1.001, Math.max(0, (half - (lat - lat0) * METERS) / cell)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * across + i;
    return (up[k] * (1 - u) + up[k + 1] * u) * (1 - v) + (up[k + across] * (1 - u) + up[k + across + 1] * u) * v;
  };
}
