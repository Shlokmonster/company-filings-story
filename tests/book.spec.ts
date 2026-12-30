import { AxeBuilder } from "@axe-core/playwright"
import { test as plainTest, type Page } from "@playwright/test"
import type { Stand } from "../src/show/book/stand"
import { expect, expectNoSideways, open, test } from "./open"

declare global {
  interface Window {
    /** Only in the build for these tests. */
    book: { stand: Stand }
  }
}

/** Scrolls to a part of the pen's scene: 0 is its beginning and 1 its end. */
const goToPen = (page: Page, part: number) =>
  page.evaluate((part) => {
    const { penFrom, penTo } = window.book.stand.camera
    scrollTo(0, penFrom + (penTo - penFrom) * part)
  }, part)

test.describe("the 3D book", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "/?view=book")
    const hasChip = await page.evaluate(() => window.loader.hasChip)
    test.skip(!hasChip, "This computer has no graphics chip, so it shows the page to read")
  })

  test("keeps its words exactly on the paper, also when the camera leans", async ({ page }) => {
    const seen = await page.evaluate(async () => {
      const { camera, lens, placed } = window.book.stand
      const seen = { compared: 0, leaning: 0, furthest: 0 }
      for (let y = camera.opened; y < camera.ends; y += 70) {
        scrollTo(0, y)
        await new Promise(requestAnimationFrame)
        for (const { id, x, y: top, width } of placed.blocks) {
          const words = document.getElementById(id)!
          const { visibility, opacity } = getComputedStyle(words)
          if (visibility === "hidden" || Number(opacity) < 0.5) continue
          // the browser says where the words are, and the camera says where the paper under them is
          const box = words.getBoundingClientRect()
          const corners = [0, words.offsetHeight].flatMap((down) =>
            [0, width].map((right) => lens.project(x + right, top + down)),
          )
          const [xs, ys] = [corners.map((c) => c.x), corners.map((c) => c.y)]
          const off = [
            box.left - Math.min(...xs),
            box.right - Math.max(...xs),
            box.top - Math.min(...ys),
            box.bottom - Math.max(...ys),
          ]
          seen.compared++
          if (lens.pose.lean > 0.01) seen.leaning++
          seen.furthest = Math.max(seen.furthest, ...off.map(Math.abs))
        }
      }
      return seen
    })
    expect(seen.compared).toBeGreaterThan(200)
    expect(seen.leaning).toBeGreaterThan(20)
    expect(seen.furthest, "pixels between the words and their place on the paper").toBeLessThan(2)
  })

  test("keeps every word on the screen", async ({ page }) => {
    const lost = await page.evaluate(async () => {
      const { camera, lens, placed } = window.book.stand
      const lost: string[] = []
      for (const stop of placed.stops) {
        scrollTo(0, camera.scrollFor(stop))
        // wait until the camera has come to rest
        for (let still = 0, before = NaN; still < 5; before = lens.pose.y) {
          await new Promise(requestAnimationFrame)
          still = Math.abs(lens.pose.y - before) < 0.5 ? still + 1 : 0
        }
        for (const words of document.querySelectorAll(".texts p")) {
          if (getComputedStyle(words).visibility === "hidden") continue
          const range = document.createRange()
          range.selectNodeContents(words)
          const { left, right } = range.getBoundingClientRect()
          if (left < 0 || right > innerWidth) lost.push(words.textContent)
        }
      }
      return lost
    })
    expect(lost).toEqual([])
    await expectNoSideways(page)
  })

  test("finds your place again when a phone is turned", async ({ page, isMobile }) => {
    test.skip(!isMobile, "Nobody turns a laptop on its side")
    /** The year that is closest to the middle of the screen. */
    const year = () =>
      page.evaluate(() => {
        const { camera, placed } = window.book.stand
        const far = placed.stops.map((stop) => Math.abs(stop - camera.viewAt(scrollY)))
        return far.indexOf(Math.min(...far))
      })
    await page.evaluate(async () => {
      const { camera, placed } = window.book.stand
      scrollTo(0, camera.scrollFor(placed.stops[5]))
      // nobody can turn a phone before the next two pictures
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
    })
    expect(await year()).toBe(5)
    for (const [width, height] of [
      [844, 390],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForFunction((width) => window.book.stand.layout.width === width, width)
      expect(await year()).toBe(5)
    }
  })

  test("corrects lakhs to crores with the pen, and ends as a chart", async ({ page }) => {
    const [before, after] = ["the company almost vanishes", "one wrong word was hiding"].map((words) =>
      page.locator(".texts .text").filter({ hasText: words }),
    )
    await goToPen(page, 0.08)
    await expect(before).toContainClass("on")
    await expect(after).not.toContainClass("on")
    await goToPen(page, 0.8)
    await expect(after).toContainClass("on")
    await expect(before).not.toContainClass("on")

    await page.getByRole("button", { name: "Chart" }).first().click()
    await expect(page.getByRole("heading", { name: "It was a chart all along." })).toBeVisible()
    await page.getByRole("button", { name: /2019-20 ₹1.98 crore/ }).click()
    await expect(page.locator(".ending .picked")).toContainText("Loss ₹22.6 lakh")
  })

  test("can be used by everyone", async ({ page }) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.keyboard.press("Tab")
    await expect(page.getByRole("link", { name: "Read the story as a plain page" })).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(page.locator("canvas")).toHaveCount(0)
    await expect(page.getByText("This page is missing.")).toBeAttached()
  })
})

// these open the page to read, and without errors for the reader: only the browser itself may complain
plainTest.describe("when the book can't be shown", () => {
  plainTest("a computer without a graphics chip gets the page to read", async ({ page }) => {
    await page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null))
    await open(page, "/")
    await expect(page.locator(".reading")).toBeVisible()
  })
  plainTest("so does someone who asked for less movement", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await open(page, "/")
    await expect(page.locator(".reading")).toBeVisible()
  })
  plainTest("so does someone whose connection drops the file with the book", async ({ page }) => {
    await page.route(/assets\/play-/, (route) => route.abort())
    await open(page, "/?view=book")
    await expect(page.locator(".reading")).toBeVisible()
  })
})
