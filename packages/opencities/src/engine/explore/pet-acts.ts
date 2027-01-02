import type { Rig } from "./pet-shape.ts";
import { arc, clamp, during, ease, part, squash, TAU, wobble } from "./pet-time.ts";

// What the pets do. Each joke moves only the joints and the whole animal, stays within 0.75 m, and ends as it began.

/** What all of them do while they wait: they breathe, look around and tilt their heads. During a joke only the breath goes on. */
function wait(c: Rig, time: number, idle: boolean) {
  c.rest();
  if (!idle) return;
  const look = 0.3 * Math.sin(time * 0.6) * ease(Math.min(1, Math.abs(Math.sin(time * 0.35)) * 2));
  c.turn("Neck", 0.04 * Math.sin(time * 1.9), look * 0.5); c.turn("Head", 0, look * 0.6, 0.2 * ease(clamp(Math.sin(time * 0.5) * 3 - 1)));
}
const breath = (time: number) => Math.sin(time * 2.6) * 0.012;
const wings = (c: Rig, up: number) => { c.turn("LeftShoulder", 0, 0, up); c.turn("RightShoulder", 0, 0, -up); };
/** Two legs walk, `much` from 0 to 1. */
const two = (c: Rig, step: number, much: number) => { c.turn("LeftUpLeg", 0.6 * much * Math.sin(step)); c.turn("RightUpLeg", -0.6 * much * Math.sin(step)); };
/** Four legs trot. */
const four = (c: Rig, step: number, much: number) => { for (const [name, s] of [["LeftArm", 1], ["RightUpLeg", 1], ["RightArm", -1], ["LeftUpLeg", -1]] as const) c.turn(name, 0.55 * s * much * Math.sin(step)); };
const wag = (c: Rig, by: number) => { for (const k of [1, 2, 3]) c.turn(`Tail${k}`, 0, 0.35 * by); };

/** A chicken is sure that it can fly. It can't, and it takes a bow all the same. */
function chicken(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const runs = during(j, 0.3, 2.2, 0.2), air = j > 2.2 && j < 3.5 ? 1 : 0, dizzy = during(j, 3.6, 5.2, 0.3), spin = ease(part(j, 5.3, 6.1)), bow = during(j, 6.3, 7.4, 0.3);
  c.root.position.y = 0.62 * arc(j, 2.2, 3.5) + 0.03 * runs * Math.abs(Math.sin(j * 15)); c.root.rotation.set(0.1 * runs - 0.14 * air, spin * TAU, 0.1 * dizzy * Math.sin(j * 6)); squash(c.root, breath(time) + 0.28 * wobble(j, 3.5, 22, 4) - 0.07 * air);
  wings(c, (idle ? 3.5 * Math.max(0, Math.sin(time * 0.9) - 0.9) * Math.abs(Math.sin(time * 22)) : 0) + 0.75 * runs * Math.abs(Math.sin(j * 18)) + air * (0.55 + 0.6 * Math.sin(j * 46)) + 0.6 * bow + 0.5 * Math.sin(spin * Math.PI));
  c.turn("Neck", 0.28 * bow + 0.14 * dizzy * Math.sin(j * 5), 0, 0.15 * dizzy * Math.cos(j * 5)); c.turn("Head", 0.3 * bow - 0.2 * air, 0, 0.15 * dizzy * Math.cos(j * 5)); c.turn("Jaw", 0.35 * Math.max(air, during(j, 3.5, 4, 0.1)));
  two(c, j * 26, runs + 0.6 * air);
}

/** A corgi catches its own tail, nearly. Then it pretends that nothing happened. */
function corgi(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const sees = during(j, 0.2, 1.3, 0.2), chase = ease(part(j, 1.3, 4.1)), runs = Math.sin(chase * Math.PI) ** 0.5 || 0, dizzy = during(j, 4.1, 5.6, 0.25), bow = during(j, 5.7, 7.2, 0.25), happy = Math.max(idle ? 0.7 : 0, bow, sees * 0.6), w = happy * Math.sin(time * 17);
  c.root.position.y = 0.03 * runs * Math.abs(Math.sin(j * 20)); c.root.rotation.set(0.22 * bow, chase * TAU * 4, 0.07 * dizzy * Math.sin(j * 6)); squash(c.root, breath(time));
  c.turn("Hips", 0, 0.1 * w); wag(c, w); c.turn("Neck", -0.3 * bow, 0.55 * sees + 0.5 * runs); c.turn("Head", -0.1 * bow + 0.1 * dizzy * Math.sin(j * 5), 0.5 * sees + 0.4 * runs, 0.2 * dizzy * Math.cos(j * 5)); c.turn("Jaw", 0.05 * happy * (1 + Math.sin(time * 9)));
  four(c, j * 22, runs); for (const s of ["Left", "Right"]) { c.turn(`${s}Arm`, -0.55 * bow); c.turn(`${s}UpLeg`, -0.2 * bow); }
}

/** A duck marches around like a general, and then slips on nothing at all. */
function duck(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const round = part(j, 0.5, 4), a = round * TAU, walks = during(j, 0.4, 4.05, 0.15), salute = during(j, 0, 0.6, 0.15), slips = ease(part(j, 4.05, 4.35)) * (1 - ease(part(j, 6, 6.4))), shakes = during(j, 6.5, 7.3, 0.15), proud = during(j, 7.3, 8.3, 0.2);
  c.root.position.set(0.32 * (Math.cos(a) - 1), 0.02 * walks * Math.abs(Math.sin(j * 9)) + 0.25 * arc(j, 4.05, 4.4) - 0.03 * slips, 0.32 * Math.sin(a)); c.tip(-0.5 * slips, -a, 0.1 * walks * Math.sin(j * 9) + 0.16 * shakes * Math.sin(j * 40), 0); squash(c.root, breath(time) + 0.18 * wobble(j, 4.4, 24, 6));
  two(c, j * 9, 1.1 * walks); for (const s of ["Left", "Right"]) c.turn(`${s}UpLeg`, -1.25 * slips);
  wings(c, 0.9 * slips * (0.6 + 0.4 * Math.sin(j * 24)) + 0.3 * shakes * Math.sin(j * 40) + 0.25 * proud + 0.3 * salute); wag(c, (shakes + (idle ? 0.25 : 0)) * Math.sin(time * 20));
  c.turn("Neck", -0.2 * (walks + proud + salute)); c.turn("Head", 0.12 * walks * Math.sin(j * 18), 0.5 * during(j, 6.4, 7.2, 0.2) * Math.sin(j * 7)); c.turn("Jaw", 0.35 * during(j, 4.1, 4.9, 0.1) + 0.2 * proud * Math.max(0, Math.sin(j * 14)));
}

/** A frog gets ready for the greatest jump of all time. It is two centimeters high. Then it sneezes. */
function frog(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const ready = during(j, 0.3, 3.2, 0.9), shakes = part(j, 1.6, 3) * ready, tickles = during(j, 4.6, 5.9, 0.9), up = arc(j, 5.9, 7.1), air = part(j, 5.9, 7.1);
  c.root.position.set(0.006 * shakes * Math.sin(j * 70), 0.02 * arc(j, 3.2, 3.4) + 0.75 * up, 0); c.tip(-TAU * ease(air) * (air < 1 ? 1 : 0), 0, 0, 0.22 * (air > 0 && air < 1 ? 1 : 0));
  squash(c.root, breath(time) * 1.6 + 0.3 * ready + 0.1 * wobble(j, 3.4, 26, 8) - 0.14 * tickles + 0.3 * wobble(j, 7.1, 20, 4) - 0.1 * up);
  const proud = during(j, 3.5, 4.6, 0.2); c.turn("Head", -0.15 * ready - 0.25 * proud - 0.3 * tickles, 0.4 * proud * Math.sin((j - 3.5) * 5)); c.turn("Jaw", 0.25 * during(j, 5.8, 6.8, 0.08));
  for (const s of ["Left", "Right"]) { c.turn(`${s}Arm`, -0.7 * up); c.turn(`${s}UpLeg`, 0.7 * up); }
}

/** A cat is frightened by its own tail. Nobody saw that. */
function cat(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const walks = during(j, 0.2, 1.6, 0.2), sees = during(j, 1.7, 2.9, 0.2), up = arc(j, 2.9, 3.75), fright = during(j, 2.88, 3.8, 0.05), stares = during(j, 3.9, 5, 0.15), cool = during(j, 5.1, 7.4, 0.35);
  c.root.position.y = 0.6 * up; c.root.rotation.set(0, 0.35 * cool, 0.03 * fright * Math.sin(j * 60)); squash(c.root, breath(time) + 0.16 * during(j, 2.6, 2.9, 0.1) - 0.1 * up + 0.24 * wobble(j, 3.75, 22, 5));
  four(c, j * 8, 0.5 * walks); const flick = idle ? 0.5 * Math.sin(time * 1.9) : 0.8 * sees * Math.sin(j * 5) + 0.6 * cool * Math.sin(j * 2.4); wag(c, flick);
  c.turn("Neck", -0.25 * cool - 0.1 * walks, 0.45 * sees); c.turn("Head", -0.12 * cool + 0.1 * stares, 0.5 * sees + 0.5 * stares * Math.sin(j * 9) - 0.5 * cool); c.turn("Jaw", 0.35 * fright);
  for (const [s, k] of [["Left", 1], ["Right", -1]] as const) { c.turn(`${s}Arm`, -0.7 * fright, 0, 0.45 * k * fright); c.turn(`${s}UpLeg`, 0.7 * fright, 0, 0.45 * k * fright); }
}

/** A turtle sprints. Its legs are a blur, and it gets about as far as its own nose. */
function turtle(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const set = during(j, 0.3, 1.5, 0.25), runs = during(j, 1.5, 4.6, 0.12), far = part(j, 1.5, 4.6), pants = during(j, 4.7, 6.5, 0.25), wins = ease(part(j, 6.6, 7.8));
  c.root.position.set(0, 0.012 * runs * Math.abs(Math.sin(j * 45)) + 0.22 * arc(j, 6.6, 7.8), 0.22 * far * (1 - wins)); c.root.rotation.set(0.07 * set + 0.04 * runs, wins * TAU, 0.03 * runs * Math.sin(j * 40)); squash(c.root, breath(time) + 0.1 * set + pants * (0.06 + 0.05 * Math.sin(j * 11)) + 0.16 * wobble(j, 7.8, 22, 6));
  four(c, j * 42, runs); c.turn("Neck", -0.15 * runs + 0.3 * pants - 0.25 * during(j, 6.6, 8.2, 0.2)); c.turn("Head", -0.12 * set, 0, 0.1 * pants * Math.sin(j * 5)); c.turn("Jaw", pants * (0.12 + 0.1 * Math.sin(j * 11)));
}

/** A pig wants its belly rubbed. Nobody does it, so it does it itself, on its back. */
function pig(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const asks = during(j, 0.2, 1.6, 0.2), over = ease(part(j, 1.7, 2.4)) - ease(part(j, 5.8, 6.5)), lies = during(j, 2.4, 5.8, 0.25), shakes = during(j, 6.7, 7.6, 0.15);
  c.root.position.y = 0.1 * (arc(j, 1.7, 2.4) + arc(j, 5.8, 6.5)); c.tip(0, 0.25 * asks * Math.sin(j * 6), Math.PI * over + 0.2 * lies * Math.sin(j * 7) + 0.1 * shakes * Math.sin(j * 42), 0.3 * Math.min(1, over * 4)); squash(c.root, breath(time) + 0.06 * asks * Math.sin(j * 12) + 0.14 * wobble(j, 6.5, 22, 6));
  four(c, j * 11, lies); c.turn("Head", 0, 0.25 * lies * Math.sin(j * 3.5), 0.35 * asks * Math.sin(j * 4)); c.turn("Jaw", 0.1 * lies * (1 + Math.sin(j * 9))); wag(c, (asks + lies + (idle ? 0.5 : 0)) * Math.sin(time * 15));
}

/** Nothing bothers a capybara. It falls over like a plank, lies there for a while, and is back. */
function capybara(c: Rig, time: number, t: number | null) {
  const j = t ?? -1, idle = t === null; wait(c, time, idle);
  const fall = part(j, 1.6, 2.5) ** 2.6, back = ease(part(j, 6, 7)), over = fall * (1 - back), down = during(j, 2.6, 5.9, 0.2);
  c.tip(0, 0, (Math.PI / 2) * over + 0.05 * during(j, 0.7, 1.6, 0.3) * Math.sin(j * 5) + 0.12 * Math.abs(wobble(j, 2.5, 16, 5)) * -1, 0, -0.17); squash(c.root, breath(time) * (down ? 0.5 : 1) + 0.08 * wobble(j, 7, 20, 6));
  // One leg twitches, once.
  c.turn("RightArm", -0.5 * during(j, 4, 4.5, 0.12) * Math.abs(Math.sin(j * 14))); c.turn("Head", 0, 0.3 * during(j, 4.9, 5.8, 0.25), 0); c.turn("Jaw", 0.07 * during(j, 7.2, 8.4, 0.2) * (1 + Math.sin(j * 9)));
}

/** Every pet: how many seconds its joke takes, how tall it is in meters, and how it moves. KINDS in pet-rules.ts has the same names. */
export const ACTS: Record<string, { long: number; high: number; act: (rig: Rig, time: number, t: number | null) => void }> = {
  chicken: { long: 7.6, high: 0.72, act: chicken }, corgi: { long: 7.4, high: 0.7, act: corgi }, duck: { long: 8.5, high: 0.74, act: duck }, frog: { long: 8.2, high: 0.5, act: frog },
  cat: { long: 7.6, high: 0.68, act: cat }, turtle: { long: 8.4, high: 0.5, act: turtle }, pig: { long: 7.8, high: 0.6, act: pig }, capybara: { long: 8.6, high: 0.66, act: capybara },
};
