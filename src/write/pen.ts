import type { WrongUnit } from "@/check/rules/wrong-unit"
import { inRupees, type Accounts } from "@/read/filing"
import type { Scene } from "./scene"
import type { Pen } from "./story"
import { indian, longDay, money, twoPlaces } from "./words"

/* What the green pen strikes out, and what it writes in the margin. */

const unitFinding = (s: Scene) =>
  s.findings.find((f): f is WrongUnit => f.rule === "wrong unit" && f.filing === s.year.accounts)

/** "8.91 lakhs", exactly as the form has it. */
export const asWritten = (f: Accounts) => `${f.written.revenue.toLocaleString("en-IN")}\u00a0${f.unit}`

/** Another year's sales in the unit this form uses, so the two can be compared at a glance. */
function inSameUnit(f: Accounts, revenue: number): string {
  const amount = revenue / inRupees(1, f.unit)
  return `${amount < 100 ? twoPlaces(amount) : indian(amount)}\u00a0${f.unit}`
}

/** The correction of a year whose unit was wrong: first what the form says, then what the pen makes of it. */
export function writePen(s: Scene): { before: string; pen: Pen } | null {
  const f = unitFinding(s)
  const asFiled = s.year.asFiled
  if (!f || !asFiled) return null
  const [small, hidden] = [asFiled.revenue < s.figures.revenue, money(s.figures.revenue - asFiled.revenue)]
  const drama = small ? "almost vanishes" : "grows beyond belief"
  return {
    before: `Then, on paper, the company ${drama}. The form says ${asWritten(f.filing)}. The year before was ${inSameUnit(f.filing, s.before!.figures.revenue)}.`,
    pen: {
      asFiled,
      number: `₹${f.filing.written.revenue.toLocaleString("en-IN")}`,
      struck: f.filing.unit,
      written: f.unit,
      text: small
        ? `We think one wrong word was hiding ${hidden}. Read as ${f.unit}, the ink runs on.`
        : `We think one wrong word added ${hidden} that was never there. Read as ${f.unit}, it fits again.`,
    },
  }
}

/** The last year looks wrong too, but nothing after it can confirm that. So we only say it. */
export function doubt(s: Scene): string | null {
  const f = unitFinding(s)
  if (!f || f.after) return null
  return `The form says ${asWritten(f.filing)}. It may mean ${f.unit}, but no later year can confirm it.`
}

/** The note in the margin next to a loan whose dates can't be right. */
export function writeMargin(s: Scene): string | null {
  for (const f of s.findings) {
    if (f.rule !== "loan date" || !s.year.events.includes(f.loan ?? f.repaid)) continue
    const repaid = `Marked repaid on ${longDay(f.repaid.filed)}`
    return f.loan
      ? `${repaid}, before the loan began. That date can’t be right.`
      : `${repaid}, but this loan was never registered.`
  }
  return null
}
