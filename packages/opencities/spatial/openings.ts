import { BufferAttribute, BufferGeometry, Vector3 } from "three";

type Point = { x: number; z: number };
type Vertex = Point & { y: number; normal: Vector3; id: number };
const side = (a: Point, b: Point, p: Point) => (p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x);
const cell = (x: number) => Math.floor(x / 32);
const key = (x: number, z: number) => x * 65536 + z;

// Split off the outside of each half-plane in turn. Only the final inside
// polygon is discarded. All pieces stay convex and on the source triangle.
function subtract(face: Vertex[], lid: Point[]) {
  const outside: Vertex[][] = [];
  let ring = face;
  for (let j = 0; j < 3; j++) {
    const a = lid[j], b = lid[(j + 1) % 3], keep: Vertex[] = [], next: Vertex[] = [];
    const distance = (p: Point) => {
      const d = side(a, b, p);
      return Math.abs(d) < 1e-9 ? 0 : d;
    };
    let p = ring.at(-1)!, d = distance(p);
    for (const q of ring) {
      const e = distance(q);
      if (d * e < 0) {
        const t = d / (d - e);
        const v = { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y), z: p.z + t * (q.z - p.z),
          normal: p.normal.clone().lerp(q.normal, t), id: -1 };
        keep.push(v); next.push(v);
      }
      if (e <= 0) keep.push(q);
      if (e >= 0) next.push(q);
      p = q; d = e;
    }
    if (next.length < 3) return [face];
    if (keep.length >= 3) outside.push(keep);
    ring = next;
  }
  return outside;
}

/** The stencil's upward-facing triangles are a union, including where tracks cross. */
export function openings(lids: BufferGeometry) {
  const bins = new Map<number, Point[][]>(), src = lids.attributes.position;
  for (let i = 0; i < src.count; i += 3) {
    const lid = [i, i + 1, i + 2].map(j => ({ x: src.getX(j), z: src.getZ(j) }));
    const [a, b, c] = lid;
    if (side(a, b, c) <= 0) continue;
    for (let x = cell(Math.min(a.x, b.x, c.x)); x <= cell(Math.max(a.x, b.x, c.x)); x++)
      for (let z = cell(Math.min(a.z, b.z, c.z)); z <= cell(Math.max(a.z, b.z, c.z)); z++) {
        const k = key(x, z), list = bins.get(k);
        if (list) list.push(lid); else bins.set(k, [lid]);
      }
  }
  return (mesh: BufferGeometry) => {
    const { position: p, normal } = mesh.attributes, order = mesh.index!.array;
    // Most of a city is nowhere near a cut. Don't allocate vertices for it.
    function nearby<T>(bins: Map<number, T[]>, i: number) {
      const a = order[i], b = order[i + 1], c = order[i + 2];
      const x1 = cell(Math.max(p.getX(a), p.getX(b), p.getX(c))), z1 = cell(Math.max(p.getZ(a), p.getZ(b), p.getZ(c)));
      const z0 = cell(Math.min(p.getZ(a), p.getZ(b), p.getZ(c)));
      let out: Set<T> | undefined;
      for (let x = cell(Math.min(p.getX(a), p.getX(b), p.getX(c))); x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const list = bins.get(key(x, z));
          if (list) for (const item of list) (out ??= new Set<T>()).add(item);
        }
      return out;
    }
    const vertex = (id: number): Vertex => ({ id, x: p.getX(id), y: p.getY(id), z: p.getZ(id),
      normal: new Vector3().fromBufferAttribute(normal, id) });
    const changed = new Map<number, Vertex[][]>(), edges = new Map<number, Vertex[]>();
    const extra: Vertex[] = [], shared = new Map<string, number>();
    function index(v: Vertex) {
      if (v.id >= 0) return v.id;
      const tag = `${Math.round(v.x * 1e6)},${Math.round(v.z * 1e6)}`;
      const old = shared.get(tag);
      if (old !== undefined) return old;
      const id = p.count + extra.length;
      extra.push(v);
      shared.set(tag, id);
      const k = key(cell(v.x), cell(v.z)), list = edges.get(k);
      if (list) list.push(v); else edges.set(k, [v]);
      return id;
    }
    const face = (i: number) => [vertex(order[i]), vertex(order[i + 1]), vertex(order[i + 2])];
    for (let i = 0; i < order.length; i += 3) {
      const lids = nearby(bins, i);
      if (!lids) continue;
      const original = face(i);
      let pieces = [original];
      for (const lid of lids) pieces = pieces.flatMap(ring => subtract(ring, lid));
      if (pieces.length === 1 && pieces[0] === original) continue;
      for (const ring of pieces) for (const v of ring) v.id = index(v);
      changed.set(i, pieces);
    }
    if (!changed.size) return mesh;

    // An extended clipping line can split just one side of a shared edge.
    // Insert those same vertices on the other side before tile quantization.
    const indices: number[] = [];
    for (let i = 0; i < order.length; i += 3) {
      const nearbyCuts = nearby(edges, i), pieces = changed.get(i);
      if (!nearbyCuts && !pieces) { indices.push(order[i], order[i + 1], order[i + 2]); continue; }
      const cuts = Array.from(nearbyCuts ?? []);
      for (const ring of pieces ?? [face(i)]) {
        const boundary: number[] = [];
        for (let j = 0; j < ring.length; j++) {
          const u = ring[j], v = ring[(j + 1) % ring.length], dx = v.x - u.x, dz = v.z - u.z;
          const along = (q: Point) => (q.x - u.x) * dx + (q.z - u.z) * dz;
          const split = cuts.filter(q => q.id !== u.id && q.id !== v.id &&
            Math.abs(side(u, v, q)) < 1e-8 && along(q) > 0 && along(q) < dx * dx + dz * dz);
          boundary.push(u.id, ...split.sort((l, r) => along(l) - along(r)).map(q => q.id));
        }
        if (boundary.length === ring.length) {
          for (let j = 2; j < ring.length; j++) indices.push(boundary[0], boundary[j - 1], boundary[j]);
        } else {
          const mid = { id: -1, x: 0, y: 0, z: 0, normal: new Vector3() };
          for (const v of ring) {
            mid.x += v.x / ring.length; mid.y += v.y / ring.length; mid.z += v.z / ring.length;
            mid.normal.add(v.normal);
          }
          const id = p.count + extra.length;
          extra.push(mid);
          for (let j = 0; j < boundary.length; j++) indices.push(id, boundary[j], boundary[(j + 1) % boundary.length]);
        }
      }
    }
    const positions = new Float32Array(3 * (p.count + extra.length)), normals = new Float32Array(positions.length);
    positions.set(p.array); normals.set(normal.array);
    extra.forEach((v, i) => {
      positions.set([v.x, v.y, v.z], (p.count + i) * 3);
      v.normal.normalize().toArray(normals, (p.count + i) * 3);
    });
    return new BufferGeometry().setAttribute("position", new BufferAttribute(positions, 3))
      .setAttribute("normal", new BufferAttribute(normals, 3)).setIndex(indices);
  };
}
