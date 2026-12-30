import type { Figures } from "@/clean/company"

/** Everything the page shows, in words. Whatever draws it, 3D book or plain page, starts from this. */
export interface Story {
  /** The full name, and the name without "Private Limited". */
  company: string
  short: string
  title: string
  /** "This one has a page missing." */
  hook: string
  filingCount: number
  opening: Opening
  pages: Page[]
  checks: Checks
  register: Entry[]
}

/** How the company began. */
export interface Opening {
  label: string
  text: string
  /** The people who started it, who sign the first page. */
  founders: string[]
}

/** One page of the book: a year, or a run of years that are missing. */
export interface Page {
  id: string
  /** The years on this page. More than one only when they are all missing. */
  years: string[]
  /** "2018-19", or "2018-19 to 2020-21" when several are missing. */
  name: string
  /** "This page is missing." Only on a missing page. */
  headline: string | null
  /** In rupees, for drawing. Nothing on a missing page. */
  figures: Figures | null
  /** "₹2.15" and "crore". Empty on a missing page. */
  amount: [string, string]
  result: Result | null
  text: string
  /** Only where the unit was wrong: what the pen strikes out, what it writes, and what we say after that. */
  pen: Pen | null
  stamps: Stamp[]
  /** What the green pen wrote in the margin. */
  margin: string | null
  /** Directors who came and went in a missing year, when that is all we know about it. */
  signatures: { left: string[]; joined: string[] }
  /** Where the figures come from: "S1266, filed 30 Oct 2025". */
  source: string
}
export interface Result {
  kind: "profit" | "loss" | "even"
  text: string
}
export interface Pen {
  asFiled: Figures
  /** The number on the form, which is right: "₹8.91". */
  number: string
  struck: string
  written: string
  text: string
}
export interface Stamp {
  kind: "shares" | "loan" | "repaid"
  top: string
  middle: string
  bottom: string
}

export interface Checks {
  title: string
  intro: string
  /** Problems the filings themselves could settle, and the ones they can't. */
  settled: Note[]
  open: Note[]
}
export interface Note {
  title: string
  says: string
  /** True when what the paper says is crossed out. */
  struck?: boolean
  use: string
  why: string
  source: string
  /** The page of the story where this can be seen. */
  page?: string
}

/** One line in the list of filings. */
export interface Entry {
  at: number
  id: string
  filed: string
  form: string
  year: string
  says: string
  use: string
  /** What kind of paper it is, for the filters above the list. */
  group: "accounts" | "returns" | "money" | "people" | "other"
  /** True when the green pen had something to say about it. */
  marked: boolean
  raw: unknown
}
