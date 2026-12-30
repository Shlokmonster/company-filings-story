import type { Finding } from "@/check/check"
import type { Copies } from "@/check/rules/copies"
import type { FiledAgain } from "@/check/rules/filed-again"
import { EXTRA_TIME, type LateAccounts } from "@/check/rules/late-accounts"
import type { LoanDate } from "@/check/rules/loan-dates"
import type { MissingReturns } from "@/check/rules/missing-returns"
import type { MissingYears } from "@/check/rules/missing-years"
import type { MixedDates } from "@/check/rules/mixed-dates"
import type { MixedUnits } from "@/check/rules/mixed-units"
import type { OutOfOrder } from "@/check/rules/out-of-order"
import type { ShortYear } from "@/check/rules/short-year"
import type { WrongUnit } from "@/check/rules/wrong-unit"
import { daysBetween, financialYearOf } from "@/read/day"
import { inRupees, UNITS, type Unread } from "@/read/filing"
import { asWritten } from "./pen"
import type { Checks, Note } from "./story"
import {
  capital,
  count,
  list,
  listSome,
  longDay,
  money,
  month,
  number,
  span,
  yearName,
  yearSpan,
} from "./words"

/** Turns the findings into the page "places the green pen stopped". */
export function writeChecks(findings: Finding[]): Checks {
  const copies = findings.filter((f) => f.rule === "copies")
  // twenty copied papers are one problem, not twenty
  const notes = findings.flatMap((f) => {
    if (f.rule !== "copies") return [{ settled: isSettled(f), note: writeNote(f) }]
    return f === copies[0] ? [{ settled: true, note: copiesNote(copies) }] : []
  })
  const settled = notes.filter((n) => n.settled).map((n) => n.note)
  const open = notes.filter((n) => !n.settled).map((n) => n.note)
  return { ...writeHeading(settled.length, open.length), settled, open }
}

function writeHeading(settled: number, open: number): Pick<Checks, "title" | "intro"> {
  if (!settled && !open)
    return {
      title: "The green pen found nothing to mark",
      intro: "Every year, date and amount in these filings agrees with the others.",
    }
  const title = `${capital(count(settled + open, "place"))} the green pen stopped`
  if (!open) return { title, intro: "All of it could be settled from the papers themselves." }
  if (!settled)
    return { title, intro: "The papers alone can’t settle this, so we say so instead of guessing." }
  return {
    title,
    intro: `${capital(number(settled))} could be settled from the papers themselves. ${capital(number(open))} can’t, so we say so instead of guessing.`,
  }
}

/** Some problems can be settled from the papers themselves. The others stay open. */
function isSettled(f: Finding): boolean {
  if (f.rule === "wrong unit") return f.after !== null
  return ["filed again", "copies", "mixed units", "mixed dates", "short year"].includes(f.rule)
}

/** One rule, one way to explain it. TypeScript refuses to build the page if a rule has no words here. */
function writeNote(f: Exclude<Finding, Copies>): Note {
  switch (f.rule) {
    case "wrong unit":
      return wrongUnitNote(f)
    case "filed again":
      return filedAgainNote(f)
    case "mixed units":
      return mixedUnitsNote(f)
    case "mixed dates":
      return mixedDatesNote(f)
    case "short year":
      return shortYearNote(f)
    case "missing years":
      return missingYearsNote(f)
    case "loan date":
      return loanDateNote(f)
    case "missing returns":
      return missingReturnsNote(f)
    case "late accounts":
      return lateAccountsNote(f)
    case "out of order":
      return outOfOrderNote(f)
    case "unreadable":
      return unreadableNote(f.filings)
  }
}

const ids = (filings: { id: string }[]) => list([...new Set(filings.map((f) => f.id))])
const percent = (part: number, whole: number) => `${Math.round((1 - part / whole) * 100)}%`

function wrongUnitNote({ filing, unit, before, after }: WrongUnit): Note {
  const [revenue, profit] = [inRupees(filing.written.revenue, unit), inRupees(filing.written.profit, unit)]
  const then = `Sales were ${money(before.revenue)} in ${yearName(before.year)}`
  const page = yearName(filing.year)
  if (!after)
    return {
      title: `${page} may have the wrong unit`,
      says: asWritten(filing),
      use: "As filed, with a warning",
      why: `${then}. Read as ${unit}, this year would be ${money(revenue)}, which fits. But it is the last year here, so nothing can confirm it.`,
      source: filing.id,
      page,
    }
  const drama =
    filing.revenue < before.revenue
      ? `fell ${percent(filing.revenue, before.revenue)} and came straight back`
      : "shot up and fell straight back"
  const same = profit
    ? ` ${profit < 0 ? "The loss" : "Profit"} is read the same way, so ${Math.abs(filing.written.profit)} becomes ${money(profit)}.`
    : ""
  return {
    title: `${page} has the wrong unit`,
    says: asWritten(filing),
    struck: true,
    use: money(revenue),
    why: `${then} and ${money(after.revenue)} in ${yearName(after.year)}. ${money(filing.revenue)} in between would mean they ${drama}. We think the form says “${filing.unit}” where it means “${unit}”.${same}`,
    source: filing.id,
    page,
  }
}

/** "profit is lower: ₹29.8 lakh, not ₹31.5 lakh", or "a loss of ₹2 lakh becomes a profit of ₹1 lakh" */
function resultChange(then: number, now: number): string {
  const name = (profit: number) => (profit < 0 ? "loss" : "profit")
  if (name(then) !== name(now))
    return `a ${name(then)} of ${money(then)} becomes a ${name(now)} of ${money(now)}`
  const bigger = Math.abs(now) > Math.abs(then)
  return `${name(now)} is ${bigger ? "higher" : "lower"}: ${money(now)}, not ${money(then)}`
}

function filedAgainNote({ year, older, used, marked }: FiledAgain): Note {
  const last = older.at(-1)!
  const versions = [...older, used]
  const later = span(daysBetween(last.filed, used.filed))
  const why = marked
    ? `The company filed a revised version ${later} later, so we use that one.`
    : `Another version came ${later} later. It doesn’t say why, so we use the last one.`
  const revenue = used.revenue - last.revenue
  const changes = [
    revenue ? `revenue is ${money(revenue)} ${revenue > 0 ? "higher" : "lower"}` : "",
    used.profit !== last.profit ? resultChange(last.profit, used.profit) : "",
  ].filter(Boolean)
  return {
    title: `${yearName(year)} was filed ${versions.length === 2 ? "twice" : `${number(versions.length)} times`}`,
    says: versions.map((v) => money(revenue ? v.revenue : v.profit)).join(", then "),
    use: money(revenue ? used.revenue : used.profit),
    why: `${why} ${capital(changes.join(", and "))}.`,
    source: ids(versions),
    page: yearName(year),
  }
}

function copiesNote(all: Copies[]): Note {
  if (all.length > 1)
    return {
      title: `${capital(number(all.length))} filings appear more than once`,
      says: listSome(
        all.map((c) => c.kept.id),
        4,
      ),
      use: "Each counted once",
      why: "The copies say exactly the same as the first ones, so counting them again would be wrong.",
      source: listSome(
        all.map((c) => c.kept.id),
        6,
      ),
    }
  const [{ kept, copies }] = all
  const papers = [kept, ...copies]
  const times = papers.length === 2 ? "twice" : `${number(papers.length)} times`
  const numbers = new Set(papers.map((f) => f.id))
  const dates = new Set(papers.map((f) => String(f.raw.filed)))
  const both = papers.length === 2 ? "Both copies" : "The copies"
  const same =
    numbers.size === 1
      ? `${both} have the same number and say the same.`
      : `${both} have different numbers, but the same date, and say the same.`
  const written = dates.size > 1 ? ` Only the date is written differently: ${list([...dates])}.` : ""
  return {
    title: `One filing appears ${times}`,
    says: `${ids(papers)}, ${count(papers.length, "time")}`,
    use: "Counted once",
    why: same + written,
    source: ids(papers),
    page: kept.kind === "accounts" ? yearName(kept.year) : undefined,
  }
}

function mixedUnitsNote({ units }: MixedUnits): Note {
  const parts = units.map(({ unit, years }, i) => {
    if (i === units.length - 1) return `the rest are in ${unit}`
    return years.length === 1
      ? `${yearName(years[0])} is in ${unit}`
      : `${count(years.length, "year")} are in ${unit}`
  })
  const names = UNITS.filter((unit) => units.some((u) => u.unit === unit))
  return {
    title: `Amounts come in ${number(units.length)} units`,
    says: capital(list(names)),
    use: "One scale",
    why: `${capital(list(parts))}. We converted everything before comparing years.`,
    source: "All accounts",
  }
}

function mixedDatesNote({ usual, example, odd }: MixedDates): Note {
  const one = odd.length === 1
  const [first] = odd
  const [part] = first.dateStyle.split(" ")
  const rest = `The other filings write the ${usual.split(" ")[0]} first, like ${example.raw.filed}.`
  const [, a, b] = /^(\d+)\D(\d+)/.exec(String(first.raw.filed)) ?? []
  const [mean, other] = [
    `${+first.filed.slice(8)} ${month(first.filed)}`,
    first.dateStyle === "day first" ? a : b,
  ]
  const sure = first.dateSure
    ? `There is no month ${other}, so it can only mean ${mean}.`
    : `In India the day comes first, so we read it as ${mean}.`
  return {
    title: one
      ? "One date is written another way"
      : `${capital(number(odd.length))} dates are written another way`,
    says: listSome(
      odd.map((f) => String(f.raw.filed)),
      3,
    ),
    use: one ? longDay(first.filed) : "The same days, all written one way",
    why: `${rest} ${one ? `This one writes the ${part} first. ${sure}` : `These write the ${part} first.`}`,
    source: listSome([...new Set(odd.map((f) => f.id))], 6),
  }
}

function shortYearNote({ start, accounts, days }: ShortYear): Note {
  const months = number(Math.ceil(days / 30.44))
  return {
    title: "The first year is a short one",
    says: `${money(accounts.revenue)} for ${yearName(accounts.year)}`,
    use: "The same figure, for part of a year",
    why: `The company began on ${longDay(start.filed)} and the financial year ended on 31 March, so this covers under ${months} months. It can’t be compared fairly with the full years after it.`,
    source: ids([start, accounts]),
    page: yearName(accounts.year),
  }
}

function missingYearsNote({ years, before, after, unread }: MissingYears): Note {
  const one = years.length === 1
  const [from, to] = [years[0], years.at(-1)! + 1]
  if (unread.length) {
    const [names, single] = [listSome(unread.map(nameOf), 3), unread.length === 1]
    const reasons = unread.slice(0, 3).map((f) => (single ? f.why : `${nameOf(f)}: ${f.why}`))
    return {
      title: `${yearSpan(years)} ${one ? "has" : "have"} no accounts we can read`,
      says: `${names}, but ${single ? "it" : "they"} can’t be read`,
      use: one ? "An empty year" : "Empty years",
      why: `${names} should hold ${single && one ? "the" : "some of the"} accounts for April ${from} to March ${to}. ${reasons.join(" ")} We left ${one ? "the year" : "these years"} blank and did not estimate anything.`,
      source: names,
      page: before ? yearName(from) : undefined,
    }
  }
  return {
    title: `${yearSpan(years)} ${one ? "has" : "have"} no accounts`,
    says: "Nothing",
    use: one ? "An empty year" : "Empty years",
    why: `There are no accounts for April ${from} to March ${to} in this data. We left ${one ? "the year" : "these years"} blank and did not estimate anything.`,
    source: before ? `Between ${before.id} and ${after.id}` : `Before ${after.id}`,
    page: before ? yearName(from) : undefined,
  }
}

const monthAndYear = (day: string) => `${month(day)} ${day.slice(0, 4)}`

function loanDateNote({ repaid, loan, between, likely }: LoanDate): Note {
  const page = yearName(financialYearOf((loan ?? repaid).filed))
  if (!loan)
    return {
      title: "A loan was repaid that was never registered",
      says: `Repaid ${longDay(repaid.filed)}`,
      use: "A loan we know little about",
      why: `The papers show that ${money(repaid.amount)} was paid back to ${repaid.lender}, but no loan like it. The filing that registered it isn’t in this data.`,
      source: repaid.id,
      page,
    }
  const place = between
    ? ` Its filing number sits between ${monthAndYear(between[0].filed)} and ${monthAndYear(between[1].filed)}${likely ? `, so ${monthAndYear(likely)} is likely` : ""}.`
    : ""
  return {
    title: "The loan was repaid before it began",
    says: `Repaid ${longDay(repaid.filed)}`,
    struck: true,
    use: "Repaid, date unknown",
    why: `The ${money(loan.amount)} loan was registered on ${longDay(loan.filed)}, so it can’t have been repaid ${span(daysBetween(repaid.filed, loan.filed))} earlier.${place}`,
    source: ids([loan, repaid]),
    page,
  }
}

function missingReturnsNote({ missing, have }: MissingReturns): Note {
  const all = missing.length + have.length
  const title = `${capital(count(missing.length, "annual return"))} ${missing.length === 1 ? "is" : "are"} not here`
  if (!have.length)
    return {
      title,
      says: `No returns for ${count(all, "year")}`,
      use: "Shareholders unknown",
      why: "An annual return says how many shareholders there are. There isn’t one in this data, so we can’t say.",
      source: "No filing",
    }
  // the number changed between two returns, with a year missing in between
  const change = have.findIndex((r, i) => i > 0 && r.shareholders !== have[i - 1].shareholders)
  const unknown =
    change > 0 && have[change].year > have[change - 1].year + 1
      ? ` It means we can’t say when the shareholders went from ${number(have[change - 1].shareholders)} to ${number(have[change].shareholders)}.`
      : ""
  return {
    title,
    says: `${capital(count(have.length, "return"))} for ${count(all, "year")}`,
    use: `Shareholders known for ${count(have.length, "year")}`,
    why: `Only ${listSome(
      have.map((r) => yearName(r.year)),
      6,
    )} ${have.length === 1 ? "is" : "are"} in this data. That doesn’t prove the others were never filed.${unknown}`,
    source: listSome(
      have.map((r) => r.id),
      6,
    ),
  }
}

function lateAccountsNote({ late, excused }: LateAccounts): Note {
  const names = late.map((l) => yearName(l.filing.year))
  const [{ filing, due }] = late
  const source = listSome(
    late.map((l) => l.filing.id),
    6,
  )
  if (excused) {
    const months = list([...new Set(late.map((l) => number(EXTRA_TIME[l.filing.year].months)))])
    return {
      title:
        late.length === 1
          ? `${names[0]} accounts came in ${month(filing.filed)}`
          : `${list(names)} accounts came later than usual`,
      says: list(late.map((l) => longDay(l.filing.filed))),
      use: "Not marked as late",
      why: `Accounts are normally due by 30 October. Because of Covid, the government gave companies ${months} extra months to hold their annual meeting, so this may well have been on time.`,
      source,
      page: names[0],
    }
  }
  const worst = late.reduce((a, b) =>
    daysBetween(a.due, a.filing.filed) >= daysBetween(b.due, b.filing.filed) ? a : b,
  )
  const delay = span(daysBetween(worst.due, worst.filing.filed))
  if (late.length === 1)
    return {
      title: `${names[0]} accounts came late`,
      says: longDay(filing.filed),
      use: "Marked as late",
      why: `They were due by ${longDay(due)}, a month after the last day for the annual meeting. They came ${delay} later.`,
      source,
      page: names[0],
    }
  return {
    title: `Accounts came late in ${count(late.length, "year")}`,
    says: listSome(names, 4),
    use: "Marked as late",
    why: `Accounts are normally due by 30 October. The longest delay was ${delay}, for ${yearName(worst.filing.year)}.`,
    source,
  }
}

function outOfOrderNote({ filings }: OutOfOrder): Note {
  const [{ filing, before, after }] = filings
  const next = after && filing.filed > after.filed
  const other = next ? after : before
  const example = other
    ? ` ${filing.id} is dated ${longDay(filing.filed)}, but ${other.id}, the number ${next ? "after" : "before"} it, is dated ${longDay(other.filed)}.`
    : ""
  const one = filings.length === 1
  return {
    title: one
      ? "One filing number is out of order"
      : `${capital(count(filings.length, "filing number"))} are out of order`,
    says: listSome(
      filings.map((f) => f.filing.id),
      4,
    ),
    use: "Sorted by date, not by number",
    why: `Filing numbers normally go up with the date.${example} Either the number or the date could be wrong. No amount depends on it.`,
    source: listSome(
      filings.map((f) => f.filing.id),
      6,
    ),
  }
}

/** A filing without a number is named by its place in the file. */
export const nameOf = (f: Unread) => f.id ?? `Entry ${f.at + 1}`

function unreadableNote(filings: Unread[]): Note {
  const reasons = filings.slice(0, 3).map((f) => `${nameOf(f)}: ${f.why}`)
  const rest = filings.length - 3
  const more = rest > 0 ? ` ${capital(count(rest, "more is", "more are"))} in the list of filings.` : ""
  return {
    title: `${capital(count(filings.length, "filing"))} couldn’t be read`,
    says: listSome(filings.map(nameOf), 4),
    use: "Left out of the story",
    why: reasons.join(" ") + more,
    source: listSome(filings.map(nameOf), 6),
  }
}
