// The old masonry of Castelo de São Jorge, as pictures that repeat over its walls: courses of uneven blocks on the towers and walls, and rubble on the foot of the barbican. Every stone is made here from numbers. No photo is used.
import sharp from "sharp";

const { floor, hypot, max, min, abs, sqrt } = Math;
/** One copy of a picture covers this many meters, in this many pixels. */
const SIZE = 8, PIXELS = 1024;
const wrap = (v, n) => ((v % n) + n) % n;
const roll = (x, y, z = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - floor(v); };
/** Soft noise that repeats every `n` steps. */
const soft = (x, y, n, z) => { const i = floor(x), j = floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), r = (a, b) => roll(wrap(a, n), wrap(b, n), z); return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v; };
/** Noise over the picture with patches of about `SIZE / n` meters. */
const cloud = (x, y, n, z) => soft((x / SIZE) * n, (y / SIZE) * n, n, z) * 0.6 + soft((x / SIZE) * n * 2, (y / SIZE) * n * 2, n * 2, z + 9) * 0.4;

/** Rows of different heights, each with blocks of different lengths. */
function courses(heights, [short, long]) {
  const sum = heights.reduce((a, b) => a + b), rows = [];
  let y = 0;
  heights.forEach((h, r) => {
    const tall = (h / sum) * SIZE, ends = [];
    for (let x = 0, i = 0; x < SIZE - short * 0.6; i++) { ends.push(x); x += short + (long - short) * roll(r, i, 3) ** 1.5; }
    rows.push({ y, tall, ends, by: roll(r, 1, 4) * SIZE });
    y += tall;
  });
  /** The stone at a spot, and how far its edge is, in meters. */
  return (x, y) => {
    // Old courses are not quite level, and no edge is straight.
    const v = wrap(y + 0.05 * (soft((x / SIZE) * 8, 0.5, 8, 5) - 0.5) + 0.045 * (cloud(x, y, 32, 6) - 0.5), SIZE), r = max(0, rows.findLastIndex((q) => v >= q.y)), row = rows[r], u = wrap(x + row.by + 0.07 * (cloud(x, y, 32, 7) - 0.5), SIZE), i = max(0, row.ends.findLastIndex((e) => u >= e)), a = row.ends[i], b = row.ends[i + 1] ?? SIZE, w = v - row.y, edge = [min(u - a, b - u), min(w, row.tall - w)], round = 0.05;
    // Corners are worn off.
    return { id: r * 100 + i, edge: edge[0] < round && edge[1] < round ? round - hypot(round - edge[0], round - edge[1]) : min(...edge), up: w / row.tall };
  };
}
/** Stones of every shape: each spot belongs to the nearest of many middles. */
function rubble(n, squat = 1.7) {
  return (x, y) => {
    const u = (x / SIZE) * n + 0.5 * (cloud(x, y, 32, 7) - 0.5), v = (y / SIZE) * n * squat + 0.5 * (cloud(x, y, 32, 8) - 0.5), rows = Math.round(n * squat);
    let one = [9, 0, 0], two = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = floor(u) + i, b = floor(v) + j, p = wrap(a, n), q = wrap(b, rows), d = hypot(a + 0.15 + 0.7 * roll(p, q, 1) - u, b + 0.15 + 0.7 * roll(p, q, 2) - v) - 0.18 * roll(p, q, 3);
      if (d < one[0]) { two = one[0]; one = [d, q * 1000 + p, v - b]; } else two = min(two, d);
    }
    return { id: one[1], edge: ((two - one[0]) * SIZE) / n / 2, up: one[2] };
  };
}

/** Draws the stones in gray that the wall's own color tints. `tints` are the few colors of stone, each as red, green and blue around 1. */
async function picture(stones, { tints, mortar, joint, vary, grime }) {
  const data = Buffer.alloc(PIXELS * PIXELS * 3), sum = [0, 0, 0], out = new Float32Array(PIXELS * PIXELS * 3);
  for (let j = 0; j < PIXELS; j++) for (let i = 0; i < PIXELS; i++) for (const [a, b] of [[0.25, 0.3], [0.75, 0.7]]) {
    const x = ((i + a) / PIXELS) * SIZE, y = ((j + b) / PIXELS) * SIZE, { id, edge, up, soil = 1 } = stones(x, y), kind = tints[floor(roll(id, 7, 1) ** 1.6 * tints.length)];
    // The joint is deep and dark in some places and full of pale mortar in others.
    const full = cloud(x, y, 10, 21), in_ = min(1, max(0, edge / (joint * (0.5 + full)))), face = in_ * in_ * (3 - 2 * in_), pale = mortar * (0.55 + 0.75 * full);
    let v = 1 + (roll(id, 3, 2) - 0.5) * vary + (cloud(x, y, 64, 11) - 0.5) * 0.16 + (cloud(x, y, 160, 12) - 0.5) * 0.14 + (cloud(x, y, 5, 13) - 0.5) * grime;
    // Pits, and a lit upper edge over a shaded lower one.
    v *= 1 - 0.16 * min(1, max(0, (cloud(x, y, 90, 14) - 0.66) * 7));
    v *= 1 + 0.07 * (1 - min(1, edge / 0.05)) * (up < 0.5 ? 1 : -1);
    for (let c = 0; c < 3; c++) out[(j * PIXELS + i) * 3 + c] += (face * v * soil * kind[c] + (1 - face) * pale * [1, 0.97, 0.92][c]) / 2;
  }
  // Its average is a known gray, so a wall keeps its color from far away.
  out.forEach((v, k) => { sum[k % 3] += v / (PIXELS * PIXELS); });
  out.forEach((v, k) => { data[k] = max(0, min(255, (v / sum[k % 3]) * MEAN * 255)); });
  return sharp(data, { raw: { width: PIXELS, height: PIXELS, channels: 3 } }).png().toBuffer();
}
/** Trodden earth: soft patches, grit and fallen needles. */
function earth() {
  const none = (x, y) => ({ id: 5, edge: 1, up: 0.5, soil: 1 + (cloud(x, y, 4, 31) - 0.5) * 0.3 + (cloud(x, y, 11, 32) - 0.5) * 0.3 + (cloud(x, y, 40, 33) - 0.5) * 0.22 + (roll(floor(x * 64), floor(y * 64), 34) > 0.93 ? -0.16 : 0) });
  return picture(none, { tints: [[1, 1, 1]], mortar: 1, joint: 0.01, vary: 0, grime: 0.25 });
}

const MEAN = 0.8;
const LOOKS = {
  blocks: await picture(courses([40, 34, 46, 30, 42, 36, 50, 28, 38, 44, 32, 40, 48, 30, 36, 42, 34, 46, 38, 30, 44], [0.28, 1.05]), { tints: [[1, 1, 1], [1.02, 1.01, 0.98], [1, 0.97, 0.91], [0.94, 0.94, 0.94], [1.06, 1.06, 1.05], [0.99, 0.93, 0.84]], mortar: 0.8, joint: 0.026, vary: 0.17, grime: 0.34 }),
  // The small limestone cubes of Lisbon's pavements, with worn paths, and dry earth under pines.
  cobbles: await picture(rubble(64, 1), { tints: [[1, 1, 1], [0.96, 0.96, 0.96], [1.03, 1.02, 1]], mortar: 0.8, joint: 0.014, vary: 0.2, grime: 0.34 }),
  earth: await earth(),
  rubble: await picture(rubble(24), { tints: [[1, 1, 1], [0.94, 0.94, 0.94], [1.04, 1.02, 0.98], [1.05, 1, 0.92], [0.85, 0.85, 0.86]], mortar: 0.88, joint: 0.04, vary: 0.26, grime: 0.34 }),
};

/** Puts the stones on a finished .glb file from tools.mjs. `lookOf` says which picture a material gets, by its name and color, or nothing. */
export function stoned(file, lookOf) {
  const long = file.readUInt32LE(12), g = JSON.parse(file.subarray(20, 20 + long).toString()), body = file.subarray(28 + long), chunks = [body], used = new Map();
  let at = body.length;
  const add = (b) => { const pad = Buffer.alloc((4 - (b.length % 4)) % 4), view = g.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: b.length }) - 1; chunks.push(b, pad); at += b.length + pad.length; return view; };
  g.images ??= []; g.textures ??= [];
  for (const part of g.meshes[0].primitives) {
    const m = g.materials[part.material], look = m.pbrMetallicRoughness.baseColorTexture ? null : lookOf(m.name, m.pbrMetallicRoughness.baseColorFactor);
    if (!look) continue;
    if (!used.has(look)) used.set(look, g.textures.push({ source: g.images.push({ mimeType: "image/png", bufferView: add(LOOKS[look]) }) - 1 }) - 1);
    const a = g.accessors[part.attributes.POSITION], from = (g.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0), uv = new Float32Array(a.count * 2), p = (k) => [0, 4, 8].map((o) => body.readFloatLE(from + k * 12 + o));
    for (let k = 0; k < a.count; k += 3) {
      const t = [p(k), p(k + 1), p(k + 2)], e = [1, 2].map((i) => t[i].map((v, j) => v - t[0][j])), n = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]], l = hypot(...n) || 1, flat = abs(n[1] / l) > 0.8, w = hypot(n[0], n[2]) || 1;
      // Along the wall and up it. A sloping wall's stones are as tall as on an upright one.
      t.forEach(([x, y, z], i) => uv.set((flat ? [x, z] : [(x * n[2] - z * n[0]) / w, -y / max(0.5, sqrt(1 - (n[1] / l) ** 2))]).map((v) => v / SIZE), (k + i) * 2));
    }
    part.attributes.TEXCOORD_0 = g.accessors.push({ bufferView: add(Buffer.from(uv.buffer)), componentType: 5126, count: a.count, type: "VEC2" }) - 1;
    // After dark the towers stand in golden floodlight, which a picture shows when it is lit. From far away a lamp's surface has that color.
    const lit = m.name.startsWith("flood");
    if (lit) Object.assign(m, { name: "lamp", emissiveFactor: [1, 1, 1] });
    Object.assign(m.pbrMetallicRoughness, { baseColorTexture: { index: used.get(look) }, baseColorFactor: [...brighter(m.pbrMetallicRoughness.baseColorFactor, lit), 1] });
  }
  g.buffers[0].byteLength = at;
  let head = JSON.stringify(g); head += " ".repeat((4 - (Buffer.byteLength(head) % 4)) % 4);
  const u = (...v) => Buffer.from(new Uint32Array(v).buffer);
  return Buffer.concat([u(0x46546c67, 2, 28 + head.length + at, head.length, 0x4e4f534a), Buffer.from(head), u(at, 0x004e4942), ...chunks]);
}
/** The viewer draws plain stone a little brighter and warmer than its color says, but not a picture. So that is done here, and the picture's own gray is taken out. Under floodlight it is warmer still. */
function brighter([r, g, b], lit) {
  const curve = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), line = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return [r, g, b].map((v, i) => line(min(1, (curve(v) ** 0.9 * (lit ? [1.03, 0.965, 0.87] : [1.02, 1, 0.95])[i]) / MEAN)));
}

/** The same drawing, with its stones on. */
export const withStones = (draw, lookOf) => (d) => { draw(d); const save = d.save; d.save = () => stoned(save.call(d), lookOf); };
if (process.argv[2] === "--pictures") for (const [name, png] of Object.entries(LOOKS)) await sharp(png).toFile(`${process.argv[3]}/${name}.png`);
