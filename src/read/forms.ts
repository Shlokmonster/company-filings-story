import { z } from "zod"
import { readDay, readFinancialYear } from "./day"
import { inRupees, UNITS, type Filing, type Unread } from "./filing"

/*
 * What each form must have on it. Zod checks every filing against this before the rest of the program
 * trusts it, and the messages below are what a reader sees when something is missing.
 */

const missing = (what: string, wrong: string) => (issue: { input?: unknown }) =>
  issue.input === undefined || issue.input === null || issue.input === "" ? `There is no ${what}.` : wrong

const text = (what: string) => {
  const error = missing(what, `The ${what} isn’t text.`)
  return z
    .string({ error })
    .trim()
    .min(1, { error: `There is no ${what}.` })
}

/** Accepts 1840000 and also "18,40,000". */
const number = (what: string) => {
  const error = missing(what, `The ${what} isn’t a number.`)
  const tidy = (v: unknown) =>
    typeof v === "string" && /^-?[\d,]*\.?\d+$/.test(v.trim()) ? +v.replaceAll(",", "") : v
  return z.preprocess(tidy, z.number({ error }))
}
const amount = (what: string) => number(what).refine((n) => n >= 0, { error: `The ${what} is below zero.` })

const day = text("filing date").transform((written, ctx) => {
  const found = readDay(written)
  if (found) return found
  ctx.addIssue(`“${written}” isn’t a date on the calendar.`)
  return z.NEVER
})

const financialYear = text("financial year").transform((written, ctx) => {
  const found = readFinancialYear(written)
  if (found !== null) return found
  ctx.addIssue(`“${written}” isn’t a financial year.`)
  return z.NEVER
})

const id = z.preprocess((v) => (typeof v === "number" ? String(v) : v), text("filing number"))

const everyForm = z.object({ id, form: text("form name"), filed: day })

/** The forms this page understands, and the facts it takes from each. */
const FORMS = {
  incorporation: z
    .object({
      directors: z.array(text("director’s name"), { error: "There are no directors." }).min(1),
      capital_inr: amount("capital"),
    })
    .transform((f) => ({
      kind: "start" as const,
      directors: f.directors,
      capital: Math.round(f.capital_inr),
    })),

  accounts: z
    .object({
      financial_year: financialYear,
      unit: z.enum(UNITS, { error: missing("unit", "The unit isn’t rupees, lakhs or crores.") }),
      revenue: amount("revenue"),
      profit: number("profit"),
      note: z.string().optional().catch(undefined),
    })
    .transform((f) => ({
      kind: "accounts" as const,
      year: f.financial_year,
      unit: f.unit,
      revenue: inRupees(f.revenue, f.unit),
      profit: inRupees(f.profit, f.unit),
      written: { revenue: f.revenue, profit: f.profit },
      note: f.note,
    })),

  "annual return": z
    .object({ financial_year: financialYear, shareholders: amount("number of shareholders") })
    .transform((f) => ({ kind: "return" as const, year: f.financial_year, shareholders: f.shareholders })),

  "share allotment": z
    .object({ shares: amount("number of shares"), raised_inr: amount("amount raised") })
    .transform((f) => ({ kind: "shares" as const, shares: f.shares, raised: Math.round(f.raised_inr) })),

  "loan registered": z
    .object({ lender: text("lender"), amount_inr: amount("loan amount") })
    .transform((f) => ({ kind: "loan" as const, lender: f.lender, amount: Math.round(f.amount_inr) })),

  "loan repaid": z
    .object({ lender: text("lender"), amount_inr: amount("loan amount") })
    .transform((f) => ({ kind: "repaid" as const, lender: f.lender, amount: Math.round(f.amount_inr) })),

  "director joined": z
    .object({ name: text("director’s name") })
    .transform((f) => ({ kind: "joined" as const, name: f.name })),
  "director left": z
    .object({ name: text("director’s name") })
    .transform((f) => ({ kind: "left" as const, name: f.name })),
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)
const knownForm = (name: string): name is keyof typeof FORMS => Object.hasOwn(FORMS, name)

function accountsFor({ form, financial_year: year }: Record<string, unknown>): number | null {
  const isAccounts = typeof form === "string" && form.trim().toLowerCase() === "accounts"
  return isAccounts && typeof year === "string" ? readFinancialYear(year.trim()) : null
}

/** Reads one filing. It either comes back whole, or as a line we couldn't read with the reason why. */
export function readFiling(raw: unknown, at: number): { filing: Filing } | { unread: Unread } {
  const say = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : null)
  const refuse = (why: string) => ({
    unread: {
      at,
      id: isRecord(raw) ? say(raw.id) : null,
      form: isRecord(raw) ? say(raw.form) : null,
      accountsFor: isRecord(raw) ? accountsFor(raw) : null,
      why,
      raw,
    },
  })
  if (!isRecord(raw)) return refuse("This isn’t a filing.")

  const common = everyForm.safeParse(raw)
  if (!common.success) return refuse(common.error.issues[0].message)
  const { filed, ...names } = common.data
  const shared = { at, ...names, filed: filed.day, dateStyle: filed.style, dateSure: filed.sure, raw }

  const form = names.form.toLowerCase()
  if (!knownForm(form)) return { filing: { ...shared, kind: "other" } }
  const facts = FORMS[form].safeParse(raw)
  if (!facts.success) return refuse(facts.error.issues[0].message)
  return { filing: { ...shared, ...facts.data } }
}
