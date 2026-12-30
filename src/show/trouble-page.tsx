import { useEffect } from "react"
import type { Trouble } from "@/write/problem"
import { Back, Cloth } from "./cover"
import { OpenFile } from "./open-file"
import "./trouble-page.css"

/** What someone sees when there is no story in a file: what is wrong with it, and what they can do now. */
export function TroublePage({ trouble }: { trouble: Trouble }) {
  const { title, text, details } = trouble
  useEffect(() => {
    document.title = title
    window.loader.skip()
  }, [title])
  return (
    <main>
      <Cloth
        foot={
          <div className="ways">
            <OpenFile />
            <Back />
          </div>
        }
      >
        <div className="trouble">
          <h1 className="display gilt">{title}</h1>
          <p className="body">{text}</p>
          {details.length > 0 && (
            <ul>
              {details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
        </div>
      </Cloth>
    </main>
  )
}
