import type { Page, Story } from "@/write/story"
import { clamp } from "../curves"
import { goldEdge, makeLayout, type Cut, type Layout } from "./layout"
import { GREEN, stampMark, strike, VIOLET, type Mark } from "./marks"
import { wrap, type Font, type WidthOf } from "./measure"

/*
 * Gives every word its place on the long page, for any company and any screen.
 * Words stand next to the ink where it is narrow, and inside it where it is wide.
 */

/** A piece of ordinary text. x and y are its top left corner. */
export interface Block {
  /** Also the id of the element that shows it. */
  id: string
  /** Which page of the story it belongs to. The opening has none. */
  page: number | null
  /** "before" and "after" share one place: the green pen changes one into the other. */
  kind: "opening" | "label" | "words" | "before" | "after" | "missing"
  x: number
  y: number
  width: number
  height: number
  /** What it lies on, which decides its colour. */
  on: "paper" | "ink" | "desk"
  /** How large the directors of a missing year sign. 0 when there is no room for that. */
  hands?: number
}

export interface Placed {
  sizes: Sizes
  blocks: Block[]
  marks: Mark[]
  /** Where the camera comes to rest, once for each page of the story. */
  stops: number[]
  /** The word that the pen strikes out. */
  pen: { x: number; y: number } | null
}

/** How large everything is written on this screen, in pixels. The style sheet gets the same numbers. */
export type Sizes = ReturnType<typeof sizesFor>
function sizesFor({ width: W, height: H, small }: Layout) {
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

/** The long page for this screen. The widest year fills it, unless the words find no room next to that. */
export function arrange(story: Story, width: number, height: number, widthOf: WidthOf) {
  for (const scale of ["full", "modest"] as const) {
    const layout = makeLayout(story.pages, width, height, scale)
    const placed = place(story, layout, widthOf)
    if (placed) return { layout, placed }
  }
  return null
}

/** Null when there is no good place for everything. Then the story is shown as a page to read. */
export function place(story: Story, layout: Layout, widthOf: WidthOf): Placed | null {
  const desk = new Placer(story, layout, widthOf)
  return desk.placeAll() ? desk.placed : null
}

/** One place where the words of a year could go. */
interface Seat {
  inside: boolean
  top: number
}
/** A free strip of the page, between two heights. */
interface Strip {
  x: number
  width: number
}

class Placer {
  readonly placed: Placed
  /** Nothing may be placed above this line: the page before it is still being read. */
  private floor = 0

  constructor(
    private story: Story,
    private layout: Layout,
    private widthOf: WidthOf,
  ) {
    this.placed = { sizes: sizesFor(layout), blocks: [], marks: [], stops: [], pen: null }
  }

  placeAll(): boolean {
    return (
      this.opening() && this.story.pages.every((p, i) => (p.figures ? this.year(p, i) : this.missing(p, i)))
    )
  }

  // ---------------------------------------------------------------- how tall a text will be

  private headingHeight(text: string, width: number, size: number) {
    const { label } = this.placed.sizes
    const lines = wrap(text, width, (t) => this.widthOf(t, "display", size)).length
    return label * 1.5 + size * 0.34 + lines * size * 1.04
  }
  private textHeight(text: string, width: number) {
    const { text: size } = this.placed.sizes
    return wrap(text, width, (t) => this.widthOf(t, "text", size)).length * size * 1.36
  }
  /** The line with the profit, and the space under it. */
  private get resultHeight() {
    const { result, text } = this.placed.sizes
    return result * 1.5 + text * 0.5
  }
  /** Writes a long name smaller, so it still fits on one line. */
  private fit(text: string, font: Font, size: number, width: number) {
    return size * Math.min(1, width / this.widthOf(text, font, size))
  }

  // ---------------------------------------------------------------- the first page and a missing page

  private opening(): boolean {
    const { small, width: W, height: H, drop } = this.layout
    const { sizes, blocks, marks } = this.placed
    const { text, founders } = this.story.opening
    const { signature: tall, left } = sizes
    const width = small ? W - left * 2 : clamp(W * 0.5, 480, 760)
    const signed = small ? founders.length * tall * 2 : founders.length && tall * 2.2
    const most = small ? H * 0.98 : H * 0.8

    const heading = [1, 0.84, 0.7, 0.58]
      .map((k) => sizes.heading * k)
      .find((size) => this.headingHeight(text, width, size) + signed < most)
    if (!heading) return false
    const height = this.headingHeight(text, width, heading)
    const top = small ? H * 0.17 : H * 0.5 - (height + signed) / 2
    sizes.opening = heading
    blocks.push({
      id: "text-opening",
      page: null,
      kind: "opening",
      x: left,
      y: top,
      width,
      height,
      on: "paper",
    })

    // the founders sign, next to each other if there is room
    const line = top + height + tall * (small ? 1.9 : 1.75)
    const first = founders[0] ? this.fit(founders[0], "signA", tall * 0.8, width) : 0
    const second = founders[1] ? this.fit(founders[1], "signB", tall * 1.55, width) : 0
    const used = first && this.widthOf(founders[0], "signA", first)
    const beside =
      !small && second > 0 && used + tall * 1.35 + this.widthOf(founders[1], "signB", second) < W * 0.62
    if (first)
      marks.push({
        ...{ id: "first founder", kind: "pen", text: founders[0], font: "signA", size: first, tint: VIOLET },
        ...{ x: left + 4, y: line, turn: -0.03, from: line - H * 0.06 },
      })
    if (second)
      marks.push({
        ...{
          id: "second founder",
          kind: "pen",
          text: founders[1],
          font: "signB",
          size: second,
          tint: VIOLET,
        },
        ...{ x: beside ? left + used + tall * 1.35 : left + 8, y: line + (beside ? 6 : tall * 2.1) },
        ...{ turn: -0.04, from: line - H * 0.02 },
      })
    this.floor = line + (second && !beside ? tall * 2.1 : 0) + 30
    return small || this.floor < drop.y + H * 0.2
  }

  private missing(page: Page, i: number): boolean {
    const { small, width: W, height: H, years, tear, menu } = this.layout
    const { sizes, blocks, stops } = this.placed
    const width = small ? W - sizes.left * 2 : Math.max(W * 0.5, 480)
    const words =
      this.headingHeight(page.headline!, width, sizes.heading) +
      sizes.text +
      this.textHeight(page.text, Math.min(width, sizes.text * 27))
    // the torn edges wander up and down, so the words stay well inside them
    const most = tear!.to - tear!.from - 70
    const hands = [sizes.hands, sizes.hands * 0.7, 0].find(
      (size) => words + this.handsHeight(page, size, width) < most,
    )
    if (hands === undefined || this.floor > tear!.from + 60) return false

    const height = words + this.handsHeight(page, hands, width)
    const middle = (years[i].from + years[i].to) / 2
    const y = middle - height / 2
    blocks.push({
      id: `text-${page.id}`,
      page: i,
      kind: "missing",
      x: sizes.left,
      y,
      width,
      height,
      on: "desk",
      hands,
    })
    stops.push(Math.min(middle, y + H / 2 - menu.to - 8))
    this.floor = tear!.to + 24
    return true
  }
  /** The directors who came and went sign next to each other, or under each other. */
  private handsHeight({ signatures }: Page, size: number, width: number) {
    const [left, joined] = [signatures.left[0], signatures.joined[0]]
    if (!size || !(left || joined)) return 0
    const used =
      this.widthOf(left ?? "", "signB", size) + this.widthOf(joined ?? "", "signC", size) + size * 1.6
    return size * (1.1 + (left && joined && used > width ? 2.2 : 1.05))
  }

  // ---------------------------------------------------------------- one year

  private year(page: Page, i: number): boolean {
    return this.seatsFor(page, i).some((seat) => seat.top >= this.floor && this.sit(page, i, seat))
  }

  /** Where the words of a year could go, best places first. */
  private seatsFor(page: Page, i: number): Seat[] {
    const { small, height: H, width: W, yearLength: L, years, gap, read } = this.layout
    const { from, to } = years[i]
    const seats = (inside: boolean, tops: number[], extra = 0) =>
      tops.map((top) => ({ inside, top: from + top * L + extra }))
    const wide = read((from + to) / 2).ink * 2 > W * (small ? 0.6 : 0.53)
    if (page.pen) return seats(wide, small ? [0.135, 0.06] : [0.17, 0.1])
    if (!small) return [...seats(false, [0.1, 0.04, 0.17, 0.24]), ...seats(true, [0.1, 0.16])]
    // on a phone the words stand next to the ink of the year before, while their own ink comes into view below
    const early = i === 0 || i - 1 !== gap ? seats(false, [-0.5, -0.58, -0.66], H * 0.02) : []
    return [
      ...early,
      ...seats(false, [0, 0.08, 0.16, 0.24], H * 0.02),
      ...seats(true, [0.02, 0.08], H * 0.02),
    ]
  }

  /** The free strip next to the ink, or inside it, between two heights. */
  private strip({ inside }: Seat, from: number, to: number): Strip {
    const { small, width: W, read, filed } = this.layout
    const cuts: Cut[] = []
    for (let y = from; y < to + 24; y += 24) cuts.push(read(y), ...(inside ? [] : [filed(y)]))
    const edges = cuts.map((c) => c.middle - c.ink)
    if (!inside) {
      const { left } = this.placed.sizes
      return { x: left, width: Math.min(...edges) - left - (small ? 16 : 40) }
    }
    const x = Math.max(...edges) + (small ? 24 : W * 0.05)
    return { x, width: Math.min(...cuts.map((c) => goldEdge(this.layout, c))) - x - (small ? 14 : 40) }
  }

  /** Puts a year in this seat. False when it doesn't fit there. */
  private sit(page: Page, i: number, seat: Seat): boolean {
    const { small, width: W, height: H, yearLength: L, years } = this.layout
    const { sizes, blocks, marks, stops } = this.placed
    const { inside, top } = seat
    const whole = this.strip(seat, top, Math.min(top + L * 0.45, years[i].to - L * 0.2))
    const { x } = whole
    if (inside && whole.width < sizes.least) return false

    // next to the ink a large number may run over its edge, but never over the gold
    const beforeGold = goldEdge(this.layout, this.layout.read(top + sizes.number)) - x - 12
    const room = inside ? whole.width : Math.min(beforeGold, W * (small ? 0.72 : 0.62))
    const amount = this.amount(page, top, x, room)
    const textTop = amount.bottom + (small ? 26 : H * 0.05)

    // a narrower column makes a taller text, and a taller text reaches further down along the ink
    let width = inside ? Math.min(whole.width, small ? W : W * 0.36) : sizes.column
    let height = 0
    for (let n = 0; n < 3; n++) {
      if (width < sizes.least) return false
      height = this.wordsHeight(page, width)
      width = Math.min(width, this.strip(seat, textTop, textTop + height).width)
    }
    if (width < sizes.least) return false
    const extras = this.stampsAndNote(page, seat, { x, width }, textTop, height)
    if (!extras || extras.bottom > years[i].to - L * 0.05) return false

    const on = inside && !page.pen ? "ink" : "paper"
    const block = (kind: Block["kind"], y: number, tall: number, colour: Block["on"] = on) =>
      blocks.push({ id: `text-${page.id}-${kind}`, page: i, kind, x, y, width, height: tall, on: colour })
    block("label", top - (small ? 6 : H * 0.005), sizes.label * 1.5)
    if (page.pen) {
      block("before", textTop, height)
      block("after", textTop, height, inside ? "ink" : "paper")
      this.placed.pen = amount.struck
    } else block("words", textTop, height)
    marks.push(...amount.marks, ...extras.marks)
    stops.push(this.stop(i, top, extras.bottom, inside))
    this.floor = extras.bottom + 34
    return true
  }

  /** Where the camera rests: with the words in the middle of the screen, but not under the menu. */
  private stop(i: number, top: number, bottom: number, inside: boolean) {
    const { small, height: H, tear, gap, menu } = this.layout
    // the ink ends a little above the bottom of the screen. Words inside it need ink around them on every side
    const inInk = inside ? bottom + (small ? 90 : 120) - H * 0.32 : 0
    // the torn edge of a missing page would make the menu hard to read
    const pastTear = tear && gap === i - 1 ? tear.to + H / 2 + 30 : 0
    return Math.min(Math.max((top + bottom) / 2, inInk, pastTear), top + H / 2 - menu.to - 28)
  }

  private wordsHeight(page: Page, width: number) {
    const text = this.textHeight(page.text, width)
    if (!page.pen) return this.resultHeight + text
    return Math.max(text, this.textHeight(page.pen.text, width) + this.resultHeight)
  }

  /** The number, with its unit behind it or under it. Where the unit is wrong, the pen corrects it. */
  private amount(page: Page, top: number, x: number, room: number) {
    const { small, height: H } = this.layout
    const { sizes } = this.placed
    const [number, unit] = page.pen ? [page.pen.number, page.pen.struck] : page.amount
    // the unit goes behind the number, if both fit there when they are written a little smaller
    const share = small ? 0.46 : 0.42
    const behind = Math.max(
      unit ? this.widthOf(unit, "display", share) : 0,
      page.pen ? this.widthOf(page.pen.written, "pen", share) + share * 0.1 : 0,
    )
    const shrink = room / (this.widthOf(number, "display", 1) + share * 0.16 + behind) / sizes.number
    const beside = shrink > (small ? 1 : 0.85)
    const size = beside ? sizes.number * Math.min(1, shrink) : this.fit(number, "display", sizes.number, room)
    const unitSize = size * share
    const numberWidth = this.widthOf(number, "display", size)
    const unitWidth = unit ? this.widthOf(unit, "display", unitSize) : 0
    const line = top + size * 0.86 + (small ? 34 : H * 0.075)
    const [ux, uy] = beside ? [x + numberWidth + unitSize * 0.16, line] : [x, line + unitSize * 1.05]
    const from = (y: number) => y - size * 0.4

    const ink = { kind: "ink", font: "display", tint: VIOLET } as const
    const marks: Mark[] = [
      { ...ink, id: `${page.id} number`, text: number, size, x: x - size * 0.03, y: line, from: from(line) },
    ]
    if (unit)
      marks.push({ ...ink, id: `${page.id} unit`, text: unit, size: unitSize, x: ux, y: uy, from: from(uy) })
    const struck = { x: ux, y: uy - unitSize * 0.27 }
    if (page.pen) {
      const pen = { kind: "pen", tint: GREEN } as const
      marks.push({ ...pen, ...struck, id: "strike", size: 60, ...strike(unitWidth, unitSize) })
      const written = { ...pen, id: "correction", text: page.pen.written, font: "pen", turn: -0.06 } as const
      if (beside)
        marks.push({ ...written, size: unitSize * 0.98, x: ux + unitSize * 0.1, y: uy - unitSize * 0.92 })
      else
        marks.push({
          ...written,
          size: unitSize * 0.7,
          x: ux + unitWidth + unitSize * 0.38,
          y: uy - unitSize * 0.02,
        })
    }
    return { marks, struck, bottom: unit ? uy : line }
  }

  /** Up to two stamps, next to the words or under them, and then what the pen wrote in the margin. Null without room for that. */
  private stampsAndNote(page: Page, seat: Seat, { x, width }: Strip, textTop: number, height: number) {
    const { small, height: H } = this.layout
    const { stamp: R, note } = this.placed.sizes
    const marks: Mark[] = []
    let bottom = textTop + height

    const stamps = page.stamps.slice(0, 2)
    const besideX = x + width + R + 24
    const free = this.strip(seat, textTop - R, textTop + R * 2)
    const beside = !small && besideX + R < free.x + free.width + 24
    stamps.forEach((stamp, n) => {
      const [sx, sy] = beside
        ? [besideX, textTop + R * 0.75 + n * R * 2.2]
        : [x + R + 6 + n * R * 2.25, textTop + height + R + 26]
      marks.push({
        id: `${page.id} stamp ${n}`,
        kind: "stamp",
        x: sx,
        y: sy,
        size: 80,
        from: sy,
        ...stampMark(stamp, R),
      })
      if (!beside) bottom = sy + R
    })
    if (page.margin) {
      const line = note * 1.42
      const free = this.strip(seat, bottom, bottom + line * 5)
      const room = Math.min(free.x + free.width + 6 - x, small ? 262 : note * 14.5)
      if (room < note * 7) return null
      const lines = wrap(page.margin, room, (t) => this.widthOf(t, "pen", note))
      const first = bottom + line * (beside || !stamps.length ? 1.5 : 1.3)
      const from = (marks.at(-1)?.y ?? bottom) + H * 0.05
      lines.forEach((text, n) =>
        marks.push({
          ...{ id: `${page.id} note ${n}`, kind: "pen", text, font: "pen", size: note, tint: GREEN },
          ...{ x: x + 2, y: first + n * line, turn: -0.025, from: from + n * line * 0.4 },
        }),
      )
      bottom = first + (lines.length - 1) * line + note * 0.4
    }
    return { marks, bottom }
  }
}
