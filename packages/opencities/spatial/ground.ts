import { MeshoptSimplifier } from "meshoptimizer";
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, type InterleavedBufferAttribute, PlaneGeometry } from "three";
import { wetOf } from "../src/builder/water.mjs";
import type { SceneData } from "../src/engine/build.ts";
import { type Place, flatten } from "../src/engine/data.ts";
import { drape } from "../src/engine/explore/drape.ts";
import { pairs } from "../src/engine/facades.ts";
import { type Ground, gridOf, groundOf } from "../src/engine/hills.ts";
import { apart, holds, solidsOf } from "../src/engine/pick.ts";
import { grid } from "./glb.ts";

await MeshoptSimplifier.ready;

// One sixteenth of a decimetre preserves the interpolated edges of 8x fine cells.
export const STREET_UNIT = 0.00625;

export function spawnOf(place: Place, scene: SceneData, ground: Ground) {
  const [east, north] = flatten(place.center)(place.walk?.at ?? place.view?.at ?? place.center);
  const facing = place.walk?.facing ?? place.view?.facing ?? 0;
  const land = scene.inland ? [] : scene.land.map(pairs), lakes = scene.water.map(pairs), islands = scene.islands?.map(pairs) ?? [];
  const solids = solidsOf(scene, ground, true), stadiums = scene.stadiums.map(([, ...ring]) => pairs(ring));
  for (let radius = 0; radius <= Math.min(2 * place.reach, 1024); radius += 2) {
    const n = Math.max(1, Math.ceil(radius * Math.PI));
    for (let i = 0; i < n; i++) {
      const x = east / 2 + radius * Math.cos(i * 2 * Math.PI / n), z = -north / 2 + radius * Math.sin(i * 2 * Math.PI / n);
      if (Math.max(Math.abs(x), Math.abs(z)) >= place.reach) continue;
      if (!islands.some(r => holds(r, x, -z)) && ((land.length && !land.some(r => holds(r, x, -z))) || lakes.some(r => holds(r, x, -z)))) continue;
      if (stadiums.some(r => apart(r, x, -z) < 1)) continue;
      if (solids.some(({ box, ring }) => x >= box.min.x - 1 && x <= box.max.x + 1 && z >= box.min.z - 1 && z <= box.max.z + 1 && apart(ring, x, -z) < 1)) continue;
      const y = ground(x, z);
      if ([ground(x + 1, z), ground(x - 1, z), ground(x, z + 1), ground(x, z - 1)].every(h => Math.abs(h - y) < 0.5)) return { x, y, z, facing };
    }
  }
  throw new Error(`No open spawn near walk/view for ${place.id}`);
}

/** Keep the exact same partition even when an overview cell simplifies its interior. */
export function terrainOf(place: Place, scene: SceneData, cut?: (mesh: BufferGeometry) => BufferGeometry) {
  const { hills } = scene, ground = groundOf(hills), half = hills?.half ?? place.reach;
  const last = hills ? hills.across - 1 : Math.ceil(2 * half / 96);
  const surface = hills ? gridOf(hills).exact({ x0: 0, z0: 0, x1: last, z1: last })
    : new PlaneGeometry(2 * half, 2 * half, last, last).rotateX(-Math.PI / 2);
  const mesh = cut ? cut(surface) : surface;
  const wet = wetOf({ ...scene, hills: { half, across: last + 1 } });
  const p = mesh.attributes.position, order = mesh.index!.array, scale = last / (2 * half);
  const { keyOf } = grid(place.center, "overview", new Map());
  const { keyOf: districtOf } = grid(place.center, "district", new Map());
  const groups = new Map<string, { x: number; z: number; soil: number[]; sea: number[] }>();
  const owners = new Array<string>(p.count), seam = new Set<number>();
  const districts = new Array<string>(p.count), border = new Set<number>();
  const spans = new Map<string, number[]>();
  for (let i = 0; i < order.length; i += 3) {
    const a = order[i], b = order[i + 1], c = order[i + 2];
    const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
    const key = keyOf(x, z), district = districtOf(x, z);
    let span = spans.get(key);
    if (!span) spans.set(key, span = [Infinity, Infinity, -Infinity, -Infinity]);
    let group = groups.get(key);
    if (!group) groups.set(key, group = { x, z, soil: [], sea: [] });
    for (const v of [a, b, c]) {
      if (owners[v] && owners[v] !== key) seam.add(v);
      owners[v] = key;
      if (districts[v] && districts[v] !== district) border.add(v);
      districts[v] = district;
      span[0] = Math.min(span[0], p.getX(v)); span[1] = Math.min(span[1], p.getZ(v));
      span[2] = Math.max(span[2], p.getX(v)); span[3] = Math.max(span[3], p.getZ(v));
    }
    const water = wet[Math.round((z + half) * scale) * (last + 1) + Math.round((x + half) * scale)] === 2;
    (water ? group.sea : group.soil).push(a, b, c);
  }
  // Quantize shared vertices once, on the coarsest lattice a zoom-12 cell can need.
  const cellWidth = 40075200 * Math.cos(place.center[0] * Math.PI / 180);
  // The engine replaces level 16-cell squares with fans. Their corners can extend past the owner cell.
  // The source heights are decimetres. Keep them exact on ordinary district grids.
  const spacing = (zoom: number) => Math.min(2 * half, cellWidth / 2 ** zoom + 16 / scale) / 65534;
  const step = 0.0125 * 2 ** Math.max(0, Math.ceil(Math.log2(spacing(15) / 0.0125)));
  const widest = Math.max(...Array.from(spans.values(), ([x, z, east, south]) => Math.max(east - x, south - z)));
  const coarse = Math.ceil(widest / 65532 / step) * step;
  // Use the original centroids for ownership: snapping a corner must not move a face to another parent.
  const snapped = p.clone();
  for (let v = 0; v < p.count; v++) {
    const unit = seam.has(v) ? coarse : border.has(v) ? step : STREET_UNIT;
    for (let j = 0; j < 3; j++) snapped.setComponent(v, j, Math.round(p.getComponent(v, j) / unit) * unit);
  }
  function* pieces(overview: boolean) {
    for (const { x, z, soil, sea } of groups.values()) for (const kind of ["ground", "water"] as const) {
      const indices = kind === "ground" ? soil : sea;
      if (!indices.length) continue;
      let faces: Uint32Array = Uint32Array.from(indices);
      if (overview && order.length > 240000) {
        const target = 3 * Math.floor(80000 * faces.length / order.length);
        [faces] = MeshoptSimplifier.simplify(faces, snapped.array as Float32Array, 3, target, 1, ["LockBorder", "Sparse"]);
      }
      const geometry = new BufferGeometry().setAttribute("position", snapped).setAttribute("normal", mesh.attributes.normal).setIndex(new BufferAttribute(faces, 1));
      geometry.userData.step = overview ? coarse : step;
      yield { kind, geometry, x, z, centroidsFrom: p };
    }
  }
  return { ground, pieces, step, cut, streetPaving: () => pavementOn(snapped, order, STREET_UNIT) };
}

type Point = [x: number, z: number];

/** Cut against the actual packed terrain faces, including simplified flat fans and snapped parent seams. */
function pavementOn(p: BufferAttribute | InterleavedBufferAttribute, order: ArrayLike<number>, unit: number) {
  const bins = new Map<number, number[]>(), cell = (v: number) => Math.floor(v / 32);
  function visit(a: Point, b: Point, c: Point, use: (key: number) => void) {
    const x1 = cell(Math.max(a[0], b[0], c[0])), z1 = cell(Math.max(a[1], b[1], c[1]));
    for (let x = cell(Math.min(a[0], b[0], c[0])); x <= x1; x++)
      for (let z = cell(Math.min(a[1], b[1], c[1])); z <= z1; z++) use(x * 65536 + z);
  }
  const point = (i: number): Point => [p.getX(order[i]), p.getZ(order[i])];
  for (let i = 0; i < order.length; i += 3) visit(point(i), point(i + 1), point(i + 2), key => {
    const list = bins.get(key);
    if (list) list.push(i); else bins.set(key, [i]);
  });
  const side = (a: Point, b: Point, q: Point) => (q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0]);
  const seen = new Uint32Array(order.length / 3);
  let stamp = 0;
  return (flat: BufferGeometry, lift: number, extra = 0) => {
    const src = flat.attributes.position, positions: number[] = [], indices: number[] = [];
    const corners = new Map<number, number>();
    const read = (i: number): Point => [src.getX(i), src.getZ(i)];
    for (let i = 0; i < src.count; i += 3) {
      const a = read(i), b = read(i + 1), c = read(i + 2);
      stamp++;
      visit(a, b, c, key => {
        for (const t of bins.get(key) ?? []) {
          if (seen[t / 3] === stamp) continue;
          seen[t / 3] = stamp;
          const face = [point(t), point(t + 1), point(t + 2)];
          const area = side(face[0], face[1], face[2]);
          if (!area) continue;
          let ring = [a, b, c];
          for (let j = 0; j < 3 && ring.length >= 3; j++) {
            const u = face[j], v = face[(j + 1) % 3], cut: Point[] = [];
            let prev = ring.at(-1)!, d = side(u, v, prev) * Math.sign(area);
            for (const q of ring) {
              const e = side(u, v, q) * Math.sign(area);
              if (d * e < 0) cut.push([prev[0] + (q[0] - prev[0]) * d / (d - e), prev[1] + (q[1] - prev[1]) * d / (d - e)]);
              if (e >= 0) cut.push(q);
              prev = q; d = e;
            }
            ring = cut;
          }
          if (ring.length < 3) continue;
          const ids = ring.map(([x, z]) => {
            const ix = Math.round(x / unit), iz = Math.round(z / unit), key = ix * 0x1000000 + iz;
            const old = corners.get(key);
            if (old !== undefined) return old;
            const q: Point = [ix * unit, iz * unit], y = p.getY(order[t]);
            const h = y + (p.getY(order[t + 1]) - y) * side(face[2], face[0], q) / area
              + (p.getY(order[t + 2]) - y) * side(face[0], face[1], q) / area;
            const id = positions.length / 3;
            corners.set(key, id);
            positions.push(q[0], h + extra, q[1]);
            return id;
          });
          for (let j = 2; j < ids.length; j++) {
            const [u, v, w] = [ids[0], ids[j - 1], ids[j]];
            if (u !== v && v !== w && w !== u) indices.push(u, v, w);
          }
        }
      });
    }
    const g = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(positions, 3)).setIndex(indices);
    g.computeVertexNormals();
    g.userData.step = unit;
    g.userData.lift = lift;
    return g;
  };
}

export function paving(flat: BufferGeometry, ground: Ground, lift: number) {
  const position = Array.from(flat.attributes.position.array), index = Array.from({ length: position.length / 3 }, (_, i) => i);
  const under = ground.folds?.plain ?? ground;
  for (let i = 0; i < position.length; i += 3) position[i + 1] = under(position[i], position[i + 2]) + lift;
  if (ground.folds) for (const _ of drape({ position, index }, [], ground.folds)) { /* Drain frame yields offline. */ }
  const g = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(position, 3)).setIndex(index);
  g.computeVertexNormals();
  return g;
}
