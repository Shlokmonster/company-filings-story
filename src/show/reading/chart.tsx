import { useState, type PointerEvent } from "react"
import { money } from "@/write/words"
import type { Page } from "@/write/story"
import { RiverPaths } from "./reading"
import { drawRiver, gapBetween, widthOf } from "./river"
import { line, tornEdge, type Point } from "./shapes"
import { useSize } from "./use-size"

/** The whole river in one picture. On a phone it stands up, on a wide screen it lies down. */
export function Chart({ pages }: { pages: Page[] }) {
  const [ref, { width }] = useSize<HTMLDivElement>()
  const [pick, setPick] = useState(pages.length - 1)
  const lying = width >= 700
  // every year is as wide as the others, also when a few missing years share one page
  const count = pages.reduce((sum, p) => sum + p.years.length, 0)
  const length = lying ? width : count * Math.max(18, Math.min(86, 900 / count))
  const across = lying ? 320 : width * 0.52
  // with many years there is only room to name some of them
  const crowded = count > (lying ? 12 : 16)
  const page = pages[pick]
  return (
    <section id="chart" className={lying ? "chart lying" : "chart"}>
      <h2 className="display">It was a chart all along.</h2>
      <p className="lead">Width is revenue. Gold is profit, red is loss.</p>
      <div className="sheet" ref={ref} style={lying ? undefined : { height: length }}>
        {width > 0 && <Folded pages={pages} count={count} {...{ length, across, lying }} onPick={setPick} />}
        <ol style={{ [lying ? "gridTemplateColumns" : "gridTemplateRows"]: `repeat(${count}, 1fr)` }}>
          {crowded ? (
            <SomeYears pages={pages} every={Math.ceil(count / 12)} />
          ) : (
            pages.map((p) => <EveryYear key={p.id} page={p} lying={lying} />)
          )}
        </ol>
      </div>
      {crowded && (
        <p className="picked" aria-live="polite">
          <b>{page.name}</b>
          <span>{page.figures ? `Revenue ${money(page.figures.revenue)}` : "No accounts"}</span>
          {page.result && <span>{page.result.text}</span>}
          {page.source && <span>{page.source}</span>}
        </p>
      )}
    </section>
  )
}

function EveryYear({ page, lying }: { page: Page; lying: boolean }) {
  const span = `span ${page.years.length}`
  return (
    <li style={lying ? { gridColumn: span } : { gridRow: span }}>
      <span>{page.name}</span>
      <b>{page.figures ? money(page.figures.revenue) : "Missing"}</b>
      {page.result && <span className={page.result.kind}>{page.result.text}</span>}
    </li>
  )
}

const SomeYears = ({ pages, every }: { pages: Page[]; every: number }) =>
  pages.flatMap((p) => p.years).map((name, i) => <li key={name}>{i % every === 0 && <span>{name}</span>}</li>)

interface SheetProps {
  pages: Page[]
  count: number
  length: number
  across: number
  lying: boolean
  onPick: (page: number) => void
}

/** The strip of paper, folded like the book it came from. */
function Folded({ pages, count, length, across, lying, onPick }: SheetProps) {
  const each = length / count
  const most = Math.max(...pages.map((p) => p.figures?.revenue ?? 0)) || 1
  const scale = (across * 0.44) / most
  let years = 0
  const places = pages.map((p) => ({ from: years * each, to: (years += p.years.length) * each }))
  const stretches = pages.flatMap((p, i) => {
    const { from, to } = places[i]
    if (p.figures) return [{ from, to, ...widthOf(p.figures, scale) }]
    return gapBetween(pages[i - 1].figures!, pages[i + 1].figures!, from, to, scale)
  })
  const river = drawRiver(stretches, { middle: across / 2, blend: each * 0.22, lying })
  const [w, h] = lying ? [length, across] : [across, length]
  const folds = count > 20 ? count : count * 2
  const fold = length / folds
  const torn = places.filter((_, i) => !pages[i].figures)

  const pointAt = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const at = lying ? e.clientX - box.left : e.clientY - box.top
    onPick(
      Math.max(
        0,
        places.findLastIndex((p) => p.from <= at),
      ),
    )
  }
  return (
    <svg width={w} height={h} aria-hidden="true" onPointerMove={pointAt} onPointerDown={pointAt}>
      <clipPath id="strip">
        <path d={paperPieces(torn, length, across, lying)} />
      </clipPath>
      <g clipPath="url(#strip)">
        <rect width={w} height={h} fill="#f3e6cf" />
        <RiverPaths {...river} />
        {Array.from({ length: folds }, (_, i) => (
          <rect
            key={i}
            className={i % 2 ? "fold away" : "fold"}
            {...(lying ? { x: i * fold, width: fold, height: h } : { y: i * fold, height: fold, width: w })}
          />
        ))}
      </g>
    </svg>
  )
}

/** The paper that is there: one piece, or more when years have been torn out. */
function paperPieces(torn: { from: number; to: number }[], length: number, across: number, lying: boolean) {
  const edge = (at: number, seed: number) => tornEdge(across, seed).map(([x, y]): Point => [x, at + y * 0.3])
  const straight = (at: number): Point[] => [
    [0, at],
    [across, at],
  ]
  const starts = [straight(0), ...torn.map((t, i) => edge(t.to - 3, i + 5))]
  const ends = [...torn.map((t, i) => edge(t.from + 3, i)), straight(length)]
  return starts
    .map((start, i) => [...start, ...ends[i].toReversed()])
    .map((piece) => `${line(lying ? piece.map(([x, y]): Point => [y, x]) : piece)}Z`)
    .join("")
}
