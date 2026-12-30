import type { MissingReturns } from "@/check/rules/missing-returns"
import type { Note } from "../story"
import { capital, count, listSome, number, yearName } from "../words"

export function missingReturnsNote({ missing, have }: MissingReturns): Note {
  const all = missing.length + have.length
  const title = `${capital(count(missing.length, "annual return"))} ${missing.length === 1 ? "is" : "are"} not here`
  if (!have.length)
    return {
      title,
      says: `No returns for ${count(all, "year")}`,
      use: "Shareholders unknown",
      why: "An annual return says how many shareholders there are. There isn’t one in this data, so we can’t say.",
      source: "No filing",
    }
  // the number changed between two returns, with a year missing in between
  const change = have.findIndex((r, i) => i > 0 && r.shareholders !== have[i - 1].shareholders)
  const unknown =
    change > 0 && have[change].year > have[change - 1].year + 1
      ? ` It means we can’t say when the shareholders went from ${number(have[change - 1].shareholders)} to ${number(have[change].shareholders)}.`
      : ""
  return {
    title,
    says: `${capital(count(have.length, "return"))} for ${count(all, "year")}`,
    use: `Shareholders known for ${count(have.length, "year")}`,
    why: `Only ${listSome(
      have.map((r) => yearName(r.year)),
      6,
    )} ${have.length === 1 ? "is" : "are"} in this data. That doesn’t prove the others were never filed.${unknown}`,
    source: listSome(
      have.map((r) => r.id),
      6,
    ),
  }
}
