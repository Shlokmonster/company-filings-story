import { aboutSource, linkTo, type Source } from "@/source"
import { Back } from "./cover"
import "./footer.css"

interface Props {
  source: Source
  /** The story can be shown in two ways. This is the other one, if this computer can show it. */
  otherView: "book" | "page" | null
  onGo: (id: string) => void
}

export function Footer({ source, otherView, onGo }: Props) {
  return (
    <footer className="footer">
      <p className="display">Every figure here comes from a filing.</p>
      <p>{aboutSource(source).end}</p>
      <p className="ways">
        <button type="button" className="quiet" onClick={() => onGo("top")}>
          Read it again
        </button>
        {otherView && (
          <a className="quiet" href={linkTo({ view: otherView })}>
            {otherView === "page" ? "Read it as a plain page" : "Open it as a 3D book"}
          </a>
        )}
        {source.from !== "filesure" && <Back />}
      </p>
    </footer>
  )
}
