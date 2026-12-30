import type { Finding } from "@/check/check"
import type { Company } from "@/clean/company"
import type { Unread } from "@/read/filing"
import { writeChecks } from "./notes"
import { writeOpening, writePages } from "./pages"
import { writeRegister } from "./register"
import type { Checks, Note, Page, Story } from "./story"
import { number, shortName } from "./words"

/** Step 4. Turns the facts into words. Nothing here knows any company by name. */
export function write(company: Company, findings: Finding[], unread: Unread[]): Story {
  const short = shortName(company.name)
  const missing = company.years.filter((y) => !y.figures).length
  const pages = writePages(company, findings)
  return {
    company: company.name,
    short,
    title: `${short}, told from its filings`,
    hook: !missing
      ? `This one belongs to ${short}.`
      : `This one has ${missing === 1 ? "a page" : `${number(missing)} pages`} missing.`,
    filingCount: company.filings.length + unread.length,
    opening: writeOpening(company, short),
    pages,
    checks: linkToPages(writeChecks(findings), pages),
    register: writeRegister(company, findings, unread),
  }
}

/** A note points at a year. Not every year has a page of its own: a loan can be older than the first accounts. */
function linkToPages(checks: Checks, pages: Page[]): Checks {
  const link = (note: Note) => ({ ...note, page: pages.find((p) => p.years.includes(note.page ?? ""))?.id })
  return { ...checks, settled: checks.settled.map(link), open: checks.open.map(link) }
}
