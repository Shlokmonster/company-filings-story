import "./footer.css"

interface Props {
  onGo: (id: string) => void
  /** The story can be shown in two ways. This is the other one, if this computer can show it. */
  other: "book" | "page" | null
}

export function Footer({ onGo, other }: Props) {
  return (
    <footer className="footer">
      <p className="display">Every figure here comes from a filing.</p>
      <p>Sample company and figures provided by FileSure for this project.</p>
      <p className="ways">
        <button type="button" className="quiet" onClick={() => onGo("top")}>
          Read it again
        </button>
        {other === "page" && (
          <a className="quiet" href="?view=page">
            Read it as a plain page
          </a>
        )}
        {other === "book" && (
          <a className="quiet" href="?view=book">
            Open it as a 3D book
          </a>
        )}
      </p>
    </footer>
  )
}
