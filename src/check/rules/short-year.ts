import { daysBetween, financialYearOf, lastDayOf } from "@/read/day"
import type { Accounts, Filing, Start } from "@/read/filing"
import { accountsInUse } from "../accounts"

export interface ShortYear {
  rule: "short year"
  start: Start
  accounts: Accounts
  /** How many days the company really had in its first year. */
  days: number
}

/** With a month or more missing, a year can't be compared fairly with the next one. */
const NEARLY_A_YEAR = 335

/** Notices when the first accounts cover less than a year, because the company began part way through it. */
export function shortYear(filings: Filing[]): ShortYear[] {
  const start = filings.find((f) => f.kind === "start")
  const accounts = accountsInUse(filings)[0]
  if (!start || !accounts || financialYearOf(start.filed) !== accounts.year) return []
  const days = daysBetween(start.filed, lastDayOf(accounts.year)) + 1
  return days < NEARLY_A_YEAR ? [{ rule: "short year", start, accounts, days }] : []
}
