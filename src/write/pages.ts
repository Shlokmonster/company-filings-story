import type { Finding } from "@/check/check"
import type { Company, Year } from "@/clean/company"
import { ofKind, type Filing } from "@/read/filing"
import { writeMargin, writePen } from "./pen"
import { sceneOf } from "./scene"
import { isDoubtful, writeSentences } from "./sentences"
import type { Opening, Page, Result, Stamp } from "./story"
import {
  capital,
  count,
  listSome,
  longDay,
  money,
  moneyParts,
  number,
  shortDay,
  yearName,
  yearSpan,
} from "./words"

/** How the company began, signed by the people who started it. */
export function writeOpening({ start, years }: Company, short: string): Opening {
  if (!start) {
    const label = yearName(years[0].start)
    return { label, text: `The papers of ${short} begin here.`, founders: [] }
  }
  const who = listSome(start.directors, 3)
  const verb = start.directors.length > 1 ? "start" : "starts"
  return {
    label: longDay(start.filed),
    text: `${who} ${verb} ${short} with ${money(start.capital)}.`,
    founders: start.directors.slice(0, 2),
  }
}

/** One page for each year. Missing years in a row share one page. */
export function writePages(company: Company, findings: Finding[]): Page[] {
  const { years } = company
  return years.flatMap((year, i) => {
    if (year.figures) return [writeYear(company, findings, i)]
    const isFirstOfRun = !!years[i - 1]?.figures
    const run = years.slice(i, i + years.slice(i).findIndex((y) => y.figures))
    return isFirstOfRun ? [writeMissing(run, findings)] : []
  })
}

function writeYear(company: Company, findings: Finding[], i: number): Page {
  const year = company.years[i]
  const scene = sceneOf(company, findings, i, year.figures!)
  const corrected = writePen(scene)
  return {
    id: yearName(year.start),
    years: [yearName(year.start)],
    name: yearName(year.start),
    headline: null,
    figures: year.figures,
    amount: moneyParts(scene.figures.revenue),
    result: writeResult(scene.figures.profit),
    text: corrected?.before ?? writeSentences(scene),
    pen: corrected?.pen ?? null,
    stamps: writeStamps(year.events, findings),
    margin: writeMargin(scene),
    signatures: { left: [], joined: [] },
    source: `${year.accounts!.id}, filed ${shortDay(year.accounts!.filed)}`,
  }
}

export function writeResult(profit: number): Result {
  if (!profit) return { kind: "even", text: "No profit, no loss" }
  return profit < 0
    ? { kind: "loss", text: `Loss ${money(profit)}` }
    : { kind: "profit", text: `Profit ${money(profit)}` }
}

function writeStamps(events: Filing[], findings: Finding[]): Stamp[] {
  return events.flatMap((e): Stamp[] => {
    const bottom = shortDay(e.filed).toUpperCase()
    const stamp = (kind: Stamp["kind"], top: string, rupees: number) => [
      { kind, top, middle: money(rupees).toUpperCase(), bottom },
    ]
    if (e.kind === "shares") return stamp("shares", "SHARES ALLOTTED", e.raised)
    if (e.kind === "loan") return stamp("loan", "LOAN REGISTERED", e.amount)
    if (e.kind === "repaid" && !isDoubtful(e, findings)) return stamp("repaid", "LOAN REPAID", e.amount)
    return []
  })
}

/** A gap in the book. We say what we do know about it, and guess nothing. */
function writeMissing(years: Year[], findings: Finding[]): Page {
  const names = yearSpan(years.map((y) => y.start))
  const one = years.length === 1
  const events = years.flatMap((y) => y.events)
  const known = boardChange(events) ?? events.map(happened).find((text) => text !== null)
  const unread = findings.some(
    (f) => f.rule === "missing years" && f.years.includes(years[0].start) && f.unread.length > 0,
  )
  const blank = !one
    ? `No accounts ${unread ? "we can read " : ""}for ${names} were in the papers, so we left them blank.`
    : unread
      ? "The accounts for this year can’t be read, so we left it blank."
      : "No accounts for this year were in the papers, so we left it blank."
  return {
    id: yearName(years[0].start),
    years: years.map((y) => yearName(y.start)),
    name: names,
    headline: one ? "This page is missing." : `${capital(number(years.length))} pages are missing.`,
    figures: null,
    amount: ["", ""],
    result: null,
    text: known ? `${blank} We do know that ${known}.` : blank,
    pen: null,
    stamps: [],
    margin: null,
    signatures: {
      left: ofKind(events, "left")
        .slice(0, 2)
        .map((e) => e.name),
      joined: ofKind(events, "joined")
        .slice(0, 2)
        .map((e) => e.name),
    },
    source: "",
  }
}

/** "on 2 December 2020 Arvind Rao left the board and Farah Khan joined" */
function boardChange(events: Filing[]): string | null {
  const [left] = ofKind(events, "left")
  const [joined] = ofKind(events, "joined")
  if (!left || !joined || left.filed !== joined.filed) return null
  return `on ${longDay(left.filed)} ${left.name} left the board and ${joined.name} joined`
}

/** One event, as the end of the sentence "We do know that ...". */
function happened(e: Filing): string | null {
  const on = `on ${longDay(e.filed)}`
  if (e.kind === "left") return `${on} ${e.name} left the board`
  if (e.kind === "joined") return `${on} ${e.name} joined the board`
  if (e.kind === "loan") return `${on} it registered a loan of ${money(e.amount)}`
  if (e.kind === "repaid") return `${on} it paid back a loan of ${money(e.amount)}`
  if (e.kind === "shares") return `${on} it raised ${money(e.raised)} with new shares`
  if (e.kind === "return") return `it had ${count(e.shareholders, "shareholder")}`
  return null
}
