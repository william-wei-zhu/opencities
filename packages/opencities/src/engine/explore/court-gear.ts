import * as THREE from "three";
import type { SceneData } from "../build.ts";
import { COURT } from "../ground-finish.mjs";
import type { Ground } from "../hills.ts";
import { batch, gearMesh, type Point, pushFrom, rod, type Stop } from "./street-gear.ts";
import type { Skin } from "./streets.ts";

type Court = NonNullable<SceneData["courts"]>[number];
const white = 0xf2f0e4, black = 0x242e2a, steel = 0x788585, orange = 0xe6602a;

/** The same local frame for tubes, cloth and contact as for the court
 * lines. Adapted from sampa.world's park equipment. All fittings are
 * typical for the sport, not observations of movable equipment. */
function equip(court: Court, ground: Ground, metal: ReturnType<typeof batch>, net: ReturnType<typeof batch>, stops: Stop[]) {
  const [sport, x, n, degrees, length, width] = court;
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), base = ground(x / 2, -n / 2);
  metal.level(base); net.level(base);
  const at = ([u, h, v]: Point): Point => [x / 2 + u * c - v * s, base + h, -n / 2 - u * s - v * c];
  function stop(p: Point, q: Point, r: number, dip = 0, lean?: [number, number]) {
    const [x, low, z] = at(p), [u, top, v] = at(q);
    stops.push({ x, low, z, dx: u - x, dz: v - z, top, r, dip, lean });
  }
  const tube = (p: Point, q: Point, r: number, paint = white, sides = 6) => rod(metal, at(p), at(q), r, paint, sides);
  const post = (u: number, v: number, h: number, r: number, paint: number) => {
    const bottom: Point = [u, -0.18, v], top: Point = [u, h, v];
    tube(bottom, top, r, paint);
    stop(bottom, top, r);
  };
  const panel = (u: number, h: number, v: number, w: number, rise: number, paint: number) =>
    metal.quad(at([u, h, v - w / 2]), at([u, h, v + w / 2]), at([u, h + rise, v + w / 2]), at([u, h + rise, v - w / 2]), paint);

  // Single and doubles courts. A tennis strap pulls the middle down to
  // 914 mm. Volleyball uses the taller of the two adult heights.
  // https://m.itftennis.com/media/7221/2025-rules-of-tennis-english.pdf#page=5
  // https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf#page=16
  if (sport === COURT.tennis || sport === COURT.volleyball) {
    const tennis = sport === COURT.tennis, reach = width / 2 + (tennis ? 0.914 : 0.75);
    const bottom = tennis ? 0.04 : 1.43, height = (v: number) => tennis ? 0.914 + 0.156 * (v / reach) ** 2 : 2.43;
    for (const sign of [-1, 1]) {
      post(0, reach * sign, tennis ? 1.1 : 2.55, 0.052, tennis ? black : 0x315e93);
      if (!tennis) {
        const v = width / 2 * sign;
        panel(0, bottom, v, 0.05, 1, white);
        tube([0, bottom, v], [0, 3.23, v], 0.012, orange, 4);
      }
    }
    const span = tennis ? reach : width / 2 + 0.4, segments = tennis ? 8 : 1;
    for (let i = 0; i < segments; i++) {
      const u = span * (2 * i / segments - 1), v = span * (2 * (i + 1) / segments - 1);
      const left: Point = [0, height(u), u], right: Point = [0, height(v), v];
      net.quad(at([0, bottom, u]), at([0, bottom, v]), at(right), at(left), 0x131916, Math.round((v - u) / (tennis ? 0.044 : 0.1)), tennis ? 21 : 10);
      metal.quad(at(left), at(right), at([0, right[1] - 0.065, v]), at([0, left[1] - 0.065, u]), white);
    }
    // One continuous barrier. Rounded ends on individual spans would
    // nudge a walker sideways at the strap down the middle.
    stop([0, bottom, -span], [0, height(span), span], 0.01, tennis ? 0.156 : 0);
    if (tennis) panel(0, 0, 0, 0.05, height(0), white);
    else {
      panel(0, bottom, 0, 2 * span, 0.05, white);
      tube([0, 2.43, -reach], [0, 2.43, reach], 0.009, black, 4);
    }
    return;
  }
  for (const sign of [-1, 1]) {
    const end = length / 2 * sign;
    // https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-official-basketball-rules-and-basketball-equipment.pdf#page=9
    if (sport === COURT.basketball) {
      const stand = end + sign * 0.65, board = end - sign * 1.2, hoop = end - sign * 1.575;
      post(stand, 0, 3.55, 0.092, 0x315e93);
      tube([stand, 2.55, 0], [board, 3.4, 0], 0.069, steel);
      tube([stand, 3.48, 0], [board, 3.48, 0], 0.07, steel);
      panel(board, 2.9, 0, 1.8, 1.05, black);
      panel(board + sign * 0.012, 2.95, 0, 1.7, 0.95, white);
      panel(board + sign * 0.026, 3.18, 0, 0.3, 0.46, steel);
      panel(board - sign * 0.012, 2.95, 0, 1.7, 0.95, white);
      panel(board - sign * 0.023, 3.05, 0, 0.59, 0.45, black);
      panel(board - sign * 0.034, 3.1, 0, 0.49, 0.35, white);
      stop([board, 2.9, -0.9], [board, 3.95, 0.9], 0.035);
      tube([board, 3.04, 0], [hoop + sign * 0.23, 3.04, 0], 0.034, orange);
      const point = (i: number, r: number, h: number): Point => [hoop + r * Math.cos(i * Math.PI / 8), h, r * Math.sin(i * Math.PI / 8)];
      for (let i = 0; i < 16; i++) {
        const l = point(i, 0.235, 3.04), r = point(i + 1, 0.235, 3.04);
        tube(l, r, 0.01, orange, 4);
        net.quad(at(l), at(r), at(point(i + 1, 0.137, 2.6)), at(point(i, 0.137, 2.6)), white, 1, 5);
      }
    } else {
      // https://www.theifab.com/laws/latest/the-field-of-play/
      const rear = end + sign * 1.85, deep = end + sign * 1.1;
      for (const v of [-3.72, 3.72]) {
        post(end, v, 2.5, 0.06, white);
        tube([end, 2.47, v], [deep, 2.4, v], 0.025);
        tube([deep, 2.4, v], [rear, 0.04, v], 0.025);
        net.quad(at([end, 0.04, v]), at([rear, 0.04, v]), at([deep, 2.4, v]), at([end, 2.49, v]), white, 13, 21);
        stop([end, 0, v], [rear, 2.5, v], 0.03);
      }
      tube([end, 2.5, -3.78], [end, 2.5, 3.78], 0.06);
      stop([end, 2.44, -3.72], [end, 2.56, 3.72], 0.06);
      const row = (x: number, h: number, u: number, y: number, count: number) =>
        net.quad(at([x, h, -3.72]), at([x, h, 3.72]), at([u, y, 3.72]), at([u, y, -3.72]), white, 64, count);
      row(end, 2.5, deep, 2.4, 10);
      row(deep, 2.4, rear, 0.04, 21);
      stop([rear, 0, -3.72], [rear, 2.4, 3.72], 0.03, 0, [(deep - rear) * c, (rear - deep) * s]);
    }
  }
}

/** Rebuild only on entering or leaving a court's neighborhood. */
export function courtGear(scene: THREE.Scene, ground: Ground, skin: Skin) {
  // The posts are much thinner than a texel in the city's sun map.
  // Project their same vertices onto the field, which is level.
  const meshes = ["metal", "net", "shadow"].map((kind) => gearMesh(scene, skin, kind));
  const stops: Stop[] = [];
  return {
    build(courts: Court[]) {
      const frames = batch(), nets = batch();
      stops.length = 0;
      for (const court of courts) equip(court, ground, frames, nets, stops);
      for (let i = 0; i < 2; i++) meshes[i].geometry.dispose();
      meshes[0].geometry = meshes[2].geometry = frames.geometry();
      meshes[1].geometry = nets.geometry();
    },
    /** Walk into the goal, up to the net, or underneath a backboard. */
    push: pushFrom.bind(null, stops),
    visible(value: boolean) { for (const m of meshes) m.visible = value; },
    dispose() {
      for (const m of meshes) { m.removeFromParent(); m.material.dispose(); }
      meshes[0].geometry.dispose(); meshes[1].geometry.dispose();
    },
  };
}
