import type { Unread } from "@/read/filing"
import type { Note } from "../story"
import { capital, count, listSome, nameOf } from "../words"

export function unreadableNote(filings: Unread[]): Note {
  const reasons = filings.slice(0, 3).map((f) => `${nameOf(f)}: ${f.why}`)
  const rest = filings.length - 3
  const more = rest > 0 ? ` ${capital(count(rest, "more is", "more are"))} in the list of filings.` : ""
  return {
    title: `${capital(count(filings.length, "filing"))} couldn’t be read`,
    says: listSome(filings.map(nameOf), 4),
    use: "Left out of the story",
    why: reasons.join(" ") + more,
    source: listSome(filings.map(nameOf), 6),
  }
}
