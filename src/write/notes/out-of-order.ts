import type { OutOfOrder } from "@/check/rules/out-of-order"
import type { Note } from "../story"
import { capital, count, listSome, longDay } from "../words"

export function outOfOrderNote({ filings }: OutOfOrder): Note {
  const [{ filing, before, after }] = filings
  const next = after && filing.filed > after.filed
  const other = next ? after : before
  const example = other
    ? ` ${filing.id} is dated ${longDay(filing.filed)}, but ${other.id}, the number ${next ? "after" : "before"} it, is dated ${longDay(other.filed)}.`
    : ""
  const one = filings.length === 1
  return {
    title: one
      ? "One filing number is out of order"
      : `${capital(count(filings.length, "filing number"))} are out of order`,
    says: listSome(
      filings.map((f) => f.filing.id),
      4,
    ),
    use: "Sorted by date, not by number",
    why: `Filing numbers normally go up with the date.${example} Either the number or the date could be wrong. No amount depends on it.`,
    source: listSome(
      filings.map((f) => f.filing.id),
      6,
    ),
  }
}
