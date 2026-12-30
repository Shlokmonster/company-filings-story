import { LID, measureCover, readingDistance, STITCH } from "../show/book/cover"
import { hasGraphicsChip } from "./graphics"

/*
 * The loader: the cover of the book is sewn while everything else arrives.
 * The build puts this script inside index.html, so it runs before any other file is there.
 */

export interface Loader {
  /** True when this computer can draw the 3D book. */
  hasChip: boolean
  /** The same, unless someone asked for the plain page, or for less movement on their screen. */
  playsBook: boolean
  /** How much of the book has been made, from 0 to 1. */
  at: (share: number) => void
  /** Finishes the last stitches, and then uncovers the book. */
  done: () => Promise<void>
  /** Uncovers the page at once. The plain page doesn't need to wait for anything. */
  skip: () => void
  fail: () => void
}
declare global {
  interface Window {
    loader: Loader
  }
}

const root = document.documentElement
const box = document.getElementById("loader")!
const foot = box.querySelector<HTMLElement>(".foot")!
const percent = box.querySelector<HTMLElement>(".percent span")!
const thread = box.querySelector("path")!
const sewn = box.querySelector("rect")! // only what lies inside this rectangle has been sewn

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
const asked = new URLSearchParams(location.search).get("view")
const hasChip = hasGraphicsChip()
const playsBook = hasChip && asked !== "page" && (asked === "book" || !calm)

// ------------------------------------------------------------------ how much has arrived

/** The build lists every file that is needed, with its size. */
const sizes = new Map<string, number>()
for (const link of document.querySelectorAll<HTMLLinkElement>("link[data-size]")) {
  if (link.dataset.for === "book") {
    if (!playsBook) continue
    link.rel = "modulepreload"
  }
  sizes.set(link.href, Number(link.dataset.size))
}
const all = [...sizes.values()].reduce((a, b) => a + b, 0)
let arrived = 0
let made = 0
/** When something last arrived or got made. */
let news = performance.now()

if (all && "PerformanceObserver" in window)
  new PerformanceObserver((list) => {
    for (const { name } of list.getEntries()) {
      const size = sizes.get(name)
      if (!size) continue
      arrived += size
      sizes.delete(name)
      news = performance.now()
    }
  }).observe({ type: "resource", buffered: true })

// ------------------------------------------------------------------ the stitches

const row = { from: 0, stitch: 1, count: 1 }

/** Lays out the stitches exactly where the finished cover has them. */
function sew() {
  const [width, height] = [box.clientWidth, box.clientHeight]
  const toolbar = parseFloat(getComputedStyle(foot).bottom) || 0
  const { deep, near, seam, board } = measureCover(width, height, toolbar)
  // the top of the lid is closer to the camera than the pages, so it looks a little larger
  const distance = readingDistance(height)
  const scale = distance / (distance / near - LID - board)

  const place = (x: number, y: number) => {
    const wave = Math.sin(x / STITCH.waveLength) * STITCH.wave
    const [px, py] = [width / 2 + x * scale, (height - toolbar) / 2 + (y + wave - deep / 2) * scale]
    return `${px.toFixed(1)} ${py.toFixed(1)}`
  }
  const half = Math.ceil(width / scale / 2 / STITCH.every)
  let line = ""
  for (const y of [seam, seam + STITCH.rows, deep - seam - STITCH.rows, deep - seam])
    for (let i = -half; i < half; i++) {
      const x = (i + 0.5) * STITCH.every
      line += `M${place(x - STITCH.long / 2, y)}L${place(x + STITCH.long / 2, y)}`
    }
  thread.setAttribute("d", line)
  thread.setAttribute("stroke-width", String(STITCH.thick * scale))
  sewn.setAttribute("height", String(height))
  row.stitch = STITCH.every * scale
  row.count = half * 2
  row.from = width / 2 - half * row.stitch
}

let shown = 0
let last = performance.now()
let over = false
let finish: (() => void) | null = null

function tick(now: number) {
  if (over) return
  const real = all ? (arrived / all) * 0.6 + made * 0.4 : made
  // while one file is still on its way the thread keeps creeping on, but it never gets ahead of the next one
  const creeping = (1 - real) * 0.3 * (1 - Math.exp((news - now) / 7000))
  const goal = made >= 1 ? 1 : real + creeping
  const step = Math.min(50, now - last) / 1150
  shown = Math.max(shown, calm ? goal : Math.min(goal, shown + step))
  last = now

  sewn.setAttribute("width", String(Math.max(0, row.from + Math.ceil(shown * row.count) * row.stitch)))
  const whole = Math.round(shown * 100)
  percent.textContent = `${whole}%`
  box.setAttribute("aria-valuenow", String(whole))
  if (shown >= 1 && finish) finish()
  else requestAnimationFrame(tick)
}

function uncover(how: "sewn" | "skipped", seconds: number) {
  over = true
  removeEventListener("resize", sew)
  root.classList.remove("loading")
  box.classList.add(how)
  box.removeAttribute("role")
  setTimeout(() => box.remove(), calm ? 0 : seconds * 1000)
}

window.loader = {
  hasChip,
  playsBook,
  at(share) {
    made = Math.max(made, share)
    news = performance.now()
  },
  done() {
    made = 1
    return new Promise((ready) => {
      finish = () => {
        uncover("sewn", 1.5)
        ready()
      }
    })
  },
  skip: () => uncover("skipped", 0.3),
  fail() {
    over = true
    box.classList.add("failed")
  },
}

box.querySelector("button")!.addEventListener("click", () => location.reload())
addEventListener("error", (e) => e.target instanceof HTMLScriptElement && window.loader.fail(), true)
addEventListener("resize", sew)
sew()
requestAnimationFrame(tick)
