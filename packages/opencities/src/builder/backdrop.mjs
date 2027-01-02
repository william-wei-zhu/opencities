// The mountains behind a city whose map ends before them, such as Bukhansan behind Seoul: finer than the usual country past the edge, with its summits at their real heights and a satellite's colors.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { beyondFor, raisePeaks, stepsOf, toneOf } from "./ground.mjs";
import { sentinelCredit, sentinelPhoto } from "./sentinel.mjs";

/** Raises the summits that the world's heights cut off. */
export function withPeaks(beyond, low, center, peaks) {
  let sum = 0;
  return { ...beyond, steps: stepsOf(raisePeaks(beyond.steps.map((s) => low + (sum += s) / 10), beyond.across, beyond.half, center, peaks), low) };
}

/** As bright as the scene. A satellite's ready-made picture is dark, and its woods are nearly black. */
const curve = Uint8Array.from({ length: 256 }, (_, v) => Math.round(Math.min(1, 1.02 * (v / 255) ** 0.72) * 238));

/** The country past the edge, with its photo written into the place's folder. `reach` and `step` are in meters, and `photo` is the name of a Sentinel-2 picture. */
export async function backdropFor(center, hills, folder, { reach, step, zoom = 12, peaks = [], photo }, say = () => {}) {
  const beyond = withPeaks(await beyondFor(center, hills, { reach, step, zoom }), hills.low ?? 0, center, peaks);
  if (!photo) return { ...beyond, bare: true };
  say(`Reading the satellite picture ${photo}...`);
  const size = 2048, rgb = await (await sentinelPhoto(photo, center, beyond.half, size)).raw().toBuffer(), EVEN = 40;
  for (let i = 0; i < rgb.length; i++) rgb[i] = curve[rgb[i]];
  const raw = { raw: { width: size, height: size, channels: 3 } }, even = toneOf(await sharp(rgb, raw).resize(EVEN, EVEN, { fit: "fill" }).raw().toBuffer(), EVEN);
  const lit = sharp(even(rgb, size, 1), raw);
  writeFileSync(join(folder, "beyond.webp"), await lit.clone().webp({ quality: 66 }).toBuffer());
  writeFileSync(join(folder, "beyond-small.webp"), await lit.clone().resize(1024).webp({ quality: 62 }).toBuffer());
  return beyond;
}

/** The credit for the satellite's picture, if there is one. */
export const backdropCredit = ({ photo } = {}) => photo ? [{ ...sentinelCredit(photo.split("_")[2].slice(0, 4)), used: "Colors of the country beyond the map" }] : [];

/** Adds credits to the end of a place's list, or renews the ones for the same use, and keeps the rest of its file as it is written. */
export function addSources(folder, sources) {
  const file = join(folder, "place.json");
  for (const s of sources) {
    const text = readFileSync(file, "utf8"), all = JSON.parse(text).sources;
    if (all.some((o) => o.name === s.name && o.used === s.used)) continue;
    const start = text.search(/^ *"sources": \[$/m), end = start + text.slice(start).search(/\n *\](,?)\n/), by = text.slice(start).match(/^ */)[0] + "  ";
    const old = all.find((o) => o.used === s.used && o.url === s.url);
    if (old) { const at = text.indexOf(JSON.stringify(old.name), start); writeFileSync(file, text.slice(0, at) + JSON.stringify(s.name) + text.slice(at + JSON.stringify(old.name).length)); }
    else writeFileSync(file, `${text.slice(0, end)},\n${JSON.stringify(s, null, 2).replace(/^/gm, by)}${text.slice(end)}`);
  }
}

/** Gives a place that is already built the mountains behind it, and changes nothing else. */
export async function addBackdrop(folder, options, say = () => {}) {
  const at = (n) => join(folder, n), read = (n) => JSON.parse(readFileSync(at(n), "utf8"));
  if (!existsSync(at("scene.json"))) throw new Error(`${folder} has no scene.json.`);
  const scene = read("scene.json"), place = read("place.json");
  if (!scene.hills) throw new Error("This map is flat, so nothing past its edge can be drawn.");
  scene.beyond = await backdropFor(place.center, scene.hills, folder, options, say);
  writeFileSync(at("scene.json"), JSON.stringify(scene));
  addSources(folder, backdropCredit(options));
  return scene.beyond;
}
