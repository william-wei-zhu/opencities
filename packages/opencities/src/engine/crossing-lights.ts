import * as THREE from "three";
import { chicagoCrossings } from "./chicago-crossings.ts";
import { join } from "./explore/posts.ts";
import type { Crossing } from "./gates.ts";
import type { CrossingRoute, mappedCrossings } from "./mapped-crossings.ts";

type Service = {
  period: number;
  running: {
    index: number; start: number; way: { scale: number };
    time: { total: number; at(t: number): number };
    cars: { behind: number; long: number }[];
  }[];
  uniforms?: Record<string, THREE.IUniform>;
};
type Road = NonNullable<Crossing["road"]>;
type Part = Parameters<typeof join>[0][number];
type Installation = { road: Road; routes: CrossingRoute[]; south: number; angle: (clock: number) => number };

// FHWA MUTCD 8C.02, .04 and .08, figure 8C-1 (checked 2026-12-31):
// https://mutcd.fhwa.dot.gov/htm/2009/part8/part8c.htm
// Warn for 20 s, with a 3 s lead for lights before an arm moves. Travel time and timing elsewhere are estimates.
const WARNING = 20, LEAD = 3, SWING = 6, STRIPE = 0.4064;
const wrap = (t: number, period: number) => ((t % period) + period) % period;

/** Work out the warning intervals once, not by watching frames. Seeking into a swing, or
 * starting a map when the previous round's train is still crossing, gives the same pose. */
function schedule(trains: Crossing["trains"], clearance: number, { period, running }: Service, flags: number) {
  const swing = flags & 2 ? SWING : 0, lead = flags & 1 ? LEAD : 0;
  const windows: { from: number; to: number }[] = [];
  for (const [way, at] of trains) for (const run of running) {
    if (run.index !== way) continue;
    const last = run.cars[run.cars.length - 1];
    const when = (front: number) => {
      let lo = 0, hi = run.time.total;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (run.time.at(mid) < front) lo = mid; else hi = mid;
      }
      return run.start + hi;
    };
    const from = when((at - clearance) / run.way.scale) - WARNING;
    const to = when((at + clearance) / run.way.scale + last.behind + last.long / 2) + swing;
    if (to - from >= period) return () => 1;
    const base = wrap(from, period) - from;
    for (const shift of [base - period, base, base + period]) windows.push({ from: from + shift, to: to + shift });
  }
  // Don't start raising the arms between two trains on neighboring tracks.
  const merged: typeof windows = [];
  for (const w of windows.sort((a, b) => a.from - b.from)) {
    const last = merged.at(-1);
    if (last && last.to >= w.from) last.to = Math.max(last.to, w.to);
    else merged.push(w);
  }
  return (clock: number) => {
    const t = wrap(clock, period);
    for (const { from, to } of merged) if (t >= from && t < to) return swing ? Math.max(0, Math.min(1, (t - from - lead) / swing, (to - t) / swing)) : 1;
    return -1;
  };
}

/** For callers that supply only the current traffic gate rather than a timetable. */
function followGate(crossing: Crossing, flags: number) {
  if (!(flags & 2)) return () => crossing.shut ? 1 : -1;
  let last = -Infinity, changed = last, shut = crossing.shut;
  return (clock: number) => {
    if (clock < last || clock - last > SWING) changed = -Infinity;
    else if (shut !== crossing.shut) changed = clock;
    shut = crossing.shut; last = clock;
    const t = (clock - changed) / SWING;
    return shut ? Math.min(1, t) : t < 1 ? 1 - t : -1;
  };
}

/** Facing +Z, with the arm extending inwards from the driver's side of the street. */
function assembly(length: number, flags: number, side: number, crossbuck: boolean) {
  const lights = flags & 1, barrier = flags & 2, height = crossbuck ? 4.2 : lights ? 2.7 : 1.2;
  const metal = "#92999b", black = "#222527", white = "#f5f3e9", dark = "#540e0e";
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const disc = (r: number, d: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, d, 14).rotateX(Math.PI / 2).translate(x, y, z);
  const mast: Part[] = [
    [box(0.55, 0.25, 0.55, 0, -0.025, 0), "#a09e95"],
    [new THREE.CylinderGeometry(0.075, 0.09, height, 8).translate(0, height / 2, 0), metal],
  ];
  if (barrier) mast.push([box(0.48, 0.66, 0.44, 0, 1.2, 0.1), "#747b7c"], [disc(0.16, 0.23, 0, 1.2, 0.34), "#494e52"]);
  if (lights) mast.push([box(1.04, 0.09, 0.1, 0, 2.64, 0), metal]);
  if (lights) for (const sign of [-1, 1]) {
    if (crossbuck) mast.push([new THREE.BoxGeometry(1.32, 0.22, 0.05).rotateZ(sign * 0.53).translate(0, 3.75, 0.13 + sign * 0.03), white]);
    const x = sign * 0.381;
    mast.push([disc(0.255, 0.17, x, 2.64, 0), black]);
    for (const face of [-1, 1]) {
      mast.push([disc(0.153, 0.1, x, 2.64, face * 0.1), dark, sign * face < 0 ? 0 : 1]);
      mast.push([box(0.33, 0.035, 0.23, x, 2.814, face * 0.18), black]);
    }
  }
  const arm: Part[] = [];
  if (barrier) {
    arm.push([box(1.08, 0.15, 0.13, side * 0.25, 0, 0), metal], [box(0.36, 0.29, 0.17, side * 0.69, 0, 0), "#52585a"]);
    for (let i = 0; i * STRIPE < length; i++) {
      const w = Math.min(STRIPE, length - i * STRIPE);
      arm.push([box(w, 0.135, 0.09, -side * (i * STRIPE + w / 2), 0, 0), i % 2 ? white : "#c12229"]);
    }
    if (lights) for (const [i, x] of [length * 0.28, length * 0.61, length - 0.1].entries()) {
      arm.push([box(0.145, 0.05, 0.11, -side * x, 0.09, 0), black], [disc(0.08, 0.12, -side * x, 0.17, 0), dark, i]);
    }
  }
  const fixed = mast.reduce((n, [g]) => n + (g.index?.count ?? g.attributes.position.count), 0);
  const shape = join([...mast, ...arm]);
  shape.setAttribute("aArm", new THREE.Uint8BufferAttribute(new Uint8Array(shape.attributes.position.count).fill(1, fixed), 1));
  shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), length + 1);
  return shape;
}

const vertex = /* glsl */ `
  attribute vec3 aColor, aState;
  attribute float aLens, aArm;
  uniform vec3 uGround, uSun;
  varying vec3 vColor;
  void main() {
    vec3 p = position, n = normal;
    if (aArm > 0.5) {
      mat2 turn = mat2(aState.x, -aState.y, aState.y, aState.x);
      p.xy = turn * p.xy + vec2(0.0, 1.2);
      p.z += 0.45;
      n.xy = turn * n.xy;
    }
    vColor = aColor * uGround * (0.76 + 0.34 * max(dot(mat3(instanceMatrix) * n, uSun), 0.0));
    if (aLens >= 0.0 && aState.z >= 0.0 && (aLens == 2.0 || aState.z == aLens)) vColor = vec3(1.0, 0.12, 0.06);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  }`;

/** One batch per width and equipment combination, with both approaches on the same clock. */
export function crossingLights(crossings: Crossing[], center: [number, number], service?: Service, mapped?: { sites: ReturnType<typeof mappedCrossings>; left: boolean }) {
  const group = new THREE.Group(), sites = mapped ? [] : chicagoCrossings(center), side = mapped?.left ? -1 : 1;
  group.name = "Railroad crossings";
  const batches = new Map<string, { length: number; flags: number; batch: Installation[] }>();
  for (const crossing of crossings) {
    const road = crossing.road;
    if (!road) continue;
    const { first: a, last: b } = road;
    let width: number, flags = 3, south = 0;
    let routes: CrossingRoute[];
    if (mapped) {
      const site = mapped.sites.get(crossing);
      if (!site) continue;
      ({ width, flags, routes } = site);
    } else {
      // All the surveyed Chicago streets run north/south. Reject tracks running alongside one.
      if (Math.abs(a.dx) > 0.2 || Math.abs(b.dx) > 0.2 || Math.max(Math.abs(a.skew), Math.abs(b.skew)) > 2.2) continue;
      const i = sites.findIndex((s) => Math.hypot((a.x + b.x) / 2 - s.x, (a.z + b.z) / 2 - s.z) < 6);
      if (i < 0) continue;
      [{ width, south }] = sites.splice(i, 1);
      routes = [{ crossing, reversed: false }];
    }
    const length = width / 2 + 1.3;
    const clearance = length * Math.hypot(1, Math.max(Math.abs(a.skew), Math.abs(b.skew)));
    const trains = routes.length > 1 ? routes.flatMap((route) => route.crossing.trains) : crossing.trains;
    const angle = service ? schedule(trains, clearance, service, flags) : followGate(crossing, flags);
    const key = `${width}:${flags}`;
    if (!batches.has(key)) batches.set(key, { length, flags, batch: [] });
    batches.get(key)!.batch.push({ road, routes, south, angle });
  }
  if (!batches.size) return { group, update(_clock: number) {}, dispose() { group.removeFromParent(); } };
  const paint = new THREE.ShaderMaterial({
    vertexShader: vertex, fragmentShader: `varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.0); }`,
    uniforms: { uGround: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: new THREE.Vector3(-0.62, 0.6, 0.5) }, ...service?.uniforms },
  });
  const drawn = Array.from(batches.values(), ({ length, flags, batch }) => {
    const state = new THREE.InstancedBufferAttribute(new Float32Array(batch.length * 3), 3, false, 2).setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.InstancedMesh(assembly(length, flags, side, !mapped).setAttribute("aState", state), paint, batch.length * 2);
    const seat = new THREE.Object3D();
    batch.forEach(({ road, routes, south }, i) => {
      state.setXYZ(i, 0, side, -1);
      const stand = (edge: Road["first"], way: number) => {
        const { x, y, z, skew } = edge, dx = edge.dx * way, dz = edge.dz * way;
        const back = Math.max(0, -side * skew) * length + 4 * Math.hypot(1, skew) + (dz < 0 ? south : 0);
        seat.position.set(x - dx * back - side * dz * length, y, z - dz * back + side * dx * length);
        seat.rotation.y = Math.atan2(-dx, -dz);
        seat.updateMatrix();
        mesh.setMatrixAt(i * 2 + (way < 0 ? 1 : 0), seat.matrix);
        return back + 4;
      };
      const first = stand(road.first, 1), last = stand(road.last, -1);
      for (const { crossing, reversed } of routes) crossing.road!.stopBefore(reversed ? last : first, reversed ? first : last);
    });
    mesh.renderOrder = 11;
    group.add(mesh);
    return { mesh, batch, state, flags };
  });
  return {
    group,
    update(clock: number) {
      const flash = Math.floor(clock * 2) & 1;
      for (const { batch, state, flags } of drawn) {
        for (let i = 0; i < batch.length; i++) {
          const { routes, angle } = batch[i], depth = angle(clock), active = depth >= 0;
          if (service) for (const { crossing } of routes) crossing.shut = active;
          const t = Math.max(0, depth), tilt = (1 - t * t * (3 - 2 * t)) * Math.PI / 2;
          const x = flags & 2 ? Math.fround(Math.cos(tilt)) : 0, y = flags & 2 ? side * Math.fround(Math.sin(tilt)) : side;
          const light = active && (flags & 1) ? flash : -1;
          if (state.getX(i) === x && state.getY(i) === y && state.getZ(i) === light) continue;
          state.setXYZ(i, x, y, light);
          state.needsUpdate = true;
        }
      }
    },
    dispose() {
      group.removeFromParent();
      for (const { mesh } of drawn) { mesh.geometry.dispose(); mesh.dispose(); }
      paint.dispose();
    },
  };
}
