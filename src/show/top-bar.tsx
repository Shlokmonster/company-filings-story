import "./top-bar.css"

const PARTS = [
  ["story", "Story"],
  ["chart", "Chart"],
  ["checks", "Checks"],
  ["filings", "Filings"],
  ["open", "Open a file"],
] as const

interface Props {
  name: string
  /** What it lies on: dark cloth or wood, the page of the book, or a strip of paper of its own. */
  on: "dark" | "page" | "paper"
  hidden: boolean
  onGo: (id: string) => void
}

export function TopBar({ name, on, hidden, onGo }: Props) {
  return (
    <>
      <header className={`bar on-${on} ${hidden ? "away" : ""}`}>
        <Menu name={name} onGo={onGo} />
      </header>
      {/* a cream copy of the menu, which can only be seen where the river of ink runs under it */}
      {on === "page" && !hidden && (
        <div className="bar on-ink" aria-hidden="true" inert>
          <Menu name={name} onGo={onGo} />
        </div>
      )}
    </>
  )
}

const Menu = ({ name, onGo }: Pick<Props, "name" | "onGo">) => (
  <>
    <button type="button" className="brand display" onClick={() => onGo("top")}>
      {name}
    </button>
    <nav aria-label="Parts of this page">
      {PARTS.map(([id, label]) => (
        <button key={id} type="button" className={`to-${id}`} onClick={() => onGo(id)}>
          {label}
        </button>
      ))}
    </nav>
  </>
)
