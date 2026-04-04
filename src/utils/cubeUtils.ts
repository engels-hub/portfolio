/**
 * Normalize `current` angle to the equivalent value closest to `target`,
 * preventing easing from spinning the long way around after accumulated drag.
 */
export function normalizeAngleTo(current: number, target: number): number {
  let diff = (current - target) % (2 * Math.PI)
  if (diff > Math.PI) diff -= 2 * Math.PI
  if (diff < -Math.PI) diff += 2 * Math.PI
  return target + diff
}

/**
 * Find which cube face is most forward (largest world-space z-component of face normal).
 * Three.js Euler XYZ: world = Ry * Rx * local
 */
export function findForwardFace(rx: number, ry: number) {
  const candidates = [
    { rx: 0,           ry: 0,          score:  Math.cos(rx) * Math.cos(ry) }, // +Z
    { rx: 0,           ry: Math.PI,    score: -Math.cos(rx) * Math.cos(ry) }, // -Z
    { rx: 0,           ry: -Math.PI/2, score:  Math.sin(ry) },                // +X
    { rx: 0,           ry:  Math.PI/2, score: -Math.sin(ry) },                // -X
    { rx:  Math.PI/2,  ry: 0,          score:  Math.sin(rx) * Math.cos(ry) }, // +Y
    { rx: -Math.PI/2,  ry: 0,          score: -Math.sin(rx) * Math.cos(ry) }, // -Y
  ]
  return candidates.reduce((best, f) => f.score > best.score ? f : best)
}
