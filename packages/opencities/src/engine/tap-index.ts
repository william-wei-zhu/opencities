import * as THREE from "three";
import type { Ground } from "./hills.ts";
import { type Solid, solidsOf } from "./pick.ts";
import { listed, type Rows } from "./squares.ts";

/** Keep four numbers per outline, not a second city of walls. A detailed building
 * replaces its square's parts array, so its old bounds can go with that array. */
export function tapIndex(ground: Ground) {
  const bounds = new WeakMap<Rows["b"] | Rows["p"], Float32Array>();
  const models = new WeakMap<NonNullable<Rows["m"]>, { named: Solid[]; walls: Solid[] }>();
  function boxes(rows: Rows["b"] | Rows["p"], start: number) {
    const known = bounds.get(rows);
    if (known && known.length === rows.length * 4) return known;
    const out = new Float32Array(rows.length * 4);
    rows.forEach((row, i) => {
      let west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
      for (let j = start; j < row.length; j += 2) {
        const x = (row[j] as number) / 2, z = -(row[j + 1] as number) / 2;
        west = Math.min(west, x); east = Math.max(east, x);
        north = Math.min(north, z); south = Math.max(south, z);
      }
      out.set([west, north, east, south], i * 4);
    });
    bounds.set(rows, out);
    return out;
  }
  function prepare({ b, p, t, m }: Rows) {
    const flat = boxes(b, 3), parts = boxes(p, 10), roofs = boxes(t, 10);
    // Models need their own triangles, gates and house ids, not their outline alone.
    if (m && !models.has(m)) {
      const list = m.map(([, model]) => model);
      const named = solidsOf({ buildings: [], models: list }, ground);
      // Only models with a different collision shape can add an obstruction.
      const others = list.filter((model) => !model.site && (!model.id || model.hollow));
      models.set(m, { named, walls: solidsOf({ buildings: [], models: others }, ground, true) });
    }
    return { flat, parts, roofs, shapes: m && models.get(m) };
  }
  function along(rows: Rows, ray: THREE.Ray, all = false) {
    const { flat, parts, roofs, shapes } = prepare(rows);
    const box = new THREE.Box3();
    box.min.y = -Infinity; box.max.y = Infinity;
    const hit = (bounds: Float32Array, i: number) => {
      box.min.x = bounds[i * 4]; box.min.z = bounds[i * 4 + 1];
      box.max.x = bounds[i * 4 + 2]; box.max.z = bounds[i * 4 + 3];
      return ray.intersectsBox(box);
    };
    const b = rows.b.filter((r, i) => (all || r[1]) && hit(flat, i));
    const t = rows.t.filter((r, i) => (all || r[9]) && hit(roofs, i));
    const p = rows.p.filter((r, i) => (all || r[9]) && hit(parts, i));
    const out = solidsOf(listed({ b, t, p }), ground, all);
    if (shapes) {
      for (const s of shapes.named) if (ray.intersectsBox(s.box)) out.push(s);
      if (all) for (const s of shapes.walls) if (ray.intersectsBox(s.box)) out.push(s);
    }
    return out;
  }
  return { prepare, along };
}
