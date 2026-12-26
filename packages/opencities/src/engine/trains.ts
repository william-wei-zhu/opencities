import * as THREE from "three";
import type { Ground } from "./hills.ts";
import type { Skin } from "./explore/streets.ts";
import { fog, sunlight } from "./shaders.ts";
import { carriage, cars, GAP, type Railway, serviceOf, trackOf, WIDTH } from "./train-path.ts";
import { trackGeometry, trackMaterial } from "./rails.ts";
import { trainCar } from "./train-car.ts";

const vertexShader = /* glsl */ `
  attribute vec4 aPaint;
  attribute vec2 aTravel;
  attribute vec3 aState;
  varying vec3 vPos; varying vec3 vColor; varying float vDist;
  flat varying float vKind;
  void main() {
    vec3 p = position;
    float open = aState.x;
    // The island is on the left, including on the reversed track.
    if (aTravel.x * aState.y > 0.5) {
      if (abs(aTravel.y) > 0.5) {
        p.z += aTravel.y * open * 0.78;
        p.x += aTravel.x * open * 0.018;
      } else if (abs(p.x) > 1.525) p.x += aTravel.x * open * 0.071;
    }
    vColor = aPaint.rgb / 255.0; vKind = aPaint.a;
    if (vKind == 5.0 && aState.z < 0.5) p = vec3(0.0);
    if (vKind == 3.0 && aState.y < 0.0 || vKind == 4.0 && aState.y > 0.0) {
      vKind = 0.0;
      vColor *= 0.28;
    }
    vPos = (instanceMatrix * vec4(p, 1.0)).xyz;
    vec4 mv = modelViewMatrix * vec4(vPos, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = /* glsl */ `
  ${fog}
  ${sunlight}
  uniform float uStorm;
  varying vec3 vPos; varying vec3 vColor; varying float vDist;
  flat varying float vKind;
  void main() {
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    vec3 eye = normalize(cameraPosition - vPos);
    float light = 1.0 - 0.78 * uStorm;
    #if defined(HILLS) && defined(PHOTO)
      light *= reached(vPos, n);
    #endif
    float glint = pow(max(0.0, dot(eye, reflect(-uSun, n))), 32.0);
    float shine = 0.07 + 0.21 * pow(1.0 - max(0.0, dot(eye, n)), 2.0);
    vec3 color = vColor * uShade * 0.89 + uBeam * light * (0.43 * vColor * max(0.0, dot(n, uSun)) + glint * shine);
    if (vKind == 1.0) {
      color += shine * uHorizon;
      color = mix(color, vec3(1.0, 0.88, 0.63) * (0.72 - abs(n.y)), uNight * 0.78);
    }
    if (vKind == 2.0) color += vColor * uNight * vec3(0.7, 0.62, 0.51);
    if (vKind == 3.0 || vKind == 4.0) color = vColor * (1.0 + uNight * 0.72);
    gl_FragColor = vec4(haze(color, vDist), 1.0);
  }
`;

type Body = ReturnType<typeof carriage> & { half: number };
type Person = { x: number; y: number; z: number };

/** Someone standing still in the path of a train should step to
 * its side, never be dragged along the line by the approaching cab.
 * Pedestrians on the concourse above the train can walk right over. */
export function besideTrain(bodies: Body[], p: Person, radius: number, tall: number) {
  const clear = WIDTH / 2 + radius + 0.066;
  let touched = false;
  for (const car of bodies) {
    const x = p.x - car.x, z = p.z - car.z;
    if (Math.abs(x) > car.half + clear || Math.abs(z) > car.half + clear) continue;
    const u = x * car.dx + z * car.dz, v = x * car.dz - z * car.dx;
    const y = car.y + u * car.slope;
    if (Math.abs(u) > car.half + radius || Math.abs(v) >= clear || p.y >= y + 4.56 || p.y + tall <= y + 0.31) continue;
    const move = (v >= 0 ? clear : -clear) - v;
    p.x += car.dz * move; p.z -= car.dx * move;
    touched = true;
  }
  return touched;
}

// Adapted from sampa.world's transit-trains. One matrix per car,
// and a much lighter body in distant views. Both levels share a
// clock, so the train keeps its exact position when they switch.
export function railwayOf(line: Railway, ground: Ground, scene: THREE.Scene, skin: Skin) {
  const ballast = trackMaterial(skin);
  const routes = line.tracks.map((source, i) => {
    const path = trackOf(source), stops = line.stations.map((station) => station[i + 1]);
    const service = serviceOf(path, stops);
    const phase = i ? (service.legs.at(-2)?.from ?? 0) + 2.5 : (service.legs[1]?.depart ?? 0) + 56;
    return { path, stops, service, phase };
  });
  const count = routes.reduce((n, r) => n + r.service.count, 0), matrix = new THREE.Matrix4();
  const paint = new THREE.ShaderMaterial({ ...skin, vertexShader, fragmentShader, side: THREE.DoubleSide });
  const models = [false, true].flatMap((near) => [false, true].map((cab) => {
    const size = count * (cab ? 2 : 6), mesh = new THREE.InstancedMesh(trainCar(cab, near), paint, size);
    const state = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    state.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.setAttribute("aState", state);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, state };
  }));
  const bodies: Body[] = [];
  const eye = new THREE.Vector3();
  function update(time: number) {
    bodies.length = 0;
    for (const { mesh } of models) mesh.count = 0;
    const far = 200 + 1.25 * skin.uniforms.uFar.value;
    for (const { path, service, phase } of routes) for (let n = 0; n < service.count; n++) {
      const { distance, open } = service.at(time + n * service.headway + phase);
      const center = path.at(distance), altitude = ground(center.x, center.z);
      const to = (center.x - eye.x) ** 2 + (center.z - eye.z) ** 2 + (altitude - eye.y) ** 2;
      if (to > far * far) continue;
      const detail = to < 460 * 460 ? 2 : 0;
      for (let j = 0; j < cars.length; j++) {
        const { length, shift, end } = cars[j], m = distance + shift;
        if (m < 0 || m > path.length) continue;
        const car = carriage(path, m, ground);
        if (detail) bodies.push({ ...car, half: (length + GAP) / 2 });
        const sign = end || 1, { x, z, y, dx, dz, slope } = car;
        const c = 1 / Math.sqrt(1 + slope * slope), s = slope * c;
        matrix.set(
          sign * dz, -s * dx, sign * c * dx, x,
          0, c, sign * s, y,
          -sign * dx, -s * dz, sign * c * dz, z,
          0, 0, 0, 1,
        );
        const { mesh, state } = models[detail + (end ? 1 : 0)];
        state.setXYZ(mesh.count, open, sign, j === 1 || j === 6 ? 1 : 0);
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    for (const { mesh, state } of models) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) { mesh.instanceMatrix.needsUpdate = true; state.needsUpdate = true; }
    }
  }
  return {
    first: routes.map(({ path, stops }) => () => { scene.add(new THREE.Mesh(trackGeometry(path, stops, ground), ballast)); }),
    follow(view: THREE.Vector3) { eye.copy(view); },
    update,
    push: (p: Person, radius: number, tall: number) => besideTrain(bodies, p, radius, tall),
    dispose() { for (const { mesh } of models) mesh.dispose(); },
  };
}
