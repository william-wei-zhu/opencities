import * as THREE from "three";
import type { Ground } from "./hills.ts";
import type { Skin } from "./explore/streets.ts";
import { fog, sunlight } from "./shaders.ts";
import type { Track } from "./train-path.ts";

export const RAIL = 0.31, CONTACT = 5.63;
const pitch = 6, span = 7;
type Point = [number, number, number];

/** Get the contact wire and messenger right into the curves. The
 * supports are approximate. Keep them outside the pair of lines
 * and clear of passenger access in the middle of each station. */
export function trackGeometry(path: Track, stops: number[], ground: Ground) {
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  const post = (a: Point, b: Point, c: Point, d: Point, color: number) => {
    const k = position.length / 3;
    position.push(...a, ...b, ...c, ...d);
    uv.push(color, 0, color, 0, color, 0, color, 0);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  // Cross section, meters from the center line. The two inner
  // edges of the steel heads are 1.60 m apart.
  const rail = [[0.76, 0.16], [0.8, RAIL], [0.88, RAIL], [0.92, 0.16]];
  const side = [...rail, [1.37, 0.16], [2.05, 0.035]];
  const bed = [...side.map(([x, y]) => [-x, y]).reverse(), ...side];
  const columns = bed.length + 6;
  const n = Math.ceil(path.length / pitch);
  let prev = 0;
  for (let k = 0; k <= n; k++) {
    const m = path.length * k / n;
    const { x, z, dx, dz } = path.point(m), y = ground(x, z);
    const p = (u: number, h: number, v = 0): Point => [x + dz * u + dx * v, y + h, z - dx * u + dz * v];
    const h = (k % span) / span - 0.5, wire = CONTACT + 0.31 + h * h * 2.3;
    const v = position.length / 3;
    for (const [a, b] of bed) { position.push(...p(a, b)); uv.push(a, m); }
    // A shallow V is visible both looking down and from the platform.
    for (const b of [CONTACT, wire]) {
      for (const a of [-0.021, 0, 0.021]) { position.push(...p(a, b - Math.abs(a))); uv.push(3, 0); }
    }
    if (k > 0) {
      for (let i = 1; i < columns; i++) {
        if (i === bed.length || i === bed.length + 3) continue;
        const a = prev + i, b = v + i;
        index.push(a - 1, a, b, b, b - 1, a - 1);
      }
    }
    prev = v;
    if (k % span === 0 && !stops.some((s) => Math.abs(s - m) < 25)) {
      const upright = (a: number, b: number, c: number, d: number, w: number, paint: number) => {
        for (const side of [-1, 1]) {
          const v = w * side, x = side > 0 ? a : b;
          post(p(a, c, v), p(b, c, v), p(b, d, v), p(a, d, v), paint);
          post(p(x, c, v), p(x, c, -v), p(x, d, -v), p(x, d, v), paint);
        }
        post(p(a, d, -w), p(b, d, -w), p(b, d, w), p(a, d, w), paint);
      };
      upright(-2.66, -2.44, -0.23, 7.21, 0.12, 4);
      upright(-2.78, -2.32, -0.26, 0.48, 0.23, 5);
      upright(-2.5, 0.36, wire, wire + 0.11, 0.07, 4);
      post(p(-2.44, 5.08), p(-2.44, 5.29), p(-0.61, wire), p(-0.88, wire), 4);
      post(p(-0.045, CONTACT), p(0.045, CONTACT), p(0.045, wire), p(-0.045, wire), 3);
      post(p(-0.38, CONTACT + 0.18), p(-0.38, CONTACT + 0.29), p(-0.045, CONTACT + 0.29), p(-0.045, CONTACT + 0.18), 3);
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
}

export function trackMaterial(skin: Skin) {
  return new THREE.ShaderMaterial({
    ...skin, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vPos; varying vec2 vBed; varying float vDist;
      void main() {
        vPos = position;
        vBed = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${fog}
      ${sunlight}
      uniform float uStorm;
      varying vec3 vPos; varying vec2 vBed; varying float vDist;
      float chips(vec2 v) {
        vec3 h = fract(vec3(v.xyx) * 0.1031);
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      void main() {
        vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
        float a = abs(vBed.x), d = vBed.y / 0.68, w = clamp(0.5 * fwidth(d), 0.02, 0.5);
        float t = (1.0 - smoothstep(0.19 - w, 0.19 + w, abs(fract(d) - 0.5))) * (1.0 - smoothstep(1.29, 1.34, a));
        float c = chips(floor(vBed * 19.0));
        float shine = 0.0;
        vec3 color = vec3(0.30, 0.29, 0.28);
        if (a < 2.5) {
          float near = 1.0 - smoothstep(28.0, 135.0, vDist);
          color += (c - 0.5) * 0.24 * (1.0 - smoothstep(5.0, 40.0, vDist));
          color = mix(color, vec3(0.57, 0.55, 0.49), t * near + (1.0 - near) * 0.2);
          float r = abs(a - 0.84);
          color = mix(color, vec3(0.19, 0.14, 0.12), (1.0 - smoothstep(0.08, 0.27, r)) * 0.9);
          if (r < 0.041) { color = vec3(0.72, 0.7, 0.66); shine = 1.0; }
        } else if (a > 4.5) color = vec3(0.57, 0.54, 0.5);
        else if (a > 3.5) color = vec3(0.44, 0.46, 0.46);
        float light = 1.0 - uStorm * 0.75;
        #if defined(HILLS) && defined(PHOTO)
          light *= reached(vPos, n);
        #endif
        float glint = pow(max(0.0, dot(normalize(cameraPosition - vPos), reflect(-uSun, n))), 18.0);
        color = color * uShade * 0.83 + (color * 0.4 * max(0.0, dot(n, uSun)) + shine * glint) * uBeam * light;
        gl_FragColor = vec4(haze(color, vDist), 1.0);
      }
    `,
  });
}
