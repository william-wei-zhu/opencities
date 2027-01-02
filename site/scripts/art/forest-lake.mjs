// Run after "npm run new", before drawing the lake structures and shopping centre.
import { readFileSync, writeFileSync } from "node:fs";
import { readHeights } from "../../../packages/opencities/src/builder/australia.mjs";
import { finerGround } from "../../../packages/opencities/src/builder/finer.mjs";
import { area, inside, insideOf, project } from "../../../packages/opencities/src/builder/geo.mjs";
import { getBytes } from "../../../packages/opencities/src/builder/net.mjs";
import { numbersOf } from "../../../packages/opencities/src/engine/squares.ts";

const folder = new URL("../../../places/au/forest-lake/", import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, folder), "utf8"));
const place = read("place.json");
const scene = read("scene.json");
const plan = project(place.center);
const ring = flat => Array.from({ length: flat.length / 2 }, (_, i) => flat.slice(2 * i, 2 * i + 2));

// The campus boundaries have OSM names but no mapped buildings. Attach each
// relation to one existing Microsoft outline entirely within that campus.
function buildingAt(lat, lon) {
  const spot = plan.exact({ lat, lon });
  return scene.buildings.findIndex(([, , ...outline]) => inside(spot, ring(outline)));
}
function campus(id, lat, lon) {
  const row = scene.buildings[buildingAt(lat, lon)];
  if (!row || (row[0] && row[0] !== id)) throw new Error("Check the campus footprint for " + id);
  row[0] = id;
}
campus("r1783407", -27.623793, 152.972828);
campus("r1783408", -27.621913, 152.971911);

// Microsoft picked up the shade sails as a solid building. Leave the lawn
// under them open and preserve the original numbers of the other buildings.
const sails = buildingAt(-27.620144, 152.966413);
if (sails >= 0) {
  const [id, , ...outline] = scene.buildings[sails];
  if (id || Math.abs(area(ring(outline)) - 451) > 25) throw new Error("Recheck the shade sails at the stage");
  const numbers = numbersOf(scene.buildings.length, scene.gone);
  scene.gone = [...(scene.gone ?? []), numbers[sails]].sort((a, b) => a - b);
  scene.buildings.splice(sails, 1);
  place.counts.drawn--;
  place.counts.recorded--;
}

// Geoscience Australia 5 m LiDAR-derived DEM, CC BY 4.0. Sample a small
// window in its native CRS. Keep the actual banks and both wooded islands.
const url = "https://services.ga.gov.au/gis/services/DEM_LiDAR_5m_2025/MapServer/WCSServer?service=WCS&version=1.0.0&request=GetCoverage&coverage=1&CRS=EPSG:4283&bbox=152.959,-27.629,152.971,-27.617&width=240&height=268&format=GeoTIFF";
const { width, height, up } = readHeights(await getBytes(url));
function elevation({ lat, lon }) {
  const x = (lon - 152.959) * width / 0.012 - 0.5;
  const y = (-27.617 - lat) * height / 0.012 - 0.5;
  const i = Math.floor(x), j = Math.floor(y);
  if (i < 0 || j < 0 || i + 1 >= width || j + 1 >= height) return;
  const sample = row => up[row * width + i] * (1 - (x - i)) + up[row * width + i + 1] * (x - i);
  const value = sample(j) * (1 - (y - j)) + sample(j + 1) * (y - j);
  return Number.isFinite(value) ? value : undefined;
}

const basin = scene.water.map(ring).find(r => inside(plan.to({ lat: -27.622, lon: 152.965 }), r));
const inBasin = insideOf(basin);
const islands = scene.islands.map(flat => insideOf(ring(flat)));
// The open water is level at 36.5 m AHD. The smaller upstream
// wetlands south of the lake follow their own ground heights.
const level = Math.round(elevation({ lat: -27.622, lon: 152.965 }) * 10) / 10;
const lake = [-27.62281, 152.96482, 400];
scene.hills = await finerGround(scene.hills, place.center, [lake], async ([lat, lon]) => {
  const [east, north] = plan.exact({ lat, lon });
  return (x, y) => {
    const point = [east + x * 2, north + y * 2];
    if (inBasin(point) && !islands.some(holds => holds(point))) return level;
    return elevation(plan.from(point));
  };
}, { rough: 0 });

writeFileSync(new URL("scene.json", folder), JSON.stringify(scene));
writeFileSync(new URL("place.json", folder), JSON.stringify(place, null, 2) + "\n");
console.log(`Lake level ${level} m, ${scene.hills.fine.squares.length} fine terrain squares.`);
