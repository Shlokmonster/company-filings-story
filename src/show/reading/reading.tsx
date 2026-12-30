import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import type { Page, Story } from "@/write/story"
import { MOST_PAGES } from "../can-play"
import { Cloth } from "../cover"
import { Chart } from "./chart"
import { Missing } from "./missing"
import { Paints } from "./paints"
import { drawRiver, gapBetween, widthOf, type Stretch } from "./river"
import { RiverPaths } from "./river-paths"
import { useSize } from "./use-size"
import { Year } from "./year"
import "./reading.css"

/**
 * The story as an ordinary page, for reading without the 3D book.
 * Nothing on it waits for a scroll or an animation, so it can also be printed or read aloud.
 */
export function Reading({ story, coverWords }: { story: Story; coverWords: ReactNode }) {
  const { opening, pages } = story
  const [ref, { width, height }] = useSize<HTMLElement>()
  const long = pages.length > MOST_PAGES
  const bed = bedFor(width, pages, long)
  return (
    <>
      <Paints />
      <Cloth foot={coverWords}>
        <h1 className="display">
          <span className="gilt">Every business keeps a book.</span>{" "}
          <span className="hook">{story.hook}</span>
        </h1>
      </Cloth>
      <article
        id="story"
        className={long ? "reading long" : "reading"}
        aria-label="The story, year by year"
        ref={ref}
      >
        <River article={ref} pages={pages} bed={bed} height={height} />
        <section className="opening">
          <p className="when">
            <b>{opening.label}</b>
          </p>
          <p className={opening.text.length > 95 ? "say much display" : "say display"}>{opening.text}</p>
          <p className="signed" aria-hidden="true">
            {opening.founders.map((name) => (
              <span key={name} style={{ "--letters": name.length } as CSSProperties}>
                {name}
              </span>
            ))}
          </p>
        </section>
        {pages.map((page, i) => {
          if (!page.figures) return <Missing key={page.id} page={page} />
          const free = freeSpace(bed, pages[i - 1], page)
          return (
            <Year
              key={page.id}
              page={page}
              room={free * 100}
              stampsBeside={!long && width > 860 && free > 0.63}
            />
          )
        })}
      </article>
      <Chart pages={pages} />
    </>
  )
}

/** Where the river runs, and how many pixels one rupee is wide. The widest year takes a fixed part of the page. */
interface Bed {
  width: number
  middle: number
  perRupee: number
}

function bedFor(width: number, pages: Page[], long: boolean): Bed {
  const small = width < 760
  const most = Math.max(...pages.map((p) => p.figures?.revenue ?? 0)) || 1
  const share = small ? 0.165 : long ? 0.2 : 0.235
  return { width, middle: width * (small ? 0.8 : long ? 0.77 : 0.735), perRupee: (width * share) / most }
}

/** How much of the width is free at the left of the ink, from 0 to 1. The year before still runs past the first lines. */
function freeSpace({ width, middle, perRupee }: Bed, before: Page | undefined, page: Page): number {
  const widest = Math.max(before?.figures?.revenue ?? 0, page.figures!.revenue)
  return width ? (middle - widest * perRupee) / width : 0.5
}

interface RiverProps {
  article: RefObject<HTMLElement | null>
  pages: Page[]
  bed: Bed
  height: number
}

/** The ink behind the words. It is drawn after the words are in place, because they decide how tall each year is. */
function River({ article, pages, bed, height }: RiverProps) {
  const [river, setRiver] = useState<ReturnType<typeof drawRiver> | null>(null)
  useLayoutEffect(() => {
    if (!bed.width) return
    const stretches = stretchesOf(article.current!, pages, bed)
    const small = bed.width < 760
    setRiver(drawRiver(stretches, { middle: bed.middle, blend: small ? 80 : 130, drop: small ? 11 : 19 }))
  }, [article, pages, bed.width, bed.middle, bed.perRupee, height])
  return (
    <svg className="river" aria-hidden="true">
      {river && <RiverPaths {...river} />}
    </svg>
  )
}

/** Looks up where each year is on the page, and how wide the ink must be there. */
function stretchesOf(article: HTMLElement, pages: Page[], bed: Bed): Stretch[] {
  const rows = [...article.querySelectorAll<HTMLElement>("[data-page]")]
  const stretches = pages.flatMap((page, i): Stretch[] => {
    const row = rows[i]
    const [from, to] = [row.offsetTop, row.offsetTop + row.offsetHeight]
    const cut = row.querySelector<HTMLElement>("[data-cut]")
    if (!page.figures) return gapBetween(pages[i - 1].figures!, pages[i + 1].figures!, from, to, bed.perRupee)
    if (!cut || !page.pen) return [{ from, to, ...widthOf(page.figures, bed.perRupee) }]
    // where the pen corrects a word, the ink first runs as filed, and then as we read it
    const middle = from + cut.offsetTop + 8
    return [
      { from, to: middle, ...widthOf(page.pen.asFiled, bed.perRupee) },
      { from: middle, to, ...widthOf(page.figures, bed.perRupee) },
    ]
  })
  const first = article.querySelector<HTMLElement>(".opening")!
  stretches[0].from = first.offsetTop + first.offsetHeight * (bed.width < 760 ? 0.78 : 0.62)
  stretches.at(-1)!.to = article.clientHeight + 20
  return stretches
}
