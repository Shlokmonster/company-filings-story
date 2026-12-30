import "./footer.css"

export function Footer({ onGo }: { onGo: (id: string) => void }) {
  return (
    <footer className="footer">
      <p className="display">Every figure here comes from a filing.</p>
      <p>Sample company and figures provided by FileSure for this project.</p>
      <button type="button" className="quiet" onClick={() => onGo("top")}>
        Read it again
      </button>
    </footer>
  )
}
