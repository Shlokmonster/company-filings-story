import type { Page } from "@/write/story"

/** With more pages than this a book gets too long to scroll through. Then each year gets a line instead of a page. */
export const MOST_PAGES = 12

/** The book can show one torn page and one correction, and it needs two years to compare. */
export function fitsInBook(pages: Page[]): boolean {
  const years = pages.filter((p) => p.figures)
  const corrected = pages.filter((p) => p.pen)
  const shrunk = corrected.every((p) => p.pen!.asFiled.revenue < p.figures!.revenue)
  const missing = pages.length - years.length
  const sold = years.some((p) => p.figures!.revenue > 0)
  return (
    years.length >= 2 && pages.length <= MOST_PAGES && missing <= 1 && corrected.length <= 1 && shrunk && sold
  )
}
