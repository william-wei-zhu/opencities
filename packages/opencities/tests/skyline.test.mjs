import assert from "node:assert/strict";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { squareOf } from "../src/builder/sentinel.mjs";
import { away, blank, baseOf, edgeAt, GROWS, inSight, monthsAt, packSkyline, standsOut, sunk, TURNS, warm } from "../src/builder/skyline.mjs";
import { addSources } from "../src/builder/backdrop.mjs";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSkyline } from "../src/check.mjs";
import { buildSkyline, readSkyline } from "../src/engine/skyline.ts";
import { buildLight } from "../src/engine/light.ts";

const half = 6000, rings = 120, far = (a, k) => edgeAt(a) * half * GROWS ** k;
/** A flat country with one cone in the east, 40 km away. */
function cone(height = 3000, at = 40_000, wide = 8000) {
  const up = new Float32Array(TURNS * rings);
  for (let a = 0; a < TURNS; a++) for (let k = 0; k < rings; k++) {
    const d = far(a, k), t = (a / TURNS) * 2 * Math.PI, off = Math.hypot(Math.sin(t) * d - at, Math.cos(t) * d);
    up[a * rings + k] = Math.max(0, height * (1 - off / wide)) - sunk(d);
  }
  return { half, rings, up, far, seen: inSight(up, rings, far) };
}

test("Mount Rainier lies southeast of Seattle, and the earth's curve lowers it", () => {
  const [lat, lon] = away([47.6062, -122.3321], (153 * Math.PI) / 180, 95_000);
  assert.ok(Math.abs(lat - 46.85) < 0.05 && Math.abs(lon + 121.76) < 0.08, `${lat}, ${lon}`);
  assert.ok(Math.abs(sunk(95_000) - 616) < 5);
});

test("a spot is found in the satellite's grid, also where a square lies across two bands", () => {
  assert.equal(squareOf(46.853, -121.76), "10TES");
  assert.equal(squareOf(35.363, 138.73), "54STE");
  assert.equal(squareOf(-32.65, -70.01), "19HDD");
  assert.equal(squareOf(47.95, -122.3), "10UEU");
  assert.equal(squareOf(45.9, 6.1, true), "31TGL");
});

test("a cloud on a tropical summit is not snow", () => {
  assert.ok(blank(200, 200, 205, 8.5, 900) && !blank(200, 200, 205, 19, 5300) && !blank(200, 200, 205, 46.8) && !blank(40, 60, 35, 8.5) && blank(1, 2, 3, 46.8));
});

test("only what someone in the city can see is kept", () => {
  const { up, seen } = cone(), east = TURNS / 4, line = [...seen.slice(east * rings, (east + 1) * rings)], top = [...up.slice(east * rings, (east + 1) * rings)];
  const first = line.indexOf(1), last = line.lastIndexOf(1), summit = top.indexOf(Math.max(...top));
  assert.ok(first > 0 && first < summit, "the near side shows");
  assert.ok(last < rings - 1 && far(east, last) < 48_000, "nothing behind it does");
  assert.equal(seen.slice((TURNS / 2) * rings, (TURNS / 2 + 1) * rings).reduce((s, v) => s + v, 0), 0, "the flat south is empty");
});

test("only mountains that stand out are drawn, and one wrong height is no mountain", () => {
  assert.ok(standsOut(cone()));
  assert.ok(!standsOut(cone(400)));
  assert.ok(!standsOut(cone(1500, 40_000, 600)));
});

test("a city that lies high looks at its mountains from its own height", () => {
  const land = cone(3000), high = { ...land, up: land.up.map((v) => v + 1600), base: 1600 };
  high.seen = inSight(high.up, rings, far, { base: 1600 });
  assert.ok(standsOut(high));
  assert.ok(!standsOut({ ...cone(400), up: cone(400).up.map((v) => v + 1600), base: 1600 }));
  assert.equal(baseOf({ steps: [16000, 5, 5, 5, 9000] }), 1601);
  assert.equal(baseOf(null), 0);
});

test("the viewer reads back what the builder wrote", () => {
  const land = cone(), { bytes, points, keep } = packSkyline(land), raw = gunzipSync(bytes), back = readSkyline(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  assert.equal(back.turns, TURNS); assert.equal(back.rings, rings); assert.equal(back.half, half); assert.equal(back.base, 0);
  assert.equal(back.up.filter((v) => !Number.isNaN(v)).length, points);
  keep.forEach((k, n) => { if (k) assert.ok(Math.abs(back.up[n] - land.up[n]) <= 0.5 + land.far(Math.floor(n / rings), n % rings) / 24_000); else assert.ok(Number.isNaN(back.up[n])); });
  assert.ok(packSkyline(land, 1500).bytes.length < bytes.length);
  assert.deepEqual(checkSkyline(() => true, () => bytes), []);
  assert.equal(checkSkyline((f) => f === "skyline.bin", () => bytes).length, 2);
  assert.equal(checkSkyline(() => true, () => bytes.subarray(0, 90)).length, 1);
  assert.deepEqual(checkSkyline(() => false), []);
});

test("the mountain stands at its real height and place, on a phone too, and only what is in view is drawn", () => {
  const { bytes } = packSkyline(cone()), raw = gunzipSync(bytes), data = readSkyline(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  let most = Infinity;
  for (const small of [false, true]) {
    const made = buildSkyline(data, {}, "#889977", () => 0, small), p = made.mesh.geometry.attributes.position;
    let top = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i;
    assert.ok(p.getY(top) > 2550 && p.getY(top) < 3000 - sunk(39_000), `${p.getY(top)}`);
    assert.ok(Math.abs(p.getX(top) - 40_000) < 1700 && Math.abs(p.getZ(top)) < 900);
    assert.ok(made.triangles < most); most = made.triangles;
    const camera = new THREE.PerspectiveCamera(38, 1.6, 4, 60_000), drawn = () => made.mesh.geometry.groups.reduce((n, g) => n + g.count, 0) / 3;
    camera.position.set(0, 300, 0);
    camera.lookAt(40_000, 300, 0); camera.updateMatrixWorld(); made.aim(camera);
    assert.equal(drawn(), made.triangles);
    camera.lookAt(-40_000, 300, 0); camera.updateMatrixWorld(); made.aim(camera);
    assert.equal(drawn(), 0);
    camera.lookAt(0, -40_000, 1); camera.updateMatrixWorld(); made.aim(camera);
    assert.equal(drawn(), made.triangles);
    made.dispose();
  }
});

test("a skyline meets the backdrop at its height and fades into the same low haze at the coast", () => {
  const { uniforms } = buildLight(true), slope = uniforms.uHigh.value.w;
  // Looking south from Seoul: a ridge from 112 to 503 m above the city. The old 90–280 m band went from 4% to 100% clear.
  const clear = (h, distance) => h / (h + slope * distance);
  const foot = clear(112, 12900), top = clear(503, 15200);
  assert.ok(foot > 0 && top > foot && top - foot < 0.1, `ridge: ${foot} to ${top}`);
  assert.ok(clear(503, 5000) > top && clear(503, 50000) < top);
  const data = { half: 20160, base: 5, turns: 8, rings: 6, grows: GROWS, up: Float32Array.from({ length: 48 }, (_, i) => [28, 40, 474, 400, 46, 4][i % 6]) };
  for (const small of [false, true]) {
    const { mesh } = buildSkyline(data, uniforms, "#889977", () => 0, small, () => 67);
    const p = mesh.geometry.attributes.position;
    assert.equal(p.getY(0), 67, "the first ring meets the country, not the map or the curved-earth height");
    assert.equal(p.getY(small ? 1 : 2), 474, "the summit stays put");
    assert.match(mesh.material[0].fragmentShader, /gl_FragColor = vec4\(haze\(/);
    assert.match(mesh.material[0].fragmentShader, /h \/ \(h \+ uHigh\.w \* t\)/);
    const plain = buildSkyline(data, {}, "#889977", () => 0, small);
    assert.equal(plain.mesh.geometry.attributes.position.getY(0), 0);
    assert.match(plain.mesh.material[0].fragmentShader, /farHaze\(c, vDist, way, vPos\), uHigh\.y/);
  }
});

test("woods lose the satellite's cold green, and snow stays white", () => {
  const [r, g, b] = warm(24, 52, 34);
  assert.ok(g > r && r > b, `${r} ${g} ${b}`);
  assert.ok(Math.min(...warm(255, 255, 255)) >= 245);
  assert.deepEqual(monthsAt(47), [5]);
  assert.deepEqual(monthsAt(35), [4]);
  assert.deepEqual(monthsAt(-33), [11, 12]);
});

test("credits go to the end of a place's list, and a newer one takes the old one's place", () => {
  const folder = mkdtempSync(join(tmpdir(), "credits-")), file = join(folder, "place.json"), of = (name) => ({ name, license: "x", url: "https://a.example", used: "Colors" });
  writeFileSync(file, '{\n  "id": "a",\n  "sources": [\n    {"name":"Map"}\n  ],\n  "last": 1\n}\n');
  for (const year of [2025, 2026, 2026]) addSources(folder, [of(`Data ${year}`)]);
  const place = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(place.sources.map((s) => s.name), ["Map", "Data 2026"]);
  assert.equal(place.last, 1);
  rmSync(folder, { recursive: true });
});

test("everything on the map knows about the clear air up high, so a hill is never paler than the mountains behind it", () => {
  const { uniforms } = buildLight();
  assert.deepEqual(uniforms.uHigh.value.toArray(), [0, 0, 0, 0]);
  assert.notEqual(uniforms.uHigh, buildLight().uniforms.uHigh);
});
