import type { Day, DayStyle } from "./day"

export type Unit = "rupees" | "lakhs" | "crores"
/** From the smallest to the biggest. */
export const UNITS: Unit[] = ["rupees", "lakhs", "crores"]
const RUPEES: Record<Unit, number> = { rupees: 1, lakhs: 1e5, crores: 1e7 }

/** From here on, every amount in the program is in whole rupees, so years can be compared. */
export const inRupees = (amount: number, unit: Unit) => Math.round(amount * RUPEES[unit])

interface Common {
  /** Its place in the file, from 0. Filing numbers can repeat, so this is the only safe way to point at one. */
  at: number
  /** The filing number, such as S1042. */
  id: string
  /** The name of the form, as written. */
  form: string
  filed: Day
  /** How the date was written, and whether it could be read in two ways. */
  dateStyle: DayStyle
  dateSure: boolean
  /** Every field exactly as the file has it. */
  raw: Record<string, unknown>
}

export interface Start extends Common {
  kind: "start"
  directors: string[]
  capital: number
}
export interface Accounts extends Common {
  kind: "accounts"
  /** The financial year, by the calendar year it starts in: 2018 for 2018-19. */
  year: number
  unit: Unit
  revenue: number
  profit: number
  /** The amounts as written, before the unit is applied. */
  written: { revenue: number; profit: number }
  note?: string
}
export interface AnnualReturn extends Common {
  kind: "return"
  year: number
  shareholders: number
}
export interface Shares extends Common {
  kind: "shares"
  shares: number
  raised: number
}
export interface Loan extends Common {
  kind: "loan"
  lender: string
  amount: number
}
export interface Repayment extends Common {
  kind: "repaid"
  lender: string
  amount: number
}
export interface DirectorJoined extends Common {
  kind: "joined"
  name: string
}
export interface DirectorLeft extends Common {
  kind: "left"
  name: string
}
/** A form this page doesn't know. It stays in the list of filings, but the story can't use it. */
export interface Other extends Common {
  kind: "other"
}
export type Filing =
  Start | Accounts | AnnualReturn | Shares | Loan | Repayment | DirectorJoined | DirectorLeft | Other

export type FilingOf<K extends Filing["kind"]> = Extract<Filing, { kind: K }>
/** Only the filings of one kind. */
export const ofKind = <K extends Filing["kind"]>(filings: Filing[], kind: K) =>
  filings.filter((f): f is FilingOf<K> => f.kind === kind)

/** A line in the file that couldn't be read, and why, in plain words. */
export interface Unread {
  at: number
  id: string | null
  form: string | null
  /** The financial year it should hold the accounts of, if at least that can be read. */
  accountsFor: number | null
  why: string
  raw: unknown
}
