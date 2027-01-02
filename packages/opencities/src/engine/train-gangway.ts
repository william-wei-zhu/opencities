import * as THREE from "three";
import { shapesOf } from "./explore/shapes.ts";
import type { TrainCar } from "./train-boarding.ts";
import type { Handle } from "./train-handles.ts";

export const FLOOR = 0.66;

/** Ends are in the car's own coordinates, not the train's direction of travel. */
export function neighbor(car: TrainCar, end: number) {
  const cars = car.consist;
  if (!cars || (end !== -1 && end !== 1)) return;
  const index = cars.indexOf(car);
  if (index < 0) return;
  const toward = car.back ? end : -end;
  const other = cars[index + toward];
  if (other?.layout) return { car: other, end: other.back ? -toward : toward };
}

export function vestibules(car: TrainCar, room: THREE.Mesh) {
  const ends = [-1, 1].map((end) => {
    const wall = end < 0 ? -car.long + 0.12 : car.long - Math.max(0.12, car.layout?.nose ?? 0);
    const limit = end * Math.min(car.long - 1.4, Math.abs(wall) - 0.55);
    const parts = shapesOf(), connected = !!neighbor(car, end);
    const box = (x: number, y: number, w: number, h: number, depth: number, color: number) =>
      parts.add(new THREE.BoxGeometry(w, h, 0.055).translate(x, y, wall - end * depth), color);
    for (const side of [-1, 1]) {
      box(side * 0.96, 1.83, 0.84, 2.34, 0, 0xb6b8b6);
      box(side * 0.57, 1.75, 0.06, 2.18, 0.035, 0x484d54);
    }
    box(0, 2.92, 1.08, 0.18, 0, 0x63696e);
    box(0, FLOOR + 0.015, 1.08, 0.03, 0.05, 0xf3bb39);
    const x = -end * 0.79;
    if (connected) {
      box(x, 1.92, 0.32, 0.42, 0.06, 0x263039);
      box(x, 1.92, 0.24, 0.32, 0.095, 0xffc531);
      for (const side of [-1, 1]) box(x + side * 0.054, 1.92, 0.035, 0.14, 0.13, 0x303840);
    }
    room.add(parts.mesh(11, { emissive: 0x36332e }));
    const leaf = shapesOf();
    leaf.add(new THREE.BoxGeometry(1.08, 2.17, 0.045), 0x858e94);
    leaf.add(new THREE.BoxGeometry(0.79, 0.9, 0.052).translate(0, 0.33, 0), 0x202c35);
    leaf.add(new THREE.BoxGeometry(0.65, 0.76, 0.058).translate(0, 0.33, 0), 0x395568);
    leaf.add(new THREE.BoxGeometry(0.055, 0.45, 0.085).translate(-0.46, -0.1, 0), 0xdfdeda);
    const door = leaf.mesh(11, { emissive: 0x302e2b });
    door.position.set(0, 1.745, wall + end * 0.036);
    room.add(door);
    const button = connected && new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x, 1.92, wall - end * 0.1), new THREE.Vector3(0.45, 0.55, 0.22));
    return { end, wall, limit, button, door };
  });
  const inverse = new THREE.Matrix4(), local = new THREE.Ray(), hit = new THREE.Vector3();
  return {
    at: (end: number) => ends[end < 0 ? 0 : 1],
    pick(ray: THREE.Ray): Handle | undefined {
      room.updateWorldMatrix(true, false);
      local.copy(ray).applyMatrix4(inverse.copy(room.matrixWorld).invert());
      for (const { button, end } of ends) if (button && local.intersectBox(button, hit) && local.origin.distanceTo(hit) < 4.6)
        return { kind: "passage", end };
    },
  };
}

/** Join the two moving door frames, including the pitch of each car. */
export function bellows() {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(24), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  const indices = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    indices.push(i, j, j + 4, i, j + 4, i + 4);
  }
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x45494d, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  const point = new THREE.Vector3();
  function fit(room: THREE.Mesh, end: number, wall: number, other: boolean) {
    room.updateMatrix();
    for (let i = 0; i < 4; i++) {
      const side = (i === 0 || i === 3 ? -1 : 1) * (other ? -end : end);
      point.set(side * 0.535, i < 2 ? FLOOR : 2.82, wall - end * 0.04).applyMatrix4(room.matrix);
      position.setXYZ((other ? 4 : 0) + i, point.x, point.y, point.z);
    }
    position.needsUpdate = true;
  }
  return { mesh, fit };
}
