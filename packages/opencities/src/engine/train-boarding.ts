import * as THREE from "three";
import type { Mover } from "./explore/carry.ts";
import { free, shapesOf } from "./explore/shapes.ts";
import { topOf } from "./footing.ts";
import type { Point } from "./rails.ts";
import { CLOSE_BEFORE, doorCenters, type DoorLayout, type Doorway, type PlatformStop } from "./train-doors.ts";
import { bellows, FLOOR, neighbor, vestibules } from "./train-gangway.ts";
import { type Handle, handlesOf, trainControls } from "./train-handles.ts";

export type TrainCar = Mover & {
  name: string; tall: number; doors?: Doorway[]; layout?: DoorLayout; stop?: PlatformStop;
  consist?: TrainCar[]; onward?: TrainCar; lastStop?: boolean; occupied?: boolean;
  back?: boolean; portal?: (end: number) => void;
};
type Clear = (landing: Point) => boolean;
export type TrainExit = Pick<Doorway, "landing" | "side">;
type StepOff = (at: Point) => number | undefined;

/** Only the occupied coach and, while the end doors are open, its neighbor. */
function cabin(car: TrainCar) {
  const { long: half, layout } = car, front = half - (layout?.nose ?? 0);
  const parts = shapesOf(), doors = doorCenters(2 * half, layout);
  const ends = [-half + 1.2, ...doors.flatMap((door) => [door - 0.9, door + 0.9]), Math.min(front, half - 1.2)];
  const middle = (front - half) / 2, length = front + half;
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    parts.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  box(0, FLOOR - 0.04, middle, 2.76, 0.08, length, 0x46484c);
  box(0, 3.05, middle, 2.76, 0.1, length, 0xb8b4ac);
  for (const side of [-1, 1]) {
    box(side * 0.64, 2.98, middle, 0.19, 0.05, length - 1, 0xfff9e6);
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
  const room = parts.mesh(11, { emissive: 0x514d46 });
  return { room, doors, panel: handlesOf(room, doors), ends: vestibules(car, room) };
}

type Connection = {
  other: TrainCar; next: ReturnType<typeof cabin>; link: ReturnType<typeof bellows>;
  end: number; to: number; amount: number; progress: number; hold: number;
};

function release(car: TrainCar) {
  car.portal?.(0);
  if (car.onward) { car.onward.occupied = false; car.onward = undefined; }
  car.occupied = false;
}

const within = (p: Point, reach: number) => Math.max(Math.abs(p.x), Math.abs(p.z)) < reach;

/** Each mover belongs to exactly one instance for the whole life of this railway. */
export function boardingOf(group: THREE.Group, coaches: TrainCar[]) {
  const controls = trainControls();
  const near = (p: Point, reach: number, clear: Clear, through?: Doorway) => {
    let best: { car: TrainCar; door: Doorway } | null = null, distance = 2.1;
    for (const car of coaches) {
      if (car.lastStop || !car.doors?.length || car.y <= -1e4) continue;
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
    coaches, near, beside, controls,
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
      const door = !car.lastStop && inward >= Math.abs(along) ? car.doors?.find((d) => d.side * side > 0 && Math.abs(d.ahead - ahead) <= 0.69) : undefined;
      const slide = topOf(platform, p.x + along * car.sin, p.z + along * car.cos) === null ? 0 : along;
      return { door, dx: slide * car.sin, dz: slide * car.cos };
    },
    board(p: Point, reach: number, clear: Clear, through?: Doorway, stepOff?: StepOff) {
      const entry = near(p, reach, clear, through);
      if (!entry) return null;
      let car = entry.car;
      car.occupied = true;
      const { door } = entry;
      let inside = cabin(car), pair: Connection | undefined;
      group.add(inside.room);
      let ahead = door.ahead, side = 0, heading = Math.atan2(car.sin, car.cos), last = door;
      const start = new THREE.Vector3(), finish = new THREE.Vector3();
      const fromDoor = new THREE.Vector3(), toDoor = new THREE.Vector3(), foot = new THREE.Vector3();
      let acrossGap = 0;
      const close = () => {
        if (!pair) return;
        const { other, next, end, link } = pair;
        inside.ends.at(end).door.position.x = 0;
        car.portal?.(0);
        release(other);
        group.remove(next.room, link.mesh);
        free(next.room);
        free(link.mesh);
        pair = undefined;
      };
      const place = () => {
        const { room } = inside;
        room.position.copy(car);
        room.rotation.set(-car.pitch, heading, 0, "YXZ");
        if (pair) {
          const { other, next, end, to, link, progress } = pair;
          const a = inside.ends.at(end), b = next.ends.at(to);
          next.room.position.copy(other);
          next.room.rotation.set(-other.pitch, Math.atan2(other.sin, other.cos), 0, "YXZ");
          link.fit(room, end, a.wall, false);
          link.fit(next.room, to, b.wall, true);
          start.set(0, FLOOR, a.limit).applyMatrix4(room.matrix);
          finish.set(0, FLOOR, b.limit).applyMatrix4(next.room.matrix);
          fromDoor.set(0, FLOOR, a.wall).applyMatrix4(room.matrix);
          toDoor.set(0, FLOOR, b.wall).applyMatrix4(next.room.matrix);
          const entry = start.distanceTo(fromDoor), gap = fromDoor.distanceTo(toDoor), exit = toDoor.distanceTo(finish);
          acrossGap = entry + gap + exit;
          if (progress > 0) {
            // A straight line from aisle to aisle cuts through the jamb on a tight bend.
            const d = acrossGap * progress;
            if (d < entry) foot.lerpVectors(start, fromDoor, d / entry);
            else if (d < entry + gap) foot.lerpVectors(fromDoor, toDoor, (d - entry) / gap);
            else foot.lerpVectors(toDoor, finish, (d - entry - gap) / exit);
            p.x = foot.x; p.y = foot.y; p.z = foot.z;
            return;
          }
        }
        const along = ahead * Math.cos(car.pitch) - FLOOR * Math.sin(car.pitch);
        p.x = car.x + along * car.sin + side * car.cos;
        p.z = car.z + along * car.cos - side * car.sin;
        p.y = car.y + ahead * Math.sin(car.pitch) + FLOOR * Math.cos(car.pitch);
      };
      place();
      const connect = (end: number) => {
        const other = neighbor(car, end);
        if (!other || other.car.y <= -1e4 || !within(other.car, reach) || pair?.progress) return false;
        if (pair?.end === end) { pair.hold = 5; return true; }
        close();
        const next = cabin(other.car), link = bellows();
        pair = { other: other.car, next, link, end, to: other.end, amount: 0, progress: 0, hold: 5 };
        other.car.occupied = true;
        group.add(next.room, link.mesh);
        car.portal?.(end);
        other.car.portal?.(other.end);
        place();
        return true;
      };
      // Prefer the nearest open door in this same car, even if the next platform is on the other side.
      const landing = (doors?: Doorway[], toward = 0) => {
        let best: Doorway | null = null;
        if (car.y > -1e4 && doors && inside.room.position.distanceTo(car) < 15) for (const d of doors) {
          if (toward && d.side * toward <= 0) continue;
          if (best && Math.abs(ahead - d.ahead) >= Math.abs(ahead - best.ahead)) continue;
          if (within(d.landing, reach) && clear(d.landing)) best = d;
        }
        return best;
      };
      // Between stops only an intentional step through the actual doorway can
      // leave the train. Never use this spot as a timetable recovery point.
      const walkOff = (): TrainExit | undefined => {
        if (!stepOff || car.lastStop || controls.opening(car)?.amount !== 1) return;
        const center = inside.doors.find((z) => Math.abs(z - ahead) <= 0.62);
        if (center === undefined) return;
        const sign = Math.sign(side), along = center * Math.cos(car.pitch) - FLOOR * Math.sin(car.pitch);
        for (const distance of [2.25, 2.65, 2.05]) {
          const x = car.x + along * car.sin + sign * distance * car.cos;
          const z = car.z + along * car.cos - sign * distance * car.sin;
          const candidate = { x, z, y: car.y + center * Math.sin(car.pitch) + FLOOR * Math.cos(car.pitch) };
          if (!within(candidate, reach - 0.35)) continue;
          const y = stepOff(candidate);
          if (y !== undefined) return { side: sign, landing: { x, y, z } };
        }
      };
      const exit = () => {
        let best = landing(car.doors);
        // A short platform may not reach this car. At the end of service the
        // exit button may use another open door on this train, never a track.
        if (!best && car.lastStop && car.consist) {
          let distance = Infinity;
          for (const other of car.consist) for (const d of other.doors ?? []) {
            const far = inside.room.position.distanceTo(d.landing);
            if (far < distance && within(d.landing, reach) && clear(d.landing)) { best = d; distance = far; }
          }
        }
        // Remember a way back only after the street around this stop has loaded.
        if (best) last = best;
        return best;
      };
      return {
        get car() { return car; }, exit,
        handle(ray?: THREE.Ray) {
          const lever = inside.panel.handle(ray);
          if (pair?.progress) return;
          return lever ?? (ray && inside.ends.pick(ray));
        },
        get doorsOpen() { return !!controls.opening(car)?.open; },
        animate(dt: number, firstPerson: boolean) {
          if (pair) {
            if (!pair.progress) pair.hold -= dt;
            pair.amount = THREE.MathUtils.clamp(pair.amount + (pair.hold > 0 ? dt : -dt) / 0.55, 0, 1);
            const open = THREE.MathUtils.smoothstep(pair.amount, 0, 1) * 1.1;
            inside.ends.at(pair.end).door.position.x = open;
            pair.next.ends.at(pair.to).door.position.x = open;
            if (!pair.amount && pair.hold <= 0) close();
          }
          return inside.panel.animate(dt, controls.braking, !!controls.opening(car)?.open, firstPerson);
        },
        pull(which: "brake" | "door" | Handle) {
          if (typeof which !== "string" && which.kind === "passage") return connect(which.end);
          const kind = typeof which === "string" ? which : which.kind;
          inside.panel.turn(kind);
          if (kind === "brake") controls.brake(car);
          else controls.open(car);
          return true;
        },
        /** Look diagonally along the aisle and out the platform-side windows. */
        yaw: heading + Math.atan2(-0.6 * door.side, ahead < 0 ? -1 : 1),
        /** A missing coach, timetable jump or map edge puts the rider back at the last open platform. */
        along(current: readonly TrainCar[] | undefined) {
          if (current !== coaches) return null;
          if (car.onward) {
            const previous = car;
            car = car.onward;
            previous.onward = undefined;
            previous.portal?.(0);
            if (pair) {
              const old = pair.other;
              if (old.onward) {
                pair.other = old.onward;
                old.onward = undefined;
                old.portal?.(0);
                car.portal?.(pair.end);
                pair.other.portal?.(pair.to);
              } else close();
            }
          }
          if (car.y <= -1e4 || !(inside.room.position.distanceTo(car) < 15)) return null;
          if (pair && (pair.other.y <= -1e4 || !within(pair.other, reach))) close();
          const before = heading;
          heading = Math.atan2(car.sin, car.cos);
          place();
          if (!within(p, reach)) return null;
          if (car.lastStop && car.stop && car.stop.left <= CLOSE_BEFORE + 0.3 && exit()) return null;
          return Math.atan2(Math.sin(heading - before), Math.cos(heading - before));
        },
        walk(yaw: number, forward: number, across: number, dt: number) {
          const angle = yaw - heading, step = 2.2 * dt / Math.max(1, Math.hypot(forward, across));
          const dz = -step * (forward * Math.cos(angle) + across * Math.sin(angle));
          const proposed = ahead + dz;
          ahead = THREE.MathUtils.clamp(proposed, inside.ends.at(-1).limit, inside.ends.at(1).limit);
          if (pair && pair.amount === 1 && (pair.progress || (proposed - ahead) * pair.end > 0)) {
            const distance = (pair.progress ? dz : proposed - ahead) * pair.end;
            pair.progress = THREE.MathUtils.clamp(pair.progress + distance / acrossGap, 0, 1);
            pair.hold = 2;
            side = 0;
            ahead = inside.ends.at(pair.end).limit;
            if (pair.progress === 1) {
              [car, pair.other] = [pair.other, car];
              [inside, pair.next] = [pair.next, inside];
              [pair.end, pair.to] = [pair.to, pair.end];
              heading = Math.atan2(car.sin, car.cos);
              ahead = inside.ends.at(pair.end).limit;
              pair.progress = 0;
              pair.hold = 0.35;
            }
            place();
            return;
          }
          const outward = across * Math.cos(angle) - forward * Math.sin(angle);
          side = THREE.MathUtils.clamp(side + step * outward, -0.48, 0.48);
          place();
          if (Math.abs(side) === 0.48 && outward * Math.sign(side) > 0.5) {
            const door = landing(car.doors, side);
            if (door && Math.abs(door.ahead - ahead) <= 0.62) return door;
            return walkOff();
          }
        },
        /** Keep the shoulder camera inside the aisle, including on grades. */
        behind(yaw: number, pitch: number) {
          if (pair?.progress) return 0;
          const end = inside.ends.at(1).limit;
          const angle = yaw - heading, x = Math.sin(angle) * Math.cos(pitch), z = Math.cos(angle) * Math.cos(pitch);
          const limit = (pos: number, direction: number, half: number) => (half - Math.sign(direction) * pos) / Math.max(0.001, Math.abs(direction));
          return Math.min(2.4, limit(side, x, 0.73), limit(ahead, z, z > 0 ? end + 0.3 : car.long - 1.1), 0.52 / Math.max(0.001, Math.abs(Math.sin(pitch) - z * Math.sin(car.pitch))));
        },
        leave(through: TrainExit = last) {
          controls.reset();
          close();
          release(car);
          Object.assign(p, through.landing);
          inside.room.removeFromParent();
          free(inside.room);
        },
      };
    },
  };
}

export type Passenger = NonNullable<ReturnType<ReturnType<typeof boardingOf>["board"]>>;
