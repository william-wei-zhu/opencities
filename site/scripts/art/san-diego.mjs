// The piers of the San Diego–Coronado Bridge, where the bridge crosses the water. The map draws the road itself, and posts on land.
// Run with: node site/scripts/art/san-diego.mjs
// It reads the road's height from places/us/san-diego/scene.json, so run it again after the roads change.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";
import { project } from "../../../packages/opencities/src/builder/geo.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";

const folder = fileURLToPath(new URL("../../../places/us/san-diego", import.meta.url)), json = (f) => JSON.parse(readFileSync(join(folder, f), "utf8"));
const place = json("place.json"), facts = json("facts.json"), map = project(place.center);
let scene = json("scene.json");
const ground = groundFrom(scene.hills);

// Everything below is in meters east and north of the map's center, and meters above the sea.
const decks = scene.decks.map(([, ...d]) => Array.from({ length: d.length / 3 }, (_, i) => [d[i * 3] / 2, d[i * 3 + 1] / 2, d[i * 3 + 2] / 2]));
const startsAt = (x, y) => { const d = decks.find((line) => line.length > 10 && Math.hypot(line[0][0] - x, line[0][1] - y) < 4); if (!d) throw new Error("The bridge's road has moved. Look up where its two halves start."); return d; };
/** One roadway from Coronado to the mainland. The map splits it at its highest point. */
const line = [...startsAt(767.5, -2975).toReversed(), ...startsAt(775, -2980)];
const along = [0];
for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));

/** The spot under the middle of both roadways, some meters along the bridge, and the direction across it. */
function under(meters) {
  const i = Math.max(1, along.findIndex((v) => v >= meters)), a = line[i - 1], b = line[i], t = (meters - along[i - 1]) / (along[i] - along[i - 1]), long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, y, z] = a.map((v, k) => v + (b[k] - v) * t), across = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
  let other = Infinity;
  for (const d of decks) for (let k = 1; k < d.length; k++) {
    const [p, q] = [d[k - 1], d[k]], u = [q[0] - p[0], q[1] - p[1]], size = u[0] ** 2 + u[1] ** 2;
    if (!size) continue;
    const s = Math.max(0, Math.min(1, ((x - p[0]) * u[0] + (y - p[1]) * u[1]) / size)), to = [p[0] + u[0] * s - x, p[1] + u[1] * s - y], side = to[0] * across[0] + to[1] * across[1], far = Math.hypot(...to);
    // The other roadway runs beside this one, 4 to 18 m away.
    if (far > 4 && far < 18 && Math.abs(Math.abs(side) - far) < 1 && far < Math.abs(other)) other = side;
  }
  if (!Number.isFinite(other)) other = 0;
  return { x: x + (across[0] * other) / 2, y: y + (across[1] * other) / 2, deck: z, across };
}

/** Two tapering columns joined by a cap, for each pier, as corners and triangles that face outward. */
function piersAt(spots, [east, north], foot) {
  const corners = [], faces = [];
  const block = (p, low, high) => {
    const from = corners.length, [ax, ay] = p.across, ends = [low, high].flatMap(({ z, wide, deep, side = 0 }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const o = side + (s * wide) / 2, l = (t * deep) / 2; return [p.x + ax * o - ay * l - east, z - foot, p.y + ay * o + ax * l - north]; }));
    corners.push(...ends);
    const middle = [0, 1, 2].map((k) => ends.reduce((sum, c) => sum + c[k] / 8, 0));
    for (const f of [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [4, 5, 6], [4, 6, 7], [0, 2, 1], [0, 3, 2]]) {
      const [a, b, c] = f.map((k) => ends[k]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      // North is -z in the viewer, so the turn is the other way around from east, up and north.
      const out = [u[2] * w[1] - u[1] * w[2], u[0] * w[2] - u[2] * w[0], u[1] * w[0] - u[0] * w[1]].reduce((sum, v, k) => sum + v * (a[k] - middle[k]), 0);
      faces.push(...(out < 0 ? [f[0], f[2], f[1]] : f).map((k) => from + k));
    }
  };
  for (const p of spots) {
    // The spans over the shipping channel are three times as long, so their piers are thicker.
    const k = p.channel ? 1.35 : 1, top = p.deck - 1.3, cap = top - 3.2;
    for (const s of [-1, 1]) block(p, { z: foot, wide: 3.4 * k, deep: 4.6 * k, side: s * 6.6 }, { z: cap, wide: 2.4 * k, deep: 3 * k, side: s * 5.4 });
    block(p, { z: cap, wide: 13.6, deep: 3 * k }, { z: top, wide: 19, deep: 3.2 * k });
  }
  return { corners, faces };
}

function add({ id, building, at, notes }) {
  const spots = at.map((m) => ({ ...under(m), channel: m > 1000 && m < 1750 })), middle = (k) => (Math.min(...spots.map((s) => s[k])) + Math.max(...spots.map((s) => s[k]))) / 2;
  const { lat, lon } = map.from([middle("x") * 2, middle("y") * 2]), spot = [lat, lon].map((v) => Math.round(v * 1e6) / 1e6), [e, n] = map.to({ lat: spot[0], lon: spot[1] }), { corners, faces } = piersAt(spots, [e / 2, n / 2], ground([e, n])), last = [0, 0, 0];
  const steps = corners.flatMap((c) => c.map((v, k) => { const now = Math.round(v * 10), step = now - last[k]; last[k] = now; return step; }));
  const name = "San Diego–Coronado Bridge", model = { id, name, building, by: "austinm911", at: spot, source: SOURCE, license: "MIT", partly: true, replaces: [], notes, corners: steps, faces: [["#b9b6ad", "plain", ...faces]] };
  mkdirSync(join(folder, "models"), { recursive: true });
  saveModel(folder, model);
  scene = addToScene({ ...scene, models: (scene.models ?? []).filter((m) => m.name !== id) }, model, place.center);
  facts[building] = { ...facts[building], name };
  console.log(`${id}: ${at.length} piers`);
}

const SOURCE = "https://github.com/william-wei-zhu/opencities/blob/main/site/scripts/art/san-diego.mjs";
const HOW = "Twin-column concrete piers, drawn in code. Their thickness and caps are estimated.";
// Meters along the roadway. The laser scan hit every pier, and the gaps between its hits match the bridge's 660-foot channel spans.
// The two halves are separate because one model reaches at most 500 m from its middle. The channel half is the landmark: the middle of the whole curve is open water, too far from the bridge for the tour to count a visit.
add({ id: "coronado-bridge-channel", building: "w1538967145", at: [1041.5, 1128.5, 1328.5, 1530.5, 1699, 1786.5, 1865], notes: `${HOW} They stand where the 2024 USGS laser scan hit them.` });
add({ id: "coronado-bridge-west", building: "w1538967144", at: [106.5, 156, 223, 290, 357, 420, 491, 558, 625, 692, 758.5, 826, 890.5, 958], notes: `${HOW} They stand where the 2024 USGS laser scan hit them.` });
writeFileSync(join(folder, "scene.json"), JSON.stringify(scene));
writeFileSync(join(folder, "facts.json"), `{\n${Object.entries(facts).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
if (!place.sources.some((s) => s.url === SOURCE)) {
  place.sources.push({ name: "OpenCities, original shapes", license: "MIT", url: SOURCE, used: "Shape of the San Diego–Coronado Bridge's piers" });
  writeFileSync(join(folder, "place.json"), `${JSON.stringify(place, null, 2)}\n`);
}
