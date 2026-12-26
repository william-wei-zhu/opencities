// Where everything on Fremont Street stands. Shared by the models and the lights.
// `t` is meters from Main Street toward Las Vegas Boulevard, and `s` is meters to the northeast side. Up is over the street.
import { readFileSync } from "node:fs";
import { groundFrom } from "../../../packages/opencities/src/builder/bridges.mjs";

const { cos, PI } = Math, folder = new URL("../../../places/us/las-vegas/", import.meta.url), CENTER = JSON.parse(readFileSync(new URL("place.json", folder), "utf8")).center, ground = groundFrom(JSON.parse(readFileSync(new URL("scene.json", folder), "utf8")).hills);
const NORTH = 111_320, EAST = NORTH * cos((CENTER[0] * PI) / 180), START = [1505, 4640], ALONG = [0.88541, -0.46483], ASIDE = [0.46483, 0.88541];
export const plan = (t, s) => [START[0] + ALONG[0] * t + ASIDE[0] * s, START[1] + ALONG[1] * t + ASIDE[1] * s], street = (t, s = -4.5) => ground(plan(t, s).map((v) => v * 2));
export const spot = (t, s) => { const [x, y] = plan(t, s); return [CENTER[0] + y / NORTH, CENTER[1] + x / EAST].map((v) => Math.round(v * 1e7) / 1e7); };
/** The canopy as the laser scan sees it: from where to where, its middle line, half its width, and its height over the street by distance from the middle. */
export const CANOPY = { from: 8, to: 442, mid: -4.5, half: 15.2, curve: [[0, 27.9], [4, 27.3], [8, 25.2], [11, 22.9], [13, 20.8], [15.2, 17.6]] };
/** The middle of the street, where the models have their own zero. */
export const HOME = [225, -4.5];
/** East, up and south of the models' zero. */
export const at = (t, s, up, level = street(t)) => { const [x, y] = plan(t, s), [a, b] = plan(...HOME); return [x - a, up + level - street(...HOME), b - y]; };
/** A wall that faces the street: `side` is 1 for the northeast side and -1 for the southwest. Its spots are meters right of `t`, up, and out from it. */
export const front = (side, t, s) => { const level = street(t); return (x, up, out) => at(t + x * side, s - out * side, up, level); };
/** Eight pairs of columns carry it. */
export const COLUMNS = Array.from({ length: 8 }, (_, i) => 34 + i * 52.3).flatMap((t) => [[t, -4.5 - 8.4], [t, -4.5 + 8.4]]);
