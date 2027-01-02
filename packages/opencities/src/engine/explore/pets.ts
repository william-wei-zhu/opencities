import * as THREE from "three";
import type { Things } from "./bird-seats.ts";
import { fits, labelOf, speechOf } from "./bubble.ts";
import type { World } from "./collide.ts";
import { ACTS } from "./pet-acts.ts";
import { type PetFile, petFrom, petGone, petOf } from "./pet-shape.ts";
import type { Pet } from "./pet-rules.ts";
import type { Spot } from "./pet-spots.ts";
import type { Roads } from "./roads.ts";

/** A few hops from one place to another, `t` seconds after the first began. */
type Trip = { from: THREE.Vector3; to: THREE.Vector3; hops: number; /** How high the ground is at each landing. */ high: number[]; t: number };
type One = { pet: Pet; /** Where it can stand, or null until that is known. */ spots: Spot[] | null; /** What it says when somebody comes in. */ speech: ReturnType<typeof speechOf> | null; /** Seconds since it began to say so, or null before. */ hello: number | null; /** What it answers to whoever clicked it, and since when. */ answer: { speech: ReturnType<typeof speechOf>; t: number } | null; /** Its spot, once somebody was near enough to look for one, or null without any. */ at: THREE.Vector3 | null | undefined; /** The middle of where it hops about. */ home: THREE.Vector3; /** Which way is out from its wall. */ out: number; /** The hops it is making, or null while it stands. */ trip: Trip | null; /** Seconds until it hops somewhere else. */ stay: number; turn: number; far: number; body: ReturnType<typeof petOf> | null; label: ReturnType<typeof labelOf> | null; shade: THREE.Mesh | null; wanted: boolean; coming: boolean; tries: number; own: number; /** Seconds since its joke began, or null while it waits. */ joke: number | null; rest: number; met: boolean };

/** How many are drawn, from how many meters, and how near somebody has to come for a joke and for the name of its owner. */
export const SHOWN = 3, SEEN = 70, MEET = 7, NAMED = 10;
/** Seconds that an animal rests after its joke, while somebody stays. Whoever comes back later gets it again. */
export const REST = 20;
/** Seconds of quiet before the next one begins. */
const PAUSE = 1.5;
/** How near somebody is when the pet at the start welcomes them, in meters, and for how many seconds. */
const GREET = 14, HELLO = 6;
/** How many seconds it talks to whoever clicked it before its joke begins, and how near somebody has to be for that, in meters. */
export const TALK = 2.8, HEARS = 10;
/** They reach up to the hip or the chest of a grown-up, much larger than life, so people see what they do. */
const SIZE = 1.95;
/** How far from its spot a pet hops about, how far it gets with one hop, how high, in meters, and how many seconds that takes. */
export const RANGE = 1.5;
const HOP = 0.5, HIGH = 0.24, TAKES = 0.4;
/** How near it hops to a visitor and to another pet, in meters. */
const APART = 1.9, BESIDE = 2.6;
/** How near it hops to simulated people, and how much room they leave it, in meters. */
const CROWD = 1.3, LEFT = RANGE + 0.5;
/** How far from a wall it stops, so its joke has room. */
const ROOM = 1.9;
const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The soft dark patch under it. */
const patch = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.34 * smoothstep(1.0, 0.25, length(vAt))); }" });

/** The pets of a city around someone who roams. Only the nearest few are loaded and drawn, and each tells its joke when somebody comes close. */
export function petsOf(scene: THREE.Scene, world: Pick<World, "ground" | "floor" | "push">, roads: Pick<Roads, "edge">, things: Pick<Things, "clear">, uniforms: Record<string, THREE.IUniform>, list: Pet[], folder: string, named: () => boolean, still: () => boolean, /** Where a pet can stand, the best spot first, or null while its building isn't there yet. */ find: (pet: Pet) => Spot[] | null, /** What the pet at the start says, and what each can answer to a click. */ { welcome = "", lines = [], called = (pet) => pet.by }: { welcome?: string; lines?: string[]; /** The words over each of them. */ called?: (pet: Pet) => string } = {}, /** In a city that loads in squares, whether everything around a place is there. */ known: ((x: number, z: number) => boolean) | undefined = undefined, /** The simulated people on the streets. */ people: () => readonly { x: number; z: number }[] = () => [], load: (url: string) => Promise<PetFile> = petFrom) {
  const all: One[] = list.filter((m) => Object.hasOwn(ACTS, m.kind)).map((pet, i) => ({ pet, spots: null, speech: null, hello: null, answer: null, at: undefined, home: new THREE.Vector3(), out: 0, trip: null, stay: 1 + Math.random() * 2, turn: 0, far: Infinity, body: null, label: null, shade: null, wanted: false, coming: false, tries: 0, own: i * 7.3, joke: null, rest: 0, met: false }));
  /** Whose spot isn't known yet. The one that welcomes people comes first. */
  const lost = [...all].sort((a, b) => Number(b.pet.on === "start") - Number(a.pet.on === "start"));
  const files = new Map<string, Promise<PetFile>>(), dark = patch(), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), head = new THREE.Vector3();
  let gone = false, since = 1, time = 0, pause = 1, said = "";
  const hush = (o: One) => { o.answer?.speech.dispose(); o.answer = null; };
  const strip = (o: One) => { o.wanted = false; hush(o); o.body?.dispose(); o.label?.dispose(); o.speech?.dispose(); o.shade?.removeFromParent(); o.body = o.label = o.shade = o.speech = null; o.joke = o.trip = null; };
  /** Whether it has room here. It asks like a visitor who walks, because the quicker `fits` takes the lawn inside a crescent for the building. */
  const room = (x: number, y: number, z: number, radius: number) => !world.push({ x, y, z }, radius, 1);
  const floor = (x: number, z: number) => world.floor(x, world.ground(x, z) + 0.5, z), free = (x: number, y: number, z: number) => roads.edge(x, z) > 0.7 && things.clear(x, z, 0.45) && room(x, y, z, 0.9);
  const settle = (o: One) => {
    if (known) {
      // Its spots were found before every building around them was there, so it looks again. Until then it isn't settled.
      if (!known(o.spots![0][0], o.spots![0][1])) return undefined;
      o.spots = find(o.pet) ?? o.spots;
    }
    for (const [x, z, turn] of o.spots!) {
      if (known && !known(x, z)) return undefined;
      // Its second choice may be where another one stands.
      if (all.some((q) => q !== o && q.at && Math.hypot(q.home.x - x, q.home.z - z) < 4)) continue;
      const y = floor(x, z);
      if (free(x, y, z)) { o.out = turn; return o.home.set(x, y, z).clone(); }
    }
    return null;
  };
  const toward = (o: One, me: { x: number; z: number }) => Math.atan2(me.x - o.at!.x, me.z - o.at!.z);
  /** A few hops to a free place near its spot, or null if the first place it thinks of isn't free. Then it thinks again a little later. */
  const trip = (o: One, me: { x: number; z: number }): Trip | null => {
    const a = Math.random() * Math.PI * 2, far = RANGE * Math.sqrt(Math.random()), from = o.at!.clone(), to = new THREE.Vector3(o.home.x + Math.sin(a) * far, 0, o.home.z + Math.cos(a) * far), long = Math.hypot(to.x - from.x, to.z - from.z), hops = Math.round(long / HOP);
    if (!hops) return null;
    const high = [from.y];
    to.y = floor(to.x, to.z);
    if (!room(to.x, to.y, to.z, ROOM) || roads.edge(to.x, to.z) < Math.min(2, roads.edge(o.home.x, o.home.z))) return null;
    for (let i = 1; i <= hops; i++) {
      const { x, y, z } = from.clone().lerp(to, i / hops), low = floor(x, z);
      // Not up a step, and not through anybody.
      if (Math.abs(low - y) > 0.15 || Math.abs(low - from.y) > 0.4 || Math.hypot(x - me.x, z - me.z) < APART || !free(x, low, z)) return null;
      if (people().some((p) => Math.hypot(p.x - x, p.z - z) < CROWD)) return null;
      high.push(low);
      if (all.some((q) => q !== o && q.at && Math.min(Math.hypot(q.at.x - x, q.at.z - z), q.trip ? Math.hypot(q.trip.to.x - x, q.trip.to.z - z) : Infinity) < BESIDE)) return null;
    }
    return { from, to, hops, high, t: 0 };
  };
  const bring = async (o: One, me: { x: number; z: number }) => {
    o.coming = true;
    try {
      const { kind } = o.pet;
      if (!files.has(kind)) files.set(kind, load(`${folder}${kind}.glb`));
      const file = await files.get(kind)!;
      if (gone || !o.wanted || !o.at) return;
      o.body = petOf(file, uniforms, ACTS[kind].high);
      o.body.mesh.scale.setScalar(SIZE);
      o.shade = new THREE.Mesh(flat, dark); o.shade.scale.set(1.42, 1, 1.42);
      o.label = labelOf(); o.label.name(called(o.pet));
      o.turn = toward(o, me); pose(o);
      scene.add(o.body.mesh, o.shade, o.label.sprite);
      if (o.pet.on === "start" && welcome && o.hello === null) { o.speech = speechOf(welcome); scene.add(o.speech.sprite); }
    } catch { files.delete(o.pet.kind); o.tries++; } finally { o.coming = false; }
  };
  const pose = (o: One) => {
    const { mesh, parts } = o.body!, at = o.at!;
    ACTS[o.pet.kind].act(parts, time + o.own, o.joke);
    // In the air it is long, and where it lands it is flat for a moment.
    const k = o.trip ? (o.trip.t / TAKES) % 1 : 0, up = o.trip ? Math.max(0, Math.sin(((k - 0.15) / 0.7) * Math.PI)) : 0, flat = o.trip ? (up ? -0.05 * up : 0.09 * Math.sin((k < 0.5 ? k : 1 - k) / 0.15 * Math.PI)) : 0;
    mesh.position.set(at.x, at.y + HIGH * up, at.z); mesh.rotation.y = o.turn; mesh.scale.set(SIZE * (1 + flat / 2), SIZE * (1 - flat), SIZE * (1 + flat / 2));
    // The patch stays under whoever walks away.
    const root = parts.middle(), s = Math.sin(o.turn) * SIZE, c = Math.cos(o.turn) * SIZE;
    o.shade!.position.set(at.x + root.x * c + root.z * s, at.y + 0.02, at.z + root.z * c - root.x * s);
  };
  /** The pet at the end of a ray, for somebody who is near enough. */
  const under = (ray: THREE.Ray): One | null => {
    let hit: One | null = null, near = Infinity;
    for (const o of all) if (o.body && o.far <= HEARS) {
      const high = (ACTS[o.pet.kind].high * SIZE) / 2, middle = o.body.parts.middle().clone().multiplyScalar(SIZE).applyAxisAngle(THREE.Object3D.DEFAULT_UP, o.turn).add(o.at!);
      const at = ray.intersectSphere(new THREE.Sphere(middle, Math.max(1, high)), new THREE.Vector3()), far = at ? at.distanceTo(ray.origin) : Infinity;
      if (far < near) { hit = o; near = far; }
    }
    // Nobody hears it through a wall.
    for (let d = 0.5; hit && d < near; d += 0.5) { const { x, y, z } = ray.at(d, head); if (world.push({ x, y, z }, 0.05, 0.1)) hit = null; }
    return hit;
  };
  return {
    /** `me` is where the visitor is, and `speed` how fast they go, in meters per second. */
    follow(dt: number, me: { x: number; y: number; z: number }, speed: number, camera: THREE.PerspectiveCamera) {
      const calm = still();
      if (!calm) time += dt;
      if ((since += dt) > 0.4) {
        since = 0;
        // One at a time, because looking for room among many walls takes a moment.
        const next = lost.shift();
        if (next && !(next.spots = find(next.pet))) lost.push(next);
        for (const o of all) {
          if (!o.at && !o.spots?.length) { o.far = Infinity; continue; }
          const [x, z] = o.at ? [o.at.x, o.at.z] : o.spots![0]; o.far = Math.hypot(x - me.x, z - me.z);
          if (o.far < SEEN && o.at === undefined) o.at = settle(o);
        }
        const shown = all.filter((o) => o.at && o.far < SEEN * (o.wanted ? 1.15 : 1)).sort((a, b) => a.far - b.far).slice(0, SHOWN);
        for (const o of all) if (!shown.includes(o)) { if (o.wanted) strip(o); } else { o.wanted = true; if (!o.body && !o.coming && o.tries < 3) void bring(o, me); }
      }
      let first: One | null = null, greets = false;
      for (const o of all) if (o.speech && o.at) {
        // It welcomes people once, before anybody tells a joke.
        if (o.hello === null && Math.hypot(o.at.x - me.x, o.at.z - me.z) < GREET) o.hello = 0; else if (o.hello !== null) o.hello += dt;
        if (o.hello !== null && o.hello > HELLO) { o.speech.dispose(); o.speech = null; } else if (o.hello !== null) greets = true;
      }
      for (const o of all) if (o.body) { o.far = Math.hypot(o.at!.x - me.x, o.at!.y - me.y, o.at!.z - me.z); if (o.far < MEET && o.rest <= 0 && (!first || o.far < first.far)) first = o; }
      pause = greets || all.some((o) => o.answer) || all.some((o) => o.joke !== null) ? PAUSE : pause - dt;
      for (const o of all) {
        if (!o.body) continue;
        const near = o.far < MEET;
        // Whoever left and comes back hears it again sooner.
        if (!near && o.far > MEET * 1.6 && o.met) { o.met = false; o.rest = Math.min(o.rest, 3); }
        if (o.joke === null) {
          o.rest -= dt;
          if (o.answer) o.answer.t += dt;
          // Whoever was clicked talks first. Then it jokes.
          const talks = o.answer !== null && o.answer.t < TALK, due = !calm && !talks && (o.answer !== null || (o === first && pause <= 0 && speed < 5));
          if (calm && !talks) hush(o);
          if (o.trip) {
            const { from, to, hops, high } = o.trip; o.trip.t += dt;
            // It moves only while it is in the air.
            const n = Math.min(hops, o.trip.t / TAKES), whole = Math.min(hops - 1, Math.floor(n)), part = Math.min(1, Math.max(0, (n - whole - 0.15) / 0.7));
            o.at!.lerpVectors(from, to, (whole + part) / hops); o.at!.y = high[whole] + (high[whole + 1] - high[whole]) * part;
            if (n >= hops) { o.trip = null; o.stay = 2.5 + Math.random() * 3.5; }
          } else if (!due && !talks && !calm && (o.stay -= dt) < 0) { o.trip = trip(o, me); if (!o.trip) o.stay = 0.5; }
          // It always looks at the visitor.
          const by = turned(o.turn, toward(o, me));
          if (!calm) o.turn += by * (1 - Math.exp(-dt * 5));
          // By itself only one at a time, and not for somebody who drives past. Whoever was clicked doesn't wait for the others.
          if (due && !o.trip && Math.abs(by) < 0.35) { o.joke = 0; o.met = true; hush(o); }
        } else if ((o.joke += dt) >= ACTS[o.pet.kind].long) { o.joke = null; o.rest = REST; }
        pose(o);
        head.set(o.at!.x, o.at!.y + ACTS[o.pet.kind].high * SIZE + 0.16, o.at!.z);
        // On a phone the name stays large enough to read.
        o.label!.step(head, camera.position, named() && o.joke === null && !o.speech && !o.answer && o.far < NAMED, Math.max(0.45, fits(camera) * 0.5));
        o.answer?.speech.step(head, camera.position, o.answer.t, TALK, fits(camera));
        o.speech?.step(head, camera.position, o.hello, HELLO, fits(camera));
      }
    },
    /** Somebody clicked. The pet under it answers, and then tells its joke. Gives whether there was one. */
    tap(ray: THREE.Ray) {
      const hit = under(ray);
      if (!hit) return false;
      if (hit.joke !== null || !lines.length) return true;
      const others = lines.filter((l) => l !== said); said = others[Math.floor(Math.random() * others.length)] ?? lines[0];
      hush(hit); hit.answer = { speech: speechOf(said), t: 0 }; scene.add(hit.answer.speech.sprite);
      if (hit.speech) { hit.speech.dispose(); hit.speech = null; hit.hello = HELLO; }
      return true;
    },
    /** Whether a click there would reach a pet. */
    under: (ray: THREE.Ray) => under(ray) !== null,
    /** Whether a pet lives there, so simulated people walk around it. */
    lives: (x: number, z: number, r: number) => all.some((o) => o.at && Math.hypot(o.home.x - x, o.home.z - z) < LEFT + r),
    /** The ones that are drawn now, for tests and for whoever wants to know. */
    shown: () => all.filter((o) => o.body).map((o) => ({ by: o.pet.by, kind: o.pet.kind, x: o.at!.x, y: o.at!.y, z: o.at!.z, far: o.far, joke: o.joke, talks: o.answer !== null })),
    /** Where somebody's pet lives, and which way is away from its wall. Until it has `settled`, that is only its best guess. Undefined while nothing is known, and null when it has no room or there is none. */
    home(by: string): { x: number; y: number; z: number; out: number; settled: boolean } | null | undefined {
      const o = all.find((q) => q.pet.by.toLowerCase() === by.toLowerCase());
      if (!o || o.at === null || (o.spots && !o.spots.length)) return null;
      if (o.at) return { x: o.home.x, y: o.home.y, z: o.home.z, out: o.out, settled: true };
      return o.spots ? { x: o.spots[0][0], y: 0, z: o.spots[0][1], out: o.spots[0][2], settled: false } : undefined;
    },
    clear() { for (const o of all) strip(o); since = 1; },
    dispose() { gone = true; for (const o of all) strip(o); for (const f of files.values()) void f.then(petGone, () => {}); dark.dispose(); flat.dispose(); },
  };
}
