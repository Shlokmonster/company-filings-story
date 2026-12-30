import { useEffect, useState } from "react"
import type { Story } from "@/write/story"
import { Checks } from "./checks"
import { Footer } from "./footer"
import { go } from "./go"
import { Reading } from "./reading/reading"
import { Register } from "./register"
import { TopBar } from "./top-bar"

/** The whole page: the story, then the checks and the filings it came from. */
export function StoryPage({ story }: { story: Story }) {
  const pastCover = usePastCover()
  useEffect(() => {
    document.title = story.title
  }, [story])
  return (
    <>
      <TopBar name={story.short} on={pastCover ? "paper" : "cloth"} onGo={go} />
      <main>
        <Reading story={story} />
        <div className="sheets">
          <Checks checks={story.checks} onShow={go} />
          <Register entries={story.register} />
        </div>
      </main>
      <Footer onGo={go} />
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
