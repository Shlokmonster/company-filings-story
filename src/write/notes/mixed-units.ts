import type { MixedUnits } from "@/check/rules/mixed-units"
import { UNITS } from "@/read/filing"
import type { Note } from "../story"
import { capital, count, list, number, yearName } from "../words"

export function mixedUnitsNote({ units }: MixedUnits): Note {
  const parts = units.map(({ unit, years }, i) => {
    if (i === units.length - 1) return `the rest are in ${unit}`
    return years.length === 1
      ? `${yearName(years[0])} is in ${unit}`
      : `${count(years.length, "year")} are in ${unit}`
  })
  const names = UNITS.filter((unit) => units.some((u) => u.unit === unit))
  return {
    title: `Amounts come in ${number(units.length)} units`,
    says: capital(list(names)),
    use: "One scale",
    why: `${capital(list(parts))}. We converted everything before comparing years.`,
    source: "All accounts",
  }
}
