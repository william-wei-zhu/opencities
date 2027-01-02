import { Object3D, InstancedMesh } from "three";
import { roadFleet, carMatrix, CAR_PAINTS } from "../src/engine/build.ts";
import { drivesLeft, lanesOf, moveCars, busy, stopsOf, ROUND } from "../src/engine/traffic.ts";
import { KINDS } from "../src/engine/fleet-kinds.ts";
import { cabinOf } from "../src/engine/gondolas.ts";
import { CABIN_HANG, TRAIN_LENGTH } from "../spatial/mover-prototypes.mjs";
import { placement, spotOf } from "../src/engine/lanes.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { lookOf } from "../src/engine/styles.ts";
import { flatten, applyEdits } from "../src/engine/data.ts";
import { boatsOf } from "../src/builder/boats.mjs";
import { BOATS } from "../src/engine/boat-kinds.mjs";
import { buildBoats } from "../src/engine/boats.ts";
import { groundOf } from "../src/engine/hills.ts";
import { buildRails, withLifts } from "../src/engine/rails.ts";
import { mirror } from "./mirror.mjs";
import { checkPoint, collision } from "./collision.mjs";

async function load(id, mode) {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)) throw Error("Invalid place id");
  const read = (name, required = false) => {
    const text = globalThis.asset(`${id}/${name}.json`);
    if (text == null) {
      if (required) throw Error(`Missing ${id}/${name}.json`);
      return null;
    }
    return JSON.parse(text);
  };
  const place = read("place", true), raw = read("scene", true), edits = read("edits");
  const data = edits ? applyEdits(raw, edits, place.center) : raw;
  const country = id.split("/")[0], left = drivesLeft(id);
  const look = lookOf({ ...place, look: place.look ?? read("style") });
  const ground = groundOf(data.hills), skin = { uniforms: {}, defines: {} };
  const flat = flatten(place.center);
  const spot = at => { const [x, y] = flat(at); return [x / 2, -y / 2]; };
  const [x, z] = spot(place.walk?.at ?? place.view?.at ?? place.center);
  const origin = { x, y: ground(x, z), z };
  const output = mirror();
  const tracks = read("rails"), piers = read("piers");
  const options = { place, data, ground, tracks, piers, output };
  if (mode === "collision") return simulation(options, origin, collision(options));
  const lifts = read("lifts");
  const lines = withLifts(tracks, lifts, place.center);
  const rails = tracks || lifts ? await buildRails(lines, ground, skin,
    async () => {}, country, undefined, { id, center: place.center, roads: data.roads, decks: data.decks }) : null;
  const { cars, streets } = roadFleet(data, ground, { country, left });
  const routes = [];
  for (const car of cars) routes[car.route] ??= car;
  const gates = rails?.cross(Array.from(routes, route => route ?? { points: [] }));
  const roads = [...streets, ...data.roads.filter(r => !busy(r))], net = roadsOf(roads);
  const crossings = net.crossings(net.pieces), lengths = new Map(net.pieces.map(p => [p.road, p.from + p.long]));
  const rules = { round: { value: 0 }, stops: roads.map((_, i) =>
    crossings.has(i) && !look.country && !look.concrete ? stopsOf(crossings.get(i), lengths.get(i)) : []) };
  const lanes = lanesOf(cars), seat = new Object3D(), traffic = new InstancedMesh(undefined, undefined, cars.length);
  const position = placement(cars, ground, left), bodies = cars.map(spotOf);
  // The exporter bakes the first profile of each body, not the map's placeholder box.
  const models = KINDS.map(k => KINDS.find(first => first.body === k.body));
  bodies.forEach((body, i) => output.bind("car", models[body.kind].body,
    CAR_PAINTS[i % CAR_PAINTS.length], traffic, i, body, body.kind));
  for (const { mover, kind, mesh, slot } of rails?.coaches() ?? []) {
    const coach = lines.cars[kind], name = coach.look ?? (coach.nose ? "cab" : "coach");
    if (!Object.hasOwn(TRAIN_LENGTH, name)) throw Error(`Unknown train profile ${name}`);
    output.bind("train", name, coach.paint[0], mesh, slot, mover, kind, [1, 1, coach.long / TRAIN_LENGTH[name]]);
  }
  const cabins = new Map();
  rails?.observeCabins?.((mover, mesh, slot, lift, color, hang) => {
    if (!cabins.has(lift)) {
      const nominal = cabinOf({ shuttle: lift.shuttle });
      cabins.set(lift, [mover.wide / nominal.wide, hang / CABIN_HANG, mover.long / nominal.long]);
    }
    output.bind("lift", lift.shuttle ? "shuttle" : "gondola", color, mesh, slot, mover, lift.id, cabins.get(lift));
  });
  rails?.clock(0);
  const file = read("boats") ?? (piers && { boats: boatsOf(piers, data, place) });
  const boats = file && buildBoats(file, ground, skin, true, (mesh, list) => {
    list.forEach((boat, slot) => {
      const tint = mesh.geometry.attributes.aOwn.getX(slot) * 7.13 % 1;
      const color = tint < .7 ? "#e6e6de" : tint < .86 ? "#1a294a" : tint < .93 ? "#214238" : "#7a211f";
      output.bind("boat", BOATS[boat[4]].name, color, mesh, slot);
    });
  });
  let world, collisionError;
  if (mode === "movers-static") {
    // Reuse the edited scene, terrain and track footing, but don't attach
    // the street generators, boat footing or moving carriers.
    try { world = collision({ ...options, rails }); }
    catch (error) { collisionError = String(error); }
  }
  function advance(dt, time, { x, y, z }) {
    rules.round.value = time % ROUND;
    moveCars(cars, dt, rules, lanes, gates);
    rules.who = [{ x, y, z, r: .35 }];
    for (let i = 0; i < cars.length; i++) {
      position(i, bodies[i], dt, rules.who);
      traffic.setMatrixAt(i, carMatrix(seat, bodies[i], models[bodies[i].kind]));
    }
    rails?.update(dt);
  }
  const movers = { advance, dispose() { rails?.dispose(); boats?.dispose(); traffic.dispose(); } };
  const engine = simulation(options, origin, world, movers);
  if (collisionError !== undefined) engine.collisionError = collisionError;
  return engine;
}

function simulation({ place, output }, origin, world, movers) {
  let time = 0;
  function step(dt, input = origin) {
    if (!Number.isFinite(dt) || dt < 0 || dt > .1) throw RangeError("Expected 0–0.1 seconds");
    checkPoint(input);
    const previous = time;
    time += dt;
    movers?.advance(dt, time, input);
    const frame = output.frame(previous, time);
    if (world) frame.landing = world.landing(input);
    return frame;
  }
  return { step, origin, place, output, world, dispose() { movers?.dispose(); } };
}

let current, starting = false;
export async function start(id, mode = "movers-static") {
  if (current || starting) throw Error("Dispose before starting again");
  if (!["movers", "collision", "movers-static"].includes(mode)) throw Error(`Unknown mode ${mode}`);
  starting = true;
  try {
    const engine = await load(id, mode);
    if (engine.collisionError !== undefined) mode = "movers";
    const first = engine.step(0);
    current = engine;
    return { ...first, mode, origin: engine.origin, center: engine.place.center, sources: engine.place.sources,
      omitted: {
        static: "Ground, buildings, trees and infrastructure are baked separately",
        boats: "Waterline transforms only; rig is part of the prototype, fine LOD, waves and rocking are renderer detail",
        cabins: "One affine scale aligns grip and roof; cabin height cannot vary independently of hanger length",
        traffic: "Body poses only; wheel spin, lamps, signals, train doors and livery details need native assets",
        scene: "Sky, weather, lights, reflections, shadows and particles require a renderer",
        roam: "Native motion input only; no avatar, peers, player vehicle, pedestrians, animals or interior simulation",
        detail: "No producers attached for lamps, signs, shop fronts, street markings, grass, trunk collisions or other decorative detail",
        ...(mode === "collision" && { movers: "Static collision only: no moving surfaces or boats" }),
        ...(engine.collisionError !== undefined && { collision: engine.collisionError }),
      } };
  } finally { starting = false; }
}

function active() {
  if (!current) throw Error("No place ready");
  return current;
}
export function step(dt, input) { return active().step(dt, input); }
function world() {
  const { world } = active();
  if (!world) throw Error("Queries require movers-static or collision mode");
  return world;
}
export function heights(x, z) { return world().heights(x, z); }
export function landing(point) { return world().landing(point); }
export function sweep(from, to, radius, tall) { return world().sweep(from, to, radius, tall); }
export function dispose() {
  if (starting) throw Error("Await start before disposal");
  current?.dispose();
  current = undefined;
  return { version: 1, ready: false, reset: true };
}
