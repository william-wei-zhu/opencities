// Roofs, bare ground and roof colors of Copenhagen, straight from Denmark's national height model (Danmarks Højdemodel, DHM) and the yearly aerial photo, both CC BY 4.0.
// The bare ground needs no account. Roofs and the photo need a free key, and HOW below says how to get one. Only a rebuild asks for them: the finished map holds everything it needs.
import sharp from "sharp";
import { area, fromMercator, METERS, project, tidy } from "./geo.mjs";
import { cells } from "./measure.mjs";
import { getBytes } from "./net.mjs";
import { scannedGround } from "./portugal.mjs";
import { EMPTY, fitRoofs } from "./prague.mjs";

/** The city and what lies around it, [south, west, north, east]. The same services cover all of Denmark, so another Danish city only needs its own box. */
export const COPENHAGEN = [55.6, 12.44, 55.76, 12.74];
const TERMS = { license: "CC BY 4.0", url: "https://www.dmikg.dk/om-dmi-kort-og-grunddata/vilkaar-og-priser" };
export const DHM = { ...TERMS, name: "Klimadatastyrelsen, Danmarks Højdemodel (DHM/Overflade), and GeoDanmark spring orthophoto, edited by OpenCities" };
export const DHM_GROUND = { ...TERMS, name: "Klimadatastyrelsen, Danmarks Højdemodel (DHM/Terræn), through Mapterhorn" };

const HOW = `Copenhagen's roofs come from Denmark's height model, which needs a free key:
  1. On https://portal.datafordeler.dk, choose to sign in with an email address, then "Opret Bruger" (create user), and confirm the email. No Danish ID is needed.
  2. Create an "IT-system" there. Under it, find "API-Keys" and choose "Opret". Copy the key at once, because it is shown only once. It lasts two years, and a new one can take a few minutes to work.
  3. Run this again with the key in front: DATAFORDELER_KEY=your-key npm run new -- ...
The key stays on your computer. Never put it in a file you share.`;
const keyOf = () => { const key = process.env.DATAFORDELER_KEY; if (!key) throw new Error(HOW); return encodeURIComponent(key); };

const TILE = 1024, box25832 = (e, n) => `${e},${n - TILE},${e + TILE},${n}`;
const surfaceAt = (e, n) => `https://wcs.datafordeler.dk/DHMNedboer/dhm_wcs/1.0.0/WCS?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&COVERAGE=dhm_overflade&FORMAT=GTiff&CRS=EPSG:25832&BBOX=${box25832(e, n)}&WIDTH=${TILE}&HEIGHT=${TILE}&apikey=${keyOf()}`;
const photoAt = (e, n) => `https://wms.datafordeler.dk/GeoDanmarkOrto/orto_foraar/1.0.0/WMS?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=orto_foraar&STYLES=&CRS=EPSG:25832&BBOX=${box25832(e, n)}&WIDTH=${TILE}&HEIGHT=${TILE}&FORMAT=image/jpeg&apikey=${keyOf()}`;

/** The spring photo is cooler and brighter than the one paintOf was made for, so half the clay roofs read as gray. This was tuned until clay and slate came out as measured on 3,978 roofs. */
const CAST = [0.9, 0.86, 0.83];

/** From Denmark's grid (EPSG:25832), in meters, to [longitude, latitude]. */
export const fromGrid = (east, north) => fromMercator(east - 500000, north, 9, 0.9996);

/** Back from latitude and longitude to Denmark's grid, by stepping closer until it fits. */
export function toGrid(lat, lon) {
  let e = 725000, n = 6175000;
  for (let i = 0; i < 6; i++) { const [a, b] = fromGrid(e, n); e += (lon - a) * METERS * Math.cos((lat * Math.PI) / 180); n += (lat - b) * METERS; }
  return [e, n];
}

/** The old center and its quays, in meters above the sea. Ground this low is drawn level, canals and all, so the water's edge follows the map's own line. Sloped on a 32 m grid, the banks came out ragged. The hills rise from here. */
export const QUAY = 5;
export const levelQuays = (known) => (lat, lon) => Math.max(QUAY, known(lat, lon) ?? QUAY);

/** The bare ground in meters above the sea, without an account, from the copy that Mapterhorn shares. */
export const copenhagenGround = async (box, say) => levelQuays(await scannedGround(box, say, "Denmark"));

/** Where each 1 m square of the map lies in one tile of Denmark's grid: calls `on` with the square's place in the map and in the tile. A tile is so small that the turn between the two grids is the same all over it. */
export function eachIn([east, north], center, half, on, tile = TILE) {
  const { from } = project(center), n = half * 2, kx = METERS * Math.cos((center[0] * Math.PI) / 180);
  const spot = (e, m) => { const [lon, lat] = fromGrid(e, m); return [(lon - center[1]) * kx + half, half - (lat - center[0]) * METERS]; };
  const corners = [[0, 0], [tile, 0], [0, tile], [tile, tile]].map(([x, y]) => spot(east + x, north - y)), [xs, ys] = [0, 1].map((k) => corners.map((q) => q[k]));
  const c0 = Math.max(0, Math.floor(Math.min(...xs))), c1 = Math.min(n - 1, Math.ceil(Math.max(...xs))), r0 = Math.max(0, Math.floor(Math.min(...ys))), r1 = Math.min(n - 1, Math.ceil(Math.max(...ys)));
  if (c0 > c1 || r0 > r1) return;
  const grid = (c, r) => { const { lat, lon } = from([(c - half) * 2, (half - r) * 2]); return toGrid(lat, lon); };
  const far = 1000, [e0, n0] = grid(c0, r0), [ex, nx] = grid(c0 + far, r0).map((v, i) => (v - [e0, n0][i]) / far), [ey, ny] = grid(c0, r0 + far).map((v, i) => (v - [e0, n0][i]) / far);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const u = c - c0 + 0.5, v = r - r0 + 0.5, x = Math.floor(e0 + ex * u + ey * v - east), y = Math.floor(north - (n0 + nx * u + ny * v));
    if (x >= 0 && y >= 0 && x < tile && y < tile) on(r * n + c, y * tile + x);
  }
}

/** Blanks the spots of small sheds that a tree hides, because the height model has treetops as well as roofs. Leaves are rough in every direction, while a roof bends only across its ridge. A large building is never mostly tree. */
export function dropTrees(buildings, { up, n, half }, center) {
  const { to } = project(center), bend = (k, d) => Math.abs(up[k - d] + up[k + d] - 2 * up[k]), middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  let hidden = 0;
  for (const b of buildings) {
    const ring = b.geometry && tidy(b.geometry.filter(Boolean).map(to));
    if (!ring || area(ring) > 100) continue;
    const mine = new Set();
    cells(ring, half, n, (k) => mine.add(k));
    const all = [...mine].filter((k) => k > n && k < n * (n - 1)), core = all.filter((k) => [1, -1, n, -n].every((d) => mine.has(k + d))), use = core.length >= 4 ? core : all;
    if (!use.length || middle(use.map((k) => up[k])) < 50 || middle(use.map((k) => Math.min(bend(k, 1), bend(k, n)))) < 8) continue;
    for (const k of mine) up[k] = EMPTY;
    hidden++;
  }
  return hidden;
}

/** Gives every building the roof that the height model measured: the surface, less the bare ground under it. */
export async function copenhagenRoofs(buildings, box, { center, drawn = [], say = () => {} } = {}) {
  keyOf();
  const half = Math.ceil(((box[2] - box[0]) * METERS) / 2), n = half * 2, up = new Int16Array(n * n).fill(EMPTY), photo = new Uint8Array(n * n * 3), { from } = project(center);
  const bare = await scannedGround(box, say, "Denmark"), STEP = 8, wide = Math.ceil(n / STEP) + 1, floor = new Float32Array(wide * wide);
  for (let r = 0; r < wide; r++) for (let c = 0; c < wide; c++) { const { lat, lon } = from([(c * STEP - half) * 2, (half - r * STEP) * 2]); floor[r * wide + c] = bare(lat, lon) ?? 0; }
  const ground = (k) => { const x = (k % n) / STEP, y = Math.floor(k / n) / STEP, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = j * wide + i; return (floor[at] * (1 - u) + floor[at + 1] * u) * (1 - v) + (floor[at + wide] * (1 - u) + floor[at + wide + 1] * u) * v; };
  const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const { lat, lon } = from([x * half * 2, y * half * 2]); return toGrid(lat, lon); }), [es, ns] = [0, 1].map((k) => edge.map((q) => q[k])), down = (v) => Math.floor(v / TILE) * TILE, jobs = [];
  for (let e = down(Math.min(...es)); e < Math.max(...es); e += TILE) for (let m = down(Math.min(...ns)) + TILE; m - TILE < Math.max(...ns); m += TILE) jobs.push([e, m]);
  say(`Reading ${jobs.length} squares of roofs and photo from Denmark's height model. The first time takes about 10 minutes...`);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job; (job = jobs.pop()); ) {
      const [seen, sky] = [await sharp(await getBytes(surfaceAt(...job))).toColourspace("b-w").raw({ depth: "float" }).toBuffer({ resolveWithObject: true }), await sharp(await getBytes(photoAt(...job))).removeAlpha().raw().toBuffer({ resolveWithObject: true })];
      if ([seen, sky].some(({ info }) => info.width !== TILE || info.height !== TILE) || seen.info.channels !== 1 || sky.info.channels !== 3) throw new Error("Denmark's height model came back in another form.");
      const read = new DataView(seen.data.buffer, seen.data.byteOffset, seen.data.length);
      eachIn(job, center, half, (k, t) => {
        const v = read.getFloat32(t * 4, true);
        if (v > -50 && v < 400) up[k] = Math.round((v - ground(k)) * 10);
        for (let i = 0; i < 3; i++) photo[k * 3 + i] = sky.data[t * 3 + i] * CAST[i];
      });
    }
  }));
  say(`${dropTrees(buildings, { up, n, half }, center)} sheds under trees keep the height the map has.`);
  return fitRoofs(buildings, { up, n, half, photo }, { center, drawn, say });
}
