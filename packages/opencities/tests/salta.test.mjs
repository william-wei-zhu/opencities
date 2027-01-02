import assert from "node:assert/strict";
import { test } from "node:test";
import { afloat, leveled } from "../src/builder/cities/ar-salta.mjs";

const K = 111320, meters = (lat0, lon0) => (lat, lon) => [(lon - lon0) * K * Math.cos((lat0 * Math.PI) / 180), (lat - lat0) * K];

test("false hills under two wide roofs go, and the slope of the land stays", () => {
  for (const [lat0, lon0] of [[-24.824537, -65.425967], [-24.828963, -65.434534]]) {
    // The land falls 2 m in 100 m to the east, and the world's heights put 7 m more under the roof.
    const at = meters(lat0, lon0), land = (lat, lon) => 1170 - at(lat, lon)[0] * 0.02, hill = (lat, lon) => land(lat, lon) + (Math.hypot(...at(lat, lon)) < 60 ? 7 : 0), now = leveled(hill);
    for (const [dx, dy] of [[0, 0], [-40, 0], [40, 0], [0, 45], [25, -40]]) { const p = [lat0 + dy / K, lon0 + dx / (K * Math.cos((lat0 * Math.PI) / 180))]; assert.ok(Math.abs(now(...p) - land(...p)) < 0.3, `${lat0}: ${dx}, ${dy}`); }
    const far = [lat0 + 400 / K, lon0];
    assert.equal(now(...far), hill(...far));
  }
});

test("ground that is lower than the land around a roof is never raised", () => {
  const [lat0, lon0] = [-24.824537, -65.425967], dip = (lat, lon) => (Math.hypot(...meters(lat0, lon0)(lat, lon)) < 40 ? 1160 : 1170);
  assert.equal(leveled(dip)(lat0, lon0), 1160);
  assert.equal(leveled(() => null)(lat0, lon0), null);
});

/** Land that rises 20 m in 100 m to the east, and the spots along it. */
const hillside = (lat0, lon0) => { const at = meters(lat0, lon0), kx = K * Math.cos((lat0 * Math.PI) / 180); return [(lat, lon) => 1250 + at(lat, lon)[0] * 0.2, (x) => [lat0, lon0 + x / kx]]; };

test("a steep hillside is cut to the middle height under a row of houses, and the land below and behind stays", () => {
  const [slope, east] = hillside(-24.798789, -65.392614), now = leveled(slope);
  assert.ok(Math.abs(now(...east(30)) - 1250) < 0.5, `${now(...east(30))}`);
  for (const x of [-30, 140]) assert.equal(now(...east(x)), slope(...east(x)));
});

test("a wide, low building on a hillside stands on one level platform, and the land of the neighbor 90 m to the west moves less than 2 m", () => {
  const [slope, east] = hillside(-24.765426, -65.389224), now = leveled(slope);
  for (const x of [-55, -40, 0, 40, 55]) assert.ok(Math.abs(now(...east(x)) - 1250) < 0.5, `${x}: ${now(...east(x))}`);
  for (const x of [-100, 100]) assert.equal(now(...east(x)), slope(...east(x)));
  assert.ok(Math.abs(now(...east(-90)) - slope(...east(-90))) < 2, `${now(...east(-90))}`);
});

test("a sports ground on a slope is level from one stand to the other", () => {
  const [slope, east] = hillside(-24.791428, -65.454664), now = leveled(slope);
  for (const x of [-47, 0, 47]) assert.ok(Math.abs(now(...east(x)) - 1250) < 0.5, `${x}: ${now(...east(x))}`);
  for (const x of [-105, 105]) assert.equal(now(...east(x)), slope(...east(x)));
});

test("shapes that a satellite saw in basins and a pond are no houses", () => {
  // Their real outlines, because one corner decides, not the middle.
  const SEEN = [
    [[-24.846771, -65.378715], [-24.846775, -65.378666], [-24.846483, -65.378626], [-24.846479, -65.378675]],
    [[-24.846824, -65.378181], [-24.846833, -65.378131], [-24.846542, -65.378092], [-24.846537, -65.378136]],
    [[-24.846789, -65.378344], [-24.846793, -65.378294], [-24.846528, -65.378255], [-24.846524, -65.378304]],
    [[-24.846842, -65.377874], [-24.846847, -65.377824], [-24.846582, -65.377785], [-24.846573, -65.377834]],
    [[-24.847004, -65.377275], [-24.847022, -65.377176], [-24.846941, -65.377132], [-24.846892, -65.377246]],
    [[-24.713529, -65.34882], [-24.713488, -65.34881], [-24.713434, -65.349152], [-24.713475, -65.349157]],
  ];
  const house = (spots) => ({ ring: spots.map(([lat, lon]) => [lon, lat]) });
  for (const spots of SEEN) assert.ok(afloat(house(spots)), `${spots[0]}`);
  assert.ok(!afloat(house([[-24.7893, -65.4103], [-24.7893, -65.4102], [-24.7892, -65.4102]])));
});
