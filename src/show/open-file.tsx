import { useState, type ChangeEvent } from "react"
import { linkTo, openOwnFile, SAMPLES } from "@/source"
import "./open-file.css"

/** Under the filings: the way to the story of another company. */
export function OtherFilings() {
  return (
    <section id="open" className="other">
      <h2 className="display">Try another book</h2>
      <p className="intro">
        Open a file with the same kinds of filings, and this page tells its story too. The file stays on your
        own device.
      </p>
      <OpenFile />
      <h3>Or read one of these</h3>
      <ul>
        {SAMPLES.map(({ id, name, about }) => (
          <li key={id}>
            <a href={linkTo({ file: id })}>
              <b className="display">{name}</b>
              <span>{about}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The button that opens a file of the reader's own. */
export function OpenFile() {
  const [wrong, setWrong] = useState<string | null>(null)
  const open = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0]
    if (file) setWrong(await openOwnFile(file))
    target.value = "" // or choosing the same file again would do nothing
  }
  return (
    <div className="open-file">
      <label>
        Open a filings file
        <input
          type="file"
          accept=".json,.txt,application/json,text/plain"
          className="sr-only"
          onChange={open}
        />
      </label>
      {wrong && <p role="alert">{wrong}</p>}
    </div>
  )
}
