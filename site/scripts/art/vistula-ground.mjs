// The real ground of the Warsaw Escarpment and both banks of the Vistula, read from the survey office's (GUGiK) open 1 m heights of 2025.
// The map's usual heights had the river 4 m too low and hills of up to 10 m under the Old Town and Karowa Street, which are the buildings there.
// Run with: node site/scripts/art/vistula-ground.mjs. It changes only `hills` in scene.json. To do it again, add --from with a scene.json that still has the usual heights. Whatever follows the ground has to be made again afterwards: see BUILDING.md.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { inside } from "../../../packages/opencities/src/builder/geo.mjs";
import { addToScene } from "../../../packages/opencities/src/builder/landmark.mjs";
import { carved } from "./vistula-line.mjs";
import { polandGround, toGrid } from "../../../packages/opencities/src/builder/poland.mjs";
import { finerOf } from "../../../packages/opencities/src/engine/fine.ts";

const { max, min, abs, round, hypot, floor } = Math;
const file = new URL("../../../places/pl/warsaw/scene.json", import.meta.url).pathname, scene = JSON.parse(readFileSync(file, "utf8")), option = (name) => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; }, CENTER = [52.24, 21.011], KY = 111320, KX = KY * Math.cos((CENTER[0] * Math.PI) / 180);
if (option("--from")) scene.hills = JSON.parse(readFileSync(option("--from"), "utf8")).hills;
if (scene.hills.fine) throw new Error("This ground is already the survey's. Add --from with an older scene.json, so the edges don't blend twice.");
const { half, across, low } = scene.hills, cell = (2 * half) / (across - 1), N = 8, small = cell / N;
const flat = ([lat, lon]) => [(lon - CENTER[1]) * KX, (lat - CENTER[0]) * KY], pairs = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2] / 2, r[i * 2 + 1] / 2]);

/** Where the ground is the survey's: from the edge of the upper city to the far bank, between the Citadel and Trasa Łazienkowska. Łazienki Park, the Saxon Garden and everything west keep the ground their models were made for. */
const AREA = [[52.265, 20.9985], [52.259, 21.0005], [52.2555, 21.0035], [52.253, 21.0062], [52.2505, 21.0075], [52.248, 21.0085], [52.2465, 21.012], [52.244, 21.0152], [52.241, 21.0165], [52.2385, 21.019], [52.236, 21.0215], [52.233, 21.0225], [52.23, 21.0225], [52.2265, 21.024], [52.2242, 21.027], [52.2235, 21.05], [52.2235, 21.056], [52.23, 21.049], [52.236, 21.044], [52.2405, 21.04], [52.2455, 21.034], [52.2515, 21.026], [52.256, 21.022], [52.2615, 21.0175], [52.265, 21.014]].map(flat);
/** The edge of the upper city, along which the ground is drawn finer. */
const EDGE = [[52.2637, 21.0008], [52.2603, 21.0042], [52.257, 21.006], [52.254, 21.0098], [52.251, 21.0118], [52.2492, 21.0143], [52.2472, 21.0155], [52.2455, 21.0163], [52.2428, 21.0188], [52.2405, 21.0203], [52.237, 21.0235], [52.235, 21.0252], [52.2325, 21.0277], [52.2305, 21.0285], [52.228, 21.0288], [52.2255, 21.03]].map(flat);
const BLEND = 160, SLOPE = 95, QUAY = 55, ROUGH = 0.45;

const away = (line, [x, y], closed) => { let least = Infinity; for (let i = 0; i + (closed ? 0 : 1) < line.length; i++) { const [a, b] = line[i], [c, d] = line[(i + 1) % line.length], t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1))); least = min(least, hypot(x - a - (c - a) * t, y - b - (d - b) * t)); } return least; };
const river = scene.water.map(pairs).filter((r) => { const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); return max(...ys) - min(...ys) > 700 && max(...xs) - min(...xs) > 200; });
const wet = (p) => river.some((r) => inside(p, r));
// Only the sheets around the river and the area are read. Both are looked at every 100 m.
const spots = [];
for (let x = -half; x <= half; x += 100) for (let y = -half; y <= half; y += 100) if (inside([x, y], AREA) || away(AREA, [x, y], true) < 170 || wet([x, y])) spots.push([CENTER[1] + x / KX, CENTER[0] + y / KY]);
const survey = await polandGround(spots, 2025, console.log);
/** The survey's height at a spot of the map, evened out over a few meters. */
function truth([x, y], wide) {
  const [e, n] = toGrid([CENTER[1] + x / KX, CENTER[0] + y / KY]);
  let sum = 0, count = 0;
  for (let i = -wide; i <= wide; i++) for (let j = -wide; j <= wide; j++) { const v = survey(e + i, n + j); if (v !== null) { sum += v; count++; } }
  return count ? sum / count : null;
}

// The river falls slowly toward the north. Its level is a straight line through what the scan saw in the middle of the water.
const seen = [];
for (const r of river) for (let k = 0; k < r.length; k += 3) { const [x, y] = r[k]; for (const d of [60, 100, 140]) for (const s of [-1, 1]) { const p = [x + s * d, y]; if (!wet(p) || away(r, p, true) < 45) continue; const v = truth(p, 1); if (v !== null && v < 81) seen.push([y, v]); } }
seen.sort((a, b) => a[1] - b[1]);
const my = seen.reduce((s, q) => s + q[0], 0) / seen.length, mv = seen.reduce((s, q) => s + q[1], 0) / seen.length, fall = seen.reduce((s, q) => s + (q[0] - my) * (q[1] - mv), 0) / seen.reduce((s, q) => s + (q[0] - my) ** 2, 0), surface = (y) => mv + (y - my) * fall;
console.log(`Water: ${seen.length} spots, ${surface(0).toFixed(2)} m above the sea at the center, ${(fall * -1000).toFixed(2)} m lower for each km north`);

const spot = (k) => [(k % across) * cell - half, half - floor(k / across) * cell], share = (p) => { if (inside(p, AREA)) return 1; const t = max(0, 1 - away(AREA, p, true) / BLEND); return t * t * (3 - 2 * t); };
let sum = 0;
const old = scene.hills.steps.map((s) => (sum += s) / 10 + low), up = old.slice(), near = river.map((r) => [min(...r.map((p) => p[0])) - 330, min(...r.map((p) => p[1])) - 330, max(...r.map((p) => p[0])) + 330, max(...r.map((p) => p[1])) + 330]);
for (let k = 0; k < up.length; k++) {
  const p = spot(k), w = share(p), by = river.filter((_, i) => p[0] > near[i][0] && p[1] > near[i][1] && p[0] < near[i][2] && p[1] < near[i][3]);
  let v = old[k];
  if (w) { const t = truth(p, 5); if (t !== null) v += (t - v) * w; }
  // Beyond the area, the banks come up with the water, and less the farther they are.
  if (by.length) { if (by.some((r) => inside(p, r))) v = surface(p[1]); else if (w < 1) { const d = min(...by.map((r) => away(r, p, true))), lift = (surface(p[1]) - low) * max(0, 1 - d / 320) * (1 - w); v = max(v, min(v + lift, surface(p[1]) + 2.5)); } }
  up[k] = round((v - low) * 10) / 10;
}

// Squares where two flat triangles miss the real slope get heights 4 m apart.
const left = ([x, y]) => { for (let d = 5; d <= 90; d += 5) if (wet([x + d, y + d * 0.55])) return true; return false; };
const wall = (p) => { const y = p[1]; return y < flat([52.263, 0])[1] && y > flat([52.2275, 0])[1] && min(...river.map((r) => away(r, p, true))) < QUAY && left(p); };
const real = new Map(), at = (i, j) => { const key = j * (across * N) + i; let v = real.get(key); if (v === undefined) { const p = [i * small - half, half - j * small], t = truth(p, 1); v = wet(p) ? surface(p[1]) : t === null ? null : carved(p, max(t, surface(p[1])), surface(p[1])); real.set(key, v); } return v; };
const chosen = [], values = [];
for (let r = 0; r + 1 < across; r++) for (let c = 0; c + 1 < across; c++) {
  const k = r * across + c, mid = [(c + 0.5) * cell - half, half - (r + 0.5) * cell];
  if (!inside(mid, AREA)) continue;
  const edge = away(EDGE, mid) < SLOPE, quay = !edge && wall(mid);
  if (!edge && !quay) continue;
  let miss = 0, all = true;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const t = at(c * N + i, r * N + j); if (t === null) { all = false; continue; } const u = i / N, v = j / N, [a, b, d, e] = [up[k], up[k + 1], up[k + across], up[k + across + 1]], f = u + v <= 1 ? a + (b - a) * u + (d - a) * v : e + (d - e) * (1 - u) + (b - e) * (1 - v); miss += (t - low - f) ** 2; }
  if (all && Math.sqrt(miss / (N + 1) ** 2) > ROUGH) chosen.push(k);
}
const own = new Set(chosen);
// Corners shared with a finer square are exactly the survey's.
for (const k of chosen) for (const q of [k, k + 1, k + across, k + across + 1]) { const c = q % across, r = floor(q / across), t = at(c * N, r * N); if (t !== null) up[q] = round((t - low) * 10) / 10; }
let before = 0, square = 0;
const squares = [], steps = [];
for (const k of chosen) { squares.push(k - square); square = k; const c = k % across, r = floor(k / across); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = i || j ? round((at(c * N + i, r * N + j) - low) * 10) : round(up[k] * 10); steps.push(v - before); before = v; } }
before = 0;
scene.hills = { half, across, low, steps: up.map((v) => { const n = round(v * 10), s = n - before; before = n; return s; }), ...(chosen.length && { fine: { across: N, squares, steps } }) };
finerOf(scene.hills, up);
if (option("--dry")) writeFileSync(option("--dry"), JSON.stringify({ hills: scene.hills, old, up })); else {
  // Every model stands on the new ground.
  const folder = new URL("../../../places/pl/warsaw/models/", import.meta.url).pathname;
  writeFileSync(file, JSON.stringify(readdirSync(folder).filter((f) => f.endsWith(".json")).reduce((s, f) => addToScene(s, JSON.parse(readFileSync(folder + f, "utf8")), CENTER), scene)));
}
console.log(`${own.size} finer squares, ${steps.length} heights. Moved ${up.filter((v, k) => abs(v + low - old[k]) > 0.25).length} of ${up.length} corners.`);
