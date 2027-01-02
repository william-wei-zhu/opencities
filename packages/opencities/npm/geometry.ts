import * as THREE from "three";
import { FACADE, type Look } from "../src/engine/shaders.ts";
import { roofTones } from "../src/engine/styles.ts";

/** Meters from floor to floor. */
const FLOOR = 3.3;

export const hash = (a: number, b: number, c: number) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
/** Turns what the engine's own shader reads into colors and window positions that any standard material understands. */
export function colored(g: THREE.BufferGeometry, look: Look, bare = false) {
  const position = g.getAttribute("position"), wall = g.getAttribute("aWall"), about = g.getAttribute("aBuild"), paint = g.getAttribute("aPaint"), count = position.count;
  const color = new Float32Array(count * 3), uv = new Float32Array(count * 2), made = new Map<string, number[]>(), c = new THREE.Color(), rgb = { r: 0, g: 0, b: 0 };
  const hex = (own: string) => { c.set(own).getRGB(rgb, THREE.SRGBColorSpace); return [rgb.r, rgb.g, rgb.b]; }, walls = look.walls.map(hex), roofs = roofTones(look.roofs).map(hex);
  for (let i = 0; i < count; i++) {
    const roof = wall.getY(i) < 0, seed = about.getX(i), facade = about.getZ(i), tall = about.getW(i), own = paint && paint.getX(i) >= 0;
    const key = `${roof ? 1 : 0} ${seed} ${facade} ${tall > 80 ? 80 : tall < 40 ? 0 : tall} ${own ? `${paint.getX(i)} ${paint.getY(i)} ${paint.getZ(i)}` : ""}`;
    let done = made.get(key);
    if (!done) {
      const pick = hash(seed, 1.7, 4.2), shade = 0.93 + 0.14 * hash(seed, 8.1, 2.6), list = roof ? roofs : walls;
      let tone: number[];
      if (own) { c.setRGB(paint.getX(i), paint.getY(i), paint.getZ(i)).getRGB(rgb, THREE.SRGBColorSpace); const gray = rgb.r * 0.3 + rgb.g * 0.59 + rgb.b * 0.11; tone = [rgb.r, rgb.g, rgb.b].map((v) => (bare ? v : v * 0.75 + gray * 0.25)); }
      else if (facade === FACADE.plant) tone = [0.6, 0.61, 0.62].map((v) => v * (0.85 + 0.3 * pick));
      else {
        tone = list[Math.floor(pick * list.length)].map((v) => v * shade);
        // The same fade to gray as on the roofs of the viewer's own towers.
        if (roof) { const t = Math.min(1, Math.max(0, (tall - 45) / 35)), k = (facade === FACADE.glass ? 1 : t * t * (3 - 2 * t)) * 0.8, gray = tone[0] * 0.3 + tone[1] * 0.59 + tone[2] * 0.11; tone = tone.map((v) => v + (gray - v) * k); }
        // Towers are mostly stone, concrete and metal, rarely brick.
        if (!roof) { const t = Math.min(1, Math.max(0, (tall - 40) / 35)), k = t * t * (3 - 2 * t) * 0.8, gray = (tone[0] * 0.3 + tone[1] * 0.59 + tone[2] * 0.11) * 0.7 + 0.2; tone = tone.map((v, j) => v + ([1.03, 1, 0.95][j] * gray - v) * k); }
        if (!roof && facade === FACADE.glass) tone = tone.map((v, j) => v * 0.45 + [0.45, 0.55, 0.63][j] * 0.55);
      }
      c.setRGB(...(tone.map((v) => Math.min(1, v)) as [number, number, number]), THREE.SRGBColorSpace);
      made.set(key, (done = [c.r, c.g, c.b]));
    }
    color.set(done, i * 3);
    // The corner of the picture is plain wall.
    if (!roof && facade !== FACADE.plain && facade !== FACADE.plant) uv.set([wall.getX(i), wall.getY(i) / FLOOR], i * 2);
  }
  for (const name of ["aWall", "aBuild", "aPaint"]) if (g.getAttribute(name)) g.deleteAttribute(name);
  return g.setAttribute("color", new THREE.BufferAttribute(color, 3)).setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}
