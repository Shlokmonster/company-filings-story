import type { WrongUnit } from "@/check/rules/wrong-unit"
import { inRupees } from "@/read/filing"
import { asWritten } from "../pen"
import type { Note } from "../story"
import { money, yearName } from "../words"

const percent = (part: number, whole: number) => `${Math.round((1 - part / whole) * 100)}%`

export function wrongUnitNote({ filing, unit, before, after }: WrongUnit): Note {
  const [revenue, profit] = [inRupees(filing.written.revenue, unit), inRupees(filing.written.profit, unit)]
  const then = `Sales were ${money(before.revenue)} in ${yearName(before.year)}`
  const page = yearName(filing.year)
  if (!after)
    return {
      title: `${page} may have the wrong unit`,
      says: asWritten(filing),
      use: "As filed, with a warning",
      why: `${then}. Read as ${unit}, this year would be ${money(revenue)}, which fits. But it is the last year here, so nothing can confirm it.`,
      source: filing.id,
      page,
    }
  const drama =
    filing.revenue < before.revenue
      ? `fell ${percent(filing.revenue, before.revenue)} and came straight back`
      : "shot up and fell straight back"
  const same = profit
    ? ` ${profit < 0 ? "The loss" : "Profit"} is read the same way, so ${Math.abs(filing.written.profit)} becomes ${money(profit)}.`
    : ""
  return {
    title: `${page} has the wrong unit`,
    says: asWritten(filing),
    struck: true,
    use: money(revenue),
    why: `${then} and ${money(after.revenue)} in ${yearName(after.year)}. ${money(filing.revenue)} in between would mean they ${drama}. We think the form says “${filing.unit}” where it means “${unit}”.${same}`,
    source: filing.id,
    page,
  }
}
