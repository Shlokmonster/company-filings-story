/* Small sums that every movement and shape on the page is made of. */

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** How far v has come on its way from a to b, from 0 to 1. */
export const progress = (a: number, b: number, v: number) => clamp((v - a) / (b - a))
/** Goes from 0 to 1, slowly at both ends. */
export const smooth = (t: number) => {
  const c = clamp(t)
  return c * c * (3 - 2 * c)
}
/** The same, but softer still. The camera moves like this. */
export const ease = (t: number) => {
  const c = clamp(t)
  return c * c * c * (c * (c * 6 - 15) + 10)
}
/** Zooming feels even when every step makes the picture the same number of times bigger. */
export const zoomBetween = (a: number, b: number, t: number) => Math.exp(mix(Math.log(a), Math.log(b), t))
