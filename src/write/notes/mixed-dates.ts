import type { MixedDates } from "@/check/rules/mixed-dates"
import type { Note } from "../story"
import { capital, listSome, longDay, month, number } from "../words"

export function mixedDatesNote({ usual, example, odd }: MixedDates): Note {
  const one = odd.length === 1
  const [first] = odd
  const [part] = first.dateStyle.split(" ")
  const rest = `The other filings write the ${usual.split(" ")[0]} first, like ${example.raw.filed}.`
  const [, a, b] = /^(\d+)\D(\d+)/.exec(String(first.raw.filed)) ?? []
  const [mean, other] = [
    `${+first.filed.slice(8)} ${month(first.filed)}`,
    first.dateStyle === "day first" ? a : b,
  ]
  const sure = first.dateSure
    ? `There is no month ${other}, so it can only mean ${mean}.`
    : `In India the day comes first, so we read it as ${mean}.`
  return {
    title: one
      ? "One date is written another way"
      : `${capital(number(odd.length))} dates are written another way`,
    says: listSome(
      odd.map((f) => String(f.raw.filed)),
      3,
    ),
    use: one ? longDay(first.filed) : "The same days, all written one way",
    why: `${rest} ${one ? `This one writes the ${part} first. ${sure}` : `These write the ${part} first.`}`,
    source: listSome([...new Set(odd.map((f) => f.id))], 6),
  }
}
