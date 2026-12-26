import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { photoKey, photosAt } from "../src/builder/ground.mjs";
import { SAO_PAULO_PHOTO, sampleCity, sensorShift, utm23 } from "../src/builder/sao-paulo.mjs";

test("São Paulo reads the CBERS pass without changing Rio or the rest of Brazil", () => {
  assert.equal(photosAt("br", [-23.557, -46.648]), SAO_PAULO_PHOTO);
  assert.equal(photoKey("br", [-22.94, -43.2]), "br");
  assert.equal(photosAt("br", [-23.95, -46.33]), null);
});

test("UTM zone 23S matches independent EPSG:32723 checks to a few centimeters", () => {
  for (const [lon, lat, east, north] of [
    [-46.648, -23.557, 331795.469, 7393851.341],
    [-46.635318, -23.535098, 333062.448, 7396291.561],
    [-46.6615, -23.58425, 330452.319, 7390817.774],
  ]) {
    const [x, y] = utm23(lon, lat);
    assert.ok(Math.hypot(x - east, y - north) < 0.03);
  }
  // The pass places downtown features east and north of their mapped positions.
  const [x, y] = sensorShift(-46.648, -23.557);
  assert.ok(x > 3 && x < 4 && y < -5 && y > -6);
});

test("crossing a CBERS tile edge reads the four neighbors and keeps north up", async () => {
  const seen = [];
  const tile = async (x, y) => { seen.push([x, y]); return Buffer.alloc(512 * 512 * 3, 50 + 40 * x + 80 * y); };
  const pixel = (lon, lat) => [lon + 511.5, 511.5 - lat];
  const photo = await sampleCity({ pixel, tile }, [-4, -4, 4, 4], 16);
  assert.deepEqual(seen, [[0, 0], [1, 0], [0, 1], [1, 1]]);
  const b = await sharp(photo).raw().toBuffer(), g = (x, y) => b[(y * 16 + x) * 3 + 1];
  assert.ok(g(0, 0) < g(15, 0) && g(15, 0) < g(0, 15) && g(0, 15) < g(15, 15));
  assert.ok(g(0, 0) < g(7, 0) && g(7, 0) < g(8, 0) && g(8, 0) < g(15, 0));
});
