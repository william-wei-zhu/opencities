// Takes a false hill away from under Teatr Wielki and Theatre Square in Warsaw. The map's usual heights had the theatre's own roof in them, so the square stood up to 10 m too high.
// Run with: node site/scripts/art/warsaw-teatr-ground.mjs, after vistula-ground.mjs and warsaw-wz-ground.mjs. Then run `saski.mjs saxon-garden` and warsaw-teatr-wielki.mjs, which follow the ground.
// It changes only `hills` in scene.json, and does nothing when the hill is already gone. Heights are the survey office's (GUGiK) open 1 m ground of 2025.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { inside } from "../../../packages/opencities/src/builder/geo.mjs";
import { addToScene } from "../../../packages/opencities/src/builder/landmark.mjs";
import { polandGround, toGrid } from "../../../packages/opencities/src/builder/poland.mjs";
import { CENTER, KX, KY, folder } from "./map-kit.mjs";

const { max, min, round, floor, hypot, abs } = Math, file = `${folder}scene.json`, scene = JSON.parse(readFileSync(file, "utf8")), { half, across, low, fine } = scene.hills, cell = (2 * half) / (across - 1);
/** Where the ground is the survey's, in meters east and north of the map's center. The houses and the palace along Krakowskie Przedmieście, further east, keep the ground they were made for. */
const AREA = [[-215, 285], [-140, 225], [-60, 215], [20, 240], [105, 270], [110, 400], [105, 540], [70, 610], [-60, 615], [-130, 545], [-190, 450], [-235, 370]], BLEND = 55;
const away = ([x, y]) => min(...AREA.map(([a, b], i) => { const [c, d] = AREA[(i + 1) % AREA.length], t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return hypot(x - a - (c - a) * t, y - b - (d - b) * t); }));
const share = (p) => { if (inside(p, AREA)) return 1; const t = max(0, 1 - away(p) / BLEND); return t * t * (3 - 2 * t); };

const spots = [];
for (let x = -300; x <= 180; x += 80) for (let y = 160; y <= 680; y += 80) spots.push([CENTER[1] + x / KX, CENTER[0] + y / KY]);
const survey = await polandGround(spots, 2025, console.log);
function truth([x, y]) {
  const [e, n] = toGrid([CENTER[1] + x / KX, CENTER[0] + y / KY]);
  let sum = 0, count = 0;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const v = survey(e + i, n + j); if (v !== null) { sum += v; count++; } }
  return count ? sum / count : null;
}

let sum = 0, before = 0, most = 0, moved = 0;
const up = scene.hills.steps.map((s) => (sum += s)), kept = new Set();
// Squares with finer ground were made from the same survey, and their corners stay.
{ let k = 0; for (const s of fine?.squares ?? []) { k += s; for (const q of [k, k + 1, k + across, k + across + 1]) kept.add(q); } }
for (let k = 0; k < up.length; k++) {
  const p = [(k % across) * cell - half, half - floor(k / across) * cell], w = kept.has(k) ? 0 : share(p), t = w ? truth(p) : null;
  if (t === null) continue;
  const v = round(up[k] + ((t - low) * 10 - up[k]) * w);
  if (w === 1) most = max(most, abs(v - up[k]) / 10);
  if (v !== up[k]) moved++;
  up[k] = v;
}
// A second run would blend the edges twice.
if (most < 0.3) console.log("The hill is already gone. Nothing changed.");
else {
  scene.hills.steps = up.map((v) => { const s = v - before; before = v; return s; });
  const models = `${folder}models/`, near = (m) => share([(m.at[1] - CENTER[1]) * KX, (m.at[0] - CENTER[0]) * KY]) > 0;
  writeFileSync(file, JSON.stringify(readdirSync(models).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(models + f, "utf8"))).filter((m) => m.at && near(m)).reduce((s, m) => addToScene(s, m, CENTER), scene)));
  console.log(`Moved ${moved} corners of the ground, by up to ${most.toFixed(1)} m.`);
}
