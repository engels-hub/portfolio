import { SUB } from './constants';

export type PrefabType = 'home' | 'forge' | 'tower' | 'workshop' | 'academy' | 'stage' | 'tavern';

export const PAD_CELLS = 2;
export const PAD_SIZE = PAD_CELLS * SUB;

type Box = [number, number, number, number, number, number, string];

export interface VoxelModel {
  height: number;
  at(x: number, y: number, z: number): string | undefined;
}

function build(boxes: Box[]): VoxelModel {
  const height = Math.max(...boxes.map((b) => b[2] + b[5]));
  const grid = new Array<string | undefined>(PAD_SIZE * PAD_SIZE * height);
  for (const [bx, by, bz, w, d, h, colour] of boxes) {
    for (let z = bz; z < bz + h; z++) {
      for (let y = by; y < by + d; y++) {
        for (let x = bx; x < bx + w; x++) grid[(z * PAD_SIZE + y) * PAD_SIZE + x] = colour;
      }
    }
  }
  return {
    height,
    at: (x, y, z) =>
      x < 0 || y < 0 || z < 0 || x >= PAD_SIZE || y >= PAD_SIZE || z >= height
        ? undefined
        : grid[(z * PAD_SIZE + y) * PAD_SIZE + x],
  };
}

const GLASS = '#8FC7E8';
const LIT = '#F7D154';

export const PREFABS: Record<PrefabType, VoxelModel> = {
  home: build([
    [1, 1, 0, 4, 4, 4, '#F4EDE0'],
    [4, 3, 0, 1, 1, 2, '#7A4B2A'],
    [4, 1, 2, 1, 1, 1, GLASS],
    [2, 4, 2, 1, 1, 1, GLASS],
    [0, 0, 4, 6, 6, 1, '#C2410C'],
    [1, 1, 5, 4, 4, 1, '#C2410C'],
    [2, 2, 6, 2, 2, 1, '#A8380B'],
    [1, 3, 5, 1, 1, 3, '#7B8494'],
  ]),
  forge: build([
    [0, 1, 0, 6, 4, 3, '#7B8494'],
    [2, 4, 0, 2, 1, 1, '#F59E0B'],
    [2, 4, 1, 2, 1, 1, '#3A3F4A'],
    [5, 2, 1, 1, 1, 1, '#F59E0B'],
    [0, 1, 3, 6, 4, 1, '#4B5563'],
    [0, 5, 3, 6, 1, 1, '#4B5563'],
    [4, 1, 4, 2, 2, 4, '#5B6472'],
    [4, 1, 8, 2, 2, 1, '#3A3F4A'],
    [0, 5, 0, 2, 1, 1, '#3A3F4A'],
  ]),
  tower: build([
    [1, 1, 0, 4, 4, 10, '#D9C7F0'],
    [1, 1, 0, 4, 4, 1, '#BBA8D8'],
    [2, 4, 0, 1, 1, 2, '#5B3A8C'],
    [4, 3, 4, 1, 1, 1, '#5B3A8C'],
    [4, 2, 7, 1, 1, 1, '#5B3A8C'],
    [3, 4, 6, 1, 1, 1, '#5B3A8C'],
    [0, 0, 10, 6, 6, 1, '#7E22CE'],
    [0, 0, 11, 1, 1, 1, '#7E22CE'],
    [5, 0, 11, 1, 1, 1, '#7E22CE'],
    [0, 5, 11, 1, 1, 1, '#7E22CE'],
    [5, 5, 11, 1, 1, 1, '#7E22CE'],
    [2, 2, 11, 2, 2, 2, '#D9C7F0'],
    [2, 2, 13, 2, 2, 1, '#7E22CE'],
  ]),
  workshop: build([
    [0, 1, 0, 6, 4, 3, '#E5E7EB'],
    [2, 4, 0, 2, 1, 2, '#9CA3AF'],
    [5, 2, 1, 1, 1, 1, GLASS],
    [0, 1, 3, 6, 4, 1, '#1D4ED8'],
    [1, 2, 4, 1, 1, 3, '#9CA3AF'],
    [4, 2, 4, 1, 1, 3, '#9CA3AF'],
    [1, 2, 7, 4, 1, 1, '#6B7280'],
    [2, 2, 4, 2, 1, 1, '#F59E0B'],
    [3, 2, 5, 1, 1, 1, '#F59E0B'],
    [3, 2, 6, 1, 1, 1, '#C2410C'],
  ]),
  academy: build([
    [0, 1, 0, 6, 4, 3, '#E8D9B5'],
    [2, 4, 0, 2, 1, 2, '#7A4B2A'],
    [0, 4, 1, 1, 1, 1, GLASS],
    [5, 4, 1, 1, 1, 1, GLASS],
    [5, 2, 1, 1, 1, 1, GLASS],
    [0, 1, 3, 6, 4, 1, '#0F766E'],
    [1, 2, 4, 4, 2, 1, '#0F766E'],
    [0, 1, 3, 2, 2, 4, '#E8D9B5'],
    [1, 2, 5, 1, 1, 1, LIT],
    [0, 1, 7, 2, 2, 1, '#0F766E'],
    [5, 1, 4, 1, 1, 3, '#9CA3AF'],
    [4, 1, 6, 1, 1, 1, '#C2410C'],
  ]),
  stage: build([
    [0, 0, 0, 6, 6, 1, '#B07A45'],
    [0, 0, 1, 1, 1, 4, '#5B3418'],
    [5, 0, 1, 1, 1, 4, '#5B3418'],
    [0, 5, 1, 1, 1, 4, '#5B3418'],
    [5, 5, 1, 1, 1, 4, '#5B3418'],
    [1, 0, 1, 4, 1, 3, '#1D2A3A'],
    [2, 0, 2, 2, 1, 1, GLASS],
    [3, 3, 1, 1, 1, 2, '#3A3F4A'],
    [0, 0, 5, 6, 6, 1, '#F4EDE0'],
    [1, 0, 5, 1, 6, 1, '#DB2777'],
    [3, 0, 5, 1, 6, 1, '#DB2777'],
    [5, 0, 5, 1, 6, 1, '#DB2777'],
    [2, 2, 6, 2, 2, 1, '#DB2777'],
  ]),
  tavern: build([
    [0, 0, 0, 6, 5, 3, '#D9A066'],
    [0, 0, 3, 6, 5, 1, '#B07A45'],
    [2, 4, 0, 1, 1, 2, '#5B3418'],
    [4, 4, 1, 1, 1, 1, LIT],
    [0, 4, 1, 1, 1, 1, LIT],
    [5, 1, 1, 1, 1, 1, LIT],
    [5, 3, 1, 1, 1, 1, LIT],
    [5, 2, 3, 1, 1, 1, LIT],
    [1, 4, 3, 1, 1, 1, LIT],
    [4, 4, 3, 1, 1, 1, LIT],
    [0, 0, 4, 6, 5, 1, '#7C2D12'],
    [0, 1, 5, 6, 3, 1, '#7C2D12'],
    [0, 2, 6, 6, 1, 1, '#8F3A18'],
    [1, 1, 5, 1, 1, 3, '#F4EDE0'],
    [4, 5, 0, 1, 1, 2, '#5B3418'],
    [4, 5, 2, 1, 1, 1, '#C2410C'],
  ]),
};
