import type { Opened } from "@/source"
import { tell } from "@/tell"
import { FILE_GONE, writeProblem } from "@/write/problem"
import { StoryPage } from "./story-page"
import { TroublePage } from "./trouble-page"

/** A file that tells a story gets a book. Any other file gets a page that says what is wrong with it. */
export function App({ source, text }: Opened) {
  if (text === null) return <TroublePage trouble={FILE_GONE} />
  const told = tell(text)
  if (!told.ok) return <TroublePage trouble={writeProblem(told.problem)} />
  return <StoryPage story={told.story} source={source} />
}
