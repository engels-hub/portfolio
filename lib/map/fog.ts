import { GW } from './constants';
import { px, TH, TW, ZP } from './iso';
import { hash2 } from './rng';
import type { World } from './world';

const FOG_GRID = 2;
const FOG_RADIUS_MIN = 5;
const FOG_RADIUS_MAX = 12;
const FOG_SOFT = 3;
const FOG_CUT = 0.75;
export const FOG_AHEAD = 4;
export const FOG_Z = 1.2;

const CLOUD = '#FAFCFC';
const CLOUD_SHADE = '#CFDBE4';
const CLOUD_RIM = 'rgba(29,42,58,0.55)';
const CLOUD_CURL = '#D9E3EA';

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Clearing {
  steps: number[];
  cut: number;
}

export interface ClearingView {
  w: number;
  h: number;
  scale: number;
  maxP: number;
  intro: number;
}

export function clearing(world: World, view: ClearingView): Clearing {
  const reach = Math.SQRT2 * view.scale;
  const radius = Math.max(
    FOG_RADIUS_MIN,
    Math.min(FOG_RADIUS_MAX, (0.32 * view.h) / (reach * TH), (0.55 * view.w) / (reach * TW)),
  );
  const front = view.maxP + FOG_AHEAD;
  const steps: number[] = [];
  for (let i = 0; i < world.path.length && i < front; i++) {
    const open = smooth(clamp01(front - i));
    const r = radius * open * view.intro;
    if (r > 0) steps.push((world.path[i] % GW) + 0.5, ((world.path[i] / GW) | 0) + 0.5, r);
  }
  return { steps, cut: (1 + (FOG_CUT * FOG_SOFT) / radius) * Math.SQRT2 };
}

interface FogShapes {
  cuts: number[];
  puffs: number[];
  curls: number[];
}

function fogShapes(world: World, { steps, cut }: Clearing, k: number, ox: number, oy: number, W: number, H: number): FogShapes {
  const cuts: number[] = [];
  for (let n = 0; n < steps.length; n += 3) {
    if ((n / 3) % 3 !== 0 && n < steps.length - 3 * (FOG_AHEAD + 2)) continue;
    const at = px(steps[n], steps[n + 1], FOG_Z);
    const cx = at[0] * k + ox;
    const cy = at[1] * k + oy;
    const rx = steps[n + 2] * cut * TW * k;
    const ry = steps[n + 2] * cut * TH * k;
    if (cx + rx < 0 || cx - rx > W || cy + ry < 0 || cy - ry > H) continue;
    cuts.push(cx, cy, rx, ry);
  }

  const margin = 90;
  const minX = -ox / k - margin;
  const maxX = (W - ox) / k + margin;
  const minY = -oy / k - margin;
  const maxY = (H - oy) / k + margin;
  const u0 = minX / TW;
  const u1 = maxX / TW;
  const s0 = (minY + FOG_Z * ZP) / TH;
  const s1 = (maxY + FOG_Z * ZP) / TH;
  const full = steps.length ? steps[2] : 0;
  const reachX = (minX + maxX) / 2;
  const reachY = (minY + maxY) / 2;
  const spanX = (maxX - minX) / 2 + (full + 1.7 * FOG_SOFT) * Math.SQRT2 * TW;
  const spanY = (maxY - minY) / 2 + (full + 1.7 * FOG_SOFT) * Math.SQRT2 * TH;
  const opened: number[] = [];
  const opening: number[] = [];
  for (let n = 0; n < steps.length; n += 3) {
    const at = px(steps[n], steps[n + 1], FOG_Z);
    if (Math.abs(at[0] - reachX) > spanX || Math.abs(at[1] - reachY) > spanY) continue;
    if (steps[n + 2] === full) opened.push(steps[n], steps[n + 1]);
    else opening.push(steps[n], steps[n + 1], steps[n + 2]);
  }

  const puffs: number[] = [];
  const curls: number[] = [];
  for (let j = Math.floor((s0 - u1) / 2 / FOG_GRID); j <= Math.ceil((s1 - u0) / 2 / FOG_GRID); j++) {
    for (let i = Math.floor((s0 + u0) / 2 / FOG_GRID); i <= Math.ceil((s1 + u1) / 2 / FOG_GRID); i++) {
      const gx = i * FOG_GRID + (hash2(i, j, world.seed ^ 0x1f3d5b) - 0.5) * 1.2;
      const gy = j * FOG_GRID + (hash2(i, j, world.seed ^ 0x6a09e6) - 0.5) * 1.2;
      const at = px(gx, gy, FOG_Z);
      if (at[0] < minX || at[0] > maxX || at[1] < minY || at[1] > maxY) continue;
      let nearest = Infinity;
      for (let n = 0; n < opened.length; n += 2) {
        const dx = gx - opened[n];
        const dy = gy - opened[n + 1];
        nearest = Math.min(nearest, dx * dx + dy * dy);
      }
      let size = (Math.sqrt(nearest) - full) / FOG_SOFT;
      for (let n = 0; n < opening.length && size > 0; n += 3) {
        const dx = gx - opening[n];
        const dy = gy - opening[n + 1];
        size = Math.min(size, (Math.sqrt(dx * dx + dy * dy) - opening[n + 2]) / FOG_SOFT);
      }
      if (size <= 0.03) continue;
      const r = (52 + 16 * hash2(i, j, world.seed ^ 0x3c6ef3)) * Math.pow(Math.min(1, size), 0.6);
      if (size < 1.7) puffs.push(at[0] * k + ox, at[1] * k + oy, r * k);
      if (size >= 1 && Math.floor(r * 7) % 3 === 0) curls.push(at[0] * k + ox, at[1] * k + oy, r * k);
    }
  }
  return { cuts, puffs, curls };
}

export interface FogLayer {
  readonly el: HTMLCanvasElement;
  readonly kind: 'gl' | '2d';
  resize(w: number, h: number, dpr: number): void;
  draw(world: World, clear: Clearing, k: number, ox: number, oy: number): void;
}

const LAYER_CSS = 'position:absolute;inset:0;width:100%;height:100%';

function createCanvasFog(): FogLayer {
  const el = document.createElement('canvas');
  el.style.cssText = LAYER_CSS;
  const ctx = el.getContext('2d')!;
  let ratio = 1;
  return {
    el,
    kind: '2d',
    resize(w, h, dpr) {
      el.width = Math.round(w);
      el.height = Math.round(h);
      ratio = 1 / dpr;
    },
    draw(world, clear, k, ox, oy) {
      const W = el.width;
      const H = el.height;
      const s = k * ratio;
      const { cuts, puffs, curls } = fogShapes(world, clear, s, ox * ratio, oy * ratio, W, H);

      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = CLOUD;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      for (let n = 0; n < cuts.length; n += 4) {
        ctx.moveTo(cuts[n] + cuts[n + 2], cuts[n + 1]);
        ctx.ellipse(cuts[n], cuts[n + 1], cuts[n + 2], cuts[n + 3], 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      const pass = (fill: string, grow: number, scale: number, rise: number) => {
        ctx.beginPath();
        for (let n = 0; n < puffs.length; n += 3) {
          const r = puffs[n + 2] * scale + grow;
          const y = puffs[n + 1] - puffs[n + 2] * rise;
          ctx.moveTo(puffs[n] + r, y);
          ctx.arc(puffs[n], y, r, 0, Math.PI * 2);
        }
        ctx.fillStyle = fill;
        ctx.fill();
      };
      pass(CLOUD_RIM, 1.3 * s, 1, 0);
      pass(CLOUD_SHADE, 0, 1, 0);
      pass(CLOUD, 0, 0.93, 0.13);

      ctx.beginPath();
      for (let n = 0; n < curls.length; n += 3) {
        const r = curls[n + 2];
        ctx.moveTo(curls[n] - r * 0.5, curls[n + 1] - r * 0.1);
        ctx.arc(curls[n], curls[n + 1] - r * 0.1, r * 0.5, Math.PI, Math.PI * 1.62);
      }
      ctx.strokeStyle = CLOUD_CURL;
      ctx.lineWidth = 2.2 * s;
      ctx.lineCap = 'round';
      ctx.stroke();
    },
  };
}

const VERTEX = `
attribute vec2 aPos;
attribute vec3 aShape;
uniform vec2 uSize;
varying vec3 vShape;
void main() {
  vShape = aShape;
  vec2 c = aPos / uSize * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
uniform vec4 uColor;
uniform float uMode;
varying vec3 vShape;
void main() {
  float d = length(vShape.xy);
  if (uMode > 1.5) {
    float ring = 1.0 - smoothstep(vShape.z * 0.6, vShape.z, abs(d - (1.0 - vShape.z)));
    gl_FragColor = uColor * ring * step(atan(vShape.y, vShape.x), -1.19);
  } else if (uMode > 0.5) {
    gl_FragColor = uColor;
  } else {
    gl_FragColor = uColor * (1.0 - smoothstep(1.0 - vShape.z, 1.0, d));
  }
}`;

const CORNERS = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];

function rgba(hex: string, alpha = 1): [number, number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(((n >> 16) & 255) / 255) * alpha, (((n >> 8) & 255) / 255) * alpha, ((n & 255) / 255) * alpha, alpha];
}

const GL_CLOUD = rgba(CLOUD);
const GL_SHADE = rgba(CLOUD_SHADE);
const GL_RIM = rgba('#1D2A3A', 0.55);
const GL_CURL = rgba(CLOUD_CURL);

function createGlFog(allowSoftware: boolean, onLost: () => void): FogLayer | null {
  const el = document.createElement('canvas');
  el.style.cssText = LAYER_CSS;
  const gl = el.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: !allowSoftware,
  });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uSize = uniform('uSize');
  const uColor = uniform('uColor');
  const uMode = uniform('uMode');

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const aPos = gl.getAttribLocation(program, 'aPos');
  const aShape = gl.getAttribLocation(program, 'aShape');
  gl.enableVertexAttribArray(aPos);
  gl.enableVertexAttribArray(aShape);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(aShape, 3, gl.FLOAT, false, 20, 8);

  el.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    onLost();
  });

  let data = new Float32Array(30 * 256);
  let count = 0;
  const quad = (cx: number, cy: number, rx: number, ry: number, width = 1.5 / Math.max(1, Math.min(rx, ry))) => {
    if ((count + 6) * 5 > data.length) {
      const bigger = new Float32Array(data.length * 2);
      bigger.set(data);
      data = bigger;
    }
    let o = count * 5;
    for (let c = 0; c < 12; c += 2) {
      const u = CORNERS[c];
      const v = CORNERS[c + 1];
      data[o++] = cx + u * rx;
      data[o++] = cy + v * ry;
      data[o++] = u;
      data[o++] = v;
      data[o++] = width;
    }
    count += 6;
  };

  return {
    el,
    kind: 'gl',
    resize(w, h, dpr) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
    },
    draw(world, clear, k, ox, oy) {
      const W = el.width;
      const H = el.height;
      const { cuts, puffs, curls } = fogShapes(world, clear, k, ox, oy, W, H);

      count = 0;
      quad(W / 2, H / 2, W / 2, H / 2);
      for (let n = 0; n < cuts.length; n += 4) quad(cuts[n], cuts[n + 1], cuts[n + 2], cuts[n + 3]);
      const rim = count;
      for (let n = 0; n < puffs.length; n += 3) quad(puffs[n], puffs[n + 1], puffs[n + 2] + 1.3 * k, puffs[n + 2] + 1.3 * k);
      const shade = count;
      for (let n = 0; n < puffs.length; n += 3) quad(puffs[n], puffs[n + 1], puffs[n + 2], puffs[n + 2]);
      const body = count;
      for (let n = 0; n < puffs.length; n += 3) {
        quad(puffs[n], puffs[n + 1] - puffs[n + 2] * 0.13, puffs[n + 2] * 0.93, puffs[n + 2] * 0.93);
      }
      const curl = count;
      const half = 1.1 * k;
      for (let n = 0; n < curls.length; n += 3) {
        const r = curls[n + 2] * 0.5 + half;
        quad(curls[n], curls[n + 1] - curls[n + 2] * 0.1, r, r, half / r);
      }
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 5), gl.DYNAMIC_DRAW);

      gl.viewport(0, 0, W, H);
      gl.uniform2f(uSize, W, H);
      gl.disable(gl.BLEND);
      gl.uniform1f(uMode, 1);
      gl.uniform4fv(uColor, GL_CLOUD);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.uniform1f(uMode, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4f(uColor, 0, 0, 0, 1);
      gl.drawArrays(gl.TRIANGLES, 6, rim - 6);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform4fv(uColor, GL_RIM);
      gl.drawArrays(gl.TRIANGLES, rim, shade - rim);
      gl.uniform4fv(uColor, GL_SHADE);
      gl.drawArrays(gl.TRIANGLES, shade, body - shade);
      gl.uniform4fv(uColor, GL_CLOUD);
      gl.drawArrays(gl.TRIANGLES, body, curl - body);
      gl.uniform1f(uMode, 2);
      gl.uniform4fv(uColor, GL_CURL);
      gl.drawArrays(gl.TRIANGLES, curl, count - curl);
    },
  };
}

export type CloudMode = 'auto' | 'gl' | '2d';

export function createFogLayer(mode: CloudMode, onLost: () => void): FogLayer {
  return (mode !== '2d' && createGlFog(mode === 'gl', onLost)) || createCanvasFog();
}
