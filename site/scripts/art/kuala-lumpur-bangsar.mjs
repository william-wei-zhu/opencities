// Evens out the junction of Pintasan Bangsar - Petaling Jaya and Jalan Maarof in Kuala Lumpur. The world's ground heights hold the towers beside it, so the roads climbed a false hill at up to 135%, and a ramp ended at 66%.
// It lowers the top of that hill to a slope between the raised roads on both sides, and lays their ramps on it. The slope and the heights are estimates, not surveyed.
// It changes only `hills`, `decks` and `posts` in scene.json, and road-facts.json's note of which map it belongs to. It changes nothing the second time.
//   node site/scripts/art/kuala-lumpur-bangsar.mjs   after `npm run new`, which brings the hill and the steep ramps back. LESSONS.md in the place's folder says what to do after `npm run roads`
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { fingerprint } from "../../../packages/opencities/src/engine/road-facts.ts";

const { hypot, max, min, round } = Math;
/** The false hill's top, in meters from the map's center: west, south, east, north. */
const TOP = [-3075, -2690, -2890, -2540];
/** The slope that it is lowered to, in meters. It climbs to the northwest, as the roads do between the raised roads on both sides. */
const slope = (x, y) => 56 + 0.068 * (y - x - 254.5);
/** One corner of the ground stays 2 m above that slope, so the side road from Jalan Maarof can come down to it gently: east, north and up in meters. */
const CORNER = [-3035.9, -2556.5, 73.5];

/** The ramps, as [east, north, up] in half meters, like the raised roads in scene.json. Each starts at a point that its road keeps, and runs to the end that meets the street. The first two points say which road it is. */
const RAMPS = [
  // From the south, and back to it. Both go on 4 to 9 m past their old ends, to where the ground reaches them.
  [[-5868, -5426, 109.1], [-5883, -5405, 111], [-5900, -5387, 112.8], [-5914, -5374, 114.2], [-5920, -5369, 114.8]],
  [[-5852, -5414, 110.6], [-5877, -5385, 112.4], [-5885, -5376, 113], [-5899, -5364, 113.9]],
  // From Jalan Maarof in the west, down to the street.
  [[-6178, -5131, 144.5], [-6146, -5156, 145]],
  [[-6146, -5156, 145], [-6129, -5170, 142.7], [-6111, -5183, 140.4], [-6094, -5197, 138.2], [-6079, -5209, 136.2]],
  [[-6142, -5142, 143.5], [-6123, -5155, 141]],
  // To Jalan Maarof. Both start about 26 m sooner, where the whole width of the road lies on the ground, and pass over the edge of the lowered part before the hillside drops away.
  [[-6306, -5053, 134.5], [-6296, -5061, 134.8], [-6272, -5080, 135.6], [-6174, -5159, 138.3], [-6159, -5171, 138.7], [-6134, -5191, 139.1], [-6118, -5203, 137.4]],
  [[-6306, -5067, 134.1], [-6261, -5110, 135.2], [-6217, -5154, 136.3], [-6174, -5187, 137.4], [-6160, -5198, 137.7], [-6135, -5218, 137.6], [-6113, -5235, 135.1]],
];
/** Where the map's own roads end at the junction, in the same order. A road that ends elsewhere has changed. */
const ENDS = [[-5914, -5374], [-5885, -5376], [-6146, -5156], [-6079, -5209], [-6123, -5155], [-6159, -5171], [-6160, -5198]];

const pointsOf = ([, ...d]) => Array.from({ length: d.length / 3 }, (_, i) => d.slice(3 * i, 3 * i + 3));
const same = (a, b) => hypot(a[0] - b[0], a[1] - b[1]) < 2;
/** How far along the piece from a to b a point is, from 0 to 1, and how far beside it. */
const beside = (q, a, b) => { const [x, y] = [b[0] - a[0], b[1] - a[1]], t = max(0, min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / (x * x + y * y))); return [t, hypot(a[0] + x * t - q[0], a[1] + y * t - q[1])]; };

/** The same scene with the hill's top lowered and the ramps laid on it. */
export function evenBangsar(scene) {
  const { half, across } = scene.hills, cell = (2 * half) / (across - 1);
  let sum = 0, before = 0;
  const steps = scene.hills.steps.map((s, i) => {
    const x = (i % across) * cell - half, y = half - Math.floor(i / across) * cell, [west, south, east, north] = TOP, z = (sum += s);
    const top = hypot(x - CORNER[0], y - CORNER[1]) < 1 ? CORNER[2] : slope(x, y), up = x < west || x > east || y < south || y > north ? z : min(z, round(10 * top)), step = up - before;
    before = up;
    return step;
  });
  const decks = [...scene.decks], changed = new Set();
  for (const [r, ramp] of RAMPS.entries()) {
    const found = decks.flatMap((d, n) => { const p = pointsOf(d), i = p.findIndex((q) => same(q, ramp[0])), to = [1, -1].find((k) => p[i + k] && same(p[i + k], ramp[1])); return i >= 0 && to ? [{ n, p, i, to }] : []; });
    if (found.length !== 1) throw new Error(`${found.length} raised roads run from ${ramp[0].slice(0, 2)} to ${ramp[1].slice(0, 2)}, so the map's roads have changed here. Look at the junction and correct RAMPS.`);
    const [{ n, p, i, to }] = found, end = p.at(to > 0 ? -1 : 0), odd = same(end, ENDS[r]) || same(end, ramp.at(-1)) ? (to > 0 ? p.slice(i) : p.slice(0, i + 1)).find((q) => !ramp.some((b, k) => k > 0 && beside(q, ramp[k - 1], b)[1] < 2)) : end;
    if (odd) throw new Error(`The raised road from ${ramp[0].slice(0, 2)} now runs to ${odd.slice(0, 2)}, so the map's roads have changed here. Look at the junction and correct RAMPS.`);
    decks[n] = [decks[n][0], ...(to > 0 ? [...p.slice(0, i), ...ramp] : [...[...ramp].reverse(), ...p.slice(i + 1)]).flat()];
    changed.add(n);
  }
  // A post reaches up to the road that it holds.
  const posts = scene.posts.map((post) => {
    for (const n of changed) for (let p = pointsOf(decks[n]), i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], [t, off] = beside(post, a, b);
      if (off < 1) return post.with(2, round(10 * (a[2] + (b[2] - a[2]) * t)) / 10);
    }
    return post;
  });
  return { ...scene, hills: { ...scene.hills, steps }, decks, posts };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = new URL("../../../places/my/kuala-lumpur/", import.meta.url), file = new URL("scene.json", folder), facts = new URL("road-facts.json", folder), raw = readFileSync(file, "utf8");
  const old = JSON.parse(raw), scene = evenBangsar(old), next = JSON.stringify(scene);
  if (next === JSON.stringify(old)) console.log("The junction is even already. Nothing changed.");
  else {
    const said = JSON.parse(readFileSync(facts, "utf8"));
    if (said.fits !== fingerprint(old)) throw new Error("road-facts.json belongs to another map. Run `npm run roads` first.");
    writeFileSync(file, raw.endsWith("\n") ? `${next}\n` : next);
    writeFileSync(facts, `${JSON.stringify({ ...said, fits: fingerprint(scene) })}\n`);
    console.log("Lowered the false hill at Bangsar and laid the ramps on it.");
  }
}
