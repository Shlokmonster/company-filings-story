import type { Figures } from "@/clean/company"
import { mix, smooth } from "../curves"
import type { Page } from "@/write/story"
import { measureCover } from "./cover"

/*
 * Where the river runs on the long page, in "page pixels": x across and y down.
 * While someone reads, one page pixel is exactly one pixel of the screen.
 */

export interface Span {
  from: number
  to: number
}

/** The river at one height: where its middle is, and half the width of the ink and of the gold in it. */
export interface Cut {
  middle: number
  ink: number
  /** Below zero it is red, for a loss. */
  core: number
}

export interface Layout {
  width: number
  height: number
  small: boolean
  /** On a wide screen the chart at the end runs from left to right, on an upright one from top to bottom. */
  lying: boolean
  /** Words fade away between these two heights of the screen, so they never run through the menu. */
  menu: Span
  /** Paper that sticks out of view on each side. */
  margin: number
  yearLength: number
  /** How long the whole page is. */
  length: number
  /** Which stretch of the river belongs to each page of the story. */
  years: Span[]
  /** The drop of ink that everything begins with. */
  drop: { x: number; y: number; size: number }
  /** The river as the forms have it, and as we read it. They differ where the pen corrects a word. */
  filed: (y: number) => Cut
  read: (y: number) => Cut
  /** Which page is missing, and where it was torn out. A stub of paper is left on both sides. */
  gap: number
  tear: Span | null
  /** Which page the pen corrects. Like `gap`, it is -1 when there is none. */
  wrong: number
}

/** How much of the page the widest year takes. If the words find no room next to that, a smaller scale is used. */
export type Scale = "full" | "modest"
const SHARE = { full: { small: 0.9, wide: 0.89 }, modest: { small: 0.38, wide: 0.5 } }

export function makeLayout(pages: Page[], width: number, height: number, scale: Scale = "full"): Layout {
  const { small, yearLength } = measureCover(width, height, 0)
  const lead = Math.round(height * (small ? 1.36 : 1.4))
  // on a phone the words come first and their ink half a page later, because there is no room side by side
  const later = small ? yearLength / 2 : 0
  const years = pages.map((_, i) => ({
    from: lead + later + i * yearLength,
    to: lead + later + (i + 1) * yearLength,
  }))
  const gap = pages.findIndex((p) => !p.figures)
  const stub = yearLength * (small ? 0.2 : 0.13)

  const most = Math.max(...pages.map((p) => p.figures?.revenue ?? 0)) || 1
  const perRupee = (width * SHARE[scale][small ? "small" : "wide"]) / most / 2
  const cutOf = (figures: Figures): Cut => {
    const ink = figures.revenue && Math.max(1, figures.revenue * perRupee)
    const core = figures.profit * perRupee
    return { middle: middleFor(ink / width, small) * width, ink, core: Math.max(-ink, Math.min(ink, core)) }
  }
  const none: Cut = { middle: width / 2, ink: 0, core: 0 }
  const asRead = pages.map((p) => (p.figures ? cutOf(p.figures) : none))
  const asFiled = pages.map((p, i) =>
    p.pen ? { ...cutOf(p.pen.asFiled), middle: width * (small ? 0.88 : 0.845) } : asRead[i],
  )

  const drop = { x: asRead[0].middle, y: lead - height * (small ? 0.02 : 0.2), size: small ? 15 : 25 }
  const bed = { years, yearLength, gap }
  const swing = width * (small ? 0.02 : 0.03)
  const river = (cuts: Cut[]) => (y: number) => {
    const cut = between(cuts, bed, y)
    const calm = Math.max(0, 1 - between(asRead, bed, y).ink / (width * 0.2))
    const from = y - drop.y
    return {
      middle: cut.middle + Math.sin(from / (yearLength * 0.47)) * swing * calm,
      ink: cut.ink * opened(from, drop.size + cuts[0].ink * 1.5),
      core: cut.core * smooth((from - 40) / (20 + cuts[0].ink)),
    }
  }
  return {
    width,
    height,
    small,
    menu: width <= 560 || height <= 480 ? { from: 42, to: 72 } : { from: 54, to: 90 },
    lying: width > height * 0.95,
    margin: Math.round(width * 0.035) + 12,
    yearLength,
    length: years.at(-1)!.to + later,
    years,
    drop,
    filed: river(asFiled),
    read: river(asRead),
    gap,
    tear: gap < 0 ? null : { from: years[gap].from + stub, to: years[gap].to - stub },
    wrong: pages.findIndex((p) => p.pen),
  }
}

/** Where the river runs: to the right while it is narrow, so there is room to read, and over the whole page once it is wide. */
function middleFor(half: number, small: boolean): number {
  if (small) return half > 0.21 ? 0.5 : Math.min(0.86, 0.985 - half)
  return Math.max(0.5, Math.min(0.665 + half * 0.25, 0.9375 - half))
}

/** The river starts as a round drop, and opens to its first width. */
function opened(from: number, length: number): number {
  if (from <= 0) return 0
  const round = Math.sqrt(1 - (1 - Math.min(1, from / length)) ** 2)
  return round * Math.min(1, 0.4 + from / 260)
}

/** A year flows into the next one around the border between them. */
function between(
  cuts: Cut[],
  { years, yearLength, gap }: Pick<Layout, "years" | "yearLength" | "gap">,
  y: number,
): Cut {
  const at = (y - years[0].from) / yearLength
  const border = Math.round(at)
  if (border <= 0) return cuts[0]
  if (border >= cuts.length) return cuts.at(-1)!
  // each side of a missing year keeps its own width right up to the torn edge
  if (border === gap) return cuts[gap - 1]
  if (border === gap + 1) return cuts[gap + 1]
  const [a, b] = [cuts[border - 1], cuts[border]]
  const t = smooth((at - border + 0.2) / 0.4)
  return { middle: mix(a.middle, b.middle, t), ink: mix(a.ink, b.ink, t), core: mix(a.core, b.core, t) }
}

/** The gold runs along one side once the river is wide enough to write on: how far to the side, and between which widths it moves there. */
export const goldSide = (small: boolean): [aside: number, from: number, to: number] =>
  small ? [0.9, 14, 96] : [0.76, 46, 190]

/** The left edge of the gold, which words inside the ink must not touch. */
export function goldEdge({ small }: Layout, { middle, ink, core }: Cut): number {
  const [aside, from, to] = goldSide(small)
  const width = Math.abs(core)
  return middle + (ink - width) * aside * smooth((ink - from) / (to - from)) - width
}

/** The river as a table for the graphics chip: two rows, with four numbers for every few pixels down the page. */
export function riverTable({ length, filed, read }: Layout) {
  const step = 3
  const count = Math.ceil((length + 40) / step) + 2
  const table = new Float32Array(count * 2 * 4)
  for (let i = 0; i < count; i++) {
    const y = i * step
    const [was, is, before, after] = [filed(y), read(y), read(y - 6), read(y + 6)]
    table.set([was.middle, is.middle, was.ink, is.ink], i * 4)
    table.set(
      [was.core, is.core, (after.middle - before.middle) / 12, (after.ink - before.ink) / 12],
      (count + i) * 4,
    )
  }
  return { table, count, step }
}
