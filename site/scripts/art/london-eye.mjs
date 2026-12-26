// Hangs the London Eye's 32 capsules inside their round frames.
// The wheel comes from Boris Bikes, where it turns: a shader carries each capsule along with the rim and keeps its floor level. The shape on this map was saved with the wheel turned a little and the capsules left behind, 3.3 m along the rim from their frames.
// This moves only the capsules, in the light, detailed and phone shapes. Running it again changes nothing, except that it puts the wheel back in scene.json. So after a merge conflict in scene.json, take the newest one and run this.
// Run with: node site/scripts/art/london-eye.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer";
import { write } from "../../../packages/opencities/src/builder/detail.mjs";
import { addToScene, saveModel } from "../../../packages/opencities/src/builder/landmark.mjs";
import { readNear } from "../../../packages/opencities/src/engine/near.ts";

const LONDON = "places/gb/london", json = (f) => JSON.parse(readFileSync(`${LONDON}/${f}`, "utf8"));
// From the source: the hub, how far the axle turns from east, the circle that the capsules hang on, and how far the wheel had turned.
const HUB = [-5.305, 69, -4.573], AXLE = (-7.295 * Math.PI) / 180, RIM = 65.5, COUNT = 32, TURN = 0.05;
// A capsule fits in a tube along the axle, this wide and long. Its frame is wider.
const WIDE = 2.25, LONG = 4.15;

/** Along the axle, up, and along the bank, in meters from the hub. */
const wheel = ([x, y, z]) => { const e = x - HUB[0], s = z - HUB[2]; return [e * Math.cos(AXLE) - s * Math.sin(AXLE), y - HUB[1], e * Math.sin(AXLE) + s * Math.cos(AXLE)]; };
const rim = (angle) => [Math.cos(angle) * RIM, Math.sin(angle) * RIM];
/** Every capsule moves along the rim without tipping: east, up and south. */
const MOVES = Array.from({ length: COUNT }, (_, i) => { const a = (i / COUNT) * 2 * Math.PI, [u, b] = rim(a), [v, c] = rim(a + TURN); return [(c - b) * Math.sin(AXLE), v - u, (c - b) * Math.cos(AXLE)]; });

/** Which capsule each corner belongs to, or -1. Pieces that hang together belong to a capsule only when all of them fit inside it. */
function capsules(points, triangles) {
  const up = points.map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, same = new Map(), pieces = new Map();
  points.forEach((p, i) => { const k = p.join(); if (same.has(k)) up[top(i)] = top(same.get(k)); else same.set(k, i); });
  for (let i = 0; i < triangles.length; i += 3) for (const k of [1, 2]) up[top(triangles[i + k])] = top(triangles[i]);
  points.forEach((_, i) => { const k = top(i); if (!pieces.has(k)) pieces.set(k, []); pieces.get(k).push(i); });
  const of = new Array(points.length).fill(-1), found = new Set();
  for (const piece of pieces.values()) {
    const at = piece.map((i) => wheel(points[i])), mid = [1, 2].map((j) => at.reduce((s, p) => s + p[j], 0) / at.length), n = (Math.round((Math.atan2(mid[1], mid[0]) / (2 * Math.PI)) * COUNT) + COUNT) % COUNT, [y, z] = rim((n / COUNT) * 2 * Math.PI);
    if (!at.every((p) => Math.abs(p[0]) < LONG && Math.hypot(p[1] - y, p[2] - z) < WIDE)) continue;
    for (const i of piece) of[i] = n;
    if (Math.max(...at.map((p) => p[0])) - Math.min(...at.map((p) => p[0])) > 7) found.add(n);
  }
  return found.size === COUNT ? of : null;
}

function near(file) {
  const path = `${LONDON}/near/${file}.bin`, raw = gunzipSync(readFileSync(path)), { head, index, place, normal, color } = readNear(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), colors = head.palette.match(/.{6}/g).map((c) => parseInt(c, 16)), four = (list, i) => [...list.subarray(i * 4, i * 4 + 4)];
  const corners = Array.from({ length: head.corners }, (_, i) => { const [x, y, z, kind] = four(place, i), [r, g, b] = four(color, i); return { q: [x, y, z], n: four(normal, i).slice(0, 3).map((v) => v / 4), kind, c: colors.indexOf(r * 65536 + g * 256 + b) }; });
  const of = capsules(corners.map((c) => c.q.map((v, j) => v * head.step + head.low[j])), index);
  if (!of) return false;
  const high = [0, 1, 2].map((j) => corners.reduce((m, c) => Math.max(m, c.q[j]), 0) * head.step + head.low[j]);
  corners.forEach((c, i) => { if (of[i] >= 0) c.q = c.q.map((v, j) => v + Math.round(MOVES[of[i]][j] / head.step)); });
  if (corners.some((c) => c.q.some((v) => v < 0 || v > 65535))) throw new Error(`${file}: a capsule left the box of its file.`);
  writeFileSync(path, write({ corners, triangles: [...index], low: head.low, high, step: head.step, palette: colors }, Buffer.alloc(0), []));
  return true;
}

function light() {
  const model = json("models/london-eye.json"), points = [];
  for (let i = 0, p = [0, 0, 0]; i < model.corners.length; i += 3) points.push((p = p.map((v, j) => v + model.corners[i + j])));
  const of = capsules(points.map(([e, u, n]) => [e / 10, u / 10, -n / 10]), model.faces.flatMap((f) => f.slice(2)));
  if (of) {
    const now = points.map(([e, u, n], i) => { const [x, y, z] = MOVES[of[i]] ?? [0, 0, 0]; return [e + Math.round(x * 10), u + Math.round(y * 10), n - Math.round(z * 10)]; });
    model.corners = now.flatMap((p, i) => (i ? p.map((v, j) => v - now[i - 1][j]) : p));
    saveModel(LONDON, model);
  }
  writeFileSync(`${LONDON}/scene.json`, JSON.stringify(addToScene(json("scene.json"), model, json("place.json").center)));
  return Boolean(of);
}

await MeshoptEncoder.ready;
for (const [name, done] of [["light", light()], ["detailed", near("london-eye")], ["phone", near("london-eye-small")]]) console.log(`${name}: ${done ? "all 32 capsules moved into their frames" : "nothing to move"}`);
