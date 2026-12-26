// Buildings with roofs, measured from the air by the survey office of Schleswig-Holstein, in Germany (LVermGeo SH), under CC BY 4.0.
// Each file covers one square kilometer. `measuredHeight` goes from the ground to the highest point of the roof.
import sharp from "sharp";
import { boxOf, fromMercator, inside } from "./geo.mjs";
import { getBytes } from "./net.mjs";

/** Germany's official roof types that the map has a word for. Flat and lean-to roofs are left to the usual guess, because the map would also need to know which way they lean. */
const ROOF = { 3100: "gabled", 3200: "hipped", 3300: "half-hipped", 3500: "mansard", 4000: "pyramidal" };
/** UTM zone 32 (EPSG:25832), in meters, as [longitude, latitude]. */
export const fromUtm = (east, north) => fromMercator(east - 500000, north, 9, 0.9996);

/** Wedel and the land around it, as [south, west, north, east]. */
export const WEDEL = [53.53, 9.6, 53.63, 9.76];
const photoAt = (server, layer) => ([w, s, e, n], size) => `${server}?${new URLSearchParams({ SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetMap", LAYERS: layer, STYLES: "", CRS: "EPSG:4326", BBOX: [s, w, n, e].join(","), WIDTH: size, HEIGHT: size, FORMAT: "image/png", TRANSPARENT: "TRUE" })}`;
const NORTH = photoAt("https://dienste.gdi-sh.de/WMS_SH_DOP20col_OpenGBD", "sh_dop20_rgb"), SOUTH = photoAt("https://opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms", "ni_dop20");
/** The state's own aerial photos, with Lower Saxony's below them for the far shore of the Elbe. Hamburg's service is left out, because some of its pictures have a closed license. */
export const HOLSTEIN_PHOTO = {
  box: WEDEL, leaves: true, at: (box, size) => [SOUTH(box, size), NORTH(box, size)],
  source: { name: "GeoBasis-DE/LVermGeo SH, DOP20, with LGLN (2026), DOP20, across the Elbe, edited by OpenCities", license: "CC BY 4.0", url: "https://dienste.gdi-sh.de/WMS_SH_DOP20col_OpenGBD?service=wms&version=1.3.0&request=getCapabilities" },
};

const fileOf = (e, n) => `https://geodaten.schleswig-holstein.de/gaialight-sh/_apps/dladownload/massen.php?file=LoD2_32_${e}_${n}_1_SH.xml&id=4&live=2024&km=32${Math.floor(e / 10) * 10}_${Math.floor(n / 10) * 10}`;

/** The square kilometers that touch a box of [south, west, north, east], as kilometers east and north. */
export function squaresIn([s, w, n, e]) {
  // The grid leans a little against north, so every square near the box is asked whether it touches it.
  const kmEast = (lon, lat) => 500 + (lon - 9) * 111.32 * Math.cos((lat * Math.PI) / 180), out = [];
  for (let x = Math.floor(kmEast(w, n)) - 1; x <= kmEast(e, s) + 1; x++) for (let y = Math.floor(s * 111.2) - 40; y <= n * 111.2 + 40; y++) {
    const b = boxOf([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, c]) => fromUtm(a * 1000, c * 1000)));
    if (b[0] < e && b[2] > w && b[1] < n && b[3] > s) out.push([x, y]);
  }
  return out;
}

const numbers = (list) => list.trim().split(/\s+/).map(Number);
/** How high a roof rises above its eaves. Each surface is a list of east, north and height, over and over. A roof often comes with slivers near the ground, and with a low porch, so the eaves are where half of the sloping roof begins, not where its lowest piece does: the yacht harbor's halls had their roofs on the grass. A surface flatter than `least`, up over across, isn't sloping. */
export function riseOf(surfaces, least = 0.09) {
  const slopes = [];
  let top = -Infinity;
  for (const n of surfaces) {
    let up = 0, across = 0, along = 0, low = Infinity;
    // Seen from above, from the east and from the north. Counted from the first corner, because these numbers are in the millions.
    for (let i = 0; i + 5 < n.length; i += 3) {
      const [x, y, z, u, v, w] = [0, 1, 2, 3, 4, 5].map((j) => n[i + j] - n[j % 3]);
      up += x * v - u * y; across += y * w - v * z; along += z * u - w * x;
      low = Math.min(low, n[i + 2]); top = Math.max(top, n[i + 2]);
    }
    if (Math.abs(up) > 0.1 && Math.hypot(across, along) > Math.abs(up) * least) slopes.push([low, Math.abs(up)]);
  }
  slopes.sort((a, b) => a[0] - b[0]);
  let half = slopes.reduce((s, q) => s + q[1], 0) / 2;
  for (const [low, size] of slopes) if ((half -= size) <= 0) return top - low;
  return 0;
}
/** A tower's roof often falls about 10 degrees to let the rain off, and the survey calls it hipped, but from the street and from the air it is flat. So from this height in meters, only a roof steeper than this counts as pitched. */
const TOWER = { from: 20, least: 0.22 };
/** Every building in one file: its height, its outline, and the shape and height of its roof. */
export function readRoofs(text) {
  const out = [];
  for (const [b] of text.matchAll(/<bldg:Building [\s\S]*?<\/bldg:Building>/g)) {
    const m = Number(b.match(/<bldg:measuredHeight[^>]*>([^<]+)</)?.[1]);
    if (!(m >= 2 && m <= 350)) continue;
    const roof = ROOF[b.match(/<bldg:roofType[^>]*>(\d+)</)?.[1]], rise = roof ? riseOf([...b.matchAll(/<bldg:RoofSurface[\s\S]*?<\/bldg:RoofSurface>/g)].map(([r]) => numbers(r.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)</)?.[1] ?? "")), m >= TOWER.from ? TOWER.least : undefined) : 0;
    for (const [g] of b.matchAll(/<bldg:GroundSurface[\s\S]*?<\/bldg:GroundSurface>/g)) {
      const list = g.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)</)?.[1], ring = [];
      if (!list) continue;
      const n = numbers(list), grid = [];
      // The last corner repeats the first.
      for (let i = 0; i + 5 < n.length; i += 3) { ring.push(fromUtm(n[i], n[i + 1])); grid.push([n[i], n[i + 1]]); }
      if (ring.length > 2) out.push({ m, ring, grid, ...(rise >= 0.5 && rise < m && { roof, rise: Math.round(rise * 10) / 10 }) });
    }
  }
  return out;
}

/** Typical daylight colors of roofs here: clay tiles from bright to old, brown and dark tiles, and gray ones. */
const TILES = ["#b5664a", "#a4583f", "#8f4c3a", "#744438", "#6a5248", "#55494a", "#4b4e53", "#5f6266", "#777879", "#918f8b"].map((hex) => ({ hex, rgb: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) }));
/** The nearest of those to a color in a photo. Photos are dark and flat, so how red it is counts more than how bright. */
export function tileOf([r, g, b]) {
  const l = (r + g + b) / 3 || 1, want = Math.min(150, l * 1.05), far = ({ rgb }) => { const k = (rgb[0] + rgb[1] + rgb[2]) / 3; return (k - want) ** 2 / 900 + (((rgb[0] - rgb[2]) / k - ((r - b) / l) * 1.5) * 6) ** 2; };
  return TILES.reduce((best, t) => (far(t) < far(best) ? t : best)).hex;
}

/** Gives each pitched roof the color it has in a photo of its square kilometer. The brighter side counts, because the other is in shade, and the edges don't, because roofs lean in a photo. */
export function paint(roofs, { data, width, height, channels }, [x0, y0], across = 1000) {
  const k = width / across;
  for (const q of roofs) {
    if (!q.roof) continue;
    const c = q.grid.reduce((s, p) => [s[0] + p[0] / q.grid.length, s[1] + p[1] / q.grid.length], [0, 0]), ring = q.grid.map((p) => [c[0] + (p[0] - c[0]) * 0.75, c[1] + (p[1] - c[1]) * 0.75]), [a, b, d, e] = boxOf(ring), seen = [];
    for (let y = b; y <= e; y += 1 / k) for (let x = a; x <= d; x += 1 / k) {
      const i = Math.floor((x - x0) * k), j = height - 1 - Math.floor((y - y0) * k);
      if (i < 0 || j < 0 || i >= width || j >= height || !inside([x, y], ring)) continue;
      const at = (j * width + i) * channels; seen.push([data[at], data[at + 1], data[at + 2]]);
    }
    if (seen.length < 12) continue;
    // Leaves over a roof are green, so they don't count.
    const bare = seen.filter(([r, g, b]) => g <= Math.max(r, b) + 4), lit = (bare.length > seen.length / 3 ? bare : []).sort((p, o) => p[0] + p[1] + p[2] - o[0] - o[1] - o[2]).slice(-Math.ceil(bare.length * 0.6), -Math.max(1, Math.floor(bare.length * 0.1)));
    if (lit.length) q.colour = tileOf([0, 1, 2].map((n) => lit.reduce((s, p) => s + p[n], 0) / lit.length));
  }
  return roofs;
}
const SQUARE = (x, y) => `https://dienste.gdi-sh.de/WMS_SH_DOP20col_OpenGBD?${new URLSearchParams({ SERVICE: "WMS", VERSION: "1.3.0", REQUEST: "GetMap", LAYERS: "sh_dop20_rgb", STYLES: "", CRS: "EPSG:25832", BBOX: [x * 1000, y * 1000, (x + 1) * 1000, (y + 1) * 1000].join(","), WIDTH: 2000, HEIGHT: 2000, FORMAT: "image/jpeg" })}`;

/** Every measured building that touches a box of [south, west, north, east]. The state ends at Hamburg and in the Elbe, where there is no file. */
export async function holsteinRoofs(box, say = () => {}) {
  const [s, w, n, e] = box, out = [];
  say("Reading buildings that Schleswig-Holstein's survey office measured from the air...");
  for (const [x, y] of squaresIn(box)) {
    const text = (await getBytes(fileOf(x, y), { tries: 2 }).catch((e) => { if (/answered 404/.test(e.message)) return ""; throw e; })).toString("utf8");
    if (!text.includes("CityModel")) continue;
    const roofs = readRoofs(text);
    if (roofs.some((q) => q.roof)) try {
      const { data, info } = await sharp(await getBytes(SQUARE(x, y), { timeout: 90_000 })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      paint(roofs, { data, ...info }, [x * 1000, y * 1000]);
    } catch (e) { say(`The colors of roofs in square ${x}, ${y} couldn't be read: ${e.message}`); }
    for (const q of roofs) { const b = boxOf(q.ring); if (b[0] <= e && b[2] >= w && b[1] <= n && b[3] >= s) out.push(q); }
  }
  return out;
}

/** The ground under every building in one file: for each, points on its outline and inside it, as [east, north, height]. */
export function floorsIn(text) {
  const all = [];
  for (const [g] of text.matchAll(/<bldg:GroundSurface[\s\S]*?<\/bldg:GroundSurface>/g)) {
    const list = g.match(/<gml:exterior>[\s\S]*?<gml:posList[^>]*>([^<]+)</)?.[1];
    if (!list) continue;
    const n = numbers(list), ring = [], z = n[2], out = [];
    for (let i = 0; i + 5 < n.length; i += 3) ring.push([n[i], n[i + 1]]);
    if (ring.length < 3 || !(z > -10 && z < 200)) continue;
    const [a, b, c, d] = boxOf(ring);
    for (const [x, y] of ring) out.push([x, y, z]);
    for (let x = a + 8; x < c; x += 16) for (let y = b + 8; y < d; y += 16) if (inside([x, y], ring)) out.push([x, y, z]);
    all.push(out);
  }
  return all;
}

/** How much the ground under a building has risen or sunk since the survey, in meters. A building has one floor, so on a slope it matches the ground somewhere, and nothing has changed. `now` gives the survey's height at a point. */
export function newerBy(points, now) {
  const up = points.map(now).filter((v) => v !== undefined), z = points[0][2];
  if (!up.length) return 0;
  const low = Math.min(...up), high = Math.max(...up);
  return z > high + NEWER ? z - high : z < low - NEWER ? z - low : 0;
}

/** How near a building the ground takes its height, and where it is the survey's again, in meters. The first is a little more than the diagonal of a square of the ground's grid, so the ground right beside a wall meets it. */
const UNDER = 18, AWAY = 40, SHORE = 1;
/** How much to raise or lower the ground under and around buildings. `floors` are [latitude, longitude, how much], also for those that change nothing, so that they hold their own ground. Over water, which is `wet`, only the ground right under a building changes. */
export function groundUnder(floors) {
  const [lat0] = floors[0] ?? [0], ky = 111320, kx = ky * Math.cos((lat0 * Math.PI) / 180), grid = new Map(), key = (i, j) => i * 1e6 + j;
  for (const [lat, lon, z] of floors) { const x = lon * kx, y = lat * ky, k = key(Math.floor(x / AWAY), Math.floor(y / AWAY)); (grid.get(k) ?? grid.set(k, []).get(k)).push([x, y, z]); }
  return (lat, lon, world, wet = world < SHORE) => {
    const x = lon * kx, y = lat * ky, i = Math.floor(x / AWAY), j = Math.floor(y / AWAY);
    let near = Infinity, sum = 0, all = 0;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const [p, q, z] of grid.get(key(i + a, j + b)) ?? []) {
      const d = Math.hypot(p - x, q - y), w = 1 / (d * d + 25) ** 2;
      near = Math.min(near, d); sum += z * w; all += w;
    }
    if (near >= AWAY || (near > UNDER && wet)) return undefined;
    const t = Math.max(0, (near - UNDER) / (AWAY - UNDER));
    return (sum / all) * (1 - t) + world * t;
  };
}

/** Playing fields that a model lies on, so the ground under them must be level. Their heights are from the state's 1 meter ground model (DGM1): the middle and one direction as [east, north], how far a stadium's straights and curves reach, and the height. */
const LEVEL = [
  { name: "Elbestadion", at: [546424, 5936595], along: [0.8224, 0.5689], straight: 42, curve: 56, z: 5.5 },
  { name: "Grandplatz", at: [546054.6, 5936538.4], along: [0, 1], straight: 0, curve: 72, z: 3.4 },
  { name: "Rasenplatz", at: [546044.6, 5936362.1], along: [0, 1], straight: 0, curve: 72, z: 3.1 },
  { name: "Kunstrasenplatz", at: [545886.4, 5936580.8], along: [1, 0], straight: 0, curve: 72, z: 3.1 },
];
/** Points all over a level place, as [east, north, height]. */
export function pointsOn({ at: [e, n], along: [x, y], straight, curve, z }) {
  const out = [], far = straight + curve, long = Math.ceil(far / 5.5), wide = Math.ceil(curve / 5.5);
  for (let i = 0; i <= long; i++) for (let j = 0; j <= wide; j++) {
    const a = (i / long * 2 - 1) * far, b = (j / wide * 2 - 1) * curve;
    if (Math.hypot(Math.max(0, Math.abs(a) - straight), b) <= curve + 1e-9) out.push([e + x * a - y * b, n + y * a + x * b, z]);
  }
  return out;
}

/** The state's list of its 5 meter ground model (DGM5), with a link for each square kilometer. The links hold the year of the flight, which differs from square to square. */
const GROUND_LIST = "https://geodaten.schleswig-holstein.de/gaialight-sh/_apps/dladownload/single.php?file=DGM5_SH__Massendownload.geojson&id=4";
/** Meters between its heights, and how many there are along a square kilometer. */
const APART = 5, SIDE = 1000 / APART;
/** A building this much above or below the survey's ground, in meters, was built after the flight. */
const NEWER = 0.8;
/** The river's surface, in meters. The survey saw it at low water on some days and higher on others. */
const RIVER = -0.9;
/** How far inside the last square the survey's heights fade into the world's, in meters. */
const FADE = 100;

/** The heights of one square kilometer, given its corner in kilometers. Each line of the file is east, north and height. */
export function readGround(text, x, y) {
  const up = new Float32Array(SIDE * SIDE).fill(NaN);
  for (const [, e, n, z] of text.matchAll(/^\s*([\d.]+)\s+([\d.]+)\s+(-?[\d.]+)/gm)) {
    const i = Math.floor((e - x * 1000) / APART), j = Math.floor((n - y * 1000) / APART);
    if (i >= 0 && j >= 0 && i < SIDE && j < SIDE) up[j * SIDE + i] = z;
  }
  return up;
}

/** The survey's height at a place in UTM, from squares by `x,y`, or undefined where it has none. `world` is the usual height there, and takes over toward a square that is missing. */
export function surveyedAt(squares, e, n, world) {
  const u = e / APART - 0.1, v = n / APART - 0.1, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const at = (c, r) => squares.get(`${Math.floor(c / SIDE)},${Math.floor(r / SIDE)}`)?.[(r % SIDE) * SIDE + (c % SIDE)] ?? NaN;
  const z = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  if (Number.isNaN(z)) return undefined;
  const x = Math.floor(e / 1000), y = Math.floor(n / 1000), east = e - x * 1000, north = n - y * 1000;
  let edge = FADE;
  for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) if (!squares.has(`${x + p},${y + q}`)) edge = Math.min(edge, Math.hypot(p < 0 ? east : p > 0 ? 1000 - east : 0, q < 0 ? north : q > 0 ? 1000 - north : 0));
  return Math.max(RIVER, z) * (edge / FADE) + world * (1 - edge / FADE);
}

/** The place in UTM of a latitude and longitude: a guess that is put right four times. */
export function toUtm([lon, lat]) {
  const ky = 111320, kx = ky * Math.cos((lat * Math.PI) / 180);
  let e = 500000 + (lon - 9) * kx, n = lat * 111200;
  for (let i = 0; i < 4; i++) { const [a, b] = fromUtm(e, n); e += (lon - a) * kx; n += (lat - b) * ky; }
  return [e, n];
}

/** Places that were built after the flight, or that it couldn't see into, each as a ring of [east, north] and its height. Heights are from the state's surface model of September 2024 (bDOM). */
const REBUILT = [
  { name: "The basin of Schulau's harbor, a little past its walls, so that the grid makes no beach. Models draw the quays.", z: RIVER, ring: [[546256, 5.93605e+06], [546261, 5.93604e+06], [546268, 5.93602e+06], [546275, 5.93601e+06], [546281, 5.936e+06], [546290, 5.93598e+06], [546300, 5.93595e+06], [546309, 5.93593e+06], [546316, 5.93591e+06], [546322, 5.93589e+06], [546328, 5.93587e+06], [546332, 5.93586e+06], [546336, 5.93585e+06], [546336, 5.93574e+06], [546330, 5.9357e+06], [546262, 5.9357e+06], [546268, 5.93574e+06], [546259, 5.93578e+06], [546247, 5.93582e+06], [546238, 5.93586e+06], [546236, 5.93588e+06], [546232, 5.93589e+06], [546222, 5.93592e+06], [546210, 5.93594e+06], [546197, 5.93596e+06], [546184, 5.93599e+06], [546176, 5.936e+06], [546173, 5.93601e+06], [546173, 5.93603e+06], [546191, 5.93604e+06], [546219, 5.93605e+06], [546243, 5.93606e+06]] },
  { name: "The head of Schulau's harbor, filled in for a hotel", z: 3.6, ring: [[546140, 5936056], [546150, 5936020], [546165, 5935998], [546183, 5935998], [546180, 5936017], [546205, 5936032], [546232, 5936049], [546258, 5936058], [546258, 5936075], [546232, 5936088], [546212, 5936082], [546140, 5936076]] },
  { name: "The deck behind the hotel", z: 7.3, ring: [[546140, 5936076], [546212, 5936082], [546206, 5936112], [546168, 5936108], [546136, 5936092]] },
  { name: "The upper promenade on the east side, rebuilt until 2026", z: 5.4, ring: [[546281, 5936060], [546283, 5936034], [546287, 5936010], [546296, 5935986], [546312, 5935962], [546326, 5935935], [546333, 5935912], [546331, 5935880], [546345, 5935856], [546362, 5935862], [546362, 5935872], [546352, 5935892], [546345, 5935902], [546340, 5935922], [546328, 5935954], [546310, 5935980], [546298, 5936000], [546292, 5936030], [546288, 5936060]] },
  { name: "The new quay on the east side", z: 3, ring: [[546258, 5936058], [546266, 5936024], [546274, 5935998], [546287, 5935998], [546280, 5936024], [546270, 5936060]] },
  { name: "The passage of the Wedeler Au through its flood barrier, wide enough for the grid. A model covers its sides.", z: RIVER, ring: [[544721.5, 5936704], [544750, 5936691], [544783, 5936761], [544754, 5936774]] },
];
/** The height of a place that was rebuilt, or undefined. */
export const rebuiltAt = (e, n, places = REBUILT) => places.find(({ ring }) => inside([e, n], ring))?.z;

/** The bare ground of a box of [south, west, north, east]: the survey's own, which has the dikes and the steep bank of the Elbe that the world's heights blur away. Where a building is newer than the flight and stands higher or lower, the ground moves with it. */
export async function holsteinGround(box) {
  const list = JSON.parse((await getBytes(GROUND_LIST)).toString("utf8")), links = new Map(), squares = new Map(), floors = [];
  for (const f of list.features) { const link = f.properties.link_data, m = link.match(/_32_(\d+)_(\d+)_/); if (m) links.set(`${m[1]},${m[2]}`, link); }
  const wanted = squaresIn(box).filter(([x, y]) => links.has(`${x},${y}`));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let q; (q = wanted.pop()); ) squares.set(`${q[0]},${q[1]}`, readGround((await getBytes(links.get(`${q[0]},${q[1]}`))).toString("utf8"), ...q));
  }));
  if (!squares.size) return null;
  const add = (a, b, more) => { const [lon, lat] = fromUtm(a, b); floors.push([lat, lon, more]); };
  for (const [x, y] of squaresIn(box)) {
    const text = (await getBytes(fileOf(x, y), { tries: 2 }).catch((e) => { if (/answered 404/.test(e.message)) return ""; throw e; })).toString("utf8");
    for (const points of floorsIn(text)) { const more = newerBy(points, ([a, b, z]) => surveyedAt(squares, a, b, z)); for (const [a, b] of points) add(a, b, more); }
  }
  for (const [a, b, z] of LEVEL.flatMap(pointsOn)) add(a, b, z - (surveyedAt(squares, a, b, z) ?? z));
  const under = groundUnder(floors);
  return (lat, lon, world) => {
    const at = toUtm([lon, lat]), z = surveyedAt(squares, ...at, world);
    return rebuiltAt(...at) ?? (z === undefined ? undefined : z + (under(lat, lon, 0, z < SHORE) ?? 0));
  };
}

/** Marks which square meters of a color photo are treetops: green, dark, and rough all over. A lawn is smooth, and only the edge of a path or a house is rough, so the whole neighborhood has to be. `n` is the photo's width at half a meter to a pixel. */
export function treetopsIn(photo, n, channels = 3) {
  const w = n + 1, total = (value) => { const s = new Float64Array(w * w); for (let y = 0; y < n; y++) { let row = 0; for (let x = 0; x < n; x++) { row += value(y * n + x); s[(y + 1) * w + x + 1] = s[y * w + x + 1] + row; } } return s; };
  const around = (s, x, y, r) => { const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(n, x + r + 1), d = Math.min(n, y + r + 1); return (s[d * w + c] - s[b * w + c] - s[d * w + a] + s[b * w + a]) / ((c - a) * (d - b)); };
  const light = new Float32Array(n * n), green = new Float32Array(n * n), rough = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) { const [r, g, b] = [0, 1, 2].map((c) => photo[k * channels + c]); light[k] = (r + g + b) / 3; green[k] = g - (r + b) / 2; }
  const sum = total((k) => light[k]), square = total((k) => light[k] ** 2), greens = total((k) => green[k]), varied = (x, y, r) => Math.sqrt(Math.max(0, around(square, x, y, r) - around(sum, x, y, r) ** 2));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) rough[y * n + x] = varied(x, y, 1) > 8 ? 1 : 0;
  const roughs = total((k) => rough[k]), m = n >> 1, out = new Uint8Array(m * m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = x * 2, j = y * 2; if (around(greens, i, j, 4) > 5 && around(sum, i, j, 4) < 120 && around(roughs, i, j, 5) > 0.72 && varied(i, j, 4) > 15) out[y * m + x] = 1; }
  return out;
}

/** Whether a spot, in half meters from the center, is under a treetop, from the photos of September 2024 that also give roofs their colors. Null where there is no photo. They show single trees in streets and gardens, which the map doesn't have, so they count everywhere and not only in parks. */
export async function holsteinTrees([lat0, lon0], half) {
  const ky = 111320, kx = ky * Math.cos((lat0 * Math.PI) / 180), dLat = half / ky, dLon = half / kx, tiles = new Map();
  for (const [x, y] of squaresIn([lat0 - dLat, lon0 - dLon, lat0 + dLat, lon0 + dLon])) {
    // Only squares with buildings of the state's own have been asked for a photo already. The rest lie in the Elbe, in Hamburg or in Lower Saxony.
    const text = (await getBytes(fileOf(x, y), { tries: 2 }).catch(() => "")).toString("utf8");
    if (!text.includes("CityModel") || !readRoofs(text).some((q) => q.roof)) continue;
    const bytes = await getBytes(SQUARE(x, y), { timeout: 90_000 }).catch(() => null);
    if (!bytes) continue;
    const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width === 2000 && info.height === 2000) tiles.set(x * 10000 + y, treetopsIn(data, 2000, info.channels));
  }
  if (!tiles.size) return null;
  // Meters east and north from the center become UTM by a guess that is put right twice.
  const E0 = 500000 + (lon0 - 9) * kx, N0 = lat0 * 111200;
  let [e0, n0] = [E0, N0];
  for (let i = 0; i < 6; i++) { const [lon, lat] = fromUtm(e0, n0); e0 += (lon0 - lon) * kx; n0 += (lat0 - lat) * ky; }
  const seen = ([a, b]) => {
    let e = e0 + a / 2, n = n0 + b / 2;
    for (let i = 0; i < 2; i++) { const [lon, lat] = fromUtm(e, n); e += a / 2 - (lon - lon0) * kx; n += b / 2 - (lat - lat0) * ky; }
    const x = Math.floor(e / 1000), y = Math.floor(n / 1000), tile = tiles.get(x * 10000 + y);
    return tile ? tile[(999 - Math.floor(n - y * 1000)) * 1000 + Math.floor(e - x * 1000)] === 1 : null;
  };
  return Object.assign(seen, { everywhere: true });
}
