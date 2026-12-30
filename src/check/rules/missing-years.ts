import { financialYearOf } from "@/read/day"
import type { Accounts, Filing, Start, Unread } from "@/read/filing"
import { accountsByYear } from "../accounts"

export interface MissingYears {
  rule: "missing years"
  /** Years in a row with no accounts. */
  years: number[]
  /** The last accounts before the gap, and the first ones after it. */
  before: Accounts | null
  after: Accounts
  /** Filings that should hold these accounts, but can't be read. */
  unread: Unread[]
}

/** The first year a company sends in accounts for. One that begins in January to March may add those weeks to the next year. */
const firstYearOf = (start: Start) => financialYearOf(start.filed) + (+start.filed.slice(5, 7) <= 3 ? 1 : 0)

/** Finds years between the first and the last accounts that have none. Each run of years is one finding. */
export function missingYears(filings: Filing[], unread: Unread[] = []): MissingYears[] {
  const years = [...accountsByYear(filings).values()]
  if (!years.length) return []
  const start = filings.find((f) => f.kind === "start")
  const first = years[0][0].year
  const found: MissingYears[] = []
  let next = start ? Math.min(firstYearOf(start), first) : first
  years.forEach(([after], i) => {
    const missing: number[] = []
    for (; next < after.year; next++) missing.push(next)
    const before = years[i - 1]?.at(-1) ?? null
    if (missing.length)
      found.push({
        rule: "missing years",
        years: missing,
        before,
        after,
        unread: unread.filter((u) => u.accountsFor !== null && missing.includes(u.accountsFor)),
      })
    next = after.year + 1
  })
  return found
}
