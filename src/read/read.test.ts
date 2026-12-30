import { describe, expect, it } from "vitest"
import ours from "@/data/filings.json?raw"
import { financialYearOf, readDay, readFinancialYear } from "./day"
import type { Accounts } from "./filing"
import { read } from "./read"

const accounts = {
  id: "S1",
  form: "Accounts",
  filed: "2019-10-29",
  financial_year: "2018-19",
  unit: "lakhs",
  revenue: 214.7,
  profit: 18.2,
}
const fileOf = (...filings: unknown[]) => JSON.stringify({ company: "Test Company", filings })
const readOne = (changes: object) => {
  const file = read(fileOf({ ...accounts, id: "good" }, { ...accounts, ...changes }))
  if (!file.ok) throw new Error("the file should be readable")
  return file
}

describe("the file we were given", () => {
  const file = read(ours)
  if (!file.ok) throw new Error("our own file must be readable")

  it("has 19 filings, and all of them can be read", () => {
    expect(file.company).toBe("Tarangini Packaging Private Limited")
    expect(file.filings).toHaveLength(19)
    expect(file.unread).toEqual([])
    expect(file.filings.filter((f) => f.kind === "other")).toEqual([])
  })

  it("puts rupees, lakhs and crores on one scale", () => {
    const byId = (id: string) => file.filings.find((f) => f.id === id) as Accounts
    expect(byId("S1014").revenue).toBe(18_40_000) // filed in rupees
    expect(byId("S1042").revenue).toBe(96_40_000) // filed as 96.4 lakhs
    expect(byId("S1204").revenue).toBe(6_38_00_000) // filed as 6.38 crores
  })

  it("keeps every filing exactly as it was written", () => {
    expect(file.filings.map((f) => f.raw)).toEqual(JSON.parse(ours).filings)
  })
})

describe("dates", () => {
  it("reads both ways the filings write a date", () => {
    expect(readDay("2019-10-29")).toEqual({ day: "2019-10-29", style: "year first", sure: true })
    expect(readDay("29/10/2019")).toEqual({ day: "2019-10-29", style: "day first", sure: true })
  })
  it("reads 05/06/2019 day first, and says it isn't sure", () => {
    expect(readDay("05/06/2019")).toEqual({ day: "2019-06-05", style: "day first", sure: false })
  })
  it("notices when only month first can be right", () => {
    expect(readDay("10/29/2019")).toEqual({ day: "2019-10-29", style: "month first", sure: true })
  })
  it.each(["2021-02-30", "2021-13-01", "31/11/2020", "0019-10-29", "9999-01-01", "last week", ""])(
    "refuses %j",
    (text) => {
      expect(readDay(text)).toBeNull()
    },
  )
  it("reads financial years, also across a century", () => {
    expect(readFinancialYear("2018-19")).toBe(2018)
    expect(readFinancialYear("FY 2018-2019")).toBe(2018)
    expect(readFinancialYear("1999-00")).toBe(1999)
    expect(readFinancialYear("1999-2000")).toBe(1999)
  })
  it.each(["2018-20", "2018", "18-19", "2018-18"])("refuses the year %j", (text) => {
    expect(readFinancialYear(text)).toBeNull()
  })
  it("starts a financial year on 1 April", () => {
    expect(financialYearOf("2020-03-31")).toBe(2019)
    expect(financialYearOf("2020-04-01")).toBe(2020)
  })
})

describe("files with nothing to tell", () => {
  it.each(["", "   \n", "{}", "[]", "null", '{"filings": []}'])("calls %j empty", (text) => {
    expect(read(text)).toEqual({ ok: false, problem: { kind: "empty" } })
  })
  it("says where a broken file breaks", () => {
    expect(read('{\n "filings": [\n  { "id": oops }\n ]\n}')).toEqual({
      ok: false,
      problem: { kind: "not json", line: 3, cutShort: false },
    })
  })
  it("notices a file that stops half way, wherever that is", () => {
    const whole = JSON.stringify({ filings: [accounts, accounts] }, null, 1)
    for (let length = 1; length < whole.length; length++)
      expect(read(whole.slice(0, length)), `cut after ${length} letters`).toMatchObject({
        ok: false,
        problem: { kind: "not json", cutShort: true },
      })
  })
  it("agrees with the browser about what is broken", () => {
    for (const text of ['{"a":1,}', "[1 2]", "{'a':1}", '{"a":1}}', "[01]", "[1.]", '{"a"}', "undefined"]) {
      expect(() => JSON.parse(text)).toThrow()
      expect(read(text), text).toMatchObject({ ok: false, problem: { kind: "not json", line: 1 } })
    }
  })
  it.each(['{"a": 1}', '"hello"', "42", '{"filings": "none"}'])("finds no list in %j", (text) => {
    expect(read(text)).toEqual({ ok: false, problem: { kind: "no list" } })
  })
  it("says so when not one filing can be read", () => {
    expect(read(fileOf({}, 7, null))).toMatchObject({ ok: false, problem: { kind: "all unread" } })
  })
  it("has a limit", () => {
    const file = read(fileOf(...Array.from({ length: 5001 }, () => accounts)))
    expect(file).toEqual({ ok: false, problem: { kind: "too many", count: 5001 } })
  })
})

describe("one bad filing among good ones", () => {
  it.each([
    [{ id: undefined }, "There is no filing number."],
    [{ filed: undefined }, "There is no filing date."],
    [{ filed: "2021-02-30" }, "“2021-02-30” isn’t a date on the calendar."],
    [{ financial_year: null }, "There is no financial year."],
    [{ financial_year: "2018-20" }, "“2018-20” isn’t a financial year."],
    [{ unit: undefined }, "There is no unit."],
    [{ unit: "millions" }, "The unit isn’t rupees, lakhs or crores."],
    [{ revenue: undefined }, "There is no revenue."],
    [{ revenue: "a lot" }, "The revenue isn’t a number."],
    [{ revenue: -5 }, "The revenue is below zero."],
    [{ profit: null }, "There is no profit."],
  ])("%j: %s", (changes, why) => {
    const file = readOne({ id: "bad", ...changes })
    expect(file.filings.map((f) => f.id)).toEqual(["good"])
    expect(file.unread.map((u) => u.why)).toEqual([why])
  })

  it("reads numbers written as text", () => {
    const [, second] = readOne({ unit: "rupees", revenue: "2,14,70,000", profit: "-18,000" })
      .filings as Accounts[]
    expect(second.revenue).toBe(2_14_70_000)
    expect(second.profit).toBe(-18_000)
  })

  it("keeps a form it doesn't know, without using it", () => {
    expect(readOne({ form: "Address change" }).filings[1]).toMatchObject({
      kind: "other",
      form: "Address change",
    })
  })
})
