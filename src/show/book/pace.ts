/** Draws fewer dots when a phone can't keep up, so that scrolling stays smooth. */
export class Pace {
  private average = 16
  private pictures = 0
  private before: { dots: number; average: number } | null = null
  private decided = false

  /** `sharpen` is called when the number of dots changes. */
  constructor(
    public dots: number,
    private sharpen: (dots: number) => void,
  ) {}

  /** `gap` is the time since the picture before this one, in milliseconds. 60 pictures a second are 16.7 apart. */
  watch(gap: number) {
    if (this.decided || document.hidden || gap > 250) return
    this.average += (gap - this.average) * (this.pictures < 20 ? 0.15 : 0.05)
    if (++this.pictures < 60) return

    // when fewer dots didn't help, the screen itself is running slowly to save battery. Then sharp is better
    if (this.before && this.average > this.before.average * 0.88) {
      this.change(this.before.dots)
      this.decided = true
      return
    }
    this.before = null
    if (this.average > 24 && this.dots > 1) {
      this.before = { dots: this.dots, average: this.average }
      this.change(Math.max(1, this.dots * 0.72))
    }
  }

  private change(dots: number) {
    this.dots = dots
    this.pictures = 0
    this.sharpen(dots)
  }
}
