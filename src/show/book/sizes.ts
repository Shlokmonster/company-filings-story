import { clamp } from "../curves"
import type { Layout } from "./layout"

/** How large everything is written on this screen, in pixels. The style sheet gets the same numbers. */
export type Sizes = ReturnType<typeof sizesFor>
export function sizesFor({ width: W, height: H, small }: Layout) {
  const heading = clamp(W * 0.051, 38, 82)
  return {
    heading,
    /** The first sentence is written smaller when it holds long names. */
    opening: heading,
    text: clamp(W * 0.0195, 20, 32),
    label: clamp(W * 0.0115, 15, 18),
    result: clamp(W * 0.014, 17, 22),
    number: small ? Math.min(W * 0.27, 118) : Math.min(W * 0.155, H * 0.29),
    note: small ? 19 : Math.min(W * 0.0185, 27),
    stamp: small ? 50 : Math.min(W * 0.062, 92),
    signature: small ? 40 : Math.min(W * 0.056, 62),
    hands: clamp(Math.min(W * 0.054, H * 0.09), 46, 86),
    left: small ? 24 : W * 0.075,
    /** A line of text gets hard to read when it is longer than this. */
    column: small ? Math.min(W * 0.62, 300) : clamp(W * 0.33, 290, 520),
    /** And with less room than this, words don't fit next to the ink. */
    least: small ? Math.min(180, W * 0.46) : Math.min(250, W * 0.28),
  }
}
