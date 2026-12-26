import * as THREE from "three";
import type { SceneData } from "../build.ts";
import { COURT } from "../ground-finish.mjs";
import type { Ground } from "../hills.ts";
import { fog, sunlight } from "../shaders.ts";
import type { Skin } from "./streets.ts";

type Court = NonNullable<SceneData["courts"]>[number];
type Point = [number, number, number];
type Stop = { x: number; z: number; dx: number; dz: number; r: number; top: number; low: number; dip: number; lean?: [number, number] };
const white = 0xf2f0e4, black = 0x242e2a, steel = 0x788585, orange = 0xe6602a;

const vertexShader = /* glsl */ `
  attribute vec3 aPaint;
  attribute float aFloor;
  uniform vec3 uSun;
  varying vec3 vPos; varying vec3 vColor; varying vec2 vCell; varying float vDist;
  void main() {
    vPos = position;
    #ifdef SHADOW
      vPos.xz -= (vPos.y - aFloor) * uSun.xz / max(uSun.y, 0.3);
      vPos.y = aFloor + 0.05;
    #endif
    vColor = aPaint;
    vCell = uv;
    vec4 mv = modelViewMatrix * vec4(vPos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  ${fog}
  ${sunlight}
  uniform float uStorm;
  varying vec3 vPos; varying vec3 vColor; varying vec2 vCell; varying float vDist;
  #ifdef PAVING
    uniform vec3 uPaving;
  #endif
  void main() {
    vec3 normal = normalize(cross(dFdx(vPos), dFdy(vPos)));
    #ifdef PAVING
      float fade = (1.0 - smoothstep(100.0, 200.0, distance(vPos.xz, uPaving.xy))) * uPaving.z;
    #else
      float fade = 1.0 - smoothstep(125.0, 195.0, vDist);
    #endif
    #ifdef NET
      // Resolve individual cords nearby. At a distance keep their average
      // coverage instead of sampling whole holes on alternating pixels.
      vec2 width = max(fwidth(vCell), 0.002);
      vec2 d = abs(fract(vCell + 0.5) - 0.5);
      vec2 cord = 1.0 - smoothstep(vec2(0.023) - width * 0.5, vec2(0.023) + width * 0.5, d);
      cord *= min(vec2(1.0), 0.085 / width);
      cord = mix(cord, vec2(0.046), smoothstep(0.45, 1.0, width));
      fade *= 1.0 - (1.0 - cord.x) * (1.0 - cord.y);
    #endif
    if (fade <= 0.003) discard;
    #ifdef SHADOW
      float lit = uDark * (1.0 - 0.82 * uStorm);
      #if defined(HILLS) && defined(PHOTO)
        lit *= reached(vPos, vec3(0.0, 1.0, 0.0));
      #endif
      gl_FragColor = vec4(0.06, 0.08, 0.13, 0.52 * fade * lit);
    #else
    float direct = max(0.0, dot(normal, uSun)) * (1.0 - 0.75 * uStorm);
    #if defined(HILLS) && defined(PHOTO)
      direct *= reached(vPos, normal);
    #endif
    vec3 color = vColor * (uShade * 0.78 + uBeam * 0.39 * direct);
    gl_FragColor = vec4(haze(color, vDist), fade);
    #endif
  }
`;

function batch() {
  let base = 0;
  const floor: number[] = [], position: number[] = [], color: number[] = [], uv: number[] = [], index: number[] = [];
  function quad(a: Point, b: Point, c: Point, d: Point, paint: number, cols = 0, rows = 0) {
    const i = position.length / 3;
    position.push(...a, ...b, ...c, ...d);
    floor.push(base, base, base, base);
    uv.push(0, 0, cols, 0, cols, rows, 0, rows);
    for (let n = 0; n < 4; n++) color.push(paint >> 16, (paint >> 8) & 255, paint & 255);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return {
    quad, level(y: number) { base = y; },
    geometry: () => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
      .setAttribute("aFloor", new THREE.Float32BufferAttribute(floor, 1))
      .setAttribute("aPaint", new THREE.Uint8BufferAttribute(color, 3, true)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index),
  };
}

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
  function tube(p: Point, q: Point, r: number, paint = white, sides = 6) {
    const a = new THREE.Vector3(...at(p)), b = new THREE.Vector3(...at(q)), t = b.clone().sub(a).normalize();
    const i = new THREE.Vector3(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0).cross(t).normalize();
    const j = t.clone().cross(i);
    const rim = (p: THREE.Vector3, angle: number): Point => p.clone().addScaledVector(i, r * Math.cos(angle)).addScaledVector(j, r * Math.sin(angle)).toArray();
    let left = rim(a, 0), right = rim(b, 0);
    for (let k = 1; k <= sides; k++) {
      const angle = 2 * Math.PI * k / sides, l = rim(a, angle), u = rim(b, angle);
      metal.quad(left, right, u, l, paint);
      left = l; right = u;
    }
  }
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
  const meshes = ["metal", "net", "shadow"].map((kind) => {
    const net = kind === "net", shadow = kind === "shadow";
    const material = new THREE.ShaderMaterial({ ...skin, vertexShader, fragmentShader, side: THREE.DoubleSide,
      defines: net ? { ...skin.defines, NET: 1 } : shadow ? { ...skin.defines, SHADOW: 1 } : skin.defines,
      transparent: true, depthWrite: !net && !shadow, polygonOffset: shadow, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    material.forceSinglePass = true;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.renderOrder = net ? 6.5 : shadow ? 5.7 : 6.4;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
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
    push(p: { x: number; y: number; z: number }, radius: number, tall: number, lastX?: number, lastZ?: number) {
      let touched = false;
      for (const { x, z, dx, dz, r, top, low, dip, lean } of stops) {
        const room = radius + r;
        if (p.y >= top || p.y + tall < low || Math.abs(p.x - x) > Math.abs(dx) + room + 1 || Math.abs(p.z - z) > Math.abs(dz) + room + 1) continue;
        const t = Math.min(1, Math.max(0, ((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz || 1)));
        if (p.y >= top - 4 * dip * t * (1 - t)) continue;
        let a = p.x - x - t * dx, b = p.z - z - t * dz;
        if (lean) {
          // Inside the goal the head reaches the net first. At the back
          // the feet meet it first.
          const h = Math.max(0, Math.min(1, (p.y - low + (a * lean[0] + b * lean[1] > 0 ? tall : 0)) / (top - low)));
          a -= h * lean[0]; b -= h * lean[1];
        }
        const far = Math.hypot(a, b);
        if (far >= room) continue;
        if (!dx && !dz && lastX != null && lastZ != null && Math.abs((lastX - x) * b - (lastZ - z) * a) < 1e-8) {
          // Head-on contact with a round post: don't amplify roundoff
          // sideways on every step while a direction is held down.
          const d = Math.hypot(lastX - x, lastZ - z);
          if (d > 1e-7) {
            p.x = x + (lastX - x) * room / d; p.z = z + (lastZ - z) * room / d;
            touched = true;
            continue;
          }
        }
        if (far > 1e-7) {
          const k = room / far - 1;
          p.x += a * k; p.z += b * k;
        } else {
          // A precise landing on the net must step across it, even
          // when the court points east. A post has no direction.
          const length = Math.hypot(dx, dz);
          p.x += length ? -dz * room / length : room;
          if (length) p.z += dx * room / length;
        }
        touched = true;
      }
      return touched;
    },
    visible(value: boolean) { for (const m of meshes) m.visible = value; },
    dispose() {
      for (const m of meshes) { m.removeFromParent(); m.material.dispose(); }
      meshes[0].geometry.dispose(); meshes[1].geometry.dispose();
    },
  };
}
