import type { Sharp } from "sharp";

type Band = "near" | "mid" | "far";
export type Photo = { file: string; data: Buffer; bounds: number[] };
export type DetailPage = Photo & { band: "mid" | "far" };

/** Keep v2's near grid and whole mid/far fallbacks unchanged. Extra grids
 * use the same pixel edges for adjacent crops and their world bounds. */
export async function photoBand(image: Sharp, name: Band, half: number, x: number, z: number) {
  const { width, height } = await image.metadata();
  const across = Math.ceil(Math.max(width, height) / 1024);
  const photos: Photo[] = [], photoPages: DetailPage[] = [];
  const east = (u: number) => x - half + 2 * half * u / width;
  const south = (v: number) => z - half + 2 * half * v / height;
  if (name !== "near") {
    const data = await image.clone().resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 92 }).toBuffer();
    photos.push({ file: `${name}-0-0.webp`, data, bounds: [east(0), south(0), east(width), south(height)] });
    if (across === 1) return { photos, photoPages };
  }
  for (let row = 0; row < across; row++) for (let col = 0; col < across; col++) {
    const left = Math.floor(col * width / across), top = Math.floor(row * height / across);
    const right = Math.floor((col + 1) * width / across), bottom = Math.floor((row + 1) * height / across);
    const data = await image.clone().extract({ left, top, width: right - left, height: bottom - top })
      .webp({ quality: 92 }).toBuffer();
    const bounds = [east(left), south(top), east(right), south(bottom)];
    if (name === "near") photos.push({ file: `near-${col}-${row}.webp`, data, bounds });
    else photoPages.push({ band: name, file: `${name}-page-${col}-${row}.webp`, data, bounds });
  }
  return { photos, photoPages };
}
