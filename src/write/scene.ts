import type { Finding } from "@/check/check"
import type { Company, Figures, Year } from "@/clean/company"

/** Everything a sentence about one year may need to know. */
export interface Scene {
  company: Company
  findings: Finding[]
  year: Year
  figures: Figures
  /** The last year before this one that has figures. */
  before: { year: Year; figures: Figures } | null
  /** The figures of all the years before this one. */
  earlier: Figures[]
  /** True when the year just before this one is missing. */
  afterGap: boolean
  isLast: boolean
}

export function sceneOf(company: Company, findings: Finding[], i: number, figures: Figures): Scene {
  const year = company.years[i]
  const known = company.years
    .slice(0, i)
    .flatMap((year) => (year.figures ? [{ year, figures: year.figures }] : []))
  return {
    company,
    findings,
    year,
    figures,
    before: known.at(-1) ?? null,
    earlier: known.map((k) => k.figures),
    afterGap: i > 0 && !company.years[i - 1].figures,
    isLast: i === company.years.length - 1,
  }
}
