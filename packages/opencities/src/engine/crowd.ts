import * as THREE from "three";
import type { Ground } from "./hills.ts";

type Uniforms = Record<string, THREE.IUniform>;
const roll = (n: number) => { const v = Math.sin(n * 91.17 + 3.3) * 43758.5453; return v - Math.floor(v); };

/** One plain person of life size, who faces along +z. The colors say what is shirt (red), trousers (green), skin (blue), or none of them. */
function figure() {
  const position: number[] = [], normal: number[] = [], color: number[] = [], part: number[] = [];
  const put = (g: THREE.BufferGeometry, c: [number, number, number], does: number) => { const f = g.index ? g.toNonIndexed() : g, p = f.getAttribute("position"), n = f.getAttribute("normal"); for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); color.push(...c); part.push(does); } g.dispose(); if (f !== g) f.dispose(); };
  const SHIRT: [number, number, number] = [1, 0, 0], LEGS: [number, number, number] = [0, 1, 0], SKIN: [number, number, number] = [0, 0, 1], HAIR: [number, number, number] = [0, 0, 0];
  for (const [x, does] of [[-0.1, 1], [0.1, 2]] as const) { put(new THREE.CapsuleGeometry(0.085, 0.62, 2, 6).translate(x, 0.46, 0), LEGS, does); put(new THREE.BoxGeometry(0.11, 0.09, 0.26).translate(x, 0.05, 0.04), HAIR, does); }
  put(new THREE.CapsuleGeometry(0.17, 0.32, 3, 8).scale(1.12, 1, 0.72).translate(0, 1.14, 0), SHIRT, 0);
  for (const [x, does] of [[-0.25, 3], [0.25, 4]] as const) { put(new THREE.CapsuleGeometry(0.052, 0.26, 2, 5).translate(x, 1.24, 0), SHIRT, does); put(new THREE.CapsuleGeometry(0.042, 0.24, 2, 5).translate(x, 0.95, 0), SKIN, does); }
  put(new THREE.SphereGeometry(0.115, 9, 7).scale(0.92, 1.14, 1).translate(0, 1.6, 0), SKIN, 0); put(new THREE.SphereGeometry(0.124, 10, 7).scale(0.98, 1.0, 0.94).translate(0, 1.672, -0.05), HAIR, 0);
  const g = new THREE.InstancedBufferGeometry(); for (const [name, list, size] of [["position", position, 3], ["normal", normal, 3], ["color", color, 3], ["aDoes", part, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); return g;
}

/** People who stroll up and down a covered street or stop to look up, and riders who fly over them on a line. The screen above colors them. */
export function crowd({ a, d, long, half, high, people, riders, ground, shared, sun, screen }: { a: THREE.Vector2; d: THREE.Vector2; long: number; half: number; high: number; people: number; riders: number; ground: Ground; shared: Uniforms; sun: Uniforms; screen: Uniforms }) {
  const g = figure(), n = people + riders, way: number[] = [], look: number[] = [], up: number[] = [], STEPS = 64, slope = new Float32Array(STEPS * 4);
  for (let i = 0; i < STEPS; i++) { const u = (i / (STEPS - 1)) * long; slope.set([ground(a.x + d.x * u, -(a.y + d.y * u)), 0, 0, 0], i * 4); }
  for (let i = 0; i < n; i++) {
    const rider = i >= people, still = !rider && roll(i + 0.31) < 0.34, side = roll(i + 0.77) * 2 - 1, group = Math.floor(i / 2);
    // Friends walk in twos. Riders come down the line one after another.
    way.push(rider ? ((i - people) / riders) * long * 1.3 : roll(group * 3 + 0.1) * long + (i % 2) * 0.35, rider ? ((i % 2) - 0.5) * 3 : (roll(group + 0.5) * 2 - 1) * half * 0.8 + (i % 2) * 0.75, still ? 0 : rider ? -13 : (roll(group + 0.9) < 0.5 ? -1 : 1) * (0.9 + 0.5 * roll(group + 0.2)), roll(i + 0.6) * 6.28);
    look.push(roll(i + 0.4), roll(i + 0.12), roll(i + 0.83), 0.92 + 0.14 * roll(i + 0.55)); up.push(rider ? high * 0.66 : side > 0 ? 0 : 0.001);
  }
  g.setAttribute("aWay", new THREE.InstancedBufferAttribute(new Float32Array(way), 4)); g.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(look), 4)); g.setAttribute("aUp", new THREE.InstancedBufferAttribute(new Float32Array(up), 1)); g.instanceCount = n;
  const picture = new THREE.DataTexture(slope, STEPS, 1, THREE.RGBAFormat, THREE.FloatType); picture.needsUpdate = true;
  const material = new THREE.ShaderMaterial({ uniforms: { ...shared, ...sun, ...screen, uSlope: { value: picture }, uFrom: { value: new THREE.Vector3(a.x, 0, -a.y) }, uAlong: { value: new THREE.Vector3(d.x, 0, -d.y) }, uLong: { value: long } }, vertexShader: /* glsl */ `
    attribute vec3 color; attribute float aDoes; attribute vec4 aWay; attribute vec4 aLook; attribute float aUp;
    uniform float uTime; uniform float uNight; uniform float uLong; uniform vec3 uFrom; uniform vec3 uAlong; uniform sampler2D uSlope; uniform vec2 uSize; uniform sampler2D uPicture; varying vec3 vPaint; varying vec3 vOut; varying vec3 vGlow;
    mat2 spin(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
    void main() {
      float round = aUp > 1.0 ? uLong * 1.3 : uLong, x = mod(aWay.x + aWay.z * uTime, round), swing = aWay.z == 0.0 ? 0.0 : sin(uTime * 6.4 * abs(aWay.z) * 0.78 + aWay.w) * 0.52, turn = aWay.z == 0.0 ? aWay.w + 0.25 * sin(uTime * 0.3 + aWay.w) : (aWay.z > 0.0 ? 0.0 : 3.14159); vec3 p = position, n = normal;
      if (aUp > 1.0) swing = 0.08 * sin(uTime * 3.0 + aWay.w);
      if (aDoes > 0.5 && aDoes < 2.5) { float s = swing * (aDoes < 1.5 ? 1.0 : -1.0); p.y -= 0.86; p.yz = spin(s) * p.yz; n.yz = spin(s) * n.yz; p.y += 0.86; }
      if (aDoes > 2.5) { float s = swing * (aDoes < 3.5 ? -0.8 : 0.8); if (aUp > 1.0) s = 2.7; else if (aWay.z == 0.0 && aLook.x > 0.72 && aDoes > 3.5) s = -2.3; p.y -= 1.4; p.yz = spin(s) * p.yz; n.yz = spin(s) * n.yz; p.y += 1.4; }
      // Whoever stands still looks up now and then.
      p.y += abs(swing) * 0.03; p *= aLook.w;
      if (aUp > 1.0) { p.yz = spin(1.35) * (p.yz - vec2(1.1, 0.0)); n.yz = spin(1.35) * n.yz; }
      vec3 side = cross(uAlong, vec3(0.0, 1.0, 0.0)); mat2 t = spin(turn); vec2 q = t * p.xz, m = t * n.xz; float s = aWay.y + 0.35 * sin(x * 0.08 + aWay.w);
      vec3 at = uFrom + uAlong * (x + q.y) + side * (s - q.x); at.y = texture2D(uSlope, vec2(clamp(x / uLong, 0.0, 1.0) * (63.0 / 64.0) + 0.5 / 64.0, 0.5)).r + (aUp > 1.0 ? aUp : 0.11) + p.y;
      vOut = uAlong * m.y - side * m.x + vec3(0.0, n.y, 0.0);
      vec3 shirt = 0.5 + 0.5 * cos(6.2832 * (aLook.x * 3.0 + vec3(0.0, 0.33, 0.67))); shirt = mix(shirt, vec3(dot(shirt, vec3(0.33))), 0.35) * 0.85; shirt = mix(shirt, vec3(dot(shirt, vec3(0.33))) * step(0.4, aLook.y) * 1.6 + 0.04, step(0.45, aLook.z)); vec3 skin = mix(vec3(0.93, 0.74, 0.60), vec3(0.34, 0.20, 0.13), aLook.y * aLook.y), legs = mix(vec3(0.10, 0.14, 0.25), vec3(0.55, 0.48, 0.38), step(0.66, aLook.z)), hair = mix(vec3(0.05, 0.035, 0.03), vec3(0.45, 0.28, 0.12), aLook.z * aLook.z);
      vPaint = color.r > 0.5 ? shirt : color.g > 0.5 ? legs : color.b > 0.5 ? skin : hair;
      vGlow = textureLod(uPicture, vec2(x - uLong * 0.5, s * 0.7) / uSize + 0.5, 4.0).rgb;
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      if (x > uLong * (aUp > 1.0 ? 1.12 : 1.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, fragmentShader: /* glsl */ `
    uniform vec3 uSun; uniform vec3 uBeam; uniform vec3 uShade; uniform float uNight; varying vec3 vPaint; varying vec3 vOut; varying vec3 vGlow;
    void main() { vec3 n = normalize(vOut), day = uShade * (0.6 + 0.2 * n.y) + uBeam * max(dot(n, uSun), 0.0) * 0.35, night = vGlow * (0.42 + 0.42 * n.y) + vec3(0.34, 0.24, 0.15) + 0.10 * abs(n.x); gl_FragColor = vec4(vPaint * mix(day, night, uNight), 1.0); }` });
  const mesh = new THREE.Mesh(g, material), middle = new THREE.Vector3(a.x + (d.x * long) / 2, ground(a.x + (d.x * long) / 2, -(a.y + (d.y * long) / 2)), -(a.y + (d.y * long) / 2)); mesh.frustumCulled = false; mesh.renderOrder = 17;
  // Nobody can see them from across the city, so nobody is drawn there.
  mesh.onBeforeRender = (_r, _s, camera) => { g.instanceCount = camera.position.distanceTo(middle) < 900 ? n : 0; };
  return { made: [mesh], own: [g, material, picture] };
}
