import type { Group, Mesh } from "three";

/** Model-local coordinates, including GLB node translations. Pass the player's
 * foot level, Infinity for landing or -Infinity for ground beneath a bridge. */
export type Walk = (x: number, y: number, z: number) => number | undefined;

const cell = (v: number) => Math.floor(v / 12);
const key = (i: number, j: number) => i + j * 256;
const STEP = 0.6; // same as explore/collide.ts
type Face = {
  x: number; y: number; z: number;
  bx: number; bz: number; by: number;
  cx: number; cz: number; cy: number;
  soffit: boolean;
};

/** Mesh names and exceptions belong to the place. A material can include both
 * paving and other objects such as railings. Area is twice the projected face area. */
export type Floors = Record<string, {soffitAbove?: number; minDoubleArea?: number; maxY?: number}>;

/** Index one gltf.scene. No scene graph or source buffers retained. */
export function walkOn(group: Group, floors: Floors, elevated = false): Walk {
  const tiles = new Map<number, Face[]>();
  for (const child of group.children) {
    const name = child.name.replace(/\d{3}$/, "");
    if (!Object.hasOwn(floors, name)) continue;
    const rule = floors[name];
    const { geometry, position } = child as Mesh;
    const p = geometry.getAttribute("position"), ix = geometry.index!;
    for (let k = 0; k < ix.count; k += 3) {
      const a = ix.getX(k), b = ix.getX(k + 1), c = ix.getX(k + 2);
      const x = p.getX(a) + position.x, y = p.getY(a) + position.y, z = p.getZ(a) + position.z;
      const bx = p.getX(b) - p.getX(a), by = p.getY(b) - p.getY(a), bz = p.getZ(b) - p.getZ(a);
      const cx = p.getX(c) - p.getX(a), cy = p.getY(c) - p.getY(a), cz = p.getZ(c) - p.getZ(a);
      const up = bz * cx - bx * cz;
      // A downward slab over the promenade distinguishes a walkable underpass
      // from a solid embankment.
      const soffit = up < 0 && y > (rule.soffitAbove ?? Infinity);
      if (Math.abs(up) < 1e-8 || up < 0 && !soffit) continue;
      if (Math.hypot(by * cz - bz * cy, bx * cy - by * cx) > Math.abs(up)) continue;
      if (up < (rule.minDoubleArea ?? -Infinity) || y > (rule.maxY ?? Infinity)) continue;
      const face = { x, y, z, bx: -cz / up, bz: cx / up, by, cx: bz / up, cz: -bx / up, cy, soffit };
      const right = cell(x + Math.max(0, bx, cx)), bottom = cell(z + Math.max(0, bz, cz));
      for (let i = cell(x + Math.min(0, bx, cx)); i <= right; i++) {
        for (let j = cell(z + Math.min(0, bz, cz)); j <= bottom; j++) {
          const id = key(i, j), list = tiles.get(id);
          if (list) list.push(face);
          else tiles.set(id, [face]);
        }
      }
    }
  }

  return (x, y, z) => {
    const list = tiles.get(key(cell(x), cell(z)));
    if (!list) return;
    let low = -Infinity, high = -Infinity, bottom = Infinity, under = elevated;
    for (const f of list) {
      const dx = x - f.x, dz = z - f.z;
      const b = f.bx * dx + f.bz * dz, c = f.cx * dx + f.cz * dz;
      if (b < -1e-7 || c < -1e-7 || b + c > 1.0000001) continue;
      const level = f.y + f.by * b + f.cy * c;
      if (f.soffit) under = true;
      else {
        if (level <= y + STEP) low = Math.max(low, level);
        high = Math.max(high, level);
        bottom = Math.min(bottom, level);
      }
    }
    if (y === -Infinity && under && !elevated && bottom !== Infinity) return bottom;
    const result = under ? low : high;
    if (result !== -Infinity) return result;
  };
}
