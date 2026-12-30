import { memo, useCallback, useEffect, useRef, useState } from "react"
import { linkTo, type Source } from "@/source"
import type { Story } from "@/write/story"
import { Book } from "./book/book"
import type { View } from "./book/overlay"
import type { Player } from "./book/play"
import { fitsInBook } from "./can-play"
import * as checks from "./checks"
import { CoverWords } from "./cover"
import { Footer } from "./footer"
import { go, scrollToHeight } from "./go"
import { OtherFilings } from "./open-file"
import { Reading } from "./reading/reading"
import * as register from "./register"
import { TopBar } from "./top-bar"

// these don't change while someone reads the story, so they are only drawn once
const Checks = memo(checks.Checks)
const Register = memo(register.Register)

const COVER: View = { on: "dark", scene: "cover", hidden: false, page: -1 }

/** The whole page: the story, then the checks and the filings it came from. */
export function StoryPage({ story, source }: { story: Story; source: Source }) {
  const canBeBook = fitsInBook(story.pages)
  const [asBook, setAsBook] = useState(window.loader.playsBook && canBeBook)
  const [view, setView] = useState(COVER)
  const book = useRef<Player | null>(null)
  const pastCover = usePastCover()

  useEffect(() => {
    document.title = story.title
  }, [story])
  useEffect(() => {
    if (!asBook) window.loader.skip()
  }, [asBook])
  useToolbarColour(asBook ? view : null)

  const onReady = useCallback((ready: Player) => void (book.current = ready), [])
  const onFail = useCallback(() => {
    book.current = null
    setAsBook(false)
  }, [])
  const onGo = useCallback((id: string) => {
    const height = book.current?.heightOf(id) ?? null
    if (height === null) go(id)
    else scrollToHeight(height)
  }, [])

  const coverWords = <CoverWords source={source} onOpen={() => onGo("story")} />
  return (
    <>
      {asBook && (
        <nav aria-label="Another way to read this">
          <a className="skip" href={linkTo({ view: "page" })}>
            Read the story as a plain page
          </a>
        </nav>
      )}
      <TopBar
        name={story.short}
        on={asBook ? view.on : pastCover ? "paper" : "dark"}
        hidden={asBook && view.hidden}
        onGo={onGo}
      />
      <main>
        {asBook ? (
          <Book {...{ story, coverWords, view, onReady, onFail, onGo }} onView={setView} />
        ) : (
          <Reading story={story} coverWords={coverWords} />
        )}
        <div className="sheets">
          <Checks checks={story.checks} onShow={onGo} />
          <Register entries={story.register} />
          <OtherFilings />
        </div>
      </main>
      <Footer
        source={source}
        otherView={asBook ? "page" : canBeBook && window.loader.hasChip ? "book" : null}
        onGo={onGo}
      />
    </>
  )
}

/** True once the red cover has scrolled away. */
function usePastCover() {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const look = () => setPast(scrollY > innerHeight - 70)
    look()
    addEventListener("scroll", look, { passive: true })
    return () => removeEventListener("scroll", look)
  }, [])
  return past
}

/** A phone's own toolbar takes the colour of whatever is on the screen. */
function useToolbarColour(view: View | null) {
  const colour = !view || view.scene === "cover" ? "#8c1618" : view.on === "dark" ? "#1d1210" : "#f7ecd9"
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colour)
  }, [colour])
}
