import type { Day } from "@/read/day"
import type { Accounts, Filing } from "@/read/filing"
import { accountsByYear } from "../accounts"

export interface LateAccounts {
  rule: "late accounts"
  /** True when companies had extra time that year, and these came within it. */
  excused: boolean
  /** Each set of accounts, with the day they are normally due. */
  late: { filing: Accounts; due: Day }[]
}

/*
 * A company holds its annual meeting within six months of 31 March, so by 30 September, and sends its accounts
 * within 30 days after it (Companies Act 2013, sections 96 and 137). The first meeting may take nine months.
 */
const dueDay = (year: number, isFirst: boolean): Day => (isFirst ? `${year + 2}-01-30` : `${year + 1}-10-30`)

/** During Covid the government gave extra time for the meeting: three months for 2019-20, two for 2020-21. */
export const EXTRA_TIME: Record<number, { months: number; due: Day }> = {
  2019: { months: 3, due: "2021-01-30" },
  2020: { months: 2, due: "2021-12-30" },
}

/** Finds accounts that came after the day they are normally due. A later, revised version doesn't count. */
export function lateAccounts(filings: Filing[]): LateAccounts[] {
  const isNew = filings.some((f) => f.kind === "start")
  const late = [...accountsByYear(filings).values()]
    .map(([filing], i) => ({ filing, due: dueDay(filing.year, isNew && i === 0) }))
    .filter(({ filing, due }) => filing.filed > due)
  const excused = (f: Accounts) => f.filed <= (EXTRA_TIME[f.year]?.due ?? "")
  return [true, false]
    .map((yes) => ({
      rule: "late accounts" as const,
      excused: yes,
      late: late.filter((l) => excused(l.filing) === yes),
    }))
    .filter((finding) => finding.late.length)
}
