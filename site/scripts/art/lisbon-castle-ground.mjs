// The hill of Lisbon's Castelo de São Jorge as the national laser scan measured it. The world's heights blur it: the terrace under the castle lay up to 19 m too low, and the streets around its foot up to 21 m too high.
// Run with: node site/scripts/art/lisbon-castle-ground.mjs, and then lisbon-castle.mjs. It changes `hills` in scene.json, and moves raised roads and models there by as much as their ground. Running it again changes nothing, unless `npm run new` or another change brought the old ground back.
// Heights are Direção-Geral do Território's bare ground (LiDAR 2024), read through Mapterhorn by builder/portugal.mjs. On the castle hill itself there is a height every 2 m, for the moat and the terraces, and 32 m apart beside it. Between REACH and REACH + BLEND meters from the castle the survey's ground fades into the map's usual one.
// A wall that holds up earth has its ground kept low for a few meters behind it, so it can't stick out through the stones. lisbon-castle.mjs paves that strip.
import { readFileSync, writeFileSync } from "node:fs";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { placeModel } from "../../../packages/opencities/src/builder/models.mjs";
import { portugalGround } from "../../../packages/opencities/src/builder/portugal.mjs";
import { AT, HELD, inBox, near } from "./lisbon-castle-plan.mjs";

const { max, min, round, floor, hypot, abs, sqrt, cos, PI } = Math, folder = new URL("../../../places/pt/lisbon/", import.meta.url).pathname, file = `${folder}scene.json`, scene = JSON.parse(readFileSync(file, "utf8"));
const CENTER = JSON.parse(readFileSync(`${folder}place.json`, "utf8")).center, KY = 111320, KX = KY * cos((CENTER[0] * PI) / 180), { half, across, low } = scene.hills, cell = (2 * half) / (across - 1), N = 16, small = cell / N;
const REACH = 300, BLEND = 130, MIDDLE = [30, -50], ROUGH = 0.3;
/** Meters east and north of the castle, from meters east and north of the map's center. */
const east = (AT[1] - CENTER[1]) * KX, north = (AT[0] - CENTER[0]) * KY, local = ([x, y]) => [x - east, y - north];
const far = REACH + BLEND + 60, bare = await portugalGround([AT[0] - far / KY, AT[1] - far / KX, AT[0] + far / KY, AT[1] + far / KX], console.log);
const survey = ([x, y]) => bare(CENTER[0] + y / KY, CENTER[1] + x / KX);
/** The survey's ground, evened out over `wide` meters each way. */
const even = ([x, y], wide) => { let sum = 0, count = 0; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const v = survey([x + i * wide, y + j * wide]); if (v !== null) { sum += v; count++; } } return count ? sum / count : null; };
const fine = (p) => {
  const q = local(p), held = HELD.find(({ line }) => near(line, q) < 3.4);
  if (!held) return even(p, 0.7);
  let v = Infinity;
  for (let i = -4; i <= 4; i += 1) for (let j = -4; j <= 4; j += 1) if (hypot(i, j) <= 4.2) v = min(v, survey([p[0] + i, p[1] + j]) ?? Infinity);
  return v === Infinity ? null : v;
};
const ease = (t) => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };

if (scene.hills.fine) { console.log("The ground is already the survey's. Nothing changed."); process.exit(); }
let sum = 0, most = 0, moved = 0;
const up = scene.hills.steps.map((s) => (sum += s)), spot = (k) => [(k % across) * cell - half, half - floor(k / across) * cell], before = groundFrom(scene.hills);
for (let k = 0; k < up.length; k++) {
  const p = spot(k), q = local(p), w = ease(1 - (hypot(q[0] - MIDDLE[0], q[1] - MIDDLE[1]) - REACH) / BLEND), real = w ? even(p, 8) : null;
  if (real === null) continue;
  const v = round(up[k] + ((real - low) * 10 - up[k]) * w);
  if (v !== up[k]) moved++;
  most = max(most, abs(v - up[k]) / 10);
  up[k] = v;
}
// On the hill, squares where two flat triangles miss the real slope get heights 2 m apart.
const kept = new Map(), at = (i, j) => { const key = j * across * N + i; let v = kept.get(key); if (v === undefined) kept.set(key, (v = fine([i * small - half, half - j * small]))); return v; }, chosen = [];
for (let r = 0; r + 1 < across; r++) for (let c = 0; c + 1 < across; c++) {
  const k = r * across + c, corners = [k, k + 1, k + across, k + across + 1];
  if (!corners.every((q) => inBox(local(spot(q))))) continue;
  let miss = 0;
  for (let j = 0; j <= N; j += 2) for (let i = 0; i <= N; i += 2) { const u = i / N, v = j / N, [a, b, d, e] = corners.map((q) => up[q] / 10), f = u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v); miss += (at(c * N + i, r * N + j) - low - f) ** 2; }
  if (sqrt(miss / (N / 2 + 1) ** 2) > ROUGH) chosen.push(k);
}
const whole = (v) => round((v - low) * 10);
for (const k of chosen) for (const q of [k, k + 1, k + across, k + across + 1]) up[q] = whole(at((q % across) * N, floor(q / across) * N));
let last = 0, square = 0;
const squares = [], steps = [];
for (const k of chosen) { squares.push(k - square); square = k; const c = k % across, r = floor(k / across); for (let q = 0; q < N * N; q++) { const v = q ? whole(at(c * N + (q % N), r * N + floor(q / N))) : up[k]; steps.push(v - last); last = v; } }
last = 0;
scene.hills = { ...scene.hills, steps: up.map((v) => { const s = v - last; last = v; return s; }), fine: { across: N, squares, steps } };

// A raised road keeps its height above the ground at its two ends, and its supports move with it.
const after = groundFrom(scene.hills), change = (x, y) => round((after([x, y]) - before([x, y])) * 20) / 10, lines = [];
let roads = 0;
for (const deck of scene.decks) {
  const count = (deck.length - 1) / 3, a = change(deck[1], deck[2]), b = change(deck[deck.length - 3], deck[deck.length - 2]), along = [0];
  if (abs(a) < 0.2 && abs(b) < 0.2) continue;
  for (let i = 1; i < count; i++) along.push(along[i - 1] + hypot(deck[1 + i * 3] - deck[i * 3 - 2], deck[2 + i * 3] - deck[i * 3 - 1]));
  const by = (i) => a + ((b - a) * along[i]) / (along[count - 1] || 1);
  lines.push({ deck, by, count });
  roads++;
  for (let i = 0; i < count; i++) deck[3 + i * 3] = round((deck[3 + i * 3] + by(i)) * 10) / 10;
}
for (const post of scene.posts ?? []) for (const { deck, by, count } of lines) for (let i = 0; i + 1 < count; i++) {
  const [ax, ay, , bx, cy] = deck.slice(1 + i * 3, 6 + i * 3), t = max(0, min(1, ((post[0] - ax) * (bx - ax) + (post[1] - ay) * (cy - ay)) / ((bx - ax) ** 2 + (cy - ay) ** 2 || 1)));
  if (!post.done && hypot(post[0] - ax - (bx - ax) * t, post[1] - ay - (cy - ay) * t) < 6) { post[2] = round((post[2] + by(i) + (by(i + 1) - by(i)) * t) * 10) / 10; Object.defineProperty(post, "done", { value: true }); }
}
scene.models = scene.models.map((m) => { const own = JSON.parse(readFileSync(`${folder}models/${m.name}.json`, "utf8")); return abs(change((own.at[1] - CENTER[1]) * KX * 2, (own.at[0] - CENTER[0]) * KY * 2)) < 0.1 ? m : placeModel(own, CENTER, after); });
writeFileSync(file, JSON.stringify(scene));
console.log(`Moved ${moved} corners of the ground, by up to ${most.toFixed(1)} m, and ${roads} raised roads. ${squares.length} squares have finer ground.`);
