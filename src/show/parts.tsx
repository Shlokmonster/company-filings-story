import type { Page, Result as Outcome } from "@/write/story"
import { money } from "@/write/words"
import "./parts.css"

/** "Profit ₹18.2 lakh", with a bar in the colour that the river has there. */
export function Result({ result: { kind, text } }: { result: Outcome }) {
  return (
    <p className="result">
      <i className={kind} aria-hidden="true" />
      {text}
    </p>
  )
}

/** One year in a single line, for under the chart. */
export function Picked({ page }: { page: Page }) {
  return (
    <p className="picked" aria-live="polite">
      <b>{page.name}</b>
      <span>{page.figures ? `Revenue ${money(page.figures.revenue)}` : "No accounts in the papers"}</span>
      {page.result && <span>{page.result.text}</span>}
      {page.source && (
        <span className="source">
          {page.pen && `Read as ${page.pen.written}, `}
          {page.source}
        </span>
      )}
    </p>
  )
}
