import type { Stamp } from "@/write/story"
import { fontAt, type Font } from "./measure"

/** Something written on the page itself, in ink, with the green pen or with a stamp. */
export interface Mark {
  id: string
  kind: "ink" | "pen" | "stamp"
  /** Where its baseline begins. For a stamp: its middle. */
  x: number
  y: number
  size: number
  tint: Tint
  /** It appears once the ink has come this far down the page. Without it, the correction decides. */
  from?: number
  /** Radians, because nobody writes or stamps perfectly straight. */
  turn?: number
  text?: string
  font?: Font
  /** For shapes that aren't plain text: draws them around 0,0 and says how much room they need. */
  draw?: (g: CanvasRenderingContext2D) => void
  room?: [left: number, top: number, right: number, bottom: number]
}

/** How strongly each ink swallows red, green and blue light. */
export type Tint = [red: number, green: number, blue: number]
export const VIOLET: Tint = [2.35, 3.7, 1.12]
export const GREEN: Tint = [4.4, 1.35, 2.35]
const STAMP_BLUE: Tint = [2.9, 2.35, 0.75]
const STAMP_RED: Tint = [0.42, 2.5, 2.2]

/** The green pen strikes out a word that is this wide. It starts at the word's left edge. */
export function strike(width: number, size: number): Pick<Mark, "draw" | "room"> {
  return {
    room: [size * 0.3, size * 0.5, width + size * 0.34, size * 0.5],
    draw(g) {
      g.lineWidth = Math.max(3.2, size * 0.07)
      g.lineCap = "round"
      g.beginPath()
      g.moveTo(-size * 0.14, size * 0.12)
      g.bezierCurveTo(width * 0.3, -size * 0.1, width * 0.62, size * 0.12, width + size * 0.2, -size * 0.16)
      g.stroke()
    },
  }
}

/** A round office stamp. */
export function stampMark(stamp: Stamp, radius: number): Pick<Mark, "draw" | "room" | "tint" | "turn"> {
  const R = radius
  return {
    tint: stamp.kind === "loan" ? STAMP_RED : STAMP_BLUE,
    turn: stamp.kind === "loan" ? 0.13 : -0.16,
    room: [R, R, R, R],
    draw(g) {
      const circle = (radius: number, thick: number) => {
        g.lineWidth = R * thick
        g.beginPath()
        g.arc(0, 0, R * radius, 0, 7)
        g.stroke()
      }
      circle(0.95, 0.034)
      circle(0.87, 0.016)
      circle(0.6, 0.016)
      g.textAlign = "center"
      g.textBaseline = "middle"
      writeAround(g, stamp.top, R, "top")
      writeAround(g, stamp.bottom, R, "bottom")

      const size = R * 0.36
      g.font = fontAt("sans", size)
      const fits = Math.min(1, (R * 1.02) / g.measureText(stamp.middle).width)
      g.font = fontAt("sans", size * fits)
      g.fillText(stamp.middle, 0, R * 0.02)
      g.lineWidth = R * 0.018
      for (const y of [-0.27, 0.29]) {
        g.beginPath()
        g.moveTo(-R * 0.4, R * y)
        g.lineTo(R * 0.4, R * y)
        g.stroke()
      }
    },
  }
}

/** Letters along the edge of the stamp, one by one. */
function writeAround(g: CanvasRenderingContext2D, text: string, R: number, side: "top" | "bottom") {
  g.font = fontAt("sans", R * 0.158)
  const radius = R * 0.735
  const way = side === "top" ? 1 : -1
  const widths = [...text].map((letter) => g.measureText(letter).width + R * 0.022)
  let angle = (-way * widths.reduce((a, b) => a + b, 0)) / radius / 2
  ;[...text].forEach((letter, i) => {
    const half = (way * widths[i]) / radius / 2
    g.save()
    g.rotate(angle + half)
    g.fillText(letter, 0, -way * radius)
    g.restore()
    angle += half * 2
  })
}
