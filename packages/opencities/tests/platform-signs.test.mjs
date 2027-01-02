import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { mappedPlatforms, platformMounts, POST } from "../src/engine/platform-signs.ts";
import { flushingPanels } from "../src/engine/flushing-panels.ts";
import { footingOf, platformOf } from "../src/engine/footing.ts";
import { stationBoardRatio } from "../src/engine/explore/signs/station-board.js";
import { stationBoardFromTDK } from "../src/engine/explore/signs/tdk.js";

function packed(outline) {
  let before = [0, 0, 0];
  return outline.flatMap(([x, z, y = 0]) => {
    const next = [x, -z, y].map((m) => Math.round(m * 10)), delta = next.map((dm, i) => dm - before[i]);
    before = next;
    return delta;
  });
}

const deck = (x = 0, length = 40, width = 4) =>
  packed([[x, 0], [x + length, 0], [x + length, width], [x, width]]);

function canvases(t, measure = (text) => text.length * 15, fonts) {
  const before = globalThis.document, sheets = [];
  globalThis.document = {
    ...(fonts && { fonts }),
    createElement(tag) {
      assert.equal(tag, "canvas");
      const sheet = { fills: [], text: [], rects: [], getContext: () => pen };
      const pen = {
        canvas: sheet, rotate() {},
        save() {}, translate() {}, beginPath() {}, rect(x, y, width, height) { sheet.rects.push({ width, height }); }, clip() {}, restore() {},
        fillRect() { sheet.fills.push(this.fillStyle); },
        measureText(name) { return { width: measure(name) }; },
        fillText(name) { sheet.text.push({ name, color: this.fillStyle, font: this.font }); },
      };
      sheets.push(sheet);
      return sheet;
    },
  };
  t.after(() => { if (before) globalThis.document = before; else delete globalThis.document; });
  return sheets;
}

test("mapped names are optional and neutral plates use the original Unicode", (t) => {
  assert.equal(mappedPlatforms({ platforms: [deck()], platformNames: [[0, "w1", "London"]] }).group.children.length, 0);
  const sheets = canvases(t, () => 800);
  assert.equal(mappedPlatforms({ platforms: [deck()] }).group.children.length, 0);
  assert.equal(sheets.length, 0);

  const name = "東京・新宿  Ło\u0301dź";
  const signs = mappedPlatforms({
    platforms: [deck(), deck(50), deck(100)],
    platformNames: [[-1, "w1", "Outside"], [0.5, "w2", "Not an index"], [1, "r1", name], [1, "r2", "Duplicate"], [2, "r3", " "], [3, "w3", "Outside"]],
  });
  t.after(signs.dispose);
  assert.equal(signs.group.children.length, 1);
  assert.equal(sheets.length, 1);
  const [{ fills, text }] = sheets;
  assert.deepEqual(fills, ["#687477", "#292c30"]);
  assert.deepEqual(text.map(({ name, color }) => [name, color]), [[name, "#fff"]]);
  assert.ok(Number.parseFloat(text[0].font.split(" ")[1]) < 20, "long names shrink instead of losing letters");
  const box = signs.group.children[0].geometry;
  box.computeBoundingBox();
  assert.ok(box.boundingBox.min.x > 50 && box.boundingBox.max.x < 90, "the name follows its platform index");
});

test("a board fits wholly over its deck and both posts meet the sloped surface", () => {
  const notched = (end) => packed([
    [-end, -2, 2], [end, -2, 2 + 2 * end], [end, 2, 2 + 2 * end],
    [1.1, 2, 3.1 + end], [1.1, -0.2, 3.1 + end], [1, -0.2, 3 + end],
    [1, 2, 3 + end], [-end, 2, 2],
  ]);
  const mounts = (flat) => [...platformMounts(platformOf(flat))];
  assert.deepEqual(mounts(deck(0, 2.2)), []);
  assert.deepEqual(mounts(deck(0, 40, 2)), []);
  for (const end of [14, 31]) {
    const signs = mounts(notched(end));
    assert.ok(signs.some((s) => s.x < 0) && signs.some((s) => s.x > 0));
    for (const fit of signs) {
      assert.ok(fit.x + 1.2 < 1 || fit.x - 1.2 > 1.1, "even a notch between the board edge and post is clear");
      assert.ok(Math.abs(fit.left - (2 + end + fit.x - POST)) < 1e-9);
      assert.ok(Math.abs(fit.right - (2 + end + fit.x + POST)) < 1e-9);
    }
  }
});

test("narrow side platforms keep a clear lane and shift a board around a stair instead of losing the bay", () => {
  const platform = platformOf(deck(0, 60, 1.6));
  const signs = [...platformMounts(platform, undefined, { track: { x: 30, z: -2 }, blocked: (x) => Math.abs(x - 30) < 1 })];
  assert.equal(signs.length, 5);
  for (const s of signs) {
    assert.ok(s.z > 1.4 && s.z < 1.56);
    assert.ok(Math.abs(s.x - 30) > 2.2);
  }
  for (let x = 0; x <= 60; x++) assert.ok(signs.some((s) => Math.abs(x - s.x) <= 8));
});

test("a narrow island can hang a board from a tunnel roof, never from another deck or open air", (t) => {
  canvases(t);
  const show = (kind, y) => {
    const platform = packed([[0, 1.7, -5.2], [40, 1.7, -5.2], [40, 2.9, -5.2], [0, 2.9, -5.2]]);
    const data = { tracks: [[kind, ...packed([[0, 0, y], [40, 0, y]])]], platforms: [platform], platformNames: [[0, "r20", "Ashby"]] };
    const signs = mappedPlatforms(data, undefined, undefined, footingOf(data, () => 0));
    t.after(signs.dispose);
    return signs.group.children;
  };
  assert.equal(show(1, -6).length, 0);
  assert.equal(show(9, -12).length, 0);
  const [board] = show(9, -6);
  assert.ok(board);
  board.geometry.computeBoundingBox();
  assert.ok(board.geometry.boundingBox.min.y >= -5.2 + 2.09);
  assert.ok(board.geometry.boundingBox.max.y >= -6 + 4.8 - 0.01);
});

test("many platform names fit bounded atlas pages; a repeated name reuses its cell", (t) => {
  const sheets = canvases(t), count = 180;
  const platforms = Array.from({ length: count + 1 }, (_, i) => deck(i * 50));
  const signs = mappedPlatforms({
    platforms,
    platformNames: platforms.map((_, i) => [i, `w${i + 1}`, `Station ${i % count}`]),
  });
  const { group, dispose } = signs, root = new Group();
  t.after(dispose);
  root.add(group);
  assert.ok(sheets.length > 1);
  assert.equal(group.children.length, sheets.length);
  assert.ok(sheets.every(({ width, height }) => width <= 2048 && height <= 1024));
  assert.equal(sheets.flatMap(({ text }) => text).length, count);
  const [first] = group.children;
  first.geometry.computeBoundingBox();
  assert.ok(first.geometry.boundingBox.min.x < 50 && first.geometry.boundingBox.max.x > count * 50,
    "both occurrences of the label mount on the same page");

  const resources = group.children.flatMap(({ geometry, material }) => [geometry, material, material.map]);
  const disposed = new Set();
  for (const resource of resources) resource.addEventListener("dispose", () => disposed.add(resource));
  dispose();
  assert.equal(group.parent, null);
  assert.deepEqual(disposed, new Set(resources));
});

test("branded boards keep their own labels and dimensions beside neutral ones", (t) => {
  const sheets = canvases(t), drawn = [];
  const boards = {
    stationBoardRatio(system) { return system === "tube" ? 3 : 8; },
    stationBoardFonts() { return []; },
    drawStationBoard(ctx, system, sign, width, height) {
      drawn.push({ system, ...sign, width, height });
      ctx.fillText(`${system}: ${sign.name} ${sign.code ?? ""}`, width / 2, height / 2);
    },
  };
  const signs = mappedPlatforms({
    platforms: Array.from({ length: 5 }, (_, i) => deck(i * 50)),
    platformNames: [
      [0, "w1", "Central"],
      [1, "w2", "Central", { system: "nyc", code: "A" }],
      [2, "w3", "Central", { system: "tube", name2: "East", code: "X" }],
      [3, "w4", "Central", { system: "tube", name2: "East", code: "X" }],
      [4, "w5", "Central", { system: "tube", name2: "East", code: "Y" }],
    ],
  }, undefined, boards);
  t.after(signs.dispose);
  assert.equal(sheets.length, 2);
  assert.deepEqual(drawn.map(({ system, code, width, height }) => [system, code, width, height]),
    [["nyc", "A", 384, 48], ["tube", "X", 384, 128], ["tube", "Y", 384, 128]]);
  assert.equal(sheets.flatMap(({ text }) => text).length, 4, "matching tube boards reuse one cell, but neutral and other systems do not");
  const tube = sheets.find(({ rects }) => rects[0].height === 128);
  assert.ok(tube);
  assert.ok(sheets.every(({ width, height }) => width <= 2048 && height <= 1024));
  const mesh = signs.group.children.find(({ material }) => material.map.image === tube);
  mesh.geometry.computeBoundingBox();
  assert.ok(Math.abs(mesh.geometry.boundingBox.max.y - 2.9) < 1e-5, "the world board is 2.4 / 3 meters high");
  const points = mesh.geometry.attributes.position;
  const first = Math.min(...Array.from({ length: points.count }, (_, i) => points.getX(i)));
  for (const start of [0, 24, 48]) {
    const xs = Array.from({ length: 24 }, (_, i) => points.getX(start + i));
    assert.ok(first > 100 && Math.min(...xs) >= first && Math.max(...xs) <= first + 2.4 + 1e-5,
      "both posts and the board stay within the 2.4 m mount");
  }
});

test("a Paris plaque keeps its own proportions on the atlas and in the station", (t) => {
  const sheets = canvases(t);
  const rows = ["Tour Eiffel", ""].map((subtitle, i) => {
    const { system, sign: { name, ...label } } = stationBoardFromTDK({
      style: { preset: "paris_metro" }, station: { name: "Bir-Hakeim", subtitle },
    });
    return [i, "w1", name, { system, ...label }];
  });
  rows.push([2, "w1", "Bir-Hakeim", { system: "metro" }]);
  const signs = mappedPlatforms({ platforms: rows.map((_, i) => deck(i * 50)), platformNames: rows },
    undefined, { stationBoardRatio, drawStationBoard() {} });
  t.after(signs.dispose);
  assert.equal(sheets.length, 3);
  for (const [i, ratio] of [670 / 188, 670 / 219, stationBoardRatio("metro")].entries()) {
    const { geometry, material } = signs.group.children[i];
    const [{ width, height }] = material.map.image.rects;
    assert.ok(Math.abs(height - width / ratio) <= 0.5);
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox.max.y - 2.1 - 2.4 / ratio) < 1e-5);
  }
});

test("two services at one station share a texture only if the badge and color agree", (t) => {
  canvases(t);
  const drawn = [], boards = {
    stationBoardRatio: () => 4, stationBoardFonts: () => [],
    drawStationBoard(ctx, system, sign) { drawn.push(sign); },
  };
  const labels = [["TCL", "#f7943e"], ["TML", "#923011"], ["TCL", "#f7943e"]];
  const signs = mappedPlatforms({
    platforms: labels.map((_, i) => deck(i * 50)),
    platformNames: labels.map(([line, lineColor], i) => [i, "r1", "南昌", { system: "mtr", name2: "Nam Cheong", lines: [line], lineColor }]),
  }, undefined, boards);
  t.after(signs.dispose);
  assert.deepEqual(drawn, [
    { name: "南昌", name2: "Nam Cheong", lines: ["TCL"], lineColor: "#f7943e" },
    { name: "南昌", name2: "Nam Cheong", lines: ["TML"], lineColor: "#923011" },
  ]);
});

test("taller branded boards spill into bounded atlas pages", (t) => {
  const sheets = canvases(t), count = 45;
  const boards = {
    stationBoardRatio: () => 2,
    stationBoardFonts: () => [],
    drawStationBoard(ctx, _, { name }, width, height) { ctx.fillText(name, width / 2, height / 2); },
  };
  const signs = mappedPlatforms({
    platforms: Array.from({ length: count }, (_, i) => deck(i * 50)),
    platformNames: Array.from({ length: count }, (_, i) => [i, `w${i}`, `Stop ${i}`, { system: "tube" }]),
  }, undefined, boards);
  t.after(signs.dispose);
  assert.equal(signs.group.children.length, 3);
  assert.equal(sheets.flatMap(({ text }) => text).length, count);
  assert.ok(sheets.every(({ width, height, rects }) => width <= 2048 && height <= 1024
    && rects.every(({ width, height }) => width === 384 && height === 192)));
});

function pendingFont(t) {
  const fonts = new Set(), sheets = canvases(t, undefined, fonts), before = globalThis.FontFace;
  let started, finish;
  const loading = new Promise((resolve) => { started = resolve; });
  globalThis.FontFace = class {
    constructor(family, source, { weight }) {
      this.family = family; this.source = source; this.weight = weight; this.status = "unloaded";
      started(this);
    }
    load() {
      return new Promise((resolve) => { finish = () => { this.status = "loaded"; resolve(this); }; });
    }
  };
  t.after(() => { if (before) globalThis.FontFace = before; else delete globalThis.FontFace; });
  return { fonts, sheets, loading, finish: () => finish() };
}

test("Hunters Point repaints its mosaic in Cinzel when the font arrives, unless disposed", async (t) => {
  const { sheets, loading, finish } = pendingFont(t);
  const track = [], panels = flushingPanels([], [track], (p) => p.x);
  const edge = { station: true, wide: 3 };
  panels.wallSigns(track, [{ x: 0, y: 0, z: 0 }, { x: 24, y: 0, z: 0 }], [[0, 1], [0, 1]], [[edge, edge], [edge, edge]]);
  const live = panels.platforms("https://example.org/viewer/"), removed = panels.platforms("https://example.org/viewer/");
  t.after(live.dispose);
  removed.dispose();
  const texture = live.group.children[0].material.map, version = texture.version;
  assert.equal(sheets[0].text[0].name, "HUNTERS · PT · AVE.");
  assert.match((await loading).source, /viewer\/cinzel-latin-600-normal\.woff2/);
  finish();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(texture.version, version + 1);
  assert.match(sheets[0].text.at(-1).font, /SMS Cinzel/);
  assert.equal(sheets[1].text.length, 1);
});

test("branded fonts repaint fallback boards once without holding up mounting or reviving disposed signs", async (t) => {
  const { fonts, sheets, loading, finish } = pendingFont(t);
  const drawn = [], board = {
    stationBoardRatio: () => 4,
    stationBoardFonts: () => [{ family: "SMS Test Board", weight: 600, file: "test-board.woff2" }],
    drawStationBoard() { drawn.push(fonts.size); },
  };
  const data = { platforms: [deck()], platformNames: [[0, "w1", "Central", { system: "tube" }]] };
  const live = mappedPlatforms(data, "https://example.org/font-files", board);
  const removed = mappedPlatforms(data, "https://example.org/font-files", board);
  t.after(live.dispose);
  t.after(removed.dispose);
  const liveTexture = live.group.children[0].material.map, removedTexture = removed.group.children[0].material.map;
  const oldVersion = liveTexture.version;
  removed.dispose();
  assert.deepEqual(drawn, [0, 0], "fallback boards are ready before the font promise");
  const face = await loading;
  assert.match(face.source, /https:\/\/example\.org\/font-files\/test-board\.woff2/);
  finish();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(drawn, [0, 0, 1]);
  assert.equal(liveTexture.version, oldVersion + 1);
  assert.equal(removedTexture.version, oldVersion);
  assert.equal(sheets.length, 2);
});
