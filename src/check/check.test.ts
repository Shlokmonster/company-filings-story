import { describe, expect, it } from "vitest"
import ours from "@/data/filings.json?raw"
import { read } from "@/read/read"
import { accounts, annualReturn, fileOf, filingsOf, loan, repaid, start } from "@/testing/make"
import { check, type Finding } from "./check"

type RuleName = Finding["rule"]
/** What one rule found in these filings. */
const found = <R extends RuleName>(rule: R, ...filings: unknown[]) =>
  check(filingsOf(...filings)).filter((f): f is Extract<Finding, { rule: R }> => f.rule === rule)

describe("the file we were given", () => {
  const file = read(ours)
  if (!file.ok) throw new Error("our own file must be readable")
  const findings = check(file.filings)
  const the = <R extends RuleName>(rule: R) => {
    const all = findings.filter((f): f is Extract<Finding, { rule: R }> => f.rule === rule)
    expect(all, `findings about ${rule}`).toHaveLength(1)
    return all[0]
  }

  it("has eleven problems, one for each rule", () => {
    expect(findings.map((f) => f.rule)).toEqual([
      "wrong unit",
      "filed again",
      "copies",
      "mixed units",
      "mixed dates",
      "short year",
      "missing years",
      "loan date",
      "missing returns",
      "late accounts",
      "out of order",
    ])
  })
  it("S1239 says lakhs and means crores", () => {
    const f = the("wrong unit")
    expect([f.filing.id, f.filing.unit, f.unit]).toEqual(["S1239", "lakhs", "crores"])
    expect([f.before.id, f.after?.id]).toEqual(["S1204", "S1266"])
  })
  it("2021-22 was filed again: S1171 replaces S1166", () => {
    const f = the("filed again")
    expect([f.year, f.older.map((o) => o.id), f.used.id, f.marked]).toEqual([2021, ["S1166"], "S1171", true])
  })
  it("S1081 is listed twice, with its date written in two ways", () => {
    const f = the("copies")
    expect([f.kept, ...f.copies].map((c) => c.raw.filed)).toEqual(["29/10/2019", "2019-10-29"])
    expect(the("mixed dates")).toMatchObject({ usual: "year first", odd: [{ id: "S1081", at: 6 }] })
  })
  it("uses three units", () => {
    expect(the("mixed units").units.map((u) => [u.unit, u.years.length])).toEqual([
      ["rupees", 1],
      ["crores", 1],
      ["lakhs", 6],
    ])
  })
  it("began on 11 July 2016, so its first year has 264 days", () => {
    expect(the("short year")).toMatchObject({ days: 264, start: { id: "S1001" }, accounts: { id: "S1014" } })
  })
  it("has no accounts for 2020-21", () => {
    const f = the("missing years")
    expect([f.years, f.before?.id, f.after.id]).toEqual([[2020], "S1129", "S1166"])
  })
  it("has a loan that was repaid before it began, probably in June 2023", () => {
    const f = the("loan date")
    expect([f.repaid.id, f.loan?.id, f.likely]).toEqual(["S1190", "S1102", "2023-06-30"])
    expect(f.between?.map((b) => b.id)).toEqual(["S1171", "S1204"])
  })
  it("has annual returns for only three of its nine years", () => {
    const f = the("missing returns")
    expect(f.missing).toEqual([2018, 2019, 2020, 2021, 2023, 2024])
    expect(f.have.map((h) => h.id)).toEqual(["S1015", "S1043", "S1205"])
  })
  it("sent its 2019-20 accounts in January, inside the extra time for Covid", () => {
    const f = the("late accounts")
    expect(f.excused).toBe(true)
    expect(f.late.map((l) => [l.filing.id, l.due])).toEqual([["S1129", "2020-10-30"]])
  })
  it("has two filings whose dates don't fit their numbers", () => {
    expect(the("out of order").filings.map((o) => [o.before?.id, o.filing.id, o.after?.id])).toEqual([
      ["S1102", "S1129", "S1130"],
      ["S1171", "S1190", "S1204"],
    ])
  })
})

it("says nothing about a tidy company", () => {
  const years = [2018, 2019, 2020, 2021]
  const tidy = filingsOf(
    start("2018-04-02"),
    ...years.flatMap((y) => [accounts(y, 100 + y - 2018), annualReturn(y)]),
  )
  expect(check(tidy)).toEqual([])
})

describe("wrong unit", () => {
  const years = (...revenue: number[]) => revenue.map((r, i) => accounts(2015 + i, r))
  it("sees a year that is a hundred times too small", () => {
    expect(found("wrong unit", ...years(400, 5, 600))).toMatchObject([
      { unit: "crores", filing: { year: 2016 } },
    ])
  })
  it("sees a year that is a hundred times too big", () => {
    const wrong = accounts(2016, 500, { unit: "crores" })
    expect(found("wrong unit", accounts(2015, 400), wrong, accounts(2017, 600))).toMatchObject([
      { unit: "lakhs" },
    ])
  })
  it("sees rupees where lakhs were meant", () => {
    const wrong = accounts(2016, 500, { unit: "rupees" })
    expect(found("wrong unit", accounts(2015, 400), wrong, accounts(2017, 600))).toMatchObject([
      { unit: "lakhs" },
    ])
  })
  it("looks past a missing year", () => {
    const list = [accounts(2015, 400), accounts(2017, 5), accounts(2020, 600)]
    expect(found("wrong unit", ...list)).toHaveLength(1)
  })
  it("doesn't blame the good years next to the wrong one", () => {
    expect(found("wrong unit", ...years(300, 400, 5, 600, 700)).map((f) => f.filing.year)).toEqual([2017])
  })
  it("only warns when the last year collapses, because nothing comes after it", () => {
    expect(found("wrong unit", ...years(300, 400, 5))).toMatchObject([{ after: null, unit: "crores" }])
  })
  it.each([
    ["steady growth", [5, 40, 200, 600]],
    ["one terrible year", [100, 8, 95]],
    ["a tiny first year", [0.5, 60, 90]],
    ["a company that really shrinks", [600, 300, 20, 9]],
    ["a year with no sales", [100, 0, 100]],
  ])("leaves %s alone", (_, revenue) => {
    expect(found("wrong unit", ...years(...revenue))).toEqual([])
  })
})

describe("filed again", () => {
  it("uses the version filed last, wherever it stands in the file", () => {
    const late = accounts(2020, 90, { filed: "2022-02-01" })
    const early = accounts(2020, 80, { filed: "2021-10-01" })
    expect(found("filed again", late, early)).toMatchObject([
      { used: { revenue: 90_00_000 }, older: [{ revenue: 80_00_000 }], marked: false },
    ])
  })
})

describe("copies", () => {
  const paper = accounts(2020, 80)
  it("counts the same paper once, even with another number", () => {
    expect(found("copies", paper, { ...paper, id: "T9" }, paper)).toMatchObject([
      { copies: [{ id: "T9" }, {}] },
    ])
  })
  it("doesn't call two loans for the same amount copies", () => {
    expect(found("copies", loan("2020-05-01", 500000), loan("2021-05-01", 500000))).toEqual([])
  })
})

describe("missing years", () => {
  const years = (...list: unknown[]) => found("missing years", ...list).map((f) => f.years)
  it("gives one finding for each run of years", () => {
    expect(years(...[2010, 2013, 2014, 2016].map((y) => accounts(y, 50)))).toEqual([[2011, 2012], [2015]])
  })
  it("knows which accounts are in the file but can't be read", () => {
    const broken = accounts(2011, 50, { unit: "thousands" })
    const file = read(fileOf(accounts(2010, 50), broken, accounts(2013, 50), accounts(2015, 50)))
    if (!file.ok) throw new Error(file.problem.kind)
    const gaps = check(file.filings, file.unread).filter((f) => f.rule === "missing years")
    expect(gaps.map((g) => [g.years, g.unread.map((u) => u.id)])).toEqual([
      [[2011, 2012], [broken.id]],
      [[2014], []],
    ])
  })
  it("starts counting when the company begins", () => {
    expect(years(start("2014-06-01"), accounts(2016, 50))).toEqual([[2014, 2015]])
  })
  it("lets a company that begins in February add those weeks to its first full year", () => {
    expect(years(start("2015-02-10"), accounts(2015, 50))).toEqual([])
  })
})

describe("loan dates", () => {
  it("is quiet about a loan that was repaid later", () => {
    expect(found("loan date", loan("2019-01-01", 900000), repaid("2021-01-01", 900000))).toEqual([])
  })
  it("sees a repayment of a loan nobody registered", () => {
    expect(found("loan date", repaid("2021-01-01", 900000))).toMatchObject([{ loan: null, likely: null }])
  })
  it("matches two equal loans to their own repayments", () => {
    const list = [
      loan("2015-01-01", 900000),
      repaid("2016-01-01", 900000),
      loan("2018-01-01", 900000),
      repaid("2017-01-01", 900000),
    ]
    expect(found("loan date", ...list)).toMatchObject([
      { loan: { filed: "2018-01-01" }, repaid: { filed: "2017-01-01" } },
    ])
  })
})

describe("late accounts", () => {
  const late = (...list: unknown[]) =>
    found("late accounts", ...list).flatMap((f) => f.late.map((l) => [l.filing.year, l.due, f.excused]))
  it("is due on 30 October", () => {
    expect(late(accounts(2017, 50, { filed: "2018-10-30" }))).toEqual([])
    expect(late(accounts(2017, 50, { filed: "2018-10-31" }))).toEqual([[2017, "2018-10-30", false]])
  })
  it("gives a new company until 30 January for its first accounts", () => {
    expect(late(start("2017-04-01"), accounts(2017, 50, { filed: "2019-01-30" }))).toEqual([])
  })
  it("knows about the extra time during Covid, and where it ended", () => {
    expect(late(accounts(2020, 50, { filed: "2021-12-30" }))).toEqual([[2020, "2021-10-30", true]])
    expect(late(accounts(2020, 50, { filed: "2021-12-31" }))).toEqual([[2020, "2021-10-30", false]])
  })
  it("doesn't count a revised version as late", () => {
    expect(late(accounts(2017, 50), accounts(2017, 60, { filed: "2019-03-01" }))).toEqual([])
  })
})

describe("out of order", () => {
  it("is quiet when the numbers follow no order at all", () => {
    const days = ["2019-05-01", "2012-05-01", "2017-05-01", "2011-05-01", "2018-05-01", "2010-05-01"]
    expect(found("out of order", ...days.map((d, i) => loan(d, 1000 + i)))).toEqual([])
  })
})

it("reports the filings that couldn't be read", () => {
  const unread = { at: 3, id: "S9", form: null, accountsFor: null, why: "There is no form name.", raw: {} }
  expect(check([], [unread])).toEqual([{ rule: "unreadable", filings: [unread] }])
})
