import type { Filing } from "@/read/filing"
import { sortCopies } from "../accounts"

export interface Copies {
  rule: "copies"
  kept: Filing
  copies: Filing[]
}

/** Finds the same paper listed more than once. Counting it twice would be wrong, so only the first counts. */
export const copies = (filings: Filing[]): Copies[] =>
  [...sortCopies(filings).copies].map(([kept, copies]) => ({ rule: "copies", kept, copies }))
