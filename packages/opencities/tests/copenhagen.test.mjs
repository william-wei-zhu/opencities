import assert from "node:assert/strict";
import { test } from "node:test";
import { copenhagenRoofs, dropTrees, eachIn, fromGrid, levelQuays, QUAY, toGrid } from "../src/builder/copenhagen.mjs";
import { EMPTY, fitRoofs } from "../src/builder/prague.mjs";

const center = [55.679, 12.579];

test("Denmark's grid lands on Nyhavn and comes back", () => {
  const [lon, lat] = fromGrid(725633, 6176365);
  assert.ok(Math.abs(lat - 55.6804) < 0.001 && Math.abs(lon - 12.5897) < 0.001);
  const [e, n] = toGrid(lat, lon);
  assert.ok(Math.hypot(e - 725633, n - 6176365) < 0.05);
});

test("quays and canals are one level, and hills keep their height", () => {
  const ground = levelQuays((lat) => [null, undefined, -0.3, 1.8, 31][lat]);
  assert.deepEqual([0, 1, 2, 3, 4].map((v) => ground(v, 0)), [QUAY, QUAY, QUAY, QUAY, 31]);
});

test("tiles of Denmark's grid cover every square of the map once, at the right spot", () => {
  const half = 40, seen = new Uint8Array(6400), [e0, n0] = toGrid(...center).map(Math.floor);
  let far = 0;
  for (const [e, n] of [[-64, 0], [0, 0], [-64, 64], [0, 64]].map(([x, y]) => [e0 + x, n0 + y])) eachIn([e, n], center, half, (k, t) => {
    seen[k]++;
    const [lon, lat] = fromGrid(e + (t % 64) + 0.5, n - Math.floor(t / 64) - 0.5), x = (lon - center[1]) * 111320 * Math.cos((center[0] * Math.PI) / 180), y = (lat - center[0]) * 111320;
    far = Math.max(far, Math.hypot(x - ((k % 80) + 0.5 - half), y - (half - Math.floor(k / 80) - 0.5)));
  }, 64);
  assert.ok(seen.every((v) => v === 1));
  assert.ok(far < 0.8, `${far} m off`);
});

test("a shed under a tree is left out, and one with a steep roof stays", () => {
  const n = 60, half = 30, up = new Int16Array(n * n), m = 1 / 111320, k = m / Math.cos((55.679 * Math.PI) / 180);
  const shed = (x, y) => ({ type: "way", id: 1, tags: { building: "shed" }, geometry: [[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8], [x, y]].map(([e, v]) => ({ lat: center[0] + v * m, lon: center[1] + e * k })) });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) up[r * n + c] = c < 30 ? 80 + 10 * Math.min(c % 8, 8 - (c % 8)) : 70 + (Math.abs(Math.round(Math.sin(r * 12.9898 + c * 78.233) * 43758)) % 90);
  assert.equal(dropTrees([shed(-22, 0), shed(10, 0)], { up, n, half }, center), 1);
  assert.notEqual(up[26 * n + 12], EMPTY);
  assert.equal(up[26 * n + 44], EMPTY);
});

test("without a key, it says how to get one", async () => {
  const key = process.env.DATAFORDELER_KEY;
  delete process.env.DATAFORDELER_KEY;
  try { await assert.rejects(copenhagenRoofs([], [55.67, 12.57, 55.68, 12.58], { center }), /portal\.datafordeler\.dk/); } finally { if (key) process.env.DATAFORDELER_KEY = key; }
});

test("a measured flat roof gives its building a height", () => {
  const half = 30, n = 60, up = new Int16Array(n * n).fill(EMPTY), photo = new Uint8Array(n * n * 3).fill(120), m = 1 / 111320, k = m / Math.cos((55.679 * Math.PI) / 180);
  for (let r = 20; r < 40; r++) for (let c = 20; c < 40; c++) up[r * n + c] = 150;
  const b = { type: "way", id: 1, tags: { building: "yes" }, geometry: [[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]].map(([x, y]) => ({ lat: center[0] + y * m, lon: center[1] + x * k })) };
  assert.equal(fitRoofs([b], { up, n, half, photo }, { center }).added, 1);
  assert.equal(b.tags.height, "15.0");
});
