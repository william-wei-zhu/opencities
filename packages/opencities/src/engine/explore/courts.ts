import * as THREE from "three";
import type { SceneData } from "../build.ts";
import { GROUND_COLORS } from "../ground-finish.mjs";
import type { Ground } from "../hills.ts";
import { fog, sunlight } from "../shaders.ts";
import { courtGear } from "./court-gear.ts";
import type { Skin } from "./streets.ts";

const vertexShader = /* glsl */ `
  attribute vec4 aField; attribute vec4 aFinish;
  varying vec3 vPos; varying vec4 vField; flat varying vec4 vFinish; varying float vDist;
  void main() {
    vPos = position; vField = aField; vFinish = aFinish;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

// sampa.world's stadium-fields: line distances in meters from the center
// spot, including the parts of the penalty arcs outside the areas.
// https://www.theifab.com/laws/latest/the-field-of-play/
// https://www.itftennis.com/media/7221/2026-rules-of-tennis-english.pdf#page=36
// https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-v10a.pdf#page=8
// https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN.pdf#page=14
const fragmentShader = /* glsl */ `
  ${fog}
  ${sunlight}
  varying vec3 vPos; varying vec4 vField; flat varying vec4 vFinish; varying float vDist;
  uniform float uStorm;
  #ifdef PAVING
  uniform vec3 uPaving;
  #endif
  // The two scales of pavement detail in sampa.world. Interpolate
  // between grains and lose each band as it shrinks below a pixel.
  float grain(ivec2 p) {
    uvec2 key = uvec2(p);
    uint bits = (key.x * 1597334677u) ^ (key.y * 3812015801u);
    bits = (bits ^ (bits >> 16u)) * 2246822519u;
    return float((bits ^ (bits >> 13u)) & 65535u) / 65535.0 - 0.5;
  }
  float band(float size, float pixel) {
    float fade = 1.0 - smoothstep(size * 0.28, size * 0.65, pixel);
    if (fade == 0.0) return 0.0;
    vec2 p = vField.xy / size, f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
    ivec2 b = ivec2(floor(p));
    return fade * mix(mix(grain(b), grain(b + ivec2(1, 0)), f.x),
                      mix(grain(b + ivec2(0, 1)), grain(b + ivec2(1, 1)), f.x), f.y);
  }
  float box(vec2 p, vec2 halfSize) {
    vec2 d = abs(p) - halfSize;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }
  void main() {
    vec2 p = abs(vField.xy), size = vField.zw;
    float pixel = clamp(max(fwidth(vField.x), fwidth(vField.y)), 0.009, 2.0);
    float kind = vFinish.w, edge = box(p, size);
    float line = min(abs(edge), p.x), end = size.x - p.x;
    vec3 c = vFinish.rgb;
    if (kind < 1.5) {
      float center = min(abs(length(p) - 9.15), length(p));
      float goal = abs(box(vec2(end - 2.75, p.y), vec2(2.75, 9.16)));
      float area = abs(box(vec2(end - 8.25, p.y), vec2(8.25, 20.16)));
      float penalty = length(vec2(end - 11.0, p.y));
      float arc = end > 16.5 ? abs(penalty - 9.15) : 100.0;
      float corner = abs(length(p - size) - 1.0);
      line = min(line, min(min(center, goal), min(area, min(penalty, min(arc, corner)))));
      if (kind < 0.5) c *= 1.0 + 0.073 * smoothstep(-0.45, 0.45, cos(p.x * 0.54)) - 0.036;
      else c *= vec3(0.88, 1.03, 1.16);
    } else if (kind < 2.5) {
      // Singles tramlines, service boxes and center marks.
      float serve = max(abs(p.x - 6.4), p.y - 4.115);
      line = min(line, min(serve, max(p.y, min(p.x - 6.4, end - 0.1))));
      if (size.y > 5.0) line = min(line, abs(p.y - 4.115));
      if (p.y > 4.115) c *= 0.94;
    } else if (kind < 3.5) {
      float lane = box(vec2(end - 2.9, p.y), vec2(2.9, 2.45));
      float arc = length(vec2(end - 1.575, p.y));
      float three = end < 2.99 ? abs(p.y - 6.6) : abs(arc - 6.75);
      float free = abs(length(vec2(end - 5.8, p.y)) - 1.8);
      line = min(line, min(abs(length(p) - 1.8), min(abs(lane), min(three, free))));
      if (lane < 0.0) c = mix(c, vec3(0.24, 0.41, 0.49), 0.83);
      else if (arc < 6.75) c *= 1.12;
    } else {
      line = min(line, abs(p.x - 3.0));
    }
    float halfStroke = kind < 1.5 ? 0.06 : 0.032;
    float ink = (1.0 - smoothstep(halfStroke - pixel, halfStroke + pixel, line)) * min(1.0, 3.0 * halfStroke / pixel);
    ink *= 1.0 - smoothstep(0.0, pixel + halfStroke, edge);
    float dust = (0.17 * band(0.062, pixel) + 0.16 * band(0.022, pixel)) * (1.0 - 0.56 * uStorm);
    c = mix(c, vec3(0.93, 0.94, 0.87), ink);
    c *= 1.0 + dust;
    c = mix(c * (1.0 - 0.18 * uStorm), vec3(0.90, 0.92, 0.95), uSnow * 0.85);
    #if defined(HILLS) && defined(PHOTO)
      c *= 1.0 - 0.36 * (1.0 - reached(vPos, vec3(0.0, 1.0, 0.0))) * smoothstep(0.0, 0.3, uDark);
    #endif
    float fade = 1.0 - smoothstep(0.16, 0.7, edge);
    #ifdef PAVING
      fade *= (1.0 - smoothstep(175.0, 300.0, distance(vPos.xz, uPaving.xy))) * uPaving.z;
    #else
      fade *= 1.0 - smoothstep(210.0, 270.0, vDist);
    #endif
    gl_FragColor = vec4(haze(c * uGround, vDist), fade);
  }
`;

/** A single batch for the neighborhood. The builder has already leveled
 * the field and the terrain corners supporting its perimeter. */
export function markedCourts(scene: THREE.Scene, courts: NonNullable<SceneData["courts"]>, ground: Ground, skin: Skin) {
  const material = new THREE.ShaderMaterial({ ...skin, vertexShader, fragmentShader, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.renderOrder = 5.05;
  mesh.visible = false;
  scene.add(mesh);
  const gear = courtGear(scene, ground, skin);
  let here: typeof courts = [], show = true;
  return {
    push: gear.push,
    follow(x: number, z: number) {
      const next = courts.filter(([, u, n, , length]) => Math.hypot(u / 2 - x, n / 2 + z) < 380 + length);
      if (next.length === here.length && next.every((c, i) => c === here[i])) return;
      here = next;
      const vertices = [], field = [], finish = [], index = [];
      for (const [sport, u, n, turn, length, width, paint] of here) {
        const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), y = ground(u / 2, -n / 2) + 0.035;
        const hex = parseInt(GROUND_COLORS[paint].slice(1), 16), first = vertices.length / 3;
        for (const i of [-1, 1]) for (const j of [-1, 1]) {
          const along = (length / 2 + 0.7) * i, across = (width / 2 + 0.7) * j;
          vertices.push(u / 2 + c * along - s * across, y, -n / 2 - s * along - c * across);
          field.push(along, across, length / 2, width / 2);
          finish.push((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, sport);
        }
        index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      }
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
        .setAttribute("aField", new THREE.Float32BufferAttribute(field, 4)).setAttribute("aFinish", new THREE.Float32BufferAttribute(finish, 4)).setIndex(index);
      gear.build(here);
      mesh.visible = show && here.length > 0;
      gear.visible(mesh.visible);
    },
    visible(value: boolean) { show = value; mesh.visible = value && here.length > 0; gear.visible(mesh.visible); },
    dispose() { gear.dispose(); mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); },
  };
}
