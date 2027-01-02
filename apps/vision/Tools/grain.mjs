// Pack the web shaders' repeating detail with the workspace's existing image tools.
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const folder = new URL("../OpenCitiesKit/Sources/OpenCitiesKit/", import.meta.url);
const save = (name, pixels, width, height, channels) =>
  sharp(pixels, { raw: { width, height, channels } }).png({ adaptiveFiltering: true }).toFile(fileURLToPath(new URL(name, folder)));
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const smooth = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const dots = (x, z) => {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

// Whole lattice cells make the repeat seamless across 12 × 16 paving stones.
function soft(u, v, rate, offset = 0) {
  const width = Math.round(12 * 1.08 * rate), depth = Math.round(16 * .78 * rate);
  const x = u * width, z = v * depth, a = Math.floor(x), b = Math.floor(z);
  const f = smooth(x - a), g = smooth(z - b);
  const at = (i, j) => dots((a + i) % width + offset, (b + j) % depth + offset);
  return ((1 - f) * at(0, 0) + f * at(1, 0)) * (1 - g) + ((1 - f) * at(0, 1) + f * at(1, 1)) * g;
}

function ground(size) {
  const n = size * size, values = new Float64Array(n * 3), mean = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const u = (i % size + .5) / size, v = (Math.floor(i / size) + .5) / size;
    const rough = rate => .5 * soft(u, v, rate) + .27 * soft(u, v, rate * 2.1, 5)
      + .15 * soft(u, v, rate * 4.3, 11) + .08 * soft(u, v, rate * 8.9, 17);
    const grain = soft(u, v, 9) - .5 + .9 * (soft(u, v, .35) - .5);
    const x = u * 12, z = v * 16 + .5 * (Math.floor(x) % 2);
    const joint = Math.min(Math.abs(x - Math.round(x)), Math.abs(z - Math.round(z)));
    const cut = 1 - smooth((joint - .004) / .031), bevel = 1 - smooth((joint - .03) / .037);
    const stone = dots(Math.floor(x), Math.floor(z) % 16);
    // Luminance of the sidewalk colors, without tinting the aerial photo.
    const low = .3 * .49 + .59 * .495 + .11 * .50, high = .3 * .76 + .59 * .715 + .11 * .645;
    values[3 * i] = .34 * grain;
    values[3 * i + 1] = (low + (high - low) * stone) * (1 + .17 * grain + .16 * bevel - .49 * cut);
    values[3 * i + 2] = .55 * (rough(3) - .5) + .3 * (rough(.7) - .5);
    for (let c = 0; c < 3; c++) mean[c] += values[3 * i + c] / n;
  }
  return Uint8Array.from(values, (value, i) =>
    clamp(Math.round(128 + 255 * (value - mean[i % 3]) / (i % 3 === 1 ? mean[1] : 1)), 0, 255));
}

// The first three CC0 ambientCG channels in surfaces.webp. See ATTRIBUTION.md.
async function walls() {
  const path = new URL("../../../packages/opencities/src/engine/surfaces.webp", import.meta.url);
  const rgb = await sharp(fileURLToPath(path)).removeAlpha().raw().toBuffer();
  const size = 256, n = size * size, atlas = Buffer.alloc(3 * n * 4, 255);
  for (const [c, [height, depth]] of [[.825, .55], [2, .18], [2.1, .28]].entries()) {
    const shift = Math.round(.025 * .72 * size / height) * size;
    for (let i = 0; i < n; i++) {
      const a = rgb[i * 3 + c], b = rgb[((i + n - shift) % n) * 3 + c];
      const relief = a + clamp((a - b) * depth, -40, 40);
      // Match the original atlas's round-to-even conversion.
      const tone = relief % 2 === .5 ? Math.floor(relief) : Math.round(relief);
      const start = (c * n + i) * 4;
      atlas.fill(clamp(tone, 0, 255), start, start + 3);
    }
  }
  return atlas;
}

await save("GroundGrain.png", ground(512), 512, 512, 3);
await save("WallGrain.png", await walls(), 256, 768, 4);
