import type { Group } from "three";
import { walkOn, type Walk, type Floors } from "./walk.ts";

type Frame = { origin: number[]; linear: number[]; rings: number[][][]; floors?: Record<string, Floors>; elevated?: string[] };

function contains(ring: number[][], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) inside = !inside;
  }
  return inside;
}

/** Use exactly the same local-to-map transform and activation as the rendering pass. */
export function districtWalk(frame: Frame, visible: () => boolean) {
  const [ox, oy, oz] = frame.origin, [a, b, c, d] = frame.linear, det = a * d - b * c;
  const surfaces = new Map<string, Walk>();
  return {
    add(id: string, scene: Group) {
      if (frame.floors && Object.hasOwn(frame.floors, id)) surfaces.set(id, walkOn(scene, frame.floors[id], frame.elevated?.includes(id)));
    },
    clear() { surfaces.clear(); },
    floor(x: number, y: number, z: number) {
      if (!visible()) return;
      const u = (d * (x - ox) - b * (z - oz)) / det, v = (a * (z - oz) - c * (x - ox)) / det;
      let top = -Infinity;
      for (const sample of surfaces.values()) top = Math.max(top, sample(u, y - oy, v) ?? -Infinity);
      if (top !== -Infinity && frame.rings.some(ring => contains(ring, x, z))) return top + oy;
    },
  };
}
