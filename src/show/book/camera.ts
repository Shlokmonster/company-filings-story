import { clamp, ease, mix, progress, zoomBetween } from "../curves"
import type { CoverSize } from "./cover"
import type { Folds } from "./folds"
import type { Layout, Span } from "./layout"
import type { Lens, Pose } from "./lens"
import type { Placed } from "./place"

/** Everything that depends on how far someone has scrolled. */
export interface Shot {
  part: "cover" | "desk" | "read" | "pen" | "chart"
  pose: Pose
  /** How far the lid is open, in radians. */
  lid: number
  /** The part of the long page that is on the desk, and the hole where a page is missing. */
  shown: Span
  hole: Span | null
  /** How far the page is folded, from 0 to 1. */
  fold: number
  /** 1 is a bright morning, 0 is night with only the lamp on. */
  daylight: number
  lamp: { x: number; y: number; size: number }
  /** How far the opening, the correction and the chart have come, from 0 to 1. */
  opening: number
  correcting: number
  charting: number
}

const LID_OPEN = 3.06
const QUARTER_TURN = Math.PI / 2
/** In the chart, the torn edges reach this far into a missing year. */
const STUB = 0.03

/** Turns how far someone has scrolled into where the camera is. */
export class Camera {
  /** Scroll heights: the book lies open, the pen's scene begins and ends, the camera lifts, the chart stands. */
  readonly opened: number
  readonly penFrom: number
  readonly penTo: number
  readonly lifts: number
  readonly ends: number
  private readonly firstView: number
  private readonly penView: number
  private readonly lastView: number
  private readonly chart: Pose
  /** Where the page before a missing year ends in the chart. */
  private readonly tornAt: number

  constructor(
    private layout: Layout,
    private placed: Placed,
    private cover: CoverSize,
    private folds: Folds,
    lens: Lens,
    /** The strip at the bottom that a phone's own toolbar can cover. */
    private toolbar: number,
  ) {
    const { height: H, small, length } = layout
    const { pen } = placed
    this.firstView = H * 0.5
    this.lastView = length - H * 0.5
    // while the pen writes, the year above the number stays in view too
    const label = placed.blocks.find((b) => b.kind === "label" && b.page === layout.wrong)
    const underMenu = label ? label.y + H / 2 - layout.menu.to - 8 : Infinity
    this.penView = pen ? Math.min(pen.y + H * (small ? 0.16 : 0.12), underMenu) : Infinity
    this.opened = H * 2.3
    this.penFrom = this.opened + this.penView - this.firstView
    const hold = pen ? H * 1.15 : 0
    this.penTo = this.penFrom + hold
    this.lifts = this.opened + this.lastView - this.firstView + hold
    this.ends = this.lifts + H * 2.85
    this.chart = this.findChart(lens)
    this.tornAt = this.findTornEdge(lens)
    folds.amount = 0
  }

  /** The point of the page in the middle of the screen at this scroll height. The page waits while the pen writes. */
  viewAt(scroll: number) {
    const waited = clamp(scroll - this.penFrom, 0, this.penTo - this.penFrom || 0)
    return this.firstView + scroll - this.opened - waited
  }
  scrollFor(view: number) {
    const waits = view > this.penView ? this.penTo - this.penFrom : 0
    return this.opened + view - this.firstView + waits
  }

  shot(scroll: number): Shot {
    if (scroll < this.opened) return this.opening(scroll / this.opened)
    if (scroll < this.lifts) return this.reading(scroll)
    return this.closing(clamp((scroll - this.lifts) / (this.layout.height * 2.1)))
  }

  /** The camera rises from the red cover, the lid opens, and it comes down again on the first page. */
  private opening(t: number): Shot {
    const { width: W, height: H, small, length } = this.layout
    const { fold, near } = this.cover
    const rise = ease(progress(0.02, 0.42, t))
    const land = ease(progress(0.66, 1, t))
    const far = small ? 0.86 : 0.62
    const centre = fold / 2
    const start = centre + this.toolbar / 2 / near
    const above = mix(start, centre - (H / far) * (small ? 0.13 : 0.095), rise)
    const unrolled = ease(progress(0.72, 0.99, t)) ** 2
    return {
      part: t < 0.2 ? "cover" : "desk",
      pose: {
        x: W / 2,
        y: mix(above, this.firstView, land),
        zoom: zoomBetween(zoomBetween(near, far, rise), 1, land),
        lean: mix(0.74 * rise, 0, ease(progress(0.6, 0.97, t))),
        turn: 0,
      },
      lid: ease(progress(0.44, 0.84, t)) * LID_OPEN,
      shown: { from: 0, to: mix(fold - 1, length, unrolled) },
      hole: this.layout.tear,
      fold: 0,
      daylight: mix(0.34, 1, ease(progress(0.5, 0.95, t))),
      lamp: {
        x: W * mix(0.42, 0.5, rise),
        y: mix(centre - fold * 0.1, centre, rise),
        size: W * (small ? mix(0.72, 1.15, rise) : mix(0.42, 0.66, rise)),
      },
      opening: t,
      correcting: 0,
      charting: 0,
    }
  }

  /** The camera leans while it travels, and settles straight above anything there is to read. */
  private reading(scroll: number): Shot {
    const { width: W, height: H, small, length, years, gap } = this.layout
    const { pen } = this.placed
    const y = this.viewAt(scroll)
    const near = (point: number, from: number, to: number) =>
      1 - ease(progress(H * from, H * to, Math.abs(y - point)))
    const atPen = scroll >= this.penFrom && scroll < this.penTo
    const still = Math.max(
      clamp(1 - (y - this.firstView) / (H * 0.5)),
      near(this.penView, 0.1, 0.5),
      ...this.placed.stops.map((stop) => near(stop, 0.17, 0.5)),
      near(this.lastView, 0.1, 0.6), // it settles once more before it lifts
    )
    // it gets darker in a year with a loss, over the missing page, and most of all before the pen writes
    const missing = gap < 0 ? 0 : near((years[gap].from + years[gap].to) / 2, 0.35, 0.8)
    const dusk = scroll < this.penTo ? ease(progress(H * 0.95, H * 0.2, this.penView - y)) : 0
    return {
      part: atPen ? "pen" : "read",
      pose: {
        ...{ x: W / 2, y, turn: 0 },
        zoom: 1 - (1 - still) * 0.05,
        lean: (1 - still) * (small ? 0.2 : 0.3),
      },
      lid: LID_OPEN,
      shown: { from: 0, to: length + H * 9 },
      hole: this.layout.tear,
      fold: 0,
      daylight: Math.min(1 - 0.22 * this.loss(y), 1 - 0.55 * missing, 1 - 0.8 * dusk),
      lamp: dusk
        ? { x: pen!.x - (small ? W * 0.1 : 0), y: pen!.y + H * 0.06, size: Math.max(W * 0.46, H * 0.55) }
        : { x: W / 2, y, size: Math.max(W, H) * 0.8 },
      opening: 1,
      correcting: atPen ? (scroll - this.penFrom) / (this.penTo - this.penFrom) : +(scroll >= this.penTo),
      charting: 0,
    }
  }

  /** How much of a year with a loss is in view. The first year doesn't count: it still has to explain the ink. */
  private loss(y: number): number {
    const { years, yearLength, read } = this.layout
    const seen = years.map(({ from, to }, i) => {
      if (!i || read((from + to) / 2).core >= 0) return 0
      const at = (y - from) / yearLength
      return progress(-0.5, 0.1, at) * (1 - progress(1, 1.4, at))
    })
    return Math.max(...seen)
  }

  /** The camera lifts, the page folds up like the book it came from, and the whole story stands on the desk. */
  private closing(t: number): Shot {
    const { width: W, height: H, years, length } = this.layout
    const fold = ease(progress(0.16, 0.9, t))
    const last = this.folds.squeeze(this.lastView, fold)
    return {
      part: "chart",
      pose: {
        x: mix(W / 2, this.chart.x, fold),
        y: mix(last, this.chart.y, ease(progress(0, 0.8, t))),
        zoom: zoomBetween(1, this.chart.zoom, ease(progress(0, 0.62, t))),
        lean: this.chart.lean * ease(progress(0.15, 0.95, t)),
        turn: this.chart.turn * ease(progress(0.08, 0.8, t)),
      },
      lid: LID_OPEN,
      // the first page, before the first year, isn't part of the chart, and neither is the blank paper at the end
      shown: {
        from: mix(0, years[0].from - 3, progress(0.02, 0.06, t)),
        to: mix(length + H, years.at(-1)!.to, fold),
      },
      hole: this.widerHole(clamp(t / 0.12), fold),
      fold,
      daylight: 1 - 0.2 * fold,
      lamp: { x: W / 2, y: this.folds.middle, size: (Math.max(W, H) * 0.67) / this.chart.zoom },
      opening: 1,
      correcting: 1,
      charting: t,
    }
  }

  /** The part of the screen that the chart may fill, between the heading and the line under it. */
  private chartRoom() {
    const { width: W, height: H } = this.layout
    const low = H - this.toolbar
    if (H < 480) return { left: W * 0.06, right: W * 0.94, top: 100, bottom: low - 92 }
    if (!this.layout.lying)
      return {
        left: W * 0.31,
        right: W * 0.965,
        top: Math.max(H * 0.21, 158),
        bottom: Math.min(H * 0.83, low - 128),
      }
    const top = W >= 1000 ? Math.max(H * 0.265, 214) : H * 0.34
    return { left: W * 0.055, right: W * 0.945, top, bottom: low - Math.max(168, H * 0.2) }
  }

  /** Looks at the folded page through the real camera, and moves the camera until the page fills its room. */
  private findChart(lens: Lens): Pose {
    const { width: W, margin, years, lying } = this.layout
    const { folds } = this
    const room = this.chartRoom()
    const [wide, tall] = [room.right - room.left, room.bottom - room.top]
    const pose: Pose = {
      ...{ x: W / 2, y: folds.middle, zoom: lying ? 0.3 : 0.5 },
      ...{ lean: lying ? 0.8 : 0.3, turn: lying ? -QUARTER_TURN : 0 },
    }
    let flat = lying ? 0.42 : 0.14 // how much of its length the page keeps when it is folded
    folds.amount = 1
    for (let i = 0; i < 40; i++) {
      folds.steep = Math.acos(flat)
      lens.aim(pose)
      const corners = Array.from({ length: years.length * 2 + 1 }, (_, k) =>
        [-margin, W + margin].map((x) =>
          lens.project(x, years[0].from + k * folds.length, k % 2 ? folds.ridge : 0),
        ),
      ).flat()
      const [xs, ys] = [corners.map((p) => p.x), corners.map((p) => p.y)]
      const box = {
        left: Math.min(...xs),
        right: Math.max(...xs),
        top: Math.min(...ys),
        bottom: Math.max(...ys),
      }
      const [boxWide, boxTall] = [box.right - box.left, box.bottom - box.top]
      pose.zoom *= clamp(Math.min(wide / boxWide, tall / boxTall), 0.5, 2) ** 0.7
      const stretch = lying ? wide / tall / (boxWide / boxTall) : tall / wide / (boxTall / boxWide)
      flat = clamp(flat * stretch ** 0.35, 0.09, 0.66)
      const right = (room.left + room.right - box.left - box.right) / 2 / pose.zoom
      const down = (room.top + room.bottom - box.top - box.bottom) / 2 / pose.zoom / Math.cos(pose.lean)
      if (lying) {
        pose.y -= right * 0.8
        pose.x += down * 0.8
      } else {
        pose.x -= right * 0.8
        pose.y -= down * 0.8
      }
    }
    folds.steep = Math.acos(flat)
    lens.aim(pose)
    return pose
  }

  /**
   * On an upright screen every fold covers the lower half of the one behind it. Nothing covers the page before a
   * missing year, so its torn edge moves up to where the next fold would have been. Or its ink would stand next
   * to the word "Missing".
   */
  private findTornEdge(lens: Lens): number {
    const { years, gap, yearLength, lying } = this.layout
    if (gap < 0) return 0
    const { length, ridge } = this.folds
    const end = years[gap].from
    if (lying) return end + yearLength * STUB
    const nextFold = lens.project(0, end + length, ridge).y
    let y = end - length
    while (y < end && lens.project(0, y, (ridge * (end - y)) / length).y < nextFold) y += length / 200
    return y
  }
  /** In the chart the hole is as wide as the missing year. */
  private widerHole(open: number, fold: number): Span | null {
    const { tear, years, gap, yearLength } = this.layout
    if (!tear) return null
    const stub = yearLength * STUB
    return {
      from: mix(mix(tear.from, years[gap].from + stub, open), this.tornAt, fold),
      to: mix(tear.to, years[gap].to - stub, open),
    }
  }
}
