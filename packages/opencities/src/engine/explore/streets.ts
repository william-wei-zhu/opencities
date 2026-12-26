import * as THREE from "three";
import { pairs } from "../facades.ts";
import type { Ground } from "../hills.ts";
import { streetFragment, streetVertex } from "../shaders.ts";

type Road = [width: number, ...line: number[]];
type Walk = [finish: number, ...road: Road];
export type Skin = { defines: Record<string, number>; uniforms: Record<string, THREE.IUniform> };
/** How far streets are drawn in detail, how far someone walks before they are drawn again, and how long each piece is. */
const REACH = 280, AGAIN = 70, STEP = 3;

function crossings(roads: Road[], green: number[][]) {
  // Where three or more arms meet is a crossing. A street that only changes its name isn't.
  const arms = new Map<string, { n: number; half: number }>(), key = (x: number, y: number) => `${x},${y}`;
  for (const [w, ...l] of roads) for (let i = 0; i < l.length; i += 2) {
    const k = key(l[i], l[i + 1]), a = arms.get(k) ?? { n: 0, half: 0 };
    a.n += i === 0 || i === l.length - 2 ? 1 : 2; a.half = Math.max(a.half, w / 2);
    arms.set(k, a);
  }
  const parks = green.map((g) => { const ring = pairs(g); return { ring, box: new THREE.Box2().setFromPoints(ring) }; });
  const inPark = (p: THREE.Vector2) => parks.some(({ ring, box }) => { if (!box.containsPoint(p)) return false; let is = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) is = !is; } return is; });
  return { roads, arms, key, inPark };
}

/** A close view needs just a few streets. Test the bounds of each line before
 * unpacking its corners. Long lines can cross the view with both ends outside. */
function near<T extends number[]>(lines: T[], start: number, reach: number) {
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

function localStreets(roads: Road[], green: number[][], reach: number) {
  const streets = near(roads, 1, reach), parks = near(green, 0, reach);
  return (x: number, z: number) => crossings(streets(x, z), parks(x, z));
}

/** Asphalt, sidewalks, lines and crossings. The widths come from the map, and the markings are typical. */
export function streetsOf(scene: THREE.Scene, lines: Road[], green: number[][], ground: Ground, skin: Skin, country = false, cycleways?: Road[], walks?: Walk[]) {
  const reach = skin.uniforms.uPaving && walks?.length ? 380 : REACH;
  const bikes = cycleways?.length ? near(cycleways, 1, reach) : null;
  const paths = walks?.length ? near(walks, 2, reach) : null;
  const nearby = skin.uniforms.uPaving || bikes || paths ? localStreets(lines, green, reach) : null;
  const fixed = nearby ? null : crossings(lines, green);
  const defines = paths ? { ...skin.defines, WALKS: 1 } : skin.defines;
  const mesh = (order: number, walk: number) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ defines, vertexShader: streetVertex, fragmentShader: streetFragment, uniforms: { ...skin.uniforms, uWalk: { value: walk } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    m.renderOrder = order; m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const surfaces = [mesh(5.1, 1), mesh(5.2, 0)];
  if (bikes) surfaces.push(mesh(5.3, 2));
  // Footpaths stop at the asphalt. Stripes go on top of it, under cycle tracks.
  const foot = surfaces.length;
  if (paths) surfaces.push(mesh(5.15, 3), mesh(5.25, 4));
  let cx = Infinity, cz = Infinity;

  const build = () => {
    const { roads, arms, key, inPark } = fixed ?? nearby!(cx, cz);
    const sets = surfaces.map(() => ({ position: [] as number[], road: [] as number[], index: [] as number[] }));
    const trails = paths?.(cx, cz) ?? [];
    const zebras = trails.filter(([finish]) => finish === 4).map(([, width, x, y, a, b]) => ({ x: (x + a) / 4, y: (y + b) / 4, half: width / 2 }));
    const add = ([w, ...flat]: Road, bike: boolean, finish?: number) => {
      const line = pairs(flat);
      if (!line.some((p, i) => Math.hypot(p.x - cx, -p.y - cz) < reach || (i > 0 && new THREE.Line3(new THREE.Vector3(line[i - 1].x, 0, -line[i - 1].y), new THREE.Vector3(p.x, 0, -p.y)).closestPointToPoint(new THREE.Vector3(cx, 0, cz), true, new THREE.Vector3()).distanceTo(new THREE.Vector3(cx, 0, cz)) < reach))) return;
      const meets: [number, number][] = [], points: { p: THREE.Vector2; side: THREE.Vector2; s: number }[] = [];
      let s = 0;
      line.forEach((p, i) => {
        const a = arms.get(key(flat[i * 2], flat[i * 2 + 1]));
        if (a && a.n > 2 && a.half >= 3 && !country) meets.push([s, a.half]);
        const next = line[i + 1], prev = line[i - 1], d = (next ?? p).clone().sub(prev ?? p), one = next ? next.clone().sub(p) : p.clone().sub(prev);
        // Corners are widened, so a bend keeps its width.
        const turn = Math.max(0.5, Math.abs(d.clone().normalize().dot(one.clone().normalize()))), side = new THREE.Vector2(-d.y, d.x).normalize().divideScalar(turn);
        points.push({ p, side, s });
        if (!next) return;
        const long = one.length(), n = Math.floor(long / STEP), square = new THREE.Vector2(-one.y, one.x).normalize();
        // Leave a gap in lane markings at midblock crossings too.
        if (w >= 8 && finish === undefined && !bike) for (const z of zebras) {
          const x = z.x - p.x, y = z.y - p.y, along = x * square.y - y * square.x;
          if (along >= -0.5 && along <= long + 0.5 && Math.abs(x * square.x + y * square.y) < 0.5) meets.push([s + along, z.half]);
        }
        for (let k = 1; k <= n; k++) { const t = (k * STEP) / long; if (t < 0.98) points.push({ p: p.clone().lerp(next, t), side: square, s: s + k * STEP }); }
        s += long;
      });
      const strip = (into: (typeof sets)[number], half: number) => {
        const across = Math.max(finish === undefined ? 2 : 1, Math.ceil(half / 3)) * 2;
        let before = -1;
        for (const { p, side, s: at } of points) {
          if (Math.hypot(p.x - cx, -p.y - cz) > reach + 20) { before = -1; continue; }
          // A footpath has no junction gaps. Use this channel for its
          // surface, or for the length to center a zebra crossing on.
          const free = finish === 4 ? s : finish ?? meets.reduce((m, [j, h]) => Math.min(m, Math.abs(at - j) - h), 99), start = into.position.length / 3;
          for (let k = 0; k <= across; k++) { const u = (k / across) * 2 - 1, x = p.x + side.x * half * u, z = -(p.y + side.y * half * u); into.position.push(x, ground(x, z) + 0.03, z); into.road.push(u * half, free, w / 2, at); }
          if (before >= 0) for (let k = 0; k < across; k++) into.index.push(before + k, before + k + 1, start + k, start + k, before + k + 1, start + k + 1);
          before = start;
        }
      };
      if (finish !== undefined) return strip(sets[foot + Number(finish === 4)], w / 2);
      if (bike) return strip(sets[2], w / 2);
      strip(sets[1], w / 2);
      if (!country && !inPark(line[line.length >> 1])) strip(sets[0], w / 2 + (w >= 9 ? 7 : 4));
    };
    for (const line of roads) add(line, false);
    if (bikes) for (const line of bikes(cx, cz)) add(line, true);
    for (const [finish, ...line] of trails) add(line, false, finish);
    surfaces.forEach((m, i) => {
      m.geometry.dispose();
      m.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(sets[i].position, 3)).setAttribute("aRoad", new THREE.Float32BufferAttribute(sets[i].road, 4)).setIndex(sets[i].index);
    });
  };
  return {
    visible(show: boolean) { for (const m of surfaces) m.visible = show; },
    follow(x: number, z: number) { if (Math.hypot(x - cx, z - cz) < AGAIN) return; cx = x; cz = z; build(); },
    dispose() { for (const m of surfaces) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } },
  };
}

/** The hillside picture can be several meters per pixel. Reuse the street
 * surfaces for the last few hundred meters of zoom, centered on the target. */
export function streetView(scene: THREE.Scene, roads: Road[], green: number[][], ground: Ground, skin: Skin, cycleways?: Road[], walks?: Walk[], range = 420) {
  const focus = new THREE.Vector3();
  const patch = streetsOf(scene, roads, green, ground, {
    defines: { ...skin.defines, PAVING: 1 },
    uniforms: { ...skin.uniforms, uPaving: { value: focus } },
  }, false, cycleways, walks);
  return {
    follow(x: number, z: number, distance: number) {
      patch.visible(distance < range);
      if (distance >= range) return;
      focus.set(x, z, 1 - THREE.MathUtils.smoothstep(distance, range > 420 ? 340 : 225, range));
      patch.follow(x, z);
    },
    dispose: patch.dispose,
  };
}
