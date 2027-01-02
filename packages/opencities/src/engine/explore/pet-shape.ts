import * as THREE from "three";

/** A joint that a joke moves. */
export type Joint = THREE.Object3D;
/** The skeleton of an animal. The joints have the same names in all of them, such as "Head" or "LeftUpLeg", so one joke could fit any of them. */
export type Rig = {
  /** The whole animal, with its feet at 0. */ root: Joint;
  /** Puts every joint back, before a new pose. */ rest(): void;
  /** Turns a joint around the directions of the animal itself: x to its left, y up, z ahead. */ turn(name: string, x: number, y?: number, z?: number): void;
  /** Turns the whole animal around a spot in it, `high` meters over the ground and `side` meters to its left. */ tip(x: number, y: number, z: number, high: number, side?: number): void;
  /** The middle of the animal now, also when it lies on its side. Use it at once, because the next call changes it. */ middle(): THREE.Vector3;
};
type Said = { nodes: { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[]; scenes: { nodes: number[] }[]; skins: { joints: number[]; inverseBindMatrices: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; count: number; min?: number[]; max?: number[] }[]; bufferViews: { byteOffset: number; byteLength: number }[]; images: { bufferView: number; mimeType: string }[] };
export type PetFile = { said: Said; geometry: THREE.BufferGeometry; inverses: THREE.Matrix4[]; picture: Blob; map: THREE.Texture; low: number; high: number };

/** Reads an animal's file, a GLB that `site/scripts/art/pets.mjs` wrote. It only knows that one way to write them, so nobody has to load a reader for all of them. */
export function petIn(file: ArrayBuffer): PetFile {
  const long = new DataView(file).getUint32(12, true), said = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, long))) as Said, start = 28 + long, { attributes, indices } = said.meshes[0].primitives[0], geometry = new THREE.BufferGeometry();
  const at = (i: number) => { const v = said.bufferViews[said.accessors[i].bufferView]; return [start + v.byteOffset, said.accessors[i].count] as const; }, whole = (i: number) => said.accessors[i];
  const [p, n] = at(attributes.POSITION), [normal] = at(attributes.NORMAL), [uv] = at(attributes.TEXCOORD_0), [joint] = at(attributes.JOINTS_0), [weight] = at(attributes.WEIGHTS_0), [index, points] = at(indices), [inverse, joints] = at(said.skins[0].inverseBindMatrices);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(file, p, n * 3), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(file, normal, n * 4), 4, true));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(file, uv, n * 2), 2, true));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(file, joint, n * 4), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(file, weight, n * 4), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(file, index, points), 1));
  // Nothing of a joke goes farther than this.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4);
  const all = new Float32Array(file, inverse, joints * 16), v = said.bufferViews[said.images[0].bufferView], map = new THREE.Texture(), { min, max } = whole(attributes.POSITION);
  map.flipY = false; map.anisotropy = 4;
  return { said, geometry, inverses: Array.from({ length: joints }, (_, i) => new THREE.Matrix4().fromArray(all, i * 16)), picture: new Blob([new Uint8Array(file, start + v.byteOffset, v.byteLength)], { type: said.images[0].mimeType }), map, low: min![1], high: max![1] - min![1] };
}

/** Loads an animal, with its picture. */
export async function petFrom(url: string): Promise<PetFile> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  const file = petIn(await r.arrayBuffer());
  file.map.image = await createImageBitmap(file.picture, { colorSpaceConversion: "none" }); file.map.needsUpdate = true;
  return file;
}
/** Gives the graphics card its room back. */
export const petGone = ({ geometry, map }: PetFile) => { geometry.dispose(); map.dispose(); (map.image as ImageBitmap | undefined)?.close?.(); };

/** How they are lit, like the posts and benches around them, see posts.ts. */
const paint = (uniforms: Record<string, THREE.IUniform>, map: THREE.Texture) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uMap: { value: map } }, vertexShader: /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec2 vAt; varying vec3 vOut; varying float vDist;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vAt = uv; vOut = normalize(mat3(modelMatrix) * objectNormal); vDist = -mv.z; gl_Position = projectionMatrix * mv;
  }`, fragmentShader: /* glsl */ `
  uniform sampler2D uMap; uniform vec3 uSun, uBeam, uShade, uHorizon; uniform float uStorm, uFar, uNight;
  varying vec2 vAt; varying vec3 vOut; varying float vDist;
  void main() {
    // After dark they get the same warm light as people, see lamp.ts, so nobody misses a joke.
    vec3 n = normalize(vOut), lamps = uNight * mix(vec3(0.45, 0.32, 0.2), vec3(0.3, 0.24, 0.12), 0.5 + 0.5 * n.y);
    vec3 c = texture2D(uMap, vAt).rgb * (uShade * (0.86 + 0.12 * n.y) + lamps + uBeam * 0.32 * max(dot(n, uSun), 0.0) * (1.0 - uStorm * 0.75));
    gl_FragColor = vec4(mix(c, uHorizon, smoothstep(uFar * 0.32, uFar * 1.25, vDist)), 1.0);
  }` });

/** One animal from its file, `high` meters tall with its feet on the ground, ready for a joke. */
export function petOf(file: PetFile, uniforms: Record<string, THREE.IUniform>, high: number) {
  const { said, geometry, inverses, low } = file, material = paint(uniforms, file.map), mesh = new THREE.SkinnedMesh(geometry, material), root = new THREE.Bone(), own = new THREE.Group(), k = high / file.high;
  const joints = said.nodes.map(({ name = "", translation: t, rotation: r, scale: s }) => { const o = new THREE.Bone(); o.name = name; if (t) o.position.fromArray(t); if (r) o.quaternion.fromArray(r as [number, number, number, number]); if (s) o.scale.fromArray(s); return o; });
  said.nodes.forEach(({ children = [] }, i) => { for (const c of children) joints[i].add(joints[c]); }); for (const i of said.scenes[0].nodes) own.add(joints[i]);
  own.scale.setScalar(k); own.position.y = -low * k; root.add(own); mesh.add(root); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(said.skins[0].joints.map((i) => joints[i]), inverses), new THREE.Matrix4());
  // How each joint was made, and which way the one above it looks.
  const made = new Map(mesh.skeleton.bones.map((o) => [o.name, { o, was: o.quaternion.clone(), up: o.parent!.getWorldQuaternion(new THREE.Quaternion()) }])), turned = new THREE.Quaternion(), back = new THREE.Quaternion(), angle = new THREE.Euler(), spot = new THREE.Vector3();
  const parts: Rig = {
    root,
    rest() { for (const { o, was } of made.values()) o.quaternion.copy(was); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1); },
    turn(name, x, y = 0, z = 0) { const m = made.get(name); if (m) m.o.quaternion.premultiply(back.copy(m.up).invert().multiply(turned.setFromEuler(angle.set(x, y, z))).multiply(m.up)); },
    tip(x, y, z, high, side = 0) { root.rotation.set(x, y, z); root.position.add(spot.set(side, high, 0)).sub(spot.applyEuler(root.rotation)); },
    middle: () => spot.set(0, high / 2, 0).applyEuler(root.rotation).add(root.position),
  };
  return { mesh, parts, dispose() { mesh.removeFromParent(); mesh.skeleton.dispose(); material.dispose(); } };
}
