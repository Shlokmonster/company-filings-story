import { clamp } from "../curves"
import type { Camera, Shot } from "./camera"
import type { Folds } from "./folds"
import { goldEdge, type Cut, type Layout } from "./layout"
import type { Lens } from "./lens"
import type { Moves } from "./moves"
import type { Block, Placed } from "./place"
import type { BookScene } from "./scene"

/** What the menu and the list of years need to know. It changes only now and then. */
export interface View {
  /** The menu is cream on dark cloth and wood, and ink on the page. After the book it lies on its own paper. */
  on: "dark" | "page" | "paper"
  scene: "cover" | "desk" | "read" | "pen" | "gap" | "chart" | "after"
  /** True while the menu would be in the way. */
  hidden: boolean
  /** Which page of the story is being read. -1 before the first one. */
  page: number
}
export const AFTER: View = { on: "paper", scene: "after", hidden: false, page: -1 }

/** One text on the page, with the element that shows it. */
interface Text {
  block: Block
  el: HTMLElement
}

/** Keeps the ordinary HTML in step with the drawing under it. */
export class Overlay {
  private texts: Text[] = []
  private readonly cover: HTMLElement
  private readonly desk: HTMLElement
  private readonly ending: HTMLElement
  private readonly labels: HTMLElement[]
  private readonly menus = document.getElementsByClassName("bar") as HTMLCollectionOf<HTMLElement>

  constructor(
    private stage: HTMLElement,
    private layout: Layout,
    placed: Placed,
    private camera: Camera,
    private folds: Folds,
    private lens: Lens,
    private scene: BookScene,
  ) {
    const find = (name: string) => stage.querySelector<HTMLElement>(name)!
    this.cover = find(".cover-words")
    this.desk = find(".desk-words")
    this.ending = find(".ending")
    this.labels = [...stage.querySelectorAll<HTMLElement>(".ending li")]
    const texts = find(".texts")
    texts.style.perspective = `${lens.distance}px`
    texts.style.setProperty("--gone", `${layout.menu.from}px`)
    texts.style.setProperty("--clear", `${layout.menu.to}px`)
    this.texts = placed.blocks.map((block) => ({ block, el: document.getElementById(block.id)! }))
  }

  /** Puts everything where it belongs at this moment, and says what the menu should look like. */
  step(shot: Shot, top: number, moves: Moves, dots: number, past: boolean): View {
    const { opening } = shot
    const onCover = 1 - clamp((opening - 0.03) / 0.1)
    setStyle(this.cover, "opacity", onCover.toFixed(3))
    setStyle(this.cover, "visibility", onCover ? "visible" : "hidden") // or its button could still be pressed
    setStyle(
      this.desk,
      "opacity",
      (clamp((opening - 0.29) / 0.1) * (1 - clamp((opening - 0.5) / 0.1))).toFixed(3),
    )
    this.lay(shot, top, moves, dots)
    this.chart(shot)
    return this.menu(shot, top, moves, past)
  }

  /** Ordinary text lies on the paper, so it moves and leans with it. */
  private lay({ pose, part, fold }: Shot, top: number, moves: Moves, dots: number) {
    const H = this.layout.height
    const flat = pose.lean < 0.0005 && Math.abs(pose.zoom - 1) < 0.0005
    // on whole dots of the screen, or the letters get blurred
    const whole = Math.round(-top * dots) / dots
    const onPage = flat ? `translate3d(0,${whole.toFixed(2)}px,0)` : this.lens.css()
    const reading = part !== "cover" && part !== "desk"
    const flooded = moves.corrected > 0.66
    for (const { block, el } of this.texts) {
      const near = reading && fold < 0.05 && block.y + block.height > top - H * 0.3 && block.y < top + H * 1.3
      setStyle(el, "visibility", near ? "visible" : "hidden")
      if (!near) {
        if (block.y > top + H) setClass(el, "on", false)
        continue
      }
      setStyle(el, "transform", `${onPage} translate(${block.x}px,${block.y}px)`)
      setStyle(el, "opacity", part === "chart" ? (1 - clamp(fold * 25)).toFixed(3) : "1")
      const reached = block.y < top + H * 0.74
      if (block.kind === "after") setClass(el, "on", flooded)
      else setClass(el, "on", reached && (block.kind !== "before" || moves.corrected < 0.6))
      if (block.kind === "label" && block.page === this.layout.wrong) setClass(el, "flooded", flooded)
    }
  }

  /** The labels of the chart follow the folded page. */
  private chart({ charting }: Shot) {
    const shown = clamp((charting - 0.78) / 0.16)
    setStyle(this.ending, "opacity", shown.toFixed(3))
    setClass(this.stage, "ended", shown > 0.5)
    if (!shown) return
    const { lens, folds, camera } = this
    const { margin, years, yearLength, length } = this.layout
    const { ridge } = folds
    // every second fold faces the reader. Each year is a band between its own ridge and the next one
    const facing = Math.round((years[0].from - folds.first) / folds.length) % 2 ? 0 : 0.5
    this.labels.forEach((el, i) => {
      const { from, to } = years[i]
      if (camera.lying) {
        const at = lens.project(-margin, (from + to) / 2)
        setStyle(
          el,
          "transform",
          `translate(${at.x.toFixed(1)}px,${(at.y + 14).toFixed(1)}px) translateX(-50%)`,
        )
        return
      }
      const low = from + facing * yearLength
      const high = low + yearLength
      const [a, b] = [
        lens.project(-margin, low, ridge),
        high > length ? lens.project(-margin, length) : lens.project(-margin, high, ridge),
      ]
      const [x, y] = [Math.min(a.x, b.x) - 14, (a.y + b.y) / 2]
      setStyle(el, "transform", `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-100%,-50%)`)
    })
  }

  /** The menu is ink on paper and on gold, and turns into bare paper wherever the violet river runs under it. */
  private menu(shot: Shot, top: number, moves: Moves, past: boolean): View {
    const { part, opening, charting, daylight, pose } = shot
    const { layout, lens } = this
    const { height: H, width: W, small, tear, drop, years, yearLength } = layout
    const line = top + layout.menu.from * 0.8
    const reading = part === "read" || part === "pen" || (part === "desk" && opening > 0.93)
    const overHole = !!tear && line > tear.from + 10 && line < tear.to - 10
    // a torn edge is dark and light at the same time, so the menu waits until it has passed
    const overTear = !!tear && reading && Math.min(Math.abs(line - tear.from), Math.abs(line - tear.to)) < 34
    let river = [0, 0, 0, 0]
    if (reading && !overHole && line > drop.y && line < moves.front - 20) {
      const cut = this.riverAt(line)
      const gold = goldEdge(layout, cut)
      const edges = [cut.middle - cut.ink, gold, gold + Math.max(0, cut.core) * 2, cut.middle + cut.ink]
      river = edges.map((x) => lens.project(x, line).x)
    }
    for (const menu of this.menus) {
      for (const [i, name] of ["--ink-from", "--gold-from", "--gold-to", "--ink-to"].entries())
        setStyle(menu, name, `${river[i].toFixed(1)}px`)
      setStyle(menu, "--day", daylight.toFixed(2))
    }
    // the list of years gives way when the ink needs the whole page
    const reach = (cut: Cut) => cut.middle + cut.ink > W - 88
    setClass(this.stage, "full", reach(layout.read(pose.y)) || reach(this.riverAt(pose.y)))

    const read = part === "read" || part === "pen"
    const page = Math.floor((pose.y - years[0].from) / yearLength + (small ? 0.5 : 0.05))
    const inHole = part === "read" && !!tear && pose.y > tear.from + H * 0.12 && pose.y < tear.to - H * 0.12
    return {
      on: !reading || overHole ? "dark" : "page",
      scene: inHole ? "gap" : part,
      hidden:
        overTear ||
        (part === "chart" && (charting < 0.74 || past)) ||
        (part === "desk" && opening > 0.5 && opening < 0.94),
      page: read ? Math.max(-1, Math.min(years.length - 1, page)) : -1,
    }
  }

  /** The river as it looks right now: corrected or not yet. */
  private riverAt(y: number): Cut {
    const { wrong, years, yearLength, read, filed } = this.layout
    const flooded = this.scene.light.flood.value.y > 0.5
    if (wrong < 0 || flooded) return read(y)
    const near = y > years[wrong].from - yearLength * 0.2 && y < years[wrong].to + yearLength * 0.2
    return near ? filed(y) : read(y)
  }
}

/*
 * These change a style or a class only when it is really different.
 * Needless changes make a phone lay out the whole page again, and that is what makes it stutter.
 */
const known = new WeakMap<Element, Map<string, string>>()
function isNew(el: Element, name: string, value: string): boolean {
  let had = known.get(el)
  if (!had) known.set(el, (had = new Map()))
  if (had.get(name) === value) return false
  had.set(name, value)
  return true
}
export const setStyle = (el: HTMLElement, name: string, value: string) => {
  if (isNew(el, name, value)) el.style.setProperty(name, value)
}
export const setClass = (el: Element, name: string, on: boolean) => {
  if (isNew(el, `.${name}`, on ? "1" : "")) el.classList.toggle(name, on)
}
