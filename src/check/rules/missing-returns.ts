import type { AnnualReturn, Filing } from "@/read/filing"
import { accountsInUse, sortCopies } from "../accounts"

export interface MissingReturns {
  rule: "missing returns"
  missing: number[]
  /** One annual return for each year that has one. */
  have: AnnualReturn[]
}

/** A company sends an annual return every year. Finds the years between the first and last accounts without one. */
export function missingReturns(filings: Filing[]): MissingReturns[] {
  const accounts = accountsInUse(filings)
  if (!accounts.length) return []
  const returns = sortCopies(filings).first.filter((f) => f.kind === "return")
  const have = new Map(returns.map((f) => [f.year, f]))
  const missing: number[] = []
  for (let year = accounts[0].year; year <= accounts.at(-1)!.year; year++)
    if (!have.has(year)) missing.push(year)
  const known = [...have.values()].sort((a, b) => a.year - b.year)
  return missing.length ? [{ rule: "missing returns", missing, have: known }] : []
}
