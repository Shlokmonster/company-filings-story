import type { Filing, Unread } from "@/read/filing"
import { copies, type Copies } from "./rules/copies"
import { filedAgain, type FiledAgain } from "./rules/filed-again"
import { lateAccounts, type LateAccounts } from "./rules/late-accounts"
import { loanDates, type LoanDate } from "./rules/loan-dates"
import { missingReturns, type MissingReturns } from "./rules/missing-returns"
import { missingYears, type MissingYears } from "./rules/missing-years"
import { mixedDates, type MixedDates } from "./rules/mixed-dates"
import { mixedUnits, type MixedUnits } from "./rules/mixed-units"
import { outOfOrder, type OutOfOrder } from "./rules/out-of-order"
import { shortYear, type ShortYear } from "./rules/short-year"
import { wrongUnit, type WrongUnit } from "./rules/wrong-unit"

/** Filings that step 1 couldn't read. */
export interface Unreadable {
  rule: "unreadable"
  filings: Unread[]
}

/** One thing that isn't right in the filings, with the filings that show it. */
export type Finding =
  | WrongUnit
  | FiledAgain
  | Copies
  | MixedUnits
  | MixedDates
  | ShortYear
  | MissingYears
  | LoanDate
  | MissingReturns
  | LateAccounts
  | OutOfOrder
  | Unreadable

/** Every rule looks at all the filings on its own. To add a check, write a rule and add it to this list. */
const RULES: ((filings: Filing[], unread: Unread[]) => Finding[])[] = [
  wrongUnit,
  filedAgain,
  copies,
  mixedUnits,
  mixedDates,
  shortYear,
  missingYears,
  loanDates,
  missingReturns,
  lateAccounts,
  outOfOrder,
]

/** Step 2. Looks for problems. It changes nothing: it only says what it found. */
export function check(filings: Filing[], unread: Unread[] = []): Finding[] {
  const found = RULES.flatMap((rule) => rule(filings, unread))
  return unread.length ? [...found, { rule: "unreadable", filings: unread }] : found
}
