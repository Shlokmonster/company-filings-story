import { go } from "../go"

/** The red cloth cover, with its title in gold. */
export function Cover({ hook }: { hook: string }) {
  return (
    <div id="top" className="cover">
      <i className="seam" />
      <h1 className="display">
        <span className="gilt">Every business keeps a book.</span> <span className="hook">{hook}</span>
      </h1>
      <i className="seam" />
      <div className="foot">
        <p>A company’s story, told from its filings</p>
        <button type="button" onClick={() => go("story")}>
          Open the book
          <i aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
