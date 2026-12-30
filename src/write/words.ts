import type { Day } from "@/read/day"
import type { Unread } from "@/read/filing"

/* Small helpers that turn numbers, dates and lists into plain Indian English. */

const LAKH = 1e5
const CRORE = 1e7
export const twoPlaces = (n: number) => Math.round(n * 100) / 100

/** 1000000 becomes "10,00,000". */
export const indian = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 0 })

/** An amount as a reader would say it, in two parts: "₹2.15" and "crore". The sign is left out. */
export function moneyParts(rupees: number): [amount: string, unit: string] {
  const n = Math.abs(rupees)
  if (n < LAKH) return [`₹${indian(n)}`, ""]
  if (twoPlaces(n / LAKH) < 100) return [`₹${twoPlaces(n / LAKH)}`, "lakh"]
  const crore = n / CRORE
  return [`₹${crore < 1000 ? twoPlaces(crore) : indian(crore)}`, "crore"]
}
/** The space can't break, so a number never loses its unit at the end of a line. */
export const money = (rupees: number) => moneyParts(rupees).filter(Boolean).join("\u00a0")

const NUMBERS = "no one two three four five six seven eight nine ten eleven twelve".split(" ")
export const number = (n: number) => NUMBERS[n] ?? indian(n)
/** count(5, "shareholder") is "five shareholders". */
export const count = (n: number, thing: string, things = `${thing}s`) =>
  `${number(n)} ${n === 1 ? thing : things}`

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "a", "a and b", "a, b and c". */
export const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`

/** Names the first few and counts the rest: "a, b and four others". */
export const listSome = (items: string[], most: number) =>
  items.length <= most
    ? list(items)
    : `${items.slice(0, most - 1).join(", ")} and ${count(items.length - most + 1, "other")}`

/** The numbers of these filings, each named once: "S1102 and S1190". */
export const ids = (filings: { id: string }[]) => list([...new Set(filings.map((f) => f.id))])
/** A filing without a number is named by its place in the file. */
export const nameOf = (f: Unread) => f.id ?? `Entry ${f.at + 1}`

/** 2018 becomes "2018-19". */
export const yearName = (start: number) => `${start}-${String((start + 1) % 100).padStart(2, "0")}`
export const yearSpan = (years: number[]) =>
  years.length > 1 ? `${yearName(years[0])} to ${yearName(years.at(-1)!)}` : yearName(years[0])

const MONTHS = "January February March April May June July August September October November December".split(
  " ",
)
export const month = (day: Day) => MONTHS[+day.slice(5, 7) - 1]
/** "30 June 2019" */
export const longDay = (day: Day) => `${+day.slice(8)} ${month(day)} ${day.slice(0, 4)}`
/** "30 Jun 2019" */
export const shortDay = (day: Day) => `${+day.slice(8)} ${month(day).slice(0, 3)} ${day.slice(0, 4)}`

/** A number of days as a person would say it: "seven weeks". */
export function span(days: number): string {
  if (days < 14) return count(days, "day")
  if (days < 70) return count(Math.round(days / 7), "week")
  if (days < 700) return count(Math.round(days / 30.44), "month")
  return count(Math.round(days / 365.25), "year")
}

/** "Tarangini Packaging Private Limited" is just "Tarangini Packaging" to the people who work there. */
export const shortName = (name: string) =>
  name.replace(/[\s,]+(\(OPC\)\s*)?((private|pvt\.?|\(p\))\s*)?(limited|ltd\.?|llp)\s*$/i, "").trim() || name
