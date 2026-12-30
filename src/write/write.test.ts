import { describe, expect, it } from "vitest"
import ours from "@/data/filings.json?raw"
import { tell } from "@/tell"
import { accounts, annualReturn, fileOf, joined, left, loan, repaid, shares, start } from "@/testing/make"
import { writeProblem } from "./problem"
import { indian, list, listSome, money, shortName, span, yearName } from "./words"

const storyOf = (text: string) => {
  const told = tell(text)
  if (!told.ok) throw new Error(JSON.stringify(told.problem))
  return told.story
}
/** The sentences for each year of a made-up company. */
const texts = (...filings: unknown[]) => storyOf(fileOf(...filings)).pages.map((p) => p.text)

describe("words", () => {
  it("writes amounts the Indian way", () => {
    // the space inside an amount never breaks
    expect(money(45_000)).toBe("₹45,000")
    expect(money(18_40_000)).toBe("₹18.4\u00a0lakh")
    expect(money(-3_10_000)).toBe("₹3.1\u00a0lakh")
    expect(money(99_99_600)).toBe("₹1\u00a0crore") // not "₹100 lakh"
    expect(money(11_24_60_000)).toBe("₹11.25\u00a0crore")
    expect(money(1_25_000 * 1e7)).toBe("₹1,25,000\u00a0crore")
    expect(indian(1_20_00_000)).toBe("1,20,00,000")
  })
  it("writes lists, years and lengths of time", () => {
    expect([list(["a"]), list(["a", "b"]), list(["a", "b", "c"])]).toEqual(["a", "a and b", "a, b and c"])
    expect(listSome(["a", "b", "c", "d", "e"], 3)).toBe("a, b and three others")
    expect([yearName(2018), yearName(1999)]).toEqual(["2018-19", "1999-00"])
    expect([span(1), span(49), span(204), span(1461)]).toEqual([
      "one day",
      "seven weeks",
      "seven months",
      "four years",
    ])
  })
  it.each([
    ["Tarangini Packaging Private Limited", "Tarangini Packaging"],
    ["Asha Foods Pvt. Ltd.", "Asha Foods"],
    ["Ravi Traders (OPC) Private Limited", "Ravi Traders"],
    ["Mehta & Sons LLP", "Mehta & Sons"],
    ["Limited", "Limited"],
  ])("shortens %j to %j", (long, short) => expect(shortName(long)).toBe(short))
})

describe("our story", () => {
  const story = storyOf(ours)

  it("opens with the founders and the missing page", () => {
    expect(story.title).toBe("Tarangini Packaging, told from its filings")
    expect(story.hook).toBe("This one has a page missing.")
    expect(story.opening).toEqual({
      label: "11 July 2016",
      text: "Meera Joshi and Arvind Rao start Tarangini Packaging with ₹1\u00a0lakh.",
      founders: ["Meera Joshi", "Arvind Rao"],
    })
  })

  it("tells nine years", () => {
    const plain = (text: string) => text.replaceAll("\u00a0", " ")
    expect(
      story.pages.map((p) => plain(`${p.name}: ${p.amount.join(" ")}. ${p.result?.text}. ${p.text}`)),
    ).toEqual([
      "2016-17: ₹18.4 lakh. Loss ₹3.1 lakh. The ink is what the company sells: the wider it runs, the more it sold. In its first months it is only a thread.",
      "2017-18: ₹96.4 lakh. Profit ₹4.1 lakh. Five times wider in its first full year. The first line of gold appears too: gold is profit.",
      "2018-19: ₹2.15 crore. Profit ₹18.2 lakh. Sales more than double. The company issues 15,000 new shares and raises ₹45 lakh.",
      "2019-20: ₹1.98 crore. Loss ₹22.6 lakh. A ₹1.2 crore loan arrives in January. Sales slip 8%, and the gold turns red: the year ends in a loss.",
      "2020-21:  . undefined. No accounts for this year were in the papers, so we left it blank. We do know that on 2 December 2020 Arvind Rao left the board and Farah Khan joined.",
      "2021-22: ₹4.13 crore. Profit ₹29.8 lakh. The next page we have is twice as wide, and the gold is back. It was filed twice, so we use the second, revised version.",
      "2022-23: ₹6.38 crore. Profit ₹54 lakh. Sales grow by more than half. The company now has five shareholders, up from two.",
      "2023-24: ₹8.91 crore. Profit ₹77 lakh. Then, on paper, the company almost vanishes. The form says 8.91 lakhs. The year before was 638 lakhs.",
      "2024-25: ₹11.25 crore. Profit ₹1.02 crore. From a thread to the full width of the page. Profit passes ₹1 crore for the first time.",
    ])
  })

  it("lets the pen correct one word", () => {
    expect(story.pages[7].pen).toMatchObject({
      struck: "lakhs",
      written: "crores",
      text: "We think one wrong word was hiding ₹8.82\u00a0crore. Read as crores, the ink runs on.",
    })
    expect(story.pages.filter((p) => p.pen)).toHaveLength(1)
  })

  it("explains all eleven problems, and says which ones stay open", () => {
    expect(story.checks.title).toBe("Eleven places the green pen stopped")
    expect(story.checks.settled.map((n) => n.title)).toEqual([
      "2023-24 has the wrong unit",
      "2021-22 was filed twice",
      "One filing appears twice",
      "Amounts come in three units",
      "One date is written another way",
      "The first year is a short one",
    ])
    expect(story.checks.open.map((n) => n.title)).toEqual([
      "2020-21 has no accounts",
      "The loan was repaid before it began",
      "Six annual returns are not here",
      "2019-20 accounts came in January",
      "Two filing numbers are out of order",
    ])
  })

  it("lists all 19 filings, and marks the ones the pen touched", () => {
    expect(story.register).toHaveLength(19)
    expect(story.register.filter((e) => e.marked).map((e) => `${e.id}: ${e.use}`)).toEqual([
      "S1190: Date can’t be right",
      "S1081: Date read as 29 Oct 2019",
      "S1081: Copy, counted once",
      "S1129: Number and date disagree",
      "S1166: Replaced by S1171",
      "S1239: Read as crores",
    ])
  })
})

describe("other companies", () => {
  it("shrink, stand still and stop", () => {
    const [, ...rest] = texts(
      accounts(2015, 500),
      accounts(2016, 505),
      accounts(2017, 455),
      accounts(2018, 300),
      accounts(2019, 130),
      accounts(2020, 0, { profit: -2 }),
    )
    expect(rest).toEqual([
      "Sales stay about the same.",
      "Sales slip 10%.",
      "Sales fall 34%.",
      "Sales fall by more than half.",
      "Nothing was sold this year, and the gold turns red: the year ends in a loss.",
    ])
  })
  it("begin big, with gold or red from the first page", () => {
    const first = (profit: number) => texts(accounts(2018, 400, { profit }), accounts(2019, 450))[0]
    expect(first(20)).toMatch(/The gold inside it is profit\.$/)
    expect(first(-20)).toMatch(/The red inside it is a loss\.$/)
  })
  it("lose several pages in a row", () => {
    const story = storyOf(fileOf(accounts(2010, 100), joined("2012-05-01", "Ravi"), accounts(2014, 150)))
    expect(story.hook).toBe("This one has three pages missing.")
    expect(story.pages[1]).toMatchObject({
      name: "2011-12 to 2013-14",
      headline: "Three pages are missing.",
      text: "No accounts for 2011-12 to 2013-14 were in the papers, so we left them blank. We do know that on 1 May 2012 Ravi joined the board.",
    })
    expect(story.pages[2].text).toBe("The next page we have is wider: sales are up 50% since 2010-11.")
  })
  it("have loans, shares and people coming and going", () => {
    const [, second] = texts(
      accounts(2018, 400),
      loan("2019-05-01", 500000),
      repaid("2020-02-01", 500000),
      left("2019-06-01", "Asha"),
      accounts(2019, 800),
      accounts(2020, 800),
    )
    expect(second).toBe(
      "A ₹5\u00a0lakh loan arrives in May. Sales double. The ₹5\u00a0lakh loan is paid back in February.",
    )
  })
  it("had a unit that was too big", () => {
    const story = storyOf(
      fileOf(accounts(2013, 355), accounts(2014, 410, { unit: "crores" }), accounts(2015, 470)),
    )
    expect(story.pages[1].text).toBe(
      "Then, on paper, the company grows beyond belief. The form says 410\u00a0crores. The year before was 3.55\u00a0crores.",
    )
    expect(story.pages[1].pen).toMatchObject({ struck: "crores", written: "lakhs" })
  })
  it("have no beginning in the papers", () => {
    expect(storyOf(fileOf(accounts(2018, 400), accounts(2019, 450))).opening).toEqual({
      label: "2018-19",
      text: "The papers of Test Company begin here.",
      founders: [],
    })
  })
  it("can be in perfect order", () => {
    const first = start("2018-04-02")
    const years = [2018, 2019].flatMap((y) => [accounts(y, 100 + y - 2018), annualReturn(y)])
    const { checks, hook } = storyOf(fileOf(first, ...years))
    expect(checks).toMatchObject({ title: "The green pen found nothing to mark", settled: [], open: [] })
    expect(hook).toBe("This one belongs to Test Company.")
  })
})

describe("files without a story", () => {
  const trouble = (text: string) => {
    const told = tell(text)
    if (told.ok) throw new Error("this file should have no story")
    return writeProblem(told.problem)
  }
  it.each([
    ["nothing at all", "", "This book is empty."],
    ["an empty list", fileOf(), "This book is empty."],
    ["half a file", fileOf(accounts(2018, 1)).slice(0, 90), "This book stops half way."],
    ["something else", "id,form\nS1,Accounts", "We can’t read this book."],
    ["no list", '{"company":"Test"}', "This isn’t a book of filings."],
    ["only nonsense", '{"filings":[1,2]}', "We can’t read these pages."],
    ["no accounts", fileOf(start("2019-06-01")), "This book has no figures."],
  ])("%s", (_, text, title) => {
    const said = trouble(text)
    expect(said.title).toBe(title)
    expect(said.text).toMatch(/^[A-Z].+\.$/)
  })
  it("says what is wrong with each entry", () => {
    expect(trouble('{"filings":[1,{"form":"Accounts"}]}').details).toEqual([
      "Entry 1: This isn’t a filing.",
      "Entry 2: There is no filing number.",
    ])
  })
})

describe("400 random companies", () => {
  /** A dice that rolls the same numbers every time, so a failure can be found again. */
  const dice = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  const invent = (seed: number) => {
    const roll = dice(seed)
    const pick = <T>(items: T[]) => items[Math.floor(roll() * items.length)]
    const day = (y: number) => `${y}-${pick(["04", "07", "11"])}-${pick(["01", "15", "28"])}`
    const filings: unknown[] =
      roll() < 0.7 ? [start(day(2005), ["Asha", "Ravi", "Meera", "Karan"].slice(pick([0, 2, 3])))] : []
    let sales = 1 + roll() * 300
    for (let y = 2005; y < 2006 + roll() * 18; y++) {
      sales *= pick([0.2, 0.7, 0.98, 1, 1.3, 2, 4])
      const unit = pick(["rupees", "lakhs", "lakhs", "crores"])
      if (roll() < 0.85) filings.push(accounts(y, sales, { unit, profit: (roll() - 0.4) * sales }))
      if (roll() < 0.1)
        filings.push(
          accounts(y, sales * 1.1, { filed: `${y + 2}-02-01`, note: pick(["Revised", undefined]) }),
        )
      if (roll() < 0.5) filings.push(annualReturn(y, pick([1, 2, 7, 200])))
      if (roll() < 0.2) filings.push(loan(day(y), 5e5), repaid(day(y + pick([-1, 0, 2])), pick([5e5, 7e5])))
      if (roll() < 0.2)
        filings.push(shares(day(y), 1000, 9e6), joined(day(y), "Farah"), left(day(y), "Karan"))
      if (roll() < 0.1)
        filings.push({ id: "T0", form: pick(["Accounts", "Poem"]), filed: pick(["12/08/2015", "soon"]) })
      if (roll() < 0.1) filings.push(filings.at(-1))
    }
    return fileOf(...filings)
  }

  it("all get a story in whole sentences", () => {
    for (let seed = 1; seed <= 400; seed++) {
      const told = tell(invent(seed))
      if (!told.ok) {
        expect(told.problem.kind, `company ${seed}`).toMatch(/no accounts|all unread|empty/)
        continue
      }
      const { pages, checks, opening, hook } = told.story
      const notes = [...checks.settled, ...checks.open]
      const sentences = [
        opening.text,
        hook,
        checks.intro,
        ...pages.map((p) => p.text),
        ...notes.map((n) => n.why),
      ]
      const labels = [checks.title, ...notes.flatMap((n) => [n.title, n.says, n.use, n.source])]
      for (const text of [...sentences, ...labels]) {
        expect(text, `company ${seed}`).not.toMatch(/undefined|null|NaN|Infinity|\[object| {2}|\.\.|, ,/)
        expect(text, `company ${seed}`).toMatch(/^[A-Z₹0-9]/)
      }
      for (const text of sentences) expect(text, `company ${seed}`).toMatch(/\.$/)
      for (const note of notes) if (note.page) expect(pages.map((p) => p.id)).toContain(note.page)
    }
  })
})
