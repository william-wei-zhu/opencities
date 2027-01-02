import * as THREE from "three";
import type { Edge } from "./cuttings.ts";
import { label, load, setFont } from "./explore/signs/fonts.js";
import { drawStationBoard } from "./explore/signs/station-board.js";
import { stationBoardFromTDK } from "./explore/signs/tdk.js";
import { SIGN_SPACING, signBays } from "./platform-signs.ts";
import type { Point } from "./rails.ts";

// One repeating bay per texture. The two stations have different nameplates,
// not two versions of a route/direction sign. See New York's SOURCES.md.
const BAY = SIGN_SPACING, HEIGHT = 2.7;
const inscription = label("HUNTERS · PT · AVE.", "Cinzel", 35);
type Panel = { a: Point; b: Point; from: number; to: number };

function windscreen(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#786f65";
  ctx.fillRect(0, 0, 1200, 270);
  for (let x = 0; x < 1200; x += 75) {
    ctx.fillStyle = "#d2ccc2";
    ctx.fillRect(x + 2, 5, 70, 170);
    ctx.fillStyle = "#bcb8b2";
    ctx.fillRect(x + 2, 181, 70, 84);
    ctx.fillStyle = "#dedbd6";
    ctx.fillRect(x, 0, 2, 270);
    ctx.fillRect(x, 176, 75, 3);
    if (x === 375 || x === 750) {
      for (let i = 3; i < 71; i += 5) for (let j = 6; j < 173; j += 5) ctx.clearRect(x + i, j, 4, 4);
    }
  }
  ctx.fillStyle = "#969697";
  // Keep the same openings but no lettering on the street side.
  ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height / 2, 0, 270, 1200, 270);
  ctx.fillRect(450, 4, 300, 57);
  const { system, sign } = stationBoardFromTDK({ style: { preset: "nyc_vignelli" }, station: { name: "Court Square" } });
  ctx.save();
  ctx.translate(453, 8);
  drawStationBoard(ctx, system, sign, 294, 49);
  ctx.restore();
}

function mosaic(ctx: CanvasRenderingContext2D) {
  const width = ctx.canvas.width;
  ctx.fillStyle = "#b6b0a6";
  ctx.fillRect(0, 0, width, 270);
  ctx.fillStyle = "#383632";
  ctx.fillRect(0, 240, width, 30);
  for (let x = 0; x < width; x += 15) {
    ctx.fillStyle = "#938369";
    ctx.fillRect(x, 1, 14, 28);
    ctx.fillStyle = "#564737";
    ctx.fillRect(x, 4, 14, 3);
    ctx.fillRect(x, 24, 14, 3);
    if (x % 45 === 0) {
      ctx.save();
      ctx.translate(x + 7, 7);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#394154";
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    ctx.fillStyle = "#d2cec4";
    for (let y = 30; y < 240; y += 15) ctx.fillRect(x, y, 14.3, 14.3);
  }
  tablet(ctx);
}

function tablet(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2 - 600, 0);
  for (const [i, color] of ["#726049", "#b5a080", "#56443a", "#aa9372", "#665047"].entries()) {
    const d = i * 2;
    ctx.fillStyle = color;
    ctx.fillRect(420 + d, 45 + d, 360 - d * 2, 75 - d * 2);
  }
  ctx.fillStyle = "#f0e5c9";
  setFont(ctx, inscription);
  ctx.textAlign = "center";
  ctx.fillText(inscription.value, 600, 100, 332);
  ctx.fillStyle = "#32282142";
  for (let x = 420; x < 780; x += 3) ctx.fillRect(x, 45, 0.6, 75);
  for (let y = 45; y < 120; y += 3) ctx.fillRect(420, y, 360, 0.6);
  ctx.restore();
}

function surface(panels: Panel[], paint: (ctx: CanvasRenderingContext2D) => void, fonts?: string) {
  const sheet = document.createElement("canvas");
  const screen = paint === windscreen;
  sheet.width = screen ? 2400 : BAY * 100; sheet.height = screen ? 1080 : 270;
  const ctx = sheet.getContext("2d");
  if (!ctx) throw Error("Station panels require a canvas");
  if (screen) ctx.scale(2, 2);
  paint(ctx);
  const texture = new THREE.CanvasTexture(sheet);
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  if (paint === mosaic && fonts) {
    let disposed = false;
    texture.addEventListener("dispose", () => { disposed = true; });
    void load(inscription.fonts, { base: fonts }).then(() => {
      if (disposed) return;
      tablet(ctx);
      texture.needsUpdate = true;
    }).catch((error) => console.warn("Hunters Point mosaic font:", error));
  }
  const xyz: number[] = [], uv: number[] = [], indices: number[] = [];
  for (const { a, b, from, to } of panels) {
    const i = xyz.length / 3;
    for (const p of [a, b]) xyz.push(p.x, p.y, p.z, p.x, p.y + HEIGHT, p.z);
    const base = screen ? 0.5 : 0;
    uv.push(from, base, from, 1, to, base, to, 1);
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    if (screen) {
      for (const p of [a, b]) xyz.push(p.x, p.y, p.z, p.x, p.y + HEIGHT, p.z);
      uv.push(from, 0, from, 0.5, to, 0, to, 0.5);
      indices.push(i + 4, i + 5, i + 6, i + 5, i + 7, i + 6);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.35 }));
}

export function flushingPanels(screens: [Point, Point][], tubes: number[][], along: (p: Point) => number) {
  const tiles: Panel[] = [];
  return {
    push(p: Point, radius: number, tall: number) {
      for (const [a, b] of screens) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
        const up = p.y - a.y - t * (b.y - a.y);
        if (t < 0 || t > 1 || up <= -tall || up >= HEIGHT) continue;
        const len = Math.hypot(dx, dz), side = ((p.z - a.z) * dx - (p.x - a.x) * dz) / len;
        if (Math.abs(side) >= radius) continue;
        const offset = ((side < 0 ? -1 : 1) * (radius + 0.001) - side) / len;
        p.x -= dz * offset; p.z += dx * offset;
        return true;
      }
      return false;
    },
    wallSigns(track: number[], line: Point[], sides: number[][], edges: [Edge, Edge][]) {
      const tube = tubes.indexOf(track);
      if (tube < 0) return;
      const k = tube === 0 ? 1 : 0, direction = k ? 1 : -1;
      // Use the actual inner wall, not the deck outline. Keep the tile joints
      // continuous around bends and never bridge the space between tracks.
      const wall = (i: number) => {
        const p = line[i], off = direction * (edges[i][k].wide - 0.025);
        return { x: p.x + sides[i][0] * off, y: p.y + 0.6, z: p.z + sides[i][1] * off };
      };
      for (let i = 1; i < line.length; i++) {
        if ([i - 1, i].some((j) => edges[j][k].shared || !edges[j][k].station)) continue;
        const a = wall(i - 1 + k), b = wall(i - k);
        tiles.push({ a, b, from: -direction * along(a) / BAY, to: -direction * along(b) / BAY });
      }
    },
    platforms(fonts?: string) {
      const group = new THREE.Group(), meshes: ReturnType<typeof surface>[] = [];
      if (screens.length) meshes.push(surface(screens.map(([a, b]) => ({ a, b, from: 0, to: signBays(Math.hypot(b.x - a.x, b.z - a.z)) })), windscreen));
      if (tiles.length) meshes.push(surface(tiles, mosaic, fonts));
      if (!meshes.length) return;
      group.add(...meshes);
      return { group, push: this.push, dispose() {
        group.removeFromParent();
        for (const mesh of meshes) {
          mesh.geometry.dispose();
          mesh.material.map?.dispose();
          mesh.material.dispose();
        }
        group.clear();
      } };
    },
  };
}
