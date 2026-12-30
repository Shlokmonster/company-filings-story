import type { Finding } from "@/check/check"
import type { Company } from "@/clean/company"
import type { Accounts, Filing, Unread } from "@/read/filing"
import { nameOf } from "./notes"
import type { Entry } from "./story"
import { indian, listSome, shortDay, yearName } from "./words"

const GROUP: Record<Filing["kind"], Entry["group"]> = {
  accounts: "accounts",
  return: "returns",
  shares: "money",
  loan: "money",
  repaid: "money",
  start: "people",
  joined: "people",
  left: "people",
  other: "other",
}

/** The list of all filings, by date: what each one says, and how this page uses it. */
export function writeRegister(company: Company, findings: Finding[], unread: Unread[]): Entry[] {
  const marks = markFilings(findings)
  const entries = company.filings.map((f) => ({
    at: f.at,
    id: f.id,
    filed: shortDay(f.filed),
    form: f.form,
    year: "year" in f ? yearName(f.year) : "",
    says: whatItSays(f),
    use: marks.get(f.at) ?? "Used as filed",
    group: GROUP[f.kind],
    marked: marks.has(f.at),
    raw: f.raw,
  }))
  const lost = unread.map((f) => ({
    at: f.at,
    id: nameOf(f),
    filed: "",
    form: f.form ?? "Unknown form",
    year: "",
    says: f.why,
    use: "Couldn’t be read",
    group: "other" as const,
    marked: true,
    raw: f.raw,
  }))
  return [...entries, ...lost]
}

/** The amount as the form has it, before we change anything. */
function filedAmount(f: Accounts, amount: number): string {
  const n = Math.abs(amount)
  return f.unit === "rupees" ? `₹${indian(n)}` : `${n.toLocaleString("en-IN")} ${f.unit}`
}

function whatItSays(f: Filing): string {
  switch (f.kind) {
    case "accounts": {
      const { revenue, profit } = f.written
      return `Revenue ${filedAmount(f, revenue)}, ${profit < 0 ? "loss" : "profit"} ${filedAmount(f, profit)}`
    }
    case "start":
      return `Started with ₹${indian(f.capital)} by ${listSome(f.directors, 3)}`
    case "return":
      return `${indian(f.shareholders)} ${f.shareholders === 1 ? "shareholder" : "shareholders"}`
    case "shares":
      return `${indian(f.shares)} shares for ₹${indian(f.raised)}`
    case "loan":
    case "repaid":
      return `₹${indian(f.amount)}, ${f.lender}`
    case "joined":
    case "left":
      return f.name
    case "other":
      return "This page doesn’t know this form"
  }
}

/** The green pen's short note next to a filing. If two findings are about the same one, the first counts. */
function markFilings(findings: Finding[]): Map<number, string> {
  const marks = new Map<number, string>()
  const mark = (f: { at: number }, text: string) => marks.has(f.at) || marks.set(f.at, text)
  for (const f of findings) {
    if (f.rule === "wrong unit") mark(f.filing, `${f.after ? "Read as" : "May mean"} ${f.unit}`)
    if (f.rule === "filed again") f.older.forEach((o) => mark(o, `Replaced by ${f.used.id}`))
    if (f.rule === "copies") f.copies.forEach((c) => mark(c, "Copy, counted once"))
    if (f.rule === "mixed dates") f.odd.forEach((o) => mark(o, `Date read as ${shortDay(o.filed)}`))
    if (f.rule === "loan date") mark(f.repaid, f.loan ? "Date can’t be right" : "Loan was never registered")
    if (f.rule === "late accounts" && !f.excused) f.late.forEach((l) => mark(l.filing, "Filed late"))
    if (f.rule === "out of order") f.filings.forEach((o) => mark(o.filing, "Number and date disagree"))
  }
  return marks
}
