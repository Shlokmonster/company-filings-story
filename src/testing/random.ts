import { accounts, annualReturn, fileOf, joined, left, loan, repaid, shares, start } from "./make"

/** A dice that rolls the same numbers every time, so a failure can be found again. */
const dice = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
/** The filings of a company that doesn't exist, with all kinds of problems in them. */
export const invent = (seed: number) => {
  const roll = dice(seed)
  const pick = <T>(items: T[]) => items[Math.floor(roll() * items.length)]
  const day = (y: number) => `${y}-${pick(["04", "07", "11"])}-${pick(["01", "15", "28"])}`
  const filings: unknown[] =
    roll() < 0.7 ? [start(day(2005), ["Asha", "Ravi", "Meera", "Karan"].slice(pick([0, 2, 3])))] : []
  let sales = 1 + roll() * 300
  for (let y = 2005; y < 2006 + roll() * 18; y++) {
    sales *= pick([0.2, 0.7, 0.98, 1, 1.3, 2, 4])
    const unit = pick(["rupees", "lakhs", "lakhs", "crores"])
    if (roll() < 0.85) filings.push(accounts(y, sales, { unit, profit: (roll() - 0.4) * sales }))
    if (roll() < 0.1)
      filings.push(accounts(y, sales * 1.1, { filed: `${y + 2}-02-01`, note: pick(["Revised", undefined]) }))
    if (roll() < 0.5) filings.push(annualReturn(y, pick([1, 2, 7, 200])))
    if (roll() < 0.2) filings.push(loan(day(y), 5e5), repaid(day(y + pick([-1, 0, 2])), pick([5e5, 7e5])))
    if (roll() < 0.2) filings.push(shares(day(y), 1000, 9e6), joined(day(y), "Farah"), left(day(y), "Karan"))
    if (roll() < 0.1)
      filings.push({ id: "T0", form: pick(["Accounts", "Poem"]), filed: pick(["12/08/2015", "soon"]) })
    if (roll() < 0.1) filings.push(filings.at(-1))
  }
  return fileOf(...filings)
}
