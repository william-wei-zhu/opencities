import * as THREE from "three";
import { addTraveler } from "../beside.ts";
import type { buildLight } from "../light.ts";
import { loadAvatar } from "./avatar.ts";
import { aboveHead, arrowOf, fits, GUIDE, labelOf, NAME } from "./bubble.ts";
import type { shelfOf } from "./others.ts";
import { strollOf } from "./stroll.ts";
import { edgeOf, nearestOf } from "./track.ts";

/** The avatar of someone who built here, with a few words. They aren't here now, so they never count as someone who is. `x` and `z` are in the scene's meters, `turn` is where they look. Both kinds walk slowly around that spot. The `host` built the whole place and meets whoever comes in. */
export type Guide = { id: string; /** Whose it is: a GitHub username. */ by: string; avatar: string; says: string; x: number; z: number; /** The height of their spot, when it isn't the ground's. */ y?: number; turn: number; host: boolean };
/** The line to press below a guide's words: `tour` for a host, and `report` for the others. */
export type GuideSay = { report: string; tour: string };
type Avatar = Awaited<ReturnType<typeof loadAvatar>>;
type One = { /** Seconds since their body last moved, and on which frames it does far away. */ late: number; odd: number; guide: Guide; far: number; turn: number; body: Avatar | null; wanted: boolean; coming: boolean; tries: number; grown: number; label: ReturnType<typeof labelOf> | null; words: ReturnType<typeof wordsOf> | null; /** Where they are now. */ at: THREE.Vector3; /** Their walk around their spot, while they are drawn. */ stroll: ReturnType<typeof strollOf> | null; /** Where they look when nobody is close. */ way: number };

/** How many guides are drawn, how far away, and from where they turn to someone and speak, in meters. */
export const GUIDES = 4, SEEN = 80, MEET = 5;
/** Whoever is this close has found the guide they were looking for. */
const FOUND = 4;
/** How wide a few words may be, and how wide many may be where the screen has room. */
const NARROW = 420, WIDE = 760, LINE = 46, LINK = 52, EDGE = 56;
/** The size of one of the plate's dots, from one meter away. */
const DOT = (NAME * 0.44) / LINE;

/** What a guide says, on a light plate over their head, with a line to press right below. It is drawn as plain letters. */
function wordsOf(all: string, link: string, most: number) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, font = "500 34px system-ui, sans-serif", lines: string[] = [];
  g.font = font;
  // The welcome is a line of its own.
  for (const text of all.split("\n")) {
    // Whole words where a language has spaces, and otherwise wherever a word ends.
    const parts: string[] = [];
    // A comma or a full stop stays with the word before it, and a line never begins with one.
    for (const { segment, isWordLike } of typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }).segment(text) : text.split(/(?<=\s)/).map((segment) => ({ segment, isWordLike: true }))) if (parts.length && !isWordLike && !/\p{Extended_Pictographic}|\p{Ps}|\p{Pi}/u.test(segment)) parts[parts.length - 1] += segment; else parts.push(segment);
    let line = "";
    for (const part of parts) {
      if (line && g.measureText((line + part).trimEnd()).width > most) { lines.push(line.trim()); line = ""; }
      line += part;
      // One very long word goes on in the next line.
      while (g.measureText(line).width > most && [...line].length > 1) { let cut = [...line]; while (cut.length > 1 && g.measureText(cut.join("")).width > most) cut = cut.slice(0, -1); lines.push(cut.join("")); line = [...line].slice(cut.length).join(""); }
    }
    if (line.trim()) lines.push(line.trim());
  }
  const small = "500 27px system-ui, sans-serif", widest = Math.max(...lines.map((l) => g.measureText(l).width));
  g.font = small;
  const wide = Math.ceil(Math.max(widest, Math.min(most, g.measureText(link).width))) + EDGE, high = lines.length * LINE + 40 + LINK;
  canvas.width = wide; canvas.height = high;
  g.font = font;
  g.fillStyle = GUIDE.plate;
  g.beginPath(); g.roundRect(0, 0, wide, high, 26); g.fill();
  g.fillStyle = GUIDE.ink; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, wide / 2, 20 + LINE * (i + 0.5)));
  g.font = small;
  // Small and underlined, like a link.
  g.globalAlpha = 0.8;
  const y = high - LINK / 2 - 8, half = Math.min(g.measureText(link).width, wide - 40) / 2;
  g.fillText(link, wide / 2, y, wide - 40);
  g.fillRect(wide / 2 - half, y + 16, half * 2, 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.NoColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 24;
  sprite.visible = false;
  return {
    sprite,
    /** Whether a ray meets the plate, and there the line to press. */
    hit(caster: THREE.Raycaster): "words" | "link" | null {
      const uv = sprite.visible ? caster.intersectObject(sprite)[0]?.uv : null;
      return uv ? (uv.y < (LINK + 8) / high ? "link" : "words") : null;
    },
    /** `x` is how far they stand to the right of the middle of the view, and `side` how far the view reaches there. */
    step(head: THREE.Vector3, eye: THREE.Vector3, x: number, side: number) {
      sprite.visible = true;
      const size = Math.max(2.4, eye.distanceTo(head)) * DOT, w = wide * size;
      sprite.scale.set(w, high * size, 1);
      // It moves over a little rather than run off the screen, as long as it still touches them.
      sprite.center.x = Math.max(0, Math.min(1, Math.min((x + side) / w, Math.max(0.5, (x + w - side) / w))));
      sprite.position.copy(head);
    },
    dispose() { sprite.removeFromParent(); map.dispose(); sprite.material.dispose(); },
  };
}

/** The guides of a city. Only the nearest few are ever drawn, and only while real people leave room for them. */
export function guidesOf({ scene, light, renderer, folder, shelf, ground, floor, clear, room, say }: {
  scene: THREE.Scene; light: ReturnType<typeof buildLight>["uniforms"]; renderer: THREE.WebGLRenderer; folder: string; shelf: ReturnType<typeof shelfOf>;
  ground: (x: number, z: number) => number;
  /** What someone at this height stands on. */
  floor: (x: number, y: number, z: number) => number;
  /** The height of what a walking guide stands on there, or null where they may not go. */
  clear: Parameters<typeof strollOf>[1];
  /** How many more bodies may be drawn beside those of real people. */
  room: () => number;
  /** What stands below a guide's words, in the visitor's language. */
  say: GuideSay;
}) {
  const all = new Map<string, One>(), head = new THREE.Vector3(), local = new THREE.Vector3(), spot = new THREE.Vector3(), arrow = arrowOf(GUIDE.arrow);
  addTraveler(scene, arrow.sprite);
  let gone = false, since = 1, sought: string | null = null, met: string | null = null, queue = Promise.resolve(), beat = 0;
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
      o.label.name(o.guide.by);
      made.group.scale.setScalar(0.01);
      made.hover(false, false, 0, 0, 0);
      addTraveler(scene, made.group, o.label.sprite);
      await new Promise((r) => setTimeout(r, 30));
    }).catch(() => { o.tries++; }).finally(() => { o.coming = false; });
  };
  const base = (g: Guide) => floor(g.x, g.y ?? ground(g.x, g.z), g.z);
  const make = (g: Guide): One => { const y = base(g); return { late: 0, odd: all.size % 2, guide: g, far: Infinity, turn: g.turn, body: null, wanted: false, coming: false, tries: 0, grown: 0, label: null, words: null, at: new THREE.Vector3(g.x, y, g.z), stroll: null, way: g.turn }; };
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
      return [...all.values()].map((o) => ({ id: o.guide.id, by: o.guide.by, avatar: o.guide.avatar, x: o.at.x, z: o.at.z, far: Math.hypot(o.at.x - me.x, o.at.y - me.y, o.at.z - me.z) })).filter((o) => o.far < reach).sort((a, b) => a.far - b.far).slice(0, most);
    },
    /** Shows the way to one of them until someone gets there, or to nobody with null. */
    seek(id: string | null) { sought = id && all.has(id) ? id : null; },
    get sought() { return sought; },
    /** Whoever is drawn under a ray, and nearer than `far` meters says is blocked. `link` is true on the line to press below their words. */
    under(caster: THREE.Raycaster, blocked: (far: number) => boolean): { id: string; link: boolean } | null {
      const { origin, direction } = caster.ray;
      // The words are drawn over everything, so they come first.
      for (const o of all.values()) { const on = o.words?.hit(caster); if (on) return { id: o.guide.id, link: on === "link" }; }
      let best: string | null = null, near = Infinity;
      for (const o of all.values()) {
        if (!o.body) continue;
        // The nearest point of the ray to the middle of their body, which is about 1.8 m tall.
        const flat = direction.x ** 2 + direction.z ** 2, t = flat ? ((o.at.x - origin.x) * direction.x + (o.at.z - origin.z) * direction.z) / flat : -1;
        if (t < 0 || t > near) continue;
        const y = origin.y + direction.y * t - o.at.y, wide = Math.hypot(origin.x + direction.x * t - o.at.x, origin.z + direction.z * t - o.at.z);
        // Far away a finger needs a little more room.
        if (wide < 0.45 + t * 0.008 && y > -0.2 && y < 2.3) { best = o.guide.id; near = t; }
      }
      return best && !blocked(near - 0.5) ? { id: best, link: false } : null;
    },
    get drawn() { let n = 0; for (const o of all.values()) if (o.body) n++; return n; },
    /** `show` says whether anything is written over their heads, as in a picture. */
    step(dt: number, me: THREE.Vector3, camera: THREE.PerspectiveCamera, boost: number, show = true) {
      arrow.sprite.visible = false;
      if (!all.size) return;
      since += dt;
      if (since > 0.5) {
        since = 0;
        met = null;
        let close = MEET;
        for (const o of all.values()) { o.far = Math.hypot(o.at.x - me.x, o.at.y - me.y, o.at.z - me.z); if (o.far < close) { close = o.far; met = o.guide.id; } }
        const near = new Set(nearestOf([...all.values()].filter((o) => o.far < SEEN * 1.1).map((o) => ({ who: o, far: o.far, shown: o.wanted, car: false })), Math.max(0, Math.min(GUIDES, room())), SEEN, 0));
        for (const o of all.values()) if (!near.has(o) && o.wanted) strip(o);
        for (const o of [...near].sort((a, b) => a.far - b.far)) {
          // What they stand on may have come in since.
          if (!o.wanted) { const g = o.guide; o.wanted = true; o.at.set(g.x, base(g), g.z); o.way = g.turn; o.stroll = strollOf(o.at.clone(), clear); }
          dress(o);
        }
        if (sought && all.get(sought)!.far < FOUND) sought = null;
      }
      const eye = camera.position, fit = fits(camera), high = Math.tan((camera.fov * Math.PI) / 360);
      beat++;
      for (const o of all.values()) {
        const { body, guide: g } = o;
        if (!body) continue;
        const talks = met === g.id, walk = talks ? null : o.stroll?.(o.at, dt) ?? null;
        if (walk !== null) o.way = walk;
        // Whoever comes close is looked at, and a guide who walks stops for them.
        const want = talks ? Math.atan2(me.x - o.at.x, me.z - o.at.z) : o.way;
        o.turn += Math.atan2(Math.sin(want - o.turn), Math.cos(want - o.turn)) * Math.min(1, dt * 5);
        o.grown = Math.min(1, o.grown + dt * 4);
        body.group.position.copy(o.at);
        body.group.rotation.set(0, o.turn, 0);
        body.group.scale.setScalar(Math.max(0.01, o.grown));
        if (walk === null) body.play("idle"); else body.play("run", 0.5, -0.1);
        body.bright(boost);
        // Nobody blocks the view of someone standing in the same spot, and whoever is out of view isn't drawn.
        const away = eye.distanceTo(head.copy(o.at).setY(o.at.y + 1.2));
        local.copy(head).applyMatrix4(camera.matrixWorldInverse);
        body.group.visible = away > 1.2 && (away < 6 || (local.z < 0 && Math.abs(local.x) < -local.z * high * camera.aspect + 2));
        // Far away nobody sees every second step.
        o.late += dt;
        if (body.group.visible && (away < 30 || (beat + o.odd) % 2 === 0)) { body.step(Math.min(o.late, 0.1)); o.late = 0; }
        head.set(o.at.x, o.at.y + aboveHead("walk"), o.at.z);
        const tall = o.label!.step(head, eye, show && eye.distanceTo(head) > 1.5, 0.55 * fit);
        if (talks && show) {
          if (!o.words) { o.words = wordsOf(g.says, g.host ? say.tour : say.report, g.says.length > 120 ? Math.max(NARROW * 0.7, Math.min(WIDE, (1.9 * high * camera.aspect) / DOT - EDGE)) : NARROW); addTraveler(scene, o.words.sprite); }
          head.y += tall;
          // Their lines are short enough for a phone held upright, where smaller letters would be too hard to read.
          local.copy(head).applyMatrix4(camera.matrixWorldInverse);
          o.words.step(head, eye, local.x, -local.z * high * camera.aspect * 0.97);
        } else if (o.words) { o.words.dispose(); o.words = null; }
      }
      const to = sought && show ? all.get(sought) : null;
      if (!to) return;
      const up = Math.tan((camera.fov * Math.PI) / 360), across = up * camera.aspect;
      head.set(to.at.x, to.at.y + 2.6, to.at.z);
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
