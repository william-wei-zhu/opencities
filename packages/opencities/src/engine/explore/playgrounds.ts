import * as THREE from "three";
import { addTraveler } from "../beside.ts";
import type { Ground } from "../hills.ts";
import type { Equipment } from "./parks.ts";
import { join, paintOf } from "./posts.ts";

type Kind = Equipment["kind"] | "light";
const steel = "#526575", blue = "#3179a4", red = "#c6593f", yellow = "#e0ac44";

/** Original, typical sizes and colors. The map gives the kind and position, not the design. */
function shape(kind: Kind) {
  const pieces: Parameters<typeof join>[0] = [];
  const bar = (color: string, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) =>
    pieces.push([new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), color]);
  if (kind === "swing") {
    bar(blue, 0, 2.25, 0, 3.2, 0.12, 0.12);
    for (const side of [-1, 1]) {
      for (const s of [-1, 1]) {
        pieces.push([new THREE.CylinderGeometry(0.055, 0.055, 2.5, 6).rotateX(-s * 0.36).translate(side * 1.45, 1.09, s * 0.42), blue]);
        bar(steel, side * 0.65 + s * 0.23, 1.35, 0, 0.025, 1.8, 0.025);
      }
      bar(yellow, side * 0.65, 0.45, 0, 0.52, 0.08, 0.24);
    }
  } else if (kind === "slide") {
    bar(yellow, 0.13, 0.87, 0, 2.85, 0.09, 0.62, -0.52);
    bar(blue, -1.31, 1.55, 0, 0.49, 0.11, 0.72);
    for (const side of [-1, 1]) {
      bar(red, 0.16, 0.94, side * 0.32, 2.85, 0.16, 0.06, -0.52);
      bar(blue, -1.47, 1, side * 0.33, 0.08, 2.2, 0.08);
      bar(blue, -1.1, 0.74, side * 0.33, 0.08, 1.65, 0.08);
    }
    for (let i = 1; i < 6; i++) bar(steel, -1.47, i * 0.26, 0, 0.1, 0.06, 0.65);
  } else if (kind === "seesaw") {
    bar(blue, 0, 0.27, 0, 0.22, 0.7, 0.42);
    bar(yellow, 0, 0.57, 0, 3, 0.13, 0.22, 0.18);
    for (const side of [-1, 1]) {
      bar(red, side * 1.28, 0.65 + side * 0.23, 0, 0.38, 0.08, 0.34, 0.18);
      bar(steel, side * 0.95, 0.78 + side * 0.17, 0, 0.05, 0.42, 0.05);
      bar(steel, side * 0.95, 0.97 + side * 0.17, 0, 0.05, 0.05, 0.45);
    }
  } else {
    pieces.push([new THREE.CylinderGeometry(0.055, 0.085, 3.6, 8).translate(0, 1.74, 0), steel],
      [new THREE.CylinderGeometry(0.36, 0.25, 0.18, 10).translate(0, 3.55, 0), "#eee5ca", 3],
      [new THREE.CylinderGeometry(0.19, 0.4, 0.12, 10).translate(0, 3.7, 0), steel]);
  }
  return join(pieces);
}

/** The Street life layer owns the equipment and lights too. Only build batches for kinds nearby. */
export function playgrounds(group: THREE.Group, uniforms: Record<string, THREE.IUniform>, floor: Ground) {
  const material = paintOf(uniforms), batches = new Map<Kind, THREE.InstancedMesh>(), matrix = new THREE.Matrix4();
  const glow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  glow.visible = false;
  group.add(glow);
  function put(kind: Kind, x: number, z: number, turn: number) {
    let mesh = batches.get(kind);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(shape(kind), material, 32);
      mesh.count = 0;
      mesh.frustumCulled = false;
      addTraveler(group, mesh);
      batches.set(kind, mesh);
    }
    if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, matrix.makeRotationY(turn).setPosition(x, floor(x, z), z));
  }
  return {
    place(lamps: { x: number; z: number }[], equipment: Equipment[]) {
      for (const mesh of batches.values()) mesh.count = 0;
      for (const p of equipment) put(p.kind, p.x, p.z, p.turn);
      const points: number[] = [], colors: number[] = [];
      for (const { x, z } of lamps.slice(0, 32)) {
        put("light", x, z, 0);
        // A pool of warm light following the ground, without another light per lamp in the whole scene.
        for (let i = 0; i < 16; i++) {
          points.push(x, floor(x, z) + 0.035, z);
          colors.push(0.48, 0.36, 0.2);
          for (const j of [i + 1, i]) {
            const u = x + 3.8 * Math.cos(j * Math.PI / 8), v = z + 3.8 * Math.sin(j * Math.PI / 8);
            points.push(u, floor(u, v) + 0.035, v);
            colors.push(0, 0, 0);
          }
        }
      }
      glow.geometry.dispose();
      glow.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3)).setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      for (const mesh of batches.values()) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    night(dark: boolean) { glow.visible = dark && !!batches.get("light")?.count; },
    dispose() {
      for (const mesh of batches.values()) { mesh.dispose(); mesh.geometry.dispose(); }
      material.dispose(); glow.geometry.dispose(); glow.material.dispose();
    },
  };
}
