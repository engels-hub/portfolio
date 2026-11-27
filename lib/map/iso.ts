export type Pt = [number, number];

export const TW = 26;
export const TH = 13;
export const ZP = 29;

export function px(x: number, y: number, z: number): Pt {
  return [(x - y) * TW, (x + y) * TH - z * ZP];
}
