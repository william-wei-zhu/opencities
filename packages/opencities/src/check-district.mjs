// The viewer accepts a flat scene of indexed triangles, plus local PNGs. Check the
// actual files before publishing them, including the sizes inside the gzip stream.
import assert from "node:assert/strict";
import { PropertyBinding } from "three";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { crc32, gunzipSync } from "node:zlib";

const MB = 1024 * 1024, vector = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x) && Math.abs(x) < 50000);
const list = (v, max) => Array.isArray(v) && v.length > 0 && v.length <= max;
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Bridge edits may change the grade and insert samples along the same alignment. */
export function checkApproaches(decks, entries) {
  assert(list(entries, 32), "approaches.json needs 1 to 32 deck edits");
  const seen = new Set(), row = (a) => list(a, 1024) && a.length >= 7 && a.length % 3 === 1 && vector(a, a.length);
  for (const { source, replacement } of entries) {
    assert(row(source) && row(replacement), "expected a width and at least two finite [east, north, height] triples");
    const matches = decks.filter((d) => same(d, source));
    assert(matches.length === 1 && !seen.has(matches[0]), "each approach must match exactly one original deck, once");
    seen.add(matches[0]);
    assert(same(source.slice(0, 4), replacement.slice(0, 4)) && same(source.slice(-3), replacement.slice(-3)), "keep the deck width and endpoints");
    let next = 4, previous = 0;
    for (let i = 4; i < replacement.length; i += 3) {
      const x = replacement[i], y = replacement[i + 1], a = source[next - 3], b = source[next - 2];
      if (x === source[next] && y === source[next + 1]) { next += 3; previous = 0; continue; }
      const dx = source[next] - a, dy = source[next + 1] - b;
      const t = ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy);
      assert(t > previous && t < 1 && Math.hypot(x - a - t * dx, y - b - t * dy) <= 1, "keep added samples on the deck");
      previous = t;
    }
    assert(next === source.length, "keep every original deck position");
  }
}

function png(bytes) {
  assert(bytes.toString("hex", 0, 16) === "89504e470d0a1a0a0000000d49484452" &&
    bytes.toString("hex", bytes.length - 12) === "0000000049454e44ae426082", "expected a PNG");
  for (let at = 8; at < bytes.length;) {
    const end = at + 8 + bytes.readUInt32BE(at), kind = bytes.toString("latin1", at + 4, at + 8);
    assert(end + 4 <= bytes.length && (at === 8 ? kind === "IHDR" : end + 4 === bytes.length ? kind === "IEND" && at > 33 : kind === "IDAT") &&
      crc32(bytes.subarray(at + 4, end)) === bytes.readUInt32BE(end), "expected intact PNG image chunks");
    at = end + 4;
  }
  for (const n of [16, 20]) assert(bytes.readUInt32BE(n) > 0 && bytes.readUInt32BE(n) <= 1024, "texture exceeds 1024 pixels");
}

const record = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
function model(file, compressed, textures, floors) {
  const b = gunzipSync(compressed, { maxOutputLength: 12 * MB });
  assert(b.length === file.decodedBytes && b.toString("latin1", 0, 4) === "glTF" && b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length, "expected a GLB 2.0 of the declared size");
  const end = 20 + b.readUInt32LE(12), bin = b.subarray(end + 8);
  assert(end <= MB && b.readUInt32LE(16) === 0x4e4f534a && b.readUInt32LE(end) === bin.length && b.readUInt32LE(end + 4) === 0x004e4942, "expected JSON and binary chunks");
  const g = JSON.parse(b.toString("utf8", 20, end), (key, value) => {
    assert(key !== "extensions" && key !== "extras", "use plain glTF without extensions or custom properties");
    return value;
  });
  assert(g.scene === 0 && g.asset.version === "2.0" && g.buffers.length === 1 && g.buffers[0].uri === undefined && g.buffers[0].byteLength === bin.length, "use one embedded buffer");
  assert(list(g.accessors, 128) && list(g.bufferViews, 132) && !g.extensionsUsed && !g.extensionsRequired && !g.animations && !g.skins, "use static meshes without extensions");
  assert(list(g.nodes, 32) && g.nodes.length === file.draws && g.scenes.length === 1 && g.meshes.length === file.draws &&
    same(g.scenes[0].nodes, g.nodes.map((_, i) => i)), "expected one flat scene with one node per draw");
  assert(same(g.materials.map((m) => m.name).sort(), [...file.materials].sort()), "material names disagree");
  for (const v of g.bufferViews) {
    assert(v.buffer === 0 && Number.isInteger(v.byteOffset) && v.byteOffset >= 0 && Number.isInteger(v.byteLength) && v.byteLength > 0 &&
      v.byteOffset + v.byteLength <= bin.length && !v.byteStride, "invalid buffer view");
  }
  for (const a of g.accessors) {
    const stride = a.type === "SCALAR" ? ({ 5123: 2, 5125: 4 })[a.componentType] : a.componentType === 5126 && ({ VEC2: 8, VEC3: 12 })[a.type];
    assert(stride && !a.sparse && !a.byteOffset && Number.isInteger(a.count) && a.count > 0 && a.count * stride === g.bufferViews[a.bufferView].byteLength, "invalid mesh accessor");
  }
  if (floors !== undefined) {
    // Match GLTFLoader and walkOn, which drops the numeric suffix of a duplicated Blender name.
    const nodes = new Set(g.nodes.map((n) => PropertyBinding.sanitizeNodeName(n.name).replace(/\d{3}$/, "")));
    assert(record(floors), "expected a map of floor nodes");
    for (const [node, rule] of Object.entries(floors)) {
      assert(nodes.has(node) && record(rule), "unknown floor node or invalid rule");
      for (const [key, value] of Object.entries(rule)) {
        assert(["maxY", "soffitAbove", "minDoubleArea"].includes(key) && Number.isFinite(value), "invalid floor property");
      }
    }
  }
  let vertices = 0, triangles = 0;
  for (const [i, node] of g.nodes.entries()) {
    assert(node.mesh === i && !node.children && (!node.translation || vector(node.translation, 3)) && g.meshes[i].primitives.length === 1, "expected a flat mesh");
    const p = g.meshes[i].primitives[0], pos = g.accessors[p.attributes.POSITION], indices = g.accessors[p.indices];
    assert((p.mode ?? 4) === 4 && !p.targets && g.materials[p.material] && pos.type === "VEC3" && indices.type === "SCALAR" && indices.count % 3 === 0, "expected indexed triangles");
    const offset = g.bufferViews[indices.bufferView].byteOffset, wide = indices.componentType === 5125;
    const values = wide ? new Uint32Array(bin.buffer, bin.byteOffset + offset, indices.count) : new Uint16Array(bin.buffer, bin.byteOffset + offset, indices.count);
    for (const n of values) if (n >= pos.count) throw new Error("triangle points outside the mesh");
    vertices += pos.count;
    triangles += indices.count / 3;
  }
  assert(vertices === file.vertices && triangles === file.triangles && vertices <= 400000 && triangles <= 250000, "wrong or excessive vertex or triangle count");
  const names = [];
  assert((g.images?.length ?? 0) <= 4 && (g.textures?.length ?? 0) <= 4, "too many images");
  for (const image of g.images ?? []) {
    assert(image.mimeType === "image/png", "only PNG images are supported");
    if (image.uri !== undefined) {
      assert(image.bufferView === undefined && textures.has(image.uri), "use only a declared local texture");
      names.push(image.uri);
    } else {
      const view = g.bufferViews[image.bufferView];
      png(bin.subarray(view.byteOffset, view.byteOffset + view.byteLength));
    }
  }
  assert(same(names.sort(), [...file.textures].sort()), "texture names disagree");
}

export function checkDistrict(folder, enabled, decks) {
  assert(enabled === true && lstatSync(folder).isDirectory(), 'needs "district": true and a real directory');
  const files = new Set(readdirSync(folder));
  let total = 0, decoded = 0;
  function read(name, limit, meta) {
    assert(files.delete(name), `missing or repeated ${name}`);
    const path = join(folder, name), stat = lstatSync(path);
    total += stat.size;
    assert(stat.isFile() && stat.size <= limit && total <= 14 * MB, `expected a regular file within the district budget at ${name}`);
    const bytes = readFileSync(path);
    if (meta) assert(meta.bytes === bytes.length && createHash("sha256").update(bytes).digest("hex") === meta.sha256, `wrong size or SHA-256 for ${name}`);
    return bytes;
  }
  const index = JSON.parse(read("index.json", 65536));
  assert(index.version === 1 && vector(index.origin, 3) && vector(index.linear, 4), "invalid placement");
  const [a, b, c, d] = index.linear;
  assert(Math.abs(a * d - b * c) > 0.9 && Math.abs(a * d - b * c) < 1.1 && index.linear.every((v) => Math.abs(v) <= 1.1), "invalid map scale");
  assert(list(index.rings, 16) && index.rings.every((r) => list(r, 512) && r.length >= 3 && r.every((v) => vector(v, 2))), "invalid district outline");
  const span = (i) => { const values = index.rings.flat().map((p) => p[i]); return Math.max(...values) - Math.min(...values); };
  assert(span(0) >= 1 && span(1) >= 1 && span(1) <= 2 * span(0), "invalid mask dimensions");
  if (files.has("approaches.json")) checkApproaches(decks, JSON.parse(read("approaches.json", 65536)));
  const textures = new Set(Object.keys(index.textures)), used = new Set(), planes = new Set();
  assert(textures.size <= 8 && list(index.tiles, 16), "too many textures or missing tiles");
  for (const name of textures) {
    assert(/^[a-z][a-z0-9_-]{0,47}\.png$/.test(name) && index.textures[name], "expected a local PNG name and digest");
    png(read(name, MB, index.textures[name]));
  }
  if (index.floors !== undefined) assert(record(index.floors) && Object.keys(index.floors).every((id) => index.tiles.some((tile) => tile.id === id)), "unknown floor tile");
  if (index.elevated !== undefined) assert(list(index.elevated, 16) && index.elevated.every(id => Object.hasOwn(index.floors ?? {}, id)), "unknown elevated component");
  // Most tiles are drawn at a distance. Budget the whole set, including shared textures once.
  const distant = new Set();
  let coarse = 0, detailed = 0, transfer = 0;
  for (const tile of index.tiles) {
    assert(typeof tile.id === "string" && /^[a-z][a-z0-9_-]{0,47}$/.test(tile.id), "invalid tile name");
    assert([tile.min, tile.max, tile.center].every((v) => vector(v, 3)) &&
      tile.center.every((v, i) => tile.min[i] <= v && v <= tile.max[i]), "invalid tile bounds");
    assert(Array.isArray(tile.water) && tile.water.length <= 8, "invalid water list");
    for (const w of tile.water) {
      planes.add(w.y);
      assert(planes.size <= 2 && Number.isFinite(w.y) && w.y >= tile.min[1] && w.y <= tile.max[1] && tile.near.materials.includes(w.material), "invalid water plane");
    }
    for (const key of tile.far === undefined ? ["near"] : ["near", "far"]) {
      const level = tile[key];
      assert(level.url === tile.id + (key === "far" ? "-distant" : "") + ".glb.gz", "expected a local tile name");
      decoded += level.decodedBytes;
      assert(Number.isInteger(level.decodedBytes) && level.decodedBytes > 0 && decoded <= 42 * MB, "decoded district exceeds 42 MB");
      model(level, read(level.url, 3 * MB, level), textures, index.floors?.[tile.id]);
      for (const name of level.textures) used.add(name);
    }
    const far = tile.far ?? tile.near;
    for (const name of far.textures) distant.add(name);
    assert(far.triangles <= tile.near.triangles, "a distant mesh must not add triangles");
    transfer += far.bytes;
    coarse += far.triangles;
    detailed += tile.near.triangles;
  }
  for (const name of distant) transfer += index.textures[name].bytes;
  assert(transfer <= 5 * MB && coarse <= 300000 && detailed <= 900000, "district exceeds 5 MB distant, 300000 distant or 900000 close triangles");
  assert(used.size === textures.size && !files.size, "unreferenced texture or unexpected district file");
}
