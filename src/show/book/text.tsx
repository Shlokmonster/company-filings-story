import type { CSSProperties } from "react"
import type { Page, Story } from "@/write/story"
import { Result } from "../parts"
import type { Block } from "./place"

/** One text on the page of the book. */
export function Text({ block, story }: { block: Block; story: Story }) {
  const page = block.page === null ? null : story.pages[block.page]
  return (
    <div id={block.id} className={`text on-${block.on} is-${block.kind}`} style={{ width: block.width }}>
      {page ? <PageText block={block} page={page} /> : <Opening opening={story.opening} />}
    </div>
  )
}

function Opening({ opening }: { opening: Story["opening"] }) {
  return (
    <>
      <p className="when">
        <b>{opening.label}</b>
      </p>
      <p className="say display">
        <Words text={opening.text} />
      </p>
    </>
  )
}

function PageText({ block, page }: { block: Block; page: Page }) {
  if (block.kind === "label")
    return (
      <p className="when">
        <b>{page.name}</b> revenue
      </p>
    )
  if (block.kind === "missing")
    return (
      <>
        <p className="when">
          <b>{page.name}</b>
        </p>
        <p className="say display">
          <Words text={page.headline!} />
        </p>
        <p className="body">
          <Words text={page.text} after={5} />
        </p>
        {!!block.hands && <Hands page={page} size={block.hands} />}
      </>
    )
  if (block.kind === "after")
    return (
      <>
        <p className="body">
          <Words text={page.pen!.text} />
        </p>
        <Result result={page.result!} />
      </>
    )
  return (
    <>
      {block.kind === "words" && <Result result={page.result!} />}
      <p className="body">
        <Words text={page.text} />
      </p>
    </>
  )
}

/** The words of a sentence appear one after the other, as if they soak into the paper. */
function Words({ text, after = 0 }: { text: string; after?: number }) {
  return text.split(" ").map((word, i) => (
    <span key={i} className="word" style={{ "--turn": i + after } as CSSProperties}>
      {word}{" "}
    </span>
  ))
}

/** In a missing year, the directors who left and joined sign on the bare desk. */
function Hands({ page, size }: { page: Page; size: number }) {
  const { left, joined } = page.signatures
  if (!left.length && !joined.length) return null
  return (
    <p className="signs" style={{ fontSize: size }}>
      {left[0] && <span className="left">{left[0]}</span>}
      {joined[0] && <span className="joined">{joined[0]}</span>}
    </p>
  )
}
