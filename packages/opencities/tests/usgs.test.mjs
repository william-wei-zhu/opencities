import assert from "node:assert/strict";
import { test } from "node:test";
import proj4 from "proj4";
import { METERS } from "../src/builder/geo.mjs";
import { covered, filesNear, newerThan, placer, unitUp } from "../src/builder/usgs.mjs";

const UTM = 'PROJCS["NAD83(2011) / UTM zone 11N",GEOGCS["NAD83(2011)",DATUM["NAD83_National_Spatial_Reference_System_2011",SPHEROID["GRS 1980",6378137,298.257222101]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["latitude_of_origin",0],PARAMETER["central_meridian",-117],PARAMETER["scale_factor",0.9996],PARAMETER["false_easting",500000],PARAMETER["false_northing",0],UNIT["metre",1]]';
const center = [32.71, -117.16], file = { url: "a.laz", size: 1, box: [484_000, 3_619_000, 485_000, 3_620_000] };

test("a newer scan is taken only when the store has none as new", () => {
  const index = [{ name: "XX_Town_1_D24", project: "XX_Town_D24", year: 2024 }, { name: "XX_Town_2014", project: "XX_Town_2014", year: 2014 }];
  assert.equal(newerThan([{ name: "USGS_LPC_XX_Town_2014_LAS_2025", year: 2025 }], index), index[0]);
  assert.equal(newerThan([], index), index[0]);
  assert.equal(newerThan([{ name: "XX_Town_1_D24", year: 2024 }], index), null);
  assert.equal(newerThan([{ name: "XX_Other_2024", year: 2024 }], index), null);
  assert.equal(newerThan([{ name: "XX_Other_2024", year: 2024 }], []), null);
});
test("a point in a file lands where the map expects it", () => {
  const [near] = filesNear([file], UTM, center, 1000), [x, y] = placer(near)(...proj4("WGS84", UTM, [-117.163, 32.715]));
  assert.ok(Math.hypot(x + 0.003 * METERS * Math.cos((center[0] * Math.PI) / 180), y - 0.005 * METERS) < 0.05, `${x} ${y}`);
});
test("only files that touch the map are read", () => {
  const far = { ...file, url: "b.laz", box: [494_000, 3_619_000, 495_000, 3_620_000] }, empty = { ...file, url: "c.laz", box: [0, 0, 0, 0] };
  assert.deepEqual(filesNear([file, far, empty], UTM, center, 1000).map((f) => f.url), ["a.laz"]);
});
test("a scan of half the map covers half of it", () => {
  const corners = [[-100, -100], [0, -100], [-100, 100], [0, 100]];
  assert.equal(covered([{ corners }], 100), 0.5);
  assert.equal(covered([], 100), 0);
});
test("heights in feet are found, whatever the map itself counts in", () => {
  assert.equal(unitUp(`COMPD_CS["both",${UTM},VERT_CS["NAVD88 height (ftUS)",VERT_DATUM["NAVD88",2005],UNIT["US survey foot",0.3048006096012192],AXIS["Up",UP]]]`), 0.3048006096012192);
  assert.equal(unitUp(UTM), null);
});
