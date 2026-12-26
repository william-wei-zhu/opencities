import * as THREE from "three";
import { aside } from "./aside.ts";
import type { Ground } from "./hills.ts";
import { sceneryStream, type Scenery } from "./scenery.ts";
import { treeVariation } from "./scenery-format.mjs";
import { treeFragment, treeShadowVertex, treeVertex } from "./shaders.ts";
export type { Scenery } from "./scenery.ts";

/** Where a place's photos and trees are, and half the width of each photo in meters. Null means the place has no photos. */
export type Extras = { /** Pines and firs instead of trees with round crowns. */ conifers?: boolean; /** A high, spreading crown with a visible fork. */ broadleaf?: boolean; /** Traffic drives on the left. */ left?: boolean; /** Tiny photos to show first, which opencities.dev makes for each place. */ first?: boolean; base: string; photos: [near: number, mid: number, far: number] | null; /** The middle of the near and the mid photo, in meters east and north of the center. */ spots?: { near?: [east: number, north: number]; mid?: [east: number, north: number] }; /** Where people look from on a map too wide for a phone to plant all of, as east and south. Without any, that is the center. */ focus?: [east: number, south: number][]; scenery?: Scenery };
/** How far around the center shadows also fall on other buildings, in meters. */
const SHADED = 1750;
/** The same for the wider map that hilly cities use. */
const WIDE = 6300;
const LOCAL = 1100;
const CELL = 800;

type Uniforms = Record<string, THREE.IUniform>;
type Cell = { middle: THREE.Vector3; near: THREE.Mesh; far: THREE.Mesh; shadow: THREE.Mesh; /** How much of a simple tree is leaves. */ crown: number };

/** A ball pushed in and out, so a crown isn't round. */
function lump(detail: number, seed: number) {
  const g = detail ? new THREE.IcosahedronGeometry(1, detail) : new THREE.DodecahedronGeometry(1, 0), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (detail) v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 5 + seed) * Math.sin(v.y * 4 + seed * 2) + 0.1 * Math.sin(v.z * 7 + seed * 3));
    else v.multiplyScalar(0.97 + 0.11 * Math.sin(v.x * 7.1 + v.y * 13.9 + v.z * 8.2 + seed * 0.63));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** The spreading crowns of large city trees. Adapted from the branches
 * and layered foliage of sampa.world's RegisteredCrowns. Heights are
 * fractions of a tree, widths are fractions of its crown radius. */
function broadCrown(fine: boolean, add: (g: THREE.BufferGeometry, leaf: number) => void) {
  if (!fine) {
    add(lump(1, 2).scale(0.409, 0.254, 0.382).translate(0, 0.735, 0), 1);
    // The simple tree also casts the close one's shadow. Join that
    // shadow to its foot, even when the sun is low.
    add(new THREE.CylinderGeometry(0.012, 0.028, 0.66, 3, 1, true).translate(0, 0.32, 0), 0);
    return;
  }
  const up = new THREE.Vector3(0, 1, 0);
  const branch = (from: THREE.Vector3, to: THREE.Vector3, radius: number, sides: number) => {
    const axis = to.clone().sub(from), center = from.clone().lerp(to, 0.5);
    const g = new THREE.CylinderGeometry(radius * 0.43, radius, axis.length(), sides, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    add(g.translate(center.x, center.y, center.z), 0);
  };
  const fork = (y: number) => new THREE.Vector3(0.024 * y, y, -0.017 * y);
  branch(new THREE.Vector3(0, -0.013, 0), new THREE.Vector3(0.019, 0.78, -0.013), 0.028, 6);
  const layers = [
    [0, 0.77, 0, 0.55, 0.205, 0.48], [0.41, 0.74, 0.26, 0.48, 0.17, 0.43],
    [-0.43, 0.69, 0.12, 0.45, 0.17, 0.44], [0.23, 0.68, -0.44, 0.44, 0.18, 0.45],
    [-0.10, 0.87, -0.14, 0.43, 0.13, 0.37], [-0.44, 0.82, -0.29, 0.32, 0.14, 0.32],
    [0.47, 0.85, -0.08, 0.31, 0.13, 0.35], [0.12, 0.79, 0.53, 0.37, 0.14, 0.34],
    [-0.26, 0.62, 0.41, 0.35, 0.13, 0.39], [-0.58, 0.68, -0.21, 0.34, 0.13, 0.29],
    [0.04, 0.61, -0.13, 0.39, 0.14, 0.45], [0.55, 0.64, -0.34, 0.28, 0.13, 0.29],
  ];
  const width = 0.49;
  for (const [i, [x, y, z, rx, ry, rz]] of layers.entries()) {
    if (i === 1 || i === 2 || i === 3 || i === 5 || i === 7 || i === 8)
      branch(fork(0.28 + (i * 0.073) % 0.19), new THREE.Vector3(x * width * 0.88, y * 0.92, z * width * 0.88), 0.013, 4);
    // Save corners in the two lobes where branches meet the trunk.
    const g = i === 0 || i === 10 ? new THREE.IcosahedronGeometry(1, 0) : lump(0, i + 1);
    g.scale(rx * width, ry, rz * width).rotateY(i * 1.67).translate(x * width, y, z * width);
    add(g, 1);
  }
}

/** A tree one meter tall. `aLeaf` is 1 on leaves and 0 on the trunk. Normals point out of the whole crown, which lights it softly. A simple tree ends with a plain trunk, visible in a headset and under high, spreading crowns. */
export function treeGeometry(fine: boolean, conifer = false, broadleaf = false) {
  const position: number[] = [], normal: number[] = [], leaf: number[] = [], n = new THREE.Vector3();
  const add = (g: THREE.BufferGeometry, isLeaf: number) => {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, own = flat.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      n.set(p.getX(i), (p.getY(i) - (broadleaf ? 0.68 : 0.55)) * 1.1, p.getZ(i)).normalize();
      if (broadleaf && !isLeaf) n.fromBufferAttribute(own, i);
      if (isLeaf) n.multiplyScalar(0.65).add(new THREE.Vector3(own.getX(i), own.getY(i), own.getZ(i)).multiplyScalar(0.35)).normalize();
      normal.push(n.x, n.y, n.z);
      leaf.push(isLeaf);
    }
  };
  if (conifer) {
    // Tiers of branches that narrow to a point, each a little out of round.
    if (fine) add(new THREE.CylinderGeometry(0.008, 0.02, 0.4, 5, 1, true).translate(0, 0.2, 0), 0);
    const tiers = fine ? 6 : 2;
    for (let i = 0; i < tiers; i++) {
      const low = 0.14 + (0.66 * i) / tiers, high = Math.min(1, low + (fine ? 0.32 : 0.62)), g = new THREE.ConeGeometry(0.17 * (1 - (0.78 * i) / tiers), high - low, fine ? 9 : 6, 1, true).rotateY(i * 1.3).translate(0, (low + high) / 2, 0), p = g.attributes.position;
      if (fine) for (let k = 0; k < p.count; k++) if (p.getY(k) < low + 0.01) { const w = 0.82 + 0.3 * Math.abs(Math.sin(Math.atan2(p.getZ(k), p.getX(k)) * 2.5 + i)); p.setXYZ(k, p.getX(k) * w, low - 0.03 * w, p.getZ(k) * w); }
      add(g, 1);
    }
  } else if (broadleaf) broadCrown(fine, add);
  else if (fine) {
    add(new THREE.CylinderGeometry(0.014, 0.028, 0.45, 5, 1, true).translate(0, 0.22, 0), 0);
    for (const [x, y, z, r, k] of [[0, 0.74, 0, 0.25, 1], [0.17, 0.58, 0.06, 0.21, 2], [-0.15, 0.6, 0.11, 0.21, 3], [0.02, 0.56, -0.18, 0.2, 4], [-0.08, 0.46, -0.04, 0.2, 5], [0.08, 0.47, 0.17, 0.17, 6]]) add(lump(1, k).scale(r, r * 0.92, r).translate(x, y, z), 1);
  } else add(lump(1, 2).scale(0.33, 0.37, 0.33).translate(0, 0.62, 0), 1);
  if (!fine && !broadleaf) add(new THREE.CylinderGeometry(0.014, 0.028, 0.45, 3, 1, true).translate(0, 0.22, 0), 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("aLeaf", new THREE.Float32BufferAttribute(leaf, 1));
  return g;
}

/** How many corners of a tree are leaves. */
export const leavesOf = (g: THREE.BufferGeometry) => (g.attributes.aLeaf.array as Float32Array).reduce((n, leaf) => n + leaf, 0);

/** Index the rows before allocating graphics buffers. East and north
 * are signed 16-bit half meters, so the cell numbers also fit in 16 bits.
 * The original row number determines a tree's color and trunk radius. */
export function treeGroups(list: Int16Array, focus?: [number, number][]) {
  const groups = new Map<number, { cx: number; cz: number; rows: number[] }>();
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i] / 2, z = -list[i + 1] / 2;
    if (focus && focus.every(([a, b]) => (x - a) ** 2 + (z - b) ** 2 > 4500 ** 2)) continue;
    const east = Math.floor(x / CELL), south = Math.floor(z / CELL), key = (east << 16) | (south & 65535);
    let group = groups.get(key);
    if (!group) {
      group = { cx: (east + 0.5) * CELL, cz: (south + 0.5) * CELL, rows: [] };
      groups.set(key, group);
    }
    group.rows.push(i);
  }
  return [...groups.values()];
}

/** Loads a photo, unpacked away from the page's own work where the browser can. */
export async function picture(url: string): Promise<THREE.Texture> {
  if (!UNPACKS()) return new THREE.TextureLoader().loadAsync(url);
  const t = new THREE.Texture<ImageBitmap>(await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }).loadAsync(url));
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** Photos, trees and shadows between buildings. The plain city shows first, and this fades in when it arrives. */
/** Whether pictures can be unpacked away from the page's own work, right side up. Older versions of Safari and Firefox can't turn them. */
const UNPACKS = () => {
  const agent = navigator.userAgent, safari = /^((?!chrome|android).)*safari/i.test(agent) ? Number(/Version\/(\d+)/.exec(agent)?.[1] ?? 0) : Infinity, firefox = Number(/Firefox\/(\d+)/.exec(agent)?.[1] ?? Infinity);
  return typeof createImageBitmap === "function" && safari >= 17 && firefox >= 98;
};

export function buildDetail({ base, photos, spots, focus = [[0, 0]], conifers, broadleaf, allTrees, first, scenery, town = 1 }: Extras & { town?: number; allTrees?: boolean }, scene: THREE.Scene, blocks: () => THREE.BufferGeometry[], light: Uniforms, ground: Ground, hilly: boolean, shadowOf: (vertexShader: string, geometry: THREE.BufferGeometry) => THREE.Mesh) {
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  blank.needsUpdate = true;
  const small = matchMedia("(pointer: coarse)").matches || innerWidth < 700;
  const ready = { value: 0 }, shaded = { value: 0 }, trees = { value: 0 };
  const uniforms: Uniforms = { uPhotoNear: { value: blank }, uPhotoMid: { value: blank }, uPhotoFar: { value: blank }, uPhoto: ready, uTown: { value: town }, uWidth: { value: new THREE.Vector3(...(photos ?? [1, 2, 3])) }, uNearAt: { value: new THREE.Vector2(...(spots?.near ?? [0, 0])) }, uMidAt: { value: new THREE.Vector2(...(spots?.mid ?? [0, 0])) }, uSunMap: { value: blank }, uSunView: { value: new THREE.Matrix4() }, uShaded: shaded, ...(hilly && { uWideMap: { value: blank }, uWideView: { value: new THREE.Matrix4() } }) };
  const defines: Record<string, number> = hilly ? { PHOTO: 1, HILLS: 1 } : { PHOTO: 1 };
  const owned: { dispose: () => void }[] = [blank], cells = new Set<Cell>();
  let loaded = false, grown = false, gone = false, planted: Int16Array | null = null;

  const maps = new Map<string, THREE.WebGLRenderTarget>();
  const focusLight = new THREE.Vector3();
  let drawer: THREE.WebGLRenderer | null = null;
  /** Draw only the buildings the sun can see in this part of the city. */
  const castShadows = (renderer: THREE.WebGLRenderer, reach: number, mapName: string, viewName: string, focus = new THREE.Vector3()) => {
    const size = Math.min(small ? 2048 : 4096, renderer.capabilities.maxTextureSize), back = reach * 2;
    const target = maps.get(mapName) ?? new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
    const camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 10, back * 2), only = new THREE.Scene();
    camera.position.copy(light.uSun.value).multiplyScalar(back).add(focus);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    const view = uniforms[viewName].value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(view);
    const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const g of blocks()) {
      if (g.boundingBox && !frustum.intersectsBox(g.boundingBox)) continue;
      const m = new THREE.Mesh(g, plain);
      m.frustumCulled = false;
      only.add(m);
    }
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    aside(renderer, () => renderer.render(only, camera));
    renderer.setRenderTarget(before);
    plain.dispose();
    uniforms[mapName].value = target.depthTexture;
    shaded.value = 1;
    if (!maps.has(mapName)) { maps.set(mapName, target); owned.push(target); }
  };

  /** Which photos are the sharp ones by now, so a small one that comes late never takes their place. */
  const sharp = new Set<string>();
  const photosFrom = (renderer: THREE.WebGLRenderer, tiny = false) => (photos ? (["far", "mid", "near"] as const) : []).map(async (name) => {
    const t = await picture(`${base}/${name}${tiny ? "-first" : small ? "-small" : ""}.webp`), own = `uPhoto${name[0].toUpperCase()}${name.slice(1)}`, before = uniforms[own].value;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (gone || (tiny && sharp.has(name))) return t.dispose();
    if (!tiny) sharp.add(name);
    renderer.initTexture(t);
    // The graphics chip has it now, and the unpacked picture is large.
    if (typeof ImageBitmap === "function" && t.image instanceof ImageBitmap) t.image.close();
    if (before !== blank) before.dispose();
    owned.push(t);
    uniforms[own].value = t;
  });

  const shade = () => {
    if (!drawer || gone) return;
    castShadows(drawer, hilly ? LOCAL : SHADED, "uSunMap", "uSunView", focusLight);
    if (hilly) castShadows(drawer, WIDE, "uWideMap", "uWideView");
  };

  let brush: { shapes: THREE.BufferGeometry[]; crown: number; material: THREE.ShaderMaterial } | undefined;
  const plant = (list: Int16Array, groups = treeGroups(list)) => {
    const own: Cell[] = [];
    if (!brush) {
      const shapes = [treeGeometry(true, conifers, broadleaf), treeGeometry(false, conifers, broadleaf)];
      brush = { shapes, crown: leavesOf(shapes[1]), material: new THREE.ShaderMaterial({ defines: broadleaf ? { ...defines, BROADLEAF: 1 } : defines, vertexShader: treeVertex, fragmentShader: treeFragment, uniforms: { ...light, ...uniforms, uGrown: trees } }) };
      owned.push(brush.material, ...brush.shapes);
    }
    const { shapes, crown, material } = brush;
    for (const { cx, cz, rows } of groups) {
      const numbers = new Float32Array(rows.length * 4), under = new Float32Array(rows.length * 3), middle = ground(cx, cz);
      for (let i = 0; i < rows.length; i++) {
        const k = rows[i], x = list[k] / 2, z = -list[k + 1] / 2;
        numbers[4 * i] = x;
        numbers[4 * i + 1] = z;
        numbers[4 * i + 2] = list[k + 2] / 10;
        numbers[4 * i + 3] = scenery ? treeVariation(list[k], list[k + 1]) : (k * 0.137) % 1;
        if (hilly) {
          under[3 * i] = ground(x, z);
          under[3 * i + 1] = (ground(x + 8, z) - ground(x - 8, z)) / 16;
          under[3 * i + 2] = (ground(x, z + 8) - ground(x, z - 8)) / 16;
        }
      }
      const spots = new THREE.InstancedBufferAttribute(numbers, 4), feet = new THREE.InstancedBufferAttribute(under, 3);
      const [near, far] = shapes.map((shape) => {
        const g = new THREE.InstancedBufferGeometry();
        for (const name of ["position", "normal", "aLeaf"]) g.setAttribute(name, scenery ? shape.attributes[name].clone() : shape.attributes[name]);
        g.setAttribute("aTree", spots);
        g.setAttribute("aGround", feet);
        g.instanceCount = rows.length;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, middle + 10, cz), CELL * (hilly ? 0.85 : 0.75));
        const m = new THREE.Mesh(g, material);
        m.renderOrder = 11;
        scene.add(m);
        return m;
      });
      if (!broadleaf) far.geometry.setDrawRange(0, crown);
      const shadow = shadowOf(treeShadowVertex, far.geometry);
      if (broadleaf) (shadow.material as THREE.ShaderMaterial).defines.BROADLEAF = 1;
      if (!grown) near.visible = far.visible = shadow.visible = false;
      const cell = { middle: new THREE.Vector3(cx, middle + 10, cz), near, far, shadow, crown };
      own.push(cell);
      cells.add(cell);
    }
    return () => {
      for (const c of own) {
        cells.delete(c);
        scene.remove(c.near, c.far, c.shadow);
        c.near.geometry.dispose();
        c.far.geometry.dispose();
        for (const material of [c.shadow.material].flat()) material.dispose();
      }
    };
  };

  const photoNames = ["uPhotoNear", "uPhotoMid", "uPhotoFar"];
  const streaming = scenery ? sceneryStream(base, scenery, photos, small, (rows) => { grown = true; return plant(rows); }, (band, texture) => {
    uniforms[photoNames[band]].value = texture ?? blank;
    loaded = photoNames.every((name) => uniforms[name].value !== blank);
  }) : null;
  if (streaming?.tiled) {
    defines.STREAMED_SCENERY = 1;
    Object.assign(uniforms, streaming.uniforms);
  }

  return {
    uniforms,
    defines,
    small,
    trees: () => streaming ? streaming.trees() : planted,
    sceneryStatus: () => streaming?.status() ?? { active: [], pending: [], failed: [], bytes: 0 },
    retryScenery: () => streaming?.retry(),
    treesReady: (x: number, z: number) => streaming?.treesReady(x, z) ?? true,
    treesFailed: (x: number, z: number) => streaming?.treesFailed(x, z) ?? false,
    cancelTreesPrep: () => streaming?.cancelTreesPrep(),
    shade,
    load(renderer: THREE.WebGLRenderer, done: () => void) {
      drawer = renderer;
      shade();
      if (streaming) { streaming.start(done); return; }
      const forest = fetch(`${base}/trees.bin`).then((r) => { if (!r.ok) throw new Error(`Trees: ${r.status}`); return r.arrayBuffer(); });
      const grow = async (source: ArrayBuffer) => {
        if (gone) return;
        // Sample the ground under each tree and around its roots. Split large
        // forests into batches so the phone can respond between cells.
        const list = new Int16Array(source), groups = treeGroups(list, small && !allTrees ? focus : undefined);
        for (let start = 0; start < groups.length;) {
          let end = start, count = 0;
          while (end < groups.length && count < 20000) count += groups[end++].rows.length;
          plant(list, groups.slice(start, end));
          start = end;
          if (start < groups.length) await new Promise<void>((r) => setTimeout(r, 0));
          if (gone) return;
        }
        planted = list;
        grown = true;
        done();
      };
      // Without these the plain city stays.
      forest.then(grow).catch(() => {});
      if (!photos) return;
      // Small photos show within moments, and turn sharp when the full ones arrive.
      const seen = () => { if (gone) return; loaded = true; done(); };
      if (first) Promise.all(photosFrom(renderer, true)).then(seen, () => {});
      Promise.all(photosFrom(renderer)).then(seen, () => {});
    },
    /** Gets the photos again after the graphics chip lost them. */
    again(renderer: THREE.WebGLRenderer, done: () => void) {
      if (streaming) { streaming.restore(); done(); }
      else if (loaded) void Promise.all(photosFrom(renderer)).then(done, () => {});
    },
    settle(step: number) {
      if (photos && loaded) ready.value += (1 - ready.value) * step;
      if (grown) trees.value += (1 - trees.value) * step;
    },
    /** `worn` is for a headset, which draws everything twice: trees turn simple closer by, because they are most of what a street draws. */
    follow(eye: THREE.Vector3, target = eye, distance = 0, worn = 0, local = false) {
      const [full, most, shade] = worn ? [180, worn * 0.6, 450] : small ? [700, 3000, 1500] : [1300, 5200, 3000];
      streaming?.follow(eye, target, distance);
      // At walking height the wide shadow map cannot tell a pavement
      // from a low roof above it. Move the sharper map with the neighborhood,
      // only after a long walk. The wider one stays put across the whole city.
      if (local && hilly && distance < LOCAL && drawer && !gone && Math.hypot(target.x - focusLight.x, target.z - focusLight.z) > LOCAL / 2) {
        focusLight.set(Math.round(target.x / 200) * 200, 0, Math.round(target.z / 200) * 200);
        castShadows(drawer, LOCAL, "uSunMap", "uSunView", focusLight);
      }
      if (!grown) return;
      for (const c of cells) {
        const away = eye.distanceTo(c.middle), close = away < full;
        c.far.geometry.setDrawRange(0, worn || broadleaf ? Infinity : c.crown);
        c.near.visible = close;
        c.far.visible = !close && away < most;
        c.shadow.visible = away < shade;
      }
    },
    dispose() {
      gone = true;
      streaming?.dispose();
      for (const o of owned) o.dispose();
    },
  };
}
