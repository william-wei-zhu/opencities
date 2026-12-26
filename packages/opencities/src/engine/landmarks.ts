import * as THREE from "three";
import { cornersOf } from "./corners.ts";
import { BAY } from "./facades.ts";
import type { Ground } from "./hills.ts";
import { FACADE } from "./shaders.ts";

/** A tower that narrows smoothly, which stacked blocks can't show. Each level is a height above the street, then its outline, all in half meters. Every outline has the same number of points. */
export type Taper = { color: string; levels: [up: number, ...ring: number[]][] };
/** A pair of light strengths at each end. A tapered member also
 * gives the rotation and half sizes of its rectangular sections. */
type Profile = [warm: number, neutral: number, warmEnd: number, neutralEnd: number, angle?: number, depth?: number, tip?: number, tipDepth?: number];
/** A beam of an open tower: color, half its thickness in meters, then both ends as east, north and up from the sea, in half meters. */
export type Beam3 = [color: string, half: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, profile?: Profile];

/** Landmarks whose true shapes were measured in a laser scan, because the map draws them wrong. */
export function landmarkGeometry(tapers: Taper[], beams: Beam3[], ground: Ground) {
  const all = cornersOf({ position: 3, normal: 3, aWall: 2, aBuild: 4, aPaint: 3 });
  const put = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, about: number[], color: number[]) => {
    all.start();
    all.add(p.x, p.y, p.z);
    all.add(n.x, n.y, n.z);
    all.add(u, v);
    all.add(about[0], about[1], about[2], about[3]);
    all.add(color[0], color[1], color[2]);
    all.end();
  };
  tapers.forEach(({ color, levels }, index) => {
    const rgb = new THREE.Color(color).toArray(), top = levels.at(-1)![0] / 2, about = [11 + index, 0, FACADE.glass, top];
    const foot = ground(levels[0][1] / 2, -levels[0][2] / 2), count = (levels[0].length - 1) / 2;
    const at = (level: number, i: number) => { const l = levels[level], k = (i % count) * 2; return new THREE.Vector3(l[k + 1] / 2, l[0] / 2 + foot, -l[k + 2] / 2); };
    const middle = levels[0].slice(1).reduce((m, v, i) => (i % 2 ? m.setZ(m.z - v / 2 / count) : m.setX(m.x + v / 2 / count)), new THREE.Vector3());
    // Windows are counted along the lowest outline, so their lines run unbroken to the top.
    const along = [0];
    for (let i = 0; i < count; i++) along.push(along[i] + at(0, i).distanceTo(at(0, i + 1)) / BAY[FACADE.glass]);
    const out = (level: number, i: number) => {
      const side = at(level, i + 1).sub(at(level, i + count - 1)), n = new THREE.Vector3(-side.z, 0, side.x).normalize();
      return n.dot(at(level, i).sub(middle).setY(0)) < 0 ? n.negate() : n;
    };
    for (let l = 0; l + 1 < levels.length; l++) for (let i = 0; i < count; i++) {
      for (const [a, b] of [[l, i], [l, i + 1], [l + 1, i + 1], [l, i], [l + 1, i + 1], [l + 1, i]]) put(at(a, b), out(a, b), along[b], levels[a][0] / 2, about, rgb);
    }
    const last = levels.length - 1, ring = Array.from({ length: count }, (_, i) => at(last, i)), up = new THREE.Vector3(0, 1, 0);
    for (const tri of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.z)), [])) for (const i of tri) put(ring[i], up, 0, -1, about, rgb);
  });
  for (const [color, half, x1, y1, z1, x2, y2, z2, profile] of beams) {
    const a = new THREE.Vector3(x1 / 2, z1 / 2, -y1 / 2), b = new THREE.Vector3(x2 / 2, z2 / 2, -y2 / 2), d = b.clone().sub(a).normalize();
    if (profile && profile[4] != null) {
      const [, , , , turn, depth = half, end = half, tip = depth] = profile;
      const side = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
      const axis = z1 === z2 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(-Math.sin(turn), 0, -Math.cos(turn));
      const corner = (point: THREE.Vector3, w: number, r: number, k: number) =>
        point.clone().addScaledVector(side, k === 0 || k === 3 ? -w : w).addScaledVector(axis, k < 2 ? -r : r);
      const verts = [0, 1, 2, 3].map((k) => corner(a, half, depth, k)).concat([0, 1, 2, 3].map((k) => corner(b, end, tip, k)));
      // A low seed distinguishes poured concrete from the yellow steel.
      const center = a.clone().lerp(b, 0.5), rgb = new THREE.Color(color).toArray(), about = [1, 0, FACADE.lit, 20];
      const face = (i: number, j: number, k: number, l: number) => {
        const p = verts[i], n = verts[j].clone().sub(p).cross(verts[k].clone().sub(p)).normalize();
        if (n.dot(p.clone().sub(center)) < 0) n.negate();
        for (const t of [i, j, k, i, k, l]) put(verts[t], n, t < 4 ? profile[0] : profile[2], t < 4 ? profile[1] : profile[3], about, rgb);
      };
      for (let i = 0; i < 4; i++) face(i, i + 4, (i + 1) % 4 + 4, (i + 1) % 4);
      face(0, 1, 2, 3); face(4, 5, 6, 7);
      continue;
    }
    const side = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), rise = new THREE.Vector3().crossVectors(side, d);
    const corner = (end: THREE.Vector3, k: number, r = half) => end.clone().addScaledVector(side, k === 0 || k === 3 ? -r : r).addScaledVector(rise, k < 2 ? -r : r);
    // Steel sleeves at the lower ends of the stays. The last part
    // of each sleeve tapers down to the cable on the same axis.
    if (profile) {
      const socket = a.clone().addScaledVector(d, 2.7), neck = a.clone().addScaledVector(d, 3.1);
      const silver = new THREE.Color("#a3a6a6").toArray(), yellow = new THREE.Color("#edcb49").toArray();
      const about = [5, 0, FACADE.lit, 20];
      for (let k = 0; k < 4; k++) {
        const m = (k + 1) % 4, n = corner(a, k).add(corner(a, m)).multiplyScalar(0.5).sub(a).normalize();
        const jacket = (from: THREE.Vector3, to: THREE.Vector3, tip: number, paint: number[]) => {
          const points = [corner(from, k, 0.16), corner(to, k, tip), corner(to, m, tip), corner(from, m, 0.16)];
          for (const j of [0, 1, 2, 0, 2, 3]) put(points[j], n, profile[0], profile[1], about, paint);
        };
        jacket(a, socket, 0.16, silver);
        jacket(socket, neck, half, yellow);
      }
    }
    const rgb = new THREE.Color(color).toArray(), about = [5, 0, profile ? FACADE.lit : FACADE.plain, 20];
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4, n = corner(a, k).add(corner(a, m)).multiplyScalar(0.5).sub(a).normalize();
      for (const [end, i] of [[a, k], [b, k], [b, m], [a, k], [b, m], [a, m]] as const) {
        put(corner(end, i), n, profile ? end === a ? profile[0] : profile[2] : 0, profile ? end === a ? profile[1] : profile[3] : 20, about, rgb);
      }
    }
  }
  const g = all.done();
  if (beams.some((b) => b[8])) g.userData.floodlights = true;
  return g;
}
