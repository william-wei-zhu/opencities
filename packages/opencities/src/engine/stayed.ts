import { Color, Vector3 } from "three";
import type { cornersOf } from "./corners.ts";
import { FACADE } from "./shaders.ts";

const walk = new Color("#b9b4a8").toArray(), curb = new Color("#c0bcb2").toArray();
const asphalt = new Color("#95918c").toArray(), edge = new Color("#a5a29c").toArray();
const pole = new Color("#929799").toArray(), paint = new Color("#e2e3dc").toArray();
const bulb = new Color("#fff6e2").toArray(), up = new Vector3(0, 1, 0);

/** The road is 10.5 m across on São Paulo's crossing. Beyond it are
 * a 40 cm barrier, an 85 cm walk, and the 1.50 m girder carrying
 * the stay sockets. Distances run through every bend in one piece. */
export function stayedRoad(out: ReturnType<typeof cornersOf>, line: Vector3[], across: Vector3[], width: number) {
  const half = width / 2 + 0.8, inner = half - 2.75;
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + line[i - 1].distanceTo(line[i]));
  const face = (p: Vector3[], color: number[], n: Vector3, kind = 0, walls?: number[][]) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.start();
      out.add(p[k].x, p[k].y, p[k].z);
      out.add(n.x, n.y, n.z);
      out.add(walls ? walls[k][0] : 0, walls ? walls[k][1] : 20);
      out.add(inner, kind, kind ? FACADE.lit : FACADE.plain, 20);
      out.add(color[0], color[1], color[2]);
      out.end();
    }
  };
  const at = (j: number, m: number, h = 0) => line[j].clone().addScaledVector(across[j], m / half).addScaledVector(up, h);
  let lamp = 14;
  for (let j = 0; j + 1 < line.length; j++) {
    const a = along[j], b = along[j + 1];
    const side = across[j].clone().add(across[j + 1]).normalize();
    const tangent = line[j + 1].clone().sub(line[j]).normalize();
    const n = side.clone().cross(tangent).normalize();
    const flat = (x: number, y: number, h: number) => [at(j, x, h), at(j, y, h), at(j + 1, y, h), at(j + 1, x, h)];
    face(flat(-inner, inner, 0), asphalt, n, 1, [[-inner, a], [inner, a], [inner, b], [-inner, b]]);
    face(flat(-half, half, -1.35), edge, n.clone().negate());
    for (const sign of [-1, 1]) {
      const wall = (x: number, low: number, y: number, high: number, color: number[]) => {
        const normal = side.clone().multiplyScalar((low - high) * sign).addScaledVector(up, y - x).normalize();
        face([at(j, x * sign, low), at(j + 1, x * sign, low), at(j + 1, y * sign, high), at(j, y * sign, high)], color, normal);
      };
      wall(inner, 0, inner + 0.1, 0.78, curb);
      face(flat(sign * (inner + 0.1), sign * (inner + 0.4), 0.78), curb, n);
      wall(inner + 0.4, 0.78, inner + 0.4, 0.16, edge);
      face(flat(sign * (inner + 0.4), sign * (half - 1.5), 0.16), walk, n);
      wall(half - 1.5, 0.16, half - 1.5, 0.61, edge);
      face(flat(sign * (half - 1.5), sign * half, 0.61), curb, n);
      wall(half, 0.61, half, -1.35, edge);
      // At the joins the next slab can be narrower and have no barrier.
      for (const end of [j, j + 1]) {
        if (end !== 0 && end !== line.length - 1) continue;
        const normal = tangent.clone().multiplyScalar(end ? 1 : -1);
        const cap = (x: number, y: number, low: number, high: number) =>
          face([at(end, sign * x, low), at(end, sign * x, high), at(end, sign * y, high), at(end, sign * y, low)], edge, normal);
        cap(0, inner, -1.35, 0);
        cap(inner, inner + 0.4, -1.35, 0.78);
        cap(inner + 0.4, half - 1.5, -1.35, 0.16);
        cap(half - 1.5, half, -1.35, 0.61);
      }
      // White rail above the concrete, interrupted at the expansion joints.
      const hand = inner + 0.24;
      wall(hand, 1.18, hand, 1.28, paint);
      const count = Math.ceil((b - a) / 3.5);
      for (let k = 0; k < count; k++) {
        const post = at(j, sign * hand).lerp(at(j + 1, sign * hand), k / count);
        const postAt = (u: number, h: number) => post.clone().addScaledVector(tangent, u).addScaledVector(up, h);
        face([postAt(-0.05, 0.75), postAt(0.05, 0.75), postAt(0.05, 1.24), postAt(-0.05, 1.24)], paint, side);
      }
    }
    // One outrigged streetlight about every 28 m. The luminaires
    // share the same distance along the road as the light pools.
    while (lamp < b) {
      const t = (lamp - a) / (b - a);
      const p = (x: number, h: number, u: number) => at(j, x, h).lerp(at(j + 1, x, h), t).addScaledVector(tangent, u);
      const m = -inner - 0.15;
      const shaft = (x: number, h: number, y: number, k: number, radius: number) => {
        const v = side.clone().multiplyScalar(k - h).addScaledVector(up, x - y).normalize();
        face([p(x, h, -radius), p(x, h, radius), p(y, k, radius), p(y, k, -radius)], pole, v);
        const q = (x: number, y: number, t: number) => p(x, y, 0).addScaledVector(v, t);
        face([q(x, h, -radius), q(x, h, radius), q(y, k, radius), q(y, k, -radius)], pole, tangent);
      };
      shaft(m, 0.72, m, 8.25, 0.087);
      shaft(m, 8.2, m + 0.49, 8.76, 0.083);
      shaft(m + 0.44, 8.74, m + 1.8, 9.0, 0.074);
      shaft(m + 1.77, 8.98, m + 2.78, 9.12, 0.16);
      face([p(m + 1.8, 8.84, -0.15), p(m + 1.8, 8.84, 0.15), p(m + 2.78, 8.98, 0.15), p(m + 2.78, 8.98, -0.15)], bulb, up.clone().negate(), 2);
      lamp += 28;
    }
  }
}
