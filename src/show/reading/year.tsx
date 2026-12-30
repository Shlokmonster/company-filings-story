import type { CSSProperties } from "react"
import type { Page } from "@/write/story"
import { Stamp } from "./stamp"

interface Props {
  page: Page
  /** How much of the screen is free next to the ink, in hundredths of its width. */
  room: number
  /** True when a stamp fits between the words and the ink. */
  stampsBeside: boolean
}

/** One year of the story. The river of ink runs past on the right. */
export function Year({ page, room, stampsBeside }: Props) {
  const { pen } = page
  const [amount, unit] = page.amount
  return (
    <section id={page.id} className="year" data-page style={{ "--room": `${room}vw` } as CSSProperties}>
      <h2 className="when">
        <b>{page.name}</b> revenue
      </h2>
      {pen ? (
        <>
          <p className="amount corrected display">
            {pen.number} <span className="unit struck">{pen.struck}</span>{" "}
            <span className="unit pen">{pen.written}</span>
          </p>
          <p className="body">{page.text}</p>
          <p className="body from-here" data-cut>
            {pen.text}
          </p>
          <Result page={page} />
        </>
      ) : (
        <>
          <p className="amount display">
            {amount} <span className="unit">{unit}</span>
          </p>
          <Result page={page} />
          <p className="body">{page.text}</p>
        </>
      )}
      {page.stamps.length > 0 && (
        <div className={stampsBeside ? "stamps beside" : "stamps"}>
          {page.stamps.slice(0, 3).map((stamp, i) => (
            <Stamp key={i} stamp={stamp} />
          ))}
        </div>
      )}
      {page.margin && <p className="pen note">{page.margin}</p>}
    </section>
  )
}

function Result({ page }: { page: Page }) {
  const { kind, text } = page.result!
  return (
    <p className="result">
      <i className={kind} aria-hidden="true" />
      {text}
    </p>
  )
}
