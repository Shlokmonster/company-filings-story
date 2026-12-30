import { useMemo, useRef, useState } from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import type { Entry } from "@/write/story"
import { lenis } from "./go"
import "./register.css"

const FILTERS: [name: string, test: (e: Entry) => boolean][] = [
  ["All", () => true],
  ["Accounts", (e) => e.group === "accounts"],
  ["Annual returns", (e) => e.group === "returns"],
  ["Shares and loans", (e) => e.group === "money"],
  ["Company and directors", (e) => e.group === "people"],
  ["Marked by the pen", (e) => e.marked],
]
/** A long list is shown in parts, so a slow phone doesn't have to draw thousands of lines at once. */
const PART = 100

/** Every filing in the file, exactly as it was written, and what this page made of it. */
export function Register({ entries }: { entries: Entry[] }) {
  const [filter, setFilter] = useState("All")
  const [search, setSearch] = useState("")
  const [most, setMost] = useState(PART)
  const [open, setOpen] = useState<Entry | null>(null)
  const lastOpen = useRef(0)

  const found = useMemo(() => {
    const test = FILTERS.find(([name]) => name === filter)![1]
    const words = search.trim().toLowerCase()
    return entries.filter((e) => test(e) && (!words || searchable(e).includes(words)))
  }, [entries, filter, search])

  const show = (entry: Entry | null) => {
    if (entry) lastOpen.current = entry.at
    setOpen(entry)
    // the page behind an open filing stays where it is
    if (entry) lenis?.stop()
    else lenis?.start()
  }
  const showAll = () => {
    setSearch("")
    setFilter("All")
  }

  return (
    <section id="filings" className="register">
      <h2 className="display">
        {entries.length === 1 ? "The only filing" : `All ${entries.length} filings`}
      </h2>
      <p className="intro">
        Every figure on this page comes from one of these. Open any filing to read exactly what was written.
      </p>
      <div className="tools">
        <div role="group" aria-label="Type of filing" className="filters">
          {FILTERS.map(([name, test]) => {
            const count = entries.filter(test).length
            return (
              count > 0 && (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filter === name}
                  onClick={() => setFilter(name)}
                >
                  {name} <span>{count}</span>
                </button>
              )
            )
          })}
        </div>
        <label className="search">
          <span className="sr-only">Search the filings</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search, such as loan or 2021"
            maxLength={80}
          />
        </label>
      </div>
      <table>
        <thead>
          <tr>
            {["Filing", "Filed", "Form", "Year", "What it says", "How we use it"].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {found.slice(0, most).map((e) => (
            <tr key={e.at} onClick={() => show(e)}>
              <td className="c-id">
                <button id={`filing-${e.at}`} type="button" className="quiet">
                  {e.id}
                </button>
              </td>
              <td className="c-date">{e.filed}</td>
              <td className="c-form">{e.form}</td>
              <td className="c-year">{e.year}</td>
              <td className="c-says">{e.says}</td>
              <td className={e.marked ? "c-use pen" : "c-use"}>{e.use}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {found.length > most && (
        <button type="button" className="quiet more" onClick={() => setMost(most + PART)}>
          Show {Math.min(PART, found.length - most)} more
        </button>
      )}
      <p className="none" role="status">
        {!found.length && (
          <>
            No filing matches “{search}”.{" "}
            <button type="button" className="quiet" onClick={showAll}>
              Show all {entries.length}
            </button>
          </>
        )}
      </p>
      <Sheet open={open !== null} onOpenChange={(isOpen) => !isOpen && show(null)}>
        <SheetContent
          data-lenis-prevent
          className="slip w-full gap-0 overflow-y-auto border-0 p-0 sm:max-w-[500px]"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById(`filing-${lastOpen.current}`)?.focus({ preventScroll: true })
          }}
        >
          {open && <Slip entry={open} />}
        </SheetContent>
      </Sheet>
    </section>
  )
}

const searchable = (e: Entry) =>
  `${e.id} ${e.form} ${e.year} ${e.filed} ${e.says} ${e.use}`.replaceAll("\u00a0", " ").toLowerCase()

/** The names of the fields in a filing, in plain words. A field we don't know keeps its own name. */
const FIELDS: Record<string, string> = {
  id: "Filing number",
  form: "Form",
  filed: "Filed on, as written",
  financial_year: "Financial year",
  unit: "Unit",
  revenue: "Revenue",
  profit: "Profit",
  note: "Note",
  directors: "Directors",
  capital_inr: "Capital, in rupees",
  shareholders: "Shareholders",
  shares: "Shares",
  raised_inr: "Raised, in rupees",
  lender: "Lender",
  amount_inr: "Amount, in rupees",
  name: "Name",
}

const asText = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(asText).join(", ")
  return typeof value === "object" ? JSON.stringify(value) : String(value)
}

/** One filing, field by field. */
function Slip({ entry }: { entry: Entry }) {
  const isObject = typeof entry.raw === "object" && entry.raw !== null
  const fields = Object.entries(isObject ? (entry.raw as object) : { "As written": entry.raw })
  return (
    <>
      <SheetHeader className="gap-1 p-0">
        <SheetTitle className="slip-title display">{entry.form}</SheetTitle>
        <SheetDescription className="slip-sub">
          {entry.id}
          {entry.filed && `, filed ${entry.filed}`}
        </SheetDescription>
      </SheetHeader>
      <h3>Exactly as filed</h3>
      <dl>
        {fields
          .filter(([, value]) => value !== null)
          .map(([key, value]) => (
            <div key={key}>
              <dt>{FIELDS[key] ?? key}</dt>
              <dd>{asText(value)}</dd>
            </div>
          ))}
      </dl>
      <h3>How we use it</h3>
      <p className={entry.marked ? "pen" : ""}>{entry.use}</p>
    </>
  )
}
