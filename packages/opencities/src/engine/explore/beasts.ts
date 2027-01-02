import * as THREE from "three";
import { stride } from "./beast-gait.ts";
import { beastPaint } from "./beast-paint.ts";
import { shapeFrom, type Shape } from "./beast-shape.ts";
import { spotsOf } from "./beast-spots.ts";
import { FEW, MOST, type Way, WAYS } from "./beast-ways.ts";
import type { Land, Things } from "./bird-seats.ts";
import type { World } from "./collide.ts";
import { patch } from "./patch.ts";
import type { Roads } from "./roads.ts";
import type { Scare } from "./wildlife.ts";

type Flat = { x: number; z: number };
/** One animal. Its yaw is 0 when it looks north, toward -z. */
export type Beast = Flat & {
  y: number; yaw: number; /** How the ground under it slopes, to the east and to the south. */ east: number; south: number; speed: number; step: number; /** Where it was when somebody last looked at the ground under it. */ felt: Flat;
  size: number; male: boolean; young: boolean; own: number;
  /** What it does: it eats, drinks, looks around, rests, or goes to its spot. */ does: "eat" | "drink" | "look" | "rest" | "go"; until: number; to: Flat; /** Meters per second that it wants to go, and seconds until it notices what the others flee from. */ pace: number; late: number;
  /** How far its head is down, where it looks, and how much it lies or sits. */ down: number; look: number; lie: number; sit: number; glance: number;
  stuck: number;
};
/** A spot 3 m from the water, and the direction in which the water lies. */
export type Bank = Flat & { dx: number; dz: number };
/** A group of one kind. */
export type Herd = { kind: string; way: Way; on: boolean; x: number; z: number; all: Beast[]; mood: "calm" | "move" | "flee" | "watch"; until: number; /** Where the first of a pack went, one spot for each half meter. */ trail: Flat[]; from: Flat; check: number; guard: number; /** Where it drinks or is going to, and seconds until it wants to again. */ drink: Bank | null; thirst: number };

const TAU = Math.PI * 2, between = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), far = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);
const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from)), toward = (dx: number, dz: number) => Math.atan2(-dx, -dz);
const near = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
/** Hunters and the others stay at least this many meters apart, and a hunter that finds itself closer than `CLOSE` goes away. Nobody hunts here. */
export const APART = 160, CLOSE = 100;
/** At most one in this many groups is at the water. The others graze, rest and wander, and come when it is their turn. */
export const TURNS = 4;
/** From this many meters over the ground, nobody can see them well. */
const ALOFT = 420;
/** Meters from which an animal of this height is seen. */
const sight = (high: number, small: boolean) => clamp(110 + 260 * high, 130, small ? 340 : 560);

/** Many of one kind, drawn at once. */
function many(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, most: number) {
  const four = (name: string) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
  const go = four("aGo"), be = four("aBe"), mesh = new THREE.InstancedMesh(geometry, material, most);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
  mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.count = 0; mesh.visible = false;
  scene.add(mesh);
  return {
    mesh, go, be,
    /** False while the stage still gets it ready, out of sight. */
    get ready() { return mesh.parent?.visible !== false; },
    done() { mesh.visible = mesh.count > 0; if (mesh.visible) for (const a of [mesh.instanceMatrix, go, be, mesh.instanceColor!]) a.needsUpdate = true; },
    dispose() { mesh.removeFromParent(); geometry.dispose(); mesh.dispose(); },
  };
}

/**
 * The wild animals of a national park around someone who roams, at most a hundred at a time. `kinds` starts with the best known, and each has its file in `folder`.
 * Each visitor sees their own, so nothing is sent to anybody. Groups that somebody leaves behind turn up again farther on, out of sight. `small` is for phones.
 */
export function beastsOf(scene: THREE.Scene, world: Pick<World, "ground" | "fits" | "bridge">, roads: Pick<Roads, "edge">, things: Pick<Things, "clear" | "treesNear">, uniforms: Record<string, THREE.IUniform>, land: Land, reach: number, small: boolean, kinds: string[], folder: string, load: (url: string, signal: AbortSignal) => Promise<Shape> = shapeFrom) {
  const spots = spotsOf(world, roads, things, land, reach), most = small ? FEW : MOST, known = kinds.filter((k) => k in WAYS), stop = new AbortController();
  const drawn = new Map<string, { shape: Shape; near: ReturnType<typeof many>; far: ReturnType<typeof many>; material: THREE.Material; seen: number }>(), shade = patch();
  const shadows = many(scene, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade, most);
  /** One group of every kind first, then more of those that live together. Hunters choose their place early, because the others keep away from them. */
  const greeter = known.find((k) => !WAYS[k].hunter), order = [...known].sort((a, b) => Number(b === greeter) - Number(a === greeter) || Number(Boolean(WAYS[b].hunter)) - Number(Boolean(WAYS[a].hunter)));
  const herds: Herd[] = [...order, ...known.filter((k) => WAYS[k].many[1] > 2 && !WAYS[k].hunter), ...known.filter((k) => !WAYS[k].hunter)].map((kind) => ({ kind, way: WAYS[kind], on: false, x: 0, z: 0, all: [], mood: "calm", until: 0, trail: [], from: { x: 0, z: 0 }, check: Math.random(), guard: 0, drink: null, thirst: 0 }));
  let read = false, asked = 0, waits = 0, tick = 0, met = false;
  /** The files come one after another, so nobody waits for them. That of the first group comes first. */
  const next = () => {
    const kind = order[asked++];
    if (!kind) return;
    load(`${folder}${kind}.bin`, stop.signal).then((shape) => {
      if (stop.signal.aborted) return;
      const material = beastPaint(shape.build, uniforms), all = WAYS[kind].many[1] * 3 + 4;
      drawn.set(kind, { shape, material, near: many(scene, shape.near, material, all), far: many(scene, shape.far, material, all), seen: sight(shape.build.high, small) });
    }).catch((e) => { if (!stop.signal.aborted) console.warn("Animals:", e); }).finally(() => { if (!stop.signal.aborted) next(); });
  };

  const alive = () => { let n = 0; for (const h of herds) if (h.on) n += h.all.length; return n; };
  const night = () => Number(uniforms.uNight?.value ?? 0) > 0.5, awake = (w: Way) => w.out === "both" || (w.out === "night") === night();
  const steep = (w: Way) => (w.likes === "slopes" ? 1.3 : w.way === "shore" ? 0.8 : 0.6), high = (h: Herd) => drawn.get(h.kind)!.shape.build.high, room = (h: Herd) => clamp(high(h) * 0.6, 0.25, 1.3);
  /** Meters that it keeps from houses. A deer may graze behind one, and a bear or a wolf doesn't come near. */
  const shuns = (w: Way) => (w.hunter ? 42 : w.way === "shore" ? 8 : 20);
  /** Whether a group could be here without meeting those it keeps away from, both where they are going and where they still are. */
  const alone = (h: Herd, x: number, z: number, least = APART) => herds.every((o) => o === h || !o.on || Math.min(Math.hypot(o.x - x, o.z - z), Math.hypot(o.all[0].x - x, o.all[0].z - z)) > (Boolean(o.way.hunter) !== Boolean(h.way.hunter) || (o.way.hunter && h.way.hunter) ? least : 45));
  /** Places around the visitor where animals come to drink. */
  const banks: Bank[] = [];
  /** Looks for one more, in any direction. */
  const seek = (at: Flat) => {
    for (let i = banks.length; i--; ) if (far(banks[i], at) > 320) banks.splice(i, 1);
    if (banks.length > 5) return;
    const a = Math.random() * TAU, b = Math.random() * TAU, r = between(0, 120), x = at.x + Math.cos(b) * r, z = at.z + Math.sin(b) * r, from = spots.wet(x, z) ? -1 : 1, p = spots.bank(x, z, Math.cos(a), Math.sin(a), 200);
    if (!p || far(p, at) < 30) return;
    const dx = Math.cos(a) * from, dz = Math.sin(a) * from, foot = world.ground(p.x, p.z);
    // Not at a puddle or a cliff, and not in front of a house.
    if (!spots.wet(p.x + dx * 8, p.z + dz * 8) || Math.abs(world.ground(p.x + dx * 4, p.z + dz * 4) - foot) > 1.5 || banks.some((o) => far(o, p) < 35) || !spots.free(p.x, p.z, 1.3, 0.5) || !spots.quiet(p.x, p.z, 20)) return;
    banks.push({ ...p, dx, dz });
  };
  /** A bank for this group, if it is its turn: no others are there, and only a few groups drink at a time. */
  const turn = (h: Herd, fits: (b: Bank) => boolean) => {
    if (h.way.way === "shore" || !awake(h.way)) return null;
    let out = 0, drink = 0;
    for (const o of herds) if (o.on && o !== h) { out++; if (o.drink) drink++; }
    return drink < Math.max(1, Math.floor((out + 1) / TURNS)) ? banks.filter((b) => herds.every((o) => o.drink !== b) && alone(h, b.x, b.z) && (!h.way.hunter || spots.quiet(b.x, b.z, shuns(h.way))) && fits(b)).sort((a, b) => far(a, h) - far(b, h))[0] ?? null : null;
  };
  /** How one of them stands at the water, each a little differently, and whether its mouth reaches the water from there. */
  const faces = (b: Bank, own: number) => toward(b.dx, b.dz) + (own - 0.5) * 0.4;
  const sips = (h: Herd, p: Flat, b: Bank, own: number, size: number) => { const a = faces(b, own), r = high(h) * size * 1.25; return spots.wet(p.x - Math.sin(a) * r, p.z - Math.cos(a) * r); };
  /** A group stands side by side at the water, the young ones a little closer. Whoever finds no room there waits behind. */
  const row = (h: Herd, b: Bank, sizes: number[]) => {
    const places: Flat[] = [], n = sizes.length, wide = clamp(high(h) * 0.95, 0.7, 2.6);
    for (let i = 0; i < n; i++) {
      const s = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * wide + between(-0.15, 0.15) * wide, x = b.x - b.dx * 9 - b.dz * s, z = b.z - b.dz * 9 + b.dx * s, p = spots.wet(x, z) ? null : spots.bank(x, z, b.dx, b.dz, 24, high(h) * sizes[i] * between(0.8, 0.95));
      places.push(p && spots.free(p.x, p.z, 0.3, 0.9, 0.15) ? p : beside(h, b.x - b.dx * 8, b.z - b.dz * 8, n, places) ?? { x: b.x, z: b.z });
    }
    return places;
  };
  /** A spot for one of a group of `n`, around its middle. */
  const beside = (h: Herd, x: number, z: number, n: number, others: Flat[] = []) => {
    const wide = h.way.apart * Math.sqrt(n) * 0.75;
    for (let k = 0; k < 9; k++) {
      const a = Math.random() * TAU, r = wide * Math.sqrt(Math.random()) + (n > 1 ? 0.5 : 0), p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
      if (others.every((o) => far(o, p) > h.way.apart * 0.55) && spots.free(p.x, p.z, room(h), steep(h.way)) && (h.way.way !== "shore" || spots.bank(p.x, p.z, h.from.x, h.from.z, 26))) return p;
    }
    return null;
  };

  /** Whether no ridge hides the feet of an animal there from somebody who stands here. */
  const inSight = (at: Flat & { y: number }, x: number, z: number) => { const eye = at.y + 1.7, foot = world.ground(x, z) + 0.2; for (let t = 0.1; t < 0.95; t += 0.08) if (world.ground(at.x + (x - at.x) * t, at.z + (z - at.z) * t) > eye + (foot - eye) * t) return false; return true; };
  /** Puts a group somewhere new. At first it may be in view, and later only where nobody sees it come. */
  const arrive = (h: Herd, at: Flat & { y: number }, camera: THREE.Camera, first: boolean) => {
    const { way } = h, { seen } = drawn.get(h.kind)!, left = most - alive();
    if (left < way.many[0]) return false;
    // The first group is close by and in front, so nobody has to search for the animals. It stands beside the avatar, which would hide it, and just far enough to stay calm. Where that is a lake or a cliff, it looks farther to the side and away.
    const greet = first && !met && !way.hunter, e = camera.matrixWorld.elements, facing = Math.atan2(-e[10], -e[8]);
    let best: Flat | null = null, top = 0;
    // Some are at the water when they turn up, and the first group too where a visitor can see it from the start.
    const bank = greet || Math.random() < 0.5 ? turn(h, (b) => { const r = far(b, at), ahead = Math.cos(Math.atan2(b.z - at.z, b.x - at.x) - facing); return greet ? ahead > 0.8 && r > way.shy * 1.15 && r < 75 && inSight(at, b.x, b.z) : r < seen * 0.95 && r > (way.hunter ? 90 : 50) && (first || ahead < 0.45 || r > seen * 0.75); }) : null;
    if (bank) best = { x: bank.x, z: bank.z };
    else for (let k = 0; k < 5; k++) {
      const a = greet ? facing + (Math.random() < 0.5 ? -1 : 1) * between(0.18, 0.5 + tick * 0.003) : Math.random() * TAU, r = greet ? way.shy * 1.15 + between(0, 12 + tick * 0.08) : between(way.hunter ? 90 : 50, seen * 0.95), ahead = Math.cos(a - facing) > 0.45;
      if (!first && ahead && r < seen * 0.75) continue;
      let x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (way.way === "shore") { const b = Math.random() * TAU, bank = spots.bank(x, z, Math.cos(b), Math.sin(b), 160); if (!bank) continue; const wet = spots.wet(x, z) ? -1 : 1; ({ x, z } = bank); h.from = { x: Math.cos(b) * wet, z: Math.sin(b) * wet }; if (!first && Math.hypot(x - at.x, z - at.z) < 45) continue; }
      if (!spots.free(x, z, room(h) + 1, steep(way)) || !alone(h, x, z, waits > herds.length * 8 ? CLOSE + 15 : APART)) continue;
      if (!spots.quiet(x, z, shuns(way)) || (greet && tick < 600 && !inSight(at, x, z))) continue;
      const good = spots.suits(x, z, way.likes) * between(0.8, 1.2) * (greet && Math.abs(world.ground(x, z) - at.y) > r * 0.35 ? 0.3 : 1);
      if (good > top) { top = good; best = { x, z }; }
    }
    if (!best) return false;
    const n = Math.min(left, Math.round(between(way.many[0], way.many[1])));
    // The first one is grown up, so no young animal is alone.
    const born = Array.from({ length: n }, (_, i) => { const young = i > 0 && Math.random() < way.young, male = !young && Math.random() < way.males; return { young, male, size: young ? between(0.52, 0.7) : male ? between(1, 1.06) : between(0.88, 0.97) }; }), places: Flat[] = bank ? row(h, bank, born.map((b) => b.size)) : [];
    if (!bank) for (let i = 0; i < n; i++) { const p = i ? beside(h, best.x, best.z, n, places) : best; if (p) places.push(p); }
    if (places.length < Math.min(way.many[0], 4) * 0.75) return false;
    const heading = bank ? toward(bank.dx, bank.dz) : Math.random() * TAU, wild = bank ? 0.25 : 1.3;
    h.all = places.map((p, i) => {
      const own = Math.random(), { size } = born[i], [east, south] = spots.slope(p.x, p.z, 1.5);
      return { x: p.x, z: p.z, y: world.ground(p.x, p.z), yaw: heading + between(-wild, wild), east, south, speed: 0, step: Math.random(), felt: { ...p }, ...born[i], own, does: !bank ? "eat" : sips(h, p, bank, own, size) ? "drink" : "look", until: between(0, bank ? 25 : 9), to: { ...p }, pace: 0, late: 0, down: 0, look: 0, lie: 0, sit: 0, glance: 0, stuck: 0 } satisfies Beast;
    });
    Object.assign(h, best, { on: true, mood: "calm", until: between(20, 70), trail: [], guard: 0, drink: bank, thirst: between(20, 420) });
    if (greet) met = true;
    return true;
  };

  /** Everybody gets a spot around a new middle. */
  const lead = (h: Herd, to: Flat, mood: Herd["mood"], pace: number, bank: Bank | null = null) => {
    const taken: Flat[] = bank ? row(h, bank, h.all.map((b) => b.size)) : [];
    if (h.drink && !bank) h.thirst = between(240, 600);
    h.drink = bank; h.x = to.x; h.z = to.z; h.mood = mood; h.trail = h.way.way === "pack" ? [{ x: h.all[0].x, z: h.all[0].z }] : [];
    h.all.forEach((b, i) => { const p = bank ? taken[i] : i ? beside(h, to.x, to.z, h.all.length, taken) ?? to : to; if (!bank) taken.push(p); b.to = { ...p }; b.does = "go"; b.pace = pace * between(0.9, 1.1); b.late = mood === "flee" ? between(0, 0.5) : h.way.way === "pack" ? 0 : between(0, 5); b.stuck = 0; });
  };
  /** Whether nothing lies between a group and a spot, such as a street, a river or a bear. */
  const open = (h: Herd, p: Flat) => { const half = { x: (h.x + p.x) / 2, z: (h.z + p.z) / 2 }; if (herds.some((o) => o !== h && o.on && Boolean(o.way.hunter) !== Boolean(h.way.hunter) && far(o.all[0], half) < CLOSE)) return false; const n = Math.ceil(far(h, p) / 6); for (let i = 1; i < n; i++) if (!spots.free(h.x + ((p.x - h.x) * i) / n, h.z + ((p.z - h.z) * i) / n, 0.2, steep(h.way) + 0.3)) return false; return true; };
  /** A good spot some meters away, or none. `off` is a direction to go in. */
  const somewhere = (h: Herd, from: number, to: number, off?: number) => {
    let best: Flat | null = null, top = 0;
    for (let k = 0; k < 7; k++) {
      const a = off === undefined ? Math.random() * TAU : off + (k ? between(-1, 1) * k * 0.22 : 0), r = between(from, to), p = { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r };
      if (!spots.free(p.x, p.z, room(h) + 0.5, steep(h.way)) || (h.way.way === "shore" && !spots.bank(p.x, p.z, h.from.x, h.from.z, 26)) || !alone(h, p.x, p.z, off === undefined ? APART : CLOSE) || !open(h, p) || (off === undefined && !spots.quiet(p.x, p.z, shuns(h.way)))) continue;
      const good = spots.suits(p.x, p.z, h.way.likes) * (1 - k * 0.04);
      if (good > top) { top = good; best = p; }
    }
    return best;
  };

  /** What one does next while nothing worries it. */
  const choose = (h: Herd, b: Beast, i: number) => {
    const { way } = h, chance = Math.random();
    b.glance = 0;
    if (!awake(way)) { b.does = "rest"; b.until = between(60, 240); return; }
    // At the water they drink, and look up again and again. Whoever has no room there waits and looks around.
    if (h.drink && h.mood === "calm") { b.does = chance < 0.6 && sips(h, b, h.drink, b.own, b.size) ? "drink" : "look"; b.until = b.does === "drink" ? between(8, 24) : between(2, 6); b.glance = between(-1, 1); return; }
    // One of them watches while the others eat.
    if (h.all.length > 3 && !way.hunter && i === h.guard) { b.does = "look"; b.until = between(5, 11); b.glance = between(-1, 1); if (Math.random() < 0.35) h.guard = Math.floor(Math.random() * h.all.length); return; }
    if (chance < (way.grazes ? 0.6 : 0.16)) { b.does = "eat"; b.until = way.grazes ? between(7, 24) : between(2, 5); }
    else if (chance < (way.grazes ? 0.72 : 0.5)) { b.does = "look"; b.until = between(3, 8); b.glance = between(-1.1, 1.1); }
    else if (chance < (way.grazes ? 0.82 : 0.8)) { b.does = "rest"; b.until = between(25, 90); }
    else {
      const p = beside(h, h.x, h.z, Math.max(2, h.all.length));
      if (p) { b.does = "go"; b.to = p; b.pace = way.walk * between(0.75, 1); b.late = 0; } else b.until = 2;
    }
  };

  /** The whole group: it moves on from time to time, and goes away from people. */
  const together = (h: Herd, dt: number, scares: Scare[]) => {
    const { way } = h;
    h.until -= dt; h.check -= dt; h.thirst -= dt;
    if (h.check > 0) return;
    h.check = 0.25;
    let worst: Scare | null = null, least = Infinity;
    for (const s of scares) {
      // Someone who stands still or creeps may come closer, and something fast may not.
      const v = s.speed ?? 0, k = v < 0.6 ? 0.5 : v < 3 ? 1 : Math.min(2, 1 + v * 0.06);
      for (const b of h.all) { const d = Math.hypot(b.x - s.x, b.z - s.z, (b.y - s.y) * 0.8) / k; if (d < least) { least = d; worst = s; } }
    }
    if (worst && least < way.shy) {
      const off = Math.atan2(h.z - worst.z, h.x - worst.x), close = least < way.shy * 0.35;
      if (h.mood !== "flee" || h.until < 0) {
        const to = somewhere(h, way.shy * (way.calm ? 0.8 : 1.4), way.shy * (way.calm ? 1.6 : 3), off) ?? somewhere(h, way.shy * 0.6, way.shy * 1.5, off) ?? somewhere(h, way.shy, way.shy * 2, off + 1.2) ?? somewhere(h, way.shy, way.shy * 2, off - 1.2);
        if (to) { lead(h, to, "flee", way.calm && !close ? way.walk * 1.5 : way.calm ? way.run * 0.5 : way.run * 0.85); h.from = way.way === "shore" ? h.from : { x: worst.x, z: worst.z }; h.until = way.calm && !close ? 6 : 3; }
      }
      return;
    }
    if (worst && least < way.shy * 1.7 && h.mood !== "flee" && awake(way)) for (const b of h.all) if ((b.does === "eat" || b.does === "drink") && Math.random() < 0.12) { b.does = "look"; b.until = between(3, 7); b.glance = clamp(turned(b.yaw, toward(worst.x - b.x, worst.z - b.z)), -1.3, 1.3); }
    if (h.mood === "flee" || h.mood === "move") {
      if (h.all.every((b) => b.does !== "go")) {
        // After a flight they look back for a while.
        if (h.mood === "flee" && way.way !== "shore") for (const b of h.all) { b.does = "look"; b.until = between(3, 9); b.glance = clamp(turned(b.yaw, toward(h.from.x - b.x, h.from.z - b.z)), -1.4, 1.4); }
        h.mood = "calm"; h.until = between(35, 110);
      }
      return;
    }
    // A hunter that others came near to goes elsewhere.
    if (way.hunter && !alone(h, h.x, h.z, CLOSE)) { const o = herds.find((o) => o.on && !o.way.hunter && Math.min(far(o, h), far(o.all[0], h)) < CLOSE), to = o && somewhere(h, 60, 130, Math.atan2(h.z - o.all[0].z, h.x - o.all[0].x)); if (to) { lead(h, to, "move", way.walk); return; } }
    if (h.until < 0) {
      h.until = between(35, 110);
      // At the water it doesn't sleep, so others get their turn.
      if (!awake(way) && !h.drink) return;
      // When it is thirsty, it goes to the water, and afterwards away from it again.
      const bank = h.drink || h.thirst > 0 ? null : turn(h, (b) => far(h, b) < 170 && open(h, b));
      if (bank) { lead(h, bank, "move", way.walk, bank); return; }
      if (h.drink) { const to = somewhere(h, 35, 90, Math.atan2(-h.drink.dz, -h.drink.dx)); if (to) lead(h, to, "move", way.walk); else h.until = 4; return; }
      const wide = way.way === "pack" || way.way === "alone" ? [40, 120] : way.way === "shore" ? [4, 14] : [22, 65], to = somewhere(h, wide[0], wide[1]);
      if (to) lead(h, to, "move", way.walk);
    }
  };

  const each = (h: Herd, b: Beast, i: number, dt: number) => {
    const { way } = h, big = high(h), hurry = h.mood === "flee";
    let want = 0;
    if (b.does === "go") {
      if ((b.late -= dt) <= 0) {
        let to = b.to;
        // A pack goes in a line, each in the steps of the first.
        if (h.trail.length && i) { const back = h.trail.length - 1 - Math.round(i * way.apart * 0.9 * 2); if (back >= 0 && h.all[0].does === "go") to = h.trail[back]; else if (h.all[0].does === "go") to = b; }
        const d = far(b, to), end = to === b.to;
        if (to !== b && d > 0.05) {
          const turn = turned(b.yaw, toward(to.x - b.x, to.z - b.z)), quick = (hurry ? 4 : 1.7) * dt;
          b.yaw += clamp(turn, -quick, quick);
          want = b.pace * (Math.abs(turn) > 1.2 ? 0.35 : 1) * (end ? clamp(d / (hurry ? 4 : 1.5), 0.25, 1) : clamp(d / 1.5, 0, 1.15));
        }
        if (end && d < Math.max(hurry ? 0.7 : 0.35, big * 0.4)) { b.does = "look"; b.until = between(0.5, 4); }
      }
    } else if ((b.until -= dt) <= 0) choose(h, b, i);
    // First up on its feet, then away.
    const resting = b.does === "rest", lies = resting && (way.rests === "lie" || (!awake(way) && way.way !== "shore" && way.way !== "family" && big > 0.3)) ? 1 : 0, sits = !lies && resting && way.rests === "sit" ? 1 : 0;
    b.lie = near(b.lie, lies, dt * (hurry ? 2.6 : 0.55)); b.sit = near(b.sit, sits, dt * (hurry ? 3 : 1.1));
    want *= clamp(1 - (b.lie + b.sit) * 4);
    b.speed = near(b.speed, want, dt * (hurry ? 9 : 1.4) * Math.max(0.4, big));
    // It turns to the water before it puts its head down.
    const thirsty = b.does === "drink" && h.drink && b.speed < 0.1, off = thirsty ? turned(b.yaw, faces(h.drink!, b.own)) : 0;
    if (thirsty) b.yaw += clamp(off, -1.1 * dt, 1.1 * dt);
    const drinks = thirsty && Math.abs(off) < 0.15, eats = b.does === "eat" && b.speed < 0.1 && b.lie < 0.2;
    b.down = near(b.down, drinks ? 1 : eats ? (way.grazes ? 1 : 0.75) : hurry ? -0.4 : b.does === "look" ? -0.55 : resting && !awake(way) ? 0.25 : 0, dt * 1.3);
    b.look = near(b.look, b.does === "look" ? b.glance : 0, dt * 1.6);
    // While it eats, it takes a small step now and then.
    if (eats && b.down > 0.9 && Math.sin(b.until * 1.3 + b.own * 9) > 0.93) b.speed = Math.max(b.speed, 0.18 * big);
    if (b.speed < 0.01) return;
    const dx = -Math.sin(b.yaw), dz = -Math.cos(b.yaw), go = b.speed * dt, x = b.x + dx * go, z = b.z + dz * go;
    // It never steps into the water. It turns on the spot until it can go on, or gives up after a while.
    if (spots.wet(x, z)) { b.speed = 0; if ((b.stuck += dt * 6) > 24) { b.stuck = 0; b.does = "look"; b.until = between(1, 5); } return; }
    if (Math.hypot(x - b.felt.x, z - b.felt.z) > room(h) * 0.6) {
      // To drink, it goes up to the edge, where the others keep a little away from it.
      const wide = h.drink ? Math.min(0.3, room(h)) : room(h), ahead = h.drink ? 0.25 : wide + 0.3, can = (x: number, z: number) => spots.free(x, z, wide, steep(way) + (h.drink ? 0.4 : 0.2), 0.15);
      if (!can(x + dx * ahead, z + dz * ahead) || !can(x, z)) {
        // Around what is in the way, or it stays where it is.
        const side = [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4].find((a) => can(b.x - Math.sin(b.yaw + a) * ahead * 1.3, b.z - Math.cos(b.yaw + a) * ahead * 1.3));
        if (side === undefined || ++b.stuck > 24) { b.speed = 0; b.stuck = 0; b.does = "look"; b.until = between(1, 5); return; }
        b.yaw += side; b.speed *= 0.7;
        return;
      }
      [b.east, b.south] = spots.slope(x, z, Math.max(0.8, big)); b.felt = { x, z };
    }
    b.x = x; b.z = z; b.y = world.ground(x, z);
    if (!i && h.mood !== "calm" && h.way.way === "pack") { const last = h.trail[h.trail.length - 1]; if (!last || far(last, b) > 0.5) h.trail.push({ x: b.x, z: b.z }); }
    const { legs } = drawn.get(h.kind)!.shape.build, [walks, runs] = paces(h, b);
    b.step += Math.min(10 * dt, go / (stride(legs[1][0][0] * big * b.size, runs) * Math.max(0.35, walks)));
  };
  /** How much it walks, and how much it runs. */
  const paces = (h: Herd, b: Beast) => [clamp(b.speed / (h.way.walk * 0.6)), clamp((b.speed - h.way.walk * 1.6) / Math.max(0.5, h.way.run * 0.55 - h.way.walk * 1.6))];

  const eye = new THREE.Vector3(), m = new Float32Array(16), view = new THREE.Frustum(), seen = new THREE.Matrix4(), ball = new THREE.Sphere();
  const place = (into: ReturnType<typeof many>, b: Beast, up: number, wide: number, long: number, tall: number) => {
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    // It stands upright on a slope, and its feet follow the ground.
    m.set([c * wide, (b.east * c - b.south * s) * wide, -s * wide, 0, 0, tall, 0, 0, s * long, (b.east * s + b.south * c) * long, c * long, 0, b.x, b.y + up, b.z, 1]);
    into.mesh.instanceMatrix.array.set(m, into.mesh.count * 16);
  };
  const draw = (camera: THREE.Camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    view.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    shadows.mesh.count = 0;
    for (const d of drawn.values()) d.near.mesh.count = d.far.mesh.count = 0;
    for (const h of herds) if (h.on) {
      const d = drawn.get(h.kind)!, big = high(h);
      for (const b of h.all) {
        const away = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z);
        if (away > d.seen * 1.35) continue;
        // Only what is in view is drawn. The room around it is for a camera that turns fast.
        ball.center.set(b.x, b.y + big * 0.7, b.z); ball.radius = 1 + big * 2 + away * 0.12;
        if (!view.intersectsSphere(ball)) continue;
        const into = away < (small ? 12 : 18) + (small ? 10 : 20) * big && d.near.ready ? d.near : d.far, n = into.mesh.count, [walks, runs] = paces(h, b);
        if (!into.ready || n >= into.mesh.instanceMatrix.count) continue;
        place(into, b, 0, b.size, b.size, b.size);
        into.go.setXYZW(n, b.step % 64, walks + runs, b.down, b.look); into.be.setXYZW(n, b.lie, b.sit, b.own, b.male ? 1 : 0);
        const tone = 0.93 + 0.14 * b.own; into.mesh.instanceColor!.setXYZ(n, tone, tone, tone); into.mesh.count++;
        if (away < 160) { const { legs } = d.shape.build, long = (legs[1][0][1] - legs[0][0][1] + 0.75) * big * b.size; place(shadows, b, 0.04, Math.max(0.55 * big, long * 0.42) * b.size, long, 1); shadows.go.setX(shadows.mesh.count, 0.42); shadows.mesh.count++; }
      }
    }
    for (const d of drawn.values()) { d.near.done(); d.far.done(); }
    shadows.done();
  };
  const clear = () => { for (const h of herds) { h.on = false; h.drink = null; } banks.length = 0; met = false; tick = 0; if (shadows.mesh.visible) { shadows.mesh.visible = false; for (const d of drawn.values()) d.near.mesh.visible = d.far.mesh.visible = false; } };

  return {
    herds, banks, clear,
    /** Moves everything on. `speed` is how fast the visitor goes, and `others` are the people around. */
    follow(dt: number, at: { x: number; y: number; z: number }, speed: number, camera: THREE.Camera, others?: Iterable<Scare>) {
      if (!asked) next();
      if (!read) { read = spots.read(2); return; }
      if (at.y - world.ground(at.x, at.z) > ALOFT) return clear();
      const time = Math.min(dt, 0.1), scares: Scare[] = [{ ...at, speed }, ...(others ?? [])];
      // The start is when the first file is here, also on a slow connection. A viewer that is older than a place may know none of its animals.
      if (!drawn.size) return;
      tick++;
      if (tick < 40 || tick % 10 === 0) seek(at);
      // One new group at a time, once it is known where the water is. Those that come at the start may stand in view.
      if (tick > 20 && tick % 3 === 0) {
        const i = !met && tick < 900 && tick % 2 ? 0 : waits++ % herds.length, h = herds[i];
        // Every kind gets its chance before the first one comes twice.
        if (!h.on && drawn.has(h.kind) && (i < known.length || waits > herds.length * 14)) arrive(h, at, camera, tick < 900);
        else if (h.on && (far(h, at) > drawn.get(h.kind)!.seen * 1.3 || (h.all.length < 2 && h.way.many[0] > 2))) { h.on = false; h.drink = null; }
        // A house or a street that came later may be where one stands, and the ground may have changed.
        else if (h.on && h.mood === "calm") { for (const b of h.all) b.y = world.ground(b.x, b.z); const b = h.all[Math.floor(Math.random() * h.all.length)]; if (b.speed < 0.01 && !world.fits(b.x, b.y, b.z, 0.2, 1)) h.all = h.all.filter((o) => o !== b); if (!h.all.length) { h.on = false; h.drink = null; } }
      }
      herds.forEach((h, i) => {
        if (!h.on) return;
        // Far away, every third picture is enough.
        const skip = far(h, at) > 220 ? 3 : 1;
        if ((tick + i) % skip) return;
        together(h, time * skip, scares);
        h.all.forEach((b, j) => each(h, b, j, time * skip));
      });
      draw(camera);
    },
    dispose() { stop.abort(); for (const d of drawn.values()) { d.near.dispose(); d.far.dispose(); d.material.dispose(); } shadows.dispose(); shade.dispose(); },
  };
}
