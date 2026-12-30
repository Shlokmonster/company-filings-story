import type { Story } from "@/write/story"
import { clamp, mix } from "../curves"
import { Camera, type Shot } from "./camera"
import { measureCover, type CoverSize } from "./cover"
import { Folds } from "./folds"
import type { Layout } from "./layout"
import { Lens } from "./lens"
import { browserWidths, loadFonts } from "./measure"
import { Moves } from "./moves"
import { AFTER, Overlay, type View } from "./overlay"
import { Pace } from "./pace"
import { arrange, type Placed } from "./place"
import { BookScene } from "./scene"

export interface Hooks {
  /** How much of the book is ready, from 0 to 1. */
  onProgress: (share: number) => void
  /** Every word has its place on this screen. The page must show the ordinary texts before this returns. */
  onPlaced: (placed: Placed) => void
  onView: (view: View) => void
  /** The screen has changed, and now there is no good place for the words. */
  onNoRoom: () => void
}

/** Everything that belongs to one size of the screen. */
interface Stand {
  layout: Layout
  placed: Placed
  cover: CoverSize
  folds: Folds
  lens: Lens
  camera: Camera
  overlay: Overlay
}

const seconds = (n: number) => new Promise<void>((done) => setTimeout(done, n * 1000))

/** Gets the book ready, and plays it. */
export async function play(story: Story, section: HTMLElement, hooks: Hooks): Promise<Player> {
  const player = new Player(story, section, hooks)
  try {
    await player.prepare()
  } catch (problem) {
    player.stop()
    throw problem
  }
  return player
}

/** Turns the scroll position into a picture, for every frame. */
export class Player {
  private readonly stage: HTMLElement
  private readonly scene: BookScene
  private readonly widthOf = browserWidths()
  private stand!: Stand
  private moves!: Moves
  private pace!: Pace

  /** Where the page is scrolled to, and the smoother position that the picture follows. */
  private at = 0
  private scroll = 0
  private time = 0
  private last = 0
  /** True until the first picture after a change. Then everything is put in its place at once. */
  private fresh = true
  private opened = false
  private stopped = false
  private lost = false
  private odd = false
  private view = ""
  private wide = innerWidth
  private request = 0
  private picked = { page: -1, by: 0 }
  private readonly mouse = { x: 0.5, y: 0.5, toX: 0.5, toY: 0.5 }
  private readonly cleanUp: (() => void)[] = []

  constructor(
    private story: Story,
    private section: HTMLElement,
    private hooks: Hooks,
  ) {
    this.stage = section.querySelector<HTMLElement>(".stage")!
    this.scene = new BookScene(this.stage.querySelector("canvas")!)
  }

  // ---------------------------------------------------------------- what the page can ask for

  /** Presses the gold title into the cover. */
  begin() {
    this.opened = true
  }
  /** Highlights a year in the chart. -1 for none. */
  pick(page: number) {
    this.picked.page = page
  }
  /** How far to scroll to get to a part of the story, or null if it isn't in the book. */
  heightOf(id: string): number | null {
    const { camera, placed } = this.stand
    if (id === "top") return 0
    if (id === "story") return camera.opened
    if (id === "chart") return camera.ends
    const page = this.story.pages.findIndex((p) => p.id === id)
    if (page < 0) return null
    if (this.story.pages[page].pen) return mix(camera.penFrom, camera.penTo, 0.05)
    return camera.scrollFor(placed.stops[page])
  }
  stop() {
    this.stopped = true
    cancelAnimationFrame(this.request)
    for (const undo of this.cleanUp) undo()
    this.scene.renderer.dispose()
  }

  // ---------------------------------------------------------------- getting ready

  /** Does everything in small pieces, so that the loader never freezes. */
  async prepare() {
    const { scene, hooks } = this
    // a font that never arrives must not hold the story back for ever
    await Promise.race([loadFonts(), seconds(15)])
    hooks.onProgress(0.08)
    await this.through(scene.paint(), 0.08, 0.46, 16)
    await this.through(this.arrange(), 0.46, 0.8, 42)
    await scene.compile()
    await this.through(this.rehearse(), 0.8, 0.95, 8)
    await this.chipIsReady()
    this.listen()
    await this.firstPicture()
  }

  /** Works through a job. After every 24 milliseconds the browser gets time to draw. */
  private async through(job: Iterable<void>, from: number, to: number, pieces: number) {
    let started = performance.now()
    let done = 0
    for (const _ of job) {
      done++
      if (performance.now() - started < 24) continue
      this.hooks.onProgress(mix(from, to, Math.min(1, done / pieces)))
      await nextPicture()
      started = performance.now()
    }
    this.hooks.onProgress(to)
    await nextPicture()
  }

  /** Lays the whole story out for this screen. */
  private *arrange(): Generator<void> {
    const [width, height] = [this.stage.clientWidth, this.stage.clientHeight]
    const { stand: before, scene } = this
    if (!width || !height || (width === before?.layout.width && height === before.layout.height)) return
    const found = arrange(this.story, width, height, this.widthOf)
    if (!found) throw new NoRoom()

    const { layout, placed } = found
    const toolbar = this.section.querySelector<HTMLElement>(".toolbar")!.offsetHeight
    const cover = measureCover(width, height, toolbar)
    const folds = new Folds(layout)
    const lens = new Lens(layout, folds)
    scene.lay(layout, folds, lens, cover)
    const sharpest = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.4e6 / (width * height)))
    this.pace ??= new Pace(sharpest, (dots) => scene.sharpen(dots))
    this.pace.dots = Math.min(this.pace.dots, sharpest)
    scene.sharpen(this.pace.dots)
    yield
    yield* scene.write(placed.marks)
    const camera = new Camera(layout, placed, cover, folds, lens, toolbar)
    yield
    this.pressTitle(layout, cover, toolbar)
    yield

    this.hooks.onPlaced(placed)
    this.section.style.height = `${camera.ends + height}px`
    const overlay = new Overlay(this.stage, layout, placed, camera, folds, lens, scene)
    const bookmark = before && this.bookmark(before)
    this.stand = { layout, placed, cover, folds, lens, camera, overlay }
    this.moves = new Moves(scene, layout, camera)
    this.wide = innerWidth
    this.fresh = true
    if (bookmark) scrollTo(0, (this.scroll = this.at = bookmark(this.stand)))
  }

  /** The title is as large as the first view allows. */
  private pressTitle({ width, height }: Layout, { near }: CoverSize, toolbar: number) {
    const tall = width < height * 1.05
    const lines = tall ? ["Every", "business", "keeps a", "book."] : ["Every business", "keeps a book."]
    const widest = Math.max(...lines.map((line) => this.widthOf(line, "display", 100))) / 100
    const room = [(width / near) * (tall ? 0.9 : 0.82), ((height - toolbar) / near) * (tall ? 0.52 : 0.46)]
    this.scene.title(lines, Math.min(room[0] / widest, room[1] / lines.length))
  }

  /** Remembers where the reader is, in a way that still makes sense after a phone has been turned on its side. */
  private bookmark({ camera, placed, layout }: Stand): (now: Stand) => number {
    const { at } = this
    const between = (a: number, b: number) => clamp((at - a) / (b - a))
    if (at < camera.opened) return (now) => between(0, camera.opened) * now.camera.opened
    if (at >= camera.penFrom && at < camera.penTo) {
      const share = between(camera.penFrom, camera.penTo)
      return (now) => mix(now.camera.penFrom, now.camera.penTo, share)
    }
    if (at < camera.lifts) {
      const view = camera.viewAt(at)
      const far = placed.stops.map((stop) => Math.abs(stop - view))
      const nearest = far.indexOf(Math.min(...far))
      const off = (view - placed.stops[nearest]) / layout.yearLength
      return (now) => now.camera.scrollFor(now.placed.stops[nearest] + off * now.layout.yearLength)
    }
    if (at < camera.ends)
      return (now) => mix(now.camera.lifts, now.camera.ends, between(camera.lifts, camera.ends))
    return (now) => now.camera.ends + at - camera.ends
  }

  /** Draws one picture of every kind of scene while the loader still covers the page, because the first time is always slow. */
  private *rehearse(): Generator<void> {
    const { scene, stand } = this
    const { camera, placed } = stand
    const show = (shown: number) => {
      for (const word of scene.words.values()) word.soaked.value = word.written.value = shown
    }
    show(1)
    const scenes = [
      camera.opened * 0.45,
      camera.opened * 0.85,
      ...placed.stops.map((stop) => camera.scrollFor(stop)),
    ]
    for (const scroll of [...scenes, mix(camera.lifts, camera.ends, 0.3), camera.ends, 0]) {
      const shot = camera.shot(scroll)
      scene.light.inkFront.value = shot.pose.y + stand.layout.height
      scene.set(shot)
      scene.draw(0)
      yield
    }
    show(0)
    scene.light.inkFront.value = 0
    scene.cover.pressed.value = 0
  }

  /** Waits until the graphics chip has really finished, so that the first scroll is smooth. */
  private async chipIsReady() {
    const gl = this.scene.renderer.getContext() as WebGL2RenderingContext
    const finished = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const started = performance.now()
    const busy = () => finished && gl.clientWaitSync(finished, 0, 0) === gl.TIMEOUT_EXPIRED
    while (busy() && performance.now() - started < 6000) await nextPicture()
  }

  private listen() {
    const listen = (on: EventTarget, name: string, then: (e: Event) => void) => {
      on.addEventListener(name, then, { passive: name !== "webglcontextlost" })
      this.cleanUp.push(() => on.removeEventListener(name, then))
    }
    listen(window, "pointermove", (e) => {
      const { pointerType, clientX, clientY } = e as PointerEvent
      if (pointerType !== "mouse") return
      this.mouse.toX = clientX / innerWidth
      this.mouse.toY = clientY / innerHeight
    })
    // phones take the graphics memory back when a page has been in the background for a while
    const { canvas } = this.scene.renderer.getContext()
    listen(canvas, "webglcontextlost", (e) => {
      e.preventDefault()
      this.lost = true
    })
    listen(canvas, "webglcontextrestored", () => {
      finish(this.scene.paint())
      this.lost = false
      this.fresh = true
    })
    const watch = new ResizeObserver(() => {
      if (this.lost) return
      try {
        finish(this.arrange())
      } catch {
        this.stop()
        this.hooks.onNoRoom()
      }
    })
    watch.observe(this.stage)
    this.cleanUp.push(() => watch.disconnect())
  }

  private firstPicture() {
    return new Promise<void>((done) => {
      this.request = requestAnimationFrame((now) => {
        this.last = now - 16
        this.frame(now)
        done()
      })
      if (document.hidden) setTimeout(done, 50)
    })
  }

  // ---------------------------------------------------------------- one picture

  private frame = (now: number) => {
    if (this.stopped) return
    this.request = requestAnimationFrame(this.frame)
    const gap = now - this.last
    this.last = now
    const goal = Math.max(0, scrollY)
    // while a phone is being turned the browser moves the page by itself, so that position doesn't count
    if (innerWidth === this.wide) this.at = goal
    if (this.lost) return
    const { layout, camera, overlay } = this.stand
    if (goal > camera.ends + layout.height - 60) {
      this.scroll = goal
      this.tell(AFTER)
      return
    }

    this.pace.watch(gap)
    const passed = Math.min(0.05, gap / 1000)
    this.time += passed
    const followed = this.follow(goal, passed)
    const shot = camera.shot(this.scroll)
    if (shot.opening < 0.3) this.moves.startAgain()
    const top = shot.pose.y - layout.height / 2
    const { scroll, time, fresh: atOnce } = this
    const moving = [
      followed,
      this.moves.step({ shot, scroll, top, time, passed, atOnce }),
      this.lightCover(shot, passed),
      this.highlight(shot, passed),
    ].includes(true)

    // when nobody scrolls, only the slow drift of the ink is left, and half the pictures are enough for that
    this.odd = !this.odd
    this.scene.set(shot)
    if (moving || this.odd) this.scene.draw(time)
    this.tell(overlay.step(shot, top, this.moves, this.pace.dots, goal > camera.ends + layout.height * 0.3))
    this.fresh = false
  }

  /** A finger scrolls in little steps. The picture follows closely, but smoothly. */
  private follow(goal: number, passed: number): boolean {
    const left = goal - this.scroll
    const jump = this.fresh || Math.abs(left) > this.stand.layout.height * 3 || Math.abs(left) < 0.2
    this.scroll = jump ? goal : this.scroll + left * (1 - Math.exp(-passed / 0.045))
    return this.fresh || Math.abs(left) > 0.05
  }

  /** On the cover, the lamp follows the mouse, and the gold title gets pressed in. */
  private lightCover(shot: Shot, passed: number): boolean {
    const { pressed } = this.scene.cover
    const pressing = this.opened && pressed.value < 1
    if (pressing) pressed.value = Math.min(1, pressed.value + passed / 1.6)
    if (shot.part !== "cover") return pressing

    const { mouse } = this
    const [dx, dy] = [mouse.toX - mouse.x, mouse.toY - mouse.y]
    mouse.x += dx * 0.06
    mouse.y += dy * 0.06
    const { width } = this.stand.layout
    shot.lamp.x += (mouse.x - 0.5) * width * 0.34
    shot.lamp.y += (mouse.y - 0.5) * this.stand.cover.fold * 0.5
    shot.pose.x += (mouse.x - 0.5) * 10
    return pressing || Math.abs(dx) + Math.abs(dy) > 0.001
  }

  /** In the chart, the year that someone points at stays bright while the others step back. */
  private highlight({ charting }: Shot, passed: number): boolean {
    const { picked, pickedBy } = this.scene.page
    const { page } = this.picked
    const goal = page >= 0 && charting > 0.85 ? 1 : 0
    if (page >= 0) picked.value.set(this.stand.layout.years[page].from, this.stand.layout.years[page].to)
    const left = goal - pickedBy.value
    pickedBy.value += left * (1 - Math.exp(-passed / 0.09))
    return Math.abs(left) > 0.002
  }

  private tell(view: View) {
    const now = Object.values(view).join(" ")
    if (now === this.view) return
    this.view = now
    this.hooks.onView(view)
  }
}

export class NoRoom extends Error {}

const nextPicture = () =>
  document.hidden ? seconds(0) : new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)))

const finish = (job: Iterable<void>) => {
  for (const _ of job);
}
