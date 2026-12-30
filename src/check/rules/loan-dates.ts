import type { Day } from "@/read/day"
import type { Filing, Loan } from "@/read/filing"
import { sortCopies } from "../accounts"
import { neighbours, numberOrder } from "../number-order"

export interface LoanDate {
  rule: "loan date"
  repaid: Loan
  /** The loan it paid back. Nothing if that loan was never registered. */
  loan: Loan | null
  /** Its number falls between the numbers of these two filings, so its real date probably does too. */
  between: [Filing, Filing] | null
  /** The same day and month, in the only year that falls between those two. */
  likely: Day | null
}

/** Finds loans that were paid back before they began, or that nobody ever registered. */
export function loanDates(filings: Filing[]): LoanDate[] {
  const papers = sortCopies(filings).first
  const loans = papers.filter((f) => f.kind === "loan") as Loan[]
  const open = [...loans]
  return (papers.filter((f) => f.kind === "repaid") as Loan[]).flatMap((repaid) => {
    const same = (l: Loan) => l.lender === repaid.lender && l.amount === repaid.amount
    // a loan that was running on that day comes first, so two equal loans aren't mixed up
    const loan = open.find((l) => same(l) && l.filed <= repaid.filed) ?? open.find(same) ?? null
    if (loan) open.splice(open.indexOf(loan), 1)
    if (loan && loan.filed <= repaid.filed) return []
    return [{ rule: "loan date", repaid, loan, ...likelyDay(repaid, filings) }]
  })
}

function likelyDay(repaid: Loan, filings: Filing[]): Pick<LoanDate, "between" | "likely"> {
  const order = numberOrder(filings)
  if (!order?.outOfStep.includes(repaid)) return { between: null, likely: null }
  const [before, after] = neighbours(repaid, order.inStep)
  if (!before || !after) return { between: null, likely: null }
  const days: Day[] = []
  for (let year = +before.filed.slice(0, 4); year <= +after.filed.slice(0, 4); year++) {
    const day = `${year}${repaid.filed.slice(4)}`
    if (day >= before.filed && day <= after.filed) days.push(day)
  }
  return { between: [before, after], likely: days.length === 1 ? days[0] : null }
}
