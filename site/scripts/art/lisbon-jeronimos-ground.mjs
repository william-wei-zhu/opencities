// The ground around Lisbon's Jerónimos Monastery as the national laser scan measured it. The world's heights drew a slope there, up to about 11 m too high, under a front that really stands level.
// Run with: node site/scripts/art/lisbon-jeronimos-ground.mjs, and then the two scripts of the monastery. It only changes `hills` in scene.json, and running it again changes nothing.
// Heights are Direção-Geral do Território's bare ground (LiDAR 2024), read through Mapterhorn by builder/portugal.mjs. Up to FULL meters from the monastery they are the survey's, and over the next BLEND meters they fade into the map's usual ones, before the railway by the river.
import { readFileSync, writeFileSync } from "node:fs";
import { METERS } from "../../../packages/opencities/src/builder/geo.mjs";
import { portugalGround } from "../../../packages/opencities/src/builder/portugal.mjs";
import { START, TURN, spot } from "./lisbon-jeronimos-kit.mjs";

const { max, min, round, floor, hypot, abs, cos, sin, PI } = Math, folder = new URL("../../../places/pt/lisbon/", import.meta.url).pathname, file = `${folder}scene.json`, scene = JSON.parse(readFileSync(file, "utf8"));
const CENTER = JSON.parse(readFileSync(`${folder}place.json`, "utf8")).center, KY = METERS, KX = KY * cos((CENTER[0] * PI) / 180), { half, across, low } = scene.hills, cell = (2 * half) / (across - 1), turn = (TURN * PI) / 180;
const FULL = 60, BLEND = 130, BOX = [-135, 168, -60, 80];
/** Under the church and around the cloister the ground is kept below the floors that the models draw: [along from, to, in from, to, height over the lawn in front]. The map's squares are 32 m wide, so the higher street behind would stick out of the court otherwise. */
const UNDER = [[58, 68, -34, -17, 0], [68, 140, -22, 40, -1.2], [118, 130, 40, 60, 1.6]], LAWN = 4.5;
/** Meters along and in from the south front's start, from meters east and north of the map's center. */
const plan = ([x, y]) => { const e = x - (START[1] - CENTER[1]) * KX, n = y - (START[0] - CENTER[0]) * KY; return [e * cos(turn) + n * sin(turn), n * cos(turn) - e * sin(turn)]; };
/** How far a spot, in meters east and north of the map's center, is from the monastery. */
const away = (p) => { const [u, v] = plan(p); return hypot(max(BOX[0] - u, u - BOX[1], 0), max(BOX[2] - v, v - BOX[3], 0)); };
const corners = [[-400, -330], [430, -330], [430, 350], [-400, 350]].map(spot), lat = corners.map((c) => c[0]), lon = corners.map((c) => c[1]);
const bare = await portugalGround([min(...lat), min(...lon), max(...lat), max(...lon)], console.log);
/** The survey's ground, evened out over some meters, so that one ditch or step doesn't lift a whole square. */
const even = ([x, y]) => { const list = [-8, 0, 8].flatMap((i) => [-8, 0, 8].map((j) => bare(CENTER[0] + (y + j) / KY, CENTER[1] + (x + i) / KX))).filter((v) => v !== null); return list.length ? list.reduce((a, b) => a + b) / list.length : null; };
const ease = (t) => t * t * (3 - 2 * t), near = [];
let sum = 0;
const up = scene.hills.steps.map((s) => (sum += s));
for (let k = 0; k < up.length; k++) {
  const p = [(k % across) * cell - half, half - floor(k / across) * cell], w = ease(max(0, min(1, 1 - (away(p) - FULL) / BLEND))), real = w ? even(p) : null;
  if (real === null) continue;
  const [u, v] = plan(p), roof = UNDER.find(([a, b, c, d]) => u > a && u < b && v > c && v < d);
  near.push({ k, w, to: (min(real, roof ? LAWN + roof[4] : Infinity) - low) * 10 });
}
if (near.every(({ k, w, to }) => w < 1 || abs(up[k] - to) <= 1)) { console.log("The ground is already the survey's. Nothing changed."); process.exit(); }
let most = 0;
for (const { k, w, to } of near) { const v = round(up[k] + (to - up[k]) * w); most = max(most, abs(v - up[k]) / 10); up[k] = v; }
let last = 0;
scene.hills = { ...scene.hills, steps: up.map((v) => { const s = v - last; last = v; return s; }) };
writeFileSync(file, JSON.stringify(scene));
console.log(`Moved ${near.length} corners of the ground, by up to ${most.toFixed(1)} m.`);
