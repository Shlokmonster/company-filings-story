import type { Copies } from "@/check/rules/copies"
import type { Note } from "../story"
import { capital, count, ids, list, listSome, number, yearName } from "../words"

export function copiesNote(all: Copies[]): Note {
  if (all.length > 1)
    return {
      title: `${capital(number(all.length))} filings appear more than once`,
      says: listSome(
        all.map((c) => c.kept.id),
        4,
      ),
      use: "Each counted once",
      why: "The copies say exactly the same as the first ones, so counting them again would be wrong.",
      source: listSome(
        all.map((c) => c.kept.id),
        6,
      ),
    }
  const [{ kept, copies }] = all
  const papers = [kept, ...copies]
  const times = papers.length === 2 ? "twice" : `${number(papers.length)} times`
  const numbers = new Set(papers.map((f) => f.id))
  const dates = new Set(papers.map((f) => String(f.raw.filed)))
  const both = papers.length === 2 ? "Both copies" : "The copies"
  const same =
    numbers.size === 1
      ? `${both} have the same number and say the same.`
      : `${both} have different numbers, but the same date, and say the same.`
  const written = dates.size > 1 ? ` Only the date is written differently: ${list([...dates])}.` : ""
  return {
    title: `One filing appears ${times}`,
    says: `${ids(papers)}, ${count(papers.length, "time")}`,
    use: "Counted once",
    why: same + written,
    source: ids(papers),
    page: kept.kind === "accounts" ? yearName(kept.year) : undefined,
  }
}
