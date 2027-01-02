// Makes a pet light enough for the map, from a 3D model with a skeleton: node site/scripts/art/pets.mjs model.glb site/public/drive/pets/duck.glb
// It keeps the four strongest joints of each corner and a smaller picture. explore/pet-shape.ts reads what it writes. Where the models come from is in site/public/drive/pets/README.md.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const [, , from, to] = process.argv, b = readFileSync(from), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, KIND = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = KIND[a.componentType], k = SIZE[a.type], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? k * T.BYTES_PER_ELEMENT, out = new T(a.count * k); for (let r = 0; r < a.count; r++) out.set(new T(bin.buffer.slice(bin.byteOffset + at + r * step, bin.byteOffset + at + r * step + k * T.BYTES_PER_ELEMENT)), r * k); return { a, out }; };
const views = [], accessors = [], parts = []; let size = 0;
const put = (data) => { const raw = Buffer.from(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength), full = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4)]); views.push({ buffer: 0, byteOffset: size, byteLength: raw.length }); parts.push(full); size += full.length; return views.length - 1; };
const add = (data, componentType, type, more = {}) => { accessors.push({ bufferView: put(data), componentType, type, count: data.length / SIZE[type], ...more }); return accessors.length - 1; };
const p = j.meshes[0].primitives[0], at = Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [k, read(i)])), count = at.POSITION.a.count;
const joints = new Uint8Array(count * 4), weights = new Uint8Array(count * 4);
for (let i = 0; i < count; i++) {
  const all = [0, 1].flatMap((s) => (at[`WEIGHTS_${s}`] ? [0, 1, 2, 3].map((k) => { const w = at[`WEIGHTS_${s}`]; return [at[`JOINTS_${s}`].out[i * 4 + k], w.out[i * 4 + k]]; }) : [])).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = all.reduce((t, x) => t + x[1], 0) || 1;
  let left = 255; all.forEach(([joint, w], k) => { const v = k === 3 ? left : Math.min(left, Math.round((w / sum) * 255)); joints[i * 4 + k] = joint; weights[i * 4 + k] = v; left -= v; });
  const now = weights.subarray(i * 4, i * 4 + 4).reduce((a, c) => a + c, 0); weights[i * 4] += 255 - now;
}
const normal = new Int8Array(count * 4); for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) normal[i * 4 + k] = Math.round(at.NORMAL.out[i * 3 + k] * 127);
const view = put(normal); views[view].byteStride = 4; accessors.push({ bufferView: view, componentType: 5120, normalized: true, type: "VEC3", count }); const nAt = accessors.length - 1;
const index = read(p.indices).out, small = Uint16Array.from(index), { min, max } = at.POSITION.a;
const attributes = { POSITION: add(at.POSITION.out, 5126, "VEC3", { min, max }), NORMAL: nAt, TEXCOORD_0: add(Uint16Array.from(at.TEXCOORD_0.out, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)), 5123, "VEC2", { normalized: true }), JOINTS_0: add(joints, 5121, "VEC4"), WEIGHTS_0: add(weights, 5121, "VEC4", { normalized: true }) };
const indices = add(small, 5123, "SCALAR"), inverse = add(read(j.skins[0].inverseBindMatrices).out, 5126, "MAT4");
const iv = j.bufferViews[j.images[0].bufferView], picture = await sharp(bin.subarray(iv.byteOffset, iv.byteOffset + iv.byteLength)).resize(1024).webp({ quality: 76 }).toBuffer();
const out = { asset: { version: "2.0" }, scene: 0, scenes: j.scenes, nodes: j.nodes, meshes: [{ primitives: [{ attributes, indices, material: 0 }] }], skins: [{ ...j.skins[0], inverseBindMatrices: inverse }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }], images: [{ bufferView: put(picture), mimeType: "image/webp" }], bufferViews: views, accessors, buffers: [{ byteLength: 0 }] };
out.buffers[0].byteLength = size;
const text = Buffer.from(JSON.stringify(out)), words = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]), body = Buffer.concat(parts), head = Buffer.alloc(20), mid = Buffer.alloc(8);
head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + words.length + body.length, 8); head.writeUInt32LE(words.length, 12); head.write("JSON", 16); mid.writeUInt32LE(body.length, 0); mid.write("BIN\0", 4);
writeFileSync(to, Buffer.concat([head, words, mid, body]));
console.log(`${to}: ${Math.round(readFileSync(to).length / 1000)} KB, picture ${Math.round(picture.length / 1000)} KB, ${small.length / 3} triangles`);
