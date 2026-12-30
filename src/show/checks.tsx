import type { Checks as Notes, Note } from "@/write/story"
import "./checks.css"

interface Props {
  checks: Notes
  /** Shows a page of the story. */
  onShow: (page: string) => void
}

/** The green pen's own page: what the papers say on the left, what this page uses on the right. */
export function Checks({ checks, onShow }: Props) {
  return (
    <section id="checks" className="checks">
      <h2 className="display">{checks.title}</h2>
      <p className="intro">{checks.intro}</p>
      <Group title="Settled from the papers" notes={checks.settled} onShow={onShow} />
      <Group title="Still open" notes={checks.open} onShow={onShow} />
    </section>
  )
}

function Group({ title, notes, onShow }: { title: string; notes: Note[]; onShow: Props["onShow"] }) {
  if (!notes.length) return null
  return (
    <>
      <h3>{title}</h3>
      <ul>
        {notes.map((note) => (
          <li key={note.title}>
            <h4 className="display">{note.title}</h4>
            <p className="says">
              <span className="label">The papers say</span>
              {note.struck ? <s>{note.says}</s> : note.says}
            </p>
            <p className="uses">
              <span className="label">We use</span>
              {note.use}
            </p>
            <p className="why">
              {note.why} <span className="source">{note.source}.</span>{" "}
              {note.page && (
                <button type="button" className="quiet" onClick={() => onShow(note.page!)}>
                  See {note.page} in the story
                </button>
              )}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
