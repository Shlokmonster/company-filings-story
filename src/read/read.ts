import type { Filing, Unread } from "./filing"
import { readFiling } from "./forms"
import { whereItBreaks } from "./where-it-breaks"

/** Why a file has no story in it. */
export type Problem =
  /** There is nothing in the file, or its list has no filings. */
  | { kind: "empty" }
  /** The file isn't written as JSON. `cutShort` means it stops half way. */
  | { kind: "not json"; line: number; cutShort: boolean }
  /** It is JSON, but it has no list of filings. */
  | { kind: "no list" }
  /** It has a list, but not one filing could be read. */
  | { kind: "all unread"; unread: Unread[] }
  | { kind: "too many"; count: number }
  /** There are filings, but none of them are accounts, so there is no revenue to tell. */
  | { kind: "no accounts"; count: number }

export type ReadFile =
  { ok: true; company: string; filings: Filing[]; unread: Unread[] } | { ok: false; problem: Problem }

/** More filings than any real company needs, and still quick on a phone. */
export const MOST_FILINGS = 5000

const no = (problem: Problem): ReadFile => ({ ok: false, problem })

/** Step 1. Turns the text of a file into filings we can trust, or says what is wrong with it. */
export function read(text: string): ReadFile {
  const body = text.replace(/^\uFEFF/, "").trim()
  if (!body) return no({ kind: "empty" })

  let json: unknown
  try {
    json = JSON.parse(body)
  } catch {
    return no({ kind: "not json", ...whereItBreaks(body) })
  }

  const nothing = json === null || json === "" || (typeof json === "object" && !Object.keys(json).length)
  if (nothing) return no({ kind: "empty" })
  const list = Array.isArray(json) ? json : (json as { filings?: unknown }).filings
  if (!Array.isArray(list)) return no({ kind: "no list" })
  if (!list.length) return no({ kind: "empty" })
  if (list.length > MOST_FILINGS) return no({ kind: "too many", count: list.length })

  const filings: Filing[] = []
  const unread: Unread[] = []
  // one bad filing must not lose the others, so each is read on its own
  list.forEach((raw, at) => {
    const result = readFiling(raw, at)
    if ("filing" in result) filings.push(result.filing)
    else unread.push(result.unread)
  })
  if (!filings.length) return no({ kind: "all unread", unread })

  const name = (json as { company?: unknown }).company
  return {
    ok: true,
    company: typeof name === "string" && name.trim() ? name.trim() : "A company",
    filings,
    unread,
  }
}
