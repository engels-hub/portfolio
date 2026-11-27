import { GW, LEVEL } from './constants';
import type { World } from './world';

export type Vec3 = [number, number, number];
export type Face = Vec3[];
export type Faces = Face[];

export interface CubePose {
  faces: Faces;
  center: Vec3;
  focus: Vec3;
  bounds: { x0: number; x1: number; y0: number; y1: number };
}

const TAKEOFF = 0.22;
const LANDING = 0.8;
const SQUASH: [number, number][] = [
  [0, 1],
  [TAKEOFF, 0.62],
  [0.36, 1.28],
  [0.55, 1.02],
  [LANDING, 1.18],
  [0.9, 0.66],
  [1, 1],
];

const ROLL_END = 0.6;
const DROP_END = 0.9;

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t: number) => t * t * (3 - 2 * t);

function keyed(keys: [number, number][], t: number): number {
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

export function restFaces(): Faces {
  const defs: [Vec3, Vec3][] = [
    [[0, 0, 1], [1, 0, 0]],
    [[0, 0, -1], [1, 0, 0]],
    [[1, 0, 0], [0, 1, 0]],
    [[-1, 0, 0], [0, -1, 0]],
    [[0, 1, 0], [-1, 0, 0]],
    [[0, -1, 0], [1, 0, 0]],
  ];
  return defs.map(([n, e1]) => {
    const e2: Vec3 = [
      e1[1] * n[2] - e1[2] * n[1],
      e1[2] * n[0] - e1[0] * n[2],
      e1[0] * n[1] - e1[1] * n[0],
    ];
    const p0: Vec3 = [
      0.5 * n[0] - 0.5 * e1[0] - 0.5 * e2[0],
      0.5 * n[1] - 0.5 * e1[1] - 0.5 * e2[1],
      0.5 * n[2] - 0.5 * e1[2] - 0.5 * e2[2],
    ];
    return [
      p0,
      [p0[0] + e1[0], p0[1] + e1[1], p0[2] + e1[2]],
      [p0[0] + e1[0] + e2[0], p0[1] + e1[1] + e2[1], p0[2] + e1[2] + e2[2]],
      [p0[0] + e2[0], p0[1] + e2[1], p0[2] + e2[2]],
    ];
  });
}

function tip(v: Vec3, dx: number, dy: number, th: number): Vec3 {
  const u = v[0] * dx + v[1] * dy;
  const w = v[2];
  const c = Math.cos(th);
  const s = Math.sin(th);
  const u2 = u * c + w * s;
  return [v[0] + (u2 - u) * dx, v[1] + (u2 - u) * dy, -u * s + w * c];
}

export function rollOrientations(path: number[]): Faces[] {
  let faces = restFaces();
  const out = [faces];
  for (let k = 0; k + 1 < path.length; k++) {
    const dx = (path[k + 1] % GW) - (path[k] % GW);
    const dy = ((path[k + 1] / GW) | 0) - ((path[k] / GW) | 0);
    faces = faces.map((f) =>
      f.map((p): Vec3 => {
        const r = tip(p, dx, dy, Math.PI / 2);
        return [Math.round(r[0] * 2) / 2, Math.round(r[1] * 2) / 2, Math.round(r[2] * 2) / 2];
      }),
    );
    out.push(faces);
  }
  return out;
}

export function isJumpStep(world: World, k: number): boolean {
  const { path, h } = world;
  return k >= 0 && k + 1 < path.length && h[path[k + 1]] > h[path[k]];
}

export function cubeAt(world: World, p: number): CubePose {
  const last = world.path.length - 1;
  let k = Math.min(Math.floor(p), last);
  let t = p - k;
  if (k >= last) {
    k = last;
    t = 0;
  }
  const a = world.path[k];
  const b = world.path[Math.min(k + 1, last)];
  const ax = a % GW;
  const ay = (a / GW) | 0;
  const dx = (b % GW) - ax;
  const dy = ((b / GW) | 0) - ay;
  const za = world.h[a] * LEVEL;
  const zb = world.h[b] * LEVEL;
  const rest = world.orient[k];
  let faces: Faces = rest;
  let center: Vec3 = [ax + 0.5, ay + 0.5, za + 0.5];

  const standing = (orient: Faces, x: number, y: number, bottom: number, sz: number) => {
    const sxy = 1 / Math.sqrt(sz);
    center = [x, y, bottom + 0.5 * sz];
    faces = orient.map((f) => f.map((c): Vec3 => [x + c[0] * sxy, y + c[1] * sxy, center[2] + c[2] * sz]));
  };
  const rolling = (turn: number) => {
    const th = (turn * Math.PI) / 2;
    const pivot: Vec3 = [ax + 0.5 + dx * 0.5, ay + 0.5 + dy * 0.5, za];
    faces = rest.map((f) =>
      f.map((c): Vec3 => {
        const r = tip([c[0] - dx * 0.5, c[1] - dy * 0.5, c[2] + 0.5], dx, dy, th);
        return [pivot[0] + r[0], pivot[1] + r[1], pivot[2] + r[2]];
      }),
    );
    const cc = tip([-dx * 0.5, -dy * 0.5, 0.5], dx, dy, th);
    center = [pivot[0] + cc[0], pivot[1] + cc[1], pivot[2] + cc[2]];
  };
  const settle = (x: number) => x + (smooth(x) - x) * 0.5;

  if (zb > za) {
    const u = clamp01((t - TAKEOFF) / (LANDING - TAKEOFF));
    const rise = 1 - (1 - u) * (1 - u);
    const travel = Math.pow(u, 1.6);
    const arc = (0.9 * (zb - za) + 0.3) * Math.sin(Math.PI * u);
    const sz = keyed(SQUASH, t);
    const sxy = 1 / Math.sqrt(sz);
    const th = (smooth(u) * Math.PI) / 2;
    const cz = za + (zb - za) * rise + arc + 0.5 * sz * (Math.cos(th) + Math.sin(th));
    center = [ax + 0.5 + dx * travel, ay + 0.5 + dy * travel, cz];
    faces = rest.map((f) =>
      f.map((c): Vec3 => {
        const r = tip(c, dx, dy, th);
        return [center[0] + r[0] * sxy, center[1] + r[1] * sxy, cz + r[2] * sz];
      }),
    );
  } else if (zb < za && t > ROLL_END) {
    const fall = clamp01((t - ROLL_END) / (DROP_END - ROLL_END));
    const hard = Math.min(1, (za - zb) / (2 * LEVEL)) * 0.3;
    const sz = keyed(
      [
        [ROLL_END, 1],
        [DROP_END, 1 + hard * 0.5],
        [0.95, 1 - hard],
        [1, 1],
      ],
      t,
    );
    standing(world.orient[k + 1], ax + dx + 0.5, ay + dy + 0.5, za + (zb - za) * fall * fall, sz);
  } else {
    rolling(settle(zb < za ? t / ROLL_END : t));
  }

  const bounds = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const f of faces) {
    for (const c of f) {
      bounds.x0 = Math.min(bounds.x0, c[0]);
      bounds.x1 = Math.max(bounds.x1, c[0]);
      bounds.y0 = Math.min(bounds.y0, c[1]);
      bounds.y1 = Math.max(bounds.y1, c[1]);
    }
  }

  return {
    faces,
    center,
    focus: [ax + 0.5 + dx * t, ay + 0.5 + dy * t, za + (zb - za) * smooth(t) + 0.5],
    bounds,
  };
}
