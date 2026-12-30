/*
 * The measures of the closed book.
 * The loader uses them too, so its stitches end up exactly where the finished cover has them.
 */

/** The camera's angle of view, in degrees. */
export const LENS = 30
/** How far away the camera is when one page pixel is exactly one pixel of the screen. */
export const readingDistance = (height: number) => height / 2 / Math.tan((LENS * Math.PI) / 360)

export interface CoverSize {
  small: boolean
  /** How much of the long page one year takes. The page is folded twice a year. */
  yearLength: number
  /** How deep the folded page is, and the cover around it. */
  fold: number
  deep: number
  /** How far the cover sticks out around the page, and how thick it is. */
  edge: number
  board: number
  /** How close the camera starts, so that red cloth fills the screen. */
  near: number
  /** Where the first row of stitches runs: never under the menu, or under the words at the bottom. */
  seam: number
}

/** `toolbar` is the strip at the bottom of a phone that its own toolbar covers at first. */
export function measureCover(width: number, height: number, toolbar: number): CoverSize {
  const small = width < 760
  const yearLength = Math.round(Math.max(height * (small ? 1.22 : 1.04), small ? 800 : 730))
  const fold = yearLength / 2
  const edge = small ? 7 : 12
  const deep = fold + edge * 2
  const fills = Math.max(height / (fold * 0.93), small ? 1.58 : 1.39) * 1.02
  const near = Math.max(fills, (height + toolbar + 12) / deep)
  const words = small ? 84 : 62
  const seam = Math.max(deep * 0.168, deep / 2 - ((height - toolbar) / 2 - words) / near)
  return { small, yearLength, fold, deep, edge, board: small ? 4 : 5, near, seam }
}

/** The stitches run in rows of short threads that wave a little. The cover's shader has the same numbers. */
export const STITCH = { every: 15, long: 9, thick: 3.5, wave: 5.5, waveLength: 46, rows: 13 }
/** The lid lies this much above the page inside the book. */
export const LID = 1.5
