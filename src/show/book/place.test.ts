import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { tell } from "@/tell"
import type { Story } from "@/write/story"
import { invent } from "@/testing/random"
import { fitsInBook } from "../can-play"
import { goldEdge, type Layout } from "./layout"
import type { Font, WidthOf } from "./measure"
import { arrange, type Placed } from "./place"

/** There is no browser here, so these are the average widths of a letter in each font. */
const LETTER: Record<Font, number> = {
  ...{ display: 0.36, text: 0.46, sans: 0.58, pen: 0.42, signA: 0.62, signB: 0.36, signC: 0.4 },
}
const widthOf: WidthOf = (text, font, size) => text.length * LETTER[font] * size

const SCREENS = {
  "small phone": [320, 568],
  phone: [390, 844],
  "large phone": [430, 932],
  "phone on its side": [844, 390],
  tablet: [768, 1024],
  laptop: [1280, 720],
  "large laptop": [1440, 900],
  monitor: [1920, 1080],
  "very wide monitor": [2560, 1080],
} as const

const storyOf = (path: string): Story => {
  const told = tell(readFileSync(path, "utf8"))
  if (!told.ok) throw new Error(told.problem.kind)
  return told.story
}
const ours = storyOf("src/data/filings.json")
const another = storyOf("public/samples/another.json")

const on = (story: Story, [width, height]: readonly [number, number]) =>
  arrange(story, width, height, widthOf)!

/** Everything that would look wrong. An empty list is a good page. */
function mistakes(layout: Layout, placed: Placed): string[] {
  const found: string[] = []
  const words = placed.blocks.filter((b) => b.kind !== "label")
  for (const b of words) {
    if (b.x < 0 || b.x + b.width > layout.width) found.push(`${b.id} leaves the screen`)
    if (b.on === "desk") continue
    for (let y = b.y; y < b.y + b.height; y += 20) {
      const { middle, ink } = layout.read(y)
      const [left, right] = [middle - ink, middle + ink]
      if (b.on === "paper" && b.kind !== "before" && right > 0 && ink && b.x + b.width > left)
        found.push(`${b.id} runs into the ink`)
      if (b.on === "ink" && (b.x < left || b.x + b.width > right)) found.push(`${b.id} leaves the ink`)
    }
  }
  for (const { id, x, y, size, text, font } of placed.marks) {
    if (!text || !font) continue
    const cut = layout.read(y - size * 0.3)
    const right = x + widthOf(text, font, size)
    if (Math.abs(cut.core) > 2 && right > goldEdge(layout, cut)) found.push(`${id} touches the gold`)
  }
  words.forEach((b, i) => {
    const next = words[i + 1]
    if (next && next.page !== b.page && b.y + b.height > next.y) found.push(`${b.id} touches ${next.id}`)
  })
  return [...new Set(found)]
}

describe("our company's story in the book", () => {
  for (const [name, size] of Object.entries(SCREENS))
    it(`has a good place for every word on a ${name}`, () => {
      const { layout, placed } = on(ours, size)
      expect(mistakes(layout, placed)).toEqual([])
      expect(placed.stops).toHaveLength(ours.pages.length)
      expect(placed.stops).toEqual(placed.stops.toSorted((a, b) => a - b))
    })
  it("lets the ink take over the page at the end", () => {
    for (const [name, size] of Object.entries(SCREENS)) {
      if (name === "small phone") continue // the words need the room there
      const { layout, placed } = on(ours, size)
      expect(placed.blocks.map((b) => [b.id, b.on])).toContainEqual(["text-2024-25-words", "ink"])
      expect(layout.read(layout.years[8].to).ink / layout.width, name).toBeGreaterThan(0.44)
    }
  })
  it("draws the year with the wrong word as a thread first, and then as wide as it was", () => {
    const { layout } = on(ours, SCREENS["large laptop"])
    const { from, to } = layout.years[layout.wrong]
    const middle = (from + to) / 2
    expect(layout.read(middle).ink / layout.filed(middle).ink).toBeCloseTo(100)
  })
})

describe("other companies in the book", () => {
  for (const [name, size] of Object.entries(SCREENS))
    it(`fit on a ${name}`, () => {
      const { layout, placed } = on(another, size)
      expect(mistakes(layout, placed)).toEqual([])
    })
  it("find a good place for every word, or are shown as a page to read", () => {
    let [fits, shown] = [0, 0]
    for (let seed = 1; seed <= 400; seed++) {
      const told = tell(invent(seed))
      if (!told.ok || !fitsInBook(told.story.pages)) continue
      for (const [name, size] of Object.entries(SCREENS)) {
        fits++
        const book = on(told.story, size)
        if (!book) continue
        shown++
        expect(mistakes(book.layout, book.placed), `company ${seed} on a ${name}`).toEqual([])
      }
    }
    expect(fits).toBeGreaterThan(400)
    expect(shown / fits).toBeGreaterThan(0.95)
  })
})
