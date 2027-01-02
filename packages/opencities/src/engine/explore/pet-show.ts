import * as THREE from "three";
import { ACTS } from "./pet-acts.ts";
import { type PetFile, petFrom, petGone, petOf } from "./pet-shape.ts";

/** Seconds between two jokes, and before the first one. */
const WAIT = 1.6;
/** How far the camera stands, in meters: near while a pet waits, and farther while it jokes, because some jokes need room. */
const NEAR = 1.75, ROOM = 2.45;

/** Draws pets on a page, each in its own box. One canvas lies over all of them in `host`, which must be positioned. They joke one after another, or when `play` asks for one. */
export function showPets(host: HTMLElement, boxes: { kind: string; box: HTMLElement }[], folder: string) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), canvas = renderer.domElement, still = matchMedia("(prefers-reduced-motion: reduce)");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" }); canvas.setAttribute("aria-hidden", "true"); host.append(canvas);
  const uniforms = { uSun: { value: new THREE.Vector3(2.6, 4.2, 3.4).normalize() }, uBeam: { value: new THREE.Color(1, 0.93, 0.8) }, uShade: { value: new THREE.Color(0.82, 0.86, 0.95) }, uHorizon: { value: new THREE.Color("#cfe0ea") }, uStorm: { value: 0 }, uFar: { value: 4000 }, uNight: { value: 0 } }, files: PetFile[] = [];
  const shown = boxes.map(({ kind, box }, i) => ({ kind, box, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 0.05, 30), aim: new THREE.Vector3(0, 0.36, 0), body: null as ReturnType<typeof petOf> | null, joke: null as number | null, far: NEAR, own: i * 2.3 }));
  let gone = false, seen = true, frame = 0, last = performance.now(), time = 0, wait = WAIT, next = 0;
  for (const o of shown) void petFrom(`${folder}${o.kind}.glb`).then((file) => { if (gone) return petGone(file); files.push(file); o.body = petOf(file, uniforms, ACTS[o.kind].high); o.scene.add(o.body.mesh); }).catch((e) => { if (!gone) console.warn("Pets:", e); });
  const play = (i: number) => { for (const o of shown) o.joke = null; shown[i].joke = 0; next = (i + 1) % shown.length; };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!seen) return;
    if (!still.matches) {
      time += dt;
      for (const o of shown) if (o.joke !== null && (o.joke += dt) >= ACTS[o.kind].long) { o.joke = null; wait = WAIT; }
      if (shown.every((o) => o.joke === null) && (wait -= dt) < 0 && shown[next].body) play(next);
    }
    const all = host.getBoundingClientRect(), ratio = Math.min(2, devicePixelRatio);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== Math.round(all.width) || size.y !== Math.round(all.height)) renderer.setSize(Math.round(all.width), Math.round(all.height), false);
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    for (const o of shown) {
      const { kind, box, scene, camera, aim, body, joke, own } = o, r = box.getBoundingClientRect();
      if (!body || r.bottom < 0 || r.top > innerHeight || !r.width) continue;
      ACTS[kind].act(body.parts, time + own, joke);
      // It follows whoever walks away.
      const { x, z } = body.parts.middle();
      aim.lerp(new THREE.Vector3(x, joke === null ? 0.36 : 0.44, z), 1 - Math.exp(-dt * 5)); o.far += ((joke === null ? NEAR : ROOM) - o.far) * (1 - Math.exp(-dt * 4));
      camera.aspect = r.width / r.height; camera.position.set(aim.x + 0.3, aim.y + 0.35, aim.z + o.far * Math.max(1, 0.9 / camera.aspect)); camera.lookAt(aim); camera.updateProjectionMatrix();
      const left = r.left - all.left, low = all.bottom - r.bottom;
      renderer.setViewport(left, low, r.width, r.height); renderer.setScissor(left, low, r.width, r.height); renderer.render(scene, camera);
    }
  };
  renderer.autoClear = false;
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); watch.observe(host);
  frame = requestAnimationFrame(draw);
  return {
    /** Starts one's joke now. */
    play(kind: string) { const i = shown.findIndex((o) => o.kind === kind); if (i >= 0 && !still.matches) play(i); },
    dispose() { gone = true; cancelAnimationFrame(frame); watch.disconnect(); for (const o of shown) o.body?.dispose(); files.forEach(petGone); renderer.dispose(); canvas.remove(); },
  };
}
