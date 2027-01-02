import * as THREE from "three";

/** What a file says about its animal, in shares of its height at the shoulder. Pivots are [up, back]. `site/scripts/art/beast-pack.mjs` writes it. */
export type Build = {
  high: number; unit: number; /** The hip, the knee and the ankle of its front and back legs. A flipper has only the first. */ legs: [number[][], number[][]];
  neck: [number[], number[]]; tail: number[]; mouth: number[]; /** How far its neck and head turn, and its body leans, until its mouth is in the grass. */ graze: [number, number, number]; paws: boolean; trunk: number;
  marks: { kind: "stripes" | "rosettes" | "spots" | "flecks"; color: string; size?: number; much?: number; low?: number; high?: number; from?: number; to?: number } | null; /** Corners and numbers in its index, up close and far away. */ sizes: [number, number][];
};
export type Shape = { build: Build; /** For up close, and for far away. */ near: THREE.BufferGeometry; far: THREE.BufferGeometry };

/** Reads an animal's file. */
export function shapeIn(file: ArrayBuffer): Shape {
  const long = new DataView(file).getUint32(0, true), build = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Build;
  let at = 4 + long;
  const read = <T>(kind: { new (from: ArrayBuffer, at: number, count: number): T; BYTES_PER_ELEMENT: number }, count: number) => { const a = new kind(file, at, count); at += Math.ceil((count * kind.BYTES_PER_ELEMENT) / 4) * 4; return a; };
  const [near, far] = build.sizes.map(([corners, points]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(read(Int16Array, corners * 4), 4));
    g.setAttribute("normal", new THREE.BufferAttribute(read(Int8Array, corners * 4), 4, true));
    g.setAttribute("aColor", new THREE.BufferAttribute(read(Uint8Array, corners * 4), 4, true));
    g.setAttribute("aMove", new THREE.BufferAttribute(read(Uint8Array, corners * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(read(Uint16Array, points), 1));
    return g;
  });
  return { build, near, far };
}
/** Asks for an animal's file. It is compressed already, like the pedestrians' file, so it is small on every server. */
export async function shapeFrom(url: string, signal?: AbortSignal) {
  const r = await fetch(url, { signal });
  if (!r.ok || !r.body) throw new Error(`${url} answered ${r.status}`);
  return shapeIn(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
