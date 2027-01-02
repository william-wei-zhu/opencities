import * as THREE from "three";

/**
 * The sun and lamps flashing off windows, cars and wet streets. Everybody sees them capped at white.
 * On a display with high dynamic range, `hdr.ts` puts a layer brighter than white behind the map and sets
 * `uGlintPlate`: a glint then lets that layer show through the canvas's alpha, which `solid.ts` keeps only
 * where the stencil holds `GLINT_BIT`.
 */
export const glints = /* glsl */ `
  uniform vec3 uGlints; // cars, streets and windows
  uniform float uGlintPlate;

  vec2 glintLobes(vec3 ray, vec3 sun, vec2 focus) {
    vec3 delta = ray - sun;
    return exp2(-focus * dot(delta, delta));
  }

  vec4 glintColor(vec4 base, float energy) {
    if (energy < 0.001) return base;
    float cover = 1.0 - smoothstep(0.13, 1.08, energy);
    vec3 color = min(vec3(1.0), base.rgb + vec3(1.35, 1.16, 0.86) * energy);
    #ifdef GLINT_PLATE
    return vec4(color * cover, cover);
    #else
    // Only a surface that covers what lies behind it may open onto the bright layer.
    if (uGlintPlate > 0.5 && base.a > 0.999) return vec4(color * cover, cover);
    // Composite against white without borrowing the surface's alpha.
    return vec4(mix(vec3(1.0), color, cover), base.a);
    #endif
  }
`;

/** The stencil bit of pixels whose alpha a glint may lower. Bits 1, 2, 64 and 128 are taken, see `paved.ts`. */
export const GLINT_BIT = 16;

/** For a stencil that replaces the whole byte: it leaves the mark, so a glint's alpha and its color stay together. */
export const KEEPS_GLINTS = 255 & ~GLINT_BIT;

/** For a surface with soft edges that may stand in front of a glint: it takes the mark away, so its pixels stay solid. */
export const UNGLINT = { stencilWrite: true, stencilRef: 0, stencilWriteMask: GLINT_BIT, stencilZPass: THREE.ReplaceStencilOp } as const;

/** Marks what `material` draws as glinting while the bright layer is up, on top of the stencil it already uses. */
export function marksGlints(material: THREE.Material, plate: THREE.IUniform<number>, /** Anything else that changes with the layer. */ also?: (on: boolean) => void) {
  const { stencilWrite, stencilRef, stencilWriteMask, stencilZPass } = material;
  material.onBeforeRender = () => {
    const on = plate.value > 0.5;
    material.stencilWrite = on || stencilWrite;
    material.stencilRef = on ? stencilRef | GLINT_BIT : stencilRef;
    material.stencilWriteMask = on ? (stencilWrite ? stencilWriteMask : 0) | GLINT_BIT : stencilWriteMask;
    material.stencilZPass = on ? THREE.ReplaceStencilOp : stencilZPass;
    also?.(on);
  };
}
