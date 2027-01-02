import type * as THREE from "three";
import type { Ground } from "../hills.ts";
import { verandas, type Pavement } from "../verandas.ts";
import { streetVerges, type VergeItem } from "../street-verges.ts";
import type { Post } from "./things.ts";

export type PorchTile = { fronts: number[][]; verge: VergeItem[] };
export type Porches = { tiles: string[]; load: (key: string) => Promise<PorchTile> };

// A small moving window around the walker. North is negative Z in three.js.
// A late response from a previous street cannot put its houses on this street.
export function residential(source: Porches, scene: THREE.Scene, ground: Ground,
  uniforms: THREE.ShaderMaterial["uniforms"], paving: Pavement, small: boolean, obstacles: (posts: Post[]) => void) {
  const available = new Set(source.tiles);
  const tiles = new Map<string, { data?: PorchTile }>();
  const houses = verandas(scene,ground,uniforms,paving,small);
  const verge = streetVerges(scene,ground,uniforms,paving,small);
  let cx=Infinity, cz=Infinity, dirty=true, visible=false;
  const cell = (v:number) => Math.floor(v/1024);
  function request(x:number,z:number) {
    const keep = new Set<string>();
    for (let i=cell(x-134); i<=cell(x+134); i++) for (let j=cell(-z-134); j<=cell(-z+134); j++) {
      const key=i+"_"+j;
      if (!available.has(key)) continue;
      keep.add(key);
      if (tiles.has(key)) continue;
      const slot: { data?: PorchTile } = {};
      tiles.set(key, slot);
      void source.load(key).then(data => {
        if (tiles.get(key) !== slot) return;
        slot.data=data;
        dirty=true;
      }).catch(() => { /* Optional scenery. Retry when the visitor returns. */ });
    }
    for (const key of tiles.keys()) if (!keep.has(key)) tiles.delete(key);
  }
  return {
    follow(x:number,z:number,show:boolean) {
      if (!show && !visible) return;
      if (show && visible && !dirty && Math.hypot(x-cx,z-cz)<12) return;
      visible=show;
      cx=x; cz=z; dirty=false;
      const fronts:number[][]=[], items:VergeItem[]=[], posts:Post[]=[];
      if (show) {
        request(x,z);
        const d = (r:number[]) => (r[0]-x)**2 + (r[1]+z)**2;
        for (const {data} of tiles.values()) if(data) {
          for(const r of data.fronts) if(d(r)<76**2) fronts.push(r);
          for(const r of data.verge) if(d(r)<100**2) items.push(r);
        }
        fronts.sort((a,b)=>d(a)-d(b));
        items.sort((a,b)=>d(a)-d(b));
      }
      houses.follow(fronts,posts);
      verge.follow(items,posts);
      obstacles(posts);
    },
    shade(renderer:THREE.WebGLRenderer) {
      if (Number.isFinite(cx)) houses.shade(renderer,cx,cz);
    },
    dispose() {
      tiles.clear();
      obstacles([]);
      houses.dispose();
      verge.dispose();
    }
  };
}
