import { type BufferGeometry, Color, Vector3 } from "three";
import { tileOf } from "../src/engine/grid.ts";

export type Kind = "ground" | "green" | "water" | "roads" | "buildings" | "landmarks" | "sand" | "piers" | "bridges";
export type Tier = "overview" | "district" | "street";
type Piece = { geometry: BufferGeometry; id?: string; color?: Color; indices: number[] };
type Tile = { layers: Map<string, Piece[]>; trees: number[][] };

export function grid(center: [number, number], tier: Tier, anchors: Map<string, number[]>) {
  const tiles = new Map<string, Tile>(), zoom = { overview: 12, district: 15, street: 17 }[tier];
  const wide = 111320 * Math.cos(center[0] * Math.PI / 180);
  function keyOf(x: number, z: number) {
    const [i, j] = tileOf([center[0] - z / 111320, center[1] + x / wide], zoom);
    return `${zoom}_${i}_${j}`;
  }
  function at(x: number, z: number) {
    const key = keyOf(x, z);
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, tile = { layers: new Map(), trees: [] });
    return tile;
  }
  function add(kind: Kind, geometry: BufferGeometry, tone?: string, id?: string, owner?: Tile, p = geometry.getAttribute("position")) {
    const index = geometry.index?.array;
    if (id && p.count) {
      if (!anchors.has(id)) anchors.set(id, [p.getX(0), p.getZ(0)]);
      const [x, z] = anchors.get(id)!;
      owner = at(x, z);
    }
    const pieces = new Map<Tile, Piece>(), color = tone ? new Color(tone) : undefined;
    for (let i = 0; i < (index?.length ?? p.count); i += 3) {
      const a = index?.[i] ?? i, b = index?.[i + 1] ?? i + 1, c = index?.[i + 2] ?? i + 2;
      const tile = owner ?? at((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3);
      let piece = pieces.get(tile);
      if (!piece) {
        pieces.set(tile, piece = { geometry, color, id, indices: [] });
        const layer = tile.layers.get(kind);
        if (layer) layer.push(piece);
        else tile.layers.set(kind, [piece]);
      }
      piece.indices.push(a, b, c);
    }
  }
  // A coarse terrain triangle can cover a cell without its centroid being there.
  // Attach those trees to the nearest occupied cell instead of emitting an empty GLB.
  function finish() {
    const cells = [...tiles].filter(([, tile]) => tile.layers.size).map(([key, tile]) => {
      const [, x, y] = key.split("_").map(Number);
      return { x, y, tile };
    });
    for (const [key, tile] of tiles) if (!tile.layers.size) {
      const [, x, y] = key.split("_").map(Number);
      const distance = (c: typeof cells[number]) => (c.x - x) ** 2 + (c.y - y) ** 2;
      const nearest = cells.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      for (const tree of tile.trees) nearest.tile.trees.push(tree);
      tiles.delete(key);
    }
    return tiles;
  }
  return { finish, add, at, keyOf };
}

export function prototype(key: string, geometry: BufferGeometry, credit: string) {
  const indices = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
  return encode({ layers: new Map([[key, [{ geometry, indices }]]]), trees: [] }, credit);
}

export function encode(tile: Tile, credit: string) {
  const chunks: Buffer[] = [], accessors: object[] = [], bufferViews: object[] = [], meshes = [], materials = [], nodes = [];
  let bytes = 0, vertices = 0, triangles = 0;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  const heights = [Infinity, -Infinity];
  function include(x: number, z: number) {
    bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], z);
    bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], z);
  }
  function view(data: ArrayBufferView, fields = {}) {
    const bufferView = bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: data.byteLength, ...fields }) - 1;
    chunks.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
    bytes += data.byteLength;
    if (bytes % 4) { chunks.push(Buffer.alloc(4 - bytes % 4)); bytes += 4 - bytes % 4; }
    return bufferView;
  }
  const instances = Buffer.alloc(tile.trees.length * 16);
  tile.trees.forEach(([x, y, z, height, shape], i) => {
    include(x, z);
    heights[0] = Math.min(heights[0], Math.fround(y));
    heights[1] = Math.max(heights[1], Math.fround(y));
    const off = 16 * i;
    instances.writeFloatLE(x, off); instances.writeFloatLE(y, off + 4); instances.writeFloatLE(z, off + 8);
    instances.writeUInt16LE(Math.round(height * 10), off + 12); instances.writeUInt16LE(shape, off + 14);
  });
  const extras = instances.length ? { trees: view(instances) } : undefined;
  function accessor(data: Float32Array | Uint32Array | Uint16Array | Int8Array | Uint8Array, width: number, stride = 0, range = {}) {
    const componentType = data instanceof Float32Array ? 5126 : data instanceof Uint32Array ? 5125 : data instanceof Uint16Array ? 5123 : data instanceof Int8Array ? 5120 : 5121;
    if (data instanceof Float32Array && !data.every(Number.isFinite)) throw new Error("Non-finite GLB attribute");
    const bufferView = view(data, stride ? { target: 34962, byteStride: stride } : { target: 34963 });
    return accessors.push({ bufferView, componentType, count: stride ? data.byteLength / stride : data.length, type: width === 1 ? "SCALAR" : `VEC${width}`, ...range }) - 1;
  }
  for (const [name, pieces] of tile.layers) {
    const pick = name === "buildings" || name === "landmarks";
    const count = pieces.reduce((n, p) => n + p.indices.length, 0);
    const order = new Uint32Array(count), positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), colors = new Float32Array(count * 3);
    const ids = new Map<string, number>(), building = new Uint16Array(pick ? count * 2 : 0);
    const wall = new Float32Array(building.length), build = new Float32Array(building.length * 2);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], normal = new Vector3();
    let n = 0, k = 0;
    for (const { geometry, indices, id, color } of pieces) {
      const { position, normal: direction, color: rgb, aWall, aBuild } = geometry.attributes;
      const remap = new Map<number, number>();
      if (pick && !id) throw new Error(`Missing identity in ${name}`);
      if (id && !ids.has(id)) ids.set(id, ids.size);
      for (const i of indices) {
        const old = remap.get(i);
        if (old !== undefined) { order[k++] = old; continue; }
        remap.set(i, n);
        order[k++] = n;
        normal.fromBufferAttribute(direction, i).normalize();
        if (!normal.lengthSq()) normal.set(0, 1, 0);
        normal.toArray(normals, n * 3);
        for (let j = 0; j < 3; j++) {
          const v = position.getComponent(i, j);
          min[j] = Math.min(min[j], v); max[j] = Math.max(max[j], v);
          positions[n * 3 + j] = v;
        }
        if (color) color.toArray(colors, n * 3);
        else colors.set([rgb.getX(i), rgb.getY(i), rgb.getZ(i)], n * 3);
        if (id) {
          if (ids.size > 65536) throw new Error("Primitive exceeds UInt16 building index range");
          building[n * 2] = ids.get(id)!;
          wall.set([aWall.getX(i), aWall.getY(i)], n * 2);
          build.set([aBuild.getX(i), aBuild.getY(i), aBuild.getZ(i), aBuild.getW(i)], n * 4);
        }
        n++;
      }
    }
    const required = Math.max(0.01, ...max.map((v, i) => v - min[i])) / 65534;
    const unit = pieces[0].geometry.userData.step ?? 2 ** Math.ceil(Math.log2(required));
    const step = unit * Math.ceil(required / unit);
    const origin = min.map(v => Math.floor(v / step));
    const translation = origin.map(v => v * step);
    // Round in world coordinates. Subtracting a tile origin first breaks ties
    // differently at either side of a boundary on a non-binary lattice.
    const quantize = (v: number, j: number) => Math.round(v / step) - origin[j];
    const packed = new Uint16Array(n * 4), directions = new Int8Array(n * 4), rgba = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) {
        const k = i * 3 + j, dest = i * 4 + j;
        const q = quantize(positions[k], j);
        if (!(q >= 0 && q <= 65535) || !Number.isFinite(normals[k] + colors[k])) throw new Error(`Invalid packed ${name} vertex`);
        packed[dest] = q;
        directions[dest] = Math.round(127 * normals[k]);
        rgba[dest] = Math.round(255 * Math.min(1, Math.max(0, colors[k])));
      }
      rgba[i * 4 + 3] = 255;
    }
    const lo = min.map(quantize), hi = max.map(quantize);
    include(translation[0] + lo[0] * step, translation[2] + lo[2] * step);
    include(translation[0] + hi[0] * step, translation[2] + hi[2] * step);
    vertices += n; triangles += count / 3;
    const attributes = {
      POSITION: accessor(packed, 3, 8, { min: lo, max: hi }),
      NORMAL: accessor(directions, 3, 4, { normalized: true }), COLOR_0: accessor(rgba, 4, 4, { normalized: true }),
      ...(pick && { _BUILDING: accessor(building.subarray(0, n * 2), 1, 4), _WALL: accessor(wall.subarray(0, n * 2), 2, 8), _BUILD: accessor(build.subarray(0, n * 4), 4, 16) }),
    };
    const material = materials.push({ name, doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: name === "water" ? 0.35 : 1 } }) - 1;
    // Keep visual separation smaller than a position quantum without rounding it away.
    translation[1] += pieces[0].geometry.userData.lift ?? 0;
    heights[0] = Math.min(heights[0], translation[1] + lo[1] * step);
    heights[1] = Math.max(heights[1], translation[1] + hi[1] * step);
    nodes.push({ name, mesh: meshes.length, translation, scale: [step, step, step] });
    meshes.push({ name, primitives: [{ mode: 4, attributes, material, indices: accessor(n <= 65535 ? Uint16Array.from(order) : order, 1), ...(pick && { extras: { buildings: [...ids.keys()] } }) }] });
  }
  if (!meshes.length) throw new Error("A GLB tile needs geometry");
  const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0", copyright: credit, extras },
    extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"],
    scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes,
    meshes, materials, accessors, bufferViews, buffers: [{ byteLength: bytes }],
  }));
  const padding = Buffer.alloc((4 - json.length % 4) % 4, 32), size = json.length + padding.length;
  const words = (...values: number[]) => Buffer.from(new Uint32Array(values).buffer);
  const data = Buffer.concat([words(0x46546c67, 2, 28 + size + bytes, size, 0x4e4f534a), json, padding, words(bytes, 0x004e4942), ...chunks]);
  return { data, bounds, heights, vertices, triangles, treeCount: tile.trees.length };
}
