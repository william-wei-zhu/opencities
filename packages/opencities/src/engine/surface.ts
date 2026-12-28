import type * as THREE from "three";

/** An orbit layer in the map's metre coordinates. Borrow the renderer and camera
 * only for draw. Call wake when new geometry is ready to be drawn. */
export type MapSurface = {
  bounds: [west: number, north: number, east: number, south: number];
  ground: (x: number, z: number) => number;
  draw: (renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, look: THREE.Vector3, distance: number, wake: () => void) => void;
  dispose: () => void;
};

/** A layer may finish loading after the view has gone away. */
export function replaceSurface(current: MapSurface | undefined, next: MapSurface | undefined, closed: boolean) {
  if (current !== next) current?.dispose();
  if (closed) { next?.dispose(); return undefined; }
  return next;
}

export function limitTarget({ bounds: [west, north, east, south] }: MapSurface, target: { x: number; z: number }) {
  target.x = Math.min(east, Math.max(west, target.x));
  target.z = Math.min(south, Math.max(north, target.z));
}
