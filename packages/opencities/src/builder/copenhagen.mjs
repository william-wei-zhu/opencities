// Roofs, bare ground and roof colors of Copenhagen and Frederiksberg, measured from Denmark's national laser scan and aerial photos, which anyone may use under CC BY 4.0.
// The country's own files need an account, so this reads them from the open Copenhagen Twin (https://github.com/martincollignon/copenhagen-twin), which fitted flat roof planes to the scan with roofer.
import { gunzipSync } from "node:zlib";
import { fromMercator, METERS, project } from "./geo.mjs";
import { cells } from "./measure.mjs";
import { getBytes, getJson } from "./net.mjs";
import { EMPTY, fitRoofs } from "./prague.mjs";

/** Both municipalities, [south, west, north, east]. Around them, the map's own heights are used. */
export const COPENHAGEN = [55.6, 12.44, 55.74, 12.74];
export const KDS = { name: "Klimadatastyrelsen, Danmarks Højdemodel and Skråfoto, and GeoDanmark, by way of Copenhagen Twin, edited by OpenCities", license: "CC BY 4.0", url: "https://www.dmikg.dk/om-dmi-kort-og-grunddata/vilkaar-og-priser" };
const FILES = "https://pub-d3c994d177d048d5b64ecfc3df496b48.r2.dev", SIDE = 500;
// The twin counts meters east and south from this corner of Denmark's grid (EPSG:25832), and up from this height above the sea.
const EAST = 723900, NORTH = 6176500, SEA = 6.84;

/** From the twin's own meters to [longitude, latitude]. */
export const fromTwin = (x, z) => fromMercator(x + EAST - 500000, NORTH - z, 9, 0.9996);

/** Back from latitude and longitude to the twin's meters, by stepping closer until it fits. */
export function toTwin(lat, lon) {
  let x = 0, z = 0;
  for (let i = 0; i < 6; i++) { const [a, b] = fromTwin(x, z); x += (lon - a) * METERS * Math.cos((lat * Math.PI) / 180); z -= (lat - b) * METERS; }
  return [x, z];
}

/** The files inside one of the twin's packs, by name. */
export function unpack(bytes) {
  if (bytes.toString("latin1", 0, 8) !== "CPHPACK1") throw new Error("Copenhagen's file came back in another form");
  const { entries } = JSON.parse(bytes.toString("utf8", 12, 12 + bytes.readUInt32LE(8)));
  return new Map(entries.map((e) => [e.name, () => { const piece = bytes.subarray(e.offset, e.offset + e.length), raw = e.enc === "gzip" ? gunzipSync(piece) : piece; return e.type === "json" ? JSON.parse(raw.toString("utf8")) : raw; }]));
}

/** The roof of one building: triangles of [x, height, z] corners in the twin's meters. Walls are left out. */
export function roofOf(bin, offset) {
  const x0 = bin.readFloatLE(offset), z0 = bin.readFloatLE(offset + 8), corners = bin.readUInt16LE(offset + 12), faces = bin.readUInt16LE(offset + 14), at = offset + 18, idx = at + corners * 6, kind = idx + faces * 6, out = [];
  const corner = (i) => [x0 + bin.readInt16LE(at + i * 6) / 100, bin.readInt16LE(at + i * 6 + 2) / 100, z0 + bin.readInt16LE(at + i * 6 + 4) / 100];
  for (let f = 0; f < faces; f++) if (bin[kind + f] === 0) out.push([0, 1, 2].map((k) => corner(bin.readUInt16LE(idx + (f * 3 + k) * 2))));
  return out;
}

/** Goes through the 500 m squares that touch a box, a few files at a time. Each file holds four squares, and is read only once. */
async function squares([s, w, n, e], on) {
  const { tiles } = await getJson(`${FILES}/manifest.json`, { maxAge: 7 * 24 * 3600 * 1000 }), files = new Map();
  for (const [id, [file]] of Object.entries(tiles)) {
    const [i, j] = id.split("_").map(Number), x = i * SIDE - EAST, z = NORTH - (j + 1) * SIDE, [[a, d], [b, c]] = [fromTwin(x, z), fromTwin(x + SIDE, z + SIDE)];
    if (a < e && b > w && c < n && d > s) (files.get(file) ?? files.set(file, []).get(file)).push(id);
  }
  const jobs = [...files];
  await Promise.all([0, 1, 2, 3].map(async () => { for (let job; (job = jobs.pop()); ) { const inside = unpack(await getBytes(`${FILES}/${job[0]}`)); for (const id of job[1]) on((layer) => inside.get(`${id}/${layer}`)?.()); } }));
}

/** The bare ground in meters above the sea, every 2 m. Nothing outside the two municipalities, where the world's heights are used. */
export async function copenhagenGround(box, say = () => {}) {
  say("Reading bare ground from Denmark's laser scan...");
  const known = new Map();
  await squares(box, (read) => { const c = read("terrain")?.chunk; if (c) known.set(`${c.x0 / SIDE},${c.z0 / SIDE}`, { ...c, up: Buffer.from(c.data, "base64") }); });
  return (lat, lon) => {
    const [x, z] = toTwin(lat, lon), c = known.get(`${Math.floor(x / SIDE)},${Math.floor(z / SIDE)}`);
    if (!c) return undefined;
    const i = Math.min(c.w - 1, Math.floor((x - c.x0) / c.cell)), j = Math.min(c.h - 1, Math.floor((z - c.z0) / c.cell));
    return Math.max(0, c.up.readInt16LE((j * c.w + i) * 2) / 100 + SEA);
  };
}

/** Fills the spots of a triangle of [east, north, height] corners, in half meters and decimeters, with the height at each. */
function fill(tri, half, n, up) {
  const [[ax, ay, ah], [bx, by, bh], [cx, cy, ch]] = tri, all = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(all) < 1e-6) return;
  cells(tri, half, n, (k, c, r) => {
    const x = (c + 0.5 - half) * 2, y = (half - r - 0.5) * 2, u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / all, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / all;
    up[k] = Math.max(up[k], Math.round(u * ah + v * bh + (1 - u - v) * ch));
  });
}

/** Gives every building the roof that the scan measured. Buildings from after the flight in 2019, and those it hardly saw, keep what the map says. */
export async function copenhagenRoofs(buildings, box, { center, drawn = [], say = () => {} } = {}) {
  say("Reading roofs measured from Denmark's laser scan...");
  const half = Math.ceil(((box[2] - box[0]) * METERS) / 2), n = half * 2, { to } = project(center), up = new Int16Array(n * n).fill(EMPTY), photo = new Uint8Array(n * n * 3);
  const spot = (x, z) => { const [lon, lat] = fromTwin(x, z); return to({ lat, lon }); };
  await squares(box, (read) => {
    const list = read("buildings")?.buildings, roofs = read("lod2")?.buildings, bin = read("lod2.bin"), looks = read("appearance")?.buildings;
    if (!list || !roofs || !bin) return;
    for (const b of list) {
      const roof = roofs[b.id];
      if (!(roof?.conf === "measured" && roof.offset >= 0)) continue;
      const tone = looks?.[b.id]?.roof?.tone?.map((v) => Math.max(1, Math.round(v * 255)));
      for (const t of roofOf(bin, roof.offset)) {
        const tri = t.map(([x, y, z]) => [...spot(x, z), (y - b.ground) * 10]);
        fill(tri, half, n, up);
        if (tone) cells(tri, half, n, (k) => photo.set(tone, k * 3));
      }
    }
  });
  return fitRoofs(buildings, { up, n, half, photo }, { center, drawn, say });
}
