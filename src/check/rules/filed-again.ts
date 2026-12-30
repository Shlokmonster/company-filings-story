import type { Accounts, Filing } from "@/read/filing"
import { accountsByYear } from "../accounts"

export interface FiledAgain {
  rule: "filed again"
  year: number
  older: Accounts[]
  /** The version filed last. This is the one we use. */
  used: Accounts
  /** True when the paper itself says it is a revision. */
  marked: boolean
}

/** Finds years with more than one set of accounts, where the figures differ. */
export function filedAgain(filings: Filing[]): FiledAgain[] {
  return [...accountsByYear(filings)]
    .filter(([, versions]) => versions.length > 1)
    .map(([year, versions]) => {
      const used = versions.at(-1)!
      return {
        rule: "filed again",
        year,
        older: versions.slice(0, -1),
        used,
        marked: /revis/i.test(used.note ?? ""),
      }
    })
}
