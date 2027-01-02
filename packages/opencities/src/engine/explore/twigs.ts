// Bark array adapted from Jetpack City, flora/skin.ts.
// Copyright (c) 2026 dannomayernotabot, MIT (see DATA-LICENSE.md).
import * as THREE from "three";
import { grains } from "../grains.ts";

/** Mix three sizes of gaps once. The smaller mipmaps soften them along the ground. */
async function dapple() {
  const side = 128, pixels = new Uint8Array(side * side);
  const { data, width } = grains().uniforms.uGrains.value.image;
  if (!(data instanceof Uint8Array)) throw new Error("Missing grain pixels");
  const layer = (x: number, y: number, cells: number) => {
    const u = x * cells / side, v = y * cells / side, i = Math.floor(u), j = Math.floor(v);
    const next = (i + 1) % cells, a = j * width, b = (j + 1) % cells * width;
    const top = THREE.MathUtils.lerp(data[a + i], data[a + next], u - i);
    const bottom = THREE.MathUtils.lerp(data[b + i], data[b + next], u - i);
    return THREE.MathUtils.lerp(top, bottom, v - j);
  };
  const rest = pause();
  for (let y = 0; y < side; y++) {
    if (!(y % 8)) await rest();
    for (let x = 0; x < side; x++) {
      const light = 0.31 * layer(x, y, 10) + 0.40 * layer(y, x, 27) + 0.29 * layer(x, y, 59);
      pixels[y * side + x] = Math.round(255 * THREE.MathUtils.smoothstep(light, 135, 190));
    }
  }
  const map = new THREE.DataTexture(pixels, side, side, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const CUT = 128;
type Level = { data: Uint8Array; width: number; height: number };

function pause() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 3) return;
    await new Promise((go) => setTimeout(go, 0));
    since = performance.now();
  };
}

/** At each size, let as much light through each twig as through the original. */
export async function levelsOf(pixels: Uint8Array, size: number) {
  const levels: Level[] = [{ data: pixels, width: size, height: size }];
  const rest = pause();
  // Average only the colors of leaves, not the black in the gaps. Keep the original alpha until all sizes are made.
  for (let w = size / 2; w >= 1; w /= 2) {
    const before = levels[levels.length - 1].data, data = new Uint8Array(w * w * 4), step = w * 8;
    for (let y = 0; y < w; y++) {
      if (!(y % 32)) await rest();
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, j = y * 2 * step + x * 8, a = before[j + 3], b = before[j + 7], c = before[j + step + 3], d = before[j + step + 7], sum = a + b + c + d;
        if (!sum) continue;
        for (let k = 0; k < 3; k++) data[i + k] = Math.round((before[j + k] * a + before[j + k + 4] * b + before[j + k + step] * c + before[j + k + step + 4] * d) / sum);
        data[i + 3] = Math.round(sum / 4);
      }
    }
    levels.push({ data, width: w, height: w });
    await rest();
  }
  // Bleed the color back out from each smaller picture, without filling its holes.
  for (let l = levels.length - 2; l >= 0; l--) {
    const { data, width: w } = levels[l], small = levels[l + 1].data;
    for (let y = 0; y < w; y++) {
      if (!(y % 64)) await rest();
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3]) continue;
        const j = ((y >> 1) * (w >> 1) + (x >> 1)) * 4;
        data[i] = small[j]; data[i + 1] = small[j + 1]; data[i + 2] = small[j + 2];
      }
    }
    await rest();
  }
  const counts = new Uint32Array(16), bins = new Uint32Array(256);
  let all = 0;
  for (let y = 0; y < size; y++) {
    if (!(y % 64)) await rest();
    for (let x = 0; x < size; x++) if (pixels[(y * size + x) * 4 + 3] >= CUT) {
      counts[Math.floor(y * 4 / size) * 4 + Math.floor(x * 4 / size)]++;
      all++;
    }
  }
  for (const { data, width: w } of levels.slice(1)) {
    await rest();
    const part = w >= 32 ? w / 4 : w;
    for (let y = 0; y < w; y += part) for (let x = 0; x < w; x += part) {
      await rest();
      const want = (part === w ? all : counts[y / part * 4 + x / part]) * (w / size) ** 2;
      bins.fill(0);
      for (let j = y; j < y + part; j++) for (let i = x; i < x + part; i++) bins[data[(j * w + i) * 4 + 3]]++;
      // At small sizes several texels can tie for the last leaf. Split the tie either side of the cutoff.
      let cut = 255, left = Math.round(want);
      while (cut > 1 && left > bins[cut]) left -= bins[cut--];
      for (let j = y; j < y + part; j++) for (let i = x; i < x + part; i++) {
        const k = (j * w + i) * 4 + 3;
        data[k] = data[k] === cut ? (left-- > 0 ? CUT : CUT - 1) : Math.min(255, Math.floor(data[k] * CUT / cut));
      }
    }
  }
  return levels;
}

export async function twigs(small: boolean) {
  const size = small ? 512 : 1024, part = size / 4;
  const load = async (name: string, width = size, height = size) => {
    const image = await new THREE.ImageLoader().loadAsync(`/drive/${name}${small ? "-small" : ""}.webp`);
    if (image.width !== width || image.height !== height) throw new Error(`Wrong size for ${name}`);
    return image;
  };
  const [color, slopes, wood] = await Promise.all([load("leaves"), load("leaves-n"), load("bark", part, part * 8)]);
  const canvas = document.createElement("canvas");
  const brush = canvas.getContext("2d", { willReadFrequently: true });
  if (!brush) throw new Error("Cannot read tree pictures");
  const read = (image: HTMLImageElement) => {
    canvas.width = image.width; canvas.height = image.height;
    brush.drawImage(image, 0, 0);
    return new Uint8Array(brush.getImageData(0, 0, image.width, image.height).data.buffer);
  };
  const pixels = read(color), levels = await levelsOf(pixels, size);
  const sheet = new THREE.DataTexture(pixels, size, size), bumps = new THREE.Texture(slopes);
  const bark = new THREE.DataArrayTexture(read(wood), part, part, 8);
  bumps.flipY = false;
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  bark.generateMipmaps = true;
  sheet.mipmaps = levels;
  for (const texture of [sheet, bumps, bark]) {
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
  }
  const gaps = small ? null : await dapple();
  return { sheet, bumps, bark, gaps, dispose() { sheet.dispose(); bumps.dispose(); bark.dispose(); gaps?.dispose(); } };
}
