import * as THREE from "three";
import { SLAB } from "./cuttings.ts";
import { platformOf, topOf, type Footing } from "./footing.ts";
import type { Rails } from "./rails.ts";
import type { StationBoard } from "./explore/signs/station-board.js";

// Estimated 8:1 name panels, with the bottom above a pedestrian's head.
const WIDTH = 2.4, HEIGHT = 0.3, DEPTH = 0.08, CLEAR = 2.1, POST_WIDTH = 0.075;
export const POST = 0.9;
export type PlatformMount = { x: number; z: number; dx: number; dz: number; left: number; right: number; ceiling?: [number, number] };

// A sight-line estimate, not a surveyed interval. See Chicago's SOURCES.md.
export const SIGN_SPACING = 12;
export const signBays = (length: number) => Math.max(1, Math.ceil(length / SIGN_SPACING));

type Placement = {
  track?: { x: number; z: number };
  blocked?: (x: number, z: number) => boolean;
};

export function platformAxis({ ring }: ReturnType<typeof platformOf>) {
  let longest = 0, dx = 0, dz = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length > longest) { longest = length; dx = (b.x - a.x) / length; dz = (b.z - a.z) / length; }
  });
  return { dx, dz };
}

/** One board per bay. A known boarding side lets us keep the posts at the back, even on narrow decks. */
export function* platformMounts(platform: ReturnType<typeof platformOf>, cut?: Footing["cut"], { track, blocked }: Placement = {}): Generator<PlatformMount> {
  const { ring, faces } = platform, { dx, dz } = platformAxis(platform);
  const along = ring.map((p) => p.x * dx + p.z * dz), across = ring.map((p) => p.z * dx - p.x * dz);
  const start = Math.min(...along), end = Math.max(...along);
  if (!faces.length || end - start < WIDTH) return;
  const bays = signBays(end - start), pitch = (end - start) / bays;
  const mountAt = (at: number): PlatformMount | undefined => {
    const edges: { side: number; slope: number }[] = [];
    if (at - WIDTH / 2 < start || at + WIDTH / 2 > end) return;
    along.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = along[j];
      if ((a < at) === (b < at)) return;
      const slope = (across[j] - across[i]) / (b - a);
      edges.push({ side: across[i] + slope * (at - a), slope });
    });
    if (!edges.length || edges.length % 2) return;
    // A cutout at the end of an island can leave a strip on either side.
    edges.sort((a, b) => a.side - b.side);
    let k = 0;
    for (let j = 2; j < edges.length; j += 2) if (edges[j + 1].side - edges[j].side > edges[k + 1].side - edges[k].side) k = j;
    const width = edges[k + 1].side - edges[k].side, mid = (edges[k].side + edges[k + 1].side) / 2;
    // Leave at least a 0.6 m walking lane past the inset and the post itself.
    const back = track && width >= 0.7 ? Math.sign(mid - (track.z * dx - track.x * dz))
      : edges.length > 2 && width >= 1.4 ? (k ? -1 : 1) : 0;
    const inset = Math.min(0.3, Math.max(0.05, width - 1.55));
    const side = mid + back * (width / 2 - inset), x = dx * at - dz * side, z = dz * at + dx * side;
    // Follow the local back edge on a bend. A board parallel to the whole
    // platform can stick out over the street at one end.
    const slope = back ? edges[back > 0 ? k + 1 : k].slope : 0;
    if (Math.abs(slope) > 0.4) return;
    const scale = Math.hypot(1, slope), ux = (dx - dz * slope) / scale, uz = (dz + dx * slope) / scale;
    if (blocked && [-WIDTH / 2, -POST, 0, POST, WIDTH / 2].some((u) => blocked(x + ux * u, z + uz * u))) return;
    // The center is inside. No deck edge may cut through the board's footprint, even between the posts.
    if (ring.some((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const a = (p.x - x) * ux + (p.z - z) * uz, b = (q.x - x) * ux + (q.z - z) * uz;
      const low = Math.max(-WIDTH / 2, Math.min(a, b)), high = Math.min(WIDTH / 2, Math.max(a, b));
      if (low > high) return false;
      const s = (p.z - z) * ux - (p.x - x) * uz, t = (q.z - z) * ux - (q.x - x) * uz;
      const u = a === b ? s : s + (t - s) * (low - a) / (b - a);
      const v = a === b ? t : s + (t - s) * (high - a) / (b - a);
      return Math.min(u, v) <= DEPTH / 2 && Math.max(u, v) >= -DEPTH / 2;
    })) return;
    const left = topOf(platform, x - ux * POST, z - uz * POST), right = topOf(platform, x + ux * POST, z + uz * POST);
    if (left === null || right === null) return;
    const mount = { x, z, dx: ux, dz: uz, left, right };
    if (back || width >= 2.5) return mount;
    // Leave narrow decks free of posts. Both hangers need a roof on this platform's own level.
    const ceiling = (along: number, y: number) => {
      const room = cut?.(x + dx * along, z + dz * along, y);
      if (room?.roofed && room.platform !== undefined && Math.abs(room.platform - y) < 0.1) return room.roof - SLAB;
    };
    const a = ceiling(-POST, left), b = ceiling(POST, right);
    if (a !== undefined && b !== undefined) return { ...mount, ceiling: [a, b] };
  };
  let previous = -Infinity;
  for (let i = 0; i < bays; i++) {
    const center = start + (i + 0.5) * pitch;
    for (const shift of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      if (Math.abs(shift) > pitch * 0.6 || center + shift - previous < WIDTH + 1) continue;
      const mount = mountAt(center + shift);
      if (mount) { yield mount; previous = center + shift; break; }
    }
  }
}

const W = 384, GAP = 4, COLUMNS = 4, METAL = 16;
type Draw<T> = (ctx: CanvasRenderingContext2D, sign: T, width: number, height: number) => void;

function atlas<T>(labels: T[], draw: Draw<T>, w: number, h: number) {
  const sheet = document.createElement("canvas");
  sheet.width = COLUMNS * (w + 2 * GAP);
  sheet.height = Math.ceil(labels.length / COLUMNS) * (h + 2 * GAP) + METAL;
  const ctx = sheet.getContext("2d");
  if (!ctx) return;
  const faces = labels.map((_, i) => {
    const x = (i % COLUMNS) * (w + 2 * GAP) + GAP, y = Math.floor(i / COLUMNS) * (h + 2 * GAP) + GAP;
    return { u: x / sheet.width, v: 1 - (y + h) / sheet.height };
  });
  const paint = () => {
    // Reserve a strip of the same sheet for the metal posts and edges.
    ctx.fillStyle = "#687477";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    labels.forEach((label, i) => {
      const x = (i % COLUMNS) * (w + 2 * GAP) + GAP, y = Math.floor(i / COLUMNS) * (h + 2 * GAP) + GAP;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      draw(ctx, label, w, h);
      ctx.restore();
    });
  };
  paint();
  const texture = new THREE.CanvasTexture(sheet);
  texture.anisotropy = 4;
  return {
    texture, faces, width: w / sheet.width, height: h / sheet.height, metal: (METAL / 2) / sheet.height,
    repaint() { paint(); texture.needsUpdate = true; },
  };
}

/** One mesh per atlas page, sharing each label across both faces and all its mounts. */
export function drawPlatformSigns<T extends PlatformMount>(signs: readonly T[], key: (sign: T) => string, draw: Draw<T>, ratioOf?: (sign: T) => number) {
  const group = new THREE.Group(), meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  const painted: (() => void)[] = [];
  let disposed = false;
  function repaint() { if (!disposed) for (const paint of painted) paint(); }
  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const { geometry, material } of meshes) {
      geometry.dispose();
      material.map?.dispose();
      material.dispose();
    }
    group.clear();
    meshes.length = 0;
    painted.length = 0;
  }
  if (typeof document === "undefined" || !signs.length) return { group, dispose, repaint };

  type Page = { labels: T[]; mounts: { sign: T; slot: number }[]; ratio: number; w: number; h: number; slots: number };
  const pages: Page[] = [], current = new Map<number, Page>(), cells = new Map<string, { page: Page; slot: number }>();
  for (const sign of signs) {
    const label = key(sign);
    let cell = cells.get(label);
    if (!cell) {
      const ratio = ratioOf?.(sign) ?? WIDTH / HEIGHT;
      if (!Number.isFinite(ratio) || ratio <= 0) continue;
      let page = current.get(ratio);
      if (!page || page.labels.length === page.slots) {
        const h = Math.min(1024 - METAL - 2 * GAP, Math.max(1, Math.round(W / ratio)));
        const w = Math.min(W, Math.max(1, Math.round(h * ratio)));
        page = { labels: [], mounts: [], ratio, w, h, slots: COLUMNS * Math.floor((1024 - METAL) / (h + 2 * GAP)) };
        pages.push(page);
        current.set(ratio, page);
      }
      cell = { page, slot: page.labels.push(sign) - 1 };
      cells.set(label, cell);
    }
    cell.page.mounts.push({ sign, slot: cell.slot });
  }

  const unit = new THREE.BoxGeometry(), { position, normal, uv } = unit.attributes;
  for (const { labels, mounts, ratio, w, h } of pages) {
    const sheet = atlas(labels, draw, w, h);
    if (!sheet) continue;
    painted.push(sheet.repaint);
    const points: number[] = [], coords: number[] = [], indices: number[] = [];
    for (const { sign: { x, z, dx, dz, left, right, ceiling }, slot } of mounts) {
      const bottom = Math.max(left, right) + CLEAR, top = bottom + WIDTH / ratio, cell = sheet.faces[slot];
      if (ceiling && Math.min(...ceiling) <= top) continue;
      const box = (along: number, base: number, top: number, width: number, depth: number, board = false) => {
        const start = points.length / 3;
        for (let j = 0; j < position.count; j++) {
          const a = along + position.getX(j) * width, b = position.getZ(j) * depth;
          points.push(x + dx * a - dz * b, base + (0.5 + position.getY(j)) * (top - base), z + dz * a + dx * b);
          // BoxGeometry reverses the back's U axis so the name is legible from either side.
          if (board && normal.getZ(j)) coords.push(cell.u + uv.getX(j) * sheet.width, cell.v + uv.getY(j) * sheet.height);
          else coords.push(0.5, sheet.metal);
        }
        for (const index of unit.index!.array) indices.push(start + index);
      };
      box(-POST, ceiling ? top : left, ceiling?.[0] ?? bottom, POST_WIDTH, POST_WIDTH);
      box(POST, ceiling ? top : right, ceiling?.[1] ?? bottom, POST_WIDTH, POST_WIDTH);
      box(0, bottom, top, WIDTH, DEPTH, true);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(coords, 2));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: sheet.texture }));
    group.add(mesh);
    meshes.push(mesh);
  }
  unit.dispose();
  return { group, dispose, repaint };
}

export type NamedMount = PlatformMount & { name: string; detail?: NonNullable<Rails["platformNames"]>[number][3] };

function stationBoard({ name, detail }: NamedMount): StationBoard {
  const { system, ...label } = detail ?? {};
  return { ...label, name };
}

function drawName(ctx: CanvasRenderingContext2D, { name }: NamedMount, width: number, height: number) {
  ctx.fillStyle = "#292c30";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const font = (px: number) => `600 ${px}px system-ui, sans-serif`;
  const size = height * 0.68, room = width - height * 0.7;
  ctx.font = font(size);
  const measured = ctx.measureText(name).width;
  if (measured > room) ctx.font = font(size * room / measured);
  ctx.fillStyle = "#fff";
  ctx.fillText(name, width / 2, height / 2);
}

/** Use a neutral nameplate unless the map identifies the platform's network. */
export function mappedPlatforms(data: Rails, fonts?: string, boards?: typeof import("./explore/signs/station-board.js"), footing?: Footing) {
  const signs: NamedMount[] = [];
  if (typeof document !== "undefined") {
    const seen = new Set<number>();
    for (const [index, , name, detail] of data.platformNames ?? []) {
      if (!Number.isInteger(index) || index < 0 || index >= data.platforms.length || seen.has(index) || !name.trim()) continue;
      seen.add(index);
      for (const mount of platformMounts(footing?.platform(index) ?? platformOf(data.platforms[index]), footing?.cuts ? footing.cut : undefined))
        signs.push({ ...mount, name, detail: boards ? detail : undefined });
    }
  }
  return drawNames(signs, fonts, boards);
}

export function drawNames(signs: NamedMount[], fonts?: string, boards?: typeof import("./explore/signs/station-board.js")) {
  const result = drawPlatformSigns(
    signs,
    ({ name, detail }) => JSON.stringify([name, detail]),
    (ctx, sign, w, h) => sign.detail ? boards!.drawStationBoard(ctx, sign.detail.system, stationBoard(sign), w, h) : drawName(ctx, sign, w, h),
    (sign) => sign.detail ? boards!.stationBoardRatio(sign.detail.system, stationBoard(sign)) : WIDTH / HEIGHT,
  );
  if (fonts && boards) {
    const needed = new Map<string, ReturnType<typeof boards.stationBoardFonts>[number]>();
    for (const sign of signs) if (sign.detail)
      for (const font of boards.stationBoardFonts(sign.detail.system, stationBoard(sign))) needed.set(font.file, font);
    if (needed.size) void import("./explore/signs/fonts.js")
      .then(({ load }) => load([...needed.values()], { base: fonts }))
      .then(result.repaint)
      .catch((error) => console.warn("Platform sign fonts:", error));
  }
  return result;
}
