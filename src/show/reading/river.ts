import type { Figures } from "@/clean/company"
import { mix, smooth } from "../curves"
import { line, wander, type Point } from "./shapes"

/** Part of the river, from one height on the page to another. */
export interface Stretch {
  from: number
  to: number
  /** Half the width of the ink. */
  ink: number
  /** Half the width of the gold inside it. Below zero it is red, for a loss. */
  core: number
}

/** The width of the ink and the gold for these figures. Too little ink to see would look like nothing at all. */
export const widthOf = (f: Figures, perRupee: number): Pick<Stretch, "ink" | "core"> => ({
  ink: f.revenue && Math.max(0.7, f.revenue * perRupee),
  core: f.profit && Math.sign(f.profit) * Math.max(0.6, Math.abs(f.profit) * perRupee),
})

/** A missing year: the ink runs on under both torn edges, as wide as in the years around it. */
export function gapBetween(
  before: Figures,
  after: Figures,
  from: number,
  to: number,
  perRupee: number,
): Stretch[] {
  const half = (from + to) / 2
  return [
    { from, to: half, ...widthOf(before, perRupee) },
    { from: half, to, ...widthOf(after, perRupee) },
  ]
}

interface Bed {
  /** Where the middle of the river runs. */
  middle: number
  /** How far a new width reaches into the years next to it. */
  blend: number
  /** The size of the drop of ink that the river starts with. */
  drop?: number
  /** Draws the river from left to right instead of from top to bottom. */
  lying?: boolean
}

/** One thin cut across the river. */
interface Slice {
  at: number
  middle: number
  ink: number
  core: number
}

/** The outlines of the ink, the gold and the red, ready for SVG. Every width is to the same scale. */
export function drawRiver(stretches: Stretch[], bed: Bed) {
  const slices = cut(stretches, bed)
  const outline = (half: (s: Slice) => number, middle: (s: Slice) => number, rough: boolean) => {
    const side = (sign: 1 | -1) =>
      slices.map((s): Point => {
        const across = middle(s) + sign * (half(s) + (rough ? roughness(s, sign) : 0))
        return bed.lying ? [s.at, across] : [across, s.at]
      })
    return `${line([...side(-1), ...side(1).reverse()])}Z`
  }
  return {
    ink: outline(
      (s) => s.ink,
      (s) => s.middle,
      true,
    ),
    gold: outline((s) => Math.max(0, s.core), goldMiddle, false),
    red: outline((s) => Math.max(0, -s.core), goldMiddle, false),
  }
}

/** Real ink never has a straight edge. The wider it runs, the more it wanders. */
const roughness = ({ at, ink }: Slice, sign: number) => {
  const wide = Math.min(1, ink / 90)
  const thin = Math.min(1, ink / 6)
  return (
    wander(at / 230 + sign * 7) * 15 * wide +
    wander(at / 74 + sign * 13) * 5 * wide +
    wander(at / 19 + sign * 3) * 1.3 * thin
  )
}

/** The gold runs in the middle of a thread, and along one side once the river is wide. */
const goldMiddle = (s: Slice) =>
  s.middle +
  Math.max(0, s.ink - Math.abs(s.core)) * 0.62 * smooth((s.ink - 14) / 90) +
  wander(s.at / 260) * Math.min(6, s.ink / 14)

function cut(stretches: Stretch[], { middle, blend, drop = 0 }: Bed): Slice[] {
  const first = stretches[0]
  const start = first.from
  const end = stretches.at(-1)!.to
  const slices: Slice[] = []
  let i = 0
  for (let at = start; at < end + 7; at += at < start + drop * 4 ? 1.5 : 7) {
    while (i < stretches.length - 1 && at > stretches[i].to) i++
    const { ink, core } = widthAt(stretches, i, at, blend)
    const sway = Math.sin((at - start) / 290) * 16 * Math.max(0, 1 - ink / 110)
    // the river starts as a round drop, and then opens to its first width
    const inDrop = Math.sqrt(Math.max(0, drop ** 2 - (at - start - drop) ** 2))
    const open = drop ? Math.min(1, (at - start) / (drop + first.ink * 1.5)) : 1
    const nose = Math.sqrt(1 - (1 - open) ** 2)
    slices.push({
      at,
      middle: middle + sway,
      ink: Math.max(inDrop, ink * nose),
      core: core * smooth(open * 2 - 1),
    })
  }
  return slices
}

function widthAt(stretches: Stretch[], i: number, at: number, blend: number) {
  const here = stretches[i]
  const between = (a: Stretch, b: Stretch) => {
    const reach = Math.min(blend, (a.to - a.from) * 0.3, (b.to - b.from) * 0.3)
    const t = smooth((at - (a.to - reach)) / (2 * reach || 1))
    return { ink: mix(a.ink, b.ink, t), core: mix(a.core, b.core, t) }
  }
  const [before, after] = [stretches[i - 1], stretches[i + 1]]
  if (before && at < (here.from + here.to) / 2) return between(before, here)
  return after ? between(here, after) : here
}
