import { ofKind, type Filing } from "@/read/filing"
import type { Finding } from "@/check/check"
import type { Company, Year } from "@/clean/company"
import { doubt } from "./pen"
import type { Scene } from "./scene"
import { capital, count, indian, listSome, money, month, number, yearName } from "./words"

const MOST = 3

/** The few things worth saying about one year, in the order that tells the story best. */
export function writeSentences(s: Scene): string {
  const all = s.before
    ? [
        // the last page ends the story of the ink, so there the sales come first
        s.isLast ? null : loansArrive(s),
        salesAndResult(s, s.before),
        s.isLast ? loansArrive(s) : null,
        firstGold(s),
        doubt(s),
        filedAgain(s),
        sharesIssued(s),
        loansRepaid(s),
        boardChanges(s),
        shareholders(s),
        firstCrore(s),
      ]
    : [...firstPage(s), sharesIssued(s), loansArrive(s), boardChanges(s)]
  return all
    .filter((text) => text !== null)
    .slice(0, MOST)
    .join(" ")
}

// ------------------------------------------------------------------ sales and profit

/** A year with less than this share of the biggest year is drawn as a thread. */
const THREAD = 0.08
const biggest = (c: Company) => Math.max(...c.years.map((y) => y.figures?.revenue ?? 0))
const startsAsThread = (c: Company) => (c.years[0].figures?.revenue ?? 0) < biggest(c) * THREAD
const isShort = (s: Scene, year: Year) =>
  s.findings.some((f) => f.rule === "short year" && f.accounts === year.accounts)

/** The first page also teaches how to read the ink. */
function firstPage(s: Scene): string[] {
  const lesson = "The ink is what the company sells: the wider it runs, the more it sold."
  if (s.figures.revenue === 0) return [lesson, "In its first year it sold nothing yet."]
  if (startsAsThread(s.company))
    return [lesson, `In its first ${isShort(s, s.year) ? "months" : "year"} it is only a thread.`]
  if (s.figures.profit > 0) return [lesson, "The gold inside it is profit."]
  return s.figures.profit < 0 ? [lesson, "The red inside it is a loss."] : [lesson]
}

/** "more than five times", "nearly three times" */
function times(ratio: number): string {
  const whole = Math.round(ratio)
  if (Math.abs(ratio - whole) / whole < 0.05) return `${number(whole)} times`
  return ratio > whole ? `more than ${number(whole)} times` : `nearly ${number(whole)} times`
}
const percent = (ratio: number) => `${Math.round(Math.abs(ratio - 1) * 100)}%`

type Before = NonNullable<Scene["before"]>

/** How sales moved since the last page we have. */
function sales(s: Scene, before: Before): string {
  const [now, then] = [s.figures.revenue, before.figures.revenue]
  if (!now) return "Nothing was sold this year"
  if (!then) return "Sales begin"
  const ratio = now / then
  if (s.afterGap) return salesAfterGap(ratio, yearName(before.year.start))
  if (s.isLast && now === biggest(s.company) && startsAsThread(s.company))
    return "From a thread to the widest ink in the book"

  // a short first year makes the next one look better than it was, so we say this is the first full one
  const full = isShort(s, before.year) ? " in its first full year" : ""
  if (ratio >= 2.95) return `${capital(times(ratio))} wider${full || " in one year"}`
  if (ratio >= 2.05) return `Sales more than double${full}`
  if (ratio >= 1.95) return `Sales double${full}`
  if (ratio >= 1.85) return `Sales nearly double${full}`
  if (ratio >= 1.5 && ratio < 1.6) return `Sales grow by more than half${full}`
  if (ratio >= 1.05) return `Sales grow ${percent(ratio)}${full}`
  if (ratio > 0.95) return "Sales stay about the same"
  if (ratio >= 0.85) return `Sales slip ${percent(ratio)}`
  if (ratio >= 0.5 || ratio < 0.3) return `Sales fall ${percent(ratio)}`
  return "Sales fall by more than half"
}

function salesAfterGap(ratio: number, since: string): string {
  const page = "The next page we have is"
  if (ratio >= 2.95) return `${page} ${times(ratio)} as wide`
  if (ratio >= 2.1) return `${page} more than twice as wide`
  if (ratio >= 1.95) return `${page} twice as wide`
  if (ratio >= 1.05) return `${page} wider: sales are up ${percent(ratio)} since ${since}`
  if (ratio > 0.95) return `${page} about as wide as the last one`
  return `${page} narrower: sales are down ${percent(ratio)} since ${since}`
}

/** The sales, and what happened to the line of profit that runs through them. */
function salesAndResult(s: Scene, before: Before): string {
  const [now, then] = [s.figures.profit, before.figures.profit]
  if (now < 0 && then > 0) return `${sales(s, before)}, and the gold turns red: the year ends in a loss.`
  const hadProfit = s.earlier.some((f) => f.profit > 0)
  if (now > 0 && then <= 0 && hadProfit) return `${sales(s, before)}, and the gold is back.`
  return `${sales(s, before)}.`
}

function firstGold(s: Scene): string | null {
  const isFirst = s.figures.profit > 0 && s.earlier.every((f) => f.profit <= 0)
  return isFirst ? "The first line of gold appears too: gold is profit." : null
}

/** The year in which profit first reaches ₹1 crore, ₹10 crore or ₹100 crore. */
function firstCrore(s: Scene): string | null {
  const mark = [100, 10, 1].find((crores) => s.figures.profit >= crores * 1e7)
  if (!mark || s.earlier.some((f) => f.profit >= mark * 1e7)) return null
  return `Profit passes ${money(mark * 1e7)} for the first time.`
}

// ------------------------------------------------------------------ what else happened

function filedAgain(s: Scene): string | null {
  const f = s.findings.find((f) => f.rule === "filed again" && f.year === s.year.start)
  if (f?.rule !== "filed again") return null
  const versions = f.older.length + 1
  const often = versions === 2 ? "twice" : `${number(versions)} times`
  return `It was filed ${often}, so we use the ${versions === 2 ? "second" : "last"}${f.marked ? ", revised" : ""} version.`
}

const add = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0)

function loansArrive(s: Scene): string | null {
  const loans = ofKind(s.year.events, "loan")
  if (!loans.length) return null
  if (loans.length === 1) return `A ${money(loans[0].amount)} loan arrives in ${month(loans[0].filed)}.`
  return `${capital(count(loans.length, "loan"))} arrive, ${money(add(loans.map((l) => l.amount)))} in all.`
}

/** A repayment whose date can't be right is left to the green pen. */
export const isDoubtful = (repaid: Filing, findings: Finding[]) =>
  findings.some((f) => f.rule === "loan date" && f.repaid === repaid)

function loansRepaid(s: Scene): string | null {
  const loans = ofKind(s.year.events, "repaid").filter((l) => !isDoubtful(l, s.findings))
  if (!loans.length) return null
  if (loans.length === 1)
    return `The ${money(loans[0].amount)} loan is paid back in ${month(loans[0].filed)}.`
  return `${capital(count(loans.length, "loan"))} are paid back, ${money(add(loans.map((l) => l.amount)))} in all.`
}

function sharesIssued(s: Scene): string | null {
  const issues = ofKind(s.year.events, "shares")
  if (!issues.length) return null
  const [shares, raised] = [add(issues.map((f) => f.shares)), add(issues.map((f) => f.raised))]
  return `The company issues ${indian(shares)} new shares and raises ${money(raised)}.`
}

function boardChanges(s: Scene): string | null {
  const left = ofKind(s.year.events, "left").map((e) => e.name)
  const joined = ofKind(s.year.events, "joined").map((e) => e.name)
  const leave = left.length > 1 ? "leave" : "leaves"
  const join = joined.length > 1 ? "join" : "joins"
  if (left.length && joined.length)
    return `${listSome(left, 2)} ${leave} the board and ${listSome(joined, 2)} ${join}.`
  if (left.length) return `${listSome(left, 3)} ${leave} the board.`
  return joined.length ? `${listSome(joined, 3)} ${join} the board.` : null
}

function shareholders(s: Scene): string | null {
  const known = (year: Year) => ofKind(year.events, "return").at(-1)?.shareholders
  const now = known(s.year)
  const then = s.company.years
    .filter((y) => y.start < s.year.start)
    .map(known)
    .findLast((n) => n !== undefined)
  if (now === undefined || then === undefined || now === then) return null
  const digits = Math.max(now, then) > 12
  const [people, earlier] = digits
    ? [`${indian(now)} shareholders`, indian(then)]
    : [count(now, "shareholder"), number(then)]
  return `The company now has ${people}, ${now > then ? "up" : "down"} from ${earlier}.`
}
