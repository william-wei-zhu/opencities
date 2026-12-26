import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { paintRoads, photoKey, PHOTOS, photosAt } from "../src/builder/ground.mjs";
import { joinNear, levelsOf, readFeature, readHeader, readPaths, toGrid, wallsOnly } from "../src/builder/nrw.mjs";

/** Writes one FlatBuffer table: its list of field positions, then the table, then what the fields point to. */
function table(fields) {
  const list = Buffer.alloc(4 + fields.length * 2), body = [Buffer.alloc(4)], tail = [];
  let at = 4;
  const later = [];
  fields.forEach((f, i) => {
    if (f === null) return;
    list.writeUInt16LE(at, 4 + i * 2);
    if (f.points) { later.push([at, f.points]); body.push(Buffer.alloc(4)); at += 4; } else { body.push(f); at += f.length; }
  });
  list.writeUInt16LE(list.length, 0);
  list.writeUInt16LE(at, 2);
  const out = Buffer.concat(body);
  out.writeInt32LE(list.length, 0);
  let end = at;
  for (const [from, { bytes, start }] of later) { out.writeUInt32LE(end + start - from, from); tail.push(bytes); end += bytes.length; }
  return { bytes: Buffer.concat([list, out, ...tail]), start: list.length };
}
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }, f64 = (n) => { const b = Buffer.alloc(8); b.writeDoubleLE(n); return b; };
const vector = (n, bytes) => ({ points: { bytes: Buffer.concat([u32(n), bytes]), start: 0 } });
const root = ({ bytes, start }) => Buffer.concat([u32(bytes.length + 4), u32(start + 4), bytes]);

test("a building gives its outer ring and its columns", () => {
  const corners = [8.1, 51.8, 8.2, 51.8, 8.2, 51.9, 8.1, 51.8], shape = table([null, vector(8, Buffer.concat(corners.map(f64)))]);
  const id = Buffer.from("DENW54"), values = Buffer.concat([Buffer.from([0, 0]), u32(6), id, Buffer.from([1, 0]), f64(4.61)]);
  const b = root(table([{ points: shape }, vector(values.length, values)]));
  const q = readFeature(b, 0, [{ name: "id_source", type: 11 }, { name: "height", type: 10 }]);
  assert.deepEqual(q, { ring: [[8.1, 51.8], [8.2, 51.8], [8.2, 51.9], [8.1, 51.8]], id_source: "DENW54", height: 4.61 });
});

test("the header says how many buildings there are and what is known of each", () => {
  const count = Buffer.alloc(8), text = (s) => vector(s.length, Buffer.from(s)), column = table([text("height"), Buffer.from([10])]);
  count.writeBigUInt64LE(43644887n);
  const columns = { bytes: Buffer.concat([u32(1), u32(4 + column.start), column.bytes]), start: 0 };
  const b = Buffer.concat([Buffer.alloc(8), root(table([null, null, null, null, null, null, null, { points: columns }, count, Buffer.from([16, 0])]))]);
  assert.deepEqual(readHeader(b), { count: 43644887, size: 16, columns: [{ name: "height", type: 10 }], end: b.length });
});

test("the index lists its root first and its leaves last", () => {
  assert.deepEqual(levelsOf(40, 16), [[4, 44], [1, 4], [0, 1]]);
  assert.deepEqual(levelsOf(1, 16), [[0, 1]]);
});

test("pieces that are close together are asked for at once", () => {
  assert.deepEqual(joinNear([[0, 10], [12, 20], [15, 18], [90, 95]], 5), [[0, 20], [90, 95]]);
});

test("the height of the walls never counts as the building's height", () => {
  assert.equal(wallsOnly({}, [], 4.6).eaves, 4.6);
  assert.equal(wallsOnly({}, [], 4.6).rise, undefined);
});

test("Oelde has the state's aerial photo, and a town in Bavaria has none", () => {
  assert.equal(photoKey("de", [51.8256, 8.1443]), "nrw");
  assert.equal(photosAt("de", [51.8256, 8.1443]), PHOTOS.nrw);
  assert.equal(photosAt("de", [48.68, 11.61]), null);
  // The newest version of the service wants the latitude first.
  assert.match(decodeURIComponent(PHOTOS.nrw.at([8.1, 51.8, 8.2, 51.9], 512)), /BBOX=51\.8,8\.1,51\.9,8\.2&WIDTH=512/);
});

test("roads are painted into a photo where they are, and nothing else changes", async () => {
  const size = 100, photo = await sharp({ create: { width: size, height: size, channels: 3, background: "#00ff00" } }).png().toBuffer();
  // 50 m to each side, so a pixel is a meter. The road is 10 m wide and runs north, 20 m east of the photo's middle.
  const { data } = await sharp(await paintRoads(photo, [[10, 440, -200, 440, 200]], { half: 50, middle: [200, 0], color: "#000000", strength: 0.5 })).raw().toBuffer({ resolveWithObject: true });
  const green = (x, y) => data[(y * size + x) * 3 + 1];
  assert.ok(Math.abs(green(70, 50) - 128) < 4 && Math.abs(green(70, 5) - 128) < 4);
  for (const [x, y] of [[50, 50], [62, 50], [78, 50], [5, 95]]) assert.equal(green(x, y), 255);
  // A road that lies outside leaves the photo as it is.
  assert.equal(await paintRoads(photo, [[10, 4000, 0, 4000, 100]], { half: 50 }), photo);
});

test("a spot in Oelde lies where the state's grid has it, and back", () => {
  const [east, north] = toGrid([8.145, 51.825]);
  assert.ok(Math.abs(east - 441075.6) < 1 && Math.abs(north - 5741920.1) < 1);
});

test("paths come from the land register, without the grass beside them", () => {
  const land = (id, points, more = "") => `<wfs:member><Nutzung gml:id="${id}"><oid>${id}</oid><geometrie><gml:MultiSurface srsName="urn:ogc:def:crs:EPSG::25832"><gml:surfaceMember><gml:Polygon gml:id="p"><gml:exterior><gml:LinearRing><gml:posList>${points}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></gml:surfaceMember></gml:MultiSurface></geometrie><nutzart>Weg</nutzart>${more}</Nutzung></wfs:member>`;
  const found = readPaths(`<wfs:FeatureCollection>${land("A", "441017.528 5742046.074 441017.819 5742037.103 441018.215 5742024.875 441017.528 5742046.074")}${land("B", "441032 5741971 441048 5741972 441055 5741972 441032 5741971", "<bez>Begleitfläche Weg</bez>")}</wfs:FeatureCollection>`);
  assert.deepEqual([...found.keys()], ["A 0"]);
  const [[[lon, lat], ...rest]] = found.get("A 0");
  assert.equal(rest.length, 3);
  assert.ok(Math.abs(lon - 8.14414) < 1e-4 && Math.abs(lat - 51.82612) < 1e-4);
});

test("a path is painted as an area, and a road goes over it", async () => {
  const size = 100, photo = await sharp({ create: { width: size, height: size, channels: 3, background: "#000000" } }).png().toBuffer();
  const { data } = await sharp(await paintRoads(photo, [[10, 0, -200, 0, 200]], { half: 50, color: "#00ff00", strength: 1, paths: [[[-60, -20, 60, -20, 60, 20, -60, 20]]], pathColor: "#ff0000", pathStrength: 1 })).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => [...data.subarray((y * size + x) * 3, (y * size + x) * 3 + 3)];
  assert.deepEqual([at(25, 50), at(50, 50), at(25, 30)], [[255, 0, 0], [0, 255, 0], [0, 0, 0]]);
});
