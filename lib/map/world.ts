import { DIRS, GL, GW, MAX_LEVEL, SUB } from './constants';
import { rollOrientations, type Faces } from './cube';
import { PAD_CELLS } from './prefabs';
import { hash2, mulberry32, valueNoise } from './rng';

export const Kind = { Terrain: 0, Path: 1, Pad: 2 } as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

export interface World {
  seed: number;
  h: Int8Array;
  path: number[];
  anchorIdx: number[];
  prefabAt: Int8Array;
  prefabCell: number[];
  orient: Faces[];
  ground(fx: number, fy: number): number;
  kind(fx: number, fy: number): Kind;
  clearance(fx: number, fy: number): number;
}

const MAX_STEP = 4;

const TERRACES: [number, number][] = [
  [SUB, 0.85],
  [2 * SUB, 0.65],
  [4 * SUB, 0.5],
];
const CHUNK = 16 * SUB;

const MARGIN = 6 * SUB;

export function generateWorld(seed: number, stops: number): World {
  const rand = mulberry32(seed);
  const N = GW * GL;

  const s1 = (seed * 4 + 1) | 0;
  function base(fx: number, fy: number): number {
    const e =
      0.45 * valueNoise(fx, fy, 40, s1) +
      0.27 * valueNoise(fx, fy, 18, s1 + 1) +
      0.17 * valueNoise(fx, fy, 9, s1 + 2) +
      0.11 * valueNoise(fx, fy, 4.5, s1 + 3);
    return Math.max(-6, Math.min(MAX_LEVEL, Math.round((e - 0.4) * 26)));
  }

  const chunks = new Map<number, Int8Array>();
  function buildChunk(cx: number, cy: number): Int8Array {
    const out = new Int8Array(CHUNK * CHUNK);
    for (let y = 0; y < CHUNK; y++) {
      for (let x = 0; x < CHUNK; x++) out[y * CHUNK + x] = base(cx * CHUNK + x, cy * CHUNK + y);
    }
    for (const [n, share] of TERRACES) {
      for (let by = 0; by < CHUNK; by += n) {
        for (let bx = 0; bx < CHUNK; bx += n) {
          let min = 127;
          let max = -128;
          let sum = 0;
          for (let y = by; y < by + n; y++) {
            for (let x = bx; x < bx + n; x++) {
              const v = out[y * CHUNK + x];
              min = Math.min(min, v);
              max = Math.max(max, v);
              sum += v;
            }
          }
          if (max - min !== 1) continue;
          if (hash2((cx * CHUNK + bx) / n, (cy * CHUNK + by) / n, s1 + 7 + n) >= share) continue;
          const level = Math.round(sum / (n * n));
          for (let y = by; y < by + n; y++) out.fill(level, y * CHUNK + bx, y * CHUNK + bx + n);
        }
      }
    }
    return out;
  }
  function terrain(fx: number, fy: number): number {
    const cx = Math.floor(fx / CHUNK);
    const cy = Math.floor(fy / CHUNK);
    const key = (cx + 32768) * 65536 + cy + 32768;
    let chunk = chunks.get(key);
    if (!chunk) chunks.set(key, (chunk = buildChunk(cx, cy)));
    return chunk[(fy - cy * CHUNK) * CHUNK + fx - cx * CHUNK];
  }

  const h = new Int8Array(N);
  const jit = new Float32Array(N);
  const mid = (SUB - 1) >> 1;
  for (let y = 0; y < GL; y++) {
    for (let x = 0; x < GW; x++) {
      h[y * GW + x] = Math.max(0, terrain(x * SUB + mid, y * SUB + mid));
      jit[y * GW + x] = rand();
    }
  }

  const anchors: number[] = [];
  for (let i = 0; i < stops; i++) {
    const ay = 3 + Math.round((i * (GL - 7)) / Math.max(1, stops - 1));
    const ax = 2 + Math.floor(rand() * (GW - 4));
    anchors.push(ay * GW + ax);
    h[ay * GW + ax] = Math.max(1, h[ay * GW + ax]);
  }

  const prefabAt = new Int8Array(N).fill(-1);
  const prefabCell: number[] = [];
  for (let i = 0; i < stops; i++) {
    const ax = anchors[i] % GW;
    const ay = (anchors[i] / GW) | 0;
    const [ox, oy] = rand() < 0.5 ? [ax - PAD_CELLS, ay - 1] : [ax - 1, ay - PAD_CELLS];
    for (let dy = 0; dy < PAD_CELLS; dy++) {
      for (let dx = 0; dx < PAD_CELLS; dx++) prefabAt[(oy + dy) * GW + ox + dx] = i;
    }
    prefabCell.push(oy * GW + ox);
  }

  const used = new Uint8Array(N);
  function route(from: number, to: number): number[] {
    const dist = new Float64Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const done = new Uint8Array(N);
    dist[from] = 0;
    for (;;) {
      let u = -1;
      let best = Infinity;
      for (let k = 0; k < N; k++) {
        if (!done[k] && dist[k] < best) {
          best = dist[k];
          u = k;
        }
      }
      if (u < 0 || u === to) break;
      done[u] = 1;
      const ux = u % GW;
      const uy = (u / GW) | 0;
      for (const [ddx, ddy] of DIRS) {
        const vx = ux + ddx;
        const vy = uy + ddy;
        if (vx < 0 || vy < 0 || vx >= GW || vy >= GL) continue;
        const w = vy * GW + vx;
        if (prefabAt[w] >= 0) continue;
        const climb = Math.abs(h[w] - h[u]);
        const cost =
          1 + climb + (h[w] === 0 ? 3 : 0) + jit[w] * 1.5 + (used[w] ? 6 : 0);
        if (dist[u] + cost < dist[w]) {
          dist[w] = dist[u] + cost;
          prev[w] = u;
        }
      }
    }
    const out: number[] = [];
    for (let c = to; c !== -1; c = prev[c]) out.push(c);
    return out.reverse();
  }
  const path = [anchors[0]];
  const anchorIdx = [0];
  used[anchors[0]] = 1;
  for (let i = 1; i < stops; i++) {
    const seg = route(anchors[i - 1], anchors[i]);
    for (let s = 1; s < seg.length; s++) {
      path.push(seg[s]);
      used[seg[s]] = 1;
    }
    anchorIdx.push(path.length - 1);
  }

  for (let i = 0; i < path.length; i++) h[path[i]] = Math.max(1, h[path[i]]);
  for (let i = 1; i < path.length; i++) {
    if (h[path[i]] - h[path[i - 1]] > MAX_STEP) h[path[i]] = h[path[i - 1]] + MAX_STEP;
  }
  for (let i = path.length - 2; i >= 0; i--) {
    if (h[path[i]] - h[path[i + 1]] > MAX_STEP) h[path[i]] = h[path[i + 1]] + MAX_STEP;
  }
  for (let c = 0; c < N; c++) if (prefabAt[c] >= 0) h[c] = h[anchors[prefabAt[c]]];

  const RX = -MARGIN;
  const RY = -MARGIN;
  const RW = GW * SUB + 2 * MARGIN;
  const RH = GL * SUB + 2 * MARGIN;
  const dist = new Uint8Array(RW * RH).fill(255);
  const target = new Int8Array(RW * RH);
  const kinds = new Uint8Array(RW * RH);
  const queue = new Int32Array(RW * RH);
  let tail = 0;
  function seedCell(cell: number, kind: Kind) {
    const cx = (cell % GW) * SUB;
    const cy = ((cell / GW) | 0) * SUB;
    for (let dy = 0; dy < SUB; dy++) {
      for (let dx = 0; dx < SUB; dx++) {
        const i = (cy + dy - RY) * RW + (cx + dx - RX);
        if (dist[i] === 0) continue;
        dist[i] = 0;
        target[i] = h[cell];
        kinds[i] = kind;
        queue[tail++] = i;
      }
    }
  }
  for (const cell of path) seedCell(cell, Kind.Path);
  for (let c = 0; c < N; c++) if (prefabAt[c] >= 0) seedCell(c, Kind.Pad);
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const d = dist[i];
    if (d >= 254) continue;
    const ix = i % RW;
    const iy = (i / RW) | 0;
    for (const [ddx, ddy] of DIRS) {
      const jx = ix + ddx;
      const jy = iy + ddy;
      if (jx < 0 || jy < 0 || jx >= RW || jy >= RH) continue;
      const j = jy * RW + jx;
      if (dist[j] !== 255) continue;
      dist[j] = d + 1;
      target[j] = target[i];
      queue[tail++] = j;
    }
  }
  const shaped = new Int8Array(RW * RH);
  for (let i = 0; i < RW * RH; i++) {
    const d = dist[i];
    const t = target[i];
    if (d === 0) {
      shaped[i] = t;
      continue;
    }
    const lo = t - d - Math.max(0, d - 6) * 2;
    const hi = t + (d >> 1) + Math.max(0, d - 8) * 2;
    const g = terrain((i % RW) + RX, ((i / RW) | 0) + RY);
    shaped[i] = Math.max(lo, Math.min(hi, g));
  }

  const inRegion = (fx: number, fy: number) => fx >= RX && fy >= RY && fx < RX + RW && fy < RY + RH;

  return {
    seed,
    h,
    path,
    anchorIdx,
    prefabAt,
    prefabCell,
    orient: rollOrientations(path),
    ground: (fx, fy) => (inRegion(fx, fy) ? shaped[(fy - RY) * RW + (fx - RX)] : terrain(fx, fy)),
    kind: (fx, fy) => (inRegion(fx, fy) ? (kinds[(fy - RY) * RW + (fx - RX)] as Kind) : Kind.Terrain),
    clearance: (fx, fy) => (inRegion(fx, fy) ? dist[(fy - RY) * RW + (fx - RX)] : 255),
  };
}
