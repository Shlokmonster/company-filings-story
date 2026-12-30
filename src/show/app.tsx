import ours from "@/data/filings.json?raw"
import { tell } from "@/tell"
import { StoryPage } from "./story-page"

const told = tell(ours)

export function App() {
  return told.ok ? <StoryPage story={told.story} /> : null
}
