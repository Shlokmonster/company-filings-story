import type { FiledAgain } from "@/check/rules/filed-again"
import { daysBetween } from "@/read/day"
import type { Note } from "../story"
import { capital, ids, money, number, span, yearName } from "../words"

/** "profit is lower: ₹29.8 lakh, not ₹31.5 lakh", or "a loss of ₹2 lakh becomes a profit of ₹1 lakh" */
function resultChange(then: number, now: number): string {
  const name = (profit: number) => (profit < 0 ? "loss" : "profit")
  if (name(then) !== name(now))
    return `a ${name(then)} of ${money(then)} becomes a ${name(now)} of ${money(now)}`
  const bigger = Math.abs(now) > Math.abs(then)
  return `${name(now)} is ${bigger ? "higher" : "lower"}: ${money(now)}, not ${money(then)}`
}

export function filedAgainNote({ year, older, used, marked }: FiledAgain): Note {
  const last = older.at(-1)!
  const versions = [...older, used]
  const later = span(daysBetween(last.filed, used.filed))
  const why = marked
    ? `The company filed a revised version ${later} later, so we use that one.`
    : `Another version came ${later} later. It doesn’t say why, so we use the last one.`
  const revenue = used.revenue - last.revenue
  const changes = [
    revenue ? `revenue is ${money(revenue)} ${revenue > 0 ? "higher" : "lower"}` : "",
    used.profit !== last.profit ? resultChange(last.profit, used.profit) : "",
  ].filter(Boolean)
  return {
    title: `${yearName(year)} was filed ${versions.length === 2 ? "twice" : `${number(versions.length)} times`}`,
    says: versions.map((v) => money(revenue ? v.revenue : v.profit)).join(", then "),
    use: money(revenue ? used.revenue : used.profit),
    why: `${why} ${capital(changes.join(", and "))}.`,
    source: ids(versions),
    page: yearName(year),
  }
}
