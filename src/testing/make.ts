import { read } from "@/read/read"

/* Short ways to write filings in the tests. They go through step 1, like any real file. */

let number = 0
const next = () => `T${1000 + ++number}`
const name = (year: number) => `${year}-${String((year + 1) % 100).padStart(2, "0")}`

type Changes = Record<string, unknown>

/** Accounts for one year, in lakhs, sent in on 20 October unless the changes say otherwise. */
export const accounts = (year: number, revenue: number, changes: Changes = {}) => ({
  id: next(),
  form: "Accounts",
  filed: `${year + 1}-10-20`,
  financial_year: name(year),
  unit: "lakhs",
  revenue,
  profit: revenue / 10,
  ...changes,
})
export const annualReturn = (year: number, shareholders = 2) => ({
  id: next(),
  form: "Annual return",
  filed: `${year + 1}-11-20`,
  financial_year: name(year),
  shareholders,
})
export const start = (filed: string, directors = ["Asha Nair"], capital_inr = 100000) => ({
  id: next(),
  form: "Incorporation",
  filed,
  financial_year: null,
  directors,
  capital_inr,
})
const loanForm =
  (form: string) =>
  (filed: string, amount_inr: number, lender = "Test Bank", id = next()) => ({
    id,
    form,
    filed,
    lender,
    amount_inr,
  })
export const loan = loanForm("Loan registered")
export const repaid = loanForm("Loan repaid")
export const shares = (filed: string, count: number, raised_inr: number) => ({
  id: next(),
  form: "Share allotment",
  filed,
  shares: count,
  raised_inr,
})
export const joined = (filed: string, name: string) => ({ id: next(), form: "Director joined", filed, name })
export const left = (filed: string, name: string) => ({ id: next(), form: "Director left", filed, name })

export const fileOf = (...filings: unknown[]) =>
  JSON.stringify({ company: "Test Company Private Limited", filings })

/** Reads the filings, and fails the test if one of them can't be read. */
export function filingsOf(...filings: unknown[]) {
  const file = read(fileOf(...filings))
  if (!file.ok || file.unread.length) throw new Error(`These test filings are wrong: ${JSON.stringify(file)}`)
  return file.filings
}
