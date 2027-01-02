import * as THREE from "three";
import type { Mover } from "./explore/carry.ts";
import type { Footing } from "./footing.ts";
import type { Ground } from "./hills.ts";
import { pick, type Solid } from "./pick.ts";

type Car = { mover: Mover; name: string; shape?: THREE.BufferAttribute | THREE.InterleavedBufferAttribute };
type Hidden = (x: number, z: number) => boolean;

/** Put the ray in the coach's own axes, including its pitch on a slope. */
export function pickTrain(ray: THREE.Ray, cars: readonly Car[], hidden?: Hidden) {
  const local = new THREE.Ray(), box = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
  let best: { distance: number; mover: Mover; name: string } | null = null;
  for (const { mover, name, shape } of cars) {
    const { x, y, z, sin, cos, long, wide, pitch } = mover;
    // Even the bow on a locomotive fits within five meters of the rails.
    if (y <= -1e4 || ray.distanceSqToPoint(a.set(x, y, z)) > long * long + wide * wide + 25) continue;
    local.copy(ray).origin.sub(a);
    const flat = Math.cos(pitch), rise = Math.sin(pitch);
    for (const p of [local.origin, local.direction]) {
      const ahead = sin * p.x + cos * p.z;
      p.set(cos * p.x - sin * p.z, flat * p.y - rise * ahead, rise * p.y + flat * ahead);
    }
    box.min.set(-wide, 0, -long);
    box.max.set(wide, shape ? 5 : mover.top(0, 0) ?? 0, long);
    if (!local.intersectBox(box, hit)) continue;
    // Test the actual sides, ends and bogies. The roof people stand on extends into the gaps.
    let distance = Infinity;
    if (shape) {
      for (let i = 0; i < shape.count; i += 3) {
        if (local.intersectTriangle(a.fromBufferAttribute(shape, i), b.fromBufferAttribute(shape, i + 1), c.fromBufferAttribute(shape, i + 2), false, hit)) distance = Math.min(distance, hit.distanceTo(local.origin));
      }
    } else distance = hit.distanceTo(local.origin);
    if (distance >= (best?.distance ?? Infinity)) continue;
    if (hidden) {
      ray.at(distance, hit);
      if (hidden(hit.x, hit.z) || hidden(x, z)) continue;
    }
    best = { distance, mover, name };
  }
  return best;
}

/** Keep just the triangles used for picking, not the attributes released after drawing. */
export function railOccluder(source: THREE.BufferGeometry, paint: THREE.Material) {
  const position = source.getAttribute("position") as THREE.BufferAttribute;
  const shape = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position.array, 3));
  if (source.index) shape.setIndex(new THREE.BufferAttribute(source.index.array, 1));
  shape.boundingSphere = source.boundingSphere;
  return new THREE.Mesh(shape, paint);
}

/** Use the usual building picker so that gates and gaps in landmarks stay open. */
export function trainInView(ray: THREE.Ray, distance: number, solids: Solid[], ground: Ground, covers: readonly THREE.Mesh[], cut?: Footing["cut"]) {
  const surface: Ground = (x, z) => {
    const opening = cut?.(x, z);
    if (!opening) return ground(x, z);
    return opening.roofed ? Math.max(ground(x, z), opening.roof) : opening.y;
  };
  // Mark the point on the coach, not its whole bounding box, in the list of possible taps.
  const point = ray.at(distance, new THREE.Vector3());
  // The building picker allows a foundation to sit in a slope. A coach has no such allowance.
  if (point.y < surface(point.x, point.z)) return false;
  const box = new THREE.Box3().setFromCenterAndSize(point, new THREE.Vector3(0.01, 0.01, 0.01));
  const ring = [box.min.x, box.max.x].flatMap((x, i) => (i ? [box.max.z, box.min.z] : [box.min.z, box.max.z]).map((z) => new THREE.Vector2(x, -z)));
  const car: Solid = { id: "", ring, box, low: box.min.y, high: box.max.y };
  if (pick(ray, [...solids, car], surface) !== car) return false;
  // Railway bridges, station roofs and platforms keep their triangles.
  const caster = new THREE.Raycaster(ray.origin, ray.direction, 0, distance);
  return !covers.some((o) => caster.intersectObject(o, false).length);
}

/** Look down the side of the selected coach, between its windows and the
 * tunnel wall. At a bend the other side can have more room. */
function tunnelFrame(m: Mover, reverse: boolean, footing: Footing) {
  const { x, y, z, sin, cos } = m, cut = footing.cut(x, z, y);
  if (!cut?.roofed || Math.abs(cut.y - y) > 1) return;
  const back = (reverse ? -1 : 1) * Math.min(4, m.long * 0.6), slope = Math.tan(m.pitch);
  const at = (along: number, off: number, up: number): [number, number, number] =>
    [x + sin * along + cos * off, y + up + slope * along, z + cos * along - sin * off];
  for (const sign of [1, -1]) {
    const eye = at(back, sign * (m.wide + 0.4), 2.6), room = footing.cut(eye[0], eye[2], y);
    if (room && Math.abs(room.y - cut.y) < 1) return { eye, look: at(-back, sign * (m.wide - 0.3), 2) };
  }
  return { eye: at(0, m.wide + 0.25, 2.6), look: at(-back, m.wide - 0.3, 2) };
}

/** Stay on one coach, even when several trains on the same line pass each other. */
export function followTrain(mover: Mover, angle: number, footing?: Footing, hidden?: Hidden) {
  let { x, y, z } = mover;
  // Look along the tracks in whichever direction needs the smaller initial turn.
  const reverse = Math.sin(angle) * mover.sin + Math.cos(angle) * mover.cos < 0;
  return () => {
    const dx = mover.x - x, dz = mover.z - z;
    // An undrawn stretch, the end of a run, or a jump to another part of the timetable.
    if (mover.y <= -1e4 || Math.hypot(dx, mover.y - y, dz) > 100 || hidden?.(mover.x, mover.z)) return null;
    x = mover.x; y = mover.y; z = mover.z;
    const turn = Math.atan2(mover.sin, mover.cos) + (reverse ? Math.PI : 0) - angle;
    angle += Math.atan2(Math.sin(turn), Math.cos(turn));
    return { x, y, z, angle, dx, dz, frame: footing && tunnelFrame(mover, reverse, footing) };
  };
}
