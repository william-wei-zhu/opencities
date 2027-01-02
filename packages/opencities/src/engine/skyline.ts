import * as THREE from "three";
import { picture } from "./detail.ts";
import type { Ground } from "./hills.ts";
import { fog } from "./shaders.ts";

/** What stands far behind a city, such as Mount Rainier from Seattle: which mountains can be seen, cut up by direction and distance. builder/skyline.mjs writes it. */
export type Skyline = { /** How far the first step is from the center, straight north, in meters. */ half: number; grows: number; /** How high the city lies over the map's zero, in meters. */ base: number; turns: number; rings: number; /** Meters over the map's zero, direction by direction, and NaN where nobody sees anything. */ up: Float32Array };

/** Reads `skyline.bin`, once it is unpacked. */
export function readSkyline(file: ArrayBuffer): Skyline {
  const head = new DataView(file), all = new Uint8Array(file);
  if (head.getUint16(0, true) !== 1) throw new Error("This version can't read these far mountains.");
  const turns = head.getUint16(2, true), rings = head.getUint16(4, true), up = new Float32Array(turns * rings).fill(NaN), spots: number[] = [];
  let at = 16, before = 0;
  for (let a = 0; a < turns; a++) for (let left = all[at++]; left > 0; left--, at += 2) for (let k = 0; k < all[at + 1]; k++) spots.push(a * rings + all[at] + k);
  spots.forEach((n, i) => { const v = all[at + i] | (all[at + spots.length + i] << 8); before += (v >> 1) ^ -(v & 1); up[n] = before; });
  return { half: head.getFloat32(8, true), grows: head.getFloat32(12, true), base: head.getInt16(6, true), turns, rings, up };
}

/** Everything up to NEAR meters away stays where it is. What is farther moves toward the camera along its own line of sight, so it looks the same but fits into what a camera can draw. */
const NEAR = 28_000, DEEP = 26_000;

const vertex = /* glsl */ `
  attribute vec2 aTurn;
  varying vec3 vPos, vLie; varying vec2 vTurn; varying float vDist;
  void main() {
    vPos = position; vLie = normal; vTurn = aTurn;
    vec3 way = position - cameraPosition; float t = length(way), near = min(t, ${NEAR.toFixed(1)});
    near += ${DEEP.toFixed(1)} * (1. - exp(-max(t - ${NEAR.toFixed(1)}, 0.) / 70000.));
    vec4 mv = viewMatrix * vec4(cameraPosition + way * near / max(t, 1.), 1.);
    vDist = t;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = (backdrop: boolean) => /* glsl */ `
  ${fog}
  uniform sampler2D uColors; uniform float uKnown; uniform vec3 uWild;
  varying vec3 vPos, vLie; varying vec2 vTurn; varying float vDist;
  void main() {
    vec3 c = mix(uWild, texture2D(uColors, vTurn).rgb, uKnown);
    c = mix(c, vec3(.90, .92, .95), uSnow * .75);
    c *= mix(1., clamp(dot(normalize(vLie), uSun) / uSun.y, .4, 1.5), .6 * (1. - uHigh.z * .6)) * uGround;
    ${backdrop ? /* glsl */ `
    // Match the backdrop's haze, including its view depth before the distant mesh is pulled toward the camera.
    gl_FragColor = vec4(haze(c, -(viewMatrix * vec4(vPos, 1.)).z, vPos), 1.);` : /* glsl */ `
    vec3 way = (vPos - cameraPosition) / max(vDist, 1.);
    gl_FragColor = vec4(mix(airAt(way), farHaze(c, vDist, way, vPos), uHigh.y), 1.);`}
  }
`;

/** Draws them. Where the map has a backdrop, meet its heights and low haze instead of the map's own ground. `small` halves the detail for a phone. */
export function buildSkyline({ half, grows, base, turns, rings, up }: Skyline, uniforms: Record<string, THREE.IUniform>, wild: string, ground: Ground, small = false, beyond?: Ground) {
  const skip = small ? 2 : 1, across = turns / skip, last = Math.ceil(rings / skip), position: number[] = [], normal: number[] = [], turn: number[] = [], index: number[] = [], from: number[] = [];
  const high = (a: number, k: number) => {
    // Halving keeps the highest of what it joins, or a summit would lose its tip.
    let top = NaN;
    for (let i = 0; i < skip; i++) for (let j = 0; j < skip; j++) { const v = k * skip + j < rings && k >= 0 ? up[(((a * skip + i) % turns) + turns) % turns * rings + k * skip + j] : NaN; if (!(v <= top) && !Number.isNaN(v)) top = v; }
    return top;
  };
  const tops = new Float32Array(across * last), at = (a: number, k: number) => (k < 0 || k >= last ? NaN : tops[((a + across) % across) * last + k]);
  for (let a = 0; a < across; a++) for (let k = 0; k < last; k++) tops[a * last + k] = high(a, k);
  const made = new Int32Array((across + 1) * last).fill(-1), n = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  const spot = (a: number, k: number, v: number, to: THREE.Vector3) => { const t = (a / across) * 2 * Math.PI, x = Math.sin(t), z = -Math.cos(t), d = (half * grows ** (k * skip)) / Math.max(Math.abs(x), Math.abs(z)); return to.set(x * d, v, z * d); };
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let a = 0; a <= across; a++) for (let k = 0; k < last; k++) {
    const v = at(a, k);
    if (Number.isNaN(v)) continue;
    let rim = false;
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) if (k + j >= 0 && k + j < last && Number.isNaN(at(a + i, k + j))) rim = true;
    const or = (i: number, j: number) => { const w = at(a + i, k + j); return Number.isNaN(w) ? v : w; };
    spot(a, k, v, p);
    // The foot of a hill goes under the ground, so it never hangs in the air.
    if (k === 0) p.y = (beyond ?? ground)(p.x, p.z); else if (rim && v < 12) p.y = Math.min(v, -4);
    made[a * last + k] = position.length / 3;
    position.push(p.x, p.y, p.z);
    e.subVectors(spot(a + 1, k, or(1, 0), q), spot(a - 1, k, or(-1, 0), f)); const side = e.clone();
    e.subVectors(spot(a, k + 1, or(0, 1), q), spot(a, k - 1, or(0, -1), f));
    normal.push(...n.crossVectors(side, e).normalize().multiplyScalar(n.y < 0 ? -1 : 1).toArray());
    turn.push(a / across, Math.min(1, (k * skip) / (rings - 1)));
  }
  for (let a = 0; a < across; a++) {
    from.push(index.length);
    for (let k = 0; k + 1 < last; k++) {
      const [w, x, y, z] = [made[a * last + k], made[a * last + k + 1], made[(a + 1) * last + k], made[(a + 1) * last + k + 1]];
      if (w >= 0 && x >= 0 && y >= 0 && z >= 0) index.push(w, x, y, y, x, z);
    }
  }
  from.push(index.length);
  const g = new THREE.BufferGeometry(), colors = { value: null as THREE.Texture | null }, known = { value: 0 };
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("aTurn", new THREE.Float32BufferAttribute(turn, 2));
  g.setIndex(index);
  const material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment(!!beyond), side: THREE.DoubleSide, uniforms: { ...uniforms, uColors: colors, uKnown: known, uWild: { value: new THREE.Color(wild) } } });
  const mesh = new THREE.Mesh(g, [material]);
  mesh.name = "skyline";
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  g.addGroup(0, index.length, 0);
  let gone = false;
  return {
    mesh, base, triangles: index.length / 3,
    /** Draws only the directions that are in view. */
    aim(camera: THREE.Camera) {
      const eye = camera.position, off = Math.hypot(eye.x, eye.z) / half, way = camera.getWorldDirection(n), one = camera as THREE.PerspectiveCamera;
      g.clearGroups();
      // Someone near the edge of the map sees near mountains in other directions than from its middle.
      const open = one.isPerspectiveCamera && !(camera as THREE.ArrayCamera).isArrayCamera && off < 1 && Math.abs(way.y) < 0.5 ? 1.25 * Math.atan(Math.tan((one.fov * Math.PI) / 360) * Math.max(1, one.aspect)) + Math.asin(off) + 0.05 : Math.PI;
      if (open >= Math.PI) return g.addGroup(0, index.length, 0);
      const mid = (Math.atan2(way.x, -way.z) / (2 * Math.PI)) * across, side = (open / (2 * Math.PI)) * across;
      for (const turned of [-across, 0, across]) {
        const s = from[Math.max(0, Math.floor(mid - side + turned))], t = from[Math.min(across, Math.max(0, Math.ceil(mid + side + turned)))];
        if (t > s) g.addGroup(s, t - s, 0);
      }
    },
    /** Without its picture, a mountain has the plain color of the country. */
    load: (url: string) => picture(url).then((t) => { if (gone) return t.dispose(); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; colors.value = t; known.value = 1; }, () => {}),
    dispose() { gone = true; colors.value?.dispose(); },
  };
}
