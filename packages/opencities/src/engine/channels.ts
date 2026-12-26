import * as THREE from "three";

/** Water level at the city's center, and change in meters per km east
 * and south. The banks are in half meters east and north like the map. */
export type Channel = { level: number; east: number; south: number; wall?: boolean; edge: number[]; landing?: Landing };
type Landing = [shoreX: number, shoreN: number, dockX: number, dockN: number, depth: number, width: number, freeboard: number];
export const SLAB_DEPTH = 1.1;
/** A top edge, with the direction facing into open water. */
export type Rim = { x: number; z: number; u: number; v: number; nx: number; nz: number; bridge: boolean; pier?: Pier };
type Line = { x: number; z: number; u: number; v: number; x0: number; z0: number; x1: number; z1: number; channel?: Channel; bank?: Edge };
const level = (q: Channel, x: number, z: number) => q.level + (x * q.east + z * q.south) / 1000;
const SIZE = 128, row = (v: number) => Math.floor(v / SIZE);
const key = (i: number, j: number) => j * 2048 + i;
const add = <T>(to: Map<number, T[]>, i: number, line: T) => {
  const all = to.get(i);
  if (all) all.push(line); else to.set(i, [line]);
};

type Edge = { nx: number; nz: number; run: number; side: number; a: number; b: number; c: number; d: number };
const portion = (l: Line, x: number, z: number) => {
  const dx = l.u - l.x, dz = l.v - l.z;
  return Math.max(0, Math.min(1, ((x - l.x) * dx + (z - l.z) * dz) / (dx * dx + dz * dz)));
};

// The ramp meets street level on the bank. Its other end and the
// timber platform float a fixed distance above the river. Positions
// are in half meters east/north, dimensions in meters.
function pierOf(q: Channel, [a, b, u, v, depth, width, freeboard]: Landing) {
  const x = u / 2, z = -v / 2, length = Math.hypot(u - a, b - v) / 2;
  const c = (u - a) / (2 * length), s = (b - v) / (2 * length);
  const y = level(q, x, z) + freeboard;
  const along = (i: number, j: number) => (i - x) * c + (j - z) * s;
  const across = (i: number, j: number) => (j - z) * c - (i - x) * s;
  return {
    x, y, z, c, s, depth, width, along, across,
    // Only classify already clipped surfaces. Leave room for the
    // rounded end of the access path where it overlaps the bank.
    includes(i: number, j: number) {
      const t = along(i, j);
      return t > -length - 2 && t < depth + 1 && Math.abs(across(i, j)) < width / 2 + 1;
    },
    top(i: number, j: number, street: number) {
      return y + (street - y) * Math.max(0, Math.min(1, -along(i, j) / length));
    },
  };
}
export type Pier = ReturnType<typeof pierOf>;

// Direction of the long axis of a river, weighted by length along
// its banks. Adapted from riverBankAxis in sampa.world. Distances to
// the two banks interpolate independently even across a single triangle.
function direction(lines: Line[]) {
  let w = 0, x = 0, z = 0, xx = 0, xz = 0, zz = 0;
  for (const l of lines) {
    const dx = l.u - l.x, dz = l.v - l.z, m = Math.hypot(dx, dz), a = (l.x + l.u) / 2, b = (l.z + l.v) / 2;
    w += m; x += m * a; z += m * b;
    xx += m * (a * a + dx * dx / 12);
    xz += m * (a * b + dx * dz / 12);
    zz += m * (b * b + dz * dz / 12);
  }
  return 0.5 * Math.atan2(2 * (xz - x * z / w), xx - zz - (x * x - z * z) / w);
}

// A concrete channel has a battered lower wall. Elsewhere let the
// verge slope to the water. Meet the next edge on the angle bisector
// except at tight corners and the open mouth of a tributary.
function banksOf(rings: Line[][], at: (x: number, z: number) => Channel | undefined) {
  const ends = new Map<string, { side: Edge; start: boolean; length: number }>();
  const join = (x: number, z: number, b: Edge, start: boolean, length: number) => {
    const key = `${x},${z}`, other = ends.get(key);
    if (!other) { ends.set(key, { side: b, start, length }); return; }
    const a = other.side, m = 1 + a.nx * b.nx + a.nz * b.nz;
    if (m < 0.65) return;
    const run = Math.min(a.run, b.run, 0.45 * length, 0.45 * other.length);
    const u = (a.nx + b.nx) * run / m, v = (a.nz + b.nz) * run / m;
    if (other.start) { a.a = u; a.b = v; } else { a.c = u; a.d = v; }
    if (start) { b.a = u; b.b = v; } else { b.c = u; b.d = v; }
  };
  for (const lines of rings) {
    const angle = direction(lines), c = Math.cos(angle), s = Math.sin(angle);
    for (const l of lines) {
      const dx = l.u - l.x, dz = l.v - l.z, length = Math.hypot(dx, dz);
      const x = (l.x + l.u) / 2, z = (l.z + l.v) / 2;
      const left = at(x - dz * 0.001 / length, z + dx * 0.001 / length);
      const right = at(x + dz * 0.001 / length, z - dx * 0.001 / length);
      if (Boolean(left) === Boolean(right)) continue;
      const sign = left ? -1 : 1;
      l.bank = { nx: sign * dz / length, nz: -sign * dx / length, run: l.channel!.wall ? 1.55 : 1.8,
        side: dx * c + dz * s < 0 ? 0 : 1, a: 0, b: 0, c: 0, d: 0 };
      join(l.x, l.z, l.bank, true, length);
      join(l.u, l.v, l.bank, false, length);
    }
  }
}

/** The foothold on a sloped bank comes from the very triangles on
 * screen. A patch changing detail gives up its old faces on disposal.
 * Keep a short list for each square, including both sides of a seam. */
function slopesOf() {
  type Face = { x: number; z: number; y: number; u: number; v: number; a: number; b: number; h: number; k: number };
  const cells = new Map<number, Set<Face>>();
  const cell = (x: number) => Math.floor(x / 32);
  const edges = new Set<Rim[]>();
  const contact = (g: THREE.BufferGeometry, faces: number[], rims: Rim[]) => {
    if (!faces.length && !rims.length) return;
    if (rims.length) edges.add(rims);
    const p = g.attributes.position.array;
    const made: [number, Face][] = [];
    for (let n = 0; n < faces.length; n += 3) {
      const i = faces[n] * 3, j = faces[n + 1] * 3, l = faces[n + 2] * 3;
      const x = p[i], y = p[i + 1], z = p[i + 2];
      const dx = p[j] - x, dz = p[j + 2] - z, ex = p[l] - x, ez = p[l + 2] - z;
      const d = dx * ez - dz * ex;
      if (Math.abs(d) < 1e-7) continue;
      const f = { x, z, y, u: ez / d, v: -ex / d, a: -dz / d, b: dx / d, h: p[j + 1] - y, k: p[l + 1] - y };
      for (let c = cell(Math.min(x, p[j], p[l])); c <= cell(Math.max(x, p[j], p[l])); c++) {
        for (let r = cell(Math.min(z, p[j + 2], p[l + 2])); r <= cell(Math.max(z, p[j + 2], p[l + 2])); r++) {
          const id = key(c, r);
          if (!cells.has(id)) cells.set(id, new Set());
          cells.get(id)!.add(f);
          made.push([id, f]);
        }
      }
    }
    g.addEventListener("dispose", () => {
      for (const [id, f] of made) {
        const all = cells.get(id);
        all?.delete(f);
        if (!all?.size) cells.delete(id);
      }
      made.length = 0;
      edges.delete(rims);
    });
  };
  const above = (x: number, z: number, top: number) => {
    for (const f of cells.get(key(cell(x), cell(z))) ?? []) {
      const u = x - f.x, v = z - f.z;
      const a = f.u * u + f.v * v, b = f.a * u + f.b * v;
      if (a >= -1e-6 && b >= -1e-6 && a + b <= 1.000001) top = Math.max(top, f.y + a * f.h + b * f.k);
    }
    return top;
  };
  return { contact, above, edges };
}

/** A river may be narrower than one terrain triangle. Keep a short
 * list of edges for each neighborhood along its banks. For a point
 * query, a scan line also finds the interior of a broad channel. */
export function channelsOf(channels: Channel[], reach: number, crossings: number[][] = []) {
  const near = new Map<number, Line[]>(), rows = new Map<number, Line[]>(), spans = new Map<number, Line[][]>();
  const rings: Line[][] = [];
  const include = (edge: number[], channel?: Channel) => {
    const all: Line[] = [];
    let first = Infinity, last = -Infinity;
    for (let i = 0, j = edge.length - 2; i < edge.length; j = i, i += 2) {
      const x = edge[j] / 2, z = -edge[j + 1] / 2, u = edge[i] / 2, v = -edge[i + 1] / 2;
      if (x === u && z === v) continue;
      const x0 = Math.min(x, u), x1 = Math.max(x, u), z0 = Math.min(z, v), z1 = Math.max(z, v);
      const line = { x, z, u, v, x0, x1, z0, z1, channel };
      all.push(line);
      if (channel) for (let k = row(z0); k <= row(z1); k++) add(rows, k, line);
      else {
        first = Math.min(first, row(z0)); last = Math.max(last, row(z1));
      }
      for (let k = row(z0 - reach); k <= row(z1 + reach); k++) {
        for (let m = row(x0 - reach); m <= row(x1 + reach); m++) add(near, key(m, k), line);
      }
    }
    if (channel) rings.push(all);
    for (let k = first; k <= last; k++) add(spans, k, all);
  };
  for (const channel of channels) include(channel.edge, channel);
  for (const edge of crossings) include(edge);
  const nearby = (x: number, z: number) => near.get(key(row(x), row(z)));
  const crosses = (l: Line, x: number, z: number) => z >= l.z0 && z < l.z1 && x < l.x1 &&
    (x < l.x0 || x < l.x + (l.u - l.x) * (z - l.z) / (l.v - l.z));
  const at = (x: number, z: number) => {
    let wet: Channel | undefined;
    for (const line of rows.get(row(z)) ?? []) if (crosses(line, x, z)) {
      if (wet && wet !== line.channel) return wet;
      wet = wet ? undefined : line.channel;
    }
    return wet;
  };
  banksOf(rings, at);
  const piers = channels.flatMap((q) => q.landing ? [pierOf(q, q.landing)] : []);
  const pier = (x: number, z: number) => piers.find((p) => p.includes(x, z));
  const top = (x: number, z: number, street: number) => pier(x, z)?.top(x, z, street) ?? street;
  const covered = (x: number, z: number) => {
    for (const ring of spans.get(row(z)) ?? []) {
      let inside = false;
      for (const edge of ring) if (crosses(edge, x, z)) inside = !inside;
      if (inside) return true;
    }
    return false;
  };
  // Most terrain patches are dry. Check a square once instead of
  // passing every triangle in it through the clipper.
  const reaches = (x0: number, z0: number, x1: number, z1: number) => {
    for (let i = row(x0); i <= row(x1); i++) for (let j = row(z0); j <= row(z1); j++) if (near.has(key(i, j))) return true;
    return Boolean(at(x0, z0));
  };
  const distances = (x: number, z: number) => {
    let a = 160 ** 2, b = 160 ** 2;
    for (const l of nearby(x, z) ?? []) {
      if (!l.bank) continue;
      const t = portion(l, x, z);
      const d = (l.x + t * (l.u - l.x) - x) ** 2 + (l.z + t * (l.v - l.z) - z) ** 2;
      if (l.bank.side) a = Math.min(a, d); else b = Math.min(b, d);
    }
    return [Math.round(100 * Math.sqrt(a)), Math.round(100 * Math.sqrt(b))];
  };
  // A street patch may contain tens of thousands of small triangles.
  // Classify whole 32 m squares away from the water and its bridges.
  const squares = new Map<number, boolean | Line[]>();
  const street = (x: number, z: number) => {
    const i = Math.floor(x / 32), j = Math.floor(z / 32), id = key(i, j);
    const known = squares.get(id);
    if (known !== undefined) return known;
    const a = i * 32, b = j * 32;
    const lines = nearby(a + 16, b + 16)?.filter((l) => l.x1 > a - 16 && l.x0 < a + 48 && l.z1 > b - 16 && l.z0 < b + 48);
    const dry = lines?.length ? lines : !at(x, z) || covered(x, z);
    squares.set(id, dry);
    return dry;
  };
  const { contact, above, edges } = slopesOf();
  const height = (x: number, z: number) => {
    const river = at(x, z);
    return river ? above(x, z, level(river, x, z)) : null;
  };
  return { at, nearby, covered, reaches, height, distances, contact, edges, street, piers, pier, top };
}

type Corner = [x: number, y: number, z: number, ...attributes: number[]];

/** Cut a convex piece of terrain at one straight reach of the bank.
 * Keep the same heights and normals on each new edge. */
function divide(ring: Corner[], line: Line, out: Corner[][]) {
  const dx = line.u - line.x, dz = line.v - line.z;
  const side = (a: Corner) => dx * (a[2] - line.z) - dz * (a[0] - line.x);
  const left: Corner[] = [], right: Corner[] = [];
  let a = ring[ring.length - 1], ha = side(a);
  for (const b of ring) {
    const hb = side(b);
    if (Math.abs(ha) > 1e-7 && Math.abs(hb) > 1e-7 && (ha > 0) !== (hb > 0)) {
      const t = ha / (ha - hb), cut = a.map((v, k) => v + t * (b[k] - v)) as Corner;
      left.push(cut); right.push(cut);
    }
    if (hb >= -1e-7) left.push(b);
    if (hb <= 1e-7) right.push(b);
    a = b; ha = hb;
  }
  if (left.length >= 3) out.push(left);
  if (right.length >= 3) out.push(right);
}

export type Rivers = ReturnType<typeof channelsOf> & { roadAbove?: (x: number, y: number, z: number) => boolean };

function piecesOf(lines: Line[], pos: ArrayLike<number>, corner: (i: number) => Corner, a: number, b: number, c: number) {
  let pieces: Corner[][] | undefined;
  const x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]);
  const z0 = Math.min(pos[a + 2], pos[b + 2], pos[c + 2]), z1 = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]);
  for (const line of lines) {
    if (x0 >= line.x1 || x1 <= line.x0 || z0 >= line.z1 || z1 <= line.z0) continue;
    // A long diagonal can have a bounding box several city blocks
    // wide. Only split if this triangle straddles its actual line.
    const dx = line.u - line.x, dz = line.v - line.z;
    const d = dx * (pos[a + 2] - line.z) - dz * (pos[a] - line.x);
    const e = dx * (pos[b + 2] - line.z) - dz * (pos[b] - line.x);
    const f = dx * (pos[c + 2] - line.z) - dz * (pos[c] - line.x);
    if (Math.min(d, e, f) >= -1e-7 || Math.max(d, e, f) <= 1e-7) continue;
    const next: Corner[][] = [];
    for (const polygon of pieces ?? [[corner(a), corner(b), corner(c)]]) divide(polygon, line, next);
    pieces = next;
  }
  return pieces;
}

/** Pavement can overhang a river, even on a street running along the
 * bank. Cut it at exactly the same edge as the wall, keeping the
 * markings where the road is supported by a bridge. */
export function trimStreets({ position: pos, road, index }: { position: number[]; road: number[]; index: number[] }, rivers: Rivers) {
  const corner = (i: number): Corner => {
    const j = i / 3 * 4;
    return [pos[i], pos[i + 1], pos[i + 2], road[j], road[j + 1], road[j + 2], road[j + 3]];
  };
  const open = (x: number, z: number) => rivers.at(x, z) && (!rivers.covered(x, z) || rivers.pier(x, z));
  let count = 0;
  const end = index.length;
  for (let i = 0; i < end; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const x = (pos[a] + pos[b] + pos[c]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    const lines = rivers.street(x, z);
    if (lines === false) continue;
    if (lines === true) {
      if (count < i) {
        index[count] = index[i];
        index[count + 1] = index[i + 1];
        index[count + 2] = index[i + 2];
      }
      count += 3;
      continue;
    }
    const parts = piecesOf(lines, pos, corner, a, b, c);
    if (parts) {
      for (const ring of parts) {
        let u = 0, v = 0;
        for (const p of ring) { u += p[0]; v += p[2]; }
        if (open(u / ring.length, v / ring.length)) continue;
        const start = pos.length / 3;
        for (const p of ring) {
          pos.push(p[0], p[1], p[2]);
          road.push(p[3], p[4], p[5], p[6]);
        }
        for (let k = 2; k < ring.length; k++) index.push(start, start + k - 1, start + k);
      }
    } else if (!open(x, z)) {
      index[count++] = index[i];
      index[count++] = index[i + 1];
      index[count++] = index[i + 2];
    }
  }
  index.copyWithin(count, end);
  index.length -= end - count;
}

/** Follow the banks in both levels of terrain detail. Only triangles
 * along a channel need splitting. Sloped banks close the space between
 * the streets and the surface of the river. No cut through the confluence. */
export function openChannels(g: THREE.BufferGeometry, channels: Rivers) {
  const pos = g.attributes.position.array, normal = g.attributes.normal.array, index = g.index!.array;
  const p: number[] = [], n: number[] = [], kind: number[] = [], order: number[] = [];
  const slopes: number[] = [], rims: Rim[] = [], first = pos.length / 3;
  const corner = (i: number): Corner => [pos[i], pos[i + 1], pos[i + 2], normal[i], normal[i + 1], normal[i + 2]];
  const vertex = (q: Corner, river?: Channel, roof = false) => {
    const [x, y, z] = q;
    p.push(x, river ? level(river, x, z) : y, z);
    if (river) n.push(0, 1, 0); else n.push(q[3], q[4], q[5]);
    if (river) {
      const [a, b] = channels.distances(x, z);
      kind.push(roof ? 7 : 1, river.wall ? -a - 1 : a, b);
    } else kind.push(0, 0, 0);
  };
  const wall = (a: Corner, b: Corner, river: Channel) => {
    const dx = b[0] - a[0], dz = b[2] - a[2], size = Math.hypot(dx, dz);
    if (size < 0.0005) return;
    // The terrain winds clockwise in east/south coordinates. Look a
    // millimeter outside this edge for another piece of water.
    const nx = dz / size, nz = -dx / size, x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
    // A cut line can extend past the end of a bend. Only its measured
    // part is a bank. This keeps tiny slivers from becoming walls.
    const line = channels.nearby(x, z)?.find((l) => l.channel === river && l.bank &&
      x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1 &&
      Math.abs((x - l.x) * (l.v - l.z) - (z - l.z) * (l.u - l.x)) < 1e-6);
    if (!line?.bank || channels.at(x - nx * 0.001, z - nz * 0.001)) return;
    const bank = line.bank;
    const face = (low: number, high: number, out: number, end: number) => {
      const start = first + p.length / 3;
      for (const [x, h, z] of [a, b]) {
        const y = level(river, x, z), rise = h - y, t = portion(line, x, z);
        const u = bank.a + t * (bank.c - bank.a), v = bank.b + t * (bank.d - bank.b);
        const across = (out - end) * (nx * u + nz * v), slope = rise * (high - low);
        const length = Math.hypot(slope, across) || 1, side = slope / length;
        p.push(x + out * u, y + low * rise, z + out * v, x + end * u, y + high * rise, z + end * v);
        for (const f of [low, high]) {
          n.push(nx * side, across / length, nz * side);
          kind.push(river.wall ? 2 : 3, Math.round(rise * f * 100), Math.round(rise * (1 - f) * 100));
        }
      }
      order.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
      if (out !== end) slopes.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    };
    if (river.wall) {
      face(0, 0.18, 1, 1);
      face(0.18, 0.46, 1, 0);
      face(0.46, 1, 0, 0);
      if (!channels.covered(x, z)) rims.push({ x: a[0], z: a[2], u: b[0], v: b[2], nx, nz, bridge: false });
    } else face(0, 1, 1, 0);
  };
  // Keep the drivable part at its original pitch, including at the
  // joins. The floodable space below is separate from the deck.
  const slab = (ring: Corner[]) => {
    const pier = channels.pier(ring[0][0], ring[0][2]);
    const depth = pier ? 0.74 : SLAB_DEPTH;
    if (pier) ring = ring.map(([x, y, z]): Corner => [x, pier.top(x, z, y), z, 0, 1, 0]);
    for (const underside of [false, true]) {
      const firstHere = first + p.length / 3;
      for (const [x, y, z, nx, ny, nz] of ring) {
        p.push(x, underside ? y - depth : y, z);
        if (underside) n.push(0, -1, 0); else n.push(nx, ny, nz);
        if (pier && !underside) kind.push(8, Math.round(pier.along(x, z) * 100), Math.round(pier.across(x, z) * 100));
        else kind.push(underside ? 6 : 4, 0, 0);
      }
      for (let i = 2; i < ring.length; i++) order.push(firstHere, firstHere + i - 1, firstHere + i);
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[2] - a[2], size = Math.hypot(dx, dz);
      if (size < 0.0005) continue;
      const nx = -dz / size, nz = dx / size;
      const u = (a[0] + b[0]) / 2 + nx * 0.001, v = (a[2] + b[2]) / 2 + nz * 0.001;
      const river = channels.at(u, v);
      if (!river || channels.covered(u, v)) continue;
      if (river.wall || pier) rims.push({ x: a[0], z: a[2], u: b[0], v: b[2], nx, nz, bridge: true, pier });
      const start = first + p.length / 3;
      for (const [x, y, z] of [a, b]) {
        p.push(x, y - depth, z, x, y, z);
        n.push(nx, 0, nz, nx, 0, nz);
        const mark = pier ? 9 : 5;
        kind.push(mark, 0, depth * 100, mark, depth * 100, 0);
      }
      order.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    }
  };
  const surface = (ring: Corner[], river?: Channel, roof = false) => {
    const start = first + p.length / 3;
    for (const q of ring) vertex(q, river, roof);
    for (let i = 2; i < ring.length; i++) order.push(start, start + i - 1, start + i);
    if (river) for (let i = 0; i < ring.length; i++) wall(ring[i], ring[(i + 1) % ring.length], river);
    if (roof) slab(ring);
  };
  let count = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const x = (pos[a] + pos[b] + pos[c]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
    const lines = channels.nearby(x, z), pieces = lines && piecesOf(lines, pos, corner, a, b, c);
    if (pieces) {
      for (const ring of pieces) {
        let u = 0, v = 0;
        for (const q of ring) { u += q[0]; v += q[2]; }
        const x = u / ring.length, z = v / ring.length, river = channels.at(x, z);
        surface(ring, river, river && channels.covered(x, z));
      }
    } else {
      const river = channels.at(x, z);
      if (river) surface([corner(a), corner(b), corner(c)], river, channels.covered(x, z));
      else {
        index[count++] = index[i];
        index[count++] = index[i + 1];
        index[count++] = index[i + 2];
      }
    }
  }
  const marks = new Int16Array(pos.length + kind.length);
  marks.set(kind, pos.length);
  g.setAttribute("aChannel", new THREE.BufferAttribute(marks, 3));
  if (!order.length) return g;
  const positions = new Float32Array(pos.length + p.length), normals = new Float32Array(positions.length);
  positions.set(pos); positions.set(p, pos.length);
  normals.set(normal); normals.set(n, normal.length);
  const indices = new (positions.length / 3 < 65536 ? Uint16Array : Uint32Array)(count + order.length);
  indices.set(index.subarray(0, count)); indices.set(order, count);
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3)).setAttribute("normal", new THREE.BufferAttribute(normals, 3)).setIndex(new THREE.BufferAttribute(indices, 1));
  channels.contact(g, slopes, rims);
  return g;
}
