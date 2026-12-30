import { useId } from "react"
import type { Stamp as Facts } from "@/write/story"

/** A round office stamp. */
export function Stamp({ stamp }: { stamp: Facts }) {
  const id = useId()
  const { top, middle, bottom } = stamp
  return (
    <svg className={`stamp ${stamp.kind}`} viewBox="-100 -100 200 200" role="img">
      <title>{`${top}, ${middle}, ${bottom}`}</title>
      <path id={`${id}top`} d="M-68 0A68 68 0 0 1 68 0" fill="none" />
      <path id={`${id}low`} d="M-79 0A79 79 0 0 0 79 0" fill="none" />
      <g fill="none" stroke="currentColor">
        <circle r="95" strokeWidth="3.4" />
        <circle r="87" strokeWidth="1.6" />
        <circle r="60" strokeWidth="1.6" />
        <path d="M-40 -26H40M-40 29H40" strokeWidth="1.8" />
      </g>
      <g fill="currentColor" textAnchor="middle" fontWeight="700" fontSize="16" letterSpacing="1.6">
        <text>
          <textPath href={`#${id}top`} startOffset="50%">
            {top}
          </textPath>
        </text>
        <text>
          <textPath href={`#${id}low`} startOffset="50%">
            {bottom}
          </textPath>
        </text>
        <text y="11" letterSpacing="0" fontSize={Math.min(30, 172 / middle.length)}>
          {middle}
        </text>
      </g>
    </svg>
  )
}
