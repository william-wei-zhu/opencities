import * as THREE from "three";
import { GROUND_COLORS, MAP_COLORS } from "./ground-finish.mjs";
import type { SceneData } from "./build.ts";
import { LIGHT, type Look } from "./shaders.ts";

/** A close view needs just a few streets. Test the bounds of each line before
 * unpacking its corners. Long lines can cross the view with both ends outside. */
export function near<T extends number[]>(lines: T[], start: number, reach: number) {
  const box = new Float32Array(lines.length * 4);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let w = Infinity, e = -Infinity, n = Infinity, s = -Infinity;
    for (let j = start; j < line.length; j += 2) {
      w = Math.min(w, line[j]); e = Math.max(e, line[j]);
      n = Math.min(n, -line[j + 1]); s = Math.max(s, -line[j + 1]);
    }
    box[4 * i] = w; box[4 * i + 1] = n; box[4 * i + 2] = e; box[4 * i + 3] = s;
  }
  return (x: number, z: number) => {
    const r = reach + 20, w = (x - r) * 2, e = (x + r) * 2, n = (z - r) * 2, s = (z + r) * 2;
    const here: T[] = [];
    for (let j = 0; j < box.length; j += 4) if (box[j] <= e && box[j + 1] <= s && box[j + 2] >= w && box[j + 3] >= n) here.push(lines[j / 4]);
    return here;
  };
}

/** One set of outlines per material, in the same order on both maps. */
export function byFinish(rows: SceneData["surfaces"]) {
  const grouped = GROUND_COLORS.map(() => [] as number[][]);
  for (const [finish, ...ring] of rows ?? []) grouped[finish]?.push(ring);
  return grouped.flatMap((rings, i) => rings.length ? [{ rings, color: GROUND_COLORS[i], ink: MAP_COLORS[i] }] : []);
}

// The whole map uses up to seven meters per pixel on a phone. Adapt
// sampa.world's water mask: draw just the blocks in view, including
// the land and roads that share the same pixels as the water's edge.
const HALF = 320, MOVE = 64;
type Land = Pick<SceneData, "water" | "islands" | "piers" | "green" | "roads" | "stadiums" | "surfaces">;

function localPaint(data: Land, paths: SceneData["roads"], look: Look, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d", { alpha: false });
  if (!pen) return null;
  const texture = new THREE.CanvasTexture(canvas);
  // The viewer keeps the original color numbers, including the blue
  // that the ground shader uses to pick out water.
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.anisotropy = 2;
  const scale = size / (4 * HALF);
  const layer = (list: number[][], color: string, stroke = false) => {
    const start = stroke ? 1 : 0, around = near(list, start, HALF);
    return (x: number, z: number) => {
      pen.fillStyle = pen.strokeStyle = color;
      for (const line of around(x, z)) {
        pen.beginPath();
        pen.moveTo(line[start], line[start + 1]);
        for (let i = start + 2; i < line.length; i += 2) pen.lineTo(line[i], line[i + 1]);
        if (stroke) { pen.lineWidth = line[0] * 2; pen.stroke(); }
        else pen.fill();
      }
    };
  };
  const layers = [
    layer(data.green, look.green), layer(data.water, LIGHT.water), layer(data.islands, look.green),
    layer(data.piers, look.ground), layer(data.stadiums.map(([, ...r]) => r), "#5f8746"),
    ...byFinish(data.surfaces).map(({ rings, color }) => layer(rings, color)),
    layer(paths, "#b6aa97", true), layer(data.roads, look.road, true),
  ];
  pen.lineJoin = pen.lineCap = "round";
  return {
    texture,
    draw(x: number, z: number) {
      pen.resetTransform();
      pen.fillStyle = look.ground;
      pen.fillRect(0, 0, size, size);
      // Scene outlines are half meters east and north, the viewer faces south on +z.
      pen.setTransform(scale, 0, 0, -scale, size / 2 - 2 * x * scale, size / 2 - 2 * z * scale);
      for (const paint of layers) paint(x, z);
      texture.needsUpdate = true;
    },
  };
}

/** A small moving patch in the same colors as the full map. It stays
 * still until the eye moves a block. Snap to texels so that the shore
 * doesn't crawl across a path as the patch moves. */
export function closeGround(data: Land, paths: SceneData["roads"], look: Look, small: boolean) {
  const size = small ? 768 : 1024, texel = (2 * HALF) / size;
  const area = new THREE.Vector3(0, 0, 1 / (2 * HALF)), focus = new THREE.Vector3(), map = { value: null as THREE.Texture | null };
  let patch: ReturnType<typeof localPaint> | undefined;
  return {
    uniforms: { uLocalMap: map, uLocalArea: { value: area }, uLocalFocus: { value: focus } },
    follow(x: number, z: number, distance: number) {
      focus.set(x, z, patch === null ? 0 : 1 - THREE.MathUtils.smoothstep(distance, 340, 720));
      if (!focus.z || patch === null || (patch && Math.hypot(x - area.x, z - area.y) < MOVE)) return;
      if (!patch) patch = localPaint(data, paths, look, size);
      if (!patch) { focus.z = 0; return; }
      area.x = Math.round(x / texel) * texel;
      area.y = Math.round(z / texel) * texel;
      patch.draw(area.x, area.y);
      map.value = patch.texture;
    },
    dispose() { patch?.texture.dispose(); patch = null; map.value = null; },
  };
}
