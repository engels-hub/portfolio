import { GL, GW, LEVEL, MAX_LEVEL, SUB } from './constants';
import { cubeAt, type CubePose } from './cube';
import { clearing, createFogLayer, FOG_AHEAD, FOG_Z, type Clearing, type CloudMode, type FogLayer } from './fog';
import type { FaceTexture } from './glbCube';
import { px, TH, TW, ZP, type Pt } from './iso';
import { PAD_CELLS, PREFABS, type PrefabType } from './prefabs';
import { hash2, valueNoise } from './rng';
import { Kind, type World } from './world';

export interface MapStop {
  name: string;
  prefab: PrefabType;
}

export interface View {
  p: number;
  active: number;
  stops: MapStop[];
  w: number;
  h: number;
  dpr: number;
  scale: number;
  focusY: number;
  labelFont: string;
  faces?: (FaceTexture | null)[];
  maxP: number;
  intro: number;
}

export interface RendererOptions {
  clouds?: CloudMode;
}

export interface Renderer {
  clouds(): 'gl' | '2d';
  resize(view: View): void;
  draw(world: World, view: View): void;
  destroy(): void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const VW = TW / SUB;
const VH = TH / SUB;
const VZ = ZP / SUB;
const VIEW_DIR = [1, 1, (2 * TH) / ZP];

const INK = '#1D2A3A';
const ACCENT = '#C2410C';
const PATH_TOP = '#F6ECD2';
const PAD_TOP = '#E4DCC6';
const WATER_Z = 0.4;
const WATER = ['#7DB5DD', '#6FAAD6', '#629FCD', '#5694C4'];
const LAND = [
  '#E6DDA9',
  '#D3E0A0',
  '#BDD68A',
  '#A6CC7C',
  '#8FC06F',
  '#79B36B',
  '#66A568',
  '#5A9766',
  '#8E9C84',
  '#A7A29C',
  '#BDB9B4',
  '#EEF1F0',
];
const GRID_LINE = 'rgba(29,42,58,0.2)';
const DECOR_LINE = 'rgba(29,42,58,0.38)';
const PREFAB_LINE = 'rgba(29,42,58,0.3)';
const SCENERY = 3;
const OVERHANG = Math.max(4, ...Object.values(PREFABS).map((m) => m.height)) + 1;

const shadeCache = new Map<string, string>();
function shade(hex: string, f: number): string {
  const key = hex + f;
  let out = shadeCache.get(key);
  if (!out) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    const b = Math.min(255, Math.round((n & 255) * f));
    out = `rgb(${r},${g},${b})`;
    shadeCache.set(key, out);
  }
  return out;
}

const land = (level: number) => LAND[Math.max(1, Math.min(MAX_LEVEL, Math.ceil(level))) - 1];
const mod = (n: number, m: number) => ((n % m) + m) % m;

function vpx(fx: number, fy: number, z: number): Pt {
  return [(fx - fy) * VW, (fx + fy) * VH - z * VZ];
}

function quad(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, c: Pt, d: Pt, fill: string) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(c[0], c[1]);
  ctx.lineTo(d[0], d[1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

type Project = (x: number, y: number, z: number) => Pt;

function box(
  ctx: CanvasRenderingContext2D,
  at: Project,
  x: number,
  y: number,
  z0: number,
  w: number,
  d: number,
  hgt: number,
  colour: string,
) {
  const z1 = z0 + hgt;
  quad(ctx, at(x, y + d, z1), at(x + w, y + d, z1), at(x + w, y + d, z0), at(x, y + d, z0), shade(colour, 0.74));
  quad(ctx, at(x + w, y, z1), at(x + w, y + d, z1), at(x + w, y + d, z0), at(x + w, y, z0), shade(colour, 0.87));
  quad(ctx, at(x, y, z1), at(x + w, y, z1), at(x + w, y + d, z1), at(x, y + d, z1), colour);
}

function strata(ctx: CanvasRenderingContext2D, from: number, to: number, light: number, corner: (z: number) => [Pt, Pt]) {
  for (let z = from; z < to; ) {
    const zn = Math.min(to, Math.floor(z) + 1);
    const [a0, b0] = corner(z);
    const [a1, b1] = corner(zn);
    quad(ctx, a1, b1, b0, a0, shade(land(zn), light));
    z = zn;
  }
}

const surface = (ground: number) => (ground <= 0 ? WATER_Z : ground);

function uniform(world: World, bx: number, by: number, n: number): boolean {
  const g = world.ground(bx, by);
  const kind = world.kind(bx, by);
  if (kind === Kind.Pad || (kind === Kind.Path && n > SUB)) return false;
  for (let y = by; y < by + n; y++) {
    for (let x = bx; x < bx + n; x++) {
      if (world.ground(x, y) !== g || world.kind(x, y) !== kind) return false;
    }
  }
  return true;
}

function drawBlock(ctx: CanvasRenderingContext2D, world: World, stops: MapStop[], bx: number, by: number, n: number, maxY: number) {
  const g = world.ground(bx, by);
  const top = surface(g);
  const kind = world.kind(bx, by);
  if ((bx + by) * VH - (top + (kind === Kind.Pad ? OVERHANG : SCENERY)) * VZ > maxY) return;
  const r2 = hash2(bx, by, world.seed ^ 0x2c1b3d);

  ctx.lineWidth = 0.5;
  ctx.strokeStyle = GRID_LINE;
  if (g > 0) {
    for (let i = 0; i < n; i++) {
      const lx = bx + i;
      const ly = by + n;
      const left = surface(world.ground(lx, ly));
      if (left < top) strata(ctx, left, top, 0.74, (z) => [vpx(lx, ly, z), vpx(lx + 1, ly, z)]);
      const rx = bx + n;
      const ry = by + i;
      const right = surface(world.ground(rx, ry));
      if (right < top) strata(ctx, right, top, 0.87, (z) => [vpx(rx, ry + 1, z), vpx(rx, ry, z)]);
    }
  }

  let colour: string;
  if (g <= 0) {
    colour = WATER[Math.min(3, -g)];
    ctx.strokeStyle = colour;
  } else if (kind === Kind.Path) {
    colour = r2 < 0.5 ? PATH_TOP : shade(PATH_TOP, 0.97);
  } else if (kind === Kind.Pad) {
    colour = r2 < 0.5 ? PAD_TOP : shade(PAD_TOP, 0.96);
  } else {
    colour = shade(land(top), r2 < 0.33 ? 0.95 : r2 < 0.66 ? 0.98 : 1);
  }
  quad(ctx, vpx(bx, by, top), vpx(bx + n, by, top), vpx(bx + n, by + n, top), vpx(bx, by + n, top), colour);

  for (let y = by; y < by + n; y++) {
    for (let x = bx; x < bx + n; x++) drawExtras(ctx, world, stops, x, y, g, kind);
  }
}

function drawExtras(ctx: CanvasRenderingContext2D, world: World, stops: MapStop[], fx: number, fy: number, g: number, kind: Kind) {
  const top = surface(g);
  const r1 = hash2(fx, fy, world.seed ^ 0x51ed27);
  const r2 = hash2(fx, fy, world.seed ^ 0x2c1b3d);
  ctx.lineWidth = 0.5;
  const centre = vpx(fx + 0.5, fy + 0.5, top);

  if (g <= 0) {
    if (r1 > 0.94) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(centre[0] - 3, centre[1]);
      ctx.lineTo(centre[0] + 2.5, centre[1]);
      ctx.stroke();
    }
    return;
  }
  if (kind === Kind.Path) {
    const m = (SUB - 1) >> 1;
    if (mod(fx, SUB) === m && mod(fy, SUB) === m) {
      ctx.fillStyle = ACCENT;
      ctx.beginPath();
      ctx.ellipse(centre[0], centre[1], 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (kind === Kind.Pad) {
    const stop = world.prefabAt[Math.floor(fy / SUB) * GW + Math.floor(fx / SUB)];
    if (stop < 0) return;
    const origin = world.prefabCell[stop];
    const lx = fx - (origin % GW) * SUB;
    const ly = fy - ((origin / GW) | 0) * SUB;
    const model = PREFABS[stops[stop].prefab] ?? PREFABS.home;
    ctx.strokeStyle = PREFAB_LINE;
    for (let z = 0; z < model.height; z++) {
      const c = model.at(lx, ly, z);
      if (!c) continue;
      const z0 = g + z;
      const z1 = z0 + 1;
      if (!model.at(lx, ly + 1, z)) {
        quad(ctx, vpx(fx, fy + 1, z1), vpx(fx + 1, fy + 1, z1), vpx(fx + 1, fy + 1, z0), vpx(fx, fy + 1, z0), shade(c, 0.74));
      }
      if (!model.at(lx + 1, ly, z)) {
        quad(ctx, vpx(fx + 1, fy, z1), vpx(fx + 1, fy + 1, z1), vpx(fx + 1, fy + 1, z0), vpx(fx + 1, fy, z0), shade(c, 0.87));
      }
      if (!model.at(lx, ly, z + 1)) {
        quad(ctx, vpx(fx, fy, z1), vpx(fx + 1, fy, z1), vpx(fx + 1, fy + 1, z1), vpx(fx, fy + 1, z1), c);
      }
    }
    return;
  }

  if (world.clearance(fx, fy) <= 3) return;
  ctx.strokeStyle = DECOR_LINE;
  const forest = valueNoise(fx, fy, 16, world.seed ^ 0x7f4a7c);
  if (g >= 2 && g <= 8 && r1 < (forest > 0.58 ? 0.3 : forest > 0.48 ? 0.06 : 0.012)) {
    const leaf = g >= 6 ? (r2 < 0.5 ? '#3A7D5A' : '#3E8660') : r2 < 0.5 ? '#478F58' : '#4C9A5E';
    box(ctx, vpx, fx + 0.38, fy + 0.38, g, 0.24, 0.24, 0.8, '#7A5A3C');
    box(ctx, vpx, fx + 0.1, fy + 0.1, g + 0.8, 0.8, 0.8, 1, leaf);
    if (r2 > 0.45) box(ctx, vpx, fx + 0.28, fy + 0.28, g + 1.8, 0.44, 0.44, 0.6, leaf);
  } else if (r1 > 0.988) {
    box(ctx, vpx, fx + 0.25, fy + 0.25, g, 0.5, 0.5, 0.45, '#9A968F');
  } else if (g >= 2 && g <= 6 && r1 > 0.93 && r1 < 0.96) {
    ctx.fillStyle = r2 < 0.34 ? '#FFFFFF' : r2 < 0.67 ? '#F7D154' : '#F29BB4';
    ctx.beginPath();
    ctx.ellipse(centre[0], centre[1], 1.7, 1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFaceGlyph(ctx: CanvasRenderingContext2D, id: number) {
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const eye = (x: number, closed: boolean) => {
    ctx.beginPath();
    if (closed) {
      ctx.moveTo(x - 4, 16);
      ctx.lineTo(x + 4, 16);
      ctx.stroke();
    } else {
      ctx.arc(x, 16, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  eye(13, false);
  eye(27, id === 5);
  ctx.beginPath();
  if (id === 0) ctx.arc(20, 22, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (id === 1) {
    ctx.moveTo(13, 28);
    ctx.lineTo(27, 28);
  } else if (id === 2) ctx.arc(20, 28, 3.6, 0, Math.PI * 2);
  else if (id === 3) {
    ctx.arc(20, 24, 8, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (id === 4) {
    ctx.moveTo(13, 29);
    ctx.lineTo(27, 25);
  } else ctx.arc(20, 22, 8, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
}

function drawCube(ctx: CanvasRenderingContext2D, cube: CubePose, photos?: (FaceTexture | null)[]) {
  const c = cube.center;
  for (let i = 0; i < 6; i++) {
    const f = cube.faces[i];
    const n = [
      (f[0][0] + f[2][0]) / 2 - c[0],
      (f[0][1] + f[2][1]) / 2 - c[1],
      (f[0][2] + f[2][2]) / 2 - c[2],
    ];
    if (n[0] * VIEW_DIR[0] + n[1] * VIEW_DIR[1] + n[2] * VIEW_DIR[2] <= 0.001) continue;
    const p0 = px(f[0][0], f[0][1], f[0][2]);
    const p1 = px(f[1][0], f[1][1], f[1][2]);
    const p3 = px(f[3][0], f[3][1], f[3][2]);
    const light = 1 - 0.26 * Math.max(0, n[0]) - 0.5 * Math.max(0, n[1]) - 0.5 * Math.max(0, -n[2]);
    ctx.save();
    ctx.transform((p1[0] - p0[0]) / 40, (p1[1] - p0[1]) / 40, (p3[0] - p0[0]) / 40, (p3[1] - p0[1]) / 40, p0[0], p0[1]);
    ctx.fillStyle = shade('#FFE3CF', light);
    ctx.fillRect(0, 0, 40, 40);
    const photo = photos?.[i];
    if (photo) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 40, 40);
      ctx.clip();
      ctx.scale(40, 40);
      ctx.transform(...photo.m);
      ctx.drawImage(photo.image, 0, 0, 1, 1);
      ctx.restore();
      ctx.fillStyle = `rgba(0,0,0,${(1 - light) * 0.6})`;
      ctx.fillRect(0, 0, 40, 40);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 40, 40);
    if (!photo) drawFaceGlyph(ctx, i);
    ctx.restore();
  }
}

const TILE = 512;
const PRERENDER_STEPS = 12;
const PRERENDER_BEHIND = 6;
const BLOCKS = [4 * SUB, 2 * SUB, SUB, 1];
const BIG = BLOCKS[0];
const CUBE_LEFT = 100;
const CUBE_TOP = 170;
const CUBE_W = 200;
const CUBE_H = 240;

interface Deadline {
  timeRemaining(): number;
}

export function createRenderer(host: HTMLElement, options: RendererOptions = {}): Renderer {
  const tileBox = document.createElement('div');
  const labelBox = document.createElement('div');
  for (const box of [tileBox, labelBox]) box.style.cssText = 'position:absolute;left:0;top:0;will-change:transform';
  let size = { W: 0, H: 0, cubeX: 0, cubeY: 0, w: 0, h: 0, dpr: 1 };
  let fog: FogLayer = createFogLayer(options.clouds ?? 'auto', () => {
    const fallback = createFogLayer('2d', () => {});
    fallback.resize(size.w, size.h, size.dpr);
    fog.el.replaceWith(fallback.el);
    fog = fallback;
  });
  const cubeCanvas = document.createElement('canvas');
  cubeCanvas.style.position = 'absolute';
  host.replaceChildren(tileBox, fog.el, cubeCanvas, labelBox);
  const cctx = cubeCanvas.getContext('2d')!;

  const tiles = new Map<string, HTMLCanvasElement>();
  const spare: HTMLCanvasElement[] = [];
  let tilesFor: { world: World; k: number } | null = null;
  let current: { world: World; view: View; k: number; ox: number; oy: number } | null = null;
  let idleJob = 0;
  let tileLimit = 64;
  const idle: (cb: (d: Deadline) => void) => number =
    typeof window.requestIdleCallback === 'function'
      ? (cb) => window.requestIdleCallback(cb, { timeout: 300 })
      : (cb) => window.setTimeout(() => cb({ timeRemaining: () => 0 }), 80);

  let labels: { el: HTMLElement; state: string }[] = [];
  let labelsFor: { world: World; k: number } | null = null;

  function dropTiles() {
    for (const c of tiles.values()) {
      c.remove();
      spare.push(c);
    }
    tiles.clear();
  }

  function paint(
    ctx: CanvasRenderingContext2D,
    world: World,
    view: View,
    k: number,
    ox: number,
    oy: number,
    rect: Rect,
    only?: (bx: number, by: number, n: number) => boolean,
  ) {
    if (rect.w <= 0 || rect.h <= 0) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    if (!only) {
      ctx.fillStyle = WATER[3];
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    ctx.setTransform(k, 0, 0, k, ox, oy);
    ctx.lineJoin = 'round';
    const minX = (rect.x - ox) / k;
    const maxX = (rect.x + rect.w - ox) / k;
    const minY = (rect.y - oy) / k;
    const maxY = (rect.y + rect.h - oy) / k;
    const u0 = Math.floor(minX / VW) - 1;
    const u1 = Math.ceil(maxX / VW) + 1;
    const s0 = Math.floor(minY / VH) - 2;
    const s1 = Math.ceil((maxY + (MAX_LEVEL + OVERHANG) * VZ) / VH) + 1;

    const visit = (bx: number, by: number, level: number) => {
      const n = BLOCKS[level];
      if (bx + n - by < u0 || bx - by - n > u1 || bx + by + 2 * n < s0 || bx + by > s1) return;
      if (n === 1 || uniform(world, bx, by, n)) {
        if (!only || only(bx, by, n)) drawBlock(ctx, world, view.stops, bx, by, n, maxY);
        return;
      }
      const part = BLOCKS[level + 1];
      for (let y = by; y < by + n; y += part) {
        for (let x = bx; x < bx + n; x += part) visit(x, y, level + 1);
      }
    };
    const bx0 = Math.floor((s0 + u0) / 2 / BIG) * BIG;
    const bx1 = Math.ceil((s1 + u1) / 2);
    const by0 = Math.floor((s0 - u1) / 2 / BIG) * BIG;
    const by1 = Math.ceil((s1 - u0) / 2);
    for (let by = by0; by <= by1; by += BIG) {
      for (let bx = bx0; bx <= bx1; bx += BIG) visit(bx, by, 0);
    }
    ctx.restore();
  }

  function paintTile(world: World, view: View, k: number, i: number, j: number) {
    const x = i * TILE;
    const y = j * TILE;
    const canvas = spare.pop() ?? document.createElement('canvas');
    canvas.width = canvas.height = TILE;
    canvas.style.cssText = `position:absolute;left:${x / view.dpr}px;top:${y / view.dpr}px;width:${TILE / view.dpr}px;height:${TILE / view.dpr}px`;
    paint(canvas.getContext('2d', { alpha: false })!, world, view, k, -x, -y, { x: 0, y: 0, w: TILE, h: TILE });
    tileBox.append(canvas);
    tiles.set(`${i},${j}`, canvas);
  }

  function clearedBoxes(clear: Clearing, k: number): number[] {
    const boxes: number[] = [];
    for (let n = 0; n < clear.steps.length; n += 3) {
      const at = px(clear.steps[n], clear.steps[n + 1], FOG_Z);
      const r = clear.steps[n + 2] * clear.cut * k;
      boxes.push(at[0] * k - r * TW, at[1] * k - r * TH, at[0] * k + r * TW, at[1] * k + r * TH);
    }
    return boxes;
  }

  function tileDistance(key: string, ox: number, oy: number): number {
    const [i, j] = key.split(',').map(Number);
    return Math.hypot((i + 0.5) * TILE - (size.W / 2 - ox), (j + 0.5) * TILE - (size.H / 2 - oy));
  }

  function recycle(key: string) {
    const canvas = tiles.get(key);
    if (!canvas) return;
    canvas.remove();
    spare.push(canvas);
    tiles.delete(key);
  }

  function prerender(deadline: Deadline) {
    idleJob = 0;
    if (!current) return;
    const { world, view, k, ox, oy } = current;
    const boxes = clearedBoxes(clearing(world, { ...view, maxP: world.path.length, intro: 1 }), k);
    const here = Math.round(view.p);
    const first = Math.max(0, here - PRERENDER_BEHIND);
    const last = Math.min(boxes.length / 4 - 1, here + FOG_AHEAD + PRERENDER_STEPS);
    let painted = 0;
    for (let d = 0; here + d <= last || here - d >= first; d++) {
      for (const step of d === 0 ? [here] : [here + d, here - d]) {
        if (step < first || step > last) continue;
        const n = step * 4;
        for (let j = Math.floor(boxes[n + 1] / TILE); j <= Math.floor(boxes[n + 3] / TILE); j++) {
          for (let i = Math.floor(boxes[n] / TILE); i <= Math.floor(boxes[n + 2] / TILE); i++) {
            const key = `${i},${j}`;
            if (tiles.has(key)) continue;
            if (painted > 0 && deadline.timeRemaining() < 8) {
              idleJob = idle(prerender);
              return;
            }
            if (tiles.size >= tileLimit) {
              let furthest = '';
              let reach = tileDistance(key, ox, oy);
              for (const other of tiles.keys()) {
                const dist = tileDistance(other, ox, oy);
                if (dist > reach) {
                  reach = dist;
                  furthest = other;
                }
              }
              if (!furthest) continue;
              recycle(furthest);
            }
            paintTile(world, view, k, i, j);
            painted++;
          }
        }
      }
    }
  }

  function updateTiles(world: World, view: View, clear: Clearing, k: number, ox: number, oy: number, W: number, H: number) {
    if (!tilesFor || tilesFor.world !== world || tilesFor.k !== k) {
      dropTiles();
      tilesFor = { world, k };
    }
    tileBox.style.transform = `translate(${ox / view.dpr}px,${oy / view.dpr}px)`;

    const boxes = clearedBoxes(clear, k);
    const cleared = (x0: number, y0: number, x1: number, y1: number) => {
      for (let n = 0; n < boxes.length; n += 4) {
        if (boxes[n] < x1 && boxes[n + 2] > x0 && boxes[n + 1] < y1 && boxes[n + 3] > y0) return true;
      }
      return false;
    };

    const i0 = Math.floor(-ox / TILE);
    const i1 = Math.floor((W - ox) / TILE);
    const j0 = Math.floor(-oy / TILE);
    const j1 = Math.floor((H - oy) / TILE);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (tiles.has(`${i},${j}`)) continue;
        if (cleared(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)) paintTile(world, view, k, i, j);
      }
    }

    const limit = (tileLimit = Math.max(64, 2 * (i1 - i0 + 1) * (j1 - j0 + 1)));
    if (tiles.size > limit) {
      const far = [...tiles.keys()].sort((p, q) => tileDistance(q, ox, oy) - tileDistance(p, ox, oy));
      for (const key of far.slice(0, tiles.size - limit)) recycle(key);
    }
  }

  function updateLabels(world: World, view: View, k: number, ox: number, oy: number) {
    labelBox.style.transform = `translate(${ox / view.dpr}px,${oy / view.dpr}px)`;
    if (!labelsFor || labelsFor.world !== world || labelsFor.k !== k) {
      labelsFor = { world, k };
      const s = view.scale;
      labels = world.prefabCell.map((cell, stop) => {
        const model = PREFABS[view.stops[stop].prefab] ?? PREFABS.home;
        const mid = PAD_CELLS / 2;
        const at = px((cell % GW) + mid, ((cell / GW) | 0) + mid, (world.h[cell] + model.height) * LEVEL + 0.4);
        const el = document.createElement('div');
        el.textContent = view.stops[stop].name;
        el.style.cssText =
          `position:absolute;left:${(at[0] * k) / view.dpr}px;top:${(at[1] * k) / view.dpr}px;` +
          `transform:translate(-50%,-50%);display:none;align-items:center;height:${20 * s}px;padding:0 ${8 * s}px;` +
          `border:${1.5 * s}px solid ${INK};font:700 ${13 * s}px/1 ${view.labelFont};` +
          'text-transform:uppercase;white-space:nowrap';
        return { el, state: '' };
      });
      labelBox.replaceChildren(...labels.map((l) => l.el));
    }
    labels.forEach((label, stop) => {
      const shown = view.intro >= 0.6 && world.anchorIdx[stop] <= view.maxP + FOG_AHEAD - 1;
      const state = !shown ? 'hidden' : stop === view.active ? 'active' : 'idle';
      if (state === label.state) return;
      label.state = state;
      label.el.style.display = shown ? 'flex' : 'none';
      label.el.style.background = state === 'active' ? ACCENT : '#FFFFFF';
      label.el.style.color = state === 'active' ? '#FFFFFF' : INK;
    });
  }

  function draw(world: World, view: View) {
    const { W, H, cubeX, cubeY } = size;
    const k = view.dpr * view.scale;
    const cube = cubeAt(world, view.p);
    const cam = px(cube.focus[0], cube.focus[1], cube.focus[2]);
    const ox = Math.round((view.dpr * view.w) / 2 - cam[0] * k);
    const oy = Math.round(view.dpr * view.h * view.focusY - cam[1] * k);

    const clear = clearing(world, view);
    updateTiles(world, view, clear, k, ox, oy, W, H);
    updateLabels(world, view, k, ox, oy);
    current = { world, view, k, ox, oy };
    if (!idleJob) idleJob = idle(prerender);

    fog.draw(world, clear, k, ox, oy);

    const cx = ox - cubeX;
    const cy = oy - cubeY;
    cctx.setTransform(1, 0, 0, 1, 0, 0);
    cctx.clearRect(0, 0, cubeCanvas.width, cubeCanvas.height);
    cctx.setTransform(k, 0, 0, k, cx, cy);
    cctx.lineJoin = 'round';
    drawCube(cctx, cube, view.faces);

    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const f of cube.faces) {
      for (const c of f) {
        const p = px(c[0], c[1], c[2]);
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        y0 = Math.min(y0, p[1]);
        y1 = Math.max(y1, p[1]);
      }
    }
    const { x0: bx0, x1: bx1, y0: by0, y1: by1 } = cube.bounds;
    const E = 0.02;
    paint(
      cctx,
      world,
      view,
      k,
      cx,
      cy,
      { x: Math.floor(x0 * k + cx) - 3, y: Math.floor(y0 * k + cy) - 3, w: Math.ceil((x1 - x0) * k) + 6, h: Math.ceil((y1 - y0) * k) + 6 },
      (bx, by, n) =>
        (bx / SUB >= bx1 - E && (by + n) / SUB > by0 + E) || (by / SUB >= by1 - E && (bx + n) / SUB > bx0 + E),
    );
  }

  return {
    clouds: () => fog.kind,
    resize(view) {
      const k = view.dpr * view.scale;
      size = {
        W: Math.round(view.w * view.dpr),
        H: Math.round(view.h * view.dpr),
        cubeX: Math.round((view.dpr * view.w) / 2 - CUBE_LEFT * k),
        cubeY: Math.round(view.dpr * view.h * view.focusY - CUBE_TOP * k),
        w: view.w,
        h: view.h,
        dpr: view.dpr,
      };
      fog.resize(view.w, view.h, view.dpr);
      cubeCanvas.width = Math.ceil(CUBE_W * k);
      cubeCanvas.height = Math.ceil(CUBE_H * k);
      cubeCanvas.style.left = `${size.cubeX / view.dpr}px`;
      cubeCanvas.style.top = `${size.cubeY / view.dpr}px`;
      cubeCanvas.style.width = `${cubeCanvas.width / view.dpr}px`;
      cubeCanvas.style.height = `${cubeCanvas.height / view.dpr}px`;
    },
    draw,
    destroy() {
      if (idleJob) (window.cancelIdleCallback ?? window.clearTimeout)(idleJob);
      current = null;
      host.replaceChildren();
    },
  };
}
