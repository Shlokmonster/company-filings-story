import { clamp, ease, mix } from "../curves"
import type { Camera, Shot } from "./camera"
import type { Layout } from "./layout"
import type { BookScene } from "./scene"

/** One moment of the story. */
export interface Moment {
  shot: Shot
  scroll: number
  /** Which height of the page is at the top of the screen. */
  top: number
  /** The clock, and the seconds since the picture before this one. */
  time: number
  passed: number
  /** True when the reader has just jumped here. Then everything is already in its place. */
  atOnce: boolean
}

/** The things that move by themselves while someone reads: the ink runs, words soak in, and the green pen writes. */
export class Moves {
  /** How far down the page the ink has come. */
  front = 0
  /** How far the correction has come, from 0 to 1: first the pen strikes and writes, and then the ink floods back. */
  corrected = 0
  /** How much of the first drop has landed. */
  private landed = 0
  /** When the ink reached each word. */
  private readonly reached = new Map<string, number>()

  constructor(
    private scene: BookScene,
    private layout: Layout,
    private camera: Camera,
  ) {}

  /** Back at the closed book, the story is ready to be told again. */
  startAgain() {
    this.front = this.corrected = this.landed = 0
    this.reached.clear()
  }

  /** Moves everything on by one step. Returns true while something is still moving. */
  step(moment: Moment): boolean {
    const reading = moment.shot.part !== "cover" && moment.shot.part !== "desk"
    const moving = [this.ink(moment, reading), this.pen(moment), this.soak(moment, reading)]
    // the morning comes back while the ink floods in
    const { shot } = moment
    if (shot.correcting > 0 && shot.part !== "chart")
      shot.daylight = mix(shot.daylight, 1, ease((this.corrected - 0.47) / 0.5))
    return moving.includes(true)
  }

  /** A drop lands, and then the ink runs after the reader. */
  private ink({ shot, top, passed, atOnce }: Moment, reading: boolean): boolean {
    const { height: H, length, drop } = this.layout
    const line = top + H * (H < 560 ? 1.25 : 0.82)
    let moving = false
    if (reading && line > drop.y && this.landed < 1) {
      this.landed = Math.min(1, this.landed + passed / 0.55)
      moving = true
    }
    if (this.landed > 0.6) {
      this.front = Math.max(this.front, drop.y)
      const left = (shot.part === "chart" ? length + H : line) - this.front
      if (left > 0) {
        this.front += atOnce ? left : Math.min(left, (left * 2.6 + H * 0.12) * passed + 0.5)
        moving = true
      }
    }
    const { light } = this.scene
    light.drop.value.z = this.landed && drop.size * (1 - (1 - this.landed) ** 3 * 0.85)
    light.inkFront.value = this.front
    return moving
  }

  /** The pen strikes out one word and writes another. Then the ink floods back to its true width. */
  private pen({ shot, scroll, passed, atOnce }: Moment): boolean {
    if (this.layout.wrong < 0) return false
    const before = this.corrected
    if (scroll < this.camera.penFrom - this.layout.height * 0.6) this.corrected = 0
    else if (shot.correcting > 0.24 || this.corrected > 0) {
      const seconds = shot.correcting >= 1 ? 1.7 : 4.4 // quicker when the reader is already moving on
      this.corrected = atOnce && shot.correcting >= 1 ? 1 : Math.min(1, this.corrected + passed / seconds)
    }
    const { words, light } = this.scene
    words.get("strike")!.written.value = ease(this.corrected / 0.13) * 1.15
    words.get("correction")!.written.value = clamp((this.corrected - 0.15) / 0.3) * 1.2 - 0.02
    light.flood.value.y = ease((this.corrected - 0.47) / 0.53)
    return this.corrected !== before
  }

  /** Ink words soak in, pens write and stamps land, each once the ink has reached them. */
  private soak({ top, time, atOnce }: Moment, reading: boolean): boolean {
    let moving = false
    for (const [id, { mark, soaked, written, box }] of this.scene.words) {
      if (mark.from === undefined) continue
      const since = this.reached.get(id)
      if (since === undefined) {
        soaked.value = written.value = 0
        if (!reading || mark.from > top + this.layout.height * 0.84) continue
        this.reached.set(id, atOnce ? time - 9 : time)
        moving = true
        continue
      }
      const age = time - since
      if (age < 3) moving = true
      if (mark.kind === "pen") written.value = clamp(age / (0.35 + (box.right - box.left) / 420)) * 1.2 - 0.02
      else soaked.value = mark.kind === "stamp" ? clamp(age / 0.22) : 1 - (1 - clamp(age / 1.5)) ** 2.4
    }
    return moving
  }
}
