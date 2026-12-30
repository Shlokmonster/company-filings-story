import { check } from "./check/check"
import { clean } from "./clean/clean"
import { read, type Problem } from "./read/read"
import type { Story } from "./write/story"
import { write } from "./write/write"

export type Told = { ok: true; story: Story } | { ok: false; problem: Problem }

/** The whole way from a file to a story. The page only has to show what comes out. */
export function tell(text: string): Told {
  const file = read(text)
  if (!file.ok) return file

  const { filings, unread } = file
  if (!filings.some((f) => f.kind === "accounts"))
    return { ok: false, problem: { kind: "no accounts", count: filings.length } }

  const findings = check(filings, unread)
  const company = clean(file.company, filings, findings)
  return { ok: true, story: write(company, findings, unread) }
}
