import type { LoanDate } from "@/check/rules/loan-dates"
import { daysBetween, financialYearOf } from "@/read/day"
import type { Note } from "../story"
import { ids, longDay, money, month, span, yearName } from "../words"

const monthAndYear = (day: string) => `${month(day)} ${day.slice(0, 4)}`

export function loanDateNote({ repaid, loan, between, likely }: LoanDate): Note {
  const page = yearName(financialYearOf((loan ?? repaid).filed))
  if (!loan)
    return {
      title: "A loan was repaid that was never registered",
      says: `Repaid ${longDay(repaid.filed)}`,
      use: "A loan we know little about",
      why: `The papers show that ${money(repaid.amount)} was paid back to ${repaid.lender}, but no loan like it. The filing that registered it isn’t in this data.`,
      source: repaid.id,
      page,
    }
  const place = between
    ? ` Its filing number sits between ${monthAndYear(between[0].filed)} and ${monthAndYear(between[1].filed)}${likely ? `, so ${monthAndYear(likely)} is likely` : ""}.`
    : ""
  return {
    title: "The loan was repaid before it began",
    says: `Repaid ${longDay(repaid.filed)}`,
    struck: true,
    use: "Repaid, date unknown",
    why: `The ${money(loan.amount)} loan was registered on ${longDay(loan.filed)}, so it can’t have been repaid ${span(daysBetween(repaid.filed, loan.filed))} earlier.${place}`,
    source: ids([loan, repaid]),
    page,
  }
}
