import type { ReactNode } from "react"
import { aboutSource, type Source } from "@/source"
import "./cover.css"

/** Red cloth with two rows of white stitches, and something between and under them. */
export function Cloth({ children, foot }: { children: ReactNode; foot: ReactNode }) {
  return (
    <div id="top" className="cover">
      <i className="seam" />
      {children}
      <i className="seam" />
      {foot}
    </div>
  )
}

/** The words at the bottom of the cover: what this book is, and the way into it. */
export function CoverWords({ source, onOpen }: { source: Source; onOpen: () => void }) {
  return (
    <div className="cover-words">
      <p>
        {aboutSource(source).cover} {source.from !== "filesure" && <Back />}
      </p>
      <button type="button" onClick={onOpen}>
        Open the book
        <i aria-hidden="true" />
      </button>
    </div>
  )
}

/** The way back from any other file. */
export const Back = () => (
  <a className="quiet" href="/">
    Back to Tarangini Packaging
  </a>
)
