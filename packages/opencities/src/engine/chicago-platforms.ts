import * as THREE from "three";
import { platformSigns, POST, type PlatformSign } from "./chicago-stations.ts";
import type { ExitBoard } from "./chicago-subway.ts";
import { chicagoSignRatios, drawChicagoSign } from "./explore/signs/chicago-platform.js";
import { transitFont } from "./explore/signs/transit.js";
import type { Pit } from "./pit.ts";
import type { Rails } from "./rails.ts";
import type { StairEntry } from "./station-stairs.ts";

// Estimated 8:1 name panels, with the bottom above a pedestrian's head.
const WIDTH = 2.4, HEIGHT = 0.3, CLEAR = 2.1;
const W = 384, H = 48, GAP = 4, COLUMNS = 4;
const EXIT_H = 120, DIRECTION_H = 36;
const HEADER_H = Math.round(W / chicagoSignRatios.entrance), GUIDE_H = Math.round(W / chicagoSignRatios.overhead);
type Cell = { u: number; v: number; width: number; height: number };

/** The plates flank a single opening. Only the round arrow changes direction, never the lettering. */
function exitPlate(ctx: CanvasRenderingContext2D, address: string, right: boolean) {
  const { family, weight } = transitFont("chicago", address);
  const paper = ctx.createLinearGradient(0, 0, 0, EXIT_H);
  paper.addColorStop(0, "#f4eee0"); paper.addColorStop(1, "#c7bfb2");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, EXIT_H);
  const x = right ? 16 : 98;
  ctx.fillStyle = "#ac2821";
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  ctx.font = `${weight} 43px ${family}`;
  ctx.fillText("EMERGENCY", x, 42, 270);
  ctx.fillText("EXIT", x, 78);
  ctx.font = `${weight} 26px ${family}`;
  ctx.fillText(address, x, 106, 270);
  for (const u of [7, W / 2, W - 7]) for (const v of [7, EXIT_H - 7]) {
    ctx.fillStyle = "#8b8275";
    ctx.fillRect(u - 2, v - 2, 4, 4);
    ctx.fillStyle = "#fffbef";
    ctx.fillRect(u - 2, v - 2, 3, 1);
  }
  ctx.translate(right ? W - 51 : 51, EXIT_H / 2);
  ctx.scale(right ? 1 : -1, 1);
  ctx.fillStyle = "#ac2821";
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = "#eee8d9";
  ctx.beginPath(); ctx.moveTo(-34, -5);
  for (const [a, b] of [[5, -5], [-14, -16], [-8, -23], [30, 0], [-8, 23], [-14, 16], [5, 5], [-34, 5]]) ctx.lineTo(a, b);
  ctx.fill();
}

/** Both faces and all platforms with the same service share one cell. */
async function atlas(signs: PlatformSign[], exits: ExitBoard[], entries: StairEntry[], rest: () => Promise<void>, closed: () => boolean) {
  const cells = new Map<string, number>();
  const labels: PlatformSign[] = [];
  const slots = signs.map((sign) => {
    const key = [sign.name, ...sign.lines].join("|");
    if (!cells.has(key)) cells.set(key, labels.push(sign) - 1);
    return cells.get(key)!;
  });
  const sheet = document.createElement("canvas");
  sheet.width = COLUMNS * (W + 2 * GAP);
  const directions = [...new Set(signs.flatMap((s) => [...s.front, ...s.back]))];
  const band = Math.ceil(labels.length / COLUMNS) * (H + 2 * GAP);
  const bottom = band + Math.ceil(directions.length / COLUMNS) * (DIRECTION_H + 2 * GAP);
  const names = [...new Set(entries.map((e) => e.name))];
  const headers = bottom + Math.ceil(2 * exits.length / COLUMNS) * (EXIT_H + 2 * GAP);
  const guides = headers + Math.ceil(names.length / COLUMNS) * (HEADER_H + 2 * GAP);
  const island = entries.some((e) => e.island);
  sheet.height = guides + (island ? GUIDE_H + 2 * GAP : 0) + 16;
  const ctx = sheet.getContext("2d");
  if (!ctx) return;
  // Unlettered faces take their color from the vertices, sampling a plain white strip.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const paint: (() => void)[] = [];
  const cell = (i: number, top: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): Cell => {
    const x = (i % COLUMNS) * (W + 2 * GAP) + GAP, y = top + Math.floor(i / COLUMNS) * (h + 2 * GAP) + GAP;
    paint.push(() => {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath(); ctx.rect(0, 0, W, h); ctx.clip();
      draw(ctx);
      ctx.restore();
    });
    return { u: x / sheet.width, v: 1 - (y + h) / sheet.height, width: W / sheet.width, height: h / sheet.height };
  };
  const faces = labels.map(({ name, lines }, i) => cell(i, 0, H, (c) => drawChicagoSign(c, { role: "platform", name, lines }, W, H)));
  const services = new Map(directions.map((text, i) => [text, cell(i, band, DIRECTION_H, (c) => {
    const { family, weight } = transitFont("chicago", text);
    c.fillStyle = "#171819";
    c.fillRect(0, 0, W, DIRECTION_H);
    c.fillStyle = "#fff";
    c.font = `${weight} 26px ${family}`;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillText(text, W / 2, DIRECTION_H / 2, W - 16);
  })]));
  const plates = exits.map(({ address }, i) => [0, 1].map((side) =>
    cell(2 * i + side, bottom, EXIT_H, (c) => exitPlate(c, address, side === 0))));
  const entrances = new Map(names.map((name, i) => [name, cell(i, headers, HEADER_H, (c) =>
    drawChicagoSign(c, { role: "entrance", name, line: "Red" }, W, HEADER_H))]));
  const guide = island ? [false, true].map((reverse, i) => cell(i, guides, GUIDE_H, (c) =>
    drawChicagoSign(c, { role: "overhead", line: "Red", left: "95th/Dan Ryan", right: "Howard", reverse }, W, GUIDE_H))) : [];
  // Cold font measurements can be slow. Budget the exit and stair signs as well as the names.
  let since = performance.now();
  for (const [i, draw] of paint.entries()) {
    if (i && (i % COLUMNS === 0 || performance.now() - since > 12)) {
      await rest();
      if (closed()) return;
      since = performance.now();
    }
    draw();
  }
  const texture = new THREE.CanvasTexture(sheet);
  texture.anisotropy = 4;
  return { texture, slots: slots.map((i) => faces[i]), services, plates, entrances, guide, plain: 8 / sheet.height };
}

/** All the platform boards, mounts and tunnel signs share one draw call. */
export async function chicagoPlatforms(data: Rails, center: [number, number], rest: () => Promise<void>, closed = () => false, exits: ExitBoard[] = [], entries: StairEntry[] = [], wells: Pit[] = []) {
  const group = new THREE.Group();
  const empty = { group, update(_clock: number) {}, dispose() { group.removeFromParent(); } };
  if (typeof document === "undefined" || closed()) return empty;
  const signs = platformSigns(data, center, wells);
  const sheet = signs.length || exits.length || entries.length ? await atlas(signs, exits, entries, rest, closed) : undefined;
  if (!sheet) return empty;

  const unit = new THREE.BoxGeometry(), { position, normal, uv } = unit.attributes;
  const points: number[] = [], coords: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new THREE.Color(), litColor = new THREE.Color();
  const box = (anchor: Pick<PlatformSign, "x" | "z" | "dx" | "dz">, along: number, base: number, top: number,
    width: number, depth: number, hex: number, out = 0, cell?: Cell, upper = hex, back?: Cell) => {
    const { x, z, dx, dz } = anchor, start = points.length / 3;
    color.setHex(hex, THREE.LinearSRGBColorSpace);
    litColor.setHex(upper, THREE.LinearSRGBColorSpace);
    for (let j = 0; j < position.count; j++) {
      const a = along + position.getX(j) * width, b = out + position.getZ(j) * depth;
      points.push(x + dx * a - dz * b, base + (0.5 + position.getY(j)) * (top - base), z + dz * a + dx * b);
      // BoxGeometry reverses the back's U axis so the name is legible from either side.
      const face = normal.getZ(j) === 1 ? cell : normal.getZ(j) === -1 ? back : undefined;
      if (face) {
        coords.push(face.u + uv.getX(j) * face.width, face.v + uv.getY(j) * face.height);
        colors.push(1, 1, 1);
      } else {
        coords.push(0.5, sheet.plain);
        const tint = position.getY(j) > 0 ? litColor : color;
        const light = out && !normal.getZ(j) ? 0.7 + 0.4 * normal.getY(j) : 1;
        colors.push(tint.r * light, tint.g * light, tint.b * light);
      }
    }
    for (const index of unit.index!.array) indices.push(start + index);
  };
  signs.forEach((sign, i) => {
    const { left, right } = sign, bottom = Math.max(left, right) + CLEAR;
    box(sign, -POST, left, bottom, 0.075, 0.075, 0x687477);
    box(sign, POST, right, bottom, 0.075, 0.075, 0x687477);
    box(sign, 0, bottom, bottom + HEIGHT, WIDTH, 0.08, 0x687477, 0, sheet.slots[i], 0x687477, sheet.slots[i]);
    const rows = Math.max(sign.front.length, sign.back.length), h = WIDTH * DIRECTION_H / W;
    for (let j = 0; j < rows; j++) {
      const base = bottom + HEIGHT + (rows - 1 - j) * h;
      box(sign, 0, base, base + h, WIDTH, 0.08, 0x171819, 0, sheet.services.get(sign.front[j]), 0x171819, sheet.services.get(sign.back[j]));
    }
  });
  for (const { name, mouth, island } of entries) {
    const header = sheet.entrances.get(name), base = mouth.y + 2.3;
    for (const side of [-1, 1]) box(mouth, side, mouth.y, base, 0.09, 0.09, 0x323739);
    box(mouth, 0, base, base + 2.1 / chicagoSignRatios.entrance, 2.1, 0.12, 0x323739, 0, header, 0x323739, header);
    if (!island) continue;
    const low = island.y + 2.35, top = low + 2.8 / chicagoSignRatios.overhead;
    for (const side of [-1, 1]) box(island, side, top, island.y + 4.05, 0.045, 0.045, 0x414344);
    box(island, 0, low, top, 2.8, 0.095, 0x232424, 0, sheet.guide[0], 0x232424, sheet.guide[1]);
  }
  exits.forEach((exit, i) => {
    const y = exit.y;
    // A shallow reveal, not a collision opening. The State Street pair has push bars.
    box(exit, 0, y - 1.49, y + 0.51, 1.04, 0.03, exit.door ? 0x333436 : 0x1d1916,
      0, undefined, exit.door ? 0x626059 : 0xb88551);
    if (exit.door) {
      box(exit, 0, y - 0.57, y - 0.47, 0.91, 0.095, 0x26272a, 0.045);
      box(exit, 0, y - 0.54, y - 0.49, 0.76, 0.035, 0xa29b89, 0.1);
    } else {
      for (let k = 0; k < 5; k++) {
        const foot = y - 1.49 + k * 0.14;
        box(exit, 0, foot, foot + 0.14, 1, 0.04, 0x584b3b - k * 0x080705, 0.07 - k * 0.012);
        box(exit, 0, foot + 0.125, foot + 0.14, 1, 0.045, 0x9b8769 - k * 0x100e0a, 0.07 - k * 0.012);
      }
    }
    box(exit, 0, y + 0.5, y + 0.59, 1.18, 0.16, 0x3d3935, 0.05);
    box(exit, 0, y - 2.4, y - 1.54, 3.6, 0.52, 0x191816, 0.22);
    box(exit, 0, y - 1.54, y - 1.47, 3.6, 0.56, 0x706656, 0.24);
    for (const side of [-1, 1]) {
      box(exit, side * 0.55, y - 1.49, y + 0.5, 0.08, 0.16, 0x625c50, 0.05);
      box(exit, side * 1.22, y - 0.175, y + 0.175, 1.12, 0.018, 0x756f63, 0, sheet.plates[i][side < 0 ? 0 : 1]);
      box(exit, side * 0.71, y + 0.26, y + 0.49, 0.21, 0.135, 0x292b2c, 0.04);
      box(exit, side * 0.71, y + 0.48, y + 0.74, 0.027, 0.04, 0x656465);
    }
  });
  // Keep the beacon lenses together so a flash updates only their colors.
  const first = colors.length;
  for (const exit of exits) for (const side of [-1, 1]) {
    box(exit, side * 0.71, exit.y + 0.31, exit.y + 0.44, 0.16, 0.07, 0x174575, 0.14);
  }
  unit.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(coords, 2));
  const tint = new THREE.Float32BufferAttribute(colors, 3);
  geometry.setAttribute("color", tint);
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: sheet.texture, vertexColors: true });
  const boards = new THREE.Mesh(geometry, material);
  boards.renderOrder = 10;
  group.add(boards);
  let lit = false;
  return {
    group,
    update(clock: number) {
      const on = clock - Math.floor(clock) < 0.4;
      if (first === tint.array.length || on === lit) return;
      lit = on;
      color.setHex(on ? 0x83d8ff : 0x174575, THREE.LinearSRGBColorSpace);
      for (let j = first / 3; j < tint.count; j++) tint.setXYZ(j, color.r, color.g, color.b);
      tint.clearUpdateRanges();
      tint.addUpdateRange(first, tint.array.length - first);
      tint.needsUpdate = true;
    },
    dispose() { group.removeFromParent(); geometry.dispose(); material.dispose(); sheet.texture.dispose(); },
  };
}
