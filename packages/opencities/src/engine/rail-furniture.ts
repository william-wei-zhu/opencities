import * as THREE from "three";
import { sites } from "../builder/geo.mjs";
import { lineOf, type Point, type Railway } from "./rails.ts";

/** The beam faces back down the track. Local +Z points beyond the mapped end. */
export function bufferStops(placed: { at: Point; heading: number }[]) {
  const group = new THREE.Group();
  if (!placed.length) return { group, dispose() { group.removeFromParent(); } };
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const steelPaint = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.33, 0.36, 0.38) });
  const padPaint = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.13, 0.14, 0.15) });
  const steel = new THREE.InstancedMesh(geometry, steelPaint, placed.length * 5);
  const pads = new THREE.InstancedMesh(geometry, padPaint, placed.length * 2);
  const frame = new THREE.Matrix4(), part = new THREE.Matrix4(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 4), straight = new THREE.Quaternion(), scale = new THREE.Vector3();
  const set = (mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, w: number, h: number, d: number, rotation = straight) => {
    part.compose(point.set(x, y, z), rotation, scale.set(w, h, d));
    mesh.setMatrixAt(index, matrix.multiplyMatrices(frame, part));
  };
  placed.forEach(({ at, heading }, i) => {
    frame.compose(point.set(at.x, at.y, at.z), turn.setFromAxisAngle(up, heading), scale.set(1, 1, 1));
    set(steel, i * 5, 0, 1.06, 0.91, 2.8, 0.25, 0.25);
    for (const [j, side] of [-1, 1].entries()) {
      set(steel, i * 5 + 1 + j, side * 1.16, 0.54, 0.85, 0.14, 1.08, 0.14);
      set(steel, i * 5 + 3 + j, side * 1.16, 0.50, 0.45, 0.14, 1.3, 0.14, tilt);
      set(pads, i * 2 + j, side * 0.84, 1.06, 0.69, 0.32, 0.34, 0.22);
    }
  });
  steel.instanceMatrix.needsUpdate = pads.instanceMatrix.needsUpdate = true;
  steel.computeBoundingSphere(); pads.computeBoundingSphere();
  group.add(steel, pads);
  return {
    group,
    dispose() { group.removeFromParent(); steel.dispose(); pads.dispose(); geometry.dispose(); steelPaint.dispose(); padPaint.dispose(); },
  };
}

type Signal = Point & { angle: number; side: -1 | 1 };
type Busy = readonly (readonly [number, number][])[];

/** A single light unless a local survey calls for two heads and a junction plate. */
export function signalPosts(signals: Signal[], heads: 1 | 2) {
  const group = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial(), steel = new THREE.Color(0.34, 0.36, 0.35), black = new THREE.Color(0.07, 0.08, 0.09);
  const red = new THREE.Color(1, 0.035, 0.015), green = new THREE.Color(0.04, 1, 0.38);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(), paint, signals.length * (heads === 2 ? 9 : 4));
  const lights = new THREE.InstancedMesh(new THREE.CircleGeometry(0.125, 12), paint, signals.length * heads);
  const base = new THREE.Matrix4(), piece = new THREE.Matrix4(), size = new THREE.Vector3();
  let count = 0;
  const box = (color: THREE.Color, y: number, z: number, w: number, h: number, d: number, angle = 0) => {
    piece.makeRotationZ(angle).scale(size.set(w, h, d)).setPosition(0, y, z);
    posts.setMatrixAt(count, piece.premultiply(base));
    posts.setColorAt(count++, color);
  };
  signals.forEach(({ x, y, z, angle, side }, i) => {
    // +X to the driver's right, +Z facing the arriving train.
    base.makeRotationY(angle).setPosition(x + side * 2.08 * Math.cos(angle), y, z - side * 2.08 * Math.sin(angle));
    if (heads === 2) box(steel, 0.13, 0, 0.38, 0.18, 0.4);
    else box(steel, -0.17, 0, 0.38, 0.78, 0.4);
    box(steel, 1.36, 0, 0.12, 2.4, 0.12);
    for (let j = 0; j < heads; j++) {
      const up = j ? 1.93 : 2.53;
      box(black, up, 0.13, 0.42, 0.51, 0.27);
      box(black, up + 0.18, 0.35, 0.36, 0.035, 0.19);
      lights.setMatrixAt(heads * i + j, piece.makeTranslation(0, up, 0.27).premultiply(base));
      lights.setColorAt(heads * i + j, red);
    }
    if (heads === 2) {
      box(black, 1.41, 0.09, 0.31, 0.32, 0.07);
      for (const sign of [-1, 1]) box(steel, 1.41, 0.13, 0.04, 0.27, 0.01, sign * 0.7);
    }
  });
  if (signals.length) group.add(posts, lights);
  return {
    group,
    aspect(i: number, clear: number) {
      for (let j = 0; j < heads; j++) lights.setColorAt(heads * i + j, clear === j + 1 ? green : red);
      lights.instanceColor!.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of [posts, lights]) { mesh.dispose(); mesh.geometry.dispose(); }
      paint.dispose();
    },
  };
}

type Lamp = { index: number; approach: boolean; occupied: boolean; clear: boolean };
type Pass = { at: number; forward: boolean; lamp: Lamp };

/** Project onto the train paths just once. Two forward visits, even on one loop,
 * are ambiguous; adjoining segments meeting at a signal count as one visit. */
function passes(signals: Signal[], routes: Railway["routes"]) {
  const { mark } = sites(signals.map(({ x, z }, i) => [x, z, i]));
  const hits = signals.map(() => [] as { route: number; at: number; off: number; forward: boolean }[]);
  const ways = routes.map((r, route) => {
    const line = lineOf(r.line);
    let gone = 0;
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1], b = line[j], dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      if (!length) continue;
      mark(Math.min(a.x, b.x) - 0.5, Math.min(a.z, b.z) - 0.5, Math.max(a.x, b.x) + 0.5, Math.max(a.z, b.z) + 0.5, ([x, z, i]: number[]) => {
        const { y, angle } = signals[i];
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (length * length)));
        const off = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
        if (off > 0.5 || Math.abs(y - a.y - t * (b.y - a.y)) > 0.6) return;
        const at = gone + t * length, old = hits[i].at(-1);
        if (old && old.route === route && Math.abs(old.at - at) <= 1) {
          if (old.off <= off) return;
          hits[i].pop();
        }
        hits[i].push({ route, at, off, forward: -dx * Math.sin(angle) - dz * Math.cos(angle) > 0.95 * length });
      });
      gone += length;
    }
    return { route, scale: gone / r.long, lamps: [] as Pass[] };
  });
  for (const [index, matches] of hits.entries()) {
    const visible = matches.filter(({ route, at }) => !routes[route].hidden?.some(([from, to]) => at >= from * ways[route].scale && at <= to * ways[route].scale));
    if (visible.filter((m) => m.forward).length !== 1) continue;
    const lamp = { index, approach: false, occupied: false, clear: false };
    for (const { route, at, forward } of visible) ways[route].lamps.push({ at, forward, lamp });
  }
  return ways.filter(({ lamps }) => lamps.length).map(({ route, scale, lamps }) => ({
    route, lead: 90 * scale, lamps: lamps.sort((a, b) => a.at - b.at),
  }));
}

/** Draw only mapped equipment. The single light is a visual estimate, not a
 * real signal aspect or a control on the timetable. It stays red without a
 * unique approach and an empty stretch immediately beyond the signal. */
export function railFurniture(data: Railway) {
  const group = new THREE.Group(), { buffers, signals } = data.equipment ?? {};
  const stops = buffers?.length ? bufferStops(buffers.map(([, east, north, up, bearing]) => ({
    at: { x: east / 10, y: up / 10, z: -north / 10 }, heading: Math.PI - bearing * Math.PI / 180,
  }))) : null;
  const homes = (signals ?? []).map(([, east, north, up, bearing, side]) => ({
    x: east / 10, y: up / 10, z: -north / 10, angle: -bearing * Math.PI / 180, side,
  }));
  const posts = homes.length ? signalPosts(homes, 1) : null;
  if (stops) group.add(stops.group);
  if (posts) group.add(posts.group);
  const ways = posts ? passes(homes, data.routes) : [], touched = new Set<Lamp>();
  return {
    group,
    update(busy: Busy) {
      if (!posts) return;
      // busy includes the gates' 90 m lead. Visit just the lights in that
      // approach or occupied by this train, plus any green on the last frame.
      for (const { route, lead, lamps } of ways) for (const [from, to] of busy[route] ?? []) {
        let lo = 0, hi = lamps.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (lamps[mid].at < from - lead) lo = mid + 1; else hi = mid; }
        for (let i = lo; i < lamps.length && lamps[i].at <= to; i++) {
          const { at, forward, lamp } = lamps[i];
          // Opposing traffic can hold a signal red, never clear it.
          if (!forward && at < from) continue;
          if (forward && at > to - lead) lamp.approach = true;
          else lamp.occupied = true;
          touched.add(lamp);
        }
      }
      for (const lamp of touched) {
        const clear = lamp.approach && !lamp.occupied;
        if (clear !== lamp.clear) posts.aspect(lamp.index, clear ? 1 : 0);
        lamp.clear = clear;
        lamp.approach = lamp.occupied = false;
        if (!clear) touched.delete(lamp);
      }
    },
    dispose() { group.removeFromParent(); stops?.dispose(); posts?.dispose(); },
  };
}
