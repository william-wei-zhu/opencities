// The lanes of Jiufen. Its old streets are steps and footways a few meters wide, which no open photo shows, so they are painted into the satellite's.
import sharp from "sharp";
import { METERS } from "./geo.mjs";
import { overpass } from "./net.mjs";

/** How wide each kind of way is drawn, in meters. OpenStreetMap has no widths here, so these are typical. */
const WIDE = { steps: 2.6, footway: 2, path: 1.4, pedestrian: 5, service: 3.6 };

/** Every lane, path and flight of steps within `half` meters of a center, to each side, as rings of points in half meters east and north of it. */
export async function jiufenLanes([lat, lon], half) {
  const kx = METERS * Math.cos((lat * Math.PI) / 180), box = [lat - half / METERS, lon - half / kx, lat + half / METERS, lon + half / kx].map((v) => v.toFixed(5));
  const ways = await overpass(`[out:json][timeout:180];way["highway"~"^(${Object.keys(WIDE).join("|")})$"](${box.join(",")});out body geom;`);
  return ways.filter((w) => WIDE[w.tags?.highway] && !w.tags.tunnel && w.tags.indoor !== "yes" && w.tags.area !== "yes").flatMap((w) => {
    const l = (w.geometry ?? []).filter(Boolean).map((q) => [(q.lon - lon) * kx * 2, (q.lat - lat) * METERS * 2]).filter((q, i, all) => !i || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) > 0.2);
    if (l.length < 2) return [];
    // Half the width to each side, in half meters, is the width itself.
    const side = (k) => l.map(([x, y], i) => { const [a, b] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, wide = WIDE[w.tags.highway] * k; return [x - ((b[1] - a[1]) / long) * wide, y + ((b[0] - a[0]) / long) * wide]; });
    return [[[...side(1), ...side(-1).reverse()].flat().map((v) => Math.round(v * 10) / 10)]];
  });
}

/** Metal roofs shine so brightly in the satellite photo that they turn into spots of yellow and cyan, many times larger than a house, with a black rim. This dims them, takes most of their color and lifts the rim. The rest of the photo stays as it is. */
export async function softRoofs(photo, { from = 125, keep = 0.3, floor = 42 } = {}) {
  const { data, info } = await sharp(photo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) {
    const top = Math.max(data[i], data[i + 1], data[i + 2]), mean = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (top > from) { const k = (from + (top - from) * keep) / top, gray = Math.min(0.8, (top - from) / 60); for (let c = 0; c < 3; c++) data[i + c] = (data[i + c] + (mean - data[i + c]) * gray) * k; }
    else if (top < floor && top > 0) for (let c = 0; c < 3; c++) data[i + c] += (floor - top) * 0.7;
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png({ compressionLevel: 1 }).toBuffer();
}
