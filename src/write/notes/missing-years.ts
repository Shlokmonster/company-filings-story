import type { MissingYears } from "@/check/rules/missing-years"
import type { Note } from "../story"
import { listSome, nameOf, yearName, yearSpan } from "../words"

export function missingYearsNote({ years, before, after, unread }: MissingYears): Note {
  const one = years.length === 1
  const [from, to] = [years[0], years.at(-1)! + 1]
  if (unread.length) {
    const [names, single] = [listSome(unread.map(nameOf), 3), unread.length === 1]
    const reasons = unread.slice(0, 3).map((f) => (single ? f.why : `${nameOf(f)}: ${f.why}`))
    return {
      title: `${yearSpan(years)} ${one ? "has" : "have"} no accounts we can read`,
      says: `${names}, but ${single ? "it" : "they"} can’t be read`,
      use: one ? "An empty year" : "Empty years",
      why: `${names} should hold ${single && one ? "the" : "some of the"} accounts for April ${from} to March ${to}. ${reasons.join(" ")} We left ${one ? "the year" : "these years"} blank and did not estimate anything.`,
      source: names,
      page: before ? yearName(from) : undefined,
    }
  }
  return {
    title: `${yearSpan(years)} ${one ? "has" : "have"} no accounts`,
    says: "Nothing",
    use: one ? "An empty year" : "Empty years",
    why: `There are no accounts for April ${from} to March ${to} in this data. We left ${one ? "the year" : "these years"} blank and did not estimate anything.`,
    source: before ? `Between ${before.id} and ${after.id}` : `Before ${after.id}`,
    page: before ? yearName(from) : undefined,
  }
}
