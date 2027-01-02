import * as THREE from "three";
import { DOWN, SWING } from "./beast-gait.ts";
import type { Build } from "./beast-shape.ts";

// The graphics card moves the legs, the neck and the tail, so a herd costs the page no more than its places.
// aGo.x is how far it is through a step, y how much it moves (0 stands, 1 walks, 2 runs), z how far its head is down to the grass (or raised, below 0), and w where it looks to the side.
// aBe.x is 1 when it lies, y is 1 when it sits, z is a number of its own that is never the same, and w is 1 for a male, whose antlers and tusks show.

const MARKS = { stripes: 1, rosettes: 2, spots: 3, flecks: 4 }, f = (v: number) => v.toFixed(3);
/** Lit like the posts and benches around them, see posts.ts. Stripes, spots and fur are the same as in site/scripts/art/beast-coats.mjs. */
const FRAGMENT = /* glsl */ `
  uniform vec3 uSun, uBeam, uShade, uHorizon, uInk; uniform float uStorm, uFar; uniform vec3 uMarks; uniform vec4 uWhere;
  varying vec3 vColor, vOut, vAt; varying float vDist;
  float hash(vec2 p) { return fract(sin(dot(mod(p, 289.0), vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), t = fract(p); t = t * t * (3.0 - 2.0 * t); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), t.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), t.x), t.y); }
  vec2 cell(vec2 p) { vec2 best = vec2(9.0, 0.0), c = floor(p); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 i = c + vec2(float(a), float(b)); float d = distance(p, i + 0.25 + 0.5 * vec2(hash(i), hash(vec2(i.y, i.x + 7.0)))); if (d < best.x) best = vec2(d, hash(i + vec2(3.0, 5.0))); } return best; }
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vOut : -vOut), k = vColor; float Y = vAt.y, Z = vAt.z, v = Y - abs(vAt.x) * 0.9;
    // What is finer than the screen fades out before it shimmers.
    float close = 1.0 - smoothstep(8.0, 22.0, vDist);
    if (close > 0.0) k *= mix(1.0, 0.93 + 0.14 * noise(vec2(Z * 46.0 + Y * 9.0, v * 70.0)), close);
    if (uMarks.x > 0.5 && vDist < 160.0) {
      float s = uMarks.y, m = 0.0, on = smoothstep(uWhere.x - 0.06, uWhere.x + 0.06, Y) * smoothstep(uWhere.y + 0.03, uWhere.y - 0.03, Y) * smoothstep(uWhere.z - 0.05, uWhere.z + 0.05, Z) * smoothstep(uWhere.w + 0.05, uWhere.w - 0.05, Z);
      if (uMarks.x < 1.5) { float w = Z * s + 1.6 * noise(vec2(Z * 3.0 + 5.0, v * 5.0)) + 0.5 * noise(vec2(Z * 11.0, v * 13.0)), d = abs(fract(w) - 0.5) * 2.0, wide = 0.2 + 0.25 * noise(vec2(Z * 4.0, v * 8.0 + 3.0)); m = smoothstep(wide + 0.14, wide, d) * smoothstep(0.25, 0.42, noise(vec2(floor(w) * 3.7, v * 6.5))); }
      else {
        vec2 c = cell(vec2(Z, v) * s);
        if (uMarks.x < 2.5) { float legs = smoothstep(0.62, 0.5, Y); m = max(smoothstep(0.42, 0.36, c.x) * smoothstep(0.14, 0.22, c.x) * smoothstep(0.2, 0.32, noise(vec2(Z, v) * s * 2.7 + vec2(0.0, c.y * 9.0))) * (1.0 - legs), smoothstep(0.34, 0.24, c.x) * legs); }
        else m = smoothstep(0.26, 0.17, c.x) * (uMarks.x > 3.5 ? smoothstep(0.25, 0.4, c.y) : 1.0);
      }
      k = mix(k, uInk, m * on * uMarks.z * (1.0 - smoothstep(60.0, 160.0, vDist)));
    }
    vec3 c = k * (uShade * (0.68 + 0.16 * n.y) + uBeam * 0.45 * max(dot(n, uSun), 0.0) * (1.0 - uStorm * 0.75));
    // Warm sunlight on brown fur comes out orange. Real fur is duller, because its hairs shade each other.
    c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.78);
    gl_FragColor = vec4(mix(c, uHorizon, smoothstep(uFar * 0.32, uFar * 1.25, vDist)), 1.0);
  }`;

// Every kind has the same program, so a park with seven kinds gets the graphics chip ready only once.
const VERTEX = /* glsl */ `
  attribute vec4 aColor, aMove, aGo, aBe;
  uniform vec2 uFront[3], uBack[3], uNeck[2], uTail, uMouth; uniform vec3 uGraze; uniform vec4 uSize, uSort;
  varying vec3 vColor, vOut, vAt; varying float vDist;
  // Turns around a joint. Above 0, what hangs down comes forward.
  void turn(inout vec3 p, inout vec3 n, vec2 o, float a) { float s = sin(a), c = cos(a); p.yz -= o; p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z) + o; n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); }
  void side(inout vec3 p, inout vec3 n, vec2 o, float a) { float s = sin(a), c = cos(a), z = p.z - o.y; p.xz = vec2(c * p.x + s * z, c * z - s * p.x + o.y); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); }
  void main() {
    vec3 p = position * uSize.x, n = normal; float limb = floor(aMove.w * 255.0 + 0.5), paws = uSort.x, two = uSort.y, upright = uSort.z, trunk = uSort.w;
    vAt = p; vColor = aColor.rgb * instanceColor;
    float go = min(1.0, aGo.y), run = clamp(aGo.y - 1.0, 0.0, 1.0), lie = aBe.x, sit = aBe.y, sag = 0.0, beat = aGo.x * 6.28319, low = max(0.0, aGo.z), high = min(0.0, aGo.z);
    bool leg = limb > 0.5 && limb < 4.5, fore = leg && limb < 2.5;
    if (leg) {
      bool left = limb < 1.5 || (limb > 2.5 && limb < 3.5);
      // A walk puts down one foot after another. In a run, both back feet push and both front feet land.
      float at = fore ? (left ? 0.25 : 0.75) : (left ? 0.0 : 0.5), fast = fore ? (left ? 0.5 : 0.62) : (left ? 0.0 : 0.1);
      float t = fract(aGo.x + mix(mix(at, fast, run), left ? 0.0 : 0.5, two)), down = mix(${f(DOWN[0])}, ${f(DOWN[1])}, run), wide = mix(${f(SWING[0])}, ${f(SWING[1])}, run) * go, lift = clamp((t - down) / (1.0 - down), 0.0, 1.0);
      float swing = t < down ? wide * (1.0 - 2.0 * t / down) : -wide * cos(lift * 3.14159), up = sin(lift * 3.14159) * go;
      vec2 hip = fore ? uFront[0] : uBack[0], mid = fore ? uFront[1] : uBack[1], end = fore ? uFront[2] : uBack[2];
      if (fore && two > 0.5) { swing *= 0.3; up = 0.0; }
      float a = swing + up * (fore ? 0.12 : -0.2), k = up * (fore ? -1.0 - 0.5 * run : 0.75 + 0.4 * run), e = up * (fore ? -0.7 : -0.8);
      // Lying down, its legs fold: hooves go under the chest, and paws point forward.
      if (lie > 0.0) { a = mix(a, fore ? mix(1.2, 1.12, paws) : 1.12, lie); k = mix(k, fore ? mix(-2.76, 0.44, paws) : 0.44, lie); e *= 1.0 - lie; }
      if (sit > 0.0 && !fore) { a = mix(a, 0.75, sit); k = mix(k, 0.26, sit); e *= 1.0 - sit; }
      turn(p, n, end, e * aMove.z); turn(p, n, mid, k * aMove.y); turn(p, n, hip, a * aMove.x);
      // The foot stays on the ground at both ends of its step.
      sag = hip.x * (1.0 - cos(swing)) * aMove.x * (1.0 - lie) * (t < down ? 1.0 : 1.0 - up);
    }
    if (limb > 4.5 && limb != 6.0) {
      // Horns that this one doesn't have shrink into its head.
      if (limb > 7.5 && aBe.w < 0.5) p = vec3(0.0, uNeck[1]);
      if (trunk > 0.5 && limb == 7.0) { float s = aMove.z; turn(p, n, uMouth, s * (0.25 * go * sin(aBe.z * 40.0 + beat) - 0.3 * low - 0.12)); p.x += s * s * 0.12 * sin(aBe.z * 60.0 + beat); }
      float nod = 0.05 * go * sin(beat * 2.0) * (1.0 - run);
      turn(p, n, uNeck[1], (uGraze.y * low + 0.12 * high + nod * 0.5 - sit * 0.3) * aMove.y);
      side(p, n, uNeck[1], aGo.w * 0.55 * aMove.y); side(p, n, uNeck[0], aGo.w * 0.45 * aMove.x);
      turn(p, n, uNeck[0], (uGraze.x * low - 0.3 * high - run * 0.18 + nod) * aMove.x);
    }
    if (limb == 6.0) { float s = aMove.x; turn(p, n, uTail, -run * 0.55 * s); side(p, n, uTail, 0.3 * s * sin(aBe.z * 50.0 + beat * mix(1.0, 0.5, run)) * (0.35 + go)); }
    // What the legs don't do by themselves, the whole body does.
    float whole = leg ? 1.0 - aMove.x : 1.0;
    turn(p, n, vec2(0.75, 0.0), run * go * 0.1 * sin(beat + 0.6) * whole);
    if (low > 0.0 && uGraze.z != 0.0) {
      // One with a short neck leans down, and its front legs bend.
      turn(p, n, uBack[0], uGraze.z * low * whole);
      if (fore) p.y += low * aMove.x * uGraze.z * (uBack[0].y - uFront[0].y) * clamp(p.y / uFront[0].x, 0.0, 1.0);
    }
    p.y += 0.012 * go * sin(beat * 2.0) + run * 0.07 * (0.5 + 0.5 * sin(beat + 2.2));
    p.x += upright * 0.11 * go * sin(beat) * p.y * whole;
    // It sits down on its back end, and its front legs stay upright.
    if (sit > 0.0) turn(p, n, uFront[0], uSize.w * sit * (fore ? whole : 1.0));
    p.y -= lie * uSize.z + sag;
    // Nothing goes into the ground, such as a foot that bends or the end of a long tail.
    if (leg && lie + sit + go > 0.0 || limb == 6.0) p.y = max(p.y, 0.012);
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(p * uSize.y, 1.0);
    vOut = mat3(instanceMatrix) * n; vDist = -mv.z; gl_Position = projectionMatrix * mv;
  }`;

/** How far its body comes down when it lies, so its belly is on the ground. */
const lying = ({ legs: [front, back], paws }: Build) => (front.length < 3 ? 0 : (front[0][0] + back[0][0]) / 2 - (paws ? 0.32 : 0.36));
/** How far its body leans back when it sits, so its seat is on the ground. */
const sitting = ({ legs: [front, back] }: Build) => (front.length < 3 ? 0 : Math.asin(Math.min(0.8, Math.max(0, (back[0][0] - 0.24) / (back[0][1] - front[0][1])))));

/** How one kind of animal is drawn and moved. */
export function beastPaint(b: Build, uniforms: Record<string, THREE.IUniform>) {
  const [front, back] = b.legs, m = b.marks, two = front.length < 3, at = (p: number[]) => new THREE.Vector2(p[0], p[1]), three = (l: number[][]) => [0, 1, 2].map((i) => at(l[Math.min(i, l.length - 1)]));
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms,
    uFront: { value: three(front) }, uBack: { value: three(back) }, uNeck: { value: b.neck.map(at) }, uTail: { value: at(b.tail) }, uMouth: { value: at(b.mouth) }, uGraze: { value: new THREE.Vector3(...b.graze) },
    uSize: { value: new THREE.Vector4(b.unit / b.high, b.high, lying(b), sitting(b)) }, uSort: { value: new THREE.Vector4(Number(b.paws), Number(two), Number(back[0][0] < 0.2), Number(b.trunk > 0)) },
    uInk: { value: new THREE.Color().setStyle(m?.color ?? "#000000", THREE.LinearSRGBColorSpace) }, uMarks: { value: new THREE.Vector3(m ? MARKS[m.kind] : 0, m?.size ?? 6, m?.much ?? 0.85) }, uWhere: { value: new THREE.Vector4(m?.low ?? 0.2, m?.high ?? 2, m?.from ?? -9, m?.to ?? 9) },
  } });
}
