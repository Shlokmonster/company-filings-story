/** A day written as 2019-10-29. Sorting the text also sorts the days. */
export type Day = string
export type DayStyle = "year first" | "day first" | "month first"

export interface ReadDay {
  day: Day
  style: DayStyle
  /** False when 05/06/2019 could be 5 June or 6 May. We then read it day first, as India writes it. */
  sure: boolean
}

/** The page tells stories of companies, so a year outside this range is a typing mistake. */
const FIRST_YEAR = 1850
const LAST_YEAR = 2100

/** Turns numbers into a day, or into nothing if the calendar has no such day (31 February). */
function realDay(year: number, month: number, day: number): Day | null {
  if (year < FIRST_YEAR || year > LAST_YEAR) return null
  const t = new Date(Date.UTC(year, month - 1, day))
  const exists = t.getUTCMonth() === month - 1 && t.getUTCDate() === day
  return exists ? t.toISOString().slice(0, 10) : null
}

/** Reads 2019-10-29, 29/10/2019, 29-10-2019 and 29.10.2019. */
export function readDay(text: string): ReadDay | null {
  const yearFirst = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(T.*)?$/.exec(text.trim())
  if (yearFirst) {
    const day = realDay(+yearFirst[1], +yearFirst[2], +yearFirst[3])
    return day ? { day, style: "year first", sure: true } : null
  }
  const yearLast = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim())
  if (!yearLast) return null
  const [a, b, year] = [+yearLast[1], +yearLast[2], +yearLast[3]]
  const dayFirst = realDay(year, b, a)
  const monthFirst = realDay(year, a, b)
  if (dayFirst) return { day: dayFirst, style: "day first", sure: !monthFirst || a === b }
  return monthFirst ? { day: monthFirst, style: "month first", sure: true } : null
}

/** Reads "2018-19", "2018-2019" and "FY 2018-19". Gives the year it starts in: 2018. */
export function readFinancialYear(text: string): number | null {
  const m = /^(?:FY\s*)?(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/i.exec(text.trim())
  if (!m) return null
  const start = +m[1]
  const end = m[2].length === 2 ? Math.floor(start / 100) * 100 + +m[2] : +m[2]
  // 1999-00 ends in 2000, not in 1900
  const next = m[2] === "00" && start % 100 === 99 ? start + 1 : end
  return next === start + 1 && start >= FIRST_YEAR && start < LAST_YEAR ? start : null
}

/** An Indian financial year runs from 1 April to 31 March. */
export const financialYearOf = (day: Day) => +day.slice(0, 4) - (day.slice(5) < "04-01" ? 1 : 0)
export const lastDayOf = (financialYear: number): Day => `${financialYear + 1}-03-31`

export const daysBetween = (from: Day, to: Day) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
