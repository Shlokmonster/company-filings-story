import type { Accounts, Filing } from "@/read/filing"

/** What a filing says, without its number and its date. */
function factsOf(f: Filing): string {
  switch (f.kind) {
    case "start":
      return JSON.stringify([f.kind, f.directors, f.capital])
    case "accounts":
      return JSON.stringify([f.kind, f.year, f.revenue, f.profit])
    case "return":
      return JSON.stringify([f.kind, f.year, f.shareholders])
    case "shares":
      return JSON.stringify([f.kind, f.shares, f.raised])
    case "loan":
    case "repaid":
      return JSON.stringify([f.kind, f.lender, f.amount])
    case "joined":
    case "left":
      return JSON.stringify([f.kind, f.name])
    case "other":
      return JSON.stringify([f.form.toLowerCase(), { ...f.raw, id: "", filed: "" }])
  }
}

/** The same paper listed again: it says the same, and has the same number or the same day. */
export const isCopy = (a: Filing, b: Filing) =>
  (a.id === b.id || a.filed === b.filed) && factsOf(a) === factsOf(b)

/** Splits the filings into the first one of each paper, and the copies that came after it. */
export function sortCopies(filings: Filing[]) {
  const first: Filing[] = []
  const copies = new Map<Filing, Filing[]>()
  // filings that could be copies share their facts, so each is only compared with those
  const alike = new Map<string, Filing[]>()
  for (const f of filings) {
    const facts = factsOf(f)
    const same = alike.get(facts)?.find((g) => isCopy(g, f))
    if (same) copies.set(same, [...(copies.get(same) ?? []), f])
    else {
      first.push(f)
      alike.set(facts, [...(alike.get(facts) ?? []), f])
    }
  }
  return { first, copies }
}

const byFilingDay = (a: Filing, b: Filing) => (a.filed < b.filed ? -1 : a.filed > b.filed ? 1 : a.at - b.at)

/** Every version of the accounts for each year, oldest version first. Copies are left out. */
export function accountsByYear(filings: Filing[]): Map<number, Accounts[]> {
  const years = new Map<number, Accounts[]>()
  const accounts = sortCopies(filings).first.filter((f) => f.kind === "accounts")
  for (const f of accounts.sort((a, b) => a.year - b.year || byFilingDay(a, b)))
    years.set(f.year, [...(years.get(f.year) ?? []), f])
  return years
}

/** One set of accounts for each year, in order. If a year was filed again, the last version counts. */
export const accountsInUse = (filings: Filing[]): Accounts[] =>
  [...accountsByYear(filings).values()].map((versions) => versions.at(-1)!)
