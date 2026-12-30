import type { Finding } from "@/check/check"
import type { Copies } from "@/check/rules/copies"
import { copiesNote } from "./notes/copies"
import { filedAgainNote } from "./notes/filed-again"
import { lateAccountsNote } from "./notes/late-accounts"
import { loanDateNote } from "./notes/loan-dates"
import { missingReturnsNote } from "./notes/missing-returns"
import { missingYearsNote } from "./notes/missing-years"
import { mixedDatesNote } from "./notes/mixed-dates"
import { mixedUnitsNote } from "./notes/mixed-units"
import { outOfOrderNote } from "./notes/out-of-order"
import { shortYearNote } from "./notes/short-year"
import { unreadableNote } from "./notes/unreadable"
import { wrongUnitNote } from "./notes/wrong-unit"
import type { Checks, Note } from "./story"
import { capital, count, number } from "./words"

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
