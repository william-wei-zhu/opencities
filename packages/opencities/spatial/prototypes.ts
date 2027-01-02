import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, Quaternion, Vector3 } from "three";
import { BOATS } from "../src/engine/boat-kinds.mjs";
import { boatShape } from "../src/engine/boat-shapes.ts";
import { cornersOf } from "../src/engine/corners.ts";
import { crownOf, frondAt, treeGeometry, trunkOf } from "../src/engine/detail.ts";
import { KINDS, TOPS, topOf, type Kind } from "../src/engine/fleet-kinds.ts";
import { cabinOf, cabinShape } from "../src/engine/gondolas.ts";
import { CABIN_HANG, TRAIN_LENGTH } from "./mover-prototypes.mjs";
import { carShape, type Coach } from "../src/engine/rails.ts";
import { CHERRY, CONE, KANZAN, PALM, ROUND, SHAPES, USUAL } from "../src/engine/tree-shapes.mjs";

type RGB = readonly [number, number, number];
type Piece = { geometry: BufferGeometry; color: RGB | ((corner: number, face: Vector3, middle: Vector3) => RGB) };

const GLASS: RGB = [0.10, 0.13, 0.16], TIRE: RGB = [0.022, 0.022, 0.022];
const GREEN: RGB = [0.28, 0.325, 0.18], BARK: RGB = [0.34, 0.29, 0.24];
const leafPaint: Record<string, RGB> = {
  cone: [0.20, 0.27, 0.17], palm: [0.29, 0.35, 0.16], red: [0.315, 0.14, 0.16],
  evergreen: [0.17, 0.24, 0.12], olive: [0.39, 0.43, 0.33], parasol: [0.16, 0.23, 0.12],
};
const barkPaint: Record<string, RGB> = { palm: [0.45, 0.40, 0.33], slender: [0.80, 0.79, 0.75], strawberry: [0.60, 0.27, 0.17] };
const rgb = (hex: string): RGB => { const { r, g, b } = new Color(hex); return [r, g, b]; };

/** Drop shader attributes and collapsed faces, and weld corners with the same complete vertex. */
function mesh(pieces: Piece[]) {
  const out = cornersOf({ position: 3, normal: 3, color: 3 }, Infinity);
  const [a, b, c, face, side, middle, normal] = Array.from({ length: 7 }, () => new Vector3());
  for (const { geometry: g, color } of pieces) {
    const p = g.attributes.position, n = g.attributes.normal, index = g.index;
    const at = (i: number) => index ? index.getX(i) : i;
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      a.fromBufferAttribute(p, at(i)); b.fromBufferAttribute(p, at(i + 1)); c.fromBufferAttribute(p, at(i + 2));
      face.subVectors(b, a).cross(side.subVectors(c, a));
      if (face.lengthSq() < 1e-24) continue;
      face.normalize();
      middle.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      for (let j = i; j < i + 3; j++) {
        const k = at(j), point = j === i ? a : j === i + 1 ? b : c;
        if (n) normal.fromBufferAttribute(n, k); else normal.copy(face);
        if (normal.lengthSq() === 0) normal.copy(face);
        normal.normalize();
        const tint = typeof color === "function" ? color(k, face, middle) : color;
        out.start();
        out.add(point.x, point.y, point.z);
        out.add(normal.x, normal.y, normal.z);
        out.add(...tint);
        out.end();
      }
    }
    g.dispose();
  }
  const g = out.done();
  return g.setIndex(new BufferAttribute(new Uint16Array(g.index!.array), 1));
}

/** The viewer blends each lobe's normals into the crown. At close range the
 * lobe boundaries show up as seams, especially on flat-shaded icosahedra. */
function smoothCrown(g: BufferGeometry, kind: number) {
  const { position, normal, aLeaf } = g.attributes;
  const shared = new Map<string, Vector3>(), vertices: Vector3[] = [];
  const point = new Vector3(), direction = new Vector3();
  let bottom = Infinity, top = -Infinity, radius = 0;
  for (let i = 0; i < position.count; i++) {
    if (aLeaf && !aLeaf.getX(i)) continue;
    point.fromBufferAttribute(position, i);
    bottom = Math.min(bottom, point.y);
    top = Math.max(top, point.y);
    radius = Math.max(radius, Math.hypot(point.x, point.z));
    const key = `${point.x},${point.y},${point.z}`;
    let sum = shared.get(key);
    if (!sum) shared.set(key, sum = new Vector3());
    vertices[i] = sum.add(direction.fromBufferAttribute(normal, i));
  }
  const middle = (bottom + top) / 2, vertical = (2 * radius / (top - bottom)) ** 2;
  vertices.forEach((sum, i) => {
    direction.copy(sum).normalize();
    // Keep the arch of each frond. Light intersecting broadleaf lobes
    // mostly as one ellipsoid.
    if (kind !== PALM) {
      point.fromBufferAttribute(position, i);
      point.y = (point.y - middle) * vertical;
      direction.lerp(point.normalize(), 0.65).normalize();
    }
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  });
}

function tree(kind: number, high: boolean) {
  const name = SHAPES[kind], leaf = leafPaint[name] ?? GREEN, bark = barkPaint[name] ?? BARK;
  kind = kind === USUAL ? ROUND : kind;
  let pieces: Piece[];
  if (high || kind === CONE) {
    const geometry = treeGeometry(high, kind), leaves = geometry.attributes.aLeaf;
    if (high && kind !== CONE) smoothCrown(geometry, kind);
    pieces = [{ geometry, color: (i) => leaves.getX(i) ? leaf : bark }];
  } else {
    const [fork, radius] = trunkOf(kind);
    const cherry = kind === CHERRY || kind === KANZAN;
    const lobes = kind === PALM ? [] : crownOf(kind).filter((_, i) => !cherry || i % 6 === 0);
    const trunkHeight = kind === PALM || cherry ? fork : Math.max(fork, lobes[0][1] - lobes[0][4] / 2);
    const trunk = new CylinderGeometry(radius * 0.56, radius, trunkHeight, 4, 1, true).translate(0, trunkHeight / 2, 0);
    pieces = [{ geometry: trunk, color: bark }];
    if (kind === PALM) {
      const positions: number[] = [];
      const width = [0.014, 0.048, 0.042, 0.004];
      for (let i = 0; i < 18; i += 3) for (let k = 0; k < 3; k++) {
        const a = frondAt(i, k, -width[k]), b = frondAt(i, k, width[k]);
        const c = frondAt(i, k + 1, width[k + 1]), d = frondAt(i, k + 1, -width[k + 1]);
        positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      const geometry = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
      geometry.computeVertexNormals();
      smoothCrown(geometry, kind);
      pieces.push({ geometry, color: leaf });
    } else {
      for (const [i, [x, y, z, width, height]] of lobes.entries()) {
        const geometry = i ? new OctahedronGeometry(1) : new IcosahedronGeometry(1, 0);
        // Both detail-zero primitives ship with face normals. Start with
        // radial normals so scaling transforms them with the lobe.
        geometry.setAttribute("normal", geometry.attributes.position.clone());
        geometry.scale(width, height, width).translate(x, y, z);
        pieces.push({ geometry, color: leaf });
        if (cherry) {
          const branch = new Vector3(x, y - fork, z), length = branch.length();
          const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), branch.normalize());
          const geometry = new CylinderGeometry(0.004, radius * 0.5, length, 3, 1, true)
            .translate(0, length / 2, 0).applyQuaternion(turn).translate(0, fork, 0);
          pieces.push({ geometry, color: bark });
        }
      }
    }
  }
  const g = mesh(pieces);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const height = max.y - min.y;
  return g.translate(0, -min.y, 0).scale(1 / height, 1 / height, 1 / height);
}

/** Join sections through the engine's measured traffic profiles at bumper, belt and roof height. */
function car(kind: Kind) {
  const { body, along, long, wide, wheel, front, rear } = kind;
  const z = [-long, ...TOPS[body].map(([z]) => z * along).filter((z) => Math.abs(z) < long), long];
  const floor = wheel * 0.95, paint = rgb(body === "bus" ? "#efefeb" : "#989ca1");
  const rings = z.map((z) => {
    const top = topOf(kind, z, 0)!, w = wide * (Math.abs(z) === long ? 0.84 : 1);
    const belt = Math.min(top - 0.025, body === "bus" ? 1.25 : 0.55 * kind.tall);
    const roof = w * (top > belt + 0.15 * kind.tall ? body === "bus" ? 0.94 : 0.76 : 0.92);
    return [[-w, floor, z], [w, floor, z], [w, belt, z], [roof, top, z], [-roof, top, z], [-w, belt, z]];
  });
  const positions: number[] = [], colors: RGB[] = [];
  function tri(a: number[], b: number[], c: number[], color: RGB) {
    positions.push(...a, ...b, ...c);
    colors.push(color, color, color);
  }
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1], b = rings[i], pane = Math.max(a[3][1] - a[2][1], b[3][1] - b[2][1]) > 0.28 * kind.tall;
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length, color = pane && (j === 2 || j === 4) ? GLASS : paint;
      tri(a[j], a[k], b[k], color); tri(a[j], b[k], b[j], color);
    }
  }
  for (const [ring, forward] of [[rings[0], false], [rings.at(-1)!, true]] as const) for (let i = 1; i + 1 < ring.length; i++) {
    const color = body === "bus" && i >= 2 && i <= 3 ? GLASS : paint;
    if (forward) tri(ring[0], ring[i], ring[i + 1], color);
    else tri(ring[0], ring[i + 1], ring[i], color);
  }
  const pieces: Piece[] = [{ geometry: new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(positions), 3)), color: (i) => colors[i] }];
  for (const side of [-1, 1]) for (const axle of [-rear, front]) {
    const tire = new CylinderGeometry(wheel, wheel, wide * 0.26, 8).rotateZ(Math.PI / 2).translate(side * wide * 0.85, wheel, axle);
    pieces.push({ geometry: tire, color: TIRE });
  }
  return mesh(pieces);
}

const passenger: Coach["paint"] = ["#e9ebea", "#3a6ea5", "#3b4147", "#9da3a7"];
const trains: Record<string, Coach> = {
  coach: { long: TRAIN_LENGTH.coach, paint: passenger },
  cab: { long: TRAIN_LENGTH.cab, nose: 0.9, paint: passenger },
  loco: { long: TRAIN_LENGTH.loco, nose: 0.9, look: "loco", paint: ["#8a4b2a", "#e6e8e8", "#3b4147", "#4a4f54"] },
  wagon: { long: TRAIN_LENGTH.wagon, look: "wagon", paint: ["#7a4a35", "#7a4a35", "#2c2d30", "#2c2d30"] },
};

function train(coach: Coach) {
  const [body, band, low, roof] = coach.paint.map(rgb);
  return mesh([{ geometry: carShape(coach), color: (_, n, p) => {
    if (p.y < 0.5) return TIRE;
    if (n.y > 0.55) return roof;
    if (coach.look === "wagon") return body;
    if (p.y < 1.3) return low;
    if (p.y < 2.7 && (!coach.look || n.z > 0.35 && p.z > 0)) return GLASS;
    return p.y < 3.35 ? band : body;
  } }]);
}

const boatPaint: RGB[] = [[0.90, 0.90, 0.87], [0.86, 0.85, 0.80], [0.93, 0.93, 0.91], GLASS, [0.80, 0.81, 0.82],
  [0.13, 0.22, 0.42], [0.62, 0.47, 0.32], [0.14, 0.15, 0.17], [0.66, 0.68, 0.70], [0.88, 0.88, 0.85]];

/** Standalone meshes: +Y up, +Z forward. Tree roots and boat waterlines are at Y=0;
 * trains sit on the rails, cars on the street, and lift cabins hang below the cable grip. */
export function prototypes(): Map<string, BufferGeometry> {
  const all = new Map<string, BufferGeometry>();
  SHAPES.forEach((name, kind) => {
    all.set(`tree:${name}:low`, tree(kind, false));
    all.set(`tree:${name}:high`, tree(kind, true));
  });
  for (const kind of KINDS) {
    const key = `car:${kind.body}`;
    if (!all.has(key)) all.set(key, car(kind));
  }
  for (const [name, coach] of Object.entries(trains)) all.set(`train:${name}`, train(coach));
  for (const [name, shuttle] of [["gondola", undefined], ["shuttle", 1]] as const) {
    const size = cabinOf({ id: 0, points: [], shuttle }), geometry = cabinShape(size, CABIN_HANG, "#d5d9d8");
    const { aPaint: paint, aGlass: glass } = geometry.attributes;
    all.set(`lift:${name}`, mesh([{ geometry, color: (i) => glass.getX(i) ? GLASS : [paint.getX(i), paint.getY(i), paint.getZ(i)] }]));
  }
  for (const { name } of BOATS) {
    const pieces = (name === "sail" ? [false, true] : [false]).map((rig): Piece => {
      const geometry = boatShape(name, rig), part = geometry.attributes.aPart;
      return { geometry, color: (i) => boatPaint[Math.floor(part.getX(i))] };
    });
    all.set(`boat:${name}`, mesh(pieces));
  }
  return all;
}
