import { describe, expect, it } from "vitest"
import { check } from "@/check/check"
import ours from "@/data/filings.json?raw"
import type { Filing } from "@/read/filing"
import { read } from "@/read/read"
import { accounts, annualReturn, filingsOf, joined, loan, start } from "@/testing/make"
import { clean } from "./clean"

const cleaned = (filings: Filing[]) => clean("Test", filings, check(filings))
/** Rupees to lakhs, which are easier to compare with the filings. */
const lakhs = (rupees: number | undefined) => (rupees === undefined ? null : rupees / 1e5)

describe("the file we were given", () => {
  const file = read(ours)
  if (!file.ok) throw new Error("our own file must be readable")
  const company = clean(file.company, file.filings, check(file.filings))

  it("becomes nine years, with one of them empty", () => {
    const rows = company.years.map((y) => [y.start, lakhs(y.figures?.revenue), lakhs(y.figures?.profit)])
    expect(rows).toEqual([
      [2016, 18.4, -3.1],
      [2017, 96.4, 4.1],
      [2018, 214.7, 18.2],
      [2019, 198.3, -22.6],
      [2020, null, null],
      [2021, 412.9, 29.8],
      [2022, 638, 54],
      [2023, 891, 77],
      [2024, 1124.6, 102.3],
    ])
  })
  it("remembers what the paper said for 2023-24", () => {
    const changed = company.years.filter((y) => y.asFiled)
    expect(changed.map((y) => [y.start, lakhs(y.asFiled!.revenue), lakhs(y.asFiled!.profit)])).toEqual([
      [2023, 8.91, 0.77],
    ])
  })
  it("knows what else happened each year", () => {
    const events = company.years.map((y) => y.events.map((e) => e.id).join(" "))
    expect(events).toEqual(["S1015", "S1043", "S1077", "S1190 S1102", "S1130 S1131", "", "S1205", "", ""])
  })
})

describe("nothing is changed silently", () => {
  it("every figure is the filed one, unless a finding explains it", () => {
    const filings = filingsOf(
      start("2014-05-01"),
      accounts(2014, 300),
      accounts(2015, 4),
      accounts(2016, 420),
      accounts(2018, 500, { unit: "lakhs" }),
      accounts(2018, 510, { filed: "2020-01-05" }),
      accounts(2019, 6.2, { unit: "crores" }),
    )
    const findings = check(filings)
    for (const year of clean("Test", filings, findings).years) {
      if (!year.accounts) {
        expect(findings.some((f) => f.rule === "missing years" && f.years.includes(year.start))).toBe(true)
        continue
      }
      const { revenue, profit } = year.accounts
      const reason = findings.find((f) => f.rule === "wrong unit" && f.filing === year.accounts)
      if (reason) expect(year.asFiled).toEqual({ revenue, profit })
      else expect(year.figures).toEqual({ revenue, profit })
    }
  })
  it("a year we only doubt keeps its filed figure", () => {
    const { years } = cleaned(filingsOf(accounts(2015, 300), accounts(2016, 400), accounts(2017, 5)))
    expect(years[2]).toMatchObject({ figures: { revenue: 5_00_000 }, asFiled: null })
  })
})

it("counts a copied event once, and puts events in the year they happened", () => {
  const twice = loan("2016-03-31", 500000)
  const { years } = cleaned(
    filingsOf(
      accounts(2015, 50),
      accounts(2016, 60),
      twice,
      twice,
      joined("2016-04-01", "Ravi"),
      annualReturn(2015),
    ),
  )
  expect(years.map((y) => y.events.map((e) => e.kind))).toEqual([["loan", "return"], ["joined"]])
})
