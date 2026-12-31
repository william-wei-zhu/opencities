import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { checkApproaches, checkDistrict } from "../src/check-district.mjs";

const source = [6, 40,20,10, 52,20,11, 64,20,10];
const replacement = [6, 40,20,10, 46,20,10, 52,20,10, 64,20,10];

test("an approach may adjust the grade along one exact deck, retaining its width and ends", () => {
  const change = { source, replacement };
  checkApproaches([[1], source.slice()], [change]);
  for (const decks of [[], [source, source], [source.with(3, 10.1)]]) assert.throws(() => checkApproaches(decks, [change]), /match exactly/);
  assert.throws(() => checkApproaches([source], [change, change]), /once/);
  for (const row of [replacement.with(0, 7), replacement.with(3, 11), replacement.with(-1, 0), replacement.slice(1),
      replacement.with(8, NaN), replacement.with(5, 33), replacement.toSpliced(7, 3), replacement.toSpliced(7, 0, 45,20,11)]) {
    assert.throws(() => checkApproaches([source], [{ source, replacement: row }]));
  }
});

const digest = (data) => ({ bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") });
function triangle(change) {
  const data = Buffer.alloc(44);
  data.writeFloatLE(1, 12);
  data.writeFloatLE(1, 28);
  data.writeUInt16LE(1, 38);
  data.writeUInt16LE(2, 40);
  const scene = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "Roof slab.003" }],
    buffers: [{ byteLength: data.length }], bufferViews: [{ buffer: 0, byteLength: 36, byteOffset: 0 }, { buffer: 0, byteLength: 6, byteOffset: 36 }],
    accessors: [{ bufferView: 0, type: "VEC3", count: 3, componentType: 5126 }, { bufferView: 1, type: "SCALAR", count: 3, componentType: 5123 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }], materials: [{ name: "Tile" }],
    images: [{ uri: "tile.png", mimeType: "image/png" }],
  };
  change?.(scene, data);
  const raw = JSON.stringify(scene), json = Buffer.from(raw.padEnd(Math.ceil(raw.length / 4) * 4));
  const size = 28 + json.length + data.length, head = Buffer.alloc(20), bin = Buffer.alloc(8);
  head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(size, 8); head.writeUInt32LE(json.length, 12); head.write("JSON", 16);
  bin.writeUInt32LE(data.length); bin.write("BIN", 4);
  return Buffer.concat([head, json, bin, data]);
}

test("district assets must match the manifest, stay within the folder and decode within budget", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "district-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (name, data) => writeFileSync(join(dir, name), data);
  const texture = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  function check(changeIndex, changeModel, image = texture) {
    const raw = triangle(changeModel), packed = gzipSync(raw);
    const near = { ...digest(packed), url: "roof.glb.gz", decodedBytes: raw.length, draws: 1, triangles: 1, vertices: 3, textures: ["tile.png"], materials: ["Tile"] };
    const index = { version: 1, origin: [0,0,0], linear: [1,0,0,1], rings: [[[0,0],[1,0],[0,1]]], textures: { "tile.png": digest(image) },
      tiles: [{ id: "roof", min: [0,0,0], max: [1,1,1], center: [.5,.5,.5], water: [], near }] };
    changeIndex?.(index, near);
    write("index.json", JSON.stringify(index));
    write("approaches.json", JSON.stringify([{ source, replacement }]));
    write("roof.glb.gz", packed);
    write("tile.png", image);
    checkDistrict(dir, true, [source]);
  }
  check();
  check(i => i.floors = { roof: { Roof_slab: { maxY: 3, soffitAbove: 1, minDoubleArea: 60 } } });
  assert.throws(() => check(i => i.floors = { unknown: {} }), /floor tile/);
  assert.throws(() => check(i => i.floors = { roof: { missing: {} } }), /floor node/);
  for (const rule of [{ minDoubleArea: "10" }, { maxY: null }, { other: 2 }, []]) {
    assert.throws(() => check(i => i.floors = { roof: { Roof_slab: rule } }), /floor/);
  }
  assert.throws(() => checkDistrict(dir, undefined, [source]), /district/);
  assert.throws(() => checkDistrict(dir, true, []), /match exactly/);
  assert.throws(() => check(i => i.linear.fill(0)), /scale/);
  assert.throws(() => check(i => i.rings[0][1][0] = 0), /mask/);
  assert.throws(() => check((i, f) => f.url = "../roof.glb.gz"), /local tile/);
  assert.throws(() => check((i, f) => f.sha256 = ""), /SHA-256/);
  assert.throws(() => check((i, f) => f.decodedBytes = 50000000), /exceeds/);
  assert.throws(() => check((i, f) => f.triangles++), /triangle count/);
  assert.throws(() => check(null, g => g.images[0].uri = "https://example.org/tile.png"), /local texture/);
  assert.throws(() => check(null, g => g.buffers[0].uri = "data:"), /embedded/);
  assert.throws(() => check(null, g => g.nodes[0].children = [0]), /flat mesh/);
  assert.throws(() => check(null, (_, b) => b.writeUInt16LE(3, 40)), /outside/);
  assert.throws(() => check(null, null, Buffer.from("invalid")), /PNG/);
  write("unrelated.js", "");
  assert.throws(() => check(), /unexpected/);
});
