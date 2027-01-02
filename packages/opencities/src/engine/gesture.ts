import type { PerspectiveCamera } from "three";

export type Spot = readonly [x: number, y: number];
type Orbit = { x: number; z: number; distance: number; angle: number; rise: number };

/** Keep the point under the cursor or old midpoint under the new one, even while twisting. */
export function zoomAt(goal: Orbit, camera: PerspectiveCamera, rect: DOMRect, distance: number, from: Spot, to = from, twist = 0) {
  const m = camera.projectionMatrix.elements, sin = Math.sin(goal.rise), cos = Math.cos(goal.rise);
  const offset = ([x, y]: Spot, far: number, angle: number) => {
    // Intersect the screen ray with the horizontal focus plane. The projection includes the map's vertical offset.
    const u = (2 * (x - rect.left) / rect.width - 1 + m[8]) / m[0];
    const up = (1 - 2 * (y - rect.top) / rect.height + m[9]) / m[5];
    // Rays near or above the horizon must not send the camera across the city.
    const v = Math.min(up, 0.75 * sin / cos), scale = far / (sin - v * cos);
    const side = u * sin * scale, back = -v * scale;
    return { x: side * Math.cos(angle) + back * Math.sin(angle), z: back * Math.cos(angle) - side * Math.sin(angle) };
  };
  const before = offset(from, goal.distance, goal.angle);
  goal.angle += twist;
  goal.distance = distance;
  const after = offset(to, distance, goal.angle);
  goal.x += before.x - after.x;
  goal.z += before.z - after.z;
}

/** What two fingers mean, from where each one started and where it is now. Null until they have moved enough to tell. */
export function meaning([a0, b0]: readonly Spot[], [a, b]: readonly Spot[]): "tilt" | "pinch" | null {
  const ax = a[0] - a0[0], ay = a[1] - a0[1], bx = b[0] - b0[0], by = b[1] - b0[1], far = Math.hypot(ax, ay), near = Math.hypot(bx, by);
  // Both fingers moving up, or both down, tilt the view.
  if (Math.min(far, near) >= 5) return ay * by > 0 && Math.abs(ay) > Math.abs(ax) && Math.abs(by) > Math.abs(bx) ? "tilt" : "pinch";
  // One finger that stays put while the other moves is a pinch or a twist.
  return Math.max(far, near) >= 22 ? "pinch" : null;
}
