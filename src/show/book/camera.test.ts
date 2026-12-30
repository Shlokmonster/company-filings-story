import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { tell } from "@/tell"
import { mix } from "../curves"
import { Camera } from "./camera"
import { measureCover } from "./cover"
import { Folds } from "./folds"
import { Lens } from "./lens"
import { arrange } from "./place"

function cameraOn(file: string, width: number, height: number) {
  const told = tell(readFileSync(file, "utf8"))
  if (!told.ok) throw new Error(told.problem.kind)
  const { layout, placed } = arrange(told.story, width, height, (text, _, size) => text.length * 0.42 * size)!
  const folds = new Folds(layout)
  const lens = new Lens(layout, folds)
  const camera = new Camera(layout, placed, measureCover(width, height, 0), folds, lens, 0)
  return { layout, placed, folds, lens, camera }
}
const ours = (width: number, height: number) => cameraOn("src/data/filings.json", width, height)
const SCREENS = [
  [390, 844],
  [768, 1024],
  [844, 390],
  [1440, 900],
  [2560, 1080],
] as const

describe("the camera", () => {
  it("is straight above the page wherever there is something to read", () => {
    for (const [width, height] of SCREENS) {
      const { camera, placed } = ours(width, height)
      for (const stop of placed.stops) {
        const { pose } = camera.shot(camera.scrollFor(stop))
        expect(pose.y).toBeCloseTo(stop)
        expect([pose.zoom, pose.lean]).toEqual([1, 0])
      }
    }
  })

  it("never jumps while someone scrolls through the whole story", () => {
    for (const [width, height] of SCREENS) {
      const { camera } = ours(width, height)
      let before = camera.shot(0).pose
      for (let scroll = 4; scroll < camera.ends; scroll += 4) {
        const { pose } = camera.shot(scroll)
        const moved = [
          (Math.abs(pose.y - before.y) * pose.zoom) / height, // the higher the camera, the smaller the step looks
          Math.abs(pose.lean - before.lean),
          Math.abs(pose.turn - before.turn),
          Math.abs(Math.log(pose.zoom / before.zoom)),
        ]
        expect(Math.max(...moved), `at ${scroll} on ${width}x${height}`).toBeLessThan(0.05)
        before = pose
      }
    }
  })

  it("never shows the end of the paper while it rises", () => {
    for (const [width, height] of SCREENS) {
      const { camera, layout } = ours(width, height)
      for (let part = 0; part < 0.12; part += 0.01) {
        const { pose } = camera.shot(mix(camera.lifts, camera.ends, part))
        expect(pose.y + height / 2 / pose.zoom, `${width}x${height} at ${part}`).toBeLessThanOrEqual(
          layout.length + 0.5,
        )
      }
    }
  })

  it("shows an empty place in the chart where a year is missing", () => {
    for (const [width, height] of [...SCREENS, [320, 568], [360, 640], [820, 1180]] as const) {
      const { camera, layout, folds, lens } = ours(width, height)
      const { years, gap, yearLength, lying } = layout
      const { pose, fold, hole } = camera.shot(camera.ends)
      folds.amount = fold
      lens.aim(pose)
      /** Where the ridge in the middle of a year stands on the screen. */
      const ridge = (year: number) => lens.project(0, years[year].from + yearLength / 2, folds.ridge)
      const share = (years[gap].from - hole!.from) / (yearLength / 2)
      const edge = lens.project(0, hole!.from, Math.max(0, share) * folds.ridge)

      const screen = `on ${width}x${height}`
      if (lying) expect(edge.x, screen).toBeLessThan((ridge(gap - 1).x * 2 + ridge(gap + 1).x) / 3)
      else {
        // the page before the gap is as tall as the others, and then there is nothing until the next one
        const band = ridge(gap - 1).y - ridge(gap - 2).y
        expect((edge.y - ridge(gap - 1).y) / band, screen).toBeCloseTo(1, 0)
        expect((ridge(gap + 1).y - edge.y) / band, screen).toBeGreaterThan(0.9)
      }
    }
  })

  it("waits at the wrong word while the pen writes", () => {
    const { camera } = ours(1440, 900)
    const [first, last] = [camera.shot(camera.penFrom), camera.shot(camera.penTo - 1)]
    expect([first.part, last.part]).toEqual(["pen", "pen"])
    expect(last.pose.y).toBeCloseTo(first.pose.y)
  })

  it("doesn't wait when there is nothing to correct", () => {
    const { camera } = cameraOn("public/samples/another.json", 1440, 900)
    const parts = new Set<string>()
    for (let scroll = 0; scroll < camera.ends; scroll += 50) parts.add(camera.shot(scroll).part)
    expect([...parts]).toEqual(["cover", "desk", "read", "chart"])
  })

  it("fits the whole chart on the screen at the end", () => {
    for (const [width, height] of SCREENS) {
      const { camera, layout, folds, lens } = ours(width, height)
      const shot = camera.shot(camera.ends)
      folds.amount = shot.fold
      lens.aim(shot.pose)
      for (const x of [0, width])
        for (const y of [layout.years[0].from, layout.length]) {
          const point = lens.project(x, y)
          expect(point.x).toBeGreaterThan(0)
          expect(point.x).toBeLessThan(width)
          expect(point.y).toBeGreaterThan(70)
          expect(point.y).toBeLessThan(height - 60)
        }
    }
  })
})

describe("text on the page", () => {
  it("lands on the same pixels as the drawing under it, also when the camera leans", () => {
    const { lens, layout } = ours(1440, 900)
    const { width, height } = layout
    lens.aim({ x: 700, y: 3000, zoom: 0.8, lean: 0.4, turn: -0.3 })
    const m = /matrix3d\((.+)\)/.exec(lens.css())![1].split(",").map(Number)
    for (const [x, y] of [
      [0, 2700],
      [300, 3100],
      [1440, 3300],
    ]) {
      const [cx, cy, cz] = [0, 1, 2].map((row) => m[row] * x + m[4 + row] * y + m[12 + row])
      // what the browser does with "perspective" on the stage
      const closer = lens.distance / (lens.distance - cz)
      const drawn = lens.project(x, y)
      expect(width / 2 + cx * closer).toBeCloseTo(drawn.x, 1)
      expect(height / 2 + cy * closer).toBeCloseTo(drawn.y, 1)
    }
  })
})
