import * as THREE from "three";
import type { SceneData } from "../build.ts";
import { addTraveler } from "../beside.ts";
import type { buildLight } from "../light.ts";
import { loadAvatar } from "./avatar.ts";
import { aboveHead, arrowOf, fits, GUIDE, labelOf, NAME } from "./bubble.ts";
import type { shelfOf } from "./others.ts";
import { strollOf } from "./stroll.ts";
import { edgeOf, nearestOf } from "./track.ts";

/** A contributor's own avatar, left at a spot with a few words. They aren't here now, so they never count as someone who is. `x` and `z` are in the scene's meters, `high` is how far above the ground they stand, and `turn` is where they look. */
export type Guide = { id: string; avatar: string; says: string; x: number; z: number; high: number; turn: number; wander: number };
/** The word for reporting a guide, and who left it, with `{name}` where their username goes. */
export type GuideSay = { report: string; by: string };
type Avatar = Awaited<ReturnType<typeof loadAvatar>>;
type One = { /** Seconds since their body last moved, and on which frames it does far away. */ late: number; odd: number; guide: Guide; far: number; y: number; turn: number; body: Avatar | null; wanted: boolean; coming: boolean; tries: number; grown: number; label: ReturnType<typeof labelOf> | null; words: ReturnType<typeof wordsOf> | null; stroll: ReturnType<typeof strollOf>; /** Where they are now. */ now: THREE.Vector3 };

/** How many guides are drawn, how far away, and from where they turn to someone and speak, in meters. */
export const GUIDES = 4, SEEN = 80, MEET = 5;
/** Whoever is this close has found the guide they were looking for. */
const FOUND = 4;
const WIDE = 420, LINE = 46, BY = 40, REPORT = 52;

/** What a guide says, on a light plate over their head, with who left it and a way to report it right below. It is drawn as plain letters. */
function wordsOf(text: string, by: string, report: string) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, font = "500 34px system-ui, sans-serif", lines: string[] = [];
  g.font = font;
  // Whole words where a language has spaces, and otherwise wherever a word ends.
  const parts: string[] = [];
  // A comma or a full stop stays with the word before it, and a line never begins with one.
  for (const { segment, isWordLike } of typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }).segment(text) : text.split(/(?<=\s)/).map((segment) => ({ segment, isWordLike: true }))) if (parts.length && !isWordLike && !/\p{Extended_Pictographic}|\p{Ps}|\p{Pi}/u.test(segment)) parts[parts.length - 1] += segment; else parts.push(segment);
  let line = "";
  for (const part of parts) {
    if (line && g.measureText((line + part).trimEnd()).width > WIDE) { lines.push(line.trim()); line = ""; }
    line += part;
    // One very long word goes on in the next line.
    while (g.measureText(line).width > WIDE && [...line].length > 1) { let cut = [...line]; while (cut.length > 1 && g.measureText(cut.join("")).width > WIDE) cut = cut.slice(0, -1); lines.push(cut.join("")); line = [...line].slice(cut.length).join(""); }
  }
  if (line.trim()) lines.push(line.trim());
  const small = "500 27px system-ui, sans-serif", widest = Math.max(...lines.map((l) => g.measureText(l).width));
  g.font = small;
  const wide = Math.ceil(Math.max(widest, Math.min(WIDE, g.measureText(by).width))) + 56, high = lines.length * LINE + 40 + BY + REPORT;
  canvas.width = wide; canvas.height = high;
  g.font = font;
  g.fillStyle = GUIDE.plate;
  g.beginPath(); g.roundRect(0, 0, wide, high, 26); g.fill();
  g.fillStyle = GUIDE.ink; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, wide / 2, 20 + LINE * (i + 0.5)));
  g.font = small;
  g.fillText(by, wide / 2, 20 + LINE * lines.length + BY / 2, wide - 40);
  // Small and underlined, like a link.
  g.globalAlpha = 0.8;
  const y = high - REPORT / 2 - 8, half = Math.min(g.measureText(report).width, wide - 40) / 2;
  g.fillText(report, wide / 2, y, wide - 40);
  g.fillRect(wide / 2 - half, y + 16, half * 2, 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.NoColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 24;
  sprite.visible = false;
  return {
    sprite,
    /** Whether a ray meets the plate, and there the line to report it. */
    hit(caster: THREE.Raycaster): "words" | "report" | null {
      const uv = sprite.visible ? caster.intersectObject(sprite)[0]?.uv : null;
      return uv ? (uv.y < (REPORT + 8) / high ? "report" : "words") : null;
    },
    step(head: THREE.Vector3, eye: THREE.Vector3, scale: number) {
      sprite.visible = true;
      const size = (Math.max(2.4, eye.distanceTo(head)) * NAME * 0.44 * scale) / LINE;
      sprite.scale.set(wide * size, high * size, 1);
      sprite.position.copy(head);
    },
    dispose() { sprite.removeFromParent(); map.dispose(); sprite.material.dispose(); },
  };
}

/** Whether a spot is dry land, from the shapes of the water near someone's own spot. */
function dryOf(land: Pick<SceneData, "water" | "land" | "inland" | "islands">, x: number, z: number, r: number) {
  const around = (rings: number[][]) => rings.filter((ring) => { let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity; for (let i = 0; i < ring.length; i += 2) { w = Math.min(w, ring[i]); e = Math.max(e, ring[i]); s = Math.min(s, ring[i + 1]); n = Math.max(n, ring[i + 1]); } return w / 2 <= x + r && e / 2 >= x - r && -n / 2 <= z + r && -s / 2 >= z - r; });
  const within = (rings: number[][], px: number, pz: number) => rings.some((r) => { let is = false; const a = px * 2, b = -pz * 2; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > b !== r[j + 1] > b && a < ((r[j] - r[i]) * (b - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) is = !is; return is; });
  const water = around(land.water), islands = around(land.islands), coastal = !land.inland && land.land.length > 0, shore = coastal ? around(land.land) : [];
  return (px: number, pz: number) => within(islands, px, pz) || (!within(water, px, pz) && (!coastal || within(shore, px, pz)));
}

/** The guides of a city. Only the nearest few are ever drawn, and only while real people leave room for them. */
export function guidesOf({ scene, light, renderer, folder, shelf, ground, floor, push, road, land, room, say }: {
  scene: THREE.Scene; light: ReturnType<typeof buildLight>["uniforms"]; renderer: THREE.WebGLRenderer; folder: string; shelf: ReturnType<typeof shelfOf>;
  ground: (x: number, z: number) => number;
  /** What someone at this height stands on. */
  floor: (x: number, y: number, z: number) => number;
  /** Moves a spot out of walls, trees and posts, and says whether it had to. */
  push: (p: { x: number; y: number; z: number }) => boolean;
  /** Meters to the edge of the nearest street, and below zero on it. */
  road: (x: number, z: number) => number;
  land: Pick<SceneData, "water" | "land" | "inland" | "islands">;
  /** How many more bodies may be drawn beside those of real people. */
  room: () => number;
  /** What stands below a guide's words, in the visitor's language. */
  say: GuideSay;
}) {
  const all = new Map<string, One>(), still = matchMedia("(prefers-reduced-motion: reduce)"), head = new THREE.Vector3(), local = new THREE.Vector3(), spot = new THREE.Vector3(), arrow = arrowOf(GUIDE.arrow);
  addTraveler(scene, arrow.sprite);
  let gone = false, since = 1, sought: string | null = null, met: string | null = null, queue = Promise.resolve(), waiting: One[] = [], beat = 0;
  const strip = (o: One) => { o.wanted = false; o.body?.dispose(); o.body = null; o.label?.dispose(); o.label = null; o.words?.dispose(); o.words = null; o.grown = 0; };
  const here = (o: One) => !gone && o.wanted && all.get(o.guide.id) === o;
  /** One at a time, so several in one spot never hold up the picture. */
  const dress = (o: One) => {
    if (o.body || o.coming || o.tries > 2) return;
    o.coming = true;
    queue = queue.then(async () => {
      if (!here(o)) return;
      const made = await loadAvatar(folder, o.guide.avatar, renderer, light, shelf);
      if (!here(o)) return made.dispose();
      o.body = made;
      o.label = labelOf(GUIDE);
      o.label.name(o.guide.id);
      made.group.scale.setScalar(0.01);
      made.hover(false, false, 0, 0, 0);
      addTraveler(scene, made.group, o.label.sprite);
      await new Promise((r) => setTimeout(r, 30));
    }).catch(() => { o.tries++; }).finally(() => { o.coming = false; });
  };
  /** The height of their own spot. A height that leads to nothing to stand on puts them on the ground, never in the air. */
  const base = (g: Guide) => floor(g.x, ground(g.x, g.z) + g.high, g.z);
  const make = (g: Guide): One => {
    let dry: ReturnType<typeof dryOf> | null = null;
    const free = (dx: number, dz: number) => {
      const x = g.x + dx, z = g.z + dz, y = o.y, before = floor(g.x + dx * 0.9, y, g.z + dz * 0.9), next = floor(x, y, z);
      // A curb is fine, and a step or a drop isn't.
      if (Math.abs(next - before) > 0.35 || Math.abs(next - y) > 1.2 || road(x, z) < 0.4 || push({ x, y: next, z })) return false;
      return next > ground(x, z) + 1 || (dry ??= dryOf(land, g.x, g.z, g.wander))(x, z);
    };
    const o: One = { late: 0, odd: all.size % 2, guide: g, far: Infinity, y: base(g), turn: g.turn, body: null, wanted: false, coming: false, tries: 0, grown: 0, label: null, words: null, stroll: strollOf(g.id, g.wander, free), now: new THREE.Vector3(g.x, 0, g.z) };
    o.now.y = o.y;
    return o;
  };
  const same = (a: Guide, b: Guide) => (Object.keys(a) as (keyof Guide)[]).every((k) => a[k] === b[k]);
  return {
    /** The city's guides from now on. Whoever stays the same stays as they are. */
    set(list: Guide[]) {
      const next = new Set(list.map((g) => g.id));
      for (const [id, o] of all) if (!next.has(id)) { all.delete(id); strip(o); }
      for (const g of list) { const had = all.get(g.id); if (had && same(had.guide, g)) continue; if (had) strip(had); all.set(g.id, make(g)); }
      if (sought && !next.has(sought)) sought = null;
      since = 1;
    },
    /** The nearest ones, with how far they are in meters. */
    near(me: { x: number; y: number; z: number }, most: number, reach = Infinity) {
      return [...all.values()].map((o) => ({ id: o.guide.id, avatar: o.guide.avatar, x: o.now.x, z: o.now.z, far: Math.hypot(o.now.x - me.x, o.now.y - me.y, o.now.z - me.z) })).filter((o) => o.far < reach).sort((a, b) => a.far - b.far).slice(0, most);
    },
    /** Shows the way to one of them until someone gets there, or to nobody with null. */
    seek(id: string | null) { sought = id && all.has(id) ? id : null; },
    get sought() { return sought; },
    /** Whoever is drawn under a ray, and nearer than `far` meters says is blocked. `report` is true on the line below their words. */
    under(caster: THREE.Raycaster, blocked: (far: number) => boolean): { id: string; report: boolean } | null {
      const { origin, direction } = caster.ray;
      // The words are drawn over everything, so they come first.
      for (const o of all.values()) { const on = o.words?.hit(caster); if (on) return { id: o.guide.id, report: on === "report" }; }
      let best: string | null = null, near = Infinity;
      for (const o of all.values()) {
        if (!o.body) continue;
        // The nearest point of the ray to the middle of their body, which is about 1.8 m tall.
        const flat = direction.x ** 2 + direction.z ** 2, t = flat ? ((o.now.x - origin.x) * direction.x + (o.now.z - origin.z) * direction.z) / flat : -1;
        if (t < 0 || t > near) continue;
        const y = origin.y + direction.y * t - o.now.y, wide = Math.hypot(origin.x + direction.x * t - o.now.x, origin.z + direction.z * t - o.now.z);
        // Far away a finger needs a little more room.
        if (wide < 0.45 + t * 0.008 && y > -0.2 && y < 2.3) { best = o.guide.id; near = t; }
      }
      return best && !blocked(near - 0.5) ? { id: best, report: false } : null;
    },
    get drawn() { let n = 0; for (const o of all.values()) if (o.body) n++; return n; },
    /** `show` says whether anything is written over their heads, as in a picture. `now` is the time of day, in seconds. */
    step(dt: number, me: THREE.Vector3, camera: THREE.PerspectiveCamera, boost: number, show = true, now = Date.now() / 1000) {
      arrow.sprite.visible = false;
      if (!all.size) return;
      since += dt;
      if (since > 0.5) {
        since = 0;
        met = null;
        let close = MEET;
        for (const o of all.values()) { o.far = Math.hypot(o.now.x - me.x, o.now.y - me.y, o.now.z - me.z); if (o.far < close) { close = o.far; met = o.guide.id; } }
        const near = new Set(nearestOf([...all.values()].filter((o) => o.far < SEEN * 1.1).map((o) => ({ who: o, far: o.far, shown: o.wanted, car: false })), Math.max(0, Math.min(GUIDES, room())), SEEN, 0));
        for (const o of all.values()) if (!near.has(o) && o.wanted) strip(o);
        waiting = [...near].filter((o) => !o.body && !o.coming).sort((a, b) => a.far - b.far);
        if (sought && all.get(sought)!.far < FOUND) sought = null;
      }
      // One newcomer in a frame, because finding out where someone can walk takes a moment.
      const next = waiting.shift();
      if (next && all.get(next.guide.id) === next) {
        if (!next.wanted) { next.wanted = true; next.y = base(next.guide); const s = still.matches ? null : next.stroll(now); next.now.set(next.guide.x + (s?.x ?? 0), next.y, next.guide.z + (s?.z ?? 0)); }
        dress(next);
      }
      const eye = camera.position, fit = fits(camera), high = Math.tan((camera.fov * Math.PI) / 360);
      beat++;
      for (const o of all.values()) {
        const { body, guide: g } = o;
        if (!body) continue;
        const talks = met === g.id, s = still.matches ? null : o.stroll(now), x = g.x + (s?.x ?? 0), z = g.z + (s?.z ?? 0);
        // Whoever comes close is worth a stop. Afterwards they catch up with their walk, a little faster.
        const dx = x - o.now.x, dz = z - o.now.z, left = Math.hypot(dx, dz), go = talks ? 0 : Math.min(left, dt * (left > 0.3 ? 1.8 : 1.3)), walks = go > dt * 0.3;
        if (left > 0) { o.now.x += (dx / left) * go; o.now.z += (dz / left) * go; }
        if (walks || o.grown < 1) o.now.y = walks ? floor(o.now.x, o.now.y, o.now.z) : left < 0.1 && !s?.x && !s?.z ? o.y : floor(o.now.x, o.now.y, o.now.z);
        const want = talks ? Math.atan2(me.x - o.now.x, me.z - o.now.z) : walks ? Math.atan2(dx, dz) : s?.turn ?? g.turn;
        o.turn += Math.atan2(Math.sin(want - o.turn), Math.cos(want - o.turn)) * Math.min(1, dt * 5);
        o.grown = Math.min(1, o.grown + dt * 4);
        body.group.position.copy(o.now);
        body.group.rotation.set(0, o.turn, 0);
        body.group.scale.setScalar(Math.max(0.01, o.grown));
        if (walks) body.play("run", 0.5, -0.1); else body.play("idle");
        body.bright(boost);
        // Nobody blocks the view of someone standing in the same spot, and whoever is out of view isn't drawn.
        const away = eye.distanceTo(head.copy(o.now).setY(o.now.y + 1.2));
        local.copy(head).applyMatrix4(camera.matrixWorldInverse);
        body.group.visible = away > 1.2 && (away < 6 || (local.z < 0 && Math.abs(local.x) < -local.z * high * camera.aspect + 2));
        // Far away nobody sees every second step.
        o.late += dt;
        if (body.group.visible && (away < 30 || (beat + o.odd) % 2 === 0)) { body.step(Math.min(o.late, 0.1)); o.late = 0; }
        head.set(o.now.x, o.now.y + aboveHead("walk"), o.now.z);
        const tall = o.label!.step(head, eye, show && eye.distanceTo(head) > 1.5, 0.55 * fit);
        if (talks && show) {
          if (!o.words) { o.words = wordsOf(g.says, say.by.replace("{name}", () => g.id), say.report); addTraveler(scene, o.words.sprite); }
          head.y += tall;
          // Their lines are short enough for a phone held upright, where smaller letters would be too hard to read.
          o.words.step(head, eye, 1);
        } else if (o.words) o.words.sprite.visible = false;
      }
      const to = sought && show ? all.get(sought) : null;
      if (!to) return;
      const up = Math.tan((camera.fov * Math.PI) / 360), across = up * camera.aspect;
      head.set(to.now.x, to.now.y + 2.6, to.now.z);
      const edge = edgeOf(...local.copy(head).applyMatrix4(camera.matrixWorldInverse).toArray(), across, up), ahead = camera.near * 2 + 5, size = NAME * 0.8 * fit * ahead;
      if (edge) arrow.show(spot.set(edge.x * across * ahead - (Math.sign(edge.x || 1) * size) / 2, edge.y * up * ahead, -ahead).applyMatrix4(camera.matrixWorld), size, edge.turn);
      else {
        // In view, it points down at them, however far.
        const far = eye.distanceTo(head);
        if (far > 200) head.sub(eye).multiplyScalar(200 / far).add(eye);
        arrow.show(head.setY(head.y + Math.min(far, 200) * NAME * 0.9), Math.min(far, 200) * NAME * 0.8 * fit, -Math.PI / 2);
      }
    },
    dispose() { gone = true; for (const o of all.values()) strip(o); all.clear(); arrow.dispose(); },
  };
}
