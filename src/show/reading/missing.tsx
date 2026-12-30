import desk from "@/pictures/desk.webp"
import type { Page } from "@/write/story"
import { line, tornEdge, wander, type Point } from "./shapes"
import { useSize } from "./use-size"

/** A page that isn't in the papers: torn out, so the desk shows through. */
export function Missing({ page }: { page: Page }) {
  const [ref, { width, height }] = useSize<HTMLElement>()
  const { left, joined } = page.signatures
  return (
    <section id={page.id} className="missing" data-page ref={ref}>
      {width > 0 && <Hole width={width} height={height} name={page.id} />}
      <h2 className="when">
        <b>{page.name}</b>
      </h2>
      <p className="say display">{page.headline}</p>
      <p className="body">{page.text}</p>
      {left.length + joined.length > 0 && (
        <p className="hands" aria-hidden="true">
          {left[0] && <span className="left">{left[0]}</span>}{" "}
          {joined[0] && <span className="joined">{joined[0]}</span>}
        </p>
      )}
    </section>
  )
}

/** The torn edges of the paper above and below, with the white inside of the paper showing. */
function Hole({ width, height, name }: { width: number; height: number; name: string }) {
  const top = tornEdge(width, 3).map(([x, y]): Point => [x, y + 34])
  const low = tornEdge(width, 8).map(([x, y]): Point => [x, height - 34 + y])
  // the inside of the paper is a little wider in some places than in others
  const lip = (edge: Point[], side: 1 | -1) =>
    `${line([...edge, ...edge.map(([x, y]): Point => [x, y + side * (8 + wander(x / 41 + side) * 4 + wander(x / 9) * 2.5)]).reverse()])}Z`
  return (
    <svg className="hole" width={width} height={height} aria-hidden="true">
      <clipPath id={`hole-${name}`}>
        <path d={`${line([...top, ...low.toReversed()])}Z`} />
      </clipPath>
      <g clipPath={`url(#hole-${name})`}>
        <image href={desk} width={width} height={height} preserveAspectRatio="xMidYMid slice" />
        {/* a soft shadow, made of a few lines on top of each other. Safari can't blur part of a drawing */}
        {[8, 18, 30, 44, 60, 78].map((width) => (
          <path key={width} className="shade" d={line(top)} strokeWidth={width} />
        ))}
        {[5, 11, 18].map((width) => (
          <path key={width} className="shade" d={line(low)} strokeWidth={width} />
        ))}
      </g>
      <path className="lip" d={lip(top, -1)} />
      <path className="lip" d={lip(low, 1)} />
    </svg>
  )
}
