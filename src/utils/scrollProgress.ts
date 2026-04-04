/**
 * Returns a normalized [0, 1] progress value for scroll-driven animations.
 *
 * @param scroll      Current scrollY in pixels
 * @param startVP     Viewport position where progress begins (in viewport heights)
 * @param durationVP  How many viewports the transition spans
 * @param vh          Window inner height (px)
 */
export function scrollProgress(
  scroll: number,
  startVP: number,
  durationVP: number,
  vh: number,
): number {
  return Math.min(Math.max((scroll - startVP * vh) / (durationVP * vh), 0), 1)
}
