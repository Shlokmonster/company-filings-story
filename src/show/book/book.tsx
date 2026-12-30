import { memo, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import type { Page, Story } from "@/write/story"
import { money } from "@/write/words"
import { lenis } from "../go"
import { Picked } from "../parts"
import type { View } from "./overlay"
import type { Placed } from "./place"
import type { Player } from "./play"
import { Spoken } from "./spoken"
import { Text } from "./text"
import "./book.css"

interface Props {
  story: Story
  view: View
  onView: (view: View) => void
  /** The book is ready, and can say where each part of the story is. */
  onReady: (book: Player) => void
  /** The book can't be shown after all. */
  onFail: () => void
  onGo: (id: string) => void
}

/** The 3D book. The drawing itself is fetched separately, because it is large and not every computer can show it. */
export function Book({ story, view, onView, onReady, onFail, onGo }: Props) {
  const section = useRef<HTMLElement>(null)
  const book = useRef<Player | null>(null)
  const [places, setPlaces] = useState<{ version: number; placed: Placed } | null>(null)

  useEffect(() => {
    let gone = false
    history.scrollRestoration = "manual"
    lenis?.stop() // nobody can scroll away under the loader
    const hooks = {
      onView,
      onProgress: window.loader.at,
      onNoRoom: onFail,
      onPlaced: (placed: Placed) =>
        flushSync(() => setPlaces((before) => ({ version: (before?.version ?? 0) + 1, placed }))),
    }
    const open = async () => {
      const { play } = await import("./play")
      const ready = await play(story, section.current!, hooks)
      if (gone) return ready.stop()
      book.current = ready
      if (import.meta.env.DEV) Object.assign(window, { book: ready }) // so the tests can find their way in the story
      onReady(ready)
      await window.loader.done()
      lenis?.start()
      ready.begin()
    }
    open().catch((problem: Error) => {
      if (gone) return
      console.info("The story is shown as a page to read:", problem.message)
      onFail()
    })
    return () => {
      gone = true
      history.scrollRestoration = "auto"
      lenis?.start()
      book.current?.stop()
    }
  }, [story, onView, onReady, onFail])

  return (
    <section className="book" ref={section} aria-label="The story, year by year">
      <i className="toolbar" aria-hidden="true" />
      <Spoken story={story} />
      <div className="stage">
        <canvas aria-hidden="true" />
        <div className="cover-words">
          <p>A company’s story, told from its filings</p>
          <button type="button" onClick={() => onGo("story")}>
            Open the book
            <i aria-hidden="true" />
          </button>
        </div>
        <p className="desk-words display" aria-hidden="true">
          {story.hook}
        </p>
        {places && <Texts key={places.version} story={story} placed={places.placed} />}
        <Years pages={story.pages} view={view} onGo={onGo} />
        <Ending pages={story.pages} onPick={(page) => book.current?.pick(page)} />
      </div>
    </section>
  )
}

/** The ordinary texts on the page. The overlay moves them along with the paper. */
const Texts = memo(({ story, placed: { blocks, sizes } }: { story: Story; placed: Placed }) => {
  const style = Object.fromEntries(Object.entries(sizes).map(([name, size]) => [`--${name}`, `${size}px`]))
  return (
    <div className="texts" aria-hidden="true" style={style}>
      {blocks.map((block) => (
        <Text key={block.id} block={block} story={story} />
      ))}
    </div>
  )
})

/** The list of years at the right of a wide screen. */
function Years({ pages, view, onGo }: { pages: Page[]; view: View; onGo: Props["onGo"] }) {
  const shown = view.page >= 0 ? "years shown" : "years"
  return (
    <ol className={view.scene === "gap" ? `${shown} on-dark` : shown} aria-label="Years">
      {pages.map((page, i) => (
        <li key={page.id}>
          <button type="button" aria-current={view.page === i || undefined} onClick={() => onGo(page.id)}>
            {page.years[0]}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** The words around the chart at the end. The overlay puts each label next to its year. */
function Ending({ pages, onPick }: { pages: Page[]; onPick: (page: number) => void }) {
  const [pick, setPick] = useState(pages.length - 1)
  const choose = (page: number) => {
    setPick(page)
    onPick(page)
  }
  return (
    <div className={pages.length > 9 ? "ending many" : "ending"}>
      <div className="ending-head">
        <h2 className="display">It was a chart all along.</h2>
        <p>Width is revenue. Gold is profit, red is loss.</p>
      </div>
      <ul onMouseLeave={() => onPick(-1)}>
        {pages.map((page, i) => (
          <li key={page.id}>
            <button
              type="button"
              onMouseEnter={() => choose(i)}
              onFocus={() => choose(i)}
              onClick={() => choose(i)}
            >
              <span>{page.name}</span>
              <b>{page.figures ? money(page.figures.revenue) : "Missing"}</b>
            </button>
          </li>
        ))}
      </ul>
      <Picked page={pages[pick]} />
    </div>
  )
}
