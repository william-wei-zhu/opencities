import * as THREE from "three";
import { fog, sunlight } from "../shaders.ts";
import type { Skin } from "./streets.ts";

export type Point = [number, number, number];
export type Stop = { x: number; z: number; dx: number; dz: number; r: number; top: number; low: number; dip: number; lean?: [number, number] };

const vertexShader = /* glsl */ `
  attribute vec4 aPaint;
  attribute float aFloor;
  uniform vec3 uSun;
  uniform float uNight;
  varying vec3 vPos; varying vec3 vColor; varying vec2 vCell; varying float vDist;
  void main() {
    vPos = position;
    #ifdef SHADOW
      vPos.xz -= (vPos.y - aFloor) * uSun.xz / max(uSun.y, 0.3);
      vPos.y = aFloor + 0.05;
    #endif
    vColor = aPaint.rgb * (1.0 + 3.3 * aPaint.a * uNight);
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
  #ifdef PLATFORM
    uniform mat3 uPlatform;
  #endif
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
      #ifdef PLATFORM
        if (any(greaterThan(abs((uPlatform * vec3(vPos.xz, 1.0)).xy), vec2(1.0)))) discard;
      #endif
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

export function batch() {
  let base = 0;
  const floor: number[] = [], position: number[] = [], color: number[] = [], uv: number[] = [], index: number[] = [];
  function quad(a: Point, b: Point, c: Point, d: Point, paint: number, cols = 0, rows = 0, lamp = 0) {
    const i = position.length / 3;
    position.push(...a, ...b, ...c, ...d);
    floor.push(base, base, base, base);
    uv.push(0, 0, cols, 0, cols, rows, 0, rows);
    for (let n = 0; n < 4; n++) color.push(paint >> 16, (paint >> 8) & 255, paint & 255, 255 * lamp);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  return {
    quad, level(y: number) { base = y; },
    geometry: () => new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
      .setAttribute("aFloor", new THREE.Float32BufferAttribute(floor, 1))
      .setAttribute("aPaint", new THREE.Uint8BufferAttribute(color, 4, true)).setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index),
  };
}

export type Batch = ReturnType<typeof batch>;

export function rod(metal: Batch, p: Point, q: Point, r: number, paint: number, sides = 6) {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), t = b.clone().sub(a).normalize();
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

export function gearMesh(scene: THREE.Scene, skin: Skin, kind = "metal") {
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
}

/** Slide along a tube or screen, moving through the opening under it. */
export function pushFrom(stops: Stop[], p: { x: number; y: number; z: number }, radius: number, tall: number, lastX?: number, lastZ?: number) {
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
}
