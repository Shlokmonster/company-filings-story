/**
 * Makes the sample files in public/samples, so anyone can see what the page does with other filings.
 * Every company, name and figure in them is made up. Run it with: npm run samples
 */
import { writeFileSync } from "node:fs"

const save = (name, text) => writeFileSync(new URL(`../public/samples/${name}.json`, import.meta.url), text)
/** Filing numbers go up with the date, so the filings are sorted before they get one. */
const asJson = (company, filings) => {
  const sorted = filings.toSorted((a, b) => (a.filed < b.filed ? -1 : 1))
  const numbered = sorted.map((f, i) => ({ id: `S${1001 + i}`, ...f }))
  return JSON.stringify({ company, filings: numbered }, null, 2) + "\n"
}

const yearName = (y) => `${y}-${String((y + 1) % 100).padStart(2, "0")}`
const filing = (form, filed, fields) => ({ form, filed, ...fields })
const accounts = (y, unit, revenue, profit, more = {}) =>
  filing("Accounts", more.filed ?? `${y + 1}-10-${20 + (y % 10)}`, {
    financial_year: yearName(y),
    unit,
    revenue,
    profit,
    ...(more.note && { note: more.note }),
  })
const annualReturn = (y, shareholders) =>
  filing("Annual return", `${y + 1}-11-${15 + (y % 12)}`, { financial_year: yearName(y), shareholders })
const other = (form, filed, fields) => filing(form, filed, { financial_year: null, ...fields })

// ---------------------------------------------------------------- nothing at all, and half a file
save("empty", "")

// ---------------------------------------------------------------- another company, with a different story
const cafe = asJson("Neelam Coffee Works Private Limited", [
  other("Incorporation", "2017-04-03", { directors: ["Neelam Barua"], capital_inr: 500000 }),
  accounts(2017, "lakhs", 142.5, 11.2),
  annualReturn(2017, 1),
  accounts(2018, "lakhs", 268, 24.6),
  annualReturn(2018, 1),
  accounts(2019, "lakhs", 311.4, 19.8),
  annualReturn(2019, 1),
  other("Loan registered", "2020-07-14", { lender: "Sample Bank", amount_inr: 6000000 }),
  accounts(2020, "lakhs", 88.2, -41.7),
  annualReturn(2020, 1),
  accounts(2021, "lakhs", 204.9, -6.3, { filed: "2023-02-20" }),
  other("Share allotment", "2022-08-19", { shares: 4000, raised_inr: 12000000 }),
  other("Director joined", "2022-08-19", { name: "Imran Sheikh" }),
  annualReturn(2021, 1),
  accounts(2022, "crores", 4.06, 0.38),
  annualReturn(2022, 4),
  other("Loan repaid", "2024-02-06", { lender: "Sample Bank", amount_inr: 6000000 }),
  accounts(2023, "lakhs", 598.3, 71.5),
  annualReturn(2023, 4),
  accounts(2024, "lakhs", 655, 82.4),
  annualReturn(2024, 4),
])
save("another", cafe)
save("broken", cafe.slice(0, Math.round(cafe.length * 0.4)))

// ---------------------------------------------------------------- a messy file: four of these can't be read, and one has the wrong unit
save(
  "messy",
  asJson("Kaveri Tiles Private Limited", [
    other("Incorporation", "2016-06-20", {
      directors: ["Ritu Menon", "Sandeep Kulkarni"],
      capital_inr: 300000,
    }),
    accounts(2016, "lakhs", 64.2, 2.1),
    accounts(2017, "lakhs", 118.5, 7.7),
    annualReturn(2017, 2),
    accounts(2018, "lakhs", "not given", 9.4),
    accounts(2019, "lakhs", 171.3, 10.8),
    annualReturn(2019, 2),
    other("Loan registered", "2021-13-40", { lender: "Sample Bank", amount_inr: 2500000 }),
    accounts(2020, "thousands", 15210, -640),
    accounts(2020, "lakhs", 152.1, -6.4, { filed: "2022-03-09", note: "Revised" }),
    accounts(2021, "lakhs", 236.8, 15.2),
    filing(undefined, "2023-08-02", { name: "Ritu Menon" }),
    accounts(2022, "lakhs", 3.02, 0.21),
    accounts(2023, "lakhs", 388.4, 27.9),
    annualReturn(2023, 5),
  ]),
)

// ---------------------------------------------------------------- forty-five years, with very long names
const PEOPLE = [
  "Venkataramana Subrahmanyam Lakshminarayanan",
  "Padmavathi Krishnamurthy Iyengar",
  "Thirunavukkarasu Balasubramaniam Pillai",
  "Shakuntala Devi Raghunathan Deshpande",
  "Mohammed Abdul Rahman Siddiqui",
  "Annapoorna Venkateshwara Bhattacharyya",
]
const filings = [other("Incorporation", "1980-05-19", { directors: PEOPLE.slice(0, 4), capital_inr: 200000 })]
// good and bad times: how much sales change each year, repeated through the years
const TIMES = [1.31, 1.22, 1.08, 0.94, 1.27, 1.4, 1.12, 1.03, 0.81, 1.18, 1.25]
let sales = 9.4
for (let y = 1980; y <= 2024; y++) {
  const good = TIMES[y % TIMES.length]
  if (y > 1980) sales *= good
  const profit = sales * (good < 1 ? -0.06 : 0.04 + (y % 5) * 0.012)
  const lost = y >= 1993 && y <= 1995
  const unit = sales > 2500 ? "crores" : sales < 20 ? "rupees" : "lakhs"
  const inUnit = (lakhs) =>
    +(unit === "crores" ? lakhs / 100 : unit === "rupees" ? lakhs * 1e5 : lakhs).toFixed(2)
  if (y % 6 === 2) {
    filings.push(
      other("Loan registered", `${y}-07-08`, {
        lender: `Sample Bank, Branch ${y % 9}`,
        amount_inr: Math.round(sales * 12000),
      }),
    )
  }
  if (y % 9 === 4) {
    filings.push(
      other("Share allotment", `${y}-08-21`, { shares: 1000 + y, raised_inr: Math.round(sales * 9000) }),
    )
  }
  if (y % 7 === 3) {
    filings.push(other("Director left", `${y}-09-01`, { name: PEOPLE[y % 6] }))
    filings.push(other("Director joined", `${y}-09-01`, { name: PEOPLE[(y + 1) % 6] }))
  }
  if (lost) continue
  filings.push(accounts(y, unit, inUnit(sales), inUnit(profit)))
  if (y % 8 === 5)
    filings.push(
      accounts(y, unit, inUnit(sales * 1.02), inUnit(profit), { filed: `${y + 2}-01-12`, note: "Revised" }),
    )
  if (y % 5) filings.push(annualReturn(y, 4 + Math.floor((y - 1980) / 4)))
  // small loans and other papers, to make it a really long list
  for (let i = 0; i < 6; i++) {
    const day = `${y + 1}-12-${String(3 + i * 4).padStart(2, "0")}`
    filings.push(
      other("Notice of registered office", day, {
        name: `Unit ${i + 1}, Industrial Estate Phase ${y % 4} Extension`,
      }),
    )
  }
}
save(
  "long",
  asJson(
    "Shree Venkateshwara Lakshminarayana Agricultural Implements and Cold Storage Company Private Limited",
    filings,
  ),
)
console.log(`The long sample has ${filings.length} filings.`)
