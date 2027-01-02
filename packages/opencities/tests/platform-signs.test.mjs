import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { mappedPlatforms, platformMounts, POST } from "../src/engine/platform-signs.ts";
import { platformOf } from "../src/engine/footing.ts";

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

function canvases(t, measure = (text) => text.length * 15) {
  const before = globalThis.document, sheets = [];
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      const sheet = { fills: [], text: [], getContext: () => pen };
      const pen = {
        save() {}, translate() {}, beginPath() {}, rect() {}, clip() {}, restore() {},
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
  assert.deepEqual(mounts(notched(14)), [], "a notch outside the posts still makes the board overhang");
  const [fit] = mounts(notched(31));
  assert.equal(fit.x, 15, "try the next candidate when the middle overhangs");
  assert.ok(Math.abs(fit.left - (33 + fit.x - POST)) < 1e-9);
  assert.ok(Math.abs(fit.right - (33 + fit.x + POST)) < 1e-9);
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
