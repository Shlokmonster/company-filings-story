import { EXTRA_TIME, type LateAccounts } from "@/check/rules/late-accounts"
import { daysBetween } from "@/read/day"
import type { Note } from "../story"
import { count, list, listSome, longDay, month, number, span, yearName } from "../words"

export function lateAccountsNote({ late, excused }: LateAccounts): Note {
  const names = late.map((l) => yearName(l.filing.year))
  const [{ filing, due }] = late
  const source = listSome(
    late.map((l) => l.filing.id),
    6,
  )
  if (excused) {
    const months = list([...new Set(late.map((l) => number(EXTRA_TIME[l.filing.year].months)))])
    return {
      title:
        late.length === 1
          ? `${names[0]} accounts came in ${month(filing.filed)}`
          : `${list(names)} accounts came later than usual`,
      says: list(late.map((l) => longDay(l.filing.filed))),
      use: "Not marked as late",
      why: `Accounts are normally due by 30 October. Because of Covid, the government gave companies ${months} extra months to hold their annual meeting, so this may well have been on time.`,
      source,
      page: names[0],
    }
  }
  const worst = late.reduce((a, b) =>
    daysBetween(a.due, a.filing.filed) >= daysBetween(b.due, b.filing.filed) ? a : b,
  )
  const delay = span(daysBetween(worst.due, worst.filing.filed))
  if (late.length === 1)
    return {
      title: `${names[0]} accounts came late`,
      says: longDay(filing.filed),
      use: "Marked as late",
      why: `They were due by ${longDay(due)}, a month after the last day for the annual meeting. They came ${delay} later.`,
      source,
      page: names[0],
    }
  return {
    title: `Accounts came late in ${count(late.length, "year")}`,
    says: listSome(names, 4),
    use: "Marked as late",
    why: `Accounts are normally due by 30 October. The longest delay was ${delay}, for ${yearName(worst.filing.year)}.`,
    source,
  }
}
