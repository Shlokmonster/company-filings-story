import { describe, expect, it } from "vitest"
import { drawRiver, gapBetween, widthOf } from "./river"

/** Reads the outline back, and measures how wide it is at one height. */
function widthAt(path: string, height: number): number {
  const points = path
    .slice(1, -1)
    .split("L")
    .map((p) => p.split(" ").map(Number))
  const half = points.length / 2
  const near = points
    .slice(0, half)
    .reduce((a, b) => (Math.abs(b[1] - height) < Math.abs(a[1] - height) ? b : a))
  const other = points.slice(half).find((p) => p[1] === near[1])!
  return other[0] - near[0]
}

describe("the river", () => {
  // 100 pixels for a crore
  const figures = [
    { revenue: 1e7, profit: 1e6 },
    { revenue: 4e7, profit: -4e6 },
  ]
  const stretches = figures.map((f, i) => ({ from: i * 1000, to: (i + 1) * 1000, ...widthOf(f, 50 / 1e7) }))
  const river = drawRiver(stretches, { middle: 500, blend: 100 })

  it("is as wide as the revenue, in every year", () => {
    // real ink wanders a little, but never more than a sixth of its width
    expect(Math.abs(widthAt(river.ink, 500) - 100)).toBeLessThan(17)
    expect(Math.abs(widthAt(river.ink, 1500) - 400)).toBeLessThan(67)
  })
  it("shows profit in gold and a loss in red, to the same scale", () => {
    expect(widthAt(river.gold, 500)).toBeCloseTo(10, 0)
    expect(widthAt(river.red, 500)).toBe(0)
    expect(widthAt(river.red, 1500)).toBeCloseTo(40, 0)
    expect(widthAt(river.gold, 1500)).toBe(0)
  })
  it("shows a very small year as a thread, and no sales as nothing", () => {
    expect(widthOf({ revenue: 100, profit: 1 }, 50 / 1e7)).toEqual({ ink: 0.7, core: 0.6 })
    expect(widthOf({ revenue: 0, profit: 0 }, 50 / 1e7)).toEqual({ ink: 0, core: 0 })
  })
  it("keeps its width up to the torn edges of a missing year", () => {
    const [before, after] = gapBetween(figures[0], figures[1], 0, 100, 50 / 1e7)
    expect(before).toEqual({ from: 0, to: 50, ink: expect.closeTo(50), core: expect.closeTo(5) })
    expect(after).toEqual({ from: 50, to: 100, ink: expect.closeTo(200), core: expect.closeTo(-20) })
  })
})
