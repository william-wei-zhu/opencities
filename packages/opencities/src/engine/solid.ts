import * as THREE from "three";
import { GLINT_BIT } from "./glint-shader.ts";

const own = new THREE.Color();

/**
 * Makes the finished picture solid. Soft edges, such as those of leaves, leave their alpha in the canvas,
 * and the page behind the map would shine through them as pale specks, most of all at night.
 * One clear of only the alpha costs far less than blending every leaf, because leaves overlap many times.
 * With `glints`, the pixels that the stencil marks with `GLINT_BIT` keep their alpha, so a glint shows
 * the bright layer behind the map. See glint-shader.ts.
 */
export function solid(renderer: THREE.WebGLRenderer, glints = false) {
  if (glints) return around(renderer);
  const gl = renderer.getContext(), { color } = renderer.state.buffers;
  // three.js remembers the mask and the clear color, so change both through it and put both back.
  // Its own clear color comes from three.js, because asking WebGL can make the page wait for the graphics card.
  color.setMask(true);
  color.setClear(0, 0, 0, 1, false);
  gl.colorMask(false, false, false, true);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.colorMask(true, true, true, true);
  renderer.setClearColor(renderer.getClearColor(own), renderer.getClearAlpha());
}

let pass: { scene: THREE.Scene; camera: THREE.Camera } | null = null;

/** A clear can't skip pixels, so one triangle over the whole picture sets alpha to 1 where no glint was marked, and leaves the colors. */
function around(renderer: THREE.WebGLRenderer) {
  if (!pass) {
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const m = new THREE.ShaderMaterial({
      vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }",
      depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor,
      stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilFuncMask: GLINT_BIT, stencilWriteMask: 0,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    pass = { scene: new THREE.Scene().add(mesh) as THREE.Scene, camera: new THREE.Camera() };
  }
  const { autoClear } = renderer;
  renderer.autoClear = false;
  renderer.render(pass.scene, pass.camera);
  renderer.autoClear = autoClear;
}
