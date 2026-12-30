import type { DayStyle } from "@/read/day"
import type { Filing } from "@/read/filing"

export interface MixedDates {
  rule: "mixed dates"
  /** The way most filings write a date. */
  usual: DayStyle
  example: Filing
  /** The filings that write it another way. */
  odd: Filing[]
}

/** Finds dates that are written another way than the rest, such as 29/10/2019 among 2019-10-29. */
export function mixedDates(filings: Filing[]): MixedDates[] {
  const count = new Map<DayStyle, number>()
  for (const f of filings) count.set(f.dateStyle, (count.get(f.dateStyle) ?? 0) + 1)
  if (count.size < 2) return []
  const usual = [...count].sort((a, b) => b[1] - a[1])[0][0]
  const odd = filings.filter((f) => f.dateStyle !== usual)
  return [{ rule: "mixed dates", usual, example: filings.find((f) => f.dateStyle === usual)!, odd }]
}
