import { type Layout } from "./layout"

/** The long page can fold up like a fan, with two folds for every year. */
export class Folds {
  /** How long one fold is, how many there are, and where the first one begins. */
  readonly length: number
  readonly count: number
  readonly first: number
  /** Folding pulls everything towards this point. */
  readonly middle: number
  /** 0 is flat, 1 is folded all the way. */
  amount = 0
  /** How steep the folds stand when they are folded all the way, in radians. */
  steep = 1.1

  constructor({ years, yearLength, length, lying }: Layout) {
    this.length = yearLength / 2
    const story = years[0].from
    let before = Math.ceil(story / this.length)
    // An upright chart only shows every second fold. With an even number of folds before the first year,
    // that is the second half of each year, where the ink has its exact width
    if (!lying && before % 2) before++
    this.first = story - before * this.length
    this.count = Math.ceil((length - this.first) / this.length)
    this.middle = (story + length) / 2
  }
  get angle() {
    return this.amount * this.steep
  }
  /** How high the ridges stand above the desk. */
  get ridge() {
    return this.length * Math.sin(this.angle)
  }
  /** Where a point on the page ends up along the desk. */
  squeeze(y: number, amount = this.amount) {
    return this.middle + (y - this.middle) * Math.cos(amount * this.steep)
  }
}
