import { accountsInUse, sortCopies } from "@/check/accounts"
import type { Finding } from "@/check/check"
import { financialYearOf } from "@/read/day"
import { inRupees, type Accounts, type Filing } from "@/read/filing"
import type { Company, Figures, Year } from "./company"

/**
 * Step 3. Makes one line per year.
 *
 * A figure is only changed when a finding says so. That way every difference between this page and the
 * filings has a reason that we can show.
 */
export function clean(name: string, filings: Filing[], findings: Finding[]): Company {
  const papers = sortCopies(filings).first
  const accounts = new Map(accountsInUse(filings).map((f) => [f.year, f]))
  const eventsIn = groupByYear(papers)
  const [first, last] = [Math.min(...accounts.keys()), Math.max(...accounts.keys())]

  const years: Year[] = []
  for (let start = first; start <= last; start++) {
    const paper = accounts.get(start) ?? null
    const events = eventsIn.get(start) ?? []
    years.push({ start, accounts: paper, events, ...figuresOf(paper, findings) })
  }
  return {
    name,
    start: papers.find((f) => f.kind === "start") ?? null,
    years,
    filings: filings.toSorted((a, b) => (a.filed < b.filed ? -1 : a.filed > b.filed ? 1 : a.at - b.at)),
  }
}

function figuresOf(paper: Accounts | null, findings: Finding[]): Pick<Year, "figures" | "asFiled"> {
  if (!paper) return { figures: null, asFiled: null }
  const filed: Figures = { revenue: paper.revenue, profit: paper.profit }
  const wrong = findings.find((f) => f.rule === "wrong unit" && f.filing === paper && f.after)
  if (wrong?.rule !== "wrong unit") return { figures: filed, asFiled: null }
  const { revenue, profit } = paper.written
  return {
    figures: { revenue: inRupees(revenue, wrong.unit), profit: inRupees(profit, wrong.unit) },
    asFiled: filed,
  }
}

/** Accounts and annual returns belong to the year they are about. Everything else belongs to the year it happened in. */
function groupByYear(filings: Filing[]): Map<number, Filing[]> {
  const years = new Map<number, Filing[]>()
  for (const f of filings.toSorted((a, b) => (a.filed < b.filed ? -1 : a.filed > b.filed ? 1 : 0))) {
    if (f.kind === "accounts" || f.kind === "start") continue
    const year = f.kind === "return" ? f.year : financialYearOf(f.filed)
    years.set(year, [...(years.get(year) ?? []), f])
  }
  return years
}
