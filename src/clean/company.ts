import type { Accounts, Filing, Start } from "@/read/filing"

export interface Figures {
  revenue: number
  profit: number
}

/** One financial year, ready to be told. All amounts are in rupees. */
export interface Year {
  /** The calendar year it starts in: 2018 for 2018-19. */
  start: number
  /** Nothing, if there are no accounts for this year. It is never guessed. */
  figures: Figures | null
  /** The accounts these figures come from. */
  accounts: Accounts | null
  /** The figures as the paper has them, if we read them differently. */
  asFiled: Figures | null
  /** What else happened between April and March: loans, shares, directors, annual returns. */
  events: Filing[]
}

export interface Company {
  name: string
  start: Start | null
  /** Every year from the first accounts to the last, also the ones that are missing. */
  years: Year[]
  /** Every filing in the file, by date. */
  filings: Filing[]
}
