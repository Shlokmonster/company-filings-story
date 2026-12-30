import { UNITS, type Filing, type Unit } from "@/read/filing"
import { accountsInUse } from "../accounts"

export interface MixedUnits {
  rule: "mixed units"
  /** The years that use each unit. The unit used most comes last. */
  units: { unit: Unit; years: number[] }[]
}

/** Notices that some years are in rupees, some in lakhs and some in crores. */
export function mixedUnits(filings: Filing[]): MixedUnits[] {
  const accounts = accountsInUse(filings)
  const units = UNITS.map((unit) => ({
    unit,
    years: accounts.filter((f) => f.unit === unit).map((f) => f.year),
  }))
    .filter((u) => u.years.length)
    .sort((a, b) => a.years.length - b.years.length)
  return units.length > 1 ? [{ rule: "mixed units", units }] : []
}
