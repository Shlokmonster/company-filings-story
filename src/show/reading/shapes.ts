/* Small helpers for shapes that look made by hand, but come out the same on every visit. */

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Goes from 0 to 1, slowly at both ends. */
export const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

const random = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}
/** A line that wanders between -1 and 1 without ever jumping. */
export const wander = (x: number) => {
  const step = Math.floor(x)
  return mix(random(step), random(step + 1), smooth(x - step)) * 2 - 1
}

export type Point = [x: number, y: number]

/** The "d" of an SVG path through these points. */
export const line = (points: Point[]) =>
  points.length ? `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}` : ""

/** The edge of a torn page, from left to right. */
export function tornEdge(width: number, seed: number): Point[] {
  const points: Point[] = []
  for (let x = -6; x <= width + 6; x += 3) {
    const y =
      wander(x / 310 + seed) * 24 +
      wander(x / 96 + seed * 2) * 11 +
      wander(x / 27 + seed * 3) * 5 +
      wander(x / 7 + seed * 4) * 2.2
    points.push([x, y])
  }
  return points
}
