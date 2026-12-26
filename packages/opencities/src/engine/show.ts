import * as THREE from "three";
import { flatten } from "./data.ts";
import type { Ground } from "./hills.ts";

/** A marching band on a football field, from a place's `show.json`. Everyone keeps their place in the list from one picture to the next. */
export type Show = {
  /** The middle of the field. */
  at: [lat: number, lon: number];
  /** The compass direction of the field's right side, as the home stands see it. */
  right: number;
  /** Seconds they stand still, and seconds they take to the next picture. */
  hold: number; march: number;
  /** Meters right and up from the middle, as the home stands see it. */
  formations: {
    name: string; at: [number, number][];
    /** While the picture stands, these people walk once around a middle, clockwise. */
    spins?: { around: [number, number]; who: number[] }[];
    /** And these follow a closed line of up to eight corners, each from so many meters along it. One line in a whole show. */
    roll?: { line: [number, number][]; who: [person: number, from: number][]; by: number };
  }[];
};

const GREEN = "#1f8a4c", NAVY = "#1c2c66", SILVER = "#dfe5ea", WHITE = "#f7f8f8", GOLD = "#e3b23c", BLACK = "#1b1c20", SKIN = "#ffffff";
/** What each piece of a person does: stands, is a left or right leg, holds an instrument, or waves as a flag. */
const BODY = 0, LEFT = 1, RIGHT = 2, HELD = 3, FLAG = 4;
/** Who carries what. A piece for one kind is hidden on all others. */
const EVERYONE = -1, HORN = 0, TUBA = 1, DRUM = 2, GUARD = 3, MAJOR = 4;

/** One person of life size, facing forward along +z, with everything anybody carries. */
function person() {
  const position: number[] = [], normal: number[] = [], color: number[] = [], part: number[] = [];
  const put = (g: THREE.BufferGeometry, c: string, does: number, who = EVERYONE, skin = 0) => {
    const flat = g.index ? g.toNonIndexed() : g, rgb = new THREE.Color(c).toArray(), p = flat.getAttribute("position"), n = flat.getAttribute("normal");
    for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); color.push(...rgb); part.push(does, who, skin); }
    g.dispose(); if (flat !== g) flat.dispose();
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  for (const [side, does] of [[-0.11, LEFT], [0.11, RIGHT]] as const) {
    put(box(0.17, 0.78, 0.19, side, 0.47, 0), NAVY, does);
    put(box(0.03, 0.78, 0.2, side * 1.85, 0.47, 0), SILVER, does);
    put(box(0.17, 0.1, 0.29, side, 0.05, 0.04), WHITE, does);
  }
  // A silver jacket with a green sash and shoulders, and a tall blue hat with a plume.
  put(box(0.42, 0.56, 0.25, 0, 1.14, 0), SILVER, BODY);
  put(box(0.13, 0.66, 0.27, 0, 1.13, 0).rotateZ(0.0), GREEN, BODY);
  put(box(0.56, 0.09, 0.27, 0, 1.42, 0), GREEN, BODY);
  put(box(0.44, 0.07, 0.27, 0, 0.88, 0), NAVY, BODY);
  put(box(0.2, 0.23, 0.21, 0, 1.58, 0), SKIN, BODY, EVERYONE, 1);
  put(new THREE.CylinderGeometry(0.15, 0.13, 0.25, 10).translate(0, 1.8, 0), NAVY, BODY);
  put(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 10).translate(0, 1.69, 0.05), BLACK, BODY);
  put(new THREE.ConeGeometry(0.075, 0.34, 7).rotateX(Math.PI).translate(0, 2.06, 0.02), WHITE, BODY);
  // Arms reach forward to whatever they play.
  for (const x of [-0.25, 0.25]) { put(box(0.11, 0.11, 0.42, x, 1.26, 0.2), SILVER, HELD); put(box(0.1, 0.1, 0.09, x * 0.8, 1.27, 0.43), WHITE, HELD); }
  // A trumpet, with its bell.
  put(box(0.05, 0.05, 0.42, 0, 1.55, 0.36), GOLD, HELD, HORN); put(box(0.05, 0.13, 0.2, 0, 1.49, 0.34), GOLD, HELD, HORN);
  put(new THREE.CylinderGeometry(0.035, 0.14, 0.2, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 1.55, 0.66), GOLD, HELD, HORN);
  // A sousaphone, whose big bell stands over everybody's heads.
  put(new THREE.TorusGeometry(0.34, 0.055, 6, 14).rotateY(0.5).translate(0.05, 1.22, 0.02), WHITE, HELD, TUBA);
  put(new THREE.CylinderGeometry(0.09, 0.07, 0.75, 8).translate(-0.24, 1.95, -0.05), WHITE, HELD, TUBA);
  put(new THREE.CylinderGeometry(0.42, 0.1, 0.24, 14, 1, true).rotateX(1.15).translate(-0.24, 2.36, 0.1), WHITE, HELD, TUBA);
  // A drum.
  put(new THREE.CylinderGeometry(0.21, 0.21, 0.26, 14).translate(0, 1.02, 0.4), GREEN, HELD, DRUM); put(new THREE.CylinderGeometry(0.215, 0.215, 0.03, 14).translate(0, 1.16, 0.4), WHITE, HELD, DRUM);
  // The color guard's flag on its pole.
  put(box(0.035, 2.5, 0.035, 0.26, 1.75, 0.44), SILVER, HELD, GUARD);
  for (const [w, c] of [[0, GREEN], [1, NAVY]] as const) put(new THREE.PlaneGeometry(1.25, 0.42, 8, 2).translate(0.26 + 0.64, 2.76 - w * 0.42, 0.44), c, FLAG, GUARD);
  // The drum major's staff, with a golden top.
  put(box(0.035, 1.3, 0.035, 0.27, 1.5, 0.46), SILVER, HELD, MAJOR); put(new THREE.SphereGeometry(0.075, 8, 6).translate(0.27, 2.18, 0.46), GOLD, HELD, MAJOR); put(box(0.7, 0.62, 0.05, 0, 1.12, -0.17), GREEN, BODY, MAJOR);
  const g = new THREE.InstancedBufferGeometry();
  for (const [name, list, size] of [["position", position, 3], ["normal", normal, 3], ["color", color, 3], ["aPart", part, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return g;
}

/** Where someone is right now, which way they face, and how far they have walked on this leg. */
const march = /* glsl */ `
  attribute vec4 aFirst; attribute vec4 aLast; attribute vec4 aUp; attribute vec4 aWho; attribute vec3 aTurn0; attribute vec3 aTurn1; attribute vec3 aTurn2; attribute vec3 aTurn3;
  uniform vec2 uLine[9]; uniform vec2 uRoll;
  uniform float uTime; uniform vec4 uBeat; uniform vec4 uField; uniform float uBig;
  vec2 spotOf(float i) { return i < 0.5 ? aFirst.xy : i < 1.5 ? aFirst.zw : i < 2.5 ? aLast.xy : aLast.zw; }
  float upOf(float i) { return i < 0.5 ? aUp.x : i < 1.5 ? aUp.y : i < 2.5 ? aUp.z : aUp.w; }
  vec3 turnOf(float i) { return i < 0.5 ? aTurn0 : i < 1.5 ? aTurn1 : i < 2.5 ? aTurn2 : aTurn3; }
  /** A spot on the closed line, so many meters along it. */
  vec2 along(float s) {
    s = mod(s, uRoll.x);
    for (int i = 0; i < 8; i++) { float d = distance(uLine[i], uLine[i + 1]); if (s <= d) return mix(uLine[i], uLine[i + 1], s / max(d, 0.001)); s -= d; }
    return uLine[0];
  }
  /** Where someone stands in a picture that has moved by a share of its way. */
  vec2 movedTo(float i, float k) {
    vec3 t = turnOf(i); vec2 p = spotOf(i);
    if (t.z > 1.5) return along(t.x + uRoll.y * k);
    if (t.z > 0.5) { float a = -6.28318 * k; vec2 q = p - t.xy; return t.xy + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }
    return p;
  }
  vec2 stand; float height; vec2 facing; float walked; float moving;
  void whereNow() {
    float beat = mod(uTime, uBeat.z * (uBeat.x + uBeat.y)) / (uBeat.x + uBeat.y), i = floor(beat), j = mod(i + 1.0, uBeat.z), s = fract(beat) * (uBeat.x + uBeat.y);
    // The last ones step off a moment after the first.
    float k = clamp((s - uBeat.x - aWho.z * 0.8) / (uBeat.y - 0.8), 0.0, 1.0), eased = k * k * (3.0 - 2.0 * k);
    // First the picture itself may move. It starts and stops gently.
    float h = clamp((s - 0.6) / (uBeat.x - 1.2), 0.0, 1.0), rolled = h * h * (3.0 - 2.0 * h);
    vec2 a = movedTo(i, 1.0), b = spotOf(j), way = b - a; float far = length(way);
    stand = mix(a, b, eased); height = mix(upOf(i), upOf(j), eased); walked = far * eased;
    moving = step(0.4, far) * smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.94, 1.0, k));
    // They face the stands, and turn to where they walk.
    float home = aWho.y > 3.5 ? 1.0 : -1.0;
    facing = normalize(mix(vec2(0.001, home), way / max(far, 0.001) + vec2(0.0015, 0.0), moving) + vec2(0.0007, 0.0));
    if (s < uBeat.x && turnOf(i).z > 0.5) {
      vec2 now = movedTo(i, rolled), then = movedTo(i, min(1.0, rolled + 0.004)) - movedTo(i, max(0.0, rolled - 0.004)); float r = turnOf(i).z > 1.5 ? uRoll.y : length(spotOf(i) - turnOf(i).xy) * 6.28318;
      stand = now; walked = r * rolled; moving = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.92, 1.0, h));
      facing = normalize(mix(vec2(0.001, -1.0), then / max(length(then), 0.0001) + vec2(0.0015, 0.0), moving) + vec2(0.0007, 0.0));
    }
  }
  vec3 onField(vec2 p) { return vec3(uField.x + p.x * uField.z - p.y * uField.w, 0.0, uField.y - p.x * uField.w - p.y * uField.z); }
`;

const lighting = /* glsl */ `
  uniform vec3 uSun; uniform vec3 uBeam; uniform vec3 uShade; uniform float uNight; uniform vec3 uHorizon; uniform float uFar;
  // By night the stadium's floodlights are on.
  vec3 lit(vec3 c, vec3 n, float d) {
    vec3 light = uShade * mix(vec3(0.52, 0.55, 0.62), vec3(0.66, 0.70, 0.76), 0.5 + 0.5 * n.y) + uBeam * max(dot(n, uSun), 0.0) * 0.62;
    light = mix(light, vec3(0.98, 1.0, 0.97) * (0.55 + 0.4 * max(n.y, 0.0) + 0.12 * abs(n.x)), uNight);
    return mix(c * light, uHorizon, smoothstep(uFar * 0.32, uFar * 1.25, d));
  }
`;

const bandVertex = /* glsl */ `
  attribute vec3 aPart; attribute vec3 color; varying vec3 vColor; varying vec3 vNormal2; varying float vDist;
  ${march}
  void main() {
    whereNow();
    vec3 p = position, n = normal; float does = aPart.x, side = does < 1.5 ? 1.0 : -1.0;
    if (aPart.y > -0.5 && abs(aPart.y - aWho.y) > 0.5) p = vec3(0.0);
    if (does > 0.5 && does < 2.5) {
      // Long steps on the way, and knees up on the spot while they play.
      float swing = sin(walked * 4.3 + aWho.w) * 0.6 * moving, lift = max(0.0, sin(uTime * 6.2832) * side) * 0.13 * (1.0 - moving), a = swing * side;
      p.y -= 0.88; p.yz = vec2(p.y * cos(a) + p.z * sin(a), p.z * cos(a) - p.y * sin(a)); p.y += 0.88 + lift; p.z += lift * 0.7;
    } else if (does < 0.5 || does > 2.5) p.y += 0.03 * abs(sin(moving > 0.5 ? walked * 4.3 + aWho.w : uTime * 6.2832));
    // Horns go up when a picture is done, and swing from side to side.
    if (does > 2.5 && aWho.y < 2.5 && aPart.y > -1.5) { float a = 0.10 * sin(uTime * 3.1416) * (1.0 - moving); p.x += (p.z) * a; p.y += p.z * 0.22 * (1.0 - moving) * step(aWho.y, 0.5); }
    if (aWho.y > 2.5 && does > 2.5) { float a = 0.5 * sin(uTime * 1.9 + aWho.w) , q = p.y - 1.25; p.x += q * a * 0.55; }
    if (does > 3.5) { float out2 = p.x - 0.26; p.z += sin(out2 * 5.0 - uTime * 7.0 + aWho.w) * 0.13 * out2; p.y -= out2 * out2 * 0.10; }
    if (aPart.z > 0.5) { float t = fract(aWho.w * 7.31); vColor = mix(mix(vec3(0.36, 0.23, 0.16), vec3(0.72, 0.51, 0.38), smoothstep(0.0, 0.55, t)), vec3(0.93, 0.76, 0.64), smoothstep(0.5, 1.0, t)); } else vColor = color;
    p *= uBig;
    // Turns with whoever it belongs to.
    vec3 f = onField(stand + facing) - onField(stand), r = vec3(-f.z, 0.0, f.x), at = onField(stand);
    vec3 world = at + r * -p.x + vec3(0.0, height + p.y, 0.0) + f * p.z;
    vNormal2 = normalize(r * -n.x + vec3(0.0, n.y, 0.0) + f * n.z);
    vec4 mv = modelViewMatrix * vec4(world, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv;
  }
`;
const bandFragment = /* glsl */ `
  ${lighting}
  varying vec3 vColor; varying vec3 vNormal2; varying float vDist;
  void main() { gl_FragColor = vec4(lit(vColor, gl_FrontFacing ? vNormal2 : -vNormal2, vDist), 1.0); }
`;

const shadeVertex = /* glsl */ `
  varying vec2 vAt;
  ${march}
  void main() { whereNow(); vAt = position.xz; vec3 at = onField(stand); gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x + position.x * 0.62 * uBig, at.y + height + 0.06, at.z + position.z * 0.62 * uBig, 1.0); }
`;
const shadeFragment = /* glsl */ `varying vec2 vAt; void main() { gl_FragColor = vec4(0.02, 0.05, 0.03, 0.42 * smoothstep(1.0, 0.2, length(vAt))); }`;

/** A field of 120 by 53 yards, whose lines stay sharp from the stands. */
const fieldVertex = /* glsl */ `attribute vec2 aAt; varying vec2 vAt; varying float vDist; void main() { vAt = aAt; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
const fieldFragment = /* glsl */ `
  ${lighting}
  varying vec2 vAt; varying float vDist;
  // How much of this pixel a line of some width covers, around a distance of zero.
  float mark(float d, float wide) { float w = max(fwidth(d), 0.0001); return clamp((wide * 0.5 - abs(d)) / w + 0.5, 0.0, 1.0) * min(1.0, wide / w + 0.12); }
  void main() {
    vec2 p = vAt, e = vec2(54.864, 24.384) - abs(p);
    float yard = 0.9144, five = 5.0 * yard, goal = 45.72, inside2 = step(0.0, min(e.x, e.y));
    float stripe = step(0.5, fract(p.x / (five * 2.0) + 0.25));
    vec3 c = mix(vec3(0.17, 0.36, 0.20), vec3(0.20, 0.41, 0.23), stripe);
    float ends = step(goal, abs(p.x)) * inside2;
    c = mix(c, vec3(0.10, 0.15, 0.36), ends);
    float near = (fract(p.x / five + 0.5) - 0.5) * five, play = step(abs(p.x), goal + 0.1) * inside2;
    float lines = mark(near, 0.14) * play;
    // Hash marks for every yard, in two rows and along both sides.
    float each = (fract(p.x / yard + 0.5) - 0.5) * yard, row = min(min(abs(abs(p.y) - 8.13), abs(abs(p.y) - 23.6)), 1e3);
    lines = max(lines, mark(each, 0.12) * step(row, 0.33) * play);
    lines = max(lines, mark(abs(p.x) - goal, 0.2) * inside2);
    float edge = min(e.x, e.y);
    lines = max(lines, step(-1.5, edge) * step(edge, 0.0));
    c = mix(c, vec3(0.90, 0.92, 0.90), lines * 0.85);
    gl_FragColor = vec4(lit(c, vec3(0.0, 1.0, 0.0), vDist), smoothstep(-3.2, -2.6, edge));
  }
`;

export function fieldShow(show: Show, center: [number, number], ground: Ground, shared: Record<"uSun" | "uBeam" | "uShade" | "uNight" | "uHorizon" | "uFar" | "uTime", THREE.IUniform>) {
  const group = new THREE.Group(), [e, n] = flatten(center)(show.at), x = e / 2, z = -n / 2, turn = ((90 - show.right) * Math.PI) / 180;
  const field = new THREE.Vector4(x, z, Math.cos(turn), Math.sin(turn)), big = { value: 1 };
  /** The ground under a spot of the field. */
  const up = (u: number, v: number) => ground(x + u * field.z - v * field.w, z - u * field.w - v * field.z);
  const people = show.formations[0].at.map((_, i) => ({ spots: show.formations.map((f) => f.at[i]), who: i % 9 === 4 ? TUBA : i % 6 === 1 ? DRUM : HORN }));
  // The color guard along both ends, and the drum major in front of the stands, who stay where they are.
  const stays = (at: [number, number], who: number) => people.push({ spots: show.formations.map(() => at), who });
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) stays([side * 48.6, -18 + i * 4.5], GUARD);
  stays([0, -26.2], MAJOR);

  const first: number[] = [], last: number[] = [], heights: number[] = [], who: number[] = [];
  people.forEach((p, i) => {
    const at = [0, 1, 2, 3].map((k) => p.spots[k % p.spots.length]);
    first.push(...at[0], ...at[1]); last.push(...at[2], ...at[3]); heights.push(...at.map(([u, v]) => up(u, v)));
    const luck = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    who.push(i, p.who, luck, luck * 6.2832);
  });
  // What each of them does while a picture stands: nothing, a circle, or the line.
  const turns = [0, 1, 2, 3].map((k) => { const f = show.formations[k % show.formations.length], list = new Float32Array(people.length * 3); for (const s of f.spins ?? []) for (const i of s.who) list.set([...s.around, 1], i * 3); for (const [i, from] of f.roll?.who ?? []) list.set([from, 0, 2], i * 3); return list; });
  const roll = show.formations.find((f) => f.roll)?.roll, corners = Array.from({ length: 9 }, (_, i) => new THREE.Vector2(...(roll?.line[Math.min(i, roll.line.length - 1)] ?? [0, 0]))), around = corners.slice(1).reduce((n, p, i) => n + p.distanceTo(corners[i]), 0);
  const instanced = <T extends THREE.InstancedBufferGeometry>(g: T) => {
    for (const [name, list] of [["aFirst", first], ["aLast", last], ["aUp", heights], ["aWho", who]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), 4));
    turns.forEach((list, k) => g.setAttribute(`aTurn${k}`, new THREE.InstancedBufferAttribute(list, 3)));
    g.instanceCount = people.length;
    return g;
  };
  const moves = { uTime: shared.uTime, uBeat: { value: new THREE.Vector4(show.hold, show.march, show.formations.length, 0) }, uField: { value: field }, uBig: big, uLine: { value: corners }, uRoll: { value: new THREE.Vector2(around || 1, roll?.by ?? 0) } };
  const add = (g: THREE.BufferGeometry, m: THREE.ShaderMaterial, order: number) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); };

  const turf = new THREE.BufferGeometry(), spots: number[] = [], on: number[] = [], [LONG, WIDE, NU, NV] = [58, 27.5, 24, 12];
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) for (const [k, l] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
    const u = ((i + k) / NU) * 2 * LONG - LONG, v = ((j + l) / NV) * 2 * WIDE - WIDE;
    spots.push(x + u * field.z - v * field.w, up(u, v) + 0.03, z - u * field.w - v * field.z); on.push(u, v);
  }
  turf.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)).setAttribute("aAt", new THREE.Float32BufferAttribute(on, 2));
  add(turf, new THREE.ShaderMaterial({ vertexShader: fieldVertex, fragmentShader: fieldFragment, uniforms: shared, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }), 7);

  const disc = new THREE.InstancedBufferGeometry(), round = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2);
  disc.index = round.index; disc.setAttribute("position", round.getAttribute("position"));
  add(instanced(disc), new THREE.ShaderMaterial({ vertexShader: shadeVertex, fragmentShader: shadeFragment, uniforms: moves, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 8);
  add(instanced(person()), new THREE.ShaderMaterial({ vertexShader: bandVertex, fragmentShader: bandFragment, uniforms: { ...shared, ...moves }, side: THREE.DoubleSide }), 9);

  return {
    group,
    /** Life size on the field. From the air they are drawn larger, like the cars, so the pictures stay clear. */
    close(real: boolean) { big.value = real ? 1 : 1.9; },
    dispose() { group.removeFromParent(); for (const o of group.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } },
  };
}
