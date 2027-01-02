import * as THREE from "three";
import type { Mover } from "./explore/carry.ts";
import { shapesOf } from "./explore/shapes.ts";
import { topOf } from "./footing.ts";
import type { Point } from "./rails.ts";
import { doorCenters, type DoorLayout, type Doorway } from "./train-doors.ts";

export type TrainCar = Mover & { name: string; tall: number; doors?: Doorway[]; layout?: DoorLayout };
type Clear = (landing: Point) => boolean;
const FLOOR = 0.66;

/** One estimated interior, only for the coach seen from inside. Leave every vestibule clear. */
function cabin(half: number, layout?: DoorLayout) {
  const parts = shapesOf(), doors = doorCenters(2 * half, layout);
  const ends = [-half + 1.2, ...doors.flatMap((door) => [door - 0.9, door + 0.9]), half - 1.2];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    parts.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  box(0, FLOOR - 0.04, 0, 2.76, 0.08, 2 * half, 0x46484c);
  box(0, 3.05, 0, 2.76, 0.1, 2 * half, 0xb8b4ac);
  for (const side of [-1, 1]) {
    box(side * 0.64, 2.98, 0, 0.19, 0.05, half * 2 - 1, 0xfff9e6);
    box(side * 0.85, 2.74, 0, 0.04, 0.04, 2 * doors.at(-1)! + 1.6, 0x979ba1);
    for (const door of doors) {
      box(side * 1.29, FLOOR + 0.01, door, 0.18, 0.02, 1.42, 0xe7b748);
      for (const off of [-0.8, 0.8]) box(side * 0.85, 1.71, door + off, 0.045, 2.1, 0.045, 0x9ca2a5);
    }
    for (let i = 0; i < ends.length - 1; i += 2) {
      const from = ends[i], to = ends[i + 1];
      const z = (from + to) / 2, d = to - from;
      if (d <= 0) continue;
      box(side * 1.16, 0.88, z, 0.38, 0.44, d, 0x67696b);
      box(side * 1.1, 1.11, z, 0.54, 0.12, d, 0x2e536f);
      box(side * 1.32, 1.4, z, 0.12, 0.48, d, 0x436987);
    }
  }
  return parts.mesh(11, { emissive: 0x514d46 });
}

const within = (p: Point, reach: number) => Math.max(Math.abs(p.x), Math.abs(p.z)) < reach;

/** Each mover belongs to exactly one instance for the whole life of this railway. */
export function boardingOf(group: THREE.Group, coaches: TrainCar[]) {
  const near = (p: Point, reach: number, clear: Clear, through?: Doorway) => {
    let best: { car: TrainCar; door: Doorway } | null = null, distance = 2.1;
    for (const car of coaches) {
      if (!car.doors?.length || car.y <= -1e4) continue;
      for (const door of car.doors) {
        if (through && door !== through) continue;
        const { landing, side, platform } = door, far = Math.hypot(p.x - landing.x, p.z - landing.z);
        if (far > distance || !within(landing, reach) || !within(car, reach)) continue;
        if (((p.x - car.x) * car.cos - (p.z - car.z) * car.sin) * side < car.wide) continue;
        const y = topOf(platform, p.x, p.z);
        if (y === null || Math.abs(p.y - y) > 0.3 || !clear(landing)) continue;
        best = { car, door };
        distance = far;
      }
    }
    return best;
  };
  /** Include closed cars and the coupler gap, but not a train above or below this platform. */
  const beside = (p: Point) => {
    let best: TrainCar | undefined, distance = 3.5;
    for (const car of coaches) {
      if (car.y <= -1e4) continue;
      const x = p.x - car.x, z = p.z - car.z, side = Math.abs(x * car.cos - z * car.sin);
      if (side >= distance || side < car.wide) continue;
      const ahead = x * car.sin + z * car.cos;
      if (Math.abs(ahead) > car.long + 0.35 || Math.abs(p.y - car.y - ahead * Math.tan(car.pitch) - FLOOR) > 0.8) continue;
      best = car;
      distance = side;
    }
    return best;
  };
  return {
    coaches, near, beside,
    /** Stop at the platform edge if it comes before the coach. A step along
     * the edge slides past doors; only a step into the opening asks to board. */
    threshold(p: Point, platform: Doorway["platform"], dx: number, dz: number, radius: number) {
      const car = beside(p);
      if (!car) return;
      const x = p.x - car.x, z = p.z - car.z, side = x * car.cos - z * car.sin;
      const inward = -(dx * car.cos - dz * car.sin) * Math.sign(side);
      if (inward <= 0 || (Math.abs(side) - inward > car.wide + radius && topOf(platform, p.x + dx, p.z + dz) !== null)) return;
      const along = dx * car.sin + dz * car.cos;
      const ahead = (x * car.sin + z * car.cos + along) / Math.cos(car.pitch);
      const door = inward >= Math.abs(along) ? car.doors?.find((d) => d.side * side > 0 && Math.abs(d.ahead - ahead) <= 0.69) : undefined;
      const slide = topOf(platform, p.x + along * car.sin, p.z + along * car.cos) === null ? 0 : along;
      return { door, dx: slide * car.sin, dz: slide * car.cos };
    },
    board(p: Point, reach: number, clear: Clear, through?: Doorway) {
      const entry = near(p, reach, clear, through);
      if (!entry) return null;
      const { car, door } = entry, room = cabin(car.long, car.layout);
      group.add(room);
      let ahead = door.ahead, side = 0, heading = Math.atan2(car.sin, car.cos), last = door;
      const place = () => {
        room.position.copy(car);
        room.rotation.set(-car.pitch, heading, 0, "YXZ");
        const along = ahead * Math.cos(car.pitch) - FLOOR * Math.sin(car.pitch);
        p.x = car.x + along * car.sin + side * car.cos;
        p.z = car.z + along * car.cos - side * car.sin;
        p.y = car.y + ahead * Math.sin(car.pitch) + FLOOR * Math.cos(car.pitch);
      };
      place();
      // Prefer the nearest open door in this same car, even if the next platform is on the other side.
      const exit = () => {
        let best: Doorway | null = null;
        if (car.y > -1e4 && car.doors && room.position.distanceTo(car) < 15) for (const d of car.doors) {
          if (best && Math.abs(ahead - d.ahead) >= Math.abs(ahead - best.ahead)) continue;
          if (within(d.landing, reach) && clear(d.landing)) best = d;
        }
        // Remember a way back only after the street around this stop has loaded.
        if (best) last = best;
        return best;
      };
      return {
        car, exit,
        /** Look diagonally along the aisle and out the platform-side windows. */
        yaw: heading + Math.atan2(-0.6 * door.side, ahead < 0 ? -1 : 1),
        /** A missing coach, timetable jump or map edge puts the rider back at the last open platform. */
        along(current: readonly TrainCar[] | undefined) {
          if (current !== coaches || car.y <= -1e4 || !(room.position.distanceTo(car) < 15)) return null;
          const before = heading;
          heading = Math.atan2(car.sin, car.cos);
          place();
          if (!within(p, reach)) return null;
          return Math.atan2(Math.sin(heading - before), Math.cos(heading - before));
        },
        walk(yaw: number, forward: number, across: number, dt: number) {
          const angle = yaw - heading, step = 2.2 * dt / Math.max(1, Math.hypot(forward, across));
          ahead = THREE.MathUtils.clamp(ahead - step * (forward * Math.cos(angle) + across * Math.sin(angle)), 1.4 - car.long, car.long - 1.4);
          side = THREE.MathUtils.clamp(side + step * (across * Math.cos(angle) - forward * Math.sin(angle)), -0.48, 0.48);
          place();
        },
        /** Keep the shoulder camera inside the aisle, including on grades. */
        behind(yaw: number, pitch: number) {
          const angle = yaw - heading, x = Math.sin(angle) * Math.cos(pitch), z = Math.cos(angle) * Math.cos(pitch);
          const limit = (pos: number, direction: number, half: number) => (half - Math.sign(direction) * pos) / Math.max(0.001, Math.abs(direction));
          return Math.min(2.4, limit(side, x, 0.73), limit(ahead, z, car.long - 1.1), 0.52 / Math.max(0.001, Math.abs(Math.sin(pitch) - z * Math.sin(car.pitch))));
        },
        leave(through = last) {
          Object.assign(p, through.landing);
          room.removeFromParent();
          room.geometry.dispose();
          room.material.dispose();
        },
      };
    },
  };
}

export type Passenger = NonNullable<ReturnType<ReturnType<typeof boardingOf>["board"]>>;
