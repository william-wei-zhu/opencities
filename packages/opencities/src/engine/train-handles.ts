import * as THREE from "three";
import { ball, shapesOf } from "./explore/shapes.ts";
import type { PlatformStop } from "./train-doors.ts";
import type { TrainCar } from "./train-boarding.ts";

type Lever = "brake" | "door";
export type Handle = { kind: Lever } | { kind: "passage"; end: number };

/** A single panel near the middle, beside rather than across a central door. */
export function handlesOf(room: THREE.Mesh, centers: number[]) {
  const z = centers.includes(0) ? -0.96 : 0;
  const parts = shapesOf();
  parts.add(new THREE.BoxGeometry(0.05, 2.08, 0.05).translate(0.85, 1.7, z), 0x9ca2a5);
  parts.add(new THREE.BoxGeometry(0.1, 0.91, 0.36).translate(0.84, 2.07, z), 0x25282b);
  const targets = (["brake", "door"] as const).map((kind) => {
    const y = kind === "brake" ? 2.27 : 1.87, color = kind === "brake" ? 0xf23524 : 0x0ec77a;
    parts.add(new THREE.BoxGeometry(0.035, 0.36, 0.32).translate(0.78, y, z), 0xf6ebd4);
    parts.add(new THREE.BoxGeometry(0.04, 0.31, 0.27).translate(0.75, y, z), 0x33383b);
    const lever = shapesOf();
    lever.add(new THREE.BoxGeometry(0.09, 0.055, 0.055), 0x171819);
    lever.add(new THREE.BoxGeometry(0.055, 0.067, 0.24).translate(-0.055, 0, 0), color);
    const grip = lever.mesh(12, { emissive: color, emissiveIntensity: 0.35 });
    grip.position.set(0.7, y, z);
    room.add(grip);
    const box = new THREE.Box3().setFromCenterAndSize(grip.position, new THREE.Vector3(0.29, 0.39, 0.36));
    return { kind, box, grip };
  });
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.34), new THREE.MeshBasicMaterial({ color: 0xffda55 }));
  const glove = shapesOf();
  glove.add(ball(0.064, 0.047, 0.06), 0xdec9a1);
  glove.add(ball(0.035, 0.025, 0.024, 0.01, 0.04, -0.03), 0xdec9a1);
  glove.add(new THREE.CylinderGeometry(0.045, 0.066, 0.39, 8).rotateZ(-0.78).translate(-0.16, -0.16, 0), 0x354966);
  const hand = glove.mesh(12, { emissive: 0x302818 });
  hand.visible = false;
  glow.visible = false;
  room.add(parts.mesh(11, { emissive: 0x271f18 }), glow, hand);
  const inverse = new THREE.Matrix4(), local = new THREE.Ray(), hit = new THREE.Vector3();
  const handle = (ray?: THREE.Ray): Handle | undefined => {
    glow.visible = false;
    if (!ray) return;
    room.updateWorldMatrix(true, false);
    local.copy(ray).applyMatrix4(inverse.copy(room.matrixWorld).invert());
    let best: (typeof targets)[number] | undefined, distance = 4;
    for (const target of targets) {
      if (!local.intersectBox(target.box, hit)) continue;
      const d = local.origin.distanceTo(hit);
      if (d < distance) { best = target; distance = d; }
    }
    if (best) {
      best.box.getCenter(glow.position);
      glow.position.x = 0.778;
      glow.visible = true;
    }
    return best;
  };
  let turning: Lever | undefined, age = 0;
  const touch = new THREE.Vector3();
  return {
    handle,
    turn(kind: Lever) { turning = kind; age = 0; },
    animate(dt: number, brake: boolean, door: boolean, firstPerson: boolean) {
      age += dt;
      hand.visible = false;
      if (age >= 0.75) turning = undefined;
      for (const { kind, grip } of targets) {
        const active = kind === "brake" ? brake : door;
        const twist = kind === turning ? THREE.MathUtils.smoothstep(age, 0.23, 0.5) : 1;
        grip.rotation.x = (active ? twist : 1 - twist) * Math.PI / 2;
      }
      if (turning) {
        const { grip } = targets.find((t) => t.kind === turning)!;
        const reach = THREE.MathUtils.smoothstep(age, 0, 0.23) * (1 - THREE.MathUtils.smoothstep(age, 0.5, 0.75));
        hand.visible = firstPerson;
        hand.position.copy(grip.position);
        hand.position.x -= 0.1 + 0.25 * (1 - reach);
        hand.position.y -= 0.55 * (1 - reach);
        hand.rotation.x = grip.rotation.x;
        return { at: room.localToWorld(touch.copy(hand.position)), reach, turn: grip.rotation.x };
      }
    },
  };
}

export type ManualDoors = { open: boolean; amount: number; closingAt?: PlatformStop };

export function trainControls() {
  let braking = false, speed = 1;
  const doors = new Map<TrainCar, ManualDoors>();
  return {
    get braking() { return braking; },
    get manual() { return doors.size > 0; },
    brake(car: TrainCar) {
      braking = !braking;
      // Already stationary: don't spend the last seconds of a stop braking
      // through the door-closing window, especially at double speed.
      if (braking && car.stop) speed = 0;
    },
    open(car: TrainCar) {
      const current = doors.get(car), open = !current?.open;
      doors.set(car, { open, amount: current?.amount ?? 0, closingAt: open || car.lastStop ? undefined : car.stop });
      return open;
    },
    opening(car: TrainCar) { return doors.get(car); },
    transfer(car: TrainCar, next: TrainCar) {
      const state = doors.get(car);
      if (state) { doors.delete(car); doors.set(next, state); }
    },
    reset() { braking = false; speed = 1; doors.clear(); },
    advance(dt: number, rate: number) {
      for (const [car, state] of doors) {
        state.amount = THREE.MathUtils.clamp(state.amount + (state.open ? dt : -dt) / 1.2, 0, 1);
        if (!state.amount && !state.open && (!car.stop || car.stop !== state.closingAt)) doors.delete(car);
      }
      // Integrate the ramp even if a second click reverses it midway. Following
      // trains, signals and crossings share this clock; lifts do not.
      const before = speed, target = braking ? 0 : 1;
      const ramp = Math.min(dt, 2 * Math.abs(target - speed));
      speed += Math.sign(target - speed) * ramp / 2;
      return rate * (ramp * (before + speed) / 2 + (dt - ramp) * speed);
    },
  };
}
