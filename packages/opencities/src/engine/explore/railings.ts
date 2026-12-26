import type * as THREE from "three";
import type { Ground } from "../hills.ts";
import type { Rim, Rivers } from "../channels.ts";
import type { Skin } from "./streets.ts";
import { batch, type Batch, gearMesh, type Point, pushFrom, rod, type Stop } from "./street-gear.ts";

// Typical rail and curb sections, with both ends taken from the cut
// surface. Adapted from the park footbridges in sampa.world.
// https://commons.wikimedia.org/wiki/File:Arm%C3%AAnia_metro_station_2017_1.jpg
function railing(rail: Rim, frame: Batch, ground: Ground, stops: Stop[], posts: Set<number>) {
  const { nx, nz, bridge } = rail;
  const dx = rail.u - rail.x, dz = rail.v - rail.z, length = Math.hypot(dx, dz);
  if (length < 0.01) return;
  const x = rail.x - 0.16 * nx, z = rail.z - 0.16 * nz;
  const y = ground(x, z), rise = ground(x + dx, z + dz) - y;
  const top = bridge ? 1.06 : 0.84, foot = bridge ? 0.25 : 0.48;
  const at = (t: number, h: number, out = 0): Point => [x + t * dx + out * nx, y + rise * t + h, z + t * dz + out * nz];
  const stone = 0xa0998e, metal = 0x536263;
  for (const side of [-0.14, 0.14]) {
    frame.quad(at(0, -0.08, side), at(1, -0.08, side), at(1, foot, side), at(0, foot, side), stone);
  }
  frame.quad(at(0, foot, -0.14), at(1, foot, -0.14), at(1, foot, 0.14), at(0, foot, 0.14), 0xcac4b8);
  rod(frame, at(0, top), at(1, top), 0.045, metal, 5);
  if (bridge) rod(frame, at(0, 0.62), at(1, 0.62), 0.027, metal, 4);
  const n = Math.ceil(length / (bridge ? 1.6 : 2.35));
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, foot - 0.02);
    const key = Math.round(p[0] * 2) * 100000 + Math.round(p[2] * 2);
    if (posts.has(key)) continue;
    posts.add(key);
    rod(frame, p, at(i / n, top), 0.043, metal, 4);
  }
  stops.push({ x, z, dx, dz, r: 0.14, top: y + Math.max(0, rise) + top, low: y + Math.min(0, rise) - 0.08, dip: 0 });
}

/** At street level keep people on the bridge, or on the bank beside
 * it. The channel remains open below the curb. */
export function railings(scene: THREE.Scene, ground: Ground, skin: Skin, rivers: Rivers) {
  const mesh = gearMesh(scene, skin);
  const stops: Stop[] = [];
  let show = true;
  return {
    push: pushFrom.bind(null, stops),
    follow(x: number, z: number) {
      const frame = batch(), posts = new Set<number>();
      stops.length = 0;
      for (const list of rivers.edges) for (const r of list) {
        if (Math.min(r.x, r.u) > x + 270 || Math.max(r.x, r.u) < x - 270 || Math.min(r.z, r.v) > z + 270 || Math.max(r.z, r.v) < z - 270) continue;
        // A raised road starts at the same level. Stop short of its
        // approach, leaving enough clearance for the rail and soffit.
        const dx = r.u - r.x, dz = r.v - r.z, steps = Math.ceil(Math.hypot(dx, dz) / 0.75);
        let start = 0;
        for (let i = 0; i <= steps; i++) {
          if (i < steps) {
            const u = r.x + (i + 0.5) * dx / steps, v = r.z + (i + 0.5) * dz / steps;
            if (!rivers.roadAbove?.(u, ground(u, v), v)) continue;
          }
          if (i > start) {
            const edge = start === 0 && i === steps ? r : { ...r, x: r.x + dx * start / steps, z: r.z + dz * start / steps, u: r.x + dx * i / steps, v: r.z + dz * i / steps };
            railing(edge, frame, ground, stops, posts);
          }
          start = i + 1;
        }
      }
      mesh.geometry.dispose();
      mesh.geometry = frame.geometry();
      mesh.visible = show && stops.length > 0;
    },
    visible(value: boolean) { show = value; mesh.visible = show && stops.length > 0; },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}
