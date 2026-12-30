import { inRupees, UNITS, type Accounts, type Filing, type Unit } from "@/read/filing"
import { accountsInUse } from "../accounts"

export interface WrongUnit {
  rule: "wrong unit"
  filing: Accounts
  /** The unit that makes this year fit between the years around it. */
  unit: Unit
  before: Accounts
  /** The last year has nothing after it. Then we can't be sure, so we only warn. */
  after: Accounts | null
}

/** Ten times below the years on both sides is not a bad year any more. The right unit must land near them. */
const FAR = 10
const NEAR = 3

/** How many times one amount goes into the other, whichever is bigger. */
const apart = (a: number, b: number) => Math.max(a / b, b / a)

/** The unit this year needs to fit the amounts around it, if the unit it has puts it far away from them. */
function betterUnit(filing: Accounts, around: number[], far: number): Unit | undefined {
  const tooSmall = around.every((amount) => amount / filing.revenue > far)
  const tooBig = around.every((amount) => filing.revenue / amount > far)
  if (!tooSmall && !tooBig) return undefined
  const middle = Math.sqrt(around[0] * around.at(-1)!)
  return UNITS.find((unit) => apart(inRupees(filing.written.revenue, unit), middle) < NEAR)
}

/**
 * Finds years with the wrong unit. One wrong word, "lakhs" for "crores", makes a year look a hundred
 * times smaller than it was.
 *
 * It can't see two wrong years in a row, because then each has a wrong neighbour.
 */
export function wrongUnit(filings: Filing[]): WrongUnit[] {
  const accounts = accountsInUse(filings).filter((f) => f.revenue > 0)
  const found: WrongUnit[] = []

  accounts.forEach((filing, i) => {
    const [before, after] = [accounts[i - 1], accounts[i + 1]]
    if (!before || !after) return
    const unit = betterUnit(filing, [before.revenue, after.revenue], FAR)
    if (unit) found.push({ rule: "wrong unit", filing, unit, before, after })
  })

  // A first year is often tiny, so it proves nothing. The last one is worth a warning.
  const [before, last] = accounts.slice(-2)
  if (last) {
    const fixed = found.find((f) => f.filing === before)
    const known = fixed ? inRupees(before.written.revenue, fixed.unit) : before.revenue
    const unit = betterUnit(last, [known], FAR * NEAR)
    if (unit) found.push({ rule: "wrong unit", filing: last, unit, before, after: null })
  }
  return found
}
