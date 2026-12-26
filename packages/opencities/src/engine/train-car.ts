import * as THREE from "three";
import { CAB, COACH, GAP, WIDTH } from "./train-path.ts";
import { CONTACT, RAIL } from "./rails.ts";

type P = [number, number, number];

const stainless = 0xb2b7b9, band = 0x04b9c1, black = 0x23282e, glass = 0x293b49, wheel = 0x343438;
const panel = 0xd6dad9, door = 0xe7eeeb, room = 0xabaea8, lamp = 0xfff0bd;
// The last channel describes the surface, including the lights
// which change color at the trailing end of a train.
const WINDOW = 1, INSIDE = 2, HEAD = 3, TAIL = 4, PICKUP = 5;

/** An original low-poly stainless-steel car, from the Série 8900.
 * Local +z points out of the cab. The rear cab turns around.
 * https://commons.wikimedia.org/wiki/File:TUE_Serie_8900_(Via_Mobilidade).jpg
 * https://commons.wikimedia.org/wiki/File:Inaugura%C3%A7%C3%A3o_da_Esta%C3%A7%C3%A3o_Varginha_-_Linha_9_-_Esmeralda_-_54290759316.jpg
 * The seats, steps, roof equipment and door motion are estimates. */
export function trainCar(cab: boolean, near: boolean) {
  const position: number[] = [], paint: number[] = [], travel: number[] = [], index: number[] = [];
  const half = (cab ? CAB : COACH) / 2, w = WIDTH / 2, a = -half, b = half - (cab ? 0.99 : 0);
  let slide = 0, side = 0;
  function face(p: P, q: P, u: P, v: P, color: number, kind = 0) {
    const i = position.length / 3;
    position.push(...p, ...q, ...u, ...v);
    for (let j = 0; j < 4; j++) {
      paint.push(color >> 16, (color >> 8) & 255, color & 255, kind);
      travel.push(side, slide);
    }
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function wall(x: number, l: number, r: number, y: number, h: number, c: number, kind = 0) {
    face([x, y, l], [x, y, r], [x, h, r], [x, h, l], c, kind);
  }
  function floor(y: number, l: number, r: number, x: number, u: number, c: number, kind = 0) {
    face([x, y, l], [x, y, r], [u, y, r], [u, y, l], c, kind);
  }
  function end(z: number, y: number, h: number, x: number, u: number, c: number, kind = 0) {
    face([x, y, z], [u, y, z], [u, h, z], [x, h, z], c, kind);
  }
  function box(x: number, u: number, l: number, r: number, y: number, h: number, c: number) {
    for (const s of [x, u]) wall(s, l, r, y, h, c);
    for (const s of [l, r]) end(s, y, h, x, u, c);
    floor(y, l, r, x, u, c);
    floor(h, l, r, x, u, c);
  }
  // Floor, electrical cabinets, roof and the gangway bellows.
  floor(1.45, a, b, -w, w, 0x868784);
  floor(4.27, a, b, -1.21, 1.21, stainless, INSIDE);
  box(-1.22, 1.22, a + 0.05, b - 0.04, 0.76, 1.36, wheel);
  end(a, 1.23, 4.06, -w, w, stainless);
  if (!cab) end(b, 1.23, 4.06, -w, w, stainless);
  for (const s of cab ? [-1] : [-1, 1]) {
    const z = s * (half + GAP * 0.56);
    box(-1.16, 1.16, s * (half - 0.02), z, 1.18, 3.85, black);
    if (near) for (let i = 1; i <= 3; i++) {
      const t = s * (half + i * 0.122);
      end(t, 1.24, 3.93, -1.22, 1.22, 0x454447);
    }
  }
  for (const z of [-5.8, 5.8]) {
    box(-0.95, 0.95, z - 1.65, z + 1.65, 4.24, 4.54, 0x929998);
    if (near) for (let i = -1; i <= 1; i++) {
      floor(4.55, z + i - 0.37, z + i + 0.37, -0.71, 0.71, 0x60686d);
    }
  }
  if (near) {
    // Two bogies, with each axle on a pair of steel wheels.
    for (const bogie of [-7.3, 7.3]) {
      box(-1.12, 1.12, bogie - 1.71, bogie + 1.71, 0.67, 1.06, black);
      for (const z of [bogie - 1.09, bogie + 1.09]) for (const s of [-1, 1]) {
        const rim = (x: number, k: number): P => {
          const t = Math.PI * k / 4;
          return [s * x, RAIL + 0.43 + 0.43 * Math.cos(t), z + 0.43 * Math.sin(t)];
        };
        for (let k = 0; k < 8; k++) {
          face(rim(0.75, k), rim(0.92, k), rim(0.92, k + 1), rim(0.75, k + 1), 0x585254);
          if (!(k % 2)) face([s * 0.92, RAIL + 0.43, z], rim(0.92, k), rim(0.92, k + 1), rim(0.92, k + 2), wheel);
        }
      }
    }
    // Only two cars raise a pantograph. The shoe touches the wire.
    if (!cab) {
      for (const s of [-1, 1]) {
        const x = s * 0.27;
        face([x, 4.26, 1], [x, 4.26, 1.29], [x, 5.04, -0.91], [x, 5.04, -1.2], black, PICKUP);
        face([x, 5.04, -1.2], [x, 5.04, -0.91], [x, CONTACT, 0.21], [x, CONTACT, -0.04], black, PICKUP);
      }
      end(0, CONTACT - 0.09, CONTACT, -0.93, 0.93, wheel, PICKUP);
      floor(CONTACT - 0.03, -0.1, 0.1, -0.93, 0.93, black, PICKUP);
    }
  }
  for (const s of [-1, 1]) {
    const x = w * s, edge = 1.21 * s;
    face([x, 3.96, a], [x, 3.96, b], [edge, 4.27, b], [edge, 4.27, a], stainless);
    face([x, 1.29, a], [x, 1.29, b], [edge, 1.13, b], [edge, 1.13, a], 0x848b8d);
    wall(x, a, b, 1.29, 1.45, 0x888b8b);
    wall(x, a, b, 3.6, 3.86, band);
    wall(x, a, b, 3.86, 3.96, stainless);
    if (!near) {
      wall(x, a, b, 1.45, 1.78, stainless);
      wall(x, a, b, 1.78, 2.34, band);
      wall(x, a, b, 2.34, 3.45, glass, WINDOW);
      wall(x, a, b, 3.45, 3.6, stainless);
      continue;
    }
    const doors = [-7.35, -2.45, 2.45, 7.35].map((m) => m - (cab ? 0.925 : 0));
    const width = 0.77;
    for (let i = 0; i <= 4; i++) {
      const l = i ? doors[i - 1] + width : a, r = i === 4 ? b : doors[i] - width;
      const q = (l + r) / 2;
      wall(x, l, r, 1.45, 1.78, stainless);
      wall(x, l, r, 1.78, 2.34, band);
      wall(x, l, r, 2.34, 3.6, stainless);
      if (i > 0 && i < 4) {
        wall(x + s * 0.012, q - 0.99, q + 0.99, 2.38, 3.49, panel);
        wall(x + s * 0.024, q - 0.93, q + 0.93, 2.44, 3.43, glass, WINDOW);
        wall(x + s * 0.03, q - 0.93, q + 0.93, 3.31, 3.34, 0x708287);
        // A bench faces the aisle. A metal handrail picks up the light.
        floor(1.91, q - 1.34, q + 1.34, x - s * 0.52, x, 0x277889, INSIDE);
        wall(x - s * 0.53, q - 1.34, q + 1.34, 1.68, 1.91, 0x155a69);
        wall(x - s * 0.54, q - 1.38, q - 1.32, 1.45, 3.77, panel, INSIDE);
      }
    }
    for (const m of doors) {
      for (const f of [-1, 1]) {
        const t = m + f * width;
        wall(x, t, t + f * 0.065, 1.46, 3.59, black);
        side = s; slide = f;
        // The two halves slide over the wall on the island side.
        const q = x + s * 0.039;
        wall(q, m, t, 1.46, 1.78, panel);
        wall(q, m, t, 1.78, 2.34, band);
        wall(q, m, t, 2.34, 3.6, door);
        wall(q + s * 0.008, m + f * 0.09, t - f * 0.12, 2.41, 3.4, glass, WINDOW);
        wall(q + s * 0.013, m, m + f * 0.024, 1.46, 3.6, black);
        end(m, 1.46, 3.6, q, x - s * 0.025, wheel);
        side = 0; slide = 0;
      }
      side = s;
      floor(1.45, m - width, m + width, x - s * 0.02, x + s * 0.014, 0xdec56b);
      side = 0;
    }
    wall(x * 0.75, a, b, 3.88, 3.96, lamp, INSIDE);
  }
  if (cab) {
    // The sloping windscreen narrows at the roof. Above it are
    // the two main lamps. The small ones sit low on each cheek.
    const z = (h: number) => half - Math.max(0, h - 1.72) * 0.345;
    const front = (l: number, r: number, y: number, h: number, c: number, kind = 0, shift = 0.016) =>
      face([l, y, z(y) + shift], [r, y, z(y) + shift], [r, h, z(h) + shift], [l, h, z(h) + shift], c, kind);
    front(-1.34, 1.34, 1.07, 1.72, band, 0, 0);
    front(-1.34, 1.34, 1.72, 3.96, band, 0, 0);
    front(-1.02, 1.02, 1.32, 1.72, stainless);
    front(-1.02, 1.02, 1.72, 2.46, stainless);
    front(-1.04, 1.04, 2.46, 3.61, black);
    front(-0.96, 0.96, 2.53, 3.32, glass, WINDOW, 0.031);
    front(-0.38, 0.38, 3.39, 3.5, 0xc6994b, INSIDE, 0.034);
    front(-0.63, 0.63, 3.69, 4.13, black);
    front(-1.27, 1.27, 1.73, 2.01, black, 0, 0.035);
    front(-0.72, 0.72, 0.88, 1.34, wheel);
    face([-1.34, 3.96, z(3.96)], [1.34, 3.96, z(3.96)], [1.21, 4.27, z(4.27)], [-1.21, 4.27, z(4.27)], band);
    floor(4.27, b, z(4.27), -1.21, 1.21, band);
    floor(1.07, b, half, -1.34, 1.34, band);
    for (const s of [-1, 1]) {
      const x = s * w, u = s * 1.34;
      face([x, 1.29, b], [x, 1.72, b], [u, 1.72, half], [u, 1.07, half], band);
      face([x, 1.72, b], [x, 3.96, b], [u, 3.96, z(3.96)], [u, 1.72, half], band);
      face([x, 3.96, b], [s * 1.21, 4.27, b], [s * 1.21, 4.27, z(4.27)], [u, 3.96, z(3.96)], band);
      if (near) {
        wall(x + s * 0.013, b - 1.95, b, 1.47, 3.96, band);
        wall(x + s * 0.023, b - 1.78, b - 0.26, 2.49, 3.51, glass, WINDOW);
        front(s * 0.94, s * 1.22, 1.23, 1.41, black, 0, 0.03);
      }
      front(s * 0.17, s * 0.43, 3.78, 4.04, lamp, HEAD, 0.04);
      front(s * 0.81, s * 1.18, 1.83, 1.96, 0xe1f7ff, HEAD, 0.058);
      front(s * 0.8, s * 1.18, 1.74, 1.82, 0xe34035, TAIL, 0.058);
    }
    if (near) {
      box(-0.32, 0.32, half - 0.05, half + 0.22, 0.79, 1.12, wheel);
      box(-1.07, 1.07, half - 0.4, half - 0.04, 0.44, 0.69, black);
    }
  }
  return new THREE.BufferGeometry().setIndex(index)
    .setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
    .setAttribute("aPaint", new THREE.Uint8BufferAttribute(paint, 4))
    .setAttribute("aTravel", new THREE.Int8BufferAttribute(travel, 2));
}
