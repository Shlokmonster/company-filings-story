import type { ShortYear } from "@/check/rules/short-year"
import type { Note } from "../story"
import { ids, longDay, money, number, yearName } from "../words"

export function shortYearNote({ start, accounts, days }: ShortYear): Note {
  const months = number(Math.ceil(days / 30.44))
  return {
    title: "The first year is a short one",
    says: `${money(accounts.revenue)} for ${yearName(accounts.year)}`,
    use: "The same figure, for part of a year",
    why: `The company began on ${longDay(start.filed)} and the financial year ended on 31 March, so this covers under ${months} months. It can’t be compared fairly with the full years after it.`,
    source: ids([start, accounts]),
    page: yearName(accounts.year),
  }
}
