import "./top-bar.css"

export const PARTS = [
  ["story", "Story"],
  ["chart", "Chart"],
  ["checks", "Checks"],
  ["filings", "Filings"],
] as const

interface Props {
  name: string
  /** What it lies on: the red cloth, or a strip of paper of its own. */
  on: "cloth" | "paper"
  onGo: (id: string) => void
}

export function TopBar({ name, on, onGo }: Props) {
  return (
    <header className={`bar on-${on}`}>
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
    </header>
  )
}
